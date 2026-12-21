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
