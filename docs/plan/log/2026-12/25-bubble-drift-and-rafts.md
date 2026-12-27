# 38h-20: bubbles move by themselves on a level plate, and gather into rafts

Ships: 38h-20

Asked for by the owner ("Let's work on bubbles a lot of possible now. They have the most
distance to go."). Until now a bubble had no motion of its own unless the plate was tilted:
in still liquid it sat where it was put for as long as it lived. Two new dials, both off by
default, so today's looks do not move.

**Bubble Drift** pushes each bubble with two real forces (`src/lib/bubbleDrift.ts`). A bubble
squeezed flat between the glasses slides toward the wider gap, which on the default curved
dish is the middle: π·R²·σ(1/h + 1/R)·∇b, the slope of its surface energy. And any bubble
swims toward the warmer, soapier or more alcoholic liquid (Young, Goldstein and Block 1959):
2πR·min(R, h)·|∇σ|. **Bubble Raft** is the capillary attraction between floating bubbles
(Nicolson 1949; Vella and Mahadevan 2005), W·W′/(2πσL)·K₁(d/L), left out past ten capillary
lengths rim to rim, and it lengthens the life of the film between two touching bubbles so a
raft holds instead of merging away. A dial multiplies the force, not the speed: 0 is off, 0.5
is nature, 1 is about 32 times nature.

What `npm run bubbledrift` measures (node, 22 lines, each new force line proven red on its own fault):

| what | measured | law |
| --- | --- | --- |
| a ball in a thermal gradient, 0.3, 0.5, 0.8 mm | 0.0745, 0.1154, 0.1573 mm/s | within 0.1% |
| a flat bubble on the dish's slope, 4, 6, 8 mm | 1.05, 1.67, 2.14 mm/s inward | within 1.6% of the energy's slope |
| a flat bubble in a thermal gradient, 3, 4, 6 mm | 2πR·h·∇σ | within 0.01% |
| alcohol on one side, along x and along y | 17.4 mm/s on both | held at 14 to 21, today's reading |
| the drift dial at 0.25, 0.75, 1, against 0.5 | 0.178, 5.62, 31.5 times | 0.178, 5.62, 31.6 |
| the raft pull against distance | K₁ | within 1.1% |
| the raft pull's size, two 0.5 mm balls 2 mm apart | 235 µm/s | 219 by the law |
| an unequal pair's two forces | 2.444 and 2.444 | equal and opposite |
| seven scattered bubbles, raft dial at 0.9 | one raft, no overlap, then still (0.000 cells net in 10 s) | dial 0 stays scattered |
| a touching pair's film | 4.6 s at 0, 82.2 s at 0.5 | |
| 30 against 120 steps a second | 0.004 of 4.19 cells apart | |
| both dials off, never set, or up and back to 0 | 0 cells (control 5.52) | today's motion |

A bubble 8 mm across near the rim goes 1.0, 8.9, 36 mm in ten seconds at 0.25, 0.5 and 0.75,
and at 1 it is at the middle, 50 mm away. Seven bubbles become one raft in about 30 s at
Raft 0.75 and about 10 s at 0.9 and up.

A finished raft first crept across the plate by itself: pushing overlapping bubbles apart by
equal distances is not equal forces when their drags differ. `settleContacts` solves the
contacts as equal and opposite forces, each bubble answering through its own drag, and the
raft rests.

A bubble still being blown while it vents at the open rim is emptied to a radius of 0 and
stays listed. Its raft weight was 0/0: bubbles in reach stopped dead (43 of 44 steps), and one
it touched got a place that is not a number (598 of 600). It now weighs nothing: 0 and 0.

What is ours and not a published law, said in the module too: the pull is that of an OPEN
liquid surface (under a cover glass it is truly zero, 38h-20b); a flat bubble's Marangoni
force is written to meet the ball's where the two shapes meet; the three drags are added,
which is a bridge between regimes.

The two settings live in `src/lib/bubbleDials.ts`, because `src/types.ts` stood 188 bytes
under the size a file may be.

## Found

- **38h-20** (M, shipped here): **a bubble moves by itself on a level plate and gathers into rafts.**
  Bubble Drift (the gap's slope, warmth, soap, alcohol) and Bubble Raft, off by default.
- **38h-20b** (M, open): **what holds bubbles together under a cover glass.** Bubble Raft
  uses the pull between bubbles floating on an open surface; under a cover there is no surface
  to dimple and that pull is zero. There the liquid's own corners between touching bubbles
  (Plateau borders) sit at a lower pressure and hold the group, and only once they touch.
  Write that as the covered dish's law, and let the open pull apply when the plate has no lid.
- **38h-20c** (S, open): **a bubble that drifts to another gap keeps its radius.** Its volume
  is what should stay: carried from the 1 mm rim to the 3 mm middle a flat bubble should shrink
  to about 1/√3 of its width. `BubbleField`'s other laws (drag, dissolving, merging) also read
  the one rest gap where they should read the gap under the bubble.
