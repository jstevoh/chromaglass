#if canImport(AppKit)
import AVFoundation
import CoreVideo
import Foundation
import IOSurface
import QuartzCore

/// A film played for the plate drawn by Dawn (PLAN 13-native-6b-3): its frames handed to the
/// helper as IOSurfaces, by number, never as pixels.
///
/// What it was. The page plays a film as a `<video>` and copies each frame into an
/// ImageBitmap for its plate (PLAN 50d-5e-2). The helper that draws the plate outside the
/// page (DawnPlate.swift) has no `<video>`, and a bitmap is a CPU copy of a megabyte or eight
/// a frame across a pipe. AVFoundation already decodes into IOSurfaces: an
/// `AVPlayerItemVideoOutput` asked for IOSurface-backed pixel buffers hands back the very
/// surface the decoder wrote, and the helper imports that surface on its own device
/// (`importIOSurface` in Dawn's Node module, scripts/dawnplate-film.mjs), so the frame goes
/// from the decoder to the plate's texture on the GPU and never through either CPU.
///
/// Why these choices.
///  - BGRA, 8 bits: the helper imports a film surface as `bgra8unorm`, the one format the
///    plate's film blit reads as it reads the page's bitmaps. A film in 10-bit HDR would need
///    a half-float or a biplanar import (PLAN 13-native-6b-3 log, Found).
///  - Global surfaces (`kIOSurfaceIsGlobal`): the helper finds each by its number with
///    `IOSurfaceLookup`, as it finds the window's own (DawnPlate's surfaces say why, and
///    13-native-6a-1 is the mach-port channel that retires the flag).
///  - A ring of the last `KEEP` buffers held here: a buffer let go goes back to the decoder's
///    pool and is written again, so the frame the helper was told about must live until it
///    is drawn. Four covers the frames in flight (two) and one named but not yet drawn, with
///    one to spare; the pool itself is some six to ten, so the ring never starves it.
///  - Frame-timed to the plate: asked once a display refresh, with the refresh's own host
///    time (`itemTime(forHostTime:)`), so the frame named is the one due on screen now, and a
///    refresh with no new frame (a 24 fps film on a 120 Hz screen) names nothing.
///  - Looping by seeking to the start at the end, not `AVPlayerLooper`: a looper plays copies
///    of the item, and each copy would need its own output.
///
/// Counted, for the measuring run's results: frames named, refreshes with no new frame, and
/// the decoder's own drops (a frame whose display time is more than one and a half frames
/// after the last one named, a frame being the least gap seen), the source side of the dropped-frame count; the helper counts
/// the plate's side (`skipped`, a frame named and replaced before it was drawn).
@available(macOS 14.0, *)
final class FilmFrames {
    private static let KEEP = 4
    private let player = AVPlayer()
    private let item: AVPlayerItem
    private let output: AVPlayerItemVideoOutput
    private var kept: [CVPixelBuffer] = []
    private var lastShown = CMTime.invalid
    private var frameSeconds = Double.infinity
    private var looped: NSObjectProtocol?
    private(set) var named = 0
    private(set) var idle = 0
    private(set) var decoderDrops = 0
    private(set) var noSurface = 0
    private(set) var loops = 0
    private(set) var seeks = 0
    private(set) var size = CGSize.zero

    init(url: URL) {
        let attributes: [String: Any] = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferIOSurfacePropertiesKey as String: [kIOSurfaceIsGlobal as String: true],
            kCVPixelBufferMetalCompatibilityKey as String: true,
        ]
        output = AVPlayerItemVideoOutput(pixelBufferAttributes: attributes)
        item = AVPlayerItem(url: url)
        item.add(output)
        player.isMuted = true
        player.actionAtItemEnd = .none
        player.replaceCurrentItem(with: item)
        looped = NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: item, queue: .main) { [weak self] _ in
            guard let self else { return }
            self.loops += 1
            self.lastShown = .invalid
            self.player.seek(to: .zero, toleranceBefore: .zero, toleranceAfter: .zero)
            self.player.play()
        }
    }

    deinit {
        if let looped { NotificationCenter.default.removeObserver(looped) }
        player.pause()
    }

    func play() { player.play() }

    // The transport the desk's film needs (13-native-6b-3b, FilmFollow.swift): the page's
    // `<video>` is the film's clock and the app follows it.

    func pause() { player.pause() }

    /// The rate it plays at, kept as the player's default so the loop's `play()` keeps it too.
    func setRate(_ rate: Float) {
        player.defaultRate = rate
        if player.rate != 0 { player.rate = rate }
    }

    /// Jumps to `seconds`, exactly (a seek with tolerance lands on a keyframe, up to seconds
    /// away, and the follow would read that as drift and seek again). The next frame after a
    /// jump is no decoder drop, so the gap measure starts again.
    func seek(to seconds: Double) {
        seeks += 1
        lastShown = .invalid
        player.seek(to: CMTime(seconds: max(0, seconds), preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero)
    }

    var playing: Bool { player.rate != 0 }
    /// Where the film is, in seconds (0 before it has loaded).
    var seconds: Double { let s = player.currentTime().seconds; return s.isFinite ? s : 0 }
    /// How long it is, in seconds, or 0 while that is not known yet.
    var duration: Double { let d = item.duration.seconds; return d.isFinite ? d : 0 }

    /// The film's frame due at this refresh, as the engine's picture line, or nil when the
    /// decoder has nothing new. `hostTime` is the display link's target time (CACurrentMediaTime's clock).
    func picture(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        let due = output.itemTime(forHostTime: hostTime)
        guard output.hasNewPixelBuffer(forItemTime: due) else { idle += 1; return nil }
        var shown = CMTime.invalid
        guard let buffer = output.copyPixelBuffer(forItemTime: due, itemTimeForDisplay: &shown) else { idle += 1; return nil }
        guard let surface = CVPixelBufferGetIOSurface(buffer)?.takeUnretainedValue() else { noSurface += 1; return nil }
        // The decoder's own drop: a gap past one and a half frames, a frame being the least
        // gap seen so far (read from the stream, so a variable-rate film needs no track read).
        if lastShown.isValid, shown.isValid {
            let gap = (shown - lastShown).seconds
            if gap > 0 { frameSeconds = min(frameSeconds, gap) }
            if gap > frameSeconds * 1.5 { decoderDrops += Int((gap / frameSeconds).rounded()) - 1 }
        }
        lastShown = shown
        kept.append(buffer)
        if kept.count > Self.KEEP { kept.removeFirst() }
        named += 1
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface)
        size = CGSize(width: w, height: h)
        return [
            "type": "picture", "use": "film", "at": hostTime * 1000,
            "picture": ["kind": "surface", "id": IOSurfaceGetID(surface), "width": w, "height": h],
        ]
    }

    /// The last frame this film sent, named again, for an engine that came up after it was
    /// sent (PLAN 13-native-6b-3i). A paused film sends nothing new (`hasNewPixelBuffer` stays
    /// false), so a helper that was swapped or restarted while the desk held the film still
    /// would show no film at all until the film moved: the old helper's frame died with it.
    /// The kept ring still holds that frame's buffer, so its surface is alive and the new
    /// helper can look it up by id like any other. nil before the first frame.
    func again(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        guard let buffer = kept.last, let surface = CVPixelBufferGetIOSurface(buffer)?.takeUnretainedValue() else { return nil }
        resent += 1
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface)
        return [
            "type": "picture", "use": "film", "at": hostTime * 1000,
            "picture": ["kind": "surface", "id": IOSurfaceGetID(surface), "width": w, "height": h],
        ]
    }
    private var resent = 0

    /// The source side's counts, for the results file.
    var counts: [String: Any] {
        ["named": named, "resent": resent, "idle": idle, "decoderDrops": decoderDrops, "noSurface": noSurface, "loops": loops, "seeks": seeks,
         "width": Int(size.width), "height": Int(size.height), "held": kept.count]
    }
}
#endif
