import Foundation

/// The Mac's displays, as the page asks for them and as the projector is put on them
/// (PLAN.md 13-native-2b).
///
/// The page finds the projector with the browser's Window Management API
/// (`window.getScreenDetails`, src/hooks/useProjector.ts): every screen, where each
/// sits, which one is built in, and an event when one is plugged in or taken away.
/// Chromium has it, so the Electron app grants it and is done. The Mac's own web
/// engine does not (measured on the owner's Mac, 2026-11-28, mac/README.md), so in
/// the Swift app the page would never see a second screen and the show would never go
/// to the wall by itself. As with Web MIDI, the app provides the browser's own door
/// (Resources/screens.js) and the page does not change. This file is the arithmetic
/// behind it, kept out of AppKit so it is tried on Linux, where the check runs:
///
///  - what the page is told (`details`): each screen in the specification's shape and
///    its coordinates, which count from the top left of the main screen, down;
///  - where a window the page opens goes (`screen(forPage:)`, `appKit(fromPage:)`):
///    AppKit counts from the bottom left of the main screen, up, so the page's
///    numbers are turned over before they place anything;
///  - where a projector window goes when the screens change (`placement`), which is
///    the part the page cannot do for itself, since the window it opened is already
///    open and the page only ever brings it forward.
///
/// Nothing here touches a window. `NSScreen` is read into `Display` by the app
/// (Projectors.swift), and what comes back is a decision the app carries out.
public enum Screens {
    /// A rectangle in AppKit's coordinates: from the bottom left of the main screen, up.
    public struct Rect: Equatable {
        public var x, y, width, height: Double
        public init(x: Double, y: Double, width: Double, height: Double) {
            self.x = x; self.y = y; self.width = width; self.height = height
        }
        public var midX: Double { x + width / 2 }
        public var midY: Double { y + height / 2 }
        public func contains(x px: Double, y py: Double) -> Bool { px >= x && px < x + width && py >= y && py < y + height }
        /// The same place to within a point: macOS rounds a window's frame at some scales.
        public func near(_ o: Rect) -> Bool { abs(x - o.x) <= 1 && abs(y - o.y) <= 1 && abs(width - o.width) <= 1 && abs(height - o.height) <= 1 }
        public var json: [String: Any] { ["x": x, "y": y, "width": width, "height": height] }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let x = Self.num(d["x"]), let y = Self.num(d["y"]),
                  let w = Self.num(d["width"]), let h = Self.num(d["height"]) else { return nil }
            self.init(x: x, y: y, width: w, height: h)
        }
        static func num(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue ?? (v as? Double) }
    }

    /// One display, as the app reads it from `NSScreen`. The first in a list is the main
    /// screen (the one with the menu bar), which is what every coordinate counts from,
    /// in AppKit and on the page alike.
    public struct Display: Equatable {
        /// CoreGraphics' display id: the same display keeps it while it stays plugged in.
        public var id: UInt32
        public var label: String
        /// The whole screen, and the part of it the menu bar and the Dock leave.
        public var frame: Rect
        public var visible: Rect
        /// Device pixels to a point (2 on a Retina panel).
        public var scale: Double
        /// The laptop's own panel (`CGDisplayIsBuiltin`), never the wall.
        public var builtIn: Bool
        public var depth: Int
        /// Off limits to this launch (`WallPermit`): still here, because the main screen is
        /// what every coordinate counts from, but no page is told of it and nothing is put on it.
        public var off = false
        public init(id: UInt32, label: String, frame: Rect, visible: Rect, scale: Double, builtIn: Bool, depth: Int = 24) {
            self.id = id; self.label = label; self.frame = frame; self.visible = visible
            self.scale = scale; self.builtIn = builtIn; self.depth = depth
        }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let id = (d["id"] as? NSNumber)?.uint32Value,
                  let frame = Rect(json: d["frame"]) else { return nil }
            self.init(id: id, label: (d["label"] as? String) ?? "", frame: frame, visible: Rect(json: d["visible"]) ?? frame,
                      scale: Rect.num(d["scale"]) ?? 1, builtIn: (d["builtIn"] as? Bool) ?? false, depth: (d["depth"] as? NSNumber)?.intValue ?? 24)
            off = (d["off"] as? Bool) ?? false
        }
    }

    /// The height every turn-over counts from: the main screen's.
    static func mainHeight(_ displays: [Display]) -> Double { displays.first?.frame.height ?? 0 }

    /// One screen as the Window Management API shapes it (`ScreenDetailed`), in the
    /// page's coordinates. `id` is the app's own, for screens.js to keep each screen
    /// the same object from one change to the next, as the specification asks.
    public static func page(_ d: Display, in displays: [Display]) -> [String: Any] {
        let h = mainHeight(displays)
        return [
            "id": Int(d.id),
            "label": d.label,
            "left": d.frame.x, "top": h - (d.frame.y + d.frame.height),
            "width": d.frame.width, "height": d.frame.height,
            "availLeft": d.visible.x, "availTop": h - (d.visible.y + d.visible.height),
            "availWidth": d.visible.width, "availHeight": d.visible.height,
            "devicePixelRatio": d.scale,
            "isPrimary": d.id == displays.first?.id,
            "isInternal": d.builtIn,
            "colorDepth": d.depth, "pixelDepth": d.depth,
            "orientation": d.frame.width >= d.frame.height ? "landscape-primary" : "portrait-primary",
        ]
    }

    /// What one page is told: every screen, and which one its own window is on.
    /// `pick` is the screen the performer chose for the show in the Projector menu
    /// (`WallScreens.Pick`), marked `isWall` for the page's own rule to follow. The mark is
    /// ours, not the specification's. Every screen carries it, true or false, so the shim
    /// sees it move (screens.js counts a field as changed only where it was there before).
    public static func details(_ displays: [Display], current: UInt32?, pick: UInt32? = nil) -> [String: Any] {
        let told = displays.filter { !$0.off }
        let here = told.first { $0.id == current } ?? told.first
        return ["screens": told.map { d in page(d, in: displays).merging(["isWall": d.id == pick]) { $1 } }, "current": here.map { Int($0.id) } ?? NSNull()]
    }

    /// A rectangle the page named (down from the top left of the main screen) in
    /// AppKit's coordinates.
    public static func appKit(fromPage x: Double, _ y: Double, _ width: Double, _ height: Double, in displays: [Display]) -> Rect {
        Rect(x: x, y: mainHeight(displays) - (y + height), width: width, height: height)
    }

    /// The display a rectangle the page named is on: the one holding its middle, as
    /// Electron's `screen.getDisplayMatching` answers for the Electron app (it takes the
    /// largest overlap; for a window the page placed at a screen's own corner, which is
    /// all the page ever does, the two agree). Nil when it is on none.
    public static func screen(forPage x: Double, _ y: Double, _ width: Double, _ height: Double, in displays: [Display]) -> Display? {
        let r = appKit(fromPage: x, y, max(width, 1), max(height, 1), in: displays)
        return displays.first { !$0.off && $0.frame.contains(x: r.midX, y: r.midY) }
    }

    /// Where a projector window goes.
    public enum Placement: Equatable {
        /// Cover this display, edge to edge: a wall that is not the show's screen.
        case fill(UInt32)
        /// A plain window on the show's own screen, out of the way of the desks: there
        /// is no other screen to be on.
        case park
        /// Stay as it is.
        case stay
    }

    /// The wall to use among these displays, the show's own screen aside: the one the
    /// performer picked if it is here (`pick`), else the first that is not built in, failing
    /// that any other. The same choice useProjector's `pickProjector` makes on the page, so
    /// the app moves a window to the screen the page would have opened it on.
    public static func wall(_ displays: [Display], show: UInt32?, pick: UInt32? = nil) -> Display? {
        let others = displays.filter { $0.id != show && !$0.off }
        return others.first { $0.id == pick } ?? others.first { !$0.builtIn } ?? others.first
    }

    /// The screens changed: where a projector window goes now. `on` is the display it
    /// was filling, or nil if it was parked or never filled. A wall that is still there
    /// keeps its window. A wall that went takes its window to another wall if there is
    /// one, or parks it on the show's screen, never filling that screen: a projector
    /// covering the laptop's panel edge to edge hides the desks the performer needs to
    /// bring it back, which is what macOS does to a full-screen window whose screen is
    /// unplugged, and what this is for. A parked window goes back up on the first wall
    /// that arrives, as the page would send it there on a fresh open. A window filling
    /// the show's own screen does so because the performer asked with one screen
    /// (the laptop's "Make it full screen"): it stays, until a wall arrives.
    ///
    /// `frame` is where the window is now. A projector that changes its resolution, or is
    /// moved in System Settings, keeps its id, so until 2026-12-24 the answer was "stay" and
    /// the window kept the old size, larger or smaller than the picture. So a wall whose
    /// window no longer matches it is filled again.
    /// And a screen the performer picks takes the window from the one it is on.
    public static func placement(on: UInt32?, displays: [Display], show: UInt32?, pick: UInt32? = nil, frame: Rect? = nil) -> Placement {
        let wall = wall(displays, show: show, pick: pick)
        if let on, let there = displays.first(where: { $0.id == on && !$0.off }) {
            if on != show {
                if let wall, wall.id == pick, wall.id != on { return .fill(wall.id) }
                return frame.map { $0.near(there.frame) } ?? true ? .stay : .fill(on)
            }
            return wall.map { .fill($0.id) } ?? .stay
        }
        if let wall { return .fill(wall.id) }
        return on == nil ? .stay : .park
    }

    /// The frame of a parked projector: a 16:9 window a third of the show screen's
    /// width, in its bottom right corner, inside what the menu bar and the Dock leave.
    public static func parked(on visible: Rect) -> Rect {
        let w = (visible.width / 3).rounded(), h = (w * 9 / 16).rounded(), margin = 24.0
        return Rect(x: visible.x + visible.width - w - margin, y: visible.y + margin, width: w, height: h)
    }
}
