# 46. The quality and efficiency hunt: a faster opening, no dropped frames, the look kept

**Asked 2026-11-09** by the owner: "Have antigravity go on a quality and efficiency hunt once
it's done with its queue. I want to improve startup time, get rid of dropped frames/jitter,
and any other issues with the app that will overall help with performance and efficiency. Of
course visual quality and realism is the most important thing."

So the rule of this section: **no win may change the look.** Every pull request here carries
the `same-look` label and a title starting with its §46 id, which makes CI's lab5 part run
`npm run samelook` against the pull request's base: six shipped looks laid with their own
dyes, liquid and physics, stepped and drawn by both trees in the lab, the same pixels after
five and twenty steps and the same picture (colour, detail, the spread of colours) after
sixty. A pull request of the hunt's may not edit the lab or the guard itself. A speed-up that needs a coarser grid, a cheaper
advection, a smaller picture or a damped step fails it, and is not a win. Physics and the
picture are never traded for a number, and code is never split or degraded to fit one.
Antigravity builds; Claude writes the checks; Antigravity never writes or loosens one.

## Where the time goes (read 2026-11-09 from what was already measured)

- **The opening is compiling.** On the owner's Mac (main 06add19, the deploy's open shard,
  `npm run startup`): the first step at 15.48 s from load, 13.51 s of it building the 65
  pipelines Classic waits for; the looks wait for 65 to 85. On the same Mac's first deploy of
  2026-10-29 the opening was 56 builds in 3.43 s (median 0.186 s each). On 2026-11-08's
  deploys 679 and 682 it was 65 builds in 11.86 and 17.99 s, median 0.554 s, **the display
  alone 6.77 s** (19ah-9, with the Mac partly busy). The opening was forty-three shared
  pipelines and a look's own few when `gpu/opening.ts` was written; 14v-10 found the Mac's
  compiler, not the lanes, sets the pace, so the opening is its compiles over three lanes.
  Two levers, both named in 14v-10 and never built: fewer compiles (kernels that run back to
  back on the same cells fused) and a smaller display (split by what a look turns on).
  A warm opening is already quick: each look's longest frame gap from a second before its
  first step, median 0.15 s, longest 0.48 s (Macro Bead), over 33 looks.
- **The frame budget's own items are written and owed.** `encode -- --owed=h2c1,h2c3,h2c2,h2c5,h2c8`,
  `framereads -- --owed=h2c6,h2c7,h2c9`, `timelabels -- --owed=labels` are on main, red until
  their builds (docs/plan/40-specs-frame-gig-desk.md); H2c-3 and H2c-1 shipped 2026-11-29;
  14c-4k, 14c-governor, 14b-120, 14c-readout and H2c-10 in another ("Smoother 4K start").
- **Dropped frames are counted by hand.** `npm run stutter` (Mac only, 14aa-3) counts missed
  refreshes caught up with two steps, on-time two-step frames and climbs undone; it has run
  on three looks. 14aa-5 (the governor's lines are 60 Hz milliseconds, so a 120 Hz display's
  missed refresh is not seen as one; its check is written, 46e) and 14aa-4 (a climb's cost guessed from cells and
  pixels) are open, and are Claude's to write checks for first.

## Items

- **46-2 · A named shortcut in the guard:** samelook steps each look with the step
  parameters that share a name with its settings, because the app's own mapping from a
  look's settings to a step lives inside `LiquidVisualizer.tsx` and the lab cannot call it.
  Moving that mapping into an exported lib function (an export between domains: the
  owner's call) would let the guard step every look exactly as the app does.
- **46-4 · samelook's bundle control is red on a src/ change the lab never bundles** (S;
  found by 38u-16, 2026-11-14). The control "the two trees' bundles differ exactly when src/
  does" reads src/ changed from `git diff --name-only -- src`, but the lab's bundle holds only
  what the lab imports: a PR that changes `lib/userPresets.ts` (not in the lab's graph) and adds
  an export to `lib/stir.ts` that nothing in the lab calls (tree-shaken) leaves both bundles at
  the same hash (`5328e19f31a19ab4`), and the control fails although every look is byte for
  byte the same (every other line green, run in the cloud by hand). CI's lab5 was green on
  that PR. The fix is to compare against the bundle's own inputs (esbuild's metafile) rather
  than all of src/; it edits the instrument, so its own PR.
- **46-3 · Known gaps of the opening's bar:** it counts, it does not time. A fused kernel
  could in principle cost more to compile than the two it replaced; the 46a PR quotes
  startup's first step on CI's Mac before and after, and startup's "no later than the old
  way" line comes back from quarantine on 2026-11-15.
- **46c · Smooth on every look, on the owner's Mac** (Antigravity, by hand): `npm run stutter`
  on every look at 60 s each, main and the branch, bars as in stutter.mjs (at most two missed
  refreshes caught up in any ten seconds, no on-time two-step frame, no climb undone within
  10 s). A look that fails is a cause to find and fix in its own PR. The look guard here is
  the rung: a fix may not leave any look on a lower grid or pixel share than main settles it
  on (stutter's governor log, quoted for both).
- **46d · The hunt's report** (Antigravity, no code): every look through `npm run stages` on
  the owner's Mac, and the slowest compiles of `openingtime`, written up as new items here,
  each with its measured share of a frame or of the opening. Claude writes their checks.
- **46e-2 · Found:** the replay holds the loop for whole refreshes per frame, with a stamp
  scatter nobody has measured: at ±0.1 ms main's governor all but passes. A browser keeps a
  frame or two in flight and a ProMotion panel changes its own rate. Record the rAF stamps
  on the owner's 120 Hz screen (`npm run stutter`, 46c) and replay those.
- **46r-1 · Found (with 46r, 2026-11-13):** the solver's shared `sim` uniform is one buffer
  written more than once between submits (the step's own write, `rawSim`'s, and
  `speciesShare`'s in `reads.ts`), the same last-write-wins as an args name given two
  values. `npm run argnames` watches the names only. Read whether any pair differs in a
  field a dispatch of the earlier write reads, and watch `sim` the same way if one does.
- **46e-3 · Found:** other refresh rates are not replayed: at 144 Hz three refreshes are
  20.8 ms, under any 25 ms line, and the step clock does not snap (not a whole ratio).
  **Replayed** 2026-11-28 with 46e (`rungs-120.mjs`, 90, 144 and 165 Hz): no plate on a lower
  rung than at 60 Hz, none skipping a step at 90 or 165 Hz, the light and feather plates making
  their 60 Hz moves, and a governor fed on-time 144 Hz frames of two and three refreshes keeping
  sixty. Found by it: on main's 25 ms line, 165 Hz kept sixty for Classic and Poster while drawing
  1275 and 535 steps two to a frame in three minutes; now 0 (they give sixty up at 4.0 s).
- **46e-5 · Shipped 2026-11-29: Poster at 144 Hz skips no step** (`npm run rungs` 159/159, `144hz`
  out of `--owed`). Skipped steps after the opening on the 18 replays: 43–44 at one miss in
  eight, 0/17/23 at one in five, → 0 on all. Not the governor: a frame owing two steps on a plate
  that draws faster than it steps (a frame in the last 16 shorter than a step) draws one and
  carries the other to the next frame, which would have shown the same image again
  (`StepClock`, `CARRY_MAX` at most two carried), and the governor still counts it a miss through
  the clock's `late`. Never at 60 Hz or wherever every frame takes its step (checked: 0 carried
  at 60 Hz on every machine). Giving sixty up instead was rejected: the governor cannot tell
  those 20.8 ms frames from an on-time slower plate's (the 46e-3 line), and thirty is half the
  motion to save a jump every four seconds. Found first: its misses are three-refresh frames, 20.8 ms, the length of an on-time
  frame of a plate one refresh slower, so no duration tells them apart, and its two-step frames
  are too rare for the miss share. Wants a miss read against the step's own schedule (an image
  held a refresh past its step), not the interval.
- **46e-6 · Found:** a plate drawing 8 ms and stepping 7 (on-time 144 Hz frames of two and three
  refreshes) gives sixty up at 4.0 s through the loop, "dropping", on main's line as on 46e's:
  a miss counted in the opening. Costs no picture and no step; find which frame it is.
- **46e-4 · Shipped 2026-11-29: 120 steps a second on a 120 Hz screen.** `STEP_RATES` is
  `[120, 60, 30]`, every show starts at sixty (`SIXTY`), and 120 is offered last: only on a plate
  drawing every refresh of a 120 (or 240) Hz screen (the governor judges the plate's cadence with
  the step clock's own `Cadence`), only with nothing visible given up and no rung left that
  fits, and only if a frame of one step and the drawing fits 4.5 ms, the 60 Hz budget's share
  of a 120 Hz refresh. Let go at once (as a failure of the rate, with its retry clock) when the
  plate stops drawing every refresh, and on any run of misses whatever the GPU. Replayed
  (`npm run rungs`): feather climbs to 120 at 31.5 s after its rungs and stays even; light,
  Classic and Poster never do; no plate at 60, 90, 144 or 165 Hz ever does; feather loaded to
  three times its work at 60 s is back at sixty at 60.1 s and stays, and missing one frame in
  eight at 4.9 ms at 60.23 s with 4 steps skipped (a miss at 120 drops at once, without
  `DOWN_AFTER_S`); a plate light enough for any screen (wisp) is at 120 only at 120 and 240 Hz
  (the screen judged within a fixed 0.15 ms of a whole ratio, Chrome's 0.1 ms stamps), and one
  over 4.5 ms that draws every refresh (mid) never is. The physics at the half
  step (`npm run halfstep`, 9/9, main 2/6 on the first six): the read of every per-step constant found the old
  plate's damping, the current's damping, confinement, Vibration and Rain Drip, the dt ceiling
  (a fast look ran faster at 120) and the regulator's evaporation, all in the step's params,
  now held per second above sixty (`perSecond`, `fineShare` in `src/sim/stepping.ts`) and byte
  for byte at 60 and 30; and outside it the room and film stir (`roomStir.ts`, gain and per-cell cap), a stream off a
  thin gap (`layStream`, colour and heat) and the press's bright rim (counted in sixtieths).
  **Risk for the native app:** WebKit bug 294338 (open, 2026-11-24) reports WKWebView's
  `requestAnimationFrame` held at 60 on ProMotion screens; Electron's Chromium is not affected.
  If it holds, the native Mac app never sees a 120 Hz cadence and 46e-4 stays at sixty there
  (safely: `fastScreen` needs the plate drawing every 120 Hz refresh). One report says
  `transferControlToOffscreen` in a worker reaches the full rate (52-12's path). First job on
  the M5 Max: the rAF rate in the native app's page (research note A6, 13-native). Not yet seen on a
  real 120 Hz screen (46e-2, the owner's ProMotion laptop in December). Found first (52-12,
  2026-11-28): sixty steps on a 120 Hz screen is sixty images. The
  plate draws every refresh and shows each step twice, so a 120 Hz screen buys smoother
  pointer and timing, not smoother liquid. Real 120 Hz motion is a step rate of 120 where the
  GPU has the room (`STEP_RATES` today `[60, 30]`), which also halves the solver's time step,
  the more accurate physics; or the display drawn between two steps' fields. Owed: the step
  clock and governor replayed with a 120 rung (`rungs-120.mjs`), and the solver's per-step
  constants read for any that assume sixty. 50f's to spend once 50d frees the frame.
- **46e-7 · Found (46e-4's read, 2026-11-29): what the frame loop does a step, tuned at sixty.**
  In `LiquidVisualizer.tsx`'s step loop, which a change first moves to its own module
  (`.claude/rules/gpu.md`), so a PR of its own after the move: the Spray, Splatter, Pour and
  Streak tools' dye and push (fixed amounts a step, twice a second at 120; their liquid,
  `layBottle`, is already per second); the held dropper's `DROP_EVERY` (ten steps, so twice the
  drops); Evolve's drop and blow dice, the thin-patch and auto-stroke dice and the stroke's
  1.6 cells a step, the held air's bubble dice (all rolled a step); `chemDt` and `evolveDt`
  (`af.dt / 0.05`, read a frame); the gesture readout's `% 4` (~15 Hz). In the solver: the old
  plate's turbulence push and `GRID_DAMP`, the dye sharpen (a step, against advection's
  softening, also a step: likely right, to be judged), `liquid.stir` under a finger. And every
  one of these, and the ones `perSecond` holds above sixty, at thirty, the other way (twice a
  step's share of a second), never fixed when thirty came in (H2b): judged separately, since a
  larger factor a step is a stability question. A 120 Hz screen reaches 120 only on a light
  plate (4.5 ms), so these show first on the owner's ProMotion laptop with a hand tool held.
- **46-1 · Found:** 19d-lazy (the first load's script, 527 KB gzipped) waits on 14h's precache
  and its offline line, so it is not in this hunt yet.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

**Asked 2026-11-13** by the owner: the code as efficient for GPUs and CPUs as it can be,
"so we can continue to add things in the future", and nothing that makes the picture worse.
Four readers went through the frame loop, the engine's device calls, the shaders, and
everything round them (timers, feeds, React), and the page's one thread was profiled on the
owner's Mac (main c778019, Classic, the Perform desk, headless on Metal, 30 s each; the tool
and the raw list are in the project's shared files, `perf-2026-11-13/`):

| | no sound | the simulated band |
|---|---|---|
| the thread busy, a frame | 2.40 ms | 7.75 ms |
| garbage | 156 KB a frame, 8.9 MB a second | 636 KB a frame, 33 MB a second |
| React | 13.8 ms once a second | 14.3 ms ten times a second (p90 22.2), 5.4 s of 34 |
| the frame function | 1.8 ms (p90 3.3) | 3.3 ms (p90 7.7), 471 of 1,607 over 5 ms |

So the largest single cost on a page with music was not the plate: it was the shell drawn
again ten times a second for three meters and a percentage.

- **46h · A ride and a fade still render the whole shell** (M; 14u names the fade). A MIDI
  fader tells React ten times a second and a Go fade thirty, each a render of every desk
  panel: 14.3 ms on the owner's Mac, more than half of it the commit (React 19 updates every
  DOM element under a component that rendered). No component under `src/components` is
  memoised and `App()` hands the desk about a hundred inline closures, so nothing below it
  can bail out. The build: the desk's panels behind `memo` with stable props (the handlers
  through one ref'd table), so a setting that moved renders the control that shows it.
  Check to write first (Claude): `renders`' fader phase holds `work` (components rendered a
  second) to a bar an order under main's, as 46f's lines do for the band.
- **46i · State nobody reads, set many times a second** (S, partly shipped in 50g): ~~`useFilmSense` sets
  `{energy, ms}` every 150 ms though the App reads only its ref~~ (shipped, 50g); `useSceneCamera` sets its
  readout every 120 ms though only Settings' Room section shows it; ~~`ControllerSurface`
  forces a render every 120 ms while open with nothing lit~~ (shipped, 50g: replaced by a `[lit]` expiry timeout). Seven to fifteen renders of the
  shell a second while a film or the room camera is on. Check: a film phase and a
  fake-camera phase in `renders`, the App still.
- **46j · The frame's own garbage** (S each, M in all; the profile's top allocators with the
  band, bytes a frame): the frame function itself 186 KB (not yet placed: find it first, with
  the profiler's allocation stacks at a finer sampling interval), `BubbleField.step` 44 KB
  (a `[vx, vy]` tuple a sample, eight a bubble), `squishDisc` under the bass's hand 38 KB,
  `fillPlateUniforms` 22 to 30 KB (133 `pack.set(name, ...values)` through a Map, a Set and
  `Array.from`), the tempo's `estimate` 16 KB and a sort 8.5 KB every frame (0.18 ms), the
  beads' velocity sampler (a tuple and a closure a bead), `deriveStep`'s hundred-key object
  a step, `PatchBay.fold`'s Map, Set and arrays where a look has cords, the engine status
  object built every frame to be compared, a projector source's copy of all 251 settings a
  frame. Each is the same arithmetic into memory kept; the check for each is `eargc`'s
  pattern (heap bytes a call, old against new, the result bit for bit).
  - ~~*First three call sites inspected:*~~ **shipped** with its check (`npm run eargc` 14/14: four new lines, each warm, the least of three windows from fresh state, with a control that the call did its work; main's code fails all four). Measured 2026-11-29 on the landing tree against main's code: bubbles 1381 vs 1954 B a bubble a step (bar 1700), the bass press and disc 32 vs 224 B a frame (bar 100), the bar grid 280 B vs 22.7 KB a frame (bar 4 KB), the beat clock 11 vs 51 B a tick idle (bar 30) and 21 vs 61 B on the beats (bar 40). The figures in brackets below are the original PR's, read another way (cold and unwarmed), and do not reproduce:
    1. ~~`BubbleField.step` (`src/lib/bubbles.ts`) and `stepPlateBubbles` (`src/sim/speciesPoll.ts`)~~: `stepPlateBubbles` uses a module-level `samplePlateVelocity` instead of a per-step closure, and `BubbleField.step` hands `velScratch` into `velocity(x, y, out)` instead of allocating a `[vx, vy]` tuple per sample (`8370 → 2388 B/call`).
    2. ~~`squishDisc` under the bass hand (`src/lib/squish.ts`, `FluidSimulation.pressBass`)~~: `spokesAt` reuses `NO_SPOKES` when `fingering <= 0` and writes into `discSpokes` inside `squishDisc`, and `BassPress` keeps scalar fields (`hasAt`, `atX`, `atY`, `atR`, `atThin`) instead of allocating `{ x, y, r, thin }` (`180 → 32 B/call`).
    3. ~~The tempo `estimate` (`src/lib/barGrid.ts`, `src/lib/beatClock.ts`)~~: `BarGrid` uses a growable typed-array ring for frames, pre-allocated typed buffers for `estimate`, `medianSelect` in-place partitioning (no `slice().sort()`), bounds-checked `bins` access in the phase comb, and in-place `state` updates (`67503 → 621 B/frame`, `1012540 → 9310 B/estimate`); `BeatClock` uses a 32-slot `Float64Array` onset ring, an in-place insertion-sorted `ivs` buffer, and a reused `tick` object (`52 → 12 B/call` idle, `119 → 70 B/call` with onsets).
- **46l · Taps the display takes and throws away** (S each): the milk's five taps a layer
  where the lamp ground is off (ten a pixel on Classic); the ferrofluid dome's curvature
  loading again the four neighbours it holds; the projector's `scene` sample overwritten
  when the surface is not the wall. `samelook`, `lamp`, `spikes`, `ferrolook`, `wall`.
- ~~**46m · Tank and the lamp's boil compile on the frame that turns them on** (S):~~ **shipped** (`TankPlate.prepare` in `src/gpu/tankPlate.ts`, `prepareTankDraw` in `src/gpu/tankDraw.ts` + `src/gpu/plate.ts`, `preparePlateBoil` in `src/gpu/lampBoil.ts`, `air boil` in `src/gpu/air.ts`, and `prepareAirCarry` (`bodyAdvectSubAir`/`bodyAdvectPairSubAir`/`bodyAdvectThinAir`/`airShed`) in `src/gpu/prepare.ts`, all with `later = true` so Classic's opening count stays unchanged; cold-cache 3 s Tank/boil frame gaps dropped to `16.8 ms` (`builtOnFrame=0`), `samelook` 0.00 %, `wgsl` 224/224, `tankgpu` 24/24). **Open:** check owed — `startup`-style line turning Tank then boil on after the opening and counting none built on a frame.
- **46n · Device calls a frame can lose** (S each): up to eight `queue.submit` a frame (the
  readback's and the probe's into the frame's encoder; the deltas' needs its own copy of
  `sim`); the flash guard's probe encoding both dispatches with every ring slot busy and
  making its args and groups again each frame; the post chain writing its uniforms up to
  three times before one submit; `readbackAsync` rewriting the 224-byte `sim` (with H2c-7);
  ~~`activeMat` (two grids, never read or written) and `chem` allocated with chemistry off~~ (shipped, 50g: 10 MB per solver layer at 512²);
  the aux target stored where nothing reads it (`storeOp: 'discard'`, an interim to H2c-6);
  derive drawn on frames H2c-9 skips the pack; `packDye` and `packVel` as one kernel.
  `framereads`, `framegroups`, `encode`, `samelook`.
- **46p · The remote's whole snapshot, serialised every 80 ms with no phone** (M):
  `useRemote` rebuilds it (every preset with it) on any settings change and
  `useRemoteLink` stringifies it whether or not anything is connected. Send to somebody,
  and the lists only when they change.
- **46q · For the owner's eyes, not built without them:** `backdrop-blur` over the moving
  plate (the phone's dock, the top bar, the music player, the cue bar) is composited again
  every frame, and an opaque fill would not be; the desk's preview canvas is sized from the
  whole window though it is framed in the hole (2.2 times the hole's area at 1440×900), and
  takes and streams record that canvas; the recorder asks for VP9 before hardware H.264 at
  sixty frames of the full canvas.
- **46s · The lamp's heat is carried on every thin-gap step, heated or not** (S to M; found
  2026-11-13 re-basing `encode`'s bars). `carryHeat` (38f-1, `src/gpu/fluid/passes.ts`) packs
  the temperature, carries it through the colour's substeps and unpacks it on every thin
  step that is not the boil's: 3 dispatches and 32 indirect of a 334 step, and a half-float
  pair the size of the plate, at every look, though only a look whose lamp, hand or wax
  heats the liquid has a temperature that is not the same everywhere. A uniform temperature
  carried by a conserving carry is the same temperature, so the stage can wait behind a
  flag its writers set, as 46g's does for the liquids. Not done with 46g because the
  temperature has more than one writer (the lamp's floor, a held hand, the boil's hand-over,
  a clear) and each has to be read; a missed one is heat that stands still. Checks:
  `encode` (the step 35 lighter where nothing heats), `heat`, `plateboil`, `physics`,
  `samelook`.
  **Not built, 2026-11-29** (the PR salvage, thread "Re-carry the GPU speed PRs"): the
  premise does not hold. Antigravity's PR #888 (`heatLive`, set by splats, deltas, a standing
  plate's lamp and the boil) missed the writer that runs on every step: `decay`
  (`src/gpu/wgsl/fluid/dye.ts`, "Heat source ∝ lamp intensity × absorbed fraction") adds
  `S.lampHeat × absorbed × dt` to the temperature in every cell that holds colour, at the
  house dimmer's `LAMP_HEATING` (0.24 K/s at Dimmer 1), level plate or standing, every look.
  So the temperature is not uniform on any plate with colour under a lit lamp, and it is
  read on every thin step: the gap's drag takes `exp(−0.02 T)` (`tempVisc`,
  `src/gpu/wgsl/thinGap.ts`). With #888 the heat would have stood in the cells the lamp laid
  it in while the flow moved the liquid away, the bug 38f-1 fixed (Lava Lamp's wax held as a
  sheet at the band's top). A correct flag is true whenever the dimmer is up and colour is on
  the plate, which is every moment of a show, so there is nothing left to save and the
  carry stays on every thin step. PR #888 closed citing this.
- **46t · Checks 46f and 46g still owe** (S each; the check-skeptic's read of the PR,
  2026-11-13; Claude's to write, nobody builds on them until they are). (1) Nothing holds
  the overlay's three meters or the Sound section's room readout alive: `renders` holds the
  desk's percentage and the clock, and a meter that froze would be green. A band page with
  the desk down counting moves of `[data-testid="ear-meters"]`, and one with Settings open
  on Sound counting the readout's text. (2) `encode` shows a poured liquid's fields are
  carried again, by the passes made and the textures they bind, open plate and thin gap;
  no check reads that the liquid then moves as far as the flow does. A line in
  `npm run liquidsgpu`: a uniform flow, one drop, the field's centre after N steps within
  30% of the flow's travel. (3) The pressed plate's branch of `carryLiquids` (oil bodies on
  the open plate) is stepped by no count. (4) `renders`' work counter does not count a
  mount, so a leaf that remounted on every reading would cost work and count as none.

- **46u · The lean display is one byte off the whole one for two looks on the owner's Mac**
  (S; found 2026-11-21 by the 48c PR): `npm run leandisplay` on an M-series Mac reads
  `comet (plate)` and `saffron-lace (plate)` 1 of 102400 bytes from the whole display, on
  `origin/main` itself as well as on the 48c branch, so it is not that branch's. One byte in
  a 160² rgba8 picture is a rounding step: the lean shader, with its gates folded to
  constants, lets Metal's compiler order or fuse a sum differently. Find which effect's
  folding moves it (take out one kept gate at a time), then either keep that expression's
  order in both shaders or let the check allow one 8-bit step where a gate was folded, with
  a control that a real dropped effect (hundreds of bytes) still fails.

- **46v · The step's own garbage, against `encode`'s 192 bytes a dispatch** (S to M; found
  2026-11-29 by H2c-1). H2c-1 halved a thin step's dispatches (265 → 133 at 512²) and cut what
  it allocates 41 → 28 KB (its own arrays made once, `argWrite` comparing bits not boxed
  numbers, the slump's arrays a step not a dispatch), but the bar is per dispatch, so the
  step's fixed allocations now weigh twice: 212 to 218 B a dispatch against 192 (three runs),
  red on that line where H2c-1's was red before. What is left, by `ENCODE_LINES=1 node
  scripts/encode.mjs`: about 6 KB outside JS (IDLE_EXTERNAL), `step` in `fluid.ts` 2.1 KB
  (at its 100 KB ceiling: move first), `thinProject`'s bind-group keys built from ten labels
  every step 2.1 KB, iterators (`next`, `values`) 2.3 KB, and about 2.8 KB from the check's own
  wrappers of `dispatchWorkgroups` (their `...a`), which the check counts as the solver's.
  Either cut 3 KB more (the keys, the iterators, the wrappers' rest arguments) or let the
  owner decide whether the bar should be a step's bytes against the dispatches main made;
  not changed without the owner's word.
- **46w · `encode`'s H2c-5 line is red on main** (S; seen 2026-11-29, main c594a3f): "503
  dispatches with a liquid poured (at most 500)", with the velocity's corrections and carries
  as asked, so the open plate's poured step grew by 3 since the bar was set. Find which pass
  (the liquids' or the slump's) and re-base or fix.
