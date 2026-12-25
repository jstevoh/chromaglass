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
/// Taking the asking back must not change how often it is done (54r-0e). The laptop's link
/// goes on ticking 120 times a second while the displays sleep (read on the show Mac,
/// 2026-12-24), so a wall asleep handed a plate at the projector's 3840 x 2160 straight
/// back to the 120 a second that had cost it its size in the first reading above, for as
/// long as the sleep lasted, and a quality given up is not taken back by itself. So the
/// laptop asks in the wall's place at the wall's pace: the mean gap between its refreshes
/// while it was heard, sixty a second for one that never was. The desk's plate moves as
/// often as it did a moment before, and the wall that wakes finds the engine it left.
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

    /// The pace taken for a fed wall that has not yet said its own: sixty a second.
    static let unheard = 1.0 / 60

    /// How much of the wall's gap must have passed since the last ask before the laptop's
    /// refresh asks in its place. Under one, because a refresh lands a little early as often
    /// as a little late, and one refused for being a hair early waits a whole refresh more.
    /// Seven eighths is 2 ms of that at 60 Hz, and still refuses the laptop's third refresh
    /// of the four that make up a 30 Hz wall's gap.
    static let due = 0.875

    private var fed = false
    /// The fed wall's gap between refreshes, a running mean over about eight: one gap would
    /// carry whatever the queue made it wait.
    private var gap = PlateClock.unheard
    /// When either link last asked.
    private var asked = -Double.infinity
    /// When the fed wall last ticked, or when the feeding began if it has not yet: a wall
    /// whose link never starts is silent from the moment it was fed.
    private var heard = 0.0

    public init() {}

    /// A wall is fed from `now`, or (`on` false) no longer.
    public mutating func feed(_ on: Bool, at now: Double) {
        fed = on
        heard = now
        gap = PlateClock.unheard
    }

    /// Whether a refresh of `link` at `now` asks for a frame. A fed wall's refresh after
    /// the feeding ended asks nothing (a callback already on its way when the wall closed).
    public mutating func asks(_ link: Link, at now: Double) -> Bool {
        switch link {
        case .fed:
            guard fed else { return false }
            // The gap a wall comes back over is its silence, not its pace.
            let since = now - heard
            if since > 0, since <= PlateClock.silence { gap += (since - gap) / 8 }
            heard = now
        case .own:
            guard fed else { break }
            guard now - heard > PlateClock.silence, now - asked >= gap * PlateClock.due else { return false }
        }
        asked = now
        return true
    }
}
