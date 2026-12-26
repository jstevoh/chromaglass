#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore

/// The app: one show server helper, one show window, the Mac kept awake.
///
/// The order matters and is the Electron app's (desktop/main.js `start`): the server
/// first, and the window only once the server answers, so the first thing the window
/// ever loads is the show and never a "cannot connect" page.
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var launch: Launch?
    private var server: ShowServer?
    private var show: ShowWindow?
    private var host: ShowHost?
    private var updater: Updater?
    private var awake: NSObjectProtocol?
    /// The Dawn plate's measuring run, when a debug launch asks for one (DawnPlate.swift).
    private(set) var dawnPlate: AnyObject?
    /// The Design desk's Preview on a second Dawn helper (PLAN 13-native-6c-2), made at the
    /// Preview's first line and kept for the launch; nil until then, and in every launch whose
    /// wall is not under the page.
    private var draftPlate: AnyObject?
    /// The Preview's helper could not be made or started: said once, not tried at every line.
    private var draftRefused = false
    /// View → Plate Drawn by Metal's item (PlateUnderPage.swift, 13-native-6): a debug build
    /// from the repository, or a signed app that carries the helper (13-native-6b-14d).
    private var plateChoice: PlateByMetalChoice?

    /// The system's web engine draws WebGPU from macOS 26 (mac/README.md: measured on
    /// 27.2, where it also has half-float shaders, GPU timers and an HDR canvas).
    /// Below that the page would open and say it has no GPU, which reads as our fault.
    static let firstMacOS = 26

    func applicationDidFinishLaunching(_ notification: Notification) {
        // The host log first (AppLog.swift, PLAN 54n item 6: 39e and 13-exit for the Mac app), so a
        // crash anywhere after this line, even before the show opens, leaves its line. SIGTERM
        // goes through AppKit's own terminate, so the helper is stopped and the quit is logged.
        AppLog.start(quit: { NSApp.terminate(nil) })
        Menus.install()
        guard ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= AppDelegate.firstMacOS else {
            fail("ChromaGlass needs macOS \(AppDelegate.firstMacOS) or newer.", "This Mac's web engine cannot draw the plate. The ChromaGlass download for older Macs still works here.")
            return
        }
        let launch: Launch
        do {
            launch = try Launch.read()
        } catch {
            fail("ChromaGlass could not find its show.", "Run it from the repository, or set CHROMAGLASS_REPO to it.")
            return
        }
        self.launch = launch
        // Which plate this launch plays (View → Plate Drawn by Metal, on by default since
        // 13-native-6g), read from this launch's own data folder before the helper is asked for.
        PlateByMetalChoice.begin(dataDir: launch.dataDir)
        // The plate drawn by Dawn outside the page (DawnPlate.swift, PLAN 13-native-6a): a
        // debug build's measuring run, in place of the show. With `--from-page` (13-native-6b-7)
        // the show opens too, and its page's plate is what the helper plays (serverReady wires them).
        //
        // View → Plate Drawn by Metal opens it too (`asked.chosen`), in a signed app with the
        // helper it carries (13-native-6b-14d). A choice (or the default, since 13-native-6g)
        // that cannot open is no reason to stop the show: this build is refused
        // (PlateByMetalChoice.refuse) and the page plays its own plate, which it decides only
        // when the window below is made, so refusing here is still in time. A measuring run
        // still stops with a dialog.
        if #available(macOS 14.0, *), let asked = DawnPlate.options(packed: launch.packed) {
            let repository = launch.config.serverRoot.deletingLastPathComponent()
            if let plate = DawnPlate(options: asked, node: launch.config.node, repository: repository, finished: { [weak self] code in self?.finish(code) }) {
                // A take or a still the page asks for goes where the show saves its own (13-native-9).
                plate.savedFolder = SavedFiles.folder(checking: launch.checkFile != nil, dataDir: launch.dataDir)
                do {
                    try plate.start()
                    dawnPlate = plate
                } catch {
                    guard asked.chosen else { fail("The Dawn plate's helper did not start.", "\(error)"); return }
                    PlateByMetalChoice.refuse("its helper did not start: \(error)")
                }
            } else {
                guard asked.chosen else { fail("The Dawn plate could not open.", "No Metal wall or no IOSurface on this Mac."); return }
                PlateByMetalChoice.refuse("no Metal wall or no IOSurface on this Mac")
            }
            // A measuring run with no page makes no Projector menu, which is where a check says
            // that macOS copies it onto the projector, so it says it here (PLAN 13-native-1k).
            if !asked.page {
                if let copy = WallPermit.copied(ProjectorMenu.attached(), allowed: Projectors.permitted) { NSLog("ChromaGlass projector: %@", copy) }
                return
            }
        }
        // The Show menu, and the controller and system sound the page asks for
        // (ShowHost). In the bar before the server is up: its items are there, grey
        // where they need a licence the server has not yet spoken for.
        let host = ShowHost(launch: launch)
        self.host = host
        Menus.add(host.menu, before: "Window")
        // The updater (Updater.swift, PLAN 13-native-4): its first look is twenty seconds
        // on, after the show is up; until the window is, nothing counts as a show.
        let updater = Updater(launch: launch)
        updater.installMenu()
        self.updater = updater

        // A screen that sleeps in the middle of a set is the one thing the room
        // notices. `userInitiated` also keeps App Nap off the app when its window is
        // covered by another, which is every night a second screen is in use.
        awake = ProcessInfo.processInfo.beginActivity(options: [.idleDisplaySleepDisabled, .userInitiated], reason: "A show is on")

        let server = ShowServer(config: launch.config)
        server.onReady = { [weak self] ready in DispatchQueue.main.async { self?.serverReady(ready) } }
        // Not shown to anyone: the helper is already being started again, and a
        // dialog over the plate is the thing this app exists to be rid of.
        server.onDown = { why in AppLog.say("helper", "\(why). Starting it again.") }
        // The helper's own stderr (a Node stack, a port in use) into the host log, line by
        // line, with the show key taken out (ShowServer.swift). Not NSLog: a busy helper would
        // fill the system log, and the host log is the one a feedback note carries.
        server.onStderr = { line in AppLog.shared.write("stderr", line) }
        server.onState = { [weak host] said in DispatchQueue.main.async { host?.serverSaid(said) } }
        host.server = server
        server.onGaveUp = { [weak self] why in
            AppLog.shared.write("helper", "gave up: \(why)")
            DispatchQueue.main.async { self?.fail("ChromaGlass could not start its show server.", why) }
        }
        self.server = server
        server.start()
    }

    /// The Preview's plate, made at its first line (PLAN 13-native-6c-2): the wall's options
    /// turned to a draft's (DawnPlate.Options.forDraft), the same helper program in a second
    /// process, its layer over the wall's in the show's window, its lines to the page on the
    /// Preview's own channel. One for the launch: the helper keeps its process between one
    /// Preview and the next (the page's `close` ends only the engine), as the wall's does
    /// between rebuilds. A helper that cannot be made or started is said once in the log and
    /// the Preview's box, which the page has cleared, then shows the part of the wall's plate
    /// that lies under it; the wall is not touched. One that ended is given no more lines and
    /// is not made again in this launch (13-native-6c-8): a line written to a helper that is
    /// gone is a write on a closed pipe, and the Preview must never cost the show its wall.
    /// Since 13-native-6c-8 an ended one is made again at the page's next `open`
    /// (PlateFallback.isOpen): until then its lines go nowhere, and the page is told by a note.
    @available(macOS 14.0, *)
    private func draft(of wall: DawnPlate, show: ShowWindow, line: String) -> DawnPlate? {
        if let made = draftPlate as? DawnPlate {
            if !made.ended { return made }
            guard PlateFallback.isOpen(line) else { return nil }
            made.retire()
            draftPlate = nil
        }
        guard !draftRefused, let launch, let options = wall.draftOptions else { return nil }
        let repository = launch.config.serverRoot.deletingLastPathComponent()
        guard let plate = DawnPlate(options: options, node: launch.config.node, repository: repository, finished: { _ in }) else {
            draftRefused = true
            NSLog("ChromaGlass: the Preview's Dawn plate could not be made; the Preview shows the wall's plate")
            return nil
        }
        plate.toPage = { [weak show] line in show?.engineDraftSays(line) }
        // A Preview helper that ends on its own (status not 0) mid-set: the box has nothing
        // under it, so the page is told in a note that it comes back at the next open.
        plate.onEnded = { [weak show] status in
            if PlateFallback.step(plate: .draft, status: status, chosen: true) == .previewDown { show?.note(PlateFallback.note(.draft, status: status)) }
        }
        plate.attachUnder(over: wall)
        do {
            try plate.start()
        } catch {
            draftRefused = true
            NSLog("ChromaGlass: the Preview's Dawn helper did not start: \(error)")
            return nil
        }
        draftPlate = plate
        return plate
    }

    private func serverReady(_ ready: ShowServer.Ready) {
        guard let launch, let host else { return }
        host.ready(ready, key: server?.key ?? "")
        if let show {
            // The helper came back. The page's own socket finds it again; only a page
            // that never loaded needs telling.
            show.serverCameBack()
            return
        }
        do {
            let show = try ShowWindow(port: ready.port, license: ready.license, launch: launch, host: host) { [weak self] code in self?.finish(code) }
            self.show = show
            host.show = show
            // The item where the choice can be played: a debug build from the repository, or a
            // signed app that carries the helper (13-native-6b-14d). A release packed without it
            // has no item, so its performer is never offered a switch that can only fail. (A
            // release build is packed wherever it runs: Launch.swift.)
            if !launch.packed || PackedPlateHelper.folder != nil {
                let choice = PlateByMetalChoice()
                choice.install()
                plateChoice = choice
            }
            // The page's plate on the Dawn helper (DawnPlate.swift, PLAN 13-native-6b-7): its
            // lines to the helper, the helper's lines to it. Only a debug `--from-page` launch.
            if #available(macOS 14.0, *), let plate = dawnPlate as? DawnPlate, !plate.ended {
                show.engine = { [weak plate] line in plate?.fromPage(line) }
                // The wall's helper ending mid-set (13-native-6b-14e): until this, the page
                // kept the Metal plate's doors and drew nothing, a black plate to the end of the
                // launch. Now a chosen plate (the default, or View → Plate Drawn by Metal) gives
                // the plate back to the page in the same launch: the doors are shut, both
                // helpers let go, the plate's scripts taken out of the page's document start,
                // and the page asked to mount its plate again on its own WebGPU engine where it
                // is (13-native-6b-14i, ShowWindow.takePlateBack: no reload, so the set's place
                // and an open desk stay; a page that cannot is reloaded as before), and a short
                // note says what happened.
                plate.onEnded = { [weak self, weak show] status in
                    guard let self, let show, let wall = self.dawnPlate as? DawnPlate else { return }
                    guard PlateFallback.step(plate: .wall, status: status, chosen: wall.chosen) == .takeBack else { return }
                    show.engine = nil
                    show.engineDraft = nil
                    show.draftUp = nil
                    (self.draftPlate as? DawnPlate)?.retire()
                    self.draftPlate = nil
                    self.draftRefused = true
                    // A stream going on keeps its last frame until the page stops it (Found 9c-3).
                    wall.streamTo(nil)
                    wall.retire()
                    self.dawnPlate = nil
                    show.takePlateBack(note: PlateFallback.note(.wall, status: status))
                    // After the page is asked to mount its plate, so the wall it then opens
                    // (the kind the menu chose) finds an engine to paint it.
                    show.plateLeftWall()
                }
                plate.toPage = { [weak show] line in show?.engineSays(line) }
                // Under the page (6b-14, View → Plate Drawn by Metal): the wall's layer goes
                // into the show's window, behind its web view.
                plate.attachUnder(window: show.window, web: show.web)
                // A stream started from the page hands its picture to the app's own encoder
                // (13-native-9c): the wall's frames, copied from its surfaces, since under the
                // plate the page's canvas is empty and a page-encoded stream sends black.
                plate.streamTo(show.live.streamer)
                // The projector's wall (13-native-1h). Under this plate the page draws nothing,
                // so neither wall it used to paint (the web view's, or the Metal one from a
                // read-back of its canvas) had a picture: black on the show Mac's dry run,
                // 2026-12-24. While the plate lies under the page the show window says so, the
                // page opens the projector drawn by Metal, and that projector is handed each
                // surface the helper finishes, at the plate's own pixels and in its own format
                // (half-float and P3 where the plate is), with no read-back and no 1080p cap.
                // A wall that could not take the format is left fed by the page and the window
                // stops saying the plate can feed one, so the page does not ask again all night.
                if plate.draftOptions != nil {
                    var refused = false
                    show.plateFeeds = { [weak plate] in
                        guard let plate else { return false }
                        return !refused && !plate.ended
                    }
                    show.plateToWall = { [weak plate] wall in
                        guard let plate, !plate.ended else { return }
                        guard let wall = wall as? MetalProjector else { plate.feedWall(nil); return }
                        guard let feed = wall.feedFromPlate(format: plate.format, gamut: plate.gamut) else { refused = true; return }
                        plate.feedWall(feed)
                    }
                }
                // The Design desk's Preview (13-native-6c-2): the page's second plate, which
                // until this item mounted the page's own WebGPU engine in an opaque box over
                // the wall's layer. Its lines come through a door of their own (engine.js) to
                // a second helper, made when the first of them arrives, so a show that never
                // opens the Design desk with a wall up never pays for a second process. Only
                // under the page: the measuring runs draw one plate in a window of their own.
                if plate.draftOptions != nil {
                    show.engineDraft = { [weak self, weak plate, weak show] line in
                        guard let self, let plate, let show else { return }
                        self.draft(of: plate, show: show, line: line)?.fromPage(line)
                    }
                    show.draftUp = { [weak self] in
                        guard let draft = self?.draftPlate as? DawnPlate else { return false }
                        return draft.playing && !draft.ended
                    }
                }
            }
            if let updater {
                show.updater = updater
                updater.busy = { [weak show] in show?.busyWhy }
                updater.quiet = { [weak show] in show?.projectorOpen ?? false }
                updater.tell = { [weak show] state in show?.say("update", state) }
            }
        } catch {
            fail("ChromaGlass could not open its window.", "\(error)")
        }
    }

    /// Leave, with the helper stopped first so its port is free for the next launch.
    func finish(_ code: Int32) {
        // A failure or a check's launch leaves by exit(), which AppKit does not announce, so
        // its line is written here; a performer's quit is written by applicationShouldTerminate.
        if code != 0 || launch?.checkFile != nil { AppLog.shared.write("quit", "the app left with code \(code)") }
        server?.stop()
        server = nil
        // A performer's quit goes through AppKit's own, so whatever waits on it hears it:
        // Sparkle installs a version it holds when the app terminates (Updater.swift), and a
        // bare exit() is not a termination AppKit announces. A check's launch, and a failure,
        // leave with their code as before.
        if code == 0, launch?.checkFile == nil {
            NSApp.terminate(nil)
            return
        }
        exit(code)
    }

    private func fail(_ title: String, _ detail: String) {
        AppLog.say("fail", "\(title) \(detail)")
        // A check has nobody to read a dialog; say it where the check reads.
        if launch?.checkFile != nil || CommandLine.arguments.contains("--check-eval") {
            FileHandle.standardOutput.write("RESULT {\"error\":\"\(title) \(detail.replacingOccurrences(of: "\"", with: "'"))\"}\n".data(using: .utf8)!)
            finish(1)
        }
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = detail
        alert.addButton(withTitle: "Quit")
        alert.runModal()
        finish(1)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        // AppKit asks this as the last window closes, just before it terminates the app, so
        // the reason the quit line gives is set here (AppLog.quitting reads it).
        if AppLog.quitWhy == nil { AppLog.quitWhy = "the show's window was closed" }
        return true
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        AppLog.quitting()
        return .terminateNow
    }

    func applicationWillTerminate(_ notification: Notification) {
        host?.mode.leaving()
        server?.stop()
    }

    /// The standard About panel with NDI's lines in its credits (PLAN.md 13.3-7): the NDI
    /// SDK's licence asks for its trademark line and a link to ndi.video wherever the app
    /// names NDI, and the Electron app's About panel carries the same two (desktop/main.js
    /// `credits`). The link is a real link, as a panel of plain text would leave it dead.
    @objc func showAbout(_ sender: Any?) {
        let credits = NSMutableAttributedString(string: NdiText.credits, attributes: [
            .font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize),
            .foregroundColor: NSColor.labelColor,
        ])
        let at = (NdiText.credits as NSString).range(of: NdiText.link)
        if at.location != NSNotFound, let url = URL(string: NdiText.link) { credits.addAttribute(.link, value: url, range: at) }
        let centred = NSMutableParagraphStyle()
        centred.alignment = .center
        credits.addAttribute(.paragraphStyle, value: centred, range: NSRange(location: 0, length: credits.length))
        NSApp.orderFrontStandardAboutPanel(options: [.credits: credits])
        NSApp.activate(ignoringOtherApps: true)
    }
}

/// The menu bar every Mac app has. The Show menu (Ambient TV mode, the server's
/// details, OSC, Link) is `ShowHost`'s, drawn from the core's `ShowMenu`, and is put
/// in beside these with `add`.
enum Menus {
    /// Put `menu` in the bar just before the menu titled `before` (the Window menu
    /// stays last, where a Mac keeps it).
    static func add(_ menu: NSMenu, before: String) {
        guard let main = NSApp.mainMenu else { return }
        let holder = NSMenuItem()
        holder.submenu = menu
        let at = main.items.firstIndex { $0.submenu?.title == before } ?? main.items.count
        main.insertItem(holder, at: at)
    }

    static func install() {
        let main = NSMenu()
        func menu(_ title: String, _ items: [NSMenuItem]) {
            let holder = NSMenuItem()
            let sub = NSMenu(title: title)
            items.forEach(sub.addItem)
            holder.submenu = sub
            main.addItem(holder)
        }
        func item(_ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let made = NSMenuItem(title: title, action: action, keyEquivalent: key)
            made.keyEquivalentModifierMask = mods
            return made
        }
        menu("ChromaGlass", [
            item("About ChromaGlass", #selector(AppDelegate.showAbout(_:))),
            .separator(),
            item("Hide ChromaGlass", #selector(NSApplication.hide(_:)), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications(_:))),
            .separator(),
            item("Quit ChromaGlass", #selector(NSApplication.terminate(_:)), "q"),
        ])
        menu("File", [
            item("Close Window", #selector(NSWindow.performClose(_:)), "w"),
        ])
        menu("Edit", [
            item("Undo", Selector(("undo:")), "z"),
            item("Redo", Selector(("redo:")), "z", [.command, .shift]),
            .separator(),
            item("Cut", #selector(NSText.cut(_:)), "x"),
            item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste(_:)), "v"),
            item("Select All", #selector(NSText.selectAll(_:)), "a"),
        ])
        menu("View", [
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]),
        ])
        let window = NSMenu(title: "Window")
        window.addItem(item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
        window.addItem(item("Zoom", #selector(NSWindow.performZoom(_:))))
        let holder = NSMenuItem()
        holder.submenu = window
        main.addItem(holder)
        NSApp.mainMenu = main
        NSApp.windowsMenu = window
    }
}
#endif
