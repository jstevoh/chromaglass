#if canImport(AppKit)
import AppKit

/// What a run of the Dawn plate is asked for, and where the words come from: `Options`, a
/// value per run, and `options(packed:)`, which reads the launch's own words (or the
/// performer's choice) into one. Moved out of `DawnPlate.swift` word for word, no word of
/// access changed (PLAN 13-native-6b-22d).
///
/// Why it moved. `DawnPlate.swift` stood at 101,969 bytes, 431 under the 102,400
/// `npm run sizes` allows one file, so the next line added to the plate had to move
/// something out first. These two keep no state of the plate's and read none of it, which
/// makes them the one part of the class that could leave with nothing opened for it.
///
/// Where a comment below says "above", it means the head of `DawnPlate.swift`, where each
/// of these modes is told in full.
@available(macOS 14.0, *)
extension DawnPlate {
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
}
#endif
