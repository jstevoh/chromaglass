# 38h-16q, 38h-16r, 38h-16s: milk haze in bubble rings, dark-field and dye-ground guide/mirror, and direct dye veil

Ships: 38h-16q, 38h-16r, 38h-16s

The layer's trapped light (38h-16l, #2115) was missing in three places where it exists on a
real backlit plate. Each term below is derived from the same radiative-transfer balance and
aperture geometry `layerLight` already uses, with zero tuned constants, and clear, dye-free,
milk-free pixels stay byte-for-byte identical.

- **38h-16q (milk haze at the bubble pocket):** `plate/layer0.ts` cleared `milkScatter` to 0
  after `onGround`, and `bubbleOptics.ts` passed a literal `0.0` as `layerLight`'s `haze`
  argument. `plate/bubblesDrops.ts` now reads `scB = max(0.0, tex2(vel0, liqAt).a)` at the
  bubble's rim (beside `bubbleOil` and `liqB`), sets `milkScatter = scB` and
  `milkGap = layerGap0` for the bubble block (resetting both afterwards so nothing downstream
  sees them), and sets `bubbleHaze = scB * 2.0 * rhoA * DISH_METRES * 1000`, the dimensionless
  scattering optical depth across the real gap (2.0 mm at rest, giving `haze = 4.0` for milk's
  `scatter: 2` / mm). `bubbleLight` passes `bubbleHaze` into `layerLight`.
- **38h-16r (dark-field stop and dye-as-light ground):** `bubbleLight` multiplied `lampLayer`
  by `(1.0 - dfOn)`, switching the guided light off under the dark-field stop, and omitted
  both `lampMirror` and `lampLayer` from `onDye`. The dark-field stop blocks only the bulb's
  direct cone; the ring condenser (`RING_IN`..`RING_MID`..`RING_OUT` at the bulb's radiance,
  `plateDarkField.ts`) still illuminates the liquid layer from below. Its irradiance per unit
  of the level bright-field bulb is
  `darkRingWhole = ((rMid² - rIn²) * ringInner + (rOut² - rMid²) * ringOuter) / bulbFill²`
  (3.4444 for a white ring), scaled by `DARK_EXPOSURE / LAMP_WHOLE` to match `darkLight`'s
  exposed frame (`layerSrc`). `lampLayer` now uses `layerSrc` instead of `1.0 - dfOn`, and
  `onDye` adds `lightOf(lampMirror) + lightOf(lampLayer)` in linear light.
- **38h-16s (direct dye veil):** the dye's own scatter (`DYE_ALBEDO = 0.16`) was visible only
  in the trapped bubble ring. For a layer of optical depth `x` per channel and index `n`,
  single scatter from depth `z ∈ [0, 1]` exits through `e^(-x(1-z))`, integrating to
  `LAMP_WHOLE * NA² / (4 n²) * DYE_ALBEDO * x * e^(-x)`; guided light from `layerLight(x, n, 0)`
  scattered once more into the lens cone adds
  `DYE_ALBEDO * sqrt(1 - 1/n²) * (1 - e^(-x)) * layerLight(x, n, 0)` (`dyeVeil`).
  `plate/layer0.ts` adds `lightOf(lampBg) * dyeVeil(...) * milkExt0 * U.lampGround` in linear
  light when `U.lampGround > 0.001 && any(dyeThr0 < vec3f(0.9999))`, so clear liquid skips
  the branch completely and stays byte-identical. Because it sits before `phaseChem.ts`'s
  `pupilLight`, flat dyed cells under Dark Field 1 stay black (`npm run darkfield` 13/13 ok).

Measured in the lab (`scratch/qrs-measure.mjs`, 192 grid, 512 px frame, zoom 4 for q/r and
zoom 1 for s, green channel unless noted):

| | before (`0f0780240`) | after | derived |
| --- | --- | --- | --- |
| q: milk trapped ring, s = 0.80 G (haze 4.0) | 0.00 | 24.04 | 23.90 |
| q: clear water control, s = 0.80 G | 0.00 | 0.00 | 0.00 |
| r: darkField = 1, lampGround = 1, dye s = 0.80 G | 0.00 | 19.09 | 19.06 |
| r: onDye df = 0, s = 0.985 G (Oil & Water) | 168.03 | 176.25 | mirror added |
| r: onDye df = 1, s = 0.985 G (Oil & Water) | 110.24 | 180.12 | mirror added |
| r: onDye df = 1, s = 0.985 G (clear water, check 21) | 0.00 | 121.5 | 121.5 (lamp) |
| s: deep dye R (no-scatter ctrl 0.127) | 0.127 (diff 0.000) | 1.272 (diff 1.145) | — |
| s: deep dye G (no-scatter ctrl 3.838) | 3.838 (diff 0.000) | 4.172 (diff 0.334) | 0.337 |
| clear plate hash (`clearLamp`, zoom 1, no bubbles) | `70c959c5` | `70c959c5` | diff 0 |
| clear plate hash (`clearLampBub`, zoom 4, bubble) | `ac02edc7` | `ac02edc7` | diff 0 |

Checks added to `scripts/bubbleoptics.mjs` (added lines only, no existing line changed):
laws `20l`, `21l`, `22l` and lab checks `20` (38h-16q), `21` (38h-16r), `22` (38h-16s).
`npm run ringlight` passed 4/4; `npm run darkfield` passed 13/13; `npm run bubbleoptics`
passed 30/31 with the single failure on existing line `scripts/bubbleoptics.mjs:354`.

## Found
- None new.

## Notes
- **check move owed**: `scripts/bubbleoptics.mjs:354` pins the temporary `0.0` placeholder in
  `/displayOf\(guided \* layerLight\(-log\(lightOf\(thr\)\), n, 0\.0\)\)/`; 38h-16q passes
  `bubbleHaze` and 38h-16r multiplies by `layerSrc` (`layerLight(-log(lightOf(thr)), n, bubbleHaze) * layerSrc`).
  Left untouched per the added-lines-only rule; review can update that regex pin.
- `npm run milk` reported 8/9 passed; the single failure (`forward-scattered light forms a soft halo glowing around the pool rim — rim transmission 100.00% vs bare lamp 100.00% (halo glow +0.00%)`) is on dye-free milk where 38h-16s does not execute, tracked by 38i.
- `scripts/bubbleoptics.mjs` grew from 44.7 KB to 54.1 KB (warning only in `npm run sizes`, under the 100 KB limit).
- No control changes, so no phone work.
