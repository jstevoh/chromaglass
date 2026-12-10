#if canImport(AppKit)
import AppKit
import WebKit

/// The page's frames at the screen's own rate, 120 a second on a ProMotion panel
/// (PLAN.md 13-native-120).
///
/// What was reported: on the MacBook Pro's 120 Hz screen this app's page drew 60 frames a
/// second where Chromium, on the same Mac, the same look and the same grid (512² and
/// 768²), drew 120 (13-native-speed-3, 2026-12-09). The plate's loop runs on animation
/// frames and the governor offers 120 steps a second only when it sees them (PLAN 46e-4),
/// so the laptop's own screen got half the motion in the app the launch show plays in.
///
/// Why: WebKit holds a page's rendering updates, and with them `requestAnimationFrame`,
/// near 60 a second whatever the display does, by a preference of its own,
/// `PreferPageRenderingUpdatesNear60FPSEnabled` ("Prefer Page Rendering Updates near
/// 60fps" in Safari's Feature Flags). It is on by default on every platform but visionOS
/// (WebKit's `Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml`, read
/// 2026-12-09), for the battery's sake: most pages gain nothing from 120. A light show
/// on a laptop's screen is the one kind that does. WebKit bug 272165 has people turning
/// the flag off in Safari on a ProMotion MacBook Pro and seeing 120; bug 294338 is the
/// same cap seen from a WKWebView.
///
/// How: the preference has no setter of its own, unlike KeepDrawing's three. WebKit
/// lists its flags of this kind (status stable and below, boolean) as `_WKFeature`
/// objects from `+[WKPreferences _features]`, keyed by the name above, and sets one with
/// `-[WKPreferences _setEnabled:forFeature:]` (WKPreferencesPrivate.h, in macOS since 13.3,
/// the calls Safari's own Feature Flags menu makes). Both are looked for first, as
/// KeepDrawing looks for its setters: an engine that renamed the flag or stopped listing
/// it runs as its default, the check's line says which, and nothing crashes. Set on the
/// configuration's preferences before the web view is made, so the windows the page
/// opens (the projectors, on a wall that may run faster than 60 too) inherit it.
///
/// Not the window's focus: WebKit's own reasons for slowing a page's updates (low power
/// mode, heat, a frame nobody has touched, a page out of sight) do not include a window
/// that is not the key window. The check reads the rate with the show's window focused
/// and with the app in the background all the same, because the first reading was taken
/// unfocused and that was the other guess.
enum FollowDisplay {
    /// WebKit's name for the flag.
    static let near60 = "PreferPageRenderingUpdatesNear60FPSEnabled"

    /// The flag off, on preferences not yet given to a web view. Whether the engine took it.
    @discardableResult
    static func preferences(_ prefs: WKPreferences) -> Bool {
        let set = Selector(("_setEnabled:forFeature:"))
        guard let feature = feature(near60), prefs.responds(to: set) else { return false }
        typealias Setter = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        unsafeBitCast(prefs.method(for: set), to: Setter.self)(prefs, set, false, feature)
        return true
    }

    /// For the check: whether the flag is on in these preferences (nil where the engine
    /// does not list it or cannot say).
    static func reading(_ prefs: WKPreferences) -> Bool? {
        let get = Selector(("_isEnabledForFeature:"))
        guard let feature = feature(near60), prefs.responds(to: get) else { return nil }
        typealias Getter = @convention(c) (AnyObject, Selector, AnyObject) -> Bool
        return unsafeBitCast(prefs.method(for: get), to: Getter.self)(prefs, get, feature)
    }

    /// The engine's own feature object for a key, from `+[WKPreferences _features]`.
    /// A class method, so it is found on the metaclass; the list comes back autoreleased.
    private static func feature(_ key: String) -> NSObject? {
        let list = Selector(("_features"))
        guard let method = class_getClassMethod(WKPreferences.self, list) else { return nil }
        typealias Lister = @convention(c) (AnyClass, Selector) -> Unmanaged<NSArray>?
        let features = unsafeBitCast(method_getImplementation(method), to: Lister.self)(WKPreferences.self, list)?.takeUnretainedValue()
        return (features as? [NSObject])?.first { $0.responds(to: Selector(("key"))) && ($0.value(forKey: "key") as? String) == key }
    }
}
#endif
