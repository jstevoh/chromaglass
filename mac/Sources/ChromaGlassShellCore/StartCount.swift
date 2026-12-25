import Foundation

/// How often the app has started on this data folder, told to the page so that it teaches
/// a hand only on a person's first starts (src/lib/startHints.ts holds the rule and the
/// number; `npm run macshell -- --core` holds this to known answers).
///
/// Reported by the owner on 2026-12-24: the lines saying how to press the screen came up at
/// every start. The page counted its starts in the web view's storage, which is the right
/// place in a browser and not enough here. A check's launch is handed an empty store on
/// purpose (ShowWindow.swift), and storage belongs to an origin, so a show server that comes
/// up on another port than last time hands the page an empty one too. The data folder's own
/// `show.json` outlives both, so the count the app keeps is kept there.
public struct StartCount {
    /// The field in show.json: how many starts there have been.
    public static let field = "starts"

    /// The answer for a launch with no one at it: far past any number of taught starts, so
    /// a harness films and measures the desk a performer sees from their fourth start on.
    public static let unattended = 1000

    public let store: ShowStore

    public init(store: ShowStore) {
        self.store = store
    }

    /// The starts before this one, and this one counted. `check` is a check's or a
    /// measuring launch (a debug build's `--check-eval` or `--dawn-plate`): it is told
    /// `unattended` and writes nothing, so a harness pointed at the performer's own folder
    /// cannot use up their first starts.
    public func take(check: Bool) -> Int {
        if check { return Self.unattended }
        // A value of the wrong shape (a hand edit) reads as none counted.
        let before = max(0, store.read()[Self.field] as? Int ?? 0)
        store.write([Self.field: min(before, Self.unattended) + 1])
        return before
    }
}
