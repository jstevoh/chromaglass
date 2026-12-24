# 38r-11b: held press spreads through the sheet's stiffness

Ships: 38r-11b, 38r-11c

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

Carried over `main` on 2026-12-24 (the branch had fallen behind and conflicted), and 38r-11c's
check lines are written in the same PR, since this build is what they waited on:

- **8b's bar goes from a half to seven tenths of the spring's share.** The Gaussian hold read its
  worst row at 63% (`water 25 cells 1.25% against 1.97%`), the built hold reads it at 74%
  (`water 25 cells 1.63% against 2.20%`), and seven tenths sits between the two, four points
  under the built reading. Control: the tightened script over `main`'s two sheet files prints
  `12/14 ok` and fails exactly 6c (`the default oil def 97.18%`, `glycerine def 97.95%`) and 8b
  (`water 25 cells 1.25% against 1.97%`); over the built hold it prints `14/14 ok`.
- **6b's bar against the stamp stays 3%, and its label and comment now say why.** With no spring
  at all glycerine's dent settles to 102.47% of the stamp in the same nine steps, so 2% against
  the stamp would fail a hold that is exact. The 2% the plan row asks for is 6c's, read against
  the dent's own volume with no spring, and it is a plain bar now that `--owed=hold2` is out of
  `scripts/checks.json` (all six rows `100.00%`).
- `docs/plan/needs/38r-11c-sheet-bars.md` is answered by the two lines above and deleted.
- **Two new lines, 6d and 6e, for what a skeptic pass on the changed bars found still green.** Six
  faults were planted one at a time in `src/lib/sheetHold.ts`, against the 14 lines above. Two
  went red: the held share halved (6c and 8b, `12/14 ok`), and the hold summed at the mirrored
  place, x and y swapped (8b alone, `13/14 ok`, its water row at 0.685 of the spring's share, which
  the old half would have passed). Four stayed at `14/14 ok`: the hold kept for the newest press
  alone, every even x mode dropped from the held sum, a lift inside a step treated as held
  throughout, and a hold that lapses once a press is 0.16 s old. 6c presses once, at the middle of
  the plate, where every even mode is zero and x reads the same as y, and every row stepped at a
  60th, so a finger always lifted on a step's edge.
  - **6d holds two fingers down at once, off the middle**: a press at (0.30, 0.42), three steps,
    another at (0.70, 0.55), six more, and each dent is read against the same steps with no
    spring, to 6c's 2%. Built:
    `water first 100.00%, second 100.00%, the default oil first 100.00%, second 100.00%, glycerine first 100.00%, second 100.00%`.
    The newest press alone held: the first dent reads `96.97%`, `96.61%` and `96.03%`. The even x
    modes dropped: glycerine's two dents read `97.47%` and `97.36%`. The hold mirrored: the default
    oil's read `96.57%` and `96.00%`, glycerine's `94.67%` and `96.45%`. `main`'s Gaussian hold:
    `water first 97.91%, second 98.97%, the default oil first 97.12%, second 97.70%, glycerine first 97.92%, second 98.43%`.
  - **6e lifts the finger inside a step**: at a 50th of a second the eighth step crosses the lift
    at 0.15 s, and the dent must be within 0.2% of the same step cut at the lift (the held piece,
    then the released piece, each on the spring's share for its own length). Built:
    `water 100.018%, the default oil 100.026%, glycerine 100.031%`. The lift treated as held
    throughout: `water 100.753%, the default oil 100.664%, glycerine 100.643%`.
  - With both lines the built hold prints `16/16 ok`. The plants print `15/16 ok` (the newest
    press alone: 6d), `15/16 ok` (the even modes: 6d), `14/16 ok` (mirrored: 6d and 8b) and
    `15/16 ok` (the lift: 6e); a hold that sums nothing prints `12/16 ok` (6b, 6c, 6d and 8b), and
    `main`'s Gaussian hold `13/16 ok` (6c, 6d and 8b). The lapsing hold still prints `16/16 ok`:
    38r-11e below.

## Found
- **38r-11d** (S, open): `npm run sheet`'s 8b has a floor and no ceiling. It asks that an earlier
  dent settles by at least seven tenths of the spring's share while another is pressed, and
  nothing stops it settling faster than the share (the six rows read 74% to 97% of it today). A
  hold that sums nothing does fail it (`water 25 cells 1.29% against 2.00%`), so the floor is not
  blind; give it the ceiling too (no more than the share, with a tolerance set from the pressed
  dent's rim at that distance), and write the share per liquid as a number, since it is read on a
  run whose own press went through the same hold and so moves with it (2.20% built, 1.97% on the
  Gaussian hold, for water at 25 cells).
- **38r-11e** (S, open): a hold that lapses once a press is 0.16 s old leaves all 16 lines of
  `npm run sheet` green (planted in `src/lib/sheetHold.ts`: `16/16 ok`), because every press in
  the check is held for a kick's 0.15 s (`KICK_HOLD`), the only hold the app asks of the sheet
  today (`src/sim/stepping.ts`). When a longer hold reaches the sheet (a finger resting on the
  plate, not a kick), add a row that holds past a kick's length and reads the dent against the
  same steps with no spring.

## Notes
- **38r-11c**: shipped here. `hold2` (6c) landed on `origin/main` in #2018 and is out of `scripts/checks.json` (`npm run sheet -- --owed=hold2` → `npm run sheet`); `scripts/sheet.mjs` 8b asks seven tenths where it asked a half, and 6b keeps its 3% against the stamp with the reason written beside it. The owed line's own machinery (`owedCheck`, `OWED_IDS`) stays in the script, as the other checks keep theirs once an id is built.
- **38r-11b**: `src/lib/sheet.ts` is smaller than on `main` after moving the unheld spring branch into `applySprungSheetHold`. `src/lib/README.md` now lists `sheetHold` and its four exports (`recordHeldRems`, `sumHeldSheetModes`, `copyPlateQuadrant`, `applySprungSheetHold`).
