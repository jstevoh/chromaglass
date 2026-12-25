#if canImport(AppKit)
import AppKit
import CGMetalWall
import ChromaGlassShellCore
import QuartzCore

/// The helper's plate, asked once a minute by the soak (PLAN 54r-1n-s2): the page posts
/// `plate-minute` over the bridge and gets what the plate did since it last asked.
///
/// Why the app answers and the page cannot: under the helper the page draws nothing, so
/// `chromaglassDebug().webgpu.frames` stays at 0 for a whole show, and the helper is a
/// process of its own whose frames arrive here, in `DawnPlate`, and nowhere the page can
/// read. `npm run nativesoak -- --show --metal` waits on this answer where the page-plate
/// soak waits on the page's count, takes its stall from `gap`, and fits the helper's
/// memory from `footprintMB`.
///
/// What it says:
///
///     plate:  frames, fed, seconds, gap      the core's `PlateMinute` reading
///             presented, vsyncs, repeats     the laptop's own wall over the same time
///     helper: pid, footprintMB               the helper's process
///
/// The projector's wall is not here. The page already reads it through
/// `metalProjector.stats` (frames presented, the size drawn, the display's refresh and
/// pixels), with a reset of its own, so the soak asks that as the wall check does and this
/// answer stays about the one thing nothing else could say.
///
/// The laptop's wall is read without resetting it. `DawnPlate` reads the same counters for
/// its own report and resets them when a plate begins, so a reset here would take numbers
/// out of that report; this keeps the counts as they stood at the last asking that reset
/// and answers the difference. A count that has gone down was reset by the plate, and is
/// then the whole count.
///
/// The footprint is `ri_phys_footprint`, the figure Activity Monitor shows as Memory and
/// the one `footprint` and `vmmap` sum to. `ps` gives resident size only, which counts a
/// GPU process's mapped IOSurfaces and leaves out what was compressed, and the helper is
/// where the plate's GPU memory lives. Asking the kernel from here costs one call a
/// minute and starts no tool beside a soak that must not be disturbed. A helper that has
/// ended has no footprint, and the answer leaves the number out.
///
/// One meter for the app: there is one plate under the page. A draft plate (the second
/// helper that draws a look before it is taken) never reports here, so its frames are not
/// counted as the show's. `took` comes from the plate's frames queue and the asking from
/// the main thread, hence the lock.
final class PlateMinuteMeter {
    static let shared = PlateMinuteMeter()

    private let lock = NSLock()
    private var minute = PlateMinute()
    private weak var wall: CGMetalWall?
    private var helper: Int32 = 0
    /// The laptop wall's counts at the last asking that reset.
    private var seen: [String: Int] = [:]
    private static let counted = ["presented", "vsyncs", "repeats"]

    /// A plate has begun: its wall (just reset by the plate) and its helper's process.
    func began(wall: CGMetalWall, helper: Int32) {
        lock.lock(); defer { lock.unlock() }
        minute.began(at: CACurrentMediaTime())
        self.wall = wall
        self.helper = helper
        seen = [:]
    }

    /// The plate put a frame up, on a fed wall too when `fed`.
    func took(fed: Bool) {
        lock.lock(); defer { lock.unlock() }
        minute.took(at: CACurrentMediaTime(), fed: fed)
    }

    /// The answer to `plate-minute`. With `reset` the counts begin again from here.
    func report(reset: Bool) -> [String: Any] {
        lock.lock(); defer { lock.unlock() }
        guard helper > 0 else { return ["error": "no helper plate has begun (the page's plate draws, or the helper is not up yet)"] }
        let reading = minute.read(at: CACurrentMediaTime(), reset: reset)
        var plate: [String: Any] = ["frames": reading.frames, "fed": reading.fed, "seconds": reading.seconds, "gap": reading.gap]
        if let wall {
            let state = wall.stateAndReset(false)
            for key in PlateMinuteMeter.counted {
                let now = (state[key] as? NSNumber)?.intValue ?? 0
                let before = seen[key] ?? 0
                plate[key] = now >= before ? now - before : now
                if reset { seen[key] = now }
            }
        }
        var process: [String: Any] = ["pid": Int(helper)]
        if let megabytes = PlateMinuteMeter.footprintMB(of: helper) { process["footprintMB"] = megabytes }
        return ["plate": plate, "helper": process]
    }

    /// The physical footprint of a process in megabytes, or nil when it has ended.
    private static func footprintMB(of pid: Int32) -> Double? {
        var info = rusage_info_v4()
        let said = withUnsafeMutablePointer(to: &info) { pointer in
            pointer.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { proc_pid_rusage(pid, RUSAGE_INFO_V4, $0) }
        }
        guard said == 0 else { return nil }
        return Double(info.ri_phys_footprint) / 1_048_576
    }
}
#endif
