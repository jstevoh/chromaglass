#if canImport(AppKit)
import ChromaGlassShellCore
import Foundation

/// Where this launch finds its parts, and what it was asked to do.
///
/// Today the app runs from the repository (`npm run macshell`, or `swift run` in
/// mac/): the server is the repo's `server/`, the site is the repo's `dist/`, and
/// Node is whichever the shell finds. Step 4 of the plan packs all three inside the
/// app, and this is the one place that will change: nothing else asks where a file is.
///
/// The environment's names are the Electron app's wherever the meaning is the same
/// (desktop/main.js), so a check or a habit carries over: `CHROMAGLASS_USER_DATA`,
/// `CHROMAGLASS_QUERY`, `CHROMAGLASS_OFFLINE`, `CHROMAGLASS_REQUIRE_SIGNIN`.
struct Launch {
    let config: ShowServer.Config
    let query: String
    let offline: Bool
    let requireSignIn: Bool
    /// A file of JavaScript to run in the show once it has loaded, print the answer
    /// and quit: how `npm run macshell` reads the plate. Debug builds only, so a
    /// shipped app has no flag that runs a stranger's script in the performer's show.
    let checkFile: URL?
    /// Inside a ChromaGlass.app, as it ships, or run from the repository.
    let packed: Bool
    let dataDir: URL
    /// The Show menu's OSC choice at launch, and the port it speaks of.
    let oscMode: ShowMenu.OscMode
    let oscPort: Int

    enum Problem: Error { case noRepository }

    static func read() throws -> Launch {
        let fm = FileManager.default
        // The licence door's rule first (the core's LicenceDoor says why each line):
        // a packed app asks for a key always, and takes neither a signing key, a
        // sign-in emulator nor another server from its environment.
        // A release build is packed wherever it runs: the door of the app that ships
        // must not open because its binary was copied out of its bundle. Only a debug
        // build, which is never shipped, is asked where it is (LicenceDoor.isPacked).
        #if DEBUG
        let packed = LicenceDoor.isPacked(executable: Bundle.main.executableURL ?? URL(fileURLWithPath: CommandLine.arguments[0]))
        #else
        let packed = true
        #endif
        let door = LicenceDoor.decide(
            packed: packed,
            environment: ProcessInfo.processInfo.environment,
            buildCheckKey: Bundle.main.object(forInfoDictionaryKey: "ChromaGlassCheckKey") as? String
        )
        if !door.dropped.isEmpty { AppLog.say("launch", "a packed app does not read \(door.dropped.joined(separator: ", ")) from its environment.") }
        var env = door.environment

        var repo: URL?
        var node = env["CHROMAGLASS_NODE"].map { [$0] } ?? ["/usr/bin/env", "node"]
        if packed {
            // Inside the app and nowhere else. Step 4 of the plan puts the server, the
            // site and Node here; until it does, a packed app finds no show and says so,
            // which is the right way round for a door: shut.
            repo = Bundle.main.resourceURL
            node = [Bundle.main.resourceURL?.appendingPathComponent("node").path ?? "/usr/bin/false"]
        } else if let named = env["CHROMAGLASS_REPO"] {
            repo = URL(fileURLWithPath: named)
        } else {
            // From the repo, the binary is mac/.build/<arch>/<config>/ChromaGlassNative.
            var at = Bundle.main.executableURL?.deletingLastPathComponent()
            for _ in 0..<8 {
                guard let here = at else { break }
                if fm.fileExists(atPath: here.appendingPathComponent("server/remote-server.js").path) { repo = here; break }
                at = here.deletingLastPathComponent()
            }
        }
        guard let root = repo, fm.fileExists(atPath: root.appendingPathComponent("server/remote-server.js").path) else {
            throw Problem.noRepository
        }
        let data = env["CHROMAGLASS_USER_DATA"].map { URL(fileURLWithPath: $0) }
            ?? fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("ChromaGlass Native")
        // The hand-over from the Electron copy (PLAN.md 54n-2c): its show key, licence,
        // TVs and show kit, copied once before anything here reads them (Handover.swift).
        Handover.carry(from: Handover.electronFolder(environment: env), to: data)
        // Who may send this Mac OSC, as it was left in the Show menu (show.json), told
        // to the server as it starts. Set in the environment already, it stands and is
        // not written down (desktop/main.js `oscSettings`).
        let oscMode = ShowStore(dataDir: data).oscMode(environment: env)
        let oscPort = env["OSC_PORT"].flatMap { Int($0) }.flatMap { $0 > 0 ? $0 : nil } ?? ShowMenu.oscDefaultPort
        env["OSC_PORT"] = String(oscMode == .off ? 0 : oscPort)
        env["OSC_BIND"] = oscMode.bind
        let config = ShowServer.Config(
            node: node,
            serverRoot: root.appendingPathComponent("server"),
            dist: env["REMOTE_DIST"].map { URL(fileURLWithPath: $0) } ?? root.appendingPathComponent("dist"),
            dataDir: data,
            environment: env
        )
        var check: URL?
        #if DEBUG
        let args = CommandLine.arguments
        if !packed, let at = args.firstIndex(of: "--check-eval"), at + 1 < args.count { check = URL(fileURLWithPath: args[at + 1]) }
        #endif
        return Launch(
            config: config,
            query: env["CHROMAGLASS_QUERY"] ?? "",
            offline: env["CHROMAGLASS_OFFLINE"] != nil,
            requireSignIn: door.requireSignIn,
            checkFile: check,
            packed: packed,
            dataDir: data,
            oscMode: oscMode,
            oscPort: oscPort
        )
    }
}
#endif
