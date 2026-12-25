# 48q-1: wire the viscosity mode into the thin gap, or take it off the looks
Need: owner
Item: 48q-1
Waits: the owner's choice between the viscosity mode feeding the thin gap's liquid and the mode leaving the looks and Settings
Added: 2026-12-25

53-14 (real pace and real form size) opens with 48q-1, and 48q-1 is a choice before it is
code. With the Thin Gap on, which is every look, the plate's viscosity comes from Thickness
alone (`thicknessViscosity`), so a look's `viscosity: 'thin'` does nothing to the flow.
Thirteen looks carry it.

- **Wire it in.** The mode feeds the gap's liquid. Eleven 'thin' looks then leave the
  22.39 mm²/s they have all been tuned at; 48q-2 saw 1 cSt turn looks to mud on this grid and
  48q-3 saw Galaxy not speed up, so each of the eleven needs filming before and after, and
  the default has to keep today's look.
- **Take it off.** The mode goes from the looks and from Settings (Chemistry, Physics), and
  Thickness is the one control for how thick the liquid is. Nothing on the plate changes;
  the bubbles' liquid, the dish's bed friction and the drip's pace, which still read the
  mode, each need their own source.

Either way `scripts/turntable.mjs` changes what it asserts (it holds
`spinNu === thicknessViscosity(gapThickness)` on a thin gap today), and that check's bar
moves only on the owner's answer.

The counts are the audit of 2026-12-12 written under 48q-1 in
`docs/plan/48-ideas-visuals.md`; nothing has been measured again here.
