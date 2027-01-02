# 13-native-9e: the plate helper's crash repair in the live Mac build, and what the Mac read of it

Ships: 13-native-9e, 13-native-9e-4

**The repair is in the build people have.** Native 1.3.4038 went live on 2027-01-01 at 9:01 PM Pacific
from `58ea5c29` (the Electron copy and Stable from the same commit at 9:15 PM). Its `dawn.node` has the
build UUID `6C068DD2…`, the repaired one. How that build was checked: packing 38 of 38, Gatekeeper,
signature, notarization and staple, the update feed naming it, the zip's checksum against the feed. It
was not held as a draft, and neither the sweep nor `Main checks` ran on that commit.

**13-native-9e's two owed readings**, both on the MacBook Pro on 2026-12-26. (1) `dawnmaps --only-built`
on the unrepaired `dawn.node` of 1.3.3739 exits 1: five of five destroy runs and five of five unmap
runs die, the control and let-go arms none. (2) `helperlives`, 24 launches of 75 seconds: the repaired
build lived all 24 (218,213 frames), the unrepaired died in 8 of 24, all exit 11. 24 lucky lives at
that rate come up about once in 17,000. The needs file is deleted.

**The same count at the live build's commit** (2027-01-02, 3:25 to 4:30 AM Pacific): the repaired build
lived 24 of 24 again (226,522 frames, 125.8 fps). The unrepaired one lived 24 of 24 too, so this night
proves nothing of the repair: behind a trace, it let go of no buffer with its map waiting in about
24,000 reads a launch. What it met on 12-26 it did not meet here. The proof stays (1) and (2).

**13-native-9e-5 on the Mac.** `npm run mapsheld` at `7f3960ba` passes on the published Dawn (280 maps)
and on the live app's (375), 0 let go of mid-map in both, the trace catching 8 of 8 on purpose. But the
commit before it passes as well: six runs, three on each Dawn, 0 let go in 2,236 maps and every helper
alive. The old line was in the bundle. So on that Mac, at a grid move every sixteen frames, the check
cannot tell the repair from its absence; the cloud's 14 to 0 is what shows it. Likely why, read from the
code and not run: the old line asks for a read only once a solver has had one back, and sixteen frames
may be too few there. `npm run mapsheld -- --every 64` now spaces the moves out, and the reading with it
is what `docs/plan/needs/13-native-9e-5-mbp.md` asks for.

**13-native-9e-4 is no fault.** The app makes half-float surfaces only when it is opened with
`--from-page` (`DawnPlate.swift`), so a take asked for without it is H.264 bt709 by design; the take
with it is HEVC Main10 HLG. The needs file that expected otherwise is put right.

**Two releases whose log was owed.** Native 1.3.3896, from `6ca8d102`, live 2026-12-26 at 7:01 PM
Pacific, took the ferrofluid repair (#2379, #2413), this repair (#2372), sign-in in one tab (#2329,
#2374) and the remote over a cable (#2364). Ferro Paint's film went from 98.1% near black to 48.3%,
Magnet Garden's from 89.7% to 34.1%. Native 1.3.3939, from `b48228e8`, live 2026-12-27 at 11:42 AM
Pacific with Stable at 11:46 AM, took the mark and watermark on the Metal plate (#2427), a poured
picture level on a turned dish (#2434) and the update address that stays public (#2446). Its full sweep
showed one new fault, a Macro dial behind a button, since repaired by #2504. On Metal a picture poured
with the dish at 0, 60, 150 and -59 degrees stood -2, 0, -3.5 and -2 degrees off level (37x-12e-i; 58.5
before). The mark was read at `8709370a`: it pours mid-dish in its own colours, Logo keep holds it and
lets it go, the rods take it 0.05 s after a Go, and the watermark stands upright and sharp.

## Found

- **13-native-9e-9** (S, Mac, open) `mapsheld` passes on the show Mac with the old line in and with it
  out, so the Mac shard's run guards nothing there. If `--every 64` shows the old line on Metal, make
  that the Mac's spacing.
- **37x-12e-q** (S, open) a picture poured on a turned dish has saw-toothed edges, at all three turned
  angles on Metal and at none level. `pourPictureCpu` (`src/lib/videoFlow.ts`) takes one source pixel a
  cell, which is likely the cause; averaging the cell's footprint would settle it.
- **37x-12e-r** (S, open) `npm run enginehelper -- --reveal-only` failed its control once on Metal, 0.65
  against 0.5, then passed twice. Nobody has looked at why the control moves.

## Notes

- **13-native-9e-3**: reported to Dawn on the owner's word, 2027-01-01. The promise fault was already
  theirs, with our reproducer now on it: https://issues.chromium.org/issues/558183996#comment2. The
  instance fault is 560257092 and 586849341. `mac/dawn/apply.mjs` stays until a published `webgpu`
  package carries a repair.
- **13-native-9e-5**: that this call is what killed the launches of 12-26 is still not shown.
