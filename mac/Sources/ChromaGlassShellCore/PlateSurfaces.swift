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
public struct NamedSets<Surfaces> {
    /// Oldest first: the order the opens were written in, which is the order the helper
    /// answers them in.
    public private(set) var held: [Surfaces] = []
    public init() {}
    public var count: Int { held.count }
    public mutating func name(_ set: Surfaces) { held.append(set) }
    public mutating func answered() { if !held.isEmpty { held.removeFirst() } }
    public mutating func ended() { held.removeAll() }
}
