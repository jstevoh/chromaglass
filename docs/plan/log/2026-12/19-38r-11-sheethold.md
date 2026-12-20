# 38r-11: sheet suction keep scaled per node by live press load weight

Ships: 38r-11

While a press is live, `RhythmSheet.step` (`src/lib/sheet.ts`) previously skipped the
suction's keep across every node on the plate (`if (sprung && !pressing)` from 38r-10),
freezing the lip past rest and any earlier dent elsewhere on the dish whenever another
kick pressed.

Added `sheetUnheldWeights` in [`src/lib/sheetHold.ts`](../../../src/lib/sheetHold.ts)
(kept beside `sheet.ts` so `sheet.ts` stays at or below its size on `main`). Before `evolve`
advances and filters `presses`, `RhythmSheet.step` computes each plate node's unheld
fraction `∏_p (1 − share_p · exp(−r² / 2·FINGER_SIGMA²))` (separably in x and y into
preallocated typed arrays, zero per-frame allocations), where `share_p = min(1, (hold − age) / dt)`
is the fraction of the step the press is live. The solve's node keep runs on every sprung
step as `expNear0(lnFree · x³ · unheld)`, while `held` still takes the shader's full step
keep so `held` tracks the GPU plate.

Measured (`scratch/measure-38r11.mjs`, 192×192 plate, `APP_SPRING = 0.00048`, 9 steps after
dent 1 lifts, isolating dent 1 by subtracting a live-press-only baseline):

| case | main (no-press vs live-press suction drop) | branch (no-press vs live-press suction drop) |
|---|---|---|
| default oil, 25 cells (0.35,0.50 vs 0.48,0.50) | 11.91% vs 0.00% (total 77.64% vs 74.62%) | 14.01% vs 14.00% (total 77.82% vs 77.82%) |
| default oil, 143 cells (0.30,0.35 vs 0.85,0.85) | 11.90% vs 0.00% (total 77.56% vs 74.54%) | 13.99% vs 13.99% (total 77.73% vs 77.73%) |
| glycerine, 25 cells (0.35,0.50 vs 0.48,0.50) | 11.33% vs 0.00% (total 65.14% vs 60.68%) | 13.03% vs 14.11% (total 65.25% vs 65.68%) |

`SHEET_NODE=1 npm run sheet`: 11/11 ok on both `main` and this branch.

## Found
- **38r-11b** (S, open): replace the `38r-11` per-node load-weight shortcut (`src/lib/sheetHold.ts`)
  with the real law — the press's load spread through the sheet's own stiffness against the
  film's suction, so a held fingertip balances the suction across the full dent rather than
  only inside `FINGER_SIGMA`.

## Notes
- **38r-11**: with the `FINGER_SIGMA` (5 mm) Gaussian load-weight shortcut alone, a 9-step sprung
  kick (`APP_SPRING = 0.00048`) on `the default oil def` holds `97.00%` of `stampedVolume` in
  `heldNow()` and `97.48%` in `volumeWithin()` (against `98.93%` / `100.32%` on `main`), because
  suction still pulls outside the 5 mm fingertip across the 25 mm dent; check work owed in
  `docs/plan/needs/38r-11-sheet-checks.md`.
