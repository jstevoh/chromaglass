# 38h-16cf: a wide bubble's color counts every bit of the dye round it by its width

Ships: 38h-16cf

A bubble pressed flat against both glasses keeps a film of the liquid that stood round it, and Bubble Tint draws that film from the dye on a ring round the bubble. Every pixel read the ring at twelve points, turned by a number of the bubble's own. Points cannot see how wide a thing is. A thread of dye 1.5 mm across, on the ring of a 10 mm bubble, is a sixty-sixth of the way round: missed by all twelve it left no trace, and under one of them it counted for a twelfth, five times too much, and tinted a whole side of the bubble. As the dye drifted by, the film switched between the two.

**What changed.** The ring is the same for every pixel of a bubble, so it is now walked once a bubble and once a frame, a cell at a step (`src/gpu/filmRing.ts`, `src/gpu/wgsl/filmRing.ts`), and kept as the mean dye of sixteen stretches. The plate weighs those by the pixel's place, with the same Poisson kernel as before, and reads no texture for it where it read twelve. More points a pixel was not a way out: seeing every cell of a big bubble's ring takes some 500 of them.

`npm run bubblering` is the new check. Bubbles of 10 and 5 mm lie in a wash of dye with a thread of another dye, or a clear gap, 1.5 mm wide on one side, at angles across the space between two of the old points. The film is read out of the picture near the thing, in the middle and across from it, and held to Poisson's integral of the ring in the same picture (bar 0.03 of natural-log density, `bubblethrough`'s own).

| Bubble, and what lies by it | Worst before | Worst after |
| --- | --- | --- |
| 10 mm, a thread | 0.536 (1.475 where the ring asks 0.939) | 0.021 |
| 5 mm, a thread | 0.541 (1.626 where it asks 1.084) | 0.024 |
| 10 mm, a clear gap | 0.109 (1.689 where it asks 1.798) | 0.007 |
| 5 mm, a clear gap | 0.163 (1.897 where it asks 1.734) | 0.017 |

On a 384 grid the worst of the four is 0.020. The dye is blended between cells as it is stored, a root of the density, and squared after, because that is how the plate draws the liquid beside the bubble; squared first, a clear gap weighed a quarter less in the film than it does on screen and the 5 mm line missed the bar at 384 (0.031).

`npm run bubbletint` stays green with its bars untouched: a bubble in clear water still changes no byte, and the film astride two dyes is 0.002 off the smoothest film's lean. Its last line, which holds the level to the mean of the two dyes, reads 0.039 against its bar of 0.04. The two pours in that check leave wedges of nearly clear liquid between them, which its mean leaves out and the ring now counts; what the ring in its own picture asks is within 0.008 of the film.

**A shortcut, said plainly.** What the film is worked out from is still the dye round the rim now, not the liquid the bubble slid over. That is 38h-16bl, the film carried by the solver, and it stays open. When it lands, this pass goes.

With Bubble Tint at 0 the pass does not run and the picture is what it was. Phone: the same shader draws the phone's plate, so it ships there in the same change.

## Found

- **38h-16dl** (S, open): the last line of `npm run bubbletint` (the film astride two dyes is the mean of both) leaves out the two wedges of nearly clear liquid between its pours, so it stands 0.001 under its bar with a film that is right to 0.008. Hold the level to the ring's own integral, as the line above it holds the lean. That changes what the check asks, so it waits for the owner's word.

## Notes

- **38h-16bl**: the film's color now follows the whole rim; carrying the film would still give it the texture the bubble slid over, and would retire `filmRing.ts`.
