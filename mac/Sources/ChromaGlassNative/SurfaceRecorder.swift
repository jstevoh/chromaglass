#if canImport(AppKit)
import AVFoundation
import CoreImage
import CoreMedia
import CoreVideo
import Darwin
import Foundation
import IOSurface
import Metal
import QuartzCore
import VideoToolbox

/// A take of the plate written by the Mac's own video encoder, straight from the surfaces
/// the Dawn helper draws into (PLAN 13-native-9, 13-native-6b-20).
///
/// What it replaces. The page's Record (src/hooks/useRecorder.ts) films its own canvas with
/// MediaRecorder: the frame is read back through the page, encoded as VP9 or H.264 by the
/// browser on the show's own main thread, and saved as a WebM that has no length and no
/// cues (13-native-5 found a take a player could not seek in). On the Metal path the plate
/// is not in the page at all, so that Record would film nothing. Here the frame never
/// leaves the GPU's memory until the encoder has it: the helper draws into an IOSurface,
/// the wall shows that surface, and this copies the same surface, converted to the video's
/// own colour, into a buffer from the encoder's pool, and AVAssetWriter hands it to
/// VideoToolbox. AVAssetWriter and not a bare VTCompressionSession, because it is the
/// part that writes the MP4 container itself, with its duration and its sample table, so
/// the take seeks and trims in any player; it drives VideoToolbox underneath.
///
/// Why a copy, and why it is made at once. The surfaces rotate: five of them, each drawn
/// again as soon as the wall is done with it (DawnPlate `tick`). The encoder keeps a frame
/// for some milliseconds (it reorders, it looks ahead), far longer than a surface is left
/// alone, so it cannot be handed the surface itself. The copy is also the conversion the
/// encoder needs anyway (RGB in, YCbCr 4:2:0 out), so it costs one pass on the GPU, about
/// what the wall spends to show the frame. DawnPlate keeps the surface out of the rotation
/// until `push` says the copy is finished (`release`), so the helper never draws into a
/// surface while it is read here.
///
/// The colour. An 8-bit surface ('BGRA') holds sRGB, and becomes H.264 High in BT.709, the
/// colour every player assumes. A half-float surface ('RGhA', 13-native-6b-9, on a display
/// with headroom) holds extended sRGB, gamma-encoded, with lamps and glints above 1 (or
/// extended Display P3 when the wall's layer is P3, 13-native-6b-19: the engine then draws
/// in P3's primaries, so the take must read them as P3 or its colours come out washed): an
/// 8-bit video would clip them to white, so it becomes HEVC Main10 in BT.2100 HLG, which
/// keeps that headroom and still looks right on a screen that has none (HLG's lower part
/// is an ordinary gamma curve; PQ would look dark and flat there). Core Image does the
/// conversion, through its linear working space, so the colour math is Apple's and not
/// ours. Unverified until the MacBook Pro reading: where extended sRGB's 1.0 lands on
/// HLG's scale (reference white at 75% signal is the BT.2408 convention; Core Image's
/// mapping is its own). The reading compares the take's colour against a grab of the same
/// frame, which is what settles it (docs/plan/needs/13-native-9-record-mbp.md).
///
/// Time. A frame's time is when it was handed to the wall, on the host clock
/// (CACurrentMediaTime), so a take plays at the speed the plate played, dropped refreshes
/// and all, and the sound, stamped on the same clock by the device, lines up with it. The
/// first frame is time zero; sound from before it is not kept.
///
/// The sound. What the Mac plays, from a tap on the output (SystemSound, 13-native-3), the
/// same door the show's own listening uses but a second tap of its own, so a take does not
/// depend on whether the page is listening. AAC, 256 kb/s, in the same file.
///
/// A stepped take (13-native-film-1, `--film-step`). For a film to be made rather than a
/// show to be caught, the helper's engine runs on a fixed clock of exactly one frame per
/// ask (scripts/dawnplate-host.mjs `stepped`), and DawnPlate asks for the next frame only
/// once this has written the last. Then a frame's time is its index over the film's rate,
/// not when it reached the wall: frame n is at n/fps, so the file plays at the film's speed
/// however long each frame took to draw and copy. Nothing is let go: when the encoder is
/// behind, the copy waits for it (it is never real time, so AVFoundation may hold a frame
/// back to pace the file, which a live take could not afford), and the system's sound is
/// not taken, since it runs on the wall clock and would not line up with stepped pictures.
///
/// Load. The writer runs on its own queue, never on the main thread or the frame's, and
/// says what it did when it finishes: frames offered, written and dropped (by why), how
/// long the copy took, the app's own CPU share over the take, the file's size. The encoder
/// itself runs in the system's media engine, outside this process, so its share is not in
/// that figure: the reading's frame rate and drops are what show whether it kept up.
@available(macOS 14.0, *)
final class SurfaceRecorder {
    let url: URL
    let hdr: Bool
    private let width: Int
    private let height: Int
    /// One frame at the asked rate: the last frame is shown this long before the take ends.
    private let frameTime: CMTime
    /// A stepped take: each frame's time is its index over `fps`, and nothing is dropped.
    private let stepped: Bool
    private let fps: Double
    private let writer: AVAssetWriter
    private let video: AVAssetWriterInput
    private let adaptor: AVAssetWriterInputPixelBufferAdaptor
    /// Nil when the tap did not start: the take is then pictures only.
    private var audio: AVAssetWriterInput?
    private let device: MTLDevice
    private let context: CIContext
    private let source: CGColorSpace
    private let target: CGColorSpace
    private let queue = DispatchQueue(label: "art.chromaglass.surfacerecorder", qos: .userInitiated)
    private let sound = SystemSound()

    // Only on `queue`.
    /// The Metal textures over each surface, made once: they alias the surface's memory, so
    /// each read sees what the helper drew last, never a cached copy.
    private var textures: [IOSurfaceID: MTLTexture] = [:]
    private var t0: CFTimeInterval?
    private var last = CMTime.invalid
    private var appended = 0
    private var notReady = 0
    private var failed = 0
    private var copies: [Double] = []
    private var audioFrames = 0
    private var audioBuffers = 0
    private var audioDropped = 0
    private var audioPeak: Float = 0
    private var audioFormat: CMAudioFormatDescription?
    private var audioRate = 0.0
    private var closing = false

    // Only on the main thread.
    private var offered = 0
    private var busy = 0
    /// Copies asked for and not yet finished; more than two waiting means the GPU is behind,
    /// and a frame is let go rather than a surface held out of the rotation.
    private var copying = 0
    private let began = CACurrentMediaTime()
    private let cpuAtStart = SurfaceRecorder.cpuSeconds()

    /// A take into `url` (an .mp4) of `width`×`height` frames from surfaces of the given
    /// format, at up to `fps` frames a second; `p3` when a half-float wall's surfaces hold
    /// Display P3 (6b-19). Throws if the writer cannot start.
    init(url: URL, width: Int, height: Int, half: Bool, p3: Bool = false, fps: Double, stepped: Bool = false, withSound: Bool = true) throws {
        self.url = url
        self.hdr = half
        self.width = width
        self.height = height
        self.stepped = stepped
        self.fps = max(1, fps)
        // A stepped take counts in thousandths of a frame, so 60, 59.94 and 24 all land exactly.
        frameTime = stepped ? CMTime(value: 1000, timescale: CMTimeScale((max(1, fps) * 1000).rounded()))
            : CMTime(seconds: 1 / max(1, fps), preferredTimescale: 1_000_000)
        guard let device = MTLCreateSystemDefaultDevice() else { throw Problem("no Metal device") }
        self.device = device
        // Linear extended sRGB in half floats: nothing above 1 is clipped between the surface and the video.
        context = CIContext(mtlDevice: device, options: [
            .workingColorSpace: CGColorSpace(name: CGColorSpace.extendedLinearSRGB) as Any,
            .workingFormat: CIFormat.RGBAh.rawValue,
            .cacheIntermediates: false,
        ])
        let halfSpace = p3 ? CGColorSpace.extendedDisplayP3 : CGColorSpace.extendedSRGB
        guard let s = CGColorSpace(name: half ? halfSpace : CGColorSpace.sRGB),
              let t = CGColorSpace(name: half ? CGColorSpace.itur_2100_HLG : CGColorSpace.itur_709) else { throw Problem("no colour space") }
        source = s
        target = t
        try? FileManager.default.removeItem(at: url)
        writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        // Bits a pixel a frame, from what a fine-grained, always-moving picture (dye threads,
        // a grain that turns over every frame) needs to keep its detail: the plate is close to
        // the worst case for an encoder, so these sit well above the usual 0.1.
        let pixelsPerSecond = Double(width * height) * fps
        let bitrate = max(8_000_000, min(120_000_000, pixelsPerSecond * (half ? 0.2 : 0.28)))
        var compression: [String: Any] = [
            AVVideoAverageBitRateKey: Int(bitrate),
            AVVideoExpectedSourceFrameRateKey: Int(fps.rounded()),
            AVVideoMaxKeyFrameIntervalKey: Int((fps * 2).rounded()),
        ]
        compression[AVVideoProfileLevelKey] = half ? (kVTProfileLevel_HEVC_Main10_AutoLevel as String) : AVVideoProfileLevelH264HighAutoLevel
        let colour: [String: Any] = half
            ? [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_2020,
               AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_2100_HLG,
               AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_2020]
            : [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
               AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
               AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]
        video = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: half ? AVVideoCodecType.hevc : AVVideoCodecType.h264,
            AVVideoWidthKey: width, AVVideoHeightKey: height,
            AVVideoColorPropertiesKey: colour,
            AVVideoCompressionPropertiesKey: compression,
        ])
        video.expectsMediaDataInRealTime = !stepped
        adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: half ? kCVPixelFormatType_420YpCbCr10BiPlanarVideoRange : kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
            kCVPixelBufferIOSurfacePropertiesKey as String: [:] as [String: Any],
            kCVPixelBufferMetalCompatibilityKey as String: true,
        ])
        guard writer.canAdd(video) else { throw Problem("the writer takes no video") }
        writer.add(video)
        // The sound arrives on the tap's own queue; it is copied there and written on `queue`.
        // The tap starts before the writer so a take only carries a sound track when there is
        // a tap to feed it: a writer with a real-time input that never gets a sample can hold
        // the other input back waiting to interleave, and the frames would then be let go.
        sound.onSamples = { [weak self] samples, channels, frames, interleaved, rate, host in
            self?.hear(samples, channels: channels, frames: frames, interleaved: interleaved, rate: rate, host: host)
        }
        // `withSound` is the page's "Sound in the video" (13-native-9b): off, the take has no
        // sound track at all, as the page's own recorder makes it, and the tap is never started.
        if !stepped, withSound, sound.start() {
            // AAC from whatever the tap carries: the input converts the rate if the device's is not 48 kHz.
            let input = AVAssetWriterInput(mediaType: .audio, outputSettings: [
                AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48_000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 256_000,
            ])
            input.expectsMediaDataInRealTime = true
            if writer.canAdd(input) {
                writer.add(input)
                audio = input
            }
        }
        guard writer.startWriting() else {
            sound.stop()
            throw Problem(writer.error.map { "\($0)" } ?? "the writer did not start")
        }
    }

    struct Problem: Error, CustomStringConvertible {
        let description: String
        init(_ d: String) { description = d }
    }

    /// One frame the wall was just handed (main thread). False if it was let go at once (the
    /// copies are behind, or the take is closing); otherwise `release` runs on the main thread
    /// once the surface has been read and may be drawn into again.
    func push(_ surface: IOSurfaceRef, at time: CFTimeInterval, release: @escaping () -> Void) -> Bool {
        offered += 1
        guard copying < 2 else { busy += 1; return false }
        copying += 1
        queue.async { [self] in
            copy(surface, at: time)
            DispatchQueue.main.async { [self] in
                copying -= 1
                release()
            }
        }
        return true
    }

    /// On `queue`: the surface into a buffer from the encoder's pool, converted, then written.
    private func copy(_ surface: IOSurfaceRef, at time: CFTimeInterval) {
        guard !closing, writer.status == .writing else { return }
        if t0 == nil {
            t0 = time
            writer.startSession(atSourceTime: .zero)
        }
        if stepped {
            // A stepped take waits for the encoder (the next frame is not asked until this one
            // is written, so nothing queues behind it); ten seconds with no room is a stuck
            // writer, counted as behind like a live take's drop.
            let until = CACurrentMediaTime() + 10
            while !video.isReadyForMoreMediaData, writer.status == .writing, CACurrentMediaTime() < until { usleep(1000) }
        }
        // The encoder is behind: the frame is let go, and counted, rather than queued without end.
        guard video.isReadyForMoreMediaData else { notReady += 1; return }
        guard let pool = adaptor.pixelBufferPool, let texture = texture(surface) else { failed += 1; return }
        var made: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made) == kCVReturnSuccess, let buffer = made else { failed += 1; return }
        // The buffer says its own colour, which Core Image reads to pick the YCbCr matrix.
        CVBufferSetAttachment(buffer, kCVImageBufferColorPrimariesKey, hdr ? kCVImageBufferColorPrimaries_ITU_R_2020 : kCVImageBufferColorPrimaries_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(buffer, kCVImageBufferTransferFunctionKey, hdr ? kCVImageBufferTransferFunction_ITU_R_2100_HLG : kCVImageBufferTransferFunction_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(buffer, kCVImageBufferYCbCrMatrixKey, hdr ? kCVImageBufferYCbCrMatrix_ITU_R_2020 : kCVImageBufferYCbCrMatrix_ITU_R_709_2, .shouldPropagate)
        // A Metal texture's first row is the picture's top; Core Image's origin is the bottom.
        // A take has one size from its first frame to its last, and the surfaces do not: under
        // a projector wall a held rung makes them smaller and a climb larger again (PLAN
        // 13-native-1h-2d), so each is drawn over the whole of the take's frame. Unscaled, a
        // smaller one stood in a corner of the film and a larger one lost its edges.
        let across = CGFloat(width) / CGFloat(texture.width), down = CGFloat(height) / CGFloat(texture.height)
        guard let image = CIImage(mtlTexture: texture, options: [.colorSpace: source])?
            .transformed(by: CGAffineTransform(a: across, b: 0, c: 0, d: -down, tx: 0, ty: CGFloat(height))) else { failed += 1; return }
        let destination = CIRenderDestination(pixelBuffer: buffer)
        destination.colorSpace = target
        let start = CACurrentMediaTime()
        do {
            // Waited for, not fired and forgotten: the surface goes back to the helper the
            // moment this returns, so the GPU must have finished reading it.
            _ = try context.startTask(toRender: image, to: destination).waitUntilCompleted()
        } catch {
            failed += 1
            return
        }
        copies.append((CACurrentMediaTime() - start) * 1000)
        // Strictly later than the last frame, which the writer requires; the host clock in microseconds.
        var at = stepped ? CMTime(value: Int64(appended) * 1000, timescale: CMTimeScale((fps * 1000).rounded()))
            : CMTime(seconds: max(0, time - (t0 ?? time)), preferredTimescale: 1_000_000)
        if last.isValid, at <= last { at = last + CMTime(value: 1, timescale: 1_000_000) }
        if adaptor.append(buffer, withPresentationTime: at) {
            appended += 1
            last = at
        } else {
            failed += 1
        }
    }

    private func texture(_ surface: IOSurfaceRef) -> MTLTexture? {
        let id = IOSurfaceGetID(surface)
        if let t = textures[id] { return t }
        let half = IOSurfaceGetPixelFormat(surface) == 0x5247_6841
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: half ? .rgba16Float : .bgra8Unorm, width: IOSurfaceGetWidth(surface), height: IOSurfaceGetHeight(surface), mipmapped: false)
        d.usage = .shaderRead
        d.storageMode = device.hasUnifiedMemory ? .shared : .managed
        let t = device.makeTexture(descriptor: d, iosurface: surface, plane: 0)
        textures[id] = t
        return t
    }

    /// On the tap's queue: the samples copied as stereo, interleaved, then written on `queue`.
    private func hear(_ samples: UnsafeBufferPointer<Float>, channels: Int, frames: Int, interleaved: Bool, rate: Double, host: UInt64) {
        guard frames > 0, channels > 0 else { return }
        var stereo = [Float](repeating: 0, count: frames * 2)
        for f in 0..<frames {
            for c in 0..<2 {
                // One channel is played on both sides; past two, the first two are kept.
                let ch = min(c, channels - 1)
                let i = interleaved ? f * channels + ch : ch * frames + f
                stereo[f * 2 + c] = i < samples.count ? samples[i] : 0
            }
        }
        let seconds = SurfaceRecorder.hostSeconds(host)
        queue.async { [self] in write(stereo, frames: frames, rate: rate, at: seconds) }
    }

    private func write(_ stereo: [Float], frames: Int, rate: Double, at seconds: CFTimeInterval) {
        guard !closing, writer.status == .writing, let t0 else { return }
        let from = seconds - t0
        // Before the first frame, or the encoder behind: not kept.
        guard from >= 0, let audio, audio.isReadyForMoreMediaData else { audioDropped += 1; return }
        if audioFormat == nil || audioRate != rate {
            var asbd = AudioStreamBasicDescription(mSampleRate: rate, mFormatID: kAudioFormatLinearPCM,
                                                   mFormatFlags: kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked,
                                                   mBytesPerPacket: 8, mFramesPerPacket: 1, mBytesPerFrame: 8,
                                                   mChannelsPerFrame: 2, mBitsPerChannel: 32, mReserved: 0)
            var made: CMAudioFormatDescription?
            guard CMAudioFormatDescriptionCreate(allocator: kCFAllocatorDefault, asbd: &asbd, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil, formatDescriptionOut: &made) == noErr, let made else { audioDropped += 1; return }
            audioFormat = made
            audioRate = rate
        }
        let bytes = stereo.count * 4
        var block: CMBlockBuffer?
        guard CMBlockBufferCreateWithMemoryBlock(allocator: kCFAllocatorDefault, memoryBlock: nil, blockLength: bytes, blockAllocator: kCFAllocatorDefault, customBlockSource: nil, offsetToData: 0, dataLength: bytes, flags: 0, blockBufferOut: &block) == noErr, let block else { audioDropped += 1; return }
        let copied = stereo.withUnsafeBytes { CMBlockBufferReplaceDataBytes(with: $0.baseAddress!, blockBuffer: block, offsetIntoDestination: 0, dataLength: bytes) }
        guard copied == noErr, let format = audioFormat else { audioDropped += 1; return }
        var sample: CMSampleBuffer?
        let pts = CMTime(seconds: from, preferredTimescale: CMTimeScale(rate.rounded()))
        guard CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: kCFAllocatorDefault, dataBuffer: block, formatDescription: format, sampleCount: frames, presentationTimeStamp: pts, packetDescriptions: nil, sampleBufferOut: &sample) == noErr, let sample else { audioDropped += 1; return }
        if audio.append(sample) {
            audioBuffers += 1
            audioFrames += frames
            for s in stereo where s.isFinite && abs(s) > audioPeak { audioPeak = abs(s) }
        } else {
            audioDropped += 1
        }
    }

    /// Ends the take (main thread). `done` runs on the main thread with what the take was.
    func finish(_ done: @escaping ([String: Any]) -> Void) {
        // The tap first: once stopped, every sample it gave is already on `queue`, ahead of this.
        sound.stop()
        let soundStats = sound.stats
        let wall = CACurrentMediaTime() - began
        let cpu = SurfaceRecorder.cpuSeconds() - cpuAtStart
        let offered = offered, busy = busy
        queue.async { [self] in
            closing = true
            let sorted = copies.sorted()
            var out: [String: Any] = [
                "path": url.path, "codec": hdr ? "hevc-main10-hlg" : "h264-high-bt709", "hdr": hdr,
                "width": width, "height": height,
                "offered": offered, "appended": appended, "stepped": stepped,
                "dropped": ["copiesBehind": busy, "encoderBehind": notReady, "failed": failed],
                "copyMsMedian": sorted.isEmpty ? 0 : sorted[sorted.count / 2], "copyMsMax": sorted.last ?? 0,
                "takeSeconds": last.isValid ? last.seconds : 0,
                "framesPerSecond": last.isValid && last.seconds > 0 ? Double(max(0, appended - 1)) / last.seconds : 0,
                "appCpuShare": wall > 0 ? cpu / wall : 0, "wallSeconds": wall,
                "audio": ["buffers": audioBuffers, "frames": audioFrames, "dropped": audioDropped, "peak": Double(audioPeak), "rate": audioRate, "track": audio != nil, "tap": soundStats],
            ]
            func ended() {
                out["status"] = ["unknown", "writing", "completed", "failed", "cancelled"][min(4, writer.status.rawValue)]
                if let e = writer.error { out["error"] = "\(e)" }
                let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size] as? NSNumber)?.intValue ?? 0
                out["bytes"] = size
                out["megabitsPerSecond"] = (out["takeSeconds"] as? Double).map { $0 > 0 ? Double(size) * 8 / $0 / 1e6 : 0 } ?? 0
                DispatchQueue.main.async { done(out) }
            }
            guard writer.status == .writing, appended > 0 else {
                // Nothing written: a file with no frames is no take.
                writer.cancelWriting()
                ended()
                return
            }
            video.markAsFinished()
            audio?.markAsFinished()
            writer.endSession(atSourceTime: last + frameTime)
            writer.finishWriting { ended() }
        }
    }

    /// The host clock's ticks as CACurrentMediaTime's seconds (both are mach_absolute_time).
    static func hostSeconds(_ ticks: UInt64) -> CFTimeInterval {
        var base = mach_timebase_info_data_t()
        mach_timebase_info(&base)
        return Double(ticks) * Double(base.numer) / Double(base.denom) / 1e9
    }

    /// This process's CPU time so far, user and system.
    static func cpuSeconds() -> Double {
        var use = rusage()
        getrusage(RUSAGE_SELF, &use)
        let t = { (v: timeval) in Double(v.tv_sec) + Double(v.tv_usec) / 1e6 }
        return t(use.ru_utime) + t(use.ru_stime)
    }
}
#endif
