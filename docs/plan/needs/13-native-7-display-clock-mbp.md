# 13-native-7: the Dawn plate's frames on the XDR's 120 Hz clock
Need: mac
Mac: mbp
Item: 13-native-7
Run: `swift build` in mac/, then `npm run dawnplate -- --app --grid 512 --size 1024 --seconds 20` on the XDR, again with `--clock view` (the control); both again at `--grid 768` and `--grid 1024`; once on the Air's 60 Hz screen
Waits: the frame-clock line (95% of gaps whole refreshes, none short, displayHz 120 on the XDR and 60 on the Air) passing on the wall clock, and the `--clock view` control's line passing by failing that grid; fps and paint-to-light (askedToDrawnMs, wall latencyMsMean) for wall against view at each grid, into the PR's numbers (512² was 120 fps, asked-to-drawn 11.7 ms, paint-to-light about 58 ms before)
Added: 2026-12-19

Any build error in `CGMetalWall.mm` (`onRefresh`) or `DawnPlate.swift` is this PR's: neither
builds in the cloud. The cloud check is `npm run dawnplateclock`.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): wall clock ok at 512/768/1024 (100/100/98.5% whole refreshes); the view-clock control FAILs at 768² and 1024² (it reads as clean as the wall when locked). Take again unlocked; Air run owed.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): wall clock at 512²: 118.8 frames a second, 100% whole refreshes, paint-to-light 57 ms; 768²: 24.3 a second (124 ms); 1024²: 8.1 a second (294 ms). The view-clock control told the clocks apart at 512² and 768² but not at 1024²: "FAIL control … 95.4% whole (bar: under 90%)". Air run still owed.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: wall clock at 512² 4.9/s (118.8/s unlocked on 12-22), 100% whole refreshes; the view-clock control 118.8/s at 512²; the control FAILs at 768² and 1024². Owed with the screen on: the 120 Hz rerun.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): 16 ok, 2 FAIL. Wall clock: 100% whole refreshes at 512, 768 and 1024; 512 at 119.0 a second, 768 at 20.9 with paint-to-light 137 ms. The two FAILs are the `--clock view` control at 768 and 1024, which came out 99.0% of 406 and 98.7% of 150 gaps whole (paint-to-light 137.4 and 295.5 ms), where it should fall under 90%: likely because at those grids the frames come so seldom (0.17 and 0.07 a refresh) that any clock lands them on whole refreshes, so the control may not be able to fail there.
