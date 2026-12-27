# 62-2f, 62-2g: a loud song no longer sets the liquid racing

Ships: 62-2f, 62-2g

Embers lost half its light about 42 s into a loud passage with the song as loud as before, and its liquid grew
speckles and comb teeth of the grid. Both were one fault, and it was not in the look.

**What it was.** On the show Mac the flow went from 4.3 to 134.7 cells a second (rms) in that minute, the dye's mean
from 0.058 to 0.009, and the picture from 12.0% of white to 2.5%. Taken out in turn on a flow already racing, the
rock, the heat, the puffs and the stir changed nothing. The liquid's own momentum did: with it carried straight in,
93.5 fell to 6.5 in a second and the picture stayed lit. With Turbulence up (the song holds Embers' near 1.35) that
carry is closed on the dish by a solve (19ak-40c), which had eight sweeps a step, warm, sharing the stir's. A closed
carry solved exactly cannot add energy: it is a projection of a trace that only averages. One left to catch up over the
steps after can, because on a fast flow the old changes no longer oppose anything. It fed itself from then on.

**What replaced it.** A multigrid of its own (`src/gpu/fluid/carryClose.ts`), begun from nothing each step and done
inside it. It leaves 6% or less of the change's energy unsolved on every shape tried, and always short, never past.
The stir keeps its own sweeps as they were.

| six whirls at 300 cells a second, left alone, 150 steps (`npm run fastflow`) | before | now |
|---|---|---|
| speed at the end, rms cells a second (carried open: 0.51) | 84.23 | 0.50 |
| most the dye differs from one cell to the next | 4.84% | 2.05% |
| the same of the flow at the end, cells a second | 1.82 | 0.0007 |
| the dish's dye kept | 100.00% | 100.00% |

Filmed on the show Mac, the same loud song at the same two seeds, main at bf00fd6 against this:

| | before, seed 7 | now, seed 7 | before, seed 8 | now, seed 8 |
|---|---|---|---|---|
| picture, % of white, at 30 s | 13.1 | 12.8 | 13.7 | 13.1 |
| at 45 s | 8.6 | 13.5 | 3.5 | 13.6 |
| at 59 s | 2.8 | 12.3 | 2.9 | 12.4 |
| flow in the last 5 s, rms cells a second | 127.8 | 2.4 | 128.1 | 2.5 |
| the dye's mean at 59 s | 0.010 | 0.060 | 0.008 | 0.060 |
| the solver's GPU time a step, 45 to 60 s | 26.0 ms | 8.2 ms | 29.9 ms | 8.3 ms |

The comb is in the stills before (45 s, 59 s) and in none after. The step is cheaper even at 10 to 30 s (11.2 to 9.0 ms,
13.3 to 8.9), because calmer liquid asks for fewer substeps; that is the whole step, not the new solve's own cost.

The new check runs the old solve as its control, and that goes red on every line it should.

## Found

- **62-2h** (S, open): in a long loud passage Embers' burn law alone eases from 1.00 to 0.61 over 70 s (its liquid
  warms and the law is of the difference). It is slow and may be right for coals; ask only if Embers still seems to
  sink once the racing is gone.
- **62-2i** (S, open): closing the carry on every look, not only those with Turbulence up, now has a solve that
  finishes (about 40 small dispatches a step on the lift's grid). Its cost on the show Mac decides it.
- **62-2j** (S, open): with the racing gone, the loudest part of the song is now Embers' calmest: about 2 cells a second
  after 40 s, against 3 to 5 before it. The runaway had been hiding it. Slow is what was asked for; whether loud should
  move more waits on the owner's eyes on the film. 62-2h's easing burn is the first place to look.
- **62-2k** (S, open): Embers is a little darker early in the song than it was (at 10 s 9.8% of white against 12.2, and
  10.0 against 11.2), and the two seeds look more alike, since the old solve was already pushing the liquid by then.

## Notes

- **62-1g**: Glow Ink's threads run together when loud, and its Turbulence is up too, so film it again on this before
  calming its water: the same fault is in every thin-gap look with Turbulence up.
