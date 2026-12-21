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
- `npm run soapfilm` → `29/32 checks passed` (was `32/32`). C1–C7 and C9 all hold; inside C8,
  conservation (`mismatch 2.0e-16`) and tighter-meniscus ordering (`151821, 52586, 14353`) hold,
  and the three lines pinning the old one-cell hydrostatic Frankel ring turn red (expected check
  move owed).
- `npm run lint` → `exit 0`; `npm run sizes` → `all passed`; `npm run build` → `built in 6.74s`.
- GPU checks (`wgsl`, `soapgpu`, `soapplate`, `soap`, `physics`) paused on `owner-mac` deploy and
  `maclock` queue (listed under `Left:` on the PR).

Named shortcuts kept:
- `BORDER_SUCTION_COEF = 2.8e-6` and `BORDER_DIFFUSIVITY = 5e-7` m²/s stand in for the full
  marginal-regeneration meniscus-pinch and plume-injection model at the film edge (at `1 mm` and
  `DEFAULT_ZETA = 1.5`, suction speed is ~`0.05 mm/s`, slow enough that buoyant convection of
  ~`1–2 mm/s` sorts thin film upward into one self-similar shape).
- `32g-2b` (`black` owed line in `soapdrain`): untouched; still owed in its own PR.

## Found

## Notes
- **53-20a**: check move owed on `scripts/soapfilm.mjs` C8 (three lines pinning the old one-cell
  hydrostatic Frankel ring and the top-down quarter means at `t = 30 s`, which now read
  `720 745 746 714` before buoyancy finishes sorting the bottom-drained column). In
  `src/gpu/wgsl/soapFilm.ts`, `soapTransport` binds `stats` as `read_write` so it keeps cumulative
  `drained` in `stats[6]` and `borderRadius` in `stats[7]` (zeroed on `write(h)`), reusing the
  existing `fluxes` and `stats` buffers with no new allocations.
- **32g-2b**: observed while diagnosing `soapdrain` — in `src/lib/soapFilm.ts` (`stepSoapFilm`
  advection), blocking inflow into a ruptured cell (`if (ruptured[cR] && vel > 0) fx = 0`) does
  not block outflow from a ruptured cell, so a cell that has already turned black at `8 nm` can
  still leak down toward `0 nm` through advection (first seen at `15.5 s` in main's drain at
  `(17, 0)`, `h = 7.867, rup = 1`). Left untouched for 32g-2b's PR.
