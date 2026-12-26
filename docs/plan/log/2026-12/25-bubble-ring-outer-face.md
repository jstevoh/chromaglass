# 19ak-59, 19ak-74d: a bubble's ring in oil is round on the dish, because the dish's face reflects as a face does

Ships: 19ak-59, 19ak-74d

`npm run bubbleround` line 5 ("in oil, no grid in the relief by a bubble") was red on main at
8.8 levels past a round picture's, bar 8. It is 5.9 now, with no bar,
input or check changed.

**The cause.** The lens's ray, traced back, crosses the pocket and leaves through the dish's
outer face. `bubbleLight` let it leave whole until the critical angle and trapped it whole from
there, so the wall went from the thin dye's glow to the trapped ring's in a step of no width (in
oil at s 0.56 of the wall: the guided share 0.07 to 0.93). On the picture that is 60 levels to 120
inside two pixels, about 0.9 of the bubble's radius out. A pixel cannot hold a step, so its eight
points fell on either side of it differently round the circle, and the ring came out in beads. The
step was always there; the clock-glass dish (42a-1) moved it to where it shows.

Ruled out first, each on line 5's own rig:

| arm | ring, dish | ring, flat plate |
| --- | --- | --- |
| main | 8.77 | 5.67 |
| 32 points a pixel, not 8 | 7.68 | |
| the half gap held at one number across the bubble | 8.66 | |
| **the outer face on Fresnel's curve** | **5.87** | **4.28** |

**The fix.** Glass to air is a face like any other: it takes back a growing share of a ray before
the critical angle, all of it there. `faceLeaves` (`src/lib/bubbleOptics.ts`, its twin in
`src/gpu/wgsl/bubbleOptics.ts`) is that share, against a ray going straight out, so the clear
middle of a bubble is as it was. In oil a tenth of the ray is lost by s 0.53, half by 0.556, all
at 0.559. What the face keeps is trapped. The draw still takes eight points a pixel.

Read whole after it, on software WebGPU: `bubbleround` 11 of 11 (exit 0, where main exits 1),
`bubbleoptics` and `bubblelook` all ok (a big bubble's band on the lamp ground 22 and 21%, as on
main).

## Found

- **19ak-59c** The wall's mirrored ray still takes a yes or no at the critical angle. The same
  face reflects it on the same curve, which would dim the outline's outer thread between s 0.912
  and about 0.95 in water. Laws 3 and 16 of `npm run bubbleoptics` are written to the yes or no
  (law 16 pins the shader's line), so this waits on the owner's word to restate them. It draws no
  beads today: line 5 read 5.87 with it and without it.
- **19ak-59d** What the face takes back is counted as trapped whole. A ray that steep loses a
  little again at each later face; following it through GUIDE_GAPS faces would leave the ring a
  shade darker just inside its bright edge.

## Notes

- **38h-12** `airlens` reads 7 of 11 in the cloud, the same four lines with the same numbers on main
  without this change (16 and 17% at tilt where the law says 2%; the closeup's wall 1.19).
