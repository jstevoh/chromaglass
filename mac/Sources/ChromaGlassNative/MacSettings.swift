#if os(macOS)
import AppKit
import ChromaGlassShellCore
import ObjectiveC

/// The Mac's own settings, as Show mode changes them (PLAN.md 13-native-1v). What to change,
/// what to write down first and when to put it back is the core's (`ShowMode.Keeper`); here
/// is only how macOS is asked, and every answer is read back rather than believed.
///
/// Called on Show mode's own queue, and by the watcher, which has no window and no app.
final class MacSettings: ShowModeSettings {
    private let nightShift = NightShift()
    private let hotCorners = HotCorners()

    func night() -> ShowMode.Night? { nightShift.now() }

    func setNight(_ to: ShowMode.Night) -> Bool {
        nightShift.set(to)
        // The daemon that owns the screen's colour answers before it has finished.
        for _ in 0..<10 {
            if let now = nightShift.now(), now.schedule == to.schedule, to.schedule != 0 || now.warm == to.warm { return true }
            Thread.sleep(forTimeInterval: 0.1)
        }
        return false
    }

    func corners() -> [String: ShowMode.Corner]? { hotCorners.now() }

    func setCorners(_ to: [String: ShowMode.Corner]) -> Bool {
        hotCorners.set(to)
        for _ in 0..<10 {
            if let now = hotCorners.now(), to.allSatisfy({ now[$0.key] == $0.value }) { return true }
            Thread.sleep(forTimeInterval: 0.1)
        }
        return false
    }

    func quiet(_ on: Bool) -> ShowMode.Quiet { QuietShortcut.run(on: on) }
}

/// Night Shift. macOS has no public way for an app to read it or hold it off, and the
/// shortcut action for it needs a person to add a shortcut, which Show mode asks for once
/// already. This is the class behind System Settings' own switch, in a framework Apple does
/// not document, so nothing of it is taken for granted: the framework, the class and each
/// method are looked for, the layout of its answer is compared with the one that was read,
/// and a Mac where any of them differs reads as "will not say". The menu then says Night
/// Shift was not held off and where to look, and nothing is changed.
///
/// Read and written on macOS 27.3 (2026-12-24): each change read back right from another
/// process, and put back the same.
private final class NightShift {
    /// The status as the method declares it: on now, on by schedule, allowed to use the sun;
    /// the schedule; two times of day; flags; and whether the screen can do it at all.
    private static let layout = "{?=BBBi{?={?=ii}{?=ii}}QB}"
    private let client: NSObject?
    private let read: IMP?
    private let enable: IMP?
    private let mode: IMP?

    init() {
        _ = dlopen("/System/Library/PrivateFrameworks/CoreBrightness.framework/CoreBrightness", RTLD_LAZY)
        guard let kind = NSClassFromString("CBBlueLightClient") as? NSObject.Type else { client = nil; read = nil; enable = nil; mode = nil; return }
        func method(_ name: String, taking: String) -> IMP? {
            guard let found = class_getInstanceMethod(kind, NSSelectorFromString(name)), let type = method_copyArgumentType(found, 2) else { return nil }
            defer { free(type) }
            return String(cString: type) == taking ? method_getImplementation(found) : nil
        }
        read = method("getBlueLightStatus:", taking: "^" + Self.layout)
        enable = method("setEnabled:", taking: "B")
        mode = method("setMode:", taking: "i")
        client = read != nil && enable != nil && mode != nil ? kind.init() : nil
    }

    func now() -> ShowMode.Night? {
        guard let client, let read else { return nil }
        // 40 bytes on the macOS this was read on. Room to spare costs nothing.
        let room = UnsafeMutableRawPointer.allocate(byteCount: 256, alignment: 8)
        defer { room.deallocate() }
        room.initializeMemory(as: UInt8.self, repeating: 0, count: 256)
        typealias Read = @convention(c) (NSObject, Selector, UnsafeMutableRawPointer) -> Bool
        guard unsafeBitCast(read, to: Read.self)(client, NSSelectorFromString("getBlueLightStatus:"), room) else { return nil }
        guard room.load(fromByteOffset: 32, as: UInt8.self) != 0 else { return nil }
        return ShowMode.Night(schedule: Int(room.load(fromByteOffset: 4, as: Int32.self)), warm: room.load(fromByteOffset: 1, as: UInt8.self) != 0)
    }

    /// The schedule first: turning the colour off with a schedule still set only lasts until
    /// the schedule's next hour. With one to go back to, the colour is left to macOS, which
    /// knows whether it is evening.
    func set(_ to: ShowMode.Night) {
        guard let client, let enable, let mode else { return }
        typealias Mode = @convention(c) (NSObject, Selector, Int32) -> Bool
        typealias Enable = @convention(c) (NSObject, Selector, Bool) -> Bool
        _ = unsafeBitCast(mode, to: Mode.self)(client, NSSelectorFromString("setMode:"), Int32(to.schedule))
        if to.schedule == 0 { _ = unsafeBitCast(enable, to: Enable.self)(client, NSSelectorFromString("setEnabled:"), to.warm) }
    }
}

/// The hot corners, asked of the running Dock. Three other ways were tried on macOS 27.3
/// (2026-12-24) and none of them turns a corner off:
/// - Writing the Dock's saved settings, as every guide says to. The running Dock does not
///   look at them again until it is restarted, and restarting it in front of an audience puts
///   every window away and back.
/// - The Dock's own "settings changed" notices, sent after such a write: no change.
/// - `NSApplication.presentationOptions`, the public way for an app to hold back parts of the
///   system. The Dock can turn its corners off for it, by a bit AppKit does not let through.
///
/// What works is the pair of calls the Dock answers for System Settings, exported by a public
/// framework (ApplicationServices) and in no header. So they are looked up by name, and a Mac
/// without them reads as "will not say" and is told so in the menu. A change takes hold at
/// once, and the Dock saves it itself.
private final class HotCorners {
    /// The Dock's numbers for the corners are the places in this list.
    private static let names = ["tl", "tr", "bl", "br"]
    private typealias Read = @convention(c) (UnsafeMutablePointer<Int32>, UnsafeMutablePointer<Int32>) -> Int32
    /// Action, corner, modifier, in that order: the corner first sets a different corner.
    private typealias Write = @convention(c) (Int32, Int32, Int32) -> Int32
    private let read: Read?
    private let write: Write?

    init() {
        let framework = dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", RTLD_LAZY)
        let read = dlsym(framework, "CoreDockGetExposeCornerActionsWithModifiers"), write = dlsym(framework, "CoreDockSetExposeCornerActionWithModifier")
        // Both or neither: a corner that can be changed and not read cannot be put back.
        let both = read != nil && write != nil
        self.read = both ? unsafeBitCast(read, to: Read.self) : nil
        self.write = both ? unsafeBitCast(write, to: Write.self) : nil
    }

    func now() -> [String: ShowMode.Corner]? {
        guard let read else { return nil }
        // Four of each are filled in. Room to spare costs nothing.
        var actions = [Int32](repeating: 0, count: 16), modifiers = actions
        guard read(&actions, &modifiers) == 0 else { return nil }
        return Dictionary(uniqueKeysWithValues: Self.names.enumerated().map { ($1, ShowMode.Corner(action: Int(actions[$0]), modifier: Int(modifiers[$0]))) })
    }

    func set(_ to: [String: ShowMode.Corner]) {
        guard let write else { return }
        for (place, name) in Self.names.enumerated() {
            if let corner = to[name] { _ = write(Int32(truncatingIfNeeded: corner.action), Int32(place), Int32(truncatingIfNeeded: corner.modifier)) }
        }
    }
}
#endif
