#if canImport(AppKit) && DEBUG
import AppKit
import ChromaGlassShellCore
import IOSurface

/// The show's window dragged by its corner, for `npm run macshell -- --windowed`
/// (scripts/macshell-windowed.mjs; PLAN 13-native-6b-27c and 54n-11g). Answered only by a
/// debug build opened with `--check-eval`, through `checkWindows`.
///
/// Why the drag is made here and not from the page: a page cannot resize the window it is
/// in, and a hand on a corner cannot be asked for by a check. What a hand does to the plate
/// is a new window frame on nearly every refresh for a second or more, each of which the
/// web view lays out, the page posts as a new box, and the app answers with new surfaces.
/// So the window is given a new frame sixty times a second and everything after that is
/// the app's own path, from WebKit's layout to the helper's answer. The one thing a hand
/// has and this has not is AppKit's live-resize tracking loop. The timer below is on the
/// common modes and the plate's own work comes to the main queue, which that loop serves,
/// so neither depends on the mode the run loop is in.
extension ShowWindow {
    func checkWindowed(_ name: String, _ body: Any?, reply: @escaping (Any?, String?) -> Void) -> Bool {
        let said = body as? [String: Any] ?? [:]
        switch name {
        case "check-plate-size":
            reply(plateSize(), nil)
        case "check-drag":
            // In by `by` points a side over the first two thirds, a third of it back out by
            // the end: a hand that overshoots and comes back, ending at a size that is
            // neither the one it left nor the smallest, so a plate left at either is wrong.
            let seconds = said["seconds"] as? Double ?? 3
            let by = said["by"] as? Double ?? 240
            let from = window.frame
            let began = CACurrentMediaTime()
            var steps = 0
            let timer = Timer(timeInterval: 1.0 / 60, repeats: true) { [weak self] timer in
                guard let self else { timer.invalidate(); return }
                let t = min(1, (CACurrentMediaTime() - began) / seconds)
                let in_ = t < 2.0 / 3 ? t * 1.5 : 1 - (t - 2.0 / 3)
                let d = CGFloat((by * in_).rounded())
                // The top-left corner stays put, as it does under a drag of the bottom-right.
                self.window.setFrame(NSRect(x: from.minX, y: from.minY + d, width: from.width - d, height: from.height - d), display: true)
                steps += 1
                guard t >= 1 else { return }
                timer.invalidate()
                let to = self.window.frame
                reply(["steps": steps, "seconds": CACurrentMediaTime() - began,
                       "from": [from.width, from.height], "to": [to.width, to.height]], nil)
            }
            RunLoop.main.add(timer, forMode: .common)
        default:
            return false
        }
        return true
    }

    /// What the window and the plate under it say of their size: the canvas's box in
    /// pixels beside the surfaces the plate draws into, the resizes answered since the app
    /// began and every line the plate counts as an error. `minimised` and `seen` are
    /// macOS's own words on the window.
    private func plateSize() -> [String: Any] {
        var out: [String: Any] = ["minimised": window.isMiniaturized, "seen": window.occlusionState.contains(.visible)]
        guard #available(macOS 14.0, *), let plate = (NSApp.delegate as? AppDelegate)?.dawnPlate as? DawnPlate else { return out }
        out["resizes"] = plate.resizes
        out["errors"] = plate.errors
        // The canvas boxes the page posted: more of these than resizes is a drag in which
        // some box had to wait its turn, which is what the rule under test is for.
        out["boxes"] = plate.fromPageCounts["rect"] ?? 0
        if let p = plate.place {
            let px = p.pixels(scale: plate.pageDpr)
            out["box"] = [px.width, px.height]
        }
        if let s = plate.surfaces.first { out["surface"] = [IOSurfaceGetWidth(s), IOSurfaceGetHeight(s)] }
        return out
    }
}
#endif
