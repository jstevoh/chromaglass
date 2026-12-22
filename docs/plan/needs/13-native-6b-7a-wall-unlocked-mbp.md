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
