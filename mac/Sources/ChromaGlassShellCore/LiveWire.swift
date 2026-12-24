import Foundation

/// The live stream's bytes on their way from the page to the stream's helper (PLAN.md
/// 13-native-5): one framing, written by the page (Resources/bridge.js), checked here,
/// and read by the helper (Resources/live.mjs).
///
/// In the Electron app the page hands each encoded packet to the main process over IPC
/// (`ipcRenderer.send('chromaglass:live-packet', …)`), which carries a Uint8Array as
/// bytes. This app's bridge carries property lists, where a 30 KB frame would be an
/// array of thirty thousand numbers, so the packets leave the page by the byte door the
/// Metal projector opened (`cgframe://frame/live`, FrameDoor.swift), as POSTed bodies.
/// Two things follow from that door, and the framing is shaped by both:
///
///  - **Order.** RTMP is one ordered stream per socket; a frame before its sequence
///    header, or two frames swapped, is a broken picture for every viewer. Requests the
///    page makes side by side are not promised to arrive in the order they were made,
///    so the page keeps one request in flight and puts everything that waited behind it
///    (packets and the two configurations alike) into the next body, in order. A body
///    is a run of records, and the order inside it is the order on the wire.
///  - **One pipe.** The app writes a body to the helper's stdin as it came, with no
///    copy into another shape, and its own messages to the helper (start, stop, a key
///    it was asked for) go down the same pipe as records of their own kind. So the app
///    must know that a body from the page holds only the page's kinds: a page that put
///    a control record in its body could start a stream with a key it typed itself,
///    past the rule that a packed app takes keys from the Keychain only. `pageRecords`
///    walks the lengths (no payload is read) and refuses any other kind, or a record
///    cut short.
///
/// A record is `[length: UInt32, little-endian][kind: one byte][the rest]`, the length
/// counting the kind and the rest. The page's kinds:
///
///  - `v` a video packet: `[key: 0|1][id length: 1 byte][output id, UTF-8][timestamp ms: Float64 LE][the packet]`
///  - `a` an audio packet: `[timestamp ms: Float64 LE][the packet]`
///  - `V` an output's video configuration: `[id length][output id][the avcC description]`
///  - `A` the audio configuration: `[codec: 0 AAC, 1 Opus][the description]`
///
/// and the app's one, `J`: a JSON object (`{ id, op, body }` asked of the helper, or
/// `{ answer, key }` for the key it asked for).
public enum LiveWire {
    public static let pageKinds: Set<UInt8> = [UInt8(ascii: "v"), UInt8(ascii: "a"), UInt8(ascii: "V"), UInt8(ascii: "A")]
    public static let control = UInt8(ascii: "J")
    /// The least each of the page's kinds can be, past its length: what a record of that
    /// kind must hold before its payload begins. A shorter one is cut, and refused.
    static let least: [UInt8: Int] = [UInt8(ascii: "v"): 1 + 1 + 1 + 8, UInt8(ascii: "a"): 1 + 8, UInt8(ascii: "V"): 1 + 1, UInt8(ascii: "A"): 1 + 1]

    /// How many records the page's body holds, when every one is the page's kind and whole;
    /// nil for anything else, an empty body included.
    public static func pageRecords(_ body: Data) -> Int? {
        var at = body.startIndex
        var count = 0
        while at < body.endIndex {
            guard body.endIndex - at >= 5 else { return nil }
            let length = Int(body[at]) | Int(body[at + 1]) << 8 | Int(body[at + 2]) << 16 | Int(body[at + 3]) << 24
            let kind = body[at + 4]
            guard pageKinds.contains(kind), length >= least[kind]!, body.endIndex - (at + 4) >= length else { return nil }
            // An output id must lie inside its record: its length byte is not trusted either.
            if kind == UInt8(ascii: "v") || kind == UInt8(ascii: "V") {
                let idLength = Int(body[at + 4 + (kind == UInt8(ascii: "v") ? 2 : 1)])
                guard length >= least[kind]! + idLength else { return nil }
            }
            at += 4 + length
            count += 1
        }
        return count > 0 ? count : nil
    }

    /// The kinds the app may write of its own encoding (13-native-9c): an output's video
    /// configuration and its packets, when the app encodes the picture from the Metal plate's
    /// surfaces and the page encodes only the sound. Never `J` (the app's control records go
    /// by `record`, through the helper's own queue) and never the page's sound kinds.
    public static let appKinds: Set<UInt8> = [UInt8(ascii: "v"), UInt8(ascii: "V")]

    /// How many records a body the app made holds, when every one is `v` or `V` and whole;
    /// nil for anything else. The same walk as `pageRecords`, narrower kinds.
    public static func appRecords(_ body: Data) -> Int? {
        guard let n = pageRecords(body) else { return nil }
        var at = body.startIndex
        while at < body.endIndex {
            let length = Int(body[at]) | Int(body[at + 1]) << 8 | Int(body[at + 2]) << 16 | Int(body[at + 3]) << 24
            guard appKinds.contains(body[at + 4]) else { return nil }
            at += 4 + length
        }
        return n
    }

    /// A `V` record: an output's avcC description, as the page's `live.config` writes it.
    public static func configRecord(output: String, avcC: Data) -> Data? {
        let id = Data(output.utf8)
        guard !id.isEmpty, id.count < 256 else { return nil }
        var rest = Data([UInt8(id.count)])
        rest.append(id)
        rest.append(avcC)
        return framed(UInt8(ascii: "V"), rest)
    }

    /// A `v` record: one encoded frame (AVCC, length-prefixed NAL units), its time in
    /// milliseconds on the page's stream clock, and whether it is a key frame.
    public static func videoRecord(output: String, key: Bool, ms: Double, data: Data) -> Data? {
        let id = Data(output.utf8)
        guard !id.isEmpty, id.count < 256, ms.isFinite else { return nil }
        var rest = Data([key ? 1 : 0, UInt8(id.count)])
        rest.append(id)
        withUnsafeBytes(of: ms.bitPattern.littleEndian) { rest.append(contentsOf: $0) }
        rest.append(data)
        return framed(UInt8(ascii: "v"), rest)
    }

    static func framed(_ kind: UInt8, _ rest: Data) -> Data {
        let length = UInt32(rest.count + 1)
        var out = Data([UInt8(length & 0xFF), UInt8(length >> 8 & 0xFF), UInt8(length >> 16 & 0xFF), UInt8(length >> 24 & 0xFF), kind])
        out.append(rest)
        return out
    }

    /// The app's own record: a JSON object, for the helper.
    public static func record(_ object: [String: Any]) -> Data? {
        guard JSONSerialization.isValidJSONObject(object),
              let json = try? JSONSerialization.data(withJSONObject: object) else { return nil }
        let length = UInt32(json.count + 1)
        var out = Data([UInt8(length & 0xFF), UInt8(length >> 8 & 0xFF), UInt8(length >> 16 & 0xFF), UInt8(length >> 24 & 0xFF), control])
        out.append(json)
        return out
    }
}
