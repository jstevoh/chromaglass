# Small bubbles are soft spots now, not black dots
Ships: 38h-16cu

In Classic a bubble under about 1.2 mm read as a black dot at normal zoom, 0.15 to 0.26 of the liquid's light, with the
dials up or down. Asked first: how dark should one be? A ray trace of the real layer (ball under the top glass, dye over
and under it, the lens and lamp the plate already uses) says it depends on the focus. In focus a small ball is a dark dot,
0.11 to 0.21 of the liquid's light for 0.32 to 0.6 mm radius, and ours was one. But a show opens focused 2 mm past the
bubbles, and there it is 0.48 to 0.60 with a soft edge.

The missing light never touched the bubble. The lamp has a width, so 2 mm past, the light through one point comes down a
cone 0.9 mm across at the bubbles, and a ball smaller than that cannot block it all. The plate moved each bubble's bent
light to that focus and left its shadow behind, sharp and full black. A new pass draws the shadow at the same focus.

| radius, mm | whole ball: before | now | traced | outer third: before | now | traced |
|---|---|---|---|---|---|---|
| 0.32 | 0.15 | 0.70 | 0.60 | 0.06 | 0.63 | 0.64 |
| 0.4 | 0.16 | 0.62 | 0.52 | 0.02 | 0.56 | 0.61 |
| 0.5 | 0.19 | 0.57 | 0.48 | 0.03 | 0.52 | 0.60 |
| 0.6 | 0.26 | 0.57 | 0.49 | 0.04 | 0.47 | 0.61 |
| 0.8 | 0.49 | 0.72 | 0.63 | 0.13 | 0.51 | 0.64 |

Light as a share of the liquid's, Glow 0.5 and Tint 0.7, each color traced through its own dye. With both dials at 0 no
byte moves. It needed neither 38h-16i (a thinner layer) nor 38h-16t (projector glare and room light); both stay off and
stay the owner's call.

- New check `npm run bubblespecks`: the plate against the trace, and the old drawing's ring misses it.
- `bubblecaustic`'s not-a-number line now covers both passes: it finds the rim's floor twice, and a new line sums the shade
  and searches it.
- `bubbleoptics` 17 reads the sum of a bubble's lights as text; the new light is in that text now.

## Found
- **38h-16cw** (S, open): a ball's own light still takes a share of the throw (fourth power of its radius in half gaps,
  `lib/bubbleGlow.ts`), so the light stays bunched in the middle: 1.03 to 1.70 of the liquid's over the inner third, where
  0.19 to 0.63 is traced, and 0.08 to 0.10 too much over the whole ball. That is a small white dot in each. Tried with the
  shortcut out (one line, `focus` in `wgsl/bubbleCaustic.ts`): 0.25 to 0.77 in the middle, 0.63, 0.53, 0.49, 0.48, 0.61 whole.
  It turns `bubblethrough` red, whose bars (a 0.4 and a 0.6 mm ball keep half their light in the middle; 0.43 and 0.20
  then) were set with it in, so it is the owner's call.

## Notes
- **38h-16ar** (the lamp has two sizes, 25-bubble-glow.md): the shadow takes the plate's own lamp, nine tenths of an aperture
  of 0.25. The landed light still blurs by 0.02. With a bare projector lens (0.11) a small ball would be 0.19 to 0.28,
  still lighter and softer than it was, so the size of the real lamp sets how faint these get.
