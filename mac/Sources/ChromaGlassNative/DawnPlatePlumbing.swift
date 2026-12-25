#if canImport(AppKit)
import AppKit
import CGMetalWall
import ChromaGlassShellCore
import ImageIO
import IOSurface
import QuartzCore
import WebKit

/// The Dawn plate's plumbing: its takes, its pipe to the helper, the stepped film's watch,
/// the samples it keeps for its report, the frame clock's reading and the window's view
/// (PLAN 13-native-6b-22c). Everything here is `DawnPlate`'s own, moved out of
/// `DawnPlate.swift` word for word; nothing was rewritten on the way.
///
/// Why it moved. `DawnPlate.swift` stood at 96,831 bytes with four open pieces of work
/// adding 12,912 more between them, which would have carried it to 109,743, past the
/// 102,400 `npm run sizes` allows any one file. A file that large is also never read whole
/// (the repository's rule is to grep and read eighty lines), so the parts a reader seldom
/// needs beside the plate's life are better found by name here.
///
/// Why these parts and not others. Two checks read `DawnPlate.swift` as text and pin what
/// they find to that file: `npm run enginewire` (the film's and the draft plate's seams)
/// and `npm run macshell -- --core` (the surfaces, the place, the stage, the tick, the
/// wall's feed). What they pin stays where they look for it, `private` and all, as does
/// every stretch the open work touches. What is left to move is what neither reads: the
/// members below. They are an extension of the same class, so each call reads as it did.
///
/// Why some members lost `private`. Swift's `private` ends at the file, so a member one
/// file declares and the other calls can no longer carry it: those, and only those, are
/// now the module's (`internal`), on both sides of the cut. The app is one module with no
/// other caller of them, so nothing outside `DawnPlate` reaches further than it did. A
/// stored property cannot live in an extension, which is why the state these functions
/// keep (the recorder, the film's counts, the kept samples) is still declared in
/// `DawnPlate.swift`, beside the comments that say what each is for.
///
/// The two sections below came with the code they describe, from the head of
/// `DawnPlate.swift`.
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
extension DawnPlate {
    func folder() -> URL {
        savedFolder ?? FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first ?? FileManager.default.temporaryDirectory
    }

    /// A take into `url`, or why not. The surfaces' own size and format: a half-float
    /// surface makes an HDR take. At the display's own top rate, the most frames it can see.
    func startTake(to url: URL, withSound: Bool = true) -> String? {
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
    func endTake(_ done: @escaping ([String: Any]) -> Void) {
        guard let r = recorder else { done(["error": "no take is being made"]); return }
        recorder = nil
        takeURL = nil
        frames.async { [weak self] in self?.recording = false }
        r.finish { [weak self] stats in
            self?.takes.append(stats)
            done(stats)
        }
    }

    func send(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
        write(data + Data([0x0a]))
    }

    /// A line from the page, unread: JSON.stringify never writes a raw newline, so it is one line.
    func sendLine(_ line: String) {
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
    func heard(_ data: Data) {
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

    /// The stepped film is whole (or cannot be): no more asks, the take closed, the results
    /// written and the app gone, page mode included (main thread).
    func filmEnd() {
        guard !filmDone else { return }
        filmDone = true
        stopAsking()
        if recorder != nil { endTake { [weak self] _ in self?.report() } } else { report() }
    }

    /// How long a stepped film may go without a single frame before it is called stalled. A
    /// frame at the slowest wall measured (8.4 Hz) comes every 0.12 s and the warm-up's first
    /// draw within a few seconds, so fifteen seconds with none is a stop, not a slow Mac.
    static let filmStallSeconds: Double = 15

    /// The stepped film's stall watch (main thread): every `filmStallSeconds` it compares the
    /// frames seen with the last look, and ends the film when none came in between.
    func filmWatch(seen last: Int) {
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
    func stopAsking() {
        wall.onRefresh = nil
        viewLink?.invalidate()
        frames.sync { asking = false }
    }

    /// A list of samples kept to its newest few thousand: page mode reports for as long as the show plays.
    func keep(_ a: inout [Double], _ v: Double) {
        a.append(v)
        if a.count > 8192 { a.removeFirst(4096) }
    }

    /*
     * How long the helper's "this frame is done" took to reach the plate (13-native-6a-2b):
     * from the helper hearing the GPU was finished and writing the `drawn` line (its `at`,
     * process.hrtime) to this app's `frames` queue taking it. Both clocks are the Mac's
     * mach_absolute_time, so the two subtract. This is what a shared fence between the two
     * programs would do away with, since the wall's command could then wait on the GPU's own
     * event and never hear of it by pipe; `askedToDrawnMs` holds it together with the encode
     * and the GPU's work, so it could not say whether the fence is worth its listener. The
     * tail is reported beside the middle because it is a late line, not a usual one, that
     * costs a refresh. What it leaves out: the time from the GPU's end to the helper's own
     * callback, which only the GPU's timestamps would say. NSNull until a frame was drawn.
     */
    func hop(_ a: [Double]) -> Any {
        guard !a.isEmpty else { return NSNull() }
        let s = a.sorted()
        return ["median": s[s.count / 2], "p95": s[min(s.count - 1, s.count * 95 / 100)], "longest": s[s.count - 1], "frames": s.count] as [String: Any]
    }

    func counts() -> FrameCounts {
        frames.sync {
            FrameCounts(drawn: drawn, kept: kept, busyWaits: busyWaits, refreshes: refreshes, shown: shown,
                        encodes: encodes, gpuGaps: gpuGaps, turns: turns, hops: hops, refreshGaps: refreshGaps, frameGaps: frameGaps)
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
    func frameClock(_ c: FrameCounts, skip: ([Double]) -> [Double]) -> [String: Any] {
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

    /// The plate's own reading of the surface on screen (PLAN 13-native-1h-13, core
    /// `PlateSeen.lit`): how much of it is lit, read from the pixels the helper drew and
    /// the layer is showing, not from a capture of the screen. The release check of
    /// 1.3.3397 saw a black box in its screenshots while the owner saw the plate lit;
    /// a capture needs Screen Recording and goes through the window server, and this
    /// needs neither. The surface is locked read-only for the read, as `writePNG` does.
    func seen(_ surface: IOSurfaceRef) -> [String: Any] {
        IOSurfaceLock(surface, .readOnly, nil)
        defer { IOSurfaceUnlock(surface, .readOnly, nil) }
        let w = IOSurfaceGetWidth(surface), h = IOSurfaceGetHeight(surface), row = IOSurfaceGetBytesPerRow(surface)
        let half = IOSurfaceGetPixelFormat(surface) == 0x5247_6841
        let bytes = UnsafeRawBufferPointer(start: UnsafeRawPointer(IOSurfaceGetBaseAddress(surface)), count: row * h)
        let lit = PlateSeen.lit(bytes, width: w, height: h, row: row, half: half)
        return ["mean": lit.mean, "share": lit.share, "peak": lit.peak, "samples": lit.samples, "bar": PlateSeen.bar, "half": half]
    }
}

/// The window's view: the wall's layer, its drawable the size of the frames, so the wall
/// presents them pixel for pixel and the numbers are the plate's, not a scaler's.
final class DawnPlateView: NSView {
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
