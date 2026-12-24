# 59-19l: Screen Maze is a maze again over its liquid

Ships: 59-19l

The Mac app's film of Screen Maze after the flicker fix (59-19h; MacBook Pro, 2026-12-24) had no picture coming
back, a pixel changing by 3.8, 6.7 and 6.6 of 255 to the next frame at 5, 10 and 15 s. But it was only partly a
maze: dots and short dashes beside the liquid, rows of dashes running outwards on the left, and the dark parts of
the wall empty until about 11 s. (59-19h's entry says that film's reading would be added to it before the merge;
it is this paragraph.) `npm run videoloop` passed the look, eight seconds after forty dots: 0.34 of 1 one way, 80%
of the light in long pieces.

The check's plate is dots that go out, and the look's liquid does not. The loop's camera has an automatic gain
that closes down, on all of the wall at once, past a mean of 0.34 of white (`LOOP_AGC_MEAN`), and it meters the
whole wall, the liquid keyed into it as well. Read off eight frames of Neon Coral Reef's own app film, the liquid alone, keyed at the look's 0.65, is
0.16 to 0.39 of white as a mean over the wall (it covers 19 to 46% of it); at the 0.75 the look had before 59-19h
it is 0.08 to 0.23 (8 to 24%). So over this look the camera was closed down by the liquid alone much of the time, before any maze had grown,
and what a loop at a gain of 1.05 keeps then is spots and short pieces: the film. It is the liquid and the
camera, and not the dials by themselves: in the check's lab the dials the film had make a maze on a bare wall
(0.34 one way, 40% lit, a stripe every 51 lines), are starved of one beside a liquid left lit (9% lit, below), and
make one again beside the same liquid with the camera's gain held open (54% lit, a stripe every 45; a one-off
with `LOOP_AGC_MEAN` at 100, found by the check's review).

Reproduced in the cloud with the loop fed those eight frames (cross-faded over 20 s and slowly warped, 1280 by
720 so the ring has the app's 720 lines, sixty steps a second), read where the plate lets the loop show: the share
of the light in pieces three stripes long or more, and the share in spots under a stripe long.

| Loop Gain, Loop Key | long at 4, 8, 12 s | spots at 4, 8, 12 s | lit there |
|---|---|---|---|
| 1.05, 0.65 (the look as filmed) | 59, 50, 68% | 14, 25, 8% | 37, 30, 41% |
| 1.05, 0.65, the camera still | 71, 46, 54% | 6, 20, 15% | 40, 37, 43% |
| 1.05, 0.65, Loop Contrast 0.7 | 66, 51, 70% | 11, 22, 8% | 39, 30, 38% |
| 1.3, 0.65 | 82, 60, 83% | 4, 14, 3% | 47, 44, 51% |
| 1.4, 0.65 | 85, 65, 84% | 2, 13, 3% | 49, 45, 51% |
| 1.5, 0.65 | 90, 67, 90% | 2, 7, 1% | 52, 46, 56% |
| 1.3, 0.75 | 62, 87, 87% | 6, 3, 2% | 42, 49, 48% |
| 1.4, 0.70 | 81, 76, 91% | 2, 4, 1% | 49, 52, 56% |
| **1.5, 0.75 (the look now)** | **86, 92, 96%** | **2, 1, 1%** | 46, 58, 55% |

A still camera does not cure it, nor the screen's contrast: it is the gain. So Screen Maze has Loop Gain 1.5, the
top of its dial, and Loop Key back at 0.75. 59-19h lowered the key to let more liquid in and start the maze
everywhere; the gain does that now (lines in 98% of the blocks where the loop shows at 2 s, 100% at 4 s), and what
the lower key let in was the camera's whole allowance. With no liquid on the wall the look's dials still make a
maze and do not fill it (the check's forty dots: 0.29 one way, 95% in long pieces, 53% lit, a stripe every 44
lines, where the dials before read 0.34, 80%, a stripe every 51).

Two new lines of `npm run videoloop` hold it, with a liquid that stays lit: a half disc at each end of the wall,
22% of it each, one bright enough for any key (235 of 255) and one that a key of 0.65 mostly lets in and 0.75
does not (190), which the camera meters as 0.32 and 0.21 of white; the maze is read in the strip between them by
the bars a maze already had. The look's own dials: a maze, 0.19 one way, no block combed, lines all over, 91% in
long pieces, 49% lit, a stripe every 45 lines. The dials its film had (gain 1.05, key 0.65): 9% lit, lines in 58%
of the strip, a stripe every 247, and the same line asks that those dials do make a maze with no liquid, so a
look that had only stopped growing mazes cannot pass for one starved. What is left in the starved strip is a few
long lone lines and not the film's dots, so the line holds the starving and not the starved wall's look. Between
them, measured and not held: gain 1.5 with key 0.65 is a thinner maze (38% lit, a stripe every 55), gain 1.05
with key 0.75 too sparse for one (24% lit, a stripe every 88). Over three layouts of the dots the look's strip
read 0.19 to 0.21 one way, a stripe every 45 to 48, 47 to 50% lit, and the starved one 7 to 12% lit against a bar
of 20. With both discs at 235 the look's own dials fail as well (29% lit, a stripe every 74): the look is held
over a liquid like its own and not over any (59-19m). The check's review found the missing bare-wall control, a
bar on the second disc that the loop's own light could pass, and three sentences that said more than the code.

The Mac app's film of the look as it is now (MacBook Pro, the commit of this entry, the same song and seed as
the film above, 1200 frames at 2560 by 1440, grid 512; `appfilm: all ok`): the maze is back, long joined winding
lines that run every way over most of the wall. About a third of the picture is still black at 2 s, a fifth at
4 s and none by 10 s, where the film above had its dark parts empty until about 11 s. No picture comes back: a
pixel changes by 6.2, 8.6 and 7.8 of 255 to the next frame at 5, 10 and 15 s, and by 11.4, 15.9 and 14.7 at the
least to any frame two to ten on (the film above: 3.8, 6.7, 6.6 and 6.7, 12.4, 12.2; there is more maze to
move). What is not right yet: beside the liquid's edge and at the far left the lines still run in parallel
stripes and rows of dots (59-19q), and the liquid itself is a large flat bright body with little inside it. The
stills were read on the Mac; they are not yet on the sheets page.

## Found
- **59-19l** (S, done): Screen Maze over its liquid was dots and dashes, because the loop camera's automatic gain
  closes down on the liquid and the look ran under unity. Loop Gain 1.5 and Loop Key 0.75; `npm run videoloop`
  now reads the look beside a liquid that stays lit.
- **59-19m** (S, open): the loop camera meters the liquid with the loop, so every loop look over a bright house
  look runs with its camera closed down, and Loop Gain's top is all the answer a look has. A dial for the level
  the camera holds (an auto iris has one), or a meter that reads the loop's own light, would let a maze be had
  over any liquid. Howlround and Mirror Loop were rated as they are: nothing here changes their picture without
  the owner's yes.

- **59-19n** (S, open): `public/looks/screen-maze.webp`, the look's picture in the list, was drawn on
  2026-12-23 and shows the maze as it was before the tube lagged. Draw it again from the look as it is.

- **59-19q** (S, open): in the Mac app's film of the retuned Screen Maze the lines beside the liquid's edge and at
  the far left of the wall are still parallel stripes and rows of dots. The left is where the camera's slow zoom
  carries the maze furthest a trip (the comb of 59-19h); beside the liquid it may be the lag's comet off a moving
  edge. Read both on the film's frames before touching a dial.

## Notes
- **59-19i**: Mirror Loop's straight screen edges and Scan Relief's rough lines are still open; each waits on a
  before and after film for the owner, since both looks were rated a wow as they are.
