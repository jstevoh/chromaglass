import Foundation

/// The size the helper's plate is drawn at while a projector wall is up (PLAN
/// 13-native-1h-2): the wall's own pixels, not the pixels of the plate's box in the
/// laptop's window.
///
/// What was wrong. Since 13-native-1h the helper's surfaces go straight to the projector's
/// Metal wall, so the wall shows the very frames the laptop's layer shows. But those
/// surfaces were sized for the canvas's box in the show's window (PlatePlace.pixels): on
/// the owner's laptop 2026-12-24, a box of 663 by 342 points at a scale of two, 1326 by
/// 684 pixels, enlarged 2.9 times by the wall to fill a 3840 by 2160 projector. The wall
/// was lit, at 54 new frames a second, and soft: every pixel the plate drew covered
/// almost nine of the projector's.
///
/// The engine already has the word for this. A page whose plate is mirrored to a wall is
/// told the wall's size as a *stage* (`{ type: "command", command: { op: "stage", size:
/// { width, height } } }`, `setStage` in src/engine/acts.ts): its canvas then holds the
/// stage's pixels, composed at the stage's shape, and the governor's rungs are shares of
/// the stage (`canvasPixelsFor`, `stageLadder` in src/lib/platform.ts). The solver's grid
/// is not touched by it: the physics runs on the grid it ran on, and only the plate's
/// last passes, which read that grid and light it, draw more pixels. So nothing new is
/// taught to the engine. What was missing is the app's half: the page's stage line went
/// through to the helper's engine word for word, the engine sized its canvas to the
/// stage, and the surfaces stayed the box's, so the frame no longer fitted them (the
/// helper's `misfit`). This rule reads the page's stage line where a Linux probe can hold
/// it to account (`npm run macshell`, `cgshell-probe platestage`) and says how many
/// pixels the surfaces need; DawnPlate makes them and tells the helper both, the stage
/// first and the surfaces after it.
///
/// Why three answers and not a size or nil. A line that is no stage word goes on to the
/// engine untouched, a stage lifted (`size: null`, the wall came down) takes the plate
/// back to its box, and a stage given sizes the plate: the caller does a different thing
/// for each, and "no size" must not be read as "not a stage line".
public enum PlateStage {
    /// The longest side a stage may ask for. WebGPU promises textures of 8192 a side on
    /// every device, and the engine clamps each side of its canvas to its device's limit
    /// *by itself* (`hold` in canvasPixelsFor), which would change the picture's shape
    /// when only one side is over. Here both sides are scaled together instead, so the
    /// surfaces and the engine's canvas agree on any wall: an 8K projector (7680 by 4320)
    /// is drawn whole, and a wider one is drawn at its own shape, a little under its size.
    public static let longest = 8192

    public enum Word: Equatable {
        /// Not a stage line: the engine's, untouched.
        case other
        /// `size: null`, or a size that is not two positive finite numbers, which the
        /// engine itself reads as no stage (`setStage`).
        case lifted
        /// A stage, each side rounded as the engine rounds it and held within `longest`.
        case at(width: Int, height: Int)
    }

    /// What a line from the page says about the stage.
    public static func word(_ body: Any?) -> Word {
        guard let said = body as? [String: Any], said["type"] as? String == "command",
              let command = said["command"] as? [String: Any], command["op"] as? String == "stage" else { return .other }
        guard let size = command["size"] as? [String: Any],
              let width = FingerRegion.number(size["width"]), let height = FingerRegion.number(size["height"]),
              width > 0, height > 0 else { return .lifted }
        let held = hold(width: width, height: height)
        return .at(width: held.width, height: held.height)
    }

    /// Both sides scaled by one number until the longer is within `longest`, then rounded
    /// to whole pixels, at least one.
    public static func hold(width: Double, height: Double) -> (width: Int, height: Int) {
        let k = min(1, Double(longest) / max(width, height))
        let side = { (v: Double) -> Int in max(1, Int((v * k).rounded())) }
        return (side(width), side(height))
    }

    /// The surfaces' pixels: the box's with no stage, the stage's with one. `inside` is
    /// the Preview's plate (13-native-6c-2), which is composed at the wall's shape too
    /// (useWallLook.ts tells it the same stage) but is a small sheet on the Design desk:
    /// drawn at a 4K wall's pixels it would cost a second 4K plate for a picture a few
    /// hundred points wide. It takes the stage's *shape* at the largest size that fits
    /// inside its own box's pixels, and never more than the stage itself.
    public static func pixels(stage: (width: Int, height: Int)?, box: (width: Int, height: Int), inside: Bool) -> (width: Int, height: Int) {
        guard let stage, stage.width > 0, stage.height > 0 else { return box }
        guard inside else { return stage }
        let k = min(1, Double(box.width) / Double(stage.width), Double(box.height) / Double(stage.height))
        let side = { (v: Int) -> Int in max(1, Int((Double(v) * k).rounded())) }
        return (side(stage.width), side(stage.height))
    }

    /// The stage a wall fed by the plate tells the page: the wall's whole pixels, `width`
    /// by `height` points at a backing scale of `scale`, held within `longest`. Even on
    /// both sides, as every stage the app has told is (MetalProjector.stageFor): a video
    /// encoder downstream of the wall takes only even sizes, and a projector's mode is
    /// even already, so this moves nothing on a real wall.
    public static func wall(width: Double, height: Double, scale: Double) -> (width: Int, height: Int) {
        let s = scale.isFinite && scale > 0 ? scale : 1
        let w = width.isFinite && width > 0 ? width * s : 2, h = height.isFinite && height > 0 ? height * s : 2
        let k = min(1, Double(longest) / max(w, h))
        let even = { (v: Double) -> Int in max(2, Int((v * k / 2).rounded(.down)) * 2) }
        return (even(w), even(h))
    }
}
