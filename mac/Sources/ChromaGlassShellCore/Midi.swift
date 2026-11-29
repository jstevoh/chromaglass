import Foundation

/// MIDI between CoreMIDI's packets and the bytes the page speaks (PLAN.md 13-native-3).
///
/// The page's MIDI code (`src/hooks/useMidi.ts`) is written against Web MIDI: a
/// message is a `Uint8Array` of one status byte and its data. The Mac's web engine has
/// no Web MIDI (measured 2026-11-28, mac/README.md), so the app provides
/// `navigator.requestMIDIAccess` itself (Resources/midi.js) over CoreMIDI. CoreMIDI
/// today speaks Universal MIDI Packets, 32-bit words, and this is the translation in
/// both directions, kept out of the app target so it is proven from a terminal on any
/// machine (`cgshell-probe midi`): a controller's every message must reach the page
/// as the bytes Chrome would have handed it, or a map learnt in one app is wrong in
/// the other.
///
/// System exclusive is left out both ways. The page asks for `sysex: false` and Web
/// MIDI then promises it none; the day a device needs it (an APC's mode message is
/// one) it is a new item, with the permission question a browser asks for it.
public enum Midi {
    /// The data bytes that follow a status byte, or nil for a byte that starts no
    /// message here (a data byte, sysex's 0xF0 and 0xF7, the two undefined system
    /// bytes 0xF4 and 0xF5).
    public static func dataLength(status: UInt8) -> Int? {
        switch status {
        case 0x80...0xBF, 0xE0...0xEF: return 2
        case 0xC0...0xDF: return 1
        case 0xF1, 0xF3: return 1
        case 0xF2: return 2
        case 0xF6, 0xF8...0xFF: return 0
        default: return nil
        }
    }

    /// Universal MIDI Packet words, as a MIDI 1.0 port receives them, to messages.
    /// A word's top four bits are its kind: 2 is a channel voice message and 1 a
    /// system one, each whole in one word (`[kind|group][status][data][data]`).
    /// Everything else is skipped by its own length, so a sysex or a MIDI 2.0 packet
    /// in the middle of a list does not turn the words after it into nonsense: 0 and
    /// 1 and 2 are one word, 3 (sysex7) and 4 are two, 5 (sysex8, data) is four.
    public static func messages(fromUMP words: [UInt32]) -> [[UInt8]] {
        var out: [[UInt8]] = []
        var at = 0
        while at < words.count {
            let word = words[at]
            let kind = Int(word >> 28)
            let length = [1, 1, 1, 2, 2, 4, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4][kind]
            at += length
            guard kind == 1 || kind == 2 else { continue }
            let status = UInt8((word >> 16) & 0xFF)
            guard let count = dataLength(status: status) else { continue }
            // A channel message with a system status, or the reverse, is not a
            // message any device sends; pass on nothing rather than guess.
            if (kind == 2) != (status < 0xF0) { continue }
            var bytes = [status]
            if count >= 1 { bytes.append(UInt8((word >> 8) & 0x7F)) }
            if count >= 2 { bytes.append(UInt8(word & 0x7F)) }
            out.append(bytes)
        }
        return out
    }

    /// The page's bytes, as `MIDIOutput.send` takes them, to one word a message.
    /// `send` may be handed several whole messages at once and Web MIDI says a
    /// malformed array throws and sends nothing, so this returns nil for anything that
    /// is not whole messages end to end: a data byte with no status before it (running
    /// status is not allowed in Web MIDI), a message cut short, a data byte over 127,
    /// or sysex.
    public static func ump(fromBytes bytes: [UInt8], group: UInt8 = 0) -> [UInt32]? {
        var out: [UInt32] = []
        var at = 0
        while at < bytes.count {
            let status = bytes[at]
            guard status >= 0x80, let count = dataLength(status: status), at + count < bytes.count else { return nil }
            let data = bytes[(at + 1)..<(at + 1 + count)]
            guard data.allSatisfy({ $0 < 0x80 }) else { return nil }
            let kind: UInt32 = status < 0xF0 ? 2 : 1
            var word = (kind << 28) | (UInt32(group & 0x0F) << 24) | (UInt32(status) << 16)
            if count >= 1 { word |= UInt32(data[data.startIndex]) << 8 }
            if count >= 2 { word |= UInt32(data[data.startIndex + 1]) }
            out.append(word)
            at += 1 + count
        }
        return out.isEmpty ? nil : out
    }

    /// One port as the page is told of it. `id` is CoreMIDI's unique id for the
    /// endpoint, which the Mac keeps across unplugging and restarts, so the input a
    /// performer chose at soundcheck is still the one chosen at doors.
    public struct Port: Equatable {
        public let id: String
        public let name: String
        public let manufacturer: String
        public init(id: String, name: String, manufacturer: String) {
            self.id = id; self.name = name; self.manufacturer = manufacturer
        }
        public var json: [String: Any] { ["id": id, "name": name, "manufacturer": manufacturer] }
    }

    /// The payload of the `midi-ports` channel and the answer to `midi-open`.
    public static func ports(inputs: [Port], outputs: [Port]) -> [String: Any] {
        ["inputs": inputs.map(\.json), "outputs": outputs.map(\.json)]
    }

    /// The payload of the `midi-in` channel: every message since the app last spoke,
    /// each with the port it came in on and the driver's own time for it in
    /// milliseconds on the Mac's clock. The page's shim moves that onto its own clock
    /// (midi.js `calibrate`), which is the time Web MIDI promises: when the controller
    /// sent it, not when a queue got round to it.
    public struct Heard {
        public let port: String
        public let bytes: [UInt8]
        public let hostMs: Double
        public init(port: String, bytes: [UInt8], hostMs: Double) {
            self.port = port; self.bytes = bytes; self.hostMs = hostMs
        }
    }
    public static func heard(_ list: [Heard]) -> [[Any]] {
        list.map { [$0.port, $0.bytes.map { Int($0) }, ($0.hostMs * 1000).rounded() / 1000] }
    }
}
