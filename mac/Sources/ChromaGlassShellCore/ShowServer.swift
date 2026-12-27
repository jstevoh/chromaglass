import Foundation

/// The show server, run as the app's helper and kept running.
///
/// What was reported (the owner, 2026-11-28): "I hate all the electron stuff popping
/// up", with a screenshot of Electron's own "Uncaught Exception" dialog over the show.
/// In the Electron app the show server, the menus and the windows are one process, so
/// any fault in any of them is that dialog. Here the server (`server/remote-server.js`,
/// the same file `npm run show` runs, not a copy and not a port) is a child process:
///
///  - when it dies, it is started again on the same port, with the same key, and the
///    page's own socket finds it again. Nothing is shown; `onDown` says what happened
///    for the log;
///  - when the app dies, it goes too (Resources/serve.mjs watches the pipe this class
///    holds), so the port is free for the next launch;
///  - when it cannot start at all, five times in a row, `onGaveUp` says why once.
///
/// Why not port the server to Swift: the phone remote, the TV pairing, OSC, Art-Net,
/// Link and the licence checks are the whole of `server/`, which `npm run show` and the website's
/// own checks also run. A Swift copy would be a second server to keep equal to the
/// first. The cost of not porting is a Node runtime inside the app; mac/README.md
/// keeps that under "what this costs".
///
/// Every callback arrives on this class's own queue; the app hops to the main thread.
public final class ShowServer {
    public struct Config {
        /// The command that runs Node: its path, then any arguments before the script.
        public var node: [String]
        /// The folder holding `remote-server.js` and its neighbours.
        public var serverRoot: URL
        /// The built site (`npm run build`'s `dist/`).
        public var dist: URL
        /// The app's own folder: show.json, the licence, the paired TVs, the certificate.
        public var dataDir: URL
        /// 3000 unless told otherwise; the helper takes the next free of twenty.
        public var firstPort: Int
        public var environment: [String: String]

        public init(node: [String], serverRoot: URL, dist: URL, dataDir: URL, firstPort: Int = 3000,
                    environment: [String: String] = ProcessInfo.processInfo.environment) {
            self.node = node
            self.serverRoot = serverRoot
            self.dist = dist
            self.dataDir = dataDir
            self.firstPort = firstPort
            self.environment = environment
        }
    }

    public struct Ready {
        public let port: Int
        public let httpsPort: Int?
        public let pid: Int32
        /// What the Mac holds, as the page's door reads it (`license` on the bridge).
        public let license: [String: Any]
        /// How many times the helper has been brought back since `start()`.
        public let restarts: Int
    }

    public let key: String
    public var onReady: ((Ready) -> Void)?
    public var onDown: ((String) -> Void)?
    public var onGaveUp: ((String) -> Void)?
    /// What the Show menu is drawn from, each time the helper says it changed: `pro`,
    /// `tier`, `link`, `osc` (the socket's own words) and `hosts` (this Mac's addresses).
    public var onState: (([String: Any]) -> Void)?
    /// A line the helper wrote to stderr, the show key in it replaced: Node's own stack
    /// when the server throws, which before went to the app's stderr and so, for an app
    /// opened from the Dock, nowhere (PLAN.md 54n-A row 32, HostLog.swift).
    public var onStderr: ((String) -> Void)?

    private let config: Config
    private let queue = DispatchQueue(label: "art.chromaglass.showserver")
    private var process: Process?
    private var stdinPipe: Pipe?
    private var port = 0
    private var stopping = false
    private var restarts = 0
    private var failedInARow = 0
    private var generation = 0
    private var readyThisRun = false
    private var lastWhy = ""
    private var asked = 0
    private var waiting: [Int: ([String: Any]) -> Void] = [:]

    /// Five, with the wait doubling from a quarter second: about eight seconds of
    /// trying, which outlasts a port another process is slow to let go of and does not
    /// outlast a performer's patience with a black window.
    static let tries = 5

    public init(config: Config) {
        self.config = config
        // `ask` writes down a pipe whose other end may have just died. Without this
        // the system's answer to that write is to end the app; with it the write
        // fails, and the asker is told.
        signal(SIGPIPE, SIG_IGN)
        self.key = ShowStore(dataDir: config.dataDir).showKey(environment: config.environment)
    }

    public func start() {
        queue.async { self.spawn() }
    }

    /// Ask the helper something (serve.mjs lists what it answers: today, `osc`). One
    /// line of JSON down the pipe the helper already watches for the app's death.
    /// `reply` is called once, on this class's queue, with the helper's answer, or
    /// with `error` when there is no helper to ask or it died before answering.
    public func ask(_ question: [String: Any], reply: @escaping ([String: Any]) -> Void) {
        queue.async {
            self.asked += 1
            var line = question
            line["id"] = self.asked
            guard let pipe = self.stdinPipe, self.readyThisRun,
                  let data = try? JSONSerialization.data(withJSONObject: line) else {
                reply(["error": "the show server is not running"])
                return
            }
            self.waiting[self.asked] = reply
            // A helper that died between the check above and this write closes the
            // pipe under it; the answer then comes from `ended`, not from a crash here.
            do {
                try pipe.fileHandleForWriting.write(contentsOf: data + Data([0x0A]))
            } catch {
                self.waiting.removeValue(forKey: self.asked)?(["error": "the show server is not running"])
            }
        }
    }

    /// Stop the helper and wait until it is gone, so the port is free when this returns.
    /// Closing the pipe is the polite way and the one the helper is built around; the
    /// signals are for a helper that is stuck. Not to be called from a callback.
    public func stop() {
        var running: Process?
        var pipe: Pipe?
        queue.sync {
            stopping = true
            running = process
            pipe = stdinPipe
            process = nil
            stdinPipe = nil
        }
        try? pipe?.fileHandleForWriting.close()
        guard let child = running else { return }
        if !wait(for: child, seconds: 2) {
            child.terminate()
            if !wait(for: child, seconds: 1) { kill(child.processIdentifier, SIGKILL) }
            _ = wait(for: child, seconds: 1)
        }
    }

    private func wait(for child: Process, seconds: Double) -> Bool {
        let until = Date().addingTimeInterval(seconds)
        while child.isRunning && Date() < until { Thread.sleep(forTimeInterval: 0.02) }
        return !child.isRunning
    }

    private func spawn() {
        if stopping { return }
        generation += 1
        let mine = generation
        readyThisRun = false

        var env = config.environment
        let data = config.dataDir
        try? FileManager.default.createDirectory(at: data, withIntermediateDirectories: true)
        env["CHROMAGLASS_SERVER_ROOT"] = config.serverRoot.path
        env["REMOTE_DIST"] = config.dist.path
        env["SHOW_KEY"] = key
        // A helper brought back must come back where it was: the page's storage is its
        // origin's, port included (serve.mjs says the rest).
        env["CHROMAGLASS_PORT_FIRST"] = String(port > 0 ? port : config.firstPort)
        env["CHROMAGLASS_PORT_EXACT"] = port > 0 ? "1" : "0"
        env.removeValue(forKey: "PORT")
        // The server's own files live with the app's data, as in desktop/main.js: the
        // app's copy of the server will be inside the app, which is read-only.
        let defaults: [String: String] = [
            "CHROMAGLASS_LICENSE_FILE": data.appendingPathComponent("license.json").path,
            "CHROMAGLASS_ASSISTANT_FILE": data.appendingPathComponent("assistant").path,
            "CHROMAGLASS_TV_FILE": data.appendingPathComponent("tvs.json").path,
            "CHROMAGLASS_DEVICES_FILE": data.appendingPathComponent("devices.json").path,
            "TLS_DIR": data.appendingPathComponent("tls").path,
            // OSC has no key, so it opens off until the Show menu (step 2) turns it on
            // (the security audit of 2026-10-28, finding 4; desktop/main.js `oscSettings`).
            "OSC_PORT": "0",
            "OSC_BIND": "127.0.0.1",
        ]
        for (name, value) in defaults where env[name] == nil { env[name] = value }

        let child = Process()
        child.executableURL = URL(fileURLWithPath: config.node[0])
        child.arguments = Array(config.node.dropFirst()) + [Bridge.helperScript.path]
        child.environment = env
        let input = Pipe()
        let output = Pipe()
        let errors = Pipe()
        child.standardInput = input
        child.standardOutput = output
        child.standardError = errors
        child.terminationHandler = { [weak self] ended in
            let signalled = ended.terminationReason == .uncaughtSignal
            self?.queue.async { self?.ended(generation: mine, status: ended.terminationStatus, signalled: signalled) }
        }
        do {
            try child.run()
        } catch {
            lastWhy = "Node did not start (\(config.node.joined(separator: " "))): \(error.localizedDescription)"
            ended(generation: mine, status: -1, signalled: false)
            return
        }
        process = child
        stdinPipe = input

        // One thread per helper, reading until the helper closes its end. The server's
        // own banner comes down this pipe too, show key and all, and stops here.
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
        // And one for stderr, which must be read or a helper that writes a lot of it
        // stops on a full pipe. Each line goes out with the key taken out: the key is
        // the room's door (any phone with it drives the show), and a log is a file a
        // person attaches to a note.
        let shown = key
        let errorReading = errors.fileHandleForReading
        Thread.detachNewThread { [weak self] in
            var buffer = Data()
            func say(_ bytes: Data) {
                let line = String(decoding: bytes, as: UTF8.self)
                guard !line.trimmingCharacters(in: .whitespaces).isEmpty else { return }
                let clean = shown.isEmpty ? line : line.replacingOccurrences(of: shown, with: "[show key]")
                self?.queue.async { self?.onStderr?(clean) }
            }
            while true {
                let chunk = errorReading.availableData
                if chunk.isEmpty { break }
                buffer.append(chunk)
                while let newline = buffer.firstIndex(of: 0x0A) {
                    say(buffer[buffer.startIndex..<newline])
                    buffer.removeSubrange(buffer.startIndex...newline)
                }
            }
            if !buffer.isEmpty { say(buffer) }
        }
    }

    private func heard(_ line: String, generation mine: Int) {
        guard mine == generation, line.hasPrefix("cgshell "),
              let data = line.dropFirst("cgshell ".count).data(using: .utf8),
              let parsed = try? JSONSerialization.jsonObject(with: data),
              let said = parsed as? [String: Any],
              let event = said["event"] as? String else { return }
        switch event {
        case "ready":
            guard let at = ShowServer.int(said["port"]), let pid = ShowServer.int(said["pid"]) else { return }
            port = at
            readyThisRun = true
            failedInARow = 0
            onReady?(Ready(port: at, httpsPort: ShowServer.int(said["httpsPort"]), pid: Int32(pid),
                           license: said["license"] as? [String: Any] ?? [:], restarts: restarts))
        case "failed":
            lastWhy = (said["why"] as? String) ?? "failed"
        case "state":
            onState?(said)
        case "answer":
            if let id = ShowServer.int(said["id"]) { waiting.removeValue(forKey: id)?(said) }
        default:
            break
        }
    }

    /// A JSON number as an Int, on a Mac and on Linux, where Foundation hands back its
    /// own number type and a plain `as? Int` has not always seen through it.
    public static func int(_ value: Any?) -> Int? {
        if let number = value as? NSNumber { return number.intValue }
        return value as? Int
    }

    private func ended(generation mine: Int, status: Int32, signalled: Bool) {
        guard mine == generation, !stopping else { return }
        process = nil
        stdinPipe = nil
        // Whoever was waiting on this helper is told, so a menu never waits for ever.
        let unanswered = waiting
        waiting.removeAll()
        unanswered.values.forEach { $0(["error": "the show server stopped"]) }
        // Said as exit code or signal (HostLog.ended): "status 9" was both a program's
        // own exit and macOS ending it for memory.
        let how = status == -1 && !signalled ? "could not be run" : HostLog.ended(status: status, signalled: signalled)
        let why = readyThisRun ? "the show server stopped: it \(how)" : (lastWhy.isEmpty ? "the show server did not start: it \(how)" : lastWhy)
        lastWhy = ""
        failedInARow = readyThisRun ? 0 : failedInARow + 1
        onDown?(why)
        if failedInARow >= ShowServer.tries {
            onGaveUp?(why)
            return
        }
        restarts += 1
        let pause = min(0.25 * Double(1 << failedInARow), 5)
        queue.asyncAfter(deadline: .now() + pause) { self.spawn() }
    }
}
