# 31s-3: dense stencils for lampBendAt, camLap, pathLap, and closeup derived.w

Ships: none

Partial progress on **31s-3** (the remaining pieces are split out as `31s-3a`, `31s-3b`, and `31s-3c` below):

- **`lampBendAt` (`src/gpu/wgsl/plateLamp.ts`)**: replaced the 4-tap central-difference cross at `±2` cells (`e = 2.0 / U.logicalGrid`) with the dense 1-cell-spacing derivative-of-Gaussian disc already used by `sobelGrad` (`SLOPE_REACH2`, `slopeWeight`), reading `cellLampDelay` (3×3 cell-tiling mean via `cellSide(s)` so grids finer than `logicalGrid` cannot comb a rim). Linear-ramp exactness is preserved by dividing by `m2 * cell`. Pure-Node math probe (`scratch/stencils-31s3-math.mjs`, 0.8-cell drop at `r = 2.0` cells): azimuthal `max/min` dropped from `2.74` to `1.07` (ramp error `3.51e-16`).
- **Closeup `derived.w` (`src/gpu/wgsl/plate/derive.ts`)**: replaced the single-texel `decodeDensity(tex2(src, in.uv).a)` read with `cellDensity(src, airSrc, in.uv, 0.0, false)` so every texel carries its whole cell's mean density (zero combing at 768 = 4 texels/cell). Pure-Node math probe (`s = 4`, 1.5-texel ring, 1-cell box residual): `67.6%` → `30.4%`.
- **`camLap` and `pathLap` (`src/gpu/wgsl/plateTransmit.ts`)**: replaced fixed 16-tap outer / 8-tap inner rings (and the 8-tap `camAir` max) with tap counts scaled to circumference in cells (`<= 1` cell apart; `camLap`: 16..64 outer, 8..24 inner; `pathLap`: 16..96 outer, 8..32 inner, inner ring staggered half a step). `let airy = textureDimensions(air).x > 1u;` is kept verbatim for `scripts/camrelief.mjs`'s control plugin. Pure-Node math probe at `dz = 0.75`:
  - `camLap` (`R = 7.5` cells, 0.6-cell dot): outer ring `max/min` `4.11` → `1.16`, inner ring `1.20` → `1.11`; `camAir` mask at `r = 2.5` cells round a 0.8-cell bubble `min` `0.604` → `1.000`.
  - `pathLap` (`R = 12` cells, 0.6-cell dot): outer ring `max/min` `71.63` → `1.17`, inner ring `4.88` → `1.15`.

## Found
- **31s-3a** (S, open): `lacing()` (`src/gpu/wgsl/plate/detail.ts`) still uses a 4-tap cross at `e = 3.0 / U.logicalGrid` (comment says "one solver cell") plus single-texel `decodeFluid` reads, `±12`-cell `fAhead`/`fBack`, `±6`-cell `bend`, and a 6–30-cell walk. Needs a ghost check and lacing-width retuning before shrinking `e` and averaging per cell.
- **31s-3b** (S, open): `blurAlpha` wide 5×5 branch (`src/gpu/wgsl/plate/shared.ts`): when `blurFluid * U.gridSize >= 0.5`, tap spacing is `blurFluid * U.gridSize` texels, which exceeds 1 texel at high Gooey/PostBlur or small resolutions (e.g. `2.67` texels at 1920px max, `1.26` texels at 640px defaults); the 3×3 branch (`< 0.5`) is already dense (`< 0.78` texels). Needs a cell/texel-dense replacement without regressing `npm run filmrings`.
- **31s-3c** (S, open): Radial gap in `camLap` / `pathLap`, and `derive.ts` projector `viewProps`: dense rings remove azimuthal 8/16-lobe ghost copies, but a difference of two rings (`R` and `R/3`) still leaves a radial gap between `R/3` and `R` (2–5 cells in `camLap`, up to 8 cells in `pathLap`); replacing with a separable Difference-of-Gaussians pass or traced light (`31s-2c`) closes it. Also `derive.ts`'s projector branch still reads single-texel `viewProps(in.uv)` for `oC`.

## Notes
- **31s-3**: `npm run videolamp` waited 15 min on the Mac GPU queue behind `reelreader-mac-2`'s `test-mac` shard and deploy run `51048630285`'s `plate` shard, and was stopped per the queue rule. GPU harnesses owed once the Mac queue clears: `npm run wgsl`, `npm run videolamp`, `npm run camrelief`, `npm run flower`, `npm run macroview`, `npm run derive`, `npm run holeline`.
- **31s-3**: Check owed (Claude writes checks): a GPU ghost/isotropy check covering `lampBendAt`, `camLap` (azimuthal lobes + `camAir` mask + closeup `derived.w` combing at 768), and `pathLap` (`defocusShadow` fallback).
