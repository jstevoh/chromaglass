# 29a-9: check line for bead velocity across cell edges
Need: check
Item: 29a-9
Waits: check line owed: beads, a drop's speed across a cell edge steps under 0.0001 cells/step
Added: 2026-12-19

`29a-9` replaced nearest-cell (`Math.round`) velocity sampling in `stepPlateBeads` (`src/sim/beadStep.ts`) with bilinear sampling in `src/lib/beadFlow.ts` (`sampleBeadFlow`, re-exported from `src/lib/beads.ts`), matching `BILERP_N` (`p = (bx, by) - 0.5`). Across a steady shear or uniform gradient at ~0.3 cells/step, cell-edge speed discontinuity (`max |Δ²v|`) dropped from `0.006946` to `0.000038` cells/step in shear (`0.0055×`) and `0.002979` to `0.000003` cells/step in gradient (`0.0010×`). Add the regression line to the bead check suite.
