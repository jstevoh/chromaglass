# 59-19g: the video looks held to analogue

Ships: 59-19g

The owner ruled on 2026-12-23 that new looks are physical objects, or camera effects as analogue as possible.
The seven video looks were read against that. Howlround, Mirror Loop, Worn Tape and Scan Relief stand: a camera
filming its own screen, a cassette, a beam bent by the picture. Three did not:

- **Broken Signal** was digital: rectangles of the picture read from the wrong place, dealt six times a second.
  Glitch is now **Lost Sync** (same key, `glitch`): up to three breaks, each a stretch of lines that leans away in
  one curve and is pulled home below it, as a set's flywheel does, with a ghost to the right, the blanking between
  lines when it goes off the side, and the hues running because the colour has no burst to go by.
- **False Colour** had an edge a pixel wide between flat colours, and a dark line on it where the shading left in
  each step fell back to nothing. The upper 60% of a step now runs into the next and the shading is gone by its end.
- **Screen Maze** was a neon line drawing: the loop's contrast is down (0.7 to 0.3) and its peaking and
  focus with it, its hues turn slower, and it
  is seen on a tube, whose bandwidth and running colour make the lines glow. False Colour is on the same set, milder.

`npm run videosignal`, over the moments it films: at 0.1, 0.4 and 1 the dial moves 5, 31 and 60% of the lines; at
0.4 and 1 no line is more than 0.025 of the width from the one above it, nor at 1 more than 0.050 from itself a
sixtieth of a second before; one red comes out in all twelve hues and grey stays grey. The old rectangles, put back
under the same check, read 0.460 from line to line and 0.274 in a sixtieth, and the red stays two hues.

Found in review and fixed, each now with a line of its own: the top colour step fell back in brightness towards
white, so the brightest dye was dimmer than its rim (239 of 239 now); and a tape's lean showed a black sliver at the
right edge as soon as Lost Sync left 0 (the darkest there is 255 of 255 now, on a white picture).

## Found
- **59-19g** (S, done): the seven video looks held to the owner's rule: physical objects, or cameras and machines as
  analogue as they can be.
