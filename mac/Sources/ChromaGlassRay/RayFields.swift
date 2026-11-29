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
// metre they are under 8. Following the plate's own framing (its zoom and the macro
// close-up) is 52-13l.
//
// The lamps, from that geometry rather than numbers copied from the close-up. A lamp
// under the dish fills the lens in bright field when it covers every ray the lens can
// take through the view's corners, which at the lamp's depth D is a disc of radius
// c + D (c + a) / H for the view's half diagonal c, the pupil's radius a and the
// camera's height H: a level dish does not turn a ray. Dark field is the same lamp
// moved out to a ring wholly past that disc (from 1.35 of it, the margin the close-up
// scenes measured, to 2.2 times that), so level liquid is black and only light a
// surface or a bubble bends can reach the lens. Over the dish a ring for the domes to
// mirror, at 0.4 H and just outside the cone the camera sees there, so it never hides
// the dish: it shows in a dome whose normal is 14 to 20 degrees off upright, as the
// close-up's did.
#if canImport(Metal) && canImport(MetalFX)
import Foundation
import simd

public struct RayFields {
    public static let headerBytes = 64
    public static let magic: UInt32 = 0x3152_4743 // "CGR1"
    public enum Lamp: Int { case bright = 0, dark = 1, gels = 2 }

    public var frame: UInt32 = 0
    public var lamp: Lamp = .dark
    public var dish: Float = 0.2, depth: Float = 0.002, dyeStrength: Float = 1
    public var heights: (side: Int, data: [Float])? = nil
    public var dye: (side: Int, data: [Float]) = (1, [0, 0, 0, 0])
    public var motion: (side: Int, data: [Float])? = nil
    public var spheres: [RaySphere] = []
    public var sentMs: Double = 0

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
            spheres = (0..<n).map { i in
                RaySphere(center: SIMD3(s[i * 8], s[i * 8 + 1], s[i * 8 + 2]), radius: max(0, s[i * 8 + 3]),
                          filmTop: s[i * 8 + 4], filmWaterline: s[i * 8 + 5], filmIor: s[i * 8 + 6], inside: Int(min(3, max(0, s[i * 8 + 7]))))
            }
        }
        if !ok { return nil }
    }

    /// The camera's height above the glass, and its pupil's radius, in metres (see the head of this file).
    public static let eyeHeight: Float = 1.0, pupil: Float = 0.002
    static let lampDepth: Float = 0.12

    /// The scene for a picture `aspect` wide for its height.
    public func scene(aspect: Float) -> RayScene {
        var s = RayScene()
        s.plate = SIMD2(dish, dish)
        // Air, and water carrying the dye at the strength the page chose (src/lib/rays.ts, `raysDyeStrength`).
        s.media = [SIMD3(1, 0, 0), SIMD3(1.324, 3046, dyeStrength)]
        if let h = heights { s.layers = [(h.data, h.side, 0, 1)] } else { s.layers = [([depth], 1, 0, 1)] }
        s.dye = (dye.data, dye.side)
        s.spheres = spheres
        let H = Self.eyeHeight, a = Self.pupil
        // The plate's +v up the picture: scripts/rayscene.mjs measured it, framing the plate shader's own close-up
        // on the bubbles' pupils both ways up, and the lab's answer was "y up" (scene.json's up [0, 1, 0]).
        s.eye = SIMD3(0, 0, H); s.target = SIMD3(0, 0, depth); s.up = SIMD3(0, 1, 0)
        s.fovY = 2 * atan(dish / 2 / (H - depth)); s.aperture = a; s.focus = H - depth
        s.lightBlur = 0.004
        s.lights = Self.lights(lamp, halfDiagonal: simd_length(SIMD2(dish / 2 * aspect, dish / 2)))
        return s
    }

    public static func lights(_ lamp: Lamp, halfDiagonal c: Float) -> [RayLight] {
        let H = eyeHeight, a = pupil, D = lampDepth
        let cone = c + D * (c + a) / H                   // every ray the lens takes through the view, at the lamp's depth
        let zOver = 0.4 * H, over = 1.15 * (c * (H - zOver) / H + a * zOver / H)
        let up = SIMD3<Float>(0, 0, 1)
        func ring(_ z: Float, _ rIn: Float, _ rOut: Float, _ rgb: SIMD3<Float>) -> RayLight { RayLight(pos: SIMD3(0, 0, z), kind: 1, axis: up, rIn: rIn, radiance: rgb, rOut: rOut) }
        switch lamp {
        case .bright:
            return [RayLight(pos: SIMD3(0, 0, -D), kind: 0, axis: up, rIn: 0, radiance: SIMD3(1, 1, 1), rOut: 1.1 * cone),
                    ring(zOver, over, over * 1.43, SIMD3(5, 5, 5))]
        case .dark:
            return [ring(-D, 1.35 * cone, 1.35 * cone * 2.2, SIMD3(6, 6, 6)), ring(zOver, over, over * 1.43, SIMD3(5, 5, 5))]
        case .gels:
            // Azure under the dish, rose over it: the owner's foam film's two colours (scripts/rayscene.mjs).
            return [ring(-D, 1.35 * cone, 1.35 * cone * 2.2, SIMD3(1.5, 3.6, 6)), ring(zOver, over, over * 1.43, SIMD3(6, 2.1, 3.3))]
        }
    }

    /// How bright the finish takes the light: the lamp's own white in bright field, and in dark field the
    /// lamp's ring is 6 and what reaches the lens is the share a rim bends, so about a fifth (the close-up's 0.17 to 0.2).
    public var exposure: Float { lamp == .bright ? 0.9 : 0.2 }

    /// The denoiser's motion for a traced picture `w` by `h`: for each pixel, where what it shows was last
    /// frame, in pixels, previous minus now (MetalFX's sense, scaled by 1). The liquid's own travel only:
    /// the camera stands still, and a bubble rides the liquid it sits in.
    public func motionPixels(width w: Int, height h: Int) -> [Float]? {
        guard let m = motion, m.side > 0 else { return nil }
        let aspect = Float(w) / Float(h), n = m.side
        var out = [Float](repeating: 0, count: w * h * 2)
        for y in 0..<h {
            let v = 1 - (Float(y) + 0.5) / Float(h) // the picture's top row is the dish's far +y edge (up = +y)
            for x in 0..<w {
                let u = ((Float(x) + 0.5) / Float(w) - 0.5) * aspect + 0.5
                guard u >= 0, u < 1, v >= 0, v < 1 else { continue }
                let i = (min(n - 1, Int(v * Float(n))) * n + min(n - 1, Int(u * Float(n)))) * 2
                // Moved +du in u since the last frame: it was du to the left, which is du / aspect of the width.
                out[(y * w + x) * 2] = -m.data[i] / aspect * Float(w)
                // Moved +dv in v (up the picture): it was lower, which is down the rows.
                out[(y * w + x) * 2 + 1] = m.data[i + 1] * Float(h)
            }
        }
        return out
    }
}
#endif
