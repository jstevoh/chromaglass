#if canImport(AppKit)
import AppKit
import CGMetalWall
import IOSurface
import Network
import QuartzCore
import WebKit

/// The projector on Metal (PLAN.md 13-native-1b, the measurement): the show's frames
/// read back out of the web view by the page itself (Resources/metal-mirror.js), carried
/// to this process, copied into an IOSurface and handed to the Metal wall
/// (native/metal, `CGMetalWall`), which presents them on a CAMetalLayer of its own,
/// through MetalFX when the frame is smaller than the window.
///
/// Off unless `CG_METAL_PROJECTOR` names a transport, so the app's own path is unchanged:
///
///  - `ws`: a WebSocket on 127.0.0.1 at a port the system picks (Network.framework).
///    One binary message a frame.
///  - `scheme`: the page POSTs each frame to `cgframe://frame` (a WKURLSchemeHandler).
///
/// A frame is a 32-byte header and the rows, little endian:
/// `u32 magic 'CGF1' · u32 frame · u32 width · u32 height · u32 bytesPerRow · u32 0 ·
/// f64 the page's send time (performance.timeOrigin + performance.now(), ms)`, then
/// `height` rows of `bytesPerRow` bytes, BGRA, the row padded to 256 as WebGPU's
/// copyTextureToBuffer wants it. The surfaces are made with that same row pitch, so
/// the copy is one memcpy per region of the message.
///
/// `CG_METAL_OUT=WxH` is the layer's drawable size in pixels (default 1920x1080).
final class MetalProjector: NSObject, WKURLSchemeHandler {
    enum Transport: String { case ws, scheme }

    struct Options {
        var transport: Transport
        var output: (width: Int, height: Int)

        static func fromEnvironment(_ env: [String: String] = ProcessInfo.processInfo.environment) -> Options? {
            guard let name = env["CG_METAL_PROJECTOR"], let transport = Transport(rawValue: name) else { return nil }
            var output = (width: 1920, height: 1080)
            if let size = env["CG_METAL_OUT"]?.split(separator: "x").compactMap({ Int($0) }), size.count == 2, size[0] > 0, size[1] > 0 {
                output = (size[0], size[1])
            }
            return Options(transport: transport, output: output)
        }
    }

    static let scheme = "cgframe"
    static let headerBytes = 32
    private static let magic: UInt32 = 0x3146_4743 // "CGF1"
    private static let poolDepth = 4

    let options: Options
    let window: NSWindow
    private let layer = CAMetalLayer()
    private let wall: CGMetalWall
    /// Everything below is the receiver's, on this queue.
    private let queue = DispatchQueue(label: "chromaglass.metal-projector", qos: .userInteractive)
    private var listener: NWListener?
    private var portNumber: UInt16 = 0
    private var pool: [Slot] = []
    private var stats = Stats()
    private var stoppedTasks = Set<ObjectIdentifier>()

    private final class Slot {
        let surface: IOSurface
        let width: Int, height: Int, bytesPerRow: Int
        var seq: UInt32?
        init(surface: IOSurface, width: Int, height: Int, bytesPerRow: Int) {
            self.surface = surface; self.width = width; self.height = height; self.bytesPerRow = bytesPerRow
        }
    }

    private struct Stats {
        var received = 0
        var bytes = 0
        var bad = 0
        var noSurface = 0
        var connections = 0
        var copyMs: [Double] = []
        var latencyMs: [Double] = []
        var lastFrame: UInt32 = 0
        var gaps = 0
        var size = ""
    }

    init?(options: Options) {
        guard #available(macOS 14.0, *) else { return nil }
        self.options = options
        let screen = NSScreen.main ?? NSScreen.screens.first
        let scale = screen?.backingScaleFactor ?? 2
        let points = NSSize(width: CGFloat(options.output.width) / scale, height: CGFloat(options.output.height) / scale)
        let visible = screen?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        // Bottom right of the screen, so the show's own window stays mostly in view: a
        // web view the system finds covered is throttled, and that would be measured.
        let rect = NSRect(x: visible.maxX - points.width, y: visible.minY, width: points.width, height: points.height)

        layer.contentsScale = scale
        layer.drawableSize = CGSize(width: options.output.width, height: options.output.height)
        let hz = Double(screen?.maximumFramesPerSecond ?? 60)
        guard let wall = CGMetalWall(layer: layer, refreshRate: hz, mode: .metalFX) else { return nil }
        self.wall = wall

        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable], backing: .buffered, defer: false)
        super.init()
        let view = NSView(frame: NSRect(origin: .zero, size: points))
        view.layer = layer
        view.wantsLayer = true
        window.title = "ChromaGlass Projector (Metal, \(options.transport.rawValue))"
        window.backgroundColor = .black
        window.isReleasedWhenClosed = false
        window.contentView = view
        window.setFrame(window.frameRect(forContentRect: rect), display: true)
        // The drawable is set again after the view is up: AppKit may size a hosted layer to its view.
        layer.drawableSize = CGSize(width: options.output.width, height: options.output.height)
        window.orderFront(nil)

        if options.transport == .ws { listen() }
    }

    func close() {
        listener?.cancel()
        wall.close()
        window.close()
    }

    // MARK: What the page is told, and what the check reads

    /// For the page: where to send. The port is 0 until the listener is up; the page asks again.
    func info() -> [String: Any] {
        let port = queue.sync { portNumber }
        return ["transport": options.transport.rawValue, "port": Int(port), "scheme": Self.scheme,
                "width": options.output.width, "height": options.output.height,
                "screenHz": NSScreen.main?.maximumFramesPerSecond ?? 0,
                "scale": NSScreen.main?.backingScaleFactor ?? 0,
                "builtIn": window.screen.map(Self.isBuiltIn) ?? false]
    }

    /// The receiver's counts and the wall's, and both reset when `reset`.
    func state(reset: Bool) -> [String: Any] {
        let mine: [String: Any] = queue.sync {
            let s = stats
            if reset { stats = Stats(); stats.lastFrame = s.lastFrame }
            return ["received": s.received, "bytes": s.bytes, "bad": s.bad, "noSurface": s.noSurface,
                    "gaps": s.gaps, "connections": s.connections, "size": s.size,
                    "copyMs": Self.summary(s.copyMs), "latencyMs": Self.summary(s.latencyMs)]
        }
        return ["receiver": mine, "wall": wall.stateAndReset(reset)]
    }

    private static func summary(_ xs: [Double]) -> [String: Double] {
        guard !xs.isEmpty else { return ["n": 0] }
        let sorted = xs.sorted()
        let p95 = sorted[min(sorted.count - 1, Int(Double(sorted.count) * 0.95))]
        return ["n": Double(xs.count), "mean": xs.reduce(0, +) / Double(xs.count), "p95": p95, "max": sorted.last!]
    }

    private static func isBuiltIn(_ screen: NSScreen) -> Bool {
        guard let id = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID else { return false }
        return CGDisplayIsBuiltin(id) != 0
    }

    // MARK: Transport A, the WebSocket

    private func listen() {
        do {
            let ws = NWProtocolWebSocket.Options()
            ws.autoReplyPing = true
            ws.maximumMessageSize = 64 << 20
            let params = NWParameters.tcp
            params.defaultProtocolStack.applicationProtocols.insert(ws, at: 0)
            params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
            let listener = try NWListener(using: params)
            listener.stateUpdateHandler = { [weak self, weak listener] state in
                guard let self else { return }
                switch state {
                case .ready: self.portNumber = listener?.port?.rawValue ?? 0
                case .failed(let error): NSLog("ChromaGlass: the frame socket failed: %@", String(describing: error))
                default: break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                guard let self else { return }
                self.stats.connections += 1
                connection.start(queue: self.queue)
                self.receive(on: connection)
            }
            listener.start(queue: queue)
            self.listener = listener
        } catch {
            NSLog("ChromaGlass: the frame socket could not be made: %@", String(describing: error))
        }
    }

    private func receive(on connection: NWConnection) {
        connection.receiveMessage { [weak self] data, context, _, error in
            guard let self else { return }
            let meta = context?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata
            if let data, meta?.opcode == .binary { self.frame(data) }
            if error == nil, meta?.opcode != .close { self.receive(on: connection) } else { connection.cancel() }
        }
    }

    // MARK: Transport B, the scheme handler

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let body = urlSchemeTask.request.httpBody ?? Self.drain(urlSchemeTask.request.httpBodyStream)
        let id = ObjectIdentifier(urlSchemeTask)
        // Answered once the frame is in its surface, so a pending fetch is the page's backpressure.
        queue.async { [weak self] in
            guard let self else { return }
            if let body { self.frame(body) } else { self.stats.bad += 1 }
            DispatchQueue.main.async {
                let stopped = self.queue.sync { self.stoppedTasks.remove(id) != nil }
                guard !stopped, let url = urlSchemeTask.request.url else { return }
                let response = HTTPURLResponse(url: url, statusCode: 204, httpVersion: "HTTP/1.1",
                                               headerFields: ["Access-Control-Allow-Origin": "*"])!
                urlSchemeTask.didReceive(response)
                urlSchemeTask.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        let id = ObjectIdentifier(urlSchemeTask)
        queue.async { [weak self] in self?.stoppedTasks.insert(id) }
    }

    private static func drain(_ stream: InputStream?) -> Data? {
        guard let stream else { return nil }
        stream.open()
        defer { stream.close() }
        var out = Data()
        var chunk = [UInt8](repeating: 0, count: 1 << 20)
        while true {
            let n = stream.read(&chunk, maxLength: chunk.count)
            if n <= 0 { break }
            out.append(chunk, count: n)
        }
        return out
    }

    // MARK: A frame, into a surface, onto the wall (on `queue`)

    private func frame(_ data: Data) {
        let arrived = Date().timeIntervalSince1970 * 1000
        guard data.count >= Self.headerBytes else { stats.bad += 1; return }
        var header = [UInt8](repeating: 0, count: Self.headerBytes)
        data.copyBytes(to: &header, from: data.startIndex ..< data.startIndex + Self.headerBytes)
        let u32 = { (at: Int) in header.withUnsafeBytes { $0.loadUnaligned(fromByteOffset: at, as: UInt32.self).littleEndian } }
        let sent = header.withUnsafeBytes { Double(bitPattern: $0.loadUnaligned(fromByteOffset: 24, as: UInt64.self).littleEndian) }
        let (number, width, height, bytesPerRow) = (u32(4), Int(u32(8)), Int(u32(12)), Int(u32(16)))
        guard u32(0) == Self.magic, width > 0, height > 0, bytesPerRow >= width * 4,
              data.count >= Self.headerBytes + bytesPerRow * height else { stats.bad += 1; return }

        let t0 = DispatchTime.now().uptimeNanoseconds
        guard let slot = freeSlot(width: width, height: height, bytesPerRow: bytesPerRow) else { stats.noSurface += 1; return }
        let surface = slot.surface
        surface.lock(options: [], seed: nil)
        let base = surface.baseAddress
        if surface.bytesPerRow == bytesPerRow {
            // One copy per region of the message (Network hands over a frame in pieces).
            var at = 0
            let skip = Self.headerBytes, total = bytesPerRow * height
            for region in data.regions {
                region.withUnsafeBytes { raw in
                    let lo = max(at, skip), hi = min(at + raw.count, skip + total)
                    if hi > lo { memcpy(base + (lo - skip), raw.baseAddress! + (lo - at), hi - lo) }
                }
                at += region.count
            }
        } else {
            data.withUnsafeBytes { raw in
                for row in 0 ..< height {
                    memcpy(base + row * surface.bytesPerRow, raw.baseAddress! + Self.headerBytes + row * bytesPerRow, width * 4)
                }
            }
        }
        surface.unlock(options: [], seed: nil)
        let copied = Double(DispatchTime.now().uptimeNanoseconds - t0) / 1e6
        slot.seq = wall.push(surface, visibleWidth: Int32(width), visibleHeight: Int32(height))

        stats.received += 1
        stats.bytes += data.count
        stats.copyMs.append(copied)
        if sent > 0 { stats.latencyMs.append(arrived - sent) }
        if stats.lastFrame != 0, number > stats.lastFrame + 1 { stats.gaps += Int(number - stats.lastFrame - 1) }
        stats.lastFrame = number
        stats.size = "\(width)x\(height)"
    }

    /// A surface of this shape the wall is not still reading, made when the pool has room.
    private func freeSlot(width: Int, height: Int, bytesPerRow: Int) -> Slot? {
        let busy = Set(wall.busy().map { $0.uint32Value })
        pool.removeAll { $0.width != width || $0.height != height || $0.bytesPerRow != bytesPerRow }
        if let slot = pool.first(where: { $0.seq.map { !busy.contains($0) } ?? true }) { return slot }
        guard pool.count < Self.poolDepth else { return nil }
        let props: [IOSurfacePropertyKey: Any] = [
            .width: width, .height: height, .bytesPerElement: 4, .bytesPerRow: bytesPerRow,
            .pixelFormat: kCVPixelFormatType_32BGRA,
        ]
        guard let surface = IOSurface(properties: props) else { return nil }
        let slot = Slot(surface: surface, width: width, height: height, bytesPerRow: bytesPerRow)
        pool.append(slot)
        return slot
    }
}
#endif
