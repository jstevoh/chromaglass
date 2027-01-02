#if canImport(AppKit)
import AppKit
import CGMetalWall
import IOSurface
import ChromaGlassShellCore
import QuartzCore
import WebKit

/// The projector drawn by Metal (PLAN.md 13-native-1b): a window of the app's own with a
/// CAMetalLayer in it, and the Metal wall (native/metal, `CGMetalWall`) presenting the
/// show's frames on it, enlarged by MetalFX, on the projector screen's own display link.
///
/// Where the frames come from. The system's web engine draws the plate in its own GPU
/// process and hands no surface out of the page, so there is no way to share the frame.
/// The page copies it instead (src/lib/metalProjector.ts): the canvas it just drew is
/// copied on the GPU into a buffer the CPU can read, and when the read is ready the
/// bytes go through the app's own URL scheme (FrameDoor, route `projector`) to here,
/// where `pushPixels:` copies them into one of the wall's own IOSurfaces. One copy out
/// of the GPU, two through memory. That is the cost of the page drawing the plate, and
/// 13-native-6 (the plate outside the page) is what takes it away.
///
/// What that measured on the Air, 2026-11-28 (~/cg-scratch/native-projector/RESULTS.md),
/// and why this is a choice beside the web-view projector and not its replacement:
///
///  - With the show at 60 frames a second (256² grid), every frame arrived, the wall
///    showed 56 to 60 a second at 1280 x 720 enlarged to 1920 x 1080, and the show lost
///    nothing (60.0 frames a second, no late steps in 3661). The web engine's process
///    worked harder (36 to 46% of a core against 22% for the web-view projector), and the
///    main thread here spent under 0.01 ms a frame.
///  - With the show held up by its own GPU work (512², 26 frames a second), each read
///    waited ~205 ms behind the show's queue: 11 to 14 frames a second reached the wall,
///    270 ms late. The web-view projector is better there. So the page counts what it
///    sent against what it drew and says so when the wall falls behind.
///  - Draw to glass took 73 to 87 ms against an estimated 30 to 50 ms in a web view, ~55
///    of it the display link's own lead of three refreshes (PLAN 13.8d).
///
/// The size the page draws at for this wall is two thirds of the projector screen, so
/// MetalFX's spatial scaler has a third to make up, capped at 1920 x 1080 (`stageFor`):
/// a 4K projector gets 1920 x 1080 enlarged to 3840 x 2160, which is 8.3 MB a frame and
/// not 33. That is the wall the page feeds. The wall the Metal plate feeds reads nothing
/// back and is drawn at the projector's own pixels (`stage`, PLAN 13-native-1h-2).
///
/// A frame on the wire is a 32-byte header and the rows, little endian:
/// `u32 magic 'CGF1' · u32 frame · u32 width · u32 height · u32 bytesPerRow · u32 0 ·
/// f64 the page's send time (performance.timeOrigin + performance.now(), ms)`, then
/// `height` rows of `bytesPerRow` bytes of BGRA, each row padded to 256 bytes as
/// WebGPU's copyTextureToBuffer lays them out.
@available(macOS 14.0, *)
final class MetalProjector: NSObject {
    static let route = "projector"
    static let headerBytes = 32
    private static let magic: UInt32 = 0x3146_4743 // "CGF1"
    static let maxStage = (width: 1920, height: 1080)
    /// The rehearsal window's size in points, with no wall plugged in: 1920 x 1080 pixels
    /// on a Retina screen, so the page draws 1280 x 720, the size that was measured.
    static let rehearsal = NSSize(width: 960, height: 540)

    let window: NSWindow
    /*
     * The size the page is asked to draw at, in pixels: two thirds of the screen the window
     * covers when it covers one, of the window when it is a rehearsal window. Both this and
     * `fills` were fixed when the window opened, from the screen it opened on, until
     * 2026-12-24: a show plays on whatever projector the room has, and one that changes
     * its resolution mid-show (a switcher, a projector waking in another mode, a cable
     * moved to another wall) kept the first screen's stage and fill for the rest of the
     * night. Now both are read from the window as it is when asked, and `stageChanged`
     * tells the show window when the answer moved, so the page hears it (ShowWindow's
     * `sayMetal`) and draws at the new size. The wall's own two followers were already
     * live: its display link is made from the layer, so it ticks at the rate of the screen
     * the layer is on, and `WallView` keeps the drawable the size of the view's pixels.
     *
     * A wall fed by the plate (`feedFromPlate`, below) has a stage too, since PLAN
     * 13-native-1h-2, and it is the wall's every pixel, not two thirds of them inside
     * 1920 x 1080. The first reading of that wall on the show Mac (2026-12-24, a 4K
     * projector at 60 Hz) was lit and soft: with no stage the plate drew at the size of
     * its box in the laptop's window, 1326 x 684, and the wall enlarged it 2.9 times. The
     * two thirds and the cap above are the price of a frame read back through the page,
     * 8.3 MB against 33 at 4K; the plate's frames are surfaces handed over, with nothing
     * read back and nothing copied, so that price is not paid and the wall is given what
     * it can show (`PlateStage.wall`, in the core, with the known answers of `npm run
     * macshell -- --core`). The page passes the size on to the plate as it does for any
     * wall (`setStage`), and the plate's own rule draws at it (DawnPlate's `staged`).
     */
    var stage: (width: Int, height: Int) {
        let scale = window.backingScaleFactor > 0 ? window.backingScaleFactor : 2
        let shown = window.styleMask == [.borderless] ? ((window.screen ?? NSScreen.main)?.frame.size ?? window.frame.size) : window.contentLayoutRect.size
        if byPlate { return PlateStage.wall(width: Double(shown.width), height: Double(shown.height), scale: Double(scale)) }
        return MetalProjector.stageFor(CGSize(width: shown.width * scale, height: shown.height * scale))
    }
    /// Whether the window covers a wall now (a borderless projector, or macOS full screen on the show's screen).
    var fills: Bool { window.styleMask == [.borderless] || window.styleMask.contains(.fullScreen) }
    /// Told on the main thread when `stage` or `fills` is no longer what it last was.
    var stageChanged: (() -> Void)?
    private var told: (width: Int, height: Int, fills: Bool) = (0, 0, false)
    private var settle: DispatchWorkItem?
    /// The plate's own frames are put on this wall (PLAN 13-native-1h, `feedFromPlate`). Main thread.
    private(set) var byPlate = false
    /// The receiver's own queue: every frame is copied on it, never on the main thread.
    let queue = DispatchQueue(label: "art.chromaglass.metal-projector", qos: .userInteractive)
    /// Told on the main thread when the window goes, whoever closed it.
    var closed: (() -> Void)?

    /// The stand-by card over whatever this wall shows (PLAN 54r-0c-2). Main thread.
    let card: WallCard
    private let layer: CAMetalLayer
    private let wall: CGMetalWall
    /// Tells the wall its screen's rate again when the window or the screen's mode changes.
    private var rate: WallRate?
    private let projectors: Projectors
    private var stats = Stats() // on `queue`
    private var shut = false
    /// Asks the page for a frame when none comes, as while the show is in the Dock (54n-11g).
    /// Set once, before the first frame can arrive, and only stopped after that.
    private var asker: PageAsker?
    /// On `queue`: the ray tracer draws this wall, so the page's frames are not put on it.
    private var raysOwn = false

    private struct Stats {
        var received = 0, refused = 0, bad = 0, gaps = 0
        /// Page frames let go because the rays draw this wall (RayShow.swift, PLAN 52-13d).
        var yielded = 0
        /// The plate's surfaces put on the wall (`pushSurface`, PLAN 13-native-1h): no copy, so no `copyMs`.
        var surfaces = 0
        var lastFrame: UInt32 = 0
        var copyMs = 0.0, latencyMs = 0.0, latencyMax = 0.0
        var size = ""
        /// The size of the engine's own canvas on the frames the plate fed (13-native-1h-2), the
        /// last one and the smallest since the last reset, as "WxH". A surface's size is not
        /// what was drawn: the engine opens a large stage at a share of it and its governor
        /// climbs and falls from there (`STAGE_SHARES`, src/lib/platform.ts), and until
        /// the rung has been held a while the helper draws that canvas up over the whole
        /// surface (after it the surfaces take the rung's size and the wall's scaler enlarges
        /// them, 13-native-1h-2d). So a wall can be fed surfaces of its own 3840 x 2160
        /// holding a picture drawn at half that, and `size` would never say.
        var drawn = "", drawnLeast = ""
        var drawnLeastArea = 0
        /// Frames the plate could not draw because its canvas had climbed past the surfaces
        /// (13-native-1h-2d). A few at each climb; a count that goes on is a wall standing on
        /// its last picture while the larger surfaces never come.
        var outgrown = 0
    }

    /// What this Mac can do: Metal and a display link at least. MetalFX is the wall's to fall back from.
    static var supported: Bool {
        let can = CGMetalWallSupported()
        return (can["metal"] as? NSNumber)?.boolValue == true && (can["displayLink"] as? NSNumber)?.boolValue == true
    }

    /// Two thirds of `pixels` each way, inside `maxStage`, even on both sides.
    static func stageFor(_ pixels: CGSize) -> (width: Int, height: Int) {
        let w = max(2, pixels.width * 2 / 3), h = max(2, pixels.height * 2 / 3)
        let k = min(1, CGFloat(maxStage.width) / w, CGFloat(maxStage.height) / h)
        let even = { (x: CGFloat) in max(2, Int((x * k / 2).rounded()) * 2) }
        return (even(w), even(h))
    }

    /// The window is the projector list's (Projectors.swift, PLAN 13-native-2e), like the
    /// web-view projector's: it opens covering the wall `Screens.wall` picks, or as a
    /// rehearsal window with none, and from then on a pulled cable parks it, a wall
    /// plugged in takes it back up, and the show's window closing takes it down. This
    /// side only keeps the layer's drawable the size of what the window shows now
    /// (`WallView`); the wall letterboxes the frame into it.
    /// `site` is the page's own folder, for the stand-by card over the wall (WallCard.swift).
    init?(projectors: Projectors, site: URL) {
        self.projectors = projectors
        card = WallCard(site: site)
        let surface = CAMetalLayer()
        layer = surface
        let view = WallView(layer: surface, card: card, size: MetalProjector.rehearsal)
        let made = projectors.makeOnWall(content: view, size: MetalProjector.rehearsal)
        window = made
        let screen = made.screen ?? NSScreen.main
        view.fit()
        guard let wall = CGMetalWall(layer: surface, refreshRate: Double(screen?.maximumFramesPerSecond ?? 60), mode: .metalFX) else {
            projectors.close(made)
            return nil
        }
        self.wall = wall
        super.init()
        rate = WallRate(window: window, wall: wall)
        window.isOpaque = true
        window.hidesOnDeactivate = false
        let first = stage
        told = (first.width, first.height, fills)
        // Every layout and every change of screen or scale ends in the view's `fit`: the one
        // place that hears all the ways a wall can change under the window.
        view.fitted = { [weak self] in self?.follow() }
    }

    /// The window was laid out again, moved to another screen or its screen changed mode:
    /// say so when the stage or the fill is no longer what the page was last told. A
    /// rehearsal window dragged by its corner lays out on every step of the drag, and a
    /// page asked to draw at each of those sizes would remake its canvas dozens of times
    /// a second, so the word waits a quarter of a second for the layout to settle.
    func follow() {
        settle?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self, !self.shut else { return }
            let now = self.stage, covers = self.fills
            guard now.width != self.told.width || now.height != self.told.height || covers != self.told.fills else { return }
            self.told = (now.width, now.height, covers)
            self.stageChanged?()
        }
        settle = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25, execute: work)
    }

    func close() {
        guard !shut else { return }
        shut = true
        asker?.stop()
        // A frame being copied on the receiver's queue finishes before the wall lets its
        // surfaces go: `pushPixels:` and `close` must not meet (one thread at a time).
        queue.sync {}
        wall.close()
        card.close()
        // The list's own close: a window in macOS's full screen must leave it before it
        // will close (measured with 13-native-2b). The show window hears it close and
        // calls `wentAway`.
        projectors.close(window)
    }

    /// The window has closed, by the page, the app or a hand on its close button
    /// (ShowWindow's `windowWillClose`, which also takes it off the projector list).
    func wentAway() {
        if !shut { shut = true; asker?.stop(); queue.sync {}; wall.close(); card.close() }
        closed?()
    }

    /// From here on this wall asks `web`, the page that feeds it, for a frame whenever it has
    /// gone without one (PageAsk). Called once, before the page's frames are routed here.
    func askPage(_ web: WKWebView) {
        asker = PageAsker(web: web, wall: window) { [weak self] in
            guard let self, !self.shut else { return false }
            return !self.byPlate
        }
    }

    // MARK: What the page is told, and what the check reads

    func info() -> [String: Any] {
        let at = stage
        return ["open": !shut, "width": at.width, "height": at.height, "fills": fills, "byPlate": byPlate, "standby": card.state(),
         "screenHz": window.screen?.maximumFramesPerSecond ?? 0,
         "output": [Int(layer.drawableSize.width), Int(layer.drawableSize.height)]]
    }

    /// The receiver's counts and the wall's, both reset when `reset`.
    func state(reset: Bool) -> [String: Any] {
        let mine: [String: Any] = queue.sync {
            let s = stats
            if reset { stats = Stats(); stats.lastFrame = s.lastFrame }
            let n = Double(max(1, s.received))
            return ["received": s.received, "refused": s.refused, "bad": s.bad, "gaps": s.gaps, "size": s.size, "yielded": s.yielded,
                    "drawn": s.drawn, "drawnLeast": s.drawnLeast, "outgrown": s.outgrown,
                    "surfaces": s.surfaces,
                    "copyMsMean": s.copyMs / n, "latencyMsMean": s.latencyMs / n, "latencyMsMax": s.latencyMax]
        }
        return ["receiver": mine, "wall": wall.stateAndReset(reset)]
    }

    /// What the wall last drew, in four numbers, for a check: its size, its brightest
    /// channel and the share of pixels lit (any channel above 8 of 255), from every
    /// 16th pixel. Nil on the first ask: the wall's snapshot is the frame drawn after
    /// it was asked for (CGMetalWall.h), so a check asks, waits a refresh, asks again.
    func look() -> [String: Any]? {
        // An 8-bit wall's snapshot is BGRA bytes; a wall fed by a half-float plate (an
        // extended layer, 6b-21, 13-native-1h) answers sixteen-bit floats, RGBA, still
        // gamma-encoded, where 1 is the screen's white. Both are read on the same 0 to 255
        // scale so one bar judges either wall; a value past white counts as 255.
        guard let shot = wall.snapshot(), let data = shot["data"] as? Data,
              let w = (shot["width"] as? NSNumber)?.intValue, let h = (shot["height"] as? NSNumber)?.intValue, w > 0, h > 0 else { return nil }
        let format = shot["format"] as? String ?? "bgra8"
        guard format == "bgra8" || format == "rgba16float" else { return nil }
        var brightest = 0, lit = 0, seen = 0
        data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            if format == "bgra8" {
                let px = raw.bindMemory(to: UInt8.self)
                var i = 0
                while i + 3 < px.count {
                    let hi = max(px[i], px[i + 1], px[i + 2])
                    brightest = max(brightest, Int(hi))
                    if hi > 8 { lit += 1 }
                    seen += 1
                    i += 64
                }
            } else {
                let px = raw.bindMemory(to: UInt16.self)
                var i = 0
                while i + 3 < px.count {
                    let hi = max(PlateWalls.half(px[i]), PlateWalls.half(px[i + 1]), PlateWalls.half(px[i + 2]))
                    let level = Int((min(1, max(0, hi)) * 255).rounded())
                    brightest = max(brightest, level)
                    if level > 8 { lit += 1 }
                    seen += 1
                    i += 64
                }
            }
        }
        return ["width": w, "height": h, "max": brightest, "lit": Double(lit) / Double(max(1, seen)), "format": format]
    }

    // MARK: A frame, onto the wall (on `queue`, from FrameDoor)

    /// The wall given to the rays (PLAN 52-13d) or given back to the page's frames.
    func raysDraw(_ on: Bool) { queue.async { self.raysOwn = on } }

    /*
     * The plate's own frames, onto this wall (PLAN 13-native-1h). Under "Plate Drawn by
     * Metal" the page draws nothing, so it has nothing to read back and post here, and the
     * projector stayed black (read on the show Mac, 2026-12-24); before that, with the
     * page's plate, what it posted was a copy capped at 1920 x 1080 and measured at
     * 1280 x 720 enlarged onto the wall, which the owner at the projector called grainy.
     * The plate's helper already draws into IOSurfaces at the canvas's own pixels, and a
     * surface can be on two walls at once: `feedFromPlate` makes this wall ready for them
     * and answers the two closures the plate needs, or nil when this Mac cannot draw the
     * plate's format here (the wall then stays the page's to feed, as before).
     *
     * A half-float plate (an XDR screen's headroom) needs the layer in extended range, and
     * that is set once, before the first frame, which is why the feed is chosen when the
     * window opens and not later: a wall that has shown the page's BGRA frames is closed
     * and opened again by the page rather than turned over in place (useCastSession's
     * subscription). On a projector with no headroom the values past white clip; whether
     * that reads as blown highlights is a reading owed on a real projector (the log's Found).
     *
     * The threads: the plate calls `push` and `busy` on its frames queue. `push` goes
     * through this receiver's queue as the rays' frames and the page's do, so it never
     * meets `close` (the wall has no guard of its own for a surface pushed after it
     * closed); this queue waits on nothing, so the plate's queue cannot be held by it for
     * longer than one copy of a page frame, and under the plate the page sends none.
     * `busy` is the wall's own locked read and needs no hop.
     */
    func feedFromPlate(format: String, gamut: String) -> PlateFeed? {
        guard !shut else { return nil }
        if format == "rgba16float" {
            guard wall.useExtendedRange(true) else { return nil }
            wall.useDisplayP3(gamut == "p3")
        }
        byPlate = true
        // The stage is the whole wall from here on (`stage`, above). The page reads it in
        // the answer to the open that made this call, so nothing is said here; the size
        // last told is brought level so the next layout does not say it a second time.
        let whole = stage
        told = (whole.width, whole.height, fills)
        return PlateFeed(
            push: { [weak self] surface in self?.pushSurface(surface) ?? 0 },
            busy: { [weak self] in Set(self?.wall.busy().map { $0.uint32Value } ?? []) },
            drew: { [weak self] width, height in self?.plateDrew(width, height) },
            outgrew: { [weak self] in self?.plateOutgrew() },
            clock: { [weak self] refresh in
                guard let self else { return }
                if let refresh { self.wall.onRefresh = { target, _ in refresh(target) } } else { self.wall.onRefresh = nil }
            },
            rate: { [weak self] in self?.wall.refreshRate ?? 0 })
    }

    /// A frame that never came (`Stats.outgrown`). On the plate's frames queue.
    private func plateOutgrew() {
        queue.sync { stats.outgrown += 1 }
    }

    /// The engine's canvas on the frame about to be pushed (`Stats.drawn`). On the plate's frames queue.
    private func plateDrew(_ width: Int, _ height: Int) {
        guard width > 0, height > 0 else { return }
        queue.sync {
            stats.drawn = "\(width)x\(height)"
            if stats.drawnLeastArea == 0 || width * height < stats.drawnLeastArea {
                stats.drawnLeastArea = width * height
                stats.drawnLeast = stats.drawn
            }
        }
    }

    /// The plate stopped feeding this wall (it ended, or the page took the plate back). Main thread.
    /// The stage falls back to the size a page-fed wall is asked for; the show window says
    /// the wall's state to the page straight after (`plateLeftWall`), so the size last
    /// told is brought level here as it is when the feed begins.
    func plateLeft() {
        byPlate = false
        let back = stage
        told = (back.width, back.height, fills)
    }

    private func pushSurface(_ surface: IOSurfaceRef) -> UInt32 {
        queue.sync {
            guard !shut else { return 0 }
            // Counted as the page's frames are while the rays own the wall, so a wall that
            // shows no surfaces says why.
            if raysOwn { stats.yielded += 1; return 0 }
            stats.surfaces += 1
            stats.size = "\(IOSurfaceGetWidth(surface))x\(IOSurfaceGetHeight(surface))"
            return wall.push(surface, visibleWidth: Int32(IOSurfaceGetWidth(surface)), visibleHeight: Int32(IOSurfaceGetHeight(surface)))
        }
    }

    /// A frame the rays drew, BGRA rows, onto the wall: on this queue, so it never meets `close`.
    /// Zero when the wall is shut or all four of its surfaces are still on the screen's way.
    func push(_ base: UnsafeRawPointer, width: Int, height: Int, bytesPerRow: Int) -> UInt32 {
        queue.sync {
            guard !shut else { return 0 }
            return wall.pushPixels(base.assumingMemoryBound(to: UInt8.self), width: Int32(width), height: Int32(height), bytesPerRow: Int32(bytesPerRow))
        }
    }

    func take(_ data: Data) {
        let arrived = Date().timeIntervalSince1970 * 1000
        // Before anything can turn the frame away: a frame that came is a page that draws,
        // whatever this wall does with it (54n-11g).
        asker?.arrived()
        if raysOwn { stats.yielded += 1; return }
        guard !shut, data.count >= Self.headerBytes else { stats.bad += 1; return }
        data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            let u32 = { (at: Int) in raw.loadUnaligned(fromByteOffset: at, as: UInt32.self).littleEndian }
            let sent = Double(bitPattern: raw.loadUnaligned(fromByteOffset: 24, as: UInt64.self).littleEndian)
            let (number, width, height, stride) = (u32(4), Int(u32(8)), Int(u32(12)), Int(u32(16)))
            guard u32(0) == Self.magic, width > 0, height > 0, width <= 8192, height <= 8192, stride >= width * 4,
                  raw.count >= Self.headerBytes + stride * height,
                  let base = raw.baseAddress?.advanced(by: Self.headerBytes).assumingMemoryBound(to: UInt8.self)
            else { stats.bad += 1; return }
            let t0 = DispatchTime.now().uptimeNanoseconds
            // Into one of the wall's four surfaces, one memcpy when the rows line up (they
            // do at the sizes `stageFor` gives: 256 divides 4 x 1280 and 4 x 1920). Zero
            // when all four are still on the screen's way: the frame is let go and counted,
            // the newest that follows will be taken.
            let seq = wall.pushPixels(base, width: Int32(width), height: Int32(height), bytesPerRow: Int32(stride))
            if seq == 0 { stats.refused += 1; return }
            stats.copyMs += Double(DispatchTime.now().uptimeNanoseconds - t0) / 1e6
            stats.received += 1
            if sent > 0 {
                let late = arrived - sent
                stats.latencyMs += late
                stats.latencyMax = max(stats.latencyMax, late)
            }
            if stats.lastFrame != 0, number > stats.lastFrame + 1 { stats.gaps += Int(number - stats.lastFrame - 1) }
            stats.lastFrame = number
            stats.size = "\(width)x\(height)"
        }
    }

}

/// What a plate needs to show its frames on a second wall (PLAN 13-native-1h): `push` puts a
/// finished surface on that wall and answers the wall's number for it (0 when the wall
/// let it go), `busy` the numbers the wall still has on their way to the glass, `drew` the
/// size of the engine's canvas on the frame about to be pushed, which is not the surface's
/// (13-native-1h-2: the wall's reading says both). Those three are called on the plate's
/// frames queue. `clock` hands the wall something to call once on each of its own
/// refreshes with the refresh's target time, on the wall's link thread, or nil to stop
/// (13-native-1h-2h: while it feeds a wall the plate asks its frames on that wall's
/// refresh, not the laptop's; `PlateClock` in the core says why and holds the rule). `rate` is
/// how many of those refreshes a second the wall's screen makes, from any thread.
struct PlateFeed {
    let push: (IOSurfaceRef) -> UInt32
    let busy: () -> Set<UInt32>
    let drew: (Int, Int) -> Void
    let outgrew: () -> Void
    let clock: (((CFTimeInterval) -> Void)?) -> Void
    let rate: () -> Double
}

/// The projector window's view: the wall's CAMetalLayer, its drawable kept the size of
/// the view in pixels, whatever the window is doing (covering a wall, parked in a corner,
/// moved to another screen with another scale). AppKit sizes a layer it hosts to the
/// view's points and leaves the drawable alone, so the view says it again on every layout.
private final class WallView: NSView {
    private let metal: CAMetalLayer
    private let card: WallCard

    /// The card goes in as a layer of the wall's and not as a view on this one: a view that is
    /// given its layer, as this is, has its tree kept by its owner, and AppKit asks that no
    /// view be added to it.
    init(layer: CAMetalLayer, card: WallCard, size: NSSize) {
        metal = layer
        self.card = card
        super.init(frame: NSRect(origin: .zero, size: size))
        wantsLayer = true
        self.layer = layer
        layer.addSublayer(card.layer)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    /// Told after every fit: the projector reads its stage again (`MetalProjector.follow`).
    var fitted: (() -> Void)?

    override func layout() { super.layout(); fit() }
    override func viewDidChangeBackingProperties() { super.viewDidChangeBackingProperties(); fit() }

    func fit() {
        let scale = window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2
        metal.contentsScale = scale
        metal.drawableSize = CGSize(width: max(1, bounds.width * scale), height: max(1, bounds.height * scale))
        card.fit(CGRect(origin: .zero, size: bounds.size))
        fitted?()
    }
}

/// The choice, in the View menu: "Projector Drawn by Metal". Off by default; kept across
/// launches in this launch's own show.json (ProjectorChoice.swift says why there and not in
/// the defaults, 13-native-6g-3). It is the Mac app's because only the Mac app has it, and the
/// page reads it when the show is sent to the wall (the phone's Send to wall included, which
/// asks the same show). `CG_METAL_PROJECTOR=1` in the environment turns it on for one run, and
/// `=0` off, held in memory and never written.
final class MetalProjectorChoice: NSObject {
    private let rule: ProjectorChoice
    private let changed: (Bool) -> Void
    private var item: NSMenuItem?
    private let forced = ProjectorChoice.forced(environment: ProcessInfo.processInfo.environment)

    var chosen: Bool { rule.chosen(forced: forced) }

    /// The choice kept in `dataDir`'s show.json. A launch on the app's own folder (no
    /// `CHROMAGLASS_USER_DATA`) carries the old defaults key over once and takes it out; a
    /// check's launch on a folder of its own neither reads it nor removes it.
    init(dataDir: URL, changed: @escaping (Bool) -> Void) {
        rule = ProjectorChoice(store: ShowStore(dataDir: dataDir))
        self.changed = changed
        super.init()
        let defaults = UserDefaults.standard
        if ProcessInfo.processInfo.environment["CHROMAGLASS_USER_DATA"] == nil, defaults.object(forKey: ProjectorChoice.oldKey) != nil {
            rule.adopt(old: defaults.bool(forKey: ProjectorChoice.oldKey))
            defaults.removeObject(forKey: ProjectorChoice.oldKey)
        }
    }

    /// The item, at the foot of the View menu. Absent where this Mac cannot draw with Metal.
    func install() {
        guard #available(macOS 14.0, *), MetalProjector.supported,
              let view = NSApp.mainMenu?.items.first(where: { $0.submenu?.title == "View" })?.submenu else { return }
        view.addItem(.separator())
        let made = NSMenuItem(title: "Projector Drawn by Metal", action: #selector(toggle(_:)), keyEquivalent: "")
        made.target = self
        made.state = chosen ? .on : .off
        view.addItem(made)
        item = made
    }

    /// The performer's word (the item, or the page's switch). Under the run's word it is kept
    /// for the next launch, and this run goes on playing what the run was told.
    func set(_ on: Bool) {
        rule.set(on)
        item?.state = chosen ? .on : .off
        changed(chosen)
    }

    @objc private func toggle(_ sender: NSMenuItem) { set(!chosen) }
}
#endif
