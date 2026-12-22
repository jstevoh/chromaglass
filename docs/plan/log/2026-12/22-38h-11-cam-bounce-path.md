# The lamp ground's reflected ray traces its path per point (38h-11)

Ships: 38h-11

`camBounce` in `src/gpu/wgsl/closeupDepth.ts` previously passed a fixed half-gap (`0.5`) on the lamp ground and a fixed whole gap (`1.0`) on the black ground to `liquidPart`, rather than tracing the reflected ray's path through the liquid at each point across the meniscus (`tB = sin θ`).

Now `camBounce(ground, rimCol, rimS, rimA, tB, R, rho)` computes the exact geometric path length as a fraction of the full gap `2ρ` on both grounds:
- Above the reflection point on the upper meniscus (vertical half-height `a = min(R, ρ)`): `above = (ρ - a cos θ) / (2ρ)`.
- After reflecting at `2θ` from vertical:
  - Past 45° (`cos 2θ < 0`), down to the bottom glass: `below / |cos 2θ|`, where `below = (ρ + a cos θ) / (2ρ)`. Past the pad cone's edge (65.7°), that yields `1.36` full gaps, easing smoothly to `1.0` at the contact (90°).
  - Short of 45° (`cos 2θ > 0`), back up to the top glass: `above / cos 2θ`. (On the lamp ground `padLight` is already 0 there; on black the liquid is its own light.)
- Near 45° where `cos 2θ -> 0`, the path is capped at `64.0` full gaps (about a dish radius at a 2 mm gap) so both laws stay finite.

`liquidPart` also guards `pow(1.0 - a, fracBlack)` against `pow(0.0, 0.0)` when `fracBlack == 0.0` (the top of a pancake touching the glass on black) and `a == 1.0`. The sole call site in `src/gpu/wgsl/plate/bubblesDrops.ts` passes `tB, R, rho`. No exports change; `src/gpu/wgsl/closeupDepth.ts` and `src/gpu/wgsl/plate/bubblesDrops.ts` serve both desktop and phone views through the same plate shader.

## Notes
- **38h-11** (GPU reading pending): `npm run closeupdepth` queued for over 15 minutes behind active deploys on the owner's Mac (`51060603458` then `51069978402`). Non-locked checks (`npm run lint`, `npm run sizes`, `npm run build`, `npm run planlog`) pass, and the exact path curve was verified analytically in Node. A follow-up Mac GPU run is owed to record `npm run closeupdepth` line 2's line before the contact and the lamp ground's contact against the liquid.
