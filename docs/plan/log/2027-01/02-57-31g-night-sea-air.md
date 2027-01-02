# Night Sea's flicker under air was the runaway flow, and the look has its draught
Ships: 57-31g

Filmed on 2026-12-27 with a held note's draught at depth 0.45, Night Sea was a slow blue swirl for about four seconds
and then flickering stripes, the frame-to-frame change up from under 0.5 to 14 to 19 of 255, and it stayed that way
when the note ended. Not known then: the solver or the water, and whether the wind was at fault.

It was the solver, and a fault already mended. Night Sea is water (Thickness 0) with Turbulence up. That morning's
build closed the momentum carry on the dish with a solve that lagged a fast flow and fed it (62-2f, found on Embers
and fixed that afternoon in `gpu/fluid/carryClose.ts`, two hours after this film). The breath at 0.45 drives the water
past the speed where the lag fed itself; the one at 0.15 does not, which is why one broke and the other stayed smooth.

Measured in the node lab at the look's own step (glow and waves on), grid 256, four seconds of the filmed breath
(1.125 firm breaths, 15.75 m/s) laid where the app lays a draught, then a second of none. Speeds in cells a second:

| Solve | Under the air, every half second | A second after | Comb of the flow after |
|---|---|---|---|
| as it was on the morning of the film (the control) | 22.6 30.6 32.8 31.8 35.1 44.1 55.3 66.8 | 87.7 | 4.18 |
| today | 18.4 18.9 18.4 18.3 18.5 18.5 18.7 18.7 | 1.63 | 0.018 |

The old solve takes off about three seconds in, as the film did, and runs faster after the air stops than the air
ever drove it, its flow different from cell to cell: the stripes. After five seconds of air and three of none it was at
129 and still rising. Today's holds one speed and calms. The glow's light, read step by step on today's solve, never alternates
(its change to the next step is 0.51 to 0.75 of its change to the one after; two pictures shown by turns would be far over 1).

- **The check**, `npm run nightair` (`scripts/nightair.mjs`, in `scripts/checks.json`): the readings above and the
  old solve as control, the breath's dent laid at the look's own Thickness (`lab.glassStep` takes it now; it used
  the default oil's for every look). `npm run fastflow` holds the same mend with whirls left alone; a driven flow is the case it
  did not cover, since the lag needed three seconds of feeding. At grid 128 the old solve calmed (slowly), so the
  check runs at 256, about 6 minutes on a cloud session's software Vulkan.
- **The draught**: Night Sea has `draught(0.15)` on held notes (`src/presetsBeat.ts`), the depth that was smooth on
  the film: 5.25 m/s, a third of the filmed breath's speed and a ninth of its push. `npm run airbeat` lists it
  among the looks with a held draught.
- No screen changes, so nothing for the phone.

## Found
- **57-31i** (S, gap): **no film of Night Sea's draught on today's build.** The cause was read in the lab, on the
  solver's fields; the picture itself has not been filmed since the mend. `docs/plan/needs/57-31g-night-sea-air-film.md`.
- **57-31j** (S, idea): **the Blow tool by hand on Night Sea** was never tried on the old build and is the same
  breath (`layBreath`) at the hand's strength, so it is covered by the same mend; it wants one look on a real GPU
  with the film above.
- **57-31k** (S, gap): **the lab cannot draw Night Sea as the app does.** `lab.render` on a plate laid by hand shows
  dye blobs and no glow, at about 3 s a frame on a cloud session's Chromium, so a flicker in the picture can only be
  read on a Mac today. A lab lay of the look's plankton would let a check read the picture.

## Notes
- **57-32** (its piece 57-32g, PR 2645, open): that PR raises a full depth from 2.5 to 4 firm breaths. Night Sea's 0.15 is then 8.4 m/s, so
  that PR should turn the row down to 0.09 to keep the 5.25 m/s that was filmed smooth, as it does for Louche. The
  check here fixes its air as a share of a firm breath and does not move with `PUFF_FULL`.
- **62-2f**: a second look it broke, and the reason `fastflow`'s whirls were not enough to see it.
