# 50c-2m: a take recorded while the engine is in its worker asks for its frames

Ships: 50c-2m

**What was wrong.** With the engine in its worker (`?engine=worker`, the harnesses' `--worker`), a
take by the Record button held one picture. On the MacBook Pro every `npm run film -- --worker`
take read "0.3 s of the 120 asked" and silent, six looks of six, and `moving`'s 0.1 s of 30
(`24-mbp-readings.md`); on the Air a 30 s take of Classic had 30.9 s of sound and 1 video frame
against 1453 from the page's engine (`needs/50c-2g-worker-films-mac.md`). The sound was in the file
all along: `film` reads loudness along the picture's sampled rows, so a take of one picture reads
as silent.

**The cause.** A Chromium take is asked for a frame per image (47p-7c-2w-e-5): its stream is
`captureStream(0)`, and the frame task asks the track through `tapTakeFrame()`
(`src/lib/takeFrame.ts`), which reads a take the recorder left in that module with
`holdTakeFrames`. The worker has its own copy of the module, and in it the take is null, because
the recorder's call was made on the page. So the worker's frames asked nobody, and the take kept
the one frame a capture takes by itself.

**The fix.** The take's rate crosses to the worker once and each kept image crosses back. The
page's plate registers a carrier (`carryTakeFrames`) that posts `take {fps}` when a take starts and
`take {fps: null}` when it stops; the worker's host holds a `TakeFrames` of its own at that rate,
whose keep posts `takeFrame`; the page answers with `keepTakeFrame()`, which asks the track where
the track is. The rate rule runs once, in the worker, where the frames are drawn. The two words are
the host's lane's (`src/engine/workerLane.ts`), not the engine's messages, and `useRecorder.ts` is
unchanged. Under the Mac app's door no carrier is registered (the app's page is WebKit and holds no
asked take), and `macWire.ts` drops `take` as the backstop. Not chosen: recording a worker take by
`captureStream(fps)`, the timed capture 2w-e-5 took out because it holds the plate to every refresh.

**What it measured.** `npm run workertake` (new; the Mac's `show` shard, or `PW_WEBGPU=1` in a
cloud session) records two takes by the palette's Record, the page's as the control and then the
worker's, counts the `requestFrame` calls on the page against the frames the engine drew, and reads
the saved file. On software WebGPU in a cloud session, which draws about six frames in a take:

| run | take | asks | frames drawn | pictures in the file | the picture's span | sound |
|---|---|---|---|---|---|---|
| before the fix | worker | 0 | 6 | 1 | 0.0 s of 78.0 s | 77.9 s |
| before the fix | page (control) | 6 | 6 | 3 | 0.7 s of 64.0 s | 63.9 s |
| after, first run | worker | 6 | 6 | 4 | 33.2 s of 55.9 s | 55.9 s |
| after, first run | page (control) | 6 | 6 | 3 | 6.4 s of 45.9 s | 45.8 s |
| after, second run | worker | 6 | 6 | 4 | 26.6 s of 47.9 s | 47.9 s |
| after, second run | page (control) | 6 | 6 | 3 | 5.5 s of 45.9 s | 45.8 s |
| after, check as reviewed | worker | 6 | 6 | 4 | 46.1 s of 79.1 s | 79.1 s |

Before the fix the check read 2 of 5 FAILED (the worker's asks and its pictures); after it, all 5
ok, twice, and all 5 ok again as reviewed (spread 22.2 grey levels and 4.51 of change in the
worker's pictures, 25.5 in the control's). `npm run rungs` gained two lines (`scripts/rungs-take.mjs`, section 1c): the
seam in node (the carrier hears a take start, stop and start again, a plate opened in the middle of
a take hears it, the worker asks 60 a second on a 60 Hz and a 120 Hz frame clock and 30 for a
thirty-frame take, and nothing after the stop), and the bars `workertake` holds a GPU to, against
made takes with known answers. Each of 48 single changes to the fix or to the bars, made one at a
time and put back, turned the line that names it red.

**What the review changed.** The first check counted frames and never looked at them, so a film of
black or of one picture repeated would have passed, and it held the film's length to the take's
clock, which a slow first start on the Mac could fail with nothing wrong in the take. The saved
pictures are now decoded (a spread under 8 grey levels is a black film; under 0.25 of change from
the first picture is a frozen one), and the length is held against when the engine drew: the
picture spans that time less 2.5 s, with no hole longer than the engine's own longest stall plus
2.5 s.

**What a cloud session could not show.** Software WebGPU draws about six frames in 46 to 78 s and
its canvas capture keeps a few pictures a minute (the control's 3 pictures for 6 asks), so in a
cloud session the picture's length is a note, not a bar, and the bar on pictures is "more than the
one a capture takes by itself". The bars a GPU is held to (asks from half of what the take could
hold up to 75 a second, pictures at least half the asks and neither black nor frozen, the picture
spanning the time the engine drew, sound for the take's whole length) have run only against made takes. Their first real run is the
Mac's `show` shard on main after this merge, and the MacBook Pro's reading with a real
`film -- --worker` take: `needs/50c-2m-worker-take-mbp.md`.

**Checks run.** `quick` selects 246 checks for a change to `src/components/plateWorker.ts` (211 of
them only because the file serves the app), more than a cloud session finishes inside its half
hour, so the reached checks were run by name: `lint`, `sizes`, `rungs`, `enginewire`, `enginestate`,
`enginehop -- --lane-only`, `metalpage`, `engineworker` (all 20 lines, `PW_WEBGPU=1`), `readmes`,
`panel`, `reach`, `checks`, `checkguard`, `screenrange`, `cellride`, `record`, `clip`,
`takeduration` and `takeduration -- --browser`, `caption`, `showwarning`, `downbeat`, `pacing` and
the node harnesses `plateWorker.ts` reaches through a bundle's import graph. Not run: the lab's
`beadmask` and `logoreveal` (up to 22 minutes each on software WebGPU), `clip -- --app` (the Mac's)
and `quick` as a whole.

## Found
- **50d-5e-8** (M, open): the frame's other copies on the worker's road. The pad's picture, the
  Live Show's staging canvases, a TV's feed and NDI Out are fed from the frame task by
  `tapFrameCopies` (`src/lib/frameTaps.ts`), each from a page module's own state, as the take was;
  `frameCopiesWanted()` (which also finishes an HDR screen's frame in standard range while a copy
  is wanted, 52-3) and the draw gate's `holdEveryRefresh` are set on the page too. With the engine
  in the worker, the worker's copies of those modules never hear the page, so each likely feeds
  nothing there. Read from the code, not measured: measure each with `?engine=worker`, and carry
  the ones that are broken the way `carryTakeFrames` carries the take (50c-2m). Before 50d-5f.
- **50c-2n** (S, open): `npm run workertake` records only the plain landscape take. A free or a
  portrait take records from a proxy canvas that the take's asker paints (`takeAskers`), and with
  the engine in the worker that paint now happens when the worker's word arrives, from the page's
  placeholder canvas: reasoned to work (a placeholder keeps the last image the worker pushed), not
  measured. Give the check a third take on the proxy's road.
- **50c-2o** (S, open): on a 120 Hz screen a plate that misses refreshes unevenly gives a take
  fewer pictures than it could hold. The rate rule keeps a frame only when 13.3 ms have passed
  since the last one kept (`TAKE_KEEP_SHARE`, 0.8 of a sixtieth), so frames 8.3 and 16.7 ms apart
  keep every other one, 40 a second where 60 fit (rungs-take 1c: 480 asked of 960 drawn in 12 s).
  The page's take does the same; it was found while deriving `workertake`'s bars, whose floor of
  half the frames drawn holds only up to 120 Hz. Worth a look: keep the first frame at or after
  each sixtieth's mark instead.

## Notes
- **50c-2g**: the worker films in its need (`film -- --worker`, `moving.mjs --worker`) read one
  frame because of 50c-2m, so they want reading again after this merge. `jitter --worker`'s clean
  control (89 hitches, 179 a minute, worst 30.8 ms) is not touched by this PR and stays open there.
