# 38j: ferrofluid Beer-Lambert check moves and 9aa solver-leak impact
Need: check
Item: 38j
Waits: ferro-paint / Magnet Garden check expectations after 38j removed the fake optical depth and 0.12 trace floor
Added: 2026-12-25

`38j` replaced the invented ferrofluid optical depth (`1.2 + 12 * t^1.3` through `(0.45, 0.7, 1.0)`) and the `0.12` leak trace subtraction in `src/gpu/wgsl/plate/phaseChem.ts` with Maxwell-Garnett EFH1 Beer-Lambert attenuation through the actual column height in metres (`npm run ferroblack` `7/7`, up from `2/7` on `main`).

Four existing checks now fail for reasons tied to real EFH1 optics (`> 50 um` is opaque black) and the unfixed `9aa` solver leak (`phase` `0.12–0.50` = `46–191 um`):

1. `scripts/ferrolook.mjs:48` (`8/10`): pours `FILM` at `a: 0.25` (`95 um`) expecting translucent brown above `darkCentroid`'s 25% threshold; real EFH1 at `95 um` reads `0.7/255`, pulling `darkCentroid` to `(170, 191)` between `POOL` and `FILM` and breaking the glint side check (`NaN°`). Needs `FILM` under `50 um` (e.g. `a: 0.04`, `15 um`) or `darkCentroid` masked to `POOL`.
2. `scripts/ferrodrop.mjs:402` (`13/15`): treats `p < 0.3` (up to `115 um`) as lit clear water (`94.9%` vs `> 95%`); under EFH1 optics `p = 0.13–0.30` (`50–115 um`) is opaque black. Move the water mask below `50 um` (`p < 0.13`), and remove pre-existing passing `29a-11` from `--owed` in `scripts/checks.json`.
3. `scripts/ferrofront.mjs` (`8/10` with `--owed=paintlight,painthue,gardenlight`): `ferro-paint` (`N = 128`, 40 steps) has `51.4%` of cells in `phase = 0.12–0.50` (`46–191 um`) due to `9aa`'s Cahn-Hilliard leak, so real Beer-Lambert drops dye luminance to `0.02` and colourfulness to `24` (Magnet Garden ground stays `0.23`). Needs `9aa` to clear the sub-half-full leak.
4. `scripts/fingers.mjs:238,244` (`4/6` with `--owed=far`): `9aa`'s leak past the poured edge turns dark under real Beer-Lambert (`gaps 9%` vs `> 33%`; `0.8` onset shows `10` fingers at `+0.06`). Needs `9aa`.
5. `scripts/spikes.mjs:478` (`6/7`): `10` of `12` domes lit vs `3.5` at their feet (`2.86x` vs `3x` bar). Verify on `main` vs `38j` and adjust if the darker feet are expected.
6. Register `npm run ferroblack` in `scripts/checks.json` in a lab shard with room (`lab49` was `20.9 min` on `e2b4cf054`; `origin/main` moved checks out in #2214/#2259).
