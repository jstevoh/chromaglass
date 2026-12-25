#if canImport(AppKit)
import AppKit
import AVFoundation
import ChromaGlassShellCore
import CoreMedia
import CoreVideo
import Foundation
import ImageIO
import IOSurface
import ScreenCaptureKit
import VideoToolbox

/// A live film (a window or a camera) as the helper's film pictures (PLAN 13-native-6b-3e,
/// 6b-3g): every frame the capture hands over copied into a surface of this app's own that
/// the helper can open, and named to it on the refresh, as FilmFrames names a decoded file's.
///
/// Why a copy, and not the capture's own buffer. The helper opens a picture by its surface's
/// id (`IOSurfaceLookup`), which finds only a surface made global; ScreenCaptureKit's and the
/// camera's buffers are private to this process, so the id of one means nothing over there.
/// AVPlayerItemVideoOutput can be asked for global surfaces (FilmFrames.swift); the capture
/// cannot. So each frame is copied once, by VideoToolbox's pixel transfer (the GPU's scaler,
/// not a loop over bytes), into a pool of BGRA surfaces made global and Metal-ready, which is
/// the very kind FilmFrames hands the helper, so the helper's side needs nothing new. The copy
/// also scales: a 6K display or a 4K camera arrives at most `LONGEST` pixels on its long side,
/// which is more than the plate's film texture ever shows and a quarter of the bytes.
///
/// Why a ring of four. A frame named to the helper is opened there a refresh or so later; the
/// last `KEEP` are held so a surface is never handed back to the pool, and drawn over, while
/// the helper may still be reading it (the same count, for the same reason, as FilmFrames').
///
/// Threads: `take` runs on the capture's queue, `picture` and `again` on the plate's frames
/// queue, `jpeg` on the page door's queue; every touch of the ring holds the lock.
@available(macOS 14.0, *)
final class LiveFilm {
    private static let KEEP = 4
    private static let LONGEST = 1920
    private let lock = NSLock()
    private var transfer: VTPixelTransferSession?
    private var pool: CVPixelBufferPool?
    private var poolSize = (0, 0)
    private var kept: [CVPixelBuffer] = []
    /// Counted up on every frame kept; `shownSerial` is the last one named to the helper, so
    /// a refresh with no new frame names nothing (a still window sends none for a long while).
    private var serial = 0
    private var shownSerial = 0
    private var jpegSerial = -1
    private var jpegData: Data?
    private(set) var taken = 0
    private(set) var named = 0
    private(set) var resent = 0
    private(set) var idle = 0
    private(set) var failed = 0
    private(set) var width = 0
    private(set) var height = 0

    /// One frame from the capture (its queue).
    func take(_ source: CVPixelBuffer) {
        let sw = CVPixelBufferGetWidth(source), sh = CVPixelBufferGetHeight(source)
        guard sw > 0, sh > 0 else { return }
        let scale = min(1, Double(Self.LONGEST) / Double(max(sw, sh)))
        // Even sizes: some of the GPU's scalers refuse an odd chroma-sized target.
        let w = max(2, Int((Double(sw) * scale).rounded()) & ~1), h = max(2, Int((Double(sh) * scale).rounded()) & ~1)
        lock.lock()
        defer { lock.unlock() }
        if transfer == nil {
            var made: VTPixelTransferSession?
            VTPixelTransferSessionCreate(allocator: kCFAllocatorDefault, pixelTransferSessionOut: &made)
            if let made { VTSessionSetProperty(made, key: kVTPixelTransferPropertyKey_ScalingMode, value: kVTScalingMode_Letterbox) }
            transfer = made
        }
        if pool == nil || poolSize != (w, h) {
            let attributes: [String: Any] = [
                kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
                kCVPixelBufferWidthKey as String: w,
                kCVPixelBufferHeightKey as String: h,
                kCVPixelBufferIOSurfacePropertiesKey as String: [kIOSurfaceIsGlobal as String: true],
                kCVPixelBufferMetalCompatibilityKey as String: true,
            ]
            var made: CVPixelBufferPool?
            CVPixelBufferPoolCreate(kCFAllocatorDefault, nil, attributes as CFDictionary, &made)
            pool = made
            poolSize = (w, h)
            kept = []
        }
        var out: CVPixelBuffer?
        guard let transfer, let pool, CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &out) == kCVReturnSuccess, let out,
              VTPixelTransferSessionTransferImage(transfer, from: source, to: out) == noErr else { failed += 1; return }
        kept.append(out)
        if kept.count > Self.KEEP { kept.removeFirst() }
        serial += 1
        taken += 1
        width = w
        height = h
    }

    /// The newest frame, if the helper has not been told of it yet, as a helper `picture` line.
    func picture(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        lock.lock(); defer { lock.unlock() }
        guard serial != shownSerial, let buffer = kept.last else { idle += 1; return nil }
        shownSerial = serial
        named += 1
        return Self.line(buffer, hostTime)
    }

    /// The newest frame whether or not it was named before: for a new engine, which holds no
    /// frame of this film, while nothing new comes (a still window, 13-native-6b-3i).
    func again(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        lock.lock(); defer { lock.unlock() }
        guard let buffer = kept.last else { return nil }
        shownSerial = serial
        resent += 1
        return Self.line(buffer, hostTime)
    }

    var hasFrame: Bool { lock.lock(); defer { lock.unlock() }; return !kept.isEmpty }

    /// The film's frames let go (its capture stopped): a later picture names nothing. The
    /// serial is not wound back: a JPEG being made as this runs files itself under the old
    /// window's serial, and a serial that started again from 0 would reach that number and be
    /// served the old window's picture. Marking it shown is what makes `picture` name nothing.
    func clear() { lock.lock(); kept = []; shownSerial = serial; jpegData = nil; jpegSerial = -1; lock.unlock() }

    /// The newest frame as a JPEG at most 1280 pixels long, for the page's own `<video>` (the
    /// desk's look at the film and useFilmSense's reading of it, `src/lib/filmAppWindow.ts`).
    /// Made only when asked and once per frame, so a page that asks ten times a second costs
    /// ten encodes a second whatever rate the window changes at.
    func jpeg() -> Data? {
        lock.lock()
        if jpegSerial == serial, let jpegData { lock.unlock(); return jpegData }
        let buffer = kept.last, at = serial
        lock.unlock()
        guard let buffer else { return nil }
        var image: CGImage?
        VTCreateCGImageFromCVPixelBuffer(buffer, options: nil, imageOut: &image)
        let data = NSMutableData()
        guard let image, let dest = CGImageDestinationCreateWithData(data as CFMutableData, "public.jpeg" as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [
            kCGImageDestinationLossyCompressionQuality: 0.7,
            kCGImageDestinationImageMaxPixelSize: 1280,
        ] as CFDictionary)
        guard CGImageDestinationFinalize(dest) else { return nil }
        lock.lock(); jpegSerial = at; jpegData = data as Data; lock.unlock()
        return data as Data
    }

    private static func line(_ buffer: CVPixelBuffer, _ hostTime: CFTimeInterval) -> [String: Any]? {
        guard let surface = CVPixelBufferGetIOSurface(buffer)?.takeUnretainedValue() else { return nil }
        return [
            "type": "picture", "use": "film", "at": hostTime * 1000,
            "picture": ["kind": "surface", "id": IOSurfaceGetID(surface), "width": IOSurfaceGetWidth(surface), "height": IOSurfaceGetHeight(surface)],
        ]
    }

    var counts: [String: Any] {
        lock.lock(); defer { lock.unlock() }
        return ["taken": taken, "named": named, "resent": resent, "idle": idle, "failed": failed, "width": width, "height": height, "held": kept.count]
    }
}

/// The window and the camera the desk's Film can show, captured by this app (PLAN
/// 13-native-3e, 6b-3e, 6b-3g).
///
/// What it was. The Film panel's Window button calls the browser's `getDisplayMedia`, and
/// WKWebView has none: on the Mac app the button failed with "This browser cannot capture a
/// window", the one Film source the web page had that the app lacked. And a camera the page
/// opened played only in the page's `<video>`: with the plate drawn by Metal no bitmap
/// crosses to the helper (macWire), so the plate showed no camera at all.
///
/// The window, by the system's own picker. `SCContentSharingPicker` (macOS 14) is the panel
/// macOS draws itself, listing windows, apps and displays; the person picks one and this app
/// is handed a filter for that alone. Why it and not a list of our own from SCShareableContent:
/// a list of every window needs the Screen Recording permission, a trip to System Settings and
/// a relaunch before the first frame; the picker needs none, because the person's pick is the
/// permission, exactly as the browser's picker is on the web. Our own windows are left out of
/// it (a plate filming itself is a feedback loop, not a film).
///
/// The camera, by AVFoundation, opened when the page's film names it (`filmPlay`'s
/// `{kind:'camera', label}`, src/engine/macFilm.ts). The page keeps its own camera open too,
/// for the desk and useFilmSense; macOS lets two sessions read one camera, and the plate's
/// frames then come from this one, as surfaces, never through the page.
///
/// Main thread for the picker's and the camera's switches; the frames arrive on `queue`.
@available(macOS 14.0, *)
final class FilmCapture: NSObject, SCContentSharingPickerObserver, SCStreamDelegate, SCStreamOutput, AVCaptureVideoDataOutputSampleBufferDelegate {
    static let shared = FilmCapture()
    /// The page door's route the window's JPEGs are served on (FrameDoor's `serve`).
    static let route = "film-window"
    private static let FPS: Int32 = 60

    /// The picked window's frames (one window at a time, as the page's Film shows one).
    let window = LiveFilm()
    private let queue = DispatchQueue(label: "chromaglass film capture", qos: .userInteractive)
    private var stream: SCStream?
    private var observing = false
    /// The page's `pick`, answered when the person picks or cancels.
    private var pending: (([String: Any]) -> Void)?
    /// Told when the window's capture ends without the page asking (the window closed, the
    /// person stopped sharing from the menu bar): ShowWindow tells the page on `film-window`.
    var onEnded: (() -> Void)?
    private(set) var picks = 0
    private(set) var cancels = 0
    private(set) var ends = 0
    private(set) var faults: [String] = []

    private var camera: AVCaptureSession?
    private var cameraFilm: LiveFilm?
    private var cameraName: String?
    /// The camera asked to keep to the plate's rate, so that it is let go again at close, and
    /// what it answered: the rate asked, and the one the device says it is held to once its
    /// session runs (6b-3k). Both on `queue`, as the film is.
    private var cameraHeld: AVCaptureDevice?
    private var cameraRate: [String: Any]?

    // MARK: The window

    /// Show the system's picker; `reply` hears `{ok, width, height}` or `{ok: false, why}`.
    func pick(_ reply: @escaping ([String: Any]) -> Void) {
        dispatchPrecondition(condition: .onQueue(.main))
        pending?(["ok": false, "why": "asked again"])
        pending = reply
        let picker = SCContentSharingPicker.shared
        if !observing { picker.add(self); observing = true }
        var config = SCContentSharingPickerConfiguration()
        config.allowedPickerModes = [.singleWindow, .singleApplication, .singleDisplay]
        if let own = Bundle.main.bundleIdentifier { config.excludedBundleIDs = [own] }
        picker.defaultConfiguration = config
        picker.isActive = true
        picker.present()
    }

    /// The page put the window down (another source, or none).
    func stopWindow() {
        dispatchPrecondition(condition: .onQueue(.main))
        stream?.stopCapture(completionHandler: nil)
        stream = nil
        window.clear()
        SCContentSharingPicker.shared.isActive = false
    }

    func state() -> [String: Any] {
        // The camera's film is set and let go on `queue` (openCamera, shutCamera), so it is read
        // there too, not raced from the main thread that asks for the state.
        let (camera, rate) = queue.sync { (cameraFilm, cameraRate) }
        return ["live": stream != nil, "picking": pending != nil, "picks": picks, "cancels": cancels, "ends": ends,
                "faults": faults, "window": window.counts, "camera": camera?.counts ?? NSNull(), "cameraRate": rate ?? NSNull()]
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker, didUpdateWith filter: SCContentFilter, for stream: SCStream?) {
        DispatchQueue.main.async { [weak self] in self?.start(filter) }
    }

    func contentSharingPicker(_ picker: SCContentSharingPicker, didCancelFor stream: SCStream?) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.cancels += 1
            self.answer(["ok": false, "why": "cancelled"])
        }
    }

    func contentSharingPickerStartDidFailWithError(_ error: Error) {
        DispatchQueue.main.async { [weak self] in
            self?.fault("picker: \(error.localizedDescription)")
            self?.answer(["ok": false, "why": error.localizedDescription])
        }
    }

    private func answer(_ result: [String: Any]) {
        let reply = pending
        pending = nil
        reply?(result)
    }

    private func fault(_ text: String) { if faults.count < 10 { faults.append(text) } }

    /// The person's pick, captured at its own pixels (capped at LiveFilm's long side, which
    /// is all the plate keeps), up to sixty frames a second: a window that changes less often
    /// sends fewer, and a still one none after its first (`SCFrameStatus.idle`, skipped).
    private func start(_ filter: SCContentFilter) {
        picks += 1
        stream?.stopCapture(completionHandler: nil)
        stream = nil
        window.clear()
        let scale = Double(filter.pointPixelScale)
        var w = filter.contentRect.width * scale, h = filter.contentRect.height * scale
        let longest = max(w, h)
        if longest > 1920 { w *= 1920 / longest; h *= 1920 / longest }
        let config = SCStreamConfiguration()
        config.width = max(2, Int(w))
        config.height = max(2, Int(h))
        config.pixelFormat = kCVPixelFormatType_32BGRA
        config.minimumFrameInterval = CMTime(value: 1, timescale: Self.FPS)
        config.queueDepth = 5
        config.showsCursor = true
        config.capturesAudio = false
        let made = SCStream(filter: filter, configuration: config, delegate: self)
        do {
            try made.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
        } catch {
            fault("output: \(error.localizedDescription)")
            answer(["ok": false, "why": error.localizedDescription])
            return
        }
        stream = made
        let size = ["width": config.width, "height": config.height]
        made.startCapture { [weak self] error in
            DispatchQueue.main.async {
                guard let self else { return }
                if let error {
                    self.fault("start: \(error.localizedDescription)")
                    if self.stream === made { self.stream = nil }
                    self.answer(["ok": false, "why": error.localizedDescription])
                } else {
                    // A change of pick from the menu bar's sharing item arrives with no `pick`
                    // asked: nothing to answer, and the page's film carries on with the new window.
                    self.answer(["ok": true, "width": size["width"] ?? 0, "height": size["height"] ?? 0])
                }
            }
        }
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, sampleBuffer.isValid,
              let attachments = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let raw = attachments.first?[.status] as? Int, SCFrameStatus(rawValue: raw) == .complete,
              let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        window.take(buffer)
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.stream === stream else { return }
            self.ends += 1
            self.fault("stopped: \(error.localizedDescription)")
            self.stream = nil
            self.window.clear()
            SCContentSharingPicker.shared.isActive = false
            self.onEnded?()
        }
    }

    // MARK: The camera

    /// The camera the page's film shows, by the name the page's track carries (WebKit labels
    /// a camera's track with the device's own localized name); the default camera when no
    /// device has that name. Its frames, as the helper's pictures. Any thread: the session is
    /// switched on `queue`, since starting one blocks for a few hundred milliseconds.
    func openCamera(named name: String) -> LiveFilm {
        let film = LiveFilm()
        queue.async { [weak self] in
            guard let self else { return }
            self.shutCamera()
            self.cameraFilm = film
            self.cameraName = name
            let found = AVCaptureDevice.DiscoverySession(
                deviceTypes: [.builtInWideAngleCamera, .external, .continuityCamera, .deskViewCamera],
                mediaType: .video, position: .unspecified
            ).devices
            guard let device = found.first(where: { $0.localizedName == name }) ?? AVCaptureDevice.default(for: .video),
                  let input = try? AVCaptureDeviceInput(device: device) else {
                DispatchQueue.main.async { self.fault("camera: none named \(name)") }
                return
            }
            let session = AVCaptureSession()
            let output = AVCaptureVideoDataOutput()
            output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
            output.alwaysDiscardsLateVideoFrames = true
            output.setSampleBufferDelegate(self, queue: self.queue)
            session.beginConfiguration()
            if session.canAddInput(input) { session.addInput(input) }
            if session.canAddOutput(output) { session.addOutput(output) }
            session.commitConfiguration()
            self.startAtThePlatesRate(session, device)
            self.camera = session
        }
        return film
    }

    /// Start the camera, asked for no more frames than the plate shows (CameraRate, 6b-3k).
    /// After the session is made: adding the input to a session chooses the device's format, and
    /// choosing one puts its rate back to the default.
    ///
    /// The device is locked from before its ranges are read until the session runs, for two
    /// reasons. A duration outside the active format's ranges raises an exception Swift cannot
    /// catch, and the page's own capture may have the same camera open and change its format, so
    /// the ranges read and the duration set must be the same format's. And on a Mac a session is
    /// free to choose the format again as it starts, default rate and all, unless the lock is
    /// still held then. A device that will not give the lock (another program is holding its
    /// settings) starts at its own rate and says so in `faults`.
    ///
    /// The longest frame is raised first where it is shorter than the one asked: a format of
    /// single rates may come up with both at a 120th, and for the moment between the two lines
    /// the shortest would then be longer than the longest.
    ///
    /// What was asked is not proof of what is held, so the rate is read back once it runs, and a
    /// camera that kept a faster one is a fault: the plate still shows it, at the old cost.
    private func startAtThePlatesRate(_ session: AVCaptureSession, _ device: AVCaptureDevice) {
        do { try device.lockForConfiguration() } catch {
            let why = error.localizedDescription
            DispatchQueue.main.async { self.fault("camera: its rate could not be set: \(why)") }
            session.startRunning()
            let own: Any = Self.rate(device.activeVideoMinFrameDuration) ?? NSNull()
            cameraRate = ["was": own, "asked": NSNull(), "held": own]
            return
        }
        let ranges = device.activeFormat.videoSupportedFrameRateRanges
        let was = Self.rate(device.activeVideoMinFrameDuration)
        let ask = CameraRate.ask(plate: Double(Self.FPS), ranges: ranges.map { .init(slowest: $0.minFrameRate, fastest: $0.maxFrameRate) }, now: was)
        if let ask {
            let duration: CMTime
            switch ask.duration {
            case .fastest: duration = ranges[ask.range].minFrameDuration
            case .slowest: duration = ranges[ask.range].maxFrameDuration
            case .plate: duration = CMTime(value: 1, timescale: Self.FPS)
            }
            if device.activeVideoMaxFrameDuration.isNumeric, device.activeVideoMaxFrameDuration < duration { device.activeVideoMaxFrameDuration = duration }
            device.activeVideoMinFrameDuration = duration
            cameraHeld = device
        }
        session.startRunning()
        device.unlockForConfiguration()
        let held = Self.rate(device.activeVideoMinFrameDuration)
        cameraRate = ["was": was ?? NSNull(), "asked": ask?.rate ?? NSNull(), "held": held ?? NSNull()]
        if let ask, let held, held > ask.rate * 1.01 {
            DispatchQueue.main.async { self.fault("camera: asked for \(ask.rate) frames a second, it kept \(held)") }
        }
    }

    /// Frames a second of a device's shortest frame; nil when it does not say one.
    private static func rate(_ shortest: CMTime) -> Double? {
        shortest.isNumeric && shortest.seconds > 0 ? 1 / shortest.seconds : nil
    }

    /// The page's film left the camera. Given the film it was handed, only that camera closes:
    /// a follow that goes after another has opened a camera does not shut the newer one.
    func closeCamera(_ film: LiveFilm? = nil) {
        queue.async { [weak self] in
            guard let self, film == nil || self.cameraFilm === film else { return }
            self.shutCamera()
        }
    }

    private func shutCamera() {
        camera?.stopRunning()
        camera = nil
        // The rate is the device's, not the session's: left set, the page's own capture of the
        // same camera, or the next film's, would find it held. `.invalid` is AVFoundation's
        // word for the format's own default.
        if let held = cameraHeld, (try? held.lockForConfiguration()) != nil {
            held.activeVideoMinFrameDuration = .invalid
            held.activeVideoMaxFrameDuration = .invalid
            held.unlockForConfiguration()
        }
        cameraHeld = nil
        cameraRate = nil
        cameraFilm?.clear()
        cameraFilm = nil
        cameraName = nil
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        cameraFilm?.take(buffer)
    }
}
/// The show window's `film-window` message (ShowWindow's switch), kept here beside the
/// capture it drives so the window's file stays under its size line.
extension ShowWindow {
    /// `film-window`'s ops. The door's picture route is made on first use, not at launch, so
    /// a show that never films a window leaves the door as it was; and made again on every
    /// use (a dictionary set), so a show window opened anew is the one told and served.
    func filmWindow(_ op: String, reply: @escaping (Any?, String?) -> Void) {
        let capture = FilmCapture.shared
        capture.onEnded = { [weak self] in self?.say(FilmCapture.route, ["ended": true]) }
        let film = capture.window
        frames.serve(FilmCapture.route, on: DispatchQueue.global(qos: .userInitiated)) { film.jpeg() }
        switch op {
        case "pick": capture.pick { reply($0, nil) }
        case "stop": capture.stopWindow(); reply(true, nil)
        default: reply(capture.state(), nil)
        }
    }
}
#endif
