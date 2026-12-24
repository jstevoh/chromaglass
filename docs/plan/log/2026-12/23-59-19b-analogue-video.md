# 59-19b: analogue video and glitch

Ships: 59-19b

The second half of 59-19. 43 of the 359 collected light show films are analogue video or glitch and none
of our looks was. Four machines on the wall's picture (`src/gpu/videoSignal.ts`), after the feedback loop
and before the film stock, all off by default: a worn tape on an old set, a glitch, a colouriser (Paik and
Abe, Sandin) and a scan processor (Rutt and Etra), whose lines the light lifts into a landscape. Thirteen
settings on the desk, the phone, the remote and MIDI. Four looks over finished house looks: Worn Tape (Acid
Trip), Scan Relief (Galaxy), False Colour (Neon Coral Reef), Broken Signal (Splodascope).

`npm run videosignal` (new, 18 lines) measures them on their own shaders: 24 lines asked for are 24 drawn,
and the brighter side of a picture stands 0.078 of the frame higher for 0.080; six colour steps are black
and five colours; Colour Smear moves the colour edge from 0.498 to 0.517 of the width and the brightness
edge not at all; a roll of 0.4 a second is at 0.732 at 30 frames a second and at 120; the tube's 240 lines
are drawn for the same mean light; a glitch at 0.1, 0.4 and 1 moves 5, 23 and 67% of the picture.

Found and fixed before it shipped: the colouriser's top step blended into a step that does not exist, so
white came out a colour more than the dial asked for (by the check); the rolling picture snapped square for
a frame each time round, and jumped home when the dial came back to 0 (in review; it now runs home at 0.6 of
a frame a second, at most 0.028 a frame); the snow's grain was stretched on a phone held upright; and a kick
on Glitch from 0 built and dropped the whole chain on every beat (it is kept while a cord plays it).

What was tried and failed: a green to red wheel for the colouriser (it read as a heat map gone wrong; it
runs from night blue through magenta to flame); the bass on Relief Height (every line moves at once, the
sound moving the whole picture, which the owner ruled out on 2026-10-11).

## Found
- **59-19f** (S, open): what the four machines cost a frame on a real GPU, read with 59-19e.

## Notes
- **59-19f** All seven menu stills (these four and 59-19a's three, which shipped as stand-ins) are the looks' own,
  drawn by `lookstills-entry.ts` in Node on a software GPU. The loop's ninety trips film one drawn plate instead of
  drawing it ninety times, which took a still from over 200 s without a picture to between 95 and 273 s.