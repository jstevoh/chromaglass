# 38j: ferrofluid Beer-Lambert check moves and 9aa solver-leak impact
Need: check
Item: 38j
Waits: ferro-paint / Magnet Garden check expectations after 38j removed the fake optical depth and 0.12 trace floor
Added: 2026-12-25

`38j` replaced the invented ferrofluid optical depth (`1.2 + 12 * t^1.3` through `(0.45, 0.7, 1.0)`) and the `0.12` leak trace subtraction in `src/gpu/wgsl/plate/phaseChem.ts` with Maxwell-Garnett EFH1 Beer-Lambert attenuation through the actual column height in metres (`npm run ferroblack` `7/7`, up from `2/7` on `main`).

Updated 2026-12-25, when 9aa's haze shipped (`docs/plan/log/2026-12/25-9aa-ferro-haze.md`). What is left is a change to a check's input or bar, so each is the owner's call:

1. `scripts/ferrolook.mjs:48` (`8/10`): the optics, not the leak. It pours `FILM` at `a: 0.25` (`95 um`) expecting translucent brown above `darkCentroid`'s 25% threshold; real EFH1 at `95 um` reads `0.7/255`, pulling `darkCentroid` to `(170, 191)` between `POOL` and `FILM` and breaking the glint side check (`NaN°`). Needs `FILM` under `50 um` (e.g. `a: 0.04`, `15 um`) or `darkCentroid` masked to `POOL`.
2. `scripts/ferrodrop.mjs:402` (`13/15`): treats `p < 0.3` (up to `115 um`) as lit clear water (`94.9%` vs `> 95%`); under EFH1 optics `p = 0.13–0.30` (`50–115 um`) is opaque black. Move the water mask below `50 um` (`p < 0.13`), and remove pre-existing passing `29a-11` from `--owed` in `scripts/checks.json`. Read it again first: the plate no longer draws the edge's own ramp as liquid.
3. `scripts/fingers.mjs:238,244`: read line 3 (the lit gaps, 12% on main) again on Metal now the haze is gone, `FINGERS_ONLY=rings npm run fingers`. No bar needs to move until that reading is in.
4. `scripts/spikes.mjs:478` (`6/7`): `10` of `12` domes lit vs `3.5` at their feet (`2.86x` vs `3x` bar). Read again on Metal for the same reason.

Done: `scripts/ferrofront.mjs` passes `12/12` with nothing owed (Ferro Paint's dye `0.02` to `0.57`); `npm run ferroblack` is registered (lab49).
