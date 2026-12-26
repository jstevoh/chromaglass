import AppKit
import WebKit
import ChromaGlassShellCore

/// The Mac's touch screen on the plate (PLAN 13-native-touch; the owner asked on
/// 2026-12-08, the day the touch-screen MacBook Pro was set up).
///
/// What was measured on it (macOS 27.2, a probe page in Chrome, Safari and a bare
/// WKWebView): no web engine hands a page a touch. A finger is the one mouse pointer,
/// two moving are a scroll, a pinch is WebKit's gesture events, and
/// `navigator.maxTouchPoints` is 0. AppKit has every finger: a gesture recognizer for
/// direct touches on the web view got up to six at once, each its own, about 6 ms after
/// it met the glass and then every 8 ms. So this recognizer catches the fingers that
/// land on the page's plate (`FingerRegion`, which the page keeps current) and sends
/// them to the page on the bridge's `fingers` channel, where
/// `src/engine/nativeFingers.ts` plays them to the plate as a phone's fingers.
///
/// Three things the probe found, each a line below:
///  - WebKit has recognizers of its own on the web view (a pan, a press, a deferring
///    one). Left to themselves they take a finger's moves from this one after its first
///    touch. So they are made to wait for this one to fail
///    (`shouldBeRequiredToFailBy`), which it does not while fingers are on the plate.
///  - A finger that lands anywhere else is refused (`shouldReceive` false) and stays
///    what macOS makes of it, a click, so the desk's buttons work by touch as before.
///  - It is on the web view only while the page has a plate to touch: an attached
///    direct-touch recognizer changes the mouse AppKit makes of touches for the whole
///    view, so with no plate there is none.
///
/// The pointer's press (the trackpad's finger, a mouse, a pen) goes to the helper from here
/// too, and only there (PLAN 13-native-6b-4b): the page has it from WebKit already. See
/// `MousePress`.
final class Fingers: NSGestureRecognizer, NSGestureRecognizerDelegate {
    private weak var web: WKWebView?
    /// Where the page's plates are, in its CSS pixels (bridge.js `fingers.region`).
    private(set) var region = FingerRegion()
    /// The fingers this recognizer took (`shouldReceive` true), each with a number for as
    /// long as it is down. NSTouch's identity is an object that AppKit says to compare with
    /// isEqual, not by address (a later event may carry a copy), so a short list searched
    /// that way and not a dictionary keyed by the object. Ten fingers at most: a list is
    /// no slower. Only these fingers are sent: an event also carries the touches AppKit
    /// kept as mouse clicks (a finger on a desk button), and those must not reach the plate
    /// as well as the button.
    private var taken: [(identity: NSObjectProtocol, id: Int)] = []
    private var nextId = 1
    /// Where each batch also goes, straight, before the page has it (PLAN 13-native-6b-4):
    /// the Dawn helper's finger lane when it plays the page's plate (ShowWindow.swift sets
    /// it to write a `fingers` line), nil otherwise. The page still decides which fingers
    /// are hands (src/engine/fingerLane.ts); this only saves a claimed finger's moves the
    /// trip through the page's main thread. Each batch carries `epoch`, the wall clock in
    /// milliseconds when it left here, so the helper can time the two paths (6b-2).
    var direct: (([String: Any]) -> Void)?
    /// The pointer's press on the plate, and AppKit's token for the watch on it. A watch and
    /// not a recognizer of its own: it sees the event before WebKit does and takes nothing
    /// from it, so the page's mouse is untouched whatever this makes of the press.
    private var press = MousePress()
    private var watching: Any?
    private func idOf(_ touch: NSTouch) -> Int? {
        taken.first { $0.identity.isEqual(touch.identity) }?.id
    }

    init(web: WKWebView) {
        self.web = web
        super.init(target: nil, action: nil)
        allowedTouchTypes = [.direct]
        delaysPrimaryMouseButtonEvents = false
        // macOS 27's `isCancellableByScrollGesture`, by its key: the release is also built on
        // GitHub's macOS 26 runner for a pull request (desktop.yml's native job), whose SDK
        // has no such property, and on macOS 26 there is no such setting to turn off.
        let cancellable = NSSelectorFromString("setCancellableByScrollGesture:")
        if responds(to: cancellable) { setValue(false, forKey: "cancellableByScrollGesture") }
        delegate = self
    }

    required init?(coder: NSCoder) { nil }

    deinit { if let watching { NSEvent.removeMonitor(watching) } }

    /// The page's word on where its plates are. On the web view while there is one.
    func setRegion(_ next: FingerRegion) {
        region = next
        guard let web else { return }
        let attached = web.gestureRecognizers.contains { $0 === self }
        if next.isEmpty, attached { web.removeGestureRecognizer(self) }
        if !next.isEmpty, !attached { web.addGestureRecognizer(self) }
        watchPointer(!next.isEmpty)
    }

    // MARK: The pointer's press, to the helper

    private func watchPointer(_ on: Bool) {
        if on, watching == nil {
            watching = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .leftMouseDragged, .leftMouseUp]) { [weak self] event in
                self?.pressed(event)
                // Always handed on: WebKit still gives it to the page, which decides whose it is.
                return event
            }
        } else if !on, let token = watching {
            NSEvent.removeMonitor(token)
            watching = nil
            press = MousePress()
        }
    }

    private func pressed(_ event: NSEvent) {
        guard let direct, let web, event.window != nil, event.window === web.window else { return }
        let what: MousePress.Event = event.type == .leftMouseDown ? .down : event.type == .leftMouseUp ? .up : .drag
        let at = web.convert(event.locationInWindow, from: nil)
        let x = Double(at.x), y = FingerRegion.topDown(y: Double(at.y), height: Double(web.bounds.height), flipped: web.isFlipped)
        guard let phase = press.phase(what, onPlate: region.contains(x: x, y: y), option: event.modifierFlags.contains(.option), fingers: !taken.isEmpty) else { return }
        straight(FingerRegion.batch(phase: phase, fingers: [(id: MousePress.id, x: x, y: y)]), direct)
    }

    /// A batch to the helper, stamped with the wall clock as it leaves.
    private func straight(_ batch: [String: Any], _ direct: ([String: Any]) -> Void) {
        var line = batch
        line["epoch"] = Date().timeIntervalSince1970 * 1000
        direct(line)
    }

    private func point(_ touch: NSTouch, in web: WKWebView) -> (x: Double, y: Double) {
        // The web view's points are the page's CSS pixels: the app never zooms the page.
        let p = touch.location(in: web)
        return (Double(p.x), FingerRegion.topDown(y: Double(p.y), height: Double(web.bounds.height), flipped: web.isFlipped))
    }

    // MARK: Which fingers are the plate's

    func gestureRecognizer(_ gestureRecognizer: NSGestureRecognizer, shouldReceive touch: NSTouch) -> Bool {
        guard touch.type == .direct, let web else { return false }
        let p = point(touch, in: web)
        guard region.contains(x: p.x, y: p.y) else { return false }
        if idOf(touch) == nil { taken.append((identity: touch.identity, id: nextId)); nextId += 1 }
        return true
    }

    func gestureRecognizer(_ gestureRecognizer: NSGestureRecognizer, shouldBeRequiredToFailBy other: NSGestureRecognizer) -> Bool {
        true
    }

    func gestureRecognizer(_ gestureRecognizer: NSGestureRecognizer, shouldRecognizeSimultaneouslyWith other: NSGestureRecognizer) -> Bool {
        false
    }

    // MARK: The fingers, to the page

    private func send(_ event: NSEvent, _ phase: NSTouch.Phase, _ name: String) {
        guard let web else { return }
        var fingers: [(id: Int, x: Double, y: Double)] = []
        for touch in event.touches(matching: phase, in: web) {
            guard let id = idOf(touch) else { continue }
            let p = point(touch, in: web)
            fingers.append((id: id, x: p.x, y: p.y))
            if phase == .ended || phase == .cancelled { taken.removeAll { $0.id == id } }
        }
        if fingers.isEmpty { return }
        let batch = FingerRegion.batch(phase: name, fingers: fingers)
        if let direct { straight(batch, direct) }
        web.evaluateJavaScript(Bridge.emit(channel: "fingers", payload: batch), completionHandler: nil)
    }

    override func touchesBegan(with event: NSEvent) {
        send(event, .began, "start")
        if state == .possible { state = .began }
    }

    override func touchesMoved(with event: NSEvent) {
        send(event, .moved, "move")
        if state == .began || state == .changed { state = .changed }
    }

    override func touchesEnded(with event: NSEvent) {
        send(event, .ended, "end")
        // The last finger off: ended, so AppKit starts the next gesture afresh rather than
        // holding this one open until it gives up on it.
        if taken.isEmpty { state = .ended }
    }

    override func touchesCancelled(with event: NSEvent) {
        send(event, .cancelled, "cancel")
        state = .cancelled
    }

    override func reset() {
        super.reset()
        taken.removeAll()
    }
}
