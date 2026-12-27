# 38h-16db: the rim of a small bubble shows the dye round it, not confetti

Ships: 38h-16db

The owner, 2026-12-27, after watching two films of bubbles: "I saw some pixelation a bit". It was not
the video's compression: stills drawn by the same build carried it. Every bubble narrower than the
gap in Oil & Water wore a ring about four pixels wide in which each pixel had a color of its own.

**Cause.** `ballSeen` says where a line through the ball meets the liquid under it. It was held
only where the ball's own wall turns the line away (n s = 1). But a line that has turned by δ gets out of
the dish only while n sin δ < 1; past that it is trapped in the layer and images no point. Between
the two, the outer quarter to third of the ball, the old line landed 5 to 19 radii out in water and up to
hundreds of radii out in half-mixed oil, where δ passes a right angle (n = √2, 58% oil) and its tangent
runs through infinity. Pixels side by side read the dish cells apart.

Found on a real GPU by redrawing one frame (Oil & Water, 1024 grid) with one input changed at a time.
Mean color jump between neighboring pixels at the rim, bubbles 1.90 / 0.90 / 3.98 mm across:
31.8 / 62.1 / 3.7 as it was, 4.7 / 5.5 / 3.7 with the lens off, no change from the rim's dye, the milk or the light trace.

**Fix.** The line is held at the last one that leaves the dish: with φ = ½ asin(1/n),
s = sin φ / √(n² − 2 n cos φ + 1), 0.70 of the radius in water and 0.56 in oil, the same places the
lamp's light ends and the trapped ring begins. The lens inside it is unchanged to the byte.

`npm run bubblewindow` (new, lab53, about 2 minutes), over smooth striped dye, levels from one pixel to the next at 0.75
and 0.85 of the radius:

| ball | water before | after | oil before | after |
|---|---|---|---|---|
| 0.45 mm | 58.6, 46.2 | 15.1, 13.2 | 59.5, 47.8 | 11.1, 10.9 |
| 0.60 mm | 52.2, 38.6 | 12.6, 11.5 | 54.8, 50.2 | 10.2, 9.5 |
| 0.75 mm | 37.5, 30.8 | 9.5, 8.5 | 54.8, 62.0 | 7.2, 6.5 |
| 0.95 mm | 38.5, 24.3 | 8.7, 6.9 | 53.6, 57.2 | 6.2, 5.4 |

What is left is the dye's own change over the stretch the ball squeezes into a pixel (0.96 to 1.2 of it;
3.5 to 10 before). The phone and the desk draw the same plate shader.

Filmed on a real GPU, before and after, same seed and same moments (mean color jump between neighboring pixels at the
rim). Oil & Water: a 1.9 mm bubble 31.0 to 6.7, a 0.9 mm bubble 62.2 to 12.3, a 4 mm bubble (fills the gap, so not this lens)
3.7 both; median of the small bubbles over ten moments 30.7 to 8.3. Classic: 4.0 to 3.7, it was calm already.
Nothing further than 1.3 radii from a bubble changed. Plate pass 5.08 to 5.18 ms and 3.59 to 3.63 ms, within the takes' spread.

Tried and not it: the dye at a pancake's rim (`liqB`), the milk, the outward light trace, cell noise in
the dye.

## Found

- **38h-16db** (S, shipped here): small bubbles wear a ring of pixels in unrelated colors.
- **38h-16dc** (S, open): a trapped ray gathers the dye's light all along its way, `GUIDE_GAPS` gaps of it. It is
  given the dye at one point, where the last free line lands (a shortcut, said in `ballSeen`'s comment). The
  real thing is that sum, as the ring's light already does it for its own part.
  On the films this is what is left to see: flat, hard-sided wedges across a rim where the dye changes color
  quickly beside the bubble. The point in each bubble's middle (38h-16cw) may have a share in it; not told apart yet.

## Notes

- **38h-16cv** The dotted grid is traced, and it is not the bubbles'. Oil laid at an even 0.6 share turns into a one-cell
  checkerboard in about 5 steps with no bubble on the plate: `faceFlux` (`wgsl/fluid/oil.ts`) takes the
  interface's direction from the face's own difference at unit length, so any small difference between two
  cells of mixed oil is sharpened at full strength (`mixPour.ts` already notes it). On a real GPU the oil
  swaps between 0.80 and 0.95 from cell to cell in a pale patch, and the dye by 4 to 6% with it. Likely fix, not tried: directions
  from cell-centered gradients averaged to the faces, in which a checkerboard has none. It touches every oil look, so it is
  its own piece, after 38h-16aw.
- **38h-16cx** The straight glints with sharp bends in big stretched bubbles are still there; they are the outline's shape,
  not this.
