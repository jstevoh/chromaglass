# A grid move on the curved dish keeps the gap, so its first step makes no oil

Ships: 42a-9

On the curved dish (42a-1) a regrid's first step made oil: +0.804% of the volume in the cloud
lab, none on the flat dish. The cause was the gap, not the beads or the resample: the new
solver started at the flat cover gap and its first step laid the dome's rest outright, under a
share carried whole. The oil's volume is the share times the gap, so laying a gap that thick
under it made oil, and a pressed plate also sprang back to rest across a move (the middle
third's gap 0.558 of its rest before, 1.000 after, +79%).

`FluidCover` (src/gpu/fluid/cover.ts) now carries the squeeze texture (the gap, its rate and
what it owes) through `handOver`/`takeOver` like the other fields, with the curve, groove and
cover it was laid for, so the new grid starts on the old grid's gap and only re-primes the
volume carries. A keep against a lost device (`handOver(at)`, any `at` above 0) and a solver that never laid a gap carry
nothing new.

- **oilkept**: 4 of 5 before (ask 5 owed with `--owed=lay`), now 5 of 5 with no owed line.
  Ask 4 asks the gap too: 0.4516 of its rest before the move, 0.4524 after the first step
  (+0.179%, within 0.5%; before the fix it laid the rest, +79%). Ask 4's "what the move
  carries" reads the volume, as ask 1 does: -0.001% (its area and beads +2.871%, which a bead
  folded into a thin cell's share adds and the volume does not). Ask 5 +0.018% (bar 0.020%;
  main +0.804%).
- regrid 7/7, gridmove 5/5, solverlay 8/8, gridiso 4/4 in the cloud lab.

## Found

- **42a-9b** (S): a lost-device keep (keep.ts) still comes back at the flat rest and re-lays
  the dome on its first step, as a regrid did before this. Carrying the gap there needs the
  keep's CPU copy to hold the squeeze texture too.
- **42a-9c** (S): the ask 5 margin is thin (+0.018% against 0.020%, cloud lab). Read it on
  Metal before the bar is called comfortable (docs/plan/needs/42a-9-dish-regrid-air.md).

## Notes

- **42a-8** ferrokick: the glass now springs back to the dish's own rest, as the app's press
  does (it passed curve 0): the pool's drift went 0.00148 → 0.00109 in, still over the 0.0005
  bar, so it stays red and open. Two causes ruled out in the cloud lab: the dome's pull
  (`domeCurve` forced off: 0.00109 to five places, so it is not that) and the grid (384²:
  0.00103). Quasi-static Stokes squeeze on a one-parameter gap is reversible, so what is left
  acts in time while the pool is held out (the ferro's own tension or the squeeze's owed lag
  are the next to switch off alone). The bar stays.
- **42a-7** keepliquid did not finish in 20 minutes on lavapipe, and oillaid needs a build; both
  are for the Mac reading in the needs file.
