#if canImport(AppKit)
import AppKit
import CGMetalWall
import ChromaGlassShellCore
import IOSurface
import QuartzCore
import WebKit

/// The plate's surfaces and their size: made, fitted to the page's box, to the stage and to
/// the screen's scale, and the layer put under the page they are fitted to. Moved out of
/// `DawnPlate.swift` word for word (PLAN 13-native-6b-22d), which stood 431 bytes under the
/// 102,400 `npm run sizes` allows one file.
///
/// Why these and not their neighbours. Every function here runs at an open or a resize,
/// never for a frame: the asks, the frames' answers and the wall's tick stay together in
/// `DawnPlate.swift`. `placed` and `staged`, which call in here, stay there too: they are
/// the page's lines being answered, and `staged` is the only thing that sets `stage`, which
/// is why that can still be `private(set)`.
///
/// What lost `private`. Swift's `private` ends at the file, so what one file declares and
/// the other uses can no longer carry it: two functions here (`makeSurfaces`, `fits`) and
/// ten stored properties there (`layer`, `carried`, `fedCarried`, `wallRate`, `asked`,
/// `resizing`, `turn`, `ports`, `stageLine`, `stageTold`). A stored property cannot live in
/// an extension, so they are still declared in `DawnPlate.swift`, beside the comments that
/// say what each is for and which thread may touch it. `pool`, `rescaled` and `stageOwed`
/// are called only from here and are as private as they were.
///
/// Where a comment says "the grab below" or "the format chosen above", it means
/// `DawnPlate.swift`.
@available(macOS 14.0, *)
extension DawnPlate {
    /// The surfaces the helper draws into, all of one size, in the format chosen above.
    /// Made again when the page's canvas changes size (under the page); the wall keeps its
    /// own hold on any it still shows, and the helper on any it imported.
    func makeSurfaces(width: Int, height: Int) -> Bool {
        let half = format == "rgba16float"
        // Global, so the helper can find each by its number (IOSurfaceLookup). Apple calls
        // the flag deprecated in favour of passing mach ports, which needs a channel this
        // first version has not built (PLAN 13-native-6a-1).
        // The row is the one the system says a surface of this width takes, not the width
        // times the bytes of a pixel (PLAN.md 13-native-6b-25). What was reported: with the
        // page's canvas 1326 pixels wide the helper ended at once with "IOSurface bytesPerRow
        // (5304) must be aligned to 16 bytes", and the page took the plate back. 1326 × 4 is
        // 5304, which is 8 bytes short of a multiple of 16 (5312). A surface is made with the
        // row its maker writes, whatever that row is, so the unrounded product went through
        // here unnoticed and was refused on the helper's side, where the surface becomes a
        // texture. The product is a whole row only where the width is a multiple of 4 (of 2 in
        // half float, at 8 bytes a pixel), and a window dragged by hand lands on any width:
        // three widths in four are not whole rows in 8-bit, and every odd one in half float.
        // That is also why 1326 itself passes on a display that takes half float (10608 is
        // 663 × 16) and fails on one that does not.
        //
        // The size is asked for rather than rounded up to 16 here, because how far a row is
        // rounded is the system's rule and not this file's: a second copy of the number 16
        // would be right until the day it changes. Nothing else needs to follow: the helper is
        // told a surface by its number and its pixels, never its row, and the app's readers
        // (the grab below, the report) ask the surface for the row it has.
        let row = IOSurfaceAlignProperty(kIOSurfaceBytesPerRow, width * (half ? 8 : 4))
        let props: [CFString: Any] = [
            kIOSurfaceWidth: width, kIOSurfaceHeight: height,
            kIOSurfaceBytesPerElement: half ? 8 : 4, kIOSurfaceBytesPerRow: row,
            kIOSurfacePixelFormat: half ? 0x5247_6841 : 0x4247_5241, // 'RGhA' (RGBA half) or 'BGRA'
            kIOSurfaceIsGlobal: ports == nil,
        ]
        var made: [IOSurfaceRef] = []
        for _ in 0..<pool {
            guard let s = IOSurfaceCreate(props as CFDictionary) else { return false }
            made.append(s)
        }
        // `frames` reads the surfaces and owns the rest (13-native-7): all replaced in one step
        // there, so a refresh never asks into a list half made. The main thread is the only
        // one that writes `surfaces`, so its own reads of them need no hop.
        frames.sync {
            surfaces = made
            carried = Array(repeating: 0, count: made.count)
            fedCarried = carried
            // A frame asked into an old surface is answered into nothing: its `drawn` finds no
            // ask and is let go (tookFrame).
            asked = [:]
            shown = nil
        }
        return true
    }

    /// How many surfaces the helper is given (core `PlateWalls.pool`): a stage is up exactly while a wall is fed.
    private var pool: Int { PlateWalls.pool(inFlight: options.inFlight, walls: stage == nil || options.draft ? 1 : 2) }

    /// Whether the surfaces are already this size (or the rung's held under it), and enough.
    func fits(_ whole: (width: Int, height: Int)) -> Bool {
        guard let s = surfaces.first else { return false }
        let px = atRung(whole)
        return IOSurfaceGetWidth(s) == px.width && IOSurfaceGetHeight(s) == px.height && surfaces.count >= pool
    }

    /// The show's window takes the layer, under its web view (AppDelegate.serverReady,
    /// under the page only). A box the page gave before this is put at once.
    func attachUnder(window: NSWindow, web: WKWebView) {
        guard options.under, under == nil else { return }
        let made = PlateUnderPage(window: window, web: web, layer: layer)
        under = made
        wallRate = WallRate(window: window, wall: wall)
        made.onScale = { [weak self] from, to in self?.rescaled(from: from, to: to) }
        if let p = place { made.put(p) }
    }

    /// The Preview's layer goes into the same window, over the wall's plate and under the
    /// same web view (13-native-6c-2). Nothing shows until the Preview's engine opens.
    func attachUnder(over theirs: DawnPlate) {
        guard options.under, options.draft, under == nil, let below = theirs.under else { return }
        let made = PlateUnderPage(over: below, layer: layer)
        under = made
        made.onScale = { [weak self] from, to in self?.rescaled(from: from, to: to) }
        if let p = place { made.put(p) }
    }

    /// The window moved to a screen of another backing scale (13-native-6b-14b). What was
    /// wrong: the layer's drawable followed the new scale (PlateUnderPage.fit), but the
    /// helper's engine kept the dpr the page gave at its open, and its surfaces kept their
    /// pixels, until the canvas's box next changed; dragged from a 2x screen to a 1x
    /// projector, the plate drew four times the pixels the wall could show, scaled down,
    /// and back again it drew a quarter of them, scaled up and soft. The page's own
    /// devicePixelRatio follows the screen as well, but it posts no box when only the
    /// scale changed, so nothing on the page's side would ever say so. Here the page's dpr
    /// is carried by the same ratio as the screen's (a zoomed page keeps its zoom), and an
    /// open engine is resized to it exactly as a new box would be: new surfaces at the new
    /// pixels, frames held until the helper's `resized`.
    ///
    /// Under a stage (PLAN 13-native-1h-2) the pixels are the wall's, which a new scale on
    /// the laptop's screen does not change (the Preview's can, its box being counted in
    /// them): the guard's last condition sends that case to the stage's own fit, which
    /// decides what the new scale moves and waits for the helper's `ready` by its own guard.
    private func rescaled(from: Double, to: Double) {
        pageDpr = PlateFallback.dpr(page: pageDpr, from: from, to: to)
        guard engineOpen, engineReady, !helperEnded, let p = place, let first = surfaces.first,
              let px = PlateFallback.resize(place: p, dpr: pageDpr, surface: (IOSurfaceGetWidth(first), IOSurfaceGetHeight(first))),
              stage == nil else { if stage != nil { fitToPlace() }; return }
        guard turn.mayAsk() else { return }
        guard makeSurfaces(width: px.width, height: px.height) else { resizeFailed("no surfaces of \(px.width)×\(px.height)", sent: false); return }
        turn.sent(surfaces)
        rescues.asked()
        frames.sync { resizing = true }
        send(["resize": ["width": p.width, "height": p.height, "dpr": pageDpr, "surfaces": surfaces.map { IOSurfaceGetID($0) }]])
    }

    /// One resize to the canvas's latest box when the helper answers an open
    /// (13-native-6b-27). While an open is unanswered the app sends no resize (`placed`,
    /// `rescaled`): the helper is starting its engine and takes no line until that is done,
    /// so every box the page reports in that time would be a set made here and a resize
    /// queued behind the open, and all but the last would name surfaces already let go. The
    /// box is only kept, and this brings the helper to it once: a new set, `resizing` up
    /// before the first frame is asked, and frames again from the helper's `resized`. A box
    /// the surfaces still fit costs nothing.
    ///
    /// The stage rides the same fit (13-native-1h-2): the pixels are the stage's while one
    /// is held (the wall's own, or for the Preview the stage's shape inside its box), and
    /// the engine is told the stage on the line before the resize, so by the time the helper
    /// reads the resize its canvas is already the size of the surfaces the resize names.
    /// The other order faults: the helper checks its canvas against the new surfaces as it
    /// resizes, and an engine still unstaged has a canvas the box's shape, not the wall's.
    /// `pixels` says the surfaces' size outright, which the box's points times the scale no
    /// longer are. A stage that came or went while the surfaces already fit (a wall the
    /// same size as the box) is only told.
    ///
    /// `again` is a resize the helper could not make, asked once more (13-native-6b-27h): the
    /// surfaces already fit by then, being the ones made for the ask that failed, so that
    /// guard would find nothing to do and the wall would stay on its last picture. A new set
    /// is made all the same, since the failure may have been the old one's.
    func fitToPlace(again: Bool = false) {
        guard options.under, engineOpen, engineReady, !helperEnded, let p = place else { return }
        let px = PlateStage.pixels(stage: stage, box: p.pixels(scale: pageDpr), inside: options.draft)
        guard again || !fits(px) else { if let line = stageOwed(px) { send(line) }; return }
        guard turn.mayAsk() else { return }
        let at = atRung(px)
        guard makeSurfaces(width: at.width, height: at.height) else { resizeFailed("no surfaces of \(at.width)×\(at.height)", sent: false); return }
        turn.sent(surfaces)
        rescues.asked()
        frames.sync { resizing = true }
        if let line = stageOwed(px) { send(line) }
        var ask: [String: Any] = ["width": p.width, "height": p.height, "dpr": pageDpr, "surfaces": surfaces.map { IOSurfaceGetID($0) }]
        if stage != nil { ask["pixels"] = [at.width, at.height] }
        if at != px { ask["rung"] = true }
        send(["resize": ask])
    }

    /// The stage line the open engine is owed for surfaces of these pixels, or nil when it
    /// has been told already: the page's own line with the size made the pixels the app is
    /// about to draw at (the page's size is the wall's in its own count, which the cap on a
    /// texture's side or the Preview's box can lower), or with no size when the stage is
    /// lifted. Asking marks it told, so the caller sends what it is given.
    private func stageOwed(_ px: (width: Int, height: Int)) -> [String: Any]? {
        let want = stage == nil ? nil : px
        if want?.width == stageTold?.width, want?.height == stageTold?.height { return nil }
        guard var line = stageLine, var command = line["command"] as? [String: Any] else { return nil }
        command["size"] = want.map { ["width": $0.width, "height": $0.height] as Any } ?? NSNull()
        line["command"] = command
        stageTold = want
        return line
    }
}
#endif
