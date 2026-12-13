# 50. Better code, a cleaner engine and a smoother plate, built by the agents (asked 2026-11-27)

*Asked 2026-11-27: "some additional research on modern AI driven coding and architecture. Are
there improved ways we can use agents to improve process?" The first answer led with checks
(mutation runs, parity runs); the owner turned it: "I'm less interested in the tests. We don't
have a completely working system to start with ... I actually want to just have better code and
better architecture. And most important beautiful visuals that have as little jitter as
possible." So this section ranks by what makes the plate smoother and the code easier to
change, and the agents' part in each.*

What the agents are good at, from this repo's own record: pure moves that keep a measured
thing identical (19ai-6 split `wgsl/fluid.ts` into 15 files with the KERNELS hash unchanged;
19ai-8 took 156 KB out of `App.tsx`), and work with a number to hit. What goes wrong: one PR
that moves and changes at once, and a seam nobody wrote down first. So every item below is a
target Claude writes once and Antigravity builds in small moves, each PR either a pure move
or one change, never both.

Measured on main at 45af630: `LiquidVisualizer.tsx` 390 KB and 6,898 lines, the frame loop
still one `useEffect` (19ai-10); `App.tsx` 202 KB; `wgsl/plate.ts` 173 KB, the display shader
that is the opening's long compile (6.77 s on the owner's Mac, 11-08). The plate is drawn on
the page's own thread: nothing in `src/gpu/` or the visualizer uses `OffscreenCanvas` or a
worker, so every React render, garbage collection and long task on the page waits in line
with the frame. At 120 Hz a frame has 8.3 ms; the 11-13 audit measured one desk render at
14.3 ms and 636 KB of garbage a frame (§46).

- **50c** *The frame loop out of React, a piece at a time* (rank 3, M ongoing; Claude writes
  the seam, Antigravity moves the pieces). 19ai-10 done as a programme, not when a PR happens
  to touch it: the loop becomes `src/engine/`, a plain module that owns the plate's per-frame
  state and takes settings and gestures as typed messages, and the component only mounts it.
  Each PR moves one piece (the input writers, the readbacks, the post chain, the governor's
  feed) as a pure move, held against the 26 checks that read the file as text (19ai-3a) and
  `samelook`. Done when `LiquidVisualizer.tsx` is under 40 KB.
  - **50c-6b. Found along the way: the self-test's `gpuFailure` is the effect's first
    look (shipped).** The hooks `gpuRenderer` hands the checks returned `gpuFailure`, the
    component's state as the effect saw it when it ran; a failure set later did not rerun
    the effect (its keys are the noise and the epoch), so the hook kept answering null (and
    a failure in `WebGPUStage.start` returned before `gpuRenderer` existed). `GpuState`
    (`src/engine/gpuState.ts`) now holds `failure` via `failGpu`, `makeGuards` reads `gpu`
    directly, `gpuRenderer.debug()` reads `gpu.failure`, and `attachDebug` reads
    `getGpuFailure()`; `50c-2b` carries that answer across the worker message seam.
  - **50c-7c-9. Found along the way: the reading still boxed, and the sink's calls.** What is
    left on the following cords (about 30 B a cord a step) is the reading handed back through
    `AreaHands.step`'s `read` (a number or null, so a box where it is merged) and the patch
    bay's `out.value` store; folding it needs `read` to answer into a field, a change of
    `AreaHands.step`'s shape between `lib` and `engine` (the owner's call under CLAUDE.md).
    Beside it, unseen by `eargc`: the app's sink (`fluidSink`, the solver's `addTemp` and
    `addDensity`) is called once a cell with a fraction, boxed whenever V8 does not inline
    the solver's method (the heat cord's 204 cells a step); `eargc`'s sink is a stub V8
    inlines. A line with the app's own sink would say. (S)
  - **50c-7d onward. The rest of `renderFrame` by stage, one a PR.** The sound's cords and
    the fold before the steps, the look and the readbacks after; 50c-2a's `faults` state
    (`src/engine/faults.ts`) already moved out of the effect's `let`s and goes with `gpu`.
    **The first stage, the fold before the steps, moved (2026-12-09):** the frame's sound
    reading, the faders' ride and the patch bay's fold to `src/engine/frame/fold.ts`
    (`makeFold(refs)`, its five values back in one object made once), and `magnetFor` to
    `frame/magnet.ts` (`makeMagnetFor(refs)`, made once per effect run instead of a closure a
    frame: it closed over nothing of the frame's). 221 lines, verbatim; the component
    230,759 → 218,722 bytes; glassstill and bassboost read the loop through
    `frameLoopSource()`. Next by stage: the frame's clocks and the step count (`realDt` to
    `stepsThisFrame`, 50c-7d-4, moved 2026-12-12), the drain and clear (50c-7d-5, moved 2026-12-12), the grid and the governor's rung (50c-7d-6, moved 2026-12-12), the chemistry and the room and film
    readings (50c-7d-6b, moved 2026-12-12), the housekeeping and the plates' turning after the steps (50c-7d-7, moved 2026-12-12), the macro camera, what the frame is, the digest and the draw (50c-7d-8, moved 2026-12-12), then `renderFrame`'s head and the governor's judgement at its foot, so the whole frame is one engine function (50c-7d-9, moved 2026-12-12), then the loop's guard and draw gate (50c-7d-10).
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
    - **50c-7d-4e. Found along the way: a render's fixed clock makes about 650 B a frame.**
      The same clocks read 610 B a frame under the page's clock and 1,290 under
      `beginFixedClock`: with the clock fixed every `showNow()` / `showEpochS()` in `makeTick`
      and its collaborators returns a double worked out from the frame (`showClock.ts`), which
      V8 boxes when the call is not inlined, and `tickFixedClock` itself reads 120 B (the
      timers set walked with `for…of`). Cut it (cache the frame's time as a number written
      once per `tickFixedClock`, indexed timer walk) and lower the render bar in
      `scripts/eargc.mjs` (`RENDER_BAR`) to 800. (S)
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
  - **50c-7d-10. The loop's guard and the draw gate.** What still runs the frame from the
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
  - **50c-7d-11. The run's clock from its host.** `run.ts` still asks the window's (or a
    worker's) `requestAnimationFrame` for the next frame. The Mac's Dawn helper has none: its
    frames come from the display link the native app owns (13-native-6b). Take the scheduler
    (ask, cancel) as a ref with `requestAnimationFrame` the page's default, so the helper
    passes its own; the gate's stamps already take the refresh time a host hands in. Not a
    move: a change of who owns the clock, so its own PR with the wall and cadence runs. (S)
    Shipped 2026-12-12. `RunRefs.scheduler` (`FrameScheduler`: `ask(frame)` returns an id,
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
  - **50c-7d-1. Found along the way: the fold still makes three objects a frame.
    Shipped 2026-12-09.** The patch
    bay's context (`patchCtx`), its `notes` and that object's arrow are made afresh in
    `fold.ts` on every frame, sixty to a hundred and twenty times a second for a show that runs
    for hours; the masters beside them are already one object, reused. Made once in `makeFold`
    and refilled, as `out` is, they leave the frame (`npm run eargc` style line to hold it).
    A change, so its own PR. (S)
    Shipped: the context is made once in `makeFold` with every key it carries, in the
    literal's order, and its fields written each frame; `notes` and its arrow once (the
    arrow reads the voices' ref when called). `npm run eargc`'s fold line, the fold bundled
    with the real patch bay on Poster's and Classic's cords: 432 to 465 B a frame on the old
    fold, 224 to 288 after, barred at 320; one context across 600 frames (600 before), each
    frame's sound in it when handed out, and its notes reading the voices when asked.
    glassstill and bassboost read the frame's writes (`patchCtx.shape = ...`) instead of
    the literal's keys.
  - **50c-7d-2. Found along the way: the patch bay's own fold makes about 160 B a frame.
    Shipped 2026-12-10 (the hand cords' half).**
    With 50c-7d-1's context made once, what the fold still makes a frame is
    `PatchBay.fold` (lib/sceneMap.ts): the fold line reads 224 to 288 B a frame with the
    real bay and 38 B with a stub in its place, on Poster's and Classic's cords. Find which
    reads box (a cord's numbers met in many shapes, as 50c-7c-8 found in the hands) and
    hold it under a lower bar on the same line. (S)
    Shipped: `PatchBay.collectCord` read each cord's `m.depth` before `onSetting` turned a
    hand cord away, and a cord's fraction read through V8's generic path comes back a new
    boxed number. #1399 gave Classic five beat hands, so Classic read 321 to 326 B a frame
    on main 2cc77e2 and failed eargc's fold line (bar 320; PLAN 19ak-46d). Hand cords are
    turned away first now: Classic 193 to 198 B, Poster 64 to 70, bar unchanged.
  - ~~**50c-7d-3. Found along the way: a live setting cord costs the fold about 65 B a frame.**~~
    **Shipped** 2026-12-11. Classic's two (Sound Drive's mid on Turbulence Scale, the tonal
    mids on Oil Tension) read 198 B together against 54 with neither: four boxed numbers a
    cord a frame, the depth read twice off its literal and the setting read and written by
    key in `ride`, read again in `land` and once more from the look in the restore. The bay
    now reads a setting cord's depth, gain and gate numbers once by its place
    (`lib/bayNumbers.ts` `readBayNums`, as `AreaHands`' `CORD_NUMS`), and folds the picture
    on numbers, each setting's start read once a base and each written once (`PictureFold`).
    `npm run eargc`'s new 50c-7d-3 line, with a real-shaped reading in its sounds: the two
    cords added 160 B a frame on main (214 against 54) and add 48 after (97 against 49);
    Classic's fold 209 → 97 B, Poster 96 → 80. Barred at 96 added; main's bay fails it.
    What is left is the two keyed writes and the tonal mids read by name off the reading.
    - ~~**50c-7d-3a. Found along the way: the layer folds still ride by key.**~~
      **Shipped** 2026-12-11. A cord aimed at one plate, and every cord on a plate with its own
      look (§16a), now folds through `PictureFold.rideLayer` (`lib/bayNumbers.ts`): each layer
      owns a `PictureFold` instance, reads `mine`'s `PER_LAYER` keys once per object (or
      reads the picture fold's `Float64Array` directly when inheriting from `g`), lands `'all'`
      before layer-specific cords when `mine` is set, and writes each modified setting once.
      Scratch measurement (`node --experimental-strip-types --expose-gc` on `makeFold`):
      Classic's two setting cords aimed at `layer: 1` 166 → 70 B a frame (128 → 0 B added);
      with a landed `BackLook` (§16a) on plate 1, 346 → 96 B a frame (314 → 64 B added);
      200,000-frame fuzz against main's `PatchBay`: 0 differences. `npm run eargc` line
      `50c-7d-3a` holds the plate-aimed half: Classic's two cords aimed at plate 1 of two add
      32 B a frame here against 96 on main (bar 64), plate 1 ridden exactly every frame and
      the picture left as the look has it; main's bay fails it.
      - **50c-7d-3c. The back-look half of 50c-7d-3a has no line.** A plate with its own look
        (§16a, a landed `BackLook`) was measured once by hand (346 → 96 B a frame); an `eargc`
        line needs a `BackLook` landed on plate 1 inside the fold's refs. (S)
        *Audit (2026-12-11 on `origin/main` `305d3d58`):* PR `#1460` already shipped the source
        path (`PictureFold.rideLayer` in `src/lib/bayNumbers.ts` called from `PatchBay.fold` in
        `src/lib/sceneMap.ts`, fed by `backLookRef.current.base(...)` in `src/engine/frame/fold.ts`),
        while `scripts/eargc.mjs` (`25/25 checks passed`) covers only `50c-7d-1`, `50c-7d-3`, and
        `50c-7d-3a` (`aim = 1`, `backLookRef` un-sent). A scratch `GCProfiler` check on `305d3d58`
        with `BackLook` landed on plate 1 (`poster-1969` with `oilTension: 0.4`) measured `102 B` a
        frame (`0` collections) with exact 600/600 `oilTension` and `turbulenceScale` parity on
        both `patch.layer(1)` and `patch.global` (note: raw `poster-1969` in `src/presets.ts` omits
        optional `oilTension`, so when testing a `BackLook` override vs `classic` both a look that
        sets `oilTension` — or `oilTension` included on the test look — and `classic`'s `global`
        must be checked). Blocked for Antigravity because adding a check line to `scripts/eargc.mjs`
        belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    - **50c-7d-3b. Found along the way: eargc's fold line measured a cord that did nothing.**
      Its sounds carried an empty reading, so Classic's tonal-mids cord read no number and
      rode Oil Tension to NaN every frame, unseen by the line. The sounds carry a full
      reading now (this PR's `Check changes:`); the 50c-7d-1 line's numbers moved with it
      (Classic 193 → 209 B on main's bay). Shipped with 50c-7d-3.
  - **50c-2b. Found along the way: the report is the page's.** It writes `window`,
    `markTest` makes a canvas from `document`, and it hands out live objects (`fluids`,
    `governor`, `settings`) that checks then read and call. In a worker (50d) none of that
    crosses a message as it is: the report needs a part that is asked for across the seam
    and a part that stays on the page. Name it in 50d's message shape, beside 50c-1a.
- **50d** *The plate on its own thread* (rank 4, L, after 50c; Claude designs, the owner OKs
  the message shape since it is an export between domains). Once the engine is a module, it
  runs in a worker on an `OffscreenCanvas`, so React, the desk, the remote and the page's
  garbage can no longer take a frame. Chrome and Electron run WebGPU in workers; Safari's
  support must be measured first, so the main-thread path stays as the fallback. The one
  change most likely to remove the jitter nobody has placed.
  - **50d-2. Found (52-12): the move waits on 50c-3 to 50c-7.** The frame is still one effect
    in a 358 KB component (19ai-10) and 50c stopped after its second move (11-27); 50c-3, the
    guards, has no open PR. The worker is the last move, not the next one.
  - **50d-3. The message shape for two hosts (2026-12-12; the owner OK'd it as drafted the same day).**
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
  - **50d-4** *(S, needs a Mac)*: does Safari (and the native app's WKWebView) give a
    dedicated worker WebGPU on a transferred `OffscreenCanvas`? Not settled by a search on
    2026-12-12 (WebKit's "hook WebGPU up to WorkerNavigator" bug read as open; Safari 26 ships
    WebGPU on the page). `npm run offthread` in Safari on the Air: the same probe as 50d-0.
    Until then the page path stays Safari's.
    - **50d-4 audit (2026-12-12, `origin/main` `a3b91b60`, no source or check code changed):**
      still open; no source, Mac-app, or check code changed here because `50d-4` hits three
      boundaries / blockers:
      1. *Check ownership (`scripts/offthread.mjs`):* `scripts/offthread.mjs:60,273` imports
         `{ chromium } from 'playwright'` and calls `launchChromium(...)` with no Safari,
         Playwright WebKit (`webkit-2359` installed locally), or `WKWebView` runner/flag;
         adding or modifying check harnesses under `scripts/` is Claude Code's alone
         (`AGENTS.md`, `docs/handoff.md`).
      2. *Protected native app boundary (`mac/`):* `mac/Sources/ChromaGlassNative/ShowWindow.swift:69-128`
         configures the native app's `WKWebView` (`KeepDrawing.preferences`,
         `FollowDisplay.preferences`), and `mac/` is frozen / out of scope (`feed-COMMON.txt`).
      3. *Mac deploy queue & 40-minute wait cap (`Apple M4`, `macOS 27.2.1`, `Safari 27.2`):*
         `npm run offthread` (started on `origin/main` `85a12420`) waited 40 minutes in
         `untilMacDeployDone()` behind four consecutive deploy shards on `owner-mac`
         (`48987081976` tools, `48988795169` show, `48990171727` tools, `48991279264` plate)
         with two queued jobs ahead (`hdrscreen.mjs`, `ahead-1c`), and was stopped at the
         40-minute cap (`feed-COMMON.txt`); no Safari or `WKWebView` GPU probe ran while
         deploys held the Mac. Check owed: a Safari / WebKit / `WKWebView` mode in
         `scripts/offthread.mjs` (or a companion probe run once `owner-mac` is idle) to
         record whether `WorkerNavigator.gpu`, `OffscreenCanvas.getContext('webgpu')`, and
         worker `requestAnimationFrame` work in `Safari 27.2` and `WKWebView`.
  - **50d-5** *(L, after the owner's OK and 50c-7d's last stage)*: the worker host. The
    engine takes `EngineIn` at the top of its frame and posts `EngineOut`; the component
    becomes a client that sends patches and reads `shot`. The handle's questions turn
    asynchronous: every caller of `kicks()`, `layerReport()`, `plateReading()` and the rest
    awaits an answer (grep `vizRef.current?.` in `src/app/`). Cut into slices on 2026-12-12
    (`src/engine/README.md`, "In a worker"), each its own PR:
    - **50d-5a. The engine's own state made once, outside React.** **Shipped** (2026-12-12):
      the component's 165 `useRef`s that mirror no prop, hold no DOM and need none of its
      helpers moved verbatim to `src/engine/state.ts` `makeEngineState()` (`useRef(` → `box(`),
      taken once with `useState(makeEngineState)` under the same names. Found on the way: a
      `useRef`'s argument runs every render, so each render of the plate's component built a
      192² chemistry field, two room lattices, the bubbles, beads, sound learner and some
      twenty more and dropped them: 801 KB a render, at ten renders a second while a fader
      rides (`RIDE_VIEW_MS`) 7.8 MB a second of garbage on the plate's thread, now 17 KB a
      render (`npm run enginestate`). Component 143,357 → 115,197 bytes.
    - **50d-5b. The props become the engine's messages.** **Shipped** (2026-12-12): the
      boxes the frame read the component's props from (the settings and their ride, the
      desk's layer, liquid, tool and amount, running and driven, the room's output, the sound
      bindings, the Seed/Clear/Drain counters) are made by the engine (`src/engine/inbox.ts`
      `makeInbox`) from what it opens with and written only by `take`, which applies one
      `settings` patch, `desk` patch or `command` (`seed`, `clear`, `drain`, `spinFlick`) when
      it arrives, between frames, where the component's copies were made (not queued for the
      next frame: the pointer and the handle's acts read the tool and the settings between
      frames). The six callbacks the stages called are `status` and `event` messages the
      engine `emit`s; the page's side, posting each changed prop and turning events back into
      the callbacks, is `components/plateInbox.ts`'s `usePlateInbox`. Counters go as presses,
      one per step a prop rose, so the debug hook's `clears` and `handed` read as before.
      Component 115,197 → 110,284 bytes. Left for later, as items:
      - **50d-5b-1** *(S, with 5e)*: the fader's ride is still a function the frame calls
        (`rideRef`); in the worker App's MIDI handler sends it as `settings` with
        `source: 'ride'`, stamped where the fader moved.
      - **50d-5b-2** *(S, with 5e)*: a setting taken away goes in the patch as `undefined`,
        which JSON drops; the worker's codec needs a way to say it (a list of keys gone, or
        the whole object on such a change).
      - **50d-5b-3** *(S, with 5e)*: `open` carries no counters, so a worker would count
        Seed/Clear/Drain from 0 where the page counts from the props' first values; the
        wall's and the draft's `clears` (`npm run draftwall`) compare the two. Add them to
        `open` or compare counts since open.
      - **50d-5b-4** *(S)*: the pointer's lent tool (Spin under a held key) still writes
        `activeToolRef` itself; it becomes a `desk` patch when the pointer goes behind the
        host (50d-5c).
    - **50d-5c. The effect's body becomes one engine mount.** **Shipped** (2026-12-12): the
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
      - **50d-5c-1** *(S, with 5d)*: the lends shrink as 5d moves each helper beside its stage
        (**41 → 14 with 5d, 2026-12-13**; what is left is the props' boxes and the setters);
        `setGpuFailure`, `setGlLost`, `setGlEpoch` and `setStaged` become `status` messages the
        page's host turns back into React state (5e), so a worker needs no setter.
      - **50d-5c-2** *(S, with 5e)*: the render API (`renderApiRef`, begin/step/end of a song
        render) is still written into a box the handle reads; in a worker its calls are `render`
        messages and its answers come back by id.
    - **50d-5d. The component's helpers move beside the stages.** **Shipped** (2026-12-13): the
      closures the plate component made on every render and lent to the mount one by one (the
      palette walk, the area pours, the melody's drop, the music's sink, Keep Full's hand and
      the lay options; the gestures, the flood, the turntable hand, the Ferrofluid bottle's
      first pour; the lays; the film's read-back; the stage clocks) moved word for word to
      `src/engine/palette.ts`, `gesture.ts`, `lay.ts` and `frame/room.ts`, made once per plate
      by `src/engine/plate.ts` `makePlate(state, inbox)`. The host makes it (the component:
      `useState(() => makePlate(state, inbox))`) and hands the same one to the mount and the
      handle, since Keep Full's hand and the noise keep state. Text changes, all in what made
      them: `useMemo`/`useCallback` with no deps became the arrow, `useRef(x)` became `box(x)`,
      and the two lay refs lost their per-render rewrite (made once, the closure never
      changes). `Handoff` moved to `src/engine/paletteRecolour.ts` (lib/ may not import sim/)
      and `AudioData` to `src/lib/audioData.ts` (the hook re-exports it), so `handoffRef` and
      `hearingRef` joined the state (167 boxes). `PlateGesture` moved to `engine/gesture.ts`
      (`components/visualizerHandle.ts` re-exports it), the first half of 50d-6. The mount's
      lends: 41 → 14 (50d-5c-1's shrink). Component 83,110 → 51,867 bytes; one re-render
      15.2 → 10.7 KB (`npm run enginestate`, 10/10, two new lines: `plate.ts` bundles with no
      React and is made in plain Node wired to its state). Text checks repointed: keepfull
      (`box(` for `useRef(`), melody and backplate (slice ends at the next declaration, both
      markers required in order: the engine's comments are stripped from the loop's source,
      and backplate's old end marker would have sliced to the end of the whole loop), areacords
      (reads `palette.ts`, `lay.ts`).
      - **50d-5d-1** *(M)*: the handle's acts move beside the stages. **Shipped** (2026-12-13):
        `useImperativeHandle`'s 400 lines (Go, the palette and its lock, the layers' report,
        Undo's snapshot and restore, themes, the back plate, the stage) moved word for word to
        `src/engine/acts.ts` `makeActs(state, inbox, plate, page)`, made once by the component
        (`useState`) and given as its handle, so it is no longer remade on every render. The
        handle's type went with it (`components/visualizerHandle.ts` → `engine/handle.ts`, with
        `FilmActs`), `rgbToHex` to `lib/layerSwatch.ts`. The page lends four parts (`ActsPage`:
        `emit`, `setStaged`, `audioDataRef`, `film`); the film's six acts make a `<video>` and
        open captures, so they stay the page's (`components/plateFilm.ts` `pageFilm(state)`) and
        pass through. Component 51,867 → 28,835 B; a render 10.7 → 10.4 KB. `npm run
        enginestate` gains a line: the acts made in plain Node from a state, an inbox and a
        plate, each act tried writing that state (11/11). `logomelt`'s pourText line reads
        `acts.ts`.
        - **50d-5d-2** *(S)*: `audioDataRef` and `setStaged` are still lent by the page to both
          the mount and the acts. The sound handed over joins the inbox (an `ear` message,
          as `messages.ts` has it) and the stage's class becomes an event, so a worker's
          host lends only `emit` and the film. **Shipped** (2026-12-13): `inbox.ts` owns
          `audioDataRef` and `take` applies an `ear` (the engine's own `AudioData` made from the
          bands and the reading, the numbers copied; `null` bands for no ear, which `EarMsg`
          now allows as a render step's does; turned down while a render holds the plate,
          which was the page's check). The stage's flag is a `staged` `EngineEvent` that
          `usePlateInbox` keeps as `staged`; the ear's `liveHeard` and the between-frames
          send moved there from the component too. `ActsPage` is `emit` and `film`; the
          mount's lends 14 → 12. `npm run enginestate` gains a line (the ear fills the box
          with copied numbers, no ear empties it, a render turns it down; 12/12) and its acts
          line reads the stage from the `staged` event; `npm run enginewire` has the new event
          and a no-ear example (46/46). Cloud `ears` 25/26, `renders` 25/36 and `render-app`
          fail the same lines on `origin/main` (no wall asks, no plate for a render on
          software WebGPU; `render-app`'s "no fade or glide" line flakes on both, 1 of 3 and
          2 of 3 red).
          - **50d-5d-3** *(S, found here)*: the ear the frame asks at its top (`liveHeard`,
            `fold.ts`) is still a function the page lends: in a worker the frame reads the
            last `ear` that arrived, and the page's ear posts at its own rate on its port.
            Part of 50d-5e's entry; one reading per frame stays the bar (`npm run renders`'
            own-frame count).
    - **50d-5e** *(M)*: the worker entry (`open` with a transferred `OffscreenCanvas`, `ready`,
      `shot`, the handle's questions asked by id, film and pictures as transferred bitmaps,
      the ear on its own port) behind `?engine=worker`; `npm run offthread`'s lateness taken
      on the real app, page against worker, and the governor's rung held over a show.
    - **50d-5f** *(S)*: the worker by default where 50d-4 says the worker has WebGPU
      (Chrome, Electron; Safari after its Mac run), the page path kept as the fallback.
  - **50d-6** *(S)*: `PlateGesture` moves from `components/visualizerHandle.ts` into
    `src/engine/` so `WireGesture` is one type, not a copy kept equal by hand. (The move is
    done, 50d-5d: `engine/gesture.ts`; left is `messages.ts`'s `WireGesture` becoming it.)
  - **50d-7** *(S)*: the ear's reading is 2.7 KB, two thirds of it the seventeen onsets'
    times written to seventeen digits. If the lane grows, the onsets go as a fixed array of
    numbers (strength, at, last) in source order, about a third the size. Not needed at 370 KB.
    - *Audit on `origin/main` (`a3b91b60`, 2026-12-12; no source or check code changed — blocked
      on cross-domain export, owner decision on deferred trigger/shape, and Claude Code check
      ownership):*
      1. **Not shipped and trigger not met:** `WireReading` (`src/engine/messages.ts:234`) is
         still `Omit<AudioReading, 'spectrum'>` and `wireReading` (`:423-432`) copies
         `onsets` via `structuredClone(v)` (`:429`) as `Record<SourceName, OnsetState>` (`17`
         entries in `SOURCE_NAMES`, `src/lib/audioFeatures.ts:59,75,79,206`). On `origin/main`
         (`a3b91b60`), `npm run enginewire` reports `46/46 enginewire checks pass`, with `ear`
         at `2741 B` (`60/s`, `164460 B/s` / `161 KB/s` against `STREAM_BAR` `256 KB/s`),
         `host -> engine` total `369.7 KB a second` (against `LANE_BAR` `512 KB/s`), and
         `0.90 ms` to parse one second of the lane — the lane has not grown past `370 KB/s`.
      2. **Cross-domain export (`src/engine/messages.ts`):** `messages.ts` (`:3-5`,
         `docs/plan/50-agent-workflow.md:293-294`) is the typed boundary between the app/ear
         domain and the engine domain, OK'd by the owner on 2026-12-12 (`50d-3`, `#1486`).
         Packing `onsets` into a fixed number array changes exported `WireReading`, `EarMsg`,
         `RenderAct` (`step`), and `wireReading` (plus adds a decoder for engine consumers)
         across two domains, which requires the owner's OK first (`CLAUDE.md:30`).
      3. **Owner decision on shape & check ownership:** `OnsetState`
         (`src/lib/audioFeatures.ts:148-165`) has four fields (`hit`, `strength`, `at`, `last`),
         whereas `50d-7` lists three (`strength, at, last`) — `earHopReader.ts:68` reads
         `onsets[k].hit` in the ear before the wire while engine-side readers (`hitSource.ts:178-184`,
         `soundLearn.ts:250`, `melodyWalk.ts:228-235`, `songShape.ts:426`) read `at` and
         `last`/`strength` — so deciding whether `hit` is omitted/derived (`strength > 0`) and
         whether the lane should pack before `370 KB/s` is exceeded needs the owner's decision.
         No Claude Code brief or red check for `50d-7` exists on `main`, and
         `scripts/enginewire.mjs:155-158` pins `READ_FIELDS` and `wr.onsets.kick.strength`.
- **50e** *The display shader cut into passes, compiled for what a look uses* (rank 5, M,
  Antigravity, a pure move first as 19ai-6 was).
  - **50e-2:** each look builds only the variants it draws, behind the show like glint's. A faster opening and fewer compile stops when a look turns something on. (In progress on `antigravity/feed-50e-the-display-shader`: stock and camera openings build lean ahead instead of whole; `open.lens` includes `satellites` (`foam-light`) and queues lean lens + `PlateGlint` first in `later`; `open.focus` gates `focusName(open.display)` so non-focus looks skip that unused compile in `later`; `PlateGlint.ready`, `PlateSatellites.ready`, `PlateFocus.ready`, and `PlateFocus.lowPipes` wait via `hasRender`/`hasCompute` while `later` is pending/building instead of compiling synchronously on the frame. Awaits Mac GPU `openingtime`, `leandisplay`, `startup`, and `wgsl` confirmation.)
  - **50e-3:** *(found measuring `50e-2`)* `leanDisplayWgsl` currently rewrites disabled gate tests to `false` while keeping all `371.5–371.7 KB` of `plateWgsl(DISPLAY_MAIN)` (`372.2 KB` whole) in the WGSL module source; stripping dead gated branches and unreferenced pass/module blocks for disabled gates can cut parsed WGSL bytes per lean variant further.
- **50f** *Spend the freed time on the picture* (rank 6, owner's eyes). As 50a–50d free frame
  time, the governor's default rung and the closeup's detail rise, not the frame rate's
  headroom alone: finer dye, more of the macro look on the plate. Judged by the owner on the
  plate, one look at a time (judging skipped 2026-11-29, 54h-2).
- **50g** *A weekly tidy, one small PR* (rank 7, S, Antigravity; **shipped**, `npm run unused`).
  `scripts/unused.mjs` and `scripts/unused-fields.mjs` report files nothing imports, exports
  nobody imports (`dead` vs `internal`), and fields or React states set and never read across
  `src/` in ~20–33 s, counting `src/lib/checkHooks.ts` window hooks and `scripts/` imports as
  used and exiting 0 so it never gates CI (`--selftest` holds the rules). First tidy shipped:
  deleted 46n's `FluidCore.activeMat` (`2 × N² × 4` B, never read or written by any pass) and
  allocated `FluidCore.chem` (`2 × N² × 16` B) lazily on first chemistry/reagent use (saving
  10 MB per solver layer at 512² and 40 MB at 1024² with chemistry off, carried across regrids
  and undo snapshots); removed 46i's unread `useFilmSense` 150 ms React state (`FilmSenseState`)
  and `ControllerSurface`'s unconditional 120 ms `force` interval (replaced by a `[lit]` expiry
  timeout that idles when nothing is lit); and deleted unread `useMusicIntelligence.presetPick`
  and `FluidSimulation.visc` (829 B trimmed across `src/`, fields set and never read 42 → 33).
  Open: **50g-2** weekly follow-up tidies on the remaining 37 dead exports and 33 unread fields
  once their in-flight callers settle (`hearAheadWorker.ts` waits on 17g).
- **50h** *The owner's new Mac as the agents' box* (rank 8, S, Claude over Remote Control once
  it arrives; lanes live from 2026-12-10). Re-scoped 2026-12-05: between rehearsals the new
  Mac's hours go to the Mac-GPU queue, where the Air is the bottleneck (about 325 plan items
  need a real Mac and the Air's maclock runs them one at a time). What the repository owes
  is below. No cloud cost.
  - **50h-1** *One runner on the second Mac, one on the Air.* `bash scripts/macrunner-setup.sh
    <name>` (a second machine on the same `owner-mac` label, one runner, never `--runners 2`
    there), so a deploy's shards go to whichever Mac is idle; then the Air's second runner
    (`~/actions-runner-2`) stopped. Why one each: two shards at once on one Mac share its GPU
    and gave false timing reds (19ak-27); two Macs with one runner each keep the same two at
    once, each on its own GPU. Done when a deploy runs a shard on each Mac green and the
    probe (`scripts/macrunner.mjs`) lists two idle runners. Nothing in the hook changes: it
    still refuses everything but `main`'s `deploy.yml` while the repository is public.
  - **50h-2** *A maclock lane per Mac.* `scripts/maclock.mjs` already locks per machine
    (`~/cg-scratch/film.lock`), so each Mac runs one GPU job at a time on its own. The plan
    runs give every Mac-needing thread a Mac (the new Mac by default for picture and timing
    work, since it is the show rig; the Air for its own readings, the foreman and
    Antigravity) and start at most one GPU thread per Mac. Open: a brief header (`mac:`)
    the picker and the pump read, and maclock's `status --json` naming the machine so a
    thread can tell which lane it waits in.
  - **50h-3** *One pause switch.* Today a pause is three steps by hand (stop the runner's
    service, a hold file, the plan runs' hold), and the only automatic pauses are maclock
    itself (a film holds its Mac) and `scripts/macbusy.sh` (a shard hands itself back when
    it finds the app running, at its start only). Wanted: `npm run machold -- on|off|--until
    <time>` doing all three, maclock starting no new job while held, and the app opened by
    hand (not under a harness) holding both lanes until ten minutes after it closes, so a
    rehearsal never meets a check on the GPU. A `--selftest` with known answers.
  - **50h-4** *A light runner for builds, after the repository goes private.* A second
    runner on the new Mac labelled `owner-mac-light` (its own port block and npm cache, as
    19ah-6), for typecheck, build and node harnesses that never open a GPU page, so it can
    run beside the GPU lane. Waits for private: while public the hook must refuse pull
    requests' jobs. After launch.
  - **50h-5** *Mac results say which Mac.* The timing bars were set on the Air; a faster
    Mac can pass a frame-rate floor the Air fails, and looks paced by the machine (53-3's
    oil before its fix) move. Every Mac shard's and maclock run's report names the machine
    class, the first GPU jobs on the new Mac re-shoot the baselines stage H's day-one
    protocol names (§53), and a bar that differs by Mac is written per Mac, by the owner's
    answer (a bar is the owner's call).
    First lines that differ by Mac, from 19ak-43 (main 8e04983, the first deploy on both Macs):
    `thick`'s species carry share (0.90 on the MBP, 0.60 on the Air: the M5's colour carry is
    1.0 ms, so a fixed cost is a larger share) and `jitter --control` at 120 Hz (also red on
    GitHub's Mac). Both wait on the owner's card for a per-Mac bar.
    **Per-Mac bars shipped (50h-5 PR, the owner's card 2026-12-08 7:56 AM PST):**
    `scripts/macbars.mjs` reads the chip (M4 the Air, M5 Max the MacBook Pro, a virtual Mac
    GitHub's) and holds a check to that Mac's row; a Mac without one gets the bars as set, so
    the Air's and GitHub's are unchanged (`npm run macbars`, logic shard). The MacBook Pro's
    rows, from its own runs (2026-12-08): `thick`'s species share under 0.95 (read 0.84 to
    0.88 in seven runs; main failed 4 of 4 at 0.75), and `jitter --control` plants three
    refreshes, finds a miss from 12.5 to 41.6 ms and sets the recorder's one-refresh wobble
    (8.3 to 10.0 ms, up to 300 a minute) aside, counted and printed (main's control failed 5
    of 5 there; the row's first cut passed 4 of 5, the fifth a plant read with a wobble beside
    it at 34.5 ms, which is what the 41.6 ms ceiling is for). Still open in 50h-5: every Mac shard's and maclock run's report naming
    its machine (both checks now print theirs), and the baselines re-shot on the MacBook Pro.
    GitHub's Mac is still red on `jitter --control` (its own cause, not this row).
  - **50h-6** *Antigravity stays on the Air for now.* Its limit is its weekly allowance,
    not the machine, so a second lane in a separate worktree would not build more. Revisit
    if the Air is held for days.
- ~~**50i**~~ **Shipped (#997); 50i-1 to 50i-4 below stay open.** *A nightly parity run: main against a branch, numbers only* (the owner,
  2026-11-27: "Let's get all of these going"; taken off the parked list below). ~~Shipped:
  `npm run sameapp` sweeps every look and the bug bash's desk and phone (QA-33) on both
  sides with one ruler (this tree's `bugbash.mjs` pointed at each side's build), and
  compares what the sweep reads as numbers: frame rate, the plate's brightness, colour,
  flatness, detail, cast and motion, each control's settings moved, page changed and plate
  moved, and the findings. Claude set the tolerances (the floors and their reasons are in
  the script's head), and each run sweeps four control looks twice on the base first and
  raises a floor to twice the same tree's spread on a noisy night; a look counts as changed
  only when both of its moments moved the same way, a control only across a 3×-to-1× gap
  of its drift. Nightly on the owner's Mac at 11:30 PM from its own clone
  (`npm run sameapp -- install-agent`, `scripts/sameapp-nightly.sh`): last night's main
  against tonight's, every look every night and a quarter of the desk and phone (all of
  it every four nights), each piece one `maclock.mjs run` so a deploy waits at most one
  piece; skipped on battery; off switch `rm ~/cg-scratch/sameapp/LIVE`. Never films, never a
  gate; the report is `~/cg-scratch/sameapp/latest.md`. `npm run sameapp -- --selftest` (logic
  shard) holds the comparison.~~
  - **50i-2** *Tighten the floors from the first week* (S, Claude). The floors are reasoned,
    not measured: no same-tree spread from the Mac existed when they were set. After seven
    nights, read the `tolerances.spread` of each `parity.json` and set each floor to about
    twice the week's largest, in a Claude PR with the numbers.
  - **50i-3** *Open branches too* (S, Claude). The nightly compares the day's merges; a
    branch is compared by hand (`npm run sameapp -- --head <branch>`). An open PR labelled
    `parity` could be swept the same night once the run's length on the Air is known.
  - **50i-4** *The report where the owner reads it* (S). `latest.md` lives on the Mac; copy
    it to the NAS's ChromaGlass folder, or let the foreman post its high and medium lines.

- **50j** *One fix job per failure, not per red PR* (the owner, 2026-11-27; S, foreman). The
  foreman briefed one fix job per red Antigravity PR, up to twice. When main broke a check
  every open PR went red on the same line and each got a job, so several runs chased one
  cause in several clones; and a fix that did not work was briefed again from the same log,
  which never once worked.
  - **50j-1** *The foreman groups failures by fingerprint* (shipped 2026-11-27, the foreman on
    the owner's Mac, not in this repo). A red PR's failing logs become fingerprints (each
    failure line with its times, shas, temp paths and numbers taken out, hashed). A
    fingerprint holds one job: another open PR with it waits, labelled with the PR whose job
    has it, for a day at most; the same fingerprint after a pushed fix escalates to a Claude
    thread instead of a second brief; a PR that inherits a failure an earlier PR had is told
    to merge main first. The foreman's `node --test` suite covers it (46 tests). The first
    live pass found GitHub's echo of a step's script (`fail-on-cache-miss: false`, an `echo
    "... failed"`) fingerprinted as failures, which would have made every red Mac app job one
    failure; the stub skips those lines now, and 50j-2 must too.
  - **50j-2** *`scripts/fingerprints.mjs` on main* (S, Antigravity; **shipped** 2026-11-27,
    `npm run fingerprints`). The foreman runs a stub
    until main has this file, then runs main's copy (read hourly) and falls back to the stub
    if it is missing or prints the wrong shape. The interface it must keep:
    `failureShape(line)` returns the line with everything that changes between runs taken
    out, or `null` when the line is not a failure (step-script echo, inputs, comments and
    the generic `Process completed with exit code` lines are not failures);
    `fingerprint(shape)` returns 12 hex characters of its sha1; `groupFailures(log, { check })`
    returns `[{ fp, shape, check, count, sample }]`; the CLI is
    `node scripts/fingerprints.mjs [--json] [file ...]`, reading stdin when given no file,
    `--json` printing the `groupFailures` array, plus `--run <id>` (pulls every failed
    job's log for a run and groups by check script, stripped line, named look/liquid, and
    job) and `--since <sha>` (first main commit whose deploy each group went red on). Its
    check in `logic` **shipped** 2026-11-29: `npm run fingerprints -- --selftest`, fed
    `gh run view --log-failed` lines, one group from two runs of one failure, two from two
    failures, none from a quarantined check, the shape asserted word for word and one pair of
    lines per normaliser, each with a control (the raw lines differ; the quarantined log
    without its notes is one group); each normaliser, both quarantine filters and a constant
    `failureShape` taken out in turn turns a line red. Open: the foreman's wiring to main's copy (on the owner's Mac).
- **50k** *The foreman checks `Measured:` receipts before it merges* (shipped 2026-11-27, the
  foreman on the owner's Mac). A green Antigravity PR used to merge on CI alone, which checks
  that the `Measured:` section is well formed (`scripts/measured.mjs`), not that the command
  prints the quoted line on that head. The foreman now runs each quoted command itself, on
  the PR's exact head in its own clone, and merges only when every quote matches (words and
  verdicts exact, counts exact, other numbers within 10%). Only logic and sound shard checks
  run; an env prefix, node flags, shell, the build and the whole suite are skipped, never run.
  A mismatch escalates `RECEIPT #n head sha`; a push starts it over. Proved on #990: lint and
  sizes matched, `npm run rig` skipped as not a check, about a minute. Off on its own with
  `FOREMAN_RECEIPTS=0` in the foreman's launchd environment.

The last three from the parked list, taken up the same day (the owner, 2026-11-27 14:45Z:
"Let's get all of these going. You can leave the MacBook Pro one until I get that
computer"). They came from the write-up of an agent-built service port (mismatches grouped
by shape, human corrections written down as tests); here they serve the agents' speed, not
more gates: a check that can no longer fail is worse than none, because it reads as safety.

- **50l** *A weekly mutation run: proof the checks can still fail* (S, Claude; **shipped**,
  `npm run mutate`). `scripts/mutants.json` holds faults this repository has really had,
  each the one line a merged fix changed, written back the old way in today's code;
  `scripts/mutate.mjs` puts each back alone in a worktree of its own, runs the checks that
  read its file (as `npm run quick` selects them), re-runs a red one on the clean tree so a
  check already red is no catch, and reports CAUGHT (by which), MISSED, NO CHECK, STALE (the
  code moved: rewrite the fault) or BROKEN (it only broke the typecheck). Weekly on the
  owner's Mac, Sundays 03:30, through the film queue (`scripts/mutate-weekly.sh`, installed
  by `scripts/mutate-install.sh`; report `~/cg-scratch/mutate/latest.md`, off switch `rm ~/cg-scratch/mutate/LIVE`, skipped on battery); never a gate.
  Its own test, `--self`, is a check in `logic`. Open: **50l-1** every MISSED or NO CHECK
  line of the first run becomes a check (Claude), one PR per area; **50l-2** a fault per
  area the list does not yet reach (the desks, the phone, the server) as their fixes land;
  **50l-3** the app's checks (`--app`) in the weekly run once a run's length is known.
- **50m** *The scorecard as a script* (S, Antigravity under brief `50k`; **shipped** 2026-11-27,
  `npm run scorecard -- --since <date>`). `scripts/scorecard.mjs` reads git and the GitHub
  API only, and prints per day (Pacific time, at most five lines a day, plus `--json`)
  merged PRs by side (`antigravity/` or `claude/`), escapes (revert commits on `main`, or
  merged PRs whose title or body says they fix something an earlier merged PR broke, naming
  that PR), and the gap in hours between green `"Build and deploy"` jobs of `deploy.yml`,
  printing no names, emails or account figures. Open: **50m-1** weekly run beside the
  mutation report writing `scorecard.md` if still wanted.
- **50q** *A second reviewer from another model* (S, Claude; parked, built once). #202
  (branch `claude/project-thread-wij041`, closed unmerged 2026-09-27; found by the
  closed-PR sweep of 2026-11-29) added `.claude/agents/gemini-reviewer.md` and
  `npm run gemini-review`: the diff, its commit messages and `CLAUDE.md` sent to Gemini's
  API, and every finding checked against the code before it is reported. Parked because it
  is a paid API and the owner's rule is no cloud costs; Antigravity already runs a Gemini
  model on the owner's Mac, so the same agent through Antigravity's queue would cost
  nothing. *Measure:* on the last ten PRs that a red check or the owner sent back, what it
  finds that `prepush-reviewer` did not.
- **50p** *No PR rots* (rule, the foreman and a weekly task, Claude; open). The owner does
  not want finished work left unused. A sweep of every unmerged PR on 2026-11-29 found 34
  open, 19 of them worth landing, some three weeks old. Why they stood: the foreman (on the
  owner's Mac, `~/cg-scratch/foreman`) stopped on a PR idle 3 days, red and opened over 7
  days ago, failed twice, or blocked by a receipt mismatch (50k), and only listed it;
  Antigravity's credits ran out on 2026-11-28 with its PRs part-way; Claude threads end at
  their context budget, or on a bar card, with the PR still a draft; and every merge
  re-conflicts the others on `PLAN.md`. In place the same day: the foreman labels each such
  PR, and any other PR idle 5 days, `owed-claude`, and lists it in
  `~/cg-scratch/foreman/OWED.md`; a weekly salvage task sorts every labelled PR the way
  `docs/handoff.md` ("When a PR stops moving") says: land it, close it citing what replaced
  it, or write its plan item naming the branch and then close it. The sweep itself was
  sorted that way, and the PRs too big to land now became plan items (13.2-1, 19ak-24c,
  19ak-3 (b), 36a-2, 33i). A second sweep the same day read the last thousand *closed*
  PRs: 107 closed unmerged, about 70 landed under another number, and the rest were closed
  with nothing in their place. Each of those now lands or is a plan item naming its branch
  (30a-3, 38h-13, 18a-13f, 23.17k, 19m-3, 50q; #888 stays closed for the reason in 46s; #898
  and #874 were answered on main another way, in `src/gpu/prepare.ts`'s comments). Why
  they were lost: a re-carry opened a new PR and left the old one open, to be closed later
  by hand, and when the new one stalled the old one was closed as stale with the work in
  neither; Antigravity's PRs passed between it, the foreman and several Claude threads
  with no one holding them; and a draft left idle had nowhere to go but closed. Three rules
  since (the ship skill, `docs/handoff.md` "When a PR stops moving", the foreman, and the
  Monday salvage task): **a re-carry** pushes onto the old PR's branch when it can, and
  otherwise closes the old PR in the same step that opens the new one, naming it, so there
  is one PR for the work at any time; **Antigravity's PRs** are landed by Antigravity, or
  handed whole to one Claude thread named in the PR, never shared; **a draft idle a week**
  goes back to its plan item, the item naming the branch and what is left, and the PR is
  closed citing that item, so closing never loses the work. **Open:** the `PLAN.md` hot spot. Each PR's edits to its rows in
  `PLAN.md` make every other open PR conflict there on the next merge; how to take those
  edits out of the one shared file is not yet chosen, and whatever is chosen is measured
  as the conflicts one merge leaves on the open PRs, before and after.
