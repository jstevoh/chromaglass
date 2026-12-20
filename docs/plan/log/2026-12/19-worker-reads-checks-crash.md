# 50c-2d, 50c-2e: the last harnesses and the crash report read the engine in its worker

Ships: 50c-2d, 50c-2e

**50c-2e**: on the worker path (`?engine=worker`, the path the Metal plate runs on) a crash report
had no `gpu` part and no screenshot: both were registered with the engine thread's copy of
`crashLog` (`src/engine/start.ts`), and the page, which builds the report, held neither. Now the
page asks the worker for them at report time: two new `Ask`s, `reportGpu` (the adapter, format and
loss, read where the device is) and `reportGrab` (the plate's last frame, thinned in the worker to
the report's width and sent as pixels), each given up after 2 s so a hung engine still gets a report.
`npm run crash -- --worker` on software WebGPU: "it names the engine's GPU, wherever the engine runs"
FAIL (gpu null) before, ok after (swiftshader, rgba8unorm); 21/22 to 22/22. The page path stays 22/22.

**50c-2d**: `bottles`, `bubbles` and `dyeprobe` read the engine through `engineSide`
(`scripts/engineside.mjs`), so each runs with `-- --worker`: the spies, `__bottleTest`, the hole and
air probes and dyeprobe's hooks and ledger are set where the solver is, and only the page's own
hooks (settings, tools, presets, Evolve, the render) stay on the page. The plate's photographs
(`__cgFrame`, `__cgShot`, `scripts/frame.mjs`) take the worker's `grabFrame` through an exposed
function on that path, where before they fell back to drawing a canvas the worker owns.
`engineOf(page)` gives a helper handed only the page (`stepsNow`) the same side its harness made,
and throws when on the worker path it would make one after the page loaded (a side that never saw its
worker); `stepsNow` reads a gone page as "no solver" and lets any other failure through, where before
it read every failure as null. On software WebGPU in a cloud session, `bottles -- --worker` read 8 ok
and none red (the positive control included: Magnet Garden laid its ferrofluid once) before its
25-minute limit, and `bubbles -- --worker` counted its plate's steps in the worker (245 of 540) before
the same limit; neither finishes at software's step rate.

## Found
- **50c-2f** (S, open): on the worker path `untilRunning` (`scripts/recorder.mjs`) reads `crash.beats`, a method the page's
  report copy does not carry, so it waits its whole 45 s limit and goes on; dyeprobe now hands it
  the engine's side. `film` and the other callers still pass it the page: hand them `engineSide(page)` too.

## Notes
- **50c-2e**: the GPU line holds a non-empty label, a canvas format, and `lost: false` whenever the
  plate draws (a part for a replaced stage names a GPU, not the engine's); in a cloud session nothing
  presents, so there it reads `lost: true` and the line holds the rest.
- **50c-2d**: what software WebGPU showed of `bottles`/`bubbles` with `--worker` is in the PR; their
  magnitudes, the crash screenshot from the worker and dyeprobe on Metal wait in
  `docs/plan/needs/50c-2d-2e-worker-reads.md`.
