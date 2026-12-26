import Foundation

/// Which of the helper's surfaces the next frame may be drawn into when the same frame is
/// shown on more than one wall (PLAN 13-native-1h).
///
/// What was wrong: with the plate drawn by the Metal helper the page makes no GPU ask and
/// its present step never runs, so nothing painted a projector wall. Both walls the app
/// had (the web-view wall and the Metal wall) were fed by that present step, and the dry
/// run on the show Mac (2026-12-24) read both of them black under the helper's plate. The
/// answer is to hand the helper's own surfaces to the projector's wall as well as to the
/// plate under the page: no copy, no trip through the processor, and no 1920 x 1080 cap,
/// since the cap was there only for the cost of reading the page's canvas back.
///
/// What that asks of the rotation: a surface the helper draws into must not be one a wall
/// still has to show. With one wall the plate asked its wall which frames it still held
/// and skipped the surfaces that carried them. With two walls a surface is free only when
/// NEITHER wall holds the frame it last carried: a projector running at 30 or 60 Hz keeps
/// its newest frame for several of the laptop's 120 Hz refreshes, and drawing into that
/// surface meanwhile would tear the picture on the projector and nowhere else, which is
/// the kind of fault nobody sees until the room is full.
///
/// Kept here, with no window and no GPU, so `npm run macshell -- --core` asks it known
/// answers through `cgshell-probe platewalls`; `DawnPlate` asks this same function for
/// one wall and for two, so the rule checked is the rule that runs.
public enum PlateWalls {
    /// The surface to draw the next frame into, or nil when none is free.
    ///
    /// `carried[w][i]` is wall `w`'s number for the frame surface `i` last carried to it
    /// (0: it has carried none yet); `busy[w]` is the set of numbers wall `w` still holds
    /// (queued, or on the GPU); `taken` is the surfaces spoken for elsewhere (asked of the
    /// helper already, held by a recording or a stream).
    ///
    /// The order is the first wall's: the surface that has waited longest since the plate
    /// under the page showed it goes first, a surface never shown before any shown one,
    /// and equal numbers by index (Swift's sort is not stable, and two unshown surfaces
    /// tie at 0, so without the index the answer could differ between two runs).
    public static func free(carried: [[UInt32]], busy: [Set<UInt32>], taken: Set<Int>) -> Int? {
        guard let first = carried.first else { return nil }
        let order = first.indices.sorted { (first[$0], $0) < (first[$1], $1) }
        return order.first { i in
            !taken.contains(i) && carried.indices.allSatisfy { w in
                let n = i < carried[w].count ? carried[w][i] : 0
                return n == 0 || !(w < busy.count ? busy[w] : []).contains(n)
            }
        }
    }

    /// How many surfaces the helper draws into in turn, for `inFlight` frames asked at once
    /// and `walls` showing them. Each frame asked is drawing into one. The laptop's glass
    /// has one, and one more is on its way there: those are the three that `inFlight + 3`
    /// used to be, with one wall. A fed wall holds up to three of its own since two frames
    /// wait on it (13-native-1h-2n: two waiting and one on the GPU). The laptop's is the
    /// newest of those three, since a frame goes to both walls at once and the laptop
    /// refreshes at least as often. So with a frame in flight four are spoken for, a take
    /// still copying one makes five, and of five none is left: a refresh with no new frame
    /// on the wall (13-native-1h-4). So each wall brings one surface. At 3840x2160 in
    /// half-float that is 66 MB, held only while the wall is up. Not one more again, for a
    /// laptop a frame behind on a surface of its own: that is a stall already on the glass.
    public static func pool(inFlight: Int, walls: Int) -> Int {
        inFlight + 2 + max(1, walls)
    }

    /// A sixteen-bit float's value, by hand. The projector's check reads what a wall fed by
    /// a half-float plate last drew (`MetalProjector.look`), and `Float16` is not there to
    /// read it with on an Intel Mac. Known answers in `npm run macshell` (plate walls: half).
    public static func half(_ bits: UInt16) -> Float {
        let exponent = Int((bits >> 10) & 0x1f), fraction = Float(bits & 0x3ff) / 1024
        let value: Float
        switch exponent {
        case 0: value = scalbnf(fraction, -14)
        case 31: value = fraction == 0 ? .infinity : .nan
        default: value = scalbnf(1 + fraction, Int32(exponent - 15))
        }
        return bits & 0x8000 != 0 ? -value : value
    }
}
