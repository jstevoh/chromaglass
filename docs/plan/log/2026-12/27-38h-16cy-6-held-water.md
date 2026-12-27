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

| 384², software WebGPU | before | after |
| --- | --- | --- |
| Classic's held drops at five seconds, plate 1 | 12 of 18 | 18 of 18 |
| plate 2 | 9 of 16 | 16 of 16 |
| a still held drop's drift in half a second, 8 cells of oil left | 0.33 cells | 0.07 |
| 6 cells left | 1.15 | 0.26 |

New check `npm run wallhold` (the last two rows; the spread as it was fails it).

**Check changes:** no pass mark and no plate. Three checks read the kernels by their text, and that text
moved: `capbound` 5b looks for the new sums (the same bound, 15 of 15), `capwave`'s control reads the cell's
kind through `voteAt`, and `opensmooth` waits for `capSpread:rgba32uint` where it was `rgba32float`.

## Found

- **38h-16cy-6b** (S, open): behind five cells of oil or fewer a held drop of water still walks out (0.98 of a
  cell in half a second at five). The oil's blur reaches three cells in from either side there, so the wall is no
  longer whole oil. It is the grid's, and a finer grid has it at a smaller size.

## Notes

- **38h-16cy-5** the wider spread was kept off 768² and coarser because it cost Classic its held drops (4 of 34
  at 384²). That was this same cancelling, so it can be tried there again now.
