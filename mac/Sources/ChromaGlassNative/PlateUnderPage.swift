#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import QuartzCore
import WebKit

/// The helper's plate under the show's page (PLAN 13-native-6b-14, 13-native-6c's wall).
///
/// What was wrong. With `--from-page` (13-native-6b-7) the helper drew the page's plate into
/// a square window of its own beside the show, and the page's canvas was left blank. The
/// page's hands are sampled on its canvas, so a press there stirred the plate at the
/// canvas's point while the light moved in another window: the hands did not land where
/// they were drawn, and nobody could play it.
///
/// What this does. The show window's content becomes a plain view holding two: the wall's
/// CAMetalLayer at the back, in a view sized and moved to the page's canvas, and the web
/// view in front of it, transparent. The page draws nothing on its canvas in this mode (its
/// plate runs on the helper, so the canvas never gets a context and stays clear), and the
/// style below takes the black off the page and off every box that holds the canvas, so the
/// plate shows through exactly where the canvas is. The desk is NOT beside the canvas: its
/// root lies across the whole window with the canvas's box laid over a hole in it, so its
/// background is taken off too and painted again from that hole outward (see `clearScript`,
/// PLAN 13-native-1h-13), and the desk keeps its own look over the rest. A press on the
/// canvas is the web view's, as it always was, so the page's hands, menus and focus are
/// untouched; what changed is only what lies under the glass.
///
/// Where the canvas is comes from the page itself: its plate posts the canvas's
/// `getBoundingClientRect()` (`rect`, src/engine/macWire.ts MAC_APP_WORDS) after each open
/// and whenever the box moves (a resize, a desk opened or closed). That rect is in CSS
/// pixels from the web view's top left; at page zoom 1 a CSS pixel is a point, so in a
/// flipped container the same numbers are the layer view's frame with no conversion
/// (PlatePlace.frame(inHeight:flipped:)). The drawable is that box at the window's backing scale, so the wall
/// shows the helper's surfaces, which DawnPlate makes at the page's devicePixelRatio, pixel
/// for pixel on a Retina screen.
@available(macOS 14.0, *)
final class PlateUnderPage {
    /// The word that the app has a second plate for the Design desk's Preview
    /// (13-native-6c-2), placed just before Resources/engine.js, which reads it, takes it
    /// away and only then makes the Preview's door (`window.__cgMacEngineDraft`). The app
    /// has that plate only under the page, so a debug `--from-page` run, whose plate is a
    /// window of its own, never says this and its page's Preview keeps its own engine.
    static let draftDoorScript = "window.__cgDraftDoor = true;"

    /// The page's own black taken away, at document start so the first frame is already
    /// clear: the page, and any box with the canvas somewhere inside it. `!important` wins
    /// over the page's own classes without knowing their names; nothing else changes colour.
    /// The Preview's canvas (`#liquid-canvas-draft`, 13-native-6c-2) is named beside the
    /// wall's: its box is a rounded black card over the plate, and its plate lies under the
    /// glass as the wall's does, so the card has to be as clear as the wall's box.
    ///
    /// The desk (PLAN 13-native-1h-13). The lines above were written believing the desks lie
    /// beside the canvas. They do not: the desk's root is one box across the whole window
    /// (`[data-desk]`, src/components/desk/Desk.tsx) with its own near-black background, and
    /// the canvas's box is a sibling laid OVER a hole in it (`[data-plate-hole]`). In a
    /// browser the canvas paints over that background, so nobody saw it; here the canvas is
    /// clear, so the desk's background was what the glass showed where the plate should be.
    /// Reported: the release check of 1.3.3397 captured a black box on the laptop while the
    /// projector's wall, which has no page over it, was lit. Measured: the capture's box
    /// read a mean of 11, and the desk's background is rgb(10, 10, 11); `npm run metalpage`
    /// line 8c, which runs this script on the built page, read 5 of 5 points of the plate's
    /// box covered by the desk with the opening splash already gone.
    ///
    /// Why not simply take the desk's background off: its columns and bars have none of
    /// their own and would turn into whatever lies under the glass. So the background is
    /// painted again as the hole's own shadow, a spread with no blur wide enough to cover any
    /// window, which by CSS's own rule paints outside the box and never inside it, in the
    /// desk's own colour (`--color-bg`, so a theme still decides it). The hole goes one step
    /// under the desk's other parts (`z-index: -1` inside the desk's own stacking context),
    /// so the shadow lies exactly where the background lay: over nothing the desk draws.
    /// `:has` keeps the rule off a desk drawn without the hole, which keeps its background.
    /// The page's soft glow (`[data-glow]`, behind the desk, never seen in a browser) would
    /// tint the plate through the hole by up to a twentieth, so it is not drawn here.
    /// The phone's layout has no desk and no plate under the page; nothing here reaches it.
    static let clearScript = """
    (() => {
      const s = document.createElement('style');
      s.id = '\(PlateFallback.clearStyleId)';
      s.textContent = 'html, body, *:has(#liquid-canvas), #liquid-canvas, *:has(#liquid-canvas-draft), #liquid-canvas-draft, [data-desk]:has([data-plate-hole]) { background: transparent !important; } [data-plate-hole] { position: relative; z-index: -1; box-shadow: 0 0 0 200vmax var(--color-bg); } [data-glow] { display: none !important; }';
      (document.head || document.documentElement).appendChild(s);
    })();
    """

    let container: NSView
    private let plate: NSView
    private let metal: CAMetalLayer
    private weak var web: WKWebView?
    /// The last place the page gave, for refitting when the window changes screens.
    private(set) var place: PlatePlace?
    /// The Preview's plate over this one, refitted whenever this one is (a change of screen
    /// reaches the container once, and both drawables follow the new backing scale).
    private var also: (() -> Void)?
    /// The Preview's own three (13-native-6c-2), nil on the wall's: the wall's plate it lies
    /// over, a black sheet over that plate, and a black sheet over its own until its first
    /// frame is drawn. See `init(over:layer:)`.
    private weak var wall: PlateUnderPage?
    private var curtain: NSView?
    private var veil: NSView?
    /// Whether the plate's view has its place or no size at all. The wall's always has; the
    /// Preview's only while its engine is open.
    private var up = true
    /// Told the backing scale before and after, when a refit finds it changed (the window
    /// moved to a screen of another scale): the helper's engine was opened at the page's
    /// dpr and has to be told the new one (13-native-6b-14b, DawnPlate.rescaled).
    var onScale: ((_ from: Double, _ to: Double) -> Void)?
    private var lastScale: Double = 0

    init(window: NSWindow, web: WKWebView, layer: CAMetalLayer) {
        metal = layer
        let box = FlippedView(frame: web.frame)
        box.wantsLayer = true
        box.layer?.backgroundColor = NSColor.black.cgColor
        // The box takes the web view's place first (the window lets the web view go and
        // sizes the box to its content), then the two go into it, layer behind.
        window.contentView = box
        // Layer-hosting: the view's layer is the wall's, set before wantsLayer, as the
        // projector window does (CGMetalWall.mm), so AppKit never replaces it.
        let host = NSView(frame: .zero)
        host.layer = layer
        host.wantsLayer = true
        layer.isOpaque = true
        box.addSubview(host)
        web.frame = box.bounds
        web.autoresizingMask = [.width, .height]
        // Clear glass over the plate: the web view's own white and its under-page colour off.
        web.setValue(false, forKey: "drawsBackground")
        web.underPageBackgroundColor = .clear
        box.addSubview(web)
        window.makeFirstResponder(web)
        container = box
        plate = host
        self.web = web
        box.refit = { [weak self] in _ = self?.fit() }
        lastScale = scale
    }

    /// The Preview's plate, over the wall's and under the same glass (PLAN 13-native-6c-2).
    ///
    /// What was wrong. With the plate drawn by Metal, the Design desk's Preview (the draft
    /// plate, up while a wall is showing) still mounted the page's own WebGPU engine: an
    /// opaque second plate in a box over the Metal layer, and the one place the page still
    /// asked for a GPU there.
    ///
    /// What this adds, back to front, between the wall's layer and the web view:
    ///
    /// - A black sheet over the wall's plate. While the Preview is up the page hides the
    ///   wall's frame (`visibility: hidden`: the audience's wall plays on the projector, and
    ///   the desk shows the draft), and in a browser that leaves the page's black there. Here
    ///   the wall's layer is under the page and would show through the hole, so the sheet
    ///   gives the same black. The wall's own view is left showing under it on purpose: its
    ///   layer carries the display link that asks the wall's helper for frames
    ///   (CGMetalWall's CAMetalDisplayLink), and a hidden layer's link may stop, which would
    ///   freeze the plate the audience is watching.
    /// - The Preview's own layer, in a view placed at the draft canvas's rect from the moment
    ///   its engine opens, so its own link runs and frames are asked for. Between Previews
    ///   the view is given no size rather than hidden: a view of no size that is then sized
    ///   is how the wall's own layer starts (it waits at zero for the page's first rect), so
    ///   it is the one way of putting a layer away that is known to start its link again;
    ///   whether a link on a hidden layer resumes when it is shown has not been measured.
    /// - A second black sheet over that layer until the first frame of this engine is drawn
    ///   (`unveil()`): a layer keeps its last contents, so a second Preview would otherwise
    ///   open on the last frame of the one before it.
    ///
    /// All three start put away and are put away again when the Preview's engine closes;
    /// nothing here costs a frame while no Preview is up.
    init(over wall: PlateUnderPage, layer: CAMetalLayer) {
        metal = layer
        container = wall.container
        web = wall.web
        func sheet() -> NSView {
            let v = NSView(frame: .zero)
            v.wantsLayer = true
            v.layer?.backgroundColor = NSColor.black.cgColor
            v.isHidden = true
            return v
        }
        let over = sheet()
        let host = NSView(frame: .zero)
        host.layer = layer
        host.wantsLayer = true
        layer.isOpaque = true
        let cover = sheet()
        // Above the wall's plate and below the web view, in this order: the sheet over the
        // wall, the Preview's layer, the sheet over the Preview.
        wall.container.addSubview(over, positioned: .above, relativeTo: wall.plate)
        wall.container.addSubview(host, positioned: .above, relativeTo: over)
        wall.container.addSubview(cover, positioned: .above, relativeTo: host)
        plate = host
        curtain = over
        veil = cover
        self.wall = wall
        up = false
        wall.also = { [weak self] in _ = self?.fit() }
        lastScale = scale
    }

    /// The helper behind this plate has ended and the plate is let go (13-native-6b-14e,
    /// 13-native-6c-8). The wall's view is hidden: the page is about to draw its own plate
    /// in its own canvas over the same box, and a layer left showing under clear glass
    /// would hold the helper's last frame wherever the page leaves a gap. The Preview's
    /// three views come out of the box altogether, and the wall stops refitting them: a
    /// Preview made again after this one lays three new views of its own, so the old ones
    /// left in place would be a black sheet over the wall that nothing ever lifts.
    func retire() {
        onScale = nil
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        if let wall {
            curtain?.removeFromSuperview()
            veil?.removeFromSuperview()
            plate.removeFromSuperview()
            wall.also = nil
            up = false
        } else {
            // Hidden for good (nothing shows this view again), so it no longer says it is
            // showing: the report of a plate whose helper ended read `showing` true and so
            // passed for a lit plate (13-native-1h-13).
            plate.isHidden = true
            up = false
        }
        CATransaction.commit()
    }

    /// Brings up or puts away the Preview's plate; nothing on the wall's own. Up: the sheet
    /// over the wall and the Preview's layer in its place, with the sheet over the Preview
    /// still down until `unveil()`. Away: both sheets hidden and the layer's view of no size.
    func show(_ on: Bool) {
        guard let curtain else { return }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        if on, !up { veil?.isHidden = false }
        if !on { veil?.isHidden = true }
        up = on
        curtain.isHidden = !on
        if !on { plate.frame = .zero }
        CATransaction.commit()
        fit()
    }

    /// The Preview's first frame is on its layer: the sheet over it comes off.
    func unveil() {
        guard let veil, !veil.isHidden else { return }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        veil.isHidden = true
        CATransaction.commit()
    }

    /// Whether the plate's view has its place, for the results.
    var showing: Bool { up }

    /// The window's backing scale: the drawable's pixels per point.
    var scale: Double { Double(container.window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2) }

    /// Puts the plate where the page says its canvas is. Returns the drawable's size.
    @discardableResult
    func put(_ p: PlatePlace) -> (width: Int, height: Int) {
        place = p
        return fit()
    }

    @discardableResult
    private func fit() -> (width: Int, height: Int) {
        // The scale is looked at before the box: a screen change while the page has given no
        // box yet (the wall's view is made at the server's start, the Preview's at its first
        // line, both before their first rect) must still move the page's dpr, or the first
        // box would measure from a scale the window left long ago and scale the dpr twice.
        rescale()
        guard let p = place else { return (0, 0) }
        let f = p.frame(inHeight: Double(container.bounds.height), flipped: container.isFlipped)
        let px = p.pixels(scale: scale)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        plate.frame = up ? NSRect(x: f.x, y: f.y, width: f.width, height: f.height) : .zero
        metal.contentsScale = CGFloat(scale)
        metal.drawableSize = CGSize(width: px.width, height: px.height)
        // The Preview's sheets follow their plates: its own, and the wall's it lies over.
        veil?.frame = NSRect(x: f.x, y: f.y, width: f.width, height: f.height)
        if let wall { curtain?.frame = wall.plate.frame }
        CATransaction.commit()
        also?()
        return px
    }

    private func rescale() {
        let now = scale
        guard now != lastScale else { return }
        let was = lastScale
        lastScale = now
        onScale?(was, now)
    }

    /// The page has just said its own dpr (its engine's `open`), measured on the screen the
    /// window is on now: later scale changes count from here, not from when the view was made.
    func rebase() { lastScale = scale }

    /// The layer view's frame in the web view's own coordinates (top left origin), for the
    /// results: the check reads it beside the canvas rect the page gave.
    var layerFrame: [Double] {
        // Both through the window's own (bottom-left) coordinates, so a flip or an offset
        // anywhere between them shows up here rather than being assumed away.
        guard let web else { return [] }
        let r = plate.convert(plate.bounds, to: nil), w = web.convert(web.bounds, to: nil)
        return [r.minX - w.minX, w.maxY - r.maxY, r.width, r.height].map { Double($0) }
    }

    var drawableSize: [Double] { [Double(metal.drawableSize.width), Double(metal.drawableSize.height)] }

    /// What the page paints over the plate's box (PLAN 13-native-1h-13, core `PlateSeen`).
    /// The plate's layer is behind the whole web view, so the surface can be lit while
    /// the laptop shows black: the opening's splash stood there for a minute, and any
    /// opaque element at the box does the same. Only the page knows, so it is asked,
    /// and what it says rides on the plate's report beside the surface's own reading.
    /// With the layer taken back there is nothing to cover, and the answer says so.
    func cover(_ done: @escaping ([String: Any]) -> Void) {
        guard up, let web else { done(["error": "the plate is not under the page"]); return }
        web.evaluateJavaScript(PlateSeen.coverScript) { value, error in
            if let text = value as? String, let data = text.data(using: .utf8),
               let read = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                done(read)
            } else {
                done(["error": error.map { String(describing: $0) } ?? "the page gave no answer"])
            }
        }
    }
}

/// Top-left origin, as the page's rects are; and a refit when the backing scale changes
/// (the window dragged to a screen of another scale).
private final class FlippedView: NSView {
    var refit: (() -> Void)?
    override var isFlipped: Bool { true }
    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        refit?()
    }
}

/// View → Plate Drawn by Metal (PLAN 13-native-6, on by default since 13-native-6g): the
/// page's plate on the helper, under the page, in place of the page's own WebGPU.
///
/// What is kept, what the default is and what a failure does are the core's `PlateChoice`
/// (PlateChoice.swift says why each is as it is, and `npm run macshell -- --core` holds it to
/// known answers); this class is the part that needs the app: the menu item, the system log,
/// and this launch's own state. In short: the performer's word and a build's failure are kept
/// apart in the data folder's show.json, an untouched copy plays the helper's plate, and a
/// helper that failed is not tried again by the build that failed.
///
/// Why it is read once, at launch (`begin`). The page decides where its engine runs at its
/// plate's first open (engine.js is put in before the page's first line, ShowWindow), and the
/// show's window takes the layer when it is made, so turning it over in the middle of a set
/// would mean tearing the page's plate down under the performer. The item is ticked when the
/// next launch plays the helper's plate and says when that differs from what is running. A
/// debug build run from the repository has it, and a signed app that carries the helper
/// (DawnPlatePacked.swift, 13-native-6b-14d); a signed app packed without it never shows the
/// item and never plays the choice (DawnPlate.options asks for the helper too), so the
/// default being on changes nothing for a release that could not play it.
///
/// A helper that will not start, or ends with an error, is a refusal (`refuse`), said in the
/// system log (13-native-6b-14e, in part): at launch the show then plays the page's own plate
/// at once, with no dialog in front of the performer; in the middle of a set the next launch
/// of this build does, and the build after it tries the helper again.
///
/// A check's run (`--check-eval`, or `--dawn-plate` asking its own way) never takes the kept
/// choice or the default: the desktop checks were written against the page's own plate, and
/// go on measuring it until they are moved over. `CG_METAL_PLATE=1` plays the helper's plate
/// for one run and `=0` the page's, held in memory and never written, as `CG_METAL_PROJECTOR`
/// is (MetalProjectorChoice); a failure under that word is not written either, since the
/// word was the run's and not the performer's.
final class PlateByMetalChoice: NSObject {
    /// The kept choice, nil until `begin` (and so in a launch that never found its show).
    private static var choice: PlateChoice?
    private static let forced = PlateChoice.forced(environment: ProcessInfo.processInfo.environment)

    /// What this launch was to play, decided once in `begin`: false until then.
    private(set) static var chosenAtLaunch = false

    /// Turned off in this launch after its helper failed (`refuse`).
    private(set) static var refused = false

    /// What this launch plays: chosen at launch, and not refused since.
    static var playing: Bool { chosenAtLaunch && !refused }

    /// The item now in the View menu, so a refusal in the middle of a set unticks it.
    private static weak var shown: PlateByMetalChoice?

    /// Read the choice for this launch, from the data folder this launch plays on (the
    /// app delegate calls it as soon as the launch is read, before the helper is asked
    /// for). Another data folder is another show.json: a check that opens the app on a
    /// folder of its own can neither read nor write the owner's choice (13-native-6b-14g).
    static func begin(dataDir: URL) {
        // This build's name, for a failure to be kept under (PlateChoice.build): the packed
        // app's version, or for a build run from the repository the time its binary was written.
        let info = Bundle.main.infoDictionary
        var stamp: Date?
        if let path = Bundle.main.executableURL?.path, let found = try? FileManager.default.attributesOfItem(atPath: path) {
            stamp = found[.modificationDate] as? Date
        }
        let made = PlateChoice(
            store: ShowStore(dataDir: dataDir),
            build: PlateChoice.build(
                version: info?["CFBundleShortVersionString"] as? String,
                number: info?["CFBundleVersion"] as? String,
                stamp: stamp
            )
        )
        // Debug only, as both doors are: a signed app runs this too since it carries the helper
        // (13-native-6b-14d), and macpack's check holds that the words of the check door are
        // not in a release binary.
        var check = false
        #if DEBUG
        let args = CommandLine.arguments
        check = args.contains("--check-eval") || args.contains("--dawn-plate")
        #endif
        choice = made
        chosenAtLaunch = made.plays(forced: forced, check: check)
    }

    /// The helper failed: the page's plate for the rest of this launch where that is still
    /// possible, and for the next launch of this build; why, in the system log. Under the
    /// environment's word nothing is written (the class comment says why).
    static func refuse(_ why: String) {
        AppLog.say("metal", "Plate Drawn by Metal turned off for this build: \(why)")
        refused = true
        if forced == nil { choice?.refuse() }
        shown?.show()
    }

    private var item: NSMenuItem?

    /// The item, at the foot of the View menu (after the projector's).
    func install() {
        guard let view = NSApp.mainMenu?.items.first(where: { $0.submenu?.title == "View" })?.submenu else { return }
        view.addItem(.separator())
        let made = NSMenuItem(title: "Plate Drawn by Metal", action: #selector(toggle(_:)), keyEquivalent: "")
        made.target = self
        view.addItem(made)
        item = made
        Self.shown = self
        show()
    }

    /// Ticked when the next launch plays the helper's plate (the kept word or the default,
    /// less a failure of this build); the title says when this launch plays the other.
    private func show() {
        let next = Self.choice?.next ?? false
        item?.state = next ? .on : .off
        item?.title = next == Self.playing ? "Plate Drawn by Metal" : "Plate Drawn by Metal (at next launch)"
    }

    @objc private func toggle(_ sender: NSMenuItem) {
        Self.choice?.toggle()
        show()
    }
}
/// The page taking the plate back from a Metal helper that ended mid-set (13-native-6b-14e).
/// Here rather than in ShowWindow.swift, which is near the size where new code moves beside it.
@available(macOS 14.0, *)
extension ShowWindow {
    /// The page picks its engine at its plate's first open, from the doors the scripts at
    /// document start put in (engine.js, the Preview's word, the clear canvas). So the doors
    /// come out of the scripts by source (PlateFallback.keptScripts: every other script stays,
    /// in its order), so that any later load of the page opens its own WebGPU engine.
    ///
    /// Then the page is asked to take the plate back where it is (13-native-6b-14i,
    /// PlateFallback.takeBackScript): it shuts its doors and mounts its plate again on its own
    /// engine, keeping the set's place and an open desk, which the reload lost. Only a page
    /// that does not answer `true` (one from before that item, or a script that failed) is
    /// loaded again, as 6b-14e did, and the note goes up once it is drawing.
    ///
    /// A page that took it in place says the loss itself, on the desk's strip and the phone's
    /// (13-native-6b-14j), and then the note stays off the picture (6b-14n): the page is asked
    /// for its mark as the note is laid, in one script, so there is no moment between. The
    /// note's sentence goes to the page with the event, so its own word is the same (6b-29b).
    func takePlateBack(note: String) {
        let scripts = web.configuration.userContentController
        let plates: Set<String> = [PlateUnderPage.draftDoorScript, (try? Bridge.engineScript()) ?? "", PlateUnderPage.clearScript]
        let all = scripts.userScripts
        let kept = PlateFallback.keptScripts(all.map(\.source), plates: plates).map { all[$0] }
        scripts.removeAllUserScripts()
        for script in kept { scripts.addUserScript(script) }
        web.evaluateJavaScript(PlateFallback.takeBackScript(note)) { [weak self] value, _ in
            guard let self else { return }
            if (value as? Bool) == true {
                AppLog.say("metal", "the page takes the plate back in place: \(all.count - kept.count) of \(all.count) scripts out, no reload")
                self.web.evaluateJavaScript(PlateFallback.noteUnlessKnownScript(note)) { laid, error in
                    switch laid as? Bool {
                    case false?: AppLog.say("metal", "the page says the loss itself: no note over the picture")
                    case true?: AppLog.say("metal", "the page has no word of its own for the loss: the app's note is up")
                    case nil: AppLog.say("metal", "the note could not be laid: \(error?.localizedDescription ?? "no answer")")
                    }
                }
                return
            }
            AppLog.say("metal", "the page takes the plate back: \(all.count - kept.count) of \(all.count) scripts out, reloading (the page did not take it in place)")
            self.afterLoad = { [weak self] in self?.note(note) }
            self.web.reload()
        }
    }

    /// A short note over the page that fades by itself (PlateFallback.noteScript).
    func note(_ text: String) {
        web.evaluateJavaScript(PlateFallback.noteScript(text), completionHandler: nil)
    }
}
#endif
