#if canImport(AppKit) && DEBUG
import AppKit
import ChromaGlassShellCore
import WebKit

/// The check's questions about windows (scripts/macshell-windows.mjs), answered only by a
/// debug build opened with `--check-eval`, as ShowHost answers its own: what the app
/// reads of the displays and has done with each projector, a list of displays the check
/// made up, told to the pages exactly as a real change is, and the show's window covered
/// or minimised and back, beside a bare window treated the same way, and the rate the
/// page's frames come at, focused and in the background, beside that bare window's.
/// The last two cases are the Gate A lines' (scripts/macshell-gate.mjs): the app's own
/// process id, so the check reads macOS's list of what keeps the display awake for this
/// process and no other, and the show's window closed as its red button closes it.
extension ShowWindow {
    /// The bare window: a web view with the engine's defaults, none of `KeepDrawing`'s.
    /// One per launch. It must be in this app: WebKit's settings here are per web view,
    /// not per process (unlike the Chromium switches that spoiled the Electron check's
    /// first control, scripts/desktop.mjs), so a window beside the show is a fair one.
    private static var control: (window: NSWindow, web: WKWebView)?

    /// The same two seconds the Electron check counts (scripts/desktop.mjs `FRAMES_JS`).
    static let framesJS = "return await new Promise((done) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(() => done(JSON.stringify({ fps: n / 2, took: performance.now() - t0, vis: document.visibilityState })), 2000); });"

    func checkWindows(_ name: String, _ body: Any?, from web: WKWebView?, reply: @escaping (Any?, String?) -> Void) -> Bool {
        switch name {
        case "check-live":
            // What the stream's helper did, in its own counts and the byte door's: bodies
            // written down the pipe and refused, whether a helper runs (scripts/macshell-live.mjs).
            reply(["helper": live.helper.counts(), "door": frames.state()], nil)
            return true
        case "check-windows":
            let raw = Projectors.displays().filter { !$0.off }.map { d -> [String: Any] in
                ["id": Int(d.id), "label": d.label, "frame": d.frame.json, "visible": d.visible.json, "scale": d.scale, "builtIn": d.builtIn]
            }
            reply(["displays": raw, "wallPermitted": Projectors.permitted, "show": projectors.showScreen.map { Int($0) } ?? NSNull(), "projectors": projectors.said,
                   "awake": KeepDrawing.reading(self.web), "showSeen": window.occlusionState.contains(.visible),
                   "saved": saver.saved, "events": projectors.events,
                   // Projector windows still on screen, listed or not: a window off the list but open is a leak.
                   "open": NSApp.windows.filter { $0.isVisible && $0.title == "ChromaGlass Projector" }.count], nil)
        case "check-projector-menu":
            // The Projector menu read and pressed (ProjectorMenu.swift `check`), then every
            // projector page asked what its picture covers: a wall can have the right window
            // and a plate inside it that leaves bars.
            // And what it is drawn in (the page's own `webgpu.screen`, and what the web
            // view says of the display's range), for a projector whose HDR is on.
            guard let projectorMenu else { reply(nil, "no Projector menu"); return true }
            var out = projectorMenu.check(body as? [String: Any] ?? [:])
            let walls = opened.map(\.web)
            guard let wall = walls.first else { reply(out, nil); return true }
            wall.evaluateJavaScript("JSON.stringify({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, canvases: [...document.querySelectorAll('canvas')].map((c) => { const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, pixels: [c.width, c.height] }; }), screen: (() => { try { const d = window.chromaglassDebug ? window.chromaglassDebug() : null; return d && d.webgpu && d.webgpu.screen ? d.webgpu.screen : (d ? 'the debug reading has no webgpu.screen' : 'no chromaglassDebug on the wall'); } catch (e) { return String(e); } })(), media: { hdr: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches } })") { said, _ in
                if let said = said as? String { out["page"] = said }
                reply(out, nil)
            }
        case "check-screens-push":
            // Made-up displays, told to every page by the same door a real change uses,
            // and what the core would do with each projector under them (not done: a
            // window cannot be put on a display that is not there).
            guard let list = body as? [Any] else { reply(nil, "no displays"); return true }
            let fake = list.compactMap { Screens.Display(json: $0) }
            let current = fake.first?.id
            for page in everyWeb {
                page.evaluateJavaScript(Bridge.emit(channel: "screens", payload: Screens.details(fake, current: current), door: "__cgNativeScreens"), completionHandler: nil)
            }
            reply(projectors.all.map { p -> String in
                switch Screens.placement(on: p.on, displays: fake, show: current) {
                case .fill(let id): return "fill \(id)"
                case .park: return "park"
                case .stay: return "stay"
                }
            }, nil)
        case "check-screens-real":
            // And back to the truth, through the app's own handler for a real change.
            projectors.screensChanged()
            reply(true, nil)
        case "check-hide":
            guard let said = body as? [String: Any], let how = said["how"] as? String else { reply(nil, "no how"); return true }
            hide(window, how: how, on: (said["on"] as? Bool) ?? true)
            reply(true, nil)
        case "check-cover-app":
            // The cover that is another app's window (CoverCheck.swift, 13-native-1u):
            // the case `check-hide` cannot make, this app no longer the active one.
            coverByAnotherApp((body as? [String: Any]) ?? [:], reply: reply)
        case "check-control":
            guard let how = body as? String else { reply(nil, "no how"); return true }
            let c = Self.control ?? {
                let bare = WKWebView(frame: NSRect(x: 0, y: 0, width: 400, height: 300), configuration: WKWebViewConfiguration())
                let w = NSWindow(contentRect: NSRect(x: 80, y: 80, width: 400, height: 300), styleMask: [.titled, .miniaturizable], backing: .buffered, defer: false)
                w.isReleasedWhenClosed = false
                w.contentView = bare
                w.orderFront(nil)
                bare.loadHTMLString("<title>control</title><body style='background:#222'></body>", baseURL: nil)
                Self.control = (w, bare)
                return (w, bare)
            }()
            // "plain": shown and left alone, the engine's own rate beside the show's (13-native-120).
            let hides = how != "plain"
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
                if hides { self?.hide(c.window, how: how, on: true) }
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
                    c.web.callAsyncJavaScript(Self.framesJS, arguments: [:], in: nil, in: .page) { result in
                        if hides { self?.hide(c.window, how: how, on: false) }
                        if case .success(let text) = result { reply(text, nil) } else { reply(nil, "the control did not answer") }
                    }
                }
            }
        case "check-rate":
            // The show's window focused, or the whole app put in the background (the first
            // reading on the MacBook Pro was taken that way: FollowDisplay says why it should
            // not matter), and what the engine and the screen say once it has settled.
            // The page counts its own frames after the reply (scripts/macshell-windows.mjs).
            let focus = ((body as? [String: Any])?["focus"] as? Bool) ?? true
            if focus {
                NSApp.activate(ignoringOtherApps: true)
                window.makeKeyAndOrderFront(nil)
            } else {
                // `NSApp.deactivate()` alone left the app active on the MacBook Pro
                // (2026-12-10: "app active true", so the background line measured nothing).
                // Since macOS 14 activation is cooperative: the active app yields to another
                // and that one asks to come forward. Finder is always running, so it is the
                // app handed the front, as a performer's click on the desktop would.
                NSApp.yieldActivation(toApplicationWithBundleIdentifier: "com.apple.finder")
                NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.finder").first?.activate()
                NSApp.deactivate()
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
                guard let self else { reply(nil, "gone"); return }
                let screen = self.window.screen
                reply(["key": self.window.isKeyWindow, "active": NSApp.isActive,
                       "screenMax": screen?.maximumFramesPerSecond ?? 0, "screen": screen?.localizedName ?? "",
                       "near60": FollowDisplay.reading(self.web.configuration.preferences).map { $0 as Any } ?? NSNull()], nil)
            }
        case "check-close-projectors":
            // Every projector closed by the app (as the show's window closing closes them).
            let all = opened
            opened.removeAll()
            all.forEach { projectors.close($0.window) }
            reply(all.count, nil)
        case "check-saved":
            reply(saver.saved, nil)
        case "check-pid":
            // `pmset -g assertions` lists every process that keeps the Mac awake, one line
            // each under its pid. The check needs this app's line and not a browser's or a
            // player's that happens to be open, so it asks the app which pid is its own
            // rather than guessing from a name two builds of the app would share.
            reply(Int(ProcessInfo.processInfo.processIdentifier), nil)
        case "check-close-show":
            // The show's window closed the way a person closes it: `performClose` is the
            // red button's own path (the button flashes, `windowShouldClose` is asked, then
            // `windowWillClose` runs), where `close()` would skip the asking. The answer
            // goes back first and the close waits a turn of the run loop, because the app
            // leaves from `windowWillClose` and a page that never heard back could not tell
            // a close that worked from a door that was never there. After it the launch
            // ends with no RESULT line, which is what the check reads as "quit".
            reply(true, nil)
            DispatchQueue.main.async { [weak self] in self?.window.performClose(nil) }
        default:
            // The window dragged by its corner, and what the plate made of it (WindowedCheck.swift).
            return checkWindowed(name, body, reply: reply)
        }
        return true
    }

    private static var covers: [ObjectIdentifier: NSWindow] = [:]

    /// Cover a window with another (as a browser or a set list would), or minimise it to
    /// the Dock; `on: false` undoes it.
    private func hide(_ target: NSWindow, how: String, on: Bool) {
        let key = ObjectIdentifier(target)
        if how == "covered" {
            if on {
                let cover = NSWindow(contentRect: target.frame, styleMask: [.borderless], backing: .buffered, defer: false)
                cover.isReleasedWhenClosed = false
                cover.backgroundColor = NSColor(white: 0.13, alpha: 1)
                cover.level = .floating
                cover.setFrame(target.frame.insetBy(dx: -40, dy: -40), display: true)
                cover.orderFront(nil)
                Self.covers[key] = cover
            } else {
                Self.covers.removeValue(forKey: key)?.close()
            }
        } else if on {
            target.miniaturize(nil)
        } else {
            target.deminiaturize(nil)
        }
    }
}
#endif
