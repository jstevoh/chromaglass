# 13-native-1h-2b, 2j, 4 and 9: the laptop's plate and the wall's numbers, read with a 4K projector
Need: mac
Mac: mbp
Item: 13-native-1h-2b
Run: a build from main with this change, a 3840 x 2160 60 Hz projector plugged in, its wall fed by the Metal plate (`CHROMAGLASS_WALL=1` in the command where a check's launch keeps off the projector). Same sitting as `13-native-1h-2n-mbp.md`. (1) With the wall up, read the laptop plate's layer stats: `scaler`, and look at a look with thin bright threads (or film the laptop) beside the wall. (2) Count the plate's surfaces with the wall up and after it closes. (3) Read the wall's `hz` and `refreshRate`, then carry the projector window to the laptop's screen and back, and change the projector's mode in Displays to 30 Hz and back. (4) Record a 20 second take with the wall fed, and read `busyWaits` and `skipped` over it and the take's nominal frame rate (`ffprobe`).
Waits: (1) `averaged` with the wall up and `one-to-one` without it; thin threads on the laptop do not blink where the wall's do not; the laptop's GPU time does not rise by more than a millisecond a frame. (2) 6 with the wall, 5 without. (3) `hz` follows each time within a second, and `skipped` stays near 0 at 30 Hz where it used to count every refresh. (4) `busyWaits` 0, the take at about 60 frames a second and stamped so, where it was stamped 120.
Added: 2026-12-25
