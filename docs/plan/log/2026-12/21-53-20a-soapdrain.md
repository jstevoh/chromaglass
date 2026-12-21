# 53-20a, 32f-2: soap film Plateau border flux boundary and growing border radius

Ships: 53-20a, 32f-2

Replaced the one-cell static-hydrostatic Frankel border ring in `drainToBorder`
(`src/lib/soapFilm.ts`) and its WGSL port (`src/gpu/wgsl/soapFilm.ts`, `src/gpu/soapFilm.ts`) with
a conservative 2D exchange-flux boundary driven by the Plateau border's Laplace suction `sigma / r`
along the side and bottom borders (bottom flips when `g < 0`), with the bottom border radius `r`
exported as `SoapFilm.borderRadius` (and stored in `stats[6]`/`stats[7]` on the GPU) growing from
`drained` via `A = (2 - pi/2) r^2` over the frame width `nx * dx`. Took `collapse,border` out of
`--owed=` on `soapdrain` in `scripts/checks.json` (`black` stays owed for 32g-2b). Updated
`src/lib/README.md` with the new `borderRadius` field on `SoapFilm`.

Measured (node, on this branch):
- `npm run soapdrain -- --owed=black` → `6/6 checks passed (black owed)` (was `4/4` with
  `collapse,border,black` owed on `a97fb90be`). C5 `collapse`: `h(0.3H)` fell ×2.18 (was ×1.76),
  shape spread `0.04` at `z/H 0.90` (was `8.86` at `z/H 0.76`), `S(0.9)/S(0.3)` `0.69` (was
  `0.01`), `m 1.13 (R² 0.99, t0 0 s)` (was `m 0.83`). C6 `border`: `r 1.0255 mm, 1.0394 mm,
  1.0469 mm`, border volume over drained `1.00, 1.00, 1.00`, `3 mm` over `1 mm` drained `0.59`
  (was no `borderRadius`, `0.97`). C2 relative drift `2.56e-15`; C3 `800 → 156 nm (0.20)`.
- `npm run soapfilm` → `33/33 checks passed` (was `32/32` on main; `29/32` on this branch before
  C8 moved). C8 now asks the new law, as ratios that need none of the model's constants: per
  column / per row `0.5000` and `24.00` draining faces on an 8×8 film (a top wire that drained
  gives `1.0`), and after one 0.01 s step the top row's middle cells lost `0 nm` while the bottom
  row's lost `0.370 nm` (one face's share `0.370`); turned upside down the losses swap (top
  `0.370`, bottom `0`) and the film drains as the mirror image (largest difference `1.3e-3 nm`
  against `34.14 nm`); outflow ratios r `1.9995`, `0.5001`, sigma `1.9995`,
  zeta `0.5001`, 300/800 nm `0.3687`; with no evaporation the top quarter is thinnest from 40 s and
  at 120 s the quarter means are `463 555 619 647`, film lost `28.7%`. Conservation (`2.0e-16`) and
  tighter-meniscus (`151821, 52586, 14353`) lines unchanged.
- `npm run lint` → `exit 0`; `npm run sizes` → `all passed`; `npm run build` → `built in 6.74s`.
- In a cloud session (SwiftShader, `PW_WEBGPU=1`): `npm run wgsl` → `exit 0`; `npm run soapplate`
  → `27/27 checks passed`. Their magnitudes on Metal, and `physics`, are the Mac's (main's sweep).

Named shortcuts kept:
- `BORDER_SUCTION_COEF = 2.8e-6` and `BORDER_DIFFUSIVITY = 5e-7` m²/s stand in for the full
  marginal-regeneration meniscus-pinch and plume-injection model at the film edge (at `1 mm` and
  `DEFAULT_ZETA = 1.5`, suction speed is ~`0.05 mm/s`, slow enough that buoyant convection of
  ~`1–2 mm/s` sorts thin film upward into one self-similar shape).
- `32g-2b` (`black` owed line in `soapdrain`): untouched; still owed in its own PR.

## Found
- **53-20a-b** (M, open): replace the two named shortcuts at the border, `BORDER_SUCTION_COEF`
  and `BORDER_DIFFUSIVITY` in `src/lib/soapFilm.ts`, with marginal regeneration itself: the
  meniscus pinch beside the border and the thin-film plumes it injects (Lalli and Giusti 2024),
  so the interior coupling comes from flow, not a diffusivity.

## Notes
- **53-20a**: `scripts/soapfilm.mjs` C8 moved, a bar change put to the owner (the PR merges only on his answer): the three lines that
  pinned the old one-cell hydrostatic Frankel ring (frame-only change after one step, Frankel's
  thickness with r(z) shrinking up the frame, quarter means rising top to bottom from `t = 30 s`,
  which read `720 745 746 714` before buoyancy finishes sorting the bottom-drained film) became
  lines on the new law: which faces drain and which row loses (bottom, never the top wire),
  the same read upside down plus the gravity mirror, Laplace-suction ratios, and a thin top from
  40 s with rising quarters at 120 s. A review against five wrong drains (half top and half
  bottom, top wire instead of bottom, bottom only, fixed r, gravity's sign ignored) found the
  first two passed a face count alone, so the row-loss reads were added; now each of the five
  fails C8 (31, 32, 30, 30, 31 of 33). In
  `src/gpu/wgsl/soapFilm.ts`, `soapTransport` binds `stats` as `read_write` so it keeps cumulative
  `drained` in `stats[6]` and `borderRadius` in `stats[7]` (zeroed on `write(h)`), reusing the
  existing `fluxes` and `stats` buffers with no new allocations.
- **32g-2b**: observed while diagnosing `soapdrain` — in `src/lib/soapFilm.ts` (`stepSoapFilm`
  advection), blocking inflow into a ruptured cell (`if (ruptured[cR] && vel > 0) fx = 0`) does
  not block outflow from a ruptured cell, so a cell that has already turned black at `8 nm` can
  still leak down toward `0 nm` through advection (first seen at `15.5 s` in main's drain at
  `(17, 0)`, `h = 7.867, rup = 1`). Left untouched for 32g-2b's PR.
