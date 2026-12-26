import Foundation

/// The size of the surfaces a projector wall is fed while the engine's governor holds the
/// plate below the wall's own pixels (PLAN 13-native-1h-2d).
///
/// What was wrong. Since 13-native-1h-2 the helper's surfaces are the wall's pixels, 3840
/// by 2160 on the owner's projector, and the engine draws its canvas to fill them. When a
/// frame costs too much the governor steps the canvas down a rung, to three quarters or to
/// half of the wall each way, and the engine's last pass then drew that smaller canvas up
/// over the whole surface with a plain bilinear read. The wall next to it owns a far better
/// enlarger, MetalFX's spatial scaler (CGMetalWall.mm), which runs only when the surface it
/// is handed is smaller than its screen. It was handed a full-size surface with a soft
/// picture already in it, so it had nothing to do, and the show was soft at exactly the
/// moments the plate was working hardest.
///
/// The rule. A rung the engine has *held* sizes the surfaces: they are made again at the
/// canvas's own pixels, the engine draws one to one, and MetalFX does the enlarging. A
/// canvas that has outgrown its surfaces (the governor climbed) makes them larger at once.
///
/// Why the way down waits and the way up does not. Down is a matter of sharpness: until the
/// surfaces follow, the picture is the bilinear one it always was, so waiting costs nothing
/// that was not already paid, and a new set of surfaces costs a few held frames. The
/// governor also steps through rungs it does not keep (it waits 1.5 seconds between two
/// steps down, `DOWN_AFTER_S` in src/lib/governor.ts), so a rung passed through on the way
/// to a lower one should not buy a set of its own. Up is a matter of having a picture at
/// all: a canvas larger than its surface cannot be drawn into it one to one, and the helper
/// answers such a frame `outgrew` and leaves the surface alone (scripts/dawnplate-app.ts),
/// so the wall stands on its last frame until the larger set arrives.
///
/// What forgets a rung. A stage that changes (another wall, another mode, no wall) and an
/// engine that opens. Both start from the whole stage: the rung was measured on a picture
/// that is gone, and surfaces too small for the next one would hold its first frames back.
///
/// The Preview's plate and a plate with no wall never come here (DawnPlateRung.swift): the
/// first is shown a few hundred points wide, and the second is enlarged by nothing.
///
/// Every claim above is held on Linux by `npm run macshell -- --core` through `cgshell-probe
/// platerung`; that the helper's engine agrees with it is `npm run enginehelper`'s.
public struct PlateRung {
    /// How many frames in a row a smaller canvas must be drawn before the surfaces follow
    /// it: two seconds at a 60 Hz projector's rate, just longer than the governor's wait of
    /// 1.5 seconds between two steps down. On a 120 Hz wall it is one second, shorter than
    /// that wait, so there a fall of two steps makes two sets: an allocation more, and never
    /// a wrong size. Counted in frames and not in seconds, so a plate that is not drawing (a
    /// covered window, a wall between two modes) does not age into a new set.
    public static let holds = 120

    /// The surfaces' pixels while a lowered rung is held, nil for the whole stage.
    public private(set) var size: (width: Int, height: Int)?
    private var whole: (width: Int, height: Int)?
    private var seen: (width: Int, height: Int) = (0, 0)
    private var frames = 0

    public init() {}

    /// The stage the plate is drawn for, nil with no wall. The same one said again (the page
    /// repeats itself when it is rebuilt) keeps the rung.
    public mutating func stage(_ px: (width: Int, height: Int)?) {
        if px?.width == whole?.width, px?.height == whole?.height { return }
        whole = px
        opened()
    }

    /// An engine opens: it starts at the whole stage.
    public mutating func opened() {
        size = nil
        frames = 0
    }

    /// A frame was drawn from a canvas of this size. True when the surfaces should now be
    /// made at it, said once for each rung.
    public mutating func drew(_ width: Int, _ height: Int) -> Bool {
        guard let want = size ?? whole, width > 0, height > 0, width <= want.width, height <= want.height,
              width < want.width || height < want.height, shaped(width, height) else { frames = 0; return false }
        if width != seen.width || height != seen.height { seen = (width, height); frames = 0 }
        frames += 1
        guard frames >= Self.holds else { return false }
        size = (width, height)
        frames = 0
        return true
    }

    /// A frame was not drawn: its canvas, of this size, is larger than the surface. True when
    /// larger surfaces are wanted. Only surfaces a rung has made small can be outgrown, so
    /// with none held this is a late answer from before the stage or the engine changed, and
    /// says nothing about the ones being made now.
    public mutating func outgrew(_ width: Int, _ height: Int) -> Bool {
        guard let whole, let held = size, width > held.width || height > held.height else { return false }
        frames = 0
        let climbed = width < whole.width && height < whole.height && shaped(width, height)
        size = climbed ? (width, height) : nil
        return true
    }

    /// Whether a canvas is the stage's shape, to the pixel the engine rounds a side by. One
    /// that is not belongs to another picture (the plate's box, a stage just left), and
    /// surfaces made for it would be stretched over the wall.
    private func shaped(_ width: Int, _ height: Int) -> Bool {
        guard let whole else { return false }
        // Each side is the stage's times one fraction, rounded, so each is within half a pixel
        // and the two products differ by at most half of each of the stage's sides. A bound of
        // "one pixel of height" would be twice too loose on a wide stage and too tight on a
        // tall one, where one pixel of width is nearly two of height.
        return 2 * abs(width * whole.height - height * whole.width) <= whole.width + whole.height
    }
}
