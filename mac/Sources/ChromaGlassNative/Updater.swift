#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
#if canImport(Sparkle)
import Sparkle
#endif
#if canImport(UserNotifications)
import UserNotifications
#endif

/// The app finds its own new versions (PLAN.md 13-native-4): Sparkle, under the rules
/// in the core's `UpdateRules` (which say why each rule is, and which of Sparkle's
/// three ways to look each case uses).
///
/// Sparkle is linked only into the packed app: `scripts/macpack.mjs` fetches its
/// framework (a pinned release, its checksum checked) and builds with it on the
/// search path, so `canImport(Sparkle)` is true there and nowhere else. A debug build
/// run from the repository has no Sparkle and no feed, and its rules say "off: run
/// from the repository", which is also what the Electron app says run from the repo.
/// The package stays free of dependencies (Package.swift says why it builds on Linux).
///
/// What this file adds to the rules is only the Mac's side of them: the ChromaGlass
/// menu's two items (what a click does, and Install Updates Automatically), the
/// profile sheet's `updates` messages and the "update" channel (Resources/bridge.js),
/// one notification delivered quietly to Notification Center (provisional, so macOS
/// never asks "allow notifications?" in the middle of a set: that would be a question
/// the app asked on its own), and the two boxes a click may get.
///
/// Sparkle's own scheduler is off (`SUEnableAutomaticChecks` false in the packed
/// Info.plist), so it never asks whether to check automatically and never looks by
/// itself; its standard window appears only after a click, for the one case the
/// silent path cannot do (macOS needs a password to replace the app).
final class Updater: NSObject {
    private(set) var rules: UpdateRules!
    private let store: ShowStore
    /// The page told of each change (the show's window's "update" channel).
    var tell: (([String: Any]) -> Void)?
    /// Why a show is on, and whether a projector is open (ShowWindow), once the window is up.
    var busy: () -> String? = { nil }
    var quiet: () -> Bool = { false }

    private let actionItem = NSMenuItem(title: "Check for Updates…", action: #selector(menuAct), keyEquivalent: "")
    private let autoItem = NSMenuItem(title: "Install Updates Automatically", action: #selector(menuAuto), keyEquivalent: "")
    private var timers: [Int: Timer] = [:]
    private var nextTimer = 1
    #if canImport(Sparkle)
    private var controller: SPUStandardUpdaterController?
    private var installNow: (() -> Void)?
    #endif

    init(launch: Launch) {
        store = ShowStore(dataDir: launch.dataDir)
        super.init()
        let info = Bundle.main.infoDictionary ?? [:]
        let feed = (info["SUFeedURL"] as? String).map { !$0.isEmpty } ?? false
        let key = (info["SUPublicEDKey"] as? String).map { !$0.isEmpty } ?? false
        var off = UpdateRules.offReason(packed: launch.packed, hasFeed: feed && key, environment: ProcessInfo.processInfo.environment)
        #if !canImport(Sparkle)
        if off == nil { off = "this build was made without its updater" }
        #endif
        // A check's launch never looks: it is not the performer's copy, and its network is the check's.
        if off == nil, launch.checkFile != nil { off = "a check's launch" }
        let version = info["CFBundleShortVersionString"] as? String ?? "0.0.0"

        var hooks = UpdateRules.Hooks()
        hooks.notify = { [weak self] title, body in self?.notify(title, body) }
        hooks.dialog = { message, detail in
            let alert = NSAlert()
            alert.messageText = message
            alert.informativeText = detail
            alert.addButton(withTitle: "OK")
            alert.runModal()
        }
        hooks.confirm = { message, detail, ok, cancel, answer in
            let alert = NSAlert()
            alert.messageText = message
            alert.informativeText = detail
            alert.addButton(withTitle: ok)
            alert.addButton(withTitle: cancel)
            answer(alert.runModal() == .alertFirstButtonReturn)
        }
        hooks.busy = { [weak self] in self?.busy() }
        hooks.quiet = { [weak self] in self?.quiet() ?? false }
        hooks.save = { [weak self] on in self?.store.write(["autoUpdate": on]) }
        hooks.changed = { [weak self] state in self?.changed(state) }
        hooks.ask = { [weak self] ask in self?.perform(ask) }
        hooks.after = { [weak self] seconds, run in
            guard let self else { return 0 }
            let id = self.nextTimer
            self.nextTimer += 1
            self.timers[id] = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in
                self?.timers[id] = nil
                run()
            }
            return id
        }
        hooks.cancel = { [weak self] id in self?.timers.removeValue(forKey: id)?.invalidate() }
        // Kept where the Electron app keeps it (show.json `autoUpdate`), so the hand-over carries it.
        let auto = store.read()["autoUpdate"] as? Bool != false
        rules = UpdateRules(current: version, auto: auto, off: off, hooks: hooks)

        #if canImport(Sparkle)
        if off == nil {
            let controller = SPUStandardUpdaterController(startingUpdater: false, updaterDelegate: self, userDriverDelegate: self)
            controller.updater.automaticallyChecksForUpdates = false
            do {
                try controller.updater.start()
                self.controller = controller
            } catch {
                AppLog.say("update", "the updater did not start: \(error.localizedDescription)")
            }
        }
        #endif
        actionItem.target = self
        autoItem.target = self
        rules.start()
    }

    /// The two items, just under About in the ChromaGlass menu, as the Electron app has them.
    func installMenu() {
        guard rules.off == nil, let app = NSApp.mainMenu?.items.first?.submenu else { return }
        app.insertItem(actionItem, at: 1)
        app.insertItem(autoItem, at: 2)
        refreshMenu()
    }

    private func refreshMenu() {
        if let item = rules.menuItem {
            actionItem.title = item.label
            actionItem.isEnabled = item.enabled
        }
        autoItem.state = rules.auto ? .on : .off
    }

    @objc private func menuAct() { rules.act() }
    @objc private func menuAuto() { rules.setAuto(!rules.auto) }

    private func changed(_ state: [String: Any]) {
        refreshMenu()
        tell?(state)
    }

    /// The bridge's `updates` message from the show's page: `{op: state|act|auto, on}`.
    func handle(_ body: Any?) -> [String: Any] {
        let msg = body as? [String: Any] ?? [:]
        switch msg["op"] as? String {
        case "act": rules.act()
        case "auto": rules.setAuto(msg["on"] as? Bool == true)
        default: break
        }
        return rules.state
    }

    private func notify(_ title: String, _ body: String) {
        #if canImport(UserNotifications)
        // Only inside a real app: the notification centre has no bundle to speak for otherwise.
        guard Bundle.main.bundleURL.pathExtension == "app" else { return }
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .provisional]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            center.add(UNNotificationRequest(identifier: "update-\(title)", content: content, trigger: nil))
        }
        #endif
    }

    private func perform(_ ask: UpdateRules.Ask) {
        #if canImport(Sparkle)
        guard let updater = controller?.updater else { rules.failed("the updater is not running"); return }
        switch ask {
        case .look(let download):
            updater.automaticallyDownloadsUpdates = download
            if download { updater.checkForUpdatesInBackground() } else { updater.checkForUpdateInformation() }
        case .installNow:
            if let now = installNow { installNow = nil; now() }
        case .window:
            updater.checkForUpdates()
        }
        #else
        rules.failed("this build was made without its updater")
        #endif
    }
}

#if canImport(Sparkle)
extension Updater: SPUUpdaterDelegate, SPUStandardUserDriverDelegate {
    private static func version(_ item: SUAppcastItem) -> String { item.displayVersionString }

    func updater(_ updater: SPUUpdater, didFindValidUpdate item: SUAppcastItem) {
        DispatchQueue.main.async { self.rules.found(Self.version(item)) }
    }

    func updaterDidNotFindUpdate(_ updater: SPUUpdater) {
        DispatchQueue.main.async { self.rules.notFound() }
    }

    func updater(_ updater: SPUUpdater, didAbortWithError error: Error) {
        // "No update" also arrives here as an error, after updaterDidNotFindUpdate said it.
        let ns = error as NSError
        if ns.domain == SUSparkleErrorDomain && ns.code == Int(SUError.noUpdateError.rawValue) { return }
        AppLog.shared.write("update", "the update stopped: \(error.localizedDescription)")
        DispatchQueue.main.async { self.rules.failed(error.localizedDescription) }
    }

    func updater(_ updater: SPUUpdater, failedToDownloadUpdate item: SUAppcastItem, error: Error) {
        AppLog.shared.write("update", "\(Self.version(item)) did not download: \(error.localizedDescription)")
        DispatchQueue.main.async { self.rules.failed(error.localizedDescription) }
    }

    /// Sparkle holds the version, signature and Developer ID checked, and installs it when the
    /// app quits. True: the app installs it sooner only on Restart to Update (the rules' `installNow`).
    func updater(_ updater: SPUUpdater, willInstallUpdateOnQuit item: SUAppcastItem, immediateInstallationBlock immediateInstallHandler: @escaping () -> Void) -> Bool {
        DispatchQueue.main.async {
            self.installNow = immediateInstallHandler
            self.rules.ready(Self.version(item))
        }
        return true
    }

    /// The quit Sparkle makes to put a new version in place says so in the host log, so a
    /// note sent after it does not read as the app stopping by itself (54n item 6, 13-exit).
    func updaterWillRelaunchApplication(_ updater: SPUUpdater) {
        AppLog.quitWhy = "the updater is relaunching it to install a new version"
    }

    // Gentle reminders: a look by itself that Sparkle would answer with its window is told to
    // the rules instead, which offer it in the menu; the window waits for a click.
    var supportsGentleScheduledUpdateReminders: Bool { true }

    func standardUserDriverShouldHandleShowingScheduledUpdate(_ update: SUAppcastItem, andInImmediateFocus immediateFocus: Bool) -> Bool { false }

    func standardUserDriverWillHandleShowingUpdate(_ handleShowingUpdate: Bool, forUpdate update: SUAppcastItem, state: SPUUserUpdateState) {
        guard !handleShowingUpdate, !state.userInitiated else { return }
        let v = Self.version(update)
        DispatchQueue.main.async { self.rules.needsItsWindow(v) }
    }
}
#endif
#endif
