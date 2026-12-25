# A pocket's air is its own shape: the local gap and the chord

Ships: 38h-16e, 38h-16g

Since 38h-16b a bubble is its real size, and most of what music blows is a ball smaller than the
gap. Two places still treated it as something else. (38h-16h, the third asked of this piece, is
overtaken: see Notes.)

**38h-16e, the pack reads the gap where the pocket sits.** `pack()` took the half-gap from the
dish's rest gap and the shader's `airHalfGap` from the gap under the pocket, so on a curved dish the
solver and the picture disagreed about how much of the column a pocket fills. `BubbleField.gapCurve`
(set each step by `stepPlateBubbles` from the solver's `restCurve`) gives `pack()` the same local
gap. `npm run bubblephysics` (36/36, was 33): a one-cell pocket in the default curved dish packs as
0.4630 of the column in the 3 mm middle, 0.6763 at the rest gap and 0.7846 at the shallow rim, the
solid's own numbers; before it was 0.6763 everywhere. A flat dish is unchanged. A second line asks
the frame's own bubble step, so the wiring is held too: with the one line that hands the field its
curve deleted, that line reads 0.6763 against 0.4630 and fails.

**38h-16g, the splat lays a pocket's chord.** The solver's splat laid the share evenly over the disc
and took a soft rim off it: a short cylinder with a bevel, holding 0.77 of the pocket's air at four
cells and up, 0.58 at 1.5 cells, 0.41 at the half-gap and 0.34 at half a cell. It now lays the depth
the pocket has: a ball's chord (deepest in the middle at 1.5 times its share, nothing at its edge),
a pancake's flat core and half-round meniscus (`src/lib/airChord.ts`, shared by the shader and the
checks). New lab check `npm run airchord` reads the air field back at two texels to a cell and the
rest gap: every size from half a cell to 9.6 within 1.0% of the solid's volume (bar 3%), a ball's
middle 0.8335 against 0.8333, a pancake's 1.0000. On main it fails three of five lines: volume off
by up to 66%, the ball's middle 0.5557, the pancake's 0.9580. It is not yet the solid everywhere
the app runs: on the lowest rung and on the curved dish's shallow rim a pancake still lays 2% to
15% too little (38h-16v below, measured).

Desktop and phone share the engine, so there is no separate phone piece. The owner's eyes are owed
a before and after film (`docs/plan/needs/38h-16g-air-chord-film.md`): a pocket now pushes out all
of its liquid, not a third to three quarters of it, so small bubbles' relief and lens are stronger.

## Found
- **38h-16v** (M, open): the pancake's meniscus is never drawn narrower than 1.5 texels (the floor
  that stops the stepped halo), so where the half-gap is under 1.5 texels a pancake is widened
  inward and loses air. The app does run there: its lowest rung is 256 texels for 192 cells (1.33
  to a cell, a half-gap of 1.28 texels at rest), and the curved dish's rim has a half-gap of 0.58
  cells (1.15 texels at two to a cell). Measured with `scripts/airchord.mjs` pointed at each (grid
  and ρ changed by hand), a pancake's air against its solid: lowest rung, rest gap, 4.4% low at 1.5
  cells, 3.4% at 2.5, 2.2% at 4, 0.6% at 9.6; two texels, the rim's gap, 6.8% at 0.8, 4.8% at 1.5,
  2.9% at 2.5, 1.9% at 4, 0.9% at 9.6; lowest rung, the rim's gap, 15% at 0.96, 14% at 1.5, 9.4%
  at 2.5, 6.1% at 4, 2.3% at 9.6; one texel to a cell (labs only), 13% at 1.5, 10% at 2.5, 5.6% at
  4, 2.2% at 9.6. Balls are not touched by it. A filter that keeps the volume at any resolution (a
  box filter of the chord over the texel) would hold it; the skirt logic needs reworking, since
  air cannot extend past `edge`. Its check is airchord's volume line at those grids and gaps.
- **38h-16w** (S, open): `pack()` reads the dish's closed-form bow only. Grooves and a live press
  change the gap under a pocket and the shader sees them (`airHalfGap` reads the field); the pack
  does not.
- **38h-16x** (S, open): a pocket under a texel in radius lands between texel centres or on one, so
  its air in the field varies by position (±7% at two texels in radius, more below; the mean over
  positions is right).
- **38h-16y** (S, open; goes with 15g-8c): the old plate's ring deposit reads the mirror's cells half
  a cell off where the bubble is drawn (the list is in cells, the mirror's cells are centred at
  i + 0.5), and takes "the pocket that was here" as the largest old pocket within two cells, which
  for a small pocket beside a big one is the neighbour. Both go when the deposit goes.
- **38h-16z** (S, open): a rig that hands a hole in as the whole column (a share of exactly 1, lab
  rigs only) keeps the old soft disc, 0.7688 of its area. The rigs should pack a real share.
- **19ai-5b** (S, open): `src/lib/README.md` carries its 17 KB "Fluid physics" paragraph twice (two
  slightly different copies, one after the other) and is under 2 KB from the sizes limit. Folding
  them into one is its own small PR.

## Notes
- **38h-16d** (a ball's own volume in `syncGap`, `inject` and the dissolve's Laplace pressure) is
  not in this PR. Conserving volume, not area, changes what four lines of `npm run bubblephysics`
  expect (two merged radii, the tear's ratio, the melt clock), and an existing check's expectation
  changes only on the owner's answer: `docs/plan/needs/38h-16d-volume-checks-owner.md`.
- **38h-16h** is overtaken by 38h-16f and is not shipped: close it into 15g-8c. It asked that the
  CPU's ring deposit (`depositBubbleRims`, Thin Gap off only) stop skipping pockets under 0.7
  cells, written when `airExclude` deleted the dye under a pocket. Since 38h-16f (2026-12-24) the
  solver hands that dye to the liquid beside the pocket itself. Measured here in the lab with Thin
  Gap off and no CPU deposit at all (128², a dyed pool, 40 steps): the plate's dye total moves
  +0.030% under a still 6.4-cell bubble, +0.341% under one drifting a fifth of the plate, −0.004%
  under sixteen half-cell pockets and −0.058% with those drifting. So a ring for the small pockets
  would add their dye a second time. It was built, measured and taken back out before the push.
  The same reading says the deposit main already makes above 0.7 cells is now a second helping
  too (a 6.4-cell bubble put down whole on a pool of depth 1 would add about π·6.4² ≈ 129 units,
  worked not measured): that is 15g-8c's "then the CPU's half goes", whose owed lines are in
  `npm run bubbleair` (`oldplate`). 15g-8c is no longer waiting on the old carries' accounting
  for the dye total; what is left of it is removing the deposit and the hole's fill line.
- **38h-16g** `npm run bubblelook` is red on main and on this change with the same numbers ("a big
  bubble keeps its band on the lamp ground": the meniscus at 47% and 50% of the plate against
  under 50%). Not this change's; it needs its own look.
- **38h-16e** `gapCurve` is not in the bubble snapshot: `stepPlateBubbles` sets it every step.
