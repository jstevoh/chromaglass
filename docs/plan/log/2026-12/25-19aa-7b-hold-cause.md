# 19aa-7b: what holds the page's thread a second into an opening

Ships: none

19aa-7b asked what holds the page's thread just after a fast device: on the Macs' `npm run startup`
the page's timer goes silent for 0.74 to 1.60 s from 0.92 to 1.14 s after load, with no long task
and a long animation frame naming no script. Of seven recent deploys' open shards read for this
(2139 to 2183), five had the stretch (0.74, 0.76, 0.76 and 0.74, 0.91, 1.17 and 1.20 s, from 0.92 to 0.98 s)
and two had none; check 4b ("held from outside it") was ok in all seven, so nothing of 19aa-7b's is
red on main today. Its four reds were rule 1b's, which PR #916 took out.

The cause is in Chromium, not in the show. Read from the browser's own trace in a cloud session
(software WebGPU, the compositor forced onto the GPU process as it is on a Mac):

- As it ships, four runs: timer silent 0.89 (twice), 0.95 and 0.72 s from 0.95, 1.04 and 1.02 s.
  The page's thread is in one task for all of it, `LayerTreeHost::~LayerTreeHost` (1.11 to 1.97 s
  in the third run, 0.86 s of its 0.95 s silence), posted by `WidgetBase::Shutdown`
  (third_party/blink/renderer/platform/widget/widget_base.cc) with a 1000 ms delay. That is the
  feature `DelayLayerTreeViewDeletionOnLocalSwap` (on by default, `deletion_task_delay` 1000 ms,
  read in the source at the tag of the browser the checks run): the compositor of the page that
  was in the tab before the show is torn down one second after the navigation. The teardown is
  synchronous: the compositor's thread sits in `ProxyImpl::FinishGLOnImplThread` down to
  `GpuChannel::WaitForGetOffsetInRange` for the same time, waiting for the GPU process's one
  thread, which was in `SkiaOutputSurfaceImplOnGpu::SwapBuffers`.
- The control, Chromium's delay moved: at 400 ms the teardown ran 0.45 to 0.78 s and the silence
  began at 0.33 s; at 3000 ms there was no silence near 1 s and no teardown under the one that was
  left (the page's own script, 0.50 s from 0.43 s); at 1 ms none after 0.9 s. The silence moves
  with the delay, so it is the teardown and not something else that happens a second in.
- After a reload of the show the teardown is there too (0.18 s from 0.99 s, the show's own earlier
  compositor), short because the GPU process was warm: under what counts as a silence.

No script runs in that task, which is why there is no long task (Chromium reports one only when
script, style or layout ran in it) and why the long animation frame names nothing. 1b's old red
("3.74 s against 1.02 s") was the same hold counted as the show's own when the device arrived
before it instead of after.

What this PR adds is the tool that reads it, `npm run holdtrace` (scripts/holdtrace.mjs): the
built app opened as the startup check opens it with Chromium's trace recording, and for each
silence of the page's timer the slices of 80 ms or more by process and thread, every compositor
teardown on the page's thread, and the task that ran it; `-- --delay=<ms>` is the control,
`-- --reload` the opening after a reload, `-- --composite` for a cloud session. It prints numbers
and judges nothing. Its reading of a trace is held to 21 known answers by `-- --selftest`, a new
entry in the logic shard (13 at first; a skeptic's review found 15 of 21 faults put into the
readers still passed, and the eight lines added since catch each). `scripts/pagehold.mjs`, whose
4b line says "held from outside", is left as it is: a comment there reaches 175 checks on the
Macs, and the tool's header says it. No bar or input of any check moved, and nothing under `src/` changed: the show
cannot stop a task Chromium posts, and `src/lib/stillWait.ts` already refuses to count held time
as free.

Not known, and not claimed: what the GPU process is busy with a second after a cold load on a Mac
(making the WebGPU device and the first frames with uncompiled shaders are the likely work; the
cloud's was its own first swaps), and whether a first visit in a new tab has a teardown at all.
The Mac reading is `docs/plan/needs/19aa-7b-holdtrace-mac.md`, which replaces the need this PR
answers (19aa-7b-open-four-reds.md: "close it or take a reading and write a check").

## Found
- **19aa-7e** (S, the owner's call, open): the startup check could open the show with Chromium's
  teardown moved out of the opening (its launch asks for
  `DelayLayerTreeViewDeletionOnLocalSwap:deletion_task_delay/1ms`, as `npm run holdtrace -- --delay=1`
  does), so the held second is not in what it times. That would make its numbers steadier and
  measure less of what a person who reloads meets. It is an input of the check, so it moves only
  on the owner's own answer; left as it is unless asked.
- **19aa-7f** (S, low, open): `src/components/songCaptionLayer.ts` clears a full-window 2D canvas
  when it mounts with nothing to show. It cost nothing that could be measured in the trace
  (`CanvasRenderingContext2D::FinalizeFrame` 0 ms), so this is tidiness, not the hold: lay the
  canvas only when there is a caption.
- **19aa-7g** (S, Claude, open): `npm run quick` read 8 of 8 green on this PR's first push while
  `npm run ports` was red on it (the new tool had a bare port, now asked of `scripts/ports.mjs`).
  The ports check is marked `always` in `scripts/checks.json` and runs on every diff in CI, and
  `quick` does not run the `always` checks: it should run the ones a cloud session can.

## Notes
- **19aa-7b**: cause found (above): Chromium's delayed teardown of the previous page's compositor,
  waiting on the GPU process. Close it under dropped 19aa-7 once the Mac reading
  (needs/19aa-7b-holdtrace-mac.md) shows the same task under the Macs' stretch; if `--delay=3000`
  leaves the silence at 1 s there, it stays open with that reading. Chromium's main branch has
  since reworked this (`delayed_layer_tree_view_releaser.cc` holds the teardown until after the
  first contentful paint), so a later browser may move the stretch again: reread with the tool
  when the checks' browser is raised.
- **19ak-73a**: still red in all seven open-shard runs read (deploys 2139 to 2183): "every look
  opens on only what the show waited for" on the same unwaited parts (`plate/plate blit
  bgra8unorm`, `plate/surfaceWrite`, the lift and stir kernels' `:thin` variants), and on the Air
  (2162, 2183) "no pipeline was built on a frame" for `fluid/mixBeadLay:rgba32float`. Deploy 2183's
  open shard on the Air also had oillaid (Lava Lamp 15.06% against 18.09%), filmrate (2.79x
  against 2.4x) and two domes lines red; read off the log, not looked into here.
