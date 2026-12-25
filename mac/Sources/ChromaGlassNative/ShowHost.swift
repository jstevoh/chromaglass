#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import WebKit

/// What the app does for the show besides drawing its window: the Show menu, and the
/// two things the Mac's web engine cannot hear for itself, a controller and the
/// system's sound (PLAN.md 13-native-2 and 13-native-3).
///
/// One object owns all three because they share one fact, which page is listening,
/// and one rule, that the page is told through the bridge and never reached around.
/// `ShowWindow` hands over every bridge message it does not answer itself (`handle`);
/// this answers, and speaks back on the channels Resources/bridge.js and midi.js name.
///
/// The menu is drawn from the core's `ShowMenu` and from the helper's own word on
/// what the licence allows (`ShowServer.onState`), so what is grey here is what the
/// server refuses, and a key put in while the app is open lights the items without a
/// restart. Nothing in this file decides what Pro is.
final class ShowHost: NSObject, NSMenuDelegate {
    let menu = NSMenu(title: "Show")
    weak var show: ShowWindow?
    weak var server: ShowServer?

    private let launch: Launch
    private let store: ShowStore
    private var state = ShowMenu.State()
    private var port = 0
    private var httpsPort: Int?
    private var hosts: [String] = []
    private var key = ""
    private var notes: [NSWindow] = []

    private let midi = MidiHost()
    private var midiPages = NSHashTable<WKWebView>.weakObjects()
    private let sound = SystemSound()
    private var soundPages = NSHashTable<WKWebView>.weakObjects()
    /// NDI® Out (NdiHost.swift): the menu's switch and status line follow its state.
    let ndi: NdiHost
    /// Show mode (ShowModeHost.swift): the top of the menu is its items, which it owns.
    let mode: ShowModeHost

    init(launch: Launch) {
        self.launch = launch
        self.store = ShowStore(dataDir: launch.dataDir)
        self.ndi = NdiHost(packed: launch.packed)
        self.mode = ShowModeHost(launch: launch)
        super.init()
        mode.wall = { [weak self] in self?.show?.projectorMenu?.state() }
        mode.note = { [weak self] title, text in self?.note(title, text) }
        state.oscMode = launch.oscMode
        // From the repository with no sign-in asked the show is open, Pro included,
        // until the helper says otherwise a moment later (desktop/main.js `isProTier`).
        state.pro = !launch.requireSignIn
        build()
        midi.onPorts = { [weak self] ports in self?.say("ports", ports, to: self?.midiPages, door: "__cgNativeMidi") }
        midi.onHeard = { [weak self] heard in self?.say("in", Midi.heard(heard), to: self?.midiPages, door: "__cgNativeMidi") }
        sound.onPackets = { [weak self] packets in
            for packet in packets { self?.say("system-audio-pcm", packet, to: self?.soundPages) }
        }
        // Every page hears the sender's state on `ndi-state`, as every Electron window hears
        // `chromaglass:ndi-state` (src/lib/ndiOut.ts drops its port when the sender stops),
        // and the menu's tick and status line follow it. The status line is redrawn only
        // when it reads differently: the sender polls once a second while on.
        ndi.onChange = { [weak self] ndi in
            guard let self else { return }
            self.say("ndi-state", ndi.json, to: nil)
            let line = ndi.statusLine
            guard ndi.on != self.state.ndiOn || line != self.state.ndiLine else { return }
            self.state.ndiOn = ndi.on
            self.state.ndiLine = line
            self.redraw()
        }
    }

    // MARK: The helper's word

    /// The helper is up, for the first time or again. A helper brought back was
    /// started with the OSC choice the app launched with, not the one the menu has
    /// since been set to, so it is told again.
    func ready(_ ready: ShowServer.Ready, key: String) {
        port = ready.port
        httpsPort = ready.httpsPort
        self.key = key
        if ready.restarts > 0 { applyOsc(quiet: true) }
    }

    func serverSaid(_ said: [String: Any]) {
        state.pro = (said["pro"] as? Bool) ?? state.pro
        state.tier = (said["tier"] as? String) ?? state.tier
        state.link = (said["link"] as? Bool) ?? false
        state.assistant = (said["assistant"] as? String).flatMap(ShowMenu.AssistantMode.init(rawValue:)) ?? state.assistant
        hosts = (said["hosts"] as? [String]) ?? hosts
        // A licence that lapses while NDI Out is on stops it, as desktop/main.js does when
        // the tier changes (`ndiOut.tierChanged`). The helper says this every second below
        // Pro; NdiOut does nothing when there is nothing to stop.
        if !state.pro, state.ndiOn { ndi.tierChanged(pro: false) }
        redraw()
    }

    // MARK: The menu

    /// Every item the menu can ever hold is made once, and after that only ticked,
    /// greyed, shown or hidden. A menu rebuilt under an operator who has it open closes
    /// in their hand, and below Pro the helper reports every second (the Electron app
    /// learnt this for its Link item; here it is how the whole menu works).
    private func build() {
        menu.autoenablesItems = false
        menu.delegate = self
        // Show mode first: it is thrown at every show, and the rest of the menu is not. It is
        // the Mac's own settings, so it is not in the core's `ShowMenu`, which is held to the
        // Electron app's items one for one.
        mode.items.forEach(menu.addItem)
        menu.addItem(.separator())
        var superset = ShowMenu.State()
        superset.pro = false
        func make(_ item: ShowMenu.Item, into parent: NSMenu) {
            if item.kind == .separator { parent.addItem(.separator()); return }
            let made = NSMenuItem(title: item.title, action: item.kind == .submenu ? nil : #selector(picked(_:)), keyEquivalent: item.key)
            made.keyEquivalentModifierMask = [.command, .shift]
            made.target = self
            made.identifier = NSUserInterfaceItemIdentifier(item.id)
            if item.kind == .submenu {
                let sub = NSMenu(title: item.title)
                sub.autoenablesItems = false
                item.children.forEach { make($0, into: sub) }
                made.submenu = sub
            }
            parent.addItem(made)
        }
        ShowMenu.items(superset).forEach { make($0, into: menu) }
        redraw()
    }

    /// The lines under Show Mode say how the Mac stands now, so they are read as it opens.
    func menuNeedsUpdate(_ menu: NSMenu) { mode.redraw() }

    private func redraw() {
        var want: [String: ShowMenu.Item] = [:]
        for item in ShowMenu.items(state) {
            want[item.id] = item
            for child in item.children { want[child.id] = child }
        }
        func apply(_ parent: NSMenu) {
            for made in parent.items {
                guard let id = made.identifier?.rawValue, !id.hasPrefix("show-mode") else { continue }
                if let item = want[id] {
                    made.isHidden = false
                    made.isEnabled = item.enabled
                    made.state = item.checked ? .on : .off
                    // The only title that moves is NDI Out's status line (ShowMenu's
                    // `ndi-status`); set only when it differs, so an open menu does not
                    // relayout every second for the same words.
                    if made.submenu == nil, made.title != item.title { made.title = item.title }
                } else {
                    made.isHidden = true
                }
                if let sub = made.submenu { apply(sub) }
            }
        }
        apply(menu)
    }

    @objc private func picked(_ sender: NSMenuItem) {
        guard let id = sender.identifier?.rawValue else { return }
        pick(id)
    }

    /// What a pick does. Its own function so the check can pick without a mouse.
    func pick(_ id: String) {
        switch id {
        case "show-mode":
            mode.toggle()
        case "ambient":
            setAmbient(!state.ambient)
        case "details":
            note("The show server", ShowMenu.details(key: key, port: port, httpsPort: httpsPort, hosts: hosts, pro: state.pro, oscMode: state.oscMode, oscPort: launch.oscPort))
        case "link":
            // Asked of the page, which owns the switch; the tick follows when the
            // server says Link changed. Below Pro the item is grey and never gets here,
            // and the server refuses it besides.
            guard state.pro else { redraw(); return }
            say("link", !state.link, to: nil)
        case "ndi-out":
            // Thrown here, the tick follows the sender's own word (`ndi.onChange`), not the
            // click: a switch that could not start stays unticked and the status line under
            // it says why (NdiState.statusLine), as desktop/main.js's menu does.
            guard state.pro else { redraw(); return }
            ndi.set(!state.ndiOn, pro: state.pro) { [weak self] _, _ in self?.redraw() }
        case "ndi-about":
            if let url = URL(string: NdiText.link) { NSWorkspace.shared.open(url) }
        case "pro-learn-more":
            if ShowMenu.learnMoreOpensAccount(tier: state.tier), let show {
                show.comeForward()
                say("open-account", nil, to: nil)
            } else if let url = URL(string: ShowMenu.proAddress) {
                NSWorkspace.shared.open(url)
            }
        case _ where id.hasPrefix("assistant-"):
            guard let mode = ShowMenu.AssistantMode(rawValue: String(id.dropFirst(10))), state.home else { redraw(); return }
            setAssistant(mode)
        default:
            guard id.hasPrefix("osc-"), let mode = ShowMenu.OscMode(rawValue: String(id.dropFirst(4))), state.pro else { redraw(); return }
            state.oscMode = mode
            store.write(["osc": mode.rawValue])
            redraw()
            applyOsc(quiet: false)
        }
    }

    /// Ambient TV mode (PLAN.md 23.8, 14j): the tick, and every window's page told,
    /// the one that asked included, as the Electron app tells them.
    func setAmbient(_ on: Bool) {
        state.ambient = on
        redraw()
        say("ambient", on, to: nil)
    }

    /// The assistant switch (PLAN.md 44l-1c), asked of the show server, which owns it:
    /// it writes the file the assistant reads, refuses any mode but off below Home, and
    /// refuses everything while `CHROMAGLASS_ASSISTANT` is set (the environment wins, as
    /// in the Electron app). The tick moves only when the server's next state says so,
    /// so a refused pick leaves the menu showing what is really in force, and says why.
    private func setAssistant(_ mode: ShowMenu.AssistantMode) {
        server?.ask(["do": "assistant", "mode": mode.rawValue]) { [weak self] answer in
            DispatchQueue.main.async {
                guard let self else { return }
                if let now = (answer["assistant"] as? String).flatMap(ShowMenu.AssistantMode.init(rawValue:)) { self.state.assistant = now }
                self.redraw()
                guard (answer["ok"] as? Bool) != true else { return }
                let why = (answer["why"] as? String) ?? (answer["error"] as? String) ?? "The show server is not running"
                self.note("Assistant Control was not changed", why)
            }
        }
    }

    private func applyOsc(quiet: Bool) {
        let mode = state.oscMode
        let port = launch.oscPort
        server?.ask(["do": "osc", "port": mode == .off ? 0 : port, "bind": mode.bind]) { [weak self] answer in
            let socket = (answer["osc"] as? String) ?? (answer["error"] as? String) ?? "The show server is not running"
            // A port that is taken says so, rather than leaving a menu that claims OSC is on.
            guard mode != .off, !socket.hasPrefix("udp "), !quiet else { return }
            DispatchQueue.main.async {
                guard let self, !self.launch.offline else { return }
                self.note("OSC could not open UDP port \(port)", "\(socket). Another program may be using the port; quit it, or pick the setting again.")
            }
        }
    }

    /// Words for the operator, in a small window of their own with text that can be
    /// selected (the phone's address is there to be copied). Not a sheet on the show:
    /// a window with a sheet up does not close, and the Electron app once hung at quit
    /// behind exactly this message (desktop/main.js `showDetails`).
    private func note(_ title: String, _ text: String) {
        if launch.checkFile != nil { return }
        let view = NSTextView(frame: NSRect(x: 0, y: 0, width: 560, height: 260))
        view.string = text
        view.isEditable = false
        view.isSelectable = true
        view.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
        view.textContainerInset = NSSize(width: 14, height: 14)
        view.autoresizingMask = [.width, .height]
        let scroll = NSScrollView(frame: view.frame)
        scroll.hasVerticalScroller = true
        scroll.documentView = view
        let panel = NSPanel(contentRect: view.frame, styleMask: [.titled, .closable, .resizable, .utilityWindow], backing: .buffered, defer: false)
        panel.title = title
        panel.isReleasedWhenClosed = false
        panel.contentView = scroll
        panel.center()
        panel.makeKeyAndOrderFront(nil)
        notes.removeAll { !$0.isVisible }
        notes.append(panel)
    }

    // MARK: Speaking to pages

    /// Speak on a channel to the pages in `to`, or to every window's page when nil.
    private func say(_ channel: String, _ payload: Any?, to pages: NSHashTable<WKWebView>?, door: String = "__cgNativeEmit") {
        let script = Bridge.emit(channel: channel, payload: payload, door: door)
        let webs = pages?.allObjects ?? show?.everyWeb ?? []
        for web in webs { web.evaluateJavaScript(script, completionHandler: nil) }
    }

    /// A page began again (a reload, the web engine's process brought back): whatever
    /// that page was listening to, it is not any more, and it cannot say so itself.
    func pageBegan(_ web: WKWebView) {
        midiPages.remove(web)
        if soundPages.contains(web) {
            soundPages.remove(web)
            if soundPages.count == 0 { sound.stop() }
        }
    }

    // MARK: What pages ask (Resources/bridge.js, midi.js)

    /// Answer a bridge message `ShowWindow` did not. False when the name is nobody's.
    func handle(_ name: String, _ body: Any?, from web: WKWebView?, reply: @escaping (Any?, String?) -> Void) -> Bool {
        switch name {
        case "set-ambient":
            setAmbient((body as? Bool) ?? false)
            reply(nil, nil)
        case "ndi-set":
            // desktop/main.js `chromaglass:ndi-set`: `{ error, state }`, the reason it did
            // not start (null when it did) beside the state after.
            ndi.set((body as? Bool) == true, pro: state.pro) { why, after in
                reply(["error": (why as Any?) ?? NSNull(), "state": after.json] as [String: Any], nil)
            }
        case "ndi-state":
            ndi.state { reply($0.json, nil) }
        case "system-audio":
            // Listening is the ask (bridge.js): the tap on the system's sound runs
            // while any page listens and stops with the last.
            guard let web else { reply(false, nil); return true }
            if (body as? Bool) == true {
                soundPages.add(web)
                reply(sound.start(), nil)
            } else {
                soundPages.remove(web)
                if soundPages.count == 0 { sound.stop() }
                reply(true, nil)
            }
        case "system-audio-stats":
            // What the tap has heard (PLAN.md 13-native-3a). A refused tap runs and
            // delivers silence, and macOS says nothing, so the page reads the count
            // and says so itself (src/lib/systemHeard.ts).
            reply(sound.stats, nil)
        case "open-system-audio-settings":
            // The button under the silence notice (PLAN.md 13-native-3a-3). The notice
            // names the list to allow ChromaGlass under, "System Audio Recording Only",
            // and a person who reads it still has to find System Settings, then Privacy
            // & Security, then the pane, a dozen rows down. This opens the pane itself.
            //
            // Which anchor: Privacy_ScreenCapture is the one Apple's own apps and every
            // capture tool use, and on macOS 15 and 26 it opens "Screen & System Audio
            // Recording", the pane whose second list is "System Audio Recording Only".
            // Privacy_AudioCapture is passed about too, but no document of Apple's names
            // it and on a Mac where it means nothing System Settings opens on its front
            // page, which is worse than the words alone. So the anchor that is known to
            // land, and the notice's words still name the list within it. The answer is
            // whether macOS took the address, so the page can say so if it did not.
            let pane = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")
            reply(pane.map { NSWorkspace.shared.open($0) } ?? false, nil)
        case "handover-kit":
            // The Electron copy's show kit, carried over at first launch, handed to the
            // page once (Handover.swift, src/lib/handoverKit.ts); nil ever after.
            reply(Handover.takeKit(dataDir: launch.dataDir), nil)
        case "host-log":
            // The host log's last lines for a feedback note (54n item 6, 39e restated; AppLog.swift).
            reply(AppLog.shared.forNote(), nil)
        case "midi-open":
            guard let web, midi.start() else { reply(nil, nil); return true }
            midiPages.add(web)
            reply(midi.ports, nil)
        case "midi-clock":
            reply(MidiHost.hostMs(), nil)
        case "midi-send":
            guard let said = body as? [String: Any], let id = said["id"] as? String, let list = said["bytes"] as? [Any] else { reply(false, nil); return true }
            let bytes = list.compactMap { ($0 as? NSNumber)?.intValue }.filter { (0...255).contains($0) }.map { UInt8($0) }
            guard bytes.count == list.count else { reply(false, nil); return true }
            reply(midi.send(to: id, bytes: bytes, atHostMs: (said["at"] as? NSNumber)?.doubleValue ?? 0), nil)
        default:
            #if DEBUG
            if launch.checkFile != nil, let answer = check(name, body) { reply(answer, nil); return true }
            #endif
            return false
        }
        return true
    }

    #if DEBUG
    /// The check's own questions (scripts/macshell.mjs part 3), answered only by a
    /// debug build opened with `--check-eval`: what the real menu shows, a pick made
    /// without a mouse, a note played into CoreMIDI from a port of the check's own and
    /// what came out of the app at another, and what the sound tap has heard.
    private func check(_ name: String, _ body: Any?) -> Any? {
        switch name {
        case "check-menu":
            func read(_ parent: NSMenu) -> [[String: Any]] {
                parent.items.filter { !$0.isSeparatorItem }.map {
                    var out: [String: Any] = ["id": $0.identifier?.rawValue ?? "", "title": $0.title, "enabled": $0.isEnabled, "checked": $0.state == .on, "hidden": $0.isHidden]
                    if let sub = $0.submenu { out["children"] = read(sub) }
                    return out
                }
            }
            return ["inBar": NSApp.mainMenu?.items.contains { $0.submenu === menu } ?? false, "items": read(menu)]
        case "check-menu-pick":
            guard let id = body as? String else { return false }
            pick(id)
            return true
        case "check-show-mode":
            mode.redraw()
            return ["on": mode.on, "busy": mode.busy]
        case "check-details":
            return ShowMenu.details(key: "########", port: port, httpsPort: httpsPort, hosts: hosts, pro: state.pro, oscMode: state.oscMode, oscPort: launch.oscPort)
        case "check-midi-loop":
            return midi.checkLoop()
        case "check-midi-play":
            guard let list = body as? [Any] else { return false }
            return midi.checkPlay(list.compactMap { ($0 as? NSNumber)?.uint8Value })
        case "check-midi-sunk":
            return midi.checkSunk().map { $0.map { Int($0) } }
        case "check-sound":
            return sound.stats
        default:
            return nil
        }
    }
    #endif
}
#endif
