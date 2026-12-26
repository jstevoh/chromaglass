#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import ChromaGlassRay
import WebKit

/// The projector drawn by Metal, as the show window keeps it (PLAN 13-native-1b, 1h; moved out of
/// ShowWindow.swift as it stood, 13-native-1h-11): the page's `metal-projector` messages, the wall's
/// window opened and closed, the rays on it, the word the page is told when any of it changes, and the
/// hand-back when the Metal plate ends. What it keeps between calls is declared with the class, since an
/// extension cannot hold stored properties, and is no longer `private` there for this file's sake.
extension ShowWindow {
    // MARK: The projector drawn by Metal (MetalProjector.swift)

    /// `op`: `state` (is it here, chosen, open), `open`, `close`, `stats` (`reset` to zero them), `choose` (`on`),
    /// `standby` (`on`: the card over the wall, WallCard.swift) and `look` (what the wall last drew, in numbers, for the check; not in the bridge).
    func metalProjector(_ op: String, _ body: [String: Any]?) -> [String: Any] {
        guard #available(macOS 14.0, *) else { return ["available": false, "chosen": false, "open": false] }
        let up = metal as? MetalProjector
        switch op {
        case "open":
            if let up { return metalState(up) }
            guard MetalProjector.supported, let made = MetalProjector(projectors: projectors, site: launch.config.dist) else { return metalState(nil) }
            // This window hears it close (`windowWillClose`) and leave full screen, as it
            // does for every projector on the list.
            made.window.delegate = self
            made.closed = { [weak self, weak made] in
                guard let self, let made, self.metal === made else { return }
                self.frames.unroute(MetalProjector.route)
                self.plateToWall?(nil)
                self.stopRays()
                self.metal = nil
                self.sayMetal()
            }
            // A page whose window is in the Dock stops drawing, so the wall asks it (54n-11g).
            made.askPage(web)
            frames.route(MetalProjector.route, on: made.queue) { [weak made] data in made?.take(data) }
            // The page hears a projector that changed size under the wall (MetalProjector.stage).
            made.stageChanged = { [weak self] in self?.sayMetal() }
            plateToWall?(made)
            metal = made
            return metalState(made)
        case "close":
            closeMetal()
            return metalState(nil)
        case "stats":
            return ["state": metalState(up), "projector": up?.state(reset: (body?["reset"] as? Bool) ?? false) ?? NSNull(), "door": frames.state()]
        case "choose":
            metalChoice?.set((body?["on"] as? Bool) ?? false)
            return metalState(up)
        case "standby":
            up?.card.set((body?["on"] as? Bool) ?? false)
            return metalState(up)
        case "look":
            return ["look": up?.look() ?? NSNull()]
        case "rays":
            raysAsked = ((body?["tier"] as? String) ?? "off", (body?["lamp"] as? String) ?? "dark")
            if let up { setRays(on: up) }
            return metalState(up)
        case "rays-stats":
            return ["rays": (rays as? RayShow)?.state(reset: (body?["reset"] as? Bool) ?? false) ?? NSNull()]
        default:
            return metalState(up)
        }
    }

    @available(macOS 14.0, *)
    private func metalState(_ up: MetalProjector?) -> [String: Any] {
        // `byPlate` with no projector open is "the plate can feed one"; an open one's own
        // word (`info`) then says whether it does (src/lib/wallKind.ts).
        var out: [String: Any] = ["available": MetalProjector.supported, "chosen": metalChoice?.chosen ?? false, "open": up != nil, "byPlate": plateFeeds?() ?? false]
        if let up { out.merge(up.info()) { _, theirs in theirs } }
        var r: [String: Any] = ["tier": raysAsked.tier, "lamp": raysAsked.lamp, "drawing": rays != nil]
        if let raysReason { r["reason"] = raysReason }
        out["rays"] = r
        return out
    }

    /// The rays as the page last asked, on the projector that is open: started, changed to another tier,
    /// or stopped (Off, or a tier this library does not have), and the wall told whose frames it shows.
    @available(macOS 14.0, *)
    private func setRays(on up: MetalProjector) {
        let want = RayTier.named(raysAsked.tier)
        if let show = rays as? RayShow, show.tier.name == want?.name { return }
        if raysBuilding != nil, raysBuilding == want?.name { return }
        stopRays()
        raysReason = nil
        guard let want else { raysBuilding = nil; return }
        // Built off the main thread: the renderer compiles its shaders from text, which would stall the
        // window and the bridge for as long. The page hears the outcome through `sayMetal`.
        raysBuilding = want.name
        DispatchQueue.global(qos: .userInitiated).async { [weak self, weak up] in
            guard let up else { return }
            let made: Result<RayShow, Error> = Result { try RayShow(projector: up, tier: want) }
            DispatchQueue.main.async {
                guard let self, self.raysBuilding == want.name else { return }
                self.raysBuilding = nil
                // Asked for something else meanwhile, or the wall went: this one is not wanted.
                guard self.raysAsked.tier == want.name, (self.metal as? MetalProjector) === up else { return }
                switch made {
                case .success(let show):
                    self.frames.route(RayShow.route, on: show.queue) { [weak show] data in show?.take(data) }
                    self.rays = show
                    up.raysDraw(true)
                case .failure(RayError.unsupported(let why)):
                    self.raysReason = why
                case .failure(let error):
                    self.raysReason = "the ray tracer did not start: \(error)"
                }
                self.sayMetal()
            }
        }
    }

    private func stopRays() {
        raysBuilding = nil
        guard #available(macOS 14.0, *), let show = rays as? RayShow else { return }
        frames.unroute(RayShow.route)
        show.close()
        rays = nil
        (metal as? MetalProjector)?.raysDraw(false)
    }

    func closeMetal() {
        guard #available(macOS 14.0, *), let up = metal as? MetalProjector else { return }
        up.close() // its `closed` takes the route away and tells the page
    }

    /// The page told what changed: the choice, or the window (closed by hand, or by the app).
    private func sayMetal() {
        guard #available(macOS 14.0, *) else { return }
        let script = Bridge.emit(channel: "metal-projector", payload: metalState(metal as? MetalProjector))
        web.evaluateJavaScript(script, completionHandler: nil)
    }

    func metalChoiceChanged(_ on: Bool) { sayMetal() }

    /// The Metal plate ended and the page has the plate again (AppDelegate, 13-native-6b-14e):
    /// the open projector stops saying the plate feeds it, and the page, told, closes it and
    /// opens the wall the menu chose (a wall is given its feed when it opens: 13-native-1h).
    func plateLeftWall() {
        plateFeeds = nil
        plateToWall = nil
        guard #available(macOS 14.0, *) else { return }
        (metal as? MetalProjector)?.plateLeft()
        sayMetal()
    }
}
#endif
