#if canImport(AppKit)
import AppKit
import QuartzCore

// What a run of the plate drawn by Dawn reads about itself beyond its frames (PLAN
// 13-native-6b-22, 13-native-6b-14l): how far its start came, how the wall's refreshes arrived,
// and which of the app's windows the screen was showing. `DawnPlate` holds one `PlateLaunch` and
// one `RefreshArrivals`, and writes all three readings into its report and its waiting report.
//
// They sit in this file, beside DawnPlate.swift, and not in it because that file is at the
// repository's limit for one file (100 KB, `npm run sizes`): on 2026-12-24 main's own additions
// had brought it to 96,831 bytes, and with these readings written inside it, it was 105,808.
// They are free types that are handed what they read (a time, the plate's window, whether the
// helper ended), the way `PackedPlateHelper` is one, so nothing private to `DawnPlate` had to be
// opened for them. What stays in DawnPlate.swift is where each is touched: `stage`, the link's
// callback, `reportWaiting` and `report`.

/// How far a run's start has come, in seconds since `start()`, by the first time each stage
/// was reached (13-native-6b-14l): `helper` (the process is running), `pageOpen` and
/// `pageRect` (the page's open and its canvas box came through the door), `engineOpen` (the
/// open went on to the helper), `ready` or `fault` (the engine's answer) and `begun` (the
/// frames started). Touched on the main thread only, as every caller of `DawnPlate.stage` is.
/// A page run reported nothing at all until its engine said `ready`, so a run that stuck
/// before it left no word of where: on the MacBook Pro the run under the page wrote no file,
/// and the cause (the helper could not import the box's surfaces) was read from another run's
/// leftovers. `DawnPlate.reportWaiting` writes these while the wait lasts, and the report
/// keeps them.
struct PlateLaunch {
    private(set) var stages: [String: Double] = [:]
    private var launchedAt = CACurrentMediaTime()

    /// `start()` calls this, so the seconds count from the start and not from when the plate
    /// was made, which can be a while before.
    mutating func started() { launchedAt = CACurrentMediaTime() }

    /// Seconds since the start.
    var seconds: Double { CACurrentMediaTime() - launchedAt }

    /// A stage was reached: the first time is the one kept, to the millisecond.
    mutating func reach(_ name: String) {
        if stages[name] == nil { stages[name] = (seconds * 1000).rounded() / 1000 }
    }

    /// What a page run that has not begun is waiting for, in words, from the stages it has
    /// reached. The order is the order a start goes in: the helper runs, the page sends its
    /// open, under the page (`under`) it then sends its canvas box, the open goes on to the
    /// helper with surfaces of that box, and the helper's engine answers `ready`.
    func waitingFor(helperEnded: Bool, under: Bool) -> String {
        if helperEnded { return "nothing: the helper ended" }
        if stages["fault"] != nil { return "nothing: the helper's engine faulted (see errors)" }
        if stages["pageOpen"] == nil { return "the page's open" }
        if under, stages["pageRect"] == nil { return "the page's canvas box (rect)" }
        if stages["engineOpen"] == nil { return "the open sent on to the helper" }
        return "the engine's ready"
    }
}

/// When the wall's refreshes arrived, as counts (13-native-6b-22): the gaps between one
/// callback of its display link and the next, sorted into four widths (under 12 ms, which only
/// a 120 Hz screen's pace fits; 12 to 25 ms, a 60 Hz screen's; 25 to 50 ms; over 50 ms), the
/// seconds the over-50s took between them, and the longest gap. `refreshHz` is only callbacks
/// over seconds, so a link that ticks evenly at 7 Hz and one that runs at the screen's pace in
/// short bursts between long stalls read the same there, and they have different causes: the
/// first is a link the system slowed, the second a link held up by its own presents (it has no
/// drawable to offer until one that was presented comes back). `DawnPlate` touches its one on
/// `frames` only.
struct RefreshArrivals {
    private var last = 0.0
    private var widths = [0, 0, 0, 0]
    private var stallSeconds = 0.0
    private var longest = 0.0

    /// One refresh of the wall's link arrived at `now`, a time read on the link's own thread:
    /// its gap from the one before goes into the counts.
    mutating func arrived(at now: Double) {
        if last > 0 {
            let gap = now - last
            widths[gap < 0.012 ? 0 : gap < 0.025 ? 1 : gap <= 0.05 ? 2 : 3] += 1
            if gap > 0.05 { stallSeconds += gap }
            longest = max(longest, gap)
        }
        last = now
    }

    /// The counts as a report carries them, under `refreshArrivals`.
    var report: [String: Any] {
        ["gaps": widths.reduce(0, +), "under12ms": widths[0], "from12to25ms": widths[1],
         "from25to50ms": widths[2], "over50ms": widths[3],
         "over50msSeconds": (stallSeconds * 1000).rounded() / 1000, "longestMs": (longest * 1000).rounded()]
    }
}

enum PlateWindows {
    /// The app's windows as the screen has them now (main thread): which is the plate's own
    /// (`plate`; nil under the page, where the show's window holds the layer), where each
    /// sits, its level, and whether the system counts any of it as visible. A plate drawn into
    /// a window that another covers whole is presented at whatever pace the system gives a
    /// window nobody can see (13-native-6b-22), so a report says which it was.
    static func now(plate: NSWindow?) -> [[String: Any]] {
        NSApp.windows.map { w -> [String: Any] in
            let f = w.frame
            let frame: [Double] = [f.origin.x, f.origin.y, f.width, f.height].map { Double($0).rounded() }
            return [
                "title": w.title, "frame": frame, "level": w.level.rawValue, "visible": w.isVisible,
                "occluded": !w.occlusionState.contains(.visible), "key": w.isKeyWindow, "plate": w === plate,
            ]
        }
    }
}
#endif
