import Foundation

/// The Mac's touch screen on the plate (PLAN 13-native-touch): the part of it that is
/// not a window. Where the page says its plates are, whether a finger landing at a point
/// is the plate's, and the shape the fingers go back to the page in.
///
/// Why the app and not the page. On the touch-screen MacBook Pro (macOS 27, measured
/// 2026-12-08) no web engine hands a page a touch: a finger is the one mouse pointer, two
/// moving are a scroll. The app's gesture recognizer sees every finger
/// (`ChromaGlassNative/Fingers.swift`), so it catches the ones that land on the plate and
/// hands them to the page (`src/engine/nativeFingers.ts`), which plays them as a phone's.
/// Only those: a finger anywhere else is left to macOS, which makes the click a desk
/// button needs, so the desks keep working by touch as they did.
public struct FingerRegion: Equatable {
    /// A plate's rectangle in the page's CSS pixels, from the top-left of the web view.
    public struct Rect: Equatable {
        public var x: Double, y: Double, w: Double, h: Double
        public init(x: Double, y: Double, w: Double, h: Double) { self.x = x; self.y = y; self.w = w; self.h = h }
    }

    /// No page has more plates than this; a longer list is the page's mistake, not a layout.
    public static let maxRects = 16

    public var rects: [Rect]
    public init(rects: [Rect] = []) { self.rects = rects }

    public var isEmpty: Bool { rects.isEmpty }

    /// The page's `{ op: "region", rects: [{ x, y, w, h }] }` (bridge.js `fingers.region`).
    /// Nil for anything else. A rectangle with a coordinate that is not a finite number, or
    /// with no area, is dropped, never read as zero: a zero would catch the fingers at the
    /// window's corner.
    public static func parse(_ body: Any?) -> FingerRegion? {
        guard let said = body as? [String: Any], said["op"] as? String == "region",
              let list = said["rects"] as? [Any] else { return nil }
        var rects: [Rect] = []
        for item in list.prefix(maxRects) {
            guard let r = item as? [String: Any],
                  let x = number(r["x"]), let y = number(r["y"]), let w = number(r["w"]), let h = number(r["h"]),
                  w > 0, h > 0 else { continue }
            rects.append(Rect(x: x, y: y, w: w, h: h))
        }
        return FingerRegion(rects: rects)
    }

    static func number(_ v: Any?) -> Double? {
        // JSON numbers come through WebKit as NSNumber; a Bool is an NSNumber too, and is not a coordinate.
        #if canImport(Darwin)
        guard let n = v as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return nil }
        let d = n.doubleValue
        #else
        // Linux's Foundation (the cloud's probe) hands a JSON true over as its own NSNumber
        // subclass, and `is Bool` is no test for it: there an NSNumber holding 0 or 1 answers
        // `is Bool` too, so a plate at left 0 (where the page's plate almost always is) read
        // as no box at all and the probe said "nil" (found 13-native-6b-14b, 2026-12-20). A
        // true or false is the subclass, or a Swift Bool that is no NSNumber; a JSON 0 is a
        // plain NSNumber.
        guard let v else { return nil }
        if let n = v as? NSNumber, type(of: n) != NSNumber.self { return nil }
        if v is Bool, !(v is NSNumber) { return nil }
        guard let d = (v as? Double) ?? (v as? Int).map(Double.init) ?? (v as? NSNumber)?.doubleValue else { return nil }
        #endif
        return d.isFinite ? d : nil
    }

    /// Is a finger at (x, y), CSS pixels from the top-left, on a plate? Edges count: a
    /// finger on the plate's last pixel is on the plate.
    public func contains(x: Double, y: Double) -> Bool {
        rects.contains { x >= $0.x && x <= $0.x + $0.w && y >= $0.y && y <= $0.y + $0.h }
    }

    /// A view's y, counted up from the bottom in AppKit unless the view is flipped, as the
    /// page's, counted down from the top.
    public static func topDown(y: Double, height: Double, flipped: Bool) -> Double {
        flipped ? y : height - y
    }

    /// What the page hears on the bridge's `fingers` channel: the phase and the fingers it
    /// is about, each `{ id, x, y }` in CSS pixels, rounded to a hundredth (the panel's
    /// points are finer than any hand, and a short payload is a short evaluate).
    public static func batch(phase: String, fingers: [(id: Int, x: Double, y: Double)]) -> [String: Any] {
        let round = { (v: Double) -> Double in (v * 100).rounded() / 100 }
        return [
            "phase": phase,
            "fingers": fingers.map { ["id": $0.id, "x": round($0.x), "y": round($0.y)] as [String: Any] },
        ]
    }
}
