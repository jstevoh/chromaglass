#if canImport(AppKit) && DEBUG
import AppKit
import CoreGraphics

/// Another app's window over the show, for the check (PLAN 13-native-1u).
///
/// The fault: on the show Mac, a window of another app over the show window froze the
/// projector's wall on one frame (2026-12-24, no new frame in 1,201 refreshes). The
/// check's own cover (`check-hide`, ShowWindowCheck.swift) never met it, because that
/// cover is this app's window and this app stays the active one under it; and
/// `check-rate` with `focus: false` takes the front away without covering anything.
/// The reported case is both at once, and only a second process can make it: a window
/// of an app that is not this one, in front, with this app no longer active.
///
/// `check-cover-app` is that case, by `op`:
///
///  - `clear`: move the show window off any wall window on its own screen. With no
///    projector plugged in, the Metal wall opens as a window at the bottom right of
///    the show's screen (Projectors.makeOnWall), often inside the show window's frame;
///    a cover over the show would then hide the wall too, and a wall macOS has stopped
///    because nobody can see it is not the fault being read. The show window takes the
///    larger of the room above the wall and the room to its left.
///  - `on`: start `cgcover` (the tool beside the app) at the show window's frame, hand
///    it the front, and say two seconds later what macOS made of it.
///  - `off`: say the state once more while it is still covered, end the cover, take
///    the front back.
///  - `state`: the state alone.
///
/// The state is what a reader needs to know the cover really covered: whether this
/// app is active, whether macOS still counts the show window as seen, whether the
/// cover's app is the front one, whether the window server lists its window above the
/// show's and over all of it, and, for each wall window, whether it is still seen and
/// how much of it the cover hides. No screen's name is in it (the repo's logs are
/// public and a screen is named after its Mac).
extension ShowWindow {
    private static var coverApp: Process?
    private static var beforeClear: NSRect?
    /// Points by which the cover is larger than the show window on every side. Any
    /// more than nothing would do for a square sheet; twelve is past the radius of a
    /// window's corner, so the answer does not hang on how either window is drawn.
    private static let coverMargin: CGFloat = 12

    func coverByAnotherApp(_ said: [String: Any], reply: @escaping (Any?, String?) -> Void) {
        switch (said["op"] as? String) ?? "state" {
        case "clear":
            reply(clearOfWalls(), nil)
        case "on":
            guard Self.coverApp == nil else { reply(nil, "a cover is already up"); return }
            guard let folder = Bundle.main.executableURL?.deletingLastPathComponent() else { reply(nil, "no folder for the app"); return }
            let tool = folder.appendingPathComponent("cgcover")
            guard FileManager.default.isExecutableFile(atPath: tool.path) else {
                reply(nil, "no cgcover beside the app (swift build --product cgcover)")
                return
            }
            let cover = Process()
            cover.executableURL = tool
            // The cover outlives the reading by a little and no more: it ends itself,
            // so a page starved under it cannot leave it on the screen.
            let life = max(10, (said["seconds"] as? Double) ?? 60)
            // A little larger than the show window on every side, so that not one
            // point of it stays in view: macOS starves a window only when it counts
            // it as covered, and a cover of exactly the window's size was not counted
            // (cgcover's own notes). `clear` kept this much room free around it.
            let frame = window.frame.insetBy(dx: -Self.coverMargin, dy: -Self.coverMargin)
            cover.arguments = ["--rect", "\(frame.minX),\(frame.minY),\(frame.width),\(frame.height)",
                               "--parent", "\(ProcessInfo.processInfo.processIdentifier)", "--seconds", "\(life)"]
            do { try cover.run() } catch { reply(nil, "cgcover did not start: \(error.localizedDescription)"); return }
            Self.coverApp = cover
            // Since macOS 14 an app cannot take the front, it is given it: this app
            // yields to the cover while the cover asks (`check-rate` learned the same
            // with Finder on 2026-12-10). A few times over two seconds, because the
            // cover's process is not listed as an app the moment it starts.
            handFront(to: cover.processIdentifier, tries: 8) { [weak self] in
                guard let self else { reply(nil, "gone"); return }
                reply(self.coverState(), nil)
            }
        case "off":
            let covered = coverState()
            Self.coverApp?.terminate()
            Self.coverApp = nil
            NSApp.activate(ignoringOtherApps: true)
            window.makeKeyAndOrderFront(nil)
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
                guard let self else { reply(nil, "gone"); return }
                var state = self.coverState()
                state["atEnd"] = covered
                reply(state, nil)
            }
        default:
            reply(coverState(), nil)
        }
    }

    private func handFront(to pid: pid_t, tries: Int, then: @escaping () -> Void) {
        if let other = NSRunningApplication(processIdentifier: pid) {
            NSApp.yieldActivation(to: other)
            other.activate(options: [])
        }
        guard tries > 1 else { then(); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in
            guard let self else { then(); return }
            self.handFront(to: pid, tries: tries - 1, then: then)
        }
    }

    /// The wall windows of this app that are up: the web-view projector and the Metal
    /// one are both titled "ChromaGlass Projector…" (Projectors.swift).
    private func wallWindows() -> [NSWindow] {
        NSApp.windows.filter { $0.isVisible && $0 !== window && $0.title.hasPrefix("ChromaGlass Projector") }
    }

    private func clearOfWalls() -> [String: Any] {
        guard let screen = window.screen else { return ["cleared": false, "why": "the show window is on no screen"] }
        let room = screen.visibleFrame
        let walls = wallWindows().filter { $0.screen == screen && $0.frame.intersects(window.frame) }
        guard !walls.isEmpty else { return ["cleared": true, "moved": false, "show": NSStringFromRect(window.frame)] }
        let wall = walls.reduce(walls[0].frame) { $0.union($1.frame) }
        let above = NSRect(x: room.minX, y: wall.maxY, width: room.width, height: room.maxY - wall.maxY)
        let beside = NSRect(x: room.minX, y: room.minY, width: wall.minX - room.minX, height: room.height)
        let best = above.width * max(0, above.height) >= beside.height * max(0, beside.width) ? above : beside
        // A show window too small to hold the desk is not a show; leave it and say so,
        // and the reading reports the wall as hidden by the cover.
        guard best.width >= 480, best.height >= 300 else {
            return ["cleared": false, "why": "no room beside the wall", "show": NSStringFromRect(window.frame)]
        }
        if Self.beforeClear == nil { Self.beforeClear = window.frame }
        // Inside that room by the cover's margin: the cover is larger than the show
        // window by that much and must not reach the wall.
        window.setFrame(best.insetBy(dx: Self.coverMargin, dy: Self.coverMargin), display: true)
        let still = wallWindows().contains { $0.screen == screen && $0.frame.intersects(window.frame) }
        return ["cleared": !still, "moved": true, "show": NSStringFromRect(window.frame)]
    }

    private func coverState() -> [String: Any] {
        let pid = Self.coverApp?.processIdentifier ?? 0
        // The window server's own list, front to back, in its own coordinates: the one
        // place that says which window is really above which, whatever each app thinks.
        let listed = (CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]) ?? []
        func bounds(_ entry: [String: Any]) -> CGRect? {
            guard let box = entry[kCGWindowBounds as String] as? NSDictionary else { return nil }
            return CGRect(dictionaryRepresentation: box as CFDictionary)
        }
        func number(_ entry: [String: Any]) -> Int { (entry[kCGWindowNumber as String] as? NSNumber)?.intValue ?? -1 }
        func owner(_ entry: [String: Any]) -> pid_t { (entry[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value ?? -1 }
        let showAt = listed.firstIndex { number($0) == window.windowNumber }
        // The cover's largest listed window (its title bar and sheet are one window;
        // "largest" only so that a stray menu or tooltip of its app is not read as it).
        let coverAt = pid == 0 ? nil : listed.indices.filter { owner(listed[$0]) == pid }
            .max { (bounds(listed[$0])?.width ?? 0) * (bounds(listed[$0])?.height ?? 0) < (bounds(listed[$1])?.width ?? 0) * (bounds(listed[$1])?.height ?? 0) }
        let coverBox = coverAt.flatMap { bounds(listed[$0]) }
        let showBox = showAt.flatMap { bounds(listed[$0]) }
        func hidden(_ box: CGRect?) -> Double {
            guard let box, let coverBox, box.width > 0, box.height > 0 else { return 0 }
            let both = box.intersection(coverBox)
            return both.isNull ? 0 : Double((both.width * both.height) / (box.width * box.height))
        }
        let walls = wallWindows().map { wall -> [String: Any] in
            let box = listed.first { number($0) == wall.windowNumber }.flatMap { bounds($0) }
            return ["metal": wall.title.contains("Metal"), "seen": wall.occlusionState.contains(.visible),
                    "sameScreen": wall.screen == window.screen, "hidden": hidden(box),
                    "underShow": wall.frame.intersects(window.frame)]
        }
        return [
            "active": NSApp.isActive,
            "showSeen": window.occlusionState.contains(.visible),
            "showKey": window.isKeyWindow,
            "show": NSStringFromRect(window.frame),
            "coverUp": Self.coverApp?.isRunning ?? false,
            "coverFront": pid != 0 && NSWorkspace.shared.frontmostApplication?.processIdentifier == pid,
            "coverAbove": (coverAt != nil && showAt != nil) ? coverAt! < showAt! : false,
            "coverHides": hidden(showBox),
            "walls": walls,
        ]
    }
}
#endif
