#if canImport(AppKit)
import AppKit
import CGMetalWall
import ChromaGlassShellCore
import QuartzCore

/// The projector drawn by Metal (PLAN.md 13-native-1b): a window of the app's own with a
/// CAMetalLayer in it, and the Metal wall (native/metal, `CGMetalWall`) presenting the
/// show's frames on it, enlarged by MetalFX, on the projector screen's own display link.
///
/// Where the frames come from. The system's web engine draws the plate in its own GPU
/// process and hands no surface out of the page, so there is no way to share the frame.
/// The page copies it instead (src/lib/metalProjector.ts): the canvas it just drew is
/// copied on the GPU into a buffer the CPU can read, and when the read is ready the
/// bytes go through the app's own URL scheme (FrameDoor, route `projector`) to here,
/// where `pushPixels:` copies them into one of the wall's own IOSurfaces. One copy out
/// of the GPU, two through memory. That is the cost of the page drawing the plate, and
/// 13-native-6 (the plate outside the page) is what takes it away.
///
/// What that measured on the Air, 2026-11-28 (~/cg-scratch/native-projector/RESULTS.md),
/// and why this is a choice beside the web-view projector and not its replacement:
///
///  - With the show at 60 frames a second (256² grid), every frame arrived, the wall
///    showed 56 to 60 a second at 1280 x 720 enlarged to 1920 x 1080, and the show lost
///    nothing (60.0 frames a second, no late steps in 3661). The web engine's process
///    worked harder (36 to 46% of a core against 22% for the web-view projector), and the
///    main thread here spent under 0.01 ms a frame.
///  - With the show held up by its own GPU work (512², 26 frames a second), each read
///    waited ~205 ms behind the show's queue: 11 to 14 frames a second reached the wall,
///    270 ms late. The web-view projector is better there. So the page counts what it
///    sent against what it drew and says so when the wall falls behind.
///  - Draw to glass took 73 to 87 ms against an estimated 30 to 50 ms in a web view, ~55
///    of it the display link's own lead of three refreshes (PLAN 13.8d).
///
/// The size the page draws at for this wall is two thirds of the projector screen, so
/// MetalFX's spatial scaler has a third to make up, capped at 1920 x 1080 (`stageFor`):
/// a 4K projector gets 1920 x 1080 enlarged to 3840 x 2160, which is 8.3 MB a frame and
/// not 33.
///
/// A frame on the wire is a 32-byte header and the rows, little endian:
/// `u32 magic 'CGF1' · u32 frame · u32 width · u32 height · u32 bytesPerRow · u32 0 ·
/// f64 the page's send time (performance.timeOrigin + performance.now(), ms)`, then
/// `height` rows of `bytesPerRow` bytes of BGRA, each row padded to 256 bytes as
/// WebGPU's copyTextureToBuffer lays them out.
@available(macOS 14.0, *)
final class MetalProjector: NSObject {
    static let route = "projector"
    static let headerBytes = 32
    private static let magic: UInt32 = 0x3146_4743 // "CGF1"
    static let maxStage = (width: 1920, height: 1080)
    /// The rehearsal window's size in points, with no wall plugged in: 1920 x 1080 pixels
    /// on a Retina screen, so the page draws 1280 x 720, the size that was measured.
    static let rehearsal = NSSize(width: 960, height: 540)

    let window: NSWindow
    /// The size the page is asked to draw at, in pixels: two thirds of the screen the
    /// window opened on when it covers it, of the window when it is a rehearsal window.
    let stage: (width: Int, height: Int)
    /// Whether the window covered a wall when it opened (a projector) or is a window on the show's screen.
    let fills: Bool
    /// The receiver's own queue: every frame is copied on it, never on the main thread.
    let queue = DispatchQueue(label: "art.chromaglass.metal-projector", qos: .userInteractive)
    /// Told on the main thread when the window goes, whoever closed it.
    var closed: (() -> Void)?

    private let layer: CAMetalLayer
    private let wall: CGMetalWall
    private let projectors: Projectors
    private var stats = Stats() // on `queue`
    private var shut = false
    /// On `queue`: the ray tracer draws this wall, so the page's frames are not put on it.
    private var raysOwn = false

    private struct Stats {
        var received = 0, refused = 0, bad = 0, gaps = 0
        /// Page frames let go because the rays draw this wall (RayShow.swift, PLAN 52-13d).
        var yielded = 0
        var lastFrame: UInt32 = 0
        var copyMs = 0.0, latencyMs = 0.0, latencyMax = 0.0
        var size = ""
    }

    /// What this Mac can do: Metal and a display link at least. MetalFX is the wall's to fall back from.
    static var supported: Bool {
        let can = CGMetalWallSupported()
        return (can["metal"] as? NSNumber)?.boolValue == true && (can["displayLink"] as? NSNumber)?.boolValue == true
    }

    /// Two thirds of `pixels` each way, inside `maxStage`, even on both sides.
    static func stageFor(_ pixels: CGSize) -> (width: Int, height: Int) {
        let w = max(2, pixels.width * 2 / 3), h = max(2, pixels.height * 2 / 3)
        let k = min(1, CGFloat(maxStage.width) / w, CGFloat(maxStage.height) / h)
        let even = { (x: CGFloat) in max(2, Int((x * k / 2).rounded()) * 2) }
        return (even(w), even(h))
    }

    /// The window is the projector list's (Projectors.swift, PLAN 13-native-2e), like the
    /// web-view projector's: it opens covering the wall `Screens.wall` picks, or as a
    /// rehearsal window with none, and from then on a pulled cable parks it, a wall
    /// plugged in takes it back up, and the show's window closing takes it down. This
    /// side only keeps the layer's drawable the size of what the window shows now
    /// (`WallView`); the wall letterboxes the frame into it.
    init?(projectors: Projectors) {
        self.projectors = projectors
        let surface = CAMetalLayer()
        layer = surface
        let view = WallView(layer: surface, size: MetalProjector.rehearsal)
        let made = projectors.makeOnWall(content: view, size: MetalProjector.rehearsal)
        window = made
        let covers = made.styleMask == [.borderless]
        fills = covers
        let screen = made.screen ?? NSScreen.main
        let scale = made.backingScaleFactor > 0 ? made.backingScaleFactor : 2
        let shown = covers ? (screen?.frame.size ?? made.frame.size) : made.contentLayoutRect.size
        stage = MetalProjector.stageFor(CGSize(width: shown.width * scale, height: shown.height * scale))
        view.fit()
        guard let wall = CGMetalWall(layer: surface, refreshRate: Double(screen?.maximumFramesPerSecond ?? 60), mode: .metalFX) else {
            projectors.close(made)
            return nil
        }
        self.wall = wall
        super.init()
        window.isOpaque = true
        window.hidesOnDeactivate = false
    }

    func close() {
        guard !shut else { return }
        shut = true
        // A frame being copied on the receiver's queue finishes before the wall lets its
        // surfaces go: `pushPixels:` and `close` must not meet (one thread at a time).
        queue.sync {}
        wall.close()
        // The list's own close: a window in macOS's full screen must leave it before it
        // will close (measured with 13-native-2b). The show window hears it close and
        // calls `wentAway`.
        projectors.close(window)
    }

    /// The window has closed, by the page, the app or a hand on its close button
    /// (ShowWindow's `windowWillClose`, which also takes it off the projector list).
    func wentAway() {
        if !shut { shut = true; queue.sync {}; wall.close() }
        closed?()
    }

    // MARK: What the page is told, and what the check reads

    func info() -> [String: Any] {
        ["open": !shut, "width": stage.width, "height": stage.height, "fills": fills,
         "screenHz": window.screen?.maximumFramesPerSecond ?? 0,
         "output": [Int(layer.drawableSize.width), Int(layer.drawableSize.height)]]
    }

    /// The receiver's counts and the wall's, both reset when `reset`.
    func state(reset: Bool) -> [String: Any] {
        let mine: [String: Any] = queue.sync {
            let s = stats
            if reset { stats = Stats(); stats.lastFrame = s.lastFrame }
            let n = Double(max(1, s.received))
            return ["received": s.received, "refused": s.refused, "bad": s.bad, "gaps": s.gaps, "size": s.size, "yielded": s.yielded,
                    "copyMsMean": s.copyMs / n, "latencyMsMean": s.latencyMs / n, "latencyMsMax": s.latencyMax]
        }
        return ["receiver": mine, "wall": wall.stateAndReset(reset)]
    }

    /// What the wall last drew, in four numbers, for a check: its size, its brightest
    /// channel and the share of pixels lit (any channel above 8 of 255), from every
    /// 16th pixel. Nil on the first ask: the wall's snapshot is the frame drawn after
    /// it was asked for (CGMetalWall.h), so a check asks, waits a refresh, asks again.
    func look() -> [String: Any]? {
        // The projector's wall is 8-bit; a half-float snapshot (an extended layer, 6b-21) is
        // not bytes to read this way, so it is refused rather than misread.
        guard let shot = wall.snapshot(), (shot["format"] as? String ?? "bgra8") == "bgra8", let data = shot["data"] as? Data,
              let w = (shot["width"] as? NSNumber)?.intValue, let h = (shot["height"] as? NSNumber)?.intValue, w > 0, h > 0 else { return nil }
        var brightest = 0, lit = 0, seen = 0
        data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            let px = raw.bindMemory(to: UInt8.self)
            var i = 0
            while i + 3 < px.count {
                let hi = max(px[i], px[i + 1], px[i + 2])
                brightest = max(brightest, Int(hi))
                if hi > 8 { lit += 1 }
                seen += 1
                i += 64
            }
        }
        return ["width": w, "height": h, "max": brightest, "lit": Double(lit) / Double(max(1, seen))]
    }

    // MARK: A frame, onto the wall (on `queue`, from FrameDoor)

    /// The wall given to the rays (PLAN 52-13d) or given back to the page's frames.
    func raysDraw(_ on: Bool) { queue.async { self.raysOwn = on } }

    /// A frame the rays drew, BGRA rows, onto the wall: on this queue, so it never meets `close`.
    /// Zero when the wall is shut or all four of its surfaces are still on the screen's way.
    func push(_ base: UnsafeRawPointer, width: Int, height: Int, bytesPerRow: Int) -> UInt32 {
        queue.sync {
            guard !shut else { return 0 }
            return wall.pushPixels(base.assumingMemoryBound(to: UInt8.self), width: Int32(width), height: Int32(height), bytesPerRow: Int32(bytesPerRow))
        }
    }

    func take(_ data: Data) {
        let arrived = Date().timeIntervalSince1970 * 1000
        if raysOwn { stats.yielded += 1; return }
        guard !shut, data.count >= Self.headerBytes else { stats.bad += 1; return }
        data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            let u32 = { (at: Int) in raw.loadUnaligned(fromByteOffset: at, as: UInt32.self).littleEndian }
            let sent = Double(bitPattern: raw.loadUnaligned(fromByteOffset: 24, as: UInt64.self).littleEndian)
            let (number, width, height, stride) = (u32(4), Int(u32(8)), Int(u32(12)), Int(u32(16)))
            guard u32(0) == Self.magic, width > 0, height > 0, width <= 8192, height <= 8192, stride >= width * 4,
                  raw.count >= Self.headerBytes + stride * height,
                  let base = raw.baseAddress?.advanced(by: Self.headerBytes).assumingMemoryBound(to: UInt8.self)
            else { stats.bad += 1; return }
            let t0 = DispatchTime.now().uptimeNanoseconds
            // Into one of the wall's four surfaces, one memcpy when the rows line up (they
            // do at the sizes `stageFor` gives: 256 divides 4 x 1280 and 4 x 1920). Zero
            // when all four are still on the screen's way: the frame is let go and counted,
            // the newest that follows will be taken.
            let seq = wall.pushPixels(base, width: Int32(width), height: Int32(height), bytesPerRow: Int32(stride))
            if seq == 0 { stats.refused += 1; return }
            stats.copyMs += Double(DispatchTime.now().uptimeNanoseconds - t0) / 1e6
            stats.received += 1
            if sent > 0 {
                let late = arrived - sent
                stats.latencyMs += late
                stats.latencyMax = max(stats.latencyMax, late)
            }
            if stats.lastFrame != 0, number > stats.lastFrame + 1 { stats.gaps += Int(number - stats.lastFrame - 1) }
            stats.lastFrame = number
            stats.size = "\(width)x\(height)"
        }
    }

}

/// The projector window's view: the wall's CAMetalLayer, its drawable kept the size of
/// the view in pixels, whatever the window is doing (covering a wall, parked in a corner,
/// moved to another screen with another scale). AppKit sizes a layer it hosts to the
/// view's points and leaves the drawable alone, so the view says it again on every layout.
private final class WallView: NSView {
    private let metal: CAMetalLayer

    init(layer: CAMetalLayer, size: NSSize) {
        metal = layer
        super.init(frame: NSRect(origin: .zero, size: size))
        wantsLayer = true
        self.layer = layer
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func layout() { super.layout(); fit() }
    override func viewDidChangeBackingProperties() { super.viewDidChangeBackingProperties(); fit() }

    func fit() {
        let scale = window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2
        metal.contentsScale = scale
        metal.drawableSize = CGSize(width: max(1, bounds.width * scale), height: max(1, bounds.height * scale))
    }
}

/// The choice, in the View menu: "Projector Drawn by Metal". Off by default; kept across
/// launches in this launch's own show.json (ProjectorChoice.swift says why there and not in
/// the defaults, 13-native-6g-3). It is the Mac app's because only the Mac app has it, and the
/// page reads it when the show is sent to the wall (the phone's Send to wall included, which
/// asks the same show). `CG_METAL_PROJECTOR=1` in the environment turns it on for one run, and
/// `=0` off, held in memory and never written.
final class MetalProjectorChoice: NSObject {
    private let rule: ProjectorChoice
    private let changed: (Bool) -> Void
    private var item: NSMenuItem?
    private let forced = ProjectorChoice.forced(environment: ProcessInfo.processInfo.environment)

    var chosen: Bool { rule.chosen(forced: forced) }

    /// The choice kept in `dataDir`'s show.json. A launch on the app's own folder (no
    /// `CHROMAGLASS_USER_DATA`) carries the old defaults key over once and takes it out; a
    /// check's launch on a folder of its own neither reads it nor removes it.
    init(dataDir: URL, changed: @escaping (Bool) -> Void) {
        rule = ProjectorChoice(store: ShowStore(dataDir: dataDir))
        self.changed = changed
        super.init()
        let defaults = UserDefaults.standard
        if ProcessInfo.processInfo.environment["CHROMAGLASS_USER_DATA"] == nil, defaults.object(forKey: ProjectorChoice.oldKey) != nil {
            rule.adopt(old: defaults.bool(forKey: ProjectorChoice.oldKey))
            defaults.removeObject(forKey: ProjectorChoice.oldKey)
        }
    }

    /// The item, at the foot of the View menu. Absent where this Mac cannot draw with Metal.
    func install() {
        guard #available(macOS 14.0, *), MetalProjector.supported,
              let view = NSApp.mainMenu?.items.first(where: { $0.submenu?.title == "View" })?.submenu else { return }
        view.addItem(.separator())
        let made = NSMenuItem(title: "Projector Drawn by Metal", action: #selector(toggle(_:)), keyEquivalent: "")
        made.target = self
        made.state = chosen ? .on : .off
        view.addItem(made)
        item = made
    }

    /// The performer's word (the item, or the page's switch). Under the run's word it is kept
    /// for the next launch, and this run goes on playing what the run was told.
    func set(_ on: Bool) {
        rule.set(on)
        item?.state = chosen ? .on : .off
        changed(chosen)
    }

    @objc private func toggle(_ sender: NSMenuItem) { set(!chosen) }
}
#endif
