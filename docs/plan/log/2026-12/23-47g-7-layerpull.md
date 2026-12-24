# 47g-7: soap's and ethanol's pull drives the shallow layer

Ships: 47g-7

`tensionDrive` (`src/gpu/wgsl/fluid/alcohol.ts`, PLAN 42n-1) already holds soap's and ethanol's
combined surface-tension drop in units of `SOAP_DROP` (0.035 N/m, using `src/gpu/fluid/soap.ts`
and the measured ethanol–water table in `src/lib/alcohol.ts`). Until now the thin layer
(`src/gpu/fluid/layer.ts`, `src/gpu/wgsl/fluid/layer.ts`, PLAN 47g) read Π only from
`oilSpread` (RM-D's oil and 38w-3's pour film).

- `src/gpu/wgsl/fluid/layer.ts`: adds `driveT` (`@group(0) @binding(5)`) to `LAYER_FACE`,
  shifting `layerH`'s `dst` to binding 6 and `layerMove`'s `src`/`dst` to bindings 6/7. `piAt`
  guards `covT` with `textureDimensions(covT).x > 1` and adds
  `max(driveT.g, 0) * SOAP_DROP` (in N/m) when `driveT` is larger than 1×1.
- `src/gpu/fluid/layer.ts`: adds `driveShares`, overrides `stepCarrierWet` so `stepLayer` runs
  even when `oilSpread` is absent while soap or ethanol drives the layer, lazily allocates
  `layerDrive` and dispatches `tensionDrive` only when `soap > 0` or `alc > 0`, and scales the
  sub-step estimate `maxPi` by the strongest active ΔΠ (`0.016`, `soap * SOAP_DROP`, or
  `alc * (WATER_SIGMA - ETHANOL_SIGMA)`). Moves `spTex` lookup inside the sub-step loop so
  swapped `oilSpread` updates are read each sub-step. Leaves Pool Depth 0 inert.
- `scripts/layerpull.mjs` and `package.json`: adds `npm run layerpull` to measure Pool Depth 0
  inertness, water/dye conservation (≤ 1e-5), centre thinning (≤ 0.8), rim > 1 ahead of the drop
  within 2 s, and front-radius exponent (0.15–0.35) for an Alcohol Burst and a soap pour on a
  0.5 mm pool.
- No phone version: no new control or setting.

## Found

(none yet; GPU harness verification is pending because the owner's Mac deploy queue held
`maclock` run `51436777604` beyond the 15-minute wait cap during this run.)

## Notes

- **47g-7**: GPU checks owed once `maclock` is free: `npm run layerpull`, `npm run marangonidrop`,
  `npm run alcohol`, `npm run wgsl`, and a byte-equality comparison of Pool Depth 0 against
  `origin/main`.
- **47g-7**: watch `surfaceFlow` (`src/gpu/fluid/alcohol.ts`, 2 mm water at `μ = 0.001 Pa·s`) vs
  `stepLayer` (0.5 mm pool, `μ >= 0.05 Pa·s`) when `npm run layerpull` runs: if `surfaceFlow`
  sweeps soap or ethanol ahead of the lubrication rim too quickly for the `0.15–0.35` front
  exponent, the follow-up should couple `surfaceFlow` and `stepLayer` (or carry soap/ethanol
  with the layer's surface speed) when `layerDepth > 0`.
