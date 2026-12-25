# 13-native-1h-2i: the square steps along the oil's edges

Ships: 13-native-1h-2i

With the wall fed its true 3840x2160, every edge of oil on it stood in square steps about eight pixels
each: one cell of the 512² grid. They were in the liquid, not in the picture. The display reads every
field smoothly between cells, a drawn circle comes back round through it, and the lay is smooth too.
The steps grew in the solver, in Classic's first three.

What grew them was the oil's surface tension following three different laws along one edge: a body's (its
whole pull), a thread's (slowed, 47z-2d) and a held film's (its whole pull, spread by a third field,
47p-7c-2w-d-3f). Every cell read for itself which it was, and a rim passes from one to the next many
times. Where the law changes the pressure jumps, the jump pushes one cell of the rim out past its
neighbour, and the tension that should take the tooth back is the thing the two laws disagree about.
A real rim has one tension all the way round.

So the held film has no law of its own now. Film Hold's push is a pressure in the film, so it is laid where
the tension is, at the same face, as one more term of the edge's own pressure jump. It was a force at the
cells before, and two forces that nearly cancel do not cancel when they are read in two places. Which law an
edge has, a body's or a thread's, is voted by the edge round it, on every grid from 384² up. The vote is the
last step's, and a first step has none: `npm run pinch` caught it (4 of 6), because with no vote every edge
took the whole pull, threads too, and one such step drove eight thin threads' waves at five steps from
0.16-0.23 of their radius to 0.04-0.46. So a first step lays its tension twice, the first only to be voted
on, and the threads read what they read before the change to the fourth place. Letting the first step's
cells each choose for themselves was tried first and brought the stair back (0.164 / 0.397 at 512²).

`pinch` caught a second thing (5 of 6). A bead that came away from its thread was counted by its width,
found no thread round it, and was handed the whole pull in one step, so a snapped end flared and shed
one-cell specks: 35 bodies at step 105 from a thread that parts into 20. The liquid's tension is the same
before the neck goes and after, so a bead laid with its thread keeps its thread's law until a wide body
takes it in. The four noisy threads then part exactly as they did before this change: 26, 20, 15 and 18
beads at step 105, every one the same size to the cell.

The films' own kind, its walk along the edge and the constants that tuned them are gone.
No control changed, so the phone and the desks have nothing new.

`npm run edgesteps` (new) lays Classic's plate, takes three steps and measures how far the rim strays
from its own smooth line, in cells: the rms over every rim, and the 95th percentile.

| | before | after |
| --- | --- | --- |
| 512², the wall's grid | 0.136 / 0.310 | 0.027 / 0.057 |
| 512², the vote off | 0.155 / 0.383 | |
| 384² | 0.130 / 0.295 (the vote off) | 0.029 / 0.062 |
| round drops, which have no steps | 0.015 | 0.015 |

The vote off is `edgesteps`' own control, at both grids. The solver's other checks (drops, films, flow and
pace) were read on the same code; their readings are in the pull request.

**With 53-16a's fix for Splodascope.** That one landed on main the same evening and touched the same
lines: it narrowed the share of the inward pull that Film Hold gives back, and the films' own law, to true
films, because both had been eating the walls of round pockets. Here neither exists any more, so its film
test went with them, and its other half (a pour's volume is its own liquid's, `mixPour.ts`) is kept whole.
`npm run oilspeckle` on the two together: 6 of 6, at sixty steps a second 1 speck of water, 1 of oil and 4
ragged cells, at thirty 0, 1 and 1 (its bars are 5 and 15; before 53-16a, 144 specks and 204 ragged cells).

**With 59-37b, Lava Lamp's bottle.** That one landed while this waited: a sealed plate on edge now lays its oil's
pull at the faces as the open plate does, at its own step's width where the open plate takes sixty's. The two
join: a bottle's edges take one law each by the same vote, read at the bottle's own step, and Film Hold's push goes
at the faces there too. The joined readings are in the pull request.

## Found
- **13-native-1h-2i-1** (S, open): under S 8 (256² at sixty steps a second) each cell still reads its own
  law, so a 256² grid keeps some of its stair. With the vote on there the plate was livelier: `npm run
  substeps`' plate moved 23.7 grids over sixty steps with 33 cells at the fastest and one step capped,
  against 14.7, 17 and none with each cell's own read. It starts as single teeth where a blob's convex
  corner is voted whole. Why a corner minds at S 3.77 and not at 12.7 is not traced. The stage and the
  desktop open at 512² and the governor's next grid is 384², so this reaches only the smallest grid.
- **13-native-1h-2i-2** (S, open): the wall itself, before and after, at 3840x2160: the picture of an edge
  one to one and the frames a second. Needs `docs/plan/needs/13-native-1h-2i-2-mbp.md`.

- **13-native-1h-2i-3** (S, open): Lava Lamp's two long readings on the joined tension, on a real GPU. In the
  lab its hardest step (512² at thirty) was read beside main for one second of lamp time: the oil kept on
  both, roundness 0.836 against main's 0.829. Two minutes of it takes a Mac. Needs
  `docs/plan/needs/13-native-1h-2i-3-mac.md`.

## Notes
- **53-16q**: the test of a true film (`filmFaces`) is gone with the two laws that asked it; nothing in the
  oil's tension asks which cells are a film's now. What it let go of has no reader left.
