# 38h-16cm's review: the sliver's control redrawn where the first draft read

Ships: none

38h-16cm itself ships by its own entry, `docs/plan/log/2026-12/27-38h-16cm.md`, which this pull
request carries unchanged.

Antigravity's #2663 (38h-16cm: a bubble rim's liquid read at the rim, not three texels out; the
pack's fill covering milk's scatter; `AIR_LEAK` 0.08 to 0.12) was read against `docs/handoff.md`
on 2027-01-02 and passed, with one thing it left red: the last line of `npm run bubblespecks`,
the control that proves the facing-sliver bar can see a sliver, read 1.42 on the Mac and 1.43
here against a bar of 1.5 (4.99 on main). The pull request said so and left the check alone, as
its brief told it to. Its branch cannot be pushed to from here, so the change rides on a pull
request of this lane with the control's fix beside it.

Why the control fell: it redraws the first draft of the bubble-light fix (fill off, the round
light's colour taken from the pixel's own line). That draft read the liquid three texels past
the rim, which for two 3 mm bubbles 0.5 mm apart is well inside the one next door, and the side
that faces it went white. With the read at the rim it no longer reaches next door: the facing
side reads 0.11 of linear light where the draft's read gives 0.40, the far side 0.08 either way.
The control now puts the draft's read back as well (`LINE_AT` to `LINE_WAS` in
`scripts/bubblespecks.mjs`) and asks for both swaps to have landed (`line.cut === 2`). The live
line and its bar (0.67 to 1.5) are not touched.

Read here, software WebGPU, main with #2663 merged: `npm run bubblerimdye` all 4 hold (one cell
away the other colour's share 0.12, 0.01, 0.01, 0.01 against 0.15; its own side 0.91 to 0.99
against 0.85); `npm run bubbleoptics` 31 of 31; `npm run bubblespecks` 1 FAILED before the
control's fix (1.43 times) and all ok after (live line 1.03 times, control 4.99 times). All
eight combinations of the three swaps were drawn: only the three together pass 1.5, any two read
1.46 or less, the live plate 1.02.

## Found
- **38h-16cm-b** (S, open): since the rim read, the plate with both the fill and the round-light
  fix lost reads 1.43 on `bubblespecks`' live line, inside its bar, where main read 4.99. The
  fault is much milder there (0.11 against 0.40 of linear light) but the line no longer sees it.
  The fill lost by itself passed before too (1.46 with main's read), so that blindness is older.
  `bubblerimdye` holds the fill by colour; a line that holds it by brightness between two bubbles
  in one dark dye is owed.
- **38h-16cm-c** (S, open): `bubblespecks`' control takes the fill out by matching
  `if (airFillAt(air, p))` in `pack.ts`; the oil-share fill in `wgsl/fluid/fields.ts`
  (`if (A.a.y > 0.5 && airFillAt(air, p))`) stays on. The control still reads 4.99, so nothing
  is wrong today; the swap is not counted in `cut`, so if its text drifts the line goes red
  without saying why.
