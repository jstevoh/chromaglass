# src/engine

The frame loop, on its way out of React (PLAN 50c, 19ai-10). Today the loop is one
`useEffect` in `components/LiquidVisualizer.tsx` (about 2,090 lines after the step loop's move, 50c-7b);
this folder is where it goes, a piece at a time, each piece a pure move in its own PR.

## The seam (what the engine becomes)

- **The engine owns the plate's per-frame state.** The fields' hands, the camera's shot,
  the clocks, the readbacks, the post chain, the governor's rung: everything the loop reads
  and writes between frames. React owns none of it; the component only mounts the engine on
  its canvas and unmounts it.
- **In: typed messages.** Settings, the ride, the selected liquid, the tool and layer, and
  the gestures arrive as messages the engine applies at the top of its next frame, never as
  props read mid-frame. Until 50d the "message" is a write to a `Box` the component fills
  from its props, as its refs are filled today.
- **Out: events.** What the app shows from the plate (the engine's status, the look phase,
  the frame digest the checks read) leaves as callbacks the component passes in once.
- **No React, no DOM beyond the canvas and its input.** Nothing here imports `react` or
  `components/`, so the engine can run in a worker on an `OffscreenCanvas` (50d). The input
  edge (`pointer.ts`) is the one place that reads DOM events; in a worker it stays on the
  page and posts the hands across.
- **No ceremony in the frame** (`.claude/rules/gpu.md`): a moved piece allocates nothing per
  frame that the loop did not already allocate.

## How a piece moves

A PR moves one block of the effect, and nothing else:

1. The block goes verbatim into a function here that takes the canvas (if it needs one) and
   a `refs` object, destructured at the top under the component's own names, so the body is
   the same text at a new indent. It returns what undoes it (`detach`), called where the
   effect's cleanup undid it before. An effect-local `let` the piece only reads comes in as
   a getter (`getStage: () => stage`). One a hook of the piece sets by plain assignment, off
   the frame's path, came in as a setter beside it (was `setThrowFrames(n)` for
   `throwFrames = n`, 50c-2; removed when 50c-2a moved those four fields to `faults.ts`)
   and the `let` stayed in the effect, where the rest of the loop
   read it as before. Those are the only text changes allowed, each listed in the PR,
   with two more since 50c-7d: a piece that hands several values back to the frame returns
   them in one object it makes once and refills (a fresh one a frame would be garbage the
   loop did not make), and a closure the frame made each frame that reads nothing of the
   frame's is made once per effect run beside the other pieces' makes. A
   piece that owns such state, or counts on it every frame (`x++`, `x--` in the frame),
   waits until that state has a home in the engine: a setter a frame is ceremony in the
   frame, and state the loop counts on wants one owner, not two. The GPU's state has that
   home since 50c-6a: the stage, the passes, the renderer, the timers and `cancelled` are
   fields of `gpu` (`gpuState.ts`), and a piece that reads or writes them takes `gpu` itself.
2. The component calls it at the block's old place, passing its refs as they are
   (`useRef` results are `Box`es, `types.ts`). No ref is copied, renamed or reordered.
3. Held against the checks that read `LiquidVisualizer.tsx` as text (19ai-3a): grep
   `scripts/` for every identifier the block defines; a pattern that matched the old file
   moves with the code (point the check at the new file in the same PR).
4. `npm run lint`, `npm run sizes -- --update` (the component's ceiling banked lower, no
   other file's), and the checks for what the block does (the input edge: `npm run phone`).
5. The PR body has a table of old lines to new file, and the bytes before and after.

Changing a piece is a later PR, never the same one.

## The order of moves

| Piece | From the effect | To | State |
|---|---|---|---|
| The pointer and the fingers (mouse, touches, Spin hands, closeup camera, cover pinch) | "Mouse / touch handlers" and its cleanup lines | `pointer.ts`, `coverPinch.ts` | moved (50c-1) |
| The debug report and the crash log's provider | `debugState`, `?debug`, `crashLog.provide` | `debug.ts`, `faults.ts` | moved (50c-2); its four fault hooks wrote the effect's `let`s through setters until 50c-2a moved them to `faults.ts` (`FaultState`, `makeFaultState`) |
| The GPU's self-heal, out-of-memory and upload guards | `healStage`, `outOfMemory`, `scopedFrame`, `upload` | `guards.ts` | moved (50c-3); `scopeSoon` moved with them, and the five places that armed it call `scopeNext(2)` |
| The governor's feed | `govern`, `startWith`, the ladder | `governor.ts` | moved (50c-4): `govern` and `ladderKey`; `startWith` went with 50c-6 |
| The render's stamps and the plate's clocks | `resetStamps`, `resetPlateClocks` | `clocks.ts` | moved (50c-5); the musiccords, downbeat and backplate checks read them through scripts/frameloop-source.mjs now |
| The GPU state the loop and the start share | the effect's fourteen `let`s: `renderer`, `stage`, the passes, the timers, `cancelled` | `gpuState.ts` | moved (50c-6a): one object, `gpu`, made once per effect run; the effect reads `gpu.stage` where it read `stage` |
| The device's start and the stage's build | from `startWith` and the device's prepare to the one `startWith` call | `start.ts` | moved (50c-6); writes `gpu`, so no getter or setter; `startWith` with it, the `reladderRef` line stays in the effect (it reads `gpu`) |
| The renderer's draw | `gpuRenderer.drawFrame` in `start.ts` (moved there with 50c-6): the pictures' uploads, the camera, post chain and projector passes, the painter, the bubbles' hand-off, the pad's picture and the flash probe | `frame/draw.ts` | moved (50c-7): `makeDraw(canvas, s, plate, gpu, refs)`, made once per device; the first stage of the frame, since it was already out of React |
| The solver's steps | the `for (let simStep …)` loop in `renderFrame` (1,045 lines): every hand, tool, sound and look on each step, then each layer's `step` | `frame/step.ts` | moved (50c-7b): `makeStep(refs)`, made once per effect run; the frame calls it with its fifteen values as arguments (50c-7c-1 dropped the unused `stepRate` since `simStepS` is `1 / stepRate`; 57-70 added `realDt`). Split by part (50c-7c): the loop stays in `frame/step.ts` and five of its sections are a module each beside it (`stepHands.ts`, `stepEvolve.ts`, `stepHandover.ts`, `stepMusic.ts`, `stepDish.ts`), each a pure move |
| The fold before the steps | the frame's sound reading, the faders' ride, the patch bay's fold and `magnetFor` (221 lines) | `frame/fold.ts`, `frame/magnet.ts` | moved (50c-7d): `makeFold(refs)` and `makeMagnetFor(refs)`, made once per effect run; the frame calls `foldFrame(rendering)` and takes its five values back from one reused object, and hands the steps the one `magnetFor` |
| The frame's clocks and step count | from `const now = showEpochS()` to the steps a second (233 lines): the frame's length, the beat clock's kick verdict, the song's shape, the bar, sound learn's triggers, the music's pace, the phrase and LFOs, the layers' per-frame values, the look's clock, the step count and its sixtieths | `frame/tick.ts` | moved (50c-7d-4): `makeTick(refs)`, made once per effect run; the frame calls `tickFrame(rendering, simStepS, currentAudioData, currentSettings)` and takes `now`, `realDt`, `time`, `simSteps`, `sixtieths` back from one reused object; `frameS = realDt` and `stepsThisFrame = simSteps` stay in the component (two `renderFrame` lets the governor's sample reads), set right after the call |
| The drain and the clear | the Drain press's run (palette, camera and bubbles reset, each layer's `drainStep(t)` over five sixths of a second, then every layer and the oil beads cleared) and the Clear press on the active layer (bubbles, pour map, oil beads and `bare.hold()` on layer 0) (34 lines) | `frame/drain.ts` | moved (50c-7d-5): `makeDrain(refs)`, made once per effect run beside the clocks; the frame calls `drainFrame(currentSettings, sixtieths)`, which hands nothing back |
| The grid and the governor's rung | the rung's pixel ratio and grid, each layer's `attachSolver`, what a new solver is owed (the look's ferrofluid, the BZ and Liesegang seeds, the slider's pour, the bottle's word) and the engine's status (118 lines) | `frame/grid.ts` | moved (50c-7d-6): `makeGrid(refs)`, made once per effect run beside the drain; the frame calls `gridFrame(rendering, currentSettings, stepRate, now)` and takes back `leadGpu`, which the chemistry reads |
| The chemistry | Boyle's bench on the lead plate: the reaction seeded, stepped and its product deposited as dye, the print's drift slewed on the plate's own clock (61 lines) | `frame/chem.ts` | moved (50c-7d-6b): `makeChem(refs)`, made once per effect run beside the grid; the frame calls `chemFrame(leadGpu, currentSettings, sixtieths, time)`, which hands nothing back |
| The room's and the film's readings | one verdict a frame on the room's and the film's sensor readings, the room's hands (drop, press, puff once per reading) and the Video Pour (87 lines) | `frame/room.ts` | moved (50c-7d-6b): `makeRoom(refs)`, made once per effect run beside the chemistry; the frame calls `roomFrame(currentSettings, realDt)` and takes `roomDrive`, `roomReading`, `filmDrive`, `filmReading` back from one reused object for the steps |
| The housekeeping and the plates' turning | after the steps and the fields' readback: whether each plate has dye left and the lead plate's emergency drop, then each live plate's turning (the look's motor on its flywheel, Spin Wander, the music's push, the turntable, the liquid following the dish, the angle and view handed to the solver) (286 lines) | `frame/house.ts` | moved (50c-7d-7): `makeHouse(refs)`, made once per effect run beside the room; the frame calls `houseFrame(rendering, currentSettings, patch, currentAudioData, realDt, time)` and takes back `isDarkBlend`, which what the frame is reads |
| The macro camera and its film exposure | after the housekeeping: how far in the zoom is, the camera's move on the active layer with the music's say and the hand's aim, the shot pulled to the middle over the travel in, then the plate's density histogram exposing the film, its level held under the patch in view (137 lines) | `frame/macro.ts` | moved (50c-7d-8): `makeMacro(refs)`, made once per effect run beside the housekeeping; the frame calls `macroFrame(currentSettings, currentAudioData, realDt)` and takes `macroOn`, `macroAmount`, `shot` back from one reused object |
| What the frame is and its hand-off to the draw | the values that advance once per drawn frame (the closeup detail's slide, the kaleidoscope's phase, the lamp's wander, the stage's clocks, the second layer's throw, the bubbles packed, the effects' frame, the beads' mask), the checks' digest, `gpu.renderer.drawFrame`, the intro's first plate frame, the projector window and the frame taps, the flash guard's tiles (234 lines) | `frame/present.ts` | moved (50c-7d-8): `makePresent(refs)`, made once per effect run beside the macro camera; the frame calls `presentFrame(rendering, currentSettings, currentAudioData, realDt, time, simSteps, isDarkBlend, macroOn, macroAmount, shot)`, which hands nothing back |
| The frame loop itself | `renderFrame` whole (105 lines): its head (the frame counted, the lost context, the fault doors, the heartbeat, the step rate, the fold), every stage above in its order, and its foot (the governor's judgement of the frame: the look synced, the carries heard, the frame's and one step's GPU cost sampled with the step clock's lateness), then the next frame asked for | `frame/loop.ts` | moved (50c-7d-9): `makeLoop(refs)`, made once per effect run after the stages it calls, which come in as refs; the guarded draw and a render's `step` call `renderFrame()`; it asks for the next frame through `rearm`, the run's since 50c-7d-10 |
| The loop's run | the draw gate's make, the guard's two counters, this window's animation frame (`render`: the gate's offer, the ear's plate frame), the guarded draw (`draw`: a throwing frame logged, counted and healed past `SELF_HEAL_FRAMES`), the projector's ask (`askFrame`) and the animation frame's id the effect's cleanup cancelled | `frame/run.ts` | moved (50c-7d-10): `makeRun(refs)`, made once per effect run before the debug report and the clocks that read its gate; the frame and the self-heal reach it through arrows; hands back `drawGate`, `render`, `draw`, `askFrame`, `rearm`, `stopLoop` and `startLoop`, so a host starts and stops one loop. The clock is the host's (50c-7d-11): `RunRefs.scheduler` asks for the next frame and cancels one, the page's `requestAnimationFrame` (`animationFrames`) when left out; the Mac's Dawn helper passes its display link's (`npm run enginerun`) |
| The plate's own state | the component's 165 `useRef`s that mirror no prop, hold no DOM and need none of its helpers | `state.ts` | moved (50d-5a): `makeEngineState()`, taken once with `useState(makeEngineState)` and destructured under the same names, so no use changed; the prop mirrors (50d-5b) and the canvas and intro slot stay; the six that waited for a helper or a type left with 50d-5d (`handoffRef` and `hearingRef` are state now, 167 boxes) |
| The effect's body | everything between the canvas and the cleanup's end (445 lines) | `mount.ts` | moved (50d-5c): see Files |
| The component's helpers the loop and the handle call | the palette walk, the area pours, the melody's drop, the music's sink, Keep Full's hand and the lay options (`palette.ts`); the gestures, the flood, the turntable hand and the Ferrofluid bottle's first pour (`gesture.ts`); the lays (`lay.ts`); the film's read-back (`frame/room.ts`); the stage clocks | `plate.ts` and the files it names | moved (50d-5d): `makePlate(state, inbox)`, made once by the host and handed to the mount and the handle |
| The handle's acts | `useImperativeHandle`: Go, the palette and its lock, the layers, Undo's snapshot, themes, the back plate, the stage, the film | `acts.ts` (the film's page parts in `components/plateFilm.ts`) | moved (50d-5d-1): `makeActs(state, inbox, plate, page)`, made once by the host and given as its handle |

Done when `LiquidVisualizer.tsx` is under 40 KB and mounts the engine.

## In a worker, and in the Mac app's helper (50d, 13-native-6b)

Measured first (`npm run offthread`, 50d-0): WebGPU runs in a dedicated worker on a
transferred `OffscreenCanvas` with its own `requestAnimationFrame`, and under the page's
measured load the same frame starts 1.2 ms late there at the 95th percentile, against 6.8 to
10.1 ms on the page's thread. The Mac app runs the same engine in its Node helper on Dawn,
drawing into IOSurfaces it shows on its own CAMetalLayer (13-native-6a). The desks stay in
the page in both, so both hosts take one set of messages: **`messages.ts`** (50d-3, settled:
an edge between domains, OK'd by the owner as drafted on 2026-12-12, carried by both hosts). 50d-1's table
that stood here is what it grew from. In short:

| Direction | Messages | Rate (most a second) |
|---|---|---|
| page → engine | `hello` (the port's clock origin), `open`, `resize`, `close` | on an act |
| page → engine | `settings` (a patch and the names `gone`, `source: 'ride'` for a MIDI fader, sent at once from its write), `desk` (layer, liquid, tool, amount, the room's `output`, the sound bindings) | 60 |
| page → engine | `hands` (pointer samples, each with its event time, mapped with the last `shot`), `cover` (the cover glass's press, a held level per layer, 50d-5e-1b), `gesture` (the phone, a pad, the assistant) | 60 |
| page → engine | `command` (the handle's acts, one `op` each, the counters included), `ask` (the handle's questions, by id), `render` (a song render: `begin` with the page's `seed`, a `step` with that frame's sound, `settle`, `end`; each answered by its id, a frame as a transferred `VideoFrame`) | 10, or on an act |
| ear → engine | `ear` (the bands and the reading, on the ear's own port; from the Mac ear an optional `heard`, when the tap heard it, PLAN 54i-13a) | 60 |
| page → engine | `tempo` (on a change), `scene` (the room's or the film's reading), `picture` (by reference: a transferred bitmap in a worker, an IOSurface id on the Mac, base64 pixels for the mark and a poured still where the thread takes no bitmap, PLAN 37x-12e, 13-native-6c-4) | 2, 20, 30 |
| engine → page | `ready`, `shot` (each frame: the closeup camera, the dishes' spread as drawn, the layers' turns), `status`, `phase`, `event` (the component's callbacks), `answer`, `fault`, `clockReply` | `shot` 120, the rest 10 or on an act |

The rules it keeps, each written at length in `messages.ts`:

- **Plain JSON for every control message**, so one codec serves a worker's `postMessage`,
  the web view's script message handler and the helper's JSON lines. `npm run enginewire`
  sends one of every type and every variant through JSON and requires it back unchanged.
- **Pictures on their own lane**, by reference; a film's frame never goes as pixels.
- **Every input stamped where it started** (`at`, on its sender's clock; `hello` gives the
  clock's origin and `clock` pings refine it), applied at a fixed delay behind (54i-2).
- **No question on a frame's path**: what the page needs every frame comes pushed in `shot`;
  everything else is asked by id and answered later.
- **The control lane is small**: about 370 KB a second at full rate, most of it the ear's
  reading (2.7 KB, 60 a second) and the room's flow lattices as bytes (6.8 KB, 20 a second);
  no one stream may take more than half of 512 KB a second (`enginewire`'s bars).

The worker host (50d-5) lands in slices, each its own PR: **5a** the engine's own state made
once outside React (`state.ts`, shipped); **5b** the boxes that mirror a prop (settings, the
desk's layer, liquid, tool and amount, the triggers, the callbacks) become `settings`, `desk`
and `command` messages, and the callbacks `event`s, still on the page (`inbox.ts`, shipped); **5c** the effect's body (the stages' makes, the device start, the run) becomes
one engine function, a mount taking the canvas, the state and a host, with the page's own parts (window listeners, the pointer,
the checks' hooks, the debug report) behind the host (`mount.ts`, shipped); **5d** the component's helpers the loop
calls (palette walk, drops, gesture appliers) move beside the stages (`plate.ts`, shipped), and the handle's acts after them (`acts.ts`, 5d-1, shipped);
**5e** the worker entry behind `?engine=worker` (`worker.ts`, `workerHost.ts`, shipped as a
first cut: the plate draws in the worker and the settings, the desk, the acts, the ear and the
pointer reach it; the handle's questions are asked by id or pushed; since 5e-1 and 5e-4 the
pointer is on the page and sends `hands` mapped with the `shot` the worker pushes each frame,
and the pad's wall point is the page's pointer's map; since 5e-2 and 5e-3 the film and the poured
video play on the page and their frames, a poured still and the mark go across as transferred
bitmaps, and the projector's frame ask is the worker's; since 50d-5c-2 and 50d-5e-3b a song render
is `render` messages answered by id and the governor's readings are pushed as plain numbers,
`renderLane.ts` and `governorReading.ts` below; the rest 50d-5e-5..7), measured by
`npm run engineworker`, whose lateness line is the Mac's; **5f** on by default where 50d-4 says
the worker has WebGPU.

No shared memory (a shared array buffer) at first: it needs cross-origin isolation headers that the hosting,
the Mac app and the phone's relay would all have to carry. Where a worker has no WebGPU the
same engine runs on the page and each message is a call (Safari's worker support is
50d-4, measured on a Mac).

## Files

- `types.ts`: `Box<T>`, a ref's shape without React.
- `state.ts` (50d-5a): `makeEngineState()`, the plate's own state: the 167 boxes (168 since 50d-5e-2's `pourFrameRef`, 170 with 38x-1's `musicAirRef`) the frame
  loop reads and writes that no prop or component helper fills (the hands, the clocks, the
  music's memories, the camera, the bubbles, beads and chemistry, the governor), moved from
  the component's `useRef`s verbatim but `useRef(` → `box(` (`useRef`'s overloads without
  React, internal); `EngineState`. The component takes it once (`useState(makeEngineState)`);
  the worker and the Mac helper make it with the same call. `npm run enginestate` holds that
  it bundles with no React, `components/`, `hooks/` or `app/`, is made in plain Node, and
  that one re-render of the component makes a few KB (17 KB, against 801 KB when the same
  state was `useRef`s whose arguments every render built and dropped).
- `inbox.ts` (50d-5b): `makeInbox({ settings, desk, counts }, state)`, the engine's inputs
  that were the component's props: the boxes the frame reads them from (`settingsPropRef`,
  `settingsRef`, `rideRef`, the desk's layer, liquid, tool and amount, running and driven,
  the room's output, the sound bindings, the Seed/Clear/Drain counts and the last of each
  acted on, and, since 50d-5d-2, `audioDataRef`, the sound handed over between frames),
  made from what the engine opens with, `flickSpin`, and `take(msg)`, the only
  writer: it applies one `settings` (a patch), `desk`, `command` (`seed`, `clear`, `drain`,
  `spinFlick`; false for a command this slice does not take) or `ear` (the engine's own
  `AudioData` made from the bands and the reading, `null` for no ear, turned down while a
  render holds the plate) when it arrives, between frames, where the component's copies were made. `settingsChange(prev, next)` is the sender's half
  of a `settings` message: the `patch`, and under `gone` the names of the settings the look no longer has, since JSON drops a key
  whose value is `undefined` and the Mac helper's lane is JSON (50d-5b-2); `settingsAfter(prev, patch, gone?)` is the receiver's half, the
  one place a patch is laid, used by `take` and by the Mac helper's lane. `settingsPatch(prev, next)` (a key taken away as `undefined`)
  is kept for what never crosses a codec: the ride's overlay against its base. `OpenCounts` (the counters
  the engine opens with; defined with `OpenMsg` in `messages.ts` and named here as well). `Emit`, the engine's voice back: the `status` and the `event`s
  that were the component's callbacks, which every stage that called one now sends
  (`clocks.ts`, `debug.ts`, `frame/grid.ts`, `frame/magnet.ts`, `frame/stepHands.ts`,
  `frame/tick.ts`). The page's side, posting the props and turning events back into the
  callbacks, is `components/plateInbox.ts`'s `usePlateInbox`. The fader's ride stays a
  function the frame calls on the page; the worker's host lays what the page's ride changes,
  sent as `settings` with `source: 'ride'` (50d-5e). Since 50d-5b-1 that message leaves from the fader's own write and not from the
  page's next frame: `components/plateRide.ts`'s `makeRideSender` (`RideSender`: `frame`, `desk`, `ridden`, `close`; `RIDE_DUES`) listens
  to the ride's `news`, posts the overlay stamped with the hand's time, posts again by a timer when a write held by Input Delay comes
  due, and wraps the desk's own `settings` so React's flush cannot put a held value on the plate early. Checked by `npm run ridewire`. `heard()` (50d-5d-3): the last `ear` that
  arrived, render or not, which the frame reads at its top when its host has no ear to ask.
  `heardOf(m)` (exported since 50d-5c-2): the sound an `ear` line or a render's `step` carries, as the
  `AudioData` the frame reads (null when it carries no bands), so a worker's render step and a
  live ear are read by one function.
- `plate.ts` (50d-5d): `makePlate(state, inbox)`, the plate's own helpers, made once by the host
  (the component: `useState(() => makePlate(state, inbox))`) and handed to the mount and the
  handle, so both call the same ones (Keep Full's hand and the noise keep state); `PlateHelpers`.
  It makes, in order: `palette.ts` `makePalette(state, inbox, clocks)` (`Palette`: `noise2D`,
  `harmonyOf`, `stylesOf`, `liquidsOf`, `areasOf`, `areaDyeOf`, `heldBottle`, `areaColor`,
  `layAreaLiquids`, `pourIntoArea`, `layMelodyDrop`, `doseArea`, `keepFullRef`,
  `harmonyFromContract`, `musicDice`, `layOptsRef`, `musicSink`); `gesture.ts`
  `makeGestures(state, inbox, palette)` (`spinHandOf`, `floodPour`, `handPoursFerro`,
  `performGesture`, `performGestureBanked`), with `PlateGesture` (named by
  `handle.ts`) and `c01`; `build.ts` `makeBuild(state, inbox, harmonyFromContract)` (`Build`: `take`,
  `fill`, `watch`, `retake`, `partsOf`, given back as `build`), which takes up the parts of a look
  picked by hand (its dyes, pour styles, liquids, areas and opening picture, `lib/lookBuild.ts`, PLAN
  59-54) at the lay, the handover and the adopt, and once a frame through the fold's `watchBuild`,
  with `registerLookBuild(id, build)` for a look laid by id elsewhere (the back plate, a harness);
  `lay.ts` `makeLay(state, inbox, palette, build)`
  (`layPlate`, `layPhase`, `layPlateRef`, `layPhaseRef`); `heldGestures.ts`
  `makeHeldGestures(settingsRef, performGestureBanked)` (`applyGestureAt`, `actAt`, `releaseHeld`,
  `heldCount`, `landed` (the last lays and frames' heads, for `chromaglassDebug().landed()`; PLAN 54i-2c);
  `inputDelayOf(settings)` the delay clamped to 0..80 ms; PLAN 54i-2): the Input Delay line, a gesture held until its `at` plus the delay
  and laid by `releaseHeld` at the head of the frame (`frame/loop.ts`, `LoopRefs.releaseHeld`);
  `actAt(act, at?)` holds a struck note or a note's voice on the same line, so a note and the
  gesture made with it land in one frame, in the order they were made (the acts'
  `fireEnvelopes(velocity, source, at?)` and `noteVoice(event, target, at?)`, fed by the worker's
  `command` message's `at`; PLAN 54i-2d, `npm run inputstamp`);
  the handle's `applyGesture(g, at?)` goes through it, and the worker's `gesture` message's `at`
  reaches it unchanged (the worker's clock is the page's); `frame/room.ts`
  `makeReadVideoFrame(state)`; and the stage clocks (`lib/stageClocks.ts`). Each body moved from
  the component word for word; `npm run enginestate` holds that they bundle with no React and
  are made in plain Node, wired to the state they were handed.
- `acts.ts` (50d-5d-1): `makeActs(state, inbox, plate, page)`, the handle's acts (the component's
  `useImperativeHandle`, about 400 lines moved word for word: Go, the palette and its lock, the
  layers' report, the plates' combined motion report (`motionReport`, reading each layer's existing `ReadGate` mirror via `motionFromGrid`, fill-weighted or equal when empty, PLAN 61a-4), the spatial wall zone report (`zonesReport`, 5 stage areas + 8-point edge ring via `zonesFromLayers`, zero extra GPU readback, PLAN 63-4), Undo's snapshot and restore, themes, the back plate, the stage), made once by
  the host and given as its handle. `ActsPage`: the page's two parts (`emit`, `film`; the
  stage's flag goes out as a `staged` event and the sound is the inbox's, 50d-5d-2); the film's six acts make a `<video>` and open captures, so they are
  the page's (`components/plateFilm.ts` `pageFilm(boxes)`, over the film's two boxes, `FilmBoxes`;
  `keptFilm(state, keep)` hands a plate mounted in another's place the boxes the one before it
  held, kept in the wrapper's `FilmKeep`, so a film plays on through the Mac's take-back,
  13-native-6b-14i-2, `npm run metalpage` line 17b) and pass through. `npm run enginestate`
  makes them in plain Node and holds that each writes the state it was made from.
- `handle.ts` (50d-5d-1, was `components/visualizerHandle.ts`): `LiquidVisualizerHandle`, what the
  app may ask of the plate (with `motionReport` since PLAN 61a-4), `PlateSnapshot`, and `FilmActs` (the film's six, the page's).
  `components/LiquidVisualizer.tsx` re-exports the first two, so no importer changed.
  `governor()` answers a `GovernorReading` (the governor's numbers, below), not the object,
  since 50d-5e-3b: the desk reads the same fields off either plate.
- `renderLane.ts` (50d-5c-2): `makeRenderLane(hold)` gives a `RenderLane` (`take`, `held`, `close`),
  a worker host's end of a song render. `take(act)` runs one `RenderAct` on the plate's own
  render API (`hold()`, the box the acts fill, asked at `begin` and kept until `end`, so a
  plate rebuilt mid-render fails the render as the lost GPU it is) and resolves to a `RenderAnswer`: the
  `AnswerValue` and what must be transferred with it (a step's `VideoFrame`). The lane owns
  what the page's renderer owned around the calls, because in a worker those modules are the
  worker's own copies: the show's seed (laid from `begin`'s `seed`, given back at `end`) and
  the fixed clock (begun at `begin`'s frame rate, ticked before every step but the first,
  ended at `end`). Acts run one after another however fast they arrive, and a failing act
  rejects with the engine's words, which the host posts as the answer's `error`. `close()`
  gives the clock and the seed back when the plate closes mid-render. The page's half is
  `components/plateWorkerRender.ts`. Checked by `npm run renderwire`.
- `governorReading.ts` (50d-5e-3b): `governorReading(g)` copies a `QualityGovernor`'s getters into a
  `GovernorReading`, sixteen plain fields (the ladder, the rung, its index and the opening rung,
  the frame, pace, work, step, lag and draw times, the post level, the step rate, the two
  counts and the two flags). A
  live governor keeps its numbers behind getters, which a structured clone drops, so the
  worker pushes this copy in its `reads` and the handle hands it to the desk.
- `paletteRecolour.ts` (50d-5d, was `components/`'s): `Handoff`, `recolourHandoff`: a look
  handing over to the next, and a recolour. Here so `handoffRef` could join the state.
- `state.ts` exports `box(current)` (since 50d-5d): `useRef`'s overloads without React.
- `mount.ts` (50d-5c): `mountEngine(canvas, state, inbox, plate, lends, host)` gives back the unmount:
  the component's one long effect moved as it was. `EngineHost`: `emit` and the page's own
  parts (window resize, the frame ask, never a draft's, the pointer, the `?debug` report); the
  page's is `components/plateHost.ts` `pageHost(emit, hear, device)`. `EngineHost.hear` (50d-5d-3): the
  ear asked at the frame's top, the page's; left out, the frame reads `inbox.heard()`.
  `EngineHost.device` (50d-5c-1): a `DeviceWord` for each thing that became of the GPU's device;
  the page's `hearDevice` turns it into React's state, a worker posts it or mounts itself again.
  `plate`: the helpers (`plate.ts`, 5d). `MountLends`: what the component lends (8 since
  5c-1, the props' boxes and nothing of React's; the staged flag is a `staged` event),
  typed by the stages it is handed to, so the mount bundles with no React (`npm run
  enginestate`); the worker's host makes its own of each.
- `layers.ts` (50d-5e): `fitLayers(state, noise2D, settings)`, the plate's layers fitted to
  the look's count (the component's effect on `layerCount`, word for word), and
  `layersWanted(settings)`, the whole count a look asks for. The component calls it on the page,
  the worker's host on `open` and on each `settings` that moves the count.
- The web worker (50d-5e, behind `?engine=worker`; `npm run engineworker` on the real app):
  `worker.ts`, the door, which loads nothing of the engine until the page's globals are in
  place and then the host by a dynamic import (Vite's `worker.format: 'es'`);
  `workerGlobals.ts`, `installPageGlobals(globals, store)` (the page's `location`, window size,
  `localStorage` copy written back, `matchMedia` answers for `ENGINE_MEDIA`, a `document` that
  makes `OffscreenCanvas`es, and the page's clock) with the page's half `pageGlobals()`,
  `PageGlobals` and `StoreWrite`, and `watchMedia(tell)`, which tells every one of those answers
  when one changes (a window dragged to another screen), so the worker's lists turn and fire
  (50d-5e-5); `workerHost.ts`, `runEngine(open, post, globals, surface?)`, which
  makes the state, inbox, plate and acts, mounts on the transferred canvas (after a lost device on a
  new one it asks the page for, `canvasAsk` answered by `canvas`: a browser gives the old canvas no
  more frames once its GPU process has crashed, 54r-4g; the Mac helper's `surface` is kept) and routes every
  message as the component routes its props (commands to the acts, asks answered by id, the
  pointer's samples to `makeHands`), and pushes the `shot` on its own animation frame when
  it moved; `workerLane.ts`, the host's own lane beside `messages.ts` (`WorkerOpen`,
  `ToWorker`, `FromWorker`, `WorkerReads`, `PageRect`): the page's globals, its storage, the
  canvas's box, a new canvas after a lost device (`canvasAsk`, `canvas`, 54r-4g), the projector's
  frame ask (`draw`, 50d-5e-3), the
  engine's end of the ear's own port (`earPort`, 50d-5e-6), where the picture sits for the
  Mac helper's finger lane (`fingerMap`, 13-native-6b-4; a worker ignores it), the desk's film transport
  for the Mac app's own decoder (`filmPlay`, its film named by a `FilmPlaySrc`, 13-native-6b-3b: a file
  by name and size, a URL, and since 13-native-6b-3e a camera by its track's label or the app's own
  picked window by its kind; a worker ignores it), the worker's crash log carried
  to the page's one ring (`crashLog`, a `CrashCarry`, 50c-2c), the
  Record button's take for the thread that draws its frames (`take`, the take's frame rate while one
  runs and null when it ends; `takeFrame` back, each image that rate keeps, which the page asks its
  capture track for, 50c-2m, `lib/takeFrame.ts`), the frame copies the pad, a TV, NDI Out and the
  Live Show are fed from (`copies`, which of them the page wants, said when that changes; `copyFrame`
  back after each frame drawn while any does, with the Mixer's stack as a bitmap when the Live Show
  takes it, and `copied`, the page's answer once its copies are made, 50d-5e-8, `lib/copies`'s `carryFrameCopies` and `keepFrameCopies`),
  the screen's answers when they change (`media`),
  when the operator's hand made a sound on the glass (`handMark`, 50d-5e-6c), whether the back plate
  can be pinned (`WorkerReads.backFree`, 50d-5e-5), the governor's reading
  (`WorkerReads.governor`, a `GovernorReading` or null, 50d-5e-3b), the
  drawing buffer's size and letterbox (`drawn`), the setters the mount was
  lent, and the reads pushed ten times a second (and `FilmKind`); `workerPictures.ts`,
  `makeWorkerPictures(state, acts, surface?)`, which puts each picture where the frame reads it (the
  film's frame in `filmRef.frame`, a bitmap or, on the Mac helper, a `HostPicture` its
  `SurfaceOpener` made of an IOSurface the app named (13-native-6b-3), the pour's in `pourFrameRef`, a still through
  `injectImage`, the mark through `loadMark`; either may be `pixels`, read by `messages.ts`'s
  `pixelsFrom(p)` into `{ width, height, data }`, or null when the bytes are not the size it says, 13-native-6c-4) and answers the worker's `__cgVideo`
  (`WorkerPicturesSeen`; the worker's own `__cgVideo` adds `reveal`, the Logo Reveal's run, for `npm run engineworker`), and `filmFrameIsNew(frame, up, upN)`, the draw's test for a film
  frame not yet copied up: one box is refilled each frame, so a frame is new by its count `n`,
  not by the box (13-native-6b-3c); `workerEar.ts`, `makeWorkerEar(heard)` (`WorkerEar`: `port`,
  `hand`, `hear`, `page`, `state`, `close`), the ear's AudioWorklet's readings on the port the page
  lent it, run through the page's own `EarWorkletReadings` and laid over the last `ear`'s
  bands as the host's `hear` while the port hears, a room's too, less the hits the page's `handMark`s
  say the operator's own hand made (50d-5e-6c), and
  the worker's `__cgEarPort` (the kicks each way, for `npm run engineworker`). The page's half is `components/plateWorker.ts`, which runs the page's
  half of the pointer and offers `window.__chromaglassFrame`, and
  `components/plateWorkerPictures.ts`, `makePagePictures(post, boxes, live, bitmaps, without, read)`, which sends the
  videos' new frames each page frame; for a thread that takes no bitmap (`bitmaps()` false: the
  Mac app's helper) it makes none and tells `without` what it went without (`PictureWithout`,
  PLAN 13-native-6c), save the film, which it names by its transport instead (`filmPlay`,
  `macFilm.ts`, 13-native-6b-3b) for the app's own decoder. The mark and a poured still are the other exceptions
  (PLAN 37x-12e, 13-native-6c-4): to such a thread each goes once, when it is given, as a `pixels` picture
  read at no more than `MARK_PIXELS` (1024×1024 of area, in its own shape, never made larger) or
  `POUR_PIXELS` (1024×1024 of area too: the HD pour pass draws a still from its own pixels, PLAN 37x-12e-k) by a `PixelReader`
  (`readPixels` by default, the sixth argument for a check's stand-in), so the watermark is drawn, Reveal logo has a logo to
  pour and a still from the desk lands; `without` hears of the mark only when its pixels cannot be read. `plateWorker.ts` also registers
  the page's Reveal logo carrier (`lib/logoReveal.ts` `carryLogoReveal`) while its thread is open, and
  sends each press as the command `logoReveal`. The cartridge slot crosses the same way (34a-10b): it registers
  `lib/cartridgeBridge.ts` `carryCartridge`, sends each ask as the command `cartridge`, and the engine's event
  `cartridge` (what the GPU said of the shader) reaches the page through `plateInbox.ts` `hearCartridgeReport`.
- `macWire.ts` (13-native-6b-7): `wireOf(m)` (`MacWire`), which says of every `ToWorker`
  whether it crosses to the Mac app's Dawn helper as a JSON line or stays on the page with a
  reason (the worker's `open` crosses as the engine's `OpenMsg` alone, with an empty
  surfaces target the app fills, with the surfaces' `format` (`rgba16float` where the Mac's display
  has headroom, the page's HDR plate; `bgra8unorm` otherwise, 13-native-6b-9) and its `gamut`
  (`p3` when that half-float wall's layer is extended Display P3, so the helper's engine draws in
  P3's primaries as the page's does, 13-native-6b-19), and the page's press counts (`counts`, 50d-5b-5), so a helper
  opened mid-show starts where the page stands; resize, the page canvas's box, frame asks, ports, bitmaps
  and pours stay, as do the frame copies' wants (50d-5e-8: the app copies its own Metal frames), and since 50c-2m the take's rate (`take`), which only a Chromium page's take sends and the app's page is not one), and `MAC_WORKER_WORDS`, the worker's own words the helper acts on
  (`tilt`, `retry`; `cover` left it when the set took the cover glass's press as its own word,
  50d-5e-1b, and `film` when the film's kind became a command, 50d-5e-2b: the app still says that one
  as its older line, `MAC_FILM_LINE`, a `MacFilmLine`, which `wireOf` writes from the command and the
  helper reads back into one with `filmCommand`; the film's frames come as IOSurfaces the app decoded it into), `MAC_APP_WORDS`, the worker's words the Mac app itself acts on (`rect`, the page canvas's box in CSS px, which the app turns into the Metal layer's frame under the page and the surfaces' size, 13-native-6b-14; `filmPlay`, 13-native-6b-3b, the desk's film transport, which the app's own decoder follows in `mac/Sources/ChromaGlassNative/FilmFollow.swift`, and the helper never hears), and
  `MAC_HELPER_WORDS`, the words the helper keeps for itself and never hands its engine (`fingerMap`,
  13-native-6b-4). The page's half is `components/plateMac.ts` (`macEngineDoor`,
  `macThread`): in a debug Mac app started `--dawn-plate … --from-page` the page plays its
  worker plate through the door the app injects (`mac/.../Resources/engine.js`). Under that
  door the page does none of a plate's work of its own (13-native-6c): no GPU asked for as it
  starts (`lib/macApp.ts`'s `macDrawsPlate`), no bitmap made of a film, a pour, a still or the
  mark, no `draw` asked and no `window.__chromaglassFrame` offered. The Design desk's
  Preview (the draft plate) has a door of its own, `window.__cgMacEngineDraft`
  (`macEngineDoor(true)`, 13-native-6c-2), which the app gives only when its plate lies under
  the page: the draft then plays on a second helper in a layer of its own, opened with
  `role: 'draft'`, and the page asks for no GPU for it either; without that door a draft is
  the page's own engine as before. When the app takes the plate back (its helper lost), the page
  keeps its own word of it (13-native-6b-14j): `readHelperLost`, `subscribeHelperLost` and the
  hook `useHelperLost` give a `HelperLost` (which plate, the Lost slot's item, the remote's
  sentence, when) set once at the take-back, which the desk's and the phone's Lost slot and the
  iPhone remote (`RemoteState.plateLost`) show for the rest of the launch. Checked by `npm run enginewire` and, on the built page,
  `npm run metalpage`. In a stepped film (`--film-step`, 13-native-film-1c) the app also steps
  the page's own show clock: `macThread` answers the app's `stepped` (fix the clock at the
  film's rate) and `showStep` (tick it to a frame) itself, in `components/plateMacStep.ts`
  (`macStepLine`, `MAC_STEP_WORDS`), before any line reaches the engine's reader, and lays the
  ride after each step through the thread's `afterStep`, so `macThread` now returns
  `EngineThread & { counts, afterStep }`. Checked by `npm run macstep`.
- `macFilm.ts` (13-native-6b-3b): `lookOf(f, at)` (`FilmLook`, from the film box `FilmBoxRead`, whose
  `stream` since 13-native-6b-3e names a camera by its track's label; a camera or window reads as
  paused at 0, so only a change of source and the beat send a line) and
  `makeFilmFollow({beat, jump})` (`read(look)` → a `FilmPlay` line or null, `counts` by `FilmWhy`,
  `reset`). On the Mac app's helper the page sends the desk's film as its transport (which film,
  paused, time, rate), on a change, a seek, or once a second while one is shown (paused too), and the
  app's decoder follows it; a film is
  named by `{kind:'file', name, size}` (the app kept the path when its open panel closed) or an
  http(s) URL. Checked by `npm run enginewire`.
- `fingerLane.ts` (13-native-6b-4): `makeFingerLane()` (`FingerLane`: `map`, `swift`, `page`,
  `counts`), `hopStats(ms)` (min, median and p95), and the types `FingerMap`, `SwiftFingers`,
  `FingerShot`, `FingerClock`, `FingerCounts`. The Mac helper's lane for Swift's fingers: the native
  window's touches (`Fingers.swift`) are written straight to the helper as `fingers` lines,
  without the page's round trip; each is held until the page's own down for the same id
  claims it (the page keeps its chords, tools and grab), then sent as `hands` at the point
  `pointerOnPlate` maps with the page's `fingerMap` and the helper's own camera, the page's
  moves for it dropped. Every hop is timed: Swift's from its wall-clock stamp, the page's
  through the port's origin. Run by `scripts/dawnplate-host.mjs`; checked by `npm run enginehop`.
- `macEar.ts` (13-native-6b-15): `makeMacEar(send, now?, origin?, hands?)` (`MacEar`; `port(p, heard?)` takes the tap's `HeardClock` from `lib/tapClock.ts`, and then each `ear` line carries `heard`, when the Mac's tap heard that reading's sound, on the page's clock less `origin()` (`performance.timeOrigin` by default), PLAN 54i-13a). A `MessagePort` cannot
  cross the Mac lane, so in the Mac page mode the page reads the ear worklet's lent port itself
  (`EarWorkletReadings`) and sends each new reading to the helper as an `ear` message, sixty a
  second and on every hit, with the page's last bands; the page's own ten-a-second ear is held
  back while the port is live, and goes again when the worklet falls stale. A room's readings go
  too, with the hits the page's own hand marks (`hands`) cover taken out (50d-5e-6c).
  Its page half is `components/plateWorker.ts`. Checked by `npm run enginehop`.
- `macTake.ts` (13-native-9b): the page's Record and Save a still on the Mac app's door, `recordLine`, `STILL_LINE`, and the app's answers (`MacTakeAnswer`, `MAC_TAKE_ANSWERS`, `isTakeAnswer`, `fileName`). Pure; no answer is named like an engine message. `components/plateMac.ts` routes the answers to `hearMacTake`; checked by `npm run enginewire`.
- `messages.ts` (50d-3, the owner's OK 2026-12-12; carried by both hosts: the Mac helper's lane,
  `scripts/dawnplate-engine.ts`, 13-native-6b-1, and the web worker, `workerHost.ts`, 50d-5e;
  `npm run enginewire` reads both for drift): `EngineIn`,
  `EngineOut` and the shapes inside them (`Command`, `Ask`, `AnswerValue`, `EngineEvent`,
  `RenderAct`, `PictureRef`, `DeskState`, `HandSample`, `CoverMsg` (the cover glass's press,
  the owner's word added 50d-5e-1b), `WireReading`, `WireScene`),
  `ENGINE_WIRE_VERSION`, `ENGINE_IN_RATES`/`ENGINE_OUT_RATES` and the type lists made from
  them, the pipe's guards `readEngineIn`/`readEngineOut`, and the two readings' wire forms
  `bytesToB64`/`bytesFromB64` (bytes as the text a JSON line carries: the mark's pixels, 37x-12e),
  `wireReading`, `wireEar` (an `ear` line with its bands, reading and the tap's `heard`), `wireScene`,
  `sceneFromWire`. The `?debug` report crosses as `Ask` `debug`
  (its values) and `debugCall` (its reads and acts by name, 50c-2b, `reportParts.ts`); a crash
  report's GPU and frame parts, which only the engine's thread holds, as `reportGpu` and
  `reportGrab` (a thinned frame as pixels, 50c-2e). Checked by `npm run enginewire` against
  `scripts/enginewire-examples.ts`, which `npm run lint` holds to the unions.
- (`scripts/offthread.mjs` is the worker probe, not the engine: it draws its own frame.)
- `pointer.ts`: `attachPointer(canvas, refs)`: the plate's mouse and fingers, the Spin
  tool's hands, the closeup's Alt-drag and two-finger camera; publishes `drawnRectRef`,
  `plateAtRef`, `wallPointRef`. Returns `detach`. Since 50d-5e-1 it is two halves joined by a
  call: `attachPagePointer(canvas, view, sink, boxes)` (the events, the chords, the camera, the
  cover pinch, the grab; places each hand through a `PointerView` and tells the engine through
  a `PointerSink`; returns `PagePointer`: `detach`, `drawnRect`, `plateAt`, `wallPoint`, and
  `fingerMap`, what the Mac helper maps Swift's fingers with, 13-native-6b-4) and
  `hands.ts`; a worker's plate joins the same two by its port. `PointerRefs.desk` (50d-5b-4) is
  the inbox's door: a chord's lent tool goes in as a `desk` patch, as a worker's page sends it,
  not as a write to `activeToolRef`. Exports the types
  `PointerView`, `PointerSink`, `PointerBoxes`, `PagePointer`. Takes an optional `externalTiltRef` (the
  flat dish's tip, `lib/handTilt.ts`'s phone path) for the five-finger grab, turned into the
  dish by its angle as the Tilt knobs' is. Exports `GRAB_TILT_DEAD`, `GRAB_TILT_FULL`: the
  share of the plate's short side a grabbing hand slides before the dish tips, and to tip it
  fully (13-native-touch).
- `hands.ts`: `makeHands(refs: HandRefs)` returns `Hands` (`take(sample)`, `release()`): the
  engine's half of the pointer (50d-5e-1), the hands' state (the pointer's place, its drop
  clock and drops laid, every other finger, the Spin tool's hands) written from `HandSample`s
  as the pointer's handlers wrote it. `MOUSE_HAND`, `GRAB_HAND` (a five-finger grab's turn) and
  `ALL_HANDS` (cancelled: every hand let go) are the reserved ids.
- `nativeFingers.ts`: `attachNativeFingers(canvas, hooks)`, `takeFingers(batch, on?)`, `takeTouch`,
  `fingersBusy`, `chordOf`, `fingerStats`: fingers counted into chords, the Mac touch screen's
  and, since 13-native-touch-d, a phone's or an iPad's own touch events (stopped at the
  window's capture phase for a plate's touches only, `takeTouch`, and replayed with their
  own stamps, `FingerBatch.at`). The Mac touch screen's fingers: No web engine on a touch Mac hands
  a page touch events, so the native app catches the screen's direct touches on the plates
  the page names (bridge `fingers.region`) and sends them back (`fingers.onTouch`); this
  replays them on the plate as the phone's touch events, counts a chord over `CHORD_MS`
  (1 the tool, 2 Finger, 3 Blow, 4 Press, 5 the grab: `hooks.chord`, `release`, `grab`) and
  hushes the mouse WebKit still sends for a claimed finger. Off the native app only the
  browser's own touches are heard. Check: `npm run nativefingers` (13-native-touch, its
  `phone` lines for -d), and `npm run phone` with `PW_WEBGPU=1` for the running plate.
- `coverPinch.ts`: `attachCoverPinch`, `pinchSpan`, `applyZoomPinch`: the cover glass's
  pinch outside the closeup and the camera's pinch on it (moved from `components/`). Writes
  the glass through `cover(layer, v)` (50d-5e-1; `null` lets every layer go), not the solvers;
  a worker's page posts it as the engine's `cover` (`CoverMsg`, 50d-5e-1b).
- `debug.ts`: `attachDebug(refs, lets)`: the report `chromaglassDebug()` returns (its keys
  and their order are what the checks read: do not rename one here), the three hooks
  `?debug` puts on `window` (the Preview copy puts only `chromaglassDraftDebug()`, its clears, 50d-5b-3), and the crash log's provider and report part. `lets` is the
  effect's own `let`s it still reads (`getRenderer`, `getGpuFailure`); its four fault hooks write `faults`
  (`FaultState`) directly without setters (50c-2a). Returns `{ debugState, unprovide }`. `makeStatusPublisher(refs: StatusRefs)`: returns the per-frame `EngineStatus` publisher that checks primitive label inputs before calling `engineLabel` or allocating an `EngineStatus` (53-13-2). It runs on
  whichever thread holds the engine (the page, or the worker under `?engine=worker`): it
  writes `globalThis`, and `markTest` draws on an `OffscreenCanvas` where there is no `document`.
- `reportParts.ts` (50c-2b; imports nothing): `REPORT_PARTS`, every key of the report named
  as one part, `value` (copied as it is), `live` (an object a check reads and calls; a copy
  across the seam), `read` and `act` (functions called across the seam as a `debugCall` ask),
  `page` (stays on the page: `crash` since 50c-2c, the one crash log the worker's lines and
  heartbeat are carried into); `ReportPart`, `ReportKey`, `ReportCall`, `ReportArg`,
  `reportCalls(part)`, `isReportCall(key)`. `debugState` is typechecked against it both ways
  (`satisfies Record<ReportKey, unknown>`), so a key added to the report without a part, or a
  part named for a key the report lost, fails `npm run lint`.
- `faults.ts`: `FaultState`, `makeFaultState()`: the loop's four fault-injection fields
  (`throwFrames`, `stepDownFrames`, `forcedStepDown`, `stormFrames`) moved out of the
  effect's `let`s (PLAN 50c-2a) so `debug.ts` writes them directly and the frame reads and
  counts them down without per-frame call overhead.

- `guards.ts`: `makeGuards(refs, gpu)`: `healStage` (rebuild the stage, three in a minute
  and it stops), `outOfMemory` (cap the grid and step down), `scopedFrame` (one frame in
  sixty, and two after anything allocated at the canvas's size, drawn in error scopes) and
  `upload` (a picture upload fenced, logged once per kind), with their own counters. Reads
  `gpu` (`GpuState`) directly and writes `gpu.failure` through `failGpu` on an unhealable
  OOM. Also returns `scopeNext(frames)`, the way in to `scopeSoon`.
- `governor.ts`: `makeGovernor(refs)`: `govern(r, fresh)` and `syncLook()`, the quality ladder for the
  canvas's target (the laptop's screen or a projector's pixels), the governor rebuilt
  when its rungs change, keeping the rung it is on when that rung is still on the new
  ladder (between two walls of different sizes, the rung that keeps the pixels:
  `wallShare.ts`), and per-GPU, per-look step measurements (`StepMemo`) persisted in `localStorage`
  and dropped when `SOLVER_BUILD` changes (PLAN 47p-7c-2s). A fresh launch opens on the
  rung this GPU and look last held (`openOnHeld`), and so does a look applied in the first
  ten seconds (`LOOK_AT_LAUNCH_S`), so the second launch takes no climb and no 1024² try. Owns `ladderKey`. `refs`
  (`GovernorRefs`, `GovernorFeed`) are `governorRef`, `stageRef`, `gridCapRef`, `tier`, and
  optional `livePresetRef`, `handoffRef`. `govern` is never called in a frame; `syncLook` is a
  single string check unless the look changed.
- `wallShare.ts`: `makeWallShare()`: `open(size, rungs, was, now)` and `settled(size, rung, now)`,
  the rung a wall opens on after a wall of another size: the largest share that draws no more
  pixels than the last wall carried, and back down when a wall as large returns
  (PLAN 13-native-1h-2o). Used by `governor.ts` only.
- `clocks.ts`: `makeClocks(refs)`: `resetStamps` (every stamp on the clock being left: the
  timers' stamps, Evolve's, the beat clock, sound learn, the song's shape, the bar, the
  melody walk, the back look let go, and `inkTitleRef` cleared so no live or earlier render's ink title/logo melt/reveal leaks across a render boundary, PLAN 37x-11a) and `resetPlateClocks` (that, and everything the frame
  integrates from one frame to the next: the rock, the cover glass, the gel wheel, the
  closeup, the beads' and drops' clocks). What a render resets as it begins and ends.
  `refs` are 69 of the component's refs and its `clocks`; no getters. Never called in a frame.

- `liquidRing.ts`: the liquid kept every few seconds and laid on a new device (PLAN 54r-4): `LiquidRing`, `makeLiquidRing()` (`?ring=<ms>`, 0 off), `keepLiquid` (the frame's, after the readback), `ringLost`, `ringLay` (the newest kept moment that is all numbers as each layer's `carry`), `ringHeld`, `ringUp` and `ringDrawn` (a new device's stage is up; the GPU has finished its first picture, which starts the fade), `ringFade` (the plate's dimmer factor: black until that picture, `HOLD_MS` at most, then a 0.6 s fade up), `ringReport` (`chromaglassDebug().ring()`, with `dark`, the last loss's dark in parts, `darkNow`, `opened`, each layer's `openedOnCarry`, `spareBytes`, and `failed` with `failedWith`, the keeps that threw and what the last one said, PLAN 54r-1n-t); `LiquidRing.spare` holds the memory of moments fallen off a layer's end, which `keepLiquid` hands to the next keep (`readKept`'s `take`, 54r-1n-l), so a full ring makes no fresh plain memory per keep; `RING_EVERY_MS`, `RING_SIZE`, `RING_TRIES`, `FADE_MS`. The box is `liquidRingRef` in `state.ts`, handed to `start.ts`, `frame/loop.ts` and `frame/present.ts`.
- `lossDark.ts`: how long the plate was dark after a GPU loss and where the time went (PLAN 54r-4b): `LossDark`, `makeLossDark()`, the marks `darkLost`, `darkAsked`, `darkDevice`, `darkReady`, `darkDrawn` (which returns the `DarkReading`: wait, device, pipelines, first picture) and `darkLine` (the crash log's sentence). Plain numbers, no GPU: `npm run lossdark`.
- `gpuState.ts`: `GpuState` (with `ahead`, the show's frames on the GPU unfinished, counted by `drawFrame` and read by the draw gate, PLAN 13-native-1c, `npm run ahead`), `makeGpuState()`, `releaseGrabs(gpu)` (the pad's and NDI's GPU reads let go at teardown, PLAN 13.3-9), `failGpu(gpu, tellDevice, failure)` (records `gpu.failure` alongside the page's failure screen, PLAN 50c-6b), `DeviceWord` and `TellDevice` (`failure`, `lost` with optional `leftMs` for the recovery countdown, `rebuild`: what the engine tells its host of the device, PLAN 50d-5c-1, 55-20a): the GPU state the frame loop owns, one plain
  object per device's life (the renderer, the stage, the camera, output, probe, pad grab,
  post chain and compositor passes, the projector sources last drawn, `cancelled`, the
  frame's CPU cost, the two recovery timers, the device still being prepared and `failure`). Its
  header says why an object the engine owns and not getters and setters: in a worker
  (50d) these are the worker's and cannot cross a message.
- `solverSwap.ts`: `makeSolverSwap(device, build, failed, dropStaged?)` (`SolverSwap`: `move`,
  `drop`, `building`, `made`, `SwapBuildOpts`), a grid move made beside the show (PLAN
  47p-7c-2t, 47p-7c-2t-c): the new solver built and prewarmed (`skipClear`, `prewarmFrom`, `dishMetres`, the new solver's dish width, the old one's when not asked, PLAN 58-2,
  `plate.prepareLayers`) while the old one plays on, cleared and faulted in slice by slice
  across frames (`clearSlice`), and the plate carried across once the GPU has made it; one
  layer's solver at a time, and an allocation that fails leaves the old one playing.
  `start.ts`'s `attachSolver` makes every move from a live solver through it (`?swap=0`
  makes them in place, `npm run gridmove`'s control).
- `start.ts`: `startDevice(canvas, gpu, refs)` (`StartRefs`): `startWith`, then the device
  asked for, the pipelines built ahead (`gpu/prepare.ts`), the stage, its error storm and
  out-of-memory watch, the crash log's GPU part, its loss and the recovery's backoff, and
  the renderer the frame draws through (`gpuRenderer`, with the compositor, camera, post
  chain, output and probe passes it builds on `gpu` as the settings ask), handed to
  `startWith`. 28 KB since its draw went to `frame/draw.ts` (50c-7).
- `frame/draw.ts`: `makeDraw(canvas, s, plate, gpu, refs)` (`DrawRefs`): the renderer's
  `drawFrame` for one device, made once in `startDevice` and called every frame: the beads,
  mark and film uploaded (fenced), the camera, post chain and projector built on `gpu` when
  the settings ask and let go when not, the plate's and each projector source's uniforms,
  the stage's painter, the bubbles to the solver, the stage's `riders` (each solver's
  readback before the picture and the flash probe after it, in the frame's own submit,
  then each solver armed to ride the next: PLAN 46n), the submit, then the pad's picture
  and the flash probe's luminance (its return).
- `frame/rays.ts`: `raysFrame(view, fluids, dimmer, framing, specks?)`, called by the draw each frame: with Rays above
  Off and the Metal projector open, tells the app the tier and lamp and, while it draws,
  reads the solver's dye, velocity and oil layer (SurfaceHeight, sent as the oil's thickness
  under a level top and never as the liquid's top, PLAN 52-13n), and (via `specks`, `plate.glint.readSatellites`)
  the glint pass's satellite buffer, and POSTs them to `cgframe://frame/fields`
  (one in flight; PLAN 52-13d, 52-13j), with the plate's dimmer (52-13q) and its view of the lead
  layer, `framing()` asked only on a frame that sends (lib/rays.ts `rayView` of the plate's
  uniforms, 52-13l); `rayStats`.
- `frame/shutter.ts`: `shutterFrame(plate, view, velocity, light)`, what the camera's shutter pass needs of this
  frame (the plate's turn, the camera, the mirrors, the flow's texture and scale), or null when there is
  no exposure to draw (PLAN 52-9b).
- `frame/edgelight.ts`: the lamps round the dish (PLAN 62-4, the law in `lib/edgeLamp.ts`, the light in
  `gpu/wgsl/plateEdgeLight.ts`). `makeEdgeWalk(edge)` returns the walk the frame calls once with the
  settings, the sound, the shot and the lists of bubbles and beads; each kick and snare is taken once, by
  the time it landed. It returns at once while Edge Lamps is 0.
- `frame/firelight.ts`: the fire under the dish (PLAN 62-2, the law in `lib/fireLamp.ts`, the light in
  `gpu/wgsl/plateFireLight.ts`). `walkFire(fire, settings, audio, dt, shot, turn, canvas)` steps `clocks.fire`
  once a drawn frame; `makeFireHeat(fire)` returns the arrow the solver's step calls, each flame warming
  the liquid over it. Both return at once while Firelight is 0.
- `frame/dropMove.ts`: what a look does at the drop (PLAN 57-70, the moves in `lib/dropMoves.ts`).
  `makeDropMove(refs)` (`DropMoveRefs`) holds one `DropMoveState` per plate in `dropMoveRef` and returns
  `step(count, patch, dt)` (called once per active frame before the step loop; reads each plate's own
  `dropMove` and `dropAmount` from `platesScratchRef` while falling back to `patch.layer(li)` when a back
  plate follows the front), `settings(li, base)` (adds `liquidMl` and `turbulenceScale` into a reused scratch
  copy, returning `base` untouched when both are 0), `wrap(patch)` (a reused `{ layer(li) }` view over
  `settings`), and `hand(li)` (the cover glass lift scaled by the clamped liquid really added, summed into
  `fluid.coverHand` for the step and restored).
- `frame/step.ts`: `makeStep(refs)` (`StepRefs`, re-exported from `frame/stepRefs.ts`): the
  solver's steps for one frame, the loop `renderFrame` ran once per step. Made once per
  effect run; returns the arrow the frame calls with its own fifteen values (the step count
  and length, the clocks, the settings and sound, the patch bay, the magnet's walk, the
  room's and the film's readings). Since 50c-7c it holds the loop and what belongs to no
  part (the ink title, the room's and the film's stirs, the hue journey, Keep Full and a
  look's syringe pump, each layer's `step` and its clock) and calls the five parts below where each stood, once a
  step, with the frame values that part reads as positional arguments; the kick a frame
  owes its first step is taken from the beat clock here, before the loop, and handed to
  the music and the dish. 14 KB, from 71.
- `frame/fold.ts`: `makeFold(refs)` (`FoldRefs`) returns `(rendering) => Folded`: the stage
  before the steps. The live show asks the ear for this frame's reading and lays the
  faders' ride over React's settings (a render keeps its own); the patch bay folds the
  room, film, sound, LFOs, hits, note voices, sound learn and the back plate's look into
  each plate's settings; the cords' masters are set on the folded ones. Returns
  `currentAudioData`, `patch`, `patchCtx`, `patchNow`, `currentSettings` in one object it
  refills each frame; `patchCtx` and its `notes` are made once too and the context's
  fields written each frame (50c-7d-1), so the same object comes back every frame and
  holds only that frame's values. The reading is typed `PatchContext['sound']` (the engine may not
  import hooks/). 10 KB.
- `frame/tick.ts`: `makeTick(refs)` (`TickRefs`, the steps' and the fold's ref shapes picked
  plus 22 of its own) returns `(rendering, simStepS, currentAudioData, currentSettings) =>
  Ticked`: the frame's clocks and its step count, after the fold and before the drain.
- `frame/stepsOwed.ts`: `wallInterval(now, last)` (the first frame is owed no time),
  `laidFresh(lead, seen, openedOnCarry)` (a plate laid from nothing owes no steps on the
  frame after) and `catchUpCap(paceMs, simMs, maxCatchUp)`, the three decisions on how many
  steps a frame may owe, as plain functions `tick.ts` calls and `npm run rungs` holds
  (`scripts/rungs-pace.mjs`, 19ak-66i).
  The frame's length (a render's 1/fps, else the refresh interval the draw gate let
  through when it agrees with the wall clock), the kick verdict and everything on the
  beat's clock (song shape, bar grid, hits, melody, sound learn), the music's pace, the
  phrase and LFOs, each layer's per-frame values, the look's and the wander clocks, then
  the steps owed (the step clock with its catch-up cap, a render's in integers), their
  sixtieths and the steps a second. Returns `now`, `realDt`, `time`, `simSteps`,
  `sixtieths` in one object it refills each frame, and hands sound learn one clock view it
  refills on a frame with a learned binding (50c-7d-4a). 20 KB.
- `frame/drain.ts`: `makeDrain(refs)` (`DrainRefs`, the steps' ref shapes picked plus the
  two prop counters, `drainTriggerRef` and `clearTriggerRef`, and the two the frame last
  acted on) returns `(currentSettings, sixtieths) => void`: after the clocks and before the
  grid. A Drain press starts the run (macro camera reset, bubbles cleared, the next
  palette picked: the lock, else the look's contract, else a fresh harmony), each layer is
  handed how far through it is (`drainStep(t)`) and the run advances by the frame's
  sixtieths, every layer, the pour map and the oil beads cleared at its end (PLAN 37x-12o); a
  Clear press clears the active layer, and the bubbles, pour map and oil beads with it on the
  lead plate (layer 0), then calls `bare.hold()` so the look's own oil beads and
  housekeeping's emergency dye wait until dye is seen again (PLAN 37x-12p). 6 KB.
- `frame/grid.ts`: `makeGrid(refs)` (`GridRefs`, the steps' and the status publisher's ref
  shapes picked plus the effect's `gpu`, `publishStatus` and ten boxes of its own) returns
  `(rendering, currentSettings, stepRate, now) => leadGpu`: after the drain and before the
  chemistry. The governor's rung gives the pixel ratio (the renderer resized when it moved)
  and the grid (a render's own, else the setting, else the rung on Auto), each layer is
  handed that grid (`attachSolver`; a device that cannot hold one marks the GPU path
  unsupported), then what a new solver is owed: the look's ferrofluid when the lead plate's
  solver opened on nothing it could carry, the BZ and Liesegang seeds, the ferrofluid the
  slider asks for over a bare plate and the word that the bottle's pour landed. Last, the
  engine's status is published. 12 KB.
- `frame/chem.ts`: `makeChem(refs)` (`ChemRefs`, the steps' ref shapes picked plus the
  print's two clocks, `turingClockRef` and `turingDriftRef`) returns `(leadGpu,
  currentSettings, sixtieths, time) => void`: after the grid and before the room. With
  Chemistry on or Turing Reagent poured, and the plate live and not draining, the bath is
  seeded once, the reaction stepped a share of the frame's sixtieths and its product laid
  as dye (the look's palette, the print's ink or the reagent's own colour), metered so a
  seeded reef does not overfill; with neither, the print ends and its drift rests. 8 KB.
- `frame/room.ts`: `makeRoom(refs)` (`RoomRefs`, the steps' ref shapes picked, the
  component's `performGesture`, the two sensor props and five of its own) returns
  `(currentSettings, realDt) => RoomRead`: after the chemistry and before the steps. One
  verdict a frame on whether the room's and the film's readings are fresh, the room's
  hands laid once per reading (a drop on arriving, a press standing still, a puff on the
  move), then a playing Video Pour's frame laid on the lead plate. Returns `roomDrive`,
  `roomReading`, `filmDrive`, `filmReading` in one object it refills each frame. 9 KB.
- `frame/house.ts`: `makeHouse(refs)` (`HouseRefs`, the steps', clocks', debug report's and
  pointer's ref shapes picked, plus the canvas, the turntable's angles and Auto Spin motors
  and the one spin scratch) returns `(rendering, currentSettings, patch, currentAudioData,
  realDt, time) => boolean`: after the steps and the fields' readback, before the macro
  camera. Whether each plate has dye left (the lead plate gets a drop of the harmony every
  five seconds when empty outside a drain or a Clear hold; layer 0 calls `bare.see(hasContent)`
  each frame, PLAN 37x-12p-1), then each live plate's turning: the look's
  motor relaxed into on a flywheel dragged by its bed, Spin Wander on its own wall clock,
  the music's push from the `role: 'spin'` cord in `sceneMappings` (38x-2; `readingFade` across a look change, depth scaling speed only), the turntable (Auto Spin, its tempo lock, the Spin tool's hand), the
  liquid following the whole dish, and the angle, spins and view half sizes handed to the
  solver. Returns `isDarkBlend`. 20 KB.
- `frame/macro.ts`: `makeMacro(refs)` (`MacroRefs`, the steps', clocks' and pointer's ref shapes
  picked, plus the canvas and the exposure's histogram) returns `(currentSettings,
  currentAudioData, realDt) => MacroView`: after the housekeeping, before what the frame is.
  How far in the camera is from the Macro Zoom alone, a fresh subject on the way in, the
  camera's move on the active layer while the plate is live (in Follow with ferrofluid,
  polling coarse phase readbacks through `readPhaseAsync` a few times a second, locating
  the drop with `ferroDropAt`, easing between reads and passing `drop`), the shot pulled to the middle
  over the travel in; then the film's exposure from the plate's density histogram, held
  under the patch in view and slewed. The shot carries `dishSpread` as this frame draws it, cords
  in, which every hand is placed by (50d-5e-1e). `MacroView` (`macroOn`, `macroAmount`, `shot`) is one
  object made once and refilled. 12 KB.
- `frame/present.ts`: `makePresent(refs)` (`PresentRefs`, the steps', clocks', debug
  report's, start's and pointer's ref shapes picked, plus the canvas and `gpu`) returns
  `(rendering, currentSettings, currentAudioData, realDt, time, simSteps, isDarkBlend,
  macroOn, macroAmount, shot) => void`: the last stage inside the frame's "there is a plate
  to draw" test. What the frame is (the detail's slide, the kaleidoscope's phase, the lamp's
  wander, the stage's clocks, the second layer's throw, the bubbles packed, the effects'
  frame, the beads' mask), the checks' digest when a render asked, the renderer's
  `drawFrame`, the intro's first plate frame (in a worker or the Mac app's helper there is
  no document, so `workerHost.ts` hands `lib/intro.ts` a carrier, `introCarry`, and the
  frame goes to the page as the `plateFrame` event, once per engine, 13-native-1h-13),
  the projector window and frame taps, and the
  flash guard's tiles into the next frame's gain. 18 KB.
- `frame/loop.ts`: `makeLoop(refs)` (`LoopRefs`, the debug report's, steps' and clocks' ref
  shapes picked, plus the render in progress, the canvas, `gpu`, the fault doors, `rearm`,
  the governor's `syncLook` and every stage's frame function) returns `renderFrame()`: the
  whole frame as one call, head, stages and the governor's sample, ending in `rearm()`.
  `LoopRendering` is what the stages read of a render. 12 KB.
- `frame/run.ts`: `makeRun(refs)` (`RunRefs`: the governor, the render in progress, `gpu`,
  the plate's refresh stamp, the guards' `healStage`, `renderFrame` and, if the host has
  its own clock, `scheduler`: a `FrameScheduler` whose `ask(frame)` calls `frame(ts)` once
  at the next refresh with the time it began on `performance.now()`'s clock and returns an
  id, and whose `cancel(id)` drops it; `animationFrames`, the global
  `requestAnimationFrame`, when left out) returns the draw
  gate it makes (`drawGate`, which the debug report and the clocks read), the frame's three
  ways in (`render` for this window's animation frame, `askFrame` for the projector's,
  `draw` the guarded call both make) and the loop's `rearm`, `stopLoop` and `startLoop`. It
  keeps the waiting frame's id. Exports `FrameScheduler` and `animationFrames` too. 14 KB.
- `frame/magnet.ts`: `makeMagnetFor(refs)` (`MagnetRefs`) returns `magnetFor(look)`, which
  the steps call on the lead plate's look: the hand's magnet held, set down where it was
  let go, or the look's own walking, with its size and the other fingers' magnets. Made
  once per effect run (it was a closure a frame and read nothing of the frame's). 11 KB.
- `frame/stepRefs.ts`: `StepRefs`, the 90 refs and helpers and `c01` the component hands
  `makeStep`, each under its own name there; one shape for the loop and all its parts, in
  a module of its own so they do not import each other.
- `frame/stepHands.ts`: `makeStepHands(refs)` returns `(simStep, simStepS, currentSettings)`:
  the tools in the hand. Every hand on the glass (the pointer, each other finger) plays
  the picked tool (magnet, press, straw, finger, spray, splatter, pour, streak, dropper),
  then the remote hands on every plate. 17 KB.
- `frame/stepRings.ts`: the Vortex Rings layer on the frame (PLAN 56-1b): `stepRings(lead, simStep, simSteps, simStepS, settings, audio, kickNow)` steps it on the frame's first solver step and paints into the lead plate; `ringSegments(settings)` fills `ringList` for `draw.ts`; `ringsLayer` the one layer.
- `frame/stepEvolve.ts`: `makeStepEvolve(refs)` returns `(now, currentSettings)`: Evolve,
  the slow hand, while the show is automated: its floods, drops and breaths, thinning and
  strokes, on Evolve's own dice. 13 KB.
- `frame/stepRest.ts`: `makeStepRest(refs)` returns `(now, currentSettings, simStepS)`: Evolve's
  hand on a dish resting with nothing heard (PLAN 12-tv-loops-5g, `lib/restingDish.ts`): Keep
  Full's dropper minding it (fresh wax on a wax lamp), and one move at a time, a feed of fresh
  colour (blotted in where the dish is full), a drop of reagent, a heat gun under a standing
  plate's floor, a tip of a flat one (`handTilt`'s `REST_X`, `REST_Y`), on `DICE.rest`. Counts
  its moves in `autoEvents.rested`. `npm run restingdish`.
- `frame/stepHandover.ts`: `makeStepHandover(refs)` returns `()`: a look handing over on
  the front plate, the back plate taking a look of its own, and the seed trigger. 11 KB.
- `frame/stepHandFade.ts`: `makeStepHandFade(refs)` returns `()`: a look faded in by hand (PLAN
  10-go-t): thins what is in the dish and lays the look on the way in, or the old one again on the
  way back, to the share `handDye.ts` (`newShare`, `thinFor`, `rearShare`, `dyeMoves`) gives the
  bar's place. `handBlend.ts` (`makeHandBlend`, `handHas`) is the `handBlend` act behind it: the
  palette changes at the middle and the old one is kept whole to be put back. Costs one test a
  step when no hand has the bar. 9 KB. `npm run handfade`.
- `frame/stepMusic.ts`: `makeStepMusic(refs)` returns `(simStep, simStepS, currentSettings,
  currentAudioData, patchCtx, patchNow, kickNow)`: the music's hands: the kick moving the bass to
  its next area, the area cords, the melody and the voices. 8 KB.
- `frame/stepDish.ts`: `makeStepDish(refs)` returns `(simStep, simStepS, time,
  currentSettings, currentAudioData, kickNow, plateKick)`: the dish itself: the rock, Beat Squeeze's press, the
  hand's tilt, the cover glass, the oil beads and the bubbles. 14 KB.

## Contracts

- Imports `src/lib`, `src/sim`, `src/types` and, as pieces move, `src/gpu`; never
  `components/`, `hooks/`, `app/` or `react`.
- `components/LiquidVisualizer.tsx` is its one importer until the engine mounts whole.
- Checks that drive it: `npm run phone` (the fingers), `tools`, `magnet`, `camerahand`,
  `closeupland` (the Mac's, through the app); and every check that calls
  `chromaglassDebug()` reads `debug.ts`'s report (`npm run crash`, the black box, its crash log part).
