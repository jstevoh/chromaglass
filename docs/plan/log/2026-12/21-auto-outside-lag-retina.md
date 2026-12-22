# 47p-7c-2n-b, 47p-7c-2n-c: Auto stops paying for lag it did not make, and draws at the Retina's pixels

Ships: 47p-7c-2n-b, 47p-7c-2n-c

The owner ran a show on the MacBook Pro into the projector, on Auto, and the plate was blurry
on every look; the readout said "Auto — scaled to 256² to hold 30 fps". Two causes, one fix each.

**47p-7c-2n-b.** The governor's lag verdict (`LAG_BEHIND`, 2 refreshes of `emaLag`) read the
whole delay from a frame's submit to its display as the plate's own. With the wall window open
on the projector, part of that delay comes from outside the plate (the compositor and a second
display at another rate). A constant 25 ms of it sank the 4K-stage ladder to its floor,
256²@0.5 at 30 steps, by 16 s, and since lag above `LAG_CLIMB` blocks every climb, it stayed
there for the rest of the show. Now the lag verdict tests itself: the lag moves made in a row
form a chain; after each settles, the lag is compared with the lag and work before the chain's
first move. If work fell but the lag fell less than `LAG_FOLLOWS` (0.5) of that share, the
move bought nothing; if the chain reaches the bottom of the ladder and still bought nothing,
the lag is declared outside: every move of the chain is undone, the lag at that point is
remembered as `lagOutside` (which drifts down with lower readings, `LAG_OUTSIDE_K`), and the
verdicts judge only the lag above it. It waits for the floor because a queue held at its cap
reads the same however far over budget the GPU is: on the Air, Lava Lamp queues at 512² and
384² and only 256² drains it (rungs-held 47p-7c-2x). The cost is one walk down the ladder,
about 20 s at the start of a show with outside lag. Replay of the 4K-stage ladder
(`scratch/lagreplay.mjs`): outside 25 or 40 ms, 256@0.5/30 for the whole show → 768@1/60 by
40 s; outside 25 ms with 6x own work, 256@0.5/30 → 512@1/60; no lag, 12 ms outside, 4x, 8x and
12x own work unchanged. New check `47p-7c-2n-b` in `npm run rungs` (222/222).

**47p-7c-2n-c.** When Auto was not governing the resolution (a fixed quality), the plate's
canvas was sized at dpr 1 times the render scale, so on a dpr-2 Retina screen a fixed quality
drew a quarter of the screen's pixels and the browser stretched them. It now takes the top
dpr of the ladder (`ladderTopDpr`), and the readout says `· N% pixels` when the plate draws
fewer pixels than the screen has. The phone passes no engine status, so it needs no change.

## Found

- **47p-7c-2n-b** (S, Claude) *Auto tells the plate's own lag from lag outside it (2026-12-21).*
  The lag verdict tests its own moves down the ladder and, when a walk to the floor buys
  nothing, undoes them and judges only the lag above `lagOutside`. Owed: the MacBook Pro's
  `lagMs` with and without the wall window on the projector (docs/plan/needs).
- **47p-7c-2n-c** (S, Claude) *A fixed quality draws at the screen's dpr (2026-12-21).*
  `ladderTopDpr`, and the readout's `· N% pixels` when the plate draws fewer than the screen.

## Notes

- **47p-7c-2n** The Lava Lamp fix still holds; its 47.5 ms fed-lag case still sinks, rightly,
  because there the plate's own work is what is fed.
