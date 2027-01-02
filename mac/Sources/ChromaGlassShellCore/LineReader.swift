import Foundation

/// A helper's output, cut into its lines as the pieces arrive (PLAN 13-native-11).
///
/// A pipe hands over what it has, which is a piece of a line, a line, or several. The plate's
/// reader used to keep everything unread in one buffer and look for the newline from the
/// buffer's start after every piece. For the lines a show sends, a few hundred bytes each,
/// that is nothing. For one long line it is the whole of it looked through again for every
/// piece of 64 KB, so the time grows with the square of the length: measured on the owner's
/// laptop on 2027-01-02, 1 MB took 0.05 s, 4 MB 0.84 s and 8 MB 3.5 s, and the 100 MB debug
/// report the soak had asked for would have taken many minutes. Every frame's answer waits
/// behind it on the same pipe, so the plate stood still.
///
/// The report is cut short where it is written now (scripts/dawnplate-wire.mjs). This is the
/// other half: a piece is looked through once, when it arrives, so a long line costs what its
/// length costs and no more, whatever the helper may one day say.
public struct LineReader {
    /// What has come since the last newline. It holds no newline, which is why it is never searched.
    private var held = Data()

    public init() {}

    /// The lines this piece finished, in order, without their newlines. Each is its own
    /// `Data`, its indices from 0.
    public mutating func take(_ piece: Data) -> [Data] {
        var lines: [Data] = []
        var rest = piece[...]
        while let nl = rest.firstIndex(of: 0x0a) {
            held.append(rest[rest.startIndex..<nl])
            lines.append(held)
            held = Data()
            rest = rest[rest.index(after: nl)...]
        }
        held.append(rest)
        return lines
    }
}
