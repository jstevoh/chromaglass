# Bubbles: one lamp, one focus, and the dye the light really crossed
Ships: 38h-16cw

At normal zoom the smallest bubbles in Classic kept an orange or red point in the middle, and taking the shortcut behind it
out left their edges broken into gray and lilac wedges. The wide ones were a hard white coin in a thick dark ring. A
ray trace through the bubble, the dye, the lens and the lamp gave three causes, all in the light a bubble bends:

- **Two lamps.** The bent light was blurred by the liquid caustics' lamp, a half angle of 0.02, where the bulb the rest of
  the plate is lit by has 0.225. This is the item `25-bubble-glow.md` filed as 38h-16ar. (The id was taken twice: the
  38h-16ar in `38-realism-audit.md`, about `bubblelevel`'s wake line, is another item and stays open, so it is not in `Ships:`.)
- **Two focal planes.** A ball under the gap's width was given the fourth power of its size of the lens's throw, to hide what the
  narrow lamp did to it. That bunched its light into the colored point.
- **The wrong dye.** A small ball throws its light further than its own width, and the light over it came through the liquid
  just past its rim. The plate tinted it with dye read 1.4 mm out. In one even dye the two are the same, so no check saw it;
  where two dyes meet it was the wedges. (The bent light was also tinted on the pixel's own line. That is changed too, but
  put back alone it moves no ball by more than half a level, so nothing here claims it as a cause.)

Now every bubble has the whole throw, the plate's own bulb, and the dye just round its rim.

| | before | now | traced |
|---|---|---|---|
| colors of ten balls 0.32 to 0.8 mm in radius over two dyes, levels of 255 off the trace | 24 to 35 | 4 to 7 | 0 |
| the same over the worst sixth of each ball | 28 to 41 | 5 to 9 | 0 |
| light in the middle of a flat bubble 2.4 mm wide, share of the lamp's | 0.92 | 0.38 | 0.37 |
| light landed inside a circle, share off the trace at Glow 0.5 | 2 to 3% | 0.3% | 0 |

**The rims at zoom 1**, measured again with the opening dials (Glow 0.5, Tint 0.7), rim width as a share of the radius and its
light as a share of the liquid's beside it. The real dome (`25-bubbles-beside-real-dishes.md`) is 18% at 35%.

| bubble, mm wide | dials at 0 | opening dials before this | now |
|---|---|---|---|
| 2.4 | 59% at 4% | 82% at 57% | 55% at 61% |
| 4.8 | 31% at 7% | 43% at 67% | 38% at 67% |
| 7 | | 31% at 64% | 30% at 62% |
| 10 | 16% at 8% | 24% at 73% | 23% at 71% |
| 14 | | 16% at 71% | 19% at 67% |

So the rims are no longer too dark: with the two dials they are lighter than the real one, and near its width from 7 mm up.
The lightness of the rims came with the two dials, not with this change.

**The film**, 2026-12-27, a MacBook Pro's own graphics, 768 grid, zoom 1, Lava Pop at the opening dials, the same 35 bubbles in both
builds (b6d9f8d and dfaa27f). The colored point is gone and the wide bubbles' bright disc has no hard edge. Stand-out is
the difference in L* between a bubble and the liquid beside it, one take each, the middle value over six moments:

| bubble, mm wide | bubbles | before | now |
|---|---|---|---|
| under 0.8 | 10 | 6.1 | 6.9 |
| 0.8 to 1.2 | 9 | 10.7 | 13.0 |
| 1.2 to 2 | 7 | 19.7 | 19.7 |
| 2 to 4 | 6 | 24.3 | 23.5 |
| over 4 | 3 | 21.6 | 20.5 |

So bubbles about a millimeter wide are louder, all nine of them: their middles are as dark as the traced lens has them, and on
pink and pale dye they read as small soft dark dots. Everything over 2 mm is a little quieter. 60 frames a second in both; the
pass that lands the light costs 0.09 ms more. Oil & Water does not visibly change.

- New check `npm run bubbledyes`: bubbles over two dyes and a wide bubble's fall to its rim, against a trace that shares
  no code with the shader. Its controls put the old faults back together, and the lamp's and the dye's apart; each misses on all ten balls.
- `bubblethrough` asked a 0.4 and a 0.6 mm ball to keep half their window's light at Glow 0.5. A real lens leaves 0.38 and
  0.18 of it there, and the plate now leaves 0.45 and 0.21. The owner chose the real lens (2026-12-26), so its four bars are
  four fifths of what a trace has. That trace moved out of `bubblespecks` into `scripts/bubbletrace.mjs`, and both read it.
- `bubblespecks` now judges the middle third it used to print. `bubblecaustic` carried the same second lamp and the same
  shortcut as the shader, so the two agreed with each other and not with a lens; both are out of it.

## Found
- **38h-16di** (S, open): the landing bends every ray at a bubble's middle plane. A flat bubble has two faces, and the lamp has a
  millimeter further to spread from the far one, so one about 3 mm wide keeps 0.96 of the lamp in its very middle where the
  trace has 0.78. `bubbledyes` holds that size to 0.2 and the others to 0.1; the fix brings it to 0.1 too.
- **38h-16dj** (S, open): the light the outer wall mirrors back in is no longer given the bulb's own share for a ball, because the
  landing now carries it, and with it go the 2 to 3% of a ball's bulb light that really is mirrored (`mirrorPass` in
  `src/gpu/wgsl/bubbleOptics.ts`).

- **38h-16dk** (S, shipped by #2546): `npm run bubbleround`'s bead control read 30 and asks for more than 30 once Classic's Oil Beads
  went from 0.08 to 0.07 (#2526). It now states the 0.08 it was set on.
- **38h-16dl** (S, check): `npm run bubblenotch` has two red lines, and had them before this change (built at b6d9f8d: the rim's
  darkest, facing away, 57 where it may be 40; here 47). It draws Classic without naming Bubble Glow and Bubble Tint, so it took the
  0.5 and 0.7 that #2419 made the default; with both named at 0 the same rim reads 7. The nine checks that state both dials don't
  include this one. Its other red line, the spikes its control should draw (0, more than 4 wanted), was not read with the dials at 0.
  No bar was changed.

## Notes
- **38h-16at**: half done. The bent light takes the dye just round the bubble's rim and not the pixel's own; the slant through
  two dyes along one ray is still not followed.
- **38h-16i**: the reason for a thinner layer was a rim twice too thick and four times too dark. At the opening dials it is
  neither from 7 mm up. Best left alone unless the owner still finds the small ones' rims thick.
- **38h-16t**: the glare would lift a rim that already has 60 to 70% of the light beside it where the real one has 35%. Not needed for bubbles.

## Notes
- **38h-16i**, **38h-16t**: the rims this was to cure are no longer darker than the real dome's at zoom 1 (the table above), so
  the advice is to leave the layer's thickness and the projector's glare as they are. Still the owner's call.
