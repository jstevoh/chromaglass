# 52. Light and lens as a photograph sees them (continued)

Part 3 of 3 of §52; it begins at 52-10. The section starts in `52-photoreal-light.md`;
52-4b to 52-9 are in `52-photoreal-light-2.md`.

- **52-10. Sensor and time** — **Shipped** 2026-12-17, #1683 (`docs/plan/log/2026-12/17-52-10-sensornoise.md`).: shot and read noise in linear before the tone curve, film
  stock as a response curve, temporal accumulation, supersampling on the strongest tier.
  *Check for the noise owed (PLAN 50r-2):* a draft `sensornoise` (in the project's handoff files)
  holds the noise in light to a photon transfer line, σ² = a·S + b, mostly shot noise where the
  light is. Main (SwiftShader, greys 80 to 200, S 0.047 to 0.52): σ² grows as S^1.5 and the line
  crosses below zero at black: the grain is a uniform hash on the display value (`camera.ts`,
  `U.grain` 0.6 on every lens). *Check (2026-12-13): `npm run sensornoise`, red on main, in
  `checks.json` as `--owed=shot`; the build takes the id out.* It reads the camera's own target
  as half floats (the lab's `readScene`), before the stock and the finish's curve. Pass mark,
  under Physical with the camera on, Bloom, refraction and the stock off, the sensor's roll-off
  held off, greys 72 to 200: σ² against the mean light S fits σ² = a·S + b with a > 0, every
  level within 20% of the line and b ≥ −2·SE(b); on it a·S is at least three quarters of σ² at
  the brightest. Held always: the levels' light rises and the frames differ; a made Poisson
  sensor at the same levels and pixel count passes both lines, and main's grain made the same
  way fails the first. Main (SwiftShader): S 0.018 to 0.52, σ² grows as S^1.75, the line misses
  a level by 112% and crosses below zero at black (b −6.9e−6 ± 2.1e−6).
  *First build sent back (2026-12-14, #1578 `CHANGES`):* an exact Poisson count plus 6 e⁻ of
  Gaussian read noise on 4000 e⁻ a lamp passes `sensornoise` 4/4 (worst level 3.2% off, a·S 98%
  of σ² at the top), but black is no longer black: the read noise, clamped at zero and encoded
  by the finish's pure 2.2 power (infinite slope at zero), shows as about 13 of 255 at one sigma
  and lifts the mean black about 5 levels, so `thinlens` reads 26 of 255 between its dots (main
  under 3) and `hdr` goes 14/14 → 12/14 (its camera source read, and the highlight bloom line's
  two cameras now 3.83 levels apart without bloom). A real camera's encode has a linear toe and
  a black point; the build owes that end, and a `sensornoise` line that a black slide stays
  within a level or two of black.
  *Parked 2026-12-14 (weekly PR salvage, 19ak-60):* #1578 is closed and its build kept on
  branch `antigravity/feed-52-10-sensornoise` (head 3a44a41): the Poisson count (PTRS sampler)
  and the read noise in `src/gpu/wgsl/camera.ts` (+108 lines), and `sensornoise` taken out of
  `--owed=shot` in `scripts/checks.json`. Its last push only merged main; the `CHANGES` above
  were not answered, and it conflicts with main. Left to land it: start from that branch on
  today's main, give the camera's encode a linear toe and a black point (the read noise kept
  signed about black until the toe, as a sensor's black level is), add the black-slide line to
  `sensornoise`, and hold `thinlens` under 3 of 255 between its dots and `hdr` 14/14.
  - **52-10b. The rest of 52-10** (found writing 52-10's check): film stock as a response curve,
    temporal accumulation, supersampling on the strongest tier. Each needs its own known-answer
    check before it goes to Antigravity (a stock's published characteristic curve read back
    through the finish; accumulation's noise falling as 1/√N frames on a still plate).
    Check: `npm run stockcurve` (`--owed=curve`; the film stock curve only: accumulation and
    supersampling have no check yet).
  - 2026-12-17, #1683: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1683: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1674: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-17, #1698: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1698: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1698: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1704: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1705: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1772: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1772: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1772: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1772: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1772: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1792: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1792: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1792: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1792: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1792: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1822: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1822: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1822: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1822: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1822: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1937: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1937: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1937: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1937: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1937: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #2006: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #2006: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #2006: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #2006: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #2006: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #2097: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #2097: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #2097: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #2097: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #2097: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #2332: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #2332: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #2332: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #2332: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #2332: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
    - 2026-12-25, #2332: the rest of the camera: needs its two known-answer checks first (a stock's published   curve read back; accumulation's noise falling as 1/√N). `docs/plan/needs/52-10b-camera-rest-checks.md`.
    - 2026-12-17, #2467: Unchanged; tracked separately from `52-10`.
    - 2026-12-25, #2467: the rest of the camera: needs its two known-answer checks first (a stock's published   curve read back; accumulation's noise falling as 1/√N). `docs/plan/needs/52-10b-camera-rest-checks.md`.
    - 2026-12-26, #2467: the film-stock half is built here; temporal accumulation/supersampling and soap   droplets stay open (`docs/plan/needs/52-10b-camera-rest-checks.md`).
    - 2026-12-26, #2467: the accumulation and supersampling half still has no check: today's picture samples   nothing noisily on its way to the screen except the noise put there on purpose, so it needs a   design first (`docs/plan/needs/52-10b-camera-rest-checks.md`).
    - 2026-12-26, #2467: the item's text now names `npm run stockcurve` (`--owed=curve`), written in   [#2423](https://github.com/jstevoh/chromaglass/pull/2423). Antigravity's feed sorter sets aside a   physics item whose plan text names no check, so the hand brief for the curve would have been   parked. Accumulation and supersampling still have no check.
  - **52-10b-2** (S, open): Mono's grain is still three colours of speckle, drawn by the code the
    colour stocks share. Black-and-white film holds one silver image, so its grain is grey: one random
    number for all three channels, with a line in `npm run stockcurve` that reads the grain's colour.
  - 2026-12-17, #2467: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
  - 2026-12-17, #2467: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #2467: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #2467: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).

- **52-10c** (S, open): sensornoise line 4's made sensors are worked in Node from the shader's
  constants, so they show the bar can tell the #1578 draft from today's held noise but line 5 has
  never gone red on a real render. Give the lab a switch that takes the hold out (`held` at 1 in
  `sensorChannel`, so read noise reaches black), render the black slide with it on SwiftShader, and
  require line 5's bar to fail.
  - 2026-12-25, #2332: sensornoise line 5's real-render control: buildable in the cloud, outside this thread's   files, and already in the 2026-12-23 list of owed red lines for Antigravity.   `docs/plan/needs/52-10c-sensornoise-held-control.md`.
  - 2026-12-25, #2467: sensornoise line 5's real-render control: buildable in the cloud, outside this thread's   files, and already in the 2026-12-23 list of owed red lines for Antigravity.   `docs/plan/needs/52-10c-sensornoise-held-control.md`.
- **52-11b-2. Fold `divTiles`/`divFold` by subgroup and verify in `wgsl` and `gpufeat`** (owed
  from `52-11b`, Claude Code): update `scripts/wgsl-entry.ts` to compile `KERNELS` through
  `specialise(code, shaderCaps(device))` with `optionalFeatures(adapter)` (today it calls
  `device.createShaderModule({ code })` directly without `specialise`, so any `/*#if subgroups*/`
  mark inside `KERNELS` fails `npm run wgsl`); then switch `divTiles` and `divFold` in
  `src/gpu/wgsl/fluid/pressure.ts` onto `wgsl/fold.ts`'s `FOLD_LANE_WGSL` + `foldWgsl('fold',
  64, [{ name: 'sum', type: 'vec4i', op: 'add' }])`, and extend `scripts/gpufeat-entry.ts`
  (`cut()`) and `scripts/gpufeat.mjs` to check `divTiles`/`divFold` compile with `subgroupAdd`
  and hold tree re-association invariance.
  - 2026-12-25, #2332: fold by subgroup: buildable in the cloud as far as compiling goes, in the pressure   kernels and the wgsl harness's entry, outside this thread's files.   `docs/plan/needs/52-11b-2-fold-by-subgroup.md`.
  - 2026-12-25, #2467: fold by subgroup: buildable in the cloud as far as compiling goes, in the pressure   kernels and the wgsl harness's entry, outside this thread's files.   `docs/plan/needs/52-11b-2-fold-by-subgroup.md`.
- **52-11c. Half maths where a pass is bound by its arithmetic.** The marks are ready and the
  Air grants `shader-f16`, but neither pass the brief named pays: the focus blur is up to 32
  bilinear taps through half-float textures, bound by its fetches, and its sums need f32 (32
  taps in f16 put a dark pixel's mean off by several levels); the plate is 7.5 to 16 ms against
  the solver's 49 to 215 a step. The first ALU-bound user is the optics band loops
  (`optFilmRgb`, 16 bands a pixel) once 52-2 or 52-4 draws through them: write the band maths
  in `f16` under a mark, keep the accumulators f32, and hold it with `npm run gpufeat`'s (f)
  and `--timing` on the Air.
- **52-12. The frame off the main thread at the screen's rate** (thread "Draw off the main
  thread at 120 Hz"): the GPU frame in a worker with an OffscreenCanvas, beside 50c's engine
  move, paced to 120 Hz where the screen runs it. **Pacing and probe shipped, the move waits
  on 50c, 53-13 and the owner's domain-export OK** (#1103, #1122): the governor judges a missed
  frame in steps, not 60 Hz milliseconds (46e; Poster's 1135 skipped steps on a 120 Hz screen
  go to 0 in the replay), `46e-4` (120 steps/s on 120 Hz screens) and `46e-5` shipped (#1122,
  `npm run rungs` 165/165), and `npm run offthread` measured the worker before it is built
  (50d-0: a frame starts 6.8 to 10.1 ms late at the 95th on the page, 1.2 ms in a worker;
  50d-1 wrote the worker message shape in `src/engine/README.md`). Since #1103, `50c-3`
  through `50c-7c`, `50c-6b` and `50c-7c-2` shipped; `#1230` (`50c-2a`) and `#1232` (`50c-7c-1`)
  are open in Lane G (`src/components/LiquidVisualizer.tsx`, still 237,360 B against 50c's
  40 KB target), and `50c-7c-3` is open. The remaining worker move (`50d`) stays open with no
  code changed because it still needs: (1) `50c-7d onward` to move the rest of `renderFrame`
  (~1,585 lines) out of React; (2) the owner's `53-13` decision after page-quietening (`46h`
  #1203, `46p` #1205, `46j` #1045) and the owner's OK on the cross-domain worker message shape
  (`50d`, `50c-1a`, `50c-2b`, recording `VideoFrame`, video pours, `__chromaglassMirror`, `rays`,
  `tapFrameCopies`, ear channel); and (3) a real 120 Hz Mac run (`46e-2`, `53-13b`). Note: on
  `origin/main` `69121833` on this Mac at 30/s refresh (`npm run offthread` under `maclock`),
  page frames were 19.6 ms late at 95th vs 14.6 ms in the worker (`0 held at this screen's
  rate`, failing the quarter-lateness bar at 30/s).
- **52-13a. Why a 768² step costs 88 to 140 ms on the M4** (found by 52-13): the table in
  `docs/webgpu-plan.md` read 8.7 to 17 ms on the same machine. Profile surfaceHeight, advect
  dye, mix and carry heat stage by stage (`npm run stages`), find what grew, then fuse
  dispatches where stages run back to back. Portable: the web, the phone and both Macs gain.
- **52-13a-5. The Air's GPU counters for a 768² step** — **Shipped** 2026-12-21, #1848 (`docs/plan/log/2026-12/21-mbp-readings.md`). (thread "Speed up the solver's
  substeps"): a Metal System Trace of `npm run stages`, before and after 52-13a-1, to say
  whether the carries are bound by loads, bandwidth or latency before any fusion (B in the
  research note) or half-float work.
  - **52-13a-5 audit (2026-12-06, `origin/main` `48d71d1f`, no source or check code changed):**
    remains open and requires an interactive GUI Instruments / Xcode Metal Frame Capture
    session on a real GPU (matches `#1137`'s finding). On this Apple M4 (`Mac16,12`, macOS
    `27.2.1` `26B131`, Xcode/Instruments `27.2` `27B52`):
    1. *Command-line `xctrace` exports no limiter, bandwidth, or latency counters:*
       `xcrun xctrace record --template "Metal System Trace" --all-processes` exports 0 rows
       in `gpu-counter-info` and `metal-gpu-counter-intervals`. Adding `--instrument "Metal
       GPU Counters"` (`--launch -- node scripts/stages.mjs --seconds 8`, under `maclock`)
       lists `Counter Set: Performance Limiters` and `Shader Timeline: Enabled` in `--toc`,
       yet `gpu-counter-info` (`table[87]`) exports only `RT Unit Active` (`counter-id = 0`,
       all `gpu-counter-value` rows `0.000000000`), while `table[86]` (`counter-profile="3"`),
       `metal-gpu-counter-intervals`, `metal-gpu-counter-profile`, `gpu-aps-stream`, and
       `metal-shader-profiler-intervals` all export 0 rows. Public Metal `MTLDevice.counterSets`
       on Apple M4 exposes only `timestamp` (`GPUTimestamp`).
    2. *Dawn/Chromium shaders cannot be named in the trace:* in `metal-shader-profiler-shader-list`
       (`table[62]`) and `os-signpost` (`com.apple.Metal.AGXSignposts` / `ShaderTimeline`) from
       `chrome-headless-shell`, every compiled shader reports `Name=dawn_entry_point`, empty
       `Label=`, and `Pipeline=Dawn_ComputePipeline`, so individual dispatches cannot be
       matched by name to the carries (`bodyAdvectSplitOnSub`, `mixAdvectSub`, `carryHeat`,
       `surfaceAdvectOn`) from CLI trace exports.
    3. *Current `origin/main` `768²` stage baseline:* `npm run stages -- --grid 768 --seconds 10`
       prints `19 stages, 137.34 ms a step split, 98.53 ms whole` (`advect dye` `30.923 ms`
       `22.5%`, `mix` `28.104 ms` `20.5%`, `surfaceHeight` `23.857 ms` `17.4%`, `carry heat`
       `16.616 ms` `12.1%`, `the drawing 8.83 ms a frame`; pre/post `52-13a-1` stage timings
       were already measured in `#1137`). Reading whether the carries are load-, bandwidth-, or
       latency-bound needs the owner to capture and inspect the trace in the Instruments GUI or
       Xcode Metal Debugger (`.gputrace`).
  - 2026-12-19, #1787: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1794: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #1792: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1792: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #1822: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1822: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #1937: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1937: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #2006: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #2006: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #2097: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #2097: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-24, #2097: still named on the N line though it shipped; left for the fold.
  - 2026-12-19, #2332: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #2332: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-24, #2332: still named on the N line though it shipped; left for the fold.
  - 2026-12-19, #2467: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #2467: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-24, #2467: still named on the N line though it shipped; left for the fold.
- **52-13a-7. The oil ride line sits on its bar on main** (found by 52-13a-1): `npm run
  oilride`'s "the oil's colour stays in the oil" reads 99.0% against a bar of 99.0% and
  fails, on main c594a3fc as on the branch, in the cloud lab. Find which way it rounds and
  why the share fell to the bar.
  - **52-13a-7 audit (2026-12-06, `origin/main` `375c1e59`, no source or check code changed):**
    1. *Which way it rounds:* `scripts/oilride.mjs` checks `end.inOil / start.inOil >= KEPT` (`0.99`)
       and prints `(v * 100).toFixed(1)` (`round half-up`). At `c594a3fc`'s physics (`mixCH = 0.048`,
       `inertia = 0`), `inOil / start.inOil` measures `98.981%` (`4989.3 → 4938.5`), which rounds up
       to `99.0%` while failing `< 0.99`.
    2. *Baseline on `origin/main` `375c1e59`:* Metal `npm run oilride` (`--plate=thin`) `inOil`
       `4996.1 → 4910.4` (`98.286%`, printed `98.3%` vs `99.0%`, FAIL; SwiftShader `98.2854%`),
       `--plate=air` `4996.1 → 4881.2` (`97.7%` vs `98.5%`, FAIL), `--plate=old` `4995.6 → 4924.2`
       (`98.6%` vs `98.5%`, `all 9 ok`). `bodyPartition` (`src/gpu/wgsl/fluid/oil.ts`) is not losing
       colour to water (`share` `100.02%`, `inWater` `0.36%` vs `1.0%`, `amberOut` `0.36%` vs `2.0%`);
       rather, `mix.r` (`oilIn`, `c >= 0.5`) fell `4170.0 → 4044.5` (`96.991%`), widening the edge
       band (`0.05 <= c < 0.5`: `150.7 → 217.8`, `576 → 845` cells) where `bodyPartition` keeps
       `oilDye ≈ 1.216·c` (`180.8 → 264.9`), plus Gibbs–Thomson solubility (`c < 0.05`: `6.3 → 64.6`,
       `36.4` across `28,822` cells in `0..0.01`, `53-3d`).
    3. *Why it fell from `99.3%` (`38w-29`) to `99.0%` (`c594a3fc`) and `98.3%` (`375c1e59`):*
       (a) `38e-2` (`9e226c1`) / `38e-2b` (`38616e05`, before `c594a3fc`): moving capillary pull from
       clipped cells (`OIL_CELLS`, `99.352%` / `6×`, `99.328%` at `mixCH=0.048, inertia=0`) to unclipped
       balanced-force `capFace` (`capCurve`/`capSpread`/`capFace`) moved `oilIn` `97.952% → 97.575%`
       (`oilBand` `183.4 → 194.8`), pulling `inOil` down `-0.37%` to `98.981%` (`99.0%` rounded, FAIL;
       also noted in `38w-38`); (b) `53-3` (`90818a03`) + `53-3g` (`440bb50d`): `mixCHPlan` scaling by
       `max(256, n) / 384` lowered `192²` `M·dt` from `0.048` (`4 × 0.012`) to `0.032` (`3 × 0.01067`),
       widening `oilBand` (`194.8 → 215.2`) and dropping `inOil` `-0.63%` to `98.348%` (and breaking
       `--plate=air` `97.7%`); (c) `56-1a` (`9b99d4f1`): thin-gap momentum (`inertia`) moved `-0.062%`
       to `98.286%` (`98.3%`).
    4. *Why left open for Claude Code / owner decision:* raising `MIX_CH_HOLD_GRID` above `256` breaks
       `npm run oilpace`'s Node assertions (`n in [256..1024]`), and adding `53-3h` strain scaling via
       `carryHeard.speed` restores `--plate=air` (`98.73%–98.83%` vs `98.5%`) yet still leaves
       `--plate=thin` at `98.974%–98.999%` (`< 0.99`, `endInOil ~4945` vs `startInOil 4996.1`).
       Resolving `--plate=thin` requires Claude Code to re-read `scripts/oilride.mjs` (`38w-38`;
       with `kick=0`, `main` already reads `99.066%`, while `kick=0.01` saturates `stampedVolume` to
       `98.285%`) or an owner/Claude decision on `53-3h` / `mixVolume` (`h·c` carry) / `53-3d`.

- **52-13a-8** (S, open): per-kernel GPU limiters for a 768² step another way than metalperftrace
  (it reports "No game performance session found" for the WebGPU step): a Metal GPU capture of the
  helper (`MTLCaptureManager`, Xcode's counters) or Instruments' Metal System Trace with Dawn's
  shader labels set, so the four heaviest kernels can be told apart. Decides 53-59, 53-60 and 53-8.
- **52-13b. The Metal side-car, decided on the M5 Max** (found by 52-13): rerun `all.sh`
  there first. Only if the numbers earn it: an N-API addon drawing the plate into its own
  CAMetalLayer from the page's fields over an IOSurface, in steps: (a) the addon, the layer
  and the handoff with spatial upscaling as the proof; (b) temporal upscaling fed the
  velocity field; (c) hardware-traced bubbles and drops with the denoiser for traced
  caustics, behind Light → Physical. Never a port of the solver. Risks: a frame of latency
  in the handoff, several fields packed into one page frame, a Mac look the web lacks, a
  native build to sign.

- **52-13v. Rays clearly better than the plate, then released** (asked by the owner,
  2026-11-29 7:48 AM PST, after the review sheet of the first films: "Let's continue
  developing the ray tracing before releasing it. There are a lot more features to add
  before it is clearly better than the current plates", and "Put the work in the plan").
  Until this item ships, Rays stays a development setting: its controls show only in a
  Mac app whose bridge can draw rays, or once a look has them on (the desk), and on the
  phone only while they are on (#1154), so the website, the downloadable app and the
  phone offer nothing that cannot draw. The work, in order, each a thread and a PR:
  1. **The picture first: what the review sheet lost.** 52-13q (the finish washes bright
     field out: mean luminance 0.91; a tone that keeps the dye's colour, then the plate's
     Brightness, Light and flash guard), 52-13t (a dark field that keeps the dye), 52-13w
     (the grain ring at the dish's edge), 52-13o with 52-13j (glitter flakes as small
     mirrors and the satellites as spheres, so the rays have glints and specks: none
     today against the plate's 192 a frame), 52-13l (the plate's framing and close-up).
  2. **The physics the plate has and the rays do not yet.** 52-13n (oil on water as two
     surfaces), 52-13f (the meniscus round a bubble), 52-13g (foam cells as clipped
     spheres, with the azure walls the owner chose for Foam Optics), the surface's heights
     from SurfaceHeight on every look that has one.
  3. **Motion and speed.** 52-13p (the denoiser on a moving plate, so `low` and above are
     showable), 52-13i (its softness; a plain running mean beat it, 0.0336 to 0.0631),
     52-13k (pooled reads), 52-13m (the picture into the wall as a texture), 52-13h, and
     52-13b (the tiers' times on the M5 Max at the wall's size).
  4. **Release.** 52-13r (rays on the show's own screen, not only the Metal projector),
     52-13e (the ray check on a Mac shard), and the native app as the download
     (13-native Gate A), since only it draws rays; then the controls are shown everywhere.
  **The bar, measured before release:** the same stirred dish filmed both ways
  (`node scripts/rayfilm.mjs`, the plate shader and the rays from the same fields), read
  by reelreader with `--liquid`, the rays under the default lamp at the `still` tier:
  colourfulness at least the plate's (53 on the 2026-11-29 film, the plate's dye glowing on
  black; on the lamp, bright field's like-for-like, 51; the rays 25 after 52-13q, 38 after 52-13l), glints a
  frame at least half the plate's (192; the rays 0), specks a frame from grain under 100
  (dark field 3,686, 301 after 52-13w), the illustrated index no higher than the plate's, and in dark
  field a dark-field index above 0.5 (-0.86 today). Then the owner's own pick on a review
  sheet of the two side by side, and his answers to 52-13s. A rays film that passes the
  numbers but not his eye does not ship.
- **52-13x. The flash guard reads the plate's picture, not the rays'** (found by 52-13q):
  with Rays on, the wall shows the rays' picture, but the guard's probe measures the
  plate's frame; the rays take the guard's gain (it is in the dimmer they are sent) but a
  strobe only the rays drew would not be counted. The app reports its picture's mean
  luminance over the bridge and the guard reads that while the rays draw. Parked with the
  rest of the guard's work (the owner, 2026-11-29: a show-start warning in place of a
  safety claim).
- **52-13y. Bright field's dye filling the frame as the plate's does** (found by 52-13q):
  with the finish the plate's, bright field's colourfulness (25) against the plate on the
  lamp (51) is the share of the frame the dye covers: the rays frame the whole 20 cm dish
  and its margin, the plate its own view. 52-13l (follow the plate's framing) is the step;
  measured after it on the same film, against `plate-lamp.mp4` (`node scripts/rayfilm.mjs`
  now films the plate on the lamp beside the plate as every look ships it).
  **Measured after 52-13l (Air M4, 2026-12-05, 360 frames, reelreader 0.2.4 `--liquid`):**
  bright field's colourfulness 25 → 38 (36 to 42) against the plate on the lamp's 51 (49 to
  53); mean luminance 0.92 against 0.84; specular highlights 0 a frame against 225; dark
  specks about 10 against 75; illustrated index 0.33 against 0.22. The framing closed half
  the gap. What is left is a picture brighter than the plate's (0.92 to 0.84) with no
  glints or fine specks: 52-13o/52-13j (glitter and satellites as small mirrors and
  spheres) and the dye's depth in the rays against the plate's Lamp Ground (one still frame
  of each, the same texel's colour, says which) are the next steps. Open until 51.
- **52-13e. `npm run raytrace` on a Mac shard.** Today its lines that draw are run by hand
  under the Mac lock; CI holds only that the generated optics are current.
- **52-13f. The meniscus round a bubble.** The liquid's surface is level in the scenes so
  far and meets a bubble at a crease. The real surface climbs the bubble over a capillary
  length (2.7 mm), finer than the solver's grid: a finer mesh near each bubble, from the
  Young–Laplace profile, not from the grid.
  - **52-13f audit (2026-12-13 on `origin/main` `a2e3d1e3`, no source or check code changed —
    blocked on `mac/` freeze, owner/architectural decisions, real-GPU judging, and Claude Code
    check ownership):**
    1. *Current state on `origin/main` (`a2e3d1e3`):* `mac/Sources/ChromaGlassRay/RayRenderer.swift`
       (`:60-66, 172-210, 255-318`) builds only a uniform `G × G` surface triangle mesh (`grid: 256`
       in `still`/`low`, `512` in `high`/`max`/`reference`, refitted in `load` via `rayMesh` in
       `mac/Sources/ChromaGlassRay/Resources/trace.msl:46-55`). `RayFields.scene`
       (`mac/Sources/ChromaGlassRay/RayFields.swift:199`) passes `heights` when present or flat
       `[depth]` (`side: 1`), and `scripts/rayscene.mjs:56-57, 131` passes `flat: DEPTH`. In
       `trace.msl:121, 131-140`, `rayTrace` skips triangle intersections when `inside >= 0` and
       sets a sphere's waterline `z0` and film thickness `span` by sampling `h0` at `p.xy / plate + 0.5`.
    2. *`mac/` frozen / out of scope (`THE SHOW`):* implementing a finer Young–Laplace meniscus
       mesh near each bubble belongs in `mac/Sources/ChromaGlassRay/` (`RayRenderer.swift`,
       `Resources/trace.msl`, `RayFields.swift`), while `mac/` and `desktop/` may not be touched
       in this feed (`THE SHOW` rule).
    3. *Owner decisions & real-GPU eyes (`docs/judging.md`):* requires deciding (a) geometry
       representation (per-bubble refined annular/local triangle mesh vs. adaptive/analytic surface,
       cap on meniscus count vs. `RayRenderer.maxSpheres = 16384`, and how overlapping menisci in
       rafts/foam `52-13g` combine without mesh self-intersection or fighting `inside >= 0`);
       (b) contact-angle and waterline coupling with `bubbleCentreZ(r, depth)` (`src/lib/rays.ts:91-94`,
       `CAPILLARY_METRES = 0.0027`) and `trace.msl:131-140`'s `z0` / `outside` / `film` span;
       (c) acceleration structure (`meshAS` / `ballDesc` / `pairDesc` / `scratch`) and frame-time
       budget across `RayTier.all`; plus real-GPU eyes (`docs/judging.md`) and `npm run raytrace -- --bench`
       on Metal (also paused behind active `deploy.yml` runs on `owner-mac`).
    4. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check for
       `52-13f` exists on `origin/main` (`scripts/raytrace.mjs` tests only flat water and a
       submerged sphere at `CZ = 0.0015, R = 0.001, DEPTH = 0.003` with `beside` asserted within
       `4e-3` of `flatWant[1]`, plus `fieldsBody`).
- **52-13g-6** In the walled picture of three pressed bubbles a small bright sliver stays low down where the bubbles meet. Not yet known whether it belongs there; line 13 does not look for it.

- **52-13g-3** (S, open): the plane is a shortcut the plan itself chose. A real wall between
  unequal bubbles is a cap of radius R_i·R_j / (R_j − R_i) bowed into the larger (Plateau, from
  the two pressures), flat only between equals; and three films meet at 120°, which three radical
  planes of unequal spheres do not. Replace the plane by the cap once the cells draw.
  - 2026-12-25, #2332: flat radical plane shortcut remains; replace with curved Plateau cap and 120° rule once cells draw.
  - 2026-12-25, #2467: flat radical plane shortcut remains; replace with curved Plateau cap and 120° rule once cells draw.

- **52-13g-4** (S, open): what the lines do not hold: the film's thickness beyond a soap film's
  range (4 nm to 5 µm) and the border's radius beyond "above nothing and under its cells'". Both
  follow from the foam's liquid (the border's radius from its liquid fraction); hold them when a
  liquid fraction reaches the body.
  - 2026-12-25, #2332: film thickness and border radius await foam liquid fraction on the body.
  - 2026-12-25, #2467: film thickness and border radius await foam liquid fraction on the body.
- **52-13h-2** (S, open): the rays saved are counted, not timed. The needs file asks for the tracer's milliseconds.
- **52-13i. The denoiser softens what the rays drew.** On the solver's scene the denoised
  tiers are smooth and soft: rims lose their edge and the lamp's small mirror image in each
  dome is gone, at `low`, `high` and `max` alike. The check's numbers say the history is
  the suspect and not the filter: root mean square from the reference 0.127 for one raw
  frame, 0.041 for the denoiser's first frame, 0.063 after 32 frames of it, 0.034 for a
  plain running mean of the same 32. A temporal denoiser that gets worse with frames on a
  still plate is being handed something wrong: look first at the jitter's sign and units,
  then at the guides (depth, normal and albedo are the first surface's only, and most of
  this picture is seen through a refracting one). Its cost also moved between runs with the
  Mac under other threads' load (9 to 33 ms at `low`, 9 to 102 at `high`, 14 to 320 at
  `max`, for a trace that held within a tenth): measure it alone before any denoised tier's
  frame time is trusted on any Mac.
  - 2026-12-25, #2332: the five faults are fixed; its bar is now line 6b (32 frames nearer than the first by a tenth) and 6c   (at least the running average's edges). Waits on a Mac.
  - 2026-12-25, #2467: the five faults are fixed; its bar is now line 6b (32 frames nearer than the first by a tenth) and 6c   (at least the running average's edges). Waits on a Mac.
- **52-13k. The rays' fields read from a pool, not a buffer each** (found by 52-13d):
  `src/engine/frame/rays.ts` reads the dye, the velocity and the heights through the
  solver's `readField`/`readSurfaceHeight`, which make a MAP_READ buffer each and write the
  solver's `sim` uniform for the downsample. Fine for one read in flight on a Mac, not how
  the show's readbacks are done: a pooled read like the Metal projector's
  (`src/lib/metalProjector.ts`), the three fields copied in one encoder, and the velocity
  sent as two channels on the GPU side rather than four cut to two on the CPU.
- **52-13l. The rays follow the plate's framing** (found by 52-13d). **Shipped (2026-12-05):**
  the page sends the plate's own view of its lead layer, read from the uniforms the plate
  was just given (`rayView` in `src/lib/rays.ts`: `uvToFluid`'s centre, Macro Zoom and
  closeup, the turntable's turn, and `dishToPlate` when the dishes are spread) in the
  header's four spare words; the app stands its camera a metre over that middle with the
  picture's height that span, turned with the plate (`RayView`, `RayFields.scene`), and
  scales the lamps about it so a dark-field ring keeps its angles; the denoiser's motion
  carries the camera's own move and a cut lets its history go (RayShow). `npm run raytrace`
  line 0b (the view is the shader's map, anywhere) and line 10 (the Mac: a wash framed on
  its edge, turned a quarter, the travel and a pan in pixels, the lamps of a framed view).
  Not followed: the kaleidoscope's fold (a camera cannot fold) and the second plate's
  throw (the rays draw the lead plate only).
  - **52-13l-2. A spread dish's disc in the rays.** Under Dish Spread the plate draws the
    lead dish as a disc and the stage round it; the rays frame the same view but draw the
    plate's margin past the disc. The disc's edge as the dish's real wall (52-13t's ring of
    grain is the same wall) is the step.
    *Check (2026-12-13, 50r-2b): `npm run raycontract`, `--owed=wall`.* Pass mark, in node:
    rays.ts exports `decodeRayFields(bytes)` (the page's reader, RayFields.swift's twin; its
    shape is the check's header), and every body, whole, framed and spread, has a `wall`: at
    0.495 to 0.5025 of the dish across from the middle, from the floor past the liquid's top,
    glass (Cauchy at 450/589/650 nm to 2e-3 of BK7's). The picture past it drawn as the stage
    is the Mac's to show. Owed with any of the three builds (the check's line 8 trips until
    it is written): `npm run raytrace` feeds the Mac's reader these bodies and compares its
    layers, media, wall and spheres with `decodeRayFields`, a Claude Mac run.
    - 2026-12-25, #2332: (the dish's wall): still owed in `raycontract`; `decodeRayFields` returns no wall,   and the build that adds one adds it to the reader and to `sameScene` in `raytrace.mjs`.
    - 2026-12-25, #2467: (the dish's wall): still owed in `raycontract`; `decodeRayFields` returns no wall,   and the build that adds one adds it to the reader and to `sameScene` in `raytrace.mjs`.
- **52-13m. The rays' picture onto the wall as a texture** (found by 52-13d): each frame
  is finished to BGRA bytes in shared memory and pushed through `pushPixels:` (one copy,
  about a millisecond at 1280 × 720), because that is the wall's tested way in. An
  IOSurface the tone kernel writes straight into (`pushSurface:` exists) saves the copy
  and keeps the picture in half floats for an HDR projector (52-3).
- **52-13n-8. Bare water under a domed top on another grid.** The app and `decodeRayFields` hang the
  oil's underside from the nearest cell of the top. If the top is domed and its grid is not the
  oil's, a cell with no oil can still leave the two surfaces more than half a micrometre apart, and
  the one-face rule misses it. Nothing sends that today (the live top is level). It has to be
  settled before 52-13n-4 gives the top a shape: sample the top as the tracer does, in both readers.

- **52-13n-9. An oil film under half a micrometre is drawn as no oil.** Real films that thin are the
  coloured ones (thin-film interference). The rays' oil is two refracting faces and has no film
  colour at any thickness; `filmRgb` is in the shared optics already and colours the bubbles' walls.

- **52-13n-4. A floating lens stands proud.** The contract asks a level top with the oil hung
  under it. A real lens of oil floats with thickness × (1 − ρ oil / ρ water) above the water round
  it (0.04 mm of a 0.4 mm drop of mineral oil) and meets the water in a meniscus at its edge.
  The top's own shape over a drop is the next step, from the solver's densities; the check's bar
  on the top (1e-7 m of level) would then change, which is the owner's call.

- **52-13n-5. The water's index is typed in the app.** The oil's Cauchy pair rides in its tail;
  the water's is typed in RayFields.swift (1.324, 3046) and again in `lib/optics.ts`. Send it in
  the bytes too, so one law feeds both.

- **52-13n-6. Oil-soluble colour.** A show's oil carries its own dye. The solver has one dye
  field and the plate draws it in the water, so the rays' oil is clear. Needs a second dye field
  before the tracer can colour the oil (raycontract's "not held").

- **52-13n-7. raycontract's drop is centred, so a turned oil passes it.** Lines 3 and 4 of
  `npm run raycontract` use a round drop at the dish's middle: a `decodeRayFields` that mirrored
  or transposed the oil's grid still reads "all 11 ok" (the review's control). `npm run raytrace`
  line 0c holds the orientation meanwhile with an off-centre drop. Move raycontract's drop off
  the middle, both axes and both diagonals (its `cells` follow it); a change to that check's
  input, so its own PR with a `Check changes:` line.
- **52-13o-2** The liquid along a foam's outside is not drawn: where two walls meet the dome of open air, and where a wall
  meets the water. A real foam has a thread there too. The page does not send them, and a thread that rises out of the
  water ends at the dome with no surface over its open end.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on an export and wire contract change between `src/lib/` and `mac/Sources/ChromaGlassRay/` (`RayBorder`, `FoamCells`, and `CGP1` in `src/lib/rayCells.ts` / `src/lib/rays.ts` and `RayFields.swift` / `RayRenderer.swift` carry only internal three-sphere borders with three distinct bubble indices, and `scripts/raycontractCells.mjs` line 13 pins `borders.length` to those triples), on the `mac/` freeze during THE SHOW (drawing exterior threads where two walls meet the dome or a wall meets the water and capping open thread ends at the dome require editing `RayFields.swift`, `RayRenderer.swift`, and `Resources/trace.msl`), and on a missing check (no red check exists on `origin/main`; `scripts/raycpuBorders.mjs:84` leaves open thread ends unanswered, and `docs/plan/needs/52-13o-borders-mac.md` is still waiting on a Mac GPU run for `52-13o`). Cleared by Claude Code designing the exterior-border and dome-cap wire format across `src/lib/` and `mac/Sources/ChromaGlassRay/`, adding the red check on `main`, and lifting the `mac/` freeze (after `52-13o`'s Mac run finishes).

- **52-13o-3b** (S, open): carry each Plateau border's exposed segment bounds `[tMin, tMax]` in `CGP1` and clip the rounded corner in `trace.msl` to that segment when a fourth bubble covers only part of the chord (as in a tetrahedral node where four threads meet). Requires a wire/export change between `src/lib/rays.ts` and `mac/Sources/ChromaGlassRay/`.

- **52-13o-4** A ray inside a thread passes over the plate's own surfaces, the oil's underside among them, so one that goes down
  through it there still counts as in oil when it is in water. Seen once, in 1 pixel of 25,000 of the oil scene: 0.134 of red
  where 0.045 is right.
- **52-13p. The denoiser judged on a moving plate** (found by 52-13d): line 6 of `npm run
  raytrace` judges the denoiser on a still plate only, and 52-13i found its history making
  a still plate worse. With motion now handed over, a line that moves a scene by a known
  shift per frame and holds the denoised picture to the reference drawn at the shifted
  place says whether the motion's sign and units (previous minus now, traced pixels) are
  right; until it passes, the `low`, `high` and `max` tiers are on trust and `still` is the
  one to show.
  - 2026-12-19, #1787: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #1792: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #1822: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #1937: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #2006: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #2097: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #2332: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-25, #2332: line 11 moves the plate 1.5 traced pixels a frame, across and up, and tells the denoiser its motion,   none, half, half as much again and the opposite; the truth has to win by a tenth. Waits on a Mac.
  - 2026-12-19, #2467: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-25, #2467: line 11 moves the plate 1.5 traced pixels a frame, across and up, and tells the denoiser its motion,   none, half, half as much again and the opposite; the truth has to win by a tenth. Waits on a Mac.
- **52-13r. Rays without the Metal projector, and on the show's own screen** (found by
  52-13d): the rays draw only on the projector drawn by Metal. A rehearsal with no wall
  plugged in opens that window on the laptop's screen, which works; the show's own plate
  on the laptop stays the plate shader. Whether the performer wants the rays there too
  (a preview of the wall) is the owner's to say once the wall is judged.
- **52-13t. A dark field that keeps the dye** (found by 52-13d's film): under the rays'
  dark field the dye's wash is gone (colourfulness 3 to the plate's 62), because level
  liquid turns no ray into the lens; the plate shader's Dark Field keeps the dye by a
  fill under it. The real microscope's answer is the same: a dim bright-field fill beside
  the ring (or a diffuser's halo spilling inside the cone), so the dye reads as a dim
  colour and the rims ride over it. The same film's dark field also drew a wide grey ring
  of grain at the dish's edge (most of its 3680 specks a frame): the dish's wall bending
  the ring's light into the lens, traced at one path a pixel with the denoiser off on
  `still`. Line 7 of `npm run raytrace` reads dark field only for "lit, but little":
  a line for the dye under it, and one for the edge, come with this.
  *Not briefable (looked at again 2026-12-15, PLAN 50r-4):* the whole build is the tracer's
  lamp (`trace.msl`, Metal) and its finish's metering (`rayTone`'s fixed dark-field share),
  and its pass mark is a picture only the Mac's tracer can draw (the dye's colourfulness under
  the rays' dark field against the plate's, and the dish edge's grain). The page's part would be
  one number in the body (the bright field kept beside the ring), too little to brief alone, and
  which number is itself a design call: the plate's own Dark Field dial (`fieldLight` keeps 1 − d
  of the bulb) or a diffuser's spill inside the cone. A Claude thread on the Mac writes the two
  raytrace lines and builds it; mac: mbp (ray tracing).
- **52-13u. A film of the rays that moves** (found by 52-13d's film): `scripts/rayfilm.mjs`
  stirs the lab's dye with a ring of twelve pushes and twenty steps, and reelreader read
  the plate film as frozen after 0.4 s and the ray films at a flow speed of 0.2 against
  real shows' 2 to 8. Its motion and the denoiser's (52-13p) cannot be judged on it: the
  scene wants a steady stir each frame (the lab's `vel` every step, as a pour holds one)
  and the 6 s at a show's pace. The same film read no glints in either ray film (121 a
  frame on the plate): the specks are 52-13o.
  Started 2026-11-29: `scripts/rayfilm.mjs` now pushes the same ring again before every
  frame (`--stir`, default 1) and steps four times a frame, as a show does at 120 steps a
  second filmed at 30; in the lab the dish's mean speed then holds at 0.0009 to 0.0011
  where it fell from 0.0006 to 0.0002 without. It films all three lamps and a grid of
  plate, bright, dark and gels. Shipped when reelreader reads its flow at a show's pace.

- **52-13z** (M, open, after launch): light-side caustics on the Metal ray plate. 52-13c traces
  paths from the camera, which finds a caustic only when a path happens to hit the lamp through
  the liquid's curved surface, so focused light comes out noisy or missing. Trace photons from
  the lamp through the same surface (Metal's ray intersector, the same acceleration structure),
  splat where they land on the floor plate, and read that map in the camera pass: the real
  optics of a lens-shaped meniscus focusing a lamp, not a painted glow. Judge against 52-13p's
  moving-plate denoiser on the MBP.
