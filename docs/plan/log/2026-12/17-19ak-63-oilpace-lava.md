# 19ak-63 b and d: oilpace back on insoluble oil; Lava Lamp's oil checks run again

Ships: 53-3d-1

**b. `oilpace` (lab21) on a soft edge (53-3d-1).** Since #1632 the oil's mobility is 4c(1-c)
(53-3d, insoluble oil, kept as real physics), so small drops no longer ripen: lines 0 and 3 could
not pass and line 2 read 0 against 0 (small drops kept 1.0000 in all three arms at 6bdb71b).
Rebuilt on what the step still does in its own time: a disc of 20 cells laid with an 8-cell soft
edge narrows with the carry held still (Advection 0; under the carry the same edge spreads into
haze, 53-3j). 256²/60 and 256²/30 narrow 2.196 cells in 1 s (1.000, bar 5%), 384² 1.507 times
that (the sharp-interface law 1.5, bar 10%), and the controls that must fail it do: a mix paced
by steps 0.464, a plan scaled by the grid squared 1.94, the step off 0.000 cells. Σc to 1e-5.
7/7, 7.6 min on SwiftShader (was 22). Line 1 (mixCHPlan in node) unchanged. Tried and dropped:
two discs 4 cells apart joining with Film Hold 0: the carry closes that gap, not the step (it
never closes with Advection 0), so it times the carry (53-3k below); a 6-cell gap never closes;
the step alone creeps a 2-cell gap to 0.5 in 3 s, too slow to time.

**d-1. `lavacycle` threw "oil lost from the plate" since 12-13, not #1632.** #1569 (47p-7c-2w-d-3e)
gave every cell past the rim a trough's bead, a sealed bottle's too, and Lava Lamp's cold wax was
destroyed there: the control with the warm floor taken out held Σc 1094.5 for 10 s at 16581a7 and
fell to 1005.7 at a42afb7 (bisected in the cloud over 276 commits). The bead is kept to the open
dish (lipHolds' sealed flag): 1094.5 again; `oilkept` all ok.

**d-2. `lavaround` threw before measuring since 47p-7c-2w-d-3d.** Its guard control looked for a
select that 3d made one line (`let g = vec2f(-8.0, 8.0);`); it swaps that line now.

On the Air (Metal) at 2aa1f33: `lavacycle` 7/7 (highest 0.66 at 19 s, 0.15 by 40 s, round again
to 0.73; no swelling 0.22 from 40 s, bar 0.25), `lavaround` 5/5 (Σc 4373 for two minutes,
roundness 0.768 against 0.592). Main's own changes since were merged in (12-17) and the lab21
lines re-read in the cloud before merging.

## Found
- **53-3k** (S, open): two discs 4 cells apart (Classic's liquid, thin gap, Film Hold 0) join by
  the carry in 0.93 s at 256²/60 and 1.11 s at 256²/30 (read every step; the step alone never
  joins them), 19% slower at thirty steps a second. Find which pass is paced by steps (the
  carries' substeps, the tension's force a step) and hold it to seconds.

## Notes
- **19ak-63**: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`
  fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%
  (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice
  on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →
  0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half
  full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the
  start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not
  loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,
  older than #1632: 19ak-51 c's.
