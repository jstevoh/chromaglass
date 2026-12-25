#if os(macOS)
import AppKit
import ChromaGlassShellCore

/// Show mode tried on the Mac it is running on, for `npm run macshell -- --showmode`
/// (scripts/macshell-showmode.mjs, `showModeOnThisMac`). The app a check opens has made-up
/// settings, on purpose, so whether macOS itself obeys is asked here: the same settings, the
/// same keeper and the same watcher, with no window, no show and no lock on the GPU.
///
///     ChromaGlassNative --show-mode-read              one line of JSON: how the settings stand
///     ChromaGlassNative --show-mode-set <json>        the settings made to read this (a Mac that
///                                                     needs Show mode, and what it had before)
///     ChromaGlassNative --show-mode-hold <folder>     Show mode on, its report, then wait to be
///                                                     killed or for a line on stdin (the switch off)
///     ChromaGlassNative --show-mode-quiet on|off|look the shortcut run once, and what it answered.
///                                                     "look" names the Focus that is on and
///                                                     changes nothing, which is the only way to
///                                                     see one from outside macOS
///     ChromaGlassNative --show-mode-offer <folder>    the menu's one-time step, with no menu: the
///                                                     signed shortcut left there, for the owner to
///                                                     open and add when their screen is free
enum ShowModeTrial {
    static let words = ["--show-mode-read", "--show-mode-set", "--show-mode-hold", "--show-mode-quiet", "--show-mode-offer"]

    static func run(_ said: [String]) -> Never {
        let settings = MacSettings()
        if said.first == "--show-mode-set" {
            guard said.count > 1, let to = (try? JSONSerialization.jsonObject(with: Data(said[1].utf8))) as? [String: Any] else { exit(2) }
            let night = ShowMode.Night(json: to["night"]).map { settings.setNight($0) } ?? true
            let corners = settings.setCorners(((to["corners"] as? [String: Any]) ?? [:]).compactMapValues { ShowMode.Corner(json: $0) })
            print(line(["night": night, "corners": corners]))
            exit(0)
        }
        if said.first == "--show-mode-quiet" {
            guard said.count > 1, ["on", "off", "look"].contains(said[1]) else { exit(2) }
            if said[1] == "look" {
                print(line(["focus": QuietShortcut.look().map { $0 as Any } ?? NSNull()]))
                exit(0)
            }
            print(line(["quiet": QuietShortcut.run(on: said[1] == "on").rawValue]))
            exit(0)
        }
        if said.first == "--show-mode-offer" {
            guard said.count > 1 else { exit(2) }
            let wrong = QuietShortcut.offer(leftIn: URL(fileURLWithPath: said[1], isDirectory: true))
            print(line(["offered": wrong == nil, "why": wrong ?? ""]))
            exit(wrong == nil ? 0 : 1)
        }
        guard said.first == "--show-mode-hold" else {
            print(line(["night": settings.night().map { $0.json as Any } ?? NSNull(), "corners": settings.corners().map { $0.mapValues(\.json) as Any } ?? NSNull(), "shortcut": QuietShortcut.added()]))
            exit(0)
        }
        guard said.count > 1, let program = Bundle.main.executableURL else { exit(2) }
        let folder = URL(fileURLWithPath: said[1], isDirectory: true)
        let keeper = ShowMode.Keeper(dataDir: folder, settings: settings)
        var watcher: Process?
        let report = keeper.begin { watcher = ShowMode.startWatcher(program, dataDir: folder, pretend: false) }
        print(line(["report": report.json, "watcher": watcher.map { Int($0.processIdentifier) as Any } ?? NSNull()]))
        fflush(stdout)
        _ = readLine()
        print(line(["back": keeper.end()]))
        exit(0)
    }

    private static func line(_ d: [String: Any]) -> String {
        (try? JSONSerialization.data(withJSONObject: d, options: [.sortedKeys])).map { String(decoding: $0, as: UTF8.self) } ?? "{}"
    }
}
#endif
