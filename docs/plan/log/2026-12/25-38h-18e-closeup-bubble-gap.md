# 38h-18e: the closeup's bubble is drawn from the real gap

Ships: 38h-18e

The closeup's camera shaped a bubble's wall from a half gap of 0.016 of the plate
(`CAM_BUBBLE_HALF_GAP`), the drops' old tuned number, where the air's own is 0.005, half of the
real 2 mm. So a 2.5-cell bubble was a ball to the camera and a pancake to the projector: one
bubble, two shapes, and in the closeup a wall and a dark ring 3.2 times too thick.

It takes `airHalfGap` now, as the projector's does, and the constant and its helper are gone from
`plate/view.ts`. What stood on the wrong gap went with it:

- **The liquid by the wall.** The picture read the plate under the bubble, where the solver has
  thinned the dye, and a second rule (`airLiquid`, `AIR_HOLE`) filled the hole back in. The bubble
  is laid on the bare ground now, with its own liquid: under a ball its own column, by a pancake the
  liquid just past the hole. No hole is read, so none is filled.
- **The share of the gap the liquid keeps** beside the wall is the sphere's or the meniscus's own,
  `1 - min(R, rho) sqrt(1 - t^2) / rho`, one line for both.

In the lab: a 0.8 mm ball is a pale disc, 2.6 and 6 mm bubbles are clear windows with a hairline
ring, a 19 mm one has no visible line at the zoom that holds it whole. Nothing changes in the
projector's view (`closeupdepth` line 4: the projected plate, 0 moved).

**Two checks were written to the old gap** and could not pass on the real one whatever was drawn
(38h-18e's audit, 2026-12-12). The owner agreed to restate both (2026-12-25).

| check | the old picture | the real gap |
| --- | --- | --- |
| `closeupdepth`, old sizes | 5 of 5 | 0 of 5 |
| `closeupdepth`, the same pancake and ball in half gaps | 0 of 5 | 5 of 5 |
| `airlens` closeup line, restated | FAIL, wall 0.000 of the middle | ok, 0.917 (the law 0.916) |

`closeupdepth` keeps every bar: the bubble's size in cells and the zoom both move by 3.125, so it
asks the same of the same picture in pixels. `airlens` line 9 asked the wall for the light of the
liquid beside the bubble (0.85 to 1.05), and had been red on main at 1.07 to 1.58. It asks now for
what the law leaves at that tilt, within 0.02, of a pancake and of a new 0.8-cell ball (0.917, the
law 0.928), and that the ball's ring past the critical tilt, where the light is trapped, is dark
(0.041, asked under 0.3). A plate with no bubble drawn on it passes the first half, on the solver's
hole alone (0.926 and 0.930), and fails the second (0.785).

## Found
- **38h-18h** (S, open): the camera's bubble is laid over the plate at the Bubbles dial's strength
  (`camMix`, about 0.51 at the looks' usual 0.2), so half of what the solver drew under it, the
  thinned dye's soft edge, still shows through the clear window. A real bubble is there or it is
  not; the dial should change how many or how large, not how solid.
- **38h-18i** (S, open): the dark line is about 0.2 mm, under a pixel once the closeup is zoomed
  out (18 cells at zoom 1.6: no dip at all). It should keep its share of the darkness when it is
  thinner than a pixel, by averaging the wall over the pixel, or a bubble's edge comes and goes
  as the zoom moves.
- **38h-18j** (S, open): the wall's lens never shows on a resting plate of 384 cells or fewer. A line
  through the meniscus lands up to a tenth of a cell short of the edge of the grid's hole round the
  bubble, and the liquid is read at whichever is further, so the picture is the same with the lens
  taken out; on 512 cells and up it starts to act near the rim (worked out, not photographed). It
  wants the hole gone (38h-16b's rest) or a finer read, and then a check that fails without it.

## Notes
- **38h-12**: `airlens` reads 8 of 11 in the cloud. The three left are the projector's lines, with
  the same numbers on main (ball 0.347 where the law says 0.230).
- **19ak-66d**: its `airlens` closeup line is answered here (restated on the owner's word, and green); the
  item's other lines are untouched.
