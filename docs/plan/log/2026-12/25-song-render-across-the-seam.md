# 50d-5: a song render and the governor's reading cross the engine's seam

Ships: 50d-5c-2, 50d-5e-3b

**What was wrong.** Two things the app reads off the plate were objects, and an object stays
on the thread that made it. The render API (50d-5c-2): the plate writes `begin`, `step`,
`settle` and `end` into a box and the handle's `render()` hands the box's contents to the
renderer, which calls them. With the engine in a web worker the box is the worker's, so
`render()` answered null and Render a Song found no plate. The governor (50d-5e-3b):
`governor()` handed out the `QualityGovernor` itself, whose numbers are getters on its class;
a structured clone of one keeps 2 of its 16 readings, so it could not be posted either, and
the handle answered null there too. The messages for a render were in the settled set since
50d-3 (`render`, `renderBegun`, `renderFrame`) and the worker's host held them without acting.

**What changed.** A render in a worker is `render` messages answered by id. The page's half
(`components/plateWorkerRender.ts`, `makeWorkerRender`) is a hold of the same shape the
renderer already calls: each call posts one act and resolves when its answer comes back, a
frame as a transferred `VideoFrame`. The worker's half (`engine/renderLane.ts`,
`makeRenderLane`) runs each act on the plate's own render API, one after another however fast
they arrive, and owns what the page's renderer owned around those calls, because in a worker
those modules are the worker's own copies: the show's seed, which `begin` now carries
(`seed?` on `RenderAct`'s `begin`, the one change to the message set, an optional field) and
which is given back at `end`, and the fixed clock, begun at the render's frame rate, ticked
before every step but the first and ended at `end`. A refused act comes back as the answer's
`error` in the engine's words. The page's hold refuses at once when no worker is open and
rejects what is waiting when the worker closes, so a render never hangs on a plate that went.
Because a frame now comes back a message later than it was asked for, `VisualizerRender`'s
`step` and `digest` may answer with a promise, the encoder's `addFrame` awaits what `make`
gives it, and the song render and the loop render await each step. On one thread that is an
await of a value. The governor's reading (`engine/governorReading.ts`, `governorReading(g)`)
is a plain copy of the sixteen numbers, pushed in the reads the worker already sends ten
times a second; the handle's `governor()` is typed as that reading, which the live object on
the page's own plate already satisfies. The Mac app's door still answers null for both: its
plate is the helper's, and its render is its own row (13-native). Phone: the phone's plate is
the same component and the same handle; no phone file or touch handler changed.

**Measured** (`npm run renderwire`, new, 32 lines, node, about a second): the real lane, the
real page hold and the real governor copy bundled twice, as two realms, with a pipe between
them that clones every message and moves what is transferred. Two controls first: the page's
fixed clock is not the worker's, and a `begin` with no seed lays the look from the worker's
seed (42) and not the page's (777001). Then: `begin`'s answer is what the plate laid, with its
seven settings, the page's seed and the clock at 30 a second, frame 0; five frames come back in
order, each moved and not copied, drawn at clock frames 0 to 4; a step's sound crosses with
its bands, reading and onsets and without its spectrum; a frame and a digest asked together
are each answered by their own id; an answer that is not a render's is left for the plate; a
refused step rejects with the engine's words and the next call works; `end` gives the clock
and the seed back before the plate's own `end`, and so does a worker that closes in the middle of a render; a
closed worker rejects what waited, and no worker refuses with nothing posted. The governor's line: a clone of the live object keeps 2
of 16 readings, the copy keeps 16 of 16 and does not move when the governor does. 51 faults
planted one at a time in the lane, the page's hold, the reading and the wiring turn it red, 51
of 51. Six of them were green first and each has its line now: an answered id kept pending
(mine), and five from the skeptic's pass: the lane's `close` giving nothing back, a settle
answered before the plate had settled, the host's close and the page's `closed` commented out
(the wiring was read with its comments), and a frame listed twice to move, which a real
`postMessage` refuses and the check's pipe took. `npm run enginewire` 160 of 160 before
and after, and its count of what the worker acts on goes from 13 to 14 of 17 host-to-engine
types (`render` leaves the held list). `npm run render` 106 of 106 (the encoder's `addFrame`),
`loopseam` 14, `seed` 37 of 37, `clip` 21, `record` 16, `takeduration` 20, `enginestate` 19 of
19, `framecopies`, `seamwords`, `ridewire`, `enginehelper -- --lane-only`,
`enginehop -- --lane-only`, `panel` 284 of 284, `lint`, `sizes`, `readmes`, `checks` pass. Not
measured: a real render off a worker's plate. A software GPU presents no frame from a worker's
canvas, so the frame itself, the canvas's size under `begin`, a real encoder and the cost of
the round trip are owed to a Mac (`docs/plan/needs/50d-5e-3b-worker-render.md`). The page's
own render, whose only change is the two awaits, is read in the app by main's Mac shard ("A
song rendered in the app").

## Found
- **50d-5e-3c** *(S, V1)*: `npm run render-app` renders off the page's own plate and has no word
  for the worker, so nothing drives a song render through `?engine=worker` on a GPU. It wants
  the `--worker` entry the crash and oil checks got (50c-2c), on the Mac's show shard, and that
  entry is what closes the needs file above.
- **50d-5e-3d** *(S, V1)*: the page's `?seed=` never reaches a worker's live plate: the worker's
  copy of `lib/rng` keeps its own seed, so the same address draws a different opening on the
  page and in the worker. A render is now right (the seed rides on `begin`); the live plate
  wants it on the worker's `open`.
- **50d-5e-3e** *(S, V2)*: in a worker a digest asked while a step is still drawing is answered
  when it arrives, not behind the step, so it can read the frame before. The renderers await
  each call, so it does not happen today; the digest belongs in the lane's queue with the acts.
- **50d-5e-3f** *(S, V2)*: a step that fails in the worker has already ticked the lane's clock,
  so a renderer that carried on after a failed frame would draw one frame late. Both renderers
  stop at the first failure; the tick belongs after the plate's step has answered.
- **50d-5e-3g** *(S, V2)*: `scripts/macshell-ambient.mjs` reads the governor's `start` off the live
  object through `chromaglassGovernor()`, a private field the reading does not carry. It still
  reads the page's plate, where the object is live; under a worker it would read nothing.
- **50d-5e-3h** *(S, V2)*: `src/components/plateWorker.ts` is 41.2 KB, past the 40 KB line it was
  already over on main (40.6 KB): the reads' keeping and the handle's answers want a module of
  their own, as a pure move.

## Notes
- **50d-5e-3b** `renderwire`'s last line reads the wiring from the source with the comments
  taken out; a call left behind `if (false)` or after a `return` still reads as wired. The
  worker render on a GPU (50d-5e-3c) is what would see that.
- **50d-5e-3b** the row calls the governor "an object the desk reads live". Today no desk reads
  it: the status bar's rung comes by the engine's `status` word, and the handle's `governor()`
  has one reader, the checks' hook `chromaglassGovernor()`.
- **50d-5c-2** a step's sound crosses as the live ear's does (`wireEar`): the bands and the
  reading, no spectrum, no byte arrays, no calibration. The plate reads none of the three in a
  render; a part that comes to read one must add it to the wire for both.
- **50d-5f** nothing in this change is on unless the address says `?engine=worker`.
