# Every dish a shallow clock glass: 3 mm of liquid in the middle, 1 mm at the rim

Ships: 42a-1, 38w-19b

The owner asked for depths "a little more accurately to the real thing" and picked, on
2026-12-22, a gentle curve for every look. A liquid light show is two nested watch glasses: the
liquid between them is thickest in the middle and thins toward the rim, by
h(r) = h0 + r²/2·(1/R_top − 1/R_bottom). Until now every look but three lay on a flat 2 mm
gap, which no real pair of clock glasses makes.

- **The default.** `plateCurve` 0 → 0.5 in `DEFAULT_SETTINGS`. The gap's rest shape
  (`gapRest`, `src/gpu/wgsl/fluid/gap.ts`) keeps the mean, so the liquid's volume is unchanged:
  3.0 mm in the middle, 1.0 mm at the rim, the gap of a 40 cm bottom glass under a top glass of
  about 48 cm. Every look laid through `lookOf` gets it unless it sets its own: Clock Glass
  (0.6, +1.2 mm), Splodascope (0.45), Saffron Lace (0.2) keep theirs. Lava Pop and Foam had an
  explicit flat 0 (Lava Pop's because a held Press never rested on a dome, fixed by 38w-19) and
  now inherit the dome.
- **The readout** says the curve in millimetres ("+1.0 mm mid", "Flat"), and the guide's Plate
  Shape row says what it is.
- **Evolve leaves the glass alone.** With every look at 0.5, Evolve's "a look's zero is off" rule
  no longer kept it off the curve, and `npm run slowevolve` went red (seed 5 picked a different
  move: the turn answered 15.5 s after, against 98 s left alone, under its 8x bar; main 1.5 s
  against 46.5 s). Glass does not bend in a show: `plateCurve` joins `liquidMl` and
  `coverWeight` in `FRAME_MOTION`, a hand's and never Evolve's. Slow Evolve all ok after.

## Found

- **42a-1** (S): every look's default dish a shallow clock glass, 3 mm of liquid in the middle
  and 1 mm at the rim, each look's own curve on top (shipped here). Before/after films of it on
  the MacBook Pro wait in `docs/plan/needs/42a-1-mbp.md`.
- **42a-2** (S, open): the depthDrag A/B (types.ts) was measured with every preset flat. Re-run it
  on the dished plate before anyone turns depthDrag up.
- **42a-3** (S, idea): a saved user look from before this carries `plateCurve: 0` and stays flat.
  That is the owner's saved choice, so it is left; a Load could say "flat dish" if that confuses.

## Notes

- **42a**: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its
  first piece, the default, not the Glass choice.
- **38w-19b**: a held Press on Classic's dome is now Classic at 0.5, not 0.2 as proposed.
- **38r-18**: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
