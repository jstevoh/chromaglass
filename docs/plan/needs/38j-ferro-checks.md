# 38j: ferrofluid Beer-Lambert check moves and 9aa solver-leak impact
Need: check
Item: 38j
Waits: ferro-paint / Magnet Garden check expectations after 38j removed the fake optical depth and 0.12 trace floor
Added: 2026-12-25

`38j` replaced the invented ferrofluid optical depth (`1.2 + 12 * t^1.3` through `(0.45, 0.7, 1.0)`) and the `0.12` leak trace subtraction in `src/gpu/wgsl/plate/phaseChem.ts` with Maxwell-Garnett EFH1 Beer-Lambert attenuation through the actual column height in metres (`npm run ferroblack` `7/7`, up from `2/7` on `main`).

Updated 2026-12-26, after the Metal readings with 9aa's sharper carry (`docs/plan/log/2026-12/26-9aa-ferro-carry.md`). The first is a change to a check's input, so it is the owner's call:

1. `scripts/ferrolook.mjs:48` (`8/10`): the optics, not the leak. It pours `FILM` at `a: 0.25` (`95 um`) expecting translucent brown above `darkCentroid`'s 25% threshold; real EFH1 at `95 um` reads `0.7/255`, pulling `darkCentroid` to `(170, 191)` between `POOL` and `FILM` and breaking the glint side check (`NaN°`). Needs `FILM` under `50 um` (e.g. `a: 0.04`, `15 um`) or `darkCentroid` masked to `POOL`.
2. `scripts/fingers.mjs:238,244`: line 3 (the lit gaps between fingers) still fails on Metal, gaps at 13% with the old carry and with the sharper one alike (12% before 9aa). So the haze the carry made is not what darkens them: find what does before any bar is moved.

Done: `scripts/ferrofront.mjs` passes `12/12` with nothing owed (Ferro Paint's dye `0.02` to `0.57`); `npm run ferroblack` is registered (lab49). Read on Metal 2026-12-26 with nothing changed in either check: `scripts/ferrodrop.mjs` `15/15` (was `13/15`) and `scripts/spikes.mjs` `7/7` (was `6/7`, `3.0x` against a `3x` bar, so with nothing to spare).
