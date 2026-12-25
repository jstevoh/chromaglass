import ChromaGlassShellCore
import Darwin
import Foundation
import QuartzCore

/// How the plate finds out that it cannot open or cannot take the window's size, and what it
/// does then (PLAN 13-native-6b-29, 29b, 29h, 27h). Four ways to the same end:
///
/// - the helper says an open failed (`openGaveUp`);
/// - the app itself has no surfaces for the open (`noSurfaces`);
/// - a resize fails as often as the core's `PlateResizes` allows (`resizeFailed`);
/// - the helper says nothing at all for `PlateWatch.limit` seconds (`PlateHelperWatch`), and is
///   ended, so its end takes the road every ended helper takes (`childEnded`).
///
/// Each ends with the page drawing its own plate and a note that says which of them it was.
/// The rules are the core's (PlateWatch.swift, PlateFallback.swift), checked without a Mac.

/// The helper's unanswered asks, watched on a queue of their own.
///
/// Not the main thread's: `send` writes to the helper's pipe from there, and once a stopped
/// helper leaves the pipe full that write waits for it, so the one thread that could notice is
/// the one that is stuck. Ending the helper closes the pipe and frees it.
///
/// The clock is CACurrentMediaTime, which stands still while the Mac sleeps, as the queue's own
/// timer does: a lid closed during an open is not half a minute of silence.
final class PlateHelperWatch {
    private let queue = DispatchQueue(label: "plate.helper.watch", qos: .utility)
    private var watch = PlateWatch()
    private var looking = false
    private var helper: Process?
    private var said: String?

    /// What the helper did not do, once it was ended for it; nil otherwise.
    var silence: String? { queue.sync { said } }

    func watches(_ process: Process) { queue.async { self.helper = process } }

    func asked(_ ask: PlateWatch.Ask) {
        let now = CACurrentMediaTime()
        queue.async {
            self.watch.asked(ask, at: now)
            if !self.looking { self.looking = true; self.look() }
        }
    }

    func answered(_ ask: PlateWatch.Ask) {
        let now = CACurrentMediaTime()
        queue.async { self.watch.answered(ask, at: now) }
    }

    /// One look, and the next one when something is still owed.
    ///
    /// SIGKILL and not `terminate()`: SIGTERM waits for a process to run again before it acts,
    /// and a helper stopped or held inside the driver is the case this is for. The helper keeps
    /// no file open that a quick end could spoil. A helper that has already ended is left to
    /// its own end's story, whatever it owed.
    private func look() {
        switch watch.look(at: CACurrentMediaTime()) {
        case .done:
            looking = false
        case .again(let after):
            queue.asyncAfter(deadline: .now() + after) { [weak self] in self?.look() }
        case .overdue(let ask, let seconds):
            looking = false
            guard let helper, helper.isRunning else { return }
            said = "did not answer \(ask == .open ? "an open" : "a resize") for \(Int(seconds)) s"
            kill(helper.processIdentifier, SIGKILL)
        }
    }
}

extension DawnPlate {
    /// The status the app reads the helper's end by: its own, or PlateFallback.silentStatus for
    /// one that was ended for its silence, whose own would be the signal's and say "crashed".
    func endedAs(_ status: Int32) -> Int32 {
        guard let silence = helperWatch.silence else { return status }
        errors.append("the helper \(silence), so it was ended")
        return PlateFallback.silentStatus
    }

    /// The helper is alive and said it could not finish the page's `open` (13-native-6b-29;
    /// the rule and the report behind it are PlateFallback.openFailed's). Until this the app
    /// took the plate back only from a helper that ended or could not start. An open that
    /// threw left a living helper, a fault the page only logs, and no `ready` ever: the page
    /// had given its engine away and waited on "Starting the graphics" for the rest of the
    /// launch. The helper's fault could not be the trigger (see the rule: the same fault is
    /// said for things that cost nothing), so the helper says the failed open in a word of
    /// its own and that word comes here.
    func openGaveUp(_ why: String) {
        giveUp("the helper could not open the plate: \(why)", refusal: "its helper could not open the plate: \(why)", status: PlateFallback.openFailedStatus)
    }

    /// The app could not make the surfaces the page's open was waiting for, so that open never
    /// reached the helper, and nobody was left to answer it (13-native-6b-29h).
    func noSurfaces(_ size: String) {
        giveUp("no surfaces of \(size) to open the plate on", refusal: "the app could not make surfaces of \(size)", status: PlateFallback.openFailedStatus)
    }

    /// The helper took a resize. The fit is looked at once more, which costs nothing when the
    /// surfaces are the window's size: a later size the app had no surfaces for, while this one
    /// was on its way, was left for this answer (PlateResizes.Next.wait).
    func resizeTaken() {
        guard engineReady else { return }
        if rescues.answered(ok: true, at: CACurrentMediaTime()) == .fine { fitToPlace() }
    }

    /// A resize failed, in the helper or for want of surfaces here (13-native-6b-27h): asked
    /// again after a wait, or given up. One asked of an engine the page has since closed or
    /// replaced is only recorded, since the next open names its own surfaces.
    ///
    /// `sent` is false for an ask the app had no surfaces for: it never went out, so it is
    /// counted as asked here, where it is also answered, and not taken off another's count.
    func resizeFailed(_ why: String, sent: Bool = true) {
        errors.append(why)
        guard options.under, engineOpen, engineReady, !helperEnded, !gaveUp else { return }
        if !sent { rescues.asked() }
        switch rescues.answered(ok: false, at: CACurrentMediaTime()) {
        case .fine, .wait:
            break
        case .again(let after):
            DispatchQueue.main.asyncAfter(deadline: .now() + after) { [weak self] in
                guard let self, self.rescues.stillOwed, !self.gaveUp else { return }
                self.fitToPlace(again: true)
            }
        case .giveUp:
            giveUp("the plate could not take the window's new size", refusal: "the plate could not take the window's new size: \(why)", status: PlateFallback.resizeFailedStatus)
        }
    }

    /// This plate is over with its helper still alive.
    ///
    /// What is done is what `childEnded` does for a helper that ended otherwise than by being
    /// let go, because to the performer it is the same thing, a Metal plate that will not
    /// draw: the reason goes in the results, a Preview's layer is put away, the build is
    /// refused when the Metal plate was the performer's choice or the default (so its next
    /// launch opens on the page's own plate rather than wait on this again), and AppDelegate
    /// is told through `onEnded`, with the status the rule keeps for this, so the same two
    /// closures give the wall's plate back to the page and tell a Preview's. Said once: the
    /// wall's closure retires this plate (which tells the helper to quit and clears
    /// `onEnded`); a Preview's is retired at its next open, and its helper going on to end
    /// before then must not put a second note over the first. The frames are stopped here
    /// because an open that failed after an earlier one (a page that rebuilt its engine,
    /// 6b-13) still has the display asking for frames no engine will draw.
    ///
    /// Only under the page's lines: a measuring run that opens the helper itself hears no
    /// such word, and if one ever did it is recorded and left to its own end, as its faults
    /// are.
    private func giveUp(_ what: String, refusal: String, status: Int32) {
        errors.append(what)
        guard options.page, !helperEnded, !gaveUp else { return }
        gaveUp = true
        stopAsking()
        report()
        if options.draft { under?.show(false) }
        if options.chosen { PlateByMetalChoice.refuse(refusal) }
        let tell = onEnded
        onEnded = nil
        tell?(status)
    }
}
