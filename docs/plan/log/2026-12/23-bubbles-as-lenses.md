# 38h-16c: a ball shows the liquid under it, bent outward

Ships: 38h-16c

The owner asked (2026-12-23): "I still don't understand why the bubbles don't show what's
underneath through like a distorted lens". Because the plate read the dye under a ball at the
pixel itself, so the whole window showed one flat colour, the column it sat on, and nothing of
the dye beside it. A real bead floats against the upper glass with liquid beneath it and is a
diverging lens: every line from the lens is bent outward twice, entering the air and leaving
it, and lands on the dye further out than it started.

`ballSeen(s, n, ball)` (`src/lib/bubbleOptics.ts`, its twin in `wgsl/bubbleOptics.ts`) traces
that line: a vertical line at s radii from the middle meets the ball, bends by Snell's law into
the air and back out into the liquid, and runs on to the middle of the liquid under the ball;
it returns where that middle is, in radii. The plate's eighth read (`plate/bubblesDrops.ts`)
now samples the dye there, and takes the pocket's share of the column there too. Near the
middle the shift is (2n − 1) + (1/ball − 1)·2(n − 1) times s, about 2 for a bead filling 0.7 of
the half-gap: the dye under it is shown upright and squeezed to about half.

`npm run bubbleoptics -- --law` 8/8 → 10/10: 7c holds ballSeen to a vector Snell trace through
a circle and the liquid under it that shares no line with it (worst 2e-15 radii over four ball
sizes, s 0 to 0.6), monotone, outward, and at the paraxial slope; 7d holds the shader's twin
to the same formula.

What it does not change, measured in the lab (stripes 1.5 cells wide under a row of pockets
0.4 to 4.5 cells, zoom 3): the picture moves by at most 29 levels in a channel. The beads'
windows are small (the lens's aperture passes s < 0.35, a quarter of a millimetre across for a
bead of 0.7 mm), so the squeezed dye is real but a few pixels wide at normal zoom; and a pocket
wider than the half-gap is a pancake, air from glass to glass in its middle, which shows the
lamp because there is nothing under it to show. Real footage agrees on that (pale insides).

## Found
- **38h-16i** (S, open): the dark ring's width is the meniscus's, about 0.65 of the half-gap
  past the lens's cut, whatever the pocket's size: about 1 mm in the curved dish's 3 mm middle.
  The thin layers of real shows (well under 1 mm) give rings a third as wide. The gap follows
  `liquidMl` and `coverWeight`; whether the looks should hold less liquid is the owner's call.
- **38h-16j** (S, open): the ring is pure black on the lamp ground, where drops keep 0.15 of
  the lamp for its spread and the oil's scatter (calibrated from photographs). Both should come
  from the lamp's real angular size against the lens's pupil, not a floor.
- **38h-16k** (S, open): the air's push clears the dye from a fresh pocket's footprint in two
  steps in the lab (the stripes bow out round every pocket), as it should for a pocket that
  appears; it should not keep draining a ball that sits still (see 38h-16f).

## Notes
- **38h-16c**: shipped for the projector's read. The camera's inside-rim read (`airColumn`)
  still reads at the pixel.
- **38h-16c**: `npm run bubbleround` has one red on main at 4bdf8d1, the same to the digit with and without
  this change: "in oil, no grid in the relief by a bubble", the ring 8.8 levels past a round
  picture's against a bar of 8. The bubbles in that check are pancakes (4 cells across a
  1.44-cell half gap), so this change's ball read never reaches them.
