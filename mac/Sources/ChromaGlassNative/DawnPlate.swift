#if canImport(AppKit)
import AppKit
import CGMetalWall
import ChromaGlassShellCore
import ImageIO
import IOSurface
import QuartzCore
import WebKit

/// The plate drawn outside the page (PLAN 13-native-6a): the engine's WGSL on Dawn in a
/// Node helper (scripts/dawnplate-host.mjs), drawing into IOSurfaces this app made, shown
/// on the app's own CAMetalLayer by the Metal wall (native/metal) with no copy between.
///
/// A debug build run from the repository opens it when asked, and any build whose
/// performer turned on View → Plate Drawn by Metal; a signed app runs the helper it carries
/// (DawnPlatePacked.swift, 13-native-6b-14d):
///
///     ChromaGlassNative --dawn-plate <results.json> [--seconds 20] [--grid 512] [--size 1024] [--steps 1] [--in-flight 2] [--clock wall|view]
///
/// `node scripts/dawnplate.mjs --app` builds what it needs and launches it. It opens one
/// window, plays Classic for the seconds asked, writes what it measured and quits; the
/// show itself is not opened, so the GPU has nothing else to do and the numbers are the
/// plate's. Nothing here is a performer's yet: 13-native-6 puts it behind View → Plate
/// Drawn by Metal once the engine's own frame loop has a second host (13-native-6b).
///
/// Who may touch a surface when. The app asks the helper to draw into a surface only
/// when the wall no longer lists that surface's last frame as `busy` and no frame asked
/// of the helper is still on its way into it, and the helper answers only after the GPU
/// finished the frame, so no surface is written while it is read and nothing crosses
/// between the processes but a surface's number. A frame is asked for on the display's
/// own refresh, so the plate runs at the screen's rate or below it, as the page's plate
/// does.
///
/// How many frames are asked for at once (PLAN 13-native-6a-2). The first version asked
/// for one and waited to hear it drawn before asking again. On the MacBook Pro's 120 Hz
/// screen that round trip (11.7 ms at 512², from asking to the GPU finishing) was longer
/// than a refresh (8.3), so every other refresh went by with nothing new and the plate
/// ran at 60 whatever the GPU could do. Now up to `inFlight` frames are asked for (two
/// by default, as a browser keeps its own canvas): the helper encodes the next while the
/// GPU runs this one, and the round trip overlaps a frame instead of adding to it. The
/// cost is up to a frame more between a hand and the light it moves, which is what the
/// page's own compositor already spends; `--in-flight 1` is the first version, the
/// control the measurement compares against. Two in flight, one pending at the wall and
/// one or two on its GPU need five surfaces, so five are made: a 1024² surface is 4 MB.
///
/// Whose clock the frames are made on (PLAN 13-native-7). The first version asked for a
/// frame from a CADisplayLink on the main thread and heard it drawn on the main thread too,
/// and the helper gave its engine `performance.now()` at the moment the ask arrived as the
/// frame's time. Two things were wrong with that. The main thread is the show's: in page mode
/// a web view's layout or a menu holds it, so the ask was late by however long, and the
/// frame drawn, once finished, waited again for the main thread before the wall was handed it
/// (paint to light, longer by that wait). And the engine reads the screen's rate from the
/// gaps between its frames' times (src/lib/drawGate.ts, src/lib/governor.ts): a time taken
/// when the ask happened to arrive puts those gaps off the refresh grid by the pipe's and the
/// helper's event loop's jitter, which is how a browser's 60 Hz once read as 87 draws a
/// second. Now (`--clock wall`, the default) the wall's own CAMetalDisplayLink asks, on its
/// thread, once a refresh of the window's screen (120 Hz on the MacBook Pro's XDR, 60 on a
/// projector), and every frame's bookkeeping is on a queue of its own (`frames`) so neither
/// the ask nor the hand-over waits on the main thread. Each ask carries that refresh's target
/// time and when it was sent, both on this process's clock, and the helper puts the target on
/// its own clock (scripts/dawnplate-clock.mjs) and gives it to the engine as the frame's time:
/// the gaps the engine reads are the screen's refresh, exactly. `--clock view` keeps the old
/// clock (the view's CADisplayLink, no stamps), the control the measurement compares against.
///
/// The page's own plate on the helper (PLAN 13-native-6b-7). With `--from-page` the show
/// opens as it always does, and this window draws the page's plate instead of Classic:
///
///     ChromaGlassNative --dawn-plate <results.json> --from-page [--under-page] [--size 1024] [--seconds 20]
///
/// The page finds a door to the helper (Resources/engine.js, injected by ShowWindow only in
/// this mode) and plays its worker plate through it (src/components/plateMac.ts): every line
/// its plate would post to a worker comes here as `fromPage`, and every line the helper's
/// engine says goes back to the page through `toPage`. This app reads three of the page's
/// lines and nothing more. The `open` gets this window's surfaces as its target and their
/// side as its size, since the page cannot know them. A page that rebuilds its plate (a
/// reload, the remount after a lost GPU) closes its engine and opens another: the `close`
/// goes to the helper, which ends that engine and keeps its process, and the second `open`
/// gets the same surfaces, so the helper mounts a new engine on them (PLAN 13-native-6b-13;
/// until then the second open was refused and the close held, and the window froze on the
/// old engine's last frame). Between the two, and until the new engine says `ready`, no
/// frame is asked for: the wall keeps the last one. Lines before the helper is ready wait
/// in order. Frames are asked for on the display's refresh exactly as for Classic, so the
/// numbers written every `--seconds` are the page's plate's, beside what crossed each way,
/// by type. A lost device inside the helper is its own business: the engine mounts on a
/// fresh one and the helper imports these surfaces again on it (13-native-6b-11); its
/// frames meanwhile come back `kept`, and the wall keeps the last one.
///
/// Under the page (PLAN 13-native-6b-14). With `--under-page`, or View → Plate Drawn by Metal
/// (PlateByMetalChoice, 13-native-6), there is no window of its own: the wall's layer goes
/// under the show's web view where the page's canvas is (PlateUnderPage.swift), so a press on
/// the canvas stirs the plate at the point it lands on. The page posts its canvas's box
/// (`rect`) right after each `open`; the open waits here for it, so the surfaces are made the
/// canvas's size at the page's devicePixelRatio and the helper's engine opens at that size,
/// not the square's. A later box (a resize, a desk toggled) moves the layer at once and, when
/// the pixels differ, makes new surfaces and sends the helper `resize` with them; no frame is
/// asked for until it answers `resized`, so nothing is drawn into a surface of the wrong size.
///
/// Record and stills from the surfaces (PLAN 13-native-9, 13-native-6b-20). The web view's
/// Record reads the page's canvas back and the native app's snapshot read the wall; here a
/// take is the surfaces themselves, each frame the wall is handed copied on the GPU into
/// the encoder's own buffer (SurfaceRecorder.swift) with the sound the Mac plays, and a
/// still is the helper's grab, the engine's own frame:
///
///     ChromaGlassNative --dawn-plate <results.json> [--from-page] --record <take.mp4> [--record-seconds 30]
///
/// starts a take when the first frame is asked for and ends it after the seconds given; the
/// results carry what the take was under `takes` (frames offered and kept, what was let go
/// and why, the copy's time, the app's share of a core). In page mode the page may also say
/// `{"type":"record","on":true|false}` and `{"type":"still"}` on the same door; this app
/// answers `recording`, `recorded` (with the take's figures) and `still` (the PNG's path),
/// and the files go where the show saves its own. The page's Record button and its still
/// button send them while the wall plays here (13-native-9b, src/app/useMacTake.ts), since
/// the page's own canvas is empty then; `"sound":false` makes a take with no sound track.
/// While a frame is being copied its surface is held out of the rotation, as one the wall
/// still shows is: a surface is never drawn into while it is read.
///
/// A stepped film (PLAN 13-native-film-1, the filming tool docs/filming.md routes colour,
/// light and HDR films to):
///
///     ChromaGlassNative --dawn-plate <results.json> --from-page --record <take.mp4> --record-seconds 20 --film-step 60 [--film-warm 2]
///
/// A take made at the screen's pace keeps whatever the GPU managed: a refresh the plate
/// missed is a frame the film never has, and the engine's next frame jumps on by the wall
/// time it lost, so the film stutters wherever the show did. A stepped film is drawn on the
/// show's fixed clock instead (showClock's beginFixedClock, the clock the Song films and the
/// sitefilms already step through in Chromium): the helper is told `{"stepped": fps}` before
/// any engine opens, every frame it draws is exactly 1/fps of show time after the last, and
/// the take stamps frame k at k/fps, so the film plays at true speed however long each frame
/// took to draw. One frame is asked at a time and the next only once the recorder has copied
/// it, so none is drawn that the take does not keep. The first `--film-warm` seconds of
/// frames (2 by default) build pipelines and let the show settle and are drawn but not kept;
/// then `--record-seconds` × fps frames are kept, the take is closed, the results are
/// written (`film` in the JSON: frames kept, warm, held, the fps) and the app quits, page
/// mode included. What stays on the wall clock: the page's own automations and anything the
/// page times itself, the governor (it reads the GPU's real milliseconds, so it may change
/// the grid during a slow take: pin the tier), and the Mac's sound, which a stepped take
/// does not record.
@available(macOS 14.0, *)
final class DawnPlate: NSObject {
    struct Options {
        var out: URL
        var seconds = 20.0
        var grid = 512
        var size = 1024
        var steps = 1
        /// Frames asked of the helper at once (see above); 1 is the first version.
        var inFlight = 2
        /// A PNG of the last frame the wall presented, read from its IOSurface (`--png`).
        var png: URL?
        /// The page's plate in place of Classic (`--from-page`, above): the show opens beside this.
        var page = false
        /// 8-bit surfaces even on a display with headroom (`--sdr`), to set the two side by side (6b-9).
        var sdr = false
        /// A PNG of a frame grabbed through the helper's engine at each report (`--grab`, 6b-10):
        /// the path snapshot and Record take, where the `--png` is the surface the wall showed.
        var grab: URL?
        /// The frames drawn at the plate's size and shown `upscale` times larger (`--upscale`,
        /// 13-native-6b-21): the window and its drawable grow, the surfaces do not, so the wall
        /// enlarges every frame. 1 (the default) shows them pixel for pixel.
        var upscale = 1.0
        /// The wall enlarges through MetalFX's spatial scaler (`--metalfx`, 6b-21) instead of
        /// bilinearly. With `--upscale 2`, a run with it and one without are MetalFX on and off:
        /// the report's wall `gpuMsMeanMetalFX` against `gpuMsMeanOther`.
        var metalFX = false
        /// Whose refresh asks for frames (see above): the wall's display link, stamped, or the
        /// view's CADisplayLink on the main thread with no stamps (the first version).
        var wallClock = true
        /// The plate under the show's page (`--under-page`, implies `--from-page`; 6b-14).
        var under = false
        /// A film played into the plate as IOSurfaces (`--film <path>`, 13-native-6b-3), in page
        /// mode: the desk's film turned on and fed from this file (FilmFrames.swift), for the
        /// MacBook Pro's reading of the film path until the desk's own film reaches the app.
        var film: URL?
        /// A take of the surfaces into this .mp4 (`--record`, 13-native-9), for `recordSeconds`.
        var record: URL?
        var recordSeconds = 30.0
        /// A stepped film (`--film-step <fps>`, above): the take's frames on the show's fixed
        /// clock at this rate, 0 for a take at the screen's pace. Only with `--record`.
        var filmStep = 0.0
        /// The stepped film's frames drawn and not kept, in seconds of show time (`--film-warm`).
        var filmWarm = 2.0
        /// Opened for View → Plate Drawn by Metal, not a measuring run: a helper that cannot
        /// start or ends turns the choice off and the show plays the page's own plate.
        var chosen = false
        /// The Design desk's Preview (the draft plate, PLAN 13-native-6c-2), not the wall: a
        /// second plate with its own helper, its layer over the wall's and under the same
        /// page, put away whenever its engine is closed (PlateUnderPage.init(over:layer:)).
        var draft = false
        /// The helper the signed app carries (DawnPlatePacked.swift), in place of the repository's.
        var helper: URL?
        /// A debug run only (`--plate-behind`): in page mode, leave the plate's own window at the
        /// normal level, where the show's window opens over it and covers it whole, as every
        /// `--from-page` run stood before 13-native-6b-22. It is that item's "before": the
        /// arrangement that read 7 Hz and 4.5 frames a second on the MacBook Pro's 120 Hz screen.
        var behind = false

        /// The options of this wall's Preview plate, or nil when the wall is not under the
        /// page (the measuring runs draw one plate in a window of their own). The same
        /// helper, range and pacing as the wall, so the Preview reads as the wall will; its
        /// numbers go beside the wall's, in `<name>-draft.json`. No film, take or picture:
        /// those are the wall's. Never `chosen`: a Preview whose helper ends is a Preview
        /// lost, not a reason to turn the performer's choice off for the wall.
        var forDraft: Options? {
            guard under else { return nil }
            let name = out.deletingPathExtension().lastPathComponent + "-draft.json"
            var o = Options(out: out.deletingLastPathComponent().appendingPathComponent(name))
            o.seconds = seconds
            o.size = size
            o.inFlight = inFlight
            o.page = true
            o.sdr = sdr
            o.wallClock = wallClock
            o.under = true
            o.draft = true
            o.helper = helper
            return o
        }
    }

    /// The launch's own words, or nil. A packed app opens only the performer's choice, and
    /// only when it carries the helper (6b-14d); the measuring runs are a debug build's.
    static func options(packed: Bool) -> Options? {
        let args = CommandLine.arguments
        // View → Plate Drawn by Metal (13-native-6; what a launch plays unless told otherwise,
        // 13-native-6g): the plate under the page, its numbers written where a check or a
        // curious owner can read them, every twenty seconds.
        if !args.contains("--dawn-plate"), PlateByMetalChoice.playing, !packed || PackedPlateHelper.folder != nil {
            var o = Options(out: FileManager.default.temporaryDirectory.appendingPathComponent("chromaglass-plate.json"))
            o.page = true
            o.under = true
            o.chosen = true
            if packed { o.helper = PackedPlateHelper.folder }
            return o
        }
        #if DEBUG
        guard !packed else { return nil }
        guard let at = args.firstIndex(of: "--dawn-plate"), at + 1 < args.count else { return nil }
        var o = Options(out: URL(fileURLWithPath: args[at + 1]))
        func number(_ name: String) -> Double? {
            guard let i = args.firstIndex(of: name), i + 1 < args.count else { return nil }
            return Double(args[i + 1])
        }
        if let v = number("--seconds") { o.seconds = v }
        if let v = number("--grid") { o.grid = Int(v) }
        if let v = number("--size") { o.size = Int(v) }
        if let v = number("--steps") { o.steps = Int(v) }
        if let v = number("--in-flight") { o.inFlight = max(1, min(3, Int(v))) }
        if let i = args.firstIndex(of: "--png"), i + 1 < args.count { o.png = URL(fileURLWithPath: args[i + 1]) }
        o.under = args.contains("--under-page")
        o.page = args.contains("--from-page") || o.under
        o.behind = args.contains("--plate-behind")
        o.sdr = args.contains("--sdr")
        if let i = args.firstIndex(of: "--grab"), i + 1 < args.count { o.grab = URL(fileURLWithPath: args[i + 1]) }
        if let v = number("--upscale") { o.upscale = max(1, min(4, v)) }
        o.metalFX = args.contains("--metalfx")
        if let i = args.firstIndex(of: "--clock"), i + 1 < args.count { o.wallClock = args[i + 1] != "view" }
        if let i = args.firstIndex(of: "--film"), i + 1 < args.count { o.film = URL(fileURLWithPath: args[i + 1]) }
        if let i = args.firstIndex(of: "--record"), i + 1 < args.count { o.record = URL(fileURLWithPath: args[i + 1]) }
        if let v = number("--record-seconds") { o.recordSeconds = max(1, v) }
        // A stepped film only with a take to keep its frames in; one frame on its way at a
        // time, so the frame the recorder copies is the one the next is stepped from.
        if o.record != nil, let v = number("--film-step"), v > 0 {
            o.filmStep = min(240, v)
            o.inFlight = 1
            if let w = number("--film-warm") { o.filmWarm = max(0, w) }
        }
        return o
        #else
        return nil
        #endif
    }

    private let options: Options
    /// The square window of its own; nil under the page, where the show's window holds the layer.
    private let window: NSWindow?
    /// The layer's place under the show's page (`under`): attached when the show opens.
    private var under: PlateUnderPage?
    private let layer = CAMetalLayer()
    private let wall: CGMetalWall
    private var surfaces: [IOSurfaceRef] = []
    /// The wall's number for the frame each surface last carried (0: none yet).
    private var carried: [UInt32] = []
    /// A second wall shown the same frames (PLAN 13-native-1h, `feedWall`), and that wall's
    /// own number for the frame each surface last carried. Both on `frames`.
    private var feed: PlateFeed?
    private var fedCarried: [UInt32] = []
    /// Which link's refresh asks for a frame (13-native-1h-2h; the core's `PlateClock`). Only `frames` touches it.
    private var clock = PlateClock()
    private let child = Process()
    private let toChild = Pipe()
    private let fromChild = Pipe()
    /// The helper's output not yet a whole line: the reader's own (its handler's queue).
    private var pending = Data()
    /// The control clock's link (`--clock view`), on the main thread.
    private var viewLink: CADisplayLink?
    /// Whether the frames began (the first `ready`): main thread.
    private var begun = false
    /// Every pipe write, from the main thread (the page's lines) and from `frames` (the asks):
    /// a page's line can be longer than a pipe writes at once, so two must not interleave.
    private let writing = NSLock()
    /*
     * The frames' own queue (13-native-7, above): the asks, the answers, the wall's hand-over
     * and every count of them. Only this queue reads or writes the state below, down to
     * `kept`, and `carried` (above, made in init); the main thread reads it with
     * `frames.sync` when it reports.
     */
    private let frames = DispatchQueue(label: "chromaglass dawn plate frames", qos: .userInteractive)
    /// Whether to ask at all: the frames began and, in page mode, an engine said `ready`.
    private var asking = false
    /// Frames asked of the helper and not yet heard drawn: surface → when asked.
    private var asked: [Int: CFTimeInterval] = [:]
    /// The refreshes seen while asking, the gaps between their target times, and the gaps
    /// between the times the helper gave its engine for the frames it drew (the frame clock).
    private var refreshes = 0
    private var lastTarget: CFTimeInterval = 0
    private var refreshGaps: [Double] = []
    private var frameGaps: [Double] = []
    private var lastFrameTime: Double = 0
    /// A take is being made (the main thread's `recorder`, told here), and the surfaces it is
    /// still copying, kept out of the rotation until the main thread hears each let go.
    private var recording = false
    private var holding: Set<Int> = []
    /// The stream's encoder (13-native-9c, `streamTo`), told here so the frame handler needs no
    /// hop to ask it, and the surfaces it is still copying. Kept apart from the take's `holding`:
    /// a stepped film waits for its take's copies, never for the stream's, so a stream running
    /// beside a stepped take cannot slow the take's clock.
    private var streamer: SurfaceStreamer?
    private var streamHeld: Set<Int> = []
    /// A stepped film's frames (`--film-step`, above): drawn so far on the fixed clock, how
    /// many of those were warm-up, how many the take keeps, how many it kept, and how many
    /// the helper answered as not drawn anew (`drew` false: the engine kept its last frame,
    /// a frame the film repeats). `filmEnded` once the last kept frame is handed over.
    private var filmSeen = 0
    private var filmWarmFrames = 0
    private var filmFrames = 0
    private var filmKept = 0
    private var filmHeld = 0
    private var filmEnded = false
    /// The helper's CPU to encode and submit a frame, and the GPU's own time on it.
    private var encodes: [Double] = []
    private var gpuGaps: [Double] = []
    /// From asking for a frame to hearing it is finished on the GPU: the paint half of paint to light.
    private var turns: [Double] = []
    private var drawn = 0
    /// The surface the wall was last handed, for the closing picture.
    private var shown: Int?
    /// The Preview's first frame since its engine opened is still to come: when it lands,
    /// the sheet over its layer comes off (PlateUnderPage.unveil).
    private var unveilOwed = false
    private var busyWaits = 0
    /// Frames the helper answered without touching the surface (no engine, or its device lost).
    private var kept = 0
    // The rest is the main thread's.
    private var started: CFTimeInterval = 0
    private var ready: [String: Any] = [:]
    private var errors: [String] = []
    private let finished: (Int32) -> Void
    /// Who hears the helper's typed lines in page mode: the show's page (AppDelegate wires it
    /// to ShowWindow), each line as the helper wrote it.
    var toPage: ((String) -> Void)?
    /// Told, on the main thread, when the helper's process has ended under the page, with its
    /// status (AppDelegate: the wall's end gives the page its plate back, the Preview's is
    /// noted and remade at the next open; PlateFallback.step decides which).
    var onEnded: ((Int32) -> Void)?
    /// Page mode's own state: whether the page's `open` went to the helper, the lines that came
    /// before the helper said `ready`, and what crossed each way by type, for the results.
    private var opened = false
    private var engineReady = false
    private var waiting: [String] = []
    private var fromPageCounts: [String: Int] = [:]
    private var toPageCounts: [String: Int] = [:]
    /// Opens after the first and closes the page sent the helper (13-native-6b-13).
    private var reopens = 0
    private var closes = 0
    private var dropped = 0
    private var helperEnded = false
    /// How far this run's start has come, in seconds since `start()`, by the first time each
    /// stage was reached (13-native-6b-14l): `helper` (the process is running), `pageOpen` and
    /// `pageRect` (the page's open and its canvas box came through the door), `engineOpen` (the
    /// open went on to the helper), `ready` or `fault` (the engine's answer) and `begun` (the
    /// frames started). Touched on the main thread only, as every caller of `stage` is. A page
    /// run reported nothing at all until its engine said `ready`, so a run that stuck before it
    /// left no word of where: on the MacBook Pro the run under the page wrote no file, and the
    /// cause (the helper could not import the box's surfaces) was read from another run's
    /// leftovers. `reportWaiting` writes these while the wait lasts, and the report keeps them.
    private var stages: [String: Double] = [:]
    private var launchedAt = CACurrentMediaTime()
    /// When the wall's refreshes arrived, as counts (13-native-6b-22), on `frames`: the gaps
    /// between one callback of its display link and the next, sorted into four widths (under
    /// 12 ms, which only a 120 Hz screen's pace fits; 12 to 25 ms, a 60 Hz screen's; 25 to
    /// 50 ms; over 50 ms), the seconds the over-50s took between them, and the longest gap.
    /// `refreshHz` is only callbacks over seconds, so a link that ticks evenly at 7 Hz and one
    /// that runs at the screen's pace in short bursts between long stalls read the same there,
    /// and they have different causes: the first is a link the system slowed, the second a
    /// link held up by its own presents (it has no drawable to offer until one that was
    /// presented comes back).
    private var lastArrival = 0.0
    private var arrivalWidths = [0, 0, 0, 0]
    private var arrivalStallSeconds = 0.0
    private var arrivalLongest = 0.0
    /// The stepped film is closed and the app on its way out (filmEnd), page mode included.
    private var filmDone = false
    /// The surfaces' format (13-native-6b-9): rgba16float on a display with headroom in page
    /// mode, where the page's engine draws its HDR plate; bgra8unorm otherwise.
    private(set) var format = "bgra8unorm"
    /// The primaries of the wall's layer, told to the helper's engine in the open's target
    /// (13-native-6b-19): "p3" on the half-float wall of a screen that shows P3, else "srgb".
    private(set) var gamut = "srgb"
    /// The helper's answers to `--grab`, newest last (6b-10).
    private var grabs: [[String: Any]] = []
    /// Under the page: the open waiting for its canvas's box, the box, the page's
    /// devicePixelRatio, whether the helper's engine is open, and a resize asked and not yet
    /// answered (no frames meanwhile).
    private var heldOpen: [String: Any]?
    private var place: PlatePlace?
    private var pageDpr = 2.0
    private var engineOpen = false
    /// `frames`' own (tick reads it), set from here through `frames.sync`.
    private var resizing = false
    private var resizes = 0
    /// The sets an engine's `open` has named to the helper and the helper has not answered
    /// for yet, kept alive here (13-native-6b-27; the rule and its reasons are the core's
    /// NamedSets). The main thread's own, as `opened` and `heldOpen` are.
    private var named = NamedSets<[IOSurfaceRef]>()
    /// The stage (PLAN 13-native-1h-2): the size the page asked its plate to be drawn at
    /// because a projector wall is up, which is the wall's own pixels, and nil while no wall
    /// is. Read on the show Mac (2026-12-24) the plate's box in the laptop's window was 663
    /// by 342 points, so its surfaces were 1326 by 684, and the projector's wall at 3840 by
    /// 2160 showed them enlarged 2.9 times: lit, and soft. The engine has had a word for
    /// this since the web app's first projector (`stage`, src/engine/acts.ts): the page says
    /// it and the engine sizes its canvas to it. Here that word alone would only make the
    /// engine's canvas larger than the surfaces it draws into, so the app takes the word
    /// itself: it keeps the size, makes the surfaces that size (PlateStage.pixels), and
    /// tells the helper's engine the stage and the resize together (`fitToPlace`).
    ///
    /// `stage` and `stageLine` (the page's own line, kept whole so the one sent on carries
    /// its stamp and source) outlive an engine: the page says the stage once, when the wall
    /// reports its size, and not again after it rebuilds its plate, while every new engine
    /// in the helper starts with none (src/engine/state.ts). `stageTold` is what the open
    /// engine has been told, the pixels or nil for none, and is forgotten at every open.
    private var stage: (width: Int, height: Int)?
    private var stageLine: [String: Any]?
    private var stageTold: (width: Int, height: Int)?
    /// The engine's canvas on the last frame drawn, as the helper said it with that frame. On `frames`.
    private var canvas: (width: Int, height: Int)?
    /// `--film`'s player (13-native-6b-3), the helper's film counts from its last grab answer,
    /// and the page's own `film` lines held back while it plays (the page's desk has no film
    /// on, and its `kind: none` would close every frame this sends).
    private var film: FilmFrames?
    private var filmHeard: [String: Any] = [:]
    private var pageFilmLines = 0
    /// What the helper last said its lane holds (54i-13f), when it said it, and how many
    /// times it has. The ear's hops and the tap's age (`fingers.earHop`, `fingers.tapAge`:
    /// how late the plate hears the Mac's sound) live in the helper's lane, and left it only
    /// on a `read` reply. This app never sends `read`: its surfaces are IOSurfaces, which
    /// `read` refuses, and a grab's reply carries none of it. So the two numbers that say
    /// how late a show hears its sound could not be read from a running app at all, and the
    /// MacBook Pro readings of 54i-13a and 54i-13e each needed a print added to the helper
    /// by hand. The helper now answers `{"lane": true}` with what it holds, reading no
    /// pixel for it, and the app asks and writes the answer in its results: the reading is
    /// `lane.fingers.tapAge` there, once a page drives the plate and has an ear.
    ///
    /// It asks on a period of its own (`laneEvery`), not as it writes its results, for two
    /// reasons. The results are written when the helper ends as well, and a helper that has
    /// ended answers nothing: the last answer before it died is the reading to have, with
    /// its age beside it (`laneAge`) so that nobody takes it for now. And the helper has one
    /// line of work, so an ask waits in front of a frame: one in five seconds measured
    /// 0.57 ms at the median and 1.26 ms at the most of twenty, with two thousand readings
    /// held (`npm run enginehop`, bar 2 ms), against the 8.33 ms of a refresh at 120 Hz.
    ///
    /// The chain is a timer's, not the answers'. Were the next ask sent from the answer,
    /// one answer that never came (a line `write` dropped, an error in the helper's read)
    /// would end the asking for the rest of a show, and nothing would say so. It starts
    /// once, however many times `begin` runs (`laneAsking`), and in the debug run without a
    /// page too: `npm run dawnplate -- --app` holds, on a built app, that it asks on its
    /// period and writes what it heard (`laneAnswers` tells a period from one fresh ask),
    /// and that run's frame bars are then measured as a show runs, asks included. What ends
    /// it: the helper's end (`helperEnded`), a stepped film's end (`filmDone`), or this
    /// plate's release (the closure holds it weakly). A line sent after `quit`, in the
    /// moment before the helper is known to have ended, is dropped by `write` like any
    /// other. All of this is the main thread's: `took`, `begin`, `report` and the timer.
    private var laneHeard: [String: Any] = [:]
    private var laneAt = 0.0
    private var laneAnswers = 0
    private var laneAsking = false
    private static let laneEvery = 5.0

    private func askLane() {
        guard !helperEnded, !filmDone else { return }
        send(["lane": true])
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.laneEvery) { [weak self] in self?.askLane() }
    }
    /// The desk's own film, following the page's transport (`filmPlay`, FilmFollow.swift, 13-native-6b-3b).
    /// `frames`' own, like the asks: tick takes its frames there, and the main thread reaches it
    /// only through `frames.sync` (the filmPlay case, filmShown, the report).
    private let follow = FilmFollow()
    /// Whether the helper was last told a film is showing (`filmShown`).
    private var followShown = false
    /// A new engine's `ready` asks the next refresh to name the film's last frame again
    /// (13-native-6b-3i): a paused film or a still window sends no new frame, so an engine
    /// swapped in under it would show none until the film moved. `frames`' own, like `follow`.
    private var filmAgain = false
    /// Where a take or a still the page asks for is written (AppDelegate: the show's own
    /// saved-files folder); the Downloads folder if none was given.
    var savedFolder: URL?
    /// The take being made, if any (13-native-9; the surfaces it is still reading are
    /// `frames`' `holding`), the takes made so far, and who each grab asked of the helper
    /// was for (a still's path, or nil for `--grab`'s), in the order sent, since the helper
    /// answers in that order and its answer does not repeat the path.
    private var recorder: SurfaceRecorder?
    /// The file the running take writes, for a page that asks to start one already running.
    private var takeURL: URL?
    private var takes: [[String: Any]] = []
    private var grabFor: [String?] = []

    init?(options: Options, node: [String], repository: URL, finished: @escaping (Int32) -> Void) {
        self.options = options
        self.finished = finished
        let screen = NSScreen.main
        if options.under {
            // Until the page's first box, a drawable of the square's size on a layer of no
            // size: nothing shows, and the wall never asks for a drawable of zero pixels.
            window = nil
            layer.drawableSize = CGSize(width: options.size, height: options.size)
        } else {
            let scale = screen?.backingScaleFactor ?? 2
            // `--upscale` (6b-21): the window and drawable larger than the frames, so the wall enlarges.
            let shownPixels = CGFloat(options.size) * CGFloat(options.upscale)
            let points = shownPixels / scale
            let own = NSWindow(contentRect: NSRect(x: 80, y: 80, width: points, height: points), styleMask: [.titled, .closable], backing: .buffered, defer: false)
            own.title = options.page ? "The page's plate drawn by Dawn (13-native-6b-7)" : "Plate drawn by Dawn (13-native-6a)"
            own.contentView = DawnPlateView(layer: layer, pixels: shownPixels)
            window = own
        }
        guard let wall = CGMetalWall(layer: layer, refreshRate: Double(screen?.maximumFramesPerSecond ?? 60), mode: options.metalFX ? .metalFX : .bilinear) else { return nil }
        self.wall = wall
        super.init()
        /*
         * HDR (13-native-6b-9). The web app draws its plate as rgba16float in extended sRGB
         * where the display has headroom ('(dynamic-range: high)'), so a lamp or a glint can be
         * brighter than paper white; an 8-bit surface clips that to white. Here the window's
         * screen says whether it has headroom (maximumPotential..., the most it can ever give,
         * not what it gives this second, which varies with brightness), and if so the surfaces
         * are half-float ('RGhA'), the wall's layer extended-range, and the page's `open` asks
         * the helper's engine for rgba16float. Only in page mode: Classic (the measuring run)
         * draws 8-bit. A display without headroom keeps BGRA, as Chrome does.
         */
        let headroom = screen?.maximumPotentialExtendedDynamicRangeColorComponentValue ?? 1
        if options.page, !options.sdr, headroom > 1, wall.useExtendedRange(true) { format = "rgba16float" }
        /*
         * P3 (13-native-6b-19). A browser on such a screen answers '(color-gamut: p3)' too, and
         * the web app then draws its HDR plate in Display P3's primaries (chooseScreenRange,
         * src/lib/screenRange.ts): its most saturated colours are P3's, past sRGB's. So when the
         * wall is half float and the screen can show P3, the layer is tagged extended Display P3
         * and the open tells the helper `gamut: 'p3'`, whose engine then answers the same media
         * query and draws in P3. Both or neither: P3 values on a layer tagged sRGB would show
         * every colour pulled toward sRGB's primaries, and the reverse would oversaturate.
         * The 8-bit wall stays sRGB, as the browser's 8-bit canvas does.
         */
        if format == "rgba16float", screen?.canRepresent(.p3) == true {
            wall.useDisplayP3(true)
            gamut = "p3"
        }
        if options.page, let url = options.film { film = FilmFrames(url: url) }
        guard makeSurfaces(width: options.size, height: options.size) else { return nil }
        let env = ProcessInfo.processInfo.environment
        let script: URL, bundle: String
        if let packed = options.helper {
            // The signed app's own helper (DawnPlatePacked.swift): nothing from a repository.
            script = packed.appendingPathComponent("dawnplate-host.mjs")
            bundle = packed.appendingPathComponent("plate.mjs").path
            child.currentDirectoryURL = packed
            child.environment = PackedPlateHelper.environment(env, folder: packed)
        } else {
            script = repository.appendingPathComponent("scripts/dawnplate-host.mjs")
            bundle = env["CG_DAWNPLATE_BUNDLE"] ?? repository.appendingPathComponent("node_modules/.cache/dawnplate/plate.mjs").path
            child.currentDirectoryURL = repository
            child.environment = env
        }
        child.executableURL = URL(fileURLWithPath: node[0])
        child.arguments = Array(node.dropFirst()) + [script.path, bundle]
        child.standardInput = toChild
        child.standardOutput = fromChild
        child.standardError = FileHandle.standardError
    }

    /// The surfaces the helper draws into, all of one size, in the format chosen above.
    /// Made again when the page's canvas changes size (under the page); the wall keeps its
    /// own hold on any it still shows, and the helper on any it imported.
    private func makeSurfaces(width: Int, height: Int) -> Bool {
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
            kIOSurfaceIsGlobal: true,
        ]
        var made: [IOSurfaceRef] = []
        for _ in 0..<(options.inFlight + 3) {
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

    /// Whether the surfaces are already this size.
    private func fits(_ px: (width: Int, height: Int)) -> Bool {
        guard let s = surfaces.first else { return false }
        return IOSurfaceGetWidth(s) == px.width && IOSurfaceGetHeight(s) == px.height
    }

    /// The show's window takes the layer, under its web view (AppDelegate.serverReady,
    /// under the page only). A box the page gave before this is put at once.
    func attachUnder(window: NSWindow, web: WKWebView) {
        guard options.under, under == nil else { return }
        let made = PlateUnderPage(window: window, web: web, layer: layer)
        under = made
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
        guard makeSurfaces(width: px.width, height: px.height) else { errors.append("no surfaces of \(px.width)×\(px.height)"); return }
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
    private func fitToPlace() {
        guard options.under, engineOpen, engineReady, !helperEnded, let p = place else { return }
        let px = PlateStage.pixels(stage: stage, box: p.pixels(scale: pageDpr), inside: options.draft)
        guard !fits(px) else { if let line = stageOwed(px) { send(line) }; return }
        guard makeSurfaces(width: px.width, height: px.height) else { errors.append("no surfaces of \(px.width)×\(px.height)"); return }
        frames.sync { resizing = true }
        if let line = stageOwed(px) { send(line) }
        var ask: [String: Any] = ["width": p.width, "height": p.height, "dpr": pageDpr, "surfaces": surfaces.map { IOSurfaceGetID($0) }]
        if stage != nil { ask["pixels"] = [px.width, px.height] }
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

    /// The page's word for the stage (`fromPage`), or the wall's going (`feedWall`).
    private func staged(_ to: (width: Int, height: Int)?, by line: [String: Any]?) {
        stage = to
        if let line { stageLine = line }
        fitToPlace()
    }

    /// This plate is let go for good (13-native-6b-14e, 13-native-6c-8): its helper has
    /// ended, or the wall's has and the page is taking the plate back. No more asks for
    /// frames, a take in progress closed so its file is whole, the helper told to quit if
    /// it is somehow still there, the layer's views put away, and no more lines to the page.
    func retire() {
        stopAsking()
        if recorder != nil { endTake { _ in } }
        if !helperEnded { send(["quit": true]) }
        named.ended()
        feedWall(nil)
        under?.retire()
        under = nil
        toPage = nil
        onEnded = nil
    }

    /// What a Preview plate of this wall is opened with, or nil when this wall is not under
    /// the page (AppDelegate makes the Preview's plate from it, 13-native-6c-2).
    var draftOptions: Options? { options.draft ? nil : options.forDraft }

    /// The Preview is up: its open is held for the canvas's box, or its engine is open. While
    /// it is, the hands on the glass are the Preview's (ShowWindow's `fingers.direct`).
    var playing: Bool { heldOpen != nil || engineOpen }

    /// The helper's process is gone; a plate that has ended draws nothing more.
    var ended: Bool { helperEnded }

    /// Whether this plate is the performer's choice or the default (PlateByMetalChoice): only
    /// such a wall's end is a refusal of the build, and only its end gives the page its plate
    /// back (PlateFallback.step).
    var chosen: Bool { options.chosen }

    func start() throws {
        // Above other windows for the measured seconds, as the web view's row is
        // (CHROMAGLASS_CHECK_ON_TOP): an occluded window is not what a performer sees.
        // In page mode too, since 13-native-6b-22. The show's window opens after this one,
        // centred and far larger, so it covered the plate's window whole (a screenshot of
        // the MacBook Pro, 20 s into such a run, shows no part of it), and a window the
        // screen is not showing is not what the wall's rate can be read from: every
        // `--from-page` run there read 4.2 to 4.5 frames a second at a 7 Hz refresh, where
        // the same plate without the page reads 119 at 120 Hz. `--plate-behind` leaves the
        // window where it was, for the "before" of that reading. Under the page there is no
        // window of the plate's own: the show's window holds the layer.
        launchedAt = CACurrentMediaTime()
        if let window {
            if !(options.page && options.behind) { window.level = .floating }
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        fromChild.fileHandleForReading.readabilityHandler = { [weak self] handle in
            self?.heard(handle.availableData)
        }
        child.terminationHandler = { [weak self] p in
            DispatchQueue.main.async { self?.childEnded(p.terminationStatus) }
        }
        try child.run()
        // A stepped film: the helper's fixed clock begins before any engine opens (the page's
        // open or Classic's below), so the engine's first frame is already on it.
        if options.filmStep > 0 { send(["stepped": options.filmStep]) }
        // In page mode the page's own `open` opens the helper's engine (fromPage). Until that
        // engine says `ready` nothing here reports, so a run that never gets there says where
        // it stands instead (reportWaiting, 13-native-6b-14l).
        if options.page {
            stage("helper")
            DispatchQueue.main.asyncAfter(deadline: .now() + options.seconds) { [weak self] in self?.reportWaiting() }
            return
        }
        send(["open": ["N": options.grid, "seed": 5, "size": options.size, "steps": options.steps, "surfaces": surfaces.map { IOSurfaceGetID($0) }]])
    }

    /// One line the page's plate posted (ShowWindow's `engine` message). Read only for its
    /// type; every line but the three below goes to the helper as the page wrote it.
    func fromPage(_ line: String) {
        guard let data = line.data(using: .utf8),
              var m = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let type = m["type"] as? String else { dropped += 1; return }
        fromPageCounts[type, default: 0] += 1
        if type == "open" { stage("pageOpen") } else if type == "rect" { stage("pageRect") }
        switch type {
        case "open":
            // A second open is a page rebuilding its plate: the helper mounts a new engine on
            // the same surfaces, and the lines after it wait for that engine's `ready`.
            if opened { reopens += 1 }
            opened = true
            engineReady = false
            // A new engine has no stage, whatever the last one was told (13-native-1h-2): the
            // stage the page said is kept, and this engine is told it at its `ready`.
            stageTold = nil
            frames.async { [weak self] in self?.asking = false }
            // Under the page the open waits for the canvas's box, which the page posts next.
            if options.under {
                pageDpr = (m["dpr"] as? Double).map { $0.isFinite && $0 > 0 ? $0 : 2 } ?? 2
                under?.rebase()
                heldOpen = m
                return
            }
            // The page sized its open to its canvas and asked for no surfaces: it knows
            // neither this window's surfaces nor their side. In its own window the plate is
            // square; under the page it is the canvas's box (placed, below).
            // The format is the surfaces' (above): the helper's engine draws its plate in it.
            // The gamut is the wall's layer's primaries (6b-19): the helper's engine draws in them.
            m["target"] = ["kind": "surfaces", "ids": surfaces.map { IOSurfaceGetID($0) }, "format": format, "gamut": gamut]
            m["width"] = options.size
            m["height"] = options.size
            m["dpr"] = 1
            send(m)
            stage("engineOpen")
        case "close":
            // The helper ends the engine and keeps its process (13-native-6b-13); no frame is
            // asked for until an open's engine says `ready`, so the wall keeps the last one.
            closes += 1
            engineReady = false
            frames.async { [weak self] in self?.asking = false }
            engineOpen = false
            heldOpen = nil
            // The Preview is put away with its engine (leaving the Design desk, or the wall
            // coming down): the wall's plate shows again where the sheet was.
            if options.draft {
                frames.async { [weak self] in self?.unveilOwed = false }
                under?.show(false)
            }
            sendLine(line)
        case "rect":
            // The page's canvas box (13-native-6b-14): this app's own word, never the helper's.
            placed(PlatePlace.parse(m))
        case "record":
            // This app's own, not the engine's: the take is made here, from the surfaces.
            if m["on"] as? Bool == false {
                endTake { [weak self] stats in
                    var said = stats
                    said["type"] = "recorded"
                    self?.say(said)
                }
            } else {
                // A press from a page that lost count (it was reloaded mid-take) finds the take
                // already running: it is told so as a `recording`, not refused, so its button
                // shows the take and its next press ends it, instead of a refusal on every press.
                if let running = takeURL, recorder != nil {
                    say(["type": "recording", "path": running.path, "hdr": format == "rgba16float"])
                } else {
                    let url = SavedFiles.destination(suggested: "ChromaGlass take.mp4", in: folder())
                    if let problem = startTake(to: url, withSound: m["sound"] as? Bool ?? true) { say(["type": "recorded", "error": problem]) } else { say(["type": "recording", "path": url.path, "hdr": format == "rgba16float"]) }
                }
            }
        case "filmPlay":
            // This app's own (macWire's MAC_APP_WORDS): the desk's film transport, which the
            // app's decoder follows. The helper never hears it; it gets the frames (tick).
            // Under the harness's `--film` that film is the one shown, so no second decoder.
            // `follow` is the frames queue's (tick reads its frames there), so it hears there too.
            // A dropped film is looked for on the drag pasteboard first, here on the main thread
            // which owns it (PickedFiles.lookForDropped, 13-native-6b-3f).
            if film == nil { PickedFiles.lookForDropped(m["src"] as? [String: Any]) }
            if film == nil { frames.sync { follow.heard(m) }; filmShown() }
        case "still":
            // The helper's grab, written by the helper to the file named here.
            guard engineReady else { say(["type": "still", "error": "no engine to grab a frame from"]); return }
            let url = SavedFiles.destination(suggested: "ChromaGlass still.png", in: folder())
            grabFor.append(url.path)
            send(["grab": url.path])
        default:
            if type == "film", film != nil { pageFilmLines += 1; return }
            // The stage is the app's to act on under the page (13-native-1h-2, `stage`
            // above): the surfaces must become its size before the engine's canvas does, so
            // the line is kept and not passed on as it came. In its own window the plate has
            // no box to leave, and the line goes to the engine like any other.
            if options.under {
                switch PlateStage.word(m) {
                case .other: break
                case .lifted: staged(nil, by: m); return
                case .at(let width, let height): staged((width, height), by: m); return
                }
            }
            if engineReady { sendLine(line) } else if waiting.count < 1000 { waiting.append(line) } else { dropped += 1 }
        }
    }

    /// The page's canvas box: the layer moved to it, and the helper's engine opened at its
    /// size or resized to it (see the type's comment). Outside the under mode only kept, for
    /// the results.
    private func placed(_ given: PlatePlace?) {
        guard let p = given else { dropped += 1; return }
        let moved = p != place
        place = p
        guard options.under else { return }
        under?.put(p)
        // An open is always at the box's pixels: its engine starts with no stage and the
        // helper checks its canvas against the surfaces as it opens. A stage held from
        // before (a page that rebuilt its plate with the wall still up) follows at `ready`.
        let px = heldOpen != nil ? p.pixels(scale: pageDpr) : PlateStage.pixels(stage: stage, box: p.pixels(scale: pageDpr), inside: options.draft)
        if var m = heldOpen {
            heldOpen = nil
            if !fits(px), !makeSurfaces(width: px.width, height: px.height) { errors.append("no surfaces of \(px.width)×\(px.height)"); return }
            m["target"] = ["kind": "surfaces", "ids": surfaces.map { IOSurfaceGetID($0) }, "format": format]
            m["width"] = p.width
            m["height"] = p.height
            m["dpr"] = pageDpr
            engineOpen = true
            frames.sync { resizing = false }
            // The open names this set, and the helper looks its ids up only seconds from now,
            // after its engine has started: the set is held until that open is answered,
            // whatever is put in its place meanwhile (13-native-6b-27).
            named.name(surfaces)
            send(m)
            stage("engineOpen")
            // The Preview comes up with its engine: its layer in place so its clock runs,
            // under a black sheet until this engine's first frame is on it.
            if options.draft {
                frames.sync { unveilOwed = true }
                under?.show(true)
            }
        } else if moved, engineOpen, engineReady, !fits(px) {
            // Only once the helper has answered the open (13-native-6b-27). Until then it is
            // starting its engine and takes no line, so a box of another size is kept in
            // `place` and nothing more: a set made now would be a resize queued behind the
            // open, and every one but the last would name surfaces already let go. The
            // helper's `ready` brings it to the latest box with one resize (`fitToPlace`).
            // The fit is that one function's now (13-native-1h-2), so a stage's pixels and
            // its line are worked out in one place; its own guards are these again.
            fitToPlace()
        } else if moved, engineOpen, engineReady, stage != nil {
            // The box moved under a stage whose surfaces still fit (the wall's pixels do not
            // follow the laptop's window): no resize, but the engine maps a pointer through
            // the box its canvas lies in, which a resize would have told it and now nothing
            // does. Told alone, as the helper's own resize tells it.
            send(["type": "rect", "rect": ["left": 0, "top": 0, "width": p.width, "height": p.height]])
        }
    }

    private func folder() -> URL {
        savedFolder ?? FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first ?? FileManager.default.temporaryDirectory
    }

    /// A take into `url`, or why not. The surfaces' own size and format: a half-float
    /// surface makes an HDR take. At the display's own top rate, the most frames it can see.
    private func startTake(to url: URL, withSound: Bool = true) -> String? {
        guard recorder == nil else { return "a take is already being made" }
        guard let first = surfaces.first else { return "no surfaces" }
        let fps = Double((window?.screen ?? NSScreen.main)?.maximumFramesPerSecond ?? 60)
        do {
            let stepped = options.filmStep > 0
            recorder = try SurfaceRecorder(url: url, width: IOSurfaceGetWidth(first), height: IOSurfaceGetHeight(first), half: format == "rgba16float", p3: gamut == "p3", fps: stepped ? options.filmStep : max(30, fps), stepped: stepped, withSound: withSound)
            takeURL = url
            frames.async { [weak self] in self?.recording = true }
            return nil
        } catch {
            return "\(error)"
        }
    }

    /// Ends the take; `done` hears what it was, on the main thread, once the file is closed.
    private func endTake(_ done: @escaping ([String: Any]) -> Void) {
        guard let r = recorder else { done(["error": "no take is being made"]); return }
        recorder = nil
        takeURL = nil
        frames.async { [weak self] in self?.recording = false }
        r.finish { [weak self] stats in
            self?.takes.append(stats)
            done(stats)
        }
    }

    /// A line to the page as if the helper said it (a refusal of this app's own).
    private func say(_ m: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: m), let line = String(data: data, encoding: .utf8) else { return }
        tell(line, type: m["type"] as? String ?? "")
    }

    private func tell(_ line: String, type: String) {
        toPageCounts[type, default: 0] += 1
        if type == "ready" || type == "fault" { stage(type) }
        toPage?(line)
    }

    /// The helper's film switched with this app's decoder. The helper drops the frame it
    /// holds only when told the film is off (workerPictures' `film('none')`), and the page
    /// says so only when its own film stops; a film the page still plays but this app cannot
    /// open (an unnamed blob, a file the panel never saw) would otherwise leave
    /// the last film's frame on the plate. So each change of "this decoder has a film" is
    /// said to the helper, once the engine can hear it; a later engine hears it again
    /// (`followShown` is cleared on its `ready`).
    private func filmShown() {
        guard engineReady else { return }
        let showing = frames.sync { follow.showing }
        guard showing != followShown else { return }
        followShown = showing
        send(["type": "film", "kind": followShown ? "file" : "none"])
    }

    private func send(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
        write(data + Data([0x0a]))
    }

    /// A line from the page, unread: JSON.stringify never writes a raw newline, so it is one line.
    private func sendLine(_ line: String) {
        write(Data(line.utf8) + Data([0x0a]))
    }

    /// The throwing write, its error dropped: a helper that has just ended leaves a closed
    /// pipe, and between its end and the main thread hearing of it (`childEnded`) a line from
    /// the page or a finger can still arrive. `write(_:)` raises an Objective-C exception
    /// there, which nothing catches and which takes the app down, the wall with it; since the
    /// Preview has a helper of its own (13-native-6c-2) that is a second process whose end
    /// could do it. A line lost to a helper that is gone is nothing lost.
    private func write(_ data: Data) {
        writing.lock()
        defer { writing.unlock() }
        try? toChild.fileHandleForWriting.write(contentsOf: data)
    }

    /// The helper's output, on the reader's queue: a frame's answer goes to `frames` and on to
    /// the wall from there, without a turn through the main thread; every other line is the
    /// main thread's.
    private func heard(_ data: Data) {
        if data.isEmpty { return }
        pending.append(data)
        while let nl = pending.firstIndex(of: 0x0a) {
            let line = Data(pending[pending.startIndex..<nl])
            pending.removeSubrange(pending.startIndex...nl)
            guard let m = try? JSONSerialization.jsonObject(with: line) as? [String: Any] else { continue }
            if m["drawn"] is Int, m["type"] == nil {
                frames.async { [weak self] in self?.tookFrame(m) }
            } else {
                DispatchQueue.main.async { [weak self] in self?.took(m, line: line) }
            }
        }
    }

    /// The helper is up: frames from here, and the results after the seconds asked.
    private func begin() {
        // The wall's counts from here: the refreshes it saw while the helper built its pipelines were not missed by the plate.
        _ = wall.stateAndReset(true)
        started = CACurrentMediaTime()
        stage("begun")
        if options.wallClock {
            // The wall's link thread, once a refresh: one hop onto `frames`, no main thread.
            // The time is read here, on the link's own thread, so the gaps counted from it
            // (arrived) are the link's and not this queue's.
            wall.onRefresh = { [weak self] target, _ in
                let now = CACurrentMediaTime()
                self?.frames.async { self?.arrived(at: now); self?.tick(target: target, stamped: true) }
            }
        } else {
            // The display link of whichever view holds the layer; under the page, none until the
            // show's window took it (the next `ready` tries again, `begun` still false).
            guard let view = window?.contentView ?? under?.container else { return }
            let link = view.displayLink(target: self, selector: #selector(viewTick(_:)))
            link.add(to: .main, forMode: .common)
            viewLink = link
        }
        begun = true
        // The helper's lane, asked from here on its own period (54i-13f, `laneHeard`).
        if !laneAsking { laneAsking = true; askLane() }
        let step = options.filmStep
        frames.sync {
            asking = true
            if step > 0 {
                filmWarmFrames = Int((options.filmWarm * step).rounded())
                filmFrames = Int((options.recordSeconds * step).rounded())
            }
        }
        // A stepped film ends when its last frame is kept (tookFrame), however long that takes
        // in wall time; the timer here only catches one that stalls. It waits on progress, not on
        // a total: the first MacBook Pro run (13-native-film-1, 12-23) drew the page-mode wall at
        // 8.4 Hz, 3.7 frames a second, every frame clean (held 0, dropped 0), and a cap of ten times
        // the show time ended it at 430 of 600 kept frames, though it would have been whole in
        // 196 s. A stepped take does not care how slowly its frames come, only that they come, so
        // the film stalls when no frame at all was seen for `filmStallSeconds`.
        if step > 0 {
            // The first look waits twice as long: the warm-up's first frame can follow a grid build.
            DispatchQueue.main.asyncAfter(deadline: .now() + 2 * Self.filmStallSeconds) { [weak self] in self?.filmWatch(seen: 0) }
            if let url = options.record, recorder == nil, takes.isEmpty, let problem = startTake(to: url) {
                errors.append("record: \(problem)")
                filmEnd()
            }
            if options.page { DispatchQueue.main.asyncAfter(deadline: .now() + options.seconds) { [weak self] in self?.report() } }
            return
        }
        // A measuring run with a take reports once the take is whole, not before.
        let wait = options.page || options.record == nil ? options.seconds : max(options.seconds, options.recordSeconds + 0.5)
        DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in self?.report() }
        // `--record`: one take from here, of the seconds asked (the measuring run's report waits for it).
        if let url = options.record, recorder == nil, takes.isEmpty {
            if let problem = startTake(to: url) {
                errors.append("record: \(problem)")
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + options.recordSeconds) { [weak self] in self?.endTake { _ in } }
            }
        }
    }

    /// The stepped film is whole (or cannot be): no more asks, the take closed, the results
    /// written and the app gone, page mode included (main thread).
    private func filmEnd() {
        guard !filmDone else { return }
        filmDone = true
        stopAsking()
        if recorder != nil { endTake { [weak self] _ in self?.report() } } else { report() }
    }

    /// How long a stepped film may go without a single frame before it is called stalled. A
    /// frame at the slowest wall measured (8.4 Hz) comes every 0.12 s and the warm-up's first
    /// draw within a few seconds, so fifteen seconds with none is a stop, not a slow Mac.
    private static let filmStallSeconds: Double = 15

    /// The stepped film's stall watch (main thread): every `filmStallSeconds` it compares the
    /// frames seen with the last look, and ends the film when none came in between.
    private func filmWatch(seen last: Int) {
        guard !filmDone else { return }
        let seen = frames.sync { filmSeen }
        if seen == last { filmStalled(); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.filmStallSeconds) { [weak self] in self?.filmWatch(seen: seen) }
    }

    /// The stepped film's frames stopped coming long before it was whole.
    private func filmStalled() {
        guard !filmDone else { return }
        let (kept, wanted) = frames.sync { (filmKept, filmFrames) }
        errors.append("film: stalled after \(kept) of \(wanted) frames (none for \(Int(Self.filmStallSeconds)) s)")
        filmEnd()
    }

    /// No more asks: the clocks stopped, and `frames` told (main thread).
    private func stopAsking() {
        wall.onRefresh = nil
        viewLink?.invalidate()
        frames.sync { asking = false }
    }

    private func took(_ m: [String: Any], line: Data) {
        if let type = m["type"] as? String {
            // Every `ready` answers one open, the oldest unanswered: the helper has looked that
            // open's surfaces up and holds them itself now (13-native-6b-27). Said here and
            // not under the guard below, because a second open's `ready` arrives with
            // `engineReady` already set by the first's.
            if type == "ready" { named.answered() }
            // The engine's own voice (page mode): the page hears every typed line as the
            // helper wrote it. Its `ready` starts the frames, and lets the waiting lines go;
            // a later engine's `ready` (a second open) lets its own lines go, on the same link.
            if type == "ready", !engineReady {
                engineReady = true
                // The canvas's box may have changed size while the open was unanswered, when no
                // resize was sent (`placed`): one resize now, to the latest box, before any frame
                // is asked (13-native-6b-27).
                fitToPlace()
                ready = m
                followShown = false
                for w in waiting { sendLine(w) }
                waiting = []
                // The desk's film, said again to this engine, and its held frame named again
                // on the next refresh (13-native-6b-3i).
                if film == nil { filmShown() }
                frames.async { [weak self] in self?.filmAgain = true }
                // `--film`: the desk's film on, as a file, for this engine (a reopen's too);
                // its frames follow on the refreshes (tick).
                if let film {
                    send(["type": "film", "kind": "file"])
                    film.play()
                }
                if !begun { begin() } else { frames.async { [weak self] in self?.asking = true } }
            } else if type == "fault", errors.count < 20, let e = m["message"] as? String {
                errors.append("fault: \(e)")
            }
            if let text = String(data: line, encoding: .utf8) { tell(text, type: type) }
        } else if let r = m["ready"] as? [String: Any] {
            ready = r
            begin()
        } else if m.keys.contains("resized") {
            // The helper's engine took the new size and the new surfaces: frames again.
            frames.async { [weak self] in self?.resizing = false }
            resizes += 1
            if !(m["resized"] is [String: Any]) { errors.append("resize: \(m["error"] ?? "none")") }
        } else if m.keys.contains("grab") {
            // The answer to `--grab` or to a page's `still`: the engine's own frame, read
            // through its copy texture. Answers come in the order the grabs were sent.
            let still: String? = grabFor.isEmpty ? nil : grabFor.removeFirst()
            if let g = m["grab"] as? [String: Any] {
                grabs.append(g)
                if let path = still { say(["type": "still", "path": path, "width": g["width"] ?? 0, "height": g["height"] ?? 0, "lit": g["lit"] ?? 0, "ms": g["ms"] ?? 0]) }
            } else {
                errors.append("grab: \(m["error"] ?? "none")")
                if let path = still { say(["type": "still", "path": path, "error": "\(m["error"] ?? "no frame")"]) }
            }
            if let f = m["film"] as? [String: Any] { filmHeard = f }
        } else if let l = m["lane"] as? [String: Any] {
            // The helper's answer to `askLane` (54i-13f): kept whole, with the time it came.
            laneHeard = l; laneAt = CACurrentMediaTime(); laneAnswers += 1
        } else if let e = m["error"] as? String {
            errors.append(e)
            if ready.isEmpty { report() }
        } else if let e = m["gpuError"] as? String, errors.count < 20 {
            errors.append(e)
        }
    }

    /// A frame finished on the helper's GPU (on `frames`): to the wall at once.
    private func tookFrame(_ m: [String: Any]) {
        guard let i = m["drawn"] as? Int, let at = asked[i] else { return }
        keep(&turns, (CACurrentMediaTime() - at) * 1000)
        if let e = m["encodeMs"] as? Double { keep(&encodes, e) }
        if let g = m["gpuGapMs"] as? Double { keep(&gpuGaps, g) }
        asked[i] = nil
        // Not drawn at all (no engine, or its device lost): the surface may hold an older
        // frame than the wall's, so it is not put up; the wall keeps the one it has.
        if m["kept"] as? Bool == true {
            kept += 1
            return
        }
        drawn += 1
        // The time the engine drew this frame at (the helper's clock): the frame clock's gaps.
        if let t = m["ts"] as? Double {
            if lastFrameTime > 0 { keep(&frameGaps, t - lastFrameTime) }
            lastFrameTime = t
        }
        // In the order asked: the helper's queue finishes frames in the order submitted.
        // The surface's own size: the square, or the page's canvas under the page.
        carried[i] = wall.push(surfaces[i], visibleWidth: Int32(IOSurfaceGetWidth(surfaces[i])), visibleHeight: Int32(IOSurfaceGetHeight(surfaces[i])))
        // The projector's wall takes the same surface (13-native-1h): no copy, and its number
        // is kept beside this wall's, so the surface is not drawn into while either shows it.
        // The helper says the size of the engine's canvas with every frame (13-native-1h-2):
        // kept for the report, and told to the fed wall before the push, since the surface's
        // own size says only what the frame was drawn up to.
        if let c = m["canvas"] as? [Int], c.count == 2 {
            canvas = (c[0], c[1])
            feed?.drew(c[0], c[1])
        }
        if let feed, i < fedCarried.count { fedCarried[i] = feed.push(surfaces[i]) }
        shown = i
        if unveilOwed {
            unveilOwed = false
            DispatchQueue.main.async { [weak self] in self?.under?.unveil() }
        }
        // A stepped film keeps only the frames after its warm-up, up to its length; the frame
        // that makes it whole hands the take to the main thread to close (filmEnd).
        var keepThis = recording
        if options.filmStep > 0 {
            filmSeen += 1
            keepThis = recording && !filmEnded && filmSeen > filmWarmFrames
            if keepThis {
                filmKept += 1
                if m["drew"] as? Bool == false { filmHeld += 1 }
                if filmKept >= filmFrames {
                    filmEnded = true
                    asking = false
                }
            }
        }
        // A take copies the frame the wall was handed, and holds the surface until it has
        // (13-native-9). The recorder is the main thread's and `holding` is this queue's, so
        // the surface leaves the rotation here, before the hop, and comes back only through
        // this queue: a frame asked meanwhile goes to another surface, never into this one.
        if keepThis {
            holding.insert(i)
            let surface = surfaces[i], at = CACurrentMediaTime()
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                let back: () -> Void = { [weak self] in
                    guard let self else { return }
                    self.frames.async { _ = self.holding.remove(i) }
                }
                // Let go at once (no take now, the copies behind, the take closing): back at once.
                if !(self.recorder?.push(surface, at: at, release: { back() }) ?? false) { back() }
                // After its push, so the take holds the last frame before it closes.
                if self.options.filmStep > 0, self.frames.sync(execute: { self.filmEnded }) { self.filmEnd() }
            }
        }
        // The stream copies the frame the wall was handed too (13-native-9c), at its own rate:
        // the streamer says whether it wants one now (its outputs' frame rate, and never while
        // its last copy is still on the GPU), so a 120 Hz wall streaming at 30 hands it one
        // frame in four. Its copy runs on the streamer's queue, not main, so this needs no hop;
        // the surface leaves the rotation here and comes back only through this queue, as a take's does.
        if let streamer, streamer.wants(at: CACurrentMediaTime()) {
            streamHeld.insert(i)
            let back: () -> Void = { [weak self] in
                guard let self else { return }
                self.frames.async { _ = self.streamHeld.remove(i) }
            }
            if !streamer.push(surfaces[i], p3: gamut == "p3", at: CACurrentMediaTime(), release: back) {
                streamHeld.remove(i)
            }
        }
    }

    /// A second wall for this plate's frames (PLAN 13-native-1h): the projector drawn by
    /// Metal, which until now only showed what the page read back from its own canvas, and
    /// under this plate the page draws nothing, so the wall stayed black (read on the show
    /// Mac, 2026-12-24). The wall is handed each finished surface as this plate's own layer
    /// is: the same IOSurface, no copy, at the plate's own pixels. Nil stops it. Set from
    /// the main thread and waited for, so a wall that is closing is never handed a frame
    /// after this returns; `frames` waits on nothing of the main thread's, so the wait is short.
    ///
    /// The fed wall is the plate's clock too while it is fed (13-native-1h-2h): its refresh
    /// asks for the frames, the laptop's does not, so a 60 Hz projector is drawn 60 frames a
    /// second and not the laptop's 120, half of which it dropped while the engine gave up
    /// pixels to keep up (`PlateClock`). Not under `--clock view`, which is the control.
    func feedWall(_ to: PlateFeed?) {
        let timed = options.wallClock ? to : nil
        frames.sync {
            feed?.clock(nil)
            feed = to
            fedCarried = Array(repeating: 0, count: carried.count)
            clock.feed(timed != nil, at: CACurrentMediaTime())
        }
        timed?.clock({ [weak self] target in
            self?.frames.async { self?.tick(target: target, stamped: true, from: .fed) }
        })
        // A wall that is gone takes its stage with it (13-native-1h-2). The page says so
        // itself when its wall closes, but a page that began again never does (its wall is
        // closed for it, ShowWindow), and a stage kept past its wall would hold the laptop's
        // plate at a projector's pixels with nothing to show them on. Said twice, the second
        // finds nothing owed. A plate that has ended is left as it is (`fitToPlace` guards).
        if to == nil, stage != nil { staged(nil, by: nil) }
    }

    /// The stream's encoder for this plate's frames (13-native-9c): the show window's
    /// `LiveHost.streamer`, or nil to stop handing frames. Told on `frames`, where the handler reads it.
    func streamTo(_ s: SurfaceStreamer?) {
        frames.async { [weak self] in
            guard let self else { return }
            self.streamer = s
        }
    }

    /// The control clock (`--clock view`): the view's link on the main thread, unstamped.
    @objc private func viewTick(_ link: CADisplayLink) {
        let target = link.targetTimestamp
        frames.async { [weak self] in self?.tick(target: target, stamped: false) }
    }

    /// The display's refresh (on `frames`): a frame asked for, if fewer than `inFlight` are on
    /// their way, into a surface the wall is done with and no asked frame is headed for. One a
    /// refresh, so the helper is never asked ahead of the screen. A stamped ask carries the
    /// refresh's target time and when it was sent, in milliseconds on CACurrentMediaTime's clock.
    private func tick(target: CFTimeInterval, stamped: Bool, from link: PlateClock.Link = .own) {
        // A fed wall's refresh asks while it is fed, and this plate's own only when none is or the fed one has gone quiet.
        guard clock.asks(link, at: CACurrentMediaTime()) else { return }
        // Page mode between an engine's close and the next one's `ready`: nothing to draw with.
        // A resize asked under the page and not yet answered: no frame into a surface of the wrong size.
        guard asking, !resizing else { return }
        refreshes += 1
        if lastTarget > 0 { keep(&refreshGaps, (target - lastTarget) * 1000) }
        lastTarget = target
        // `--film`: the film's frame due at this refresh, named before any frame is asked, so a
        // frame the plate could not draw in time is replaced and counted (the helper's `skipped`).
        // Named here on `frames`, with the display link's own target time, so the film's frame
        // and the ask that draws it share one refresh; the report reads its counts through `frames`.
        // The desk's own film (`filmPlay`, `follow`, also only this queue's) when no `--film` overrides it.
        if filmAgain {
            filmAgain = false
            let held = film != nil ? film?.again(forHostTime: target) : follow.again(forHostTime: target)
            if let held { send(held) }
        }
        let picture = film != nil ? film?.picture(forHostTime: target) : follow.picture(forHostTime: target)
        if let picture { send(picture) }
        guard asked.count < options.inFlight else { return }
        // A stepped film asks its next frame only once the take has copied the last: each frame
        // is a step of show time, and one drawn while the recorder is behind would be lost to it.
        if options.filmStep > 0, !holding.isEmpty { busyWaits += 1; return }
        // The oldest surface first, so the one the wall shows now is the last one reused, and
        // never one that a wall still has on its way to the glass. With a second wall fed
        // (13-native-1h) the rule reads each wall's numbers against that wall's own busy
        // list: `PlateWalls.free` in the core, where `npm run macshell` holds its known answers.
        var numbers = [carried], busy = [Set(wall.busy().map { $0.uint32Value })]
        if let feed { numbers.append(fedCarried); busy.append(feed.busy()) }
        let taken = Set(asked.keys).union(holding).union(streamHeld)
        guard let free = PlateWalls.free(carried: numbers, busy: busy, taken: taken) else { busyWaits += 1; return }
        let now = CACurrentMediaTime()
        asked[free] = now
        send(stamped ? ["draw": free, "vsync": target * 1000, "sent": now * 1000] : ["draw": free])
    }

    /// A list of samples kept to its newest few thousand: page mode reports for as long as the show plays.
    private func keep(_ a: inout [Double], _ v: Double) {
        a.append(v)
        if a.count > 8192 { a.removeFirst(4096) }
    }

    private func median(_ a: [Double]) -> Double {
        let s = a.sorted()
        return s.isEmpty ? 0 : s[s.count / 2]
    }

    /// The first time a stage of this run's start is reached, in seconds since `start()`
    /// (`stages`). Main thread.
    private func stage(_ name: String) {
        if stages[name] == nil { stages[name] = ((CACurrentMediaTime() - launchedAt) * 1000).rounded() / 1000 }
    }

    /// One refresh of the wall's link arrived at `now`, a time read on the link's own thread:
    /// its gap from the one before goes into the counts (`arrivalWidths`). On `frames`.
    private func arrived(at now: Double) {
        if lastArrival > 0 {
            let gap = now - lastArrival
            arrivalWidths[gap < 0.012 ? 0 : gap < 0.025 ? 1 : gap <= 0.05 ? 2 : 3] += 1
            if gap > 0.05 { arrivalStallSeconds += gap }
            arrivalLongest = max(arrivalLongest, gap)
        }
        lastArrival = now
    }

    /// What a page run that has not begun is waiting for, in words, from the stages it has
    /// reached (main thread). The order is the order a start goes in: the helper runs, the
    /// page sends its open, under the page it then sends its canvas box, the open goes on to
    /// the helper with surfaces of that box, and the helper's engine answers `ready`.
    private func waitingFor() -> String {
        if helperEnded { return "nothing: the helper ended" }
        if stages["fault"] != nil { return "nothing: the helper's engine faulted (see errors)" }
        if stages["pageOpen"] == nil { return "the page's open" }
        if options.under, stages["pageRect"] == nil { return "the page's canvas box (rect)" }
        if stages["engineOpen"] == nil { return "the open sent on to the helper" }
        return "the engine's ready"
    }

    /// A page run whose engine has not said `ready` writes where it stands, every `--seconds`,
    /// to `<out>-waiting.json` beside the report (13-native-6b-14l). The report itself is
    /// first asked for by `begin()`, which only a `ready` reaches, and `childEnded` writes one
    /// when the helper dies; a run stuck between the two wrote nothing, which is how the debug
    /// app's `--under-page` left no file on the MacBook Pro for the readings of 6c and 6c-2:
    /// its helper faulted at the open and lived on. Its own file, so that a run which does
    /// begin leaves the report exactly as it was, and a script that waits for the report
    /// still waits for a plate that drew. Not for the Preview's draft plate, whose engine is
    /// closed most of the time by design. Main thread.
    private func reportWaiting() {
        guard options.page, !options.draft, !begun, !helperEnded else { return }
        var wallState: [String: Any] = [:]
        for (k, v) in wall.stateAndReset(false) { wallState[k] = v }
        let out: [String: Any] = [
            "waiting": true, "waitingFor": waitingFor(), "seconds": CACurrentMediaTime() - launchedAt,
            "launch": stages, "under": options.under, "errors": errors,
            "fromPage": fromPageCounts, "toPage": toPageCounts, "held": waiting.count, "dropped": dropped,
            "wall": wallState, "windows": windowsNow(), "appActive": NSApp.isActive,
        ]
        let name = options.out.deletingPathExtension().lastPathComponent + "-waiting.json"
        if let data = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: options.out.deletingLastPathComponent().appendingPathComponent(name))
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + options.seconds) { [weak self] in self?.reportWaiting() }
    }

    /// The app's windows as the screen has them now (main thread): which is the plate's own,
    /// where each sits, its level, and whether the system counts any of it as visible. A
    /// plate drawn into a window that another covers whole is presented at whatever pace the
    /// system gives a window nobody can see (13-native-6b-22), so a report says which it was.
    private func windowsNow() -> [[String: Any]] {
        NSApp.windows.map { w -> [String: Any] in
            let f = w.frame
            let frame: [Double] = [f.origin.x, f.origin.y, f.width, f.height].map { Double($0).rounded() }
            return [
                "title": w.title, "frame": frame, "level": w.level.rawValue, "visible": w.isVisible,
                "occluded": !w.occlusionState.contains(.visible), "key": w.isKeyWindow, "plate": w === window,
            ]
        }
    }

    /// What `frames` counted, read once for a report (main thread).
    private struct FrameCounts {
        var drawn = 0, kept = 0, busyWaits = 0, refreshes = 0
        var shown: Int?
        var encodes: [Double] = [], gpuGaps: [Double] = [], turns: [Double] = []
        var refreshGaps: [Double] = [], frameGaps: [Double] = []
    }

    private func counts() -> FrameCounts {
        frames.sync {
            FrameCounts(drawn: drawn, kept: kept, busyWaits: busyWaits, refreshes: refreshes, shown: shown,
                        encodes: encodes, gpuGaps: gpuGaps, turns: turns, refreshGaps: refreshGaps, frameGaps: frameGaps)
        }
    }

    /*
     * The frame clock (13-native-7), from the gaps between the times the helper's engine drew
     * its frames at. On the display's clock every gap is a whole number of refreshes: one at
     * the screen's rate, two when the GPU took longer than a refresh. `onGrid` is the share of
     * gaps within half a millisecond of a whole number (at least one) of the refresh measured
     * from the link's own target times; `short` counts gaps under half a refresh, two frames
     * for one refresh, which the screen cannot show (what 13-native-120c saw at 133.5 a second
     * on a 120 Hz screen). The control clock's times are the helper's own at each ask's
     * arrival, off the grid by the pipe's jitter, so its `onGrid` is the before.
     */
    private func frameClock(_ c: FrameCounts, skip: ([Double]) -> [Double]) -> [String: Any] {
        let refresh = median(skip(c.refreshGaps))
        let gaps = skip(c.frameGaps)
        var onGrid = 0, short = 0
        for g in gaps {
            guard refresh > 0 else { break }
            let k = (g / refresh).rounded()
            if k >= 1, abs(g - k * refresh) < 0.5 { onGrid += 1 }
            if g < refresh / 2 { short += 1 }
        }
        return [
            "clock": options.wallClock ? "wall" : "view",
            "refreshMs": refresh, "displayHz": refresh > 0 ? 1000 / refresh : 0,
            "refreshes": c.refreshes, "frameGaps": gaps.count, "frameGapMs": median(gaps),
            "onGrid": gaps.isEmpty ? 0 : Double(onGrid) / Double(gaps.count), "short": short,
            "framesPerRefresh": c.refreshes > 0 ? Double(c.drawn + c.kept) / Double(c.refreshes) : 0,
        ]
    }

    private func report() {
        // The measuring run's take is closed before the results are written, so they carry it.
        // A stepped film closes its own take when it is whole (filmEnd).
        if !options.page, recorder != nil, options.filmStep == 0 {
            endTake { [weak self] _ in self?.report() }
            return
        }
        // Page mode keeps drawing after each report; the measuring run stops here.
        if !options.page || helperEnded || filmDone { stopAsking() }
        let c = counts()
        let filmCounts: [String: Any] = frames.sync {
            ["fps": options.filmStep, "warm": filmWarmFrames, "wanted": filmFrames, "seen": filmSeen, "kept": filmKept, "held": filmHeld, "whole": filmEnded]
        }
        let drewAt = frames.sync { canvas }
        let seconds = started > 0 ? CACurrentMediaTime() - started : 0
        // The first frames build pipelines; the medians are of the rest.
        let skip = { (a: [Double]) in Array(a.dropFirst(min(10, a.count / 4))) }
        var wallState: [String: Any] = [:]
        for (k, v) in wall.stateAndReset(false) { wallState[k] = v }
        // A refresh the wall took nothing new on is a missed refresh: the cadence a viewer sees.
        let vsyncs = (wallState["vsyncs"] as? NSNumber)?.doubleValue ?? 0
        let repeats = (wallState["repeats"] as? NSNumber)?.doubleValue ?? 0
        let canvasRect: [Double] = place.map { [$0.left, $0.top, $0.width, $0.height] } ?? []
        let layerFrame: [Double] = under?.layerFrame ?? []
        let surfacePixels: [Int] = surfaces.first.map { [IOSurfaceGetWidth($0), IOSurfaceGetHeight($0)] } ?? []
        let drawablePixels: [Double] = under?.drawableSize ?? []
        let headroomScreen = window?.screen ?? under?.container.window?.screen ?? NSScreen.main
        var out: [String: Any] = [
            "grid": options.grid, "size": options.size, "steps": options.steps, "inFlight": options.inFlight, "seconds": seconds,
            "frames": c.drawn, "framesPerSecond": seconds > 0 ? Double(c.drawn) / seconds : 0,
            "refreshHz": vsyncs > 0 && seconds > 0 ? vsyncs / seconds : 0,
            "missedPerMinute": seconds > 0 ? repeats * 60 / seconds : 0,
            "encodeMs": median(skip(c.encodes)), "gpuFrameMs": median(skip(c.gpuGaps)), "askedToDrawnMs": median(skip(c.turns)),
            "frameClock": frameClock(c, skip: skip),
            "busyWaits": c.busyWaits, "ready": ready, "errors": errors,
            "wall": wallState.filter { JSONSerialization.isValidJSONObject([$0.value]) },
            "page": options.page,
            "fromPage": fromPageCounts, "toPage": toPageCounts,
            "reopens": reopens, "closes": closes, "kept": c.kept, "dropped": dropped, "waiting": waiting.count,
            "format": format, "gamut": gamut, "upscale": options.upscale, "metalFX": options.metalFX, "headroom": Double(headroomScreen?.maximumPotentialExtendedDynamicRangeColorComponentValue ?? 1),
            "extendedRange": wall.extendedRange,
            "film": (film.map { f in ["source": frames.sync { f.counts }, "helper": filmHeard, "pageFilmLines": pageFilmLines] as [String: Any] } as Any?) ?? NSNull(),
            "follow": frames.sync { follow.counts },
            "grabs": grabs.suffix(3).map { g in g.filter { $0.key != "thumb" } },
            // Under the page (6b-14): where the page said its canvas is, where the layer is in
            // the web view's own points, the surfaces' and the drawable's pixels, the resizes.
            "under": options.under, "resizes": resizes,
            // The stage the page asked for, held here (13-native-1h-2), or null with no wall up:
            // beside `surfacePixels` it says whether the plate is drawn at the wall's size.
            "stage": stage.map { [$0.width, $0.height] as Any } ?? NSNull(),
            // The engine's canvas on the last frame drawn: a share of the stage when its governor
            // has stepped the plate down, drawn up over the surface by the helper.
            "canvas": drewAt.map { [$0.width, $0.height] as Any } ?? NSNull(),
            // The Preview's plate (6c-2): which plate these numbers are, and whether it is up.
            "draft": options.draft, "showing": under?.showing ?? false,
            "canvasRect": canvasRect, "layerFrame": layerFrame,
            "surfacePixels": surfacePixels, "drawablePixels": drawablePixels,
            // The bytes in one row of a surface, read from the surface (13-native-6b-25), so a
            // reading on a Mac can show the row is a whole one at whatever width the window has.
            "surfaceRow": surfaces.first.map { IOSurfaceGetBytesPerRow($0) } ?? 0,
            "takes": takes.filter { JSONSerialization.isValidJSONObject($0) }, "recording": recorder != nil,
            // The stepped film (`--film-step`), or null for a take at the screen's pace.
            "steppedFilm": options.filmStep > 0 ? filmCounts as Any : NSNull(),
            // What the helper's lane held at its last answer (54i-13f): the ear's hops and the
            // tap's age are `lane.fingers` once a page drives it. `laneAge` is how many seconds
            // ago that answer came (null before the first), `laneAnswers` how many have.
            "lane": laneHeard,
            "laneAge": laneAt > 0 ? CACurrentMediaTime() - laneAt as Any : NSNull(),
            "laneAnswers": laneAnswers,
        ]
        // What tells a slow wall's causes apart (13-native-6b-22): how the start went, which
        // window the plate was in and whether the screen was showing it, and how the wall's
        // refreshes arrived (evenly, or in bursts between stalls; see `arrivalWidths`).
        out["launch"] = stages
        out["windows"] = windowsNow()
        out["appActive"] = NSApp.isActive
        out["refreshArrivals"] = frames.sync { () -> [String: Any] in
            ["gaps": arrivalWidths.reduce(0, +), "under12ms": arrivalWidths[0], "from12to25ms": arrivalWidths[1],
             "from25to50ms": arrivalWidths[2], "over50ms": arrivalWidths[3],
             "over50msSeconds": (arrivalStallSeconds * 1000).rounded() / 1000, "longestMs": (arrivalLongest * 1000).rounded()]
        }
        if let data = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]) {
            try? data.write(to: options.out)
        }
        if let url = options.png, let i = c.shown { writePNG(surfaces[i], to: url) }
        // The next report carries this grab's answer (the helper answers between frames).
        if let url = options.grab, engineReady {
            grabFor.append(nil)
            send(["grab": url.path])
        }
        // Page mode plays on with the show: the results are written again every `seconds`,
        // counted from the first ready, and the helper ends when the app does (its input closes).
        if options.page, !filmDone {
            if begun, !helperEnded { DispatchQueue.main.asyncAfter(deadline: .now() + options.seconds) { [weak self] in self?.report() } }
            return
        }
        send(["quit": true])
        wall.close()
        finished(errors.isEmpty && c.drawn > 0 ? 0 : 1)
    }

    /// The surface's own bytes, as the wall reads them: the frame on the layer, not a copy made
    /// for showing. (A capture of the window itself needs Screen Recording, which a run from a
    /// shell may not have.)
    private func writePNG(_ surface: IOSurfaceRef, to url: URL) {
        IOSurfaceLock(surface, .readOnly, nil)
        defer { IOSurfaceUnlock(surface, .readOnly, nil) }
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface), row = IOSurfaceGetBytesPerRow(surface)
        let data = Data(bytes: IOSurfaceGetBaseAddress(surface), count: row * h)
        // A half-float surface (6b-9) is RGBA halves in extended sRGB, or extended Display P3
        // when the wall is P3 (6b-19); ImageIO writes it as a 16-bit PNG, values past 1 clipped
        // (a PNG has no headroom) and tagged with that space, which is enough to see it.
        let half = IOSurfaceGetPixelFormat(surface) == 0x5247_6841
        let info = half
            ? CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue | CGBitmapInfo.floatComponents.rawValue | CGBitmapInfo.byteOrder16Little.rawValue)
            : CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        let halfSpace = gamut == "p3" ? CGColorSpace.extendedDisplayP3 : CGColorSpace.extendedSRGB
        let space = half ? (CGColorSpace(name: halfSpace) ?? CGColorSpaceCreateDeviceRGB()) : CGColorSpaceCreateDeviceRGB()
        guard let provider = CGDataProvider(data: data as CFData),
              let image = CGImage(width: w, height: h, bitsPerComponent: half ? 16 : 8, bitsPerPixel: half ? 64 : 32, bytesPerRow: row, space: space, bitmapInfo: info, provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
              let dest = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil) else { return }
        CGImageDestinationAddImage(dest, image, nil)
        CGImageDestinationFinalize(dest)
    }

    private func childEnded(_ status: Int32) {
        if options.page {
            // The show plays on without its plate; the results say when and why.
            helperEnded = true
            named.ended()
            errors.append("the helper ended (\(status)) after \(counts().drawn) frames")
            report()
            // The Preview's helper went with its plate up: its layer is put away and the sheet
            // over the wall's plate comes off, so the box shows the wall's plate through the
            // page rather than black until the desk leaves Preview.
            if options.draft { under?.show(false) }
            // The performer's choice or the default (13-native-6b-14e): this build is refused,
            // so its next launch plays the page's own plate rather than meet the same end, and
            // the build after it tries again (PlateChoice). This launch gets its plate back
            // too: the page's engine was given to the helper at its first open, so AppDelegate
            // (told below) reloads the page without the Metal plate's doors and the page opens
            // its own engine, with a short note saying why (PlateFallback). A helper that ends
            // with 0 was let go (its input closed as the app quits), not failed.
            if options.chosen, status != 0 { PlateByMetalChoice.refuse("its helper ended (\(status)) after \(drawn) frames") }
            onEnded?(status)
            return
        }
        if begun, counts().drawn == 0 {
            errors.append("the helper ended (\(status)) before it drew a frame")
            report()
        }
    }
}

/// The window's view: the wall's layer, its drawable the size of the frames, so the wall
/// presents them pixel for pixel and the numbers are the plate's, not a scaler's.
private final class DawnPlateView: NSView {
    init(layer metal: CAMetalLayer, pixels: CGFloat) {
        super.init(frame: .zero)
        wantsLayer = true
        layer = metal
        metal.drawableSize = CGSize(width: pixels, height: pixels)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }
}
#endif
