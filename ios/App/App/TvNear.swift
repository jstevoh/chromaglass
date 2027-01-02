import AVFoundation
import Capacitor
import Foundation
import Network
import UIKit

/**
 Native half of the TV-ear home-network link (`src/lib/tvNear.ts`,
 `docs/near.md` in the TV ear kit).

 The plugin browses Bonjour for `_chromaglass-tv._tcp`, opens one
 `NWConnection` over TCP (`TCP_NODELAY`) and one over UDP to the same resolved
 home host and port, splits incoming TCP bytes on `\n` (closing past 4096
 bytes), sends lines and 12-byte datagrams, and clears
 `UIApplication.shared.isIdleTimerDisabled` when asked.

 While listening for a TV, it also owns the recording `AVAudioSession`
 (`.record`, mode `.measurement`, no voice processing) and an `AVAudioEngine`
 tap feeding `TvEar` and `TvMeasureSender` in Swift. That lets listening carry
 on after the phone locks without waiting on web-view timers: this plugin sends
 the 12-byte UDP measures and the 5 s `{"still":1}` keepalive itself, stops
 and releases the microphone on Stop, on `replaced`, after 15 s of TV silence,
 or when a call or another app interrupts the audio session, and reports levels
 to the page roughly ten times a second.

 It connects only to services discovered by the active browse, and refuses
 any resolved endpoint outside the home-network address ranges.
 */
@objc(TvNearPlugin)
public class TvNearPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TvNearPlugin"
    public let jsName = "TvNear"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "find", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopFinding", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "link", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "say", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "measure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "awake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlink", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopListening", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listeningState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setCalibration", returnType: CAPPluginReturnPromise)
    ]

    private static let serviceType = "_chromaglass-tv._tcp"
    private static let maxLineBytes = 4096
    private static let measurePacketBytes = 12
    private static let tokenBytes = 4
    private static let connectTimeoutSeconds: TimeInterval = 8
    private static let browseRetrySeconds: TimeInterval = 2
    private static let stillMs: UInt64 = 5_000
    private static let quietMs: UInt64 = 15_000
    private static let heartbeatIntervalMs = 500
    private static let tapBufferFrames: AVAudioFrameCount = 1024
    private static let measuresPerSecond = 60.0
    private static let levelEveryMeasures = 6   // ~10 Hz across the bridge
    private static let packetEveryMeasures = 2  // 30 Hz over UDP

    private let queue = DispatchQueue(label: "app.chromaglass.tvnear")
    private var browser: NWBrowser?
    private var finding = false
    private var browseGeneration: UInt64 = 0
    private var retryWorkItem: DispatchWorkItem?
    private var nextServiceId = 1
    private var idsByKey: [String: String] = [:]
    private var resultsById: [String: NWBrowser.Result] = [:]

    private var generation: UInt64 = 0
    private var tcp: NWConnection?
    private var udp: NWConnection?
    private var pendingLinkCall: CAPPluginCall?
    private var linkReady = false
    private var receiveBuffer = Data()
    private let awakeLock = NSLock()
    private var awakeHeld = false
    private var listeningWantsSleep = false
    private var savedIdleTimerDisabled: Bool? = nil

    // Native listening state; accessed only on `queue`.
    private var listenGeneration: UInt64 = 0
    private var listenActive = false
    private var lastStopReason: String?
    private var listenToken: [UInt8] = []
    private var audioEngine: AVAudioEngine?
    private var ear: TvEar?
    private var sender: TvMeasureSender?
    private var sampleCursor = 0.0
    private var nextMeasureAt = 0.0
    private var samplesPerMeasure = 800.0
    private var measureCount = 0
    private var meterPeak = TvEarReading.zero
    /// The last reading before the room's profile shaped it, for the page's
    /// calibration run (see `processSamplesLocked`).
    private var meterRaw = TvEarReading.zero

    // The room's profile, or nil for none. It has its own lock and is not one
    // more piece of the queue's state, because `listen` has to set it the
    // moment the call arrives, before its hops to the main thread and back for
    // the microphone's permission: a change the page makes while that question
    // is on the screen (a calibration run begun by the same tap) arrives after
    // `listen` and has to win, and it would not if `listen` set the profile
    // only when it got back to the queue. Capacitor hands a plugin its calls
    // one at a time, in the order the page made them.
    private let calibrationLock = NSLock()
    private var calibrationValue: TvRoomCalibration?
    private var lastHeardMs: UInt64 = 0
    private var lastSaidMs: UInt64 = 0
    private var heartbeatTimer: DispatchSourceTimer?
    private var interruptionObserver: NSObjectProtocol?
    private var resetObserver: NSObjectProtocol?
    private var routeObserver: NSObjectProtocol?

    deinit {
        // Release browse, link, audio capture and screen-awake state if the
        // plugin goes away without the page calling stopFinding, stopListening,
        // unlink or awake(false).
        let oldBrowser = browser
        let oldRetry = retryWorkItem
        let oldTcp = tcp
        let oldUdp = udp
        let oldPending = pendingLinkCall
        let oldTimer = heartbeatTimer
        let oldEngine = audioEngine
        let oldInterruption = interruptionObserver
        let oldReset = resetObserver
        let oldRoute = routeObserver
        let wasListening = listenActive
        let clearAwake = takeAwakeHeld()
        let restoreIdleTimer = takeSavedIdleTimerOnDeinit()
        browser = nil
        retryWorkItem = nil
        tcp = nil
        udp = nil
        pendingLinkCall = nil
        heartbeatTimer = nil
        audioEngine = nil
        interruptionObserver = nil
        resetObserver = nil
        routeObserver = nil
        listenActive = false
        oldRetry?.cancel()
        oldTimer?.cancel()
        oldBrowser?.stateUpdateHandler = nil
        oldBrowser?.browseResultsChangedHandler = nil
        oldBrowser?.cancel()
        oldTcp?.stateUpdateHandler = nil
        oldTcp?.cancel()
        oldUdp?.cancel()
        oldPending?.reject("Link cancelled.")
        if let oldInterruption { NotificationCenter.default.removeObserver(oldInterruption) }
        if let oldReset { NotificationCenter.default.removeObserver(oldReset) }
        if let oldRoute { NotificationCenter.default.removeObserver(oldRoute) }
        if let oldEngine {
            oldEngine.inputNode.removeTap(onBus: 0)
            oldEngine.stop()
            oldEngine.reset()
        }
        if wasListening {
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
        if let restoreIdleTimer {
            DispatchQueue.main.async {
                UIApplication.shared.isIdleTimerDisabled = restoreIdleTimer
            }
        } else if clearAwake {
            DispatchQueue.main.async {
                UIApplication.shared.isIdleTimerDisabled = false
            }
        }
    }

    @objc override public func removeAllListeners(_ call: CAPPluginCall?) {
        // CapacitorBridge.reset() calls removeAllListeners with nil when the
        // page reloads or navigates away; tear down browse, link, audio and wake lock.
        queue.async { [weak self] in
            guard let self else { return }
            self.stopBrowserLocked()
            self.stopListeningLocked(reason: nil, emit: false)
            self.teardownLocked(emitClosedWhy: nil)
        }
        clearAwakeIfHeld()
        if let call {
            super.removeAllListeners(call)
        } else {
            eventListeners?.removeAllObjects()
        }
    }

    @objc func find(_ call: CAPPluginCall) {
        queue.async { [weak self] in
            guard let self else {
                call.reject("Plugin unavailable.")
                return
            }
            self.finding = true
            self.startBrowserLocked()
            call.resolve()
        }
    }

    @objc func stopFinding(_ call: CAPPluginCall) {
        queue.async {
            self.stopBrowserLocked()
            call.resolve()
        }
    }

    private func stopBrowserLocked() {
        finding = false
        browseGeneration &+= 1
        retryWorkItem?.cancel()
        retryWorkItem = nil
        browser?.stateUpdateHandler = nil
        browser?.browseResultsChangedHandler = nil
        browser?.cancel()
        browser = nil
    }

    private func startBrowserLocked() {
        browseGeneration &+= 1
        let myBrowseGen = browseGeneration
        retryWorkItem?.cancel()
        retryWorkItem = nil
        browser?.stateUpdateHandler = nil
        browser?.browseResultsChangedHandler = nil
        browser?.cancel()
        browser = nil

        let browser = NWBrowser(
            for: .bonjourWithTXTRecord(type: Self.serviceType, domain: nil),
            using: .tcp
        )
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
            self.updateFound(results)
        }
        browser.stateUpdateHandler = { [weak self] state in
            guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
            if case .failed = state {
                // Cancel the failed browser and retry after a short wait so
                // discovery recovers without restarting the app, unless stopped.
                self.resultsById.removeAll()
                self.emitFound([])
                self.browser?.stateUpdateHandler = nil
                self.browser?.browseResultsChangedHandler = nil
                self.browser?.cancel()
                self.browser = nil
                let work = DispatchWorkItem { [weak self] in
                    guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
                    self.retryWorkItem = nil
                    self.startBrowserLocked()
                }
                self.retryWorkItem = work
                self.queue.asyncAfter(deadline: .now() + Self.browseRetrySeconds, execute: work)
            }
        }
        self.browser = browser
        browser.start(queue: queue)
    }

    @objc func link(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty else {
            call.reject("Missing TV id.")
            return
        }
        queue.async { [weak self] in
            guard let self else {
                call.reject("Plugin unavailable.")
                return
            }
            guard let result = self.resultsById[id] else {
                call.reject("That TV is no longer on this Wi-Fi.")
                return
            }
            self.stopListeningLocked(reason: nil, emit: false)
            self.teardownLocked(emitClosedWhy: nil)
            self.generation &+= 1
            let myGen = self.generation
            self.pendingLinkCall = call
            self.linkReady = false

            let tcpOpts = NWProtocolTCP.Options()
            tcpOpts.noDelay = true
            let tcpParams = NWParameters(tls: nil, tcp: tcpOpts)
            // Pin IPv4, as ShowShell.swift does, so a TV with a global IPv6
            // address is not picked and then rejected by the home-address rule.
            (tcpParams.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
            let conn = NWConnection(to: result.endpoint, using: tcpParams)
            self.tcp = conn

            conn.stateUpdateHandler = { [weak self] state in
                guard let self, self.generation == myGen else { return }
                switch state {
                case .ready:
                    self.handleTcpReady(gen: myGen, connection: conn)
                case .failed(let error):
                    self.handleTcpEnded(gen: myGen, why: error.localizedDescription)
                case .cancelled:
                    self.handleTcpEnded(gen: myGen, why: "closed")
                default:
                    break
                }
            }
            conn.start(queue: self.queue)

            self.queue.asyncAfter(deadline: .now() + Self.connectTimeoutSeconds) { [weak self] in
                guard let self, self.generation == myGen, let pending = self.pendingLinkCall else { return }
                self.pendingLinkCall = nil
                self.teardownLocked(emitClosedWhy: nil)
                pending.reject("Could not connect to that TV.")
            }
        }
    }

    @objc func say(_ call: CAPPluginCall) {
        guard let line = call.getString("line") else {
            call.reject("Missing line.")
            return
        }
        let lineBytes = line.utf8.count
        guard lineBytes <= Self.maxLineBytes else {
            call.reject("Line too long.")
            return
        }
        var payload = Data(line.utf8)
        payload.append(0x0A)
        queue.async {
            guard let conn = self.tcp, self.linkReady else {
                call.reject("Not linked to a TV.")
                return
            }
            self.lastSaidMs = Self.monotonicMs()
            conn.send(content: payload, completion: .contentProcessed { error in
                if let error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve()
                }
            })
        }
    }

    @objc func measure(_ call: CAPPluginCall) {
        guard let raw = call.getArray("bytes"), raw.count == Self.measurePacketBytes else {
            call.reject("Expected twelve bytes.")
            return
        }
        var bytes = [UInt8]()
        bytes.reserveCapacity(Self.measurePacketBytes)
        for item in raw {
            guard let number = item as? NSNumber else {
                call.reject("Invalid measure byte.")
                return
            }
            let value = number.intValue
            guard value >= 0 && value <= 255 else {
                call.reject("Measure byte out of range.")
                return
            }
            bytes.append(UInt8(value))
        }
        let data = Data(bytes)
        queue.async {
            if let udp = self.udp, self.linkReady {
                udp.send(content: data, completion: .contentProcessed { _ in })
            }
            call.resolve()
        }
    }

    private func setRoomCalibration(_ next: TvRoomCalibration?) {
        calibrationLock.lock()
        calibrationValue = next
        calibrationLock.unlock()
    }

    private func roomCalibration() -> TvRoomCalibration? {
        calibrationLock.lock()
        defer { calibrationLock.unlock() }
        return calibrationValue
    }

    /// The profile in a call, or nil when it carries none. A number that is
    /// missing is read as the page reads it (`applyRoomCalibration` in
    /// `src/lib/tvRoomCalib.ts`): no floor, the lowest gain, a band left as it
    /// is; `TvRoomCalibration` holds the limits.
    private static func readCalibration(_ call: CAPPluginCall) -> TvRoomCalibration? {
        guard let cal = call.getObject("calibration") else { return nil }
        func number(_ value: Any?, _ missing: Double) -> Double {
            (value as? NSNumber)?.doubleValue ?? missing
        }
        let eq = cal["bandEq"] as? [String: Any]
        return TvRoomCalibration(
            noiseFloor: number(cal["noiseFloor"], .nan),
            inputGain: number(cal["inputGain"], .nan),
            bass: number(eq?["bass"], 1.0),
            mid: number(eq?["mid"], 1.0),
            treble: number(eq?["treble"], 1.0)
        )
    }

    /// The room's profile for the listener, changeable while it listens: the
    /// page sends none (`calibration: null`) for the ten seconds of a
    /// calibration run, so the run is made of what the room sounds like and not
    /// of what the last profile let through, then sends the profile the run
    /// made. Also how Reset and a new profile reach a listener already running.
    @objc func setCalibration(_ call: CAPPluginCall) {
        setRoomCalibration(Self.readCalibration(call))
        call.resolve()
    }

    @objc func listen(_ call: CAPPluginCall) {
        guard let tokenHex = call.getString("token"), let token = Self.parseTokenHex(tokenHex) else {
            call.reject("not-linked")
            return
        }
        // Set here, at once (see `calibrationLock`). No profile given is no
        // profile: a person who pressed Reset must not be left with the last one.
        setRoomCalibration(Self.readCalibration(call))
        DispatchQueue.main.async { [weak self] in
            guard let self else {
                call.reject("mic-busy")
                return
            }
            // Capture starts only from a tap while the app is open on screen.
            guard UIApplication.shared.applicationState == .active else {
                call.reject("not-foreground")
                return
            }

            self.queue.async { [weak self] in
                guard let self else {
                    call.reject("mic-busy")
                    return
                }
                guard self.linkReady, self.tcp != nil, self.udp != nil else {
                    call.reject("not-linked")
                    return
                }
                self.listenGeneration &+= 1
                let myListenGen = self.listenGeneration
                self.stopListeningLocked(reason: nil, emit: false, bumpGeneration: false)

                AVAudioApplication.requestRecordPermission { [weak self] granted in
                    guard let self else { return }
                    DispatchQueue.main.async { [weak self] in
                        guard let self else { return }
                        let isActive = UIApplication.shared.applicationState == .active
                        self.queue.async { [weak self] in
                            guard let self else { return }
                            guard self.listenGeneration == myListenGen else {
                                call.reject("stopped")
                                return
                            }
                            guard granted else {
                                call.reject("mic-refused")
                                return
                            }
                            guard isActive else {
                                call.reject("not-foreground")
                                return
                            }
                            guard self.linkReady, self.tcp != nil, self.udp != nil else {
                                call.reject("not-linked")
                                return
                            }
                            do {
                                try self.startCaptureLocked(token: token, listenGen: myListenGen)
                                call.resolve()
                            } catch let err as ListenStartError {
                                self.stopListeningLocked(reason: nil, emit: false, bumpGeneration: false)
                                call.reject(err.code)
                            } catch {
                                self.stopListeningLocked(reason: nil, emit: false, bumpGeneration: false)
                                call.reject("mic-busy")
                            }
                        }
                    }
                }
            }
        }
    }

    @objc func stopListening(_ call: CAPPluginCall) {
        queue.async { [weak self] in
            self?.stopListeningLocked(reason: "stopped", emit: true)
            call.resolve()
        }
    }

    @objc func listeningState(_ call: CAPPluginCall) {
        queue.async { [weak self] in
            guard let self else {
                call.resolve(["active": false])
                return
            }
            var data: [String: Any] = ["active": self.listenActive]
            if let reason = self.lastStopReason {
                data["reason"] = reason
            }
            call.resolve(data)
        }
    }

    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self else {
                call.resolve(["on": false])
                return
            }
            self.setAwakeHeld(on)
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve(["on": on])
        }
    }

    private func setAwakeHeld(_ on: Bool) {
        awakeLock.lock()
        awakeHeld = on
        awakeLock.unlock()
    }

    private func takeAwakeHeld() -> Bool {
        awakeLock.lock()
        let was = awakeHeld
        awakeHeld = false
        awakeLock.unlock()
        return was
    }

    private func clearAwakeIfHeld() {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.takeAwakeHeld() else { return }
            UIApplication.shared.isIdleTimerDisabled = false
        }
    }

    private func beginListeningSleep() {
        awakeLock.lock()
        listeningWantsSleep = true
        awakeLock.unlock()
        syncIdleTimerOnMain()
    }

    private func endListeningSleep() {
        awakeLock.lock()
        listeningWantsSleep = false
        awakeLock.unlock()
        syncIdleTimerOnMain()
    }

    private func syncIdleTimerOnMain() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.awakeLock.lock()
            defer { self.awakeLock.unlock() }
            if self.listeningWantsSleep {
                if self.savedIdleTimerDisabled == nil {
                    self.savedIdleTimerDisabled = UIApplication.shared.isIdleTimerDisabled
                }
                UIApplication.shared.isIdleTimerDisabled = false
            } else if let restore = self.savedIdleTimerDisabled {
                self.savedIdleTimerDisabled = nil
                UIApplication.shared.isIdleTimerDisabled = restore
            }
        }
    }

    private func takeSavedIdleTimerOnDeinit() -> Bool? {
        awakeLock.lock()
        listeningWantsSleep = false
        let restore = savedIdleTimerDisabled
        savedIdleTimerDisabled = nil
        awakeLock.unlock()
        return restore
    }

    @objc func unlink(_ call: CAPPluginCall) {
        queue.async {
            self.stopListeningLocked(reason: nil, emit: false)
            self.teardownLocked(emitClosedWhy: nil)
            call.resolve()
        }
    }

    private enum ListenStartError: Error {
        case code(String)
        var code: String {
            switch self {
            case .code(let value): return value
            }
        }
    }

    private func startCaptureLocked(token: [UInt8], listenGen: UInt64) throws {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .measurement, options: [])
            try session.setActive(true, options: [])
        } catch {
            throw ListenStartError.code("mic-busy")
        }

        let engine = AVAudioEngine()
        let inputNode = engine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            try? session.setActive(false, options: .notifyOthersOnDeactivation)
            throw ListenStartError.code("no-mic")
        }

        let ear = TvEar(sampleRate: format.sampleRate)
        let sender = TvMeasureSender()
        self.audioEngine = engine
        self.ear = ear
        self.sender = sender
        self.listenToken = token
        self.sampleCursor = 0
        self.samplesPerMeasure = format.sampleRate / Self.measuresPerSecond
        self.nextMeasureAt = self.samplesPerMeasure
        self.measureCount = 0
        self.meterPeak = .zero
        self.meterRaw = .zero
        self.lastStopReason = nil

        inputNode.removeTap(onBus: 0)
        inputNode.installTap(onBus: 0, bufferSize: Self.tapBufferFrames, format: nil) { [weak self] buffer, _ in
            guard let self else { return }
            let count = Int(buffer.frameLength)
            guard count > 0, let channelData = buffer.floatChannelData else { return }
            let samples = Array(UnsafeBufferPointer(start: channelData[0], count: count))
            self.queue.async { [weak self] in
                self?.processSamplesLocked(samples, listenGen: listenGen)
            }
        }

        registerAudioObserversLocked(listenGen: listenGen)
        engine.prepare()
        do {
            try engine.start()
        } catch {
            throw ListenStartError.code("mic-busy")
        }

        self.listenActive = true
        beginListeningSleep()
        startHeartbeatLocked(listenGen: listenGen)
        notifyListeners("listening", data: ["active": true])
    }

    private func processSamplesLocked(_ samples: [Float], listenGen: UInt64) {
        guard listenActive, listenGeneration == listenGen, let ear, let sender, linkReady else { return }
        var pos = 0
        let total = samples.count
        while pos < total {
            let remaining = total - pos
            let needed = Int(ceil(nextMeasureAt - sampleCursor))
            let take = max(1, min(remaining, needed))
            samples.withUnsafeBufferPointer { buf in
                let slice = UnsafeBufferPointer(rebasing: buf[pos..<(pos + take)])
                ear.push(slice)
            }
            pos += take
            sampleCursor += Double(take)
            if sampleCursor + 1e-6 >= nextMeasureAt {
                nextMeasureAt += samplesPerMeasure
                // The room's profile shapes the reading before the sender hears
                // it, so what the TV is sent is what the page's own ear would
                // have sent (`tvEarListen.ts` does the same two steps). It is
                // read once a measure: the page takes the profile away for a
                // calibration run and gives the new one back after, while the
                // microphone keeps running.
                let raw = ear.measure()
                let m = roomCalibration()?.apply(raw) ?? raw
                sender.hear(m)
                meterRaw = raw
                meterPeak.level = m.level
                meterPeak.bass = m.bass
                meterPeak.mid = m.mid
                meterPeak.treble = m.treble
                if m.hit > meterPeak.hit { meterPeak.hit = m.hit }
                measureCount += 1

                if measureCount % Self.packetEveryMeasures == 0, let udp, listenToken.count == Self.tokenBytes {
                    let pkt = sender.packet()
                    var payload = Data(capacity: Self.measurePacketBytes)
                    payload.append(contentsOf: listenToken)
                    payload.append(contentsOf: pkt)
                    udp.send(content: payload, completion: .contentProcessed { _ in })
                }

                if measureCount % Self.levelEveryMeasures == 0 {
                    notifyListeners("level", data: [
                        "level": meterPeak.level,
                        "bass": meterPeak.bass,
                        "mid": meterPeak.mid,
                        "treble": meterPeak.treble,
                        "hit": meterPeak.hit,
                        // Before the profile: a calibration run on the page is
                        // made of these four, since a profile worked out from
                        // readings a profile had already shaped would measure
                        // its own gate, not the room.
                        "raw": [
                            "level": meterRaw.level,
                            "bass": meterRaw.bass,
                            "mid": meterRaw.mid,
                            "treble": meterRaw.treble
                        ]
                    ])
                    meterPeak.hit = 0
                }
            }
        }
    }

    private func startHeartbeatLocked(listenGen: UInt64) {
        heartbeatTimer?.cancel()
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + .milliseconds(Self.heartbeatIntervalMs), repeating: .milliseconds(Self.heartbeatIntervalMs))
        timer.setEventHandler { [weak self] in
            guard let self, self.listenActive, self.listenGeneration == listenGen else { return }
            guard self.linkReady, let tcp = self.tcp else {
                self.stopListeningLocked(reason: "closed", emit: true)
                return
            }
            let now = Self.monotonicMs()
            if now >= self.lastHeardMs && now - self.lastHeardMs >= Self.quietMs {
                self.stopListeningLocked(reason: "gone", emit: true)
                self.teardownLocked(emitClosedWhy: "quiet-timeout")
                return
            }
            if now >= self.lastSaidMs && now - self.lastSaidMs >= Self.stillMs {
                self.lastSaidMs = now
                let keepAlive = Data("{\"still\":1}\n".utf8)
                tcp.send(content: keepAlive, completion: .contentProcessed { _ in })
            }
        }
        heartbeatTimer = timer
        timer.resume()
    }

    private func registerAudioObserversLocked(listenGen: UInt64) {
        removeAudioObserversLocked()
        let center = NotificationCenter.default
        interruptionObserver = center.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(),
            queue: nil
        ) { [weak self] note in
            guard let typeValue = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  AVAudioSession.InterruptionType(rawValue: typeValue) == .began else { return }
            self?.queue.async { [weak self] in
                guard let self, self.listenActive, self.listenGeneration == listenGen else { return }
                // Stop and give the session back; never take it back without a new tap.
                self.stopListeningLocked(reason: "interrupted", emit: true)
            }
        }
        resetObserver = center.addObserver(
            forName: AVAudioSession.mediaServicesWereResetNotification,
            object: AVAudioSession.sharedInstance(),
            queue: nil
        ) { [weak self] _ in
            self?.queue.async { [weak self] in
                guard let self, self.listenActive, self.listenGeneration == listenGen else { return }
                self.stopListeningLocked(reason: "interrupted", emit: true)
            }
        }
        routeObserver = center.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance(),
            queue: nil
        ) { [weak self] note in
            guard let reasonValue = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
                  let reason = AVAudioSession.RouteChangeReason(rawValue: reasonValue) else { return }
            guard reason == .oldDeviceUnavailable || reason == .categoryChange else { return }
            self?.queue.async { [weak self] in
                guard let self, self.listenActive, self.listenGeneration == listenGen else { return }
                let session = AVAudioSession.sharedInstance()
                let engineStopped = self.audioEngine?.isRunning != true
                if engineStopped || session.category != .record {
                    self.stopListeningLocked(reason: "interrupted", emit: true)
                }
            }
        }
    }

    private func removeAudioObserversLocked() {
        let center = NotificationCenter.default
        if let interruptionObserver { center.removeObserver(interruptionObserver) }
        if let resetObserver { center.removeObserver(resetObserver) }
        if let routeObserver { center.removeObserver(routeObserver) }
        interruptionObserver = nil
        resetObserver = nil
        routeObserver = nil
    }

    private func stopListeningLocked(reason: String?, emit: Bool, bumpGeneration: Bool = true) {
        if bumpGeneration {
            listenGeneration &+= 1
        }
        let wasActive = listenActive
        let oldTimer = heartbeatTimer
        let oldEngine = audioEngine
        heartbeatTimer = nil
        audioEngine = nil
        ear = nil
        sender = nil
        listenToken = []
        listenActive = false
        meterPeak = .zero
        meterRaw = .zero
        if let reason {
            lastStopReason = reason
        }
        removeAudioObserversLocked()
        oldTimer?.cancel()
        if let oldEngine {
            oldEngine.inputNode.removeTap(onBus: 0)
            oldEngine.stop()
            oldEngine.reset()
        }
        if wasActive || oldEngine != nil {
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
        endListeningSleep()
        if emit && (wasActive || reason == "stopped") {
            var data: [String: Any] = ["active": false]
            if let reason { data["reason"] = reason }
            notifyListeners("listening", data: data)
        }
    }

    private func updateFound(_ results: Set<NWBrowser.Result>) {
        var active: [String: NWBrowser.Result] = [:]
        var list: [[String: String]] = []

        for result in results {
            guard case .service(let name, _, let domain, _) = result.endpoint else { continue }
            let key = "\(name)\0\(domain)"
            let id: String
            if let existing = idsByKey[key] {
                id = existing
            } else {
                id = "tv-\(nextServiceId)"
                nextServiceId += 1
                idsByKey[key] = id
            }
            // A TV reachable over two interfaces appears once per interface; keep the first.
            if active[id] == nil {
                active[id] = result
                list.append(["id": id, "name": name])
            }
        }
        resultsById = active
        list.sort { ($0["name"] ?? "") < ($1["name"] ?? "") }
        emitFound(list)
    }

    private func emitFound(_ tvs: [[String: String]]) {
        notifyListeners("found", data: ["tvs": tvs])
    }

    private func handleTcpReady(gen: UInt64, connection: NWConnection) {
        guard let pending = pendingLinkCall else { return }
        guard case .hostPort(let host, let port)? = connection.currentPath?.remoteEndpoint else {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject("Could not read TV address.")
            return
        }
        guard Self.isHomeHost(host) else {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject("Refused address outside the home network.")
            return
        }

        let udpParams = NWParameters.udp
        (udpParams.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
        let udpConn = NWConnection(host: host, port: port, using: udpParams)
        udpConn.start(queue: queue)
        udp = udpConn
        linkReady = true
        let now = Self.monotonicMs()
        lastHeardMs = now
        lastSaidMs = now
        pendingLinkCall = nil
        pending.resolve()
        receiveNext(gen: gen, connection: connection)
    }

    private func handleTcpEnded(gen: UInt64, why: String) {
        guard generation == gen else { return }
        if let pending = pendingLinkCall {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject(why)
        } else {
            let wasListening = listenActive
            if wasListening {
                stopListeningLocked(reason: "closed", emit: true)
            }
            teardownLocked(emitClosedWhy: why)
        }
    }

    private func receiveNext(gen: UInt64, connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: Self.maxLineBytes) { [weak self] content, _, isComplete, error in
            guard let self, self.generation == gen else { return }
            if let content, !content.isEmpty {
                self.receiveBuffer.append(content)
                while let lf = self.receiveBuffer.firstIndex(of: 0x0A) {
                    let lineData = self.receiveBuffer[..<lf]
                    let restStart = self.receiveBuffer.index(after: lf)
                    self.receiveBuffer = Data(self.receiveBuffer[restStart...])
                    if lineData.count > Self.maxLineBytes {
                        if self.listenActive {
                            self.stopListeningLocked(reason: "closed", emit: true)
                        }
                        self.teardownLocked(emitClosedWhy: "line-too-long")
                        return
                    }
                    self.lastHeardMs = Self.monotonicMs()
                    if let line = String(data: lineData, encoding: .utf8) {
                        self.notifyListeners("line", data: ["line": line])
                        if Self.isReplacedLine(lineData) {
                            // Release the microphone and sockets immediately even if the
                            // web view is suspended behind a locked screen.
                            if self.listenActive {
                                self.stopListeningLocked(reason: "replaced", emit: true)
                            } else {
                                self.lastStopReason = "replaced"
                            }
                            self.teardownLocked(emitClosedWhy: nil)
                            return
                        }
                    }
                }
                if self.receiveBuffer.count > Self.maxLineBytes {
                    if self.listenActive {
                        self.stopListeningLocked(reason: "closed", emit: true)
                    }
                    self.teardownLocked(emitClosedWhy: "line-too-long")
                    return
                }
            }
            if let error {
                if self.listenActive {
                    self.stopListeningLocked(reason: "closed", emit: true)
                }
                self.teardownLocked(emitClosedWhy: error.localizedDescription)
                return
            }
            if isComplete {
                if self.listenActive {
                    self.stopListeningLocked(reason: "closed", emit: true)
                }
                self.teardownLocked(emitClosedWhy: "eof")
                return
            }
            self.receiveNext(gen: gen, connection: connection)
        }
    }

    private func teardownLocked(emitClosedWhy: String?) {
        generation &+= 1
        let oldTcp = tcp
        let oldUdp = udp
        let oldPending = pendingLinkCall
        tcp = nil
        udp = nil
        pendingLinkCall = nil
        linkReady = false
        receiveBuffer.removeAll(keepingCapacity: false)
        oldTcp?.stateUpdateHandler = nil
        oldTcp?.cancel()
        oldUdp?.cancel()
        clearAwakeIfHeld()
        if let oldPending {
            oldPending.reject("Link cancelled.")
        }
        if let why = emitClosedWhy {
            notifyListeners("closed", data: ["why": why])
        }
    }

    private static func isReplacedLine(_ data: Data) -> Bool {
        guard let obj = try? JSONSerialization.jsonObject(with: data, options: []) as? [String: Any] else {
            return false
        }
        return (obj["replaced"] as? Bool) == true
    }

    private static func parseTokenHex(_ hex: String) -> [UInt8]? {
        guard hex.utf8.count == tokenBytes * 2 else { return nil }
        var out = [UInt8]()
        out.reserveCapacity(tokenBytes)
        var idx = hex.startIndex
        for _ in 0..<tokenBytes {
            let next = hex.index(idx, offsetBy: 2)
            guard let byte = UInt8(hex[idx..<next], radix: 16) else { return nil }
            out.append(byte)
            idx = next
        }
        return out
    }

    private static func monotonicMs() -> UInt64 {
        return DispatchTime.now().uptimeNanoseconds / 1_000_000
    }

    /** Home-network check matching `docs/near.md` and `src/lib/tvNear.ts`. */
    private static func isHomeHost(_ host: NWEndpoint.Host) -> Bool {
        switch host {
        case .ipv4(let addr):
            let b = [UInt8](addr.rawValue)
            return b.count == 4 && isHomeIPv4(b[0], b[1], b[2], b[3])
        case .ipv6(let addr):
            let b = [UInt8](addr.rawValue)
            guard b.count == 16 else { return false }
            let isLoopback = b[0..<15].allSatisfy { $0 == 0 } && b[15] == 1
            if isLoopback { return true }
            if b[0] == 0xfe && (b[1] & 0xc0) == 0x80 { return true } // fe80::/10
            if (b[0] & 0xfe) == 0xfc { return true }                 // fc00::/7
            let isV4Mapped = b[0..<10].allSatisfy { $0 == 0 } && b[10] == 0xff && b[11] == 0xff
            if isV4Mapped { return isHomeIPv4(b[12], b[13], b[14], b[15]) }
            return false
        case .name:
            return false
        @unknown default:
            return false
        }
    }

    private static func isHomeIPv4(_ a: UInt8, _ b: UInt8, _ c: UInt8, _ d: UInt8) -> Bool {
        _ = c; _ = d
        return a == 10
            || a == 127
            || (a == 172 && b >= 16 && b <= 31)
            || (a == 192 && b == 168)
            || (a == 169 && b == 254)
    }
}
