import Foundation

/// Whether this launch may draw on a screen that is not the laptop's own (PLAN 13-native-1i).
///
/// The app puts its projector window on the first outside screen it finds, with no click,
/// which is what a show wants. A check, a film or a soak is a launch too, and on 2026-12-24
/// that was found out the hard way: with a projector plugged into the laptop that runs
/// them, every one of them drew on the wall. A film of one look flickered there while the
/// owner watched it and took it for the show, and a flicker the size of a wall, in front of
/// somebody who did not ask for it, is a hazard and not a nuisance.
///
/// So the app decides, not the scripts. Anything launched the way only a check launches it
/// (`--check-eval`, `--dawn-plate`) keeps off outside screens by itself, which covers the
/// throwaway scripts that live on a laptop and nobody will remember to edit. A trial that
/// is about the wall says so: `CHROMAGLASS_WALL=1`. A launch with neither flag that is still
/// a check (the packed app, tried in its sandbox) says `CHROMAGLASS_WALL=0`. A show, opened
/// from the Dock, has no flag and no variable, and nothing changes for it.
///
/// **What this cannot do.** While macOS mirrors the laptop to the projector there is no
/// outside screen to keep off: AppKit lists one screen, the laptop's, and the projector
/// repeats every pixel of it, this app's or any other's. A check that keeps to the laptop is
/// then on the wall all the same (PLAN 13-native-1k). Ending the mirror unasked would change
/// a display somebody set, from a test, so such a launch says it in its log (`copied`) and the
/// way out is a person's: Stop Mirroring in the Projector menu, or System Settings, Displays.
/// A build from before 2026-12-25 has none of this rule and draws on the wall as it likes.
public enum WallPermit {
    public static func allowed(environment: [String: String], arguments: [String]) -> Bool {
        switch environment["CHROMAGLASS_WALL"] {
        case "1": return true
        case "0": return false
        default: return !arguments.contains("--check-eval") && !arguments.contains("--dawn-plate")
        }
    }

    /// The displays with the outside ones marked off limits, for a launch that may not use
    /// them. Marked and not dropped: the first display is the main one, every coordinate is
    /// turned over by its height (`Screens.mainHeight`), and the main one can be the projector.
    ///
    /// With no built-in panel in the list nothing is marked. A Mac with only an outside
    /// monitor, or GitHub's with its virtual one, has nowhere else to draw.
    public static func mark(_ displays: [Screens.Display], allowed: Bool) -> [Screens.Display] {
        guard !allowed, displays.contains(where: { $0.builtIn }) else { return displays }
        return displays.map { d in
            var d = d
            d.off = !d.builtIn
            return d
        }
    }

    /// What a launch that may not use the wall says when it is on one anyway, because macOS
    /// is copying the laptop's panel to it. Nil with nothing mirrored, and for a launch that may.
    ///
    /// The panel has to be in the mirror, on either side of it. Two outside screens copying
    /// each other leave it free, and such a launch keeps to it (`mark`), so there is nothing
    /// to warn of. With no panel listed the launch is on an outside screen whatever is copied.
    public static func copied(_ attached: [WallScreens.Attached], allowed: Bool) -> String? {
        guard !allowed, !WallScreens.mirrored(attached).isEmpty else { return nil }
        if let panel = attached.first(where: { $0.builtIn }), panel.mirrors == nil, !attached.contains(where: { $0.mirrors == panel.id }) { return nil }
        return "macOS is mirroring the displays, so this check is on the projector too and cannot keep off it: Stop Mirroring in the Projector menu ends that"
    }
}
