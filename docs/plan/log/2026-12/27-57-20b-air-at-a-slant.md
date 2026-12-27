# Air across the dish drags the liquid along; it no longer punches a dark spot in it
Ships: 57-20b

Filmed on a real GPU the day it shipped (57-20), the snare's puff drew a dark ringed spot where the air
landed on all three looks, and on Comet River and Solar Flare the push itself was hard to find.

The spot was the dent (15g-2), confirmed by laying the same air with it and without. It pressed the film with
the whole of ½ρU², as if the straw stood upright; it pressed again every step on top of the last, so any
breath ended at the glass; and the look's Press Lift gave it back, in its own time.

Now (`src/lib/airDent.ts`) air comes in at 9° and pushes into the liquid only with the part of its motion
that points down, ½ρU² sin²θ, a fortieth. It slows and widens on the way
as the drag's own plume does (`breath.ts`), so it spreads its push over two and a half straws. The film holds that push with its weight and its skin, so the dent
has a depth and stops there. It is a furrow along the air, and it fills as fast as liquid can run back. The
snare's puff, a dragged Blow and a phone's Blow all lay it. Held still the Blow is a straw in the liquid, on
the phone as with the mouse, and dents nothing.

The puffs are harder and fade slower, at each look's own Sound Drive: Comet River 18.7 to 28.0 m/s and 0.25 to
0.45 s, Solar Flare 22.4 to 28.0 and 0.2 to 0.4 s. A Blow cord's full depth is 35 m/s (it was 28), since `npm run desk` holds a cord to three fifths of
its depth beside others on the same role. Aurora Borealis blows as it did.

| software WebGPU | before | now |
|---|---|---|
| darker under the straw, Comet River's puff | 44.1% | 7.6% |
| the mark's length over its width | 1.4 | 2.8 |
| left a third of a second after the air stops, against the drag alone | (not read) | 1.6% at the most |
| Comet River's drop in the lee moves | 13.9 mm | 22.8 mm |
| Solar Flare's (blown outward, as that check does; before was read at Sound Drive 0.45, not the 0.6 it opens at) | 11.3 mm | 22.3 mm |

`npm run airdent`: the push and depth against numbers by hand, the dent stepped, the real app class with a
stand-in solver (red on the old line, 30 bowls a puff), and the picture, with the old bowl as its control.

Tried first, and not enough: 12° with a footprint as narrow as the straw all along. It passed at 21 m/s, a number
written in the check that left out Sound Drive. At the 28 m/s Comet River blows it was 27% darker under the straw,
and at 9° still a hard eye-shaped slit. The check now takes the air from the look's own cord (`puffplay.mjs`).

## Found

- **57-20b** (M): the snare's puff draws a dark ringed spot where the air lands, and its push is hard to find on
  Comet River and Solar Flare.
- **57-20c** (S, idea): the 9° is one named number (`BREATH_SLANT`) that `AirDents.blow` takes as an argument.
  A straw's height could be a control: steeper is a rounder, deeper mark and less drag along.

## Notes

- **15g-2**: the dimple it shipped (`breathDimple`) is gone; the dent is `src/lib/airDent.ts`.
- **57-20**: the owner's verdict on the new film is still to come (`docs/plan/needs/57-20b-puff-film.md`).
