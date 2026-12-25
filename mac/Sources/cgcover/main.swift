// cgcover: another app's window, for the check that covers the show.
//
// What was reported (PLAN 13-native-1u, 2026-12-24, the show Mac on a projector at
// 60 Hz): with a window of another app over the show window on the laptop, the wall
// held one frame, none new in 1,201 refreshes. The app's own check of a covered show
// (`check-hide` in ShowWindowCheck.swift) could not have seen it: its cover is a
// window of the app itself, floated over the show, so the app stays the active one
// and macOS still counts the page as the front app's. What the owner had on the desk
// was the other case, the one a show really meets: somebody clicks a browser, a
// mixer or a file window and it lands on top, the show's app no longer active.
//
// So the cover has to be a second process, and this is it: an ordinary app with one
// ordinary titled window at an ordinary level, which comes to the front the way a
// clicked app does. It draws nothing but a dark grey sheet. The app's check case
// (`check-cover-app`, CoverCheck.swift) starts it with the show window's frame and
// hands it the front; the page's question then counts frames at every stage while it
// is up (scripts/macshell-covered.mjs).
//
// Three things keep a forgotten cover off a show Mac. It ends when the app that
// started it is gone (`--parent`, asked once a second: a killed check leaves no grey
// sheet on the screen). It ends by itself after `--seconds` (two minutes unless
// told), because a page that is starved while covered may never get to say "take it
// off". And it has a title bar with a close button, so a person can always shut it.
//
//   cgcover --rect x,y,w,h [--parent <pid>] [--seconds <n>]
//
// The rect is in AppKit's screen points (origin bottom left of the first screen),
// what `NSWindow.frame` gives. It prints one line when it is up, `COVER up
// active=<true|false> frame=<rect>`, so whoever started it can read whether macOS
// really gave it the front: since macOS 14 an app asks for the front and the system
// decides, and a check that assumed it would measure an uncovered show.
#if canImport(AppKit)
import AppKit

setvbuf(stdout, nil, _IONBF, 0)

var rect = NSRect(x: 200, y: 200, width: 800, height: 500)
var parent: pid_t = 0
var seconds = 120.0
var words = Array(CommandLine.arguments.dropFirst())
while words.count >= 2 {
    let flag = words.removeFirst()
    let value = words.removeFirst()
    switch flag {
    case "--rect":
        let n = value.split(separator: ",").compactMap { Double($0) }
        if n.count == 4 { rect = NSRect(x: n[0], y: n[1], width: n[2], height: n[3]) }
    case "--parent": parent = pid_t(value) ?? 0
    case "--seconds": seconds = Double(value) ?? seconds
    default: break
    }
}

/// The cover's one object: it owns the window and the clock that asks for the front,
/// watches the parent and ends the cover. A target and a selector rather than a
/// closure, so nothing here depends on which thread a block is thought to run on.
final class Cover: NSObject {
    let window: NSWindow
    let parent: pid_t
    let seconds: Double
    let started = Date()
    var said = false
    var clock: Timer?

    init(rect: NSRect, parent: pid_t, seconds: Double) {
        self.parent = parent
        self.seconds = seconds
        // Titled and closable, at the normal level: the window a clicked app puts on
        // top, not a panel or a floating sheet (those are what the in-app cover
        // already measures).
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable], backing: .buffered, defer: false)
        super.init()
        window.title = "cgcover"
        window.isReleasedWhenClosed = false
        window.isOpaque = true
        window.backgroundColor = NSColor(white: 0.13, alpha: 1)
        // The frame asked for is the show window's frame, title bar and all, so the
        // cover hides exactly it and nothing beside it (a wall window on the same
        // screen has to stay in view: the check reads that too).
        window.setFrame(rect, display: true)
    }

    func begin() {
        front()
        clock = Timer.scheduledTimer(timeInterval: 0.2, target: self, selector: #selector(tick), userInfo: nil, repeats: true)
    }

    private func front() {
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func tick() {
        let age = Date().timeIntervalSince(started)
        // Ask again for the first three seconds: the app that started this one yields
        // the front a few times over the same seconds, and the system takes whichever
        // ask meets a yield.
        if age < 3, !NSApp.isActive { front() }
        if !said, NSApp.isActive || age >= 3 {
            said = true
            print("COVER up active=\(NSApp.isActive) frame=\(NSStringFromRect(window.frame))")
        }
        if parent > 0, kill(parent, 0) != 0 { exit(0) }
        if age > seconds || !window.isVisible { exit(0) }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let cover = Cover(rect: rect, parent: parent, seconds: seconds)
cover.begin()
app.run()
#else
print("cgcover: a Mac only (it is a window)")
#endif
