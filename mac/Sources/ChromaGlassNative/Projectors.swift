#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import WebKit

/// The Mac's displays followed, and the projector window placed and filled on them
/// (PLAN.md 13-native-2b). The arithmetic and the rules are the core's
/// (`Screens`, tried on Linux by `npm run macshell`); this carries them out on real
/// windows.
///
/// What the Electron app had from Chromium and from its own main process, and this
/// app must do itself:
///
///  - the page is told every screen (Resources/screens.js), at its first ask and again
///    whenever macOS says the screens changed, so `useProjector` sees a projector
///    plugged in and sends the show to it, as it does in the Electron app;
///  - a window the page opens on another screen covers that screen at once, edge to
///    edge, where Electron opened it on the display and put its page in full screen
///    after it loaded (desktop/main.js `projectorWindowOptions`, `fillProjector`);
///  - a projector whose screen is unplugged comes off the wall, where macOS on its own
///    moves a full-screen window to the screen that is left, the laptop's, and the show
///    covers the desks the performer needs to put it back. Here it becomes a small
///    window in the corner of the show's screen, and goes back up by itself on the first
///    wall plugged in after.
///
/// "Covers the screen" is a borderless window the size of the screen, above the menu
/// bar, and not macOS's full screen. Full screen gives the window a Space of its own,
/// with its slide each way, a window that cannot be moved until it has left, and a
/// screen that goes black for a second when "Displays have separate Spaces" is off.
/// A borderless window moves from one wall to the next in one frame, and is what a
/// projector window is in every VJ program that has one. The show's own screen is the
/// exception: filling it is asked for only with no other screen there (the laptop's
/// "Make it full screen"), and a window above the menu bar there would sit over the
/// desks with no way back but the keyboard, so that one is macOS's full screen, which
/// a swipe or Escape leaves.
final class Projectors {
    struct Projector {
        let window: NSWindow
        /// The display it is filling, or nil while it is a window.
        var on: UInt32?
        /// Filled with macOS's own full screen (the show's screen only).
        var system: Bool
    }

    private(set) var all: [Projector] = []
    /// What happened to the projector windows, newest last (the last forty), for the log
    /// and the check: a window that will not close is a line here, not a guess.
    private(set) var events: [String] = []
    func note(_ what: String, _ window: NSWindow? = nil) {
        let line = window.map { "\(what) #\($0.windowNumber)\($0.styleMask.contains(.fullScreen) ? " (full screen)" : "")" } ?? what
        events.append(line)
        if events.count > 40 { events.removeFirst(events.count - 40) }
        NSLog("ChromaGlass projector: %@", line)
    }
    /// What to do once a window has left macOS's full screen (it cannot be moved before).
    private var afterLeaving: [ObjectIdentifier: () -> Void] = [:]
    private let showWindow: () -> NSWindow?
    private let pages: () -> [WKWebView]
    private var watching: NSObjectProtocol?
    /// The display picked for the show in the Projector menu, when it is plugged in
    /// (ProjectorMenu.swift); nil leaves the choice to `Screens.wall`.
    var pick: () -> UInt32? = { nil }
    /// After the projectors have been put where they go for a change of screens: the
    /// Projector menu looks whether there is anything to tell the performer.
    var changed: (() -> Void)?

    init(showWindow: @escaping () -> NSWindow?, pages: @escaping () -> [WKWebView]) {
        self.showWindow = showWindow
        self.pages = pages
        watching = NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in
            self?.screensChanged()
        }
    }

    deinit { if let watching { NotificationCenter.default.removeObserver(watching) } }

    // MARK: The displays, read

    static func id(of screen: NSScreen?) -> UInt32? {
        (screen?.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value
    }

    static func rect(_ r: NSRect) -> Screens.Rect { Screens.Rect(x: Double(r.origin.x), y: Double(r.origin.y), width: Double(r.width), height: Double(r.height)) }
    static func rect(_ r: Screens.Rect) -> NSRect { NSRect(x: r.x, y: r.y, width: r.width, height: r.height) }

    /// May this launch draw on an outside screen (`WallPermit`): a show always, a check only
    /// when it asked. Read once, since neither the environment nor the arguments change.
    static let permitted = WallPermit.allowed(environment: ProcessInfo.processInfo.environment, arguments: CommandLine.arguments)

    /// The laptop's own panel, for a launch that must keep to it: where its other windows
    /// open too, when the main screen is the projector. Nil for a show, and on a Mac without one.
    static var home: NSScreen? {
        permitted ? nil : NSScreen.screens.first { id(of: $0).map { CGDisplayIsBuiltin($0) != 0 } ?? false }
    }

    /// Every display as the core takes it, the main screen (the menu bar's) first, with the
    /// ones this launch may not use marked. Every wall is chosen from this list.
    static func displays() -> [Screens.Display] {
        let all = NSScreen.screens.compactMap { screen -> Screens.Display? in
            guard let id = id(of: screen) else { return nil }
            return Screens.Display(id: id, label: screen.localizedName, frame: rect(screen.frame), visible: rect(screen.visibleFrame),
                                   scale: Double(screen.backingScaleFactor), builtIn: CGDisplayIsBuiltin(id) != 0,
                                   depth: screen.depth.bitsPerPixel)
        }
        return WallPermit.mark(all, allowed: permitted)
    }

    static func screen(_ id: UInt32) -> NSScreen? { NSScreen.screens.first { Self.id(of: $0) == id } }

    var showScreen: UInt32? { Self.id(of: showWindow()?.screen ?? NSScreen.main) }

    /// What one page is told: its own window's screen is its `currentScreen`.
    func details(for web: WKWebView?) -> [String: Any] {
        Screens.details(Self.displays(), current: Self.id(of: web?.window?.screen) ?? showScreen, pick: pick())
    }

    /// Tell every page what the screens are now.
    func tellPages() {
        for web in pages() {
            web.evaluateJavaScript(Bridge.emit(channel: "screens", payload: details(for: web), door: "__cgNativeScreens"), completionHandler: nil)
        }
    }

    /// Ask the show's page to open its projector, which only a page can do (its popup is
    /// the live link between the two). screens.js turns the word into `projectorsend`. Only
    /// the show's page, the first: a projector's own page told the same would open another.
    func askPage() {
        guard let web = pages().first else { return }
        var said = details(for: web)
        said["send"] = true
        web.evaluateJavaScript(Bridge.emit(channel: "screens", payload: said, door: "__cgNativeScreens"), completionHandler: nil)
    }

    // MARK: A window the page opens

    /// The window for a projector the page opened, placed where it asked: covering the
    /// screen that place is on when that is not the show's, or else a plain window of
    /// the size it asked for, inside the show screen's free area.
    func make(content: NSView, page x: Double?, _ y: Double?, _ width: Double?, _ height: Double?) -> NSWindow {
        let displays = Self.displays()
        let show = showScreen
        var target = displays.first { $0.id == show } ?? displays.first
        if let x, let y { target = Screens.screen(forPage: x, y, width ?? 1, height ?? 1, in: displays) ?? target }
        let visible = target.map { Self.rect($0.visible) } ?? NSRect(x: 0, y: 0, width: 1280, height: 720)
        let w = min(CGFloat(width ?? 1280), visible.width), h = min(CGFloat(height ?? 720), visible.height)
        let frame = NSRect(x: visible.midX - w / 2, y: visible.midY - h / 2, width: w, height: h)

        let made = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
        made.title = "ChromaGlass Projector"
        made.backgroundColor = .black
        made.isReleasedWhenClosed = false
        made.tabbingMode = .disallowed
        made.collectionBehavior = [.fullScreenPrimary]
        made.contentView = content
        made.setFrame(frame, display: true)
        all.append(Projector(window: made, on: nil, system: false))
        note("made", made)
        if let target, target.id != show { cover(made, on: target.id) }
        made.orderFront(nil)
        return made
    }

    /// A projector window the app opens by itself, with no page asking for a place: the
    /// projector drawn by Metal (MetalProjector.swift, PLAN 13-native-2e). It covers the
    /// wall `Screens.wall` picks, the same one the page's `pickProjector` would have
    /// sent a window to; with no wall it is a window of `size` points at the bottom right
    /// of the show's screen, for a rehearsal, where it leaves the desks in view. After
    /// that it is on the list like any other projector: a pulled cable parks it, a wall
    /// plugged in takes it back up, and `close` takes it down.
    func makeOnWall(content: NSView, size: NSSize) -> NSWindow {
        let displays = Self.displays()
        let show = showScreen
        let visible = (displays.first { $0.id == show } ?? displays.first).map { Self.rect($0.visible) } ?? NSRect(x: 0, y: 0, width: 1280, height: 720)
        let w = min(size.width, visible.width), h = min(size.height, visible.height)
        let frame = NSRect(x: visible.maxX - w, y: visible.minY, width: w, height: h)

        let made = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
        made.title = "ChromaGlass Projector (Metal)"
        made.backgroundColor = .black
        made.isReleasedWhenClosed = false
        made.tabbingMode = .disallowed
        made.collectionBehavior = [.fullScreenPrimary]
        made.contentView = content
        made.setFrame(made.frameRect(forContentRect: frame), display: true)
        all.append(Projector(window: made, on: nil, system: false))
        note("made (Metal)", made)
        if let wall = Screens.wall(displays, show: show, pick: pick()) { cover(made, on: wall.id) }
        made.orderFront(nil)
        return made
    }

    /// The page closed its projector (or the show is closing). Measured on the owner's
    /// Mac (2026-11-29, `npm run macshell`): a window in macOS's full screen told to
    /// close left full screen and stayed open, a plain window on the laptop's screen with
    /// nothing in it. So a full-screen one leaves full screen first and closes once it
    /// has, and it is off the list at once, whichever way it goes.
    func close(_ window: NSWindow) {
        note("close", window)
        all.removeAll { $0.window === window }
        if window.styleMask.contains(.fullScreen) {
            afterLeaving[ObjectIdentifier(window)] = { [weak window] in window?.close() }
            window.toggleFullScreen(nil)
        } else {
            afterLeaving.removeValue(forKey: ObjectIdentifier(window))
            window.close()
        }
    }

    /// A window has closed, by whatever hand: off the list.
    func closed(_ window: NSWindow) {
        note("closed", window)
        all.removeAll { $0.window === window }
        afterLeaving.removeValue(forKey: ObjectIdentifier(window))
    }

    // MARK: Filling and parking

    private func index(_ window: NSWindow) -> Int? { all.firstIndex { $0.window === window } }

    /// The laptop's "Make it full screen" (the bridge's `fillProjector`): the newest
    /// projector fills the screen it is on. False with no projector open.
    func fillNewest() -> Bool {
        guard let newest = all.last else { return false }
        note("fill", newest.window)
        guard let on = Self.id(of: newest.window.screen) else { return false }
        if newest.on == on && (newest.window.styleMask == [.borderless] || newest.window.styleMask.contains(.fullScreen)) { return true }
        if on == showScreen {
            if !newest.window.styleMask.contains(.fullScreen) { newest.window.toggleFullScreen(nil) }
            if let at = index(newest.window) { all[at].on = on; all[at].system = true }
        } else {
            cover(newest.window, on: on)
        }
        return true
    }

    /// The Projector menu's "Put the Show on the Projector": the newest projector on the
    /// wall `Screens.wall` picks, from wherever it is, and laid again if it is there
    /// already, since this is what is pressed when the picture looks wrong. With no
    /// projector open the page is asked to open one.
    func fillWall() {
        guard let newest = all.last else { return askPage() }
        note("fill the wall", newest.window)
        if let wall = Screens.wall(Self.displays(), show: showScreen, pick: pick()) { cover(newest.window, on: wall.id) }
    }

    /// Cover a wall edge to edge, above its menu bar and Dock.
    private func cover(_ window: NSWindow, on id: UInt32) {
        guard let screen = Self.screen(id) else { return }
        if window.styleMask.contains(.fullScreen) {
            afterLeaving[ObjectIdentifier(window)] = { [weak self, weak window] in if let window { self?.cover(window, on: id) } }
            window.toggleFullScreen(nil)
            return
        }
        window.styleMask = [.borderless]
        // Above the menu bar on that screen; on the wall's own Space whichever Space
        // the laptop is on, and not swept away by Mission Control or a full-screen app
        // on the laptop's screen.
        window.level = .statusBar
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        window.hasShadow = false
        window.setFrame(screen.frame, display: true)
        window.orderFront(nil)
        if let at = index(window) { all[at].on = id; all[at].system = false }
    }

    /// Off the wall: a plain window in the corner of the show's screen, behind the show.
    private func park(_ window: NSWindow) {
        if window.styleMask.contains(.fullScreen) {
            afterLeaving[ObjectIdentifier(window)] = { [weak self, weak window] in if let window { self?.park(window) } }
            window.toggleFullScreen(nil)
            return
        }
        let visible = (showWindow()?.screen ?? NSScreen.main).map { Self.rect($0.visibleFrame) } ?? Screens.Rect(x: 0, y: 0, width: 1280, height: 720)
        window.styleMask = [.titled, .closable, .resizable, .miniaturizable]
        window.level = .normal
        window.collectionBehavior = [.fullScreenPrimary]
        window.hasShadow = true
        window.setFrame(Self.rect(Screens.parked(on: visible)), display: true)
        if let show = showWindow() { window.order(.below, relativeTo: show.windowNumber) } else { window.orderFront(nil) }
        if let at = index(window) { all[at].on = nil; all[at].system = false }
    }

    /// The window entered macOS's full screen (by the green button, menu, or `fillNewest`).
    func enteredFullScreen(_ window: NSWindow) {
        note(index(window) == nil ? "entered full screen, not listed" : "entered full screen", window)
        if let at = index(window), let on = Self.id(of: window.screen) {
            all[at].on = on
            all[at].system = true
        }
    }

    /// The window left macOS's full screen: do what was waiting for that.
    func leftFullScreen(_ window: NSWindow) {
        note(index(window) == nil ? "left full screen, not listed" : "left full screen", window)
        if let at = index(window) { all[at].system = false; if afterLeaving[ObjectIdentifier(window)] == nil { all[at].on = nil } }
        afterLeaving.removeValue(forKey: ObjectIdentifier(window))?()
    }

    /// macOS says the screens changed: tell the pages, then put every projector where
    /// the core says it goes now.
    func screensChanged(_ displays: [Screens.Display]? = nil) {
        tellPages()
        let now = displays ?? Self.displays()
        for p in all {
            // Where a window that covers a wall is now, for a wall that changed its resolution
            // under it. One in macOS's own full screen is macOS's to resize.
            let covering = p.on != nil && !p.system && !p.window.styleMask.contains(.fullScreen)
            switch Screens.placement(on: p.on, displays: now, show: showScreen, pick: pick(), frame: covering ? Self.rect(p.window.frame) : nil) {
            case .fill(let id): cover(p.window, on: id)
            case .park: park(p.window)
            case .stay: break
            }
        }
        changed?()
    }

    /// For the check: each projector's frame, whether it covers its screen, and its level.
    var said: [[String: Any]] {
        all.map { p in
            let f = p.window.frame
            return ["number": p.window.windowNumber, "frame": Self.rect(f).json, "on": p.on.map { Int($0) } ?? NSNull(), "system": p.system,
                    "covers": p.window.screen.map { $0.frame == f } ?? false, "borderless": p.window.styleMask == [.borderless],
                    "fullScreen": p.window.styleMask.contains(.fullScreen),
                    "level": p.window.level.rawValue, "screen": Self.id(of: p.window.screen).map { Int($0) } ?? NSNull()]
        }
    }
}
#endif
