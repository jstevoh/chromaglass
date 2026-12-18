# 12-tv-loops-5u-b: the step's fade takes the water's colour only, and the probe reads the slump's own passes

Ships: 12-tv-loops-5u-b, 12-tv-loops-5u-c

With Oil Bodies up, `decay` (the regulator's fade, the a = 6 cap and the open rim's drain) worked
on the whole dye and never on the oil's share, so wherever the fade took colour the oil's share
stood above the dye and the next step's `bodyJoin` put it back: in the 5u ledger a balanced pair
of about 500 blue a step each way by step 5,500. Now the decay has a second build,
`decayBodies`, picked when Oil Bodies keeps a share: it splits the cell into the water's colour
and the oil's, fades the water's only and adds the oil's back unchanged, so it opens no gap. The
open rim, where the liquid runs off the plate, empties both; the a = 6 cap scales both by the
same factor, so the oil's part of a capped cell keeps its proportion. With no oil share in a cell
it is the old fade bit for bit.

That decides 5u-b and 5l together, as 5u-b asked: an oil's own pigment does not fade on the
step (it is dissolved in the oil, which the water's evaporation and the regulator's clearing do
not reach), and the oil is no longer refilled from nothing either: what leaves at the rim leaves
both shares. The real fade of an oil (light, a pigment bleaching over hours) is not modelled; it
is far slower than a show.

`npm run bodydecay` (new, plate shard) lays a field directly and dispatches each kernel: the
plain fade at 0.9 on water cells (4.2e-8 off), `decayBodies` equal to `decay` with no share
(diff 0), the oil's share kept with the water faded by 0.9 (share 0 apart, water 1.0e-7 off),
no gap opened (0 after; the plain fade opens 5.40), 1,984 rim cells laid with both colours and
emptied in both, four cells laid over the cap (oil's part 1, 0.5, 0.2, 0.1) scaled with the oil's
part 1.7e-8 off, and the step choosing `decayBodies` with Oil Bodies on and `decay` with it off.
With the kernel mutated back to fading the whole dye, lines 3, 4 and 6 fail (water 0.180 off,
gap 1.00, oil part 0.111 off); with the rim leaving the oil's share, lines 4 and 5 fail (0.900
left).

5u-c: `npm run dyeprobe -- --ledger` now hooks `runSlump` (so `slumpApply` has its own row,
apart from `decay`) and brackets every `bodyWater` to `bodyJoin` split, the one inside
`stepSlump` too: a pass inside a split writes the water's colour only, so it writes no `gapd`
row, and the join's row is the split's opening. The cloud run had no GPU; the Air's reading is
in docs/plan/needs.

## Notes
- **12-tv-loops-5l**: the oil's own dye no longer fades on the step (5u-b above). If an oil still
  loses its colour in a long show, the cause is elsewhere (carry, the stirring of 5t-b, the
  bodies' edge levelling), not `decay`.
