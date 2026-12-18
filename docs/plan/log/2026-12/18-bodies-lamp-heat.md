# 19ak-51c: the bodies' oil-carry line read the lamp's heat, not the carry

Ships: none

**What was red.** `npm run bodies`, "and the bodies moved the oil as it moves with them off"
(plate shard), over its 1e-3 on main's Macs again from #1648 (3d9ca92, the dye grid filter's
weight): the MBP 8.2e-4 → 1.6e-3, the Air 9.9e-4 → 1.1e-3, and #1673 added about 2e-4 more
(1.3e-3 on the Air at fe1a7b8). Across the week before, the same line read 8.2e-4 to 2.8e-3
merge by merge, red on 8 of 15 deploys: a value that flips, not one that drifted.

**Why.** The two runs (Oil Bodies off and on) part from step 2. A probe in scratch ran the
check's plate to step marks and diffed the oil and the flow:

| Pair | step 5 oil | step 60 oil | step 360 oil |
|---|---|---|---|
| bodies off vs on (the check, lamp lit) | 7.8e-5 | 2.0e-3 | 7.0e-4 |
| bodies off, dye ×1 vs ×0.9 | 7.6e-5 | 1.8e-3 | |
| bodies off, dye ×1 vs ×0.9, lamp dark | 0.0 | 0.0 | |
| bodies off vs on, lamp dark | 0.0 | 0.0 | 0.0 |

The dye is not a passive tracer under the lamp: it takes the light and warms the liquid it lies
in (decay's Beer–Lambert heat, 18b/18f), and the oil's tension falls where it is warm, so the
drops drift toward the heat (mixForce's thermal Marangoni drift, 48y). The bodies keep the amber
in the oil and the teal in the water, which is their purpose, so the colour and its warmth lie a
little elsewhere than with them off, and the stir amplifies that. This is real physics, and the
line was written before the dye warmed the plate (it read 0.0 then). Antigravity's trace in 53-3d
saw the same: no dye kept mix and vel bit-identical, and laying dye parted vel at step 2.

**Change (the recommended option, on the owner's card 2026-12-18).** The line now compares a second pair of runs with the
lamp dark (dimmer 0), where the dye moves nothing and what is left to differ is the carry. The bar
stays 1e-3. The lit pair and every other line are unchanged, and the lit gap is printed beside the
line, not held. "The plate moved" now holds the dark pair too, so a stalled dark stir cannot pass the line on nothing. Cost: two more 360-step runs. Software WebGPU, fe1a7b8 plus this: 17/17, the dark pair 0.0e+0 apart, the lit pair 7.0e-4, body moved 44.4%, 11 min. The Air on Metal, 28ebfe0: 17/17, the dark pair 0.0e+0, the lit pair 1.3e-3 (printed, not held), all four arms moved 44.4%.

## Notes
- **19ak-51**: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":
  PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
