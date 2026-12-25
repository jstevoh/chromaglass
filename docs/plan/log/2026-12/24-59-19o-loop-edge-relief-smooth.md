# 59-19o: Loop Edge and Relief Smooth, two dials for what the video look films showed

Ships: 59-19o, 59-19p

59-19i lists two faults in the Mac app's films of the video looks (2026-12-23): Mirror Loop shows the straight
edges of the screen inside itself, and Scan Relief's lines are rough where the liquid is fine-grained. Both looks
were rated a wow as they are, so neither is changed here. What ships is the cure for each as a dial that is off
by default, so the looks can be filmed before and after for the owner and nothing on Latest looks different
until he says so.

**Loop Edge** (`feedbackEdge`, 0 to 1). A camera zoomed out films the whole screen, frame and all, and every trip
lays that frame down again smaller and turned: at Mirror Loop's zoom of 78% with a turn of 60° and the mirrored
view folded in, rectangles inside rectangles. The dial is a lens that vignettes: the screen falls away to black
inside the oval the frame holds, starting `LOOP_EDGE_REACH` (0.55) of the way in at 1, and at any setting above
0 it is black by the middle of each side, so no straight side is filmed. Three lines of `npm run videoloop`, on a
plate lit all over for a moment and the copy a trip later at Loop Zoom 70%: at 0 the copy is a rectangle (91 of
255 in the middle, 89 by the top, 91 by the right side, 92 in the corner, 91 seven tenths of the way to it, one
step of 84 between two rows at its top, 0.350 of the height from the middle, and one of 68 across at its side);
at 1 an oval (91 in the middle, 89 four tenths out as before, 7 by the top, 9 by the side, 6 in the corner, 5
seven tenths of the way to it, where a box with soft sides would be lit; the steepest step 6 down and 5 across);
at a half between the two (seven tenths of the way up 90, 90 and 52 at 0, a half and 1; by the top 89, 18 and 7). Over eight
frames of Neon Coral Reef's app film fed to the loop with Mirror Loop's dials (1280 by 720, sixty steps a
second), the rectangles are gone at 0.6 and at 1, and 0.6 keeps a little more of the loop's light.

**Relief Smooth** (`rasterSmooth`, 0 to 1). A scan line is drawn in 320 segments and its lift was read at one
point of each. Where the liquid is finer than a segment every point falls on a different grain, and the line is
a sawtooth, a tooth a segment. The dial is the deflection amplifier's bandwidth: the lift is the picture averaged
along the line, thirteen taps under a triangle, up to three segments either way at 1. Four lines of
`npm run videosignal`. On columns one pixel wide, dark and light by turns (a segment is a pixel and a half
there): at 0 the bottom line steps 5.00 rows from one column to the next over a span of 15 rows; at 1 it steps
0.33 over a span of 1 and stands at row 27.8, for the mean's 28.0. On columns three pixels wide the line spans
15 rows at 0, 9 at a half and 1 at 1. The dial left out is the dial at 0. And at 1 two flat halves of the wall
keep their lift, 0.078 of the frame for 0.080, both far from the step and twelve pixels either side of it.

That at 0 each dial leaves today's picture is not held by a line of its own: a run with the dial at 0 against a
run without it is the same program twice. It is held by every line the two checks had before, none of which
names a dial, and it was read once by hand in the checks' review against the shaders of the commit before: 0 of
691,200 bytes differ in the relief's picture (the dial left out, at 0, and under Physical light) and 0 of 230,400
in the loop's. The review also found what the first lines missed, each now asked: a reach twenty times too long
passed the lift line (read only far from the step), a dial that was only a switch passed both pairs (nothing
between 0 and 1), and a box with soft sides was caught by one probe alone (now the right side, the row across
the middle and the way to the corner are read too).

Both dials are on the desk, the phone and the remote, learn to MIDI, and are greyed out with their machine off.
Neither moves the whole picture, so both can be corded.

## Found
- **59-19o** (S, done): Loop Edge, a round soft edge to the loop's screen, off at 0.
- **59-19p** (S, done): Relief Smooth, Scan Relief's lift averaged along the line, off at 0.

## Notes
- **59-19i**: the cures are dials now. What is left is the owner's yes: Mirror Loop with Loop Edge 0.6 and Scan
  Relief with Relief Smooth up, each filmed in the Mac app on the MacBook Pro beside the look as it is
  (`docs/plan/needs/59-19i-wow-looks-films.md`).
