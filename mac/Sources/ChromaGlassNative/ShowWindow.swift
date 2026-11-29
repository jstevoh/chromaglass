#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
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
    private var retries = 0
    private var checked = false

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
        // A check's launch starts from a page that has never run: what the page keeps
        // (Link wanted, its settings) would otherwise carry from one check's run into
        // the next, as WebKit's default store keeps it on disk for the bundle id. The
        // performer's app keeps its store; windows the page opens inherit this one.
        if launch.checkFile != nil { config.websiteDataStore = .nonPersistent() }
        // Sound follows the music, not a click: the page starts its audio graph by itself.
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        config.preferences.isElementFullscreenEnabled = true
        let bridge = try Bridge.script(license: license, requireSignIn: launch.requireSignIn)
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Web MIDI, which this web engine lacks, over CoreMIDI (Resources/midi.js).
        // Before the page's first line, as the bridge is: `useMidi.ts` asks whether
        // the browser has MIDI once, when it mounts.
        config.userContentController.addUserScript(WKUserScript(source: try Bridge.midiScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // The screens (Resources/screens.js): `useProjector` asks for them once, when it
        // mounts, so this too goes in before the page's first line.
        config.userContentController.addUserScript(WKUserScript(source: try Bridge.screensScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        if launch.checkFile != nil {
            // The check's own witness, placed after the bridge and run at the same
            // moment: what was there when the document began. A bridge moved to the
            // document's end, or put in after loading, is absent from this note.
            let witness = "window.__cgCheckAtStart = { bridge: !!window.__CHROMAGLASS_NATIVE__, scripts: document.scripts.length, state: document.readyState };"
            config.userContentController.addUserScript(WKUserScript(source: witness, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif

        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900), configuration: config)
        web.underPageBackgroundColor = .black
        KeepDrawing.view(web)
        #if DEBUG
        web.isInspectable = true
        #endif
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init()
        projectors = Projectors(showWindow: { [weak self] in self?.window }, pages: { [weak self] in self?.everyWeb ?? [] })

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
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        if launch.offline { goOffline { [weak self] in self?.load() } } else { load() }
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
        let local = ["^http://localhost[:/]", "^http://127\\\\.0\\\\.0\\\\.1[:/]", "^ws://localhost[:/]", "^ws://127\\\\.0\\\\.0\\\\.1[:/]", "^blob:", "^data:", "^about:"]
        let rules = "[{\"trigger\":{\"url-filter\":\".*\"},\"action\":{\"type\":\"block\"}}"
            + local.map { ",{\"trigger\":{\"url-filter\":\"\($0)\"},\"action\":{\"type\":\"ignore-previous-rules\"}}" }.joined() + "]"
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "chromaglass-offline", encodedContentRuleList: rules) { [weak self] list, error in
            if let list {
                self?.web.configuration.userContentController.add(list)
                then()
            } else {
                // Offline was asked for and cannot be had: not a show to open quietly online.
                NSLog("ChromaGlass: the offline rules did not compile: %@", String(describing: error))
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
        NSLog("ChromaGlass: the web engine's process for %@ ended. Loading it again.", webView === web ? "the show" : "a projector")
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
        panel.beginSheetModal(for: webView.window ?? window) { answer in completionHandler(answer == .OK ? panel.urls : nil) }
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
            DispatchQueue.main.async { [finish] in finish(0) }
        } else {
            opened.removeAll { $0.window === closing }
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
