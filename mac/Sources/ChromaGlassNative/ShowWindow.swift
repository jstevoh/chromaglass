#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import ChromaGlassRay
import WebKit

/// The show's window: the page, drawn by the Mac's own web engine, and the windows it opens.
///
/// What Electron's main process did around its BrowserWindow, this does around a
/// WKWebView, each for the reason written beside it in desktop/main.js:
///
///  - the bridge goes in before the page's first line (Resources/bridge.js);
///  - only the app's own page is ever in the window: any other address goes to the
///    real browser, and the mic, camera and the bridge answer to our origin alone;
///  - a window the page opens (the projector) becomes a native window on the screen
///    the page asked for, covering it when that is a wall (`Projectors`);
///  - the page is told what screens there are, and again when they change
///    (Resources/screens.js, `Projectors`), since this web engine has no
///    `getScreenDetails` of its own;
///  - a file the page hands over is saved (`Saver`);
///  - the plate keeps drawing while its window is covered (`KeepDrawing`);
///  - its frames come at the screen's own rate, 120 on a ProMotion panel (`FollowDisplay`);
///  - when the web engine's process for the page dies, the page is loaded again and
///    nothing is shown. In Electron that is a dialog; here it is a line in the log.
///
/// The Show menu, the controller and the system's sound are `ShowHost`'s: this hands
/// it every bridge message it does not answer itself.
final class ShowWindow: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply, NSWindowDelegate {
    let port: Int
    private let launch: Launch
    private let finish: (Int32) -> Void
    let window: NSWindow
    let web: WKWebView
    private let host: ShowHost
    /// Windows the page opened, newest last. The newest is "the projector" to `fillProjector`.
    var opened: [(window: NSWindow, web: WKWebView)] = []
    /// Where those windows go on the Mac's displays, and what the pages are told of them.
    private(set) var projectors: Projectors!
    let saver: Saver
    private var loaded = false
    /// Run once at the page's next didFinish: the Metal plate's note after the page takes it back.
    var afterLoad: (() -> Void)?
    private var retries = 0
    private var checked = false
    /// The page's door for bytes (FrameDoor.swift), and the projector drawn by Metal
    /// behind it when one is up (MetalProjector.swift, PLAN 13-native-1b).
    let frames: FrameDoor
    private var metal: AnyObject?
    /// The rays drawing that projector (RayShow.swift, PLAN 52-13d), the tier and lamp the page last asked
    /// for, and why the rays are not drawing when they were asked to.
    private var rays: AnyObject?
    private var raysAsked = (tier: "off", lamp: "dark")
    private var raysReason: String?
    /// The tier being built off the main thread, so a second ask for it does not build it twice.
    private var raysBuilding: String?
    private var metalChoice: MetalProjectorChoice?
    /// The Projector menu: which screen is the wall, and what is wrong with it.
    var projectorMenu: ProjectorMenu?
    /// The Metal plate as the projector's source (PLAN 13-native-1h, AppDelegate sets both
    /// while the helper plays the plate under the page). `plateFeeds` says the plate can feed
    /// a wall, which the page hears as `byPlate` and opens this projector for whatever the
    /// menu's tick says, since under the helper no other wall has a picture. `plateToWall`
    /// is handed the projector the moment it is made, before a frame reaches it (the feed
    /// fixes the wall's pixel format), and nil when it closes.
    var plateFeeds: (() -> Bool)?
    var plateToWall: ((AnyObject?) -> Void)?
    /// The live stream (LiveHost.swift, PLAN 13-native-5): its helper starts at the first `start`.
    private(set) var live: LiveHost!
    /// The updater (Updater.swift, PLAN 13-native-4), the profile sheet's `updates` messages.
    weak var updater: Updater?
    /// Who takes the page's engine lines (`engine` messages, Resources/engine.js): the Dawn
    /// helper's `fromPage` when the helper plays the page's plate (DawnPlate.swift, PLAN
    /// 13-native-6b-7; a signed app too since 6b-14d). Nil in every other launch, and the page
    /// then has no door.
    var engine: ((String) -> Void)?
    /// Who takes the lines of the page's Preview plate (`engineDraft` messages, the door
    /// `window.__cgMacEngineDraft`, PLAN 13-native-6c-2): the Preview's own Dawn helper, a
    /// second plate the app makes at the first of these lines (AppDelegate). Set only when
    /// the wall's plate lies under the page; nil in every other launch.
    var engineDraft: ((String) -> Void)?
    /// Whether the Preview's plate is up, so a finger on the screen goes to its helper and
    /// not the wall's: the Preview is the plate under the finger then, and the wall's is
    /// covered (PlateUnderPage's curtain).
    var draftUp: (() -> Bool)?
    /// The Mac's touch screen on the plate (Fingers.swift, PLAN 13-native-touch): on the web view once the page says where its plate is.
    private var fingers: Fingers!

    init(port: Int, license: [String: Any], launch: Launch, host: ShowHost, finish: @escaping (Int32) -> Void) throws {
        self.port = port
        self.launch = launch
        self.host = host
        self.finish = finish
        saver = Saver(folder: SavedFiles.folder(checking: launch.checkFile != nil, dataDir: launch.dataDir))

        let config = WKWebViewConfiguration()
        // Timers and the process kept at full speed with the window covered; the
        // windows the page opens inherit these preferences (KeepDrawing says why).
        KeepDrawing.preferences(config.preferences)
        // Animation frames at the screen's own rate, 120 on a ProMotion panel, not
        // WebKit's default near 60 (FollowDisplay says why); inherited the same way.
        FollowDisplay.preferences(config.preferences)
        // A check's launch starts from a page that has never run: what the page keeps
        // (Link wanted, its settings) would otherwise carry from one check's run into
        // the next, as WebKit's default store keeps it on disk for the bundle id. The
        // performer's app keeps its store; windows the page opens inherit this one.
        if launch.checkFile != nil { config.websiteDataStore = .nonPersistent() }
        // Sound follows the music, not a click: the page starts its audio graph by itself.
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        config.preferences.isElementFullscreenEnabled = true
        // Counted here, once a launch, from this launch's own folder. A measuring launch is
        // one with no one at it, by the same two words PlateByMetalChoice goes by, and
        // only a debug build has either door.
        var unattended = false
        #if DEBUG
        unattended = launch.checkFile != nil || CommandLine.arguments.contains("--dawn-plate")
        #endif
        let startsBefore = StartCount(store: ShowStore(dataDir: launch.dataDir)).take(check: unattended)
        let bridge = try Bridge.script(license: license, requireSignIn: launch.requireSignIn, startsBefore: startsBefore)
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Web MIDI, which this web engine lacks, over CoreMIDI (Resources/midi.js).
        // Before the page's first line, as the bridge is: `useMidi.ts` asks whether
        // the browser has MIDI once, when it mounts.
        config.userContentController.addUserScript(WKUserScript(source: try Bridge.midiScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // The screens (Resources/screens.js): `useProjector` asks for them once, when it
        // mounts, so this too goes in before the page's first line.
        config.userContentController.addUserScript(WKUserScript(source: try Bridge.screensScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // The page's door to the Dawn helper (Resources/engine.js, PLAN 13-native-6b-7),
        // after the bridge and before the page's first line: the page decides at its
        // plate's first open whether its engine runs in a worker or on the helper, so a
        // door put in later would be missed. A debug launch with `--dawn-plate … --from-page`,
        // or View → Plate Drawn by Metal, in a signed app too when it carries the helper
        // (13-native-6b-14d). A choice whose helper failed to start was turned off before this
        // window was made (AppDelegate), so the page then keeps its own engine.
        if #available(macOS 14.0, *), let plate = DawnPlate.options(packed: launch.packed), plate.page {
            // Under the page the app has a second plate for the Design desk's Preview
            // (13-native-6c-2), and says so before engine.js, which then makes the Preview's
            // door too. Not under the page there is no such plate, so no word and no door.
            if plate.under { config.userContentController.addUserScript(WKUserScript(source: PlateUnderPage.draftDoorScript, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
            config.userContentController.addUserScript(WKUserScript(source: try Bridge.engineScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
            // Under the page (6b-14): the page's black off, so the plate shows through its canvas.
            if plate.under { config.userContentController.addUserScript(WKUserScript(source: PlateUnderPage.clearScript, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        }
        #if DEBUG
        if launch.checkFile != nil {
            // The check's own witness, placed after the bridge and run at the same
            // moment: what was there when the document began. A bridge moved to the
            // document's end, or put in after loading, is absent from this note.
            let witness = "window.__cgCheckAtStart = { bridge: !!window.__CHROMAGLASS_NATIVE__, scripts: document.scripts.length, state: document.readyState };"
            config.userContentController.addUserScript(WKUserScript(source: witness, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            // What the page keeps, put there before its first line: `CHROMAGLASS_CHECK_STORAGE`
            // is a JSON object of localStorage items. A check's store starts empty (above),
            // and the page reads some of what it keeps once, when it mounts (MIDI on, the
            // learned map: useMidi.ts), so a check that needs a controller already learned
            // has no later moment to say so. Playwright's addInitScript does this for
            // `npm run rig` in Chromium; this is the same door for the native app's rig lines
            // (scripts/macshell-rig.mjs, PLAN 54n-9). A debug build's check launch only.
            if let items = ProcessInfo.processInfo.environment["CHROMAGLASS_CHECK_STORAGE"],
               let quoted = try? JSONSerialization.data(withJSONObject: [items]),
               let literal = String(data: quoted, encoding: .utf8) {
                let store = "try { const items = JSON.parse(\(literal)[0]); for (const k of Object.keys(items)) localStorage.setItem(k, String(items[k])); } catch (e) {}"
                config.userContentController.addUserScript(WKUserScript(source: store, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            }
        }
        #endif

        // Before the view is made: a configuration's scheme handlers are read once, when
        // the view takes it. Windows the page opens inherit it.
        let frames = FrameDoor(port: port)
        self.frames = frames
        config.setURLSchemeHandler(frames, forURLScheme: FrameDoor.scheme)

        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900), configuration: config)
        web.underPageBackgroundColor = .black
        KeepDrawing.view(web)
        #if DEBUG
        web.isInspectable = true
        #endif
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init()
        live = LiveHost(launch: launch, frames: frames) { [weak self] payload in
            guard let self else { return }
            self.web.evaluateJavaScript(Bridge.emit(channel: "live-event", payload: payload), completionHandler: nil)
        }
        // NDI Out's frames (NdiHost.swift) come by the same door. Any window's page may send
        // them, as in the Electron app the port goes to whichever window asked; the show's
        // page is the one that does.
        host.ndi.attach(frames)
        projectors = Projectors(showWindow: { [weak self] in self?.window }, pages: { [weak self] in self?.everyWeb ?? [] })
        fingers = Fingers(web: web)
        // The fingers straight to the Dawn helper too, when it plays the page's plate (PLAN
        // 13-native-6b-4): a `fingers` line beside the page's engine lines. `engine` is nil in
        // every other launch, and then nothing is written. While the Preview's plate is up the
        // finger is on the Preview, so its batch goes to the Preview's helper and the wall's
        // is not stirred by a touch its audience cannot see the cause of (13-native-6c-2).
        fingers.direct = { [weak self] batch in
            guard let self else { return }
            let to = self.draftUp?() == true ? self.engineDraft : self.engine
            guard let engine = to else { return }
            var line = batch
            line["type"] = "fingers"
            guard let data = try? JSONSerialization.data(withJSONObject: line), let text = String(data: data, encoding: .utf8) else { return }
            engine(text)
        }

        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: Bridge.handlerName)
        web.navigationDelegate = self
        web.uiDelegate = self
        window.title = "ChromaGlass"
        window.minSize = NSSize(width: 900, height: 600)
        window.backgroundColor = .black
        window.isReleasedWhenClosed = false
        window.tabbingMode = .disallowed
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentView = web
        window.delegate = self
        window.center()
        // A check that must keep off the projector, on a laptop whose main screen is the
        // projector: the desks (and the plate in them) open on the laptop's own panel.
        if let home = Projectors.home, window.screen != home {
            let free = home.visibleFrame, size = window.frame.size
            window.setFrameOrigin(NSPoint(x: free.midX - size.width / 2, y: free.midY - size.height / 2))
        }
        // A measuring check (scripts/dawnplate.mjs --webview) keeps the show above other
        // windows: an occluded web view gets its canvas's drawables back late, and the
        // numbers would be the occlusion's. The app no longer takes the front on launch.
        if launch.checkFile != nil, ProcessInfo.processInfo.environment["CHROMAGLASS_CHECK_ON_TOP"] == "1" { window.level = .floating }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        let choice = MetalProjectorChoice(dataDir: launch.dataDir) { [weak self] on in self?.metalChoiceChanged(on) }
        choice.install()
        metalChoice = choice
        // Before the page loads, so the first screens it is told carry the kept pick.
        let wall = ProjectorMenu(dataDir: launch.dataDir, projectors: projectors, window: window, quiet: launch.checkFile != nil)
        Menus.add(wall.menu, before: "Window")
        projectorMenu = wall

        if launch.offline { goOffline { [weak self] in self?.load() } } else { load() }
    }

    /// Why a show is on, for the updater (desktop/main.js `showBusy`, word for word): a
    /// projector open (any window beside the show's, or the Metal wall), or a stream on air.
    var busyWhy: String? {
        if projectorOpen { return "the show is on the projector" }
        if live?.helper.isOnAir == true { return "the show is live" }
        return nil
    }

    /// Any window beside the show's: no notification over the wall (desktop/main.js `quiet`).
    var projectorOpen: Bool { !opened.isEmpty || metal != nil }

    /// Speak to the show's page on a channel of the bridge.
    func say(_ channel: String, _ payload: Any) {
        web.evaluateJavaScript(Bridge.emit(channel: channel, payload: payload), completionHandler: nil)
    }

    /// One line the Dawn helper's engine said, to the page's door for it (Resources/engine.js,
    /// PLAN 13-native-6b-7). The line goes in as a JSON string; the page parses it.
    func engineSays(_ line: String) {
        web.evaluateJavaScript(Bridge.emit(channel: "engine", payload: line, door: "__cgNativeEngine"), completionHandler: nil)
    }

    /// One line the Preview's Dawn helper said, to the page's door for the Preview
    /// (`window.__cgMacEngineDraft`, PLAN 13-native-6c-2): the same hearer, on its own channel,
    /// so a line from one plate's engine never reaches the other's page plate.
    func engineDraftSays(_ line: String) {
        web.evaluateJavaScript(Bridge.emit(channel: "engineDraft", payload: line, door: "__cgNativeEngine"), completionHandler: nil)
    }

    private var home: URL { URL(string: "http://localhost:\(port)/\(launch.query)")! }

    private func load() { web.load(URLRequest(url: home)) }

    /// The helper was started again. A page that is up has its own socket and finds
    /// the server by itself; a page that never arrived is asked for once more.
    func serverCameBack() {
        if !loaded { load() }
    }

    /// `CHROMAGLASS_OFFLINE`: nothing leaves this Mac (desktop/main.js `offlineGuard`,
    /// for the same check: the show must open with no network, ever). The web engine
    /// takes this as a rule list. Its patterns have no "or", hence one rule a line.
    private func goOffline(then: @escaping () -> Void) {
        // `cgframe:` is the app's own door (FrameDoor): it never leaves this process.
        let local = ["^http://localhost[:/]", "^http://127\\\\.0\\\\.0\\\\.1[:/]", "^ws://localhost[:/]", "^ws://127\\\\.0\\\\.0\\\\.1[:/]", "^blob:", "^data:", "^about:", "^cgframe:"]
        let rules = "[{\"trigger\":{\"url-filter\":\".*\"},\"action\":{\"type\":\"block\"}}"
            + local.map { ",{\"trigger\":{\"url-filter\":\"\($0)\"},\"action\":{\"type\":\"ignore-previous-rules\"}}" }.joined() + "]"
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "chromaglass-offline", encodedContentRuleList: rules) { [weak self] list, error in
            if let list {
                self?.web.configuration.userContentController.add(list)
                then()
            } else {
                // Offline was asked for and cannot be had: not a show to open quietly online.
                AppLog.say("web", "the offline rules did not compile: \(String(describing: error))")
                self?.finish(1)
            }
        }
    }

    // MARK: Where the page may go

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = navigationAction.request.url
        // A link with `download` on it (a take, a preset, a report): saved, when it is
        // the page's own file. Anything else asked for as a download is not this
        // app's to fetch, and goes to the browser as any other address would below.
        if navigationAction.shouldPerformDownload, Bridge.isOurs(url, port: port) || url?.scheme == "blob" || url?.scheme == "data" {
            decisionHandler(.download)
            return
        }
        // A frame inside the page is the page's business, as it is in Electron,
        // whose `will-navigate` speaks for the top of the window only.
        let top = navigationAction.targetFrame?.isMainFrame ?? true
        if !top || Bridge.isOurs(url, port: port) || url?.scheme == "about" || url?.scheme == "blob" {
            decisionHandler(.allow)
            return
        }
        if let url, url.scheme == "https" || url.scheme == "http" || url.scheme == "mailto" { NSWorkspace.shared.open(url) }
        decisionHandler(.cancel)
    }

    /// A response the engine would not show (or one sent as an attachment), from the
    /// page's own server: saved, as Chromium saves it.
    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let attachment = ((navigationResponse.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? "").lowercased().hasPrefix("attachment")
        decisionHandler(navigationResponse.isForMainFrame && (attachment || !navigationResponse.canShowMIMEType) ? .download : .allow)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { saver.take(download) }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { saver.take(download) }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === web else { return }
        loaded = true
        retries = 0
        afterLoad?(); afterLoad = nil
        runCheck()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // The helper may be between two lives. A few tries a half second apart, then
        // the helper's own `ready` asks again (`serverCameBack`).
        guard webView === web, retries < 10 else { return }
        retries += 1
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.load() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        AppLog.say("web", "the web engine's process for \(webView === web ? "the show" : "a projector") ended. Loading it again.")
        if webView === web { loaded = false }
        webView.reload()
    }

    // MARK: What the page may have

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        // Our own page gets the mic and the camera without the web engine's second
        // question; macOS still asks its own, once, for the app. Anyone else: no.
        decisionHandler(isOurs(origin) ? .grant : .deny)
    }

    /// One rule for whose page it is, the core's (`Bridge.isOurs`), so the addresses the
    /// check tries against that rule are tried against this gate too.
    private func isOurs(_ origin: WKSecurityOrigin) -> Bool {
        Bridge.isOurs(URL(string: "\(origin.protocol)://\(origin.host):\(origin.port)/"), port: port)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        // The picked files are kept by name and size, so the desk's film can be played by the
        // Metal plate's own decoder (FilmFollow.swift, 13-native-6b-3b): the page only sees a blob.
        panel.beginSheetModal(for: webView.window ?? window) { answer in
            if answer == .OK { PickedFiles.picked(panel.urls) }
            completionHandler(answer == .OK ? panel.urls : nil)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.beginSheetModal(for: webView.window ?? window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: webView.window ?? window) { answer in completionHandler(answer == .alertFirstButtonReturn) }
    }

    // MARK: Windows the page opens

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        let url = navigationAction.request.url
        guard Bridge.isOurs(url, port: port) else {
            if let url, url.scheme == "https" || url.scheme == "http" { NSWorkspace.shared.open(url) }
            return nil
        }
        // The engine insists a window it is asked for is made with the configuration
        // it hands over; that configuration carries the bridge and the handler too.
        let child = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 720), configuration: configuration)
        child.underPageBackgroundColor = .black
        child.navigationDelegate = self
        child.uiDelegate = self
        KeepDrawing.view(child)
        // Where the page asked, in its own coordinates (the screens it was told of):
        // covering that screen if it is a wall, a plain window on the show's if not.
        let made = projectors.make(content: child, page: windowFeatures.x?.doubleValue, windowFeatures.y?.doubleValue,
                                   windowFeatures.width?.doubleValue, windowFeatures.height?.doubleValue)
        made.delegate = self
        opened.append((made, child))
        return child
    }

    func webViewDidClose(_ webView: WKWebView) {
        projectors.note(webView === web ? "the show's page asked to close" : "a page closed its window", webView.window)
        if let at = opened.firstIndex(where: { $0.web === webView }) {
            let gone = opened.remove(at: at)
            projectors.close(gone.window)
        }
    }

    func windowWillEnterFullScreen(_ notification: Notification) {
        if let w = notification.object as? NSWindow, w !== window { projectors.note("entering full screen", w) }
    }

    func windowDidExitFullScreen(_ notification: Notification) {
        if let w = notification.object as? NSWindow, w !== window { projectors.leftFullScreen(w) }
    }

    /// A window that moved to another screen has a new `currentScreen`.
    func windowDidChangeScreen(_ notification: Notification) { projectors.tellPages() }

    func windowWillClose(_ notification: Notification) {
        guard let closing = notification.object as? NSWindow else { return }
        if closing === window {
            // The show's window is the app: its projectors go with it, and the app
            // quits (and the helper with it) rather than leave a server nobody can see.
            let others = opened
            opened.removeAll()
            others.forEach { projectors.close($0.window) }
            closeMetal()
            live.close()
            host.ndi.close()
            DispatchQueue.main.async { [finish] in finish(0) }
        } else {
            opened.removeAll { $0.window === closing }
            if #available(macOS 14.0, *), let up = metal as? MetalProjector, up.window === closing { up.wentAway() }
            projectors.closed(closing)
        }
    }

    // MARK: What the page says (Resources/bridge.js)

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        // The top of one of our windows, on our origin, or nothing.
        guard message.frameInfo.isMainFrame, isOurs(message.frameInfo.securityOrigin),
              let said = message.body as? [String: Any], let name = said["name"] as? String else {
            replyHandler(nil, "not this app's page")
            return
        }
        let body = said["body"]
        switch name {
        case "open-browser":
            // A sign-in that must finish in the real browser (PLAN.md 23.17d): only
            // this app's own address, whatever the page was talked into asking for.
            if let text = body as? String, let url = URL(string: text), Bridge.isOurs(url, port: port) {
                replyHandler(NSWorkspace.shared.open(url), nil)
            } else {
                replyHandler(false, nil)
            }
        case "bring-to-front":
            // And back again when that sign-in returns: the show's window only.
            guard message.webView === web else { replyHandler(false, nil); return }
            NSApp.activate(ignoringOtherApps: true)
            if window.isMiniaturized { window.deminiaturize(nil) }
            window.makeKeyAndOrderFront(nil)
            replyHandler(true, nil)
        case "metal-projector":
            // The projector drawn by Metal: the show's window alone may ask.
            guard message.webView === web else { replyHandler(nil, "the show's window only"); return }
            replyHandler(metalProjector((body as? [String: Any])?["op"] as? String ?? "state", body as? [String: Any]), nil)
        case "plate-minute":
            // What the helper's plate did since it was last asked (the soak, PLAN 54r-1n-s2;
            // PlateMinuteReport.swift): the show's window alone.
            guard message.webView === web else { replyHandler(nil, "the show's window only"); return }
            replyHandler(PlateMinuteMeter.shared.report(reset: (body as? [String: Any])?["reset"] as? Bool ?? false), nil)
        case "live":
            // The stream: the show's window alone, as only Electron's show window hears it.
            guard message.webView === web else { replyHandler(nil, "the show's window only"); return }
            live.handle(body, reply: replyHandler)
        case "film-window":
            // The Film panel's Window, which WKWebView's missing getDisplayMedia left dead
            // (13-native-3e): the system's own picker, then the window's frames to the plate
            // as surfaces and to the page as JPEGs by the door (FilmCapture.swift). The show's
            // window only, where the Film panel is.
            guard message.webView === web else { replyHandler(nil, "the show's window only"); return }
            filmWindow((body as? [String: Any])?["op"] as? String ?? "state", reply: replyHandler)
        case "fingers":
            // Where the plate is, for the touch screen's fingers: the show's window alone has them.
            guard message.webView === web, let region = FingerRegion.parse(body) else { replyHandler(false, nil); return }
            fingers.setRegion(region)
            replyHandler(true, nil)
        case "updates":
            // The show's window only, as the Electron app's profile sheet is in the show's window.
            guard message.webView === web, let updater else { replyHandler(nil, "the show's window only"); return }
            replyHandler(updater.handle(body), nil)
        case "engine":
            // A line for the Dawn helper's engine (Resources/engine.js): written to its
            // standard input unread (DawnPlate.swift `fromPage`). The show's page only, and
            // only when a debug launch gave it the helper; false tells the door it went nowhere.
            guard message.webView === web, let line = body as? String, let engine else { replyHandler(false, nil); return }
            engine(line)
            replyHandler(true, nil)
        case "engineDraft":
            // A line for the Preview's Dawn helper (the door `window.__cgMacEngineDraft`,
            // PLAN 13-native-6c-2), written to it unread as the wall's are. The show's page
            // only, and only when the wall's plate lies under the page.
            guard message.webView === web, let line = body as? String, let engineDraft else { replyHandler(false, nil); return }
            engineDraft(line)
            replyHandler(true, nil)
        case "fill-projector":
            replyHandler(projectors.fillNewest(), nil)
        case "screens":
            // screens.js, at the page's first `getScreenDetails()`.
            replyHandler(projectors.details(for: message.webView), nil)
        default:
            #if DEBUG
            if launch.checkFile != nil, checkWindows(name, body, from: message.webView, reply: replyHandler) { return }
            #endif
            // The Show menu, the controller and the system's sound are the host's.
            if !host.handle(name, body, from: message.webView, reply: replyHandler) {
                replyHandler(nil, "unknown message \(name)")
            }
        }
    }

    // MARK: For the host (ShowHost)

    /// Every page this app has open: the show's and each projector's.
    var everyWeb: [WKWebView] { [web] + opened.map(\.web) }

    /// The show's window to the front, as `bring-to-front` does for the page.
    func comeForward() {
        NSApp.activate(ignoringOtherApps: true)
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
    }

    /// A page is beginning again: what it listened to, it no longer does.
    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        host.pageBegan(webView)
        // The show's page is the Metal projector's only source and does not know, once
        // it has begun again, that one is up: the wall goes rather than hold the last
        // frame of a page that is gone. Send to wall opens it again.
        if webView === web { closeMetal() }
        // A page that began again has forgotten the window it was filming, and nothing on it
        // will ever ask the capture to stop: the stream would go on, and the system's sharing
        // item in the menu bar with it. The new page picks again if it wants one.
        if webView === web { FilmCapture.shared.stopWindow() }
    }

    // MARK: The projector drawn by Metal (MetalProjector.swift)

    /// `op`: `state` (is it here, chosen, open), `open`, `close`, `stats` (`reset` to zero them), `choose` (`on`),
    /// `standby` (`on`: the card over the wall, WallCard.swift) and `look` (what the wall last drew, in numbers, for the check; not in the bridge).
    private func metalProjector(_ op: String, _ body: [String: Any]?) -> [String: Any] {
        guard #available(macOS 14.0, *) else { return ["available": false, "chosen": false, "open": false] }
        let up = metal as? MetalProjector
        switch op {
        case "open":
            if let up { return metalState(up) }
            guard MetalProjector.supported, let made = MetalProjector(projectors: projectors, site: launch.config.dist) else { return metalState(nil) }
            // This window hears it close (`windowWillClose`) and leave full screen, as it
            // does for every projector on the list.
            made.window.delegate = self
            made.closed = { [weak self, weak made] in
                guard let self, let made, self.metal === made else { return }
                self.frames.unroute(MetalProjector.route)
                self.plateToWall?(nil)
                self.stopRays()
                self.metal = nil
                self.sayMetal()
            }
            // A page whose window is in the Dock stops drawing, so the wall asks it (54n-11g).
            made.askPage(web)
            frames.route(MetalProjector.route, on: made.queue) { [weak made] data in made?.take(data) }
            // The page hears a projector that changed size under the wall (MetalProjector.stage).
            made.stageChanged = { [weak self] in self?.sayMetal() }
            plateToWall?(made)
            metal = made
            return metalState(made)
        case "close":
            closeMetal()
            return metalState(nil)
        case "stats":
            return ["state": metalState(up), "projector": up?.state(reset: (body?["reset"] as? Bool) ?? false) ?? NSNull(), "door": frames.state()]
        case "choose":
            metalChoice?.set((body?["on"] as? Bool) ?? false)
            return metalState(up)
        case "standby":
            up?.card.set((body?["on"] as? Bool) ?? false)
            return metalState(up)
        case "look":
            return ["look": up?.look() ?? NSNull()]
        case "rays":
            raysAsked = ((body?["tier"] as? String) ?? "off", (body?["lamp"] as? String) ?? "dark")
            if let up { setRays(on: up) }
            return metalState(up)
        case "rays-stats":
            return ["rays": (rays as? RayShow)?.state(reset: (body?["reset"] as? Bool) ?? false) ?? NSNull()]
        default:
            return metalState(up)
        }
    }

    @available(macOS 14.0, *)
    private func metalState(_ up: MetalProjector?) -> [String: Any] {
        // `byPlate` with no projector open is "the plate can feed one"; an open one's own
        // word (`info`) then says whether it does (src/lib/wallKind.ts).
        var out: [String: Any] = ["available": MetalProjector.supported, "chosen": metalChoice?.chosen ?? false, "open": up != nil, "byPlate": plateFeeds?() ?? false]
        if let up { out.merge(up.info()) { _, theirs in theirs } }
        var r: [String: Any] = ["tier": raysAsked.tier, "lamp": raysAsked.lamp, "drawing": rays != nil]
        if let raysReason { r["reason"] = raysReason }
        out["rays"] = r
        return out
    }

    /// The rays as the page last asked, on the projector that is open: started, changed to another tier,
    /// or stopped (Off, or a tier this library does not have), and the wall told whose frames it shows.
    @available(macOS 14.0, *)
    private func setRays(on up: MetalProjector) {
        let want = RayTier.named(raysAsked.tier)
        if let show = rays as? RayShow, show.tier.name == want?.name { return }
        if raysBuilding != nil, raysBuilding == want?.name { return }
        stopRays()
        raysReason = nil
        guard let want else { raysBuilding = nil; return }
        // Built off the main thread: the renderer compiles its shaders from text, which would stall the
        // window and the bridge for as long. The page hears the outcome through `sayMetal`.
        raysBuilding = want.name
        DispatchQueue.global(qos: .userInitiated).async { [weak self, weak up] in
            guard let up else { return }
            let made: Result<RayShow, Error> = Result { try RayShow(projector: up, tier: want) }
            DispatchQueue.main.async {
                guard let self, self.raysBuilding == want.name else { return }
                self.raysBuilding = nil
                // Asked for something else meanwhile, or the wall went: this one is not wanted.
                guard self.raysAsked.tier == want.name, (self.metal as? MetalProjector) === up else { return }
                switch made {
                case .success(let show):
                    self.frames.route(RayShow.route, on: show.queue) { [weak show] data in show?.take(data) }
                    self.rays = show
                    up.raysDraw(true)
                case .failure(RayError.unsupported(let why)):
                    self.raysReason = why
                case .failure(let error):
                    self.raysReason = "the ray tracer did not start: \(error)"
                }
                self.sayMetal()
            }
        }
    }

    private func stopRays() {
        raysBuilding = nil
        guard #available(macOS 14.0, *), let show = rays as? RayShow else { return }
        frames.unroute(RayShow.route)
        show.close()
        rays = nil
        (metal as? MetalProjector)?.raysDraw(false)
    }

    private func closeMetal() {
        guard #available(macOS 14.0, *), let up = metal as? MetalProjector else { return }
        up.close() // its `closed` takes the route away and tells the page
    }

    /// The page told what changed: the choice, or the window (closed by hand, or by the app).
    private func sayMetal() {
        guard #available(macOS 14.0, *) else { return }
        let script = Bridge.emit(channel: "metal-projector", payload: metalState(metal as? MetalProjector))
        web.evaluateJavaScript(script, completionHandler: nil)
    }

    private func metalChoiceChanged(_ on: Bool) { sayMetal() }

    /// The Metal plate ended and the page has the plate again (AppDelegate, 13-native-6b-14e):
    /// the open projector stops saying the plate feeds it, and the page, told, closes it and
    /// opens the wall the menu chose (a wall is given its feed when it opens: 13-native-1h).
    func plateLeftWall() {
        plateFeeds = nil
        plateToWall = nil
        guard #available(macOS 14.0, *) else { return }
        (metal as? MetalProjector)?.plateLeft()
        sayMetal()
    }

    // The page asking to share the screen: in the Electron app that question is how
    // the page asks for the system's sound. Here the system's sound comes from
    // CoreAudio's tap (SystemSound), and the page's own code carries on when the
    // question is refused (`src/lib/systemTap.ts`: "the PCM tap carries on"). The
    // WKUIDelegate method that would answer it (requestDisplayCapturePermissionFor,
    // WKDisplayCapturePermissionDecision) is not public in the macOS 27.2 SDK, so
    // there is no answer here and WebKit's own default (no capture) stands.
    // Filming a window, the one other thing that asks, is step 5 of the plan.

    // MARK: The check's door (debug builds)

    /// `--check-eval <file>`: run that file in the show as the body of an async
    /// function, print what it returns after `RESULT `, and quit. The file is the
    /// check's (scripts/macshell.mjs), and so are the bars it holds the answer to:
    /// this only carries the question in and the answer out.
    private func runCheck() {
        guard let file = launch.checkFile, !checked else { return }
        checked = true
        let say: (String, Int32) -> Void = { [finish] text, code in
            FileHandle.standardOutput.write("RESULT \(text)\n".data(using: .utf8)!)
            finish(code)
        }
        guard let source = try? String(contentsOf: file, encoding: .utf8) else {
            say("{\"error\":\"the check's file could not be read\"}", 1)
            return
        }
        web.callAsyncJavaScript(source, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                say((value as? String) ?? "{\"error\":\"the check returned no text\"}", 0)
            case .failure(let error):
                let text = String(describing: error).replacingOccurrences(of: "\\", with: "/").replacingOccurrences(of: "\"", with: "'").replacingOccurrences(of: "\n", with: " ")
                say("{\"error\":\"\(text)\"}", 1)
            }
        }
    }
}
#endif
