# Small bubbles are soft spots now, not black dots
Ships: 38h-16cu

In Classic a bubble under about 1.2 mm read as a black dot at normal zoom, 0.16 to 0.26 of the liquid's light, with the
dials up or down. Asked first: how dark should one be? A ray trace of the real layer (ball under the top glass, dye over
and under it, the lens and lamp the plate already uses) says it depends on the focus. In focus a small ball is a dark dot,
0.15 to 0.31 for 0.32 to 0.6 mm radius, and ours matched. But a show opens focused 2 mm past the bubbles, and there it is
0.54 to 0.61 with a soft edge.

The missing light never touched the bubble. The lamp has a width, so 2 mm past, the light through one point comes down a
cone 0.9 mm across at the bubbles, and a ball smaller than that cannot block it all. The plate moved each bubble's bent
light to that focus and left its shadow behind, sharp and full black. A new pass draws the shadow at the same focus.

| radius, mm | before | now | traced |
|---|---|---|---|
| 0.32 | 0.20 | 0.71 | 0.61 |
| 0.4 | 0.16 | 0.63 | 0.55 |
| 0.5 | 0.20 | 0.57 | 0.54 |
| 0.6 | 0.26 | 0.58 | 0.58 |
| 0.8 | 0.52 | 0.74 | 0.75 |

Light over the whole ball, as a share of the liquid's, Glow 0.5 and Tint 0.7. With both dials at 0 no byte moves. It needed
neither 38h-16i (a thinner layer) nor 38h-16t (projector glare and room light); both stay off and stay the owner's call.

- New check `npm run bubblespecks`: the plate against the trace, and the old drawing misses it.
- `bubblecaustic`'s not-a-number line now covers both passes: it finds the rim's floor twice and searches both targets.

## Found
- **38h-16cw** (S, open): a ball's own light still takes a share of the throw (fourth power of its radius in half gaps,
  `lib/bubbleGlow.ts`), so the smallest balls are up to 0.10 brighter than traced. With the shadow drawn right that
  shortcut may no longer be needed. Taking it out asks `bubblethrough` again, whose bars were set with it in.

## Notes
- **38h-16ar** (the lamp has two sizes, 25-bubble-glow.md): the shadow takes the plate's own lamp, nine tenths of an aperture
  of 0.25. The landed light still blurs by 0.02. With a bare projector lens (0.11) a small ball would be 0.22 to 0.32,
  still lighter and softer than it was, so the size of the real lamp sets how faint these get.
