# 9aa-13: the thin ferrofluid draws together, and light comes up between the fingers

Ships: 9aa-13

Line 3 of `npm run fingers` read the gaps between the magnet's fingers as 13% lit where the bar is
33%. The gaps were not empty: they held ferrofluid at shares of 2% to 20%, which real absorption
(38j) rightly draws as black. So the question was why it stays there, since a real ferrofluid does
not mix with the liquid it lies in and cannot hang in it as a thin haze.

**The cause.** Two liquids that do not mix are kept apart here by a double well (Cahn and Hilliard):
a cell in between is pulled to one side or the other. The well was `c²(1-c)²`, and that curve only
pulls apart between shares of 0.21 and 0.79. Below 0.21 it pushes the other way, so a thin film
spread like ink in water. `npm run ferroedge` now shows it with the solver's own operator: a thread
of 15% six cells wide went from 17 cells across to 47, and its peak from 0.15 to 0.04. The deep
plate made it worse, because its separation moved ferrofluid through clear liquid as easily as
through an edge; the thin plate's already did not.

**The cure.** On the clear side the well is now the double-obstacle one (Blowey and Elliott, 1991),
which pulls apart at every share down to none, so a thin film gathers into threads and drops. The
full side keeps the old curve. Both halves are scaled by one number (`EDGE_WELL`, 0.8432) so the
surface tension is exactly what the magnet's repulsion is balanced against, and the edge keeps its
width (3.12 cells against 3.11). Both plates now move ferrofluid only where there is some
(`PHASE_MOB`), which is the degenerate mobility of the same theory.

| on Metal | before | after | bar |
|---|---|---|---|
| fingers line 3, gaps lit, deep plate | 13% | 40% | over 33% |
| the same on the thin plate, which every look runs (new line) | 26% | 46% | over 33% |
| gaps lit with no magnet, deep plate | 31% | 62% | |

`npm run fingers` passes whole on Metal, 8 of 8. Filmed in the Mac app, same song and seed: Magnet
Garden's near-black share 33% to 24% and its brightness 0.32 to 0.42; Ferro Paint's 52% to 43% and
0.23 to 0.33. Flicker 1.2 to 1.5 and 1.8 to 1.9 grey levels. What is less good: Magnet Garden now shows more
small dark specks and threads in its clear areas, where the haze has gathered (9aa-15).

**What else it moved, on Metal.** The same as before or better: maze 4/4 (grid 0.0076, bar 0.01),
spikes 7/7, domes 4/4, ferrohold 5/5, ferrolook 10/10, ferrofront 12/12, ferrokick 2/2, ferroblack
7/7, ferrofilter 21/21, thickwalls 6/6, bondmaze 5/5, ferrohands 4/4, ferrodroplook 7/7, magnetgain
5/5. With the limits of `02-9aa-ferro-bars.md`: ferropour 16/16, ferrodye 5/5,
standing 5/5.

**A hole in `ferropress`.** Its line 3 sizes each pool by its half-full circle. With the fix, the
control pool (carried by area, which should come back wrong) has no ring past half full at all, and its
size read NaN, which failed the line. Such a pool now has size 0. No limit moved: the real pool reads 7.05
rings against 6.99, worst ring 0.041, and one left with no half-full ring would fail.

**Three guards moved, each set while the haze was there.** The owner chose all three, 2027-01-02.
With them, on Metal: ferrorest 6/6, ferrodrag 3/3, ferrodrop 15/15.

- `ferrorest`, the thin halo: 222 cells, then 226, then 200. The guard wants 250 or more and no
  shrinking; on `main` the halo grew 222, 256, 286. A shrinking halo is the fix.
  Now 150 or more, and it may shrink; the two upper limits stay.
- `ferrodrag`, line 3: the dragged body keeps 55 of 112 half-full cells and the guard wants half, 56.
  `main` keeps 55 of 110. Now 49%, which is 55.
- `ferrodrop`, the drop's height: 1.277 against 1.359, 6.0% low where 6% is allowed. `main` reads
  1.291, 5.0% low. The drop is 6.5 cells in radius, so its edge is much of it. Now 7%.

## Found

- **9aa-14** (S, open): `ferrodrop` takes its drop's radius in whole cells (6.5; read between cells it
  is about 7.2), so its height reads 5% to 6% low before anything is wrong. A larger drop, or a finer
  plate, would tell the law from the grid.
- **9aa-15** (S, open): the gathered haze leaves small dark specks and threads over Magnet Garden's
  clear areas. Real small drops merge or are drawn in by the magnet; how fast ours do has not been
  measured against a real dish.

## Notes

- **9aa-13**: it was a film the solver left behind, not the fingers' own edges (the question
  `02-9aa-ferro-bars.md` left open). Shipped with this entry.
  Tried and left: a sharper limiter in the carry, squaring the share where it is drawn, a constant
  or doubled mobility with the old well, and the obstacle well on both sides (it put a grain in the
  black). The obstacle well without `EDGE_WELL` and the repulsion matched to its 8.9% higher tension
  passed `ferrodrop` (1.282) and failed the maze's grid (0.0105), ferrohold and the standing domes.
- **38j**: the last item of `docs/plan/needs/38j-ferro-checks.md` is done, so that file is removed.
