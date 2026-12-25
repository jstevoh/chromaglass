// ChromaGlass for the Mac, native (PLAN.md 13-native-1): the show in a Swift app.
//
// What is here and why it is split this way is mac/README.md. This file only starts
// AppKit; `AppDelegate` starts the show server's helper and, once it answers, opens
// the show's window (`ShowWindow`).
#if canImport(AppKit)
import AppKit
import CGSurfacePorts
import ChromaGlassShellCore

// PLAN 13-native-6a-1: the check of the surfaces handed as mach ports, run by
// `npm run macpack -- --check` on the packed, signed app. It has to be this binary and
// not a tool beside it, because what is in doubt is whether the signed app may check a
// name in and hand a surface to a process it started (a pull request's pack is ad hoc and
// not hardened; the release run's is the first hardened reading). The first word makes two
// surfaces, answers on a name and starts this binary again with the second; the child
// asks, draws, and says what it found in its exit status. One line of JSON, no window.
let launchWords = CommandLine.arguments
if launchWords.contains("--surface-ports-check") { exit(CGSurfacePortsCheck()) }
if let at = launchWords.firstIndex(of: "--surface-ports-child") {
    guard launchWords.count > at + 3, let surface = UInt32(launchWords[at + 2]), let global = UInt32(launchWords[at + 3]) else { exit(128) }
    exit(CGSurfacePortsCheckChild(launchWords[at + 1], surface, global))
}

// Started by the app itself, not by a person: the second process that waits for the app to be
// gone and puts back what Show mode changed (ShowMode.swift, "Three ways home"). Before
// anything of AppKit's, so it never has a Dock icon, a menu or a window.
if CommandLine.arguments.dropFirst().first == ShowMode.watchWord {
    let said = Array(CommandLine.arguments.dropFirst(2))
    guard said.count >= 2, let parent = Int32(said[0]) else { exit(2) }
    let folder = URL(fileURLWithPath: said[1], isDirectory: true)
    let settings: ShowModeSettings = said.count > 2 ? PretendSettings(dataDir: folder) : MacSettings()
    ShowMode.watch(parent: parent, keeper: ShowMode.Keeper(dataDir: folder, settings: settings))
    exit(0)
}
// `npm run macshell -- --showmode`: Show mode on this Mac's own settings, without the show.
if let first = CommandLine.arguments.dropFirst().first, ShowModeTrial.words.contains(first) {
    ShowModeTrial.run(Array(CommandLine.arguments.dropFirst()))
}

let delegate = AppDelegate()
let application = NSApplication.shared
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
#else
print("ChromaGlassNative is the Mac app. On this system only its core builds (cgshell-probe).")
#endif
