# 12-tv-loops-5u: the water spreads its own colour, so no blue is made between the two shares

Ships: 12-tv-loops-5u

Clock Glass's water browned in a film render (blue absorbance 13k to 120-143k in eight minutes,
no hand laying any). `npm run dyeprobe` now hooks every solver the page makes (a render builds
its own), and `--ledger=<every>[:<from>]` sums the dye before and after each pass that writes
it. On the Air (render, 300 s at 768, Evolve on, ledger every 25 steps from 2000): every pass but
two moved under 1.2 blue; `bodyUnspread` added and `decay` took, and the add won by 0 at step
4,087, 14.8 at 4,777, 17.8 at 5,547, 17.9 at 10,475, 11.5 at 17,315. Steps 2,179 to 17,767:
total blue +123k (ledger +143k), the water's 18.6k to 152.6k, the oil's 269k to 258k.

The cause: Oil Bodies spread the whole dye and the oil's share apart and wrote
`max(dye' - od', 0) + od`. `dyeDisperse`'s cross-term limiter makes it non-linear, so the
difference of the two spread fields is not the water's colour spread, and the clamp kept every
positive gap. Now the water's share is taken out (`bodyWater`), spread, and the oil's added back
(`bodyJoin`): the spreading moves the water's dye and makes none. `bodyUnspread` is gone; the
split and join are built at opening where a look keeps its bodies.

## Found
- **12-tv-loops-5u-b** (S, Claude, open) `decay` (the regulator's fade, the a = 6 cap and the
  open rim's drain) acts on the dye alone and never on the oil's share, so the next step's join
  puts the oil's colour back: the oil is immune to all three. The ledger shows it as a large
  balanced pair (about 500 blue a step each way by step 5,500). Scale the oil's share by the
  same factor in the same pass. Overlaps 12-tv-loops-5l (keep the oil's own dye out of the
  fade), which wants the opposite for the fade alone: decide them together.
- The same pass ran on the live plate too (Oil Bodies' disperse is not the render's own), so
  the fix is not the render's alone; the brief's suspect, the render's own solver path, was not it.
