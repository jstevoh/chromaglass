# 19ak-30j, 19ak-30p: the same song and seed draw the same film twice, and a check that hung says where

Ships: 19ak-30j, 19ak-30p

The Mac's `npm run render-app` renders the check's eight-second song twice from seed 7 and
holds the two films equal. On 2027-01-01 (run 53175078089) they were not: "232 of 240 frames
differ", the pixels parting at frame 8 and what the plate drew from at frame 9 (`meanDensity
0.8708742683203656 / 0.8708742687934732`, `rbVx -1.0980224609375 / 0.0665740966796875`). The
two Evolve renders parted at the same frame, and a render after a lost GPU differed from the
first in 52 of 60.

**The cause.** Lava Pop's kick rolls the clock glass with a hand that walks round the dish
from kick to kick (Glass Roll, 38w-36, `src/lib/glassRoll.ts`). A render forgets the glass
when it begins (`resetPlateClocks` to `forgetPress` to `GlassRoll.forget`), and that let the
glass up and kept the walk: where round the dish the hand was (`angle`), which way it was
going (`way`) and its count towards the turn (`gone`), with the place it was rolling from and
to. So the first kick of a render came down wherever the render before had left the hand.
Frame 8 is the song's first press. The hand outlives a lost GPU too (it belongs to the plate,
not the solver), which is the 52 of 60.

**How it was found.** Not by reading: the glass press had been read and passed. The whole
engine runs in a cloud session in node on Dawn, with Chromium's software Vulkan driver (see
19ak-30n), so the song was rendered three times there with every GPU call written down
(pass, pipeline, dispatch, and a hash of every buffer and texture written). Second render
against third: frames 0 to 7 were the same 953 to 961 calls, word for word; frame 8 differed
in two calls of 961, both `writeTexture glass (cpu)`. Under them the hand stood at `angle
3.1, gone 2, from 0.4164` in one render and `angle 4.3, gone 3, from 0.3015` in the next,
and 0.3015 is where the render before had been rolling to.

**The fix.** `GlassRoll.forget()` puts every field back where the class starts it: a
forgotten hand is a new hand. The start angle has a name, `ROLL_FROM`. Nothing else changed.

Measured in the cloud:

- `npm run glassroll`, new line 9 (a glass that took five rolled kicks and was forgotten,
  against a new glass, over the next eight kicks): before `553125 cells differ ... the first
  at step 0; the two hands at most 33.11% of the dish apart`; after `0 cells differ ...
  (424049 laid); the two hands at most 0.00% of the dish apart`. Lines 1 to 8 as before.
- The engine on software WebGPU, the check's song, seed 7, grid 128, the second render
  against the third (a scratch harness, not in the repository): before, the plate's readings
  `first differ at frame 9: meanDensity 0.8474609068644734 / 0.8474585790336618; rbVx
  0.2841796875 / -1.9423828125`; after, `the same digests in 120 frames` (half the song, eight beats).

The Mac's own line is owed: `docs/plan/needs/19ak-30j-render-twice-mac.md`.

**The black box check with the engine in its worker (19ak-30p).** It stopped at its 12-minute
timeout on the Mac on 2026-12-27 and 2027-01-01, a line apart, with nothing printed for eleven
minutes. Every step there puts a question to the worker with a timeout of 10 to 20 seconds
beside it, and `scripts/engineside.mjs` read those timeouts only between asks: a worker that
took a question and never answered held the run for the life of the job. An ask now ends at the
time its wait has left, `crash.mjs` gives each of its questions a minute, and the error names
the question and says whether the page was still answering. `npm run engineside`, new (a
stand-in page and worker): before, 3 of 6 lines failed (`still waiting after 3000 ms of a 300 ms
timeout`); after, 6 of 6 (`ended after 303 ms`). This does not say why the worker stops
answering. A cloud session has no GPU that presents from a worker, so the hang does not happen
here: the next Mac run names it (19ak-30q).

Both faults are in `scripts/mutants.json`, and `npm run mutate` has both caught.

## Found
- **19ak-30j** (S): a render's first kick lands where a new plate's does. `npm run
  glassroll` line 9 holds it in the cloud; `render-app`'s "the same seed twice draws the same
  frames" on the Mac.
- **19ak-30k** (S, open): a song rendered while the show's shaders are still building behind
  it is a different film from the same song rendered a minute later. Parts of the step wait
  on `PipelineCache.startsBuilt`, so the first render after the page opens ran 552 GPU calls
  in its first frame where the second ran 961 (software WebGPU, 30 s after open), and its
  readings were nothing for two frames. On the Mac frames 0 to 7 of the two renders were
  equal, so it did not bite there on that day. `chromaglassRender.begin` should wait for the
  build behind the show to end (`PipelineCache` knows), and say how long it waited.
- **19ak-30l** (S, open): other state a render's begin does not put back, found while
  looking and not seen to change a frame: the wind's gust and flutter clocks and what it
  holds (`WindField`), fields `BarGrid`'s reset leaves, the resting hand's closure in
  `stepRest.ts` (Evolve only) and the patch bay's last time and gates. Each wants the same
  line `glassroll` 9 is: used and forgotten against new, bit for bit.
- **19ak-30m** (S, open): the glass is pressed at frame 8 of the check's song, and the ear's
  first kick there is at frame 16. The cord is on the kick; what fires it eight frames early
  (the snare's onset, or the first note's) is worth a look, since a press on the wrong drum
  is a hand at the wrong time.
- **19ak-30n** (S, idea): the app's engine runs whole in a cloud session, which the notes
  said it could not. `npm run dawnplate` passes 5 of 5 with `VK_ICD_FILENAMES` pointed at the
  software Vulkan driver that ships with Playwright's Chromium (`vk_swiftshader_icd.json`
  beside the browser). So "the same song twice, digests equal" can be a cloud check on
  `scripts/dawnplate-app.ts`, about three seconds a frame at grid 128, and would have caught
  this in a PR. One thing stands in the way: the glint's lens pass (the aperture star's
  draws) stalls or crashes that driver under Dawn a few frames after it turns on, so the
  check would run with the glint off until that is understood.
- **19ak-30o** (S, open): one render draws `plate blit` on a frame where the next does not
  (the 959th of 962 calls in frame 0). It is after the plate's own picture and the digests
  agree, so it is the display's, but a call that comes and goes by the wall clock inside a
  held render is one to name.
- **19ak-30p** (S): a question the engine's worker never answers ends at its limit and is named.
- **19ak-30q** (M, open): the engine's worker stops answering on the Mac in the black box check,
  after the device has been lost and brought back for the sixth time or so (the line "a GPU
  request that never answers times out and recovers" is the last one both runs share). Its cause
  is not known. `docs/plan/needs/19ak-30q-black-box-worker-mac.md` is the run that will say which
  question it was; a show whose GPU is lost that often is the case it stands for.

## Notes
- **19ak-30** (group 4 of the 12-27 reds): the render-twice red is this. The black box with
  the engine in its worker is still red there, and now says where (19ak-30q).
- **38w-36**: the rolling hand's `forget` is now whole; line 9 of its check says so.
