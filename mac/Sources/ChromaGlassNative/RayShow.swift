#if canImport(AppKit)
import Foundation
import Metal
import ChromaGlassRay

/// The projector drawn by rays (PLAN 52-13d): the ray tracer (ChromaGlassRay) drawing the
/// Metal projector's wall from the page's fields, in place of the page's own picture.
///
/// What was asked (the owner, 2026-11-29: "Ray traced bubbles are looking a little
/// better. Let's push it out"), read as an opt-in: Rays above Off in the show's
/// settings, in this app, on a Mac whose GPU traces rays (Apple silicon from the M3),
/// with the projector drawn by Metal open. Then the page stops sending its frames to
/// that wall and sends the solver's state instead (src/engine/frame/rays.ts), and this
/// draws each body of fields as a picture and puts it on the wall.
///
/// One frame of fields, one picture, on this side's own queue: read (RayFields), laid
/// out and lit (RayFields.scene), the motion handed to the denoiser, traced, finished
/// to bytes on the GPU (RayRenderer.tone) and pushed to the wall like a page frame. The
/// frame door answers the page only when this returns, so the page sends the next body
/// when this one is on the wall, and a tier slower than the show runs at its own rate
/// with nothing queued behind it.
///
/// Why the picture goes to the wall as bytes and not as the texture it is. The wall
/// (native/metal, `CGMetalWall`) takes a frame as BGRA rows into its own IOSurfaces and
/// presents them, letterboxed and enlarged by MetalFX, on the projector screen's
/// display link; it is what the page's frames already go through, measured by that
/// thread, and its pacing is the part not to fork. A copy of 1280 x 720 out of shared
/// memory is a millisecond; a second path into the wall for a texture is 52-13m.
@available(macOS 14.0, *)
final class RayShow {
    static let route = "fields"
    let queue = DispatchQueue(label: "art.chromaglass.rays", qos: .userInteractive)
    let tier: RayTier
    private let renderer: RayRenderer
    private weak var projector: MetalProjector?
    private let out: MTLBuffer
    private let row: Int
    private var stats = Stats() // on `queue`
    private var history = false // on `queue`: a frame drawn, so the denoiser has a past
    private var lastView: RayView? = nil // on `queue`: what the last fields framed (52-13l), for the camera's own motion

    private struct Stats {
        var received = 0, bad = 0, drawn = 0, refused = 0
        var traceMs = 0.0, finishMs = 0.0, toneMs = 0.0, latencyMs = 0.0
        var spheres = 0, lamp = ""
    }

    /// Throws, in words the page can show, when this Mac cannot (no ray tracing, a shader that will not build).
    init(projector: MetalProjector, tier: RayTier) throws {
        guard let device = MTLCreateSystemDefaultDevice() else { throw RayError.unsupported("this Mac has no Metal device") }
        guard device.supportsRaytracing else { throw RayError.unsupported("this Mac's GPU does not trace rays (Apple silicon from the M3 does)") }
        // The wall's own stage: the size the page's frames come at, so the wall's letterbox and MetalFX see what they always see.
        renderer = try RayRenderer(device: device, tier: tier, width: projector.stage.width, height: projector.stage.height)
        row = (projector.stage.width * 4 + 255) / 256 * 256
        guard let buffer = device.makeBuffer(length: row * projector.stage.height, options: .storageModeShared) else { throw RayError.unsupported("no memory for the picture") }
        out = buffer
        self.tier = tier
        self.projector = projector
    }

    /// One body of fields, onto the wall (on `queue`, from FrameDoor).
    func take(_ data: Data) {
        let arrived = Date().timeIntervalSince1970 * 1000
        stats.received += 1
        guard let fields = RayFields(data), let projector else { stats.bad += 1; return }
        renderer.load(fields.scene(aspect: Float(renderer.width) / Float(renderer.height)))
        // A cut of the plate's camera (a whip to a new subject, a look's new framing) is a new picture, not a move.
        let cut = lastView.map { fields.view.cut(from: $0) } ?? false
        if let m = fields.motionPixels(width: renderer.tracedWidth, height: renderer.tracedHeight, previous: cut ? nil : lastView) { renderer.setMotion(m) }
        lastView = fields.view
        // History is let go when the scene's count of spheres changes by a lot (a look changed, the plate was cleared),
        // or the plate's camera cut: the denoiser's past is then a different picture, and keeping it is a ghost.
        let reset = !history || cut || abs(fields.spheres.count - stats.spheres) > max(8, stats.spheres / 4)
        let picture = renderer.draw(reset: reset)
        history = true
        stats.toneMs += renderer.tone(picture, finish: fields.finish, into: out, bytesPerRow: row)
        stats.traceMs += renderer.ms["trace"] ?? 0
        stats.finishMs += renderer.ms["finish"] ?? 0
        stats.spheres = fields.spheres.count
        stats.lamp = "\(fields.lamp)"
        if fields.sentMs > 0 { stats.latencyMs += arrived - fields.sentMs }
        if projector.push(out.contents(), width: renderer.width, height: renderer.height, bytesPerRow: row) == 0 { stats.refused += 1 }
        else { stats.drawn += 1 }
    }

    /// Drawing stops: a body being drawn finishes first.
    func close() { queue.sync {} }

    /// The counts and mean milliseconds since the last reset, for the bridge's state and a check.
    func state(reset: Bool) -> [String: Any] {
        queue.sync {
            let s = stats, n = Double(max(1, s.drawn + s.refused))
            if reset { stats = Stats(); stats.spheres = s.spheres }
            return ["tier": tier.name, "received": s.received, "bad": s.bad, "drawn": s.drawn, "refused": s.refused,
                    "spheres": s.spheres, "lamp": s.lamp, "denoiser": renderer.denoising,
                    "traced": "\(renderer.tracedWidth)x\(renderer.tracedHeight)", "shown": "\(renderer.width)x\(renderer.height)",
                    "traceMsMean": s.traceMs / n, "finishMsMean": s.finishMs / n, "toneMsMean": s.toneMs / n, "latencyMsMean": s.latencyMs / n]
        }
    }
}
#endif
