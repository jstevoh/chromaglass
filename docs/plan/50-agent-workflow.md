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
  - **50c-7d onward. The rest of `renderFrame` by stage, one a PR** (closed 2026-12-14: 50c-7d-4 to
    50c-7d-11 shipped, every stage in `src/engine/frame/`; the road goes on as 13-native-6b, one
    engine with two hosts, on the Mac). The sound's cords and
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
- **50c-2i** (S, bug) `npm run dyeprobe -- --worker` on the Air: "the engine never beat steadily (waited 45 s,
  longest gap 1.3 s)", then no film.mp4 for its film step, while framecost's worker pages
  (the same `untilRunning`) started inside the 45 s the same night: a 1.3 s gap in `--mode=live`
  kept it from reading steady. Either the live mode stalls the worker or the gap bar is too tight there.

- **50c-2k** (S, open): `jitter`'s `LOOK_HOOKS` wrap `getCurrentTexture` and `GPUQueue.submit` on the page, so under `--worker` they see nothing. This PR refuses `--capture submit` there and leaves the presents and GPU-done columns as a dash with a problem that says why; the real fix puts the hooks in the worker.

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

- **50c-2l** (S, open): `scripts/tvloops.mjs` is 40.1 KB, just past the 40 KB warn line of `npm run sizes`; its judge half can move to a module beside it. It was filed in the worker-films entry under 50c-2j, an id the framecost item already had, so the plan never gave it a row.

- **50d** *The plate on its own thread* (rank 4, L, after 50c; Claude designs, the owner OKs
  the message shape since it is an export between domains). Once the engine is a module, it
  runs in a worker on an `OffscreenCanvas`, so React, the desk, the remote and the page's
  garbage can no longer take a frame. Chrome and Electron run WebGPU in workers; Safari's
  support must be measured first, so the main-thread path stays as the fallback. The one
  change most likely to remove the jitter nobody has placed.
  - **50d-2. Found (52-12): the move waits on 50c-3 to 50c-7.** The frame is still one effect
    in a 358 KB component (19ai-10) and 50c stopped after its second move (11-27); 50c-3, the
    guards, has no open PR. The worker is the last move, not the next one.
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
    - **50d-5b. The props become the engine's messages.** **Shipped** (2026-12-12, #1525): the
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
      - **50d-5b-4** *(S)*: the pointer's lent tool (Spin under a held key) still writes
        `activeToolRef` itself; it becomes a `desk` patch when the pointer goes behind the
        host (50d-5c). **Shipped** (2026-12-14, "Worker pointer and ear tidy-ups"): the
        pointer's refs carry `desk`, the inbox's door (`mount.ts` hands it
        `inbox.take({ type: 'desk', … })`), and the page's sink lends through it, as a worker's
        page already posted the same patch; nothing writes `activeToolRef` past the inbox.
    - **50d-5b-6** (S) `scripts/enginehelper.mjs` builds three `open` literals without counts and leans
      on the `openApp` fallback to zeros; give them the page's counts once #1728 (which touches that
      file) has merged.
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
      - **50d-5c-1** *(S, with 5d)*: the lends shrink as 5d moves each helper beside its stage
        (**41 → 14 with 5d, 2026-12-13**; what is left is the props' boxes and the setters);
        `setGpuFailure`, `setGlLost`, `setGlEpoch` and `setStaged` become `status` messages the
        page's host turns back into React state (5e), so a worker needs no setter.
      - **50d-5c-2** *(S, with 5e)*: the render API (`renderApiRef`, begin/step/end of a song
        render) is still written into a box the handle reads; in a worker its calls are `render`
        messages and its answers come back by id.
    - **50d-5d. The component's helpers move beside the stages.** **Shipped** (2026-12-13, #1536): the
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
      - **50d-5d-1** *(M)*: the handle's acts move beside the stages. **Shipped** (2026-12-13, #1540):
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
          host lends only `emit` and the film. **Shipped** (2026-12-13, #1547): `inbox.ts` owns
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
            own-frame count). **Shipped** (2026-12-13, with 5e): the ear asked at the top is
            the host's (`EngineHost.hear`): the page's host lends `liveHeard` as before, so
            the page's frame is unchanged; a host without one (the worker) leaves it out and
            the frame reads `inbox.heard()`, the last `ear` that arrived, kept apart from the
            frame's own box so a render's song does not hide it. The mount's lends 12 → 11.
            `npm run enginestate` gains the line (the newest ear while a render holds the
            frame's box, none after no ear).
    - **50d-5e** *(M)*: the worker entry (`open` with a transferred `OffscreenCanvas`, `ready`,
      `shot`, the handle's questions asked by id, film and pictures as transferred bitmaps,
      the ear on its own port) behind `?engine=worker`; `npm run offthread`'s lateness taken
      on the real app, page against worker, and the governor's rung held over a show. **Shipped as a first cut** (2026-12-13, #1548): behind `?engine=worker` (the wall's plate only,
      where `transferControlToOffscreen` exists) the component hands its canvas to a module
      worker and the whole engine runs there. `src/engine/worker.ts` is the door: it imports
      nothing of the engine until the page's globals are in place (`workerGlobals.ts`: about
      forty of the 372 modules read `window.location`, the window's size, `localStorage`,
      `matchMedia` or `document`, some as they load), then loads `workerHost.ts` by a dynamic
      import (`worker.format: 'es'` in vite.config.ts). The worker runs on the page's clock
      (its `performance.now()` and animation-frame stamps moved by the two origins'
      difference), so no time in a message is converted. `workerHost.ts` `runEngine` makes the
      state, inbox, plate and acts as the component does, fits the layers (the component's
      `layerCount` effect, now `engine/layers.ts` `fitLayers`, which the page calls too) and
      mounts on the transferred canvas; `settings`, `desk`, `ear` and the presses go to the
      inbox, the handle's acts as `command`s (every op of `messages.ts`'s `Command`), its
      questions as `ask`s by id, the fader's ride as `settings` with `source: 'ride'`, the
      room's and film's readings and the tempo as `scene` and `tempo`, the setters the mount
      was lent and the closeup's aim and pinch back on the host's own lane
      (`workerLane.ts`). The page's half, `components/plateWorker.ts`, posts
      `usePlateInbox`'s messages (the ear as the wire's copy), answers the handle at once from
      the last reads (kick count, closeup centre, drawn box pushed ten times a second; a
      dissolve's plan from a copy of the rack clock), and keeps the worker told of the
      window's size, the canvas's box, the tab's visibility and the licence. Found on the
      way: pushing the `?debug` report through JSON four times a second (it holds the
      solvers' typed arrays) kept the worker busy from push to push, and a worker never idle
      is never given an animation frame, so the plate drew once and stopped; the report is
      now asked for when the page's `chromaglassDebug()` is called and copied as the
      structured clone takes it. `npm run engineworker` (the Mac's `show` shard): control on
      the page, then the worker, read in the worker's own global: it starts and takes the
      canvas, draws, the page's report is the worker's, a setting, a desk change, an act and
      a press reach it (the press at the control's cell), no error; 9/9 on software WebGPU,
      where a frame takes half a minute. Left, each its own item:
      - **50d-5e-1** *(M)*: the pointer on the page sending `hands` (`HandSample`s mapped with
        the last `shot`), in place of the canvas's events replayed in the worker (`dom`).
        **Shipped** (2026-12-13, #1566): the pointer is two halves, and the page's own plate runs both
        joined by a call, so there is one copy of every hand. `pointer.ts`
        `attachPagePointer(canvas, view, sink, boxes)` is the page's: the events, the chord
        count, the closeup's Alt-drag and two-finger camera (the page's `onAim` and
        `onPinchZoom`, no round trip), the cover glass's pinch and the five-finger grab, each
        hand placed through a `PointerView` and told through a `PointerSink`. `hands.ts`
        `makeHands(refs)` is the engine's: it takes `HandSample`s (plate uv, unrounded, each
        with its event time) and writes the boxes the step reads as the handlers did, in the
        same order; the Spin tool's hands are stamped with the sample's own time on the show
        clock, so samples a worker takes together after a frame are not a hand that stood
        still and jumped. Reserved ids: `MOUSE_HAND`, `GRAB_HAND`, `ALL_HANDS` (cancelled: the
        pointer's let-go). In the worker the host's `attachPointer` is `makeHands` only; it
        pushes the `shot` on its own animation frame when it moved, and the drawing buffer's
        size and letterbox (`drawn`) on the host's lane; a chord's lent tool goes as a `desk`
        change, the grab's tip as the `tilt` command, the cover glass as the lane's `cover`.
        The `dom` replay and the `pinch` reply are gone. Found on the way: in the first cut a
        phone's fingers in the worker never reached the chord count (its door listens on the
        page's window, and the replayed events were dispatched on the worker's canvas), so two
        fingers were two hands of the tool, not Finger. `npm run engineworker` gains a finger
        line, the press moved off the canvas's middle, a wall-point line and a turn line (the
        page maps with the worker's turn); `npm run nativefingers` 84/84, `turntable`,
        `edgepour` 9/9 unchanged on the page.
        - **50d-5e-1c** *(S)*: the pointer's view in a worker reads the props' settings with the
          ride laid over them, not the engine's `settingsRef` (which the patch bay's cords also
          fold into): a cord riding `dishSpread` or the closeup's amount places a hand by the
          unridden value until the shot carries those two (or the pointer reads them from it).
        - **50d-5e-1d** *(S)*: `npm run engineworker`'s press is made with the closeup at rest
          (zoom 1, centred), which is also the page's shot before one arrives: a press with the
          closeup in (a `macroZoom` look, or Alt-aimed off centre) would prove the shot's camera
          as line 11 proves its turn. **Shipped** (2026-12-14, "Worker pointer and ear
          tidy-ups"): line 12, zoomed 3x on an aim off the middle with the dish at line 11's
          turn; the held cell is the one the engine's reported shot puts under the pixel
          (`cellUnder`, the pointer's arithmetic written out, the shot the same either side of
          the press) and the camera at rest would put it over four cells away; page and
          worker both.
      - **50d-5e-2** *(M)*: the film, the poured video, `injectImage` and the mark as
        transferred bitmaps (`picture` messages); today the worker's handle warns once and
        does nothing (no `<video>` in a worker). **Shipped** (2026-12-14): the videos play on
        the page as they did (the film in the component's own `pageFilm` video, the pour in the
        desk's, kept in the page's `videoPourRef` so `__cgVideo` says what it said), and each
        page frame, and before each frame ask, a frame a video has presented since the last one
        sent (`totalVideoFrames`, so a 30 fps film on a 60 Hz page goes once a frame of it, one
        bitmap being made at a time) crosses as a transferred `ImageBitmap`
        (`components/plateWorkerPictures.ts`). The worker puts each where the frame reads its
        picture (`engine/workerPictures.ts`): the film's frame in `filmRef.frame`, copied up once
        by the draw while `fresh` (`frame/draw.ts`; `gpu/plateUniforms.ts` sizes the cover-fit
        from it); the pour's in `pourFrameRef`, poured every frame as the page pours its video's
        current frame every frame (the dye goes by the frame's time), named by its video
        (`pourVideoFrame`'s new `source`, or every bitmap would be a new video and no motion
        would be differenced); a still drawn and read back as the `ImageData` `injectImage`
        takes; the mark to `loadMark`. A film's or a pour's bitmap is closed when the next takes
        its place; the film's is copied up once into each plate, so a device rebuilt shows a
        paused film again. `npm run engineworker` 17/17 on cloud software WebGPU: the pour (2
        pours from 6 frames, let go), the film (frames at the video's 320×180, copied up, off),
        a still half at alpha 13–252 (size, alpha and opaque colour to the byte, colour × alpha
        within 0.98 of a level: the worker reads it back through a 2D canvas, premultiplied),
        the mark 128×32 aspect 4. `npm run videolamp` 17/17 gains a line: the view holding the
        film as a sent frame and no video draws the zoomed-out frame to the byte (0 bytes
        differ; neither, the control, 49,142). The checks reach the handle through a new hook,
        `window.chromaglassWall` (`lib/checkHooks.ts`).
        - **50d-5e-2b** *(S, the owner's word)*: the film's kind and the pour's frames as engine
          messages. Today both are on the worker host's lane (`film`, `pour`, `workerLane.ts`):
          the set's `PictureMsg` names a film's frame, a still and a mark, and has no word for a
          film going on or off or for the poured video's frames, which the Mac helper will need
          as well (13-native-6b-3). Proposed: `use: 'pour'` beside `film` with a `source`, and a
          `command` `{ op: 'film'; kind }`; adding either changes the set the owner OK'd.
          - 2026-12-22, #1875: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
          - 2026-12-22, #2006: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
          - 2026-12-22, #2097: the film's kind (`film`) and the poured video's frames (`pour`) are now the only   stand-ins left on the worker's lane waiting on a word of the set.
      - **50d-5e-3** *(S)*: the projector's and the checks' frame ask
        (`window.__chromaglassFrame`) answered by the worker; the song render's API (50d-5c-2)
        as `render` messages; `governor()` and `render()` answer null in a worker. **Shipped**
        (2026-12-14), the frame ask: the page's worker plate puts `__chromaglassFrame` on the
        window as the page's own host does (`plateHost.ts`), sends the videos' new frames and
        then the ask as the lane's `draw` with the refresh's time (the worker is on the page's
        clock, `workerGlobals.ts`), and the worker's host hands it to the run's `askFrame`.
        `npm run engineworker`'s line: with the engine's own animation frames held, the plate
        drew at most the frame in flight in a span and drew on four asks a second (cloud: 1
        held, 120 asked in 30 s against 0.8 drawn free), the control proving the method on the
        page.
        - **50d-5e-3b** *(S, after 50d-5c-2)*: a song render (`render()`, `render` messages and
          the `renderBegun`/`renderFrame` answers) and `governor()` in a worker: the governor is
          an object the desk reads live (`QualityGovernor`), so the page needs its readings
          pushed or asked, not the object.
      - **50d-5e-4** *(S)*: the pad's wall point (`wallToPlate`) asked of the worker; today the
        point itself, as before the canvas is up. **Shipped** (2026-12-13, with 5e-1): not asked
        across at all. The page's pointer answers it at once with the same map the page's own
        plate uses (`PagePointer.wallPoint`), from the last `shot` and the drawing buffer's
        shape (`drawn`), as `messages.ts`'s `ShotMsg` planned; `drawnRect` the same way, so the
        pushed `reads` no longer carry it. `npm run engineworker`'s wall line: the control's
        point, not the point itself.
      - **50d-5e-5** *(S)*: `pinBack`'s answer (the worker's own, by id; the page says yes at
        once) and `matchMedia`'s changes (the screen's range answered once, at open).
      - **50d-5e-6** *(S)*: the ear on its own port (a `MessageChannel` from the ear's own
        thread), so its readings skip the page's queue. **Shipped** (2026-12-14, "Worker
        pointer and ear tidy-ups"): found on the way that a worker's plate heard the ear only
        as the page's `ear` messages, sent when the ear published for the desks, ten a second,
        so most kicks (a hit flagged on one ear tick of six) never reached it. The page makes a
        channel per worker (`plateWorker.ts`), lends one end to the ear's AudioWorklet
        (`useAudioAnalyzer`'s `earPorts`, `EarWorklet.lend`; asked again when the ear restarts)
        and sends the other on the lane (`earPort`); the worklet posts each reading to both;
        the worker runs the page's own `EarWorkletReadings` on it (`engine/workerEar.ts`) and
        the host's `hear` lays that reading over the page's last bands while the port hears.
        A room's readings (a microphone that hears the hand) stay the page's, which takes the
        operator's clicks out. `npm run engineworker` line 18 counts the kicks each way;
        `npm run onsettime` 15/15 before and after (the stamping is unchanged).
        - **50d-5e-6b** *(S)*: the bands (volume, bass, mid, treble) are still the page's
          analyser's, reaching a worker ten times a second: send the page's `ear` on every ear
          tick (`onReading`) in worker mode, or compute the levels in the worklet beside the
          onsets.
        - **50d-5e-6c** *(S)*: a room's readings on the port: send the hand's marks
          (`handSounds`) to the worker so its reader can take the operator's clicks out, and
          the microphone case skips the page too.
        - **50d-5e-6d** *(S, the Mac/phone)*: the worklet now posts each reading twice while a
          worker holds the port; measure the second post's cost on the audio thread on a phone
          and the Mac (`onsettime`'s hop cost counts the arithmetic only).
      - **50d-5e-7** *(S, the Mac)*: `npm run engineworker`'s lateness line on Metal, and the
        governor's rung held over a show in the worker.
    - **50d-5e-8** (M, open): the frame's other copies on the worker's road. The pad's picture, the
      Live Show's staging canvases, a TV's feed and NDI Out are fed from the frame task by
      `tapFrameCopies` (`src/lib/frameTaps.ts`), each from a page module's own state, as the take was;
      `frameCopiesWanted()` (which also finishes an HDR screen's frame in standard range while a copy
      is wanted, 52-3) and the draw gate's `holdEveryRefresh` are set on the page too. With the engine
      in the worker, the worker's copies of those modules never hear the page, so each likely feeds
      nothing there. Read from the code, not measured: measure each with `?engine=worker`, and carry
      the ones that are broken the way `carryTakeFrames` carries the take (50c-2m). Before 50d-5f.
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
  - 2026-12-17, #1647: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #1698: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #1772: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #1792: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #1822: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #1937: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #2006: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
  - 2026-12-17, #2097: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no   existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
- **50e** *The display shader cut into passes, compiled for what a look uses* (rank 5, M,
  Antigravity, a pure move first as 19ai-6 was).
  - **50e-5** *(found in 50e-4)*: Metal's own compiler cache answers a display it has built before in 14–27 ms, across app launches, keyed on the Metal source, so on a Mac the 1 s lean compile is paid at a look's first opening after an install or an update, then never. A show Mac can pay it all before the show: after an update, build every launch look's lean display (and the whole one) behind the first idle minute, one pipeline at a time, so every opening on show night is cached. Check: the opening time of a look the warm-up built, against one it did not, on the Air (`npm run openingtime`). Far cheaper than the split for the Mac; the split still matters for a browser's first visit and the phone.
    - 2026-12-18, #1719: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #1772: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #1792: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #1822: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #1937: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #2006: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
    - 2026-12-18, #2097: openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two   lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
  - **50e-7** *(the split, planned from 50e-4)*: the display into two passes at the plate's fields: a first that decodes the fluid, heights, normals and bubbles into textures, a second that lights, colours and grades from them. Dawn builds async pipelines on worker threads, so two halves can compile side by side; the gain is unmeasured. First a timing line in `wgsl -- --time` that compiles the two halves of Classic's lean text at once against the one (Air and MacBook Pro), and the split only if the pair's wall time is under 0.6 of the one; the pass's extra texture reads are then timed on the plate (`npm run framecost`).
    - 2026-12-17, #1653: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #1698: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #1772: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #1792: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #1822: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #1937: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #2006: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
    - 2026-12-17, #2097: The plan row's "Dawn builds async pipelines on worker threads" does not hold on the   cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
  - **50e-7a** (S, open, Mac): the pair-over-one ratio on the Air and the MacBook Pro
    (`docs/plan/needs/50e-7a-pair-compile-mac.md`). Under 1.2 there, write the halves and time them;
    near 2, close 50e-7 as "no parallel compile" unless a half compiles in under half the time.
    - 2026-12-17, #1668: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-17, #1698: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #1719: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #1772: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #1772: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #1792: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #1792: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #1822: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #1822: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #1937: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #1937: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #2006: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #2006: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.
    - 2026-12-17, #2097: This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed   no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next   `wgsl -- --time` there.
    - 2026-12-18, #2097: Air: the pair over one 1.13, so two display builds run side by side; halves   predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The   MacBook Pro's row is still owed.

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
  - **50h-2** *A maclock lane per Mac.* (partly shipped) `scripts/maclock.mjs` already locks per machine
    (`~/cg-scratch/film.lock`), so each Mac runs one GPU job at a time on its own. The plan
    runs give every Mac-needing thread a Mac (the new Mac by default for picture and timing
    work, since it is the show rig; the Air for its own readings, the foreman and
    Antigravity) and start at most one GPU thread per Mac.
    **`status --json` machine naming shipped:** `filmLockStatus()` and `status --json` now
    include `mac` (`{ id, label, brand, model }` from `scripts/macbars.mjs`'s `whichMac()`,
    with a standalone `sysctl`/`CG_MAC` fallback when copied alone to `~/cg-scratch/bin/maclock.mjs`),
    and `status` prints `mac: <label> [<id>]`.
    - **50h-2b** *(S, Claude; outside this repo in `workflow/feeder/planpick.mjs`, `~/cg-scratch/feeder/feedpump.mjs`, and `mac-lanes.json`)*
      Open: add the `mac:` brief header that the picker and the pump read, start at most one
      GPU thread per Mac from `mac-lanes.json`, copy `scripts/maclock.mjs` to `~/cg-scratch/bin/maclock.mjs`
      (and `~/.chromaglass-runner/hold/` via `scripts/runnerhold.mjs --install`), and add a
      `--selftest` check in `scripts/maclock.mjs` asserting `status --json` names the machine.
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
  - 2026-12-24, #2097: group F, the Mac runner's lane items, out of the set until the shows are played:   50h, 50h-1, 50h-2b, 50h-3, 50h-4, 50h-5 and 50h-6. 50h-10 (a show's Mac job goes first)   stays in tier S by its own id.

- **50h-10** (S, open): maclock is first in, first out with no priority, and film jobs left waiting by
  ended sessions hold their place, so a soak or a short reading waits hours behind them (eleven jobs
  tonight). Let a job name a priority, and drop a waiter whose parent process is gone.
  - 2026-12-24, #2122: a six-minute reading with the owner waiting at the laptop sat eighteenth in the maclock   queue. A `--front` option is wanted. Do not rename or delete another job's ticket to jump the queue:   its waiter makes it again and the head of the queue wedges.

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
  - **50j-3** *Name the merge behind a red on main* (the owner, 2026-12-16, from a paper on
    scaling teams of agents; S, Claude; **shipped** 2026-12-17, `npm run culprit -- --check
    '<name>' [--line '<FAIL text>']`). Every red-fix thread began by walking deploy logs, and
    the 12-16 brief for 19ak-64 named reds "new" that predated the day. `scripts/culprit.mjs`
    reads the check's own ✓/✗ line in its shard's log on each deploy of main (not the job's
    conclusion), walks back from the newest red to the last ✓, lists the merges between and
    ranks them by what the check reads (`checkReads`, as `npm run quick` selects); it says
    "flake" when one tree printed both, warns when the Mac changed, and then walks that Mac's
    own runs again. On splitcarry's red it named #1639 across Macs and **#1619 first on the
    MacBook Pro alone**, the cause 19ak-64's thread found by hand. Self-test in `logic`.
    The daily plan run's brief and the scorecard routine call it first. Open: **50j-3a**
    re-run attempts (a red then green on the same run's second attempt is read as its last
    attempt only), **50j-3b** (**Shipped** 2026-12-22, `docs/plan/log/2026-12/22-50j-3b-standing-reds.md`) the foreman's fix jobs call it before starting.
  - **50j-3c** (S, open): a culprit verdict on a check that sits near its bound can name an innocent
    merge, as #1721 was named here for a runner's noise. `npm run culprit` could say so when the
    check's time on the last green deploys was within a tenth of its timeout.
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
  - **50m-2** *Code still in place after 30 days, by lane* (the owner, 2026-12-16, from the
    same paper: its agents kept about three quarters of their lines after a month; S, Claude;
    **shipped** 2026-12-17, `npm run lasting`). `scripts/lasting.mjs` takes the PRs merged in
    the week that ended 30 days ago, gives each the code lines `git blame -w -M -C` gives its
    squash commit (moves and re-indents keep their first writer), counts how many main still
    gives it, and per lane prints the share kept and the cost per lasting change: (merged code
    PRs + PRs closed unmerged + fix PRs charged to the lane) / PRs that kept half and were not
    reverted. A fix is charged to the lane of the PR it repairs (scorecard's escape reading), a
    re-carry counts in the closed PR's lane; finer lanes than the branch come from a private
    `--lanes` file. First reads on main 53fe98d: 11-03..11-10 Claude 93% of 28.7k lines, 1.18
    PRs per lasting change, Antigravity 93% of 3.2k, 2.60 (seven closed attempts); 11-10..11-17
    Claude 91% of 41.5k, 1.14, Antigravity 96% of 0.9k, 2.00. Self-test in `logic`. Open:
    **50m-2a** blame at the commit and at main can give one PR more lines now than it wrote
    (`-C` finds different sources in the two trees; capped at what it wrote, 4 of 72 PRs in the
    11-10 week), **50m-2b** tokens per lasting change once a thread's cost can be joined to
    its PR.
    - 2026-12-22, #1964: already shipped by #1644 (`00a1328ea`, 2026-12-17, `npm run lasting`, already marked shipped in `PLAN.md` and `docs/plan/50-agent-workflow.md`); open sub-items `50m-2a` and `50m-2b` are separate.
    - 2026-12-22, #2006: already shipped by #1644 (`00a1328ea`, 2026-12-17, `npm run lasting`, already marked shipped in `PLAN.md` and `docs/plan/50-agent-workflow.md`); open sub-items `50m-2a` and `50m-2b` are separate.
    - 2026-12-22, #2097: already shipped by #1644 (`00a1328ea`, 2026-12-17, `npm run lasting`, already marked shipped in `PLAN.md` and `docs/plan/50-agent-workflow.md`); open sub-items `50m-2a` and `50m-2b` are separate.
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
- **50r** *Antigravity gets only what it can build, and builds past a check it would move*
  (rule, the plan feed outside this repo, Claude; open). On 2026-12-12 four feed briefs came
  back as notes with no code (#1538 52-7, #1542 55-33, #1552 53-20, #1553 53-23, all landed as
  plan notes 2026-12-13, and two more the same night, 52-13f and 52-8). Their reasons, read
  from the notes: §53's table rows keep their Mac hours and size in columns the feed never
  read (53-20 needs an Air hour, 53-23 three and is size L); `AGENTS.md` lets Antigravity build
  physics only from a brief whose check exists, and 53-20 named none; 55-33's pass mark moves
  what `npm run desklayout` and `npm run phone` pin (the default tab, the phone's sliders),
  and Antigravity read "never change a check" as "stop"; and a check waiting forty minutes
  behind the Mac's deploy queue was written up as a blocker. Changed 2026-12-13 on the Air
  (`~/cg-scratch/feeder/feedwrite.mjs` rule 6, its tests 10 of 10, and the feed's
  `COMMON.txt`): the feed skips a §53 row with Air hours above 0 (Mac) or sized L or P (a
  project to cut first), a physics item naming no `npm run` check that `package.json` has, an
  item that would move a check ("bars are red", "a line for", "check owed"), an item tagged
  for Claude anywhere in its tag, the Mac app's own UI, and AG's other note wordings ("no
  code changed", "check ownership"); `COMMON.txt` says a check the item moves on purpose is
  built past and named under `Left:` as "check move owed", a blockers note is six lines of
  reasons at most, and a deploy wait past 15 minutes is pushed past, not written up. On
  main's plan that night the feed's open picks fell from 20 to 1 (14ab-11). **Open:** the
  feed is nearly empty for Antigravity because most launch items name no check yet; the
  physics items skipped for want of one (37x-12b, 38w-12, 47z-3, 52-2c, 52-4a, 52-9, 52-10,
  52-13j, 52-13l-2, 52-13n, 53-3c) become Antigravity's once a Claude thread writes each a
  check that is red on main, which is the plan run's job now, not the feed's.
  - **50r-1** *The first three of the eleven (2026-12-13, this PR).* 38w-12 was built already
    (#1378) and never checked: `npm run solverlay` (8/8) ships it. Two have red checks in
    `checks.json` as owed lines, ready to brief: 53-3c `npm run mixpace -- --owed=acid,relax`
    and 52-2c `npm run glarelight -- --owed=classic`. **Open (50r-2):** 47z-3 (built by #1377,
    unchecked; a draft `filmwait` in the project's handoff files: a pair laid three cells apart
    with Film Hold has its film open and never merges in 8 s, even pressed by the Splodascope's
    bowed glass, while Film Hold 0 merges it in 0.25 s; whether that is the build or the setup
    is the next thread's first question), 52-10 (a draft `sensornoise`: the lab's chain reads
    the picture after the finish's tone curve, so noise laid right in light comes back bent;
    the check needs the camera's own target read as half floats before stock and finish), and
    52-4a, 52-9, 52-13j, 52-13l-2, 52-13n, each still with no check. 37x-12b was built by
    Antigravity from a hand brief the same morning (#1558, merged as WIP): its check is what
    is owed there, to say whether the build holds.
  - **50r-2a** *Three more of the eleven (2026-12-13, this PR).* Red checks in `checks.json`,
    each owed by id, the pass mark written into its item: 47z-3 `npm run filmwait --
    --owed=join` (lab28; the clock #1377 built runs as the law says, but the drained pair does
    not join: the first draft's 8 s on the look's Thickness never saw a 135 s film end), 52-10
    `npm run sensornoise -- --owed=shot` (read in light from the camera's own target, a new
    lab option `readScene`, with a made Poisson sensor as its control) and 52-4a `npm run
    domesurface -- --owed=bead,cap` (lab16). 52-9, 52-13j, 52-13l-2 and
    52-13n went in 50r-2b, beside it; 37x-12b's check is still open.
  - **50r-2b** *The rays' scene and the camera's defocus (2026-12-13, this PR).* Four more red
    on main, wired in `checks.json` as owed lines with pass marks in their items: 52-13j
    (`npm run raycontract -- --owed=specks`), 52-13n (`oil`), 52-13l-2 (`wall`), all three one
    node check of what `encodeRayFields` and the live `raysFrame` hand the Mac's tracer, read
    back through a `decodeRayFields` the build exports (a throwaway build of all three passed
    it 7 of 7 before it was taken out); and 52-9, split into 52-9a to 52-9d, whose first, the
    Classic camera's defocus by the thin lens under Physical, is `npm run thinlens --
    --owed=classic` (the lab, 40 s; the Standard camera on the law as its control). Writing
    52-13n's found a bug and not only a gap: the live fields send the oil's layer as the
    liquid's top. Still open in 50r-2: 52-9b to 52-9d (47z-3, 52-10 and 52-4a in 50r-2a).
  - **50r-3** *The camera's iris, fringe and fall-off (2026-12-14, this PR).* The feed found no
    launch item it could hand Antigravity from 09:00Z to 20:34Z on 12-14 (open 0, next none):
    50r's checks were all briefed. Three more rows red on main, in `checks.json` (lab38) as
    owed lines with pass marks in their items: 52-9c `npm run irisbokeh -- --owed=iris`, 52-9d
    `npm run classiclens -- --owed=fringe` (the lateral half) and 52-9e, new, `--owed=falloff`
    (the Classic camera's cos⁴θ under Physical). Both read in light from the camera's own
    target; each has the Standard 50 mm on its law as the control. Looked at and not written:
    52-9b (the camera knows no velocity or shutter time: a design first, written into the
    item), the rays' rows 52-13g, 52-13o and 52-13t (Metal tracer on the Mac: not
    Antigravity's), 53-19, 53-20 and 53-22 (Air hours above 0 in §53's table, or gated on a
    basis study), 47z-2c (its build waits on 53-16's drops surviving), 52-4c (the camera's
    refraction through the surface: the next one, a known answer δ = (1 − 1/n)·h·tanα over a
    laid wedge) and 52-2f (a look's resting Light, not a law).
  - **50r-4** *A compound drop's ring, and the rays' specks (2026-12-15, this PR).* Every
    Antigravity PR had landed by 08:25Z and its lane had nothing with a pass mark. The plan run
    named four: 52-13t, 52-13o, 53-2d and 47z-1d. One new red check: 47z-1d `npm run
    compounddrop -- --owed=ring,dark` (its own lab part, lab39: a drop of one oil in a ring of
    water in another, on a still plate, closes the ring at about 28 s under the look's Film Hold;
    Film Hold 0 the control). 52-13o's first step is 52-13j, whose node check (`raycontract
    --owed=specks`, 50r-2b) was written and never briefed: briefed now, the page's build alone. Not
    written, each with its reason in its item: 53-2d (`npm run substeps` is green on main again,
    median 3 against the bar's 7; its 768² question is the Air's, and step 1b's squeeze-film check
    is a new item, 53-2e), 52-13t (the tracer's lamp in Metal; its pass mark is a Mac picture).
    Hand briefs 2740 (47z-1d) and 2750 (52-13j) in the project's plan-feed-2026-12-15 folder.

- **50r-5** (S, open): red owed checks for cloud-buildable Antigravity items, second round:
  `stircount` (47z-2c) and `offline` (14h) written with one skeptic pass each; more items to
  follow as the feed runs dry.

- **50r-6b** (S, open): `pourstreaks` (38w-3) has no scripts/checks.json line, so its owed fingers
  line is never run on main (docs/plan/needs/38w-3-pourstreaks-register.md).

- **50r-6c** (S, open): stepcuts' squeeze line reads 0 dispatches for a pipeline that was renamed or
  never built as well as for one that was skipped; its control holds squeezeUpdate ≥ 1, but a renamed
  squeezeRedBlack would pass. Pin the labels against the kernel table.
  - 2026-12-20, #1841: `squeezeRedBlack` and `squeezeVelBuf` were removed from `src/gpu/wgsl/fluid/gap.ts`   and `oldPlateBuilds` in `38w-19c`, so pinning `stepcuts`'s squeeze labels against the kernel   table should record them as intentionally removed rather than present.
  - 2026-12-20, #1937: `squeezeRedBlack` and `squeezeVelBuf` were removed from `src/gpu/wgsl/fluid/gap.ts`   and `oldPlateBuilds` in `38w-19c`, so pinning `stepcuts`'s squeeze labels against the kernel   table should record them as intentionally removed rather than present.
  - 2026-12-20, #2006: `squeezeRedBlack` and `squeezeVelBuf` were removed from `src/gpu/wgsl/fluid/gap.ts`   and `oldPlateBuilds` in `38w-19c`, so pinning `stepcuts`'s squeeze labels against the kernel   table should record them as intentionally removed rather than present.
  - 2026-12-20, #2097: `squeezeRedBlack` and `squeezeVelBuf` were removed from `src/gpu/wgsl/fluid/gap.ts`   and `oldPlateBuilds` in `38w-19c`, so pinning `stepcuts`'s squeeze labels against the kernel   table should record them as intentionally removed rather than present.

- **50r-6d** (idea): only four items qualified. Every other open V3/V1/V2 row read was a Mac or
  owner's-eyes reading, already in an open PR (47z-2e/53-16e in #1680), or needs a design call first
  (a pour's `plateSigma` defaults to 0.030 and the app never passes it, so "the carrier's own tension"
  has no source to test against yet).

- **50s-2** (S, Claude, open) The running order's and the Sections table's rows in `PLAN.md`
  still hold their status prose from before 2026-12-17, which nothing updates now. After a
  month of log, cut each row to its file and a pointer to `docs/plan/log/`, so nobody reads
  the stale prose as today's state.

- **50t-1** (S, bug) `npm run needs -- batch` writes each need's `Run:` line into the script raw
  (`scripts/needs.mjs:32`). Three needs (13-native-3d, 14s-2, 16a-stacks) have a hand step as
  their Run line; 14s-2's unmatched backtick and 16a-stacks' `(16a-stacks-e)` made bash refuse
  the script at line 101, so 12 of 20 needs never ran. The batch should write only Run lines that
  are commands and list the hand steps as comments, and `bash -n` the script before printing it.
  - 2026-12-22, #1937: the three needs are worked round; the generator still writes any `Run:` line raw and   does not `bash -n` its own output. The `--mac mbp` batch still does not parse for the same   reason: 20 needs files have prose `Run:` lines (mostly `13-native-6b` and `6c`).
  - 2026-12-22, #2006: the three needs are worked round; the generator still writes any `Run:` line raw and   does not `bash -n` its own output. The `--mac mbp` batch still does not parse for the same   reason: 20 needs files have prose `Run:` lines (mostly `13-native-6b` and `6c`).
  - 2026-12-22, #2097: the three needs are worked round; the generator still writes any `Run:` line raw and   does not `bash -n` its own output. The `--mac mbp` batch still does not parse for the same   reason: 20 needs files have prose `Run:` lines (mostly `13-native-6b` and `6c`).

- **50t-2** (S, waste) Six needs share `npm run macshell` and the batch runs it six times (about 4 min each)
  for identical output. Group needs by command and run each command once, copying its log.

- **50t-3** (S, bug) The Air's whole batch is now over two hours (17 needs), and maclock's
  `--timeout 7200` killed it while its last command was still running. Ask for three hours, or
  split the batch.
