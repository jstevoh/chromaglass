import Foundation
#if canImport(AppKit)
import AVFoundation
import CoreMedia
import CoreVideo
import IOSurface
#endif

/// A stepped film's asks (PLAN 13-native-film-1c and 1f): which helper frame comes next, and
/// whether the page must step its own show clock to it first. Pure state, kept on DawnPlate's
/// `frames` queue, apart from DawnPlate.swift so it can be read whole and because that file is
/// past the size it should grow at (`npm run sizes`).
///
/// What was wrong. A stepped film (`--film-step`) put the helper's engine on a fixed show
/// clock, one 1/fps tick a frame (13-native-film-1), and asked each frame on the wall's
/// refresh, once the take had copied the one before. Two things followed from that.
///
///  - In page mode the look is the page's: Evolve's drift, the look fades, the sequencer, a
///    song show, the blackout and the glides run in the web view, timed by the page's own show
///    clock (src/lib/showClock.ts), and that clock was still the wall's. The liquid moved one
///    frame of show a frame; a four-second fade took four seconds of the wall, which at the
///    MacBook Pro's page-mode rate (8.4 Hz, 3.7 frames a second, 12-23) is a fifteenth of a
///    second of film. So the page is told the film's rate (`stepped`) and is stepped to each
///    frame before the helper draws it (`showStep`, answered `showStepped` once the page's
///    timers fired, React committed and the ride was laid: src/components/plateMacStep.ts).
///  - One ask a refresh tied the film's pace to the wall's, 8.4 Hz on that Mac while the same
///    helper drew Classic at 119 frames a second, so a ten-second film took three minutes. A
///    stepped film does not show anything to anyone while it is made; it only needs each frame
///    drawn and copied. So the next frame is asked the moment the last one was handed over
///    (DawnPlate's `stepAsk`, called from the answer, the take's release and the page's
///    answer), and the refresh stays only as the fallback that frees a surface the wall held.
///
/// A page that never answers `stepped` (an older page, or one with no plate of its own) is
/// filmed as before, with its look on the wall's clock: `pageSteps` stays false and every
/// frame is drawn without a step. A page that answers -1 could not fix its clock and is
/// counted (`refused`). Frames drawn before the page answered are `behind`: the page's look
/// lagged them, which is fine inside the warm-up and is what the film's check bars after it.
struct FilmStep {
    enum Next: Equatable { case draw(Int), tellPage(Int), wait }

    let fps: Double
    /// The page fixed its show clock at the film's rate and steps it when told.
    private(set) var pageSteps = false
    /// The frame the page's clock stands at, from its last answer (-1 before any).
    private(set) var pageAt = -1
    /// A `showStep` is on its way to the page and not yet answered.
    private(set) var owed = false
    /// Frames asked of the helper so far, which is the next one's number: the helper's engine
    /// draws frame k at its clock's origin plus k/fps (it ticks before every draw but the first).
    private(set) var asked = 0
    private(set) var told = 0, answered = 0, behind = 0, refused = 0

    init(fps: Double) { self.fps = fps }

    /// The page's answer to `stepped`: the frame its fixed clock stands at, or -1.
    mutating func pageSays(_ frame: Int) {
        if frame >= 0 { pageSteps = true; pageAt = max(pageAt, frame) } else { refused += 1 }
    }

    /// The page's answer to `showStep`: the frame it now stands at, or -1 if it could not step.
    mutating func pageStepped(_ frame: Int) {
        owed = false
        answered += 1
        if frame >= 0 { pageAt = frame } else { pageSteps = false; refused += 1 }
    }

    /// What to do for the next frame: draw it, tell the page to step to it first, or wait for
    /// the page's answer. `tellPage` marks the step owed, so it is said once.
    mutating func next() -> Next {
        guard pageSteps, pageAt < asked else { return .draw(asked) }
        if owed { return .wait }
        owed = true
        told += 1
        return .tellPage(asked)
    }

    /// The frame `next` named was asked of the helper.
    mutating func drew() {
        if !pageSteps || pageAt < asked { behind += 1 }
        asked += 1
    }

    /// Show seconds of frame k from the clock's origin: when a film under `--film` is at.
    func seconds(_ k: Int) -> Double { Double(k) / fps }

    var counts: [String: Any] {
        ["steps": pageSteps, "at": pageAt, "asked": asked, "told": told, "answered": answered, "behind": behind, "refused": refused]
    }
}

#if canImport(AppKit)
/// `--film`'s frames for a stepped film (PLAN 13-native-film-1e): read in order and named by
/// the show time of the frame they go under, not by the wall's.
///
/// What was wrong. Under `--film` the film plays on an AVPlayer and each refresh names the
/// frame due at the display link's host time (FilmFrames.swift). A stepped film draws a frame
/// a fraction of a second of wall apart, or seconds when the encoder is slow, so the plate's
/// film ran at the wall's pace beside a liquid that ran at the show's: a ten-second film took
/// three minutes and the plate's film played three minutes of footage in it, or skipped most
/// of it. A film played as the show plays it must be at film second k/fps under frame k.
///
/// Why a reader and not the player. The player is a clock: it decodes ahead of real time and
/// drops what falls behind, and paused it hands out only the frame it stopped on. Seeking it
/// to every frame would work, at a decoder seek a frame (a long-GOP HEVC file decodes from its
/// last keyframe each time). An `AVAssetReader` decodes the track in presentation order, every
/// frame once, as fast as it is asked, which is exactly a stepped film's order. Its pixel
/// buffers are asked for as FilmFrames asks the player's (BGRA, global IOSurfaces), so the
/// helper imports them the same way, and the last `KEEP` are held so a surface named is not
/// rewritten before it is drawn. At the end it opens the file again and plays on from there,
/// as the player loops.
@available(macOS 14.0, *)
final class FilmSteps {
    private static let KEEP = 4
    private let url: URL
    private var reader: AVAssetReader?
    private var output: AVAssetReaderTrackOutput?
    /// The first frame read and not yet due.
    private var ahead: CMSampleBuffer?
    /// Show seconds at which this pass of the film began, and the end of the last frame read
    /// (film seconds): a pass's length once it ends.
    private var passStart = 0.0
    private var lastEnd = 0.0
    private var shownAt = -1.0
    private var ended = false
    private var kept: [CVPixelBuffer] = []
    private(set) var named = 0
    private(set) var idle = 0
    private(set) var loops = 0
    private(set) var failed: String?
    private(set) var size = CGSize.zero

    init(url: URL) { self.url = url }

    private func open() -> Bool {
        let asset = AVURLAsset(url: url)
        // The tracks load once, at the first picture; a local file answers at once.
        // The answer goes through a box, not a captured var: the completion is a Sendable
        // closure, which may not write a variable of the function that waits on it.
        final class Box: @unchecked Sendable { var track: AVAssetTrack? }
        let loaded = DispatchSemaphore(value: 0), box = Box()
        asset.loadTracks(withMediaType: .video) { t, _ in box.track = t?.first; loaded.signal() }
        loaded.wait()
        guard let track = box.track else { failed = "no video track in \(url.lastPathComponent)"; return false }
        let settings: [String: Any] = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferIOSurfacePropertiesKey as String: [kIOSurfaceIsGlobal as String: true],
            kCVPixelBufferMetalCompatibilityKey as String: true,
        ]
        let out = AVAssetReaderTrackOutput(track: track, outputSettings: settings)
        out.alwaysCopiesSampleData = false
        guard let r = try? AVAssetReader(asset: asset), r.canAdd(out) else { failed = "cannot read \(url.lastPathComponent)"; return false }
        r.add(out)
        guard r.startReading() else { failed = r.error?.localizedDescription ?? "cannot read \(url.lastPathComponent)"; return false }
        reader = r
        output = out
        return true
    }

    /// The film's frame under show second `s` as the engine's picture line, or nil when it is
    /// the frame already named (a 24 fps film under a 60 fps take names every second or third).
    /// `sentAt` is the line's `at`, the host time it is sent (CACurrentMediaTime, seconds).
    func picture(atShowSeconds s: Double, sentAt: CFTimeInterval) -> [String: Any]? {
        guard failed == nil else { return nil }
        if reader == nil, !ended, !open() { return nil }
        var due: CMSampleBuffer?
        var dueAt = shownAt
        while !ended {
            if ahead == nil { ahead = output?.copyNextSampleBuffer() }
            guard let next = ahead else {
                // The end of a pass: on from the start, as the player loops. A film whose frames
                // have no length cannot loop (its pass would be no time), so its last frame holds.
                reader?.cancelReading()
                reader = nil
                output = nil
                guard lastEnd > 0 else { ended = true; break }
                passStart += lastEnd
                lastEnd = 0
                loops += 1
                if !open() { return nil }
                continue
            }
            let pts = CMSampleBufferGetPresentationTimeStamp(next).seconds
            guard pts.isFinite else { ahead = nil; continue }
            if passStart + pts > s + 1e-9 { break }
            due = next
            dueAt = passStart + pts
            ahead = nil
            let length = CMSampleBufferGetDuration(next).seconds
            lastEnd = max(lastEnd, pts + (length.isFinite && length > 0 ? length : 0))
        }
        guard let due, dueAt != shownAt, let buffer = CMSampleBufferGetImageBuffer(due),
              let surface = CVPixelBufferGetIOSurface(buffer)?.takeUnretainedValue() else { idle += 1; return nil }
        shownAt = dueAt
        kept.append(buffer)
        if kept.count > Self.KEEP { kept.removeFirst() }
        named += 1
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface)
        size = CGSize(width: w, height: h)
        return [
            "type": "picture", "use": "film", "at": sentAt * 1000,
            "picture": ["kind": "surface", "id": IOSurfaceGetID(surface), "width": w, "height": h],
        ]
    }

    /// For the results file, beside FilmFrames' counts.
    var counts: [String: Any] {
        ["stepped": true, "named": named, "idle": idle, "loops": loops, "failed": failed.map { $0 as Any } ?? NSNull(),
         "width": Int(size.width), "height": Int(size.height), "held": kept.count]
    }
}
#endif
