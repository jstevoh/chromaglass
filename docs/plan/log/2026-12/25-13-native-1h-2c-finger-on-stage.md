# 13-native-1h-2c: a finger lands on the picture when the native plate stands in a projector's shape

Ships: 13-native-1h-2c

What was reported. With a projector's wall up, the native app draws the plate at the wall's size and
the laptop shows it in that shape inside its own box, with bars where the box is another shape. The
item asked where a finger near a bar lands. Nobody had read it.

What was found. It landed off the picture, for two reasons, both between the helper and the page.

1. The helper kept the engine's `drawn` line (the shape of the picture inside its box) to itself, so
   the page went on taking the picture to fill the whole box. The page maps the mouse, every first
   touch, a pinch and the phone remote's pad itself, and it gives the helper's finger lane the
   rectangle that lane maps with, so every hand was wrong together. In a 663 x 342 box with a 16:9
   wall up, a touch at the picture's edge landed 6.1 of the solver's 192 cells out, and a thumb near
   the top of the phone remote's pad 25.2 cells out. And once told, the page did not send the lane a
   new rectangle when a stage came or went, only when the window or the desk changed.
2. The helper kept the camera to itself as well, so a point the page maps used a camera at rest.
   Square on and still that is right. On a 2.5 times closeup of a dish turned a quarter of a radian,
   a first touch landed 48.7 cells from the finger, wall or no wall. The lane's own moves use the
   live camera, so such a stroke began in one place and went on in another.

What changed. The helper sends `drawn` on, and the page sends the lane a new map whenever it hears
one. The helper sends the camera when it has moved a touch by a quarter of a cell or more, asked once
a frame and at most every 32 ms (`scripts/dawnplate-shot.ts`): each line is a script run in the web
view from the app's main thread, so a camera that stands sends nothing. No Swift changed, and no
export in `src/`.

What it measured (`npm run enginehop -- --lane-only`, node, before and after):

- a touch at the picture's edge, page and lane: 6.1 cells off, now 0; the page's down and the lane's
  first move 5.3 cells apart, now 0;
- the phone remote's pad: 25.2 cells off, now 0; a closeup's first touch: 48.7, now 0;
- a new map when a stage comes, and when it is lifted: none, now one each;
- the camera's lines: one in 4 s for a still camera, 28.5 a second for a turning one. While it turns
  the page is 0.58 cells behind at three turns a minute and 11.5 at one turn a second, and 0.00 once
  it stops.

`npm run enginehelper -- --size-only` (the real engine on Dawn, software Vulkan) reads the same lines
off a helper: before, nothing told under the stage, nothing when lifted, no camera in 26 frames; now
640 x 360 boxed, 200 x 320 not boxed, and the camera 0.00 cells from the engine's own.

The phone. A phone on the remote reaches the plate through the page's copy of the picture, so its pad
is part of this fix and has its own line in the check.

A finger on a bar itself lands outside the lit picture, as it does beside a staged plate in a
browser: Finger, Press and Blow act where the hand is, and the laying tools reach for the edge.

The touch screen itself is still to be read: `docs/plan/needs/13-native-1h-2c-mbp.md`.

One old line of `enginehop` was a race of its own: it gave a message port a fixed 5 ms to deliver and then
demanded the arrival. Sixteen at a time on four cores it was red in 6 of 118 runs, each with nothing arrived
yet; it now waits for the arrival (up to a second), 0 of 113, and a reading that never comes is still red.

## Found

- **13-native-1h-2c-1** (S): a first touch on a fast-turning dish. The page's copy of the camera is up
  to 32 ms old, 11.5 cells at one turn a second (0.6 at three a minute). The lane has the live camera
  and Swift's own start point, so it could place the first touch as well as the moves.
- **13-native-1h-2c-2** (S): `aim`, where the engine holds the page's pointer, is still counted and
  dropped by the helper. Nothing was seen to go wrong for it; what the page would do with it under
  the app has not been read.

## Notes

- **13-native-1h-2d** not started, and not blocked: the pull request for 13-native-1h-2n, which edited
  the same Swift wall class, has merged. It is layer code that compiles only on a Mac and is judged on
  a lit wall, so it is a piece of its own rather than a rider on this one.
