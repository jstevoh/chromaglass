import Foundation

/// What the helper owes the app an answer to, and since when (PLAN 13-native-6b-29b).
///
/// The app asks the helper two things that must be answered before there is a picture to show:
/// `open`, answered once by the engine's `ready` or by `{ opened: null }`, and `resize`,
/// answered once by `{ resized: … }`. A failed answer has had a road since 6b-29 and 6b-27h.
/// No answer had none: a helper stopped inside a shader compile, or a driver call that never
/// returned, left the wall black (or frozen at its old size) with a live process behind it, so
/// nothing ended, nothing failed and nothing was said. This is the count that notices.
///
/// Only an answer counts as a sign of life. The helper reads its lines strictly in order, so
/// while it works on an open it answers nothing else; and a frame's `drawn` can be written by
/// a queue that was filled before the helper stuck. So the clock runs from the later of two
/// times: when the oldest unanswered ask was sent, and when the last answer came. The second
/// matters for a queue of asks: five resizes sent together, each taking two seconds, are a
/// slow helper and not a silent one.
///
/// A value with the time given to it, so the whole rule is checked without a clock, a process
/// or a Mac (`npm run macshell -- --core`, probe mode `platewatch`). The app's half, the queue
/// it lives on and the helper it ends, is `DawnPlateWatch.swift`.
public struct PlateWatch {
    public enum Ask: String { case open, resize }

    public enum Look: Equatable {
        /// Nothing is owed: stop looking until the next ask.
        case done
        /// Something is owed and not late yet: look again after this many seconds.
        case again(after: Double)
        /// This ask has gone unanswered past the limit, for this many seconds.
        case overdue(Ask, seconds: Double)
    }

    /// Seconds without an answer before the helper is called silent. One limit for both asks.
    ///
    /// It is long on purpose, because the two mistakes do not cost the same. Waiting too long
    /// is a wall that is black for half a minute once; ending a helper that was only slow takes
    /// the Metal plate away for the rest of the launch, on the very machine that needed time.
    /// An open holds the helper's own start (its script and the GPU's device) and every shader
    /// compiled for the first time after an update. The slowest honest open on the owner's
    /// laptop is still to be read (docs/plan/needs/13-native-6b-29b-mbp.md); when it is, this
    /// number is set from it.
    public static let limit = 30.0

    private var owed: [(ask: Ask, at: Double)] = []
    private var lastAnswer = -Double.infinity

    public init() {}

    /// The ask `line` makes, when it is one that must be answered; nil for every other line.
    public static func asked(in line: [String: Any]) -> Ask? {
        if line["type"] as? String == "open" { return .open }
        return line["type"] == nil && line["resize"] != nil ? .resize : nil
    }

    /// The ask `line` (one of the helper's) answers, well or badly; nil for every other line.
    /// `ready` is the engine's own wire, and the only line with a `type` that answers anything.
    public static func answered(by line: [String: Any]) -> Ask? {
        if let type = line["type"] as? String { return type == "ready" ? .open : nil }
        if line.keys.contains("opened") { return .open }
        return line.keys.contains("resized") ? .resize : nil
    }

    public mutating func asked(_ ask: Ask, at now: Double) { owed.append((ask, now)) }

    /// The oldest ask of this kind is answered. An answer nobody is waiting for changes
    /// nothing, the clock included: it says nothing about the asks that are still open.
    public mutating func answered(_ ask: Ask, at now: Double) {
        guard let i = owed.firstIndex(where: { $0.ask == ask }) else { return }
        owed.remove(at: i)
        lastAnswer = now
    }

    public func look(at now: Double) -> Look {
        guard let oldest = owed.first else { return .done }
        let waited = now - max(oldest.at, lastAnswer)
        return waited >= Self.limit ? .overdue(oldest.ask, seconds: waited) : .again(after: Self.limit - waited)
    }
}

/// What a failed resize asks for next (PLAN 13-native-6b-27h).
///
/// The app makes the new surfaces before it asks the helper to draw into them, so after a
/// `{ resized: null }` its own set already fits the window: every later look at the window
/// found nothing to do, while the helper, which will not draw a size it could not make, sent
/// nothing. The wall stayed frozen on its last picture until somebody changed the window
/// again. So the failure itself asks again, three times with a growing wait (a resize fails
/// for want of memory more than for anything else, and the old set is let go meanwhile), and
/// then the page takes the plate back.
///
/// Only the newest resize matters. A failure with a later one still unanswered waits for it.
///
/// Nor does a failure count while a try is already put off. A window being dragged asks for a
/// new size at every frame, and where the app has no surfaces to be had each of those fails
/// at once: without the clock four frames, about 50 ms, used up every try and lost the plate
/// for the launch, before the first wait was over. The try that is due asks for the size the
/// window has by then, so nothing is lost by letting it speak for them.
public struct PlateResizes {
    public enum Next: Equatable {
        /// It worked.
        case fine
        /// It failed, and something is still to come for the size the window has now: a later
        /// resize to be answered, or a try already put off.
        case wait
        /// It failed: ask again after this many seconds, if `stillOwed` holds by then.
        case again(after: Double)
        /// It failed as often as it may.
        case giveUp
    }

    /// The waits before each new try, in seconds.
    public static let waits = [0.25, 1.0, 3.0]

    private var outstanding = 0
    private var failures = 0
    /// When the try that was put off last is due.
    private var due = -Double.infinity

    public init() {}

    /// Whether a try put off until now is still wanted: the last answer was a failure, and
    /// nothing has been asked since (a window dragged meanwhile asks for itself).
    public var stillOwed: Bool { failures > 0 && outstanding == 0 }

    public mutating func asked() { outstanding += 1 }

    public mutating func answered(ok: Bool, at now: Double) -> Next {
        outstanding = max(0, outstanding - 1)
        if ok { failures = 0; due = -.infinity; return .fine }
        if outstanding > 0 || now < due { return .wait }
        failures += 1
        guard failures <= Self.waits.count else { return .giveUp }
        let after = Self.waits[failures - 1]
        due = now + after
        return .again(after: after)
    }
}
