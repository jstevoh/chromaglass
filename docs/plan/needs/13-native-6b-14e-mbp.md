# 13-native-6b-14e, 6c-8, 6b-14b: kill the Metal helpers mid-set, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-14e
Run: `swift build` in mac/ and `npm run macshell` (its core lines need only Swift), then under maclock launch the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`) with the Metal plate playing, open the Design desk's Preview, and `kill -9` the Preview's helper (the second `node` with the Dawn helper's script), wait ten seconds, leave and reopen the Preview; then `kill -9` the wall's helper; in a second launch drag the window between the built-in screen (2x) and an external one at 1x, and back, with the host log open
Waits: the build compiles `PlateUnderPage.swift`, `DawnPlate.swift`, `AppDelegate.swift` and `ShowWindow.swift`; the Preview's kill puts up "The Preview's plate stopped…" and the wall keeps playing, and the reopened Preview draws on a new helper (two Dawn `node` processes again); the wall's kill brings the plate back on the page within a few seconds with "The Metal plate stopped…" on top, the host log says "the page takes the plate back: 3 of N scripts out", the hands, the Preview and the menus work on the page's own engine, and show.json gains `"refusedBy"` for that build; each drag leaves the helper's `resized` line with the dpr of the screen it landed on (1 then 2) and the plate sharp on both
Added: 2026-12-20

The cloud ran the rules (`cgshell-probe platefallback`, 8 lines in `npm run macshell -- --core`)
and read the app's half from its source; it cannot compile AppKit or kill a helper under a live
page. If the projector is open during the wall's kill, note whether its window follows the
reload (13-native-6b-14k).

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): wall helper `kill -9` at 20 s: "the helper ended (9) after 97 frames", reopens 0, no frames after. Preview-helper kill and the 2x/1x drag owed.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): wall helper `kill -9` at 20 s: "the helper ended (9) after 85 frames", 1.7 fps, refresh 76.4 Hz, 4487 missed a minute, GPU 2.61 ms. Preview-helper kill and the 2x/1x drag still owed.

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): the wall take-back was ok, but only because the bytesPerRow abort (13-native-6b-25) ended the helper first; with the Metal plate off after it the Preview opened no second helper, so the Preview kill is not readable until 6b-25 is fixed. The 2x/1x drag was skipped (the screens were mirrored).

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): the helper ended (9) after 40 frames, as the kill means it to (0.8 fps, refresh 42.5, 1 error, that one). The app was still up at 110 s and was stopped by the run's watchdog, so the Preview's reopen and the wall's playing on were not read from the report.
