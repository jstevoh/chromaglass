# Archive: 46. The quality and efficiency hunt: a faster opening, no dropped frames, the look kept

The closed items of [`docs/plan/46-quality-efficiency-hunt.md`](../46-quality-efficiency-hunt.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Items

- **46-0 · The guards** (**shipped**, this PR): `npm run samelook` (the look kept, above;
  controls every run on Classic and Roy: the same tree twice byte for byte, the two trees'
  bundles differing exactly when src/ does, a rounding-sized change passing, and a coarser
  grid, half the picture's pixels, a tenth slower flow and Ferro Paint's magnet off each
  failing) and `openingtime --bar --owed=count` in Measure's browser2 part, on software WebGPU (Classic
  asks WebGPU for at most 52 pipelines before its first step, main 66; owed until 46a). Reviewed by a skeptic
  pass before merge; what it found and was fixed is in the PR.
- **46a-2 · A smaller display: shipped by 14v-12** (2026-11-14, a Claude thread, not
  Antigravity's: the owner's report of a thirty-second start on a phone). The opening
  compiles the display with only the effects its look can reach and builds the whole one
  behind the show; every look the same bytes (`npm run leandisplay`). Story in
  `docs/plan-shipped.md` §14v-12; what is left of it is 14v-14 and 14v-16.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46f · The ear's view and the desk's clock render themselves, not the shell**~~
  (**shipped**, `npm run renders`: components rendered a second with the band 5,840 → 11 on
  the laptop, 714 → 0 on the phone; no sound 531 → 1 and 65 → 0; story in
  `docs/plan-shipped.md`).
- ~~**46g · The poured liquids' fields are carried only once something is poured**~~
  (**shipped**, `npm run encode`: a thin-gap step 400 dispatches, direct and indirect, → 334,
  the open plate 500 → 494, and a liquid poured brings its carries back; `physics`,
  `liquids`; with it 14ab-11's first parts, the uploads of a step with bubbles or music
  1.33 MB → 0.04 to 0.24, and the liquids' step asking for no flush at all; story in
  `docs/plan-shipped.md`).
- ~~**46r · Three writes in one step shared the args name `'current grid'`**~~ (**shipped**
  with 15e-1, `npm run argnames`; story in `docs/plan-shipped.md`, "15e-1 (met again as
  14ab-16) and 46r"). 46r-1, above, was found with it.

## Items

- **46a · A faster opening** (**shipped** — story in [`docs/plan-shipped.md`](../plan-shipped.md#46a-a-faster-opening-2026-11-14)):
  Classic's opening ledger cut from 67 to 52 pipelines (WebGPU calls before the first step
  cut from 68 on main to 54–57 with `later` builds starting ahead of step 1; down from 66
  WebGPU / 65 ledger before `heatPack`/`heatUnpack` landed on main), via five back-to-back
  kernel fusions (`deltaFold`, `forcesB`, `grainStep`, `decay`, `packVel`), direct `cpuMulTex`
  sampling in `deltaFold` (keeping `cpuDyeTex`/`cpuVelTex` upsampling), `enc.clearBuffer` in
  `clear()` (keeping `mgZero` in `hsCycle()`), `velScratch` freeing `scaleDye:dye`, and
  deferring `jacobi:dye`, `airGiveSub:thin`/`airGiveThin:thin`, `beadDrops`/`beadHoles`/`beadFinish`,
  `packDyeBodies`, and `output` behind the opening (`later`). Removed `--owed=count` from
  `scripts/checks.json` (`openingtime --bar` still prints 54 > `OPENING_MOST = 52` because all
  52 ledger pipelines are drawn in Classic's first 40 steps after `#811` and `prepareShow` starts
  `later` before step 1 — flagged for `46-3`); `samelook` 0.00% diff across all 6 looks,
  `physics` 20/20, `thingap` 16/16, `argnames` 9/9, `liquidpush` 9/9, `dropcolour` 4/4, `videoflow` 24/24.
  Main's deploy open shard startup first-step time (was 15.48 s) to be recorded after merge.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46k · `dyeDisperse` runs as an exact no-op where diffusion is zero**~~ (**shipped**,
  `disperseDye` and `disperseWanted` in `src/gpu/fluid/passes.ts`: gated on `bodies || dm > 0
  || (kappaT > 0 && dispCells > 0)` so Classic and the other looks with Diffusion Rate at 0
  and no Oil Bodies skip the full-grid dispatch; Oil Bodies stays outside the gate because
  `bodyUnspread` clamps `dye` against `oilDye` after `slump` and `decayDye`; `samelook`,
  `physics`, `encode`; story in `docs/plan-shipped.md`).

## Items

- **46b · The frame budget's written items** (Antigravity): H2c-7, H2c-labels, ~~H2c-6~~ (shipped, 2026-11-13), ~~H2c-9~~ (shipped, 2026-11-26, 19ak-24a), ~~H2c-8 and H2c-5~~ (**shipped**: `encode` cleared `h2c5` and `h2c8`, `samelook` passed), then H2c-2 once H2c-3 and H2c-1 merge. Each
  takes its id out of its owed line and carries `same-look`; H2c-5 (first-order velocity) is
  a physics trade and ships only if `samelook` stays green.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46o · Song ID listens and matches on the page's thread**~~ **retired with Song ID (2026-11-27)**: the owner retired automatic song identification, so nothing captures or matches any more and the hitch is gone with it; the brief was pulled from Antigravity's queue. The item stands for the day Song ID comes back from `archive/song-id/` (M): every six seconds with a
  local library, a new AudioContext and a ScriptProcessor for four seconds, then the match
  (a 192k-sample resample, about 86 FFTs) in one block. Into the ear's context by a worklet
  and the index's worker. Check: long tasks over 8 ms in 30 s with the band and one track.

## Items

- **46e · 120 Hz frames** (**shipped** 2026-11-28 with 52-12: the governor's missed step is a
  frame interval owing a step and a half (`MISS_STEPS` 1.45 in `src/lib/governor.ts`) or a frame
  that drew two steps, not 25 ms; `120hz` out of `--owed`, `npm run rungs` 155/155 with 46e-5
  owed, was 149 and two owed. The check-skeptic's first read found the first line, a step and a
  quarter, gave sixty up on an on-time 144 Hz plate; the 46e-3 lines below hold it. Poster at 120 Hz, the 18
  replays: steps skipped after the opening 1135, 31, 362, 20, 37 and 18 on six of them → 0 on
  all; sixty given up at 4.0 s on every one, was 4.0 to 60.0 s or never. Every control the
  same, so nothing is spent from the picture. Not yet seen on a real 120 Hz screen: the owner's
  ProMotion laptop arrives in December, 46e-2 records its stamps): 14aa-5. The real step clock and
  governor (and the draw gate, one clock) replayed on a 120 Hz screen with the 60 Hz
  replay's machines, at two stamp scatters (none, ±0.05 ms). On main, Poster's costs at one
  miss in eight give sixty up after 13.5 s, 60 s or never with regular stamps (1135 steps
  drawn two to a frame in three minutes on one seed), 4.3 to 12.1 s at ±0.05 ms, where 60 Hz
  gives it up at 4.0 s: a frame that holds the loop three refreshes is exactly 25.0 ms at
  120 Hz, and `frameMs > MISSED_MS` does not count it. Owed: no step skipped and at most 1 %
  of images held off a step's time after the opening, and sixty given up within 6 s.
  Controls (green on main, so the fix cannot spend the picture): every machine even at
  60 Hz; the light, Classic and feather plates even at 120 Hz and making the same moves as at
  60 Hz; Poster never below its 60 Hz picture; the replay's catch-up cap read from the
  visualizer. A governor with every line halved fails them. Two sketches pass (a miss past
  1.25 steps, `antigravity/46e-proof-throwaway.diff` in the project's shared files; or
  `frameMs >= MISSED_MS`); which is right is the build's to argue. The build takes `120hz`
  out of `--owed` in `scripts/checks.json`. Brief row: queue once Antigravity's credits are
  back (not queued).
- ~~**46e-3**~~ **Done (#1103).** **Found:** other refresh rates are not replayed: at 144 Hz three refreshes are
  20.8 ms, under any 25 ms line, and the step clock does not snap (not a whole ratio).
  **Replayed** 2026-11-28 with 46e (`rungs-120.mjs`, 90, 144 and 165 Hz): no plate on a lower
  rung than at 60 Hz, none skipping a step at 90 or 165 Hz, the light and feather plates making
  their 60 Hz moves, and a governor fed on-time 144 Hz frames of two and three refreshes keeping
  sixty. Found by it: on main's 25 ms line, 165 Hz kept sixty for Classic and Poster while drawing
  1275 and 535 steps two to a frame in three minutes; now 0 (they give sixty up at 4.0 s).
- ~~**46e-5**~~ **Shipped (#1122).** **Poster at 144 Hz skips no step** (`npm run rungs` 159/159, `144hz`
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
- ~~**46e-4**~~ **Shipped (#1122).** **120 steps a second on a 120 Hz screen.** `STEP_RATES` is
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
  the more accurate physics; or the display drawn between two steps' fields. The owed replay
  of the step clock and governor with a 120 rung is 46e-3's (`rungs-120.mjs`), and the read
  of the solver's per-step constants for any that assume sixty is 46e-7. 50f's to spend once 50d frees the frame.
- **46e-7 · Found (46e-4's read, 2026-11-29): what the frame loop does a step, tuned at sixty.** **shipped** (2026-12-08, `npm run toolrate` 16/16; main reads 120/60 about 2 on its eleven tool and Evolve lines, the Pour's throw 0).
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
  **What shipped.** The move was 50c-7b/7c (the step loop is `src/engine/frame/`), so one PR.
  A throw (the Spray's dozen drops, the Splatter's five, the Streak's brush) is thrown once a
  sixtieth (`everyDue`) and stands for that sixtieth (each lay function's new trailing
  `seconds`): drops a second, their size, colour, heat, liquid and push are sixty's at 120. The
  Pour's throw along the hand is a step's share (`layPour`'s and `streamMomentum`'s `share`).
  The held dropper's drop and the gesture readout count sixtieths (`everyDue`, six and 15 a
  second). Evolve's dice and the music's air are a chance a sixtieth times the step's
  sixtieths (`chanceIn`: the events a second, not the Poisson chance of one or more, which read
  1.020 on Evolve's drop), its stroke 1.6 cells and `left` in sixtieths. `chemDt` and `evolveDt`
  read Speed over the step's share (`speedShare`, `chemDtOf`): the chemistry's deposit was
  halved twice at 120. `liquid.stir` takes the hand's strength and the step's seconds (a pull
  1 − (1 − w)^(60 dt)). The old plate's Turbulence push is `perSecond`'s (a thin gap's stir is a
  stream function, left). Found and fixed on the way: `blowStep`'s "still" was 0.75 cells a
  step, so at 120 a hand at 45 to 90 cells a second read as held (the Pour lost its throw, a
  slow Blow made the straw): now 0.75 a sixtieth. Sixty is byte for byte as it was (the toolrate
  column at sixty is the same on both builds). Left a step, on purpose: the dye sharpen and
  `GRID_DAMP`, which answer a step's own numerical error (advection's softening, the
  pressure's checkerboard) made once a step, so a fixed share a step holds the same balance at
  any rate (a share a second would let the checkerboard grow twice as fast as it is taken out
  at 120).
- **46e-7b · Thirty's amounts and pushes (shipped 2026-12-09).** At thirty a step is two
  sixtieths but `fineShare` never passed one, so the Streak's, Spray's and Splatter's throws, the
  Pour's push, a stream's colour and heat, a press's count toward its rim and the dampings laid
  half a second what sixty does (the Air steps at thirty under the band), and since 46e-7 rolled
  Evolve's dice twice a step there, a fast look's Evolve drop and the chemistry's deposit were
  twice the dye a second (`speedShare` read twice the Speed). `stepShare` (two at thirty) sizes
  them now; a sixtieth's throw is thrown twice a step at thirty (`dueCount`), the first where the
  hand was half a step before. Judged on the lab's GPU solver (`npm run pushrate`): a hand's
  push on a thin gap is momentum the glass takes in real seconds, and doubled it flows 0.995 of
  sixty's at thirty (0.498 before). The solver's own pushes (confinement, Vibration, Rain Drip,
  the old plate's Turbulence) are not pushes but speeds (`hsPrep` reads them over the step's
  real seconds, and the old plate keeps a velocity one step), so they are held at every rate:
  46e-4 had halved them at 120, where Vibration flowed 0.49 of sixty's on a thin gap and 0.52
  on the old plate (held, 1.01 and 1.01; Rain Drip 0.52, held 1.00). `npm run toolrate` 31/31 and `halfstep` 9/9 hold
  thirty beside 120.
- **46r-1 · The step's shared uniform written once (shipped 2026-12-09).** The solver's `sim`
  uniform is one buffer every dispatch binds, and 31 places wrote all of `simF` to it: the
  step's own write (`writeSim`), a lab check's `rawSim` written again on top, and every pour,
  fill and read, which set the grid's sizes (a pour its `dt`) and wrote it whole. Watched at the
  queue in the lab (`npm run argnames`, its three `sim` lines; four plates, ten steps each with
  pours at the step's dt and another, a liquid drop, the oil, a species read, a field read, a
  gel, a chemistry step and a `rawSim`), no submit on main saw two different values but
  `rawSim`'s, which is meant to win: nothing read a stale value. Each other write either left the
  step's numbers as they were or went out with its own submit before the next. The hazard was
  structural, so it is closed the way `argWrite` closed 46r's: one path, `simWrite` (core.ts),
  which writes only when the bits differ from what the buffer holds, and `rawSim` folded into the
  step's one write. Writes on the watch's plates 19 → 11 (one a step, one for the pour at another
  dt). Cost: a 60-word compare a call; saved, eight `writeBuffer` calls of 240 bytes in that run
  (in the show, every read rider's and fill's). `fluid.ts` 101,135 → 101,085 bytes.
- **46e-7c · The music's air a chance a slug (shipped 2026-12-09).** Found as "the air rolls
  every step, not on a kick" (46e-7, 2026-12-08), and that was a misread: `stepMusic.ts` empties
  `musicDropsRef` at every step's start (since #1258), so the dish sees drops only on the step a
  slug of the bloom cord fell, one a kick's hit. What was wrong was 46e-7's own fix, made on the
  every-step reading: a chance a sixtieth (`chanceIn`) on an event that comes once a hit at any
  step rate, so the air a slug was 0.45 at sixty, 0.225 at 120 and 0.9 at thirty. Now
  `musicAirRolls` is 0.45 × Bubbles × Drive a slug, sixty's draws unchanged. `npm run toolrate`'s
  air line plays Classic's bloom cords on the real hands (lib/areaCords.ts) for two minutes at
  120 BPM: 240 slugs at 30, 60 and 120, air 0.93 a second at each (0.467 a slug); 46e-7's roll on
  the same slugs reads 1.82 / 0.91 / 0.42, the line's control.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46h-2 · A settings section that reads another section's knob can still go stale** (S).
  `sameSettingsBut` skips a setting claimed by another panel, so a control a section shows
  or greys on a *different* section's knob (a cross-section gate) redraws late unless that
  knob is in the section's embed list in `deskEqual.ts`. `npm run deskmemo` scans the
  phone's files for this but not `src/components/settings/*Sections.tsx`: extend the scan
  to map each section's markup to its id and fail on an unlisted claimed read.~~ **shipped**
  (`scripts/deskmemo.mjs`, `src/components/desk/deskEqual.ts`): extended `deskmemo` to map
  all 30 Settings section components to their `data-section` ids and scan both direct
  `settings.*` reads and cross-section `settingDisabledReason` gates (`src/lib/settingGate.ts`)
  plus `physicalLight`/`raysTier`/`raysLamp`; found 12 unlisted claimed reads across 6 sections
  on `main` (`oil:lampGround`, `look:stock`, `look:layerCount`, `look:renderStyle`,
  `look:macroZoom`, `look:gooeyEffect`, `show:layerCount`, `camera:renderStyle`,
  `camera:iridescence`, `camera:macroZoom`, `macro:frameSway`, `spin:layerCount`) and added
  them to `SECTION_EMBED_KEYS` (`LOOK_EMBED_KEYS`, `SHOW_EMBED_KEYS`, `CAMERA_EMBED_KEYS`,
  `MACRO_EMBED_KEYS`, `SPIN_EMBED_KEYS`, `OIL_EMBED_KEYS`). `npm run deskmemo` `28/28 checks passed`
  (`30/30 sections, 275 claimed reads across 11 files`, `0 unlisted`).
  Landed 2026-12-09 with the Claude pass: on the main of that day the scan found one more,
  `mark:logoRevealBeats` (the Logo Reveal slider, added after the branch), now in
  `MARK_EMBED_KEYS`; the comment stripper no longer reads `accept="image/*"` as a comment's
  start (it had taken the Mark section's four sliders out of the scan: 276 → 280 reads); and
  the control now runs the unlisted loop itself, on the markup path (Macro without Frame
  Sway) and the gate path (Look without Film Stock), and shows the comparator then skips
  Film Stock on Look.
- ~~**46w · `encode`'s H2c-5 line is red on main** (S; seen 2026-11-29, main c594a3f): "503
  dispatches with a liquid poured (at most 500)", with the velocity's corrections and carries
  as asked, so the open plate's poured step grew by 3 since the bar was set. Find which pass
  (the liquids' or the slump's) and re-base or fix.~~ **resolved (no code changed; already green on main via `H2c-1b`)**:
  no wasted pass exists on the poured open-plate step, and `H2c-5` already passes on `main`
  (`8c55b676`: `229` dispatches against `<= 500`, bar untouched). Measured per pass (`512²`,
  `lab.step(4, { thinGap: 0, holdApart: 0.5 })` after `addLiquidDrop`, `scripts/encode.mjs`):

  | Pass / stage | `471b52e4` (H2c-5 green) | `c594a3f` (46w filed) | `8c55b676` (`main`) | Source / change |
  |---|---:|---:|---:|---|
  | `stepLiquids` (`soapThin`, `liquidForces`) | 2 | 2 | 2 | `15e-1` (`liquidsLive`) |
  | `squeeze` (`squeezeUpdate`, `squeezeRedBlack` ×10, `squeezeVelBuf`) | 12 | 12 | 12 | `1 + 10 + 1` |
  | `viscosity` (`scaleDye`, `jacobi` ×4) | 5 | 5 | 5 | `1 + 4` |
  | `project 1` + `project 2` (`divergence`, `divTiles`/`Fold`/`Centre`, `mgZero`, `pressureRedBlack`, `mgRestrict0`, `mgSmooth`, `mgRestrict`, `mgTail`, `mgProlong`, `gradientSubtractBuf`) | 448 | 448 | 174 | `e348a4c2` (`H2c-1b`, `mgTail`: `-30` `mgZero`, `-224` `mgSmooth`, `-12` `mgRestrict`, `-12` `mgProlong`, `+4` `mgTail` = `-274`) |
  | `advect velocity` (`advect:rgba16float`) | 1 | 1 | 1 | `H2c-5` first-order carry |
  | `current` (`currentForces`, `curDivergence`, `curPressure` ×10, `curGradient`) | 13 | 13 | 13 | `1 + 1 + 10 + 1` |
  | `forces` (`holdSoft` ×4, `holdStress` ×1, `forcesB` ×1) | 1 | 6 | 6 | `73eea682` (`18d-6` `holdSoftStep`, `+5` real physics for `holdApart: 0.5`) |
  | `dye disperse` (`dyeDisperse`) | 1 | 1 | 1 | `BASE.diff > 0` |
  | `advect dye` + liquids (`advect:rgba32float` ×6, `macCormack:rgba32float` ×1, `macCormack:rgba16float` ×2) | 9 | 9 | 9 | `3` dye + `6` liquids |
  | `dye grid` (`dampGridCurv`, `dampGridLimit`, `dampGrid`) | 3 | 3 | 3 | open-plate `GRID_DAMP` |
  | `grain` (`grainStep` → `advect:rgba32float`) | 1 | 1 | 1 | `c90ff977` (`19ak-24a`, `+0` net in window) |
  | `slump` (`stepSlump`) | 0 | 0 | 0 | `thin`-only (`slump` null on open plate) |
  | `decay` + `packView` | 2 | 2 | 2 | `1 + 1` |
  | **Total (open poured)** | **498** | **503** | **229** | Bare open: `490` → `495` → `221` |

  Between `471b52e4` (`498`, last tree green on `H2c-5`) and `c594a3f` (`503`), the `+5` growth
  came from `holdSoftStep` (`73eea682`, `git log -S holdSoftStep`), real surface-tension physics for
  `holdApart: 0.5`; neither liquids (`8`) nor slump (`0`) grew. Then `e348a4c2` (`H2c-1b`, `git log -S mgTail`)
  cut `274` dispatches, bringing the poured open-plate step to `229` (`<= 500`).

## Items

- ~~**46-4 · samelook's bundle control is red on a src/ change the lab never bundles** (S;
  found by 38u-16, 2026-11-14):~~ **shipped** (`scripts/lab.mjs` writes esbuild's metafile and returns `metafile`; `scripts/samelook-scenes.mjs` hashes the on-disk bytes of every input contributing `bytesInOutput > 0` to the lab bundle's output; `scripts/samelook.mjs` compares the two trees' bundle hashes against whether those metafile inputs differ and requires non-empty input maps in both trees). Previously, the control "the two trees' bundles differ exactly when src/ does" read `git diff --name-only -- src`, so any PR touching a non-lab `src/` file such as `src/lib/userPresets.ts` left both bundles identical and failed the control. Note: modules whose exports are partially bundled (such as `src/lib/stir.ts` via `presetsLay.ts`) remain listed in `outputs[].inputs`, so file-byte comparison still tracks them (by design, avoiding a tautological output-vs-output comparison); completely tree-shaken modules (such as `src/gpu/probe.ts`, `src/lib/barGrid.ts`, `src/lib/bubbleDye.ts`, `src/lib/audioCalibration.ts`, `src/lib/soundLevels.ts`) have no entry in `outputs[].inputs` and are excluded.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46w-2 · `encode`'s H2c-3 line is red on main (`194` vs `193`)**~~ (S; found 2026-12-10 on `8c55b676` — **shipped (this PR)**):
  `npm run encode -- --owed=h2c2` reported `194` dispatches a thin step (`129` direct + `65` indirect, `21/22` passed) because `#1372` (`7f7d7df2`, `38w-37`) cleared `mixGapPrimed = false` whenever `!this.mixLive` (`src/gpu/fluid.ts:540`) yet dispatched `runMixGapSeen(pass)` (`phaseGapSeen:r32float: 1`) in `stage('squeeze')` (`src/gpu/fluid.ts:596`) and `foldDeltas` (`src/gpu/fluid/inputs.ts:663`) without checking `this.mixLive`. Added `primeMixGap(pass, thin)` in `src/gpu/fluid/fields.ts` gating `runMixGapSeen(pass)` on `thin && this.mixLive && !this.mixGapPrimed` (keeping `fluid.ts` under its size bar; shrunk 26 B). `npm run encode -- --owed=h2c2` now passes `22/22` (`193` dispatches a thin step: `128` direct + `65` indirect, `H2c-3` ok); `npm run classichand` passes `all 7 ok` (check 7 oil drift `65.8 → 65.5 %`, `|Δ| 0.22 < 1`, total `+0.025%`).
- ~~**46v · The step's own garbage, against `encode`'s 192 bytes a dispatch**~~ (S to M; found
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
  **Shipped 2026-12-13** (the line itself went green at 19ak-40d, which counts the indirect
  dispatches: 155 B on main). `hsRun` finds its group by the objects it binds (the `groupAt`
  walk `run` uses) instead of a key spelled from labels, so the 37 key strings are gone (and
  `jumpKey`, kept only because a key once left out the jump buffer); the walks index their
  arrays (iterators in code not yet optimised); `jacobi` writes its args in place; the check's
  dispatch wrappers take named arguments, not `...a`. `npm run encode` at 512²: 29.2 KB a step
  (155 B a dispatch) before, 24.4 to 26.3 KB (130 to 139 B) after, over 193 dispatches; the
  plate the same bits as main's (dye and velocity after 60 thin steps with oil, ferrofluid and
  a drop). Left: about 7.7 KB outside JS (the encoder, the pass and their descriptors) and:
- ~~**46t-1 · The room readout renders ten times a second for two changes**~~ **shipped (#1614, 2026-12-15)** (S; found
  2026-12-14 by 46t's line): `RoomReadout` (`src/components/settings/SoundSection.tsx`)
  now selects the displayed primitives (`roomStateOf`, `roomFloorOf`, `roomPeakOf`, `roomPctOf`)
  via `useEarView` instead of the whole `RoomCalibration` object, dropping its renders from
  `10.0/s` (`×30`) to `1.0–2.0/s` (`×3–6`) while the band plays and keeping `9.7–10.0/s`
  updates while `Recalibrate room` fills the bar (`npm run renders`). Also scoped `drawsEngine`
  in `src/components/SettingsPanel.tsx` to `keep('simulation') && shown('simulation')`, which
  stopped the hidden Simulation poll from re-rendering all 30 sections (`~1,144/s`) on a live
  GPU when Settings is open on Sound (`Settings on Sound` work: `1161.3/s → 11.0–12.0/s`
  laptop, `1154.0/s → 1.0–2.0/s` phone). `ROOM_CEILING` (`12`) in `scripts/renders.mjs` stays
  unchanged because the learning phase shares it.

## Items

- **46e-7e-8 · Found (46e-7e-7): the drift's most a count of cells (shipped, this PR).**
  The glass's drift taken out was a fixed count of cells on every grid: DRIFT_MOST was eight cells a sixtieth on 128² and on 768² alike, while
  the carries' cap grows with the grid (47p-7c-2w-d), so past 384² most of a slide rode in substeps
  it need not. Now a distance on the plate (`driftMostOf(seconds, n)`, `DRIFT_GRID` 128): eight
  cells of 128² a sixtieth, so 24 on 384², 32 on 512², 48 on 768², 64 on 1024², twice at thirty;
  never less than eight cells. Measured first on the lab's rocked, pressed Classic plate (sixty,
  40 steps, SwiftShader): at 384² with the glass at 17 cells a sixtieth (driftrate's slide) every
  step sat at the 33 substeps' cap (12 capped, which the governor answers with a rung, 53-2) →
  14 substeps, none capped, the step 31 % quicker; at 512² with the slide the dials reach at their
  top (Glass Smear 3 at full Speed with Frame Sway's full rock, 11.8 cells) 19.5 → 12.3 substeps,
  the step 16 % quicker; at 384² with that slide (8.8 cells) 9.4 → 9.1. The slide itself is the
  same: a dye disc on 384² went 189.05 → 188.95 cells in 12 steps (the glass 190.9), every amount
  kept, its spread 9.60 → 9.61. Where it reaches a look: no look's own dial (Glass Smear ≤ 0.9,
  Frame Sway seated) drifts past eight cells below 1024², so no rung moves at a look's dials; the
  dial's top and Frame Sway's rock reach it from 384² up, and a 1024² top rung under them most.
  `npm run driftrate` line 4 (256², the whole 11.4 cells taken out, the face 5.67 → 3.55 against
  the control's eight cells on every grid).
- **46d · The hunt's report** — **Shipped** 2026-12-18, #1719 (`docs/plan/log/2026-12/18-air-readings-batch.md`). (Antigravity, no code): every look through `npm run stages` on
  the owner's Mac, and the slowest compiles of `openingtime`, written up as new items here,
  each with its measured share of a frame or of the opening. Claude writes their checks.
  - 2026-12-17, #1659: Tooling only; the item stays open until the Air's table is read. Under software WebGPU in a   cloud session the script never sees `chromaglassDebug().webgpu` (main's own script fails the same   way): the renderer is not up when it reads, so the loop was checked by syntax and the unknown-id refusal.
  - 2026-12-17, #1698: Tooling only; the item stays open until the Air's table is read. Under software WebGPU in a   cloud session the script never sees `chromaglassDebug().webgpu` (main's own script fails the same   way): the renderer is not up when it reads, so the loop was checked by syntax and the unknown-id refusal.
- **46e-7e-8b · Found (46e-7e-8): the Air's and MacBook Pro's rung under a slide.** — **Shipped** 2026-12-18, #1709 (`docs/plan/log/2026-12/18-mbp-readings-metal-helper.md`). The lab's
  numbers are SwiftShader's; a read on the MBP at 768² or 1024² with Glass Smear 3 and Frame
  Sway's rock (`npm run toprung`, the governor's log) of whether the rung now holds is owed.

- **46e-7e-2 · Found (46e-7e): the Air's own read of full Speed at thirty.** — **Shipped** 2026-12-18, #1719 (`docs/plan/log/2026-12/18-air-readings-batch.md`). The lab says the
  carries stay under the cap at 128² and cap from 256² on a rocked Classic plate; the Air at 384² thirty with Speed 0.3 on
  Classic and Lava Pop (`npm run carrycap`'s governor log, `framecost`) is owed: whether the
  doubled Courant there costs the grid a rung (53-2's guard) and how often.
  - 2026-12-17, #1659: Tooling only; "Classic and Lava Pop" in the row are one look (Classic is shown as Lava   Pop), so the read takes Lava Lamp as the second.
  - 2026-12-17, #1698: Tooling only; "Classic and Lava Pop" in the row are one look (Classic is shown as Lava   Pop), so the read takes Lava Lamp as the second.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- **46j-2** — **Shipped** 2026-12-17, #1710 (`docs/plan/log/2026-12/17-46j-2-hypot.md`). (S, open): `Math.hypot` in frame code elsewhere, 80 B a call. About a hundred calls outside this
  PR's files: oilLay (14), beads (10), fluidSimulation (8), lens (6), bubbleDye (6),
  vortexFilaments (5), macroCamera (5), engine/coverPinch (5), gpu/fluid/phase (4), tipPad,
  slosh, pressRing, gpu/fluid.ts (3 each). Swap the ones that run per frame or per cell for
  `hypot` from src/lib/hypot.ts, then a lint line that refuses `Math.hypot` under src/ outside
  set-up code.

- **46j-2a** — **Shipped** 2026-12-18, #1730 (`docs/plan/log/2026-12/18-engine-owed-checks.md`). (S, open): Check line owed — add a lint rule refusing `Math.hypot` under `src/` outside set-up code (`docs/plan/needs/46j-2-lint.md`).

- **46j-2b** — **Shipped** 2026-12-18, #1730 (`docs/plan/log/2026-12/18-engine-owed-checks.md`). (S, open): Swap the pair-force `Math.hypot(dx, dy)` in `src/lib/beads.ts` (`BeadField.step`) to `hypot` and re-pin `RINGS_FINGERPRINT` in `scripts/drops.mjs` (`64fc541f:341` → `0b4779a9:341`; `docs/plan/needs/46j-2b-drops-fingerprint.md`).

- **46j-4** — **Shipped** 2026-12-17, #1713 (`docs/plan/log/2026-12/17-46j-4-bubblestep.md`). (S, open): the bubbles' step still makes 54 to 145 B a bubble (54 in eargc's field, 145 in a
  busier one), in the step's own body; not placed.
  - 2026-12-17, #1713: `eargc.mjs` only tests the un-crowded 12-bubble swirl under a 400 B bar; a busier touching/merging field and a tightened bar are requested in `docs/plan/needs/46j-4-bubblestep-check.md`.
  - 2026-12-18, #1730: the needs note asked for a 50 B bar; the code before #1713 reads 50 to 54 B in   this field, so 50 would not have caught the regression it guards. 25 sits eight times above   today and twice below the old code.
  - 2026-12-18, #1730: two separately written samplers passed to one `BubbleField.step` made the call   polymorphic and the step read 525 B; both lines now take their sampler from one factory   (`plateSampler`), as the plate's single sampler does.
- **46j-2d** — **Shipped** 2026-12-19, #1803 (`docs/plan/log/2026-12/19-ear-bubbles-cpu.md`). (S, open): the 100 `Math.hypot` calls left under `src/` (the table in
  `scripts/linthypot.mjs`); swap those that run per frame or per pointer move (`useCleanScreen`,
  `usePadHits`, `PhonePlay`, `engine/frame/*`, `gesture`), and lower the table as they go.
  - 2026-12-19, #1803: files loaded straight by node harnesses (`--experimental-strip-types`) import `hypot.ts` with its extension; bundled-only files keep bare imports like their neighbours.

- **46j-3** — **Shipped** 2026-12-18, #1821 (`docs/plan/log/2026-12/18-46j-3-plateuniforms.md`). (S, open): `fillPlateUniforms` still makes 2.0 KB a frame, by a sampling profile: 767 B in its own
  body, 280 B in `UniformPack.set`, 146 B in `clamp01`, 120 B in `lensToPlateUniforms`. A
  function that long runs its callees un-inlined (as the bubbles' step did), so the next cut is
  likely splitting it into a few functions V8 can optimize whole.

- **46j-4b** — **Shipped** 2026-12-19, #1803 (`docs/plan/log/2026-12/19-ear-bubbles-cpu.md`). (S, open): `stepBubbleMotions` (src/lib/bubbleStep.ts) has more `hypot` calls than
  TurboFan's inlining budget takes, so one is left a call and boxes its result: the busy field
  run alone reads 40 B a bubble a step on some trajectories and 1.0 on others (0.3 inside
  eargc). Fold the lengths the step takes twice into one, or split the step so each part fits.
  - 2026-12-18, #1730: until it is fixed, the busy line's reading leans on how V8 inlines the step as much   as on #1713's drainage table (40 B run alone, 0.3 B in eargc's order, both on today's code);   eargc's order is fixed, so the line is steady where it runs, but a control that puts the old   `Map`/`Set` drainage into today's `bubbleStep.ts` in the same run would say which part the bar   holds. Owed with 46j-4b.
  - 2026-12-18, #1772: until it is fixed, the busy line's reading leans on how V8 inlines the step as much   as on #1713's drainage table (40 B run alone, 0.3 B in eargc's order, both on today's code);   eargc's order is fixed, so the line is steady where it runs, but a control that puts the old   `Map`/`Set` drainage into today's `bubbleStep.ts` in the same run would say which part the bar   holds. Owed with 46j-4b.

- **46j-5** — **Shipped** 2026-12-19, #1772 (`docs/plan/log/2026-12/19-46j-5-earupdate.md`). (S, open): the ear's reading, `AudioFeatures.update`, makes 6.5 KB an update (bar 8 KB); the
  biggest per-frame allocator eargc reads now.
- **46j-6** — **Shipped** 2026-12-20, #1833 (`docs/plan/log/2026-12/20-owed-check-lines.md`). (S, open): eargc measures the plate's uniforms at rest only. A fuller view (audio on, macro 0.6, zoom
  4, twelve bubbles, two layers with the close-up window, camera and post chain on) read 2.55 KB
  a frame against 2.0 at rest, 85% of the 3 KB bar. Add it as a second view under the same bar
  once 46j-3's cut lands; today it would sit too near the bar to hold on CI.
  - 2026-12-18, #1821: `fillPlateUniforms` now measures `513 B` at rest and `731 B` in the fuller view; ready for `eargc` to add the fuller view and tighten the 3 KB bar (`docs/plan/needs/46j-6-eargc-fuller-check.md`).
- **46h-2b · What the section scan still cannot see** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-46h-2b-settings-scan.md`). (S, after launch). From the check-skeptic
  read of 2026-12-09, none a miss on today's tree: reads in child components and helpers in
  other files (`TipPad`, `HandControls`, `MixerPanel`, `featuresFor`); destructured or aliased
  `settings`, `settings[...]` and a variable gate key; a gate key `settingGate.ts`'s parser does
  not know yields no reads silently, and `twoLayers`/`camera` are mapped by hand; the
  "redraws its comparator" line cannot fail once the unlisted line passes (compare through
  `sectionBodyEqual` instead). Best route: render each section with react-dom/server under a
  few settings states and log the `settings` fields it touches (the skeptic's throwaway run
  agreed with the regex on all 29 non-mixer sections).
  - 2026-12-22, #1937: two holes in the new scanner itself, found while building it: `...settings`   spread into a call (`musicCordsFor({ ...settings, audioMappings }, …)` in `musicCords.ts`)   was skipped without a word, and an arrow with an expression body ended its scope at the   wrong bracket. Both now have known-answer lines.
  - 2026-12-22, #1937: the Mixer's Settings section was measured against the wrong comparator. The desk   draws it through `MixerBody` behind `mixerBodyEqual` (`MIXER_SETTING_KEYS`), never   `sectionBodyEqual`, and its reads inside `MixerPanel` were invisible to the regex. It now   reads 64 settings, all in `MIXER_SETTING_KEYS`.
  - 2026-12-22, #1937: the item suggested rendering each section with react-dom/server under a few   settings states. Static following was chosen instead: a render logs only the branches the   chosen states reach (a greyed child's reads hide while its parent is off), it needs the   sections to render outside the desk's providers, and it cannot say which shape it missed.   The scan reads every branch, says out loud what it cannot read, and each shape has a   known-answer line. The runtime check is kept for the gate, where running every case is cheap.
  - 2026-12-22, #1937: the one check-skeptic pass found four shapes the first cut of the scanner read as   nothing without a word, none a miss on today's tree: a section head inside `React.memo`   (Patches took a silent fallback that saw only a bare `settings`), a nested destructure   `{ settings: { x } }`, a helper defined twice in one file (the first was followed), and a gate   line `case 'a': return …;` whose return was dropped, with statements before the switch   skipped. Each is now read or reported, with its own known-answer line; and the Mixer's list   now has a control of its own.
- **46j-4c** — **Shipped** 2026-12-21, #1937 (`docs/plan/log/2026-12/21-46j-4c-mergecommit.md`).: `commit` in `stepBubbleMerges` is still not inlined; it runs once a merge, not per bubble, so it was left.
  - 2026-12-21, #1937: carried by Claude from Antigravity's PR 1878 with the eargc line made relative (above); the trim in `bubbleStep.ts` is Antigravity's, unchanged.
  - 2026-12-21, #1937: `src/lib/bubbleStep.ts` keeps `ContactDrain.commit()` unchanged on the exported class; no exports changed.
- **46j-4d** — **Shipped** 2026-12-23, #2059 (`docs/plan/log/2026-12/23-46j-4d-mergesplice.md`). (S, open): `stepBubbleMerges` still allocates ~254 B a merge on the steady-state path from `events.push({ kind: 'merge', x, y, r })` (~203 B) and the discarded 1-element return array of `bs.splice(j, 1)` (~139 B standalone; ~254 B combined with the event object). Replacing `bs.splice(j, 1)` with an in-place shift loop removes the splice array allocation without changing the API.
  - 2026-12-23, #2059: in-place shift was chosen over swap-with-last because `stepBubbleMerges` keeps the lower-index bubble on each merge (preserving `id`, straw priority, and loop order) and `scripts/bubbleliquid.mjs` compares bubble lists in index order.
  - 2026-12-23, #2059: `while (this.events.length > 0) this.events.pop()` saves ~69–77 B/merge in steady state over `this.events.length = 0`, because V8 drops the array's backing store when `length` is assigned `0`.
  - 2026-12-23, #2059: `BubbleStepHost`, `stepBubbleMerges`'s signature, and `src/lib/README.md` exports are unchanged. The remaining ~72 B/merge in steady state is outside the event/splice path (~33 B/merge inside the merge property writes and ~39 B/merge in pair/drain bookkeeping).
  - 2026-12-23, #2059: `stepBubbleMotions`'s `bs.splice(i, 1)` on venting/dissolved removal was left untouched to keep this PR scoped to `stepBubbleMerges`.

## Items

- **46-0c-c** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-46-0c-c-samelook-control.md`). (S, open): samelook's control "the two trees ran their own programs" read FAIL on this tree: `src/lib/plateAreas.ts` is one
  of the lab's inputs and changed, but the lab's bundle came out byte-identical, because what 25h-5 adds there
  (saved copies' origins) is never reached from the lab's entry and esbuild drops it. The control assumes that a
  changed input always changes the bundle; it is not a look change. Left as it is. Gap: the control could compare the bundle only for
  inputs that reach its output (esbuild's metafile `bytesInOutput`).
  - 2026-12-25, #2272: `src/lib/plateAreas.ts` was never at fault and is unchanged. The check that the guard's own build read its tree's files looks only at files that put text in the bundle; the few that put none there (7 today, such as `src/lib/beadFlow.ts`) are compared by hash alone, as before.

- **46-0c-d** — **Shipped** 2026-12-25, #2325 (`docs/plan/log/2026-12/25-46-0c-d-samelook-app.md`). (S, open): when both trees build one lab program, samelook's look lines compare that program with itself and are green whatever changed. It now says so on its last lines, but a speed-up in code the lab never calls (the app's frame loop, `src/app`, `src/components`) still has no guard in samelook: it needs a before and after of its own, measured in the app.
  - 2026-12-25, #2325: what the guard cannot see is listed at the top of `scripts/samelook-app.mjs`: the live app's governor and pacing, hands, the desks and the phone, looks it does not draw, and what builds up over minutes. `--looks` takes any look, so a speed-up to the magnet or to a second plate names one that has it.
  - 2026-12-25, #2325: `stepLiquid` in `src/engine/frame/step.ts` returns at once on the GPU engine, so an edit to what it is handed changes nothing the plate draws. The first fault was planted there and the guard was rightly silent: plant at the solver's own `step`.
  - 2026-12-25, #2325: two renders of one tree are the same to the byte only once every pipeline built behind the show has landed; before that they were 0.11 % of pixels apart. A page left open on software WebGPU queues frames without limit (628 behind after 17 seconds), and the next render waits behind them. A check that renders in the app needs both waits (`built`, and the gate on the page's own frames).

- **46e-6 · Found:** — **Shipped** 2026-12-25, #2288 (`docs/plan/log/2026-12/25-46e-6-inflight.md`). a plate drawing 8 ms and stepping 7 (on-time 144 Hz frames of two and three
  refreshes) gives sixty up at 4.0 s through the loop, "dropping", on main's line as on 46e's:
  a miss counted in the opening. Costs no picture and no step; find which frame it is.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- **46j-2d-b** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-46j-2d-b-hypot.md`).: four files keep per-frame `Math.hypot` because an open PR owns them: `src/components/phone/PhonePlay.tsx` (#1764), `src/gpu/fluid/inputs.ts` (#1671), `src/lib/vortexFilaments.ts` (#1778), `src/gpu/uniforms/plateUniforms.ts` (#1712). Swap them once those merge; the linthypot table holds them.
  - 2026-12-25, #2272: `scripts/linthypot.mjs` still lists `src/lib/lens.ts: 6` even though `#1821` lowered it to 0; left untouched here as it sits outside this batch.
  - 2026-12-25, #2272: `npm run phone` ran its 40 pure checks (`ok`), then waited 15+ minutes on the Mac deploy queue (run `51731325257`); stopped per the 15-minute wait rule.

- **46j-4e** — **Shipped** 2026-12-25, #2288 (`docs/plan/log/2026-12/25-46e-6-inflight.md`). (S, open): when a live species snapshot (`snap && poured`) is passed to `BubbleField`, `sampleRingLiquid` already carries an inlined `liquidAtCell` (426 bytes, 691 in all), so `commit` (280) still falls outside the 920-byte budget in `stepBubbleMerges` (`691 + 152 + 67 = 910`). `commit` takes no float arguments and returns `void`, so it allocates nothing there; folding it into `stepBubbleMerges` would only be needed if it moves onto a hot per-pair path.
  - 2026-12-25, #2197: 2026-12-25: read, no code. With a live species snapshot `commit` (280 bytes) still   falls outside the 920-byte inlining budget in `stepBubbleMerges` (691 + 152 + 67 = 910 before   it), so it stays a call; it allocates nothing.   A note, not work: close it unless a profile on the Mac shows the call.
- **46v-2 · The step's stage arrows** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-46v-2-stage-arrows.md`). (S, after a move): `step` in `fluid.ts` makes about
  forty `stage('…', (pass) => …)` arrows a step, 2.4 to 3.1 KB of `step`'s own bytes in
  `npm run encode`. Make the stages methods or inline them with an open/close pair, after a
  pure move takes the stages out of `fluid.ts` (at its 100 KB ceiling).
  - 2026-12-25, #2272: already shipped in #2185, regressed by #2223 when `DropDye` was instantiated lazily inside `step` with three closure arrows over `FluidCore`'s protected `run`, `arg` and `fill`. Caught by `scripts/encode.mjs`'s AST count (`stepMakes`), which turned red on `main` (`3` functions, control `4 and 4`). Moving the lazy constructor into `FluidCore.ensureDropDye()` brings `step` back to `0` functions and shrinks `src/gpu/fluid.ts` by 309 bytes.
  - 2026-12-25, #2272: the three arrows handed to `new DropDye` are still in the step and are being   removed on another branch; `encode`'s function-count line stays red until that lands.

- **46v-3** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-step-lists-46v-3.md`). (S, open): what the solver's `step` still allocates itself, 1.6 KB a step.
  No function is left in it, so it is the array literals and argument lists its dispatches are
  written with. `ENCODE_LINES=1 npm run encode` names the function and line; a longer run
  (`ENCODE_GRID=128 ENCODE_STEPS=600`) is the reading to trust, since thirty steps are about a hundred
  samples and good to 0.2 KB.

- **46v-4** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-step-lists-46v-3.md`). (S, open): `stepParticles` in `src/gpu/fluid/passes.ts` still makes one arrow a call
  when `stageTimings` is on (`(label) => this.profiler.pass(label)`). Timed runs only, so it costs
  a show nothing; left alone here.
