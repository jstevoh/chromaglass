# 38h-16cy: a thin wall of oil keeps its tension, so Classic no longer breaks into noise at 1024²

Ships: 38h-16cy

**What was wrong.** On the 1024² grid Classic turned to black and white noise over most of the
plate within seconds. It needs no music, no bubbles and nothing laid on it: the fastest face of
the oil's carry went 2.6, 4.8, 2.1 and then 27, 45, 71 cells a step, capped from step nine. The
Mac app, a local build and a desktop browser with a Pro licence may pick 1024² by themselves on a
one-to-one screen up to 1920x1200, when the machine has the speed to spare; the hosted site stops
at 512² and never showed it.

**The cause.** The oil's surface tension is held stable by spreading its pull along the edge, a
Gaussian 6.9 cells wide at 1024² (`capSpread`, `capFace`). That Gaussian was laid over the grid, not
along the edge, so across a wall of oil thinner than about 20 cells it averaged in the edge on the
other side. That edge faces the other way, so when the wall bends its σκ falls by what this one's
rises: the average is nothing, the wall has no tension left against bending, and it bends until it
bursts. Classic is full of such walls. At 512² the width is 3.4 cells and few walls are that thin.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`).** A source now counts by the way its edge faces,
(1 + c)(1 + T(1 − c)), c the cosine between the two normals: two for an edge facing the same way,
nothing for the one across the wall. The second factor is for small drops, whose circle the first
alone leaves half unread. T is √8r and a quarter at most, r the mean of cos 2θ over the edges in
reach, which the sums already hold. The slowed law (threads and beads) keeps the plain spread. The
sums part into x and y as before, in the four fields a pass may write.

| | before | after |
| --- | --- | --- |
| Classic, 1024², fastest face in 28 steps (step's cap about 45) | 71, capped from step 9 | 4.7, never capped |
| wall of 8 cells, tension at 1024²'s (`npm run capwall`) | every wall bursts, 7.1 cells a step | no wave over 0.07 of a cell, 0.07 cells a step |
| worst wave round a circle, R 3 up, S 30 to 9471 (`npm run capbound` 5f; limit 3) | | 2.99 |

**Checks.** `npm run capwall` is new: four pockets behind walls facing 13°, 103°, 222° and 312°, one
laid three-cornered so a plate with no pull at all fails, and a control with the plain spread back.
A copy with the normal's y part dropped fails it too. `capbound` has 5f and its controls 5g.
`capwave`'s control follows a line that moved.

**Tried and dropped.** Letting a little of the facing edge in (1.5 + c, 2 + c): the noise only came
later, at steps 20 and 15. (1 + c) alone: clean on Classic, but a drop of R 4 at S 241 stands at 5.1
against the step's own 4. A fixed second factor of 0.2: holds to S 400, and 16 on R 3 at S 1073.

## Found

- **38h-16cy** (M, shipped here): Classic turns to black and white noise on the 1024² grid within
  seconds, on every build since at least fbcbcc4.
- **38h-16cy-1** (S, open): a lone drop under about five cells in radius creeps at 1024²'s stiffness,
  0.6 to 1 cells a step at R 4 where it was 0.05 to 0.46 before. It stays round and keeps its oil, and
  from R 5 up it moves as before. Its own pull should not move it at all: the grid's reading of so
  small a circle is lopsided.
- **38h-16cy-2** (S, open): only Classic was read at 1024². Any look with oil walls thinner than about
  20 cells had the same fault, and no nightly check runs a look on 1024².

## Notes

- **53-3k**: `joinpace`'s line 3 was red on main before this and still is, by less: 30 steps a second
  takes 1.059 of 120's seconds on 987f8da9 and 1.050 with this, limit 1.05 (software WebGPU).

Classic's own runaway at 1024², left open by 47p-7c-2w-d-3h and in 53-16s, was this. Phones run the
same solver on smaller grids, where the spread is narrow: the same change, no control of its own to add.
