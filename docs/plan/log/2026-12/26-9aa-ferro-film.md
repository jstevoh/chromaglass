# The ferrofluid's edge stops leaking into clear dish, and none of it is lost to the music

Ships: 9aa-3, 9aa-5, 9aa-6, 9aa-7

**The leak (9aa-5, with 9aa-3).** The separation step (`phaseCHVolume`) moves ferrofluid across a
face at a rate set by how mixed the two cells are. It read that off the mean of the two, 4m(1 - m), and
the mean of a full cell and an empty one is a half: the rate was at its highest across a clean edge, and
every carried edge bled a film into the empty cell beside it. Film that thin (a share under about 0.21)
sits where the energy well is convex, so it is spread, never gathered back. The rate is now
the smaller of the two cells' own, 4 min(c1(1 - c1), c2(1 - c2)): nothing if either cell is pure, and the full
rate between two alike, which is along an edge, the way an edge is smoothed. It is still symmetric, so the
amount is kept to rounding, and no faster, so the step is as stable.

Ferro Paint at 128², forty steps after its pour, Thin Gap on. The clear dish starts at 37.2%.

| the separation's rate | clear dish | film, 0.12 to 0.5 |
| --- | --- | --- |
| off the mean of the two cells (was) | 29.2% | 19.0% |
| off the mean, squared | 30.6% | 18.7% |
| the geometric mean of each cell's own | 31.7% | 18.0% |
| the product of each cell's own | 34.0% | 16.8% |
| **the smaller of each cell's own (ships)** | **33.9%** | **17.1%** |
| no separation at all | 35.6% | 15.5% |

**The product was tried first, and filmed.** It is the mobility the mathematics points to (a linear one leaves
diffusion through the bulk beside a polynomial well: Lee, Münch and Süli 2015 and 2016), it passed every
check but two, and it tore both looks: it slows the rounding of an edge along with the leak, and in the
maze looks this step is all that rounds one (9h). So five rates were played in the app on Metal with the
band, two seeds, four times each, 512 cells. "Ragged" is the half-full line's length in plate widths over
the root of the area it holds; light and black are the plate's alone.

| | ragged | clear | film | light | near black |
| --- | --- | --- | --- | --- | --- |
| Ferro Paint, the mean (was) | 88.6 | 15.1% | 22.2% | 0.105 | 45% |
| the product | 93.1 | 16.9% | 25.2% | 0.081 | 56% |
| the geometric mean | 89.8 | 17.3% | 22.2% | 0.113 | 45% |
| **the smaller (ships)** | **90.2** | **21.4%** | **21.9%** | **0.119** | **46%** |
| Magnet Garden, the mean (was) | 42.6 | 34.5% | 11.0% | 0.111 | 24% |
| the product | 46.2 | 47.5% | 13.4% | 0.156 | 28% |
| the geometric mean | 45.3 | 37.3% | 11.9% | 0.117 | 25% |
| **the smaller (ships)** | **45.5** | **44.0%** | **9.9%** | **0.143** | **22%** |

(Means over the moments at which every rate ran at 512 cells, six and five of eight. The fifth, the mean when
gathering and the geometric mean when spreading, read between the last two.) The edges are not quite what
they were by that number, 2% and 7% longer, but whole to look at; the product also left Magnet Garden's thin
film standing as a net of dark threads, and this does not.

**The music takes nothing (9aa-6).** The mean share is the wrong thing to watch. In the running app on
Metal, over 70 seconds of the band, the share fell from 0.447 to 0.377 while the gap rose from 0.0304 to
0.0362, and the amount, share times gap, read 0.0133 at every sample. The music's pours add liquid, the
cover glass floats up on it (38r-5), and the same ferrofluid in a deeper gap covers less of the plate.
Silent, or with the look's sound cords off, nothing pours and neither moves. It does not run on: the
meniscus at the glass's edge holds about 2.5 mm, a gap of 0.0375, and past that the extra runs off the dish.

**The clear-dish line covers both carries (9aa-7).** It pours once more with Thin Gap off, where the plain
carry runs.

**Why it dims as well.** The music's pours again, by their dye. On Metal with the product in, the middle of the
picture reads 0.096 at 10 s and 0.057 at 25 s, then holds between 0.048 and 0.057 to 70 s; without the
sound it settles near 0.10. The ferrofluid is not the difference: its shares at 70 s, through the plate's own
absorption law, let 0.157 of the light through with the band playing and 0.159 without. The dye is: its mean
goes from 0.38 to 0.42 with the band, and fades from 0.34 to 0.20 without. (The split is worked out from the
readings, not filmed with one of them held.) Some of the first drop, 10 to 25 s, is in every arm: the pour's
own edges settle then, and the grid steps from 384² to 512².

**The checks.** `npm run ferrofilter`: the clear dish's bar tightens from 11% to 5.5% of the plate (3.4%
now, 8.0% with the leak); a line with Thin Gap off (16.4% lost, bar 18%, 19.3% with a minmod carry); a line
that pours six times onto the look and asks that the glass rise by what was poured (1.126 times, both) and
the amount not move (bar 0.1%); and a line that runs the separation alone on a scalloped pool and asks that 70%
of its line's extra length go (75% now, 92% with the leak, 66% with the product, which passed all the others)
without a film left round it, which is what a plain blur in its place leaves (0.104 of the plate, bar 0.03, 0.023 now).

On Metal, with the smaller share in: ferrofilter 21 of 21, ferrodrag 3 of 3 (54 of the 110 cells held, 98.2% of
the liquid kept), ferrohold 5 of 5, ferroblack 7 of 7, thickwalls 6 of 6, bondmaze 5 of 5, spikes 7 of 7, domes
4 of 4, ferrodrop 15 of 15, ferroedge 7 of 7, physics 21 of 21, maze 4 of 4. Three stay red as they are on main:
fingers' rings 3 of 4 (the gaps still read 13%, bar over 33%: this does not move them), ferropress 6 of 7,
ferrolook 8 of 10.

ferrorest went red, 5 of 6: its line 5 counted whole cells over a half, 110, 104 and 108 at steps 20, 200 and 380, a
gain of 4 where it allowed 3, with the amount steady (main: 108, 102, 104). Read between the cells, with the drop
poured at four places inside one cell, the area moves by 0.3 to 0.6 of a cell over those 180 steps (main: -0.1 to 0.1)
while the count moves by 0 to 4 (main: -1 to 3). So the red was mostly the counting; the area does creep up half a cell
more than on main, and levels by step 540. The owner chose to have the line read the drop's real area, with its bar
brought in from 3 cells to 1, both ways, and without the old way out for a drop that loses half of what it lost before.
On Metal the line reads +0.36 now, -0.05 with main's rate, and -1.98 (red) with one rate everywhere, the leak this
check was written for; ferrorest is 6 of 6.

**Filmed.** Sixty seconds of each look with the band, on Metal in Chrome, one take each, before and after:
brightness 0.21 to 0.22 (Ferro Paint) and 0.26 to 0.31 (Magnet Garden), near black 48% to 47% and 32% to 29%, frame
on an edge 27% to 27% and 22% to 24%. The busy dark patches are about as ragged as before; this does not smooth them.

## Found

- **9aa-9** (S, open, the owner's eyes): with the band playing Ferro Paint sits at half the brightness it has
  in silence, because its pours lay dye faster than it fades. It levels by about 25 s and keeps its colour, where
  the silent plate goes pale, so this is a choice about the look, not a fault: pour less, or let it fade sooner.

- **9aa-10** (S, open): ferrorest's lines 1 and 2 no longer catch the leak they were written for. With one rate
  everywhere the drop now keeps 100 of its cells (bar 88) and its film grows by 81 cells (bar 120), so both pass; the
  84 cells and +248 they print are readings of an older solver. Line 5 alone goes red on it. Bars for the film to
  sit between: +30 now, +66 with main's rate, +81 with one rate. A bar moves on the owner's word.

## Notes

- **29c-1**: the deep plate's own separation (`phaseCH`) still has one rate everywhere and takes most of
  what the Thin Gap off line loses: with this item's rate in it the clear dish reads 26.9% against 20.9%,
  and 27.0% with no separation. Left alone: no look ships with Thin Gap off, and changing it broke the
  spikes, the maze and the fingers before.
