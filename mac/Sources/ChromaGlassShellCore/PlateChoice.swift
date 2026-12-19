import Foundation

/// View → Plate Drawn by Metal, as it is kept and decided (PLAN 13-native-6g): the page's
/// plate on the Dawn helper, under the page, is what a launch plays unless the performer
/// said otherwise or this build's helper failed. The menu item and the helper are the
/// app's (`PlateByMetalChoice` in PlateUnderPage.swift); the rule is here, in the core, so
/// `npm run macshell -- --core` can hold it to known answers with no window and no GPU.
///
/// What was wrong with the choice as 13-native-6 left it. It was one Bool in the user
/// defaults, off unless turned on, and a helper that failed wrote `false` over it. Three
/// things followed, and each is fixed by what is kept here rather than by the default alone.
///
/// 1. Off meant two things. Under one Bool "the performer never touched it", "the performer
///    turned it off" and "a helper failed once" all read `false`, so the day the default
///    turned on there was no telling whose word a stored `false` was. Here the performer's
///    word (`word`, written only by the menu item) and a failure (`refusedBy`) are two fields,
///    and no field at all means no one has spoken: the default applies. The old defaults key
///    is not read: it never held a word that was surely the performer's.
///
/// 2. A failure was for ever. One bad start (a Mac with no Metal wall, a helper that ended
///    with an error in the middle of a set) turned the choice off until someone found the
///    item and ticked it. That was right while the choice was a thing a performer had asked
///    for, and is wrong for a default: an update that mends the helper would never be tried.
///    Here a failure names the build that failed (`refusedBy`), and holds only while that
///    build is the one launched. The same build does not walk into the same end twice; the
///    next build tries once more; ticking the item clears it at once.
///
/// 3. A check's launch could turn the owner's choice off (13-native-6b-14g). The defaults
///    belong to the bundle id, not to the data folder, so `macpack --check`, which opens the
///    packed app on a folder of its own, shared them with the copy in Applications: its helper
///    failing wrote the owner's choice off. Here the choice is kept in the data folder's own
///    `show.json` (ShowStore, as the OSC choice and Install Updates Automatically are), so a
///    launch on another folder reads and writes another file and cannot reach the owner's.
///
/// `CG_METAL_PLATE` in the environment is one run's word and is never written: `1` plays
/// the helper's plate whatever is kept, `0` plays the page's own (a reading of the web
/// view's plate beside the helper's needs both from one build). A check's launch (a debug
/// build's `--check-eval`, or `--dawn-plate` asking its own way) plays the page's plate
/// unless that word is `1`, so the desktop checks go on measuring the plate they were
/// written against until they are moved over one by one.
///
/// Why the launch show is not decided here. Whether the Metal plate plays the launch show
/// is the owner's, on Gate B, a three-hour soak and a set of the owner's own (PLAN
/// 13-native-6g); this constant only says which plate an untouched copy plays meanwhile, and
/// turning it back is this one line.
public struct PlateChoice {
    /// What a copy plays when no one has spoken and nothing has failed.
    public static let onByDefault = true

    /// The field in show.json: `{"word": Bool, "refusedBy": "<build>"}`, either part absent.
    public static let field = "plateByMetal"

    /// What is kept: the performer's own word (nil until the item is first ticked) and the
    /// build whose helper failed (nil when none has, or the item was ticked since).
    public struct Kept: Equatable {
        public var word: Bool?
        public var refusedBy: String?
        public init(word: Bool? = nil, refusedBy: String? = nil) {
            self.word = word
            self.refusedBy = refusedBy
        }
    }

    public let store: ShowStore
    /// This launch's build, as `build(version:number:stamp:)` names it.
    public let build: String

    public init(store: ShowStore, build: String) {
        self.store = store
        self.build = build
    }

    /// The name a failure is kept under. A packed app is its version and build number
    /// ("1.3.2808 (2808)"): an update is another name, so it tries the helper again. A
    /// build run from the repository has no version, and one constant word for all of them
    /// would hold a failure across every rebuild, so it is named by when its binary was
    /// written: the fix rebuilt is another build, the same binary launched again is not.
    public static func build(version: String?, number: String?, stamp: Date?) -> String {
        if let version, !version.isEmpty { return number.map { "\(version) (\($0))" } ?? version }
        return "repository \(Int(stamp?.timeIntervalSince1970 ?? 0))"
    }

    /// One run's word from the environment, or nil: `CG_METAL_PLATE=1` on, `=0` off, and
    /// anything else is no word at all (a typo must not turn a show's plate over).
    public static func forced(environment: [String: String]) -> Bool? {
        switch environment["CG_METAL_PLATE"] {
        case "1": return true
        case "0": return false
        default: return nil
        }
    }

    /// What is kept, read from the file now. A field of the wrong shape (a hand edit, a
    /// later version's) reads as not there: the default applies, and the next write of ours
    /// puts a well-formed one in its place.
    public func kept() -> Kept {
        guard let saved = store.read()[Self.field] as? [String: Any] else { return Kept() }
        return Kept(word: saved["word"] as? Bool, refusedBy: saved["refusedBy"] as? String)
    }

    /// What the next launch of this build plays, with no word from the environment: the
    /// performer's word, else the default, unless this build's helper has failed since.
    public var next: Bool {
        let now = kept()
        if now.refusedBy == build { return false }
        return now.word ?? Self.onByDefault
    }

    /// What this launch plays. `forced` is the environment's word (`forced(environment:)`),
    /// `check` a check's launch.
    public func plays(forced: Bool?, check: Bool) -> Bool {
        if let forced { return forced }
        if check { return false }
        return next
    }

    /// This build's helper failed: kept, so the next launch of this build plays the page's
    /// own plate. The performer's word is left as it was: a failure is not their answer,
    /// and the build after this one acts on it again.
    public func refuse() {
        var now = kept()
        now.refusedBy = build
        write(now)
    }

    /// The item was ticked: the performer's word becomes the other of what the next launch
    /// would have played, and any failure is forgotten (asking again is asking to try
    /// again). Answers the new word.
    @discardableResult
    public func toggle() -> Bool {
        let word = !next
        write(Kept(word: word, refusedBy: nil))
        return word
    }

    /// The whole field at once (ShowStore merges at the top level only), so a part taken
    /// out here is out of the file, and every other field of show.json is kept.
    private func write(_ now: Kept) {
        var saved: [String: Any] = [:]
        if let word = now.word { saved["word"] = word }
        if let refusedBy = now.refusedBy { saved["refusedBy"] = refusedBy }
        store.write([Self.field: saved])
    }
}
