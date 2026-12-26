# 9h: the finger count starts at the second circle

Ships: none

Line 1 of `npm run fingers` ("held close, the magnet pulls the pool's edge out in fingers all round") now judges the circles 0.09 and 0.12 past the poured edge. It judged 0.06 and 0.09, and asked for no fingers on all four circles without a strong magnet. The owner chose this on 2026-12-25 from the stills in `25-9h-finger-stills.md` ("Start from the second circle"), so the need file `9h-fingers-bars.md` is gone.

| line 1 | before | now |
|---|---|---|
| the hand's magnet: 7 or more fingers, none wide | +0.06, +0.09 | +0.09, +0.12 |
| spread round, 5 of 12 sectors | +0.09 | +0.09 |
| no magnet, and a magnet under the onset: none | all four | +0.09, +0.12 |

Why: with the walls at their real wavelength the first circle runs through the empty band between the spikes and the drops thrown out past them, and under the onset it grazes two of the pool's own lobes. Neither count is about fingers. All four circles are still printed, and the ramp's line still reads the first.

Read once each on a Mac (`FINGERS_ONLY=rings npm run fingers`), counts on 0.06/0.09/0.12/0.15:

| tree | the hand's magnet | no magnet | under the onset | line 1 | whole run |
|---|---|---|---|---|---|
| the thick walls alone (0d4dae2) | 0/9/19/5, 8 sectors | 0/0/0/0 | 5/0/0/0 | ok | 4/4 |
| this branch, on main | 0/15/18/10, 11 sectors | 9/0/0/0 | 12/0/0/0 | ok | 3/4, line 3 red (gaps 12%) |

## Notes
- **9h**: line 1's bar is answered and moved. Nothing of 9h waits on the owner now.
- **9aa**: `npm run fingers` stays red on main on line 3 (the dish lit between the fingers) until the haze is gone.
