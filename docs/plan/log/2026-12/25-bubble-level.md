# The dye a bubble displaces goes into the liquid's level, not into a band beside it

Ships: none

`npm run bubbleround` went red on main with the 7:34 PM sweep of 12-24: "the 1.5 cell bubble's ray
92 goes from 2 to 42, no edge to read". Run bare against bare, the commit before PR 2110 passes
every rim line and PR 2110's own commit throws; PR 2087 is not in it. The check is right. PR 2110
(38h-16f, 38h-16k) stopped the air exclude stage deleting the dye a bubble displaces, which was
the true half of it, and then put that dye into the four cells beside the pocket. Liquid beside a
fresh bubble read up to 8.07 against a pool of 2.99, so the plate drew a dark collar exactly where
the round check reads its lit side. A drifting bubble left its wake empty and pushed a pile of 8.6
ahead of it, and a popped bubble's hole stayed at 0.00 until the flow happened to close it.

A bubble in a shallow layer does not pile liquid beside itself. Water it displaces raises the
layer's level, and the level evens out across a 4-inch dish in well under a frame (a shallow-water
wave crosses it in about a twentieth of a second). So `airExclude` now takes that limit: two small
compute kernels (`airLiftTiles`, `airLiftFold`) sum over the plate the dye that air displaced this
step and the dye still in liquid, and every liquid cell rises by the same share. Air that leaves a
cell this step (a bubble moving on, or popping) gives liquid back: the cell fills from the liquid
its eight rays find round it (`airRing`), and the plate's level falls by what it took. `Air.leaving`
keeps the stage running for the one step after the last bubble pops, which is when its hole fills.

With the GPU doing the whole account, the app's older half on the CPU was a second answer to the
same question and is deleted: `FluidSimulation.depositBubbleRims` and `fillPoppedHoles`,
`src/lib/bubbleDye.ts`, `DeltaRows.rim`, and `npm run pops`, the check of that CPU code alone.

Measured in the lab (software WebGPU, 192 cells, Thin Gap off, which is the only place this stage
runs):

| | main | this PR | bar |
|---|---|---|---|
| `bubbleround`, the rim lines | throws, no edge to read | all pass: spread 0.48 px, 0.19 px off | 1.5 px, 1 px |
| deepest cell beside a fresh bubble, of the pool | 1.81 (2.7 in a crowd) | 1.003 | 1.25 |
| a popped bubble's hole the step after, of the pool | 0.00 | 0.93 to 0.97 | 0.9 |
| a drifting bubble's wake, of the pool | 0.00 | 1.05 to 1.10 | 0.9 to 1.15 |
| plate total, bubble arrives and sits | +0.010% | +0.010% | 0.03% |
| `bubbleair` whole / pop totals | owed | 0.030% / 0.029% | 0.1% |
| `bubbleair` hole fills back | owed | 0.978 | 0.5 |

`npm run bubblelevel` (new, lab48, 17 lines, about 3 minutes) holds the middle four rows, with
three controls that must fail clearly: a planted pile, the wake's fill taken out of the kernel, and
`leaving` returning false. It reads each colour channel and the density on its own, asks for each
of its four bubbles, and holds the drift's total under 0.15% (0.057% measured) while `bubbleair`'s
0.1% drift line is owed. One review of the check found no false green and seven loose places; all
seven are closed in it. `npm run bubbleair` no longer counts four of its `oldplate` lines as
owed, because they hold; its bars and inputs are as they were, and the drift line stays owed.

`bubbleround` still exits 1 on one line, "in oil, no grid in the relief by a bubble" (8.8 against
8). That is 19ak-59, red before PR 2110 as well, and not this PR's.

## Found
- **38h-16v** (M, Claude, open): the level is quasi-static, which is a shortcut for speed. The
  wave that evens the level is not drawn, a popped hole is full on the step the air leaves (a real
  one closes over a few hundredths of a second, with an inrush), and the wake's fill is the plate's
  mean displaced colour, so two bubbles drifting through different colours share their wakes'
  colour. A drifting bubble's wake reads 1.05 to 1.10 of the pool where 1.00 is right. Replace with
  a height field the solver carries (shallow water over the plate), which gives the wave, the
  inrush and the right colour at once.
- **38h-16w** (M, Claude, open): the carries move the dye's column, not its concentration, through
  the flow the arriving air pushes, so a drifting bubble makes a little dye each step: +0.120% over
  `npm run bubbleair`'s drift against its 0.1% bar, the one `oldplate` line still owed. The
  solver's to mend (carry dye per unit of liquid where air shares the column), not the exclude
  stage's.
- **38h-16x** (S, Claude, open): the levelling's edges. The level is held to 2 a step; a channel
  with no dye left outside the bubbles loses what a bubble displaces from it; a hole none of whose
  eight rays finds liquid fills with nothing (a plate that is all air); and the pop of the last
  bubble puts no sink in the projection, so no flow closes on it. None is reached by a look today.
- **38h-16y** (S, Claude, open): the half-float dye (an adapter without float32-filterable, most
  phones) rounds each changed channel up or down at random so the total holds in expectation. The
  lab runs float32, so no check has run that path: give `bubblelevel` a half-float arm.

## Notes
- **15g-8c**: built in part. Off the thin gap the plate's total now holds through a bubble's
  arrival and its pop, the hole fills back, and `depositBubbleRims` is gone. The drift's total
  (38h-16w above) is what keeps it open.
- **19ak-59**: still red, and now the only red line of `npm run bubbleround`, so the check stays
  red on main until it is mended. Wants its own thread.
