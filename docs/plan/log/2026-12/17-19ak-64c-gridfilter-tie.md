# 19ak-64 c: the dye grid filter's clamp no longer flips on the last bit

Ships: 19ak-64c

Shipped in the cloud; the MacBook Pro's reading is owed (`docs/plan/needs/19ak-64c-splitcarry-mbp.md`).

`splitcarry` "old: the whole dye the same both ways" read 5.8e-5 of the largest cell on the
MacBook Pro (bar 1e-6) and passed on the Air and SwiftShader. Putting #1619's oil gate
(`bodyPartition` in `oil.ts`) back had made it pass there, but that gate runs after the dye grid
stage in a step and cannot reach the dye it compares: it only moved the plate off a tie. Found
in the cloud by nudging the dye 7.2e-8 before the check's last step: it came out 1.0e-5 after
the step (the MacBook Pro's failure, made on SwiftShader), 2.1e-6 after the dye grid stage alone
with every other stage skipped, and 4.8e-7 (none grown) with the filter's clamp off. The cause:
`dampGridCurv`'s cross-curvature alternation test (18m-5c) is a yes or no on the signs of
products that are rounding noise where dye piles against a wall in a band smooth along it, so
the clamp's range jumped between `here` and the whole 3×3 range on the last bit. Now each test
is a weight in [0, 1] (the product against the cell's own curvature energy) and [lo, hi] slides
toward `here` by it, in all three passes. The same nudge comes out 1.3e-7 after the stage and
1.6e-7 after the step. The check's bar is unchanged.

Checks (cloud): `npm run splitcarry` every sameness line on all three plates at 0.00 (bar 1e-6);
its timing line "thin: and cheaper" read 0.90, 1.02 and 1.03 over three runs against 0.95 on a
busy cloud box, and it times only the share carry (`benchShares` runs `carryShares`, no dye grid
filter), so this change cannot move it; `grating` pressed ripple 65.7% → 64.5%,
dye +1.21 → +0.79 ppm/s, the band 1.52 → 1.55, the same 22 ok lines and the same one red
("under three quarters of what the old plate grows", 87.4% both, 19ak-51 d); both runs stop at
the 25-minute cloud timeout at the same line. `owndye` and `oilmarble` print the same numbers.
`slump` check 14 alone (the full run outlasts the cloud's 40 minutes): dye made at the rim
2 s −0.0000% both, 20 s −0.0001% → +0.0007% (bar 0.01%), the same 156 cells touched, 14b's front
0.000 mm both.

## Found
- **19ak-64c** (S, Claude, shipped here) 19ak-64's c as its own row: splitcarry's old plate on the
  MacBook Pro, the dye grid filter's alternation test made a weight so the two carry orders' last
  bits no longer tip its clamp.
- **19ak-64c-2** (S, Claude, open) The filter's other two hard gates, the toe (`6.0 * (here - mn)
  > mx - here`) and the room (`|e| > 1e-20`), still switch on one comparison. Neither grew the
  nudge in the lab (the weight alone took it under the bar), but they are the next place a
  device's rounding could tip a cell. Soften them only if a check reads a tie there.

## Notes
- **19ak-64** c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real
  split in the one pass) was half right: the two orders differ only by Metal's rounding, and the
  dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
