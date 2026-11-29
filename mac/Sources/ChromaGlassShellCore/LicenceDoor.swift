import Foundation

/// The licence door's rule for a launch: does this app ask for a Home or Pro key, and
/// what of its environment may reach the show server (PLAN.md 13-native-2).
///
/// The rule is the Electron app's (desktop/main.js `start`, written after the owner's
/// "The Mac app should check the license. The app won't work for free", 2026-10-25,
/// and the review of #494), kept here as one function with no window in it so the
/// check can ask it everything from a terminal:
///
///  - **A packed app always asks.** There is no switch that opens a shipped app for
///    free. From the repository it stays open unless `CHROMAGLASS_REQUIRE_SIGNIN`
///    asks, so working on the app needs no key.
///  - **A packed app takes no trust from its environment.** `LICENSE_PUBLIC_KEY` lets
///    the checks verify keys they sign themselves; in a shipped app it would let
///    anyone who can set a variable sign their own Pro key. `FIREBASE_AUTH_EMULATOR`
///    makes the server take unsigned sign-in tokens (the security review of
///    2026-11-13). `LICENSE_BUILD_CHECK_KEY` is only ever the one the build itself
///    carries, whose private half nobody holds once that build's job has ended.
///  - **And, which Electron gets for nothing and this app has to say: a packed app
///    runs only its own server with its own Node.** Electron's server is inside the
///    app and its Node is Electron. Here the server is a helper the app starts, and
///    from the repository `CHROMAGLASS_REPO`, `CHROMAGLASS_NODE` and `REMOTE_DIST`
///    say where it is. Left in a shipped app, the first names a folder whose
///    `server/` answers "Pro" to everything, and `NODE_OPTIONS` loads a file of the
///    asker's into the real one. So those go too, and `Launch` looks only inside the
///    app when it is packed.
///
/// What still crosses, as in Electron: `CHROMAGLASS_LICENSE_KEY` and
/// `CHROMAGLASS_LICENSE_FILE` (a key is verified wherever it came from), the show key,
/// the ports, `CHROMAGLASS_OFFLINE`.
public enum LicenceDoor {
    public struct Decision {
        /// The page shows the gate until a Home or Pro key is in (`requireSignIn` on the bridge).
        public let requireSignIn: Bool
        /// What the helper is started with.
        public let environment: [String: String]
        /// The names that were taken out, for the log: a variable silently ignored is an afternoon lost.
        public let dropped: [String]
    }

    /// Never read from the environment by a packed app, each for the reason above.
    public static let neverPacked = [
        "LICENSE_PUBLIC_KEY", "LICENSE_BUILD_CHECK_KEY", "FIREBASE_AUTH_EMULATOR",
        "CHROMAGLASS_REPO", "CHROMAGLASS_NODE", "CHROMAGLASS_SERVER_ROOT", "REMOTE_DIST",
        "NODE_OPTIONS", "NODE_PATH",
    ]

    /// `buildCheckKey` is the packed build's own check key (JSON, public half), or nil
    /// when the build carries none; it is ignored from the repository, where the
    /// environment's own may stand.
    public static func decide(packed: Bool, environment: [String: String], buildCheckKey: String? = nil) -> Decision {
        var env = environment
        var dropped: [String] = []
        if packed {
            for name in neverPacked where env[name] != nil {
                env.removeValue(forKey: name)
                dropped.append(name)
            }
            if let key = buildCheckKey, !key.isEmpty { env["LICENSE_BUILD_CHECK_KEY"] = key }
        }
        // Set and empty is still asked for, as it is in Electron (`Boolean(process.env.X)`
        // would say no, but a door that opens on an empty string is the wrong way to fail).
        let asks = packed || environment["CHROMAGLASS_REQUIRE_SIGNIN"] != nil
        // The server gates its own features by the same word (server-license.js `enforced`).
        if asks { env["CHROMAGLASS_REQUIRE_SIGNIN"] = "1" }
        return Decision(requireSignIn: asks, environment: env, dropped: dropped.sorted())
    }

    /// Is this binary inside an application bundle? `…/Name.app/Contents/MacOS/binary`
    /// is packed; `mac/.build/…/ChromaGlassNative`, where `swift run` and the checks
    /// leave it, is not. Asked of the path alone so the check can ask it of any path.
    public static func isPacked(executable: URL) -> Bool {
        let parts = executable.standardizedFileURL.pathComponents
        guard parts.count >= 4 else { return false }
        return parts[parts.count - 2] == "MacOS" && parts[parts.count - 3] == "Contents" && parts[parts.count - 4].hasSuffix(".app")
    }
}
