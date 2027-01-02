# Archive: 50. Better code, a cleaner engine and a smoother plate, built by the agents (asked 2026-11-27)

The closed items of [`docs/plan/50-agent-workflow.md`](../50-agent-workflow.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **50c-1 shipped** (2026-11-27): the seam written down (`src/engine/README.md`: the engine
  owns the per-frame state, takes typed messages, sends events, imports no React) and the
  first piece moved verbatim: the pointer and the fingers (mouse, touches, Spin hands, the
  closeup's Alt-drag and two-finger camera) to `src/engine/pointer.ts`, `coverPinch.ts`
  from `components/` beside it. `LiquidVisualizer.tsx` 390,411 to 373,454 bytes. No check
  read the moved text. The order of the next moves (50c-2 debug report, 50c-3 the GPU's
  guards, 50c-4 the governor, 50c-5 the clocks: Antigravity's, briefed 2026-11-27 in the
  owner's files under `antigravity/engine-50c/`, strictly one after another; 50c-6 the
  device's start, which writes the effect's own state, so Claude designs its home first;
  50c-7 on: `renderFrame` by stage) is the README's table.
- **50c-2 shipped** (2026-11-27): the debug report (`chromaglassDebug()`), the three
  hooks `?debug` puts on `window`, and the crash log's provider and report part moved
  verbatim to `src/engine/debug.ts` (`attachDebug`). `LiquidVisualizer.tsx` 373,274 to
  359,503 bytes. 254 of the block's 259 lines are main's text less two spaces of indent;
  the five that differ are one getter (`getRenderer()`) and four setters, below. The
  report's 66 top-level keys are the same names in the same order on main and after the
  move, the renderer's own part spread after them as before. No check read the moved text. Next: 50c-3, the GPU's guards.
- **50n** *Every folder's README names what its code exports* (S, Claude; **shipped**,
  `npm run readmes`, an always-run check in `logic`). CLAUDE.md's rule, held: a name a PR
  newly exports under `src/` or `server/` is named in that folder's README, one it removes
  is not still named there as live, and no README names a code name no code has. Its first
  run found two: `src/gpu/README.md` described `gateDisplayWgsl` and `leanConstants`, names
  #870's lean display never shipped; fixed in the same PR.
- **50o** *The owner's corrections become checks* (rule, Claude; **shipped** in
  `docs/handoff.md`). A correction's fix PR adds a check red on what the owner saw and the
  fault itself to `scripts/mutants.json` with that check as `expect`, so the weekly run
  proves it every week; one no check can see goes to `docs/judging.md` and still into the
  list, where it shows as a hole until a check exists.
- **50c-1 shipped** (2026-11-27): the seam written down (`src/engine/README.md`: the engine
  owns the per-frame state, takes typed messages, sends events, imports no React) and the
  first piece moved verbatim: the pointer and the fingers (mouse, touches, Spin hands, the
  closeup's Alt-drag and two-finger camera) to `src/engine/pointer.ts`, `coverPinch.ts`
  from `components/` beside it. `LiquidVisualizer.tsx` 390,411 to 373,454 bytes. No check
  read the moved text. The order of the next moves (50c-2 debug report, 50c-3 the GPU's
  guards, 50c-4 the governor, 50c-5 the clocks: Antigravity's, briefed 2026-11-27 in the
  owner's files under `antigravity/engine-50c/`, strictly one after another; 50c-6 the
  device's start, which writes the effect's own state, so Claude designs its home first;
  50c-7 on: `renderFrame` by stage) is the README's table.
- **50c-2 shipped** (2026-11-27): the debug report (`chromaglassDebug()`), the three
  hooks `?debug` puts on `window`, and the crash log's provider and report part moved
  verbatim to `src/engine/debug.ts` (`attachDebug`). `LiquidVisualizer.tsx` 373,274 to
  359,503 bytes. 254 of the block's 259 lines are main's text less two spaces of indent;
  the five that differ are one getter (`getRenderer()`) and four setters, below. The
  report's 66 top-level keys are the same names in the same order on main and after the
  move, the renderer's own part spread after them as before. No check read the moved text. Next: 50c-3, the GPU's guards.
- **50n** *Every folder's README names what its code exports* (S, Claude; **shipped**,
  `npm run readmes`, an always-run check in `logic`). CLAUDE.md's rule, held: a name a PR
  newly exports under `src/` or `server/` is named in that folder's README, one it removes
  is not still named there as live, and no README names a code name no code has. Its first
  run found two: `src/gpu/README.md` described `gateDisplayWgsl` and `leanConstants`, names
  #870's lean display never shipped; fixed in the same PR.
- **50o** *The owner's corrections become checks* (rule, Claude; **shipped** in
  `docs/handoff.md`). A correction's fix PR adds a check red on what the owner saw and the
  fault itself to `scripts/mutants.json` with that check as `expect`, so the weekly run
  proves it every week; one no check can see goes to `docs/judging.md` and still into the
  list, where it shows as a hole until a check exists.
- ~~**50b**~~ *One smoothness number per look* (rank 2, S, Antigravity; **50b shipped**): `npm run smooth`
  (`scripts/smooth.mjs`, reusing `stutter.mjs` and `rungs-120.mjs`), not a gate. On the owner's
  Mac, every look for 30 s with the band: the 99th-percentile frame time, frames over one
  refresh, and long tasks over 8 ms, at 60 and 120 Hz (46c's `npm run stutter`, 46e-2's
  replay stamps), written as one worst-first table into `~/chromaglass-films/smooth/<date>-<sha>.md`.
  Measured on main (`53f5aee7`, 46 looks, 60 Hz Air): worst by frame p99 and dropped refreshes
  are `mushy-mushy` (83.3 ms p99, 208/1289 >1, 143 tasks >8 ms, dropped to `256²@1 30/s`),
  `soapy-mess` (66.7 ms, 262/1404, 113 tasks >8 ms), `acid-trip` (66.6 ms, 186/1492),
  `lace-run` (66.7 ms, 171/1479), `oil-and-water` (66.7 ms, 158/1505, 101 tasks >8 ms),
  `bass-drop` (66.6 ms, 71/1672), `stardust-collapse` (50.0 ms, 223/1524), `neon-coral-reef`
  (50.0 ms, 222/1526), `solar-flare` (50.0 ms, 190/1567) and `moire-groove` (50.0 ms,
  186/1590); worst main-thread >8 ms tasks also include `moire-press` (354, max 47 ms),
  `velvet-underground` (140, max 39 ms), `home-movie` (103), `crowd-plate` (98) and
  `red-cabbage` (90). Only six looks held `512²@1 60/s` with 0–1 missed refreshes (`cell-bloom`,
  `turing-print`, `night-sea`, `classic`, `soap-film`, `chemical-clock`).
- **50c-3. The GPU's guards moved to `src/engine/guards.ts`, verbatim (shipped).**
  `healStage`, `outOfMemory`, `scopedFrame` and `upload` with their own counters
  (`lastOutOfMemory`, `scopeCount`, `scopeSoon`, `uploadFailed`): `makeGuards(refs, lets)`,
  bound under the same names at the block's old place. `LiquidVisualizer.tsx` 358,730 to
  354,784 bytes. Of the block's 101 lines, 98 are main's text unchanged; three read
  `camera`, `chain`, `projector` and `cancelled` through getters, and two added lines read
  `stage`, `renderer` and `cancelled` into consts of the same names.
- **50c-4. The governor's feed moved (shipped).** `govern` and its `ladderKey` went to
  `src/engine/governor.ts` verbatim (`makeGovernor(refs)`, 35 of 35 lines main's text,
  no getter). `LiquidVisualizer.tsx` 354,784 -> 352,671 bytes. `startWith` stayed: it
  assigns the effect's `renderer`, so it goes with the device's start (50c-6), and the
  `reladderRef` line beside it stayed with it.
- **50c-4. The governor's feed moved (shipped).** `govern` and its `ladderKey` went to
  `src/engine/governor.ts` verbatim (`makeGovernor(refs)`, 35 of 35 lines main's text,
  no getter). `LiquidVisualizer.tsx` 354,784 -> 352,671 bytes. `startWith` stayed: it
  assigns the effect's `renderer`, so it goes with the device's start (50c-6), and the
  `reladderRef` line beside it stayed with it.
- **50c-5. The render's stamps and the plate's clocks moved (shipped).** `resetStamps` and
  `resetPlateClocks` went to `src/engine/clocks.ts` verbatim (`makeClocks(refs)`, 174 of
  174 lines main's text, no getter: everything they reset is a ref or the stage's
  `clocks`). `LiquidVisualizer.tsx` 352,671 -> 344,826 bytes. Three checks read the resets
  in the component and would have gone red on the move: `musiccords` (a slice ending at
  `renderApiRef.current = {`, which stays), `downbeat` and `backplate`. Each now reads
  `frameLoopSource()`, same patterns, and each goes red again with its line taken out of
  `clocks.ts`.
- **50d-0. The platform measured first** (**shipped** 2026-11-28 with 52-12, `npm run
  offthread`, `scripts/offthread.mjs`, on the Mac's show shard). WebGPU in a dedicated
  worker on a transferred `OffscreenCanvas`, with the worker's own
  `requestAnimationFrame`, and the same frame (7.75 ms of script and a full-plate draw)
  timed on the page's thread and in the worker while the page carries the audit's load
  (a 14.3 ms desk render ten times a second, 636 KB of garbage a frame). Chromium, software
  WebGPU, 60 Hz: the page's frames start 6.8 to 10.1 ms late at the 95th percentile over
  four runs, the worker's 1.2 ms. At 120 Hz a frame has 8.3 ms, so every one of those late
  starts on the page is a held image. Safari's worker WebGPU is still to be run (the probe
  runs in any browser with the flag; the Mac app is Electron, Chromium's, so the app's path
  is the measured one).
- **50c-4. The governor's feed moved (shipped).** `govern` and its `ladderKey` went to
  `src/engine/governor.ts` verbatim (`makeGovernor(refs)`, 35 of 35 lines main's text,
  no getter). `LiquidVisualizer.tsx` 354,784 -> 352,671 bytes. `startWith` stayed: it
  assigns the effect's `renderer`, so it goes with the device's start (50c-6), and the
  `reladderRef` line beside it stayed with it.
- **50c-5. The render's stamps and the plate's clocks moved (shipped).** `resetStamps` and
  `resetPlateClocks` went to `src/engine/clocks.ts` verbatim (`makeClocks(refs)`, 174 of
  174 lines main's text, no getter: everything they reset is a ref or the stage's
  `clocks`). `LiquidVisualizer.tsx` 352,671 -> 344,826 bytes. Three checks read the resets
  in the component and would have gone red on the move: `musiccords` (a slice ending at
  `renderApiRef.current = {`, which stays), `downbeat` and `backplate`. Each now reads
  `frameLoopSource()`, same patterns, and each goes red again with its line taken out of
  `clocks.ts`.
- **50c-6. The device's start moved, once its state had a home (shipped).** The start
  assigns the stage, builds the camera, output, probe, pad grab and post chain on it as
  the settings ask, drops them on a loss and hands the renderer to `startWith`: all the
  effect's own `let`s, which a getter cannot assign and a setter per pass would put in the
  frame. Decided (Claude's design call, steered by 50d-1): those fourteen `let`s are one
  plain object the engine owns, `gpu` (`src/engine/gpuState.ts`, `makeGpuState()`, once
  per effect run), because in a worker they are the worker's and nothing on the page can
  hold them. 50c-6a renamed every use in the effect to `gpu.<name>` by symbol with the
  TypeScript checker (167 sites); then `startWith` and the block went to
  `src/engine/start.ts` verbatim (`startDevice(canvas, gpu, refs)`, 747 of 747 lines the
  renamed text, no getter or setter). `LiquidVisualizer.tsx` 344,826 -> 303,020 bytes.
  `backplate`, `beadmask` and `mixer` read moved lines in the component and now read
  `frameLoopSource()`, same patterns; each goes red with its line changed in `start.ts`.
- **50c-6c. Found along the way: `start.ts` is 45 KB (shipped with 50c-7).** Most of it
  was the renderer's draw (`gpuRenderer.drawFrame`), which runs every frame. 46,574 ->
  28,702 bytes.
- **50c-7. The frame by stage; the first, the renderer's draw (shipped).** The draw went
  first because it was already out of React: `gpuRenderer.drawFrame` moved from
  `start.ts` to `src/engine/frame/draw.ts` verbatim (315 of 315 body lines, four spaces
  left), as `makeDraw(canvas, s, plate, gpu, refs)`, called once in `startDevice` where
  the arrow was written. It builds and drops the camera, chain and projector on `gpu`
  itself. The component is untouched. `beadmask` and `mixer` read it through
  `frameLoopSource()`, which walks `frame/` too; each goes red with its line changed in
  `draw.ts`.
- **50c-7b. The step loop (shipped).** The `for (let simStep …)` loop in `renderFrame`
  (1,045 lines: the ink title, the room's and film's stirs, a look's handover, the tools
  in the hand, the remote and extra hands, the music's hands, Evolve's floods, the rock
  and cover, beads, bubbles, Keep Full, then each layer's `step`) moved verbatim, four
  spaces left, to `src/engine/frame/step.ts` as `makeStep(refs)`, made once per effect
  run beside the governor and called where the loop was with the frame's fifteen values
  as arguments (no per-frame object). It wrote none of `renderFrame`'s `let`s and has no
  jump out of it. 90 refs and helpers come in `refs`; a look's handover and the sound are
  typed by the part used. 42 imports left the component, 303,020 -> 238,324 bytes. The
  sixteen text checks that read the loop in the component read `frameLoopSource()` now,
  and `slowevolve` reads `step.ts` itself (its slice is between two comments); `blowrange`'s
  slice closes at ten spaces, not fourteen, the one pattern the indent changed.
- ~~**50d-1**~~ **Done (#1103): written in `src/engine/README.md` "In a worker".** **The message shape** (agreed 2026-11-28, `src/engine/README.md` "In a worker";
  taken under the owner's standing rule of 2026-11-28 that design and permission calls are
  ours to make, and each 50c move now lands in a form the worker can use). Page to engine: `init` (the
  transferred canvas, its pixel size and ratio), `settings` (a patch of what changed, at
  most one a page frame), `hands` (the pointer's fingers, mapped on the page with the last
  shot the engine posted: 50c-1a), `command` (pour, drop, clear, a look's load), `resize`,
  `ask` (a debug report's key, answered by id: 50c-2b). The ear's reading goes from the ear's
  worker to the engine's by a `MessageChannel`, never through the page. Engine to page:
  `shot` each frame (the drawn rect, the plate point, the macro camera), `status` and the
  look's phase, the governor's rung and step rate ten times a second, `digest` for the
  checks, `answer`, `crash`. No `SharedArrayBuffer` at first: it needs cross-origin
  isolation headers the hosting, the Mac app and the phone's relay would all have to carry.
  Where a worker has no WebGPU the same engine runs on the page and the messages are calls.
- **50c-7c. `step.ts` split by part (shipped).** The loop arrived as one arrow in a 75 KB
  file (71,326 bytes on the day). Five of its sections are a module each beside it in
  `src/engine/frame/`, made once in `makeStep` and called from the loop where each stood:
  `stepHands.ts` (the tools in the hand and the remote hands, 17 KB), `stepEvolve.ts`
  (Evolve's slow hand, 13 KB), `stepHandover.ts` (a look handing over, front and back, and
  the seed trigger, 11 KB), `stepMusic.ts` (the music's hands, 8 KB) and `stepDish.ts` (the
  rock, the squeeze, the tilt, the cover glass, the beads and the bubbles, 14 KB).
  `step.ts` keeps the loop, the ink title, the stirs, the hue journey, Keep Full and the
  layers' own step: 13,680 bytes. `StepRefs` went to `stepRefs.ts` as it was (8 KB) and is
  still exported from `step.ts`. 1,079 of the old file's 1,192 lines are in one new place
  each, the same or two spaces left (the rest are its header, imports and destructuring,
  rewritten per file); the cuts are the loop's own top-level statements, so no local
  crossed one (asked of the type checker), and each part takes the frame values it reads
  as positional arguments, none to seven of them (the music and the dish are handed the
  kick the frame took from the beat clock before the loop, 30a-3). Two checks read the new places:
  `slowevolve` reads `stepEvolve.ts`, and `blowrange`'s slice of the hands' Blow ends at
  eight spaces, not ten. No file in `src/engine/` is over 40 KB.
- ~~**50c-3a**~~ (**shipped** in #1106 and #1130): **Found along the way: `scopeSoon` was armed from outside the block.** Five
  places in the effect wrote `scopeSoon = 2` after building something at the canvas's size
  (the resize, the camera, the post chain, the projector pass, a new picture source), and
  `scopedFrame` counts it down every frame. A getter and setter every frame would be
  ceremony in the frame, so the guards own it and return `scopeNext(frames)`; those five
  lines read `scopeNext(2)`. When the frame moves (50c-7), they call it as they do now.
  (Verified on `origin/main` `865a5b14`: `src/engine/guards.ts` owns `scopeSoon` and returns
  `scopeNext(frames)`, and all five sites call `scopeNext(2)` at
  `src/components/LiquidVisualizer.tsx:4025` and `src/engine/frame/draw.ts:144,160,176,214`.)
- **50c-7c-2. Found along the way: the music's hands make a closure every step (shipped).**
  `stepMusic.ts` handed `stepMelodyAndVoices` an arrow written in the call
  (`(mf, d, gain, room, liq, tool) => layMelodyDrop(…)`), allocating one function object
  a solver step (`321.5 B/step` before → `265.5 B/step` after, saving `56 B/step`).
  Hoisted `layMelody` once in `makeStepMusic` (`src/engine/frame/stepMusic.ts`).
- ~~**50c-1a**~~ (**shipped** in #1103 as part of 50d-1): **Found along the way: the pointer reads the frame's box, not its own.** The
  moved handlers read `stageRef`, `frameRef` and `macroShotRef` as the loop writes them,
  so in a worker (50d) the page side needs a copy of the camera's shot each frame to map a
  finger to the plate; today they share one object. Name it in 50d's message shape.
  (Verified on `origin/main` `69121833`: `src/engine/README.md` "In a worker" lines 83 and
  88 already name `hands` (`the fingers, mapped to the plate on the page with the last
  \`shot\` (50c-1a)`) and `shot` (`each frame: the drawn rect, the plate point, the macro
  camera`), and `docs/plan/archive/50-agent-workflow.md` (`50d-1`, lines 162–174) marks
  that message shape `Done (#1103)`. Decoupling `pointer.ts` from `macroShotRef` across
  the message seam belongs to `50d` itself.)
- ~~**50c-2a. Found along the way: the report writes the loop's state, it does not only
  read it.**~~ **Shipped:** Its fault hooks (`throwFrames(n)`, `stepDownFrames(n)`, `forceStepDown()`,
  `errorStorm(n)`) set four of the effect's own `let`s that the frame read and counted down.
  The brief allowed getters only and said a piece that writes waits. Decided 2026-11-27:
  the `let`s stayed in the effect and each write went through a setter passed beside the
  getter, the mirror of the getter rule, for a hook's plain assignment off the frame's
  path (the README's "How a piece moves" says where that stops). 50c-3 moved the guards'
  functions and left these four where they were because `guards.ts` never reads them.
  Shipped: moved the four fault fields to `src/engine/faults.ts` (`FaultState`, `makeFaultState()`,
  matching `gpuState.ts`), passed `faults` to `attachDebug`, removed all four setters from
  `DebugLets` and `LiquidVisualizer.tsx`, and had `renderFrame` read/count down `faults.*`
  directly with no per-frame call overhead (`npm run crash` 37/37, `npm run tiers` 19/19,
  `npm run platekick` all lines pass).
- ~~**50c-7c-1. Found along the way: `stepRate` reaches the steps and nothing reads it.**~~ **Shipped:**
  The third of the fifteen values the frame hands `makeStep`'s arrow, unread since the
  loop moved (and before: `tsc --noUnusedParameters` named it on main). 46e-7 owes
  amounts per second, not per step, and every per-second helper in the step loop
  (`stepHands`, `stepMusic`, `stepDish`, `stepInkTitle`, `stepPump`, `roomStir.apply`,
  `fluid.stepLiquid`, `fineShare`/`perSecond`) already reads `simStepS` (`1 / stepRate`),
  so `46e-7` takes the rate from `simStepS` instead. Dropped `stepRate` from `makeStep`'s
  returned arrow in `src/engine/frame/step.ts` and from the `stepPlate(...)` call in
  `src/components/LiquidVisualizer.tsx`, and updated `src/engine/README.md` (`fourteen`
  values). (S)
- **50c-7c-2. Found along the way: the music's hands make a closure every step (shipped).**
  `stepMusic.ts` handed `stepMelodyAndVoices` an arrow written in the call
  (`(mf, d, gain, room, liq, tool) => layMelodyDrop(…)`), allocating one function object
  a solver step (`321.5 B/step` before → `265.5 B/step` after, saving `56 B/step`).
  Hoisted `layMelody` once in `makeStepMusic` (`src/engine/frame/stepMusic.ts`).
- **50e-1** **shipped (pure move):** `wgsl/plate.ts` (166,824 → 2,838 bytes; ceiling dropped from `scripts/sizes.json`) split into 13 pass and shared-include files under `src/gpu/wgsl/plate/` (`shared.ts`, `lighting.ts`, `detail.ts`, `derive.ts`, `finish.ts`, `view.ts`, `mixer.ts`, `benDay.ts`, `layer0.ts`, `phaseChem.ts`, `layer1.ts`, `bubblesDrops.ts`, `display.ts`, each 4.4–22.5 KB), with all 80 assembled shader variants byte-for-byte identical (`sha256=8a8d698dae5de6a4`). The 16 text-reading check scripts (`plate.mjs`, `areacords.mjs`, `panel.mjs`, `framesway.mjs`, `cellride.mjs`, `raytrace.mjs`, `linearlight.mjs`, `mixer.mjs`, `benday.mjs`, `lampcontrol.mjs`, `bubblelook.mjs`, `filmrings.mjs`, `airlens.mjs`, `droplens.mjs`, `filmlook.mjs`, `hdr.mjs`) read the moved files via `scripts/plateSource.mjs` (or their target pass module).
- **50c-7c-3. Found along the way: remaining per-step closures in `stepMusic.ts` and `stepMelodyAndVoices` (shipped).**
  Hoisted the `(m, band) => cordReading(patchCtx, m, patchNow, band)` arrow out of
  `hands.step` into pre-bound `readCord` in `makeStepMusic`
  (`src/engine/frame/stepMusic.ts`), and hoisted `getRoom` out of
  `stepMelodyAndVoices` (`src/sim/noteVoicesStep.ts`) into module helper `computeRoom`
  (`371.8 B/step` → `177.7 B/step` with undefined cords, `469.3 B/step` → `328.6 B/step`
  with empty cords, `0` collections in both).
- **50c-7c-4. Found along the way: `AreaHands.step` Map and iterator allocations (shipped).**
  Replaced `AreaHands.step`'s (`src/lib/areaCords.ts`) per-step `this.state.values()` /
  `this.state` iterators with a dense `entries` array + `stepGen` generation stamp and
  reused a `twins` `Map` field instead of `new Map()` per step (`AreaHands.step` with `[]`:
  `184.1 B/step` → `0.0 B/step`; `makeStepMusic` with empty `sceneMappings`:
  `364.7 B/step` → `208.4 B/step`; `AreaHands.step` with 2 active cords:
  `1360.2 B/step` → `1200.5 B/step`, `0` collections across all cases).
- ~~**50c-7c-5. Found along the way: remaining `stepMusic.ts` closures held by text checks and `eargc` line (Claude).**~~
  **Shipped** (2026-12-07). `src/engine/frame/stepMusic.ts` makes `layColour` once (it reads
  the step's plate and dyes from two lets set just before `hands.lay`, as `readCord` does) and
  hands the bass's press to every plate in a plain `for` loop, not a `forEach` over an arrow
  holding the press. `scripts/areacords.mjs` now matches `hands.lay(sink, GRID_SIZE, simStepS,
  layColour, fill, opts);` and `scripts/musicforce.mjs` the loop, both shown red with the line
  cut. `npm run eargc` 17/17, three new lines on the real step bundled (stand-in refs, Poster's
  cords and areas), each red on the old code: the music's step with no cords 168-264 B a step
  against 360-408 on main (bar 310); `AreaHands.step` with no cords 32-64 B against 256-496
  before 50c-7c-4 (bar 90); the music's step on Poster's five following cords 3,209-3,257 B
  against 3,393-3,409 (bar 3,320), with exact controls (every dropper pours and every press and
  note is read every step). No picture change.
- ~~**50c-7c-6. Found along the way: `AreaHands.step` builds each cord's key and act every step.**~~
  **Shipped** (2026-12-07, with 50c-7c-7). `AreaHands` keeps the keys of the cord list the
  settings hand it (twins' turns included) and builds them again only when the list or one of
  its cords is a new object (one list held, not a `WeakMap`: a look fade builds the cords every
  frame, and a map would keep an entry and two arrays a frame); its acts are a pool written in
  place, `hit` always a number (0 where there is none, which `a.hit ?? a.drop` read the same).
  `lay`, `picked` and `bottle` walk the acts by index. `npm run eargc`, Poster's five following
  cords: 3,209 to 3,257 B a step before, 633 to 649 after (six runs); the bar 3,320 → 800.
  What it said before:
  `keyOf(m)` (`src/lib/areaCords.ts`) is a template string of five fields, built for every
  cord on every solver step, and each acting cord pushes a fresh act object: about 500 B a
  cord a step (on Poster's five following cords, most of the music step's 3.2 KB, at up to
  120 steps a second). Key the cord's state by the cord object once (a `WeakMap` from the
  `SceneMapping` to its key, rebuilt when the settings hand a new array) and reuse a pool of
  act objects; lower `eargc`'s third 50c-7c-5 bar to what it then reads. (S)
- ~~**50c-7c-7. Found along the way: `AreaHands.lay` boxes a number for every cell it heats,
  pours or blooms.**~~
  **Shipped** (2026-12-07, with 50c-7c-6). `disc` is two loops, `discHeat` and `discDye`, each
  calling the sink itself with `Math.sqrt(dx * dx + dy * dy)`; a gated dropper's slug goes
  through one `bloomAt` and one golden-ratio `walk` the hands own (fields say the sink, size and
  colour), not two arrows a hit. `npm run eargc` gains two lines: all nine of Poster's hands
  (heat, the kick's gated pour, the snare's paddle, the bloom, the five that follow; a kick
  every half second) 122,829 to 122,962 B a step before, 1,409 to 1,425 after, bar 1,700; and
  the sqrt disc lays every cell hypot did at its hypot weight to 1e-12 (worst 1.1e-15).
  `areacords`, `musicforce`, `musiccords` and `kickbloom` unchanged. What it said before:
  `disc` and `scatterBloom` call a closure per cell (`(x, y, wt) =>
  sink.heat(x, y, k * wt)` and the dye's twin at one call site), so V8 does not inline it and
  every double passed is a heap number, and `disc`'s `Math.hypot` boxes its two arguments
  besides. Measured 2026-12-07 with `eargc`'s stand-ins: Poster's bass heat cord alone 26 KB
  a step, its kick bloom about 1.8 KB a step averaged; a test of the disc alone, 213 KB a call
  pair with `Math.hypot` against 59 KB with `Math.sqrt`. Fix as `squishDisc` was (46j: one
  callback with a switch, or the loop written per target) and add the heat cord and the gated
  cords to `eargc`'s line; `Math.sqrt(dx * dx + dy * dy)` can differ from `Math.hypot` in the
  last bit, so check the dye laid matches before. (S/M)
- ~~**50c-7c-8. Found along the way: what the music's step still makes on Poster's hands.**~~
  After 50c-7c-6/7, `eargc` reads 633 to 649 B a step on Poster's five following cords
  against about 200 with none, and 1,409 to 1,425 on all nine: about 90 B a following cord
  and 190 a heat or gated hand, at up to 120 steps a second (170 KB a second on Poster).
  Not yet traced: likely the readings handed through `read(m, s.band)` and the sink's
  calls when V8 does not inline them (a double passed to a call it does not inline is boxed),
  and `CordGate.step`. Find it with `--trace-deopt`/allocation sampling on `eargc`'s
  all-hands line, then lower its bar. (S)
  **Shipped (2026-12-08).** Traced with V8's allocation sampling and its optimized code: a
  cord's own numbers. Each look writes its cords as literals with the keys each needs, so
  every read of `m.depth`, a pour's `size`, `volume` and `wander`, a gate's `threshold`,
  `attack` and `release` and a cord's `gain` met a dozen shapes and came back through V8's
  generic path as a new boxed number (`dropperOf`'s volume four times a step a dropper). The
  hands now read them once a cord list into a Float64Array (`CORD_NUMS`, `AreaAct.slot`), the
  gate takes its reading and numbers as fields (`CordGate.stepIn`), the disc goes to
  `discHeat`/`discDye` as one object, and the patch bay reads a gain once. `eargc`: Poster's five
  following cords 649 → 409 B a step (bar 800 → 540), all nine 1,425 → 527 (bar 1,700 → 700),
  and a new line holds each act bit for bit against the gate read off the cord (0 of 10,800
  differ, and a list handed again with new numbers is followed). `areacords` 32/32,
  `musiccords`, `kickbloom`, `musicforce` green.
- ~~**50h-7**~~ **Shipped (50h-7..9 PR).** *`macrunner-setup.sh` starts the wrong runner's check* (found 2026-12-07 on the
  Air). Step 5 asks `./svc.sh status | grep -q Started`, but `svc.sh status` for `owner-mac`
  also lists `owner-mac-2` (the launchd search matches the name as a prefix), so with the
  second runner loaded the script took `owner-mac` as started and never ran `svc.sh start`;
  it had to be started by hand. Match the exact service label, or a process id on that one
  line.
- ~~**50h-8**~~ **Shipped (50h-7..9 PR).** *A runner GitHub dropped cannot be set up again by the script.* The Air's
  `owner-mac` sat offline from 2026-11-30 and GitHub deleted its registration ("The runner
  registration has been deleted from the server"); `svc.sh start` then does nothing, and the
  script skips `config.sh` while `.runner` exists. It took `./svc.sh stop && ./config.sh
  remove --local` before the script would register it again. The script should notice a
  registration GitHub no longer has (the runner list, or that line in `_diag`) and redo it.
  Shipped with 50h-7: step 5 matches its own LaunchAgent label (read from `svc.sh`'s
  `SVC_NAME`) in launchctl's third column and reads the process id; step 3 looks the id in
  `.runner` up in GitHub's list (or, with no answer, the newest `_diag` log) and runs
  `config.sh remove --local` and registers again. `--dry` says what each step would do and
  changes nothing. `npm run macsetup` runs it on a pretend Mac: 7 of 7, main's script 2 of 7.
- ~~**50h-9**~~ **Shipped (50h-7..9 PR).** *The deploy probe sends the newest tree to GitHub's
  Macs when merges come close together* (found 2026-12-07: the 8:04 PM PST deploy's probe read
  owner-mac and owner-mac-b "online, busy" with the older deploy's shards, which that same
  run's `checks` cancelled a minute later). A runner busy with a job of an older deploy run on
  main now counts as free (`scripts/macrunner.mjs`, `--selftest` 8 of 8 with the old answer
  as control; the probe job gets `actions: read`).
- ~~**50h-9c**~~ **Shipped (50h-9c PR).** *50h-9's first version read no older run.* It
  asked the API for deploys with `status=in_progress`, but a run with a job queued reads
  `queued` as a whole while its other jobs run, and a deploy's five Mac shards on two
  runners always leave some queued: the first probe after the merge (run 48007055085,
  07:06:20Z 2026-12-08) found the Macs busy with run 48004139261 and sent its shards to
  GitHub. It now reads every older run on main that has not completed (`--selftest` 10 of
  10, the old filter as control).
- ~~**50h-9b**~~ *Did the queued shards wait only the minute?* **Confirmed 12-08** (19ak-43): main 8e04983's deploy (48022314295, its Build and deploy done 08:47:42 UTC) started show and open on owner-mac and tools, fifth and plate on owner-mac-b at 08:48:27, under a minute, no watchdog move; each Mac ran its shards one after another (the Air's open at 09:03, the MBP's fifth 09:04 and plate 09:17). Read the next close pair of merges'
  deploys: the Mac shards should start on owner-mac/owner-mac-b within about two minutes of
  the probe, and no watchdog move. If a cancelled job's cleanup holds a runner longer, the
  watchdog's 15 minutes cover it, but say so here.
- ~~**50a**~~ *Clear the hitches already found* (**shipped**; rank 1, S to M each, Antigravity; §46's items,
  not new ones). Every §46 hitch named here has shipped or been retired: **46m** Tank and the
  lamp's boil pipelines prepared off the frame (**shipped**, `#1032`); ~~**46o**~~ (gone with
  Song ID, retired 2026-11-27); ~~**46h**~~ desk and phone memoised (**shipped**, `#1311`
  landing `#1203`, `npm run deskmemo` `28/28`); **46p** remote snapshot built and sent as
  deltas only while a peer listens (**shipped**, `#1312` landing `#1205`, `npm run remotedelta`
  `30/30`); **46j** the frame's own garbage (**shipped**: first three sites in `#1162` landing
  `#1045`, `npm run eargc` `46j:` `4/4`; `fillPlateUniforms`/`UniformPack` in `53-13` `#1248`
  landed by `#1261`; remaining `46j` sites in `53-13-1` `#1278`, `53-13-1b` `#1320`, `53-13-2`
  `#1289`, and frame/music cords `50c-7c-1..8` including `#1348`). Remaining check-only work
  (`46m` startup check, `46h` `renders` bar/Go fade, `46p-2`, `53-13-1c`, `53-13-2b` `eargc`/
  `screenrange`) and separate follow-ups (`46p-3`, `50c-7c-9`, `50c-7d-1` `#1385`, `53-13-2b`
  CDP sites, `46h-2b` after launch) stay tracked under their own ids.
- ~~**50c-7d-4a. Found along the way: sound learn's clock view is an object a frame.**~~
  Shipped 2026-12-12 with 50c-7d-5. The item named two objects a frame (the view's
  literal and a fresh `fired` list); the `eargc` line written for it measured main's step
  at 1,098 B a frame with a kick and a beat trigger learned, because the step also
  filtered the bindings, made a set of their sources and walked it with iterators, made a
  closure and a `{ t, level }` pair a frame and shifted a list V8 kept copying. The view is
  made once in `makeTick`, the list, the triggers and their sources are kept by the step
  (worked out again when the bindings array changes, as `patchesOf` was), its loops are
  indexed and the levels a ring: 163 to 173 B a frame, the same 33 fires on the same
  frames; `npm run learn` 31/31 and `npm run shape` 92/92 unchanged. Barred at 256.
- ~~**50c-7d-5. The drain and the clear move to `src/engine/frame/drain.ts`.**~~
  Shipped 2026-12-12. From `// ── Drain animation` to the end of the clear trigger,
  34 lines, verbatim at four spaces less: the Drain press's start (macro camera reset,
  bubbles cleared, the next palette picked), each layer's `drainStep(t)` over five sixths
  of a second by the frame's sixtieths and every layer cleared at its end, and the Clear
  press on the active layer. `makeDrain(refs)` (`DrainRefs`: nine of the steps' ref shapes
  picked and the four counters) is made once per effect run beside the clocks; the frame
  calls `drainFrame(currentSettings, sixtieths)`, which hands nothing back. The component
  206,050 → 204,898 bytes. Every text check's patterns were counted against main and the
  branch, on the component and on the loop's source: the loop's counts are unchanged except
  where the new module's own names add matches (`panel`'s two trigger lines read the loop
  and still match once).
- ~~**50c-7d-4b. Found along the way: the clocks make about 1.8 KB a frame on their own.**~~
  **Shipped** 2026-12-12 (`eargc` check line owed as 50c-7d-4d). `makeTick` calls
  `clockIsFixed()`, not `fixedClock()`, so no `fixedClock()` copy ran; the 1.8 KB/frame
  came from `Modulators.step` (~950–1,019 B/frame: `for..of` iterators on `LFO_BARS`,
  `ONSET_NAMES`, `LFO_IDS`, `ENVELOPE_IDS` and string-keyed `Record` reads),
  `HitSource.update` + `HarmonyEar` + `chroma` (~708 B/frame: `DRUMS` iterators,
  `noteHeard` object, `Float64` boxing in `v`/`HarmonyEar`, `${hzPerBin}/${n}` string
  keys in `chromaRange`/`ChromaEar`/`HarmonyEar`, `addBin` closure in
  `chordChromaFromDb`), `tempoMultiplier` (~128 B/frame: `[lo, hi]` destructuring),
  `Phrasing.step` (~112 B/frame: fresh `Phrase`), `MelodyWalk.update` (~96 B/frame: fresh
  `[]` and `armed` / `beside`), `approachPace` (~56 B/frame: fresh `PaceSample` when
  unchanged), `Cadence.hear` (~26–56 B/frame: `subarray().set().sort()`), and `tick.ts`
  `for..of` iterators. Fixed across all ten modules (`Modulators` flat `Float64Array`/`Uint8Array`
  and indexed loops, `HitSource`/`HarmonyEar` `Float64Array` stores and scalar cache keys,
  module-level `addChordBin`, `EMPTY_DROPS`, reused `Phrase`, `approachPace` returning
  `prev` when steady, insertion sort in `Cadence.hear`). Steady-state `makeTick` dropped
  1,803.2 → 487.3 B/frame (render) and 1,917.9 → 591.7 B/frame (live), with 0 parity
  diffs against `origin/main` across 20,720 test steps/frames.
- ~~**50c-7d-4d. Found along the way: add the permanent `eargc` line for `makeTick`'s clocks.**~~
  Shipped 2026-12-12 (`scripts/eargc.mjs`, the line after 50c-7d-4a's). The whole
  `makeTick` bundled as the app builds it, every collaborator real, over the second half
  of ten seconds of a 120 bpm kick with hats (after the beat clock locks, 20 unmeasured
  passes, least of three fresh engines). Three paths, each barred: live under 800 B/frame
  (642 here; 1,846 before 50c-7d-4b), a render's branches under the page's clock under 800
  (610; 1,789 before), a render on its own fixed clock under 1,600 (1,290; 2,553 before);
  each with 0 collections and controls that the hit source, the LFO and the melody walk
  moved, the beat clock locked and the rig fired. A cost 50c-7d-4b did not touch came with
  it, and is the next item. Planted: 40 numbers made a frame at the top of `tickFrame`
  reads 1,634 / 975 / 1,007 B and fails the line.
- ~~**50c-7d-4c. Found along the way: in a render, sound learn hears no onset.**~~
  Shipped 2026-12-12 (Antigravity's #1503, re-carried onto main after 50c-7d-4b). Under
  `clockIsFixed()` the clocks (`src/engine/frame/tick.ts`) hand `SoundLearn.step` the
  reading's own song time, `songClockRef.current * 1000` (the clock the song's shape, bar
  grid and hits already run on), and carry the clock's next beat across by its distance
  ahead; live, both stay on `showNow()`. The hand-over between the two clocks already
  resets sound learn (`src/engine/clocks.ts`), so the song clock starting again at zero
  is never read as time going back. Found while landing it: on the old clocks a render
  fired no drum trigger at all, heard or predicted, because a drum's prediction is
  learned from its heard hits; only beat and bar triggers fired. `npm run learn`'s two new
  lines drive the real `makeTick` on a fixed clock over its 16 s song with a kick and a
  snare trigger: main's clocks 0 of 30 kicks, 0 of 15 snares, 0 fires; now 30 of 30 and
  15 of 15, none stray or twice, 11 heard and 36 predicted, the same 30 kicks as the bare
  engine. `npm run eargc` 26/26 (50c-7d-4a's line unchanged at 173 B a frame).
- ~~**50c-7d-6. The grid and the governor's rung move to `src/engine/frame/grid.ts`.**~~
  Shipped 2026-12-12. The block under "Solver engine", 118 lines, verbatim at four spaces
  less: the rung's pixel ratio (the renderer resized when it moved), the grid (a render's,
  else the setting, else the rung on Auto) handed to each layer's `attachSolver`, then what
  a new solver is owed (the look's ferrofluid, the BZ and Liesegang seeds, the slider's
  pour, the bottle's word to the app) and the engine's status published. `makeGrid(refs)`
  (`GridRefs`: the steps' and the status publisher's ref shapes picked, the effect's `gpu`,
  `publishStatus` and ten boxes of its own) is made once per effect run beside the drain;
  the frame calls `gridFrame(rendering, currentSettings, stepRate, now)` and takes back
  `leadGpu`, the one name the chemistry after it reads. A move, not a change of what the
  governor picks: the rung's rules stay in `engine/governor.ts`, where 47p-7c-2w (the
  120 Hz double draw) changes them. The component 204,898 → 198,977 bytes, `renderFrame`
  896 lines. Every text check's patterns were counted against main and the branch, on the
  component and on the loop's source: no check reads the moved lines from the component
  alone, so none was repointed.
- ~~**50c-7d-6b. The chemistry and the room's and film's readings move to `src/engine/frame/chem.ts` and `room.ts`.**~~
  Shipped 2026-12-12. The block under "Chemistry" (61 lines: the reaction seeded, stepped
  and its product laid as dye, the print's drift slewed on the plate's own clock) and the
  blocks under "The room", "The room's hands" and "Video Pour" (87 lines: one verdict a
  frame on the room's and the film's sensor readings, the room's hands once per reading,
  the Video Pour's frame), verbatim at four spaces less. `makeChem(refs)` and
  `makeRoom(refs)` are made once per effect run beside the grid; the frame calls
  `chemFrame(leadGpu, currentSettings, sixtieths, time)`, which hands nothing back, and
  `roomFrame(currentSettings, realDt)`, which hands `roomDrive`, `roomReading`, `filmDrive`
  and `filmReading` back in one object it refills (no garbage added a frame). The
  "Fixed-timestep phase" heading stays in the component above the room's call. The
  component 198,977 → 190,526 bytes, `renderFrame` about 750 lines. The text checks'
  patterns counted on main and the branch: `turing`'s two wiring checks (the print's ink,
  its drift and map clock) read the component alone and now read `frameLoopSource()`, same
  patterns. Next by stage: after the steps, the readbacks and the layers' look
  ("Housekeeping & rotation"), the macro camera, what the frame is, and the draw.
- ~~**50c-7d-7. The housekeeping and the plates' turning move to `src/engine/frame/house.ts`.**~~
  Shipped 2026-12-12. The block under "Housekeeping & rotation" (286 lines: whether each
  plate has dye left and the lead plate's emergency drop, then each live plate's turning:
  the look's motor on its flywheel, Spin Wander, the music's push, the turntable with Auto
  Spin, its tempo lock and the Spin tool's hand, the liquid following the whole dish, and
  the angle, spins and view half sizes handed to the solver), verbatim at four spaces less.
  `makeHouse(refs)` is made once per effect run beside the room; the frame calls
  `houseFrame(rendering, currentSettings, patch, currentAudioData, realDt, time)` right
  after the fields' readback, and it hands back `isDarkBlend`, a boolean (no garbage added
  a frame). The component 190,526 → 174,879 bytes, `renderFrame` about 470 lines. The text
  checks' patterns counted on main and the branch: `turntable`'s two wiring lines (the
  motor's way round, and the lag the frame hands dishFrame) read the component alone and
  now read `frame/house.ts` alone, not `frameLoopSource()`, because the pointer's grab has
  a `twist` of its own that the first line forbids in the turning; 45/45 as on main. Next by
  stage: the macro camera and its film exposure, what the frame is, and the draw's hand-off.
- ~~**50c-7d-8. The macro camera and the draw's hand-off move to `src/engine/frame/macro.ts` and `present.ts`.**~~
  Shipped 2026-12-12, part of the Metal road the owner asked to speed up (one engine for the
  page's worker and the Mac app's Dawn helper). "Macro camera" and "Macro film exposure"
  (137 lines) to `frame/macro.ts`, `makeMacro(refs)` made once per effect run beside the
  housekeeping; the frame calls `macroFrame(currentSettings, currentAudioData, realDt)` and
  takes `macroOn`, `macroAmount` and `shot` back from one object made once and refilled (no
  garbage added a frame). "What the frame is, before anything is drawn" and "The frame,
  handed to whatever draws it" (234 lines: the values that advance once per drawn frame, the
  checks' digest, the renderer's `drawFrame`, the intro, the projector window and frame taps,
  the flash guard) to `frame/present.ts`, `makePresent(refs)` beside it; the frame calls
  `presentFrame(...)` with its ten values, which hands nothing back. Both verbatim at four
  spaces less (371 of 371 lines checked by script, nothing else in the component changed but
  the calls, the makes and eleven imports the move left unused). The component 174,879 →
  155,966 bytes, `renderFrame` 470 → 107 lines. The text checks' patterns counted on main and
  the branch: `cellride` (the cell clock and rate the frame hands the shader) now reads
  `frame/present.ts`, and `steadycam` (the camera handed Frame Sway) reads `frame/macro.ts`;
  every other hit reads `frameLoopSource()` or walks `src/`. `closeupland`'s browser half
  5/5 on software WebGPU.
- ~~**50c-7d-9. The rest of `renderFrame`.**~~ Its head (the lost context, the fault hooks, the
  heartbeat, the step rate and the fold) and its foot (the governor's judgement of the frame
  on `frameS` and `stepsThisFrame`) around the engine calls, then `renderFrame` itself as an
  engine function the component only starts and stops. A move. (S)
  Shipped 2026-12-12, the next step of the Metal road the owner asked to speed up (the
  governor's sample, which keeps the plate on its top grid on the MacBook Pro, now travels
  with the frame to whichever host runs it). `renderFrame` whole (105 lines) to
  `src/engine/frame/loop.ts`, `makeLoop(refs)` made once per effect run after the stages it
  calls, which it takes as refs with the boxes, `gpu`, the fault doors and the governor's
  `syncLook`. Verbatim at two spaces less, 103 of 105 lines checked by script; the other two
  are the two `animationFrameId = requestAnimationFrame(render)` statements, which read
  `rearm()`, the effect's own arrow that keeps the id its cleanup cancels. Nothing else in
  the component changed but the make and two imports the move left unused. The component
  155,966 → 149,988 bytes. The text checks' patterns counted on main and the branch:
  `carrycap` (the carries heard before the sample) reads `frame/loop.ts`; `rungs-120`
  already read `frameLoopSource()`, its wording follows. Next: 50c-7d-10.
- **50d-5a. The engine's own state made once, outside React.** **Shipped** (2026-12-12):
  the component's 165 `useRef`s that mirror no prop, hold no DOM and need none of its
  helpers moved verbatim to `src/engine/state.ts` `makeEngineState()` (`useRef(` → `box(`),
  taken once with `useState(makeEngineState)` under the same names. Found on the way: a
  `useRef`'s argument runs every render, so each render of the plate's component built a
  192² chemistry field, two room lattices, the bubbles, beads, sound learner and some
  twenty more and dropped them: 801 KB a render, at ten renders a second while a fader
  rides (`RIDE_VIEW_MS`) 7.8 MB a second of garbage on the plate's thread, now 17 KB a
  render (`npm run enginestate`). Component 143,357 → 115,197 bytes.
- ~~**50c-7d-4. The frame's clocks and its step count move to `src/engine/frame/tick.ts`.**~~
  Shipped 2026-12-12. From `const now = showEpochS()` to the steps a second, 233 lines,
  verbatim at four spaces less: the frame's length, the beat clock's kick verdict and what
  rides its clock (song shape, bar grid, hits, melody, sound learn), the music's pace, the
  phrase and LFOs, each layer's per-frame values, the look's and the wander clocks, the
  step count with its catch-up cap and a render's integer count, the sixtieths and the
  steps a second. `makeTick(refs)` (`TickRefs`: the steps' and the fold's ref shapes picked,
  and 22 of its own) is made once per effect run beside the fold; the frame calls
  `tickFrame(rendering, simStepS, currentAudioData, currentSettings)` and takes `now`,
  `realDt`, `time`, `simSteps`, `sixtieths` back from one object made once and refilled.
  Two lines stayed in the component, `frameS = realDt` and `stepsThisFrame = simSteps`:
  they write `renderFrame`'s own lets, read only by the governor's sample at the frame's
  end, so the frame sets them right after the call rather than handing the module a setter.
  The component 218,716 → 206,050 bytes, `renderFrame` 1,043 lines; `rungs-120`'s catch-up
  cap line reads the loop through `frameLoopSource()`. Every text check's patterns were
  counted against main and the branch, on the component and on the loop's source: the
  loop's counts are unchanged except where the new module's own names add matches.
- ~~**50c-7d-4e. Found along the way: a render's fixed clock makes about 650 B a frame.**~~
  **Shipped 2026-12-12: the 650 B was the check, not the clock.** `eargc` warmed each of
  its three modes twenty passes just before measuring it, so whichever ran first was read
  half-compiled: about 1,300 B a frame in any order (render first 1,291, last 624; live
  first 1,307, last 625; Node 22, the CI's). Now every mode is warmed before any is read,
  and the render's bar is the others' 800 (was 1,600): render 618, render branches 612,
  live 646 B a frame on main's clock. Antigravity's cut in `showClock.ts` (#1518, the
  frame's time cached in a `Float64Array(2)`, the timers an array walked by index with
  swap-pop removal) re-carried with it: on Node 22 the clock alone goes 38 → 33 B a frame
  and `eargc` cannot see it (render 628, within its noise); on Node 25 Antigravity read
  `tickFixedClock` 93 → 13 B a call, which is the newer V8 the Mac app's Electron runs.
  One change in kind: a live pump fires due timers in array order, which swap-pop
  reorders after a clear (the fixed clock's order is by due, key and seq, unchanged).
- **50c-7d-11. The run's clock from its host (shipped 2026-12-12, #1527).** `run.ts` still asks the window's (or a
  worker's) `requestAnimationFrame` for the next frame. The Mac's Dawn helper has none: its
  frames come from the display link the native app owns (13-native-6b). Take the scheduler
  (ask, cancel) as a ref with `requestAnimationFrame` the page's default, so the helper
  passes its own; the gate's stamps already take the refresh time a host hands in. Not a
  move: a change of who owns the clock, so its own PR with the wall and cadence runs. (S)
  What shipped: `RunRefs.scheduler` (`FrameScheduler`: `ask(frame)` returns an id,
  `frame(ts)` called once at the host's next refresh with the time it began on the engine's
  `performance.now()` clock; `cancel(id)` a no-op for an id answered or 0), defaulting to
  `animationFrames`, the global `requestAnimationFrame` looked up when asked, so the engine
  loads in a host with none. The seven calls in `run.ts` name the scheduler; the component
  passes nothing and the page runs as before. Why the scheduler and not a `tick()` the host
  pushes: the loop asks for its own next frame from three places (the frame's `rearm`, a
  turned-down offer, a thrown frame's re-arm) and cancels from two, and the guard's re-arm
  is what keeps a show going through a bad frame; handed the ask and the cancel, the loop is
  the same code on every host. New check `npm run enginerun` (logic shard): the run in plain
  Node with no animation frame, driven by a scheduler of the check's own: 600 frames on 600
  ticks at 60 Hz, never more than one waiting; 600/600 frames handed the host's stamp with
  callbacks up to 3 ms late; 120 Hz at sixty steps draws 604 of 1,200 (each image once),
  at 120 steps all 1,200; stop draws 0 on 60 ticks, start 60 on 60; 600 throwing frames
  re-asked through the host, 6 heals; the projector's ask cancels the host's frame; with no
  scheduler 120 frames on 120 animation frames. Control (the window's calls put back in
  today's file): 0 frames in Node. Four planted faults (stop that cancels nothing, no heal,
  the stamp taken from the callback's time, an ask that cancels nothing) each turn a line
  red. The app booted on software WebGPU: a test throw logged and the loop carried on,
  projector asks drew 5 → 10. Next: 13-native-6b drives the helper's loop from its display
  link through this.
- **50c-7d-10. The loop's guard and the draw gate (shipped 2026-12-12, #1511).** What still runs the frame from the
  component: `render` (the draw gate's offer, the ear's plate frame), `draw` (a throwing
  frame logged, counted and healed past `SELF_HEAL_FRAMES`) and the animation frame's id the
  effect's cleanup cancels. Into the engine beside `loop.ts`, so a host (the page's worker,
  the Mac's Dawn helper) starts and stops one engine loop and the component only mounts it.
  A move. (S)
  Shipped 2026-12-12. The draw gate's make, the guard's two counters, `render`, `draw` and
  the projector's `askFrame` (132 lines with their comments) to `src/engine/frame/run.ts`,
  `makeRun(refs)` made once per effect run before the debug report and the clocks that read
  the gate; it keeps `animationFrameId` as its own `let`, so the lines that write and cancel
  it read as they did, and hands back `drawGate`, `render`, `draw`, `askFrame`, `rearm`,
  `stopLoop` and `startLoop`. The 132 lines checked verbatim by script at two spaces less;
  the component's four other places that touched the id read `stopLoop()` (a render's
  `begin` and `step`, the cleanup) and `startLoop()` (a render's `end`), and the loop's
  `rearm` is the run's. The frame and the self-heal, declared later in the effect, are
  reached through arrows. Component 149,988 → 143,357 bytes. Booted on software WebGPU
  against main: one test throw logged and the loop carried on, frames and projector asks
  kept counting on both. Next: 50c-7d-11.
- **50e-2** **shipped** 2026-12-11 as #1450 (Antigravity's `antigravity/feed-50e-the-display-shader`, its one commit 0600141 squashed whole; the branch never had a PR of its own and is closed by this note, 2026-12-14): stock and camera openings build lean ahead; `open.lens` includes `satellites` and queues lean lens + `PlateGlint` first in `later`; `open.focus` gates `focusName(open.display)`; `PlateGlint`/`PlateSatellites`/`PlateFocus` wait via `hasRender`/`hasCompute` while `later` builds (`PipelineCache.setBehind`). Its Mac `openingtime`/`startup` confirmation rides main's Mac shards.
- **50e-3** **shipped** 2026-12-14: a lean display's text stripped of what it can never run (`src/gpu/wgslStrip.ts`, called from `leanDisplayWgsl`): comments, `if`s whose condition is `false` by its text, and the `fn`s and `const`s no entry point then reaches. Bytes per lean variant 376.7–377.0 KB → 113.9–131.7 KB (27 variants over the 48 looks; Classic's 376.9 → 118.3; whole 377.5 untouched). `npm run leandisplay`: all 48 looks, plate and close-up, lean = whole to the byte. `npm run wgsl` now compiles every look's lean display, mask 0 and each gate alone (59). What it saves: `npm run wgsl -- --time` on the cloud's software WebGPU, Classic's lean module 91–95 → 52–75 ms and pipeline 2.78–3.37 → 2.49–2.75 s; inside a whole `openingtime` (3 runs each) the display's compile 3.77–4.00 → 3.48–4.03 s, lost in the opening's noise. The parse was the smaller share: the backend's compile of what the branch keeps is most of it.
- **50e-4** *(found measuring 50e-3)* **shipped** 2026-12-15: `npm run wgsl -- --time` on the Air (M4, Metal, under maclock, 3 runs × 4 rounds, medians): the whole display 26 ms module + 2.11 s pipeline, Classic's lean one unstripped 25 ms + 1.10 s, stripped 15 ms + 1.01 s. Metal's parse is a smaller share than software WebGPU's (1–2% of the compile against 2–4%): what costs is the backend building the code each look keeps, as on the cloud, so the next cut is still fewer kept instructions (50e-6, 50e-7), not more stripping. The strip's own main-thread cost on the Air is 10 ms writing the falses plus 3–7 ms stripping, once a mask: it does not show beside a 1 s compile, so it stays where it is. The timing itself was wrong on a Mac and is fixed: a trailing WGSL comment does not reach Metal, whose compiler keeps what it built across processes and runs, so main's timing had every round after the first answered in 14–27 ms (the whole display already cached at round 0); each round now also takes `max` with a salt that survives into the Metal source.
- **50e-6** *(found in 50e-4; first piece **shipped** 2026-12-15, rest in 50e-6b)*: cut kept code pinned by `struct Plate` field name collisions and negated early returns without exceeding the 32-bit `GATES` mask. `src/gpu/wgslStrip.ts` `dropUnreached` ignores `.member` accesses and `struct` field declarations and only follows `fn` calls (`name(`), dropping `ledColor` (all four `U.ledMode` branches, 1.8 KB), `lacing` (3.3 KB), and `benDay` (0.8 KB); `src/gpu/wgsl/plate/shared.ts` and `lighting.ts` flip `U.spectral <= 0.001`, `U.lampGround <= 0.001`, and `U.filmPhysics <= 0.0` to `>` so existing `GATES` strip `spectralThrough`, `mixLamp`, and `filmTableAt`. Classic's stripped display `118.6 KB → 109.5 KB`, 59 lean texts `104.7–126.8 KB`, Air Metal pipeline `1001–1009 ms → 982–1002 ms`.
- **50s** — **Shipped** 2026-12-16 (`docs/plan/log/2026-12/16-50s-50t.md`). (S, Claude) *PRs mark the plan through their own log file, folded in daily (2026-12-16).*
  `docs/plan/log/<yyyy-mm>/<dd>-<slug>.md` with `Ships:`, `## Found`, `## Notes`;
  `npm run planfold`; `npm run planlog`; format in `docs/plan/README.md`.

- **50t** — **Shipped** 2026-12-16 (`docs/plan/log/2026-12/16-50s-50t.md`). (S, Claude) *One needs queue, read first by every plan run (2026-12-16).*
  `docs/plan/needs/<id>-<slug>.md` (`Need: mac|check|owner`), `npm run needs`, and the daily
  Mac batch `npm run needs -- batch --mac <air|mbp> --out <dir>`.
- **50c-2b. Found along the way: the report is the page's.** — **Shipped** 2026-12-17, #1647 (`docs/plan/log/2026-12/17-50c-2b-report-parts.md`). It writes `window`,
  `markTest` makes a canvas from `document`, and it hands out live objects (`fluids`,
  `governor`, `settings`) that checks then read and call. In a worker (50d) none of that
  crosses a message as it is: the report needs a part that is asked for across the seam
  and a part that stays on the page. Name it in 50d's message shape, beside 50c-1a.

- **50d-3. The message shape for two hosts (2026-12-12; the owner OK'd it as drafted the same day).** — **Shipped** 2026-12-17, #1658 (`docs/plan/log/2026-12/17-50d-3-shape-settled.md`).
  `src/engine/messages.ts`, no callers: every input that crosses today (settings as patches,
  a MIDI fader's ride sent at once, the desk's tool and liquid, the pointer as stamped
  samples, gestures, the handle's 29 acts and 9 questions, the ear's reading on its own
  port, tempo, the room's and the film's readings, pictures by reference, a song render)
  and what comes back (`shot` each frame, status, phase, the component's callbacks as
  events, answers by id, faults). Plain JSON for every control message, so the web's worker
  and the Mac app's helper take one codec (13-native-6b). `npm run enginewire`: every type
  and variant through JSON unchanged, the lane about 370 KB a second at full rate (ear
  165, room 135). Found on the way: the room's lattices as decimal JSON were 700 KB a
  second, so they go as float32 bytes and its unread `motion` lattice stays behind.
  - 2026-12-17, #1658: (docs/plan/50-agent-workflow.md): its entry still says "`src/engine/messages.ts`, no   callers"; fold to "carried by both hosts (50d-5e worker, 13-native-6b-1 Mac lane); enginewire   reads both for drift (12-17)".
- **50d-5b-3** — **Shipped** 2026-12-17, #1659 (`docs/plan/log/2026-12/17-v1-scripts-bundle.md`). *(S, with 5e)*: `open` carries no counters, so a worker would count
  Seed/Clear/Drain from 0 where the page counts from the props' first values; the
  wall's and the draft's `clears` (`npm run draftwall`) compare the two. Add them to
  `open` or compare counts since open.
- **50e-4b** — **Shipped** 2026-12-17, #1668 (`docs/plan/log/2026-12/17-mbp-readings-gridmove-compile.md`). *(owed)*: the same three runs on the MacBook Pro (its Remote Control needs the owner's Allow; the Air's numbers decided 50e-5–7 without it).
  - 2026-12-17, #1668: The need asked for medians of 3 runs × 4 rounds, but its `Run:` line is one command,   so the batch took one run of four rounds; the four rounds agree within 2% on every row.
- **50e-6b** — **Shipped** 2026-12-17, #1646 (`docs/plan/log/2026-12/17-50e-6b-wider-mask.md`). *(remaining gates from 50e-6; needs mask > 32 bits across `src/gpu/` and `scripts/`)*: `displayLean.ts` `GATES` is already at 32/32 bits (`number` bitmask `1 << i` wraps at 32, shared with `scripts/leandisplay.mjs`, `scripts/wgsl-entry.ts`, and `scripts/lab-entry.ts`). Widen the mask past 32 bits (`bigint` or two words) across `src/gpu/` and `scripts/`, then gate `U.foamOptics > 0.001` (`foamOver`, 1.6 KB), `U.moireAmount > 0.001` (`moireSheet`, 2.6 KB), `U.polariser > 0.0` (`polar`, 2.1 KB, rewritten from `<= 0.0`), `U.particles > 0.001` (`foldRaw` in `plate/view.ts`), and `U.cameraOn > 1` (rewriting `<= 1` in `phaseChem.ts`/`layer1.ts` so `phaseChem.ts:374` stops pinning `surfaceHere`).
  - 2026-12-17, #1646: Shipped in part: the mask is a number exact to 52 bits, and foamOptics, moireAmount and   polariser are gates (35 in all). The particles and cameraOn items of its list are 50e-6c and 50e-6d.
  - 2026-12-17, #1650: The control stays honest only while it counts one hit: a rename or a second call site makes it throw.
- **50h-9d** — **Shipped** 2026-12-17, #1686 (`docs/plan/log/2026-12/17-main-checks-finish.md`). (S, shipped): main's checks finish instead of being cancelled by the next merge,
  and the watchdog stops on a run whose checks were replaced before any shard.

- **50h-9e** — **Shipped** 2026-12-17, #1686 (`docs/plan/log/2026-12/17-main-checks-finish.md`). (S, shipped): the Mac shard's first look waits up to 15 minutes for a film under
  maclock, instead of failing the shard.
- **50c-2c** — **Shipped** 2026-12-19, #1753 (`docs/plan/log/2026-12/19-50c-2c-checks-on-worker.md`). (S, Claude, open) *The live objects' own calls across the seam.* `fluids[i].gpu.readField`,
  `readAir()`, the governor's methods and `crash`'s cross only as copies with their methods
  gone, so the checks that call them (`regrid`, `crash`, the readField harnesses) still need
  `?engine=worker` off. Name each as a `read` under its object (e.g. `fluids.0.readField`) in
  `reportParts.ts` and answer it as a `debugCall`, or move those checks to the worker's own
  global as `engineworker` reads it.

- **50d-5b-5** — **Shipped** 2026-12-19, #1747 (`docs/plan/log/2026-12/19-open-counts-50d-5b-5.md`). The plain `OpenMsg` (src/engine/messages.ts, used by the Dawn plate) still carries no
  Seed/Clear/Drain counts, so an engine opened mid-show that way would replay every press since the
  page loaded. The worker's open already carries them.
  - 2026-12-19, #1747: no needs file, since nothing waits on the Mac or the native lane: the Swift host   edits the open's dictionary in place and keeps the counts.
- **50e-6c** — **Shipped** 2026-12-19, #1750 (`docs/plan/log/2026-12/19-50e-6c-particles-gate.md`). (S, Claude, open) *Gate `U.particles > 0.001` (foldRaw).* The site in plate/view.ts is
  `if (U.particles > 0.001 || fine)`: the closeup fine-dye window keeps foldRaw reachable, so
  writing the test `false` removes no code until that branch is split. Found while shipping 50e-6b.
  - 2026-12-19, #1750: The gate is corded by particles, so a cord that raises particles on a look that ships it   at 0 falls back to the whole display for that frame, as every other gated effect does.

- **50e-6d** — **Shipped** 2026-12-18, #1738 (`docs/plan/log/2026-12/18-50e-6d-camera-gate.md`). (S, Claude, open) *Gate `U.cameraOn > 1` and rewrite the `<= 1` sites.* layer1.ts:158 and
  phaseChem.ts:369 use the negative form; `falseByText` does not understand `!(false)`, so they need a
  `> 1` test with an else (phaseChem.ts:374 stops pinning surfaceHere). The `> 1` sites (derive.ts:57,
  bubblesDrops.ts:291 and 421) are stand-alone already.
  - 2026-12-18, #1738: derive.ts's `U.cameraOn > 1` is in the derive pass, not the display, so it is not one of   the gate's places; the display's four are.
- **50c-2d** — **Shipped** 2026-12-19, #1809 (`docs/plan/log/2026-12/19-worker-reads-checks-crash.md`). (S, open): `bottles`, `bubbles` and `dyeprobe` still read the engine through the
  page's report, so they need `?engine=worker` off. `bottles` sets `window.__bottleTest`, which
  `src/sim/tools.ts` reads in the engine's thread, and spies on the fluids' methods, so its setup
  must move to the worker through `scripts/engineside.mjs`; `bubbles` photographs through
  `frame.mjs`'s `__cgShot`, which falls back to `drawImage` without the renderer's `grabFrame`, so
  `frame.mjs` needs the worker's grab first; `dyeprobe` is a Mac probe on `chromaglassRender`.
  - 2026-12-19, #1809: what software WebGPU showed of `bottles`/`bubbles` with `--worker` is in the PR; their   magnitudes, the crash screenshot from the worker and dyeprobe on Metal wait in   `docs/plan/needs/50c-2d-2e-worker-reads.md`.

- **50c-2e** — **Shipped** 2026-12-19, #1809 (`docs/plan/log/2026-12/19-worker-reads-checks-crash.md`). (S, open): on the worker path the page's crash reports lack the `gpu` and `grab`
  parts, which only the worker provides (`start.ts`); carry them as the lines are carried, or ask
  the worker for them when a report is made.
  - 2026-12-19, #1809: the GPU line holds a non-empty label, a canvas format, and `lost: false` whenever the   plate draws (a part for a replaced stage names a GPU, not the engine's); in a cloud session nothing   presents, so there it reads `lost: true` and the line holds the rest.
- **50c-2f** — **Shipped** 2026-12-20, #1830 (`docs/plan/log/2026-12/20-recorder-engine-side.md`). (S, open): on the worker path `untilRunning` (`scripts/recorder.mjs`) reads `crash.beats`, a method the page's
  report copy does not carry, so it waits its whole 45 s limit and goes on; dyeprobe now hands it
  the engine's side. `film` and the other callers still pass it the page: hand them `engineSide(page)` too.
  - 2026-12-20, #1830: the item's wording was wrong about the cause (a missing method); the cause is the 500 ms carry of the frame count, and the fold should say so. Done in code; the real before/after start time needs a Mac (`docs/plan/needs/20-recorder-engine-side-mac.md`), because a cloud run shows beats 0 on software WebGPU either way.
- **50c-2g** — **Shipped** 2026-12-21, #1855 (`docs/plan/log/2026-12/21-worker-films.md`). (S, open): `film`, `moving`, `showreel`, `jitter`, `floodprobe`, `halfhour`, `sitefilms` and `tvloops` cannot load the worker at all today, because `engineQuery()` in `scripts/frame.mjs` never adds `engine=worker`; they were never hit by 50c-2f, and a blanket `engineSide(page)` in them would throw. Make `engineQuery()` add `workerQuery()` under a `--worker` flag so a film of the worker's plate can be recorded. Only `framecost`, `gridmove` and `toprung` take `--query` extras that can load it today.
  - 2026-12-21, #1855: the cloud proof is that each harness's address carries `engine=worker` under `--worker` and the worker's plate answers (`gridmove`'s two runs are in the commit); on software WebGPU the heartbeat stays near 0, so the film starts are timed on a Mac (`docs/plan/needs/50c-2g-worker-films-mac.md`).

- **50c-2h** — **Shipped** 2026-12-21, #1855 (`docs/plan/log/2026-12/21-worker-films.md`). (S, open): `gridmove`'s SOFTWARE branch has its own inline beat loop that still reads through the page, so on the worker path it sees the coarse 500 ms copy; route it through `untilRunning` or `engineSideOf`.
  - 2026-12-21, #1855: the beat loop was the same text, moved to where the engine is; the cloud run cannot tell it passes (beats 0 on software either way).

- **50d-5e-1b** — **Shipped** 2026-12-22, #1875 (`docs/plan/log/2026-12/22-50d-5e-1b-cover-message.md`). *(S, the owner's word)*: the cover glass's press as an engine message
  (today the lane's `cover`, `workerLane.ts`): `HandSample` cannot carry it and the set
  the owner OK'd has no word for it. Proposed: `{ type: 'cover'; layer: number | null;
  hand: number }` beside `hands`.
- **50c-2j** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-framecost-waited.md`). (S, check) framecost does not print `untilRunning`'s `waited`, which 50c-2f's need asked for.

- **50c-2m** — **Shipped** 2026-12-24, #2133 (`docs/plan/log/2026-12/24-50c-2m-worker-take-frames.md`). (S, Claude, open): with `--worker`, `film` takes come out 0.3 s of the 120 asked and
  silent (6 of 6 tried), and `moving`'s take 0.1 s of 30 with no sound, on the MacBook Pro. Without
  takes that run their length, the film harnesses cannot judge the worker path.
  - 2026-12-24, #2097: the cause of the worker takes' single held frame (50c-2g on the Air, `--worker`   takes hold 1 frame): `requestFrame` from `tapTakeFrame` runs inside the worker, so the main   thread's recorder never asks for a frame; the same shape as 19ak-62a.
- **50c-2i** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50c-2o-takes-rate-and-probe.md`). (S, bug) `npm run dyeprobe -- --worker` on the Air: "the engine never beat steadily (waited 45 s,
  longest gap 1.3 s)", then no film.mp4 for its film step, while framecost's worker pages
  (the same `untilRunning`) started inside the 45 s the same night: a 1.3 s gap in `--mode=live`
  kept it from reading steady. Either the live mode stalls the worker or the gap bar is too tight there.

- **50c-2n** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50c-2o-takes-rate-and-probe.md`). (S, open): `npm run workertake` records only the plain landscape take. A free or a
  portrait take records from a proxy canvas that the take's asker paints (`takeAskers`), and with
  the engine in the worker that paint now happens when the worker's word arrives, from the page's
  placeholder canvas: reasoned to work (a placeholder keeps the last image the worker pushed), not
  measured. Give the check a third take on the proxy's road.

- **50c-2o** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50c-2o-takes-rate-and-probe.md`). (S, open): on a 120 Hz screen a plate that misses refreshes unevenly gives a take
  fewer pictures than it could hold. The rate rule keeps a frame only when 13.3 ms have passed
  since the last one kept (`TAKE_KEEP_SHARE`, 0.8 of a sixtieth), so frames 8.3 and 16.7 ms apart
  keep every other one, 40 a second where 60 fit (rungs-take 1c: 480 asked of 960 drawn in 12 s).
  The page's take does the same; it was found while deriving `workertake`'s bars, whose floor of
  half the frames drawn holds only up to 120 Hz. Worth a look: keep the first frame at or after
  each sixtieth's mark instead.

- **50c-2l** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50c-2o-takes-rate-and-probe.md`). (S, open): `scripts/tvloops.mjs` is 40.1 KB, just past the 40 KB warn line of `npm run sizes`; its judge half can move to a module beside it. It was filed in the worker-films entry under 50c-2j, an id the framecost item already had, so the plan never gave it a row.

- **50c-2q** — **Shipped** 2026-12-25, #2344 (`docs/plan/log/2026-12/25-50c-2q-dye-probe-pace.md`). (S, open): in that same reading the probe's worker plate stepped 1.13 to 1.51 times a
  second with a solver step of 0.6 to 1.8 ms, on the Mac where `workertake`'s worker drew 60 frames a
  second. The probe's grid of 768 and its hooks are the likely cost, but which of them was not
  measured. Until it is, a reading of the probe under `--worker` is of a plate moving very slowly.

- **50d-5b-1** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5b-settings-cross-the-seam.md`). *(S, with 5e)*: the fader's ride is still a function the frame calls
  (`rideRef`); in the worker App's MIDI handler sends it as `settings` with
  `source: 'ride'`, stamped where the fader moved.
- **50d-5b-1a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S, V1)*: the Mac helper's lane (`EngineLane.patchSettings`,
  `scripts/dawnplate-engine.ts`) merges a `source: 'ride'` overlay into its own copy of the
  settings as a plain patch, so that copy can keep a ridden value after the overlay empties.
  The picture is the app's engine's and is not affected; the lane's copy should lay the overlay
  the way `workerHost.ts` does.
- **50d-5b-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5b-settings-cross-the-seam.md`). *(S, with 5e)*: a setting taken away goes in the patch as `undefined`,
  which JSON drops; the worker's codec needs a way to say it (a list of keys gone, or
  the whole object on such a change).
- **50d-5c. The effect's body becomes one engine mount.** **Shipped** (2026-12-12, #1532): the
  plate component's one long effect (the GPU state and fault doors, every stage's make, the
  render API, the device's start, the canvas's size and the cleanup, 445 lines) moved
  verbatim to `src/engine/mount.ts` `mountEngine(canvas, state, inbox, lends, host)`, which
  gives back the unmount; the effect calls it and returns that, on the same two deps. The
  page's own parts are the host's (`EngineHost`; the page's is `components/plateHost.ts`
  `pageHost(emit)`): the window's resize listener, the projector's and checks' frame ask
  (`window.__chromaglassFrame`, never a draft's), the pointer and the `?debug` report, called
  at the same lines and let go in the same order, and `emit`. What the component still
  lends (41 helpers and refs, React's four setters) is `MountLends`, each typed as the stage
  it is handed to types it, so the mount bundles with nothing from React, `components/` or
  `hooks/` (`npm run enginestate`, a new line). The component takes the state whole
  (`const state = useState(makeEngineState)[0]`, then destructures it). Component
  110,284 → 83,110 bytes, under 100 KB, so its `sizes.json` ceiling is gone; mount.ts 36 KB.
  Left for later, as items:
- **50d-5c-1** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S, with 5d)*: the lends shrink as 5d moves each helper beside its stage
  (**41 → 14 with 5d, 2026-12-13**; what is left is the props' boxes and the setters);
  `setGpuFailure`, `setGlLost`, `setGlEpoch` and `setStaged` become `status` messages the
  page's host turns back into React state (5e), so a worker needs no setter.
  - 2026-12-25, #2332: read, not started: `setGpuFailure`, `setGlLost`, `setGlEpoch` and `setStaged`   reach into `mount.ts`, the guards, `plateHost.ts` and the component, a medium piece of its own.
- **50d-5c-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-song-render-across-the-seam.md`). *(S, with 5e)*: the render API (`renderApiRef`, begin/step/end of a song
  render) is still written into a box the handle reads; in a worker its calls are `render`
  messages and its answers come back by id.
  - 2026-12-25, #2332: and **50d-5e-3b** are what is left of the settings and device rows that needs   no one's word: both large, one thread of their own.
  - 2026-12-25, #2332: a step's sound crosses as the live ear's does (`wireEar`): the bands and the   reading, no spectrum, no byte arrays, no calibration. The plate reads none of the three in a   render; a part that comes to read one must add it to the wire for both.
- **50d-5e-1c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S)*: the pointer's view in a worker reads the props' settings with the
  ride laid over them, not the engine's `settingsRef` (which the patch bay's cords also
  fold into): a cord riding `dishSpread` or the closeup's amount places a hand by the
  unridden value until the shot carries those two (or the pointer reads them from it).
  - 2026-12-25, #2332: the pointer's view in a worker now lays the sender's ridden settings   (`riding.ridden()`), the engine's own, so the row may be closed by a line that proves it.
- **50d-5e-2b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-frame-copies-from-the-worker.md`). *(S, the owner's word)*: the film's kind and the pour's frames as engine
  messages. Today both are on the worker host's lane (`film`, `pour`, `workerLane.ts`):
  the set's `PictureMsg` names a film's frame, a still and a mark, and has no word for a
  film going on or off or for the poured video's frames, which the Mac helper will need
  as well (13-native-6b-3). Proposed: `use: 'pour'` beside `film` with a `source`, and a
  `command` `{ op: 'film'; kind }`; adding either changes the set the owner OK'd.
  - 2026-12-22, #1875: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
  - 2026-12-22, #2006: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
  - 2026-12-22, #2097: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
  - 2026-12-22, #2332: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
  - 2026-12-25, #2332: is not here: the owner said yes to both words on 2026-12-25, and they come in their   own PR with the frame copies (50d-5e-8).
  - 2026-12-25, #2332: still waits on the owner's word for the two new words of the set   (`docs/plan/needs/50d-5e-2b-film-pour-words.md`).
- **50d-5e-3b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-song-render-across-the-seam.md`). *(S, after 50d-5c-2)*: a song render (`render()`, `render` messages and
  the `renderBegun`/`renderFrame` answers) and `governor()` in a worker: the governor is
  an object the desk reads live (`QualityGovernor`), so the page needs its readings
  pushed or asked, not the object.
  - 2026-12-25, #2337: the needs file stays, narrowed: the run is a command now, and what it does not   read is the Smooth row while the worker plays live and whether the worker's render of a song   is the same look as the page's.
  - 2026-12-25, #2332: `renderwire`'s last line reads the wiring from the source with the comments   taken out; a call left behind `if (false)` or after a `return` still reads as wired. The   worker render on a GPU (50d-5e-3c) is what would see that.
  - 2026-12-25, #2332: the row calls the governor "an object the desk reads live". Today no desk reads   it: the status bar's rung comes by the engine's `status` word, and the handle's `governor()`   has one reader, the checks' hook `chromaglassGovernor()`.
- **50d-5e-3c** — **Shipped** 2026-12-25, #2337 (`docs/plan/log/2026-12/25-50d-5e-3c-render-app-worker.md`). *(S, V1)*: `npm run render-app` renders off the page's own plate and has no word
  for the worker, so nothing drives a song render through `?engine=worker` on a GPU. It wants
  the `--worker` entry the crash and oil checks got (50c-2c), on the Mac's show shard, and that
  entry is what closes the needs file above.
- **50d-5e-5** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S)*: `pinBack`'s answer (the worker's own, by id; the page says yes at
  once) and `matchMedia`'s changes (the screen's range answered once, at open).
- **50d-5e-6b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S)*: the bands (volume, bass, mid, treble) are still the page's
  analyser's, reaching a worker ten times a second: send the page's `ear` on every ear
  tick (`onReading`) in worker mode, or compute the levels in the worklet beside the
  onsets.
- **50d-5e-6c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50d-5-page-words-cross-the-seam.md`). *(S)*: a room's readings on the port: send the hand's marks
  (`handSounds`) to the worker so its reader can take the operator's clicks out, and
  the microphone case skips the page too.
- **50d-5e-8** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-frame-copies-from-the-worker.md`). (M, open): the frame's other copies on the worker's road. The pad's picture, the
  Live Show's staging canvases, a TV's feed and NDI Out are fed from the frame task by
  `tapFrameCopies` (`src/lib/frameTaps.ts`), each from a page module's own state, as the take was;
  `frameCopiesWanted()` (which also finishes an HDR screen's frame in standard range while a copy
  is wanted, 52-3) and the draw gate's `holdEveryRefresh` are set on the page too. With the engine
  in the worker, the worker's copies of those modules never hear the page, so each likely feeds
  nothing there. Read from the code, not measured: measure each with `?engine=worker`, and carry
  the ones that are broken the way `carryTakeFrames` carries the take (50c-2m). Before 50d-5f.
- **50e-7b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50e-7-display-halves.md`). (M, shipped here): the real halves, their check (`npm run halves`) and their timing.
- **50e-7f** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50e-7-carry-and-inputs.md`). (S, open, check): made-up inputs that open what the sixteen pictures leave shut. The
  third output, wall share, is one value in every picture (it is set only where the wall is drawn,
  which these inputs never reach), and covers, the film mix (`U.mixPos.z` at the film's index),
  the bubble arrays and the milk scatter are shut, so the statements behind them run in neither
  the one pass nor the two. The echo proves every value the splitter chose to carry arrives; it
  cannot prove the list is complete on a path no picture takes (a value a shut branch reads that
  the splitter failed to carry). The splitter carries by name, whichever branch reads it, so no
  such miss is known. `OUTPUTS_VARY_MIN` in `scripts/wgsl-split.ts` goes from 2 to 3 with this.
- **50e-7g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-50e-7-carry-and-inputs.md`). (S, open, idea): the lean second half is handed values it never uses (13 of
  Classic's 29 floats on these inputs are read only inside branches a look could strip). A carry
  cut by the look's mask would be smaller, and might let a more even cut fit 32 floats. It would
  not rescue the 0.6 bar by itself: the first half keeps the helpers (88.0 of 94.5 KB).
- **50h-4g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-home-part-own-lock-turn.md`). (S, shipped here): *A Measure part on the owner's Mac waited on its own turn of the lock.*
  The busy gate counted the turn the part itself held as a film and stopped the part. One run lost,
  nothing measured.
- **50h-4b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-measure-parts-on-the-macs.md`). (M, shipped here): *Some Measure parts on the owner's Macs at night, behind a switch.*
  The main-only half of 50h-4: the repository variable `HOME_PARTS` names which of `logic`, `sound`
  and `sound2` the nightly sweep sends to which Mac's own label; off by default, off again with
  `gh variable set HOME_PARTS --body '{}'`. Each part takes a turn in the Mac's lock at film
  priority, behind readings and shows. Pull requests and deploys stay on GitHub's.
  - 2026-12-25, #2332: proven on the Air by the run above. The MacBook Pro has not run a part: on 2026-12-25 its runner   was reported offline and the Mac could not be reached, so the cause is not known. Its steps are in   `docs/plan/needs/50h-4b-sound2-mbp.md`. No code is owed for its hold days: the calendar already   holds it on 12-28, 12-29 and 12-30, and the selftest of `scripts/homeparts.mjs` (in `npm run macguard`) covers those dates.
  - 2026-12-25, #2332: its proof run is this entry's. Routing, the calendar step, Node and the install are proven by   a real run; a green, timed part on the Air is still owed and follows this merge.
- **50h-10** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-mac-shards-nightly.md`). (S, open): maclock is first in, first out with no priority, and film jobs left waiting by
  ended sessions hold their place, so a soak or a short reading waits hours behind them (eleven jobs
  tonight). Let a job name a priority, and drop a waiter whose parent process is gone.
  - 2026-12-24, #2122: a six-minute reading with the owner waiting at the laptop sat eighteenth in the maclock   queue. A `--front` option is wanted. Do not rename or delete another job's ticket to jump the queue:   its waiter makes it again and the head of the queue wedges.
  - 2026-12-24, #2332: a six-minute reading with the owner waiting at the laptop sat eighteenth in the maclock   queue. A `--front` option is wanted. Do not rename or delete another job's ticket to jump the queue:   its waiter makes it again and the head of the queue wedges.
  - 2026-12-25, #2332: the label and the hook that 50h-4b needs on the MacBook Pro are the same two steps this item   already waits on, so one visit to that Mac does both.
- **50d-5e-1e** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-restore-count-report-picture-corded-dishes.md`). *(S, V2)*: a cord (sound or a wave) that moves `dishSpread` or `macroZoom` draws
  the plate by the corded value (`plateUniformsParts.ts`, `frame/draw.ts`) while the pointer's
  page half (`pointer.ts`) places the hand by the uncorded one, on the page and in a worker
  alike: the colour lands beside the finger by as much as the cord moves the dish. The engine's
  own number belongs in the `shot` it already pushes. Check: `npm run cordhand`
  (`--owed=cord,zoom,finger,worker`).
  - 2026-12-26, #2467: a worker posts its shot only when something in it changed, so that comparison needs the   dishes as well, or a cord that moves nothing else never reaches the page.
- **50h-21** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-50h-21-turns-in-the-mac-line.md`). (M, done): short jobs take turns between long ones in each Mac's line, nothing waits
  for ever, a long job can offer a turn, and every hold and wait is logged.
  - 2026-12-26, #2528: the short jobs' turn is live on both Macs, and the gap it left behind marks is 50h-31.

- **50h-26** — **Shipped** 2026-12-26, #2500 (`docs/plan/log/2026-12/26-the-air-has-the-hook.md`). (S, gap): the light runners are not installed, and the hook on the Macs is older than main's (on
  2026-12-26 it turned away the nightly sweep's Mac jobs). Both are one run of the setup script per Mac,
  before the switch.
  - 2026-12-26, #2467: done on the MacBook Pro. The Air still has the older hook (`docs/plan/needs/50h-26-light-runners.md`).

- **50h-27** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-two-runners-side-by-side.md`). (S, gap): the site has not been published from macOS. The build passes there; `deploy.yml` by hand
  with `machine: owner-mac-b` is the trial.

- **50h-30** — **Shipped** 2026-12-26, #2481 (`docs/plan/log/2026-12/26-two-copies-on-the-mac.md`). (S, bug): three more checks met another copy of themselves on one Mac. Shipped here.

- **50h-28** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-two-runners-side-by-side.md`). (S, bug): two runners on one Mac turned each other's checks red. Shipped here.
