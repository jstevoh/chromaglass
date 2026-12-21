import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// NDI® Out in the native app (PLAN.md 13.3-7, Gate A row 23): the Show menu's switch,
/// the library it loads and the sender it feeds, with no window in it so a terminal can
/// drive the whole road against the stand-in library (`cgshell-probe ndi`, checked by
/// `npm run macshell -- --core`).
///
/// NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
///
/// The Electron app does this in three places: `desktop/ndi.js` (the switch and the state
/// the menu, the page and the phone read), `desktop/ndiHelper.js` (a utility process that
/// takes the page's frames off a MessagePort) and `desktop/ndiSender.js` with
/// `desktop/libndi.js` (libndi itself, through koffi). Here it is one class, because the
/// reason for the helper process there is not a reason here: Electron's main process also
/// draws the menu and runs the projector, and was not to carry 250 MB a second of frames,
/// so they went straight from the page to a process of their own. In the native app the
/// frames arrive through the app's byte door (`cgframe://frame/ndi`, FrameDoor.swift) on a
/// serial queue of their own, off the main thread, and libndi is called there. What a
/// helper process would add (a crash in libndi that leaves the show standing) is weighed
/// in the log entry of 13.3-7; the Electron helper has not crashed in any run on record.
///
/// What the page sends is the Electron page's frame (src/lib/ndiOut.ts, unchanged), which
/// the bridge (Resources/bridge.js, `ndi`) takes off the MessagePort and POSTs with a
/// header of 28 bytes in front (`NdiFrame`), since the byte door hands over the body
/// alone. Everything the state says, and every word the menu shows, is the Electron
/// app's, so the page, the phone and `scripts/desktop-ndi.mjs` read either app the same.
public enum NdiText {
    /// NDI's SDK asks for a link to ndi.video beside every place NDI is chosen, and its
    /// trademark line near the mark (desktop/ndi.js `NDI_LINK`, `NDI_TRADEMARK`).
    public static let link = "https://ndi.video/"
    public static let trademark = "NDI® is a registered trademark of Vizrt NDI AB"
    public static let proOnly = "NDI Out is part of ChromaGlass Pro"
    public static let outTitle = "NDI® Out (Pro)"
    public static let aboutTitle = "About NDI® (ndi.video)…"
    public static let idle = "Sends the plate to Resolume, OBS, vMix and any NDI® app on this network"
    public static let starting = "Starting NDI…"
    public static let sourceName = "ChromaGlass"
    /// The About box's credits line (desktop/main.js `setAboutPanelOptions`).
    public static var credits: String { "\(trademark). \(link)" }
}

/// The state as `desktop/ndi.js` keeps it, field for field (`globalThis.__chromaglassNdi`).
public struct NdiState: Equatable {
    public var on = false
    public var loaded: Bool? = nil
    public var from: String? = nil
    public var version: String? = nil
    public var serving = false
    public var name: String? = nil
    public var source: String? = nil
    public var receivers = 0
    public var received = 0
    public var sent = 0
    public var dropped = 0
    public var refused: [String: Int] = [:]
    public var sendMs = 0.0
    public var width = 0
    public var height = 0
    public var format: String? = nil
    public var fps = 0.0
    public var error: String? = nil
    public init() {}

    public var json: [String: Any] {
        func or(_ v: Any?) -> Any { v ?? NSNull() }
        return [
            "on": on, "loaded": or(loaded), "from": or(from), "version": or(version), "serving": serving,
            "name": or(name), "source": or(source), "receivers": receivers, "received": received, "sent": sent,
            "dropped": dropped, "refused": refused, "sendMs": sendMs, "width": width, "height": height,
            "format": or(format), "fps": fps, "error": or(error),
        ]
    }

    /// The menu's line under the switch (desktop/main.js `ndiStatusLine`, line for line).
    public var statusLine: String {
        if let e = error { return e.count > 90 ? String(e.prefix(89)) + "…" : e }
        if !on { return NdiText.idle }
        if !serving { return NdiText.starting }
        let who = source ?? name ?? NdiText.sourceName
        let n = receivers == 0 ? "no receivers yet" : receivers == 1 ? "1 receiver" : "\(receivers) receivers"
        return "Sending as “\(who)” · \(n)"
    }
}

/// One frame as it crosses the byte door: a header of 28 little-endian bytes, then the
/// pixels, rows `stride` bytes apart.
///
///     0  "CGN1"
///     4  width            u32
///     8  height           u32
///    12  stride           u32   bytes from one row to the next
///    16  format           4 ASCII: BGRA, BGRX, RGBA or RGBX
///    20  fps x 1000       u32   29.97 is 29970
///    24  dropped before   u32   frames the bridge let go since the one before this
///
/// Why a header and not the message handler: the handler carries a body as JSON, and a
/// frame of 1920 x 1080 as an array of numbers is about 30 MB of text 30 times a second.
public struct NdiFrame {
    public static let headerSize = 28
    public static let magic: [UInt8] = Array("CGN1".utf8)
    public static let formats = ["BGRA", "BGRX", "RGBA", "RGBX"]
    public let width: Int
    public let height: Int
    public let stride: Int
    public let format: String
    public let fps: Double
    public let droppedBefore: Int

    /// The header read, or why the frame cannot be sent, in the word ndiSender.js's
    /// `refusal` uses: `empty` (no header: a body lost in transit), `format`, `size`
    /// (no width, no height, rows narrower than the width) or `short` (fewer pixel bytes
    /// than stride x height: handed to C, it would be read past its end).
    public static func parse(_ body: Data) -> (frame: NdiFrame?, refusal: String?) {
        guard body.count >= headerSize else { return (nil, "empty") }
        let b = [UInt8](body.prefix(headerSize))
        guard Array(b[0..<4]) == magic else { return (nil, "empty") }
        func u32(_ at: Int) -> Int { Int(UInt32(b[at]) | UInt32(b[at + 1]) << 8 | UInt32(b[at + 2]) << 16 | UInt32(b[at + 3]) << 24) }
        let format = String(decoding: b[16..<20], as: UTF8.self)
        let f = NdiFrame(width: u32(4), height: u32(8), stride: u32(12), format: format, fps: Double(u32(20)) / 1000, droppedBefore: u32(24))
        guard formats.contains(format) else { return (f, "format") }
        guard f.width > 0, f.height > 0, f.stride >= f.width * 4 else { return (f, "size") }
        guard body.count - headerSize >= f.stride * f.height else { return (f, "short") }
        return (f, nil)
    }

    /// The header for these numbers, as the bridge writes it (the probe's frames use it).
    public static func header(width: Int, height: Int, stride: Int, format: String, fps: Double, droppedBefore: Int = 0) -> Data {
        var d = Data(magic)
        for v in [width, height, stride] { withUnsafeBytes(of: UInt32(v).littleEndian) { d.append(contentsOf: $0) } }
        d.append(contentsOf: Array(format.utf8.prefix(4)))
        for v in [Int((fps * 1000).rounded()), droppedBefore] { withUnsafeBytes(of: UInt32(v).littleEndian) { d.append(contentsOf: $0) } }
        return d
    }

    /// NDI's frame rate as a fraction: 29.97 as 30000/1001, anything else whole
    /// (desktop/ndiSender.js `send`).
    public var rate: (n: Int32, d: Int32) {
        abs(fps - 29.97) < 0.01 ? (30000, 1001) : (Int32(max(1, fps.rounded())), 1)
    }

    /// NDI's FourCC: the four characters in memory order, read as a little-endian u32.
    public var fourcc: UInt32 {
        let c = Array(format.utf8)
        return UInt32(c[0]) | UInt32(c[1]) << 8 | UInt32(c[2]) << 16 | UInt32(c[3]) << 24
    }
}

/// libndi, opened with dlopen and called through the functions its headers declare
/// (Processing.NDI.Send.h, v6). Looked for where `desktop/libndi.js` looks, in the same
/// order, each place named by where it came from so the menu can say what was tried.
public final class NdiLibrary {
    public struct Place: Equatable {
        public let path: String
        public let from: String
        public init(path: String, from: String) { self.path = path; self.from = from }
    }

    /// True when built for macOS: the default for `places`, which takes it as an argument so
    /// the check on Linux can ask for a Mac's list too and hold it to desktop/libndi.js's.
    public static var onMac: Bool {
        #if os(macOS)
        return true
        #else
        return false
        #endif
    }

    /// The library's file name on this platform.
    public static var fileName: String { fileName(mac: onMac) }
    static func fileName(mac: Bool) -> String { mac ? "libndi.dylib" : "libndi.so.6" }

    /// Every place libndi is looked for (desktop/libndi.js `libndiCandidates`): the
    /// variable a check sets, the copy packed in the app, the runtime NDI's installer
    /// names, and on a Mac where NDI Tools puts it.
    ///
    /// `packed` is the app's own word for how it was launched (`Launch.packed`, which a
    /// release build always says). A packed app reads its environment through the licence
    /// door's list, so `CHROMAGLASS_LIBNDI` is not a place it looks (PLAN.md 13-native-4d-3,
    /// LicenceDoor.swift says why). The filter is here, where the list is made, and not left
    /// to the caller handing in an environment it has already cleaned: NdiHost used to pass
    /// the process's environment straight through, which is how the variable stayed live in
    /// a packed app after the door had dropped it from the server's, and a rule that every
    /// caller has to remember is one the next caller forgets.
    public static func places(env: [String: String] = ProcessInfo.processInfo.environment, resources: URL?, mac: Bool = onMac, packed: Bool = false) -> [Place] {
        let env = packed ? LicenceDoor.decide(packed: true, environment: env).environment : env
        let name = fileName(mac: mac)
        var out: [Place] = []
        if let p = env["CHROMAGLASS_LIBNDI"], !p.isEmpty { out.append(Place(path: p, from: "CHROMAGLASS_LIBNDI")) }
        if let r = resources { out.append(Place(path: r.appendingPathComponent("ndi").appendingPathComponent(name).path, from: "app")) }
        if let d = env["NDI_RUNTIME_DIR_V6"], !d.isEmpty { out.append(Place(path: URL(fileURLWithPath: d).appendingPathComponent(name).path, from: "NDI_RUNTIME_DIR_V6")) }
        if mac { out.append(Place(path: "/usr/local/lib/libndi.dylib", from: "NDI Tools")) }
        return out
    }

    typealias Initialize = @convention(c) () -> Bool
    typealias Version = @convention(c) () -> UnsafePointer<CChar>?
    typealias SendCreate = @convention(c) (UnsafeRawPointer?) -> UnsafeMutableRawPointer?
    typealias SendDestroy = @convention(c) (UnsafeMutableRawPointer?) -> Void
    typealias SendVideo = @convention(c) (UnsafeMutableRawPointer?, UnsafeRawPointer?) -> Void
    typealias Connections = @convention(c) (UnsafeMutableRawPointer?, UInt32) -> Int32
    typealias SourceName = @convention(c) (UnsafeMutableRawPointer?) -> UnsafeRawPointer?

    let initialize: Initialize
    let versionFn: Version
    let sendCreate: SendCreate
    let sendDestroy: SendDestroy
    let sendVideo: SendVideo
    let connections: Connections
    let sourceName: SourceName
    public let place: Place

    private init?(handle: UnsafeMutableRawPointer, place: Place) {
        func sym<T>(_ name: String, _: T.Type) -> T? { dlsym(handle, name).map { unsafeBitCast($0, to: T.self) } }
        guard let a = sym("NDIlib_initialize", Initialize.self), let b = sym("NDIlib_version", Version.self),
              let c = sym("NDIlib_send_create", SendCreate.self), let d = sym("NDIlib_send_destroy", SendDestroy.self),
              let e = sym("NDIlib_send_send_video_v2", SendVideo.self), let f = sym("NDIlib_send_get_no_connections", Connections.self),
              let g = sym("NDIlib_send_get_source_name", SourceName.self) else { return nil }
        initialize = a; versionFn = b; sendCreate = c; sendDestroy = d; sendVideo = e; connections = f; sourceName = g
        self.place = place
    }

    public var version: String? { versionFn().map { String(cString: $0) } }

    /// The first place that holds a libndi, or why none did (`desktop/libndi.js`
    /// `loadNdi`: "NDI is not on this Mac" and every place tried, in words).
    public static func load(_ places: [Place]) -> (lib: NdiLibrary?, error: String?, tried: [String]) {
        var tried: [String] = []
        for p in places {
            guard FileManager.default.fileExists(atPath: p.path) else { tried.append("\(p.from): \(p.path) (not there)"); continue }
            guard let h = dlopen(p.path, RTLD_NOW | RTLD_LOCAL) else {
                tried.append("\(p.from): \(p.path) (\(dlerror().map { String(cString: $0) } ?? "did not open"))"); continue
            }
            guard let lib = NdiLibrary(handle: h, place: p) else { tried.append("\(p.from): \(p.path) (not a libndi)"); continue }
            return (lib, nil, tried)
        }
        return (nil, "NDI is not on this Mac", tried)
    }
}

/// The switch, the sender and the state, on whatever queue the caller keeps them on (the
/// app's NdiHost keeps them on the byte door's queue for NDI): not safe to call from two
/// threads at once, and needs no lock when it never is.
public final class NdiOut {
    public private(set) var state = NdiState()
    private let places: [NdiLibrary.Place]
    private let name: String
    private var lib: NdiLibrary?
    private var inst: UnsafeMutableRawPointer?
    /// Called after every change to the state, on the caller's queue.
    public var onChange: (NdiState) -> Void = { _ in }

    public init(places: [NdiLibrary.Place], name: String = NdiText.sourceName) {
        self.places = places
        self.name = name
    }

    deinit { close() }

    private func changed() { onChange(state) }

    /// On or off: nil when done, or why not in words (desktop/ndi.js `set`). Below Pro it
    /// stays off and says so, and nothing is loaded.
    @discardableResult
    public func set(_ on: Bool, pro: Bool) -> String? {
        guard on else { stop(); return nil }
        if inst != nil { return nil }
        guard pro else { state.on = false; state.error = NdiText.proOnly; changed(); return state.error }
        state = NdiState()
        state.on = true
        if lib == nil {
            let got = NdiLibrary.load(places)
            state.loaded = got.lib != nil
            guard let l = got.lib else {
                state.error = (got.error ?? "NDI is not on this Mac") + (got.tried.isEmpty ? "" : " (looked in: \(got.tried.joined(separator: "; ")))")
                changed()
                return nil
            }
            guard l.initialize() else {
                state.error = "NDI did not start on this machine (NDIlib_initialize said no: an unsupported CPU)"
                changed()
                return nil
            }
            lib = l
        }
        guard let l = lib else { return nil }
        state.loaded = true
        state.from = l.place.from
        state.version = l.version
        // NDIlib_send_create_t: name, groups, clock_video, clock_audio. The plate is
        // never clocked by NDI: the page sends at its own rate and NDI must not hold the
        // queue the frames arrive on to pace them (desktop/ndiSender.js says the same).
        let made: UnsafeMutableRawPointer? = name.withCString { cName in
            let create = UnsafeMutableRawPointer.allocate(byteCount: 24, alignment: 8)
            defer { create.deallocate() }
            create.initializeMemory(as: UInt8.self, repeating: 0, count: 24)
            create.storeBytes(of: UnsafeRawPointer(cName), toByteOffset: 0, as: UnsafeRawPointer.self)
            create.storeBytes(of: false, toByteOffset: 16, as: Bool.self)
            create.storeBytes(of: false, toByteOffset: 17, as: Bool.self)
            return l.sendCreate(UnsafeRawPointer(create))
        }
        guard let made else {
            state.error = "NDI could not make a sender (NDIlib_send_create gave nothing back)"
            changed()
            return nil
        }
        inst = made
        state.serving = true
        state.name = name
        state.source = sourceName()
        state.error = nil
        changed()
        return nil
    }

    private func sourceName() -> String? {
        guard let l = lib, let i = inst, let s = l.sourceName(i) else { return nil }
        let p = s.load(as: UnsafePointer<CChar>?.self)
        return p.map { String(cString: $0) }
    }

    private func refuse(_ why: String) {
        state.dropped += 1
        state.refused[why, default: 0] += 1
        // Said once, where the menu and the phone show it (desktop/ndiHelper.js `refuse`).
        if why == "empty" && state.refused["empty"] == 1 { state.error = "NDI Out gets no pixels from the show page" ; changed() }
    }

    /// One frame from the byte door: sent before this returns, or refused and counted.
    /// Returns whether it was sent.
    @discardableResult
    public func take(_ body: Data) -> Bool {
        state.received += 1
        let (frame, why) = NdiFrame.parse(body)
        if let f = frame, f.droppedBefore > 0 {
            state.dropped += f.droppedBefore
            state.refused["behind", default: 0] += f.droppedBefore
        }
        guard let l = lib, let i = inst else { refuse("closed"); return false }
        guard let f = frame, why == nil else { refuse(why ?? "empty"); return false }
        let t0 = DispatchTime.now().uptimeNanoseconds
        body.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            guard let base = raw.baseAddress else { return }
            // NDIlib_video_frame_v2_t, 72 bytes on a 64-bit Mac, written by offset so
            // nothing about Swift's own layout can move a field (the struct as
            // Processing.NDI.structs.h declares it; desktop/libndi.js has it field
            // for field).
            let v = UnsafeMutableRawPointer.allocate(byteCount: 72, alignment: 8)
            defer { v.deallocate() }
            v.initializeMemory(as: UInt8.self, repeating: 0, count: 72)
            let rate = f.rate
            v.storeBytes(of: Int32(f.width), toByteOffset: 0, as: Int32.self)
            v.storeBytes(of: Int32(f.height), toByteOffset: 4, as: Int32.self)
            v.storeBytes(of: f.fourcc, toByteOffset: 8, as: UInt32.self)
            v.storeBytes(of: rate.n, toByteOffset: 12, as: Int32.self)
            v.storeBytes(of: rate.d, toByteOffset: 16, as: Int32.self)
            v.storeBytes(of: Float(0), toByteOffset: 20, as: Float.self) // aspect: 0 is width / height
            v.storeBytes(of: Int32(1), toByteOffset: 24, as: Int32.self) // progressive
            v.storeBytes(of: Int64.max, toByteOffset: 32, as: Int64.self) // timecode: NDI stamps it
            v.storeBytes(of: UnsafeRawPointer(base + NdiFrame.headerSize), toByteOffset: 40, as: UnsafeRawPointer.self)
            v.storeBytes(of: Int32(f.stride), toByteOffset: 48, as: Int32.self)
            l.sendVideo(i, UnsafeRawPointer(v))
        }
        let ms = Double(DispatchTime.now().uptimeNanoseconds - t0) / 1_000_000
        state.sent += 1
        state.sendMs = ((state.sent == 1 ? ms : state.sendMs * 0.9 + ms * 0.1) * 100).rounded() / 100
        state.width = f.width; state.height = f.height; state.format = f.format; state.fps = f.fps
        return true
    }

    /// Once a second (desktop/ndiHelper.js `tick`): how many receivers, and the name NDI
    /// announces, which it may change once it has found the machine's name.
    public func poll() {
        guard let l = lib, let i = inst else { return }
        state.receivers = Int(max(0, l.connections(i, 0)))
        state.source = sourceName() ?? state.source
        changed()
    }

    /// The licence changed: below Pro, NDI Out stops and says why.
    public func tierChanged(pro: Bool) {
        guard inst != nil, !pro else { return }
        stop()
        state.error = NdiText.proOnly
        changed()
    }

    private func close() {
        if let l = lib, let i = inst { l.sendDestroy(i) }
        inst = nil
    }

    public func stop() {
        close()
        state.on = false
        state.serving = false
        state.receivers = 0
        changed()
    }
}
