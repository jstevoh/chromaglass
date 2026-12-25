import Foundation

/// Whose turn it is to size the plate: one resize on its way to the Dawn helper at a time
/// (PLAN.md 13-native-6b-27c). The app's half builds only on a Mac; the rule is here, in the
/// core, so `npm run macshell -- --core` holds it to known answers with no window and no
/// GPU, as `NamedSets` and `PlateClock` are.
///
/// What was wrong. While a hand drags the show window's edge the page reports a new canvas
/// box on every refresh, and the plate answered each one at once: a new set of surfaces in
/// the old one's place, and a `resize` line naming it. The helper takes a resize only
/// between frames and imports the surfaces as it does, so it falls behind a hand that sends
/// sixty or more a second, and by the time it reads the second line the app has already
/// made the third set and let the second go. A global surface lives only as long as
/// somebody holds it (`NamedSets`), so the helper's lookup fails: "no IOSurface … (made
/// without kIOSurfaceIsGlobal?)", one line for every box it fell behind by, and the engine
/// left without surfaces to draw in between. The frames had a fault of their own: one mark
/// said "a resize is on its way", and the first answer took it down with the rest of the
/// queue still unanswered, so frames were asked into a set the helper had not been given.
///
/// Why not hold every resize's set until its answer, as an open's is. Each would then
/// succeed, and the plate would pay for all of them: a set of 4K surfaces for every box the
/// hand passed through, imported one after another, each already the wrong size, with the
/// last one, the only one anybody will look at, at the end of the queue. The boxes between
/// are not work owed. Only the latest is.
///
/// The one set that is held is the one on its way. No other resize can take its place, but an
/// open can: a page that closes its engine and opens another at once gets a set for the new
/// box without asking here (`placed`; the open names it and `NamedSets` holds it), and the
/// resize still in the pipe then names surfaces nobody has. So `sent` takes the set and keeps
/// it until the answer, two sets for the length of one resize and never more.
///
/// What this decides.
/// - `mayAsk`: no while a resize is unanswered or its rest is not over; the box is then
///   remembered as owed and nothing is made or sent. The app keeps the latest box itself
///   (`place`), so what is owed is only the word that there is one.
/// - `sent`: a resize went out, naming this set, which is held until its answer. Said after the surfaces were made, so a set that could not
///   be made leaves nothing waiting for an answer that will never come.
/// - `answered`: the helper answered it, whatever it said (a failed resize is answered too,
///   13-native-6b-27b). True starts the rest; an answer nothing here waits for is not one.
/// - `rested`: the rest is over; true when a box came meanwhile, and the app then fits the
///   plate to the latest one, if it still differs. Or if the last resize failed: a try that
///   `PlateResizes` put off can come round during the rest and is refused here like any
///   other, and since the surfaces already have the box's size nothing else would ask again.
///
/// Why the rest. Frames are held from a resize's sending to its answer. Were the owed box
/// sent the moment the answer came, a hand that keeps moving would have a resize on its way
/// at every moment and the plate would stand still, stretched, for as long as the drag
/// lasts. The rest leaves the frames `rest` seconds between two resizes, so the liquid goes
/// on moving under the hand, a little soft or a little sharp until the next size lands. A
/// single change of size, a full screen or a new display, meets no rest: it is sent at once.
///
/// It is made new at the `ready` the plate waits for: the helper answers its lines in order,
/// so nothing sent to an engine before that is still to be answered. And at the helper's end,
/// when no answer can come, so a set is not held for one.
public struct ResizeTurn {
    /// How long the plate draws undisturbed after a resize is answered: a tenth of a second,
    /// six frames on a 60 Hz screen and twelve at 120.
    public static let rest = 0.1

    private var away = false
    private var resting = false
    private var owed = false
    /// The set the resize on its way names. `Any`, so the rule stays one plain type: it
    /// holds what it is given and never looks inside.
    private var named: Any?

    public init() {}

    /// Whether the latest box may be sent now; a no is remembered.
    public mutating func mayAsk() -> Bool {
        if away || resting { owed = true }
        return !away && !resting
    }

    public mutating func sent(_ set: Any) {
        named = set
        away = true
        owed = false
    }

    /// Whether this answer is the one waited for: the app then calls `rested` after `rest`.
    public mutating func answered() -> Bool {
        guard away else { return false }
        away = false
        named = nil
        resting = true
        return true
    }

    /// Whether a box came while the last resize was on its way or the plate was resting.
    public mutating func rested() -> Bool {
        guard resting else { return false }
        resting = false
        defer { owed = false }
        return owed
    }
}
