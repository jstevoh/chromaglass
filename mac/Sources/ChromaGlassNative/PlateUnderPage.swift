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
/// plate shows through exactly where the canvas is, and the desks, which are beside the
/// canvas and not around it, keep their own backgrounds over the rest. A press on the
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
    /// The page's own black taken away, at document start so the first frame is already
    /// clear: the page, and any box with the canvas somewhere inside it. `!important` wins
    /// over the page's own classes without knowing their names; nothing else changes colour.
    static let clearScript = """
    (() => {
      const s = document.createElement('style');
      s.textContent = 'html, body, *:has(#liquid-canvas), #liquid-canvas { background: transparent !important; }';
      (document.head || document.documentElement).appendChild(s);
    })();
    """

    let container: NSView
    private let plate: NSView
    private let metal: CAMetalLayer
    private weak var web: WKWebView?
    /// The last place the page gave, for refitting when the window changes screens.
    private(set) var place: PlatePlace?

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
    }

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
        guard let p = place else { return (0, 0) }
        let f = p.frame(inHeight: Double(container.bounds.height), flipped: container.isFlipped)
        let px = p.pixels(scale: scale)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        plate.frame = NSRect(x: f.x, y: f.y, width: f.width, height: f.height)
        metal.contentsScale = CGFloat(scale)
        metal.drawableSize = CGSize(width: px.width, height: px.height)
        CATransaction.commit()
        return px
    }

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

/// View → Plate Drawn by Metal (PLAN 13-native-6): the page's plate on the helper, under the
/// page, in place of the page's own WebGPU. Off by default; kept across launches.
///
/// Why it is read once, at launch. The page decides where its engine runs at its plate's
/// first open (engine.js is put in before the page's first line, ShowWindow), and the
/// show's window takes the layer when it is made, so turning it over in the middle of a set
/// would mean tearing the page's plate down under the performer. The item shows the stored
/// choice and says when that differs from what is running: it takes effect at the next
/// launch. A debug build run from the repository has it, and a signed app that carries the
/// helper (DawnPlatePacked.swift, 13-native-6b-14d); a signed app packed without it never
/// shows the item and never plays the choice.
///
/// A helper that will not start, or ends with an error, turns the choice off (`refuse`) and
/// says why in the system log (13-native-6b-14e, in part): at launch the show then plays the
/// page's own plate at once, with no dialog in front of the performer; in the middle of a set
/// the next launch does.
///
/// A check's run (`--check-eval`, or `--dawn-plate` asking its own way) never takes the
/// stored choice: an owner who turned it on must not find every desktop check playing on
/// the helper. `CG_METAL_PLATE=1` turns it on for one run, held in memory and never written,
/// as `CG_METAL_PROJECTOR` does (MetalProjectorChoice).
final class PlateByMetalChoice: NSObject {
    private static let key = "plateDrawnByMetal"
    private static let forced = ProcessInfo.processInfo.environment["CG_METAL_PLATE"] == "1"

    private static var stored: Bool {
        get { UserDefaults.standard.bool(forKey: key) }
        set { UserDefaults.standard.set(newValue, forKey: key) }
    }

    /// What this launch plays: forced, or stored when no check is running.
    static let chosenAtLaunch: Bool = {
        if forced { return true }
        // Debug only, as both doors are: a signed app runs this too since it carries the helper
        // (13-native-6b-14d), and macpack's check holds that the words of the check door are
        // not in a release binary.
        #if DEBUG
        let args = CommandLine.arguments
        if args.contains("--check-eval") || args.contains("--dawn-plate") { return false }
        #endif
        return stored
    }()

    /// Turned off in this launch after its helper failed (`refuse`).
    private(set) static var refused = false

    /// What this launch plays: chosen at launch, and not refused since.
    static var playing: Bool { chosenAtLaunch && !refused }

    /// The helper failed: off for this launch and the next, and why, in the system log.
    static func refuse(_ why: String) {
        NSLog("ChromaGlass: Plate Drawn by Metal turned off: %@", why)
        refused = true
        stored = false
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
        show()
    }

    private func show() {
        let on = Self.stored || Self.forced
        item?.state = on ? .on : .off
        item?.title = on == Self.chosenAtLaunch ? "Plate Drawn by Metal" : "Plate Drawn by Metal (at next launch)"
    }

    @objc private func toggle(_ sender: NSMenuItem) {
        Self.stored = !Self.stored
        show()
    }
}
#endif
