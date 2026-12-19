# 51a-5: check line owed for lamp filament thermal lag

Need: check
Item: 51a-5
Waits: check line owed: lamp, a variac step glows down over 0.1–0.3 s
Added: 2026-12-19

`51a-5` adds thermal lag (`walkLamps`, `LAMP_RISE_SECONDS = 0.12`, `LAMP_FALL_SECONDS = 0.10`, `StageClocks.lamps`) so variac steps warm and glow down over 0.1–0.3 s instead of cutting instantaneously, wired through `FrameView.lamps` and `PlateView.lamps` into `projectorGains`.

Scratch 60 Hz measurement on this branch:
- `100% -> 0` fall to 10% light: `0.2333 s` (cooling down the blackbody curve: `3135 K -> 2500 K` by `0.200 s`)
- `0 -> 100%` rise to 90% light: `0.2833 s` (slower than fall)
- `100 -> 160 V` rise to 90% of step: `0.2833 s` (`0.2333 s` to 90% of 160 V flux; slower than fall)
- `160 -> 100 V` fall to 10% of step: `0.2000 s` (faster cooling from hot overdrive via `T^4`)
- Rest max diff across `[0, 0.4, 0.6, 1, 4/3]`: `0`
