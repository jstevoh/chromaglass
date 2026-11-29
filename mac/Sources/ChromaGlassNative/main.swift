// ChromaGlass for the Mac, native (PLAN.md 13-native-1): the show in a Swift app.
//
// What is here and why it is split this way is mac/README.md. This file only starts
// AppKit; `AppDelegate` starts the show server's helper and, once it answers, opens
// the show's window (`ShowWindow`).
#if canImport(AppKit)
import AppKit

let delegate = AppDelegate()
let application = NSApplication.shared
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
#else
print("ChromaGlassNative is the Mac app. On this system only its core builds (cgshell-probe).")
#endif
