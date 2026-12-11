import Foundation

/// The native app finds its own new versions (PLAN.md 13-native-4): the rules, with no
/// Sparkle in them.
///
/// The Electron app's updater (desktop/updates.js) was asked for on 2026-10-25 and
/// given its rules over the month after, each from something a performer would have
/// met: never a restart, a window or a question on its own; nothing downloaded while
/// the show is on a projector or live, and looked at again ten minutes later rather
/// than six hours; one notification per version, and none over a projector; a version
/// found stays found when a later look is offline at a venue; Install Updates
/// Automatically off means nothing is fetched until the performer asks; Restart to
/// Update clicked in the middle of a show asks first, and the owner's assistant is
/// refused rather than asking the room. A buyer who moves from that app to this one
/// must not meet an updater with fewer manners, so these are the same rules, line for
/// line where the two updaters can be compared, and `npm run macshell -- --core`
/// (scripts/macshell-updates.mjs) holds them to the same scenarios `npm run updates`
/// holds the Electron app's to.
///
/// What differs is the engine underneath. electron-updater gives events and a
/// download that can be started and held; Sparkle (the vendor's own updater for Mac
/// apps, which the app glue in `ChromaGlassNative/Updater.swift` drives) gives three
/// ways to look and a promise at the end:
///
///   - `checkForUpdateInformation()`: is there a newer version? Fetches nothing and
///     shows nothing. Used whenever nothing may be fetched: the switch is off, or a
///     show is on.
///   - `checkForUpdatesInBackground()` with automatic downloads on: fetches the new
///     version silently, checks its EdDSA signature and its Developer ID, and says
///     it will install it when the app quits (`willInstallUpdateOnQuit`, with a block
///     that installs it now). Used when fetching is allowed: the switch is on and no
///     show is, or the performer clicked Install.
///   - `checkForUpdates()`: Sparkle's own window. Never on its own. Only after a click,
///     and only for the one case the silent path cannot do: an app in a folder the
///     performer cannot write to, where macOS must ask for a password to replace it.
///
/// So these rules never "download"; they choose which look to ask for (`Ask`), and
/// the glue reports what Sparkle said. Sparkle's own scheduler is switched off
/// (`SUEnableAutomaticChecks` false in the packed app's Info.plist, which also keeps
/// its "check automatically?" question from ever appearing): the timer here is the
/// only clock, so its six hours, its twenty seconds after opening and its ten minutes
/// after a show are this app's, not Sparkle's.
///
/// Every packed copy is signed with the Developer ID and notarized (desktop.yml's
/// native job), so there is no ad hoc path here: a copy that is not packed (run from
/// the repository) or was told not to look is `off`, and says why.
public final class UpdateRules {
    public enum Status: String { case off, idle, checking, none, available, downloading, ready, error }

    /// How often a running app looks again: a show left up all weekend still hears of a fix.
    public static let recheck: TimeInterval = 6 * 60 * 60
    /// How long after opening it first looks: after the show is on the screen, never in its way.
    public static let firstCheck: TimeInterval = 20
    /// How soon it looks again when a download was held back for a show.
    public static let busyRetry: TimeInterval = 10 * 60

    /// What the rules ask of Sparkle (see above for which call each is).
    public enum Ask: Equatable {
        case look(download: Bool)
        case installNow
        case window
    }

    /// Everything outside the rules, handed in, so the probe can drive them with stand-ins.
    public struct Hooks {
        public var notify: (String, String) -> Void = { _, _ in }
        /// The answer to a look the performer asked for: the only box the app opens unasked by nobody.
        public var dialog: (String, String) -> Void = { _, _ in }
        /// A yes or no the performer asked for by clicking (message, detail, ok, cancel, answer).
        public var confirm: (String, String, String, String, @escaping (Bool) -> Void) -> Void = { _, _, _, _, answer in answer(false) }
        /// Why a show is on (on a projector, live), or nil.
        public var busy: () -> String? = { nil }
        /// True while a projector window is open: no notification then.
        public var quiet: () -> Bool = { false }
        /// Keep the switch.
        public var save: (Bool) -> Void = { _ in }
        /// The state as the page and the menu see it.
        public var changed: ([String: Any]) -> Void = { _ in }
        public var ask: (Ask) -> Void = { _ in }
        /// A timer: run the block after that many seconds; returns its id.
        public var after: (TimeInterval, @escaping () -> Void) -> Int = { _, _ in 0 }
        public var cancel: (Int) -> Void = { _ in }
        public init() {}
    }

    public private(set) var status: Status
    public let current: String
    public private(set) var auto: Bool
    public private(set) var version: String?
    public private(set) var error: String?
    /// The states in the order they came, for the check.
    public private(set) var history: [String] = []
    /// Why this copy does not look, or nil.
    public let off: String?

    private let hooks: Hooks
    private var told = Set<String>()
    private var manual = false
    /// The performer clicked Install for the version found (cleared by a new version).
    private var asked = false
    /// Whether the look in flight was allowed to fetch.
    private var lookFetches = false
    /// Sparkle said it cannot install this one silently: a click opens its window.
    private var needsWindow = false
    private var installing = false
    private var timer: Int?

    public init(current: String, auto: Bool, off: String?, hooks: Hooks) {
        self.current = current
        self.auto = auto
        self.off = off
        self.hooks = hooks
        status = off == nil ? .idle : .off
        error = off
        history = [status.rawValue]
    }

    /// Whether a copy looks at all, and why not: the Electron app's `updatesOff`, for this app.
    /// `packed`: a release build inside its app (a debug build run from the repository is not);
    /// `hasFeed`: the build names its feed and its key (a packed app without them was built by hand).
    public static func offReason(packed: Bool, hasFeed: Bool, environment env: [String: String]) -> String? {
        if env["CHROMAGLASS_NO_UPDATES"] != nil { return "switched off (CHROMAGLASS_NO_UPDATES)" }
        if !packed { return "run from the repository, not a packed app" }
        if !hasFeed { return "this build names no update feed" }
        if env["CHROMAGLASS_OFFLINE"] != nil { return "the network is off" }
        return nil
    }

    /// The state the page and the menu read: desktop/updates.js's, field for field (src/lib/macApp.ts `DesktopUpdateState`).
    public var state: [String: Any] {
        [
            "status": status.rawValue, "current": current, "signed": true, "auto": auto, "inPlace": true,
            "version": version as Any? ?? NSNull(), "url": NSNull(),
            "percent": status == .ready ? 100 : 0, "error": error as Any? ?? NSNull(),
        ]
    }

    private var holding: Bool { status == .available || status == .downloading || status == .ready }

    private func set(_ next: Status? = nil, version: String?? = nil, error: String?? = nil) {
        if let version { self.version = version }
        if let error { self.error = error }
        if let next, next != status {
            status = next
            history.append(next.rawValue)
            if history.count > 30 { history.removeFirst() }
        }
        hooks.changed(state)
    }

    /// One notification per version and kind, never over a projector.
    private func tell(_ key: String, _ title: String, _ body: String) {
        if told.contains(key) || hooks.quiet() { return }
        told.insert(key)
        hooks.notify(title, body)
    }

    private func answer(_ message: String, _ detail: String) {
        guard manual else { return }
        manual = false
        hooks.dialog(message, detail)
    }

    // MARK: the clock

    /// Start looking: the first look twenty seconds on, then every six hours.
    public func start() {
        guard off == nil else { return }
        arm(Self.firstCheck)
    }

    public func stop() {
        if let timer { hooks.cancel(timer) }
        timer = nil
    }

    private func arm(_ seconds: TimeInterval) {
        if let timer { hooks.cancel(timer) }
        timer = hooks.after(seconds) { [weak self] in
            guard let self else { return }
            self.timer = nil
            // The next look is set before this one is asked, so a look Sparkle never
            // answers (a session of its own still running) cannot stop the clock.
            self.arm(Self.recheck)
            self.check(manual: false)
        }
    }

    /// Looked at again soon, because a show held a download back.
    private func soon() {
        if timer != nil { arm(Self.busyRetry) }
    }

    // MARK: the doors

    /// Look now: by the clock, or the performer's Check for Updates (`manual`, answered in a box).
    public func check(manual byHand: Bool) {
        if let off {
            if byHand { hooks.dialog("Updates are off", "This copy of ChromaGlass does not look for updates: \(off).") }
            return
        }
        manual = byHand
        // Fetching by itself needs the switch on and no show; a version the performer asked
        // to install is fetched when it is found again, show or not (desktop/updates.js:
        // the click's download is never held back).
        lookFetches = (auto && hooks.busy() == nil) || asked
        if !holding { set(.checking) }
        hooks.ask(.look(download: lookFetches))
    }

    /// What the menu item or the profile sheet's button does, which is only ever a click.
    public func act() {
        guard off == nil else { check(manual: true); return }
        if status == .available {
            if needsWindow { hooks.ask(.window); return }
            asked = true
            fetch()
            return
        }
        if status == .ready {
            if installing { return }
            if let why = hooks.busy() {
                let v = version ?? ""
                hooks.confirm(
                    "Restart into ChromaGlass \(v) now?",
                    "\(why.prefix(1).uppercased())\(why.dropFirst()). ChromaGlass closes and opens again, and the wall goes dark while it does. Otherwise it installs when you quit after the show.",
                    "Restart Now", "Later"
                ) { [weak self] yes in
                    guard let self, yes, !self.installing, self.status == .ready else { return }
                    self.quit()
                }
                return
            }
            quit()
            return
        }
        check(manual: true)
    }

    /// Install Updates Automatically, from the menu or the profile sheet.
    public func setAuto(_ on: Bool) {
        auto = on
        hooks.save(on)
        set()
        // On again with a version found and waiting: fetched now, as the switch would have.
        // During a show it waits, and is looked at again soon after.
        if on, status == .available, !needsWindow {
            if hooks.busy() != nil { soon() } else { fetch() }
        }
    }

    /// The owner's assistant's Install: what a click does, except that it never restarts in
    /// the middle of a show and never asks the room. Returns why not, or nil when done.
    public func install() -> String? {
        if let off { return "this copy of ChromaGlass does not look for updates: \(off)" }
        if status == .available {
            if let busy = hooks.busy() { return "\(busy), and ChromaGlass downloads nothing and never restarts in the middle of a show: ask again after it" }
            if needsWindow { return "ChromaGlass \(version ?? "") needs the performer's password to install (macOS asks): choose Install in the ChromaGlass menu" }
            asked = true
            fetch()
            return nil
        }
        if status == .downloading { return "ChromaGlass \(version ?? "") is still downloading; it can be installed once it is ready" }
        if status != .ready { return "no new version is waiting: check first" }
        if installing { return nil }
        if let why = hooks.busy() { return "\(why), and ChromaGlass never restarts in the middle of a show: \(version ?? "") installs when ChromaGlass quits after it, or ask again then" }
        quit()
        return nil
    }

    private func fetch() {
        lookFetches = true
        set(.downloading, error: .some(nil))
        hooks.ask(.look(download: true))
    }

    private func quit() {
        installing = true
        hooks.ask(.installNow)
    }

    // MARK: what Sparkle said

    /// Sparkle found a newer version than this one (`didFindValidUpdate`).
    public func found(_ next: String) {
        let same = next == version && holding
        // A new version is a new question: an Install clicked for an older one does not carry over.
        if !same { asked = false; needsWindow = false }
        // Already on its way or in: found again, it changes nothing, whatever the switch or the show.
        if same && (status == .downloading || status == .ready) {
            answer("ChromaGlass \(next) is \(status == .ready ? "ready" : "downloading")", "It installs the next time you quit ChromaGlass, or now with Restart to Update once it has arrived.")
            return
        }
        // Fetching by itself now: the switch is on and no show is (or the performer asked).
        if lookFetches {
            set(.downloading, version: .some(next), error: .some(nil))
            answer("ChromaGlass \(next) is downloading", "It installs the next time you quit ChromaGlass, or now with Restart to Update once it has arrived.")
            return
        }
        // Found, and waiting for the performer: the switch is off, or a show is on.
        if !same { set(.available, version: .some(next)) }
        if !auto { tell("available:\(next)", "ChromaGlass \(next) is available", "Install it from the ChromaGlass menu when you are ready. Nothing installs until you do.") }
        else { soon() }
        answer("ChromaGlass \(next) is available", auto
            ? "You have \(current). It downloads by itself once the show is off the projector and not live, or now with Install ChromaGlass \(next)… in the ChromaGlass menu."
            : "You have \(current). Install ChromaGlass \(next)… in the ChromaGlass menu downloads it; it then installs when you quit ChromaGlass, or at once with Restart to Update.")
    }

    /// Sparkle found nothing newer (`updaterDidNotFindUpdate`).
    public func notFound() {
        // Status.none, spelled out: `.none` here would be Optional's, and set nothing.
        if !holding { set(Status.none, version: .some(nil)) }
        answer(holding ? "ChromaGlass \(version ?? "") is waiting" : "ChromaGlass is up to date", holding ? "It is in the ChromaGlass menu." : "You have \(current), the newest version.")
    }

    /// Sparkle has the version, checked, and installs it when the app quits (`willInstallUpdateOnQuit`).
    /// This is the only way to `ready`: Restart to Update is offered only for a version Sparkle holds.
    public func ready(_ next: String) {
        set(.ready, version: .some(next), error: .some(nil))
        tell("ready:\(next)", "ChromaGlass \(next) is ready", "It installs when you quit ChromaGlass. Restart to Update in the ChromaGlass menu does it now.")
    }

    /// Sparkle cannot install this version silently (its user driver was asked to show it):
    /// an app the performer cannot replace without a password. Offered as Install, whose click
    /// opens Sparkle's own window, where macOS asks.
    public func needsItsWindow(_ next: String) {
        needsWindow = true
        if status == .available && version == next { return }
        set(.available, version: .some(next))
        tell("available:\(next)", "ChromaGlass \(next) is available", "Install it from the ChromaGlass menu when you are ready.")
    }

    /// Sparkle's look or download failed (`didAbortWithError`, `failedToDownloadUpdate`).
    public func failed(_ message: String) {
        let said = String(message.split(separator: "\n").first ?? "").prefix(200)
        // A download that failed is offered again as Install; anything else found stays as it was.
        if status == .downloading { asked = false; set(.available, error: .some(String(said))) }
        else if holding { set(error: .some(String(said))) }
        // Offline at a venue is the usual case, and not news. Kept for the menu's own look, which says it.
        else { set(.error, error: .some(String(said))) }
        answer("Could not check for updates", "ChromaGlass could not reach its releases. Check the connection and try again from the ChromaGlass menu.")
    }

    /// The menu item for what was found: the label says what a click does (desktop/updates.js `updateMenuItem`).
    public var menuItem: (label: String, enabled: Bool)? {
        switch status {
        case .off: return nil
        case .available where version != nil: return ("Install ChromaGlass \(version!)…", true)
        case .downloading: return ("Downloading ChromaGlass \(version ?? "")…", false)
        case .ready: return ("Restart to Update to \(version ?? "")", true)
        case .checking: return ("Checking for Updates…", false)
        default: return ("Check for Updates…", true)
        }
    }
}
