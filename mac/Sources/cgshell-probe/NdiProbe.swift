import ChromaGlassShellCore
import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

// `cgshell-probe ndi <stand-in libndi>` (PLAN.md 13.3-7): the native app's NDI sender driven
// against scripts/ndistub/libndi_stub.c, the stand-in `npm run ndiout` builds for the
// Electron sender. The stand-in remembers the last frame it was handed (its size, layout,
// rate and a checksum of every byte its pointer reaches), so what this prints about the
// frame is what C read through the pointers NdiOut wrote, not what NdiOut thinks it sent.
// The checks (scripts/macshell-ndi.mjs) work the checksum out again themselves from the
// pattern below and compare.
//
// The pattern: W x H pixels in rows of STRIDE bytes (wider than W x 4, as a padded
// readback is), byte (x*7 + y*13 + n) & 255 at column x of row y in frame n, with the
// frame's number in the first four bytes, little-endian.
let NDI_PROBE_W = 640
let NDI_PROBE_H = 360
let NDI_PROBE_STRIDE = 640 * 4 + 256
let NDI_PROBE_FRAMES = 60

func ndiProbeFrame(_ n: Int, droppedBefore: Int = 0, format: String = "RGBA") -> Data {
    var d = NdiFrame.header(width: NDI_PROBE_W, height: NDI_PROBE_H, stride: NDI_PROBE_STRIDE, format: format, fps: 29.97, droppedBefore: droppedBefore)
    var px = [UInt8](repeating: 0, count: NDI_PROBE_STRIDE * NDI_PROBE_H)
    for y in 0..<NDI_PROBE_H {
        for x in 0..<NDI_PROBE_STRIDE { px[y * NDI_PROBE_STRIDE + x] = UInt8((x * 7 + y * 13 + n) & 255) }
    }
    withUnsafeBytes(of: UInt32(n).littleEndian) { for (i, b) in $0.enumerated() { px[i] = b } }
    d.append(contentsOf: px)
    return d
}

func ndiProbe(stub: String) -> [String: Any] {
    // The stand-in's own questions, from the same loaded image NdiOut opens: dlopen of a
    // path already open hands back that image, so its counters are the ones NdiOut moved.
    guard let h = dlopen(stub, RTLD_NOW | RTLD_LOCAL) else { return ["error": "the stand-in did not open: \(String(cString: dlerror()))"] }
    typealias SetFn = @convention(c) (Int32, Int32) -> Void
    typealias CountFn = @convention(c) (Int32) -> Int32
    typealias LastFn = @convention(c) () -> UnsafeRawPointer
    typealias SumFn = @convention(c) () -> UInt64
    typealias FirstFn = @convention(c) () -> UInt32
    func sym<T>(_ name: String, _: T.Type) -> T { unsafeBitCast(dlsym(h, name)!, to: T.self) }
    let stubSet = sym("stub_set", SetFn.self), count = sym("stub_count", CountFn.self)
    let last = sym("stub_last", LastFn.self), sum = sym("stub_sum", SumFn.self), first = sym("stub_first", FirstFn.self)
    func counts() -> [String: Int] { ["created": Int(count(0)), "destroyed": Int(count(1)), "sent": Int(count(2))] }
    func seen(_ s: NdiState) -> [String: Any] { var j = s.json; j["line"] = s.statusLine; return j }

    var out: [String: Any] = [:]
    // Where it looks, in order, for an environment that names every place.
    let env = ["CHROMAGLASS_LIBNDI": "/x/env.dylib", "NDI_RUNTIME_DIR_V6": "/x/runtime"]
    out["places"] = NdiLibrary.places(env: env, resources: URL(fileURLWithPath: "/x/Resources")).map { ["path": $0.path, "from": $0.from] }
    out["placesBare"] = NdiLibrary.places(env: [:], resources: nil).map { ["path": $0.path, "from": $0.from] }
    // The other platform's list too, so a Linux run also holds the Mac's list (NDI Tools'
    // place, the .dylib) to desktop/libndi.js's, and a Mac run the Linux one.
    out["placesOther"] = NdiLibrary.places(env: env, resources: URL(fileURLWithPath: "/x/Resources"), mac: !NdiLibrary.onMac).map { ["path": $0.path, "from": $0.from] }
    out["placesOtherBare"] = NdiLibrary.places(env: [:], resources: nil, mac: !NdiLibrary.onMac).map { ["path": $0.path, "from": $0.from] }

    // No libndi anywhere: the switch says why, naming every place it looked, and a frame
    // that arrives anyway is refused as closed.
    let none = NdiOut(places: [NdiLibrary.Place(path: "/nonexistent/libndi-for-the-check", from: "app")])
    _ = none.set(true, pro: true)
    let noneTook = none.take(ndiProbeFrame(0))
    out["missing"] = seen(none.state)
    out["missingTook"] = noneTook

    // A packed app (PLAN.md 13-native-4d-3): the same environment, told it is packed, looks
    // in no place CHROMAGLASS_LIBNDI names, on either platform's list. Then the door itself:
    // pointed at the stand-in, a loadable library the run below proves NdiOut does open from
    // the repository, the packed list does not open it. NDI Tools' place is left out of this
    // one (mac: false) so a Mac with NDI installed does not announce a real source for a check;
    // the app's own place is one that is not there, so the switch says where it looked.
    out["placesPacked"] = NdiLibrary.places(env: env, resources: URL(fileURLWithPath: "/x/Resources"), packed: true).map { ["path": $0.path, "from": $0.from] }
    out["placesPackedOther"] = NdiLibrary.places(env: env, resources: URL(fileURLWithPath: "/x/Resources"), mac: !NdiLibrary.onMac, packed: true).map { ["path": $0.path, "from": $0.from] }
    let madeBefore = count(0)
    let shutPlaces = NdiLibrary.places(env: ["CHROMAGLASS_LIBNDI": stub], resources: nil, mac: false, packed: true)
        + [NdiLibrary.Place(path: "/nonexistent/libndi-for-the-check", from: "app")]
    let shut = NdiOut(places: shutPlaces)
    out["packedWhy"] = shut.set(true, pro: true) ?? NSNull()
    out["packedStub"] = seen(shut.state)
    out["packedMade"] = Int(count(0) - madeBefore)
    _ = shut.set(false, pro: true)

    let places = NdiLibrary.places(env: ["CHROMAGLASS_LIBNDI": stub], resources: nil)
    let ndi = NdiOut(places: places)
    var said: [[String: Any]] = []
    ndi.onChange = { said.append(seen($0)) }

    // Below Pro: refused in words, nothing made.
    out["freeWhy"] = ndi.set(true, pro: false) ?? NSNull()
    out["free"] = seen(ndi.state)
    out["freeCounts"] = counts()

    out["proWhy"] = ndi.set(true, pro: true) ?? NSNull()
    out["started"] = seen(ndi.state)
    out["startedCounts"] = counts()

    var sentOk = 0
    for n in 0..<NDI_PROBE_FRAMES where ndi.take(ndiProbeFrame(n)) { sentOk += 1 }
    out["sentOk"] = sentOk
    let f = last()
    out["frame"] = [
        "xres": Int(f.load(fromByteOffset: 0, as: Int32.self)), "yres": Int(f.load(fromByteOffset: 4, as: Int32.self)),
        "fourcc": Int(f.load(fromByteOffset: 8, as: UInt32.self)), "n": Int(f.load(fromByteOffset: 12, as: Int32.self)),
        "d": Int(f.load(fromByteOffset: 16, as: Int32.self)), "type": Int(f.load(fromByteOffset: 24, as: Int32.self)),
        "timecode": String(f.load(fromByteOffset: 32, as: Int64.self)), "stride": Int(f.load(fromByteOffset: 48, as: Int32.self)),
        "sum": String(sum()), "first": Int(first()),
    ] as [String: Any]
    out["afterFrames"] = seen(ndi.state)

    // Frames that cannot be sent: each refused and counted under its word, none reaching C.
    let before = Int(count(2))
    let bad: [(String, Data)] = [
        ("empty", Data([1, 2, 3])),
        ("format", ndiProbeFrame(0, format: "YUVA")),
        ("short", ndiProbeFrame(0).prefix(NdiFrame.headerSize + NDI_PROBE_STRIDE * 10)),
        ("size", NdiFrame.header(width: NDI_PROBE_W, height: NDI_PROBE_H, stride: NDI_PROBE_W * 2, format: "RGBA", fps: 30) + Data(count: NDI_PROBE_W * 2 * NDI_PROBE_H)),
    ]
    out["badTook"] = bad.map { ndi.take($0.1) }
    out["badReachedC"] = Int(count(2)) - before
    // The bridge dropped three frames while one was in flight, and says so in the next.
    out["behindTook"] = ndi.take(ndiProbeFrame(NDI_PROBE_FRAMES, droppedBefore: 3))
    out["afterBad"] = seen(ndi.state)

    // Two receivers connect; the once-a-second poll reads them.
    stubSet(0, 2)
    ndi.poll()
    out["polled"] = seen(ndi.state)

    out["offWhy"] = ndi.set(false, pro: true) ?? NSNull()
    out["off"] = seen(ndi.state)
    out["offCounts"] = counts()

    // On again, then the licence drops below Pro while it sends.
    _ = ndi.set(true, pro: true)
    ndi.tierChanged(pro: false)
    out["dropped"] = seen(ndi.state)
    out["droppedCounts"] = counts()
    out["saidCount"] = said.count
    out["said"] = said
    out["credits"] = NdiText.credits

    // States the run above does not pass through, made by hand so the grey line's other
    // turnings are asked too: a reason past 90 characters (cut, as Electron cuts it), on
    // but not yet serving, one receiver, and a sender with no source name yet.
    var made: [[String: Any]] = []
    func add(_ edit: (inout NdiState) -> Void) {
        var s = NdiState()
        edit(&s)
        made.append(seen(s))
    }
    add { $0.on = true; $0.error = String(repeating: "a reason that runs long ", count: 6) }
    add { $0.on = true; $0.error = String(repeating: "x", count: 90) }
    add { $0.on = true; $0.error = String(repeating: "y", count: 91) }
    add { $0.on = true; $0.loaded = true }
    add { $0.on = true; $0.serving = true; $0.name = "ChromaGlass"; $0.source = "MAC (ChromaGlass)"; $0.receivers = 1 }
    add { $0.on = true; $0.serving = true; $0.name = "ChromaGlass"; $0.receivers = 3 }
    out["made"] = made
    return out
}
