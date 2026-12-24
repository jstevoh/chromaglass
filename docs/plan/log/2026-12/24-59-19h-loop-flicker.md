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

`npm run videoloop`, ten new or changed lines. A flicker is a picture that comes back, so the seven flicker lines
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
| the maze look's own dials, its camera turning | 112.1, 56.4 | 8.8, 17.1 |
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

## Found
- **59-19h** (S, done): a loop with a delay of two steps or more was that many loops shown in turn; Screen Maze
  flickered thirty times a second. The camera tube's lag ties each step to the last, and the screen is read a
  step nearer so a trip still takes Loop Delay.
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
