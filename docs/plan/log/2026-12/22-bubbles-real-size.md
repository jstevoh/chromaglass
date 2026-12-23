# 38h-16b: bubbles at their real size, filling only their share of the gap

Ships: none

The owner asked why bubbles were big and blotted out what was under them, white or black,
rather than bending it like real bubbles (2026-12-21). Three reasons, all fixed here:

1. **The music blew pockets far too big.** A beat spawned pockets 2 to 8 mm across
   (`stepDish.ts`, the evolving look's `stepEvolve.ts` the same) in a 2 mm gap, so every one
   was a pancake pressed flat against both glasses, whose middle is a clear hole through the
   colour. Real air in a liquid show is mostly beads under a millimetre, a few larger.
   Now about half a millimetre, up to a few on a hard beat, and `BubbleField.spawn` draws a
   size from a cubed spread with a floor (0.4 cells, above the 0.3 at which a pocket is
   removed) so most are small and a few are large.
2. **Every pocket took its whole column.** `pack()` gave each pocket a share of 1, so the
   solver emptied the liquid from glass to glass under a ball that fills only part of it. The
   share is now the pocket's volume over its column (`voidShare(r, rho)`): 2R/3ρ for a ball,
   two thirds at the half-gap, a pancake with a half-round rim above that.
3. **The plate read a ball's middle from the liquid beside it.** For a ball narrower than the
   gap the projector now reads the liquid at the pixel itself, stood back up to a full column
   (the solver left it 1 − share of its liquid at the same concentration), so a small bead over
   a blue stripe shows blue, with its dark ring and bright point, as a real one projects.

Measured in the lab (the real solver and plate shader, 24 music bubbles on a striped plate,
the same seed): plate pixels blown to white 1.34% → 0.04% at zoom 1, 9.75% → 0.34% at zoom 3.
A row of the same sizes before and after is unchanged above a cell (a pancake's middle really
is clear air), which is the honest result: the blotting was the size.
`npm run bubblephysics` 32/32 → 33/33: line 14 new (voidShare's known answers), line 5's
"drawn whole" re-derived from 1 to the pocket's own geometry (still fails on any fade).

## Found
- **38h-16c** (S, open): the bent ray's sideways shift inside a ball. The plate reads one
  point under a ball, not the point the refracted ray reaches; at 2 mm the shift is under a dye
  texel, so it shows only once the dish is deeper in the middle (the curved-dish piece).
- **38h-16d** (M, open): a ball's own volume in the bookkeeping. `syncGap`, `inject` and the
  dissolve's Laplace pressure still treat every pocket as a pancake (V = πr²b, 2σ/b); a ball's
  are 4/3πr³ and 2σ/r.
- **38h-16e** (S, open): `pack()` takes the half-gap from the dish's rest gap, the shader's
  `airHalfGap` from the gap where the pocket sits. On a curved dish they disagree; pack should
  read the local gap.
- **38h-16f** (S, open): off the thin gap, `airExclude` multiplies the dye by
  `1 − bubbleClear·air` every step, so a column a ball fills a third of drains to nothing in
  about a second. It did the same before (with share 1); it should keep 1 − share.
- **38h-16g** (S, open): the solver's splat lays a pocket's share evenly over its disc, not
  the chord profile a ball has (deepest in the middle, nothing at its edge).
- **38h-16h** (S, open): the ring deposit (`fluidSimulation.ts`) skips pockets under 0.7 cells,
  which are now most of the music's.

## Notes
- **38h-16b**: the projector's read of the liquid under a ball narrower than the gap shipped
  (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own
  way), the back plate's relief and the video in the lamp's bend. The comment in
  `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
