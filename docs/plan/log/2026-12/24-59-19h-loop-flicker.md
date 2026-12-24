# 59-19h: a video loop is one picture, not several shown in turn

Ships: 59-19h

The films of the seven video looks, taken on the MacBook Pro in the Mac app on the night of 2026-12-23, showed
Screen Maze swapping between two different mazes on every frame, thirty times a second, in both takes. That is a
flicker in the band that harms people who are sensitive to flashing light, and the look had been on Latest since
the morning (Stable never had it: its last promote was 2026-12-22).

The cause is in the loop, not the look. A trip round the loop takes Loop Delay, so at a delay of two steps a
picture was made from the one two steps back and never from the one before it. That is two loops that do not
meet. Fed the same liquid they grow two different mazes, because a maze grows out of the camera's noise, and the
wall showed them in turn. At eight steps (Mirror Loop's 0.13 s) it was eight pictures in a ring. Howlround and
Mirror Loop hid it, because their pictures are the liquid's copies and not the loop's own growth.

The cure is the lag of the camera's tube, which a real camera of that kind has: its beam does not wipe the target
clean in one scan, so half of the last step's picture is still in this one (`LOOP_LAG`, 0.5 a step; a vidicon
keeps 0.58 a field). Every step is now tied to the one before it, whatever the delay. A still picture is the same
picture with it, and one that moves trails a short comet, as old video does.

The tube holds a picture a step on its way (a half at once, a quarter a step late, an eighth two), so the screen
is now read a step nearer than the delay and a trip still takes Loop Delay: without that, every camera that turns
turned slower, by a third at Screen Maze's two steps. What the lag costs is the shortest trip, which is two steps
(33 ms at sixty a second, 67 ms at thirty): the bottom of the Loop Delay dial, 17 ms, now does what 33 ms does.

`npm run videoloop`, sixteen new or changed lines. A flicker is a picture that comes back, so the eight flicker lines
read the change of a pixel (the channel of it that changed most, in 255ths, as a mean over the wall) from a frame
to the next, and the least such change to any frame two to ten on; the first may not be over the second by more
than the noise, over the wall or in any block of 20 pixels. With the lag at 0, and with it:

| the loop | lag 0: to the next, the least later | with the lag |
|---|---|---|
| the screen read two steps back, 60 frames a second | 92.2, 2.0 | 1.0, 1.1 |
| two steps back at 30 frames a second | 64.6, 2.1 | 1.1, 1.4 |
| eight steps back | 34.7, 1.6 | 0.7, 0.8 |
| two steps back, peaking, gain and contrast at their tops | 17.5, 0.6 | 0.3, 0.4 |
| eight steps back, the same tops | 12.0, 0.4 | 0.3, 0.4 |
| two steps back, the picture red and blue by turns | 116.5, 1.9 | 0.9, 1.1 |
| 33 ms and a camera turning, the maze look's dials when it flickered | 112.1, 56.4 | 8.8, 17.1 |
| the maze look's own dials as they are now, a kick on its peaking | 110.4, 19.2 | 8.3, 16.4 |
| the worst block of 20 pixels in any of them | 193.3, 2.4 | 1.3, 0.9 |

The longest delay, 0.4 s, is a trip of 24 steps, where nothing comes back within ten frames whatever the loop
does. Its line asks that the trip come round as one picture that moves: the change to the next frame must be under
a quarter of the most the picture changes round the ring. Lag 0: 28.7 of 41.1, and 1.1 a whole trip on, which is 24
pictures shown in turn. With the lag: 2.8 of 17.6.

How much lag: at 0.2 a step the dials' tops still alternated, at a third they read 1.5 against 0.4, at a half 0.2
against 0.3. A lag by the clock (so many milliseconds) was tried first and failed at thirty frames a second, where
a step is twice as long and the tie half as strong: 10.5 against 1.9. A share a step is also what a tube does, since
the beam reads the target once a field.

Two more lines hold the lag itself. A disc put out is at 114, 55, 28 and 12 of 230 on the four steps after (115,
58, 29, 14 by the half). And the third copy of a flash first shows three steps before three delays, at an eighth:
33 of 255 at 30, 60 and 120 frames a second, for 34. That second reading holds a trip to its step: one step short
reads about 150 there and one long reads nothing. The trip's own lines (place, size, hue, contrast, the amount,
Physical light) now light their disc for six steps and read the copy at its sixth, where the lag has let it up to
98%; at the three steps they had, it is at seven eighths, and the light a trip gives back read 96 for 128.

What the first draft of the measure missed, found by the check's review and each now a line or a part of one: a
flicker between two colours of one brightness (it read brightness alone), a flicker in a thirtieth of the wall
(the mean hid it), a ring longer than ten frames, a wall that had stopped, and a tube line that read its half
from the shader and so passed with any.

The film of the fix, and what the lag cost the maze. The Mac app's film of the fixed loop (the same song and seed as the first take, 1200 frames) has no picture
coming back. The mean change of a pixel at 5, 10 and 15 s, of 255: to the next frame 6.8, 8.2 and 7.3 where the
first take read 68.4, 78.5 and 63.2; to the nearest of the frames two to ten on 12.5, 15.2 and 13.6 where it read
47.9, 44.5 and 40.6. But it was not a maze any more: stripes streaming out of the middle, and a flat red down one
side.

A tube that lags blends each picture with the one before it. Whatever the camera carries along is so blended with
itself a step behind, which rubs out the lines that lie across the way it is carried and leaves the ones along it.
The look's camera zoomed 1.012 a trip and turned 0.7°, which at the corner of the picture is 12.6 of the frame's
720 lines a trip, against a maze with a stripe every 51 (the camera it has now: 3.9). The measure is how far the
lines in a patch all run one way (the brightness's slopes in a block about 45 pixels square, as the share of them
along the block's strongest direction: 0 every way, 1 parallel; drawn stripes read 1.00 and drawn discs 0.04),
and the share of the blocks over 0.7, which are combed. Eight seconds after forty dots at 480 by 270, with the
look's other dials:

| the camera, a trip | lines one way | blocks combed | wall with lines |
|---|---|---|---|
| still | 0.19 | 0% | 100% |
| zoom 1.004, turned 0.1° | 0.29 | 2% | 100% |
| turned 0.1°, not zoomed | 0.30 | 2% | 100% |
| zoom 1.005, not turned | 0.33 | 3% | 100% |
| **zoom 1.005, turned 0.1° (the look now)** | **0.34** | 8% | 100% |
| zoom 1.003, turned 0.2° | 0.38 | 9% | 100% |
| zoom 1.002, turned 0.25° | 0.42 | 9% | 98% |
| zoom 1.004, turned 0.25° | 0.42 | 18% | 100% |
| turned 0.25°, not zoomed | 0.43 | 10% | 88% |
| zoom 1.007, turned 0.1° | 0.45 | 21% | 95% |
| zoom 1.01, turned 0.1° | 0.57 | 39% | 67% |
| zoom 1.012, turned 0.7° (the look before) | 0.75 | 72% | 65% |

By eye 0.45 is already a fingerprint. Turning combs the maze more than zooming, which stretches it and has it grow
new lines: turned 0.25° and not zoomed it reads 0.43 with an eighth of the wall bare, zoomed 1.005 and not turned
0.33 with none. Past zoom 1.007 the maze leaves the wall faster than it grows back. With the lag taken out again
the camera the look had reads 0.25 and the new one 0.17: it is the lag that combs, and the lag stays, since
without it the look's new dials read 110.4 to the next frame against 19.2.

So Screen Maze has a camera that zooms out slowly and hardly turns (zoom 1.005 a trip, turned 0.1°: the turn is
under a step of its dial and keeps the maze slowly wheeling). Two more of its dials moved with it, tried over
frames of Neon Coral Reef fed to the loop in the cloud (640 by 360, sixty steps a second). With the camera slow
the maze no longer rides out to the edges, so more of the liquid is let into the loop to start it everywhere:
Loop Key 0.65 for 0.75 puts lines on 88% of the wall at 4 s for 70%, and 95% at 6 s for 85%. And a line now stays
where it grew, so its age is all that colours it: Loop Hue 1° a trip for 0.6° takes the wheel round in 12 s and
the maze runs through the rainbow from the liquid outwards, where most of it stayed the liquid's red. That pair is
a reading over frames, which no line of the check holds: the check's plate is dots that go out. At thirty frames
a second the same maze grows at half the pace, the shortest trip being two steps (59-19k).

Six lines of `npm run videoloop` hold the camera. What a maze is there: lines over nine tenths of the wall, a
stripe every 35 to 65 lines, half of the light in pieces three stripes long or more, under 0.45 one way, under a
fifth of the blocks combed. The look's camera gives one (0.34, 8% combed, all of the wall, 80% in long pieces, a
stripe every 51 lines) and the camera it had does not (0.75, 72%, 65% of the wall, a stripe every 130); a still
camera's maze runs every way (0.19); and on drawn pictures the measure reads stripes 1.00 and discs 0.04, gives a
black wall no number, finds stripes laid over three tenths of a wall (27% of the blocks, where the mean said
0.31), and calls none of stripes, discs, noise, a black wall or the forty dots a maze. Each of those passed a
first version that asked only for lines every way over the wall, which the check's review found. The look's dials
are read off the look list (`vloop.look`), so a later retune is what the lines read, and a look with a dial
missing is refused: over the check's still loop a lost zoom reads as a still camera, a better maze than the
look's. The flicker lines whose camera moves must also see the picture change (over 2 to the next frame), since a
lit wall frozen under a running clock changes by nothing and passed.

The retuned look is not yet filmed in the Mac app as this is pushed; its reading goes here before the merge.

## Found
- **59-19h** (S, done): a loop with a delay of two steps or more was that many loops shown in turn; Screen Maze
  flickered thirty times a second. The camera tube's lag ties each step to the last, and the screen is read a
  step nearer so a trip still takes Loop Delay. The lag smears what the camera carries along, which combed Screen
  Maze into stripes, so the look's camera now zooms 1.005 a trip and turns 0.1°, with Loop Key 0.65 and Loop Hue
  1°.
- **59-19i** (S, open): what else the films of 2026-12-23 show. Howlround's middle fills with a flat disc covered
  in dots after about eight seconds; Mirror Loop shows the straight edges of the mirrored screen; Scan Relief's
  lines turn rough where the liquid is fine-grained. Each to be fixed, filmed again on the MacBook Pro and looked
  at, Screen Maze with them now that its loop is one picture.
- **59-19j** (S, open): `npm run appfilm` judges a film by one frame at 70%, so a film that alternates passes. Read
  a run of frames in every film (the next frame against the ones after, as `npm run videoloop` does) and call a
  picture that comes back a bad film.
- **59-19k** (S, open): the bottom of the Loop Delay dial, 17 to 33 ms, is one setting now, the lag being all of the
  shortest trip. Start the dial at 33 ms, or leave it: a twentieth of its travel.

## Notes
- **59-19e**: the lag is one more read of the ring a pixel, fourteen in all and 27 with the half mirror; the
  reading on a real GPU is still owed.
