import Foundation

/// When the projector's wall asks the page for a frame (PLAN 54n-11g).
///
/// What was read: with the show window in the Dock and the page drawing the plate, the
/// Metal wall stood still. Two runs on a Mac with a 60 Hz screen (2026-12-25): 38 new
/// frames a second on the wall before the window went down, 0.0 for all of the thirty
/// seconds it was there, 37 once it was back. The page's engine drew nothing and its own
/// animation frames were at 0.0 a second, while its timers still ran, at 19 of 20. The
/// same thirty seconds with the helper's plate on the wall never dropped below 57.
///
/// Why: the page draws on `requestAnimationFrame`, and macOS stops that for a window
/// nobody can see. The show has always had an answer to it: the page's own projector
/// window runs its own animation frames and asks the show for each one
/// (`window.__chromaglassFrame`, `askFrame` in src/engine/frame/run.ts). The Metal wall
/// took that window's place and only ever took what it was sent, so nobody asked.
///
/// The rule: the wall counts how long it has gone without a page frame, and after
/// `silence` it asks on each of its own refreshes until the page draws by itself again.
/// Never while the page is drawing: an ask on top of a page's own frame is a second clock
/// for one engine, which is what `drawGate` turns down in the page, and a show nobody has
/// minimised must run exactly as it did.
///
/// Why silence and not "the window is minimised": a window is also stopped when another
/// app lies over all of it, when its Space is not the one in front, and when the laptop's
/// screen sleeps with the projector still lit, and macOS names each of these differently
/// and some of them late. What the room sees is one thing, that no frame came.
///
/// Kept here, with no window and no page, so `npm run macshell -- --core` asks it known
/// answers through `cgshell-probe pageask`.
public struct PageAsk {
    /// How long without a page frame before the wall asks for one. Six frames at 60 Hz:
    /// longer than any gap between two frames of a show that is running well, short enough
    /// that the wall holds one picture for a tenth of a second and no more.
    public static let silence = 0.1
    /// Asks out with no frame taken for them. The page answers an ask at once and its worker
    /// draws later, so a plate slower than the wall would otherwise be asked faster than it
    /// can draw, and every ask would wait in the worker behind the last, showing the room an
    /// older and older moment. Two, so that one is being drawn while the next waits.
    public static let waiting = 2
    /// After this long the asks still owed are taken as declined, not late. The page turns an
    /// ask down when it comes too close to a frame of its own, and says nothing when it does;
    /// counted for ever, two of those would stop the asking and with it the wall.
    public static let declined = 0.25
    /// After this long an ask whose answer never came is given up. WebKit answers every
    /// evaluation, with an error if the page has gone, so this is for the case nobody has
    /// seen; without it, one lost answer would stop the wall for the rest of the show.
    public static let lost = 2.0
    /// Answers that the page's own animation frame fired since the last ask, before the
    /// asking is given back to the page. Not one: the frame registered just before a window
    /// goes down can fire long after. And not ten in a row: a page at 60 Hz under a wall at
    /// 120 answers yes and no by turns.
    public static let ownAnswers = 10
    /// After giving back, no asking for this long unless a page frame has come since. A page
    /// that is on the screen and draws nothing has chosen to; asked again a tenth of a
    /// second later it would be driven by the wall for as long as it stood still.
    public static let rest = 1.0

    /// Whether the wall is the page's clock now.
    public private(set) var asking = false
    /// Asks sent with no frame taken for them yet.
    public private(set) var owed = 0

    private var lastFrame: Double?
    private var lastAsk = -Double.infinity
    private var unanswered = false
    private var own = 0
    private var lastOwn = -Double.infinity
    private var restUntil = -Double.infinity

    public init() {}

    /// The wall was sent a page frame.
    public mutating func frame(at now: Double) {
        lastFrame = now
        // A frame nobody asked for is the page drawing by itself, so the next silence is a
        // new one. A frame that answers an ask made before the giving back is not.
        if owed > 0 { owed -= 1 } else if !asking { restUntil = -Double.infinity }
    }

    /// One refresh of the wall. True: ask the page now (the ask is counted as sent).
    public mutating func mayAsk(byPage: Bool, at now: Double) -> Bool {
        guard byPage else {
            // The helper feeds this wall, or nothing does yet. The page owes it nothing, and
            // when the wall comes back to the page the silence starts from there.
            self = PageAsk()
            return false
        }
        guard let last = lastFrame else {
            lastFrame = now
            return false
        }
        if !asking {
            guard now - last >= Self.silence, now >= restUntil else { return false }
            asking = true
            own = 0
            owed = 0
        }
        if unanswered, now - lastAsk < Self.lost { return false }
        if owed > 0, now - max(lastAsk, last) >= Self.declined { owed = 0 }
        guard owed < Self.waiting else { return false }
        owed += 1
        unanswered = true
        lastAsk = now
        return true
    }

    /// The page's answer to an ask: 1 if an animation frame of its own fired since the ask
    /// before, 0 if none did, -1 if there is no show in the page to ask (it is loading, or
    /// it is a page without a plate).
    public mutating func answered(_ said: Int, at now: Double) {
        unanswered = false
        guard asking else { return }
        if said < 0 {
            asking = false
            owed = 0
            restUntil = now + Self.silence
            return
        }
        guard said > 0 else { return }
        own = now - lastOwn > Self.silence ? 1 : own + 1
        lastOwn = now
        if own >= Self.ownAnswers {
            asking = false
            restUntil = now + Self.rest
        }
    }

    /// What the wall asks the page. The hook is the one the page's own projector window
    /// calls. The rest is how the page says its own frames are back: an animation frame
    /// asked for here fires only once the window can be seen again. What it remembers
    /// between two asks is kept on the hook itself, so a page that puts up a new hook (a new
    /// plate, a reload) starts clean, and `window` gains no new name.
    public static let script = """
    (() => { const f = window.__chromaglassFrame; if (typeof f !== 'function') return -1; \
    const own = f.wallOwn ? 1 : 0; f.wallOwn = false; \
    if (!f.wallWaits) { f.wallWaits = true; \
    requestAnimationFrame(() => { f.wallWaits = false; f.wallOwn = true; }); } \
    f(); return own; })()
    """
}
