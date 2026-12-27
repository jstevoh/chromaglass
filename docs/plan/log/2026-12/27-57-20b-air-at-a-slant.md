# Air across the dish drags the liquid along; it no longer punches a dark spot in it
Ships: 57-20b

Filmed on a real GPU the day it shipped (57-20), the snare's puff drew a dark ringed spot where the air
landed on all three looks, and on Comet River and Solar Flare the push itself was hard to find.

The spot was the dent (15g-2), confirmed by laying the same air with it and without. It pressed the film with
the whole of ½ρU², as if the straw stood upright; it pressed again every step on top of the last, so any
breath ended at the glass; and the look's Press Lift gave it back, in its own time.

Now (`src/lib/airDent.ts`) air comes in at 12° and pushes into the liquid only with the part of its motion
that points down, ½ρU² sin²θ, a twenty-third. The film holds that push with its weight and its skin, so the dent
has a depth and stops there. It is a furrow along the air, and it fills as fast as liquid can run back. The
snare's puff, a dragged Blow and a phone's Blow all lay it. Held still the Blow is a straw in the liquid, on
the phone as with the mouse, and dents nothing.

The puffs are harder and longer: Comet River 18.7 to 21 m/s and half as long again, Solar Flare 16.8 to 21 and
as much. A Blow cord's full depth is 35 m/s (it was 28), since `npm run desk` holds a cord to three fifths of
its depth beside others on the same role. Aurora Borealis blows as it did.

| software WebGPU | before | now |
|---|---|---|
| darker under the straw, Comet River's puff | 37.7% | 11.0% |
| the mark's length over its width | 1.1 | 2.7 |
| left a third of a second after the air stops, against the drag alone | (not read) | 1.7% at the most |
| Comet River's drop in the lee moves | 13.9 mm | 20.3 mm |
| Solar Flare's (blown outward, as that check does) | 11.3 mm | 14.7 mm |

`npm run airdent`: the push and depth against numbers by hand, the dent stepped, the real app class with a
stand-in solver (red on the old line, 30 bowls a puff), and the picture, with the old bowl as its control.

## Found

- **57-20c** (S, idea): the 12° is one named number (`BREATH_SLANT`) that `AirDents.blow` takes as an argument.
  A straw's height could be a control: steeper is a rounder, deeper mark and less drag along.

## Notes

- **15g-2**: the dimple it shipped is replaced by this.
- **57-20**: the owner's verdict on the new film is still to come (`docs/plan/needs/57-20b-puff-film.md`).
