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
  `milkGap` for the bubble's own samples and resets the scatter afterwards so nothing downstream
  sees it, and sets `bubbleHaze = scB * 2.0 * rho * DISH_METRES * 1000`, the dimensionless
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
- **38h-16r, the fault that hid it:** at Lamp Ground 0, the default, the guided term was written
  but added 0 of 255. The decode only works out the light left after the dye when something on
  that ground looks through it, so the bubble's own samples came back as clear water. The bubble
  now asks for it (`wantThrough`, `plate/shared.ts`); the plate's own decodes still skip it.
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
| s: deep dye R (no-scatter ctrl 0.127) | 0.127 (diff 0.000) | 1.272 (diff 1.145) | not derived |
| s: deep dye G (no-scatter ctrl 3.838) | 3.838 (diff 0.000) | 4.172 (diff 0.334) | 0.337 |
| clear plate hash (`clearLamp`, zoom 1, no bubbles) | `70c959c5` | `70c959c5` | diff 0 |
| clear plate hash (`clearLampBub`, zoom 4, bubble) | `ac02edc7` | `ac02edc7` | diff 0 |

**Bubbles do not stand out more.** The owner finds them too distracting, so contrast against the
liquid round nine bubbles was read at zoom 1, before (main `d9feee8`) and after (lower is quieter):

| | before | after |
| --- | --- | --- |
| Lamp Ground 0 (the default) | 165.51 | 165.18 |
| Lamp Ground 1 | 45.04 | 45.06 |
| Dark Field 1, Lamp Ground 0 | 60.78 | 61.69 |
| Dark Field 1, Lamp Ground 1 | 39.79 | 41.44 |
| milk, Lamp Ground 0 | 28.63 | 28.57 |
| milk, Lamp Ground 1 | 106.66 | 106.10 |

So nothing changes on the ordinary grounds, and under Dark Field, where the ring is now lit as it
is in the glass, they stand out 2 to 4% more (up to 8% in milk). Foam Light is the one shipped look
with Dark Field up.

**The checks.** `scripts/bubbleoptics.mjs` gains laws `20l`, `21l`, `22l` and labs `20` (16q), `21`
(16r) and `22` (16s), and law 17's bake line, which pinned the placeholder `0.0` this work replaces,
now pins `bubbleHaze` and `* layerSrc`. A review found the new ones could pass with the light taken
out, so they were tightened: the laws read the source with its comments stripped, 20 also reads a
fiftieth of the milk (15.07 for 15.14), 21 also reads the guided light on the dye ground (RGB 0.57,
4.08, 3.02 for 0.61, 4.27, 3.06 thousandths of the lamp), and 22 also reads thin dye and needs its
clear plate lit. Proof that they bite: with the guided light off the dye ground, single scatter gone
and the haze a sixteenth, six of the twenty go red (20l, 21l, 22l, 20, 21, 22); with only
`wantThrough` gone, 21l and 21 go red (guided light 0.00 on all three).

Checks: `npm run bubbleoptics` 31 of 31 (39 minutes on four cores with other checks beside it, so
`checks.json` keeps its 14.8 until CI has timed it), `npm run ringlight` 4 of 4, and `bubbletint`,
`darkfield`, `lamp`, `lint`, `sizes` green. The plain ground's milk is handed to the painter as
arguments now (`onMilkyGround`) and no longer left in two shared variables; eight pictures of the
nine bubbles (milk or not, Lamp Ground 0 or 1, Dark Field 0 or 1) are byte-identical before and
after that move. How far nine bubbles stand out from their liquid, before and after the whole
change (lower is quieter): Lamp Ground 0, 165.51 to 165.18; Lamp Ground 1, 45.04 to 45.06; under
Dark Field 1, 60.78 to 61.69 and 39.79 to 41.44, and up to 8% more in milk. So no look gets louder
bubbles except one with Dark Field up, where the ring's own light is now let through; of the
shipped looks that is Foam Light alone.

## Notes
- **38h-16q**: law 17's bake regex (`scripts/bubbleoptics.mjs:363`) previously pinned the temporary `0.0` placeholder in `displayOf(guided * layerLight(-log(lightOf(thr)), n, 0.0))`; updated in the merge fix commit to pin `bubbleHaze` and `* layerSrc` (failing on the old `0.0` placeholder) so `Measure · logic` passes.
- **38h-16s**: `npm run milk` reported 8/9 passed; the single failure (`forward-scattered light forms a soft halo glowing around the pool rim — rim transmission 100.00% vs bare lamp 100.00% (halo glow +0.00%)`) is on dye-free milk where 38h-16s does not execute, tracked by 38i.
- **38h-16q**: `scripts/bubbleoptics.mjs` grew from 44.7 KB to 58.5 KB (warning only in `npm run sizes`, under the 100 KB limit).
- **38h-16q**: no control changes, so no phone work.
- **38h-16bm**: the liquid round a bubble now reads its dye at Lamp Ground 0, so Bubble Tint's film
  should filter by the real dye there (read from the code, not measured); it still adds no light of its own, so the item stays open.
- **50e-7j**: `npm run halves` is still red on main for its two lines, and this adds nothing to
  either: `specOut.x/y/z/w` changes no picture (main's line also named `px0`, which no longer
  fails), and `SHUT`'s reason for `dyeThrough` is wrong. On this code the check was run on nine of
  its pictures: all nine are the same in two passes as in one. The picture that opened `dyeThrough`
  on main (soapy-mess) is not among the ones the check picks on the new cut, so that line did not
  print; the reason is still wrong. The cut carries 60 names across the displays against main's 71,
  none of them new, and never more than its 32 floats. `SHUT`'s `milkGap` entry has nothing left to
  excuse and can go with this item.
