# 38h-16bp: a real drop is flat too, so ours are not given a dome

Ships: 38h-16bp

38h-16bp said, by eye, that our oil and dye drops are flat discs where real ones are shaded like domes, and
asked for the light to be measured from middle to edge before anything was built. Measured, the real drops
are flat over most of their width as well. Nothing in the drawing changes here.

How far out from the middle (1 is the edge) the color holds before it starts to fall:

| | flat out to |
|---|---|
| real 1969 projected film, two passages | 0.85 to 0.9 |
| real dish lit from behind, 105 dyed drops | 0.8 to 0.85, and the fall is about 2 pixels wide whatever the drop's size |
| our oil body, Classic and Clock Glass, lab at 256 | 0.9 or more |
| our small drop, a third as wide, lab at 256 | about 0.65 |
| the drops Clock Glass lays, lab, 10 steps in | 0.3 to 0.65 |
| the same drops, 120 steps in | about 0.65 |

The glass explains it. The layer is about 2 mm deep. A body of oil wider than that touches both glasses and is
as thick at nine tenths of its radius as in its middle; only its last millimeter rounds off, which is 1.28 cells
of a 256 plate. The solver already carries that rounding (`meniscus.ts`) and the plate already draws a bead
smaller than the gap as the ball it is (`bubblesDrops.ts`). So the real thickness gives a wide drop no dome, and
a dome drawn on one would be the painted shade the item rules out.

What the eye caught in the real drops is something else: many large ones hold their color unevenly, with a
darker patch off to one side. Over the inner 0.85 of five drops, the green channel's darkest twentieth to its
lightest twentieth ran .07 to .43, .13 to .52, .11 to .55, .14 to .43 and .24 to .54. The patch sits 0.2 to 0.55
of a radius from the middle, nearly always toward the bottom of the picture, and stays for the 1.7 s
measured. That is 38h-16bx below.

## Found

- **38h-16bx** (M, open): a large real drop holds its dye unevenly, darker to one side, where ours is one even color. Why is not known. Three things would do it and they tell apart: a dish that is not level (the patch sits on the same side in every drop and stays there), a flow turning inside the drop (it moves round as the drop is carried), and dye still mixing in (it fades with the drop's age). Follow the patch in several real drops over ten seconds or more first, then carry whichever it is in the solver. It must not make the drops stand out more than they do: read `beadstand` before and after.
- **38h-16by** (S, open, cause not found): in stills from a running show, the light spots inside a near-black oil body on Clock Glass, and two on Oil & Water, are shaded much more strongly than the real drops measured: the light falls from .80 in the middle to .28 at the edge, where those are flat. The same with Bubble Glow and Bubble Tint off. The lab does not make them. Over a near-black body air bubbles come out as flat white discs, Oil Beads do not show, and small light drops of three sizes come out flat with a hard edge (254 out to eight tenths of the radius for the largest). A phase wall drawn too wide and dye laid with a soft edge do not account for it either. Next: stop the running app on such a spot, on a real GPU, and read the plate's own fields there (dye, oil share, air, thickness) to see what the spot is before changing how it is drawn.

## Notes

- **38h-16bq**: its log entry filed the item on Oil Beads doing two jobs as 38h-16br, an id already taken the same day by the quieter bubbles film. It is now 38h-16bw.
