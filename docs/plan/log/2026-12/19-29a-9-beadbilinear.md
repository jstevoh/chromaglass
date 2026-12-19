# 29a-9: a drop reads the flow bilinearly across cell edges

Ships: 29a-9

`stepPlateBeads` (`src/sim/beadStep.ts`, extracted from the old bead loop in `LiquidVisualizer.tsx`) sampled the solver's downsampled velocity readback (`readVx`/`readVy`, 192×192) at the nearest rounded logical cell (`Math.round(bx)`, `Math.round(by)`). As a drop moved across a cell boundary (`i + 0.5`), its velocity held constant inside each cell and jumped by the full cell-to-cell difference in one step.

`src/lib/beadFlow.ts` now exports `sampleBeadFlow(vx, vy, gridSize, bx, by, scale, out)` (re-exported by `src/lib/beads.ts`), which samples the velocity bilinearly over the four enclosing cell centers at `(bx - 0.5, by - 0.5)` clamped to `[0, gridSize - 1]`, matching `BILERP_N` in `src/gpu/wgsl/fluid/shared.ts` with zero per-step allocations and non-finite input rejection. `stepPlateBeads` (`src/sim/beadStep.ts`) now calls `sampleBeadFlow` instead of `Math.round`. The phone runs the same `beads.ts` and `beadStep.ts`, so nothing on screen changes apart from smoother drop motion.

Measured with `scratch/measure-bead-flow.mjs` (a drop carried across a steady shear and a uniform velocity gradient at ~0.3 cells/step, `origin/main` → branch):
- Steady shear across `y`: `max |Δv| 0.006946, max |Δ²v| 0.006946` → `max |Δv| 0.001815, max |Δ²v| 0.000038 cells/step` (cell-edge jump `max |Δ²v|` 0.0055× of main).
- Uniform gradient along `x`: `max |Δv| 0.002979, max |Δ²v| 0.002979` → `max |Δv| 0.000886, max |Δ²v| 0.000003 cells/step` (cell-edge jump `max |Δ²v|` 0.0010× of main).

## Found
None.

## Notes
- **29a-9**: `docs/plan/29-ferro-drop.md` named `beads.ts` from before 19ai-10 extracted the frame-loop bead step into `src/sim/beadStep.ts`; `BeadField.step` still accepts a generic velocity callback while `sampleBeadFlow` in `src/lib/beadFlow.ts` (re-exported from `src/lib/beads.ts`) replaces `sampleBeadCell` in `src/sim/beadStep.ts`.
- **29a-9**: Check line owed is filed in `docs/plan/needs/29a-9-beadbilinear.md`.
