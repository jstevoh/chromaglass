# 13-train-1: native Mac app 1.3.3397, held, opened on the MacBook Pro, then made live

Ships: none

**13-train-1.** The owner asked for the new Mac app to go out ahead of the Tuesday train. Native
1.3.3397, built from `e4657ef` (`desktop.yml`, `native_release` with `hold_feed`), waited as a
draft while it was checked, then went live by `promote=1.3.3397` on 2026-12-24 at 9:12 PM Pacific. It replaces
1.3.3029 of 2026-12-21. It is the first native release whose plate feeds the projector at the
projector's own size (13-native-1h, 13-native-1h-2).

What was read before the promote:

- Packing: 37 lines ok, 0 FAIL, the packed helper drawing a look on a runner's GPU among them.
- On the MacBook Pro: file sizes, appcast, code signature, Gatekeeper and the stapled notarization
  all pass.
- Opened there for 90 seconds, signed in by the owner, with a 3840x2160 projector plugged in. The
  wall was lit and moving in both captures and its detail was the projector's own: under 1% of its
  2x2 pixel blocks were flat, against 46.6% on the older build a soak was playing before it.
- No crash report, no error line in its log, and a clean quit.

What was not read: the 90 second processor and memory measure never ran (the app was quit first),
and the three hour show soak is running on a later commit, `ebcfea6`, not on this one. This build
is older than PR 2087, so Lava Lamp still grows the page's memory (54r-1n) until the next native
release. The way back is `promote=1.3.3029`, which stops more Macs taking this build and does not
undo a Mac that has.

Read after the promote, from outside with no sign-in: the release is public, `native-feed`'s
`appcast.xml` names 1.3.3397 and its zip, and the zip (136,288,521 bytes) and the dmg (143,702,698
bytes) download whole with the checksums GitHub holds. The dmg on `native-feed` is the same file.
No installed copy has been watched taking the update (13-native-4e).

## Found
- **13-train-9** (S, open): the smoke run on a held native build cannot get past the sign-in screen,
  so the plate and the wall are read only while the owner is at the Mac. 1.3.3392 opened and quit
  cleanly and its picture was never seen. The packing check already draws a look through the packed
  helper; what is missing is the packed app's own window, on a real Mac, with a check-only way past
  sign-in that no shipped copy can use.

## Notes
- **13-native-1h-13**: the owner saw the laptop's own plate lit and moving in 1.3.3397 beside a lit
  wall, while two captures of the same run showed the opening splash (12 seconds in) and then a black
  box. So a black plate box in a capture of this Mac with the wall up is not evidence of a dark
  plate. How long the splash stands over the plate was not timed, so the item stays open for that.
- **13-train-2**: the hand-run steps this script should hold are the five lines above, in that order.
