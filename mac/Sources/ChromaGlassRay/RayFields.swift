// The page's fields as a scene (PLAN 52-13d): what the show's solver left this frame,
// sent over the frame door as bytes (src/lib/rays.ts writes them, `encodeRayFields`),
// read here into a RayScene the tracer draws, lit by the lamp the Rays setting chose.
//
// What the page has already done, so it is not done twice: the dye is absorbance a
// metre (the solver's through-the-depth absorbance over the depth), each bubble is a
// sphere in metres sitting as high in the liquid as its size says (capillary length,
// `bubbleCentreZ`), and the velocity is already the plate uv the liquid moved since the
// last fields. What is done here is only the scene's layout: the camera, the lamps and
// the denoiser's motion in the traced picture's pixels.
//
// The camera. The plate's whole dish, seen from straight above at a metre, so the
// picture's height is the dish and its width runs past it at the screen's shape. A
// metre and not the 25 cm of the close-up scenes (scripts/rayscene.mjs): there the
// square was 3 cm, here it is 20, and from 25 cm the corners would be seen at 30
// degrees, through every surface at a slant the plate shader never draws. From a
// metre they are under 8.
//
// Following the plate's own framing (PLAN 52-13l). The page sends what of the plate its
// own shader frames (src/lib/rays.ts, `rayView`): the plate uv at the picture's middle,
// how much of the plate the picture's height covers, and the turntable's turn. The
// camera stands a metre over that middle with its picture's height that span, turned
// so the picture's up is the plate's (sin, cos) of the turn, as the plate's `uvToFluid`
// turns the screen. A narrower span from the same metre is a narrower cone, so the
// slant through the surfaces only falls: the plate shader never draws one. A body with
// span 0 (an older page, a film's fields before 52-13l) is the whole dish, as before.
// The rest zoom of the plate frames two thirds of the dish across the screen's longer
// side, and the first rays framed all of it and the margin: the dye's share of the
// frame, not the finish, was what kept bright field at colourfulness 25 against the
// plate's 51 on the same film (52-13y).
//
// The lamps, from that geometry rather than numbers copied from the close-up. A lamp
// under the dish fills the lens in bright field when it covers every ray the lens can
// take through the view's corners, which at the lamp's depth D is a disc of radius
// c + D (c + a) / H for the view's half diagonal c, the pupil's radius a and the
// camera's height H: a level dish does not turn a ray. Dark field is the same lamp
// moved out to a ring wholly past that disc (from 1.35 of it, the margin the close-up
// scenes measured, to 2.2 times that), so level liquid is black and only light a
// surface or a bubble bends can reach the lens. Over the dish a ring for the domes to
// mirror, at 0.4 H. It must be outside what the camera sees twice over: itself, and its
// mirror image in the level liquid, which stands as far under the glass as the ring is
// over it and so is seen through a narrower cone. The first ring was placed outside the
// cone at its own height only (1.15 (c (H - z) + a z) / H), and its image filled a band
// from half to seven tenths of the way to the view's corner: the bright ring in the
// first bright-field film and the grey ring of grain round the dish under dark field
// and gels, "the brightest thing in it" (PLAN 52-13w; Fresnel's two per cent of a
// lamp five times the white, drawn by a few paths a pixel). A ray the lens takes
// through the view's corner and the level surface turns back up is at c + (c + a) z / H
// when it reaches height z, so the ring starts 1.15 times past that. It still shows in
// a dome whose normal is 15 to 20 degrees off upright (atan(r / z) halved over the
// ring's span on the square film's dish), as the close-up's did.
//
// The lamps for a framed view (52-13l). A dark-field ring is set by its angles (a
// condenser's numerical aperture), not by its size: what decides which slopes it lights
// is the angle at which its light meets the liquid. So for a view a fraction k of the
// dish high, the whole arrangement above is scaled by k about the view's middle: the
// view's half diagonal is k times, the lamp under the dish k times as deep, the ring
// over it k times as high, each radius from the same sums. Every angle from the view to
// a lamp is then what it was over the whole dish (to the camera's own slant, under 8
// degrees and falling), so a zoomed dark field lights the same rims and not, as a lamp
// left where it stood would, every gentle slope a few degrees off upright. Bright field
// is unchanged by it: a lamp that fills the lens's cone is the same white at any size.
//
// The finish (PLAN 52-13q): after the spheres the page may send a tail, `CGT1` and the
// plate's dimmer (its Brightness with the flash guard's gain in it) and the tone curve's
// knee (its Light dial), so the wall drawn by rays answers the dials the plate answers.
// A body without one (an older page, a film's fields) is finished at a dimmer of 1 and
// the knee at the lamp, Classic; an older app reads only as far as the spheres and
// leaves the tail alone.
//
// The oil (52-13n): one more tail, `CGO1`, with the oil's own Cauchy numbers and how thick
// it lies on the water, a grid of metres. Oil floats, so it is a second liquid under the
// same top and over a surface of its own: the ray bends into oil at the top (1.47), out of
// it into water at the underside (1.33), and that underside's curve at a drop's rim is the
// lens a projected plate shows round every drop. Until 2026-12-25 this file stepped over
// the tail, and a plate full of oil was drawn as level dyed water. The tails are walked by
// their magic, in whatever order they come, as the page's own reader walks them
// (`decodeRayFields` in src/lib/rays.ts, which line 7 of `npm run raytrace` holds this
// file to); the first word that is no tail's ends the walk, so a tail a later page adds is
// left alone here as this one was. The oil carries no dye: the dye field is the water's.
#if canImport(Metal) && canImport(MetalFX)
import Foundation
import simd

/// How a traced frame becomes a screen's picture (RayRenderer.tone, rayTone in trace.msl): a gain on the light,
/// metered on the lamp through clear liquid when `meter` says so (bright field), the plate's tone curve with its
/// knee as a share of the lamp, and the plate's dimmer on the display value.
public struct RayFinish: Equatable {
    public var exposure: Float, knee: Float, dimmer: Float, meter: Bool
    public init(exposure: Float, knee: Float = 1, dimmer: Float = 1, meter: Bool = false) {
        self.exposure = exposure; self.knee = knee; self.dimmer = dimmer; self.meter = meter
    }
}

/// What of the plate the picture frames (PLAN 52-13l; src/lib/rays.ts `RayView`): the plate uv at its middle, the
/// plate uv its height covers (0: the whole dish) and the plate's turn in radians, plate = centre + R(-turn) offset × span.
public struct RayView: Equatable {
    public var cx: Float = 0.5, cy: Float = 0.5, span: Float = 0, turn: Float = 0
    public init(cx: Float = 0.5, cy: Float = 0.5, span: Float = 0, turn: Float = 0) { self.cx = cx; self.cy = cy; self.span = span; self.turn = turn }
    public static let whole = RayView()
    /// The span drawn: a body with none frames the whole dish's height.
    public var height: Float { span > 0 ? span : 1 }
    public var centre: SIMD2<Float> { span > 0 ? SIMD2(cx, cy) : SIMD2(0.5, 0.5) }
    public var turned: Float { span > 0 ? turn : 0 }
    /// The plate uv at a point of the picture, given in picture heights from its middle with +y up.
    public func plate(_ o: SIMD2<Float>) -> SIMD2<Float> {
        let c = cos(turned), s = sin(turned)
        return centre + SIMD2(c * o.x + s * o.y, -s * o.x + c * o.y) * height
    }
    /// Where a plate uv is in the picture, in heights from its middle, +y up: `plate`'s inverse.
    public func picture(_ p: SIMD2<Float>) -> SIMD2<Float> {
        let c = cos(turned), s = sin(turned), d = (p - centre) / height
        return SIMD2(c * d.x - s * d.y, s * d.x + c * d.y)
    }
    /// A cut, not a move: the denoiser's history is a different picture after one (RayShow lets it go).
    public func cut(from b: RayView) -> Bool {
        let h = max(height, b.height)
        return abs(height - b.height) > 0.25 * h || simd_length(centre - b.centre) > 0.5 * h || abs(turned - b.turned) > 0.5
    }
}

public struct RayFields {
    public static let headerBytes = 64
    public static let magic: UInt32 = 0x3152_4743 // "CGR1"
    /// The finish's tail after the spheres: `CGT1`, the dimmer, the knee, and a float kept for the screen's top (52-3a).
    public static let finishMagic: UInt32 = 0x3154_4743, finishBytes = 16
    /// The oil's tail: `CGO1`, its grid's side, Cauchy's A and B (B in nm²), then side² floats of thickness in metres.
    public static let oilMagic: UInt32 = 0x314f_4743, oilHeaderBytes = 16
    /// The foam cells' tail (src/lib/rays.ts, RAY_CELLS_MAGIC): `CGP1`, the two counts, then 24 bytes a wall
    /// (sphere, unit normal out of that bubble, distance from its centre, film in nm) and 40 a border.
    public static let cellsMagic: UInt32 = 0x3150_4743, cellsHeaderBytes = 12, planeBytes = 24, borderBytes = 40
    public enum Lamp: Int { case bright = 0, dark = 1, gels = 2 }

    public var frame: UInt32 = 0
    public var lamp: Lamp = .dark
    public var dish: Float = 0.2, depth: Float = 0.002, dyeStrength: Float = 1
    public var heights: (side: Int, data: [Float])? = nil
    public var dye: (side: Int, data: [Float]) = (1, [0, 0, 0, 0])
    public var motion: (side: Int, data: [Float])? = nil
    public var spheres: [RaySphere] = []
    /// The flat walls between bubbles that press on each other, and how many Plateau borders the page found
    /// where three of them meet (52-13g-2). `borders` is those of them that can be drawn (52-13o): the count is
    /// what the page sent, so that a reader which drops some does not look as if it had been sent fewer.
    public var planes: [RayPlane] = []
    public var borders: [RayBorder] = []
    public var borderCount = 0
    public var sentMs: Double = 0
    /// What of the plate the page's plate frames (52-13l); the whole dish when the body carries none.
    public var view = RayView.whole
    /// The plate's dimmer with the flash guard folded in (0 to 1), and the tone curve's knee as a share of the lamp's white.
    public var dimmer: Float = 1, knee: Float = 1
    /// Whether the body carried the finish's tail (a check asks, so a tail written and never read is a failure).
    public var finishSent = false
    /// The oil lying on the water (52-13n): its thickness in metres and its index by Cauchy's A + B/λ². Nil on a plate with none.
    public var oil: (side: Int, thickness: [Float], a: Float, b: Float)? = nil

    /// The bytes as the page wrote them, or nil when they are not fields (a wrong
    /// magic, a size that does not add up): never a scene from half a body.
    public init?(_ data: Data) {
        guard data.count >= Self.headerBytes else { return nil }
        var ok = true
        data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            func u32(_ at: Int) -> Int { Int(raw.loadUnaligned(fromByteOffset: at, as: UInt32.self).littleEndian) }
            func f32(_ at: Int) -> Float { Float(bitPattern: raw.loadUnaligned(fromByteOffset: at, as: UInt32.self).littleEndian) }
            let (hs, ds, ms, n) = (u32(8), u32(12), u32(16), u32(20))
            let floats = hs * hs + ds * ds * 4 + ms * ms * 2 + n * 8
            guard UInt32(u32(0)) == Self.magic, hs <= 4096, ds >= 1, ds <= 4096, ms <= 4096, n <= RayRenderer.maxSpheres,
                  raw.count >= Self.headerBytes + floats * 4, let lamp = Lamp(rawValue: u32(24)) else { ok = false; return }
            frame = UInt32(u32(4)); self.lamp = lamp
            dish = f32(32); depth = f32(36); dyeStrength = f32(40)
            sentMs = Double(bitPattern: raw.loadUnaligned(fromByteOffset: 56, as: UInt64.self).littleEndian)
            guard dish > 0.01, dish < 10, depth > 0, depth < 0.1, dyeStrength >= 0, dyeStrength < 100 else { ok = false; return }
            // The view (52-13l). Zeros (an older page) are the whole dish. A span outside (0, 4] or a centre far off the
            // plate is not a framing the plate draws: the whole dish rather than a camera pointed at nothing.
            let (turn, vx, vy, span) = (f32(28), f32(44), f32(48), f32(52))
            if span.isFinite, span > 0, span <= 4, vx.isFinite, vy.isFinite, abs(vx - 0.5) < 2, abs(vy - 0.5) < 2, turn.isFinite {
                view = RayView(cx: vx, cy: vy, span: span, turn: turn)
            }
            var at = Self.headerBytes
            func take(_ count: Int) -> [Float] {
                var out = [Float](repeating: 0, count: count)
                out.withUnsafeMutableBytes { $0.copyMemory(from: UnsafeRawBufferPointer(rebasing: raw[at..<(at + count * 4)])) }
                at += count * 4
                // A NaN from the page would be a NaN in every path that meets it: a wrong field is zero, not poison.
                for i in 0..<count where !out[i].isFinite { out[i] = 0 }
                return out
            }
            if hs > 0 { heights = (hs, take(hs * hs)) }
            dye = (ds, take(ds * ds * 4))
            if ms > 0 { motion = (ms, take(ms * ms * 2)) }
            let s = take(n * 8)
            // One sphere's eight floats at a time, each named: written as one expression, the
            // compiler on GitHub's macOS 26 runner gave up type-checking it in a release build.
            spheres = (0..<n).map { (i: Int) -> RaySphere in
                let b: Int = i * 8
                let center = SIMD3<Float>(s[b], s[b + 1], s[b + 2])
                let radius: Float = max(0, s[b + 3])
                let inside: Int = Int(min(Float(3), max(Float(0), s[b + 7])))
                return RaySphere(center: center, radius: radius, filmTop: s[b + 4], filmWaterline: s[b + 5], filmIor: s[b + 6], inside: inside)
            }
            // The tails, each named by its magic and read only when it is whole.
            while raw.count >= at + 4 {
                let word = UInt32(u32(at))
                if word == Self.finishMagic, raw.count >= at + Self.finishBytes {
                    // A dimmer outside 0..1 or a knee outside (0, 1] is not the plate's: kept at the default
                    // rather than drawn as a black or a blown wall.
                    let d = f32(at + 4), k = f32(at + 8)
                    if d.isFinite, d >= 0, d <= 1 { dimmer = d }
                    if k.isFinite, k > 0, k <= 1 { knee = k }
                    finishSent = true
                    at += Self.finishBytes
                } else if word == Self.oilMagic, raw.count >= at + Self.oilHeaderBytes {
                    let side = u32(at + 4), a = f32(at + 8), b = f32(at + 12)
                    guard side >= 1, side <= 4096, raw.count >= at + Self.oilHeaderBytes + side * side * 4 else { break }
                    at += Self.oilHeaderBytes
                    let thickness = take(side * side)
                    // An index no liquid has (below air's, or no number) would bend every ray to nowhere: the
                    // grid is stepped over and the plate drawn as water, rather than drawn wrong.
                    if a.isFinite, b.isFinite, a >= 1, a <= 4 { oil = (side, thickness, a, b) }
                } else if word == Self.cellsMagic, raw.count >= at + Self.cellsHeaderBytes {
                    let walls = u32(at + 4), borders = u32(at + 8)
                    // Counted before multiplied: a count the body cannot hold must not overflow the sum that checks it.
                    guard walls >= 0, borders >= 0, walls <= raw.count / Self.planeBytes, borders <= raw.count / Self.borderBytes,
                          raw.count >= at + Self.cellsHeaderBytes + walls * Self.planeBytes + borders * Self.borderBytes else { break }
                    let first = at + Self.cellsHeaderBytes
                    planes = (0..<walls).compactMap { (i: Int) -> RayPlane? in
                        let w = first + i * Self.planeBytes, sphere = u32(w)
                        let normal = SIMD3<Float>(f32(w + 4), f32(w + 8), f32(w + 12)), off = f32(w + 16), film = f32(w + 20)
                        // A wall of no sphere, or one that is not a plane, is left out: its bubble is drawn whole there.
                        guard sphere >= 0, sphere < n, normal.x.isFinite, normal.y.isFinite, normal.z.isFinite, off.isFinite, film.isFinite,
                              abs(simd_length(normal) - 1) < 1e-3 else { return nil }
                        // The page writes the two sides of a wall one after the other, so the twin's bubble is the
                        // one this side faces. Read from the bytes and not from `planes`, where a side left out
                        // would shift every pair after it.
                        let twin = i ^ 1, faces = twin < walls ? u32(first + twin * Self.planeBytes) : -1
                        return RayPlane(sphere: sphere, normal: normal, off: off, film: max(0, film), toward: faces < n ? faces : -1)
                    }
                    borderCount = borders
                    let corners = first + walls * Self.planeBytes
                    self.borders = (0..<borders).compactMap { (b: Int) -> RayBorder? in
                        let w = corners + b * Self.borderBytes, i = u32(w), j = u32(w + 4), k = u32(w + 8)
                        let point = SIMD3<Float>(f32(w + 12), f32(w + 16), f32(w + 20)), axis = SIMD3<Float>(f32(w + 24), f32(w + 28), f32(w + 32)), r = f32(w + 36)
                        // A border of a bubble that is not there, of the same one twice, or of no size is left
                        // out: its walls then meet in a sharp line, as they did before the borders were drawn.
                        guard i >= 0, j >= 0, k >= 0, i < n, j < n, k < n, i != j, j != k, i != k, r.isFinite, r > 0,
                              point.x.isFinite, point.y.isFinite, point.z.isFinite, abs(simd_length(axis) - 1) < 1e-3 else { return nil }
                        return RayBorder(cells: (i, j, k), at: point, axis: axis, r: r)
                    }
                    at = corners + borders * Self.borderBytes
                } else { break }
            }
        }
        if !ok { return nil }
    }

    /// The camera's height above the glass, and its pupil's radius, in metres (see the head of this file).
    public static let eyeHeight: Float = 1.0, pupil: Float = 0.002
    static let lampDepth: Float = 0.12

    /// The oil's underside in metres above the glass, on the oil's own grid: the liquid's top at the nearest of
    /// the top's cells, less the oil's thickness, and never under the glass (a drop as thick as the liquid rests on it).
    static func underside(of thickness: [Float], side: Int, top: (side: Int, data: [Float])) -> [Float] {
        var under = [Float](repeating: 0, count: side * side)
        // The top's cell over each of the oil's columns (and, the grids being square, its rows).
        let over = (0..<side).map { (i: Int) -> Int in min(top.side - 1, Int((Double(i) + 0.5) / Double(side) * Double(top.side))) }
        for j in 0..<side {
            for i in 0..<side {
                let t = max(0, top.data[over[j] * top.side + over[i]])
                under[j * side + i] = t - min(max(0, thickness[j * side + i]), t)
            }
        }
        return under
    }

    /// The scene for a picture `aspect` wide for its height.
    public func scene(aspect: Float) -> RayScene {
        var s = RayScene()
        s.plate = SIMD2(dish, dish)
        // Air, and water carrying the dye at the strength the page chose (src/lib/rays.ts, `raysDyeStrength`).
        let air = SIMD3<Float>(1, 0, 0), water = SIMD3<Float>(1.324, 3046, dyeStrength)
        let top: (side: Int, data: [Float]) = heights ?? (1, [depth])
        if let o = oil {
            s.media = [air, SIMD3(o.a, o.b, 0), water]
            s.layers = [(top.data, top.side, 0, 1), (Self.underside(of: o.thickness, side: o.side, top: top), o.side, 1, 2)]
        } else {
            s.media = [air, water]
            s.layers = [(top.data, top.side, 0, 1)]
        }
        s.dye = (dye.data, dye.side)
        s.spheres = spheres
        s.planes = planes
        s.borders = borders
        let H = Self.eyeHeight, a = Self.pupil
        // The plate's +v up the picture: scripts/rayscene.mjs measured it, framing the plate shader's own close-up
        // on the bubbles' pupils both ways up, and the lab's answer was "y up" (scene.json's up [0, 1, 0]). Turned
        // with the plate (52-13l): the picture's up is the plate's direction R(-turn) (0, 1) = (sin, cos) of the turn.
        let k = view.height, mid = (view.centre - 0.5) * dish, t = view.turned
        s.eye = SIMD3(mid.x, mid.y, H); s.target = SIMD3(mid.x, mid.y, depth); s.up = SIMD3(sin(t), cos(t), 0)
        s.fovY = 2 * atan(k * dish / 2 / (H - depth)); s.aperture = a; s.focus = H - depth
        s.lightBlur = 0.004
        s.lights = Self.lights(lamp, halfDiagonal: simd_length(SIMD2(k * dish / 2 * aspect, k * dish / 2)), scale: k, at: mid)
        return s
    }

    /// The lamps for a view whose half diagonal is `c` metres, `scale` of the dish high, its middle `at` (metres
    /// from the dish's centre): the whole-dish arrangement scaled by `scale` about the view's middle (head of the file).
    public static func lights(_ lamp: Lamp, halfDiagonal c: Float, scale: Float = 1, at mid: SIMD2<Float> = .zero) -> [RayLight] {
        let H = eyeHeight, a = pupil, D = lampDepth * scale
        let cone = c + D * (c + a) / H                   // every ray the lens takes through the view, at the lamp's depth
        let zOver = 0.4 * H * scale, over = 1.15 * (c + (c + a) * zOver / H)   // past the ring's mirror image in the liquid too (head of the file)
        let up = SIMD3<Float>(0, 0, 1)
        func ring(_ z: Float, _ rIn: Float, _ rOut: Float, _ rgb: SIMD3<Float>) -> RayLight { RayLight(pos: SIMD3(mid.x, mid.y, z), kind: 1, axis: up, rIn: rIn, radiance: rgb, rOut: rOut) }
        switch lamp {
        case .bright:
            return [RayLight(pos: SIMD3(mid.x, mid.y, -D), kind: 0, axis: up, rIn: 0, radiance: SIMD3(1, 1, 1), rOut: 1.1 * cone),
                    ring(zOver, over, over * 1.43, SIMD3(5, 5, 5))]
        case .dark:
            return [ring(-D, 1.35 * cone, 1.35 * cone * 2.2, SIMD3(6, 6, 6)), ring(zOver, over, over * 1.43, SIMD3(5, 5, 5))]
        case .gels:
            // Azure under the dish, rose over it: the owner's foam film's two colours (scripts/rayscene.mjs).
            return [ring(-D, 1.35 * cone, 1.35 * cone * 2.2, SIMD3(1.5, 3.6, 6)), ring(zOver, over, over * 1.43, SIMD3(6, 2.1, 3.3))]
        }
    }

    /// How the finish takes the light (PLAN 52-13q). Bright field is metered: the lamp under the dish is 1, and
    /// rayTone divides by what clear liquid passes, so the lamp seen through it is the lamp's white, as the
    /// plate's Lamp Ground draws it. Dark field has no lamp in view to meter: its ring is 6 and what reaches the
    /// lens is the share a rim bends, so about a fifth (the close-up's 0.17 to 0.2), until 52-13t meters it.
    public var finish: RayFinish {
        lamp == .bright ? RayFinish(exposure: 1, knee: knee, dimmer: dimmer, meter: true)
                        : RayFinish(exposure: 0.2, knee: knee, dimmer: dimmer, meter: false)
    }

    /// The denoiser's motion for a traced picture `w` by `h`: for each pixel, where what it shows was last
    /// frame, in pixels, previous minus now (MetalFX's sense, scaled by 1). The liquid's travel, and the camera's
    /// own move when `previous` (the last fields' view) framed the plate elsewhere (52-13l): a bubble rides the
    /// liquid it sits in, and the plate under a camera that panned, zoomed or turned was where the last view put it.
    /// With no liquid motion and no previous view there is nothing to say: nil.
    public func motionPixels(width w: Int, height h: Int, previous: RayView? = nil) -> [Float]? {
        let m = motion.flatMap { $0.side > 0 ? $0 : nil }, was = previous ?? view
        guard m != nil || was != view else { return nil }
        let aspect = Float(w) / Float(h), n = m?.side ?? 0
        var out = [Float](repeating: 0, count: w * h * 2)
        for y in 0..<h {
            for x in 0..<w {
                // The pixel in picture heights from the middle, +y up (the picture's top row is +v when unturned).
                let o = SIMD2(((Float(x) + 0.5) / Float(w) - 0.5) * aspect, 0.5 - (Float(y) + 0.5) / Float(h))
                var p = view.plate(o)
                if let m, p.x >= 0, p.x < 1, p.y >= 0, p.y < 1 {
                    let i = (min(n - 1, Int(p.y * Float(n))) * n + min(n - 1, Int(p.x * Float(n)))) * 2
                    p -= SIMD2(m.data[i], m.data[i + 1])   // where the liquid here was, on the plate
                } else if was == view { continue }
                // Where that place was in the last picture, in heights; then previous minus now in pixels (+x right, +y down the rows).
                let q = was.picture(p) - o
                out[(y * w + x) * 2] = q.x * Float(h)
                out[(y * w + x) * 2 + 1] = -q.y * Float(h)
            }
        }
        return out
    }
}
#endif
