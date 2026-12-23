# 38r-11b: held press spreads through the sheet's stiffness

Ships: 38r-11b

Replaced the `38r-11` per-node `FINGER_SIGMA` Gaussian suction-hold shortcut in
`src/lib/sheetHold.ts` and `src/lib/sheet.ts` with the linear floating-sheet law.
Total deflection splits into `w = w_held + w_free`, where `w_held` sums the live
presses' exact elastohydrodynamic response carried through the sheet's bending
stiffness `D`, hydrostatic weight `ρg`, and film mobility `M = h₀³/12μ`
(`sumHeldSheetModes`, reusing the sheet's existing `ur`/`ui` scratch buffers and
a single quadrant buffer `holdPlate`). The film's Stefan suction keep then acts
only on the unheld deflection `w_free = w − w_held` (`applySprungSheetHold`,
writing `w_held + keep · (w − w_held)` with odd rim symmetry), while `held`
continues to take the shader's unconditional spring step.

Measured on node (`SHEET_NODE=1 npm run sheet`, 192×192 plate, `SP = 0.00048`):

- 6c (PR #2018's `--owed=hold2` formula, 9 steps sprung vs unsprung):
  - Before: `water def 98.12%, water full 99.39%, the default oil def 97.18%, the default oil full 98.98%, glycerine def 97.95%, glycerine full 99.20%` (2 misses)
  - After: `water def 100.00%, water full 100.00%, the default oil def 100.00%, the default oil full 100.00%, glycerine def 100.00%, glycerine full 100.00%` (0 misses)
- 6b (9 steps sprung vs `stampedVolume`):
  - Before: `water def 98.25%, water full 74.93% (capped, 99.39% of its own), the default oil def 97.48%, the default oil full 97.32% (capped, 98.98% of its own), glycerine def 100.37%, glycerine full 101.65%`
  - After: `water def 100.13%, water full 75.39% (capped, 100.00% of its own), the default oil def 100.32%, the default oil full 98.33% (capped, 100.00% of its own), glycerine def 102.47%, glycerine full 102.47%`
- 8b (released dent spring share with a live press elsewhere):
  - Before: `water 25 cells 1.25% against 1.97%, the default oil 25 cells 4.31% against 4.78%, glycerine 25 cells 6.00% against 6.26%, water across the plate 1.96% against 2.40%, the default oil across the plate 4.54% against 4.84%, glycerine across the plate 6.09% against 6.42%`
  - After: `water 25 cells 1.63% against 2.20%, the default oil 25 cells 4.76% against 5.13%, glycerine 25 cells 6.31% against 6.59%, water across the plate 2.14% against 2.57%, the default oil across the plate 4.94% against 5.19%, glycerine across the plate 6.54% against 6.76%`

## Found
(none)

## Notes
- **38r-11c**: `hold2` (6c) landed on `origin/main` in #2018 and is now removed from `scripts/checks.json` (`npm run sheet -- --owed=hold2` → `npm run sheet`), passing `14/14 ok` with all six 6c rows at `100.00%`. `scripts/sheet.mjs` is untouched; tightening 6b (3% to 2%) and 8b (above 0.5) stays with Claude Code per `docs/plan/needs/38r-11c-sheet-bars.md`.
- **38r-11b**: `src/lib/sheet.ts` is smaller than on `main` after moving the unheld spring branch into `applySprungSheetHold`. `src/lib/README.md` now lists `sheetHold` and its four exports (`recordHeldRems`, `sumHeldSheetModes`, `copyPlateQuadrant`, `applySprungSheetHold`).
