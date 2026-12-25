import Foundation

/// The bridge between the page and the app: one JavaScript file the app injects, and
/// the two directions it speaks in. Resources/bridge.js says what the contract is and
/// who holds it; this is only how the Swift side gets at it.
public enum Bridge {
    /// The name the page posts to: `window.webkit.messageHandlers.chromaglass`.
    public static let handlerName = "chromaglass"

    public enum Failure: Error { case missingResource(String), notJSON }

    /// Where the core's resources are. SwiftPM's `Bundle.module` looks beside the app's own
    /// bundle (an .app's top folder, which code signing will not seal) and then at the
    /// build machine's path, and ends the app when neither is there. The packed app keeps
    /// the core's resource bundle in Contents/Resources (scripts/macpack.mjs), so that is
    /// looked at first, and `Bundle.module` is only touched where the app runs from the
    /// repository.
    public static let resources: Bundle = {
        if let inside = Bundle.main.resourceURL?.appendingPathComponent("ChromaGlassMac_ChromaGlassShellCore.bundle"),
           FileManager.default.fileExists(atPath: inside.path), let bundle = Bundle(url: inside) {
            return bundle
        }
        return Bundle.module
    }()

    static func resource(_ name: String, _ ext: String) throws -> URL {
        guard let url = resources.url(forResource: name, withExtension: ext) else {
            throw Failure.missingResource("\(name).\(ext)")
        }
        return url
    }

    /// The helper's wrapper (Resources/serve.mjs), where Node can read it.
    public static var helperScript: URL {
        // Missing only if the package was built without its resources, which no run
        // survives. The stand-in is a path nothing can be put at, never a name in the
        // folder the app happened to be started from, which would be a stranger's
        // script run as the show server.
        (try? resource("serve", "mjs")) ?? URL(fileURLWithPath: "/dev/null/serve.mjs")
    }

    /// bridge.js with what the app knows at launch in place of `__CG_BOOT__`: the
    /// licence the Mac holds, whether the app is asking for a sign-in, and how often the
    /// app had started before (StartCount.swift). JSON is
    /// JavaScript, so the object is written into the source as it stands.
    public static func script(license: [String: Any], requireSignIn: Bool, startsBefore: Int = 0) throws -> String {
        let source = try String(contentsOf: resource("bridge", "js"), encoding: .utf8)
        let boot: [String: Any] = ["license": license, "requireSignIn": requireSignIn, "startsBefore": startsBefore]
        guard JSONSerialization.isValidJSONObject(boot),
              let data = try? JSONSerialization.data(withJSONObject: boot, options: [.sortedKeys]),
              let json = String(data: data, encoding: .utf8) else { throw Failure.notJSON }
        // A lone marker, checked: a bridge.js that lost it would boot with nothing and say nothing.
        guard source.components(separatedBy: "const boot = __CG_BOOT__;").count == 2 else {
            throw Failure.missingResource("the __CG_BOOT__ marker in bridge.js")
        }
        return source.replacingOccurrences(of: "const boot = __CG_BOOT__;", with: "const boot = \(json);")
    }

    /// Web MIDI for the page (Resources/midi.js), injected after the bridge. It takes
    /// nothing from the launch, so it goes in as it is written.
    public static func midiScript() throws -> String {
        try String(contentsOf: resource("midi", "js"), encoding: .utf8)
    }

    /// The Window Management API for the page (Resources/screens.js), injected after
    /// the bridge into every window the app opens. Like midi.js it takes nothing from
    /// the launch; what screens there are it asks for, and is told again on a change.
    public static func screensScript() throws -> String {
        try String(contentsOf: resource("screens", "js"), encoding: .utf8)
    }

    /// The page's door to the Dawn helper's engine (Resources/engine.js, PLAN 13-native-6b-7):
    /// `window.__cgMacEngine`, through which the page's worker plate posts its lines to
    /// the helper and hears the helper's back on `__cgNativeEngine`. Injected only by a
    /// DEBUG build started with `--dawn-plate … --from-page` (DawnPlate.swift), so a
    /// shipped app's page never has it and keeps its own plate. Where the app's plate
    /// lies under the page it leaves a word for this script first
    /// (`PlateUnderPage.draftDoorScript`), and the script then makes a second door,
    /// `window.__cgMacEngineDraft`, for the Design desk's Preview, whose lines go out
    /// as `engineDraft` and come back on that channel (PLAN 13-native-6c-2).
    public static func engineScript() throws -> String {
        try String(contentsOf: resource("engine", "js"), encoding: .utf8)
    }

    /// The JavaScript that makes the page hear `payload` on `channel` (the app's side
    /// of Electron's `webContents.send`). The pair goes in as one JSON array, so a
    /// payload is never spliced into source by hand.
    /// `door` is which of the injected files hears it: the bridge's `__cgNativeEmit`,
    /// midi.js's `__cgNativeMidi`, screens.js's `__cgNativeScreens` or engine.js's
    /// `__cgNativeEngine`.
    public static func emit(channel: String, payload: Any? = nil, door: String = "__cgNativeEmit") -> String {
        let pair: [Any] = [channel, payload ?? NSNull()]
        guard JSONSerialization.isValidJSONObject(pair),
              let data = try? JSONSerialization.data(withJSONObject: pair),
              let json = String(data: data, encoding: .utf8) else { return "void 0" }
        return "window.\(door) && window.\(door)(...\(json))"
    }

    /// Is this the app's own page? The one question asked of every message, every
    /// permission request and every address the page wants opened in the browser:
    /// http, this Mac, the port the helper is on. (desktop/main.js `isOurs`.)
    public static func isOurs(_ url: URL?, port: Int) -> Bool {
        guard let url, url.scheme == "http", let host = url.host else { return false }
        return (host == "localhost" || host == "127.0.0.1") && (url.port ?? 80) == port
    }
}
