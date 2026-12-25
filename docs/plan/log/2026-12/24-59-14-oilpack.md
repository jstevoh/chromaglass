# 59-14: oil stays at or below full in grooved glass channels

Ships: 59-14

With Grooved Glass at 1 and Oil Tension at 0.9, oil packed past full inside the winding channels
(`mix.r` up to 1.8280 at 128² and 7.9759 at 512² after 150 steps, hitting the ±8 guard at 512² and
losing 0.19% of its volume).

An ablation of `stepMixStage` isolated the packing to `mixAdvectSub` and the flow faces it reads:
skipping advection kept `maxC = 1.0000` (128²), while running `mixAdvectSub` alone packed oil to
4.0382 (128²) and 17.9677 (512²) with volume conserved. On step 1 at 128² cell `(65, 63)` held
`c = 1.0` with all four neighbours at `1.0`, yet `∇·(hu)Δt/h = -0.00493` packed it to `1.00493`.
The channels (1.65× cover gap) and land (0.35×) create a 105× jump in Hele-Shaw conductance
(`M ∝ h³`) across 2-cell walls repeating across the plate. The thin solve's plain geometric
multigrid V-cycles diverged on that jump (`128²` step 1 `max|∇·(hu)|Δt/h`: 0.016 at 2 cycles,
0.040 at 8, 0.372 at 16, 35.48 at 32; `7.24e37` after 15 steps). Flat glass stayed at `1.0000`
(`max|div| = 0`), and level-by-level `onePass = true` matched `hsTail` bit for bit.

Wrapping the V-cycles in the solver's existing FCG(1) Krylov step and two extra cycles
(`thinSolve.ts`, already used for the chemical garden's walls) when `glassGrooves > 0` fixes the
divergence with no clamp, no deleted oil, no new buffers or kernels, and zero extra dispatches on
plain glass. `GARDEN_CYCLES` moved into `thinSolve` so `src/gpu/fluid/passes.ts` stayed under its
size ceiling while preserving the `THIN_KRYLOV = false` control in `gardenpump.mjs`.

| `npm run oilpack` (150 steps, Metal) | before | after |
|---|---|---|
| 128² grooved `maxC` (peak) | 1.8280 (1.8789) | 1.0000 (1.0003) |
| 128² grooved `max\|div\|` | 5.79e-2 | 5.24e-6 |
| 512² grooved `maxC` (peak) | 7.9759 (7.9759) | 1.0000 (1.0005) |
| 512² grooved `vol` | 0.99808 | 1.00000 |
| 512² grooved `max\|div\|` | 1.65e+0 | 7.11e-5 |
| 128² plain control `maxC` | 1.0000 | 1.0000 |

`npm run grooves` passes 8/8 (plain glass untouched bit for bit, channels 4.04× faster, oil volume
1.0000 at both 192² and 128²).

## Notes
- **59-12**: may benefit from checking whether the 256² crosshatch was the same diverging thin
  solve on grooved glass; not measured in the app here.
- **59-14**: `mixAdvectSub` alone (`-ch-phase-relax`) with FCG(1) + 4 cycles also held `maxC` at
  1.00002 (128²) and 1.00125 (512², peak 1.00308).
