#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore

/// The app's host log (Gate A row 32, PLAN 39e and 13-exit restated for the native app):
/// the core's `HostLog`, kept at `~/Library/Logs/ChromaGlass Native/host.log`, which
/// says why the app last stopped and what the helpers said before they did.
///
/// Before this the app's only words about itself went to `NSLog`, which is Console's:
/// there for a person sitting at the Mac who knows to open it, gone for anyone reading a
/// note sent the next morning, and silent about the end of a run altogether (a crash
/// left macOS's own report, which names a stack and not "the show server was killed").
/// Electron's build has kept `main.log` since 13-exit for exactly that question; this is
/// the same answer, in its own folder so the two apps never write one file.
///
/// `say` keeps `NSLog` as well: Console is still where a person at the Mac looks first.
enum AppLog {
    static let shared = HostLog(file: HostLog.defaultFile())

    /// Why the quit that is coming was asked for, when something other than the menu
    /// asked: the last window closed, the updater relaunching, a SIGTERM. Read once by
    /// `quitting`, on the main thread.
    static var quitWhy: String?

    /// Set once a quit line is written by the SIGTERM catcher, which has already said why,
    /// so the terminate it starts does not add a second, wrong "Quit was chosen".
    private static var quitSaid = false

    static func say(_ kind: String, _ text: String) {
        NSLog("ChromaGlass: %@", text)
        shared.write(kind, text)
    }

    /// The first line of a run, and the catchers for how it can end without one: a crash
    /// signal, an Objective-C exception nothing caught, a SIGTERM. `quit` is how the app
    /// quits normally (AppKit's terminate, so Sparkle and the helpers hear it).
    static func start(quit: @escaping () -> Void) {
        shared.catchCrashes()
        // An exception reaches this before the abort that follows it, so the log has its
        // name and reason as well as the SIGABRT line the crash handler writes after.
        NSSetUncaughtExceptionHandler { exception in
            AppLog.shared.write("crash", "an Objective-C exception nothing caught: \(exception.name.rawValue): \(exception.reason ?? "no reason given")")
        }
        shared.quitOnTerm {
            quitSaid = true
            quit()
        }
        let info = Bundle.main.infoDictionary ?? [:]
        let version = (info["CFBundleShortVersionString"] as? String).map { "\($0) (\(info["CFBundleVersion"] as? String ?? "?"))" } ?? "a build from the repository"
        let os = ProcessInfo.processInfo.operatingSystemVersion
        shared.write("start", "ChromaGlass Native \(version) on macOS \(os.majorVersion).\(os.minorVersion).\(os.patchVersion), pid \(getpid())")
    }

    /// The `quit` line, from `applicationShouldTerminate`: which of the ways out this was.
    /// The system's own (log out, restart, shut down) arrives as an Apple event carrying
    /// its reason under `why?` (kAEQuitReason); the menu's Quit and ⌘Q carry no event.
    static func quitting() {
        if quitSaid { return }
        if let why = quitWhy {
            shared.write("quit", why)
            quitWhy = nil
            return
        }
        guard let event = NSAppleEventManager.shared().currentAppleEvent else {
            shared.write("quit", "Quit was chosen (the menu, ⌘Q, or the show's own Quit)")
            return
        }
        let reason = event.attributeDescriptor(forKeyword: fourCharCode("why?"))?.enumCodeValue ?? 0
        let said: String
        switch reason {
        case fourCharCode("logo"), fourCharCode("rlgo"): said = "the user is logging out"
        case fourCharCode("rest"), fourCharCode("rrst"): said = "the Mac is restarting"
        case fourCharCode("shut"), fourCharCode("rsdn"): said = "the Mac is shutting down"
        default: said = "another app asked it to quit (an Apple event)"
        }
        shared.write("quit", said)
    }

    /// An Apple event code from its four letters, as the C headers write them ('why?').
    private static func fourCharCode(_ text: String) -> UInt32 {
        text.utf8.reduce(0) { ($0 << 8) | UInt32($1) }
    }
}
#endif
