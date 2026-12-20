import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

/// The native app's own log: why it stopped, why its helper stopped, and what the helper
/// said on its way down (PLAN.md 54n-A row 32, items 13-exit and 39e restated for this app).
///
/// What was owed. The Electron app has `logMainErrors` (desktop/windowGuard.js): every
/// uncaught error in its main process goes to ~/Library/Logs/ChromaGlass/main.log, and the
/// last twenty stay in memory for a note. This app had NSLog and nothing else. NSLog goes
/// to the unified log, which a person cannot send us and which rolls over in hours; the
/// helper's own stderr (Node's stack when the show server throws) went to the app's
/// stderr, which for an app opened from the Dock is nowhere; and `ShowServer.ended` read
/// only `terminationStatus`, so "killed by the kernel for memory" and "exited with code 9"
/// came out as the same "status 9". When a show stops in front of a room, the one question
/// worth asking afterwards is "why", and this app could not answer it.
///
/// So, a file, the same rules as Electron's so the two logs read alike:
///
///  - one line a thing, `<ISO time> <kind> <text>`, kinds `start`, `quit`, `crash`,
///    `helper` (the show server stopped or came back), `stderr` (a line the helper wrote
///    there), `web` (a web engine's process went), `live`;
///  - at a megabyte it moves to `host.log.1` and starts again, so it never grows past two;
///  - the last `kept` lines stay in memory, read back from the file at start, so a note
///    sent after a crash carries the crash: the run that crashed cannot send it, the next
///    one can (`lines()`, the bridge's `hostLog`, src/lib/feedback.ts);
///  - a crash (a signal: a Swift trap, an abort, a bad address) writes its line from the
///    signal handler itself, with only `write(2)` to a file opened before, because nothing
///    else is safe there; then the signal goes on to the system, so macOS still writes its
///    own crash report and the app still stops the way it would have.
///
/// Nothing here knows the show key; the one writer that might carry it (the helper's
/// stderr) is replaced in ShowServer before it gets here, and the page scrubs the lines
/// again before a note leaves (src/lib/feedbackScrub.ts).
public final class HostLog {
    /// Electron's `LOG_CAP` (desktop/windowGuard.js), so the two files roll alike.
    public static let cap = 1_000_000
    /// How many lines a note carries. Twenty in Electron's memory; forty here because the
    /// helper's stack, one line a frame, is written around the line that says it stopped:
    /// the pipe and the exit come on separate queues, so a frame can land after it.
    public static let kept = 40
    /// A line longer than this is cut: one runaway message must not push the rest out.
    public static let lineCap = 500

    public let file: URL
    private let lock = NSLock()
    private var recent: [String] = []
    private var termSource: DispatchSourceSignal?

    /// Where the app keeps it: ~/Library/Logs/ChromaGlass Native/host.log, beside where the
    /// Electron app keeps main.log, in its own folder so the two apps' logs never mix
    /// during the hand-over months. `CHROMAGLASS_LOG_DIR` moves it, for the checks
    /// (`npm run macshell`, scripts/macpack.mjs --check), which must never write into a
    /// real user's Logs folder.
    public static func defaultFile(environment: [String: String] = ProcessInfo.processInfo.environment) -> URL {
        if let dir = environment["CHROMAGLASS_LOG_DIR"], !dir.isEmpty {
            return URL(fileURLWithPath: dir).appendingPathComponent("host.log")
        }
        return FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Logs/ChromaGlass Native/host.log")
    }

    public init(file: URL) {
        self.file = file
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        // The last lines of the run before, so a note sent now carries its end. Read from
        // the tail only: the file can be a megabyte.
        recent = HostLog.tail(of: file, lines: HostLog.kept)
    }

    /// One line. Safe from any thread.
    public func write(_ kind: String, _ text: String) {
        let flat = text.replacingOccurrences(of: "\r", with: " ").replacingOccurrences(of: "\n", with: " ")
        let cut = flat.count > HostLog.lineCap ? String(flat.prefix(HostLog.lineCap)) + "…" : flat
        let line = "\(HostLog.stamp()) \(kind) \(cut)"
        lock.lock()
        defer { lock.unlock() }
        recent.append(line)
        if recent.count > HostLog.kept { recent.removeFirst(recent.count - HostLog.kept) }
        guard let data = (line + "\n").data(using: .utf8) else { return }
        if HostLog.size(of: file) > UInt64(HostLog.cap) { roll() }
        // Appended in place, never written whole: the crash handler holds this same file
        // open, and a write that replaced it would leave the handler writing to nothing.
        if !FileManager.default.fileExists(atPath: file.path) {
            _ = FileManager.default.createFile(atPath: file.path, contents: nil)
        }
        guard let handle = try? FileHandle(forWritingTo: file) else { return }
        handle.seekToEndOfFile()
        handle.write(data)
        try? handle.close()
    }

    static func size(of file: URL) -> UInt64 {
        guard let handle = try? FileHandle(forReadingFrom: file) else { return 0 }
        defer { try? handle.close() }
        return handle.seekToEndOfFile()
    }

    /// The last lines, oldest first: what a feedback note carries (39e).
    public func lines() -> [String] {
        lock.lock()
        defer { lock.unlock() }
        return recent
    }

    /// The lines as a feedback note carries them (39e restated, 54n item 6): the home folder
    /// written as `~`. A helper's stack names files under it (`/Users/<name>/…`), and the
    /// login name is the one personal thing a host line carries that the page's scrub
    /// (src/lib/feedbackScrub.ts, which matches keys and tokens by shape) cannot know to
    /// take out. The show key is already out: ShowServer replaces it before a line is written.
    public func forNote(home: String = NSHomeDirectory()) -> [String] {
        let lines = self.lines()
        // A home of "/" (a launchd job with no user) would turn every slash into a tilde.
        guard home.count > 1 else { return lines }
        return lines.map { $0.replacingOccurrences(of: home, with: "~") }
    }

    private func roll() {
        let old = URL(fileURLWithPath: file.path + ".1")
        try? FileManager.default.removeItem(at: old)
        try? FileManager.default.moveItem(at: file, to: old)
        // The crash handler's descriptor still points at the moved file; open it again
        // on the new one so a crash after a roll lands where the next run reads.
        if HostLog.crashFd >= 0 { HostLog.openCrashFile(file) }
    }

    static func tail(of file: URL, lines count: Int) -> [String] {
        guard let handle = try? FileHandle(forReadingFrom: file) else { return [] }
        defer { try? handle.close() }
        let end = handle.seekToEndOfFile()
        let want: UInt64 = UInt64(count * (lineCap + 64))
        handle.seek(toFileOffset: end > want ? end - want : 0)
        let text = String(decoding: handle.readDataToEndOfFile(), as: UTF8.self)
        var all = text.split(separator: "\n", omittingEmptySubsequences: true).map(String.init)
        // Started mid-line when the read began past the file's start: drop that piece.
        if end > want, !all.isEmpty { all.removeFirst() }
        return Array(all.suffix(count))
    }

    static func stamp(_ date: Date = Date()) -> String {
        let format = ISO8601DateFormatter()
        format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return format.string(from: date)
    }

    // ── Why a process stopped ─────────────────────────────────────

    /// How a child ended, in words: Foundation's `terminationReason` says whether
    /// `terminationStatus` is an exit code or a signal, and before this the two were one
    /// "status N". Nine is the case that matters: SIGKILL is macOS ending a process for
    /// memory (or a person in Activity Monitor), exit code 9 is the program's own choice.
    public static func ended(status: Int32, signalled: Bool) -> String {
        signalled ? "was killed by signal \(status) (\(signalName(status)))" : "exited with code \(status)"
    }

    public static func signalName(_ number: Int32) -> String {
        switch number {
        case SIGHUP: return "SIGHUP"
        case SIGINT: return "SIGINT"
        case SIGQUIT: return "SIGQUIT"
        case SIGILL: return "SIGILL"
        case SIGTRAP: return "SIGTRAP"
        case SIGABRT: return "SIGABRT"
        case SIGBUS: return "SIGBUS"
        case SIGFPE: return "SIGFPE"
        case SIGKILL: return "SIGKILL"
        case SIGSEGV: return "SIGSEGV"
        case SIGPIPE: return "SIGPIPE"
        case SIGTERM: return "SIGTERM"
        default: return "signal \(number)"
        }
    }

    // ── A quit nobody asked for in the app ────────────────────────

    /// SIGTERM, by default, ends a process on the spot: no `applicationWillTerminate`, no
    /// line, and the log's last word would be whatever came before, which reads like a
    /// crash. `kill`, launchd and a shutdown that stops waiting all send it. Here it is
    /// taken off its default (`SIG_IGN`, so it cannot kill us between the two calls) and
    /// handed to a dispatch source on the main queue, which runs as ordinary code: the
    /// line is written, then `then` quits the way the app's own Quit does, so the show
    /// server and the stream's helper are stopped instead of orphaned.
    public func quitOnTerm(_ then: @escaping () -> Void) {
        signal(SIGTERM, SIG_IGN)
        let source = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
        source.setEventHandler { [weak self] in
            self?.write("quit", "the app was sent SIGTERM (kill, launchd, or a shutdown that stopped waiting)")
            then()
        }
        source.resume()
        termSource = source
    }

    // ── A crash, from the signal handler ──────────────────────────

    /// The signals a crash arrives as: a Swift trap (force-unwrap, array bounds,
    /// `fatalError`) is SIGTRAP on Apple silicon and SIGILL on Intel; `abort()` and an
    /// uncaught Objective-C exception are SIGABRT; a bad pointer SIGSEGV or SIGBUS.
    public static let crashSignals: [Int32] = [SIGTRAP, SIGILL, SIGABRT, SIGSEGV, SIGBUS, SIGFPE]

    /// Everything the handler touches is made here, before any crash: the descriptor, and
    /// each signal's line as bytes. A signal handler may not allocate, take a lock or call
    /// Foundation (the crash may be inside any of them); `write(2)`, `time(2)`, `signal(2)`
    /// and `raise(3)` are on POSIX's list of async-signal-safe calls, and the arithmetic
    /// below is plain integers into a buffer made up front.
    static var crashFd: Int32 = -1
    /// Each signal's line, by its number (all crash signals are under 32 on both systems).
    static var crashLines = [UnsafeMutableBufferPointer<UInt8>?](repeating: nil, count: 32)
    static var crashStamp = UnsafeMutableBufferPointer<UInt8>(start: nil, count: 0)

    static func openCrashFile(_ file: URL) {
        let fd = open(file.path, O_WRONLY | O_APPEND | O_CREAT, 0o644)
        guard fd >= 0 else { return }
        let old = crashFd
        crashFd = fd
        if old >= 0 { close(old) }
    }

    /// Install the handler. Called once, at the start; a second call does nothing.
    public func catchCrashes() {
        lock.lock()
        defer { lock.unlock() }
        guard HostLog.crashFd < 0 else { return }
        HostLog.openCrashFile(file)
        HostLog.crashStamp = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 24)
        for sig in HostLog.crashSignals {
            let text = " crash the app stopped on signal \(sig) (\(HostLog.signalName(sig)))\n"
            let bytes = Array(text.utf8)
            let buffer = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: bytes.count)
            _ = buffer.initialize(from: bytes)
            HostLog.crashLines[Int(sig)] = buffer
            signal(sig, hostLogCrashHandler)
        }
        // The array is read in the handler and never written after this loop, so the
        // handler's read is plain memory, no copy and no lock.
    }
}

/// The handler itself: a stamp, the signal's prebuilt line, then the signal again with the
/// system's own handling, so the app still stops and macOS still writes its crash report.
/// A C function pointer, so a free function that captures nothing.
private func hostLogCrashHandler(_ sig: Int32) {
    let fd = HostLog.crashFd
    if fd >= 0, sig >= 0, sig < 32 {
        let stamp = HostLog.crashStamp
        let length = writeStamp(into: stamp, seconds: Int(time(nil)))
        _ = write(fd, stamp.baseAddress, length)
        if let line = HostLog.crashLines[Int(sig)] { _ = write(fd, line.baseAddress, line.count) }
    }
    signal(sig, SIG_DFL)
    raise(sig)
}

/// `2026-12-19T22:04:05Z` from seconds since 1970, with no calendar and no allocation:
/// days to a civil date by Howard Hinnant's `civil_from_days`, written digit by digit.
/// The same text ISO8601DateFormatter writes, less the fraction, so a crash line sorts
/// among the rest.
func writeStamp(into buffer: UnsafeMutableBufferPointer<UInt8>, seconds: Int) -> Int {
    let days = seconds >= 0 ? seconds / 86_400 : (seconds - 86_399) / 86_400
    let ofDay = seconds - days * 86_400
    let z = days + 719_468
    let era = (z >= 0 ? z : z - 146_096) / 146_097
    let doe = z - era * 146_097
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
    let mp = (5 * doy + 2) / 153
    let day = doy - (153 * mp + 2) / 5 + 1
    let month = mp < 10 ? mp + 3 : mp - 9
    let year = yoe + era * 400 + (month <= 2 ? 1 : 0)
    var at = 0
    // No nested functions here: one that captured `at` could put it on the heap.
    putDigits(year, 4, buffer, &at); buffer[at] = 45; at += 1
    putDigits(month, 2, buffer, &at); buffer[at] = 45; at += 1
    putDigits(day, 2, buffer, &at); buffer[at] = 84; at += 1
    putDigits(ofDay / 3600, 2, buffer, &at); buffer[at] = 58; at += 1
    putDigits(ofDay / 60 % 60, 2, buffer, &at); buffer[at] = 58; at += 1
    putDigits(ofDay % 60, 2, buffer, &at); buffer[at] = 90; at += 1
    return at
}

private func putDigits(_ value: Int, _ width: Int, _ buffer: UnsafeMutableBufferPointer<UInt8>, _ at: inout Int) {
    var div = 1
    for _ in 1..<width { div *= 10 }
    var left = value
    while div > 0 {
        buffer[at] = UInt8(48 + (left / div) % 10)
        left %= div
        div /= 10
        at += 1
    }
}
