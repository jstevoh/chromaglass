import Foundation

/// The sets of surfaces the app has named to its Dawn helper in an engine's `open` and the
/// helper has not answered for yet (PLAN.md 13-native-6b-27). The app's half (the surfaces
/// themselves, the helper's process) builds only on a Mac; the rule is here, in the core, so
/// `npm run macshell -- --core` holds it to known answers with no window and no GPU, as
/// PlateFallback's is.
///
/// What was wrong. On the owner's Mac a default launch never drew one frame from the Metal
/// plate: its report said 0 frames, surfaces of 1326×684, and the helper's fault "no
/// IOSurface 250 (made without kIOSurfaceIsGlobal?)". The surfaces were made global. A global
/// surface can be found by its id only while somebody holds it, and between the app writing
/// an `open` and the helper looking its ids up the app is the only holder: the helper starts
/// its engine first, which takes seconds. In those seconds the page's canvas box arrived a
/// second time at another size, the app made a new set for it, and putting the new set in the
/// old one's place let go of the very surfaces the open had named. The helper then looked up
/// ids that no longer existed, its open ended in a fault, no `ready` was ever said, and so no
/// frame was ever asked for: the show fell back to the page's own plate.
///
/// Why not send the open again with the new ids. The first open is already in the helper's
/// pipe and would still fault, and a second open is a second engine start, seconds more of a
/// dark plate. Keeping the first set alive until the helper has it costs one set's memory for
/// those seconds and nothing else.
///
/// What this decides.
/// - `name`: a set goes in when an open names it, before the open is written.
/// - `closed`: the page closed its engine; the sets named so far stay, their `ready`s unwanted.
/// - `answered`: the helper said `ready`, so the oldest set goes out. The helper takes its
///   lines in order and finishes each before the next, and an open is answered by at most one
///   `ready`, said after its lookup; so when the k-th `ready` arrives the helper has finished
///   with the k oldest sets, and holds each one it looked up. An open that ends in a fault
///   says no `ready` and leaves one set here until `ended`: held too long, never let go too
///   soon.
/// - `ended`: the helper is gone or the plate is retired, so nothing waits for any set.
///
/// Only an open names a set here, never a resize. With every resize's set kept alive an early
/// resize would succeed where it fails today, and its answer would start frames on the app's
/// newest set while the helper still draws into an older one. The app sends no resize until
/// the open is answered instead (DawnPlate's `placed`), so a resize needs no hold.
///
/// Which `ready` ends that wait (13-native-6b-27d). The plate took the first `ready` it heard
/// for its open's answer. A page that rebuilds its plate while the helper is still starting
/// sends a second open before the first one's `ready`, and that `ready` is the first
/// engine's, which the helper closes next to mount the second. Taken for the second's, it
/// let every new box make a set and send a resize that queued behind the second open, each
/// but the last naming surfaces already gone when the helper reached it. With the second
/// open still kept back for its canvas's box it did more harm: the lines kept for the new
/// engine and its first frames' asking went to the old one, and the new engine's own `ready`
/// then found the wait already over and was passed by. So the wait ends at the `ready` that
/// leaves no open owed (`noneOwed`): the newest open's, since the helper answers in order.
/// It cannot wait for ever on an open that failed: since 13-native-6b-29 a helper that
/// cannot finish an open says so (`opened: null`, PlateFallback) and the app gives the
/// plate back, which ends this hold and the wait with it.
///
/// Which `ready` is passed by (13-native-6b-27f, 27g). A close can be written while the
/// helper is still starting an open. The helper takes its lines in order, so that open's
/// `ready` still comes, and with nothing else owed the plate took it for the answer it
/// waited for: it called itself ready and asked for frames of an engine the helper closed
/// on its very next line. So `closed` marks every set named so far, and `answered` says no
/// for their `ready`s. The sets are still held until then, since the helper looks a set up
/// before it reads the close. A `ready` the plate does not wait for, a closed open's or an
/// older one's, is not passed to the page either (DawnPlate): the page asked for one
/// engine, or none, and should hear `ready` once or not at all.
public struct NamedSets<Surfaces> {
    /// Oldest first: the order the opens were written in, which is the order the helper
    /// answers them in.
    public private(set) var held: [Surfaces] = []
    /// How many of the oldest sets are of opens the page has closed since naming them.
    private var shut = 0
    public init() {}
    public var count: Int { held.count }
    public mutating func name(_ set: Surfaces) { held.append(set) }
    /// Counts one `ready`: false when it is a closed open's.
    public mutating func answered() -> Bool {
        if !held.isEmpty { held.removeFirst() }
        guard shut > 0 else { return true }
        shut -= 1
        return false
    }
    public mutating func closed() { shut = held.count }
    public mutating func ended() { held.removeAll(); shut = 0 }
    /// Asked after a `ready` is counted (`answered`): true when the helper owes no open an
    /// answer, neither one named here nor one the plate still keeps back for its canvas's
    /// box (`kept`), which it has not written yet and so cannot be in this list.
    public func noneOwed(kept: Bool) -> Bool { held.isEmpty && !kept }
}
