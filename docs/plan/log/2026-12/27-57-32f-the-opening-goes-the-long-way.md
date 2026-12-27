# A show opens with its puffs along the long side of the picture
Ships: 57-32f

57-32's films had Embers darker with the puffs aimed down the lean: 27% darker over forty seconds of one song at each of two
seeds, and 9% over another, most of it in the opening. The other three looks were within about 5%.

The rocking axis turns a little with each lean and always set out from the same angle, so the first four leans of every show
went up and down a wide picture, the short way. The puffs now follow the lean, so they did too. Over six made songs
(`playSongs`, the first five seconds on a 16:9 wall) the up-and-down part of the push was 34 to 68% before the aiming, 79 to
87% with it, and 37 to 46% with this. The hand is now turned to the picture's long side until its first lean
(`openRock`, `src/lib/plateRock.ts`), and the axis turns on from there as it did. An upright phone's opens up and down it.

Filmed with the number changed by hand, Embers, seed 7, native app:

| | before 57-32 | 57-32 | turned |
|---|---|---|---|
| Redline, brightness of 255 over 40 s | 24.1 | 17.7 | 22.6 |
| Redline, share lit | 51% | 39% | 50% |
| Cut and Run, brightness over 40 s | 21.5 | 19.6 | 21.2 |
| middle of the picture lit at 2 to 4 s, Redline | 45% | 28% | 44% |
| the same, Cut and Run | 41% | 30% | 41% |

It is most of the loss and not all: on Redline what is lit stays about 7% dimmer than before. How much colour is cut off at
the picture's edges moved both ways, so "blown out of sight" is only part of it; what recovers is the middle.

`npm run airbeat` holds it: 79% of the first two bars' push goes the long way on a wall and 83% on an upright phone, against
40% by a hand that is not turned.

Filmed with the change itself (#2626), the same song and seed, brightness of 255 over 40 s and share lit:

| | before 57-32 | 57-32 | #2626 |
|---|---|---|---|
| Comet River | 82.8, 81% | 84.8, 81% | 86.2, 82% |
| Aurora Borealis | 54.7, 56% | 55.8, 57% | 57.0, 59% |
| Solar Flare | 82.2, 97% | 82.0, 96% | 81.0, 97% |
| Embers | 24.1, 51% | 17.7, 39% | 22.7, 49% |

Solar Flare is filmed on the merge of #2626, since the commit before it had its air off (#2624 put it back for the drop); the
other three on the pull request's own head. At the big drop its band does not bend into the S that 57-32's film showed, in two
takes that match, so on this song its air cannot be picked out.

Those builds also carry the rest of the day's merges (stronger air in a build, a changed swing after the drop), so only the
first ten seconds are the opening's own doing: Embers reads 15.2 and 18.5 there, and 15.3 and 18.8 with the number changed alone.

## Found
- **57-32f** (S): a show's first four leans, and the puffs that follow them, go up and down a wide picture (this entry).

## Notes
- **57-32**: filmed on its four looks. Both film needs are gone.
- **57-32e** is open. #2626 used that number for this by mistake; 57-32e is the missing check of what the straw makes in a
  frame, filed with 57-32d.
