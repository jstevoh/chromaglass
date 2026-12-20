import Foundation

/// Where the page's plate canvas is, for the Metal layer the app puts under it (PLAN
/// 13-native-6b-14), and how many pixels the helper's surfaces need to fill it.
///
/// Until 6b-14 the plate the Dawn helper drew showed in a square window of its own beside
/// the show, so a hand pressed on the page's canvas stirred a plate the performer was not
/// looking at. Now the app shows the helper's frames on a CAMetalLayer placed exactly under
/// the canvas, with the web view transparent above it: the page keeps every pointer, desk
/// and panel it has, and the light under the canvas is the helper's. The page tells the app
/// where its canvas is as it tells its worker, a `{ type: "rect", rect: { left, top, width,
/// height } }` line in CSS pixels from the web view's top-left (src/engine/macWire.ts lets
/// that one cross); this reads it, once, here, where a Linux probe can hold it to account
/// (`npm run macshell`, `cgshell-probe underpage`), because the app's own window cannot be run
/// off a Mac.
///
/// Why the pixels are rounded the helper's way. The helper makes its engine's canvas and
/// imports these surfaces at `max(1, round(side × scale))` (surfacePixels in
/// scripts/dawnplate-host.mjs; the page's own canvas rounds the same, canvasPixelsFor in
/// src/lib/platform.ts). A surface a pixel off the engine's canvas is a frame that does not
/// fit it: the helper refuses to draw it and says why (`misfit`), and the plate would hold
/// still. So the one rule lives here and the host's comment points at it.
public struct PlatePlace: Equatable {
    public var left: Double, top: Double, width: Double, height: Double
    public init(left: Double, top: Double, width: Double, height: Double) {
        self.left = left; self.top = top; self.width = width; self.height = height
    }

    /// The page's `{ type: "rect", rect: {...} }`, or nil for anything else. A side that is
    /// not a positive finite number is refused, never read as zero: a zero-sized layer
    /// would hide the plate, and a surface of no pixels cannot be made.
    public static func parse(_ body: Any?) -> PlatePlace? {
        guard let said = body as? [String: Any], said["type"] as? String == "rect",
              let r = said["rect"] as? [String: Any],
              let left = FingerRegion.number(r["left"]), let top = FingerRegion.number(r["top"]),
              let width = FingerRegion.number(r["width"]), let height = FingerRegion.number(r["height"]),
              width > 0, height > 0 else { return nil }
        return PlatePlace(left: left, top: top, width: width, height: height)
    }

    /// The surfaces' pixels for a box of `width` by `height` points at a screen scale of
    /// `scale`: each side rounded to the nearest pixel, at least one (see above).
    public static func surfacePixels(width: Double, height: Double, scale: Double) -> (width: Int, height: Int) {
        let s = scale.isFinite && scale > 0 ? scale : 1
        let side = { (v: Double) -> Int in v.isFinite ? max(1, Int((v * s).rounded())) : 1 }
        return (side(width), side(height))
    }

    public func pixels(scale: Double) -> (width: Int, height: Int) {
        PlatePlace.surfacePixels(width: width, height: height, scale: scale)
    }

    /// The layer's frame in points, in a container `inHeight` points tall that holds the web
    /// view at its full size: the page's CSS pixels are the web view's points at a zoom of
    /// one, from the web view's top-left. In a flipped container (origin top-left, as
    /// PlateUnderPage's box is) that is the box as the page gave it; in AppKit's ordinary
    /// bottom-left one the top becomes `inHeight - top - height`. The app asks with its
    /// container's own `isFlipped`, so the flip is decided here where the probe can read it
    /// rather than assumed by the view, and a box that stopped being flipped would move the
    /// plate the probe's check already says it must.
    public func frame(inHeight: Double, flipped: Bool) -> (x: Double, y: Double, width: Double, height: Double) {
        (left, flipped ? top : inHeight - top - height, width, height)
    }
}
