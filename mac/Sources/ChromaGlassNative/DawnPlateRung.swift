import AppKit
import ChromaGlassShellCore

/// The plate's surfaces follow a lowered rung while a projector wall is fed (PLAN
/// 13-native-1h-2d). The rule, and why it is this one, is the core's (PlateRung.swift); here
/// is only where it is asked, and on which thread. The rung is told of frames where frames
/// arrive, on `frames`, and the surfaces are made on the main thread, by the one function
/// that fits them to anything (`fitToPlace`), so a rung is one more reason to call that and
/// not another way to make a set.
extension DawnPlate {
    /// The pixels to make the surfaces at for a stage or a box of `px`: a held rung's, or
    /// `px` itself. On the main thread.
    func atRung(_ px: (width: Int, height: Int)) -> (width: Int, height: Int) {
        frames.sync { rung.size } ?? px
    }

    /// The canvas a frame was drawn from, or could not be drawn from, as the helper says it
    /// with the frame (on `frames`). A frame kept for any other reason (no engine, a lost
    /// device) says nothing about a rung.
    func tookRung(_ m: [String: Any]) {
        guard let c = m["canvas"] as? [Int], c.count == 2 else { return }
        let refit = m["outgrew"] as? Bool == true ? rung.outgrew(c[0], c[1]) : m["kept"] as? Bool != true && rung.drew(c[0], c[1])
        if refit { DispatchQueue.main.async { [weak self] in self?.fitToPlace() } }
    }

    /// The pixels a take is made at: the surfaces' own, or the whole stage's while a rung is
    /// held. A take outlives a rung, and one begun during a hard moment would otherwise film
    /// the rest of the show at half the wall's size. Nil with no surfaces. On the main thread.
    func takeSize() -> (width: Int, height: Int)? {
        guard let first = surfaces.first else { return nil }
        if let stage, frames.sync(execute: { rung.size }) != nil { return stage }
        return (IOSurfaceGetWidth(first), IOSurfaceGetHeight(first))
    }
}
