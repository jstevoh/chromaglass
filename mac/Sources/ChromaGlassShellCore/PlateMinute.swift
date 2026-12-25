import Foundation

/// What the helper's plate did since it was last asked: the frames it handed over, how
/// many of them went to a fed wall as well, over how long, and the longest time with no
/// frame at all (PLAN 54r-1n-s2).
///
/// What was missing: the show soak (`npm run nativesoak -- --show`) judged the plate by the
/// page's own frame count, and under the helper the page draws nothing, so that count stays
/// at 0 for the whole run. The soak therefore launched the page's plate (CG_METAL_PLATE=0)
/// and a pass said nothing about the plate a show is drawn with. The only numbers the
/// helper's plate kept were `DawnPlate`'s results at the end of a timed run, which a three
/// hour show never reaches.
///
/// What is counted, and why this and not the wall's own `presented`: a frame is counted
/// when the helper says it drew one and the app puts its surface up (`DawnPlate.tookFrame`,
/// past the frames the helper kept back). The wall's `presented` counts new frames too
/// (a refresh with no new frame is its `repeats`, and it presents nothing), but it is
/// the display's side, it exists only while a wall is up, and it keeps no longest gap:
/// a helper that stopped for five seconds reads there as a minute some frames short.
/// The soak's stall mark is about the engine having stopped, with a wall or without
/// one, so it reads the handing over. The wall's own counters are reported beside
/// these, for the pace.
///
/// The longest gap is the mark's whole reading, so two things about it are deliberate.
/// It counts the time from the last frame to the asking: a helper that stopped forty
/// seconds ago has a gap of forty seconds now, not the sixtieth of a second between its
/// last two frames. And the last frame's time is kept when the counts are reset: a stall
/// that began in one minute and ended in the next is one stall of its whole length in
/// the minute it ended, not two short ones that each pass a two second bar. A plate
/// that has not drawn yet is silent from the moment it began.
///
/// Kept here, with no window and no GPU, so `npm run macshell -- --core` asks it known
/// answers through `cgshell-probe plateminute`; the app's meter (`PlateMinuteReport.swift`)
/// holds one of these and nothing else of the arithmetic.
public struct PlateMinute {
    /// One answer: the frames handed over and the frames of those that fed a wall, the
    /// seconds they were counted over, and the longest silence in seconds.
    public struct Reading: Equatable {
        public let frames: Int
        public let fed: Int
        public let seconds: Double
        public let gap: Double
    }

    private var frames = 0
    private var fed = 0
    /// When the counting began: the plate's beginning, or the last asking that reset.
    private var since = 0.0
    /// When the last frame was handed over, or when the plate began if none has been.
    /// Not moved by a reset.
    private var last = 0.0
    /// The longest time between two frames since `since`, the first of the two being
    /// `last` as it stood, which may be a frame from before the reset.
    private var gap = 0.0

    public init() {}

    /// A plate begins at `now`: every count from zero, and silent from here.
    public mutating func began(at now: Double) {
        frames = 0
        fed = 0
        since = now
        last = now
        gap = 0
    }

    /// A frame was handed over at `now`, to a fed wall as well when `fed`.
    public mutating func took(at now: Double, fed toWall: Bool) {
        frames += 1
        if toWall { fed += 1 }
        gap = max(gap, now - last)
        last = now
    }

    /// The reading at `now`; with `reset`, the counts and the longest gap start again
    /// from here, and the last frame's time is kept.
    public mutating func read(at now: Double, reset: Bool) -> Reading {
        let reading = Reading(frames: frames, fed: fed, seconds: now - since, gap: max(gap, now - last))
        if reset {
            frames = 0
            fed = 0
            since = now
            gap = 0
        }
        return reading
    }
}
