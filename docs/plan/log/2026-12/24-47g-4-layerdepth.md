# Feed the Marangoni layer's H to the plate's depth and refraction

Ships: 47g-4

When Pool Depth is above 0 (PLAN 47g), the solver tracks the shallow layer's
relative thickness `H = h / h₀` (`r32float`, `dropLayer`) and its resting depth
`h₀` in metres, but neither reached the plate shader: only the dye carried by
the volume flux showed the thinned pool and the travelling rim.

Now `FluidCore` holds `dropLayer`, `layerLive`, and `layerDepthM`, `FluidLayer`
keeps `layerDepthM` updated (and exposes `setLayer` for `scripts/layerdepth.mjs`),
and `FluidFields.fields` exposes `layer` (`r32float` or `null`) and `layerMetres`
(`h₀` in metres or `0`). When active:

- **Plate uniforms (`plateFields.ts`, `plate.ts`)**: `U.layerDepthM` carries `h₀`
  in metres (`0` when inactive, keeping Pool Depth 0 byte-equal to `main`).
- **Derive pass (`wgsl/plate/derive.ts`, `wgsl/plateView.ts`)**: binds `layerSrc`
  at binding 9 (`unfilterable-float`) and evaluates the column depth from the
  unclamped physical layer thickness `h₀·H / DISH_GAP_METRES`, writing `(n − 1)·h`
  to `derived0.w` and the `r32float` path target (centred near zero for half-float
  precision). Extracted `oplIor` from `calcOpl` so both paths share the index law.
- **Physical surface (`wgsl/plateSurface.ts`, `surface.ts`)**: expands `SurfaceArgs`
  to 32 bytes with `layerDepthM`, binds `layerSrc` at binding 13, sets `heightAt`
  to `h₀·H` (plus ferrofluid domes and Faraday waves), clamps `oilAt` to the layer
  thickness, and recovers `ior` from `(n − 1)·h` via Arago–Biot. `surfaceRays`
  and `backRay` therefore refract both the front plate's dye and the back plate
  (per Cauchy band) by exact finite-angle Snell's law on `h₀·H`.
- **Classic lamp refraction (`wgsl/plateLamp.ts`)**: `lampDelayAt` reads
  `derived0.w` directly when `U.layerDepthM > 0`, so `lampBendAt` bends a pattern
  under the dish by exact thin-prism Snell's law `(n − 1) ∇h`.
- **Beer–Lambert depth (`wgsl/plate/layer0.ts`)**: when `U.layerDepthM > 0`,
  `depthRatio` reads `H` from `surfaceHere(0, fuvSurf).top.liquid / U.layerDepthM`
  under Physical or recovers it from `derived0.w` under Classic, so a thinned
  region (`H < 1`) tints less and a raised rim (`H > 1`) tints more.

At Pool Depth 0 (`layerDepthM == 0`, `layer == null`), every branch takes its
previous path untouched.

New harness: `scripts/layerdepth.mjs` (`npm run layerdepth`) tests (1) Physical
Snell back-plate shift, (2) Classic thin-prism Snell lamp-pattern shift,
(3) Beer–Lambert tinting across `H = 0.4 / 1.0 / 1.6`, (4) live Marangoni drop
contrast vs flat `H = 1`, and (5) Pool Depth 0 byte equality with optional
baseline digest save/check (`--save-baseline` / `--check-baseline`).

## Found

- No new items. Note: `FluidLayer.stepLayer` stores dye as a column amount
  (`c·H`) while `layer0.ts`'s `gapScale` multiplies by `H` (matching `18l-8a`
  on the thin gap, where dye carried by the thin-gap flux also meets
  `gapScale = view.gap / 0.03`).

## Notes

- GPU harnesses (`npm run layerdepth` baseline and post-fix, `npm run wgsl`,
  `npm run surface`, `npm run marangonidrop`, `npm run layerpull`,
  `npm run leandisplay`) waited past the 15-minute mark on `runnerhold.mjs`
  (`reelreader-mac-2` test-mac shard holding the Mac) and were stopped per
  the feed rules; listed under Left on the PR.
