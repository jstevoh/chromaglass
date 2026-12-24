# 13-native-6b-7a: the Dawn wall's presentation rate in the built app, screen unlocked
Need: mac
Mac: mbp
Item: 13-native-6b-7a
Run: build the debug app (`swift build` in mac/), launch it with `--dawn-plate <out.json> --from-page --seconds 20`, play a look and move a fader on the page (the `?debug` hooks will do)
Waits: the screen awake and unlocked; the wall's presented frames out of drawn, its rate and latency; the Dawn window seen drawing the page's look and following the fader
Added: 2026-12-18

On 2026-12-18 the wall presented 77 of 2237 frames (11.2 Hz, about 46 ms latency) while the
screen was locked; every other 6b-7 count was clean. Take it only with the screen unlocked and the
GPU under 30% before the run.

On 2026-12-19 (main `bde6fb7`) it was skipped: the screen was locked again at every check of the
session. `~/cg-scratch/needs-2026-12-18-mbp/6b7b-run.sh` on that Mac launches whatever Debug binary
is already under `mac/.build` and does not build it, so run `swift build` in `mac/` first.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): 206 frames, 5.1 fps at 7.9 Hz, 238 missed a minute: the lock again, not a reading.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): galaxy with the toolAmount hooks: 178 frames, 4.4 fps at a refresh the report reads as 7.2 Hz, 220 missed a minute, GPU 8.26 ms, 2 errors (the "bead list" binding, 16 of 96 bytes, then an invalid command buffer: 13-native-6b-23). A screenshot at 15 s shows the app in front and the page plate still on "Starting the graphics · 0 s". So the slow pace was not the lock: 13-native-6b-22.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), 18:49 PT, the screen on and unlocked (lock flag absent, last "Display is turned on" 10:41, screencapture shows the desktop, `caffeinate -dimsu` all day): galaxy with the toolAmount hooks (0.2, 0.8, 0.5): 30 frames in 20 s, 0.7 fps, refresh read 3.1 Hz, 28 missed a minute, GPU 5.75 ms, 0 dropped, 0 errors; the wall presented 22, latency 36.9 ms, ExtendedDisplayP3 rgba16float. The screenshot at 15 s still shows "Starting the graphics", so most of the 20 s was the plate starting (slower than the locked run at 12:15, 5.4 fps). The bead-list fix (b655489) is in this tree, so 13-native-6b-22 is not the bead list alone. Take it again with `--seconds` long enough to pass the start, once 6b-22 has its before/after.

Reading 2026-12-24 on the MacBook Pro at `22bf706` (plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`), 09:23 to 09:27 PT, under the job lock, the screen on, the built-in display at 120 Hz, on AC power: with the plate's own window floated in front (the default since this change) a 20 s report read 2366 frames drawn (118.3 a second) on a 120.0 Hz refresh, the wall presenting 1252 of them (62.6 new pictures a second, 1135 repeats, pool full 0); a 40 s report 119.0 a second and a second launch 105.2. With `--plate-behind`, the placement every earlier reading here had, the same build drew 0.9 to 1.2 a second on a refresh of 1.5 to 2.8 Hz, the plate's window `occluded true` in the report's `windows`: the low rates above were the covered window, not a lock or the bead list (13-native-6b-22). The wall presenting about half of what is drawn is 13-native-6b-22b. Still owed here: the wall's latency was not transcribed, and no fader was moved on the page, so the Dawn window following the fader is not seen yet.
