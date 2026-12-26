# 9aa: the maze's "no grid through it" lines count a grid, not the walls' rounded tops

Ships: none

**What was wrong.** `npm run physics` was red on main on "with the black solid, no grid through it",
0.0242 against a bar of 0.01, and `npm run maze`, which has the same line at 512², read 0.0184. There
is no grid on either plate. The line took the ferrofluid less a blurred copy of itself, and a blur
also lowers the top of anything rounded. When 9h gave the walls their real, thinner width and 9aa kept
their edges, a wall became seven cells across, nearly all rounded top, and that is what was counted.
It had stopped measuring a grid at all: with the grid put back, the old reading was 0.0226, a little
less than the clean plate's.

**What changed.** The same difference is taken twice (`gridInside`, `scripts/mazegrid.mjs`). A rounded
top's curvature changes slowly from cell to cell, so the second pass cancels it; a grid is as rough
after the first pass as before. It is doubled, so that lines two to four cells apart along either axis
read at least what they read before, and the bar stays at 0.01. Cracks up to two cells wide are closed
before the inside is found, or a very deep grid would count as edges and take itself out of the
reading. Both checks read it, and nothing under `src/` changed.

A new line in `physics` builds the solver with the grid put back (`GRID_BACK`) and must read past the
same bar on every run, so the line can no longer go blind unnoticed.

**Measured** on a Mac's GPU, bar 0.01. The grid is held off by two things: `phaseAdvect`'s Rhie–Chow
correction and `phaseSeparate`'s grid filter.

| | old, 256², 480 steps | new, 256², 480 steps | new, 512², Detail 0.5, 240 steps |
| --- | --- | --- | --- |
| as it ships | 0.0242 | **0.0063** | **0.0040** |
| without both | 0.0226 | **0.0228** | 0.0163 |
| without the filter | 0.0460 | 0.0464 | 0.0076 |
| without the correction | 0.0178 | 0.0043 | 0.0103 |

`npm run physics` 21/21 in 14 s (it was 19/20), `npm run maze` 4/4 in 10 s (it was 3/4). Drawn in
software the first column of new readings is the same to 0.0001 where both were taken.

## Found

- **9aa-8** (S, open): losing the Rhie–Chow correction alone is only just caught. At 256² the grid
  filter mops up what the flow prints and `physics` stays green (0.0043); `maze` reads 0.0103 against
  0.01. A line that sees it plainly: at 120 steps, counting only cells whose whole nine by nine is
  ferrofluid, it read 0.0029 without the correction and 0.0003 with it (software, one run each). It
  needs its own bar, from readings on a Mac.

## Notes

- **9aa**: the new reading still climbs as the walls thin (0.0011, 0.0035, 0.0053, 0.0063 at 120, 240,
  360 and 480 steps, 256²). A change that makes the maze's walls thinner than seven cells will raise it
  with no grid there; look at the plate before blaming the projection.
