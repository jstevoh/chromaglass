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
  on three looks. 14aa-5 (shipped 2026-11-28 as 46e in #1103 and #1122; archived under `46e`)
  and 14aa-4 (a climb's cost guessed from cells and
  pixels; open) — 14aa-4 is Claude's to write checks for first.

## Items

- ~~**46-0c · samelook's "flow a tenth slower" control passes on Classic**~~ **shipped**
  (S; found 2026-12-11 landing #1430 on SwiftShader). Classic's soft dye moves a tenth less
  than the bars can see in 5-20 steps (0.11 and 0.20 % of pixels past 2 at five, 0.05 and 0.21 %
  at twenty; the bar is 0.5 and 2 %), the same whether the advection, the stir's speed or dt is
  the tenth, so no honest bar fails it, and the thin gap's current damping (0.99 to 0.9) moved
  not one pixel on either look. Roy's dots are a threshold and read it (0.83-2.49 %). Now the
  tenth-slower control is laid on Roy only, and a new control, the flow half as fast, is laid on
  both (Classic 2.03-2.58 % at five and 2.05-2.09 % at twenty, Roy 2.20-4.04 %), so Classic
  still has a slowdown the guard must catch. The bars did not move. CI only runs samelook on a
  `same-look` or hunt-titled PR (otherwise "not asked"), which is why #1430's Measure shard was
  green: the red was a local run. Open: **46-0c-b** Classic's own bars at twenty steps are
  nearly as high as half-flow's reading (2.05 % against 2 %), so that row is marginal; the
  five-step rows hold the control with four times the bar.
  A known blind spot: a speed change that slows only Classic's flow by about a tenth passes
  samelook, because Classic's picture does not show it in 5-20 steps. And the controls now
  count only rows that were measured as catches (a row with no twin in the other run no longer
  does), and the same-tree and rounding controls need rows to pass.

- **46-0c-e** (S, open): a song render asked for before the next live frame draws with the settings from before the last change. `src/engine/frame/fold.ts` takes the page's settings only on a live frame, and a render keeps what the last one left: advection halved and rendered at once drew all its frames at 0.45. On a GPU the gap is a sixtieth of a second and nobody reaches it by hand; a script or a deep link that sets and renders in one breath does. The check waits three live frames. A render could take the settings itself as it starts.

- **46-0c-f** (S, open): in the app too, the whole display (every look's effects in one shader) takes software WebGPU's process down at its first draw (exit 11, four runs in four), as 19ak-49 found in the lab. An app check in a cloud session must open the page on the look it reads (`?look=`), never lay a second one. The header of `scripts/render-app.mjs` still says that the app reads nothing back on software WebGPU; opened this way, with `PW_PRESENT=1`, it does, so that check may run in the cloud.

- **46-0c-g** (S, open): `FrameDigest` leaves out the clocks of the moiré, the cut gels, the lumia, the wander, the shutters, the lamp rack, the beat's phase and the flow rate, so a loop that runs one of them a few percent slow is judged by ten pictures alone.
- **46-2 · A named shortcut in the guard:** samelook steps each look with the step
  parameters that share a name with its settings, because the app's own mapping from a
  look's settings to a step lives inside `LiquidVisualizer.tsx` and the lab cannot call it.
  Moving that mapping into an exported lib function (an export between domains: the
  owner's call) would let the guard step every look exactly as the app does.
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
- **46e-2 · Found:** the replay holds the loop for whole refreshes per frame, with a stamp
  scatter nobody has measured: at ±0.1 ms main's governor all but passes. A browser keeps a
  frame or two in flight and a ProMotion panel changes its own rate. Record the rAF stamps
  on the owner's 120 Hz screen (`npm run stutter`, 46c) and replay those.
  - 2026-12-25, #2332: stays open for the recording. The replay takes a second frame in flight and a recorded   screen; `docs/plan/needs/46e-2-screen-stamps-mbp.md` is the Mac run that makes one.
  - 2026-12-25, #2288: stays open for the recording. The replay takes a second frame in flight and a recorded   screen; `docs/plan/needs/46e-2-screen-stamps-mbp.md` is the Mac run that makes one.
- **46e-7e · Shipped (#1600, 2026-12-14): thirty's dt ceiling.** `dtCeiling` kept a step's dt
  at 0.05 at thirty as at sixty, so past Speed 0.125 (the dial goes to 0.3) a plate stepping at
  thirty ran at that ceiling, half as far a second as at sixty, and dried at that pace. Now the
  ceiling is 0.05 a sixtieth (`0.05 × stepShare`: 0.1 a step at thirty), so full Speed is the same
  pace a second at 30, 60 and 120. The guard is the one 53-2 built: every thin-gap carry is
  substepped to its fastest face up to the grid's cap, and a capped step steps the grid down, not
  the rate (`npm run carrycap` 16/16; the governor already priced thirty at twice sixty's cells a
  step). Measured on the lab (SwiftShader): one oil drop on Classic's thin gap under a held push at
  Speed 0.3 went 0.500 as far a second at thirty as at sixty, now 1.000 (`npm run pushrate` line 5,
  red on the old ceiling); `halfstep` holds dt at thirty twice sixty's on every look, the fast one
  at the ceiling too, and `toolrate` holds Speed's share on all 50 (Speed 0.2 and 0.4 were the two
  off). What it costs, read on the lab's rocked Classic plate at Speed 0.3 (`substeps`' plate, SwiftShader,
  one second each; the fastest face's cells a step, against the carries' cap of 13.2 cells, 33
  substeps): at 128² sixty 0.9, thirty 0.8 before and 4.3 after (11 substeps, nothing capped); at
  256² sixty 5.1, thirty 7.6 before, 16.4 after (29 of 30 steps capped, 14 clamped); at 384² sixty
  11.9, thirty 14.8 before (3 of 30 capped already), 32.9 after (every step capped and clamped). No
  cell went non-finite on any. So on a plate driven that hard the Air at thirty and full Speed now
  steps its grid down (53-2) where it used to halve the pace: the guard the item named. The
  better answer is 46e-7e-3.
- **46e-7e-3 · Shipped (this PR): the carries' cap a distance a sixtieth, not a step.** 47p-7c-2w-d
  made the cap a distance on the plate (3.4% of it a step) because the CFL condition is about how
  far the liquid goes a step over a cell's width. The same reasoning says the cap belongs to a
  length of time: a step at thirty is two sixtieths, so it needs twice the substeps for the same
  liquid, and twice the substeps at half the steps is sixty's carrying a second, not more. Now the
  solver's most substeps are a sixtieth's times the step's share of one (`carrySubstepsAt(n, share)`,
  `carryShareOf`, held to [1, 2]: 67 on 384² at thirty, 89 on 512², sixty's at 120), taken each step
  from its real seconds (`stepCap`, `capNow`), with the buffers, the pairs' slots and the kernels'
  names made once for thirty's (`substepMost`, `substepPairs`); a quiet step still encodes 16 pairs.
  The governor hears the cap as a length of time (`CarryReading.capRate`, `CarryWatch.capAt(grid,
  rate)`), so halving the rate under a press that fits a second at sixty keeps the grid. Measured on
  the lab's rocked Classic plate at Speed 0.3 (SwiftShader, one second, the fastest face the same on
  both trees): 256² at thirty, 25.5 cells a step, main capped 30 of 30 steps and clamped 29, this 0
  and 0 (65 substeps at the most); 384² at sixty 14.8 cells, 16 of 60 capped on both (sixty's cap is
  unchanged); 384² at thirty 48.9 cells a step, 29 of 30 capped and clamped even at thirty's 67
  substeps (26.8 cells): its fastest face is 3.3 times sixty's, not twice (46e-7e-7). `npm run carrycap` 19/19, its new line 9 holding the cap's
  share, the governor's move (line 2's frames and press: the rate halves and 512² is kept; 18 cells,
  which do not fit a second, still give up the rung) and the wiring. Lines 2 and 3 are unchanged and
  still pass: they hear a reading without `capRate`, the cap a step at every rate, the governor's
  rule for any cap that does not grow with the step; with the renderer's reading their presses fit at
  thirty, so they no longer describe the app (the owner may retire or rewrite them, 46e-7e-6).
  What it costs: a step at thirty under a hard press can run up to twice a sixtieth's substeps, the
  same carrying a second as sixty; the governor already prices a step's measured time. Owed:
  `framecost` at thirty on a Mac (Mac only) and the Air's own read (46e-7e-2).
- **46e-7e-7 · Shipped (this PR): a step at thirty asked more than twice sixty's cells on a hard plate.**
  On the lab's rocked, pressed Classic plate at Speed 0.3 (dt 0.05 at sixty, 0.1 at thirty) the fastest
  face over one second was 7.0 cells a step at 256² sixty and 25.5 at thirty (3.6 times), 14.8 and 48.9
  at 384² (3.3 times). A flow the same a second would ask twice. So either the press and the rock lay
  more a second at thirty than at sixty, or the solve's fastest face grows with the step's length (a
  step that is not yet the same flow a second, as `pushrate` holds for a hand); read the face's parts
  (carryPeak's step, solve, u*) at both rates before 46e-7e-2 reads the Air.
  Found: neither the press nor the solve. That probe's plate slides its glass (smearX 8, the flow's
  units), and the whole cells of the glass's drift are taken out of the carries by a shift
  (driftCells, driftShift) up to DRIFT_MOST, which was eight cells a step at every rate. The slide
  is 5.7 cells a sixtieth on 128² and 11.4 on 256², so a step at thirty (twice the slide) left all
  past 8.5 in the carries. Without the slide thirty asked 1.93 times sixty's at 128²; with it 3.55.
  Fix: DRIFT_MOST is a sixtieth's and a step takes its share (`driftMostOf`, the carries' own
  share rule, 16 at thirty), the CFL bound read in time. And the app sized the slide by the step's
  whole dt (`glassSmearVec(…, dt)`): a speed in the flow's units, so twice as fast a second at
  thirty and half at 120; it takes a sixtieth's share of the dt now, sixty unchanged. Lab after,
  fastest face mean a step over one second, sixty → thirty: 128² 1.56 → 2.95 (1.90x, was 5.54,
  3.55x), 256² 5.85 → 11.86 (2.03x, was 19.84, 3.39x; the largest 6.97 → 13.69, 1.96x, was 21.7).
  `npm run driftrate` 3/3, its control (the most a step at every rate) 3.56x.
- **46e-7e-6 · Found (46e-7e-3): carrycap lines 2 and 3 hear the cap as it was.** Their press (11
  cells on 512² at sixty) caps at thirty only with a cap a step at every rate, which the renderer
  no longer hands; the rule they hold is still the governor's, read for such a cap. Rewrite them on
  a press that does not fit a second (line 9 has one, 18 cells), or retire them for line 9: the
  owner's call (a check's input).
- **46e-7e-4 · Shipped (this PR, with 46e-7e-5): `pushrate` line 1 was red on main.** A hand held on a thin gap moves
  the liquid 1.311 as fast a second at 120 as at sixty (bar 10%; thirty 0.956), on main ae9d075
  and on 46e-7e's branch alike (the step's ceiling is not reached on that line: dt 0.02). 46e-7b
  read it within 10% on 2026-12-09. Bisected on the lab (SwiftShader, line 1 alone, 128²) over the
  211 commits since 46e-7b: 1.002 up to 00e8497, 1.308 from a7a00f7, 38w-19a (#1458), which made the
  velocity's Jacobi store (`storeRound_rgba16float`, the viscosity and heat sweeps) round a velocity
  under the least normal half float (6.1e-5) to its nearest subnormal instead of flushing it, as
  SwiftShader's `quantizeToF16` does. Line 1's hand (0.01 a step) makes a mean flow of about 1e-4,
  so much of its field is in that range, and the 1.002 its bar was set on was partly the flush.
  The flow between two glasses at this size is linear in the push (Darcy), so its ratio should not
  move with the push; it does: 1.308 at a hand of 0.01, 1.023 at 0.1 (30/60 0.985, sixty's push at
  thirty, the control, 0.498), 1.122 at 1.0 (where the flow's own carry starts to count). Dithered
  rounding in the Jacobi store did not move it (1.291), so it is not that pass stalling under its
  rounding. The likeliest reading, not yet shown: the lab's other velocity stores still flush a 1e-5
  velocity (SwiftShader's own conversion to a half) while this one keeps it, so line 1 reads the
  lab's rounding, not the hand. Fix, the owner's call (a check's input): line 1's hand at 0.1, out of
  the subnormal range, or keep 0.01 and first make every velocity store agree on subnormals (46e-7e-5).
- **46e-7e-5 · Shipped (this PR): do the solver's half-float velocity stores agree below 6.1e-5?** On
  the lab the Jacobi store keeps a subnormal velocity since 38w-19a; whether the rest (advect,
  project, the thin gap's drive) flush it on SwiftShader, and whether Metal keeps them all, is
  unmeasured. A slow flow's tail (a liquid coming to rest) lives there. Read it on the lab with a
  field of known subnormals through each kernel, and once on a Mac.
  Found on the lab (SwiftShader, a row of known half floats through a load, a store, a linear
  sample, f32 arithmetic and quantizeToF16): every load, sample and store keeps a subnormal as its
  nearest (ties to even); quantizeToF16 alone flushes it. So the stores agree; what did not was the
  thin gap's read-back. hsGradient stores each cell's velocity (the mean of its two faces) with a
  plain store, and the forces' ask (FACE_STAR's fsAsk), the ride laid on a face (THIN_FACE's
  tfCell) and the air edge's (cellFromFlow) took the cell's velocity less that mean "as stored",
  worked out with quantizeToF16: under 6.1e-5 the store kept it and the read-back said zero, so a
  slow cell nothing pushed asked its whole velocity again every step, twice as often a second at
  120. 46e-7e-4's "likeliest reading" was backwards: before 38w-19a the viscosity's store flushed
  too and hid it. Fix (`src/gpu/wgsl/halfStore.ts`): the store is handed its nearest half float
  already, which any adapter's conversion keeps exactly, and every read-back rounds the same way.
  Lab after: a slow push (1e-5 a step) moves 0.978 the share of a fast one (1e-2), main 3.72, and
  20 steps after letting go both are at rest, main still moving 0.36 (slow) and 0.049 (fast) of the
  held flow: a liquid never came to rest. `pushrate` line 1 with its hand unchanged: 30/60 0.995,
  120/60 1.002 (main 0.956, 1.311), so the hand's size no longer needs the owner's call.
  `npm run halfstore` 3/3, its control (main's store and read-back) fails line 3.
- **46e-7e-5b · Found (46e-7e-5): the Mac's half of halfstore.** On Metal a store rounds toward
  zero (pressure.ts's jacobi note), so there the old read-back could differ by a step of the half
  float at any size, not only below 6.1e-5. With the store handed an exact half the two agree on
  any adapter; `npm run halfstore` line 1 on the Air's Metal (and a before/after of a slow flow
  coming to rest there) is owed.
- **46e-7e-8c** *(Claude Code; XS)* `toprung` writes one `toprung.json` whatever `--display` says,
  so a second run overwrites the first; and on the MacBook Pro both `toprung` and `framecost` warn
  the headed window opened at 1512×826 on a 1512×993 screen, not full screen.
- **46e-7f · Found (46e-7b, 2026-12-09): a hand's push on the old plate.** Off a thin gap a
  velocity lasts the step it is laid in, so a hand's push there is a speed, not momentum: sized
  by the step's share it flows 1.79 of sixty's at thirty and 0.60 at 120 (the lab, 46e-7b's
  probe). No look runs the old plate (Thin Gap is on in every one), so the hands keep the thin
  gap's rule; if the old plate is kept, lay its pushes at sixty's size every step at any rate
  (throws included), and hold confinement there to a measure of its own (held, 0.78 at thirty
  and 1.27 at 120: it grows with itself).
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

- ~~**46h · A ride and a fade still render the whole shell** (M; 14u names the fade). A MIDI
  fader tells React ten times a second and a Go fade thirty, each a render of every desk
  panel: 14.3 ms on the owner's Mac, more than half of it the commit (React 19 updates every
  DOM element under a component that rendered). No component under `src/components` is
  memoised and `App()` hands the desk about a hundred inline closures, so nothing below it
  can bail out. The build: the desk's panels behind `memo` with stable props (the handlers
  through one ref'd table), so a setting that moved renders the control that shows it.
  Check to write first (Claude): `renders`' fader phase holds `work` (components rendered a
  second) to a bar an order under main's, as 46f's lines do for the band.~~ **shipped (#1203, landed by #1311)**
  (`src/app/useDeskHandlers.ts`, `src/components/desk/deskEqual.ts`, `React.memo` across
  `src/components/desk/`, `src/components/phone/`, `src/components/ui/`,
  `src/components/SettingsPanel.tsx`, `MixerPanel.tsx`, `VideoShelf.tsx`,
  `settings/controls.tsx`, and stable hook outputs in `useFilm`/`useListen`/`useRecording`/
  `useRowFades`/`useCommandPalette`/`useWakeLock`; `App.tsx` `151,826 → 150,077` B). Measured
  on Mac GPU against `origin/main` (`add8af585`): `npm run renders` 10 Hz fader laptop `work`
  `7755.0 / 7759.1 → 449.1 / 449.6 components/s` (`reactMs` `83.36 → 27.50 ms/s`), phone
  `work` `679.4 / 679.6 → 270.5 / 279.6 components/s` (`reactMs` `16.11 → 12.29 ms/s`); 4 s
  Go crossfade `work` `24623.5 → 6509.5 components/s` (`reactMs` `172.64 → 103.26 ms/s`).
  **Open:** check owed — tighten `renders`' fader bar and add a Go fade phase in
  `scripts/renders.mjs`.
  Landed by a re-carry of #1203 onto main (#1311), which fixed its review's
  three stale panels (Songs/Sequences clocks, Simulation's tier lock, the phone's settings
  list and Tabs) by turning section and phone comparators round: a body skips a render
  only for a setting another panel claims (`sameSettingsBut`), held by `npm run deskmemo`.
- **46i · State nobody reads, set many times a second** (S, partly shipped in 50g): ~~`useFilmSense` sets
  `{energy, ms}` every 150 ms though the App reads only its ref~~ (shipped, 50g); `useSceneCamera` sets its
  readout every 120 ms though only Settings' Room section shows it; ~~`ControllerSurface`
  forces a render every 120 ms while open with nothing lit~~ (shipped, 50g: replaced by a `[lit]` expiry timeout). Seven to fifteen renders of the
  shell a second while a film or the room camera is on. Check: a film phase and a
  fake-camera phase in `renders`, the App still.
- **46j · The frame's own garbage** — **Shipped** 2026-12-17, #1669 (`docs/plan/log/2026-12/17-46j-frame-garbage.md`). (S each, M in all; the profile's top allocators with the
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
  - ~~*Fourth call site (`fillPlateUniforms`, `src/gpu/uniforms.ts`, `src/gpu/plateUniforms.ts`):*~~ **shipped** (`53-13`): `UniformPack.setAll` writes directly from `ArrayLike<number>` without `Array.from`/spread, `UniformPack.set`/`setAt` take up to 4 scalars without allocating a rest array (`arguments` fallback beyond 4), and `fillPlateUniforms` reuses module-level `magsScratch`/`mixGradeScratch`/`BLEND_MODE_MAP`/`LED_MODE_MAP` and memoises `mixPositions`/`mixGrade`/`sideLampColour`/`sideLampPlace`/`ringGel` (`42,184.8 → 1,971.5 B/call`, `0 gc`, `48 presets: 0 diffs` vs `origin/main` `0cbac9bf`; `samelook` 0.00%, `framegroups` 9/9, `plate` 52/52). **Open:** check owed — add a `fillPlateUniforms` line to `npm run eargc`. Remaining `46j` sites tracked under `53-13-1` and `53-13-2` (`docs/plan/53-speed-then-visuals.md`).

- **46j-2c** (S, open): Swap `src/lib/vortexFilaments.ts` (`ringLength`, `relay`, `ringRadius`) to `hypot` / `hypot3` once `56-1b-2` (curved-segment kernel) removes the thin-core `a = R/22.5` instability in `npm run vortexrings` `(b)`.
  - 2026-12-19, #1778: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #1822: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #1937: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #2006: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #2097: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #2332: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
  - 2026-12-19, #2035: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.

- **46l · Taps the display takes and throws away** (S each): the milk's five taps a layer
  where the lamp ground is off (ten a pixel on Classic); the ferrofluid dome's curvature
  loading again the four neighbours it holds; the projector's `scene` sample overwritten
  when the surface is not the wall. `samelook`, `lamp`, `spikes`, `ferrolook`, `wall`.
- ~~**46m · Tank and the lamp's boil compile on the frame that turns them on** (S):~~ **shipped** (`TankPlate.prepare` in `src/gpu/tankPlate.ts`, `prepareTankDraw` in `src/gpu/tankDraw.ts` + `src/gpu/plate.ts`, `preparePlateBoil` in `src/gpu/lampBoil.ts`, `air boil` in `src/gpu/air.ts`, and `prepareAirCarry` (`bodyAdvectSubAir`/`bodyAdvectPairSubAir`/`bodyAdvectThinAir`/`airShed`) in `src/gpu/prepare.ts`, all with `later = true` so Classic's opening count stays unchanged; cold-cache 3 s Tank/boil frame gaps dropped to `16.8 ms` (`builtOnFrame=0`), `samelook` 0.00 %, `wgsl` 224/224, `tankgpu` 24/24). **Open:** check owed — `startup`-style line turning Tank then boil on after the opening and counting none built on a frame.
- **46n · Device calls a frame can lose** (S each): ~~up to eight `queue.submit` a frame (the
  readback's and the probe's into the frame's encoder~~ **shipped 2026-12-08**: the stage's
  `riders` carry each solver's readback before the picture and the flash guard's probe after
  it in the frame's own encoder and submit (`FrameRider`, `frameRider`/`armRide` in
  `gpu/fluid/reads.ts`, the probe's `arm`/`after`/`submitted`); a read asked and not carried, a
  new solver's first and every read after `forgetReadbacks` go in their own submit as before.
  `npm run submits` (new, browser4) counts the built app's submits a frame by encoder: Classic
  with the guard on and Poster, 0 readback and 0 probe submits in 46 frames, the downsamples
  before the picture's render passes and the probe after them, no probe with the guard off,
  no GPU error and no counted submit to a lost device, a Classic frame only its steps, its
  flushes and itself (at most 3); 5/5, and red on a copy with the probe before the paint and
  no `armRide`. Before: the readback a submit of its own
  on every frame that read and the probe on every frame; `npm run framereads` 23 → 27 lines
  (carried, not carried, after `forgetReadbacks`, and the carried probe reading what its own
  measure reads of the last frame's picture, bit for bit; each read lit and moved). `eargc`
  also holds `lay`'s reads of volume, wander, bottle and drops on a list handed again. **Open 46n-b:** the deltas' flush into the step's encoder needs
  its own copy of `sim`; **46n-c:** the pad's picture and NDI's grab (`WebGPUPadGrab.grab`)
  still submit on their own while a remote or NDI asks; **46n-d:** in a cloud box the app's
  mapped reads under Xvfb never land (the instance is lost: `mapAsync` aborts), so `submits`
  cannot ask the app's probe for a luminance; its lab twin does; the flash guard's probe encoding both dispatches with every ring slot busy and
  making its args and groups again each frame; the post chain writing its uniforms up to
  three times before one submit; `readbackAsync` rewriting the 224-byte `sim` (with H2c-7);
  ~~`activeMat` (two grids, never read or written) and `chem` allocated with chemistry off~~ (shipped, 50g: 10 MB per solver layer at 512²);
  the aux target stored where nothing reads it (`storeOp: 'discard'`, an interim to H2c-6);
  derive drawn on frames H2c-9 skips the pack; `packDye` and `packVel` as one kernel.
  `framereads`, `framegroups`, `encode`, `samelook`.

- **46n-pour**: after #1828, `npm run submits` counts 11 (cloud) to 24 (CI) `pour` submits in the Classic frames it watches; none on 81fa0c1 or f4eacd3. The 46n line was already red before (add liquid drop and add mix submits, CI on a33c74c 12-20), so #1828 adds to a red, it does not start one. Likely the early `syncLook` before the first grid opening a held rung, which lays the look again on a new solver inside the counted window.
  - 2026-12-25, #2332: (2026-12-25, no code changed): blocked on non-reproduction on `origin/main` (`a33d89060`) and the suspected `syncLook()` cause being a no-op in `scripts/submits.mjs`. Local Air Metal (`SUBMITS_DEBUG=1 node scripts/submits.mjs` on `a33d89060`): `ok   46n: a Classic frame submits only what it needs, its steps, its delta flushes and itself (step, deltas, frame), one frame submit, at most two steps (SwiftShader steps about once a frame) and a flush a step and one more, and Poster's hands flush — nothing else over 24 frames; at most 3 a frame; Poster flushed 24 times`, `5/5 checks passed`. Nine of nine completed CI runs since `5a4c720` (12-21..12-25, including five consecutive Linux SwiftShader `sweep.yml` runs `51439478846`, `51607352183`, `51636812529`, `51717953009`, `51743820098`) also passed `5/5 checks passed` with `nothing else` and `at most 3 a frame` (Classic `pour` only appeared in `f568c4c` run `50682940784` job `156392691161`: `also pour 24, add liquid drop 2, add mix 1 over 23 frames; at most 18 a frame`, while `a33c74c` run `50605813243` job `156150933610` before #1828 had `also add mix 2, add liquid drop 2 over 23 frames; at most 7 a frame`, and `5a4c720` run `50717773012` job `156524902145` had `pour 6` only in Poster). In `scripts/submits.mjs`, `browser.newPage()` starts with empty `localStorage` and `?look=classic` sets `OPENING_LOOK = 'classic'` (`src/app/shared.ts:144`), so `syncLook()` at `src/engine/frame/loop.ts:172` returns immediately (`look === currentLook === 'classic'` in `src/engine/governor.ts:189`), and `attachSolver()` (`src/engine/start.ts:416`) never calls `layPlate`, `doseLiquid`, or `pour`; reverting #1828's `syncLook()` would break `47p-7c-2x` without fixing anything. Classic leaves Evolve on (`automateRate: 0.06`, `src/presets.ts:75`), which can occasionally trigger `drop` + `doseLiquid` during the 23-frame window; if a deterministic 0-extra-submit Classic window is wanted, a Claude Code PR should decide whether to add per-frame logging or freeze Evolve in `scripts/submits.mjs` (or capture a fresh SwiftShader repro of `at most 18 a frame`).
  - 2026-12-25, #2150: (2026-12-25, no code changed): blocked on non-reproduction on `origin/main` (`a33d89060`) and the suspected `syncLook()` cause being a no-op in `scripts/submits.mjs`. Local Air Metal (`SUBMITS_DEBUG=1 node scripts/submits.mjs` on `a33d89060`): `ok   46n: a Classic frame submits only what it needs, its steps, its delta flushes and itself (step, deltas, frame), one frame submit, at most two steps (SwiftShader steps about once a frame) and a flush a step and one more, and Poster's hands flush — nothing else over 24 frames; at most 3 a frame; Poster flushed 24 times`, `5/5 checks passed`. Nine of nine completed CI runs since `5a4c720` (12-21..12-25, including five consecutive Linux SwiftShader `sweep.yml` runs `51439478846`, `51607352183`, `51636812529`, `51717953009`, `51743820098`) also passed `5/5 checks passed` with `nothing else` and `at most 3 a frame` (Classic `pour` only appeared in `f568c4c` run `50682940784` job `156392691161`: `also pour 24, add liquid drop 2, add mix 1 over 23 frames; at most 18 a frame`, while `a33c74c` run `50605813243` job `156150933610` before #1828 had `also add mix 2, add liquid drop 2 over 23 frames; at most 7 a frame`, and `5a4c720` run `50717773012` job `156524902145` had `pour 6` only in Poster). In `scripts/submits.mjs`, `browser.newPage()` starts with empty `localStorage` and `?look=classic` sets `OPENING_LOOK = 'classic'` (`src/app/shared.ts:144`), so `syncLook()` at `src/engine/frame/loop.ts:172` returns immediately (`look === currentLook === 'classic'` in `src/engine/governor.ts:189`), and `attachSolver()` (`src/engine/start.ts:416`) never calls `layPlate`, `doseLiquid`, or `pour`; reverting #1828's `syncLook()` would break `47p-7c-2x` without fixing anything. Classic leaves Evolve on (`automateRate: 0.06`, `src/presets.ts:75`), which can occasionally trigger `drop` + `doseLiquid` during the 23-frame window; if a deterministic 0-extra-submit Classic window is wanted, a Claude Code PR should decide whether to add per-frame logging or freeze Evolve in `scripts/submits.mjs` (or capture a fresh SwiftShader repro of `at most 18 a frame`).
- ~~**46p · The remote's whole snapshot, serialised every 80 ms with no phone** (M):~~ **shipped** (`src/app/remoteSnapshot.ts`, `src/app/useRemote.ts`, `src/hooks/useRemoteLink.ts`, `src/lib/remoteProtocol.ts`, `src/components/RemoteControl.tsx`, `server/remote-server.js`, and lazy `subscribe*`/`read*` store exports in `src/app/*Now.ts`, `src/lib/liveShow.ts`, `src/lib/liveStandby.ts`): nothing is subscribed to, built, stringified, or sent while no peer (phone, assistant, or TV) is connected; once connected, `diffRemoteState` sends versioned deltas (`applyRemoteState` on `RemoteControl`, relay `displayStates` cache serves late-joining peers a full snapshot once and translates for legacy/assistant peers, preset/set/song/bench/sequencer lists keep stable references across settings changes). Measured 30 s with the simulated band + fader sweep (`scratch/measure-46p.mjs`): with no phone connected `301` → `0` snapshots stringified/sent (`17.90 ms` → `0.00 ms`, `7,070,180` → `0` bytes); with one remote connected over 15 s `234,837.7` → `848.4` bytes/s (`19.70 ms` → `1.10 ms` stringify). Landed by Claude Code as the PR that "lands #1205", with the three problems of the 12-06 review fixed: the phone folds each state message outside a React updater (StrictMode ran the old updater twice and dropped deltas it recorded as applied), a removed setting or state part goes as a whole snapshot (a delta only adds, so a dropped key stayed on the phone and in the relay's copy), a released slider's own value is let go a second after the finger lifts if the laptop never echoes it, and a phone that drops a delta asks the relay for a `resync`. Check `npm run remotedelta` (30 lines, node only: the protocol, the phone's fold, the laptop's real builder, the relay; its first 18 lines were 6 red on #1205's own head). **Open:** 46p-2, the idle line (no state built, stringified or sent with no peer) as a check: the branch measured it with a throwaway script, `301` → `0`, and only the relay half is asked by `remotedelta`; the released slider let go after a second (`releaseLater` in `RemoteControl.tsx`) has no check either, and wants one in `npm run phone`. 46p-3: with two display tabs open each numbers its own versions and the relay keeps one copy (the last display added), so a phone answering one display's deltas with a resync is served the other's state; a delta should name its display and the relay answer from that display's copy (the resync is held to once a second per phone meanwhile, so this costs at most one whole state a second, not one a frame).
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
  2026-11-13; shipped 2026-12-14, each line green on main and red on a planted fault:
  (1) `npm run renders` holds Settings → Sound's room readout alive on the laptop and the
  phone, its text and bar read every frame through Recalibrate room's three seconds, 10.0
  to 10.7 moves a second against a floor of 5, 0.0 with the readout frozen (the band alone
  moves it 1.0 to 3.0 a second, too few for a floor); the overlay's meters went with the
  overlay (49c-2), so their half is void; (2) `npm run liquidsgpu` pours a drop of body beside dye under one push,
  and its centre travels with the dye's within 30% on the open plate, the pressed carry and
  the thin gap: 8.45/8.24, 8.60/8.61, 9.92/9.89 cells, 0.00 on each with the liquids'
  carry skipped; (3) `npm run encode` counts the pressed plate's branch, 4 more dispatches
  with a liquid poured (2 with it skipped); (4) `renders`' work counter counts a mount, a
  leaf remounted on every reading reads 100.9 a second (main's counter: 11.0, green)).
  What was asked: (1) Nothing holds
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
  - 2026-12-17, #1657: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #1698: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #1772: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #1792: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #1822: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #1937: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #2006: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #2097: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #2332: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
  - 2026-12-17, #2035: Their Mac reading is queued in   `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.

- **46u-b** (S, open, Mac): on the Air at `6bc42b922` comet and saffron-lace now read the lean
  display equal to the whole one, but the full table has three others off: milk-marble (plate, 3
  of 35 effects kept) 1 of 102400 bytes, red-cabbage (plate, 5 of 35) 1 byte, roy (closeup, 2 of
  35) 3 bytes. Same question as 46u: which gate's folding moves Metal's sum.

- **46e-8**: Classic on a 144 Hz screen gives up steps and grid where drawing fewer frames would do.
  With a second frame waiting, the replay draws Classic at 143 frames a second and steps it at sixty,
  which is 1261 ms of GPU work a second, so the lag passes two refreshes and the governor goes to
  512²@1 at 30 steps/s at 4.0 s and to 384²@1 at 8.5 s. One at a time, fewer frames are drawn and it
  moves nothing. Between 60 and 143 frames a second there is a rate that fits; the draw rate should give
  way before the step rate does. Only the replay has seen it; no 144 Hz screen is in use here. S.

- **46v-5** (S, open): `src/engine/frame/draw.ts` makes a new `(label) => ...` for `splatParticles` on every frame
  the stages are timed: the same shape as 46v-4, outside this change's files.
  Keep one arrow beside it, as `FluidFields.particleTiming` does.

- **46v-6** (S, open): the step still samples 0.89 KB a step. Break it down by line (the
  sampler counts what V8 inlines into `step` as the step's own) and cut what is a list or a
  function; a boxed number may be all that is left.
