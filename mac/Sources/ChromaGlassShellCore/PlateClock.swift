import Foundation

/// Which display's refresh asks the helper for the plate's next frame (PLAN 13-native-1h-2h).
///
/// What was read: on the show Mac with a 3840 x 2160 projector at 60 Hz (2026-12-24), the
/// plate drawn at the wall's whole size held that size for about twenty seconds and then
/// fell: the engine's canvas went to 2880 x 1620 and then 1920 x 1080 and stayed there, the
/// solver's grid went from 512 to 384, and the wall showed about 49 new frames a second
/// where the box-sized plate before it had shown 59. The helper's own number for a frame
/// at that size was 7.70 ms of GPU.
///
/// Why, as far as the code says (the second reading on that Mac is what settles it): the
/// frames were asked on the laptop screen's refresh, 120 a second, because the plate's
/// clock is the display link of the plate's own wall under the page. A projector at 60 Hz
/// can show half of them at most (618 of 1,192 surfaces in ten seconds were dropped by the
/// wall unseen), and a frame that costs 7.70 ms does not fit the 8.33 ms between two of
/// the laptop's refreshes once two walls present it. The engine reads its screen's rate
/// from the gaps between its own frames (`Cadence`, src/lib/stepClock.ts), so it believed
/// a 120 Hz screen, counted the refreshes it missed, and gave up pixels and then the grid
/// to catch a rate nobody in the room could see.
///
/// The rule: while a wall is fed, the wall's own refresh asks, and the laptop's does not.
/// The plate under the page then gets each frame the room gets, shown twice on a 120 Hz
/// screen, which is the right way round: the room is the show and the laptop is the desk.
/// The engine reads a 60 Hz screen from frames asked 60 times a second, and a frame has
/// 16.7 ms and the governor's eleven of GPU work to fit in, not 8.3.
///
/// The one thing that must not happen is a plate nobody asks: a fed wall whose link has
/// stopped (the cable pulled between two refreshes, a display asleep, a wall closing
/// without saying so) would freeze the laptop's plate too. So the laptop's refresh takes
/// the asking back when the fed wall has been silent for `silence`, and gives it up again
/// at the wall's next refresh. A quarter of a second: fifteen missed refreshes at 60 Hz
/// and seven at 30, far past any late callback, and short enough that the desk's plate is
/// moving again before a hand has reached the cable.
///
/// Kept here, with no window and no GPU, so `npm run macshell -- --core` asks it known
/// answers through `cgshell-probe plateclock`; `DawnPlate.tick` asks this same rule on
/// every refresh of either link, so the rule checked is the rule that runs.
public struct PlateClock {
    /// The two links a tick can come from: the plate's own wall under the page, and the
    /// wall the plate feeds.
    public enum Link: String { case own, fed }

    /// How long the fed wall's link may say nothing before the plate's own link asks again.
    public static let silence = 0.25

    private var fed = false
    /// When the fed wall last ticked, or when the feeding began if it has not yet: a wall
    /// whose link never starts is silent from the moment it was fed.
    private var heard = 0.0

    public init() {}

    /// A wall is fed from `now`, or (`on` false) no longer.
    public mutating func feed(_ on: Bool, at now: Double) {
        fed = on
        heard = now
    }

    /// Whether a refresh of `link` at `now` asks for a frame. A fed wall's refresh after
    /// the feeding ended asks nothing (a callback already on its way when the wall closed).
    public mutating func asks(_ link: Link, at now: Double) -> Bool {
        switch link {
        case .fed:
            guard fed else { return false }
            heard = now
            return true
        case .own:
            return !fed || now - heard > PlateClock.silence
        }
    }

    /// How many frames a second the plate is asked for, given the rate of its own wall's
    /// screen and of the fed wall's (nil or 0 when there is none, or it is not known). A
    /// take is stamped with this (13-native-1h-2j): it used to take the laptop's 120 while
    /// a 60 Hz projector was asking, so the recorder shared its bits out over twice the
    /// frames that came and put its keyframes half as often as it meant to. The same test
    /// of silence as `asks`, so the two cannot name different links.
    public func rate(own: Double, fed rate: Double?, at now: Double) -> Double {
        guard fed, now - heard <= PlateClock.silence, let rate, rate > 0 else { return own }
        return rate
    }
}
