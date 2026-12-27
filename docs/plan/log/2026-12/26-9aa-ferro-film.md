# The ferrofluid's edge stops leaking into clear dish, and none of it is lost to the music

Ships: 9aa-3, 9aa-5, 9aa-6, 9aa-7

**The leak (9aa-5, with 9aa-3).** The separation step (`phaseCHVolume`) moves ferrofluid across a
face at a rate set by how mixed the two cells are. It read that off the mean of the two, 4m(1 - m), and
the mean of a full cell and an empty one is a half: the rate was at its highest across a clean edge, and
every carried edge bled a film into the empty cell beside it. Film that thin (a share under about 0.21)
sits where the energy well is convex, so it is spread, never gathered back. The rate is now the product
of each cell's own, 16 c1(1 - c1) c2(1 - c2): nothing if either cell is pure, and falling with the square
of the share in thin film. That is also what the mathematics asks for: a mobility falling only linearly
leaves diffusion through the bulk beside a polynomial well (Lee, Münch and Süli 2015 and 2016). It is
still symmetric, so the amount is kept to rounding, and no faster, so the step is as stable.

Ferro Paint at 128², forty steps after its pour, Thin Gap on. The clear dish starts at 37.2%.

| the separation's rate | clear dish | film, 0.12 to 0.5 |
| --- | --- | --- |
| off the mean of the two cells (was) | 29.2% | 19.0% |
| off the mean, squared | 30.6% | 18.7% |
| **the product of each cell's own (ships)** | **34.0%** | **16.8%** |
| no separation at all | 35.6% | 15.5% |

**The music takes nothing (9aa-6).** The mean share is the wrong thing to watch. In the running app on
Metal, over 70 seconds of the band, the share fell from 0.447 to 0.377 while the gap rose from 0.0304 to
0.0362, and the amount, share times gap, read 0.0133 at every sample. The music's pours add liquid, the
cover glass floats up on it (38r-5), and the same ferrofluid in a deeper gap covers less of the plate.
Silent, or with the look's sound cords off, nothing pours and neither moves. It does not run on: the
meniscus at the glass's edge holds about 2.5 mm, a gap of 0.0375, and past that the extra runs off the dish.

**The clear-dish line covers both carries (9aa-7).** It pours once more with Thin Gap off, where the plain
carry runs.

**Why it dims as well.** The music's pours again, by their dye. On Metal with this fix in, the middle of the
picture reads 0.096 at 10 s and 0.057 at 25 s, then holds between 0.048 and 0.057 to 70 s; without the
sound it settles near 0.10. The ferrofluid is not the difference: its shares at 70 s, through the plate's own
absorption law, let 0.157 of the light through with the band playing and 0.159 without. The dye is: its mean
goes from 0.38 to 0.42 with the band, and fades from 0.34 to 0.20 without. (The split is worked out from the
readings, not filmed with one of them held.) Some of the first drop, 10 to 25 s, is in every arm: the pour's
own edges settle then, and the grid steps from 384² to 512².

**The checks.** `npm run ferrofilter`: the clear dish's bar tightens from 11% to 5.5% of the plate (3.2%
now, 8.0% with the leak); a line with Thin Gap off (16.4% lost, bar 18%, 19.3% with a minmod carry); a line
that pours six times onto the look and asks that the glass rise by what was poured (1.126 times, both) and
the amount not move (bar 0.1%).

COUNTS

## Found

- **9aa-9** (S, open, the owner's eyes): with the band playing Ferro Paint sits at half the brightness it has
  in silence, because its pours lay dye faster than it fades. It levels by about 25 s and keeps its colour, where
  the silent plate goes pale, so this is a choice about the look, not a fault: pour less, or let it fade sooner.

## Notes

- **29c-1**: the deep plate's own separation (`phaseCH`) still has one rate everywhere and takes most of
  what the Thin Gap off line loses: with this item's rate in it the clear dish reads 26.9% against 20.9%,
  and 27.0% with no separation. Left alone: no look ships with Thin Gap off, and changing it broke the
  spikes, the maze and the fingers before.
