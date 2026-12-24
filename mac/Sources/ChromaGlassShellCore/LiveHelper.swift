import Foundation

/// The live stream's helper (PLAN.md 13-native-5): `desktop/liveSession.js`'s `wireLive`,
/// the Electron app's RTMP client, run by Resources/live.mjs in a Node process of its
/// own, and the app's end of its pipe.
///
/// What the page asks (`live.start`, `stop`, `state`) goes down as a control record and
/// comes back as an answer; what the page encodes goes down as it was POSTed
/// (`media`, LiveWire); what the client says (a destination live, lost, refused) comes
/// back as an event for the page. The stream keys are not the helper's: when it starts a
/// stream on a key kept by name it asks, and `keyFor` (the app's Keychain, LiveKeys)
/// answers down the same pipe.
///
/// Started at the first `start`, not at launch: a show that never goes live never runs
/// it. A helper that dies ends its stream (the page is told it failed, as when every
/// destination is lost) and the next `start` brings a new one. Nothing is retried by
/// itself: a stream that comes back on its own after its process died would be a stream
/// the performer did not start.
///
/// Every callback arrives on this class's own queue.
public final class LiveHelper {
    public struct Config {
        /// The command that runs Node: its path, then any arguments before the script.
        public var node: [String]
        /// The folder holding `liveSession.js`, `live.js` and `rtmp.js` (the repository's `desktop/`).
        public var liveRoot: URL
        /// A packed app: the page may not hand over a key of its own (desktop/main.js's `isPackaged`).
        public var packed: Bool
        /// Where the keys are kept: the login Keychain, under the app's service or a check's.
        public var keys: LiveKeys
        public var environment: [String: String]
        public init(node: [String], liveRoot: URL, packed: Bool, keys: LiveKeys = LiveKeys(), environment: [String: String] = ProcessInfo.processInfo.environment) {
            self.node = node
            self.liveRoot = liveRoot
            self.packed = packed
            self.keys = keys
            self.environment = environment
        }
    }

    /// The page's `live-event`: what `wireLive` sends on `chromaglass:live-event`.
    public var onEvent: (([String: Any]) -> Void)?
    /// The key kept under a name, or nil: the Keychain's (`config.keys`) unless replaced.
    /// Called on this class's queue.
    public var keyFor: ((String) -> String?)?

    private let config: Config
    private let queue = DispatchQueue(label: "art.chromaglass.live")
    /// Every write down the pipe, one at a time. The page's bodies come from the byte
    /// door's queue and the app's own records from `queue`; a pipe write larger than the
    /// system's atomic size (512 bytes on a Mac) from two threads at once can interleave,
    /// and a control record landing inside a frame would break both.
    private let writer = DispatchQueue(label: "art.chromaglass.live.write")
    private var process: Process?
    private var stdinPipe: Pipe?
    private var generation = 0
    private var asked = 0
    private var waiting: [Int: (Any?, String?) -> Void] = [:]
    /// Whether the last answer to a start said the stream went live, and no event since said it ended.
    private var onAir = false
    /// What the app's own checks read (`counts`).
    private var started = 0
    private var mediaBodies = 0
    private var mediaBytes = 0
    private var refusedBodies = 0
    /// The app's own video records (13-native-9c, `appMedia`), counted apart from the page's.
    private var appBodies = 0
    private var appBytes = 0
    private var appRefused = 0

    public init(config: Config) {
        self.config = config
        signal(SIGPIPE, SIG_IGN)
        let keys = config.keys
        keyFor = { keys.read($0) }
    }

    /// The bridge's `live` message, whole (Resources/bridge.js): `{ op: 'start', req }`,
    /// `stop`, `state`, and the keys, `{ op: 'key-set', name, key }`, `key-list`,
    /// `{ op: 'key-remove', name }`. The keys are answered here, from the Keychain, and
    /// never reach the helper but as the one a stream was started on. The answers and
    /// errors are `wireLive`'s and `keys.js`'s, word for word where they have words.
    public func answer(_ body: Any?, reply: @escaping (Any?, String?) -> Void) {
        let said = body as? [String: Any] ?? [:]
        let op = said["op"] as? String ?? ""
        switch op {
        case "start":
            ask("start", said["req"] is NSNull ? nil : said["req"], reply: reply)
        case "stop", "state":
            ask(op, nil, reply: reply)
        case "key-set":
            do {
                try config.keys.set(said["name"] as? String ?? "", said["key"] as? String ?? "")
                reply(true, nil)
            } catch {
                reply(nil, "\(error)")
            }
        case "key-list":
            reply(config.keys.list(), nil)
        case "key-remove":
            reply(config.keys.remove(said["name"] as? String ?? ""), nil)
        default:
            reply(nil, "unknown live op \(op)")
        }
    }

    /// `op`: `start` (body: the page's request), `stop`, `state`. `reply(value, error)` once.
    public func ask(_ op: String, _ body: Any?, reply: @escaping (Any?, String?) -> Void) {
        queue.async {
            // No helper and nothing asked of it yet: the answers `wireLive` itself gives
            // with no session, without starting a process to say them.
            if self.process == nil, op != "start" {
                reply(NSNull(), nil)
                return
            }
            if self.process == nil, let why = self.spawn() {
                reply(nil, why)
                return
            }
            self.asked += 1
            let id = self.asked
            var line: [String: Any] = ["id": id, "op": op]
            if let body, JSONSerialization.isValidJSONObject(["b": body]) { line["body"] = body }
            guard let record = LiveWire.record(line) else { reply(nil, "the request could not be written"); return }
            self.waiting[id] = { value, error in
                if op == "start" { self.onAir = (value as? [String: Any])?["ok"] as? Bool == true }
                reply(value, error)
            }
            if !self.write(record) { self.waiting.removeValue(forKey: id)?(nil, "the stream's helper is not running") }
        }
    }

    /// A body the page POSTed to `cgframe://frame/live`. False, and nothing written, when it
    /// is not only the page's own kinds of record (LiveWire.pageRecords), or no helper runs.
    @discardableResult
    public func media(_ body: Data) -> Bool {
        guard LiveWire.pageRecords(body) != nil else {
            queue.async { self.refusedBodies += 1 }
            return false
        }
        // On the caller's queue (the byte door's), so the page's answer waits for the
        // write, and a helper slow to read slows the page's next body, not this app's memory.
        var pipe: Pipe?
        queue.sync { pipe = self.stdinPipe }
        guard let pipe else { return false }
        let wrote: Bool = writer.sync {
            do { try pipe.fileHandleForWriting.write(contentsOf: body); return true } catch { return false }
        }
        guard wrote else { return false }
        queue.async { self.mediaBodies += 1; self.mediaBytes += body.count }
        return true
    }

    /// Records the app encoded itself (13-native-9c: SurfaceStreamer, the Metal plate's
    /// surfaces through VideoToolbox), down the same pipe and through the same writer as the
    /// page's bodies, so a frame of the app's never lands inside one of the page's sound
    /// packets. Only `v` and `V` (LiveWire.appRecords): the sound stays the page's, and a
    /// control record never goes this way. False, and nothing written, otherwise or when no
    /// helper runs (a stream not started, or one whose helper died: the frame is dropped,
    /// not queued, as a late frame is no use to a live picture).
    @discardableResult
    public func appMedia(_ body: Data) -> Bool {
        guard LiveWire.appRecords(body) != nil else {
            queue.async { self.appRefused += 1 }
            return false
        }
        var pipe: Pipe?
        queue.sync { pipe = self.stdinPipe }
        guard let pipe else { return false }
        let wrote: Bool = writer.sync {
            do { try pipe.fileHandleForWriting.write(contentsOf: body); return true } catch { return false }
        }
        guard wrote else { return false }
        queue.async { self.appBodies += 1; self.appBytes += body.count }
        return true
    }

    /// Whether a stream is on air: the updater's "the show is live" (desktop/main.js `showBusy`).
    public var isOnAir: Bool { queue.sync { onAir } }

    public func counts() -> [String: Any] {
        queue.sync {
            ["running": process != nil, "pid": process.map { Int($0.processIdentifier) } ?? NSNull(), "started": started,
             "onAir": onAir, "bodies": mediaBodies, "bytes": mediaBytes, "refused": refusedBodies,
             "appBodies": appBodies, "appBytes": appBytes, "appRefused": appRefused]
        }
    }

    /// End the stream and the helper, and wait until it has gone. Not from a callback.
    public func stop() {
        var running: Process?
        var pipe: Pipe?
        queue.sync {
            generation += 1
            running = process
            pipe = stdinPipe
            process = nil
            stdinPipe = nil
            onAir = false
            let unanswered = waiting
            waiting.removeAll()
            unanswered.values.forEach { $0(nil, "the stream's helper stopped") }
        }
        try? pipe?.fileHandleForWriting.close()
        guard let child = running else { return }
        let until = Date().addingTimeInterval(2)
        while child.isRunning && Date() < until { Thread.sleep(forTimeInterval: 0.02) }
        if child.isRunning { child.terminate() }
    }

    // MARK: The helper

    /// On `queue`: a new helper, or why there is none.
    private func spawn() -> String? {
        generation += 1
        let mine = generation
        guard let script = try? Bridge.resource("live", "mjs") else { return "the app was built without its stream helper" }
        var env = config.environment
        env["CHROMAGLASS_LIVE_ROOT"] = config.liveRoot.path
        env["CHROMAGLASS_LIVE_PACKED"] = config.packed ? "1" : "0"
        // Node's own switches from the environment would run another program in the
        // helper's place (the licence door's rule for the show server's helper).
        if config.packed { for name in env.keys where name.hasPrefix("NODE_") || name.hasPrefix("DYLD_") { env.removeValue(forKey: name) } }
        let child = Process()
        child.executableURL = URL(fileURLWithPath: config.node[0])
        child.arguments = Array(config.node.dropFirst()) + [script.path]
        child.environment = env
        let input = Pipe()
        let output = Pipe()
        child.standardInput = input
        child.standardOutput = output
        child.terminationHandler = { [weak self] ended in
            let signalled = ended.terminationReason == .uncaughtSignal
            self?.queue.async { self?.ended(generation: mine, status: ended.terminationStatus, signalled: signalled) }
        }
        do { try child.run() } catch { return "Node did not start for the stream (\(config.node.joined(separator: " "))): \(error.localizedDescription)" }
        process = child
        stdinPipe = input
        started += 1
        let reading = output.fileHandleForReading
        Thread.detachNewThread { [weak self] in
            var buffer = Data()
            while true {
                let chunk = reading.availableData
                if chunk.isEmpty { break }
                buffer.append(chunk)
                while let newline = buffer.firstIndex(of: 0x0A) {
                    let line = String(decoding: buffer[buffer.startIndex..<newline], as: UTF8.self)
                    buffer.removeSubrange(buffer.startIndex...newline)
                    self?.queue.async { self?.heard(line, generation: mine) }
                }
            }
        }
        return nil
    }

    /// On `queue`.
    private func write(_ data: Data) -> Bool {
        guard let pipe = stdinPipe else { return false }
        return writer.sync {
            do { try pipe.fileHandleForWriting.write(contentsOf: data); return true } catch { return false }
        }
    }

    private func heard(_ line: String, generation mine: Int) {
        guard mine == generation, line.hasPrefix("cglive "),
              let data = line.dropFirst("cglive ".count).data(using: .utf8),
              let said = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        if said["ask"] as? String == "key", let id = ShowServer.int(said["id"]) {
            let key = (said["name"] as? String).flatMap { keyFor?($0) }
            if let record = LiveWire.record(["answer": id, "key": key ?? NSNull()]) { _ = write(record) }
        } else if let id = ShowServer.int(said["id"]) {
            waiting.removeValue(forKey: id)?(said["value"] ?? NSNull(), said["error"] as? String)
        } else if said["event"] as? String == "live-event", let payload = said["payload"] as? [String: Any] {
            if let event = payload["event"] as? String, event == "failed" || event == "closed" { onAir = false }
            onEvent?(payload)
        }
    }

    private func ended(generation mine: Int, status: Int32, signalled: Bool) {
        // Exit code or signal, in words (HostLog.ended): the app's log says which.
        let how = HostLog.ended(status: status, signalled: signalled)
        guard mine == generation else { return }
        process = nil
        stdinPipe = nil
        let unanswered = waiting
        waiting.removeAll()
        unanswered.values.forEach { $0(nil, "the stream's helper stopped: it \(how)") }
        // A stream that was on air has ended, and the page must not wait for a word that
        // will never come: what `LiveSession` says when every destination is lost.
        if onAir {
            onAir = false
            onEvent?(["event": "failed", "detail": "the stream's helper stopped: it \(how)", "state": NSNull()])
        }
    }
}
