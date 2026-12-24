# 13-native-6b-11 + 6b-13: the Dawn helper opens again and survives a lost device, on Metal with IOSurfaces
Need: mac
Mac: mbp
Item: 13-native-6b-13, 13-native-6b-11
Run: `npm run enginehelper` (its last two lines: "a second open after a close…" and "a device lost mid-run…"); then build the debug app (`swift build` in mac/), launch it with `--dawn-plate <out.json> --from-page --seconds 30`, reload the page once mid-run
Waits: both enginehelper lines ok on Metal with frames drawn after each; the Swift build clean; after the reload the report's `reopens` 1, `closes` 0 or 1, `faults` 0, the Dawn window drawing the page's look again; `kept` counted, no stale frame pushed
Added: 2026-12-19

The cloud ran both cases on llvmpipe with the helper's own textures. On the Mac the helper imports
the app's IOSurfaces (`importIOSurface`), so the reimport after a lost device is only proved there.
The Swift edits (DawnPlate.swift: forward a second open re-targeted, forward close, hold ticks until
`ready`, count `kept`) were written in the cloud and not built.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): enginehelper 31 ok, 2 FAIL (13-native-6b-11a); second open ok (8 frames in 0.3 s), lost-device recovery ok (8 frames in 1.3 s), app run 0 errors. Reload owed.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `npm run enginehelper`: "a second open after a close" ok (0.3 s), "a device lost mid-run comes back" ok (1.3 s); one FAIL, the control: "FAIL control (Lamp Warmth set to its own value, a desk patch, a clock ping): the frame matches the bare run's, no block more than 0.99 levels apart (bar ≤ 0.5; every pixel the same: no), desk taken, clock answered". The debug app paced at 4.7 fps (13-native-6b-22). The mid-run reload is still owed.

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): enginehelper 14/14 ok; `swift build` exit 0; the debug app with `--dawn-plate --from-page`, the page reloaded once mid-run (WebContent `kill -9`): reopens 1, closes 0, drops 0, errors 0, gpuErrors 0; 38093 frames at 57.6 fps. The reload line is read on the Air.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91`, screen on (plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): not readable this way: a reload made from inside `--check-eval` makes WebKit end the eval ("Completion handler … no longer reachable"), the app takes that as the result and exits 1 at about 13 s, before any reopen shows (13-native-6b-26).
