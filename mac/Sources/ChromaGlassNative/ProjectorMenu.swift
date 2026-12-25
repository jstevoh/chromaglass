#if os(macOS)
import AppKit
import ChromaGlassShellCore

/// The Projector menu, and the few things the app says about a projector unasked.
///
/// The owner plays rooms whose projector nobody can name until the cable is in (2026-12-24).
/// macOS does most of it, but four faults it leaves to System Settings, which is no place to
/// be with a room waiting: a projector it has put in mirroring (the room sees the desks), one
/// linked at 30 frames a second because the cable cannot carry its 4K any faster, the desks
/// opened on the projector and the show on the laptop, and two outside screens of which the
/// first is not the wall. Each is one item here. What the items are, and when a notice is
/// said, is the core's (`WallScreens`), where the made-up projectors of `npm run macshell`
/// reach it; this file reads the displays and carries the items out.
///
/// The displays are read from CoreGraphics, not `NSScreen`: a mirrored display has no
/// `NSScreen` at all, so to AppKit a projector showing a copy of the desks is not there.
///
/// Every change of the displays is made `.forSession`: it is undone at log out, so a mode
/// picked for one room does not follow the projector, or the Mac, to the next.
final class ProjectorMenu: NSObject, NSMenuDelegate {
    let menu = NSMenu(title: "Projector")
    private let pick: WallScreens.Pick
    private let projectors: Projectors
    private weak var window: NSWindow?
    /// A check's launch has nobody to answer a sheet (`check` turns it off to press one).
    private var quiet: Bool
    /// The mode each display had before the app changed it, for "Go Back to".
    private var before: [UInt32: CGDisplayMode] = [:]
    /// The notices said (`WallScreens.spent` lets go of them).
    private var said: Set<String> = []
    private var showing = false
    /// `WallPermit.copied`'s last word, so one mirror is one line in the log.
    private var copied: String?
    private var acts: [WallScreens.Item.Act] = []
    private var leaving: NSObjectProtocol?

    init(dataDir: URL, projectors: Projectors, window: NSWindow, quiet: Bool) {
        pick = WallScreens.Pick(store: ShowStore(dataDir: dataDir))
        self.projectors = projectors
        self.window = window
        self.quiet = quiet
        super.init()
        menu.delegate = self
        menu.autoenablesItems = false
        projectors.pick = { [weak self] in self?.pickedDisplay() }
        projectors.changed = { [weak self] in self?.look() }
        // A projector plugged in before the app was opened makes no change of screens.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in self?.look() }
    }

    // MARK: The displays, read

    static func mode(_ m: CGDisplayMode) -> WallScreens.Mode {
        WallScreens.Mode(width: m.pixelWidth, height: m.pixelHeight, hz: m.refreshRate, scaled: m.pixelWidth != m.width)
    }

    /// The modes worth offering: usable for a desktop, not interlaced and not stretched
    /// (IOGraphicsTypes.h: kDisplayModeInterlacedFlag 0x40, kDisplayModeStretchedFlag 0x800).
    ///
    /// `drawnAt2x` adds the modes macOS leaves out of its plain list: on the owner's
    /// projector all five 3840 × 2160 modes drawn at 2x ("looks like 1920 × 1080"), the one
    /// macOS itself picks for it, are only in the longer list (89 modes plain, 205 with them,
    /// 2026-12-24). They are not offered, since many are a bigger picture scaled down to the
    /// signal and not a signal of that size, but a mode the projector was found in has to be
    /// findable to be put back.
    static func modes(_ id: CGDirectDisplayID, drawnAt2x: Bool = false) -> [CGDisplayMode] {
        let asked: CFDictionary? = drawnAt2x ? [kCGDisplayShowDuplicateLowResolutionModes: kCFBooleanTrue] as CFDictionary : nil
        return (CGDisplayCopyAllDisplayModes(id, asked) as? [CGDisplayMode] ?? []).filter { $0.isUsableForDesktopGUI() && $0.ioFlags & 0x840 == 0 }
    }

    /// The display's own name for itself, the same after a replug where its id is not.
    static func key(_ id: CGDirectDisplayID) -> String {
        guard let uuid = CGDisplayCreateUUIDFromDisplayID(id)?.takeRetainedValue(), let said = CFUUIDCreateString(nil, uuid) else { return "display \(id)" }
        return said as String
    }

    static func attached() -> [WallScreens.Attached] {
        var ids = [CGDirectDisplayID](repeating: 0, count: 16)
        var count: UInt32 = 0
        guard CGGetOnlineDisplayList(16, &ids, &count) == .success else { return [] }
        return ids.prefix(Int(count)).compactMap { id in
            guard let now = CGDisplayCopyDisplayMode(id) else { return nil }
            let of = CGDisplayMirrorsDisplay(id)
            return WallScreens.Attached(id: id, key: key(id), label: Projectors.screen(id)?.localizedName ?? "",
                                        builtIn: CGDisplayIsBuiltin(id) != 0, mirrors: of == kCGNullDirectDisplay ? nil : of,
                                        mode: mode(now), modes: modes(id).map(mode))
        }
    }

    /// Read by Show mode's own line too (ShowModeHost), so the two say one thing.
    func state() -> WallScreens.State {
        WallScreens.State(attached: Self.attached(), show: projectors.showScreen, pick: pick.key(), before: before.mapValues(Self.mode))
    }

    /// Asked at every change of screens and every word to a page, so the displays' mode
    /// lists, which are slow to read, are left out: a key and an id are enough.
    private func pickedDisplay() -> UInt32? {
        guard let key = pick.key() else { return nil }
        return NSScreen.screens.compactMap { Projectors.id(of: $0) }.first { Self.key($0) == key }
    }

    // MARK: The menu

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let items = WallScreens.menu(state())
        acts = items.map(\.act)
        for (at, one) in items.enumerated() {
            if one.apart { menu.addItem(.separator()) }
            let made = NSMenuItem(title: one.title, action: one.act == .none ? nil : #selector(chosen(_:)), keyEquivalent: "")
            made.target = self
            made.tag = at
            made.isEnabled = one.act != .none
            made.state = one.ticked ? .on : .off
            menu.addItem(made)
        }
    }

    @objc private func chosen(_ sender: NSMenuItem) {
        guard acts.indices.contains(sender.tag) else { return }
        act(acts[sender.tag])
    }

    func act(_ what: WallScreens.Item.Act) {
        switch what {
        case .none: break
        case .fill: projectors.fillWall()
        case .pick(let key):
            pick.set(key)
            projectors.screensChanged()
        case .swap: swap()
        case .unmirror: unmirror()
        case .mode(let id, let want): change(id, to: want)
        case .back(let id):
            guard let was = before[id] else { return }
            if take(id, was, "go back to") { before[id] = nil } else { failed() }
        }
    }

    // MARK: Carrying them out

    /// The desks to the Mac's own panel. The show then goes to the wall they left: a
    /// projector that is open is moved there, and with none open the page is asked for one.
    private func swap() {
        guard let window, let panel = Self.attached().first(where: { $0.builtIn && $0.mirrors == nil }), let screen = Projectors.screen(panel.id) else { return }
        // A window cannot be moved to another screen while it is in macOS's full screen.
        if window.styleMask.contains(.fullScreen) {
            leaving = NotificationCenter.default.addObserver(forName: NSWindow.didExitFullScreenNotification, object: window, queue: .main) { [weak self] _ in
                guard let self else { return }
                if let leaving = self.leaving { NotificationCenter.default.removeObserver(leaving) }
                self.leaving = nil
                self.swap()
            }
            window.toggleFullScreen(nil)
            return
        }
        let free = screen.visibleFrame
        let size = NSSize(width: min(window.frame.width, free.width), height: min(window.frame.height, free.height))
        window.setFrame(NSRect(x: free.midX - size.width / 2, y: free.midY - size.height / 2, width: size.width, height: size.height), display: true)
        window.makeKeyAndOrderFront(nil)
        projectors.tellPages()
        projectors.fillWall()
    }

    /// Every copy becomes a screen of its own. macOS then says the screens changed, and the
    /// show goes to the projector as it does for one just plugged in. Where the projector was
    /// the main one of the pair the desks are left on it, so they are brought back after.
    private func unmirror() {
        let copies = WallScreens.mirrored(Self.attached())
        guard !copies.isEmpty else { return }
        let done = Self.configure { config in
            copies.allSatisfy { CGConfigureDisplayMirrorOfDisplay(config, $0, kCGNullDirectDisplay) == .success }
        }
        guard done else { return failed() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self, self.state().swapped else { return }
            self.swap()
        }
    }

    /// Another mode, kept only if somebody says the projector is showing a picture. A
    /// projector may take a mode it lists and show nothing, or a "signal out of range" the
    /// laptop knows nothing of; then nobody presses Keep and it goes back by itself.
    private func change(_ id: UInt32, to want: WallScreens.Mode) {
        guard let was = CGDisplayCopyDisplayMode(id), let mode = Self.modes(id).first(where: { Self.mode($0) == want }), take(id, mode, "use") else { return failed() }
        // The first mode is the one to go back to, however many changes follow.
        let first = before[id]
        before[id] = first ?? was
        guard let window else { return }
        let alert = NSAlert()
        alert.messageText = "Is the projector showing a picture?"
        alert.addButton(withTitle: "Keep \(want.said)")
        alert.addButton(withTitle: "Go Back")
        Self.clickOnly(alert)
        var left = 15
        let say = { alert.informativeText = "It goes back to \(Self.mode(was).said) in \(left) seconds." }
        say()
        let timer = Timer(timeInterval: 1, repeats: true) { timer in
            left -= 1
            say()
            if left <= 0 { timer.invalidate(); window.endSheet(alert.window, returnCode: .alertSecondButtonReturn) }
        }
        RunLoop.main.add(timer, forMode: .common)
        showing = true
        alert.beginSheetModal(for: window) { [weak self] answer in
            timer.invalidate()
            guard let self else { return }
            self.showing = false
            // In the notes, because a hand on the Mac can answer it too: a trial that waits for
            // the countdown reads here that somebody pressed Keep with seconds still left.
            self.projectors.note("the question about the picture ended with \(answer == .alertFirstButtonReturn ? "Keep" : "Go Back") (\(answer.rawValue)), \(left) s left")
            if answer == .alertFirstButtonReturn { return }
            if self.take(id, was, "nobody kept it, back to") { self.before[id] = first } else { self.failed() }
        }
    }

    /// `set`, written in the projectors' notes with what macOS says the display runs at
    /// afterwards: "taken" beside the old size is a change macOS agreed to and did not make.
    private func take(_ id: UInt32, _ mode: CGDisplayMode, _ why: String) -> Bool {
        let words = { (m: WallScreens.Mode) in m.scaled ? m.said + " at 2x" : m.said }
        let ok = Self.set(id, mode)
        let now = CGDisplayCopyDisplayMode(id).map { words(Self.mode($0)) } ?? "nothing"
        projectors.note("\(why) \(words(Self.mode(mode))): \(ok ? "taken" : "refused"), macOS now says \(now)")
        return ok
    }

    /// The first button of an alert answers to Return, and these sheets come up over desks somebody
    /// may be typing at. A stray Return would keep a mode the projector may show nothing of, which is
    /// the one answer the 15 seconds are there to keep from being given by nobody; so the first button
    /// takes a click, and Escape is the way back.
    private static func clickOnly(_ alert: NSAlert) {
        alert.buttons.first?.keyEquivalent = ""
        alert.buttons.last?.keyEquivalent = "\u{1b}"
    }

    private static func set(_ id: UInt32, _ mode: CGDisplayMode) -> Bool {
        configure { CGConfigureDisplayWithDisplayMode($0, id, mode, nil) == .success }
    }

    private static func configure(_ change: (CGDisplayConfigRef) -> Bool) -> Bool {
        var made: CGDisplayConfigRef?
        guard CGBeginDisplayConfiguration(&made) == .success, let config = made else { return false }
        guard change(config) else { CGCancelDisplayConfiguration(config); return false }
        return CGCompleteDisplayConfiguration(config, .forSession) == .success
    }

    private func failed() {
        guard let window, !quiet else { return }
        let alert = NSAlert()
        alert.messageText = "macOS would not change the projector"
        alert.informativeText = "Try System Settings, Displays. Unplugging the cable and plugging it in again also makes macOS look at the projector afresh."
        alert.beginSheetModal(for: window)
    }

    // MARK: Saying what is wrong

    /// After the screens settle: macOS says they changed several times for one cable.
    private var waiting: DispatchWorkItem?
    private func look() {
        waiting?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.notice() }
        waiting = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: work)
    }

    private func notice() {
        let now = state()
        said = WallScreens.spent(said, now)
        // A display that has gone took its mode with it.
        before = before.filter { at in now.attached.contains { $0.id == at.key } }
        // Before the guard: a check is quiet, and a check is who this is for.
        let copy = WallPermit.copied(now.attached, allowed: Projectors.permitted)
        if let copy, copy != copied { projectors.note(copy) }
        copied = copy
        guard !quiet, !showing, let window, window.attachedSheet == nil, let one = WallScreens.notice(now, said: said) else { return }
        said.insert(one.id)
        let alert = NSAlert()
        alert.messageText = one.title
        alert.informativeText = one.text
        alert.addButton(withTitle: one.button)
        alert.addButton(withTitle: "Leave It")
        Self.clickOnly(alert)
        showing = true
        alert.beginSheetModal(for: window) { [weak self] answer in
            guard let self else { return }
            self.showing = false
            // On the next turn: the sheet is still closing, and a change of mode opens one.
            if answer == .alertFirstButtonReturn { DispatchQueue.main.async { self.act(one.act) } }
        }
    }

    // MARK: Asked by a check

    /// The trial of this menu on a real projector (scripts/macshell-wall.mjs `wallInTheApp`),
    /// one step to a call, the answer always what the app and macOS then say. It goes through
    /// the menu's own items and the sheet's own buttons, found by their words, so the check
    /// presses what a hand would. Three steps are the room's part and not the app's: a copy
    /// made of the desks, the desks put on the wall, and a mode somebody else picked.
    /// `ShowWindow.checkWindows` is the only caller, on a launch opened by a check.
    func check(_ ask: [String: Any]) -> [String: Any] {
        var did = true
        let wall = { Self.attached().first { !$0.builtIn } }
        if let title = ask["press"] as? String {
            menuNeedsUpdate(menu)
            let item = menu.items.first { $0.isEnabled && $0.action != nil && $0.title == title }
            if let item { chosen(item) }
            did = item != nil
        } else if let title = ask["answer"] as? String {
            let button = window?.attachedSheet.flatMap { Self.buttons(in: $0.contentView).first { $0.title == title } }
            button?.performClick(nil)
            did = button != nil
        } else if ask["loud"] as? Bool == true {
            quiet = false
            look()
        } else if ask["mirror"] as? Bool == true {
            if let wall = wall(), let panel = Self.attached().first(where: { $0.builtIn }) {
                did = Self.configure { CGConfigureDisplayMirrorOfDisplay($0, wall.id, panel.id) == .success }
            } else { did = false }
        } else if ask["desksOnWall"] as? Bool == true {
            if let window, let wall = wall(), let screen = Projectors.screen(wall.id) {
                window.setFrame(screen.visibleFrame.insetBy(dx: 80, dy: 80), display: true)
                projectors.tellPages()
            } else { did = false }
        } else if let want = ask["mode"] as? [String: Any] {
            let width = want["width"] as? Int, height = want["height"] as? Int
            let hz = want["hz"] as? Double ?? 60, scaled = want["scaled"] as? Bool ?? false
            let fits = wall().map { Self.modes($0.id, drawnAt2x: true) }?.filter { (m: CGDisplayMode) -> Bool in
                m.pixelWidth == width && m.pixelHeight == height && (m.pixelWidth != m.width) == scaled
            } ?? []
            if let wall = wall(), let mode = fits.min(by: { abs($0.refreshRate - hz) < abs($1.refreshRate - hz) }) {
                did = take(wall.id, mode, "a check asks for")
            } else {
                projectors.note("a check asks for \(want), which the projector does not list (\(fits.count) fit)")
                did = false
            }
        }
        menuNeedsUpdate(menu)
        let sheet = window?.attachedSheet
        let items = menu.items.filter { !$0.isSeparatorItem }.map { one -> [String: Any] in
            ["title": one.title, "enabled": one.isEnabled, "ticked": one.state == .on]
        }
        let displays = Self.attached().map { d -> [String: Any] in
            var said: [String: Any] = ["id": Int(d.id), "label": d.label, "builtIn": d.builtIn, "width": d.mode.width, "height": d.mode.height, "hz": d.mode.hz, "scaled": d.mode.scaled]
            if let of = d.mirrors { said["mirrors"] = Int(of) }
            said["modes"] = Set(d.modes.filter { !$0.scaled }.map(\.said)).sorted()
            return said
        }
        var out: [String: Any] = ["did": did, "menu": items, "displays": displays, "projectors": projectors.said, "events": Array(projectors.events.suffix(8))]
        if let sheet { out["sheet"] = ["said": Self.words(in: sheet.contentView), "buttons": Self.buttons(in: sheet.contentView).map(\.title)] as [String: Any] }
        if let on = projectors.showScreen { out["desksOn"] = Int(on) }
        return out
    }

    private static func buttons(in view: NSView?) -> [NSButton] {
        guard let view else { return [] }
        return (view as? NSButton).map { [$0] } ?? view.subviews.flatMap(buttons)
    }

    private static func words(in view: NSView?) -> [String] {
        guard let view else { return [] }
        if let text = view as? NSTextField { return [text.stringValue] }
        return view.subviews.flatMap(words)
    }
}
#endif
