# On the old plate a bubble pushes the liquid once, and nothing it holds is made or lost

Ships: 38h-16ag, 38h-16z, 38h-16ab

`npm run bubblecarry` was written with seven of its 42 lines owed (`25-bubble-carry-totals.md`): with
Thin Gap off a growing bubble added 0.57% to the plate's dye, and a drifting one took 0.60% of a
poured liquid and 4.5% of a reagent. The cause was one displacement made twice. The projection gives
the flow a source where air arrives and a sink over the plate (the level rising), then the exclusion
lifted all of the same dye again and levelled it; between the two, the carry moved everything at
cell centres, where nothing holds a total. This closes all seven, with no bar or input changed.

**What carries now (`src/gpu/fluid/airCarry.ts`).** On a step where air pushes the flow, the dye, the
poured liquids and the chemistry cross the cells' faces at the velocities the projection made on
those faces, in substeps. What leaves one cell enters its neighbour, so a total is kept by
construction. A cell shared with air hands its amount out per unit of the liquid really standing in
it, so what crosses a bubble's edge has the liquid's own concentration. The hold of 38h-16w and its
kernel (`macCormackAir.ts`) are deleted.

**What levels after it (`gap.ts`, `airLevels.ts`).** The exclusion reads from the same faces how much
liquid the flow left in each cell and how much should stand there, and lifts and levels only the dye
in the difference.

Change in the plate's total, per cent, worst channel (bar 0.1):

| What the bubble does | dye before | now | poured liquid before | now | chemistry before | now |
|---|---|---|---|---|---|---|
| no bubble (control) | -0.003 | -0.003 | 0.000 | 0.000 | 0.000 | 0.000 |
| put-down | +0.055 | 0.000 | +0.006 | +0.001 | +0.038 | 0.000 |
| standing | -0.001 | 0.000 | 0.000 | -0.001 | 0.000 | 0.000 |
| popped | +0.053 | 0.000 | +0.006 | -0.001 | +0.038 | 0.000 |
| the pop alone | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| put-down, r 0.04 | +0.033 | 0.000 | +0.010 | -0.001 | -0.012 | 0.000 |
| drift, since | -0.019 | 0.000 | -0.601 | +0.003 | -4.283 | 0.000 |
| slow drift, since | -0.017 | 0.000 | -0.785 | +0.007 | -4.534 | 0.000 |
| growth | +0.573 | 0.000 | -0.402 | +0.001 | -0.339 | 0.000 |

**Where the dye is, not only how much (`npm run bubblelevel`, 1.00 is the pool's own level).** The
first version of this passed every total and failed that check: the rim a popped bubble leaves
piled up to 1.32 and the wake of a drifting one thinned to 0.88 (bars 1.25 and 0.90). The donor divided by the
liquid that was scheduled to stand in the cell at that substep, which is not what the clamped source
had left there. Divided by what is really standing, a fresh bubble's rim peaks at 1.005, the popped
one's at 1.074, and the wake is 0.906 to 1.029. The wake's low end is near its bar;
it was 0.912 before.

**What the owner will and will not see.** Every look has Thin Gap on, and the thin gap has carried across
faces since 38h-16f. This mends the plate for a look or a saved preset with Thin Gap off.

**Failed, not to be built again.** The first donor above. The face sums worked out inside the ray loop
that fills a popped hole (`airRing`): WGSL pastes a function in at each call, and the build ran the
lab out of memory; one pass that writes two numbers a cell (`airLevels`) costs one build. The five
carries in `25-bubble-carry-totals.md`.

## Found
- **38h-16ap** (M, Claude, open): the levelling that is left is a shortcut. If the flow's source were
  exact there would be nothing to level. It is clamped at forty a second (`AIR_RATE_MOST`), so a
  bubble put down whole in one step is pushed out only in part; its sink is spread over every cell and
  not by the liquid in it; and on the step the last bubble pops there is no push at all, so the hole
  is filled from the ring round it. Make the source the air's real rate, weight the sink by the
  liquid, and push on the pop, and `airExclude` can go. 38h-16v's height field is the other way there.
- **38h-16aq** (S, Claude, open): the levelling moves the dye alone. What the flow leaves of a poured liquid or a
  reagent under air (the part the clamp cuts off) stays there: counted in the total, drawn as nothing
  while the bubble stands, back in the open when it goes. Either level them with the same two numbers
  a cell, or close it with 38h-16ap. `npm run bubblecarry` reads totals and does not see it.
- **38h-16ar** (S, Claude, open): `npm run bubblelevel`'s wake line has 0.006 to spare (0.906 against
  0.90) and had 0.012 before. The thin place is the cell the bubble has just left. Read it at 384
  cells, where the bubble covers more of them, before anyone changes the drift.

## Notes
- **38h-16z**: the one in `25-bubble-carry.md` (the carry of the other fields), not the rig of
  `25-38h-16e-pocket-air-volume.md`, which has the same id and stays as it was.
- **38h-16aa**: closed by this. A bubble put down whole added 0.055% to the dye and adds 0.000% now.
- **38h-16ad**: still open. `bubblecarry`'s drifting bubble moves every channel cell by cell, which a
  lost push would not do, but no line reads the flow going round it on the old plate.
- **38h-16aj**: still open, untouched: with Oil Bodies on the fields already crossed faces.
- **46j-4b**: the dye the Mac still reads under its bubbles (1.25 against 0.99) is on the thin gap and is
  not this fault. The reading is in its needs file.
- **38h-16b**: `npm run bubbleair`'s line for a bubble shrinking in the oil was red on main for passing
  (0.983 to 0.996 of the pool, bar 0.98 to 1.02) while listed as owed; this change does not move it.
  It is held now. The same bubble in water still reads 0.940 to 0.980 and stays owed.
