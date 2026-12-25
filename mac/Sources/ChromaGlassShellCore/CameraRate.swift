import Foundation

/// How often a camera on the plate is asked for a frame (PLAN 13-native-6b-3k). The app's half
/// (FilmCapture.swift's `openCamera`, AVFoundation) builds only on a Mac; which rate to ask, of
/// the ones a camera offers, is here, so `npm run macshell -- --core` holds it to known answers
/// with no camera.
///
/// What was wrong. The picked window has asked for sixty frames a second since 6b-3e
/// (`minimumFrameInterval`), but the camera beside it was opened with no rate at all, so it ran
/// at whatever its format came up in. The plate takes sixty pictures a second at most. A camera
/// at 120 gives it two for every one it can show: each is still turned into BGRA by the
/// session, copied into the ring's surface and named to the helper, and every other one is
/// thrown away there. That is a second copy a frame at the camera's full size, on the same
/// machine and in the same sixtieth the plate is drawn in, for a picture nobody sees.
///
/// Why the camera is slowed, and its frames not dropped here. A frame dropped after it arrived
/// has already cost its conversion and its trip over the bus; only the device itself can not
/// take it. It also gives the light back: a camera that takes sixty a second may leave its
/// shutter open twice as long, and a room at a show is dark.
///
/// What can be asked is narrower than it looks. A format carries a list of ranges, and
/// AVFoundation raises an exception Swift cannot catch when the frame duration set is in none
/// of them, so a rate rounded a hair past the end of a range would take the whole show down
/// for the sake of a saving. A webcam's ranges are often single rates (30, 60, 120, or the
/// broadcast ones, 59.94 and 119.88, written with a timescale of their own). So this never
/// answers with a rate alone: it says which range, and which end of it, and at an end the app
/// hands AVFoundation the range's own duration back, untouched. Only a rate properly inside a
/// range is written out here, as one plate frame.
///
/// And what is not done: a camera is never asked for less than the plate shows. One that
/// offers 24, 30 and 120 and is running at 120 is left at 120, because 30 would be half the
/// movement gone to save a copy; the next rate at or above the plate's is taken instead when
/// there is one (90 of a 90 and 120 camera). One already at or under the plate's rate is not
/// touched at all, so a camera that came up at 30 is not raised to 60 behind its own exposure.
public enum CameraRate {
    /// One of the rates a camera's format offers, in frames a second.
    public struct Range: Equatable {
        public let slowest: Double
        public let fastest: Double
        public init(slowest: Double, fastest: Double) { self.slowest = slowest; self.fastest = fastest }
    }

    /// Which duration to hand the camera: the range's own at one of its ends, or one frame of
    /// the plate's.
    public enum Duration: String { case fastest, slowest, plate }

    /// What to ask: the range (its place in the list as given), which duration, and the rate
    /// that makes, for the state's report.
    public struct Ask: Equatable {
        public let range: Int
        public let duration: Duration
        public let rate: Double
    }

    /// Two rates this near are one rate: 59.94 is the plate's sixty to a camera (one frame in a
    /// thousand apart), as is a sixty written 60.00024.
    static let NEAR = 0.01

    /// What to ask of a camera whose active format offers `ranges` and which runs at up to
    /// `now` frames a second (nil when the device does not say, and then its fastest is taken
    /// as what it runs at), for a plate that shows `plate` a second. Nil leaves it alone.
    public static func ask(plate: Double, ranges: [Range], now: Double?) -> Ask? {
        guard plate.isFinite, plate > 0 else { return nil }
        let good = ranges.enumerated().filter { $0.element.slowest.isFinite && $0.element.fastest.isFinite && $0.element.fastest > 0 && $0.element.slowest <= $0.element.fastest }
        guard let top = good.map(\.element.fastest).max() else { return nil }
        let running = now.flatMap { $0.isFinite && $0 > 0 ? $0 : nil } ?? top
        guard running > plate * (1 + NEAR) else { return nil }
        func near(_ rate: Double) -> Bool { abs(rate - plate) <= plate * NEAR }
        // The plate's own rate, the nearest to it of all that are offered (a camera with both
        // 59.94 and 60 is asked for 60). A range holds it inside only when it is clear of both
        // ends; near one, that end stands for it, since the end's duration is the device's own
        // number and cannot fall outside. `min` keeps the first of equals, so an end that is
        // the plate's rate exactly goes before the inside of another range.
        let ends = good.filter { near($0.element.fastest) }.map { Ask(range: $0.offset, duration: .fastest, rate: $0.element.fastest) }
            + good.filter { near($0.element.slowest) }.map { Ask(range: $0.offset, duration: .slowest, rate: $0.element.slowest) }
        let inside = good.filter { $0.element.slowest < plate && plate < $0.element.fastest && !near($0.element.slowest) && !near($0.element.fastest) }
            .map { Ask(range: $0.offset, duration: .plate, rate: plate) }
        if let nearest = (ends + inside).min(by: { abs($0.rate - plate) < abs($1.rate - plate) }) { return nearest }
        // None holds it: the slowest one above, when that is slower than what it runs at.
        guard let r = good.filter({ $0.element.slowest > plate }).min(by: { $0.element.slowest < $1.element.slowest }),
              r.element.slowest < running * (1 - NEAR) else { return nil }
        return Ask(range: r.offset, duration: .slowest, rate: r.element.slowest)
    }
}
