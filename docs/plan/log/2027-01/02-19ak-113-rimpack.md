# 19ak-113: rim packing diagnosis on main (stopped at Mac lock wait)

Ships: none

Step 1 baseline ran on `main` (`8f1dcd166`, Metal). Step 1.2 (per-step decomposition) and Step 1.3
(arms (a)–(d), including PR #2305 `04f5df7bd`) could not run before the 20-minute GPU lock wait cap
elapsed (`appfilm.mjs` held the lock, `#3 of 5` in line). No app code or check was changed; this
log entry records the `main` baseline and static findings so the next run or a cloud session can
finish Step 1 and proceed to Step 2.

Baseline `npm run oilkept` on `main` (`8f1dcd166`, Metal):
- `Classic's dish, its glass kicked every step for 1 s at 256² (read every 6 steps): the oil's volume 16100.3 → 16100.3 → 16100.3 → 16100.4 → 16100.4 → 16100.4 → 16100.4 → 16100.4 → 16100.4 → 16100.4 (laid 16100.3), its largest share 1.02 → 1.05 → 1.09 → 1.12 → 1.06 → 1.03 → 1.01 → 1.01 → 1.01 → 1.01`
- `ok   1. the oil's volume (Σ c·h over the rest gap, and the beads' oil) kept at every read: at worst +0.000%, the last +0.000% (within +0.050%; main -0.415% at 1 s)`
- `FAIL 2. no column packed past full while the beads held oil: the largest share 1.1218 at cell 208,227, 0.4999 of the width from the middle (at most 1.05; main 3.95 in the trough), the beads' oil at most 5725.6 (+35.562% of the oil, at least +0.500%), the tallest bead 69.18 rest gaps at r 0.5000 (past 1, from 0.49), the least share -0.000 (at least -0.25)`
- `ok   3. the glass pressed and the oil spread: laid at rest (the middle third's gap 1.0000 of its own rest, Plate Shape 0.5), the middle third's gap down to 0.451 of its rest (under 0.6), the oil's area 13816 → 17823 cells (+28.998%, past +20.000%): the area a sum of the share reads, which a press should change and ask 1's volume should not`
- `ok   4. a grid move keeps the beads' oil and the gap: at once to 256², pressed, 16100.37 → 16100.37 (+0.000%, the beads 5725.6 → 5725.3); on to 192², the middle third's gap 0.4511 of its rest before (pressed, under 0.6) and 0.4519 after the new grid's first step (+0.178%, within +0.500%), the area through the step -0.107%, the oil's volume over the plate across the move -0.001% (its area and beads +0.000%, not asked), 5725.3 in beads before (each within +0.020%)`
- `ok   5. a grid move and its first step keep the oil: the volume per cell of the plate from before the move (pressed) to after the new grid's first step -0.001% (within +0.020%), Plate Shape 0.5`
- `oilkept: 1 FAIL`

## Notes
- **19ak-113** (`main` `8f1dcd166`, Metal): line 2 peaks at `1.1218` in cell `208,227` at `r = 0.4999` (`< OPEN_RIM = 0.5`), one cell inward from the trough ring (`r = 0.5000`), where `mixVolumed` (`src/gpu/wgsl/fluid.ts`) divides by `h1` with no bead (only `pastOpenRim` cells store overflow in `mixGap`). The peak occurs at read 4 of 10 (around 0.4 s) and settles to `1.01` by read 7. Unresolved lead from static diff inspection (needs arms (a)–(d) and per-step decomposition, not a finding): `git diff 8a6b316f 0fe81d9f -- src/gpu/` shows `0fe81d9f` only added `palmShare` under `if (dg < 0.0 && A.a.y < 0.5)` in `src/gpu/wgsl/fluid/gap.ts` (the old-plate branch), plus passing `handT` (`this.cpuVelTex` or blank) in `src/gpu/fluid/inputs.ts` and `src/gpu/fluid.ts`, while `scripts/oilkept.mjs` sets `thinGap = 1` and `scripts/lab-entry.ts` awaits `l.solver.prepareThinGap()` before step 1. PR #2305 (`04f5df7bd`, `18g-8i`) adds `rimOilFlux` only to `src/gpu/wgsl/fluid.ts` (outside this PR's edit territory) and applied cleanly onto `origin/main` in a scratch worktree; it was not yet run on a GPU. Step 1.2's diagnostic script waited 20 minutes on the GPU lock (`#3 of 5` behind `appfilm.mjs`) and was stopped per policy; all scratch worktrees were removed cleanly.
