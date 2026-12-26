import AppKit
import CGMetalWall

/// Tells a Metal wall how many times a second the screen it is on refreshes, and tells it
/// again whenever that may have changed (PLAN 13-native-1h-9).
///
/// What was wrong: a wall was given its screen's rate once, when it was made. The show's
/// window opened on the laptop's 120 Hz screen and carried to a 60 Hz one, or a projector
/// put into another mode from the menu, went on being counted at the old rate: every
/// refresh of a slower screen then reads as one skipped (13-native-1h-2n-1), and a take
/// started from the wall's rate would promise frames nobody draws.
///
/// Why two notices, and not the layout pass that already follows the wall's size: the size
/// need not change. A window carried between two screens of the same scale keeps its points
/// and its pixels, and a projector going from 60 Hz to 30 at the same size does too, so
/// neither lays anything out. AppKit says the first as the window's own
/// `didChangeScreen` and the second as the application's `didChangeScreenParameters`, and
/// neither covers the other's case. The second is heard for any display's change, which
/// costs one number written that was already right.
///
/// The top rate the screen offers, not the rate it is running at: `NSScreen` gives only
/// that one for a display that varies its rate, and it is the number the wall is opened
/// with. On a display of one rate the two are the same.
final class WallRate {
    private var watching: [NSObjectProtocol] = []

    /// `window` is the one the wall's layer is in. It is held weakly, as the wall is: this
    /// is owned by whatever owns the wall and must not be what keeps a closed one alive.
    init(window: NSWindow?, wall: CGMetalWall) {
        let tell: () -> Void = { [weak window, weak wall] in
            guard let wall, let screen = window?.screen else { return }
            wall.refreshRate = Double(screen.maximumFramesPerSecond)
        }
        tell()
        let notices: [(Notification.Name, NSWindow?)] = [
            (NSWindow.didChangeScreenNotification, window),
            (NSApplication.didChangeScreenParametersNotification, nil),
        ]
        watching = notices.map { name, from in
            NotificationCenter.default.addObserver(forName: name, object: from, queue: .main) { _ in tell() }
        }
    }

    deinit { for one in watching { NotificationCenter.default.removeObserver(one) } }
}
