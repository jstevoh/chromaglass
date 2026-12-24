# 59-19a: video feedback fed by our own plate

Ships: none

The first half of 59-19. 23 of the 359 collected light show films are video feedback and none of our 50
looks was. A camera now films the wall with its picture on it (`src/gpu/videoLoop.ts`): a trip round the
loop takes Loop Delay seconds, and zooms, turns, blurs, peaks and recolours what it films. Fourteen
settings, off by default, on the desk, the phone, the remote and MIDI. Three looks over finished house looks
(`src/presetsVideo.ts`): Howlround, Screen Maze, Mirror Loop.

`npm run videoloop` (new, 21 lines) measures it on its own shaders. One trip at 70% zoom brings a disc
back at 0.210, 0.070 for 0.210, 0.070 and 0.491 of its area for 0.49; three trips of 0.2 s land at 0.256
at 30, 60 and 120 frames a second; at the top of the gain for 8 s an orange, a red, a blue and a white
disc each leave the wall at a mean of 0.52; a maze's stripes are 51 lines apart, 98 for twice the blur.
The ring is 28 pictures of at most 720 lines: 103 MB on a 16:9 wall while a look has the loop up, none
otherwise. Its frame time on a real GPU is owed (`docs/plan/needs/59-19a-video-feedback-ms.md`).

Found in review and fixed before it shipped: the loop read the look's own clock, so Howlround's 80 ms was
3.3 s in the app and 1.6 steps a second (it reads the show's seconds now, line 21); the automatic gain
metered luma, so a pure red filled the wall to 0.99 (it meters the brightest channel); a change of the
canvas size emptied the loop (the last picture is carried over).

What was tried and failed: contrast and peaking taken a colour channel at a time (every loop ended in
white speckle; both are on the brightness now, as in composite video); six blur taps at fixed angles
(mazes grew in facets at 60 degrees; they turn a golden angle each trip); the first trips reading the
oldest picture there was, which made them too short (a young loop films a dark screen).

## Found
- **59-19b** (M, open): analogue video, the other 42 films: scan lines, bands, smears, lost hold.
- **59-19c** (S, open): a Trap button and the phone pad as the camera's tiller (docs/filters-plan.md E1).
- **59-19d** (M, open): two coupled loops, each filming the other (docs/filters-plan.md E1c).
- **59-19e** (S, open): what the loop costs a frame on a real GPU (`docs/plan/needs/59-19a-video-feedback-ms.md`).

## Notes
- **59-19e** The three menu stills are the loop's real shaders over frames of the house looks' own takes, not `npm run
  lookstills`, which the software renderer could not finish; made again on the Mac with 59-19e's reading.
