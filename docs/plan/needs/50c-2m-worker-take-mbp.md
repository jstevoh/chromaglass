# 50c-2m: a take from the engine's worker on a real GPU, held to its full bars
Need: mac
Mac: mbp
Item: 50c-2m
Run: npm run workertake
Run: FILM_ONLY=classic FILM_TAKES=1 npm run film -- --worker
Waits: the first real-GPU reading of a take recorded while the engine is in its worker; a cloud session draws six frames in a take, so the length of the picture has only been a note
Added: 2026-12-24

50c-2m (PR of 2026-12-24, log `24-50c-2m-worker-take-frames.md`) carries the take's rate to the
worker and each kept image back to the page, so a worker take is asked for its frames. A cloud
session showed the asks and the pictures on software WebGPU only: the worker's take went from 0
asks for 6 frames drawn and 1 picture to 6 asks for 6 and 4 pictures. What it could not show is
the thing the item is about, a take that runs its length.

`npm run workertake` on a GPU records two 12 s takes, the page's as the control and then the
worker's, and holds the worker's to four bars that have only ever run against made takes
(`scripts/workertake-bars.mjs`, `npm run rungs`): asks from half of what the take could hold up to
75 a second, pictures in the file at least half the asks and neither black nor frozen, the
picture spanning the time the engine drew (less 2.5 s, no hole longer than the engine's own stall
plus 2.5 s), and sound for the take's whole length. Write down each line with its numbers, and the control's.

What a miss names:
- the worker's asks under the floor: the take's rate did not reach the worker, or its words did not
  come back (`take` and `takeFrame` in `src/engine/workerLane.ts`);
- asks over the ceiling: the rate rule is not holding the take to its 60 a second;
- pictures under half the asks while the control keeps its own: the page asks after the worker's
  image has already reached its canvas, or two asks fall before one image. That is a fault of this
  design, not of the bar: say which, with the two counts, and do not move the bar;
- the control's own lines red: the fault is the take's, not the worker's, and belongs to
  47p-7c-2w-e-5.

Then one real film, the thing 50c-2m was reported as: the second command is one 120 s take of
Classic from the worker. It read "0.3 s of the 120 asked" and silent before the fix; it should now
read as a show of its length with sound. If it does, `needs/50c-2g-worker-films-mac.md`'s worker
films are worth reading again too.
