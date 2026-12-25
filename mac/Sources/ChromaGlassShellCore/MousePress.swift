import Foundation

/// The pointer's press on the plate (PLAN 13-native-6b-4b): the part of it that is not a
/// window. Which of AppKit's mouse events are the plate's, and what the helper's finger lane
/// is told of them.
///
/// Why the pointer and not the trackpad's touches. The plan's first thought was to read the
/// trackpad's own `NSTouch`es, as the touch screen's are, and anchor them at the cursor. A
/// trackpad's finger plays the plate only while it is pressed, though, and then it is the
/// mouse's press: AppKit has one pointer, whatever moves it (the trackpad, a mouse, a pen),
/// and each of its events already says where the cursor is, with the acceleration the owner
/// has set. So the press is taken from the event that WebKit is about to be given, and there
/// is nothing to anchor.
///
/// What the lane does with it is what it does with a touch (`src/engine/fingerLane.ts`): the
/// press is held until the page says it is a hand on the plate, so a click on a button over
/// the plate never plays, and then its moves go to the plate without waiting for the page.
public struct MousePress {
    /// The page's own number for the pointer (`MOUSE_HAND`, src/engine/hands.ts), so the
    /// page's down claims this press. The touch screen's fingers count up from 1.
    public static let id = -1

    public enum Event: String { case down, drag, up }

    /// Is a press that began on the plate still down?
    public private(set) var down = false
    public init() {}

    /// The phase to send for an event, or nil to send nothing.
    ///
    ///  - A press belongs to the plate if it began there. With Option down it is the closeup's
    ///    camera, for which the page sends no hand; with fingers on the glass it is macOS's own
    ///    echo of a finger, which the page ignores.
    ///  - Dragged off the plate it says nothing, as the page does (its moves are heard on the
    ///    canvas alone), and carries on if it comes back.
    ///  - Fingers landing on the glass during it take the plate over, so it is cancelled.
    public mutating func phase(_ event: Event, onPlate: Bool, option: Bool, fingers: Bool) -> String? {
        switch event {
        case .down:
            down = onPlate && !option && !fingers
            return down ? "start" : nil
        case .drag:
            guard down else { return nil }
            if fingers { down = false; return "cancel" }
            return onPlate ? "move" : nil
        case .up:
            guard down else { return nil }
            down = false
            return fingers ? "cancel" : "end"
        }
    }
}
