# 38h-16bk: a bubble takes the color of the liquid it sits in

Ships: 38h-16bk

The owner's verdict on the bubbles, from the latest films, was that they are too distracting. So how hard a bubble stands out was measured: nine bubbles on pale dye at show size, as the spread of lightness inside each against the liquid round it. The dark ring everyone had been working on is a thin line. What shouts is the middle, where a bubble that touches both glasses showed the bare lamp, about eleven times as bright as a dark dye beside it.

The bare lamp there was a simplification. A real bubble in a thin gap never wipes the glass: it slides over a film of the liquid on each side (Bretherton's law, and Park and Homsy's for a gap), and the lamp comes through both. At show speeds the two films together are about 3 to 7 percent of the gap; however fast it goes, a finger of air never gets narrower than about 0.58 of the gap, so 0.42 is the most liquid a real one leaves. A new dial, **Bubble Tint** (0 to 1, 0 by default, the phone's Looks sheet too), is that share: 0.7 is the real ceiling, and 1 leaves 0.6, more than any would. The shader sends the lamp through that much of the layer beside the bubble by the same law of absorption as the rest of the plate. Nothing is mixed in as a color, so a bubble in clear water stays clear.

How far a bubble stands out from the liquid (lower is quieter), in the lab at zoom 1:

| Bubble Glow | Bubble Tint | Contrast | Against today |
| --- | --- | --- | --- |
| 0 | 0 | 47.1 | |
| 0.5 | 0 | 39.9 | 15% quieter |
| 0 | 0.35 | 36.6 | 22% quieter |
| 0 | 0.7 | 29.2 | 38% quieter |
| 0 | 1 | 25.2 | 46% quieter |
| 0.5 | 0.35 | 28.9 | 39% quieter |
| 0.5 | 0.7 | 21.3 | 55% quieter |

Tint does nothing for the dark ring by itself; Glow softens it. The two together halve the contrast and stay inside what a real bubble and a real lens can do.

`npm run bubbletint` reads the film's thickness back from the picture, each color apart: 0.210, 0.420 and 0.600 of the gap at 0.35, 0.7 and 1 (bar 0.02), where a tint mixed in like paint misses by 0.13 to 0.30. A bubble too small to touch the glass, clear water, the plate outside the bubbles and the dial at 0 change by no byte. A bubble astride two dyes is one color from side to side, the mean of the two.

**Shortcut, said plainly.** The film is drawn and not carried. The solver keeps the whole of the displaced dye outside the bubble, so the film's share is counted twice while the dial is up, and it does not thicken as a bubble speeds up. 38h-16bl is the real thing.

## Found

- **38h-16bk** (M, done): Bubble Tint, the film of dyed liquid a bubble leaves on the glass, read through by the lamp.
- **38h-16bl** (L, open): carry the film. The solver leaves Bretherton's share of the dye under a moving bubble, thicker the faster it goes, and takes it back as the liquid closes behind. Then the dial scales a real thickness and the dye is counted once.
- **38h-16bm** (S, open): on the dye-as-light ground (Lamp Ground 0) the film takes light from the window but adds none of its own, though the dye there shines.

## Notes

- **38h-16ap**: Bubble Glow makes bubbles quieter, not louder: about 15% at the middle of the dial, most of it on the small ones.
- **38h-16i**: a thinner layer thins the dark ring, which Tint leaves alone. Still the owner's call.
