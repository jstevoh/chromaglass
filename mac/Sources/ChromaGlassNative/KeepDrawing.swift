#if canImport(AppKit)
import AppKit
import WebKit

/// The plate kept drawing while its window is covered or hidden (PLAN.md 13-native-2b).
///
/// A performer covers the show's window all the time: the desks behind a browser, the
/// laptop's screen given to a set list, Mission Control mid-song. The wall must not
/// notice. The Electron app tells Chromium so in four ways (desktop/main.js:
/// `backgroundThrottling: false` and three switches), and `npm run desktop`'s "not
/// throttled" line holds it to that. The Mac's web engine has the same three habits,
/// each on by default and none of them public to turn off:
///
///  - it marks a page hidden when the window is covered by another window
///    (`windowOcclusionDetectionEnabled`, on the web view), which stops its animation
///    frames, and the plate's loop runs on those;
///  - it slows a hidden page's timers, more the longer it stays hidden
///    (`hiddenPageDOMTimerThrottlingEnabled`, `...AutoIncreases`);
///  - it lowers the priority of a hidden page's process (`pageVisibilityBasedProcess
///    SuppressionEnabled`).
///
/// They are the engine's own settings, under the names WebKit gives them in its
/// headers for its own apps, and are set here by key, each only if this engine
/// answers to it. An engine that has renamed one runs as the default, the check's
/// "not throttled" line goes red on the Mac and says which was missing, and nothing
/// crashes. This app is not sold through the Mac App Store (PLAN.md 13-native-4), the
/// one place where using them would be refused.
///
/// What none of these can do is keep drawing a page whose window is minimised to the
/// Dock: the engine stops a window that is not on any screen whatever it is told, as
/// a browser does. The show handles that itself, as it does in a browser: the
/// projector's window runs its own animation frames and asks the show for each one
/// (`askFrame` in src/engine/frame/run.ts), so the wall keeps going while the desks are in the
/// Dock. The Metal wall is no page and has no animation frames, so it asks on its own
/// screen's refresh once frames stop coming (`PageAsk`, 54n-11g). The check measures the minimised case beside a bare window all the same, so
/// the day the engine lets it be kept, the line says so.
enum KeepDrawing {
    /// The page's half, on its preferences, before the web view is made. The names of
    /// those this engine took.
    @discardableResult
    static func preferences(_ prefs: WKPreferences) -> [String] {
        off(prefs, ["hiddenPageDOMTimerThrottlingEnabled", "hiddenPageDOMTimerThrottlingAutoIncreases", "pageVisibilityBasedProcessSuppressionEnabled"])
    }

    /// The window's half, on each web view.
    @discardableResult
    static func view(_ web: WKWebView) -> [String] {
        off(web, ["windowOcclusionDetectionEnabled"])
    }

    /// Each key off, if the object has its setter (`_setKey:`, which is where key-value
    /// coding looks after `setKey:`). Asking first matters: a key nobody answers to is
    /// an exception, not a no.
    private static func off(_ object: NSObject, _ keys: [String]) -> [String] {
        keys.filter { key in
            let setter = "_set" + key.prefix(1).uppercased() + key.dropFirst() + ":"
            guard object.responds(to: Selector(setter)) else { return false }
            object.setValue(false, forKey: key)
            return true
        }
    }

    /// For the check: what each of them reads now (nil where the engine has no such key).
    static func reading(_ web: WKWebView) -> [String: Any] {
        func read(_ object: NSObject, _ key: String) -> Any {
            object.responds(to: Selector("_" + key)) ? (object.value(forKey: "_" + key) ?? NSNull()) : NSNull()
        }
        let prefs = web.configuration.preferences
        return [
            "hiddenPageDOMTimerThrottlingEnabled": read(prefs, "hiddenPageDOMTimerThrottlingEnabled"),
            "hiddenPageDOMTimerThrottlingAutoIncreases": read(prefs, "hiddenPageDOMTimerThrottlingAutoIncreases"),
            "pageVisibilityBasedProcessSuppressionEnabled": read(prefs, "pageVisibilityBasedProcessSuppressionEnabled"),
            "windowOcclusionDetectionEnabled": read(web, "windowOcclusionDetectionEnabled"),
        ]
    }
}
#endif
