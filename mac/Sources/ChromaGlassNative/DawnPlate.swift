#if canImport(AppKit)
import AppKit
import CGMetalWall
import ImageIO
import IOSurface
import QuartzCore

/// The plate drawn outside the page (PLAN 13-native-6a): the engine's WGSL on Dawn in a
/// Node helper (scripts/dawnplate-host.mjs), drawing into IOSurfaces this app made, shown
/// on the app's own CAMetalLayer by the Metal wall (native/metal) with no copy between.
///
/// Only a debug build run from the repository opens it, and only when asked:
///
///     ChromaGlassNative --dawn-plate <results.json> [--seconds 20] [--grid 512] [--size 1024] [--steps 1] [--in-flight 2]
///
/// `node scripts/dawnplate.mjs --app` builds what it needs and launches it. It opens one
/// window, plays Classic for the seconds asked, writes what it measured and quits; the
/// show itself is not opened, so the GPU has nothing else to do and the numbers are the
/// plate's. Nothing here is a performer's yet: 13-native-6 puts it behind View → Plate
/// Drawn by Metal once the engine's own frame loop has a second host (13-native-6b).
///
/// Who may touch a surface when. The app asks the helper to draw into a surface only
/// when the wall no longer lists that surface's last frame as `busy` and no frame asked
/// of the helper is still on its way into it, and the helper answers only after the GPU
/// finished the frame, so no surface is written while it is read and nothing crosses
/// between the processes but a surface's number. A frame is asked for on the display's
/// own refresh, so the plate runs at the screen's rate or below it, as the page's plate
/// does.
///
/// How many frames are asked for at once (PLAN 13-native-6a-2). The first version asked
/// for one and waited to hear it drawn before asking again. On the MacBook Pro's 120 Hz
/// screen that round trip (11.7 ms at 512², from asking to the GPU finishing) was longer
/// than a refresh (8.3), so every other refresh went by with nothing new and the plate
/// ran at 60 whatever the GPU could do. Now up to `inFlight` frames are asked for (two
/// by default, as a browser keeps its own canvas): the helper encodes the next while the
/// GPU runs this one, and the round trip overlaps a frame instead of adding to it. The
/// cost is up to a frame more between a hand and the light it moves, which is what the
/// page's own compositor already spends; `--in-flight 1` is the first version, the
/// control the measurement compares against. Two in flight, one pending at the wall and
/// one or two on its GPU need five surfaces, so five are made: a 1024² surface is 4 MB.
@available(macOS 14.0, *)
final class DawnPlate: NSObject {
    struct Options {
        var out: URL
        var seconds = 20.0
        var grid = 512
        var size = 1024
        var steps = 1
        /// Frames asked of the helper at once (see above); 1 is the first version.
        var inFlight = 2
        /// A PNG of the last frame the wall presented, read from its IOSurface (`--png`).
        var png: URL?
    }

    /// The launch's own words, or nil: a packed app never opens this.
    static func options(packed: Bool) -> Options? {
        #if DEBUG
        let args = CommandLine.arguments
        guard !packed, let at = args.firstIndex(of: "--dawn-plate"), at + 1 < args.count else { return nil }
        var o = Options(out: URL(fileURLWithPath: args[at + 1]))
        func number(_ name: String) -> Double? {
            guard let i = args.firstIndex(of: name), i + 1 < args.count else { return nil }
            return Double(args[i + 1])
        }
        if let v = number("--seconds") { o.seconds = v }
        if let v = number("--grid") { o.grid = Int(v) }
        if let v = number("--size") { o.size = Int(v) }
        if let v = number("--steps") { o.steps = Int(v) }
        if let v = number("--in-flight") { o.inFlight = max(1, min(3, Int(v))) }
        if let i = args.firstIndex(of: "--png"), i + 1 < args.count { o.png = URL(fileURLWithPath: args[i + 1]) }
        return o
        #else
        return nil
        #endif
    }

    private let options: Options
    private let window: NSWindow
    private let layer = CAMetalLayer()
    private let wall: CGMetalWall
    private var surfaces: [IOSurfaceRef] = []
    /// The wall's number for the frame each surface last carried (0: none yet).
    private var carried: [UInt32] = []
    private let child = Process()
    private let toChild = Pipe()
    private let fromChild = Pipe()
    private var pending = Data()
    private var link: CADisplayLink?
    /// Frames asked of the helper and not yet heard drawn: surface → when asked.
    private var asked: [Int: CFTimeInterval] = [:]
    private var started: CFTimeInterval = 0
    private var ready: [String: Any] = [:]
    private var errors: [String] = []
    /// The helper's CPU to encode and submit a frame, and the GPU's own time on it.
    private var encodes: [Double] = []
    private var gpuGaps: [Double] = []
    /// From asking for a frame to hearing it is finished on the GPU: the paint half of paint to light.
    private var turns: [Double] = []
    private var drawn = 0
    /// The surface the wall was last handed, for the closing picture.
    private var shown: Int?
    private var busyWaits = 0
    private let finished: (Int32) -> Void

    init?(options: Options, node: [String], repository: URL, finished: @escaping (Int32) -> Void) {
        self.options = options
        self.finished = finished
        let screen = NSScreen.main
        let scale = screen?.backingScaleFactor ?? 2
        let points = CGFloat(options.size) / scale
        window = NSWindow(contentRect: NSRect(x: 80, y: 80, width: points, height: points), styleMask: [.titled, .closable], backing: .buffered, defer: false)
        window.title = "Plate drawn by Dawn (13-native-6a)"
        let view = DawnPlateView(layer: layer, pixels: CGFloat(options.size))
        window.contentView = view
        guard let wall = CGMetalWall(layer: layer, refreshRate: Double(screen?.maximumFramesPerSecond ?? 60), mode: .bilinear) else { return nil }
        self.wall = wall
        super.init()
        // Global, so the helper can find each by its number (IOSurfaceLookup). Apple calls
        // the flag deprecated in favour of passing mach ports, which needs a channel this
        // first version has not built (PLAN 13-native-6a-1).
        let props: [CFString: Any] = [
            kIOSurfaceWidth: options.size, kIOSurfaceHeight: options.size,
            kIOSurfaceBytesPerElement: 4, kIOSurfaceBytesPerRow: options.size * 4,
            kIOSurfacePixelFormat: 0x4247_5241, // 'BGRA'
            kIOSurfaceIsGlobal: true,
        ]
        for _ in 0..<(options.inFlight + 3) {
            guard let s = IOSurfaceCreate(props as CFDictionary) else { return nil }
            surfaces.append(s)
            carried.append(0)
        }
        let script = repository.appendingPathComponent("scripts/dawnplate-host.mjs")
        let env = ProcessInfo.processInfo.environment
        let bundle = env["CG_DAWNPLATE_BUNDLE"] ?? repository.appendingPathComponent("node_modules/.cache/dawnplate/plate.mjs").path
        child.executableURL = URL(fileURLWithPath: node[0])
        child.arguments = Array(node.dropFirst()) + [script.path, bundle]
        child.currentDirectoryURL = repository
        child.environment = env
        child.standardInput = toChild
        child.standardOutput = fromChild
        child.standardError = FileHandle.standardError
    }

    func start() throws {
        // Above other windows for the measured seconds, as the web view's row is
        // (CHROMAGLASS_CHECK_ON_TOP): an occluded window is not what a performer sees.
        window.level = .floating
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        fromChild.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            DispatchQueue.main.async { self?.heard(data) }
        }
        child.terminationHandler = { [weak self] p in
            DispatchQueue.main.async { self?.childEnded(p.terminationStatus) }
        }
        try child.run()
        send(["open": ["N": options.grid, "seed": 5, "size": options.size, "steps": options.steps, "surfaces": surfaces.map { IOSurfaceGetID($0) }]])
    }

    private func send(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
        toChild.fileHandleForWriting.write(data + Data([0x0a]))
    }

    private func heard(_ data: Data) {
        if data.isEmpty { return }
        pending.append(data)
        while let nl = pending.firstIndex(of: 0x0a) {
            let line = pending[pending.startIndex..<nl]
            pending.removeSubrange(pending.startIndex...nl)
            guard let m = try? JSONSerialization.jsonObject(with: line) as? [String: Any] else { continue }
            took(m)
        }
    }

    private func took(_ m: [String: Any]) {
        if let r = m["ready"] as? [String: Any] {
            ready = r
            // The wall's counts from here: the refreshes it saw while the helper built its pipelines were not missed by the plate.
            _ = wall.stateAndReset(true)
            started = CACurrentMediaTime()
            let link = window.contentView!.displayLink(target: self, selector: #selector(tick(_:)))
            link.add(to: .main, forMode: .common)
            self.link = link
            DispatchQueue.main.asyncAfter(deadline: .now() + options.seconds) { [weak self] in self?.report() }
        } else if let i = m["drawn"] as? Int, let at = asked[i] {
            turns.append((CACurrentMediaTime() - at) * 1000)
            if let e = m["encodeMs"] as? Double { encodes.append(e) }
            if let g = m["gpuGapMs"] as? Double { gpuGaps.append(g) }
            drawn += 1
            // In the order asked: the helper's queue finishes frames in the order submitted.
            carried[i] = wall.push(surfaces[i], visibleWidth: Int32(options.size), visibleHeight: Int32(options.size))
            shown = i
            asked[i] = nil
        } else if let e = m["error"] as? String {
            errors.append(e)
            if ready.isEmpty { report() }
        } else if let e = m["gpuError"] as? String, errors.count < 20 {
            errors.append(e)
        }
    }

    /// The display's refresh: a frame asked for, if fewer than `inFlight` are on their way,
    /// into a surface the wall is done with and no asked frame is headed for. One a refresh,
    /// so the helper is never asked ahead of the screen.
    @objc private func tick(_ link: CADisplayLink) {
        guard asked.count < options.inFlight else { return }
        let busy = Set(wall.busy().map { $0.uint32Value })
        // The oldest surface first, so the one the wall shows now is the last one reused.
        let order = carried.indices.sorted { carried[$0] < carried[$1] }
        guard let free = order.first(where: { asked[$0] == nil && (carried[$0] == 0 || !busy.contains(carried[$0])) }) else { busyWaits += 1; return }
        asked[free] = CACurrentMediaTime()
        send(["draw": free])
    }

    private func median(_ a: [Double]) -> Double {
        let s = a.sorted()
        return s.isEmpty ? 0 : s[s.count / 2]
    }

    private func report() {
        link?.invalidate()
        let seconds = started > 0 ? CACurrentMediaTime() - started : 0
        // The first frames build pipelines; the medians are of the rest.
        let skip = { (a: [Double]) in Array(a.dropFirst(min(10, a.count / 4))) }
        var wallState: [String: Any] = [:]
        for (k, v) in wall.stateAndReset(false) { wallState[k] = v }
        // A refresh the wall took nothing new on is a missed refresh: the cadence a viewer sees.
        let vsyncs = (wallState["vsyncs"] as? NSNumber)?.doubleValue ?? 0
        let repeats = (wallState["repeats"] as? NSNumber)?.doubleValue ?? 0
        let out: [String: Any] = [
            "grid": options.grid, "size": options.size, "steps": options.steps, "inFlight": options.inFlight, "seconds": seconds,
            "frames": drawn, "framesPerSecond": seconds > 0 ? Double(drawn) / seconds : 0,
            "refreshHz": vsyncs > 0 && seconds > 0 ? vsyncs / seconds : 0,
            "missedPerMinute": seconds > 0 ? repeats * 60 / seconds : 0,
            "encodeMs": median(skip(encodes)), "gpuFrameMs": median(skip(gpuGaps)), "askedToDrawnMs": median(skip(turns)),
            "busyWaits": busyWaits, "ready": ready, "errors": errors,
            "wall": wallState.filter { JSONSerialization.isValidJSONObject([$0.value]) },
        ]
        if let data = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: options.out)
        }
        if let url = options.png, let i = shown { writePNG(surfaces[i], to: url) }
        send(["quit": true])
        wall.close()
        finished(errors.isEmpty && drawn > 0 ? 0 : 1)
    }

    /// The surface's own bytes, as the wall reads them: the frame on the layer, not a copy made
    /// for showing. (A capture of the window itself needs Screen Recording, which a run from a
    /// shell may not have.)
    private func writePNG(_ surface: IOSurfaceRef, to url: URL) {
        IOSurfaceLock(surface, .readOnly, nil)
        defer { IOSurfaceUnlock(surface, .readOnly, nil) }
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface), row = IOSurfaceGetBytesPerRow(surface)
        let data = Data(bytes: IOSurfaceGetBaseAddress(surface), count: row * h)
        let info = CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        guard let provider = CGDataProvider(data: data as CFData),
              let image = CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: row, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: info, provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
              let dest = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil) else { return }
        CGImageDestinationAddImage(dest, image, nil)
        CGImageDestinationFinalize(dest)
    }

    private func childEnded(_ status: Int32) {
        if link != nil, drawn == 0 {
            errors.append("the helper ended (\(status)) before it drew a frame")
            report()
        }
    }
}

/// The window's view: the wall's layer, its drawable the size of the frames, so the wall
/// presents them pixel for pixel and the numbers are the plate's, not a scaler's.
private final class DawnPlateView: NSView {
    init(layer metal: CAMetalLayer, pixels: CGFloat) {
        super.init(frame: .zero)
        wantsLayer = true
        layer = metal
        metal.drawableSize = CGSize(width: pixels, height: pixels)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }
}
#endif
