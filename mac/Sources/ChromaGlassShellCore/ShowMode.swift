// Show mode (PLAN.md 13-native-1v): one switch in the Show menu that puts the Mac's own
// settings the way a show wants them, and puts every one of them back afterwards. This file
// is the rules, with no AppKit and no setting in it: what is changed, what is written down
// first, what is put back and by whom. The settings themselves are behind `ShowModeSettings`
// (ChromaGlassNative/MacSettings.swift on a Mac, `PretendSettings` below in a check).
//
// Why it exists: the owner asked, setting up for a room (2026-12-24), what else on the Mac
// had to be changed before a show, and got a list of things to do by hand in System Settings
// and to undo by hand after: notifications silenced (a banner is drawn over the wall), Night
// Shift off (it turns the whole plate orange at sunset, which is when shows start), hot
// corners off (the mouse thrown out of the way starts a screen saver on the wall). "Can I
// create a mac mode that turns all of these things on/off?" A list is forgotten in the room,
// and undoing it is forgotten at home.
//
// The rule that matters is the second half. An app that changes somebody's Mac and dies
// owes them their Mac back, so:
//
//  - WRITTEN BEFORE CHANGED. What a setting was goes to disk before it is touched
//    (`Journal`, showmode.json in the app's data folder). Only settings that need changing
//    are written down, so one that already suited a show is never "put back" to anything.
//  - THREE WAYS HOME. The switch thrown off; a second process of the app's own that waits
//    for the app to be gone, however it went, and puts things back (`watch`); and, where
//    that was lost too (the power, a forced restart), the app's next launch (`recover`).
//  - ONE AT A TIME. Each takes the same file lock, so an app opened again at once waits
//    for the watcher to finish and does not read half of its work as somebody's choice.
//  - A HAND WINS. A setting that no longer reads the way Show mode left it was changed by
//    somebody during the show, and is left as they put it.
//  - THE FIRST "BEFORE" WINS. A setting that could not be put back stays written down, and
//    a later Show mode keeps that value and not the changed one it finds.
//
// A show that crashed is also a show still going on: opened again within ten minutes, the
// app turns Show mode back on by itself (`recover` says so). Any other launch starts with it
// off, since a switch left on from last night is the thing this was built to end.

import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

/// The Mac's settings as Show mode reads and writes them. Every call may take a second or
/// two (a shortcut is run, a daemon answers late) and none is made on the main thread.
public protocol ShowModeSettings: AnyObject {
    /// Night Shift, or nil on a Mac that has none or will not say.
    func night() -> ShowMode.Night?
    func setNight(_ to: ShowMode.Night) -> Bool
    /// The four corners by macOS's names for them: tl, tr, bl, br. Nil on a Mac that will
    /// not say, which is not a Mac with no hot corners and must not be told to be one.
    func corners() -> [String: ShowMode.Corner]?
    func setCorners(_ to: [String: ShowMode.Corner]) -> Bool
    /// Do Not Disturb on or off, and what came of it.
    func quiet(_ on: Bool) -> ShowMode.Quiet
}

public enum ShowMode {
    /// Night Shift's two halves: the schedule (0 none, 1 sunset to sunrise, 2 set hours) and
    /// whether the screen is warm at this moment.
    public struct Night: Equatable {
        public var schedule: Int
        public var warm: Bool
        public init(schedule: Int, warm: Bool) { self.schedule = schedule; self.warm = warm }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let schedule = (d["schedule"] as? NSNumber)?.intValue, let warm = d["warm"] as? Bool else { return nil }
            self.init(schedule: schedule, warm: warm)
        }
        public var json: [String: Any] { ["schedule": schedule, "warm": warm] }
        /// What a show wants: no schedule to turn it on at sunset, and off now.
        static let held = Night(schedule: 0, warm: false)
    }

    /// One hot corner as the running Dock has it, which is not what its saved settings say:
    /// a corner nobody has changed has nothing saved, and saving a value there does not reach
    /// a Dock that is already running (both measured on macOS 27.3, 2026-12-24).
    public struct Corner: Equatable {
        public var action: Int
        public var modifier: Int
        public init(action: Int, modifier: Int) { self.action = action; self.modifier = modifier }
        public init?(json: Any?) {
            guard let d = json as? [String: Any], let action = (d["action"] as? NSNumber)?.intValue, let modifier = (d["modifier"] as? NSNumber)?.intValue else { return nil }
            self.init(action: action, modifier: modifier)
        }
        public var json: [String: Any] { ["action": action, "modifier": modifier] }
        /// Goes off when the mouse merely lands there. 0 and 1 are both "nothing", and one
        /// that needs a key held down is never set off by a mouse thrown aside.
        var live: Bool { action > 1 && modifier == 0 }
        static let parked = Corner(action: 1, modifier: 0)
    }

    /// What came of asking for Do Not Disturb.
    public enum Quiet: String {
        /// It was off (or on) and we turned it on (or off).
        case changed
        /// Do Not Disturb was on already, so it is not ours to undo.
        case already
        /// It took the place of another Focus. Personal, Work and the rest each let through
        /// whoever their owner chose, so one of them being on is not a silent wall; and only
        /// one Focus is on at a time, so the owner is told that theirs gave way.
        case over
        /// The one-time step has not been done: macOS lets no app set a Focus itself, only
        /// a shortcut the person has added.
        case missing
        case failed
    }

    /// What was changed and what it was. Kept as JSON so it can be read by a person whose
    /// Mac is in doubt.
    public struct Journal: Equatable {
        public var pid: Int32
        public var night: Night?
        public var corners: [String: Corner] = [:]
        public var quiet = false
        /// Ended on purpose (the switch, or a quit), so what is left is only owed, and the
        /// next launch puts it back without turning Show mode on again.
        public var over = false
        public init(pid: Int32) { self.pid = pid }
        var empty: Bool { night == nil && corners.isEmpty && !quiet }

        init?(json: [String: Any]) {
            guard let pid = (json["pid"] as? NSNumber)?.int32Value else { return nil }
            self.pid = pid
            night = Night(json: json["night"])
            corners = ((json["corners"] as? [String: Any]) ?? [:]).compactMapValues { Corner(json: $0) }
            quiet = json["quiet"] as? Bool ?? false
            over = json["over"] as? Bool ?? false
        }
        var json: [String: Any] {
            var d: [String: Any] = ["pid": Int(pid), "quiet": quiet, "over": over, "corners": corners.mapValues(\.json)]
            if let night { d["night"] = night.json }
            return d
        }
    }

    /// How the settings stand after Show mode was turned on, for the menu's lines.
    public struct Report: Equatable {
        public var quiet: Quiet
        /// Nil where Night Shift could not be read; false where it would not be moved.
        public var night: Bool?
        public var corners: Bool
        public init(quiet: Quiet, night: Bool?, corners: Bool) { self.quiet = quiet; self.night = night; self.corners = corners }
        public var json: [String: Any] { ["quiet": quiet.rawValue, "night": night.map { $0 as Any } ?? NSNull(), "corners": corners] }
    }

    /// A crash this recent is the same show (seconds).
    static let sameShow: TimeInterval = 600
    /// How often the watcher marks the journal while the app lives, so that after a power
    /// cut the file's own date says when the show stopped.
    static let beat: TimeInterval = 20

    // MARK: Turning it on and off

    public final class Keeper {
        private let dir: URL
        private let settings: ShowModeSettings
        private var file: URL { dir.appendingPathComponent("showmode.json") }
        /// The time of a death whose settings the watcher has put back already.
        private var died: URL { dir.appendingPathComponent("showmode-died") }

        public init(dataDir: URL, settings: ShowModeSettings) {
            dir = dataDir
            self.settings = settings
        }

        /// Turn Show mode on. `guarded` is called once what is about to be changed is on
        /// disk and before any of it is: the place to start the watcher.
        public func begin(pid: Int32 = getpid(), guarded: () -> Void) -> Report {
            locked {
                // Anything still owed from before is tried again first, and what still will
                // not move keeps the value it had then.
                var journal = Journal(pid: pid)
                if let owed = read() {
                    let left = putBack(owed)
                    journal.night = left.night
                    journal.corners = left.corners
                    journal.quiet = left.quiet
                }
                let night = settings.night()
                if journal.night == nil, let night, night != .held { journal.night = night }
                let corners = settings.corners()
                for (name, corner) in corners ?? [:] where corner.live && journal.corners[name] == nil { journal.corners[name] = corner }
                // Do Not Disturb is written down before its answer is known. Dying in the
                // second between would otherwise leave a person's calls silenced for days,
                // which is worse than turning off a Focus they had on themselves.
                let quietWas = journal.quiet
                journal.quiet = true
                write(journal)
                guarded()

                let moved = journal.night == nil ? night != nil : settings.setNight(.held)
                let parked = journal.corners.isEmpty ? corners != nil : settings.setCorners(journal.corners.mapValues { _ in .parked })
                let quiet = settings.quiet(true)
                journal.quiet = quietWas || quiet == .changed || quiet == .over
                write(journal)
                return Report(quiet: quiet, night: night == nil ? nil : moved, corners: parked)
            }
        }

        /// Turn it off. True when everything is back; what is not stays written down for the
        /// next launch.
        @discardableResult public func end() -> Bool {
            locked {
                guard var journal = read() else { return true }
                journal.over = true
                write(journal)
                return finish(journal)
            }
        }

        /// Do Not Disturb asked for again while Show mode is on: the one-time step was done
        /// just now, and the show in hand should have it without the switch thrown twice.
        /// Written down first, as in `begin`.
        public func quietAgain() -> Quiet {
            locked {
                guard var journal = read(), !journal.over else { return .failed }
                let was = journal.quiet
                journal.quiet = true
                write(journal)
                let quiet = settings.quiet(true)
                journal.quiet = was || quiet == .changed || quiet == .over
                write(journal)
                return quiet
            }
        }

        /// The app is quitting on purpose with Show mode on. Nothing is put back here, so
        /// quitting takes no longer: the watcher does it a second later, as after a crash,
        /// and this only says that it was not one.
        public func leaving() {
            locked {
                guard var journal = read() else { return }
                journal.over = true
                write(journal)
            }
        }

        /// Whether anything is still owed (the watcher stops waiting when nothing is).
        public var stands: Bool { FileManager.default.fileExists(atPath: file.path) }

        // MARK: After a death

        /// At launch: put back whatever a Show mode that never ended left changed. True when
        /// it died so recently that this is the same show, and it should be turned on again.
        /// Another copy of the app that is alive and in its own Show mode is left alone.
        public func recover(now: Date = Date()) -> Bool {
            locked {
                var last: Date?
                if let journal = read() {
                    let touched = modified(file)
                    let alive = journal.pid != getpid() && kill(journal.pid, 0) == 0
                    // The number alone proves nothing, macOS gives a dead app's away again;
                    // a living one's file is also marked every 20 s.
                    if alive, let touched, now.timeIntervalSince(touched) < beat * 3 { return false }
                    if !journal.over { last = touched }
                    _ = finish(journal)
                }
                if let stamp = modified(died) {
                    last = max(last ?? stamp, stamp)
                    try? FileManager.default.removeItem(at: died)
                }
                guard let last else { return false }
                return (0...ShowMode.sameShow).contains(now.timeIntervalSince(last))
            }
        }

        /// The watcher's whole life (`ShowMode.watch`): wait for `parent` to go, then put
        /// everything back.
        func wait(for parent: Int32, every pause: TimeInterval) {
            var since = 0.0
            while stands, getppid() == parent {
                Thread.sleep(forTimeInterval: pause)
                since += pause
                if since >= ShowMode.beat, stands {
                    since = 0
                    try? FileManager.default.setAttributes([.modificationDate: Date()], ofItemAtPath: file.path)
                }
            }
            locked {
                // Nothing written down: ended by hand, or a copy opened since has done it.
                // Another app's name on it: that one has a watcher of its own. And with the
                // parent still there, this is the switch thrown off and on again while we
                // looked, which has a watcher of its own too.
                guard let journal = read(), journal.pid == parent, getppid() != parent else { return }
                if !journal.over { FileManager.default.createFile(atPath: died.path, contents: nil) }
                _ = finish(journal)
            }
        }

        // MARK: The work

        /// Put back, and keep only what would not go.
        private func finish(_ journal: Journal) -> Bool {
            var left = putBack(journal)
            guard !left.empty else {
                try? FileManager.default.removeItem(at: file)
                return true
            }
            left.over = true
            write(left)
            return false
        }

        /// Returns the journal of what is still owed.
        private func putBack(_ journal: Journal) -> Journal {
            var left = Journal(pid: journal.pid)
            if let was = journal.night, settings.night() == .held {
                // On a schedule, whether the screen is warm at this hour is macOS's to say.
                let to = was.schedule == 0 ? was : Night(schedule: was.schedule, warm: false)
                if !settings.setNight(to) { left.night = was }
            }
            if !journal.corners.isEmpty {
                let now = settings.corners()
                let ours = journal.corners.filter { now == nil || now?[$0.key] == .parked }
                if !ours.isEmpty, now == nil || !settings.setCorners(ours) { left.corners = ours }
            }
            // A shortcut taken away since has nothing left to turn off with, and asking
            // again at every launch would not bring it back.
            if journal.quiet, settings.quiet(false) == .failed { left.quiet = true }
            return left
        }

        // MARK: The file

        private func read() -> Journal? {
            guard let data = try? Data(contentsOf: file), let d = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
            return Journal(json: d)
        }

        /// Whole or not at all: a journal cut short by the crash it is there for would lose
        /// what it was written to keep.
        private func write(_ journal: Journal) {
            guard let data = try? JSONSerialization.data(withJSONObject: journal.json, options: [.prettyPrinted, .sortedKeys]) else { return }
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try? data.write(to: file, options: .atomic)
            try? FileManager.default.setAttributes([.posixPermissions: NSNumber(value: 0o600)], ofItemAtPath: file.path)
        }

        private func modified(_ url: URL) -> Date? {
            (try? FileManager.default.attributesOfItem(atPath: url.path))?[.modificationDate] as? Date
        }

        /// The kernel lets go of the lock when its holder dies, so a crash cannot leave it shut.
        private func locked<T>(_ work: () -> T) -> T {
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let door = open(dir.appendingPathComponent("showmode.lock").path, O_CREAT | O_RDWR | O_CLOEXEC, 0o600)
            defer { if door >= 0 { close(door) } }
            if door >= 0 { while flock(door, LOCK_EX) != 0, errno == EINTR {} }
            return work()
        }
    }

    // MARK: The watcher

    /// The word the app starts itself with to be the watcher (`main.swift`).
    public static let watchWord = "--put-back"

    /// Run as the watcher and never return: a child of the app that outlives it.
    ///
    /// `setsid`, because macOS clears away what is left of an app's process group when the
    /// app goes; the hangup and interrupt ignored for the same reason, and the terminate a
    /// restart sends, since putting things back takes a second or two and macOS waits longer
    /// than that before it insists. The parent's end is seen as this process being handed to
    /// another, which no crash can fail to do and no reused number can imitate.
    public static func watch(parent: Int32, keeper: Keeper, every pause: TimeInterval = 1) {
        _ = setsid()
        for one in [SIGHUP, SIGINT, SIGTERM, SIGPIPE] { signal(one, SIG_IGN) }
        keeper.wait(for: parent, every: pause)
    }

    /// Start the watcher: this same program again with the word above, this process's number,
    /// the data folder and, for a check, that the settings are made up. Nil when it could
    /// not be started; Show mode goes on without it, and quitting puts things back in line.
    public static func startWatcher(_ program: URL, dataDir: URL, pretend: Bool) -> Process? {
        let child = Process()
        child.executableURL = program
        child.arguments = [watchWord, String(getpid()), dataDir.path] + (pretend ? ["pretend"] : [])
        child.standardInput = FileHandle.nullDevice
        child.standardOutput = FileHandle.nullDevice
        child.standardError = FileHandle.nullDevice
        do { try child.run() } catch { return nil }
        return child
    }

    // MARK: What the menu says

    /// One line under the switch. `fine` is false for one that wants a look before doors.
    public struct Line: Equatable {
        public var id: String
        public var text: String
        public var fine: Bool
        public init(_ id: String, _ text: String, fine: Bool = true) { self.id = id; self.text = text; self.fine = fine }
        public var json: [String: Any] { ["id": id, "text": text, "fine": fine] }
    }

    /// What the app reads of the Mac but does not change: where the sound goes and whether
    /// the charger is in. Nil is unknown, and nothing is said of it.
    public struct Around: Equatable {
        public var soundOnScreen: String?
        public var onBattery: Bool?
        public init(soundOnScreen: String? = nil, onBattery: Bool? = nil) { self.soundOnScreen = soundOnScreen; self.onBattery = onBattery }
    }

    public static func lines(_ report: Report, wall: [WallScreens.Attached], show: UInt32?, pick: String?, around: Around) -> [Line] {
        var out: [Line] = []
        switch report.quiet {
        case .changed, .already: out.append(Line("quiet", "Notifications are silenced"))
        case .over: out.append(Line("quiet", "Notifications are silenced, in place of the Focus you had on"))
        case .missing: out.append(Line("quiet", "Notifications are NOT silenced: set up Do Not Disturb, below", fine: false))
        case .failed: out.append(Line("quiet", "Notifications are NOT silenced: turn on Do Not Disturb in Control Center", fine: false))
        }
        switch report.night {
        case true?: out.append(Line("night", "Night Shift is held off"))
        case false?, nil: out.append(Line("night", "Night Shift could not be held off: see System Settings, Displays", fine: false))
        }
        out.append(report.corners ? Line("corners", "Hot corners are off") : Line("corners", "Hot corners could not be turned off", fine: false))
        out.append(Line("awake", "The Mac and its screens stay awake"))
        out.append(projector(wall, show: show, pick: pick))
        if let name = around.soundOnScreen { out.append(Line("sound", "Sound is going to \(name), not your speakers", fine: false)) }
        if around.onBattery == true { out.append(Line("power", "Running on battery: plug in the charger", fine: false)) }
        return out
    }

    /// The projector in one line, asked of the Projector menu's own rules (`WallScreens`), so
    /// the two never disagree about what is wrong with it.
    static func projector(_ attached: [WallScreens.Attached], show: UInt32?, pick: String?) -> Line {
        if !WallScreens.mirrored(attached).isEmpty {
            return Line("wall", "The projector is copying this screen: see the Projector menu", fine: false)
        }
        let state = WallScreens.State(attached: attached, show: show, pick: pick, before: [:])
        if state.onlyScreen { return Line("wall", "The controls are on the only screen", fine: false) }
        guard let wall = state.wall else { return Line("wall", "No projector is plugged in", fine: false) }
        // Not `swapped` alone: with a second outside screen free the show is on that one, and
        // the menu opens on its name with nothing wrong to say.
        if state.desksOnProjector != nil, state.swapped { return Line("wall", "The controls are on the projector: see the Projector menu", fine: false) }
        let name = wall.label.isEmpty ? "Projector" : wall.label
        if WallScreens.faster(wall) != nil { return Line("wall", "\(name) is slow, \(wall.mode.said): see the Projector menu", fine: false) }
        return Line("wall", "\(name): \(wall.mode.said)")
    }
}

/// Settings that are a file, for the checks: the rules above run whole, crash and watcher
/// included, on a Mac nobody has (or on Linux), and the app opened by a check turns Show mode
/// on without touching the Mac it is checked on.
public final class PretendSettings: ShowModeSettings {
    private let file: URL
    public init(dataDir: URL) { file = dataDir.appendingPathComponent("pretend-settings.json") }

    private func all() -> [String: Any] {
        ((try? Data(contentsOf: file)).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    }
    private func set(_ key: String, _ value: Any) -> Bool {
        var now = all()
        // A setting named here will not move, as a private call macOS has taken away does not.
        if ((now["stuck"] as? [String]) ?? []).contains(key) { return false }
        // Real ones take their time, and a check kills the app in the middle of it.
        if let slow = (now["slow"] as? NSNumber)?.doubleValue { Thread.sleep(forTimeInterval: slow) }
        now[key] = value
        guard let data = try? JSONSerialization.data(withJSONObject: now, options: [.sortedKeys]) else { return false }
        return (try? data.write(to: file, options: .atomic)) != nil
    }

    public func night() -> ShowMode.Night? { ShowMode.Night(json: all()["night"]) }
    public func setNight(_ to: ShowMode.Night) -> Bool { set("night", to.json) }
    public func corners() -> [String: ShowMode.Corner]? {
        if ((all()["silent"] as? [String]) ?? []).contains("corners") { return nil }
        return ((all()["corners"] as? [String: Any]) ?? [:]).compactMapValues { ShowMode.Corner(json: $0) }
    }
    public func setCorners(_ to: [String: ShowMode.Corner]) -> Bool {
        var now = (all()["corners"] as? [String: Any]) ?? [:]
        for (name, corner) in to { now[name] = corner.json }
        return set("corners", now)
    }
    public func quiet(_ on: Bool) -> ShowMode.Quiet {
        // Another Focus is its name. Turning Do Not Disturb off does not touch it.
        if all()["focus"] is String { return !on ? .already : set("focus", true) ? .over : .failed }
        guard let now = all()["focus"] as? Bool else { return .missing }
        if now == on { return .already }
        return set("focus", on) ? .changed : .failed
    }
}
