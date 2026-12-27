# 38h-16cy-6: a drop of water held in the oil stays held

Ships: 38h-16cy-6

**What was wrong.** Classic lays drops of water inside its big drops of oil. `npm run classicdish` asks that
three quarters of them are still held after five seconds, and on main 12 of 18 were (9 of 16 on its
second plate). None burst or drained. On a plate at rest each one walked to the nearest outside edge
of the oil, a cell or so a second, and went out through the wall.

**The cause.** The oil's tension is held stable by spreading its pull along the edge (`capSpread`). The
spread is a round kernel some cells wide and it heard every edge it reached, whichever way it faced. A
wall of oil between a held drop and the open water has two edges, and they bow opposite ways, so there
the two cancelled: the drop was held by its whole tension on its far side and by a part of it on the
wall's, and was pushed toward the weak side. With sharp edges nothing of the kind happens and the
drop never moves. Film Hold is not the cause (the same with it at 0), nor the software GPU (the Mac
reads the same numbers).

**What changed (`src/gpu/wgsl/fluid/capFace.ts`).** A source counts by how its edge faces the reader's,
(1 + n·n′)/2: all of it along one straight edge, none of it from the edge straight across a wall. Along
a straight edge the spread is what it was, so the bound on the step is too (`capbound`). It is the exact
sum in the same two passes, because a cosine splits into its two parts. Threads and beads are left as
they were. No more textures: the sums are kept as halves in the four there were.

**Where it stops, and why.** Two limits, both read off the first version, which had neither.

- *A drop smaller than the spread.* Its far side was what calmed its near one, so with the far side unheard its oval
  outran the step (5.7 at r 3 on 768², where the step's own bound is 4). The facing fades on an edge that bends
  tighter than the spread (`CAP_TIGHT`); the most any drop comes to is then 3.6 (`capbound`'s new line 11).
- *The finest grid.* Whole up to 768², gone by 1024² at the default Oil Tension, over the same stretch of stiffness
  the deepest glass's spread comes in on (`capRampOf`). At 1024² the spread is 9 cells and more, wider than nearly
  every drop Classic holds, and hearing every edge is part of what keeps that plate calm. With the facing whole there
  `npm run capdome` went red (14 of 36 steps past the carry, 0 on main) and Classic turned into one toothed net by
  eight seconds. With only the first limit its steps held, but the plate moved twice as fast (11.3 cells a step to 5.8)
  and the check's control no longer brought back the fault it is there for. So 1024² is left as it was: a choice for
  the picture, named here and in capFace.ts, and its own item below.

| 384², software WebGPU | before | after |
| --- | --- | --- |
| Classic's held drops at five seconds, plate 1 | 12 of 18 | 18 of 18 |
| plate 2 | 9 of 16 | 16 of 16 |
| a still held drop's drift in half a second, 8 cells of oil left | 0.33 cells | 0.07 cells |
| 6 cells left | 1.15 cells | 0.28 cells |

On the Mac: `classicdish` 13 of 13 (18 of 18 and 16 of 16 held), `wallhold` 5 of 5, `capdome` 8 of 8. Classic at 1024²,
seed 7, 900 steps: none past the carry, as on main, and the same kind of picture at 0.5, 2, 8 and 15 seconds (about 65
round drops at the end to main's 73, one toothed mass in the middle on both).

New check `npm run wallhold` (the last two rows; the spread as it was fails it).

**Check changes:** no pass mark and no plate. Three checks read the kernels by their text, and that text
moved: `capbound` 5b looks for the new sums (the same bound), `capwave`'s control reads the cell's
kind through `voteAt`, and `opensmooth` waits for `capSpread:rgba32uint` where it was `rgba32float`. `capbound` gains line 11, a drop's own waves,
with two controls (16 of 16).

## Found

- **38h-16cy-6b** (S, open): behind five cells of oil or fewer a held drop of water still walks out (0.98 of a
  cell in half a second at five). The oil's blur reaches three cells in from either side there, so the wall is no
  longer whole oil. It is the grid's, and a finer grid has it at a smaller size.
- **38h-16cy-6c** (M, open): on 1024² the wall's two edges still cancel, so held water still walks out there. Not
  by turning the facing on (above: tried whole, and tried off small drops). What it wants first is a width for each
  place and not one for the deepest glass (38h-16cy-5), so that the spread is narrower than the drops it runs round.

## Notes

- **38h-16cy-5** the wider spread was kept off 768² and coarser because it cost Classic its held drops (4 of 34
  at 384²). That was this same cancelling, so it can be tried there again now.
