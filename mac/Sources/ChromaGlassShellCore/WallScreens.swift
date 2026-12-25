// What the app knows of the screens plugged into this Mac beyond where they sit, and what
// it offers to do about them: the Projector menu and the two notices, as data. The app's
// half (ChromaGlassNative/ProjectorMenu.swift) reads the displays and carries the answers
// out; nothing here touches one, so `cgshell-probe wall` runs it all on made-up ones.
//
// Why it exists: the owner plays rooms whose projector is met for the first time on the
// day (2026-12-24). `Screens.swift` puts the show on "the first screen that is not built
// in", which is right for a laptop and one projector set up properly, and says nothing of
// the ways an unknown one goes wrong:
//   - macOS mirrors it. A mirrored pair is one screen to AppKit, so there is no wall to
//     find, and the room is shown the desks. Only CoreGraphics still lists both.
//   - There are two outside screens, and the first is the wrong one.
//   - The projector was made the main screen, so the show's window opened on it and the
//     wall is the laptop.
//   - The link is too thin for the size macOS chose. The owner's own projector came up at
//     3840×2160 and 30 Hz on 2026-12-24, with 60 Hz only at 1920×1080 and below, and
//     nothing in the app said so. A liquid moving at 30 judders where 60 flows, and a
//     wall is watched from too far away to miss the pixels as much.
//
// Nothing here is done behind the performer's back. Changing a mode or a mirror makes a
// projector black for some seconds, which in the middle of a set is worse than what it
// would cure, so both are offered and wait for a hand.

import Foundation

public enum WallScreens {
    /// One size and rate a display can run at. Sizes are pixels sent down the cable, not
    /// points: a 4K signal drawn at 2x is still a 4K signal to the cable.
    public struct Mode: Equatable {
        public var width: Int, height: Int
        /// Frames a second, or 0 where the display does not say (some panels do not).
        public var hz: Double
        /// Drawn at 2x (a "looks like" size). Set aside when a plain mode of the same
        /// pixels and rate is there.
        public var scaled: Bool
        public init(width: Int, height: Int, hz: Double, scaled: Bool = false) {
            self.width = width; self.height = height; self.hz = hz; self.scaled = scaled
        }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let w = (d["width"] as? NSNumber)?.intValue, let h = (d["height"] as? NSNumber)?.intValue else { return nil }
            self.init(width: w, height: h, hz: (d["hz"] as? NSNumber)?.doubleValue ?? 0, scaled: (d["scaled"] as? Bool) ?? false)
        }
        /// "3840 × 2160 at 30 Hz". 59.94 is said as 60 and 23.976 as 24, as a projector's
        /// own menu says them.
        public var said: String { hz > 0 ? "\(width) × \(height) at \(Int(hz.rounded())) Hz" : "\(width) × \(height)" }
        var pixels: Int { width * height }
    }

    /// One display on a cable, mirrored or not.
    public struct Attached: Equatable {
        public var id: UInt32
        /// The same display's name from one day to the next (CoreGraphics' UUID): the id is
        /// only good while it stays plugged in, and two of one model share their label.
        public var key: String
        public var label: String
        public var builtIn: Bool
        /// The display this one is a copy of, when macOS is mirroring it.
        public var mirrors: UInt32?
        public var mode: Mode
        public var modes: [Mode]
        public init(id: UInt32, key: String, label: String, builtIn: Bool, mirrors: UInt32?, mode: Mode, modes: [Mode]) {
            self.id = id; self.key = key; self.label = label; self.builtIn = builtIn
            self.mirrors = mirrors; self.mode = mode; self.modes = modes
        }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let id = (d["id"] as? NSNumber)?.uint32Value, let mode = Mode(json: d["mode"]) else { return nil }
            self.init(id: id, key: (d["key"] as? String) ?? "\(id)", label: (d["label"] as? String) ?? "", builtIn: (d["builtIn"] as? Bool) ?? false,
                      mirrors: (d["mirrors"] as? NSNumber)?.uint32Value, mode: mode,
                      modes: ((d["modes"] as? [Any]) ?? []).compactMap { Mode(json: $0) })
        }
        var name: String { label.isEmpty ? (builtIn ? "This Mac's screen" : "Projector") : label }
    }

    // MARK: The performer's pick

    /// The screen picked for the show, kept in the launch's show.json beside the other
    /// choices (`ProjectorChoice`). It is a wish, not an order: with that screen not
    /// plugged in the app chooses as it always has, so a pick made at home cannot leave a
    /// venue's projector dark, and it stands again when the screen comes back.
    public struct Pick {
        public static let field = "wallScreen"
        public let store: ShowStore
        public init(store: ShowStore) { self.store = store }
        public func key() -> String? { (store.read()[Self.field] as? [String: Any])?["key"] as? String }
        /// Nil is "Automatic".
        public func set(_ key: String?) { store.write([Self.field: ["key": key.map { $0 as Any } ?? NSNull()]]) }
    }

    /// The picked screen's id now, or nil when nothing is picked or it is not plugged in.
    public static func picked(_ key: String?, in attached: [Attached]) -> UInt32? {
        key.flatMap { k in attached.first { $0.key == k }?.id }
    }

    // MARK: What is wrong, and what would cure it

    /// The displays that are copies of another. Taking each out of its mirror gives the
    /// room a screen of its own.
    public static func mirrored(_ attached: [Attached]) -> [UInt32] { attached.filter { $0.mirrors != nil }.map(\.id) }

    /// Below this many frames a second a wall is slow. 48 and 50 are not: films and half
    /// the world's projectors run there. The gap from 30 is wide, so 47 cuts nothing close.
    static let slowBelow = 47.0

    /// A faster mode for a display that is running slow: 50 to 60 Hz, 720 lines or more, no
    /// bigger than what it shows now. The display's own shape first (another would be
    /// stretched or barred), then the most pixels, then the faster. Rates over 60 are left
    /// alone: a projector that offers 120 down a cable already too thin for 60 is promising
    /// what it may not show. Nil when it is not slow or offers nothing better.
    public static func faster(_ d: Attached) -> Mode? {
        guard !d.builtIn, d.mode.hz > 0, d.mode.hz < slowBelow else { return nil }
        let shape = Double(d.mode.width) / Double(max(d.mode.height, 1))
        let odd = { (m: Mode) in abs(Double(m.width) / Double(max(m.height, 1)) - shape) > 0.02 * shape }
        return d.modes
            .filter { $0.hz > 49 && $0.hz < 61 && $0.height >= 720 && $0.width >= 1024 && $0.pixels <= d.mode.pixels }
            .min { a, b in
                if odd(a) != odd(b) { return !odd(a) }
                if a.pixels != b.pixels { return a.pixels > b.pixels }
                if a.hz.rounded() != b.hz.rounded() { return a.hz > b.hz }
                return !a.scaled && b.scaled
            }
    }

    // MARK: The menu

    public struct Item: Equatable {
        /// What choosing it does; the app carries these out (ProjectorMenu.swift).
        public enum Act: Equatable {
            /// A line to read, not to press.
            case none
            /// Put the show on the wall, or fit it to the wall again.
            case fill
            /// This screen for the show from now on; nil is Automatic.
            case pick(String?)
            /// The desks to the Mac's own panel, the show to where they were.
            case swap
            case unmirror
            case mode(UInt32, Mode)
            /// The mode this display had before the app changed it.
            case back(UInt32)
        }
        public var title: String
        public var act: Act
        public var ticked = false
        /// A rule above it.
        public var apart = false
        public var json: [String: Any] {
            var said: [String: Any] = ["title": title, "ticked": ticked, "apart": apart]
            switch act {
            case .none: said["act"] = "none"
            case .fill: said["act"] = "fill"
            case .pick(let key): said["act"] = "pick"; said["key"] = key.map { $0 as Any } ?? NSNull()
            case .swap: said["act"] = "swap"
            case .unmirror: said["act"] = "unmirror"
            case .mode(let id, let m): said["act"] = "mode"; said["id"] = Int(id); said["mode"] = m.said
            case .back(let id): said["act"] = "back"; said["id"] = Int(id)
            }
            return said
        }
    }

    /// Everything the menu and the notices are drawn from.
    public struct State {
        public var attached: [Attached]
        /// The display the show's window (the desks) is on.
        public var show: UInt32?
        public var pick: String?
        /// What each display ran at before the app changed it, by display.
        public var before: [UInt32: Mode]
        public init(attached: [Attached], show: UInt32?, pick: String?, before: [UInt32: Mode] = [:]) {
            self.attached = attached; self.show = show; self.pick = pick; self.before = before
        }
        /// The screens the show could go to, as `Screens.wall` counts them: not the desks',
        /// and not a copy, which AppKit has no screen for.
        var walls: [Attached] { attached.filter { $0.id != show && $0.mirrors == nil } }
        /// `Screens.wall`'s rule, on these.
        public var wall: Attached? {
            walls.first { $0.key == pick } ?? walls.first { !$0.builtIn } ?? walls.first
        }
        /// The desks are on an outside screen and the Mac's own panel is free for them.
        public var swapped: Bool {
            guard let on = attached.first(where: { $0.id == show }), !on.builtIn else { return false }
            return walls.contains { $0.builtIn }
        }
        /// The outside screen the desks are on, when it is the only one the room could be
        /// looking at: no other outside screen is free, so it is the projector. With a second
        /// one free the show goes there, and the desks' own screen is a monitor.
        var desksOnProjector: Attached? {
            guard let on = attached.first(where: { $0.id == show }), !on.builtIn, !walls.contains(where: { !$0.builtIn }) else { return nil }
            return on
        }
        /// The desks are on an outside screen and there is no other: a laptop with its lid
        /// closed, or a Mac with one monitor.
        public var onlyScreen: Bool { desksOnProjector != nil && walls.isEmpty }
    }

    /// What a performer in a hurry reads, top down: what is so, then the line that puts it
    /// right.
    ///
    /// The menu used to open on the show's screen whatever that was. With the projector as the
    /// Mac's main screen the desks come up on it and the show on the laptop, so the menu, read
    /// off the wall, opened on the laptop's panel by name and then offered to put the show "on
    /// the Projector", which put it on the panel again. True of the code, and the opposite of
    /// what the words say (PLAN 13-native-1j). It now opens on what is wrong, in the words
    /// Show mode uses for the same fault, with the swap straight after it, and the last line
    /// names the screen it fills. A laptop with its lid closed said "No projector found" while
    /// showing its desks on one; that has a line of its own too.
    public static func menu(_ s: State) -> [Item] {
        var items: [Item] = []
        let mirroring = !mirrored(s.attached).isEmpty
        let on = mirroring ? nil : s.desksOnProjector
        let swap = Item(title: "Swap the Desks and the Show", act: .swap)
        if mirroring {
            items.append(Item(title: "The projector is showing a copy of this screen", act: .none))
            items.append(Item(title: "Stop Mirroring", act: .unmirror))
        } else if let on, s.swapped {
            items.append(Item(title: "The controls are on the projector", act: .none))
            items.append(swap)
            items.append(Item(title: "\(on.name): \(on.mode.said)", act: .none))
        } else if let wall = s.wall {
            items.append(Item(title: "\(wall.name): \(wall.mode.said)", act: .none))
        } else if s.onlyScreen {
            items.append(Item(title: "The controls are on the only screen", act: .none))
        } else {
            items.append(Item(title: "No projector found", act: .none))
        }
        if let wall = s.wall { items.append(Item(title: wall.builtIn ? "Put the Show on This Mac's Screen" : "Put the Show on the Projector", act: .fill)) }
        if s.swapped, !items.contains(swap) { items.append(swap) }
        if let wall = s.wall {
            if let was = s.before[wall.id], was != wall.mode {
                items.append(Item(title: "Go Back to \(was.said)", act: .back(wall.id), apart: true))
            } else if let mode = faster(wall) {
                items.append(Item(title: "Use \(mode.said) (smoother)", act: .mode(wall.id, mode), apart: true))
            }
        }
        // With one screen to choose there is no choice, but a pick that is not plugged in
        // is still shown as Automatic's to clear, so nothing kept is out of sight.
        if s.walls.count > 1 || (s.pick != nil && !s.walls.isEmpty) {
            let here = s.walls.contains { $0.key == s.pick }
            items.append(Item(title: "Choose the Projector Automatically", act: .pick(nil), ticked: !here, apart: true))
            var seen: [String: Int] = [:]
            for w in s.walls {
                // Two of one model: "Projector" and "Projector (2)", in the order macOS lists them.
                seen[w.name, default: 0] += 1
                let n = seen[w.name] ?? 1
                items.append(Item(title: n > 1 ? "\(w.name) (\(n))" : w.name, act: .pick(w.key), ticked: w.key == s.pick))
            }
        }
        return items
    }

    // MARK: The notices

    /// Something to say without being asked, on the desks: only what the room would see
    /// and the performer, looking at the laptop, might not.
    public struct Notice: Equatable {
        /// Said once: the same id is not said again until `spent` lets go of it.
        public var id: String
        public var title: String
        public var text: String
        public var button: String
        public var act: Item.Act
    }

    public static func notice(_ s: State, said: Set<String>) -> Notice? {
        if !mirrored(s.attached).isEmpty {
            if said.contains("mirror") { return nil }
            return Notice(id: "mirror", title: "The projector is showing a copy of this screen",
                          text: "The room can see everything on this Mac's screen, your controls too. Stop mirroring to give the projector the show by itself.",
                          button: "Stop Mirroring", act: .unmirror)
        }
        guard let wall = s.wall, s.before[wall.id] == nil, let mode = faster(wall), !said.contains("slow \(wall.key)") else { return nil }
        // Two different faults with one remedy each. Offering the same size faster while blaming the
        // cable was a contradiction, seen on the owner's projector on 2026-12-24 on a cable that
        // carries 4K at 60 Hz with the display left at 30.
        let same = mode.width == wall.mode.width && mode.height == wall.mode.height
        let why = same ? "It can go faster at the same size."
            : "The projector, the cable or an adapter does not offer \(wall.mode.width) × \(wall.mode.height) any faster."
        return Notice(id: "slow \(wall.key)", title: "This projector is running at \(Int(wall.mode.hz.rounded())) frames a second",
                      text: "\(why) \(mode.said) moves more smoothly. The projector goes dark for a few seconds while it changes.",
                      button: "Use \(mode.said)", act: .mode(wall.id, mode))
    }

    /// The notices that may be said again: mirroring that ended and came back is a new
    /// mistake. A slow projector is said once a launch, however often its cable is moved,
    /// because the second time is likely to be in the middle of the set.
    public static func spent(_ said: Set<String>, _ s: State) -> Set<String> {
        mirrored(s.attached).isEmpty ? said.subtracting(["mirror"]) : said
    }
}
