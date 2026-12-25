#if os(macOS)
import AppKit
import ChromaGlassShellCore
import CoreAudio
import IOKit.ps

/// Show mode in the Show menu (PLAN.md 13-native-1v): the switch, the lines under it, and the
/// one step a person has to do once. What is changed and how it is put back is the core's
/// (`ShowMode`), what macOS is asked is `MacSettings`; this file only throws the switch and
/// says what came of it.
///
/// Every change is made on a queue of its own and none on the main thread: a shortcut takes
/// a second to run, and the plate would stand still for it.
final class ShowModeHost: NSObject {
    /// The items at the top of the Show menu, made once and then only ticked, greyed or
    /// hidden, as the rest of that menu is (ShowHost `build`).
    let items: [NSMenuItem]
    private(set) var on = false
    /// Between the pick and its answer. The switch is grey, so it cannot be thrown twice.
    private(set) var busy = false
    /// The displays as the Projector menu reads them, and ShowHost's panel of plain text.
    var wall: () -> WallScreens.State? = { nil }
    var note: (String, String) -> Void = { _, _ in }

    private let launch: Launch
    private let settings: ShowModeSettings
    private let keeper: ShowMode.Keeper
    private let work = DispatchQueue(label: "chromaglass.show-mode", qos: .userInitiated)
    private var report: ShowMode.Report?
    private var watcher: Process?
    /// A check's launch changes a file and never the Mac it runs on, and has nobody to ask.
    private var pretend: Bool { launch.checkFile != nil }

    private let toggleItem = NSMenuItem(title: "Show Mode", action: nil, keyEquivalent: "")
    private let setUpItem = NSMenuItem(title: "Set Up Do Not Disturb…", action: nil, keyEquivalent: "")
    private let lineItems: [NSMenuItem]

    init(launch: Launch) {
        self.launch = launch
        settings = launch.checkFile != nil ? PretendSettings(dataDir: launch.dataDir) : MacSettings()
        keeper = ShowMode.Keeper(dataDir: launch.dataDir, settings: settings)
        lineItems = ["quiet", "night", "corners", "awake", "wall", "sound", "power"].map {
            let item = NSMenuItem(title: "", action: nil, keyEquivalent: "")
            item.identifier = NSUserInterfaceItemIdentifier("show-mode-\($0)")
            item.isEnabled = false
            item.indentationLevel = 1
            return item
        }
        items = [toggleItem] + lineItems + [setUpItem]
        super.init()
        toggleItem.identifier = NSUserInterfaceItemIdentifier("show-mode")
        toggleItem.target = self
        toggleItem.action = #selector(thrown(_:))
        toggleItem.toolTip = "Silences notifications, holds Night Shift off and turns hot corners off until the show is over, then puts them back"
        setUpItem.identifier = NSUserInterfaceItemIdentifier("show-mode-setup")
        setUpItem.target = self
        setUpItem.action = #selector(setUpPicked(_:))
        redraw()
        // Whatever a launch that died left changed is put back before anything else, and if
        // that was minutes ago this is the same show, so the switch goes back on.
        busy = true
        work.async { [weak self] in
            guard let self else { return }
            let again = self.keeper.recover()
            DispatchQueue.main.async {
                self.busy = false
                if again {
                    AppLog.say("show-mode", "the app stopped during a show; Show mode is turned on again")
                    self.set(true)
                } else {
                    self.redraw()
                }
            }
        }
    }

    // MARK: The switch

    @objc private func thrown(_ sender: Any?) { toggle() }

    func toggle() { set(!on) }

    private func set(_ want: Bool) {
        guard !busy, want != on else { return }
        busy = true
        redraw()
        let gaveWay = report?.quiet == .over && !pretend
        work.async { [weak self] in
            guard let self else { return }
            var said: ShowMode.Report?
            var back = true, lost = false
            if want {
                said = self.keeper.begin {
                    guard let program = Bundle.main.executableURL else { return }
                    self.watcher = ShowMode.startWatcher(program, dataDir: self.launch.dataDir, pretend: self.pretend)
                    if self.watcher == nil { AppLog.say("show-mode", "the watcher did not start; a crash is put right at the next launch") }
                }
            } else {
                back = self.keeper.end()
                // A Focus the owner had on gave way to ours, and no app can put one back.
                // macOS may, for one that a place or an hour turns on; asked, not assumed.
                lost = back && gaveWay && (QuietShortcut.look() ?? "").isEmpty
            }
            DispatchQueue.main.async {
                self.busy = false
                self.on = want
                self.report = said
                self.redraw()
                AppLog.say("show-mode", want ? "on: \(self.lines().map(\.text).joined(separator: "; "))" : back ? "off, everything put back" : "off, something would not go back; tried again at the next launch")
                if want { self.turnedOn() } else if !back {
                    self.note("Show mode is off", "One of the Mac's settings would not go back to what it was.\nChromaGlass will try again the next time it opens. Until then, look at\nNight Shift and Hot Corners in System Settings, and at Do Not Disturb\nin Control Center.")
                } else if lost {
                    self.note("Show mode is off", "The Focus you had on before the show has not come back.\nTurn it on again in Control Center.")
                }
            }
        }
    }

    /// Nothing is said when all is well: the tick is the answer. A line that is not fine is
    /// said out loud, since whoever threw the switch is about to look at the wall instead.
    private func turnedOn() {
        guard !pretend else { return }
        let wrong = lines().filter { !$0.fine }
        if report?.quiet == .missing { return askToSetUp(besides: wrong.filter { $0.id != "quiet" }) }
        guard !wrong.isEmpty else { return }
        note("Show mode is on", "Look at this before the doors open:\n\n" + wrong.map { "• \($0.text)" }.joined(separator: "\n"))
    }

    /// The app is quitting. The watcher puts things back a second from now; without one they
    /// are put back here, and the quit waits for it.
    func leaving() {
        work.sync {
            guard keeper.stands else { return }
            if let watcher, watcher.isRunning { keeper.leaving() } else { _ = keeper.end() }
        }
    }

    // MARK: The menu

    private func lines() -> [ShowMode.Line] {
        guard let report else { return [] }
        let state = wall()
        return ShowMode.lines(report, wall: state?.attached ?? ProjectorMenu.attached(), show: state?.show, pick: state?.pick, around: Self.around())
    }

    func redraw() {
        toggleItem.state = on ? .on : .off
        toggleItem.isEnabled = !busy
        let said = Dictionary(uniqueKeysWithValues: (on ? lines() : []).map { ("show-mode-\($0.id)", $0) })
        for item in lineItems {
            let line = said[item.identifier?.rawValue ?? ""]
            item.isHidden = line == nil
            if let line { item.title = (line.fine ? "" : "⚠︎ ") + line.text }
        }
        setUpItem.isHidden = !(on && report?.quiet == .missing)
        setUpItem.isEnabled = !busy
    }

    // MARK: The one step

    @objc private func setUpPicked(_ sender: Any?) { setUp() }

    /// macOS lets no app turn a Focus on, only a shortcut its owner has added. The app writes
    /// that shortcut, and adding it is one press in Shortcuts, once for this Mac.
    private func askToSetUp(besides wrong: [ShowMode.Line]) {
        let alert = NSAlert()
        alert.messageText = "Show mode is on, but notifications are not silenced yet"
        alert.informativeText = "macOS only lets a shortcut turn on Do Not Disturb. ChromaGlass has one ready: press Set Up, then Add Shortcut in the window that opens. This is needed once on this Mac."
            + (wrong.isEmpty ? "" : "\n\nAlso look at this before the doors open:\n" + wrong.map { "• \($0.text)" }.joined(separator: "\n"))
        alert.addButton(withTitle: "Set Up")
        alert.addButton(withTitle: "Not Now")
        if alert.runModal() == .alertFirstButtonReturn { setUp() }
    }

    private func setUp() {
        guard !pretend else { return }
        work.async { [weak self] in
            guard let self else { return }
            if let why = QuietShortcut.offer() {
                AppLog.say("show-mode", "the shortcut could not be made: \(why)")
                DispatchQueue.main.async {
                    self.note("Do Not Disturb could not be set up", "\(why)\n\nTurn on Do Not Disturb in Control Center for this show.")
                }
                return
            }
            // The press happens in another app, which tells nobody. Looked for for three
            // minutes; after that the next time the switch is thrown finds it.
            self.lookForIt(tries: 90)
        }
    }

    private func lookForIt(tries: Int) {
        guard tries > 0 else { return }
        work.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self else { return }
            guard QuietShortcut.added() else { return self.lookForIt(tries: tries - 1) }
            guard self.keeper.stands else { return }
            let quiet = self.keeper.quietAgain()
            DispatchQueue.main.async {
                self.report?.quiet = quiet
                self.redraw()
                AppLog.say("show-mode", "the shortcut was added; notifications: \(quiet.rawValue)")
            }
        }
    }

    // MARK: Read, never changed

    static func around() -> ShowMode.Around {
        ShowMode.Around(soundOnScreen: soundOnScreen(), onBattery: onBattery())
    }

    /// The name of the display the Mac's sound is going to, nil when it goes anywhere else.
    /// A projector plugged in over HDMI is offered as a speaker, and macOS may take it.
    private static func soundOnScreen() -> String? {
        func read<T>(_ object: AudioObjectID, _ what: AudioObjectPropertySelector, into value: inout T) -> Bool {
            var at = AudioObjectPropertyAddress(mSelector: what, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
            var size = UInt32(MemoryLayout<T>.size)
            return withUnsafeMutablePointer(to: &value) { AudioObjectGetPropertyData(object, &at, 0, nil, &size, $0) } == noErr
        }
        var device = AudioObjectID(0)
        var transport = UInt32(0)
        guard read(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice, into: &device), device != 0,
              read(device, kAudioDevicePropertyTransportType, into: &transport),
              transport == kAudioDeviceTransportTypeHDMI || transport == kAudioDeviceTransportTypeDisplayPort else { return nil }
        var name: Unmanaged<CFString>?
        guard read(device, kAudioObjectPropertyName, into: &name), let name else { return "the projector" }
        return name.takeRetainedValue() as String
    }

    private static func onBattery() -> Bool? {
        guard let info = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(), let from = IOPSGetProvidingPowerSourceType(info)?.takeUnretainedValue() else { return nil }
        return from as String == kIOPMBatteryPowerKey
    }
}
#endif
