import Foundation

/// The stream's picture made by the app, not the page (PLAN.md 13-native-9c).
///
/// Under the Metal plate (13-native-6g, on wherever the app carries the helper) the page's
/// canvas is empty: the helper draws the engine into IOSurfaces the app shows under a
/// transparent web view, and the page never holds a frame (13-native-6c, the wall). The
/// page's stream encoder (src/lib/liveStream.ts) read that canvas, so a stream from the
/// native app was a black picture with the show's sound on it. The take already copies the
/// helper's surfaces (SurfaceRecorder, 13-native-9); the stream now does the same, through
/// VideoToolbox in the app (SurfaceStreamer, AppKit), and writes its `V` and `v` records
/// down the stream helper's pipe beside the page's sound (LiveHelper.appMedia).
///
/// What the page still owns: the stream itself (`live.start`, the destinations, the keys),
/// the sound and its clock, the song's caption, the show's warning and the stand-by card.
/// It tells the app what to encode with one `video` message (`LiveVideoPlan`), and sends
/// the pictures it burns in over the frame as overlays (`LiveOverlay`). This file is the
/// part of that the cloud can build and check: the message's limits, the crop (the page's
/// `liveCrop`, the same numbers), the frame clock and the overlay record.
public struct LiveVideoPlan: Equatable {
    public enum Fit: String { case cover, contain }
    public struct Output: Equatable {
        public let id: String
        public let width: Int
        public let height: Int
        public let fit: Fit
        public let bitrate: Int
    }
    public let outputs: [Output]
    public let fps: Double
    public let keySeconds: Double
    /// How long before this message the page's stream clock started (its `t0`), in
    /// milliseconds: the app's frames are stamped on that clock so they meet the page's
    /// sound, whose packets are stamped from the same `t0`.
    public let t0Ago: Double

    /// The page's message, checked. The limits are wide enough for any output the page
    /// offers (src/lib/liveOutputs.ts: up to 4K at 60 frames a second, 51 Mbit/s) and
    /// narrow enough that a message the page got wrong never asks VideoToolbox for a
    /// session it would refuse in a way the page cannot read: a session is never made from
    /// a message that fails here, and the page is told why in words.
    public static func parse(_ body: Any?) -> (plan: LiveVideoPlan?, error: String?) {
        guard let m = body as? [String: Any] else { return (nil, "the stream's picture was asked for without its outputs") }
        guard let list = m["outputs"] as? [Any], !list.isEmpty, list.count <= 4 else { return (nil, "the stream's picture needs one to four outputs") }
        var outputs: [Output] = []
        for item in list {
            guard let o = item as? [String: Any], let id = o["id"] as? String, !id.isEmpty, id.utf8.count < 64 else { return (nil, "an output of the stream has no name") }
            guard !outputs.contains(where: { $0.id == id }) else { return (nil, "two outputs of the stream share the name \(id)") }
            guard let w = whole(o["width"]), let h = whole(o["height"]), (16...4096).contains(w), (16...4096).contains(h), w % 2 == 0, h % 2 == 0 else {
                return (nil, "the output \(id) asks for a picture size the encoder does not take")
            }
            guard let fit = Fit(rawValue: o["fit"] as? String ?? "cover") else { return (nil, "the output \(id) asks for a fit the stream does not know") }
            guard let bitrate = whole(o["videoBitrate"]), (100_000...60_000_000).contains(bitrate) else { return (nil, "the output \(id) asks for a bitrate the encoder does not take") }
            outputs.append(Output(id: id, width: w, height: h, fit: fit, bitrate: bitrate))
        }
        guard let fps = m["fps"] as? Double ?? (m["fps"] as? Int).map(Double.init), (1...120).contains(fps) else { return (nil, "the stream's frame rate is out of range") }
        let keySeconds = m["keySeconds"] as? Double ?? (m["keySeconds"] as? Int).map(Double.init) ?? 2
        guard (0.25...10).contains(keySeconds) else { return (nil, "the stream's key frame interval is out of range") }
        let t0Ago = m["t0Ago"] as? Double ?? (m["t0Ago"] as? Int).map(Double.init) ?? 0
        guard t0Ago.isFinite, (0...86_400_000).contains(t0Ago) else { return (nil, "the stream's clock is out of range") }
        return (LiveVideoPlan(outputs: outputs, fps: fps, keySeconds: keySeconds, t0Ago: t0Ago), nil)
    }

    static func whole(_ v: Any?) -> Int? {
        if let i = v as? Int { return i }
        if let d = v as? Double, d.isFinite, d == d.rounded(), abs(d) < 1e9 { return Int(d) }
        return nil
    }

    /// The frame due at `ms` on the stream's clock, and its key frame bucket: the page's
    /// `tick` (`due = floor(now / frameMs)`, `bucket = floor(now / (keySeconds * 1000))`),
    /// so a stream encoded by the app keys at the same moments one encoded by the page did.
    public func due(atMs ms: Double) -> Int { Int((max(0, ms) / (1000 / fps)).rounded(.down)) }
    public func keyBucket(atMs ms: Double) -> Int { Int((max(0, ms) / (keySeconds * 1000)).rounded(.down)) }
    /// When frame `n` is due, in milliseconds on the stream's clock.
    public func dueMs(_ n: Int) -> Double { Double(n) * 1000 / fps }
}

/// The names of the app's counts for one stream output, in the order it writes them
/// (13-native-9c-5). The page reads them by name (`APP_VIDEO_COUNT_FIELDS` in
/// src/lib/liveAppCounts.ts) and takes a missing one as nought, so a name changed here
/// alone would read as a quiet zero there. The streamer builds its rows from this list
/// (`row`), the probe prints it (`live` verb, line `countfields`), and macshell-live
/// holds it equal to the page's list.
public enum LiveVideoCounts {
    public static let fields = ["encoded", "keys", "bytes", "behind", "repeats", "failed", "unwritten"]

    /// One output's row for the state reply: its id, each count by its name, and whether its
    /// encoder has said its picture's form yet (`config`). `values` follows `fields`; a short
    /// list is padded with zeros rather than trusted to line up.
    public static func row(id: String, _ values: [Int], config: Bool) -> [String: Any] {
        var r: [String: Any] = ["id": id, "config": config]
        for (i, f) in fields.enumerated() { r[f] = i < values.count ? values[i] : 0 }
        return r
    }
}

/// The part of a `cw` x `ch` source an output of `w` x `h` shows, and where it is drawn
/// (src/lib/liveStream.ts `liveCrop`, the same arithmetic, y down): 'cover' the largest
/// rectangle of the output's shape from the middle of the plate, 'contain' all of the
/// plate inside the output, centred, with black around it. Cropped, never stretched: a
/// round dish drawn into another shape would be an oval.
public struct LiveCrop: Equatable {
    public let sx: Double, sy: Double, sw: Double, sh: Double
    public let dx: Double, dy: Double, dw: Double, dh: Double

    public static func of(cw: Double, ch: Double, w: Double, h: Double, fit: LiveVideoPlan.Fit) -> LiveCrop {
        let ca = cw / ch, oa = w / h
        if fit == .contain {
            let dw = ca > oa ? w : h * ca, dh = ca > oa ? w / ca : h
            return LiveCrop(sx: 0, sy: 0, sw: cw, sh: ch, dx: (w - dw) / 2, dy: (h - dh) / 2, dw: dw, dh: dh)
        }
        let sw = ca > oa ? ch * oa : cw, sh = ca > oa ? ch : cw / oa
        return LiveCrop(sx: (cw - sw) / 2, sy: (ch - sh) / 2, sw: sw, sh: sh, dx: 0, dy: 0, dw: w, dh: h)
    }

    /// The scale and the move that take the source's pixels to the output's, y down:
    /// `out = src * scale + (tx, ty)`. Both axes share one scale (never stretched).
    public var scale: Double { dw / sw }
    public var tx: Double { dx - sx * scale }
    public var ty: Double { dy - sy * scale }
}

/// A picture the page burns in over the stream's frame, for one output (13-native-9c):
/// the song's caption (src/lib/songCaption.ts), the show's warning (src/lib/showWarning.ts),
/// each drawn by the page at the output's size on a transparent canvas, and the stand-by
/// card (src/lib/liveStandby.ts), which covers the plate whole while it is on.
///
/// The record the page POSTs to `cgframe://frame/liveover`:
/// `[layer: 0 caption, 1 warning, 2 cover][id length][output id][alpha: Float32 LE][image]`.
/// The page draws a caption or a warning at full strength and sends the picture only when
/// its words change; its fade is the alpha alone, a record with no image, so a fade costs
/// nine bytes a frame, not a PNG. An alpha of 0 hides the layer; an image of zero bytes
/// keeps the last one.
public struct LiveOverlay: Equatable {
    public enum Layer: UInt8 { case caption = 0, warning = 1, cover = 2 }
    public let layer: Layer
    public let output: String
    public let alpha: Float
    public let image: Data

    /// The most an overlay may weigh: a 4K JPEG of the stand-by card is under 2 MB.
    public static let largest = 8 << 20

    public static func parse(_ body: Data) -> LiveOverlay? {
        let b = [UInt8](body)
        guard b.count >= 2 + 4, b.count <= largest, let layer = Layer(rawValue: b[0]) else { return nil }
        let idLength = Int(b[1])
        guard idLength > 0, b.count >= 2 + idLength + 4, let id = String(bytes: b[2..<(2 + idLength)], encoding: .utf8) else { return nil }
        let at = 2 + idLength
        let bits = UInt32(b[at]) | UInt32(b[at + 1]) << 8 | UInt32(b[at + 2]) << 16 | UInt32(b[at + 3]) << 24
        let alpha = Float(bitPattern: bits)
        guard alpha.isFinite, alpha >= 0, alpha <= 1 else { return nil }
        return LiveOverlay(layer: layer, output: id, alpha: alpha, image: Data(b[(at + 4)...]))
    }
}
