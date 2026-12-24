# 38h-16f, 38h-16k: off-thin-gap airExclude acts on air change and keeps displaced dye

Ships: 38h-16f, 38h-16k

Off the thin gap, `airExclude` multiplied the dye by `1 - bubbleClear * air` on every step, so a
still ball filling a third of a dyed column drained to nothing in about a second (`0.3784` at step 2,
`0.0000` at step 120 in the lab) and deleted every unit of dye it removed (`-1.954%` of the plate).
In addition, `macCormack` applied its semi-Lagrangian divergence Jacobian `exp(-disp * div(v))` to
the air-arrival source divergence that `project()` already placed in `vel`, removing another 14.9%
at `dt = 0.004` (27.6% at `dt = 0.016`) before `airExclude` ran.

Now:
- `airExclude` (`src/gpu/wgsl/fluid/gap.ts`) compares `lNow = 1 - clear * now` against
  `lWas = 1 - clear * was` from `air.field` and `air.prev`. It keeps `lNow / lWas` when air grows
  (and `0` when `lNow <= 1e-5`, so a 100%-air cell stays empty even if advection pulls dye across its
  rim), and keeps `1` when air sits still or shrinks. A still ball therefore holds `1 - share`.
- Displaced dye (`here - stay`) is not deleted: it is accumulated in fixed point
  (`AIR_DISP_SCALE = 16384.0`) into a lazily allocated `dispBuf` along the outward radial direction
  encoded in `air.gb` (split four ways at the exact centre) across the first 4 distinct free-liquid
  cells outside the pocket, and `airExcludeDeposit` adds it back into `dye` while atomically
  exchanging each slot back to `0`.
- `macCormackAir` (derived from `macCormack` via `macCormackAirKernel` in `gap.ts`) runs on the
  main dye field only when `!thin && air.any && airPush > 0 && bubbleClear > 0.001`, subtracting
  `airPush * clamp((aNow - aWas) * invDt, -40, 40)` from `div` so the outward velocity still bows
  stripes around a fresh pocket without double-counting the displacement in the Jacobian.

## Notes
- **38h-16f** Moving full pocket bow-wave pileup (off thin gap): sliding a full pocket across a uniform
  plate with zero diffusion piles the swept strip into the 4-cell band immediately ahead of its
  leading edge (hitting the `6.0` cap in `decay` after 60 steps). The head stays empty (`0.0000`)
  after clamping `lNow <= 1e-5` to `keep = 0`, and `total` drifts `+2.294%` from `macCormack`'s
  residual divergence across the sharp bow wave.
- **38h-16f** `src/gpu/fluid.ts` (`98,838` bytes) and `src/gpu/fluid/passes.ts` (`102,247` bytes) both remain
  under the 100 KB (`102,400` byte) limit.
- **38h-16f** Check owed: `38h-16f still-ball dye` (measured via throwaway `scratch/airdye.mjs`).
