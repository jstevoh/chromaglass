#if canImport(AppKit)
import ChromaGlassShellCore
import CoreImage
import CoreMedia
import CoreVideo
import Foundation
import IOSurface
import Metal
import QuartzCore
import VideoToolbox

/// The stream's picture from the Metal plate's own frames (PLAN.md 13-native-9c).
///
/// What was wrong: since 13-native-6g the plate is drawn by the Dawn helper into IOSurfaces
/// the app shows under a transparent web view, and under that wall the page holds no frame
/// (13-native-6c). The page's stream encoder read the page's canvas, so a stream from the
/// native app carried the show's sound over a black picture. The take had already moved to
/// the helper's surfaces (SurfaceRecorder, 13-native-9); this does the same for the stream.
///
/// How: the plate hands this a surface it has just shown (DawnPlate's frame handler, at
/// most one copy in flight and no faster than the stream's frame rate), and Core Image
/// copies it, cropped and scaled the way the page's `liveCrop` would (LiveCrop, held to the
/// page's numbers by the probe's check), with the page's burned-in pictures over it (the
/// song's caption, the show's warning, the stand-by card: LiveOverlay), into one buffer per
/// output. The surface goes back to the helper the moment the copies are done. A timer on
/// the stream's own clock then encodes, for each output, the newest buffer, or the last one
/// again when the plate has not drawn since: a live picture needs a frame every frame
/// period whatever the plate does, and the page's encoder kept the same rule (its tick runs
/// on `due`, not on the canvas). One VTCompressionSession per output makes H.264 in AVCC,
/// which is what the page's WebCodecs encoder made, so the stream helper's `V` and `v`
/// records (LiveWire) carry it unchanged and `live.mjs` cannot tell whose it is.
///
/// The clock: frames are stamped in milliseconds from the page's `t0`, the clock its sound
/// packets are stamped on, so the two meet in the muxer as they did when both came from
/// the page. The page says how long before its `video` message `t0` was (`t0Ago`); the
/// message's trip across the bridge (a millisecond or two) is the only error, well under a
/// frame. Key frames fall where the page's would, at each new `keyBucket`.
///
/// Colour: the stream is SDR Rec. 709, as the page's was. A half-float wall's surfaces hold
/// extended sRGB or Display P3; Core Image converts them, and what lies above 1 is clipped
/// as the page's canvas clipped it. An HLG or PQ stream is not asked for here (RTMP's
/// H.264 to YouTube is SDR; 13-native-9d judges the take's HLG white, not this).
@available(macOS 14.0, *)
final class SurfaceStreamer {
    struct Problem: Error, CustomStringConvertible { let description: String; init(_ d: String) { description = d } }

    private let helper: LiveHelper
    private let device: MTLDevice
    private let context: CIContext
    private let target: CGColorSpace
    /// The copies, the encodes and every piece of state below the lock's: one queue, so a
    /// buffer is never written while the timer hands it to an encoder.
    private let queue = DispatchQueue(label: "art.chromaglass.live.picture", qos: .userInteractive)

    // ── The lock's: read by the plate's queue (`wants`), written here. ──
    private let lock = NSLock()
    private var on = false
    private var copying = false
    private var lastTaken: CFTimeInterval = 0
    private var framePeriod: CFTimeInterval = 1.0 / 30

    // ── The queue's. ──
    private var plan: LiveVideoPlan?
    private var outputs: [Output] = []
    private var timer: DispatchSourceTimer?
    private var hostT0: CFTimeInterval = 0
    private var lastDue = -1
    private var lastBucket = -1
    private var lastFresh: CFTimeInterval = 0
    private var textures: [IOSurfaceID: MTLTexture] = [:]
    private var offered = 0, copies = 0, copyFailed = 0, busy = 0, coversAlone = 0, overlaysUnknown = 0
    private var copyMs: [Double] = []

    /// One output's encoder and what it is fed. `pending` is touched from VideoToolbox's
    /// callback thread too, so it is the lock's.
    private final class Output {
        let spec: LiveVideoPlan.Output
        /// The crop for the plate's surface size, remade when the plate's surfaces change size.
        var cropFor: (cw: Int, ch: Int, crop: LiveCrop)?
        let session: VTCompressionSession
        let pool: CVPixelBufferPool
        var latest: CVPixelBuffer?
        var fresh = false
        var layers: [LiveOverlay.Layer: (image: CIImage?, alpha: Float)] = [:]
        // The lock's.
        var pending = 0
        var avcC: Data?
        var encoded = 0, keys = 0, bytes = 0, behind = 0, repeats = 0, failed = 0, unwritten = 0
        init(spec: LiveVideoPlan.Output, session: VTCompressionSession, pool: CVPixelBufferPool) {
            self.spec = spec
            self.session = session
            self.pool = pool
        }
    }

    init(helper: LiveHelper) throws {
        guard let device = MTLCreateSystemDefaultDevice() else { throw Problem("no Metal device") }
        guard let t = CGColorSpace(name: CGColorSpace.itur_709) else { throw Problem("no colour space") }
        self.helper = helper
        self.device = device
        target = t
        // The recorder's working space: linear extended sRGB in half floats, so nothing is
        // clipped before the last step into the buffer's 709.
        context = CIContext(mtlDevice: device, options: [
            .workingColorSpace: CGColorSpace(name: CGColorSpace.extendedLinearSRGB) as Any,
            .workingFormat: CIFormat.RGBAh.rawValue,
            .cacheIntermediates: false,
        ])
    }

    // MARK: - The page's messages (LiveHost, any thread)

    /// Begin encoding to `plan`'s outputs, ending any picture already being made. Nil, or
    /// why not in words the page shows.
    func start(_ plan: LiveVideoPlan) -> String? {
        queue.sync {
            endHere()
            var made: [Output] = []
            for spec in plan.outputs {
                switch session(for: spec, plan: plan) {
                case .success(let out): made.append(out)
                case .failure(let problem):
                    for out in made { VTCompressionSessionInvalidate(out.session) }
                    return "the app could not encode the output \(spec.id): \(problem.description)"
                }
            }
            outputs = made
            self.plan = plan
            hostT0 = CACurrentMediaTime() - plan.t0Ago / 1000
            lastDue = -1
            lastBucket = -1
            lastFresh = 0
            offered = 0; copies = 0; copyFailed = 0; busy = 0; coversAlone = 0; overlaysUnknown = 0
            copyMs = []
            lock.lock()
            on = true
            framePeriod = 1 / plan.fps
            lastTaken = 0
            lock.unlock()
            // Twice a frame period, so a due frame waits at most half a period; `due` keeps
            // a second fire in the same period from encoding twice.
            let t = DispatchSource.makeTimerSource(flags: .strict, queue: queue)
            t.schedule(deadline: .now(), repeating: .nanoseconds(Int(1e9 / plan.fps / 2)), leeway: .microseconds(500))
            t.setEventHandler { [weak self] in self?.tick() }
            timer = t
            t.resume()
            return nil
        }
    }

    /// End the picture: the encoders finish what they hold, then go.
    func stop() {
        queue.sync { endHere() }
    }

    /// A picture the page burns in (the `liveover` route's queue).
    func overlay(_ o: LiveOverlay) {
        queue.async { [self] in
            guard let out = outputs.first(where: { $0.spec.id == o.output }) else { overlaysUnknown += 1; return }
            var layer = out.layers[o.layer] ?? (image: nil, alpha: 0)
            if !o.image.isEmpty { layer.image = CIImage(data: o.image) }
            layer.alpha = o.alpha
            out.layers[o.layer] = layer
        }
    }

    // MARK: - The plate's frames (DawnPlate's `frames` queue)

    /// Whether the frame shown at `time` should be copied: a picture is being made, no copy
    /// is in flight, and a frame period has nearly passed since the last one taken (a 120 Hz
    /// plate streamed at 30 hands over one frame in four, not all of them).
    func wants(at time: CFTimeInterval) -> Bool {
        lock.lock(); defer { lock.unlock() }
        return on && !copying && time - lastTaken >= framePeriod * 0.8
    }

    /// Copy `surface` into each output's next buffer; `release` runs (on this queue) once
    /// the GPU has read it. False, and `release` not called, when the copy was not taken.
    func push(_ surface: IOSurfaceRef, p3: Bool, at time: CFTimeInterval, release: @escaping () -> Void) -> Bool {
        lock.lock()
        guard on, !copying else { lock.unlock(); return false }
        copying = true
        lastTaken = time
        lock.unlock()
        queue.async { [self] in
            copy(surface, p3: p3)
            release()
            lock.lock(); copying = false; lock.unlock()
        }
        return true
    }

    /// What the stream's picture has done, for the state reply and the checks.
    func counts() -> [String: Any] {
        queue.sync {
            lock.lock(); defer { lock.unlock() }
            let mean = copyMs.isEmpty ? 0 : copyMs.reduce(0, +) / Double(copyMs.count)
            return [
                "on": on, "offered": offered, "copies": copies, "copyFailed": copyFailed, "busy": busy,
                "copyMsMean": (mean * 100).rounded() / 100, "coversAlone": coversAlone, "overlaysUnknown": overlaysUnknown,
                "outputs": outputs.map { o -> [String: Any] in
                    // In LiveVideoCounts.fields' order: the page reads these by name (13-native-9c-5).
                    LiveVideoCounts.row(id: o.spec.id, [o.encoded, o.keys, o.bytes, o.behind, o.repeats, o.failed, o.unwritten],
                                        config: o.avcC != nil)
                },
            ]
        }
    }

    // MARK: - On `queue`

    private func endHere() {
        timer?.cancel()
        timer = nil
        lock.lock(); on = false; lock.unlock()
        for out in outputs {
            VTCompressionSessionCompleteFrames(out.session, untilPresentationTimeStamp: .invalid)
            VTCompressionSessionInvalidate(out.session)
        }
        // The counts stay readable after a stop (the check reads them), until the next start.
        plan = nil
        textures = [:]
    }

    private func session(for spec: LiveVideoPlan.Output, plan: LiveVideoPlan) -> Result<Output, Problem> {
        var made: VTCompressionSession?
        let status = VTCompressionSessionCreate(
            allocator: nil, width: Int32(spec.width), height: Int32(spec.height), codecType: kCMVideoCodecType_H264,
            encoderSpecification: nil, imageBufferAttributes: nil, compressedDataAllocator: nil,
            outputCallback: nil, refcon: nil, compressionSessionOut: &made)
        guard status == noErr, let session = made else { return .failure(Problem("VideoToolbox said \(status)")) }
        // The page's encoder's choices (liveStream.ts: High profile, realtime, no B-frames so
        // the decode order is the show order the muxer writes), and its key interval.
        let keyFrames = max(1, Int((plan.fps * plan.keySeconds).rounded()))
        let settings: [CFString: Any] = [
            kVTCompressionPropertyKey_RealTime: true,
            kVTCompressionPropertyKey_ProfileLevel: kVTProfileLevel_H264_High_AutoLevel,
            kVTCompressionPropertyKey_AllowFrameReordering: false,
            kVTCompressionPropertyKey_AverageBitRate: spec.bitrate,
            // Over any one second, no more than half again the average: a live ingest buffers
            // a few seconds, and a burst past that is what makes it drop to the next key.
            kVTCompressionPropertyKey_DataRateLimits: [Double(spec.bitrate) * 1.5 / 8, 1.0] as CFArray,
            kVTCompressionPropertyKey_ExpectedFrameRate: plan.fps,
            kVTCompressionPropertyKey_MaxKeyFrameInterval: keyFrames,
            kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration: plan.keySeconds,
            kVTCompressionPropertyKey_ColorPrimaries: kCVImageBufferColorPrimaries_ITU_R_709_2,
            kVTCompressionPropertyKey_TransferFunction: kCVImageBufferTransferFunction_ITU_R_709_2,
            kVTCompressionPropertyKey_YCbCrMatrix: kCVImageBufferYCbCrMatrix_ITU_R_709_2,
        ]
        for (key, value) in settings {
            let s = VTSessionSetProperty(session, key: key, value: value as CFTypeRef)
            // Only the rate limit may be refused (an encoder that does not take it still
            // keeps the average); every other setting is what makes the stream the page's.
            if s != noErr, key != kVTCompressionPropertyKey_DataRateLimits {
                VTCompressionSessionInvalidate(session)
                return .failure(Problem("VideoToolbox refused \(key) (\(s))"))
            }
        }
        VTCompressionSessionPrepareToEncodeFrames(session)
        var pool: CVPixelBufferPool?
        let attributes: [CFString: Any] = [
            kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            kCVPixelBufferWidthKey: spec.width, kCVPixelBufferHeightKey: spec.height,
            kCVPixelBufferIOSurfacePropertiesKey: [:] as [String: Any],
            kCVPixelBufferMetalCompatibilityKey: true,
        ]
        guard CVPixelBufferPoolCreate(nil, nil, attributes as CFDictionary, &pool) == kCVReturnSuccess, let pool else {
            VTCompressionSessionInvalidate(session)
            return .failure(Problem("no buffers for its size"))
        }
        return .success(Output(spec: spec, session: session, pool: pool))
    }

    /// The surface into a fresh buffer for each output, through its crop and its overlays.
    private func copy(_ surface: IOSurfaceRef, p3: Bool) {
        guard plan != nil else { return }
        offered += 1
        guard let texture = texture(surface) else { copyFailed += 1; return }
        let half = texture.pixelFormat == .rgba16Float
        guard let source = CGColorSpace(name: half ? (p3 ? CGColorSpace.extendedDisplayP3 : CGColorSpace.extendedSRGB) : CGColorSpace.sRGB),
              let raw = CIImage(mtlTexture: texture, options: [.colorSpace: source]) else { copyFailed += 1; return }
        let cw = texture.width, ch = texture.height
        let start = CACurrentMediaTime()
        for out in outputs {
            let w = out.spec.width, h = out.spec.height
            if out.cropFor == nil || out.cropFor!.cw != cw || out.cropFor!.ch != ch {
                out.cropFor = (cw, ch, LiveCrop.of(cw: Double(cw), ch: Double(ch), w: Double(w), h: Double(h), fit: out.spec.fit))
            }
            let c = out.cropFor!.crop
            // A Metal texture's first row is the picture's top, and CIImage(mtlTexture:) puts
            // that row at y = 0, so the raw image's space is the page canvas's (y down): the
            // page's crop applies to it as written, scale then move, and one flip at the end
            // turns the output's canvas into Core Image's bottom-up buffer.
            let placed = raw.cropped(to: CGRect(x: c.sx, y: c.sy, width: c.sw, height: c.sh))
                .transformed(by: CGAffineTransform(a: c.scale, b: 0, c: 0, d: c.scale, tx: c.tx, ty: c.ty))
                .transformed(by: CGAffineTransform(a: 1, b: 0, c: 0, d: -1, tx: 0, ty: CGFloat(h)))
            if render(compose(placed, out), into: out) { out.fresh = true } else { copyFailed += 1 }
        }
        copies += 1
        lastFresh = CACurrentMediaTime()
        copyMs.append((lastFresh - start) * 1000)
        if copyMs.count > 600 { copyMs.removeFirst(copyMs.count - 600) }
    }

    /// The frame (or black, where `contain` leaves bars or there is no frame) under the
    /// stand-by card, the caption, then the warning: the order the page's `stage()` draws them.
    private func compose(_ plate: CIImage?, _ out: Output) -> CIImage {
        let box = CGRect(x: 0, y: 0, width: out.spec.width, height: out.spec.height)
        var image = (plate ?? CIImage.empty()).composited(over: CIImage(color: .black).cropped(to: box))
        for layer in [LiveOverlay.Layer.cover, .caption, .warning] {
            guard let l = out.layers[layer], l.alpha > 0, let picture = l.image else { continue }
            image = faded(fitted(picture, box), l.alpha).composited(over: image)
        }
        return image.cropped(to: box)
    }

    /// The page draws an overlay at the output's size; one of another size (an output
    /// changed under it) is stretched to the box rather than left in a corner.
    private func fitted(_ picture: CIImage, _ box: CGRect) -> CIImage {
        let e = picture.extent
        guard e.width > 0, e.height > 0, e.size != box.size || e.origin != .zero else { return picture }
        return picture.transformed(by: CGAffineTransform(translationX: -e.minX, y: -e.minY))
            .transformed(by: CGAffineTransform(scaleX: box.width / e.width, y: box.height / e.height))
    }

    private func faded(_ picture: CIImage, _ alpha: Float) -> CIImage {
        guard alpha < 1 else { return picture }
        return picture.applyingFilter("CIColorMatrix", parameters: ["inputAVector": CIVector(x: 0, y: 0, z: 0, w: CGFloat(alpha))])
    }

    private func render(_ image: CIImage, into out: Output) -> Bool {
        var made: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(nil, out.pool, &made) == kCVReturnSuccess, let buffer = made else { return false }
        CVBufferSetAttachment(buffer, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(buffer, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, .shouldPropagate)
        CVBufferSetAttachment(buffer, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, .shouldPropagate)
        let destination = CIRenderDestination(pixelBuffer: buffer)
        destination.colorSpace = target
        do {
            // Waited for: the surface goes back to the helper when the copies return.
            _ = try context.startTask(toRender: image, to: destination).waitUntilCompleted()
        } catch {
            return false
        }
        out.latest = buffer
        return true
    }

    private func texture(_ surface: IOSurfaceRef) -> MTLTexture? {
        let id = IOSurfaceGetID(surface)
        if let t = textures[id] { return t }
        // The plate remakes its surfaces on a resize or a reopen: the old ones' textures go,
        // rather than one more held for each surface the plate ever had.
        if textures.count >= 12 { textures = [:] }
        let half = IOSurfaceGetPixelFormat(surface) == 0x5247_6841
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: half ? .rgba16Float : .bgra8Unorm, width: IOSurfaceGetWidth(surface), height: IOSurfaceGetHeight(surface), mipmapped: false)
        d.usage = .shaderRead
        d.storageMode = device.hasUnifiedMemory ? .shared : .managed
        let t = device.makeTexture(descriptor: d, iosurface: surface, plane: 0)
        textures[id] = t
        return t
    }

    /// The stream's clock: when a frame is due, each output encodes its newest buffer.
    private func tick() {
        guard let plan else { return }
        let now = CACurrentMediaTime()
        let ms = (now - hostT0) * 1000
        let due = plan.due(atMs: ms)
        guard due > lastDue else { return }
        lastDue = due
        let at = plan.dueMs(due)
        let bucket = plan.keyBucket(atMs: at)
        let key = bucket != lastBucket
        lastBucket = bucket
        // The plate has stopped handing frames over (the helper ended, a window hidden): the
        // stand-by card still reaches the stream on its own, over black, so a performer who
        // puts it up sees it go out; anything else repeats the last frame.
        let stale = lastFresh == 0 || now - lastFresh > 0.5
        for out in outputs {
            if stale, let cover = out.layers[.cover], cover.alpha > 0, cover.image != nil {
                if render(compose(nil, out), into: out) { out.fresh = true; coversAlone += 1 }
            }
            guard let buffer = out.latest else { continue }
            if !out.fresh { lock.lock(); out.repeats += 1; lock.unlock() }
            out.fresh = false
            encode(buffer, out, at: at, key: key)
        }
    }

    private func encode(_ buffer: CVPixelBuffer, _ out: Output, at ms: Double, key: Bool) {
        lock.lock()
        // The encoder behind by three frames drops this one, as the page's did
        // (`encodeQueueSize >= 3`), unless it is a key frame, which the stream cannot do without.
        if out.pending >= 3, !key { out.behind += 1; lock.unlock(); return }
        out.pending += 1
        lock.unlock()
        let pts = CMTime(value: CMTimeValue((ms * 1000).rounded()), timescale: 1_000_000)
        let options: CFDictionary? = key ? [kVTEncodeFrameOptionKey_ForceKeyFrame: true] as CFDictionary : nil
        let id = out.spec.id
        let status = VTCompressionSessionEncodeFrame(out.session, imageBuffer: buffer, presentationTimeStamp: pts, duration: .invalid,
                                                     frameProperties: options, infoFlagsOut: nil) { [weak self] status, _, sample in
            self?.encoded(out, id: id, ms: ms, status: status, sample: sample)
        }
        if status != noErr {
            lock.lock(); out.pending -= 1; out.failed += 1; lock.unlock()
        }
    }

    /// VideoToolbox's thread: the frame, and the decoder config first whenever it changes,
    /// down the stream helper's pipe.
    private func encoded(_ out: Output, id: String, ms: Double, status: OSStatus, sample: CMSampleBuffer?) {
        lock.lock(); out.pending -= 1; lock.unlock()
        guard status == noErr, let sample, let block = CMSampleBufferGetDataBuffer(sample) else {
            lock.lock(); out.failed += 1; lock.unlock()
            return
        }
        let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[CFString: Any]]
        let isKey = !(attachments?.first?[kCMSampleAttachmentKey_NotSync] as? Bool ?? false)
        let length = CMBlockBufferGetDataLength(block)
        var data = Data(count: length)
        let copied = data.withUnsafeMutableBytes { CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: $0.baseAddress!) }
        guard copied == kCMBlockBufferNoErr else { lock.lock(); out.failed += 1; lock.unlock(); return }
        var body = Data()
        if let description = CMSampleBufferGetFormatDescription(sample),
           let atoms = CMFormatDescriptionGetExtension(description, extensionKey: kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms) as? [String: Any],
           let avcC = atoms["avcC"] as? Data {
            lock.lock()
            let changed = out.avcC != avcC
            if changed { out.avcC = avcC }
            lock.unlock()
            if changed, let config = LiveWire.configRecord(output: id, avcC: avcC) { body.append(config) }
        }
        guard let record = LiveWire.videoRecord(output: id, key: isKey, ms: ms, data: data) else { lock.lock(); out.failed += 1; lock.unlock(); return }
        body.append(record)
        let wrote = helper.appMedia(body)
        lock.lock()
        if wrote {
            out.encoded += 1
            out.bytes += data.count
            if isKey { out.keys += 1 }
        } else {
            out.unwritten += 1
            // Not written (no helper running yet, or it died): the config goes again with the
            // next frame, so a helper that comes back is never sent frames it cannot decode.
            out.avcC = nil
        }
        lock.unlock()
    }
}
#endif
