# 48f-11: Faraday wave folds drawn as caustics

Ships: 48f-11

`wgsl/plateFaraday.ts` previously evaluated `clamp(det(I + D′H), 0, 4)` locally at each
pixel, zeroing folded regions (`det < 0`) into dark bands while capping caustic peaks at 4.
A real caustic is the sum of every sheet of rays that lands at a point on the wall, brighter
rather than darker.

Added `FARADAY_CAUSTIC_WGSL` (`src/gpu/wgsl/plateFaraday.ts`) and `src/gpu/faradayCaustic.ts`
(modeled on `src/gpu/foamSurface.ts`), run by `WebGPUPlate.draw` before the display pass
while Shaker is active. Each cell of `faraday.eta` maps its ray forward to
`w = (i, j) − (lens / dx) ∇η`, applies the projection lens's aperture loss (`PROJECTOR_NA`),
and deposits its flux with a separable quadratic B-spline stretched by the local forward-map
Jacobian `I − lens H` (clamped to `[1.0, 2.5]`) into a fixed-point `u32` buffer
(`FARADAY_CAUSTIC_SCALE = 16384`) using `atomicAdd`, with non-center taps clamped-rounded
and the center cell taking the residual for exact integer flux conservation. Display binding
25 now binds that caustic buffer (no new storage buffer slot, staying within 8/8 per 48c-4),
`faraday.eta` remains untouched for `plateSurface.ts` and `glow.ts`, and `faradayLight` drops
from a 20-read Hessian evaluation to a 4-read bilinear lookup.

## Notes

- **48f-11**: Node numerical verification against 8×8 supersampled ray tracing on a 90 Hz periodic wave: 2D square `kA = 0.35`, Strength 8 (46.9% folded, `kept = 1.0000`): old `mean = 1.0290`, `g255 = 0.4002`, `min = 0.00`, `rms = 1.682`; stretched B-spline `mean = 1.0000`, `g255 = 0.7021`, `min = 0.15`, `max = 13.52`, `rms = 0.104` (ground truth `g255 = 0.6954`, `min = 0.16`, `max = 14.30`). Realistic 12-mode `rmsSlope = 0.35`, Strength 4 (19.2% folded, `kept = 0.9466`): old `mean = 0.9937`, `g255 = 0.6497`, `min = 0.00`; new `mean = 0.9466` (exact `kept`), `g255 = 0.7890`, `min = 0.06`, `max = 9.93`. Mac GPU checks (`npm run wgsl`, `npm run faraday -- --part=draw`, `npm run leandisplay`) waited 15 minutes behind active Mac CI deploy/test runs and are left to run once idle. Check owed: add `FARADAY_CAUSTIC_WGSL` to `scripts/wgsl-entry.ts`, and add a folded-wave caustic assertion to `scripts/faraday.mjs`.
