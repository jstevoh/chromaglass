import Foundation

/// View → Projector Drawn by Metal, as it is kept (PLAN 13-native-6g-3): whether the show sent
/// to the wall goes to the Metal wall (MetalProjector.swift) or to a web view's window. The
/// menu item and the wall are the app's (`MetalProjectorChoice`); the rule is here, in the
/// core, so `npm run macshell -- --core` holds it to known answers with no window and no GPU,
/// as it holds the plate's (PlateChoice.swift).
///
/// What was wrong. The choice was one Bool in the user defaults, and the defaults belong to
/// the bundle id, not to the data folder. So it had the trap 13-native-6b-14g found in the
/// plate's choice: a launch on a folder of its own (`macpack --check`, every check launch,
/// which sets `CHROMAGLASS_USER_DATA`) read and wrote the same Bool as the copy in
/// Applications. The page can set the choice too (the bridge's `metal` `choose`, which the
/// desk's own switch sends), so a check that drove the page's switch would have left the
/// owner's projector on Metal, or off it, with no word. Here it is kept in the launch's own
/// `show.json` (ShowStore, as the plate's choice and the OSC choice are), so another folder is
/// another file.
///
/// Why this is smaller than the plate's rule. The projector has no default to turn and no
/// failure to keep: it is off until the performer turns it on (the web view's projector stays
/// the fallback, 13-native-1b: the Metal wall waits on the page's readback when the show is
/// GPU-bound), and a wall that cannot open says so where the performer asked for it, so
/// nothing is written behind their back. So one field, the performer's word, and nothing else.
///
/// The old defaults key, unlike the plate's, did hold only the performer's word (the run's
/// switch was never written, and nothing else wrote it), so a performer who had turned it on
/// would find it off after the update if it were dropped. It is carried over once (`adopt`),
/// and only by a launch on the app's own folder: a check launch must not read the owner's
/// choice into its own file any more than write into theirs. The app takes the key out of the
/// defaults once it is carried, so no later launch, of any folder, reads it again.
///
/// `CG_METAL_PROJECTOR` in the environment is one run's word and is never written: `1` is on,
/// `0` off, anything else no word at all (a typo must not move a show's wall).
public struct ProjectorChoice {
    /// Off until the performer turns it on.
    public static let onByDefault = false

    /// The field in show.json: `{"word": Bool}`.
    public static let field = "projectorByMetal"

    /// The defaults key the choice was kept under before (MetalProjector.swift until 6g-3).
    public static let oldKey = "projectorDrawnByMetal"

    public let store: ShowStore

    public init(store: ShowStore) {
        self.store = store
    }

    /// One run's word from the environment, or nil.
    public static func forced(environment: [String: String]) -> Bool? {
        switch environment["CG_METAL_PROJECTOR"] {
        case "1": return true
        case "0": return false
        default: return nil
        }
    }

    /// The performer's word, read from the file now; nil when there is none, or the field is
    /// of the wrong shape (a hand edit, a later version's), which the next write replaces.
    public func word() -> Bool? {
        (store.read()[Self.field] as? [String: Any])?["word"] as? Bool
    }

    /// What this run plays: the run's word, else the performer's, else off.
    public func chosen(forced: Bool?) -> Bool {
        forced ?? word() ?? Self.onByDefault
    }

    /// The performer's word, from the menu item or the page's switch.
    public func set(_ on: Bool) {
        store.write([Self.field: ["word": on]])
    }

    /// The old key's value, carried into this file when the file holds no word of its own.
    /// Answers whether it was carried (the app then takes the old key out). A word already
    /// here is newer than the old key and stands.
    @discardableResult
    public func adopt(old: Bool?) -> Bool {
        guard let old, word() == nil else { return false }
        set(old)
        return true
    }
}
