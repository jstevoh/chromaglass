# 12-tv-loops-5u: only the water's colour slumps and spreads, so no blue is made between the two shares

Ships: 12-tv-loops-5u

Clock Glass's water browned in a film render (blue absorbance 13k to 120-143k in eight minutes,
no hand laying any). `npm run dyeprobe` now hooks every solver the page makes (a render builds
its own), and `--ledger=<every>[:<from>]` sums the dye before and after each pass that writes
it, with `gap` rows (where the oil's share stands above the dye, the colour `bodyJoin` makes up)
and `gapd` rows (how much each pass opened that gap). On the Air (render, 300 s at 768, Evolve
on, ledger every 25 steps from 2000), before: the water's blue 18.6k to 152.6k over steps 2,179
to 17,767, the oil's flat, every pass but the join and `decay` under 1.2 blue.

The cause: the slump (PLAN 18m, dense dyed water running down the lower glass) moved the whole
dye, the oil's colour with it. At a body's rim the oil's colour ran out as the water's, the oil's
share it left behind stood above the dye, and the next step's `bodyJoin` made that up: about
215 blue a step opened by the slump and `decay` together and 215.4 closed by the join, carry 0,
Oil Bodies' own passes closing their own openings (gapd run, 120 s). Now, with Oil Bodies up, the
water's share is taken out (`bodyWater`), slumped, and the oil's added back (`bodyJoin`): the
current is dense water, and the oil's colour stays in the oil.
After (same render on the Air, cut off at step 7,712): the slump's gap opening is 0.00 in every
reading (it was +13.3 blue a step over steps 2,000 to 7,000, +46.5 by the end), and the water's
blue falls instead of rising: 26.1k at step 16, 13.1k at 4,602, 9.7k at 5,576, 11.9k at 7,712,
against 28.5k, 18.4k, 32.1k and 60.8k before at the nearest steps; the oil's blue the same in both
(about 269k), the total 281k against 330k at the end. `decay`'s gap, refilled by the join, grows
but puts no blue in the water: that is 12-tv-loops-5u-b, the oil immune to the fade.

On the way, Oil Bodies' dispersion had the same shape: it spread the whole dye and the oil's
share apart and wrote `max(dye' - od', 0) + od`, and `dyeDisperse`'s cross-term limiter is
non-linear, so the two spread fields' difference was not the water's colour spread. It now
spreads the water's share between the same split and join; `bodyUnspread` is gone. That alone
did not stop the browning (water's blue 12.6k to 159k after it). Both passes run on the live plate
too, so the fix is not the render's alone.

## Found
- **12-tv-loops-5u-b** (S, Claude, open) `decay` (the regulator's fade, the a = 6 cap and the
  open rim's drain) acts on the dye alone and never on the oil's share, so the next step's join
  puts the oil's colour back: the oil is immune to all three. The ledger shows it as a large
  balanced pair (about 500 blue a step each way by step 5,500). Scale the oil's share by the
  same factor in the same pass. Overlaps 12-tv-loops-5l (keep the oil's own dye out of the
  fade), which wants the opposite for the fade alone: decide them together.
- **12-tv-loops-5u-c** (S, Claude, open) `npm run dyeprobe`'s run hooks miss the slump's
  `slumpApply`, which goes through `runSlump`, so its `gapd` row reads the slump and `decay`
  as one, and the `bodyWater` inside `stepSlump` is not hooked either, so with this fix
  `slumpApply`'s row carries the oil's whole share out and the second join's puts it back. Hook
  `runSlump` and the split there too.
