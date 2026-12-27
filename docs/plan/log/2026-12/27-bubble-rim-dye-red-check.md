# Red check for a bubble's rim, and one bubble item that has already gone (2026-12-27)
Ships: none

The last two color items of the bubble list. One has a check that fails today; the other was measured and
is not there any more. No app code changes.

- `npm run bubblerimdye` (new, 38h-16cm): four bubbles in one dye, a second dye starting one or two cells
  past each rim. The share of the second dye in the rim, where the liquid touching it holds at most 0.06:

| radius | one cell away, main | read at the rim | two cells away, main | read at the rim |
|---|---|---|---|---|
| 0.9 mm | 0.61 | 0.11 | 0.47 | 0.00 |
| 1.5 mm | 1.01 | 0.00 | 0.94 | 0.00 |
| 3 mm | 0.98 | 0.01 | 0.74 | 0.00 |
| 5 mm | 0.65 | 0.00 | 0.16 | 0.00 |

  So a bubble of 1.5 mm is rimmed wholly in a color that starts a millimeter away from it. The trial fix is
  one line, `holeB = rimB`. Making the three texels go by the bubble's size, as 38h-16cj once did for the band,
  stays red (1.01).
  The review of the check found that no line asked whether a bubble was drawn at all, and that one bubble alone
  could keep the two owed lines red; the three wide bubbles' middles now have to be empty of dye, and every
  bubble has to miss before a line counts as the known fault. Its header says what it does not see: any grid but
  192, a slanted edge, oil, the closeup.
- **38h-16cl** closes with no check. Twenty-one bubbles of 0.5, 0.7 and 0.9 cells with their middles on a color
  edge and up to 1.5 cells either side of it: drawn against not drawn, no pixel outside a rim differs by 20
  levels or more, with Bubble Glow and Bubble Tint at 0 or at what a show opens with. Against the same plate that
  never had a bubble the most is 20. The same probe on the build
  before 38h-16ck reads up to 92 levels beside them, over 0.06 to 2.56 of a bubble's own area, all of it drawn
  and not in the liquid. So reading the liquid where it stands (38h-16ck) cured this one as well.

## Notes
- **38h-16cm**: check written, `npm run bubblerimdye -- --owed=near`; its build takes out `near`. The outward walk of
  the piped light (`traceAt`) starts at `holeB` too. Nothing in the picture moved by 0.01 with it at the rim or
  where it is, so no line asks for it, but it has no more reason to start three texels out than the rim has.
- **38h-16cl**: closed, see above.
