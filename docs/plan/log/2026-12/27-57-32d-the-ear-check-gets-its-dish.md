# The ear's garbage check has a dish to rock again
Ships: 57-32d

57-32 (#2577) made the music's step read the hand that rocks the dish (`rockRef`), and the stand-in host in
`scripts/eargc.mjs` had none. The check threw at its first look with cords, so "The ear's detectors" was red on main
from that merge and its last thirteen lines went unread. The app was never affected: it has always had the hand.

- The host now rocks a dish of its own: the app's hand (`plateRock.ts`), rocking and then swaying, its poses made
  before any window so the bytes stay the music's own.
- Two of the check's bars also ask that each of 600 steps read that step's own lean. The first version asked a flag
  that stays true by itself, and passed with the dish read once and never again; now that reads 0 of 600, and a dish
  that never moves 8 of 600, both red.

| `npm run eargc` | before | after |
|---|---|---|
| lines read | 20, then a crash | 33 of 33 ok |
| the music's step on Poster's five following cords | not read | 348 B (bar 540) |
| on all ten of its hands | not read | 455 B (bar 700) |

Reading the lean costs 3 to 4 B of that (345 and 451 with the dish held still). No bar was moved, and the crash hid
no other red.

## Found
- **57-32d** (S): `npm run eargc` throws since #2577: its stand-in host has no dish to rock.
- **57-32e** (S): no check reads what the straw itself makes in a frame. Poster has no Blow cord, so with
  `Straw.step` returning at once `eargc` stays green at the same bytes. Give it a Blow cord on a rocked dish, with a
  `blow` on the stand-in sink that counts, and a bar from what it reads.

## Notes
- **57-32**: `npm run quick` would have caught this. It was stopped at 110 of 399 checks with `eargc` still to run.
