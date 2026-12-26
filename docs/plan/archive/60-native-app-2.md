# Archive: 60. The native Mac app: one home for tier N (continued)

The closed items of [`docs/plan/60-native-app-2.md`](../60-native-app-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## One engine, two hosts: Dawn, the surfaces and the helper

- **13-native-6b-29** — **Shipped** 2026-12-24, #2111 (`docs/plan/log/2026-12/24-13-native-6b-29-failed-open.md`). (S, Claude, shipped here) a helper that says it could not open the plate
  gives the plate back to the page, as a helper that ended does.

- **13-native-6b-25** — **Shipped** 2026-12-24, #2103 (`docs/plan/log/2026-12/24-plate-surfaces-held.md`). (S, open): on the Air a 1326 px wide canvas made the helper abort with
  "IOSurface bytesPerRow (5304) must be aligned to 16 bytes": `DawnPlate.swift`'s `makeSurfaces`
  passes width times 4 as the row, and 1326 x 4 is not a multiple of 16. Round the row up with
  `IOSurfaceAlignProperty(kIOSurfaceBytesPerRow, …)` and read the row back from the surface; a
  canvas whose width is not a multiple of 4 is a normal window size, so any user can hit it. The
  take-back after the abort was clean, so the page kept drawing.
  - 2026-12-24, #2103: shipped here: the row is asked of the system and reported as `surfaceRow`.   Read with it: in half float, the MacBook Pro's own screen, 1326 × 8 = 10608 is already a multiple   of 16, so there only an odd width asks for a bad row; in 8 bit (`--sdr`, or a screen without   extended range, as on the Air) any width that is not a multiple of 4 did. That is why the   MacBook Pro at 1326 px showed 13-native-6b-27's fault and not this abort. The reading with   `--sdr` is above, under What the Mac showed.

- **13-native-6b-27** — **Shipped** 2026-12-24, #2103 (`docs/plan/log/2026-12/24-plate-surfaces-held.md`). (S, Claude, shipped here) the Metal plate under the page never opened on the
  MacBook Pro: the app let go of the surfaces it had just named to the helper when a second canvas
  box of another size arrived before the helper had looked them up ("importIOSurface: no IOSurface
  250", 0 frames). The app now waits for `ready` before it makes a new set, and holds the set an
  open names until that open is answered.
