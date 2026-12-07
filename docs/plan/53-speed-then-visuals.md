# 53. Speed, then visuals: one order for the solver and the picture

Asked by the owner on 2026-11-29 after a night of research and three red teams: take the
open speed work, the open visual work and the new research, and put them in one order. This
file is that order. It holds 29 numbered steps in eight stages (A to H), plus lettered steps
the engine red team added. A step is a place in the order: it **carries** the plan ids that
do the work, which keep their own text in their own section files, and it gets new text
here only where the work is new. `PLAN.md`'s "Now" list and "The order from here" point
into this file; §54 holds the other half (the gig, the instrument, the Mac app, selling).

Every number is labelled: **measured** (by us), **counted** (read off the code), **paper**,
**vendor** or **guess**. A guess stays a guess until a step prints it.

**The owner's rule for all of it** (2026-11-29): "Assume viewers can see things. Build
better, and back off later if it doesn't make a difference." No viewing test gates a
build. The tests at the end say where to back off once the better version exists.

## Sizes, from the merge history

Measured on 1,033 merged PRs (2026-04 to 11-29). A size is two numbers, PRs and calendar.

| Size | PRs | Calendar to done | Use for |
|---|---|---|---|
| **S** | 1 (rarely 2) | 1 to 2 days | one domain, a known check, no new hardware |
| **M** | 2 to 4 | 3 to 10 days | a feature across two or three domains |
| **P** (a programme) | 8 to 20 | 2 to 4 weeks | "a piece at a time": moves, hunts, a governor or CI programme |
| **L** | 15 to 30 | 4 to 9 weeks | a new subsystem, a port, a migration |

Applied to the calendar: engine work (solver, governor, shader compile) takes **twice** as
long, because its `stages` pairs and `samelook` run on the Mac. Work given to Antigravity
takes **three times** as long, with one chance in four that a Claude thread re-carries it.
A step that needs the Air adds its Mac-hours plus about 40 minutes of queue a turn, and two
Air-bound steps cannot run side by side: the Air runs one job at a time under the lock.
A step marked **owner** needs the owner's eyes, rig or word, and has no calendar until a
date is booked. A size means nothing until the step is in `PLAN.md`'s "Now" list: work
below it has waited four to eight weeks every time. Each step is re-sized after its first
PR, counting what that PR found along the way. Building itself is fast (a median 71 PRs
merge a week, an S a median 2.5 hours after it opens); the calendar goes to Mac runs, the
owner's judging and first attempts that are rebuilt: one M in three was abandoned and
rebuilt, and those took 5 to 28 days. The L steps here (9, the later rungs of 16, 23, 26
to 29) are new numerics with no close match in the history; the nearest, the thin gap, has
run 34 PRs over two months and is still open, so their weeks say when they start.

## The three budgets

**The step (carry passes).** A carry moves a field (dye, oil, heat) along with the flow.
One pass may move colour at most 0.4 of a cell (`CARRY_COURANT`), so a step runs as many
passes as the plate's fastest face needs, 1 to 33, and every cell pays for them. Each pass
also flattens fine detail a little, so many passes cost both time and sharpness.

| Grid | Who opens here | Tier | Step, ms | Draw, ms | Governor today |
|---|---|---|---|---|---|
| 256² | Intel, Android, any "weak" GPU | 1 | 5.5 | 2.8 | holds 60 steps a second |
| 384² | "mid" GPUs | 1 | 11.0 | 4.0 | drops toward 30 |
| 512² | every Apple chip, NVIDIA, AMD | 2 | 23.4 | 6.6 | 30 |
| 768² | the Mac app on a Retina screen (1024² is offered on a 1x display, such as a projector) | 3 | 76.5 | 22.7 | about 10; never held for long |

Measured 2026-11-28 on the Air in Chromium, 14 s a rung, cold. The 256² to 512² rows
predate 52-13a-1 (768²: 94.1 to 76.5 ms). The last column is read off the governor's code,
not off a log of it (that is probe P3). In the Mac app's own engine (WKWebView) a 512² step
measured 22.5 ms against Chrome's 19.8 on 2026-11-29, and 6.3 against 7.3 at 256², where
the Mac app was the faster. Tier 4 is the M5 Max studio.
At 768² the thin oil film, the dye's carry, the oil-water mix and the heat's carry are 78%
of the step; the three carries alone are 52% of a 768² step and 24% of a 256² one.

**Five tiers, chosen by timing and never by a GPU's name.** 0, remote: no WebGPU or a
software GPU, Firefox (its fee per GPU job is too high) and TVs; the Mac's show streamed,
the phone as its controller. 1: phones and older laptops; 256², everything on, Classic
light, opening one rung below its first timing, since phones keep only 55 to 67% of their
speed after twenty minutes (measured by others). 2: a good laptop or a new phone in
a browser; 384² to 512², Physical light where the frame has room. 3: the Mac app or a
gaming PC; 512² to 768², Physical light, HDR where the screen has it. 4: the studio, the
M5 Max; 768² and up, rays. A feature that only tiers 3 and 4 can afford still ships to
everyone as a dial or a rung the governor reaches when it can.

**The target is not yet a real number.** The governor (the controller that picks each
machine's grid and step rate) climbs to 60 steps a second only when a frame's work, the
larger of the JS and GPU milliseconds, is under `WORK_BUDGET_MS = 9` (counted,
`src/lib/governor.ts`). At 512² a frame is 23.4 + 6.6 = 30 ms today, so "512² at 60" needs
the frame's work to fall 3.3 times, drawing included; with the drawing as it is, the step
alone would have to be about ten times faster, not the 2.2 times the first plan wrote. The
9 ms leaves room for the compositor and for timestamps that under-count; **53-5b measured 2026-12-06** on the Air in headed Metal Chromium (`Classic`, `?debug&look=classic&tier=local&steps=60`): when cool/uncontended it held **0.0%** missed refreshes (`> 24.2 ms`) through **13.9 ms** (`11.74`, `12.08`, `12.93`, `13.67`, `13.91 ms`) before jumping to **18.4%** (`74/402`, `late=36`) at `15.11 ms` single-step (`workMs=16.47`); under sustained multi-job load binned per 1 s window (`200 s` across 10 runs), miss rates were **2.80%** (`42/1500` by `workMs`) / **4.61%** (`72/1562` by 1-step GPU `stepMs + drawMs`) at **11 ms**, crossing `MISS_SHARE` (6%) at **12 ms** (**6.19%** / **9.33%**), then **15.30%** / **18.85%** at **13 ms** and **16.76%** / **29.47%** at **14 ms**. That puts the Air's sustainable 60 steps/s frame budget at **11 ms** (`53-5b-2` tracks raising `WORK_BUDGET_MS` `9 → 11` once `scripts/rungs-120.mjs` is updated), keeping the candidate target at **384² at 60** on the web (if Stage B reaches `≤ 11 ms`) and 512² at 60 in the Mac app once its engine's gap is known. Even carries that
cost nothing would leave a 512² step near 14 ms (guess, from carries at about 40% of it), so
no single step below takes the Air to 512² at 60. The frame's budget is written per
refresh: draw + (steps a second ÷ refresh) × step ≤ budget.

**The draw (ms a frame).** Each light item in stage F reports its draw cost. On tier 2 it
is on when the frame has room, and the governor drops it before it drops the grid.

**The Air (Mac-hours).** The Air column below sums to about 85 hours of probe and check
runs, plus one overnight run (each a guess). It leaves out the before-and-after films:
each filmed item adds about an hour (a looks sweep is 50 minutes), and stages D to G hold
some seventy items. With films, re-runs and the rebuild rate in the history that is 150 to
200 hours of Air time (guess), about ten weeks at two to three hours a day, behind §54's
Air-bound steps, which rank first.
Films are batched two or three items a session. From its arrival (early December) the M5 Max
takes the owner's films and stage H; the Air keeps probes, checks and test films.

Unmeasured: any phone, Windows PC or the M5 Max;
where the Air settles at minute forty of a real show (`53-5e`). (256² and 512² pass costs and
pass counts at fixed 60 steps/s were measured 2026-12-06 under 53-5 P1 below; 512² and 768²
per-tile pass counts were measured 2026-12-06 under `53-5d` below.)

## Stage A. Fix the flow, and see where we are (days; set by the Air's queue)

**Gate 1** opens when steps 1, 2, 3, 5 (P1, P2, P4), 5b and 6 have printed. Their builds
take hours, so the date is the Air's queue: about 14 Mac-hours, which at two to three hours
a day was about 2026-12-10 to 12-14. The first show (54r-0, about 2026-12-13) has first
call on the Air until it is played, so steps 2 and 3 land before it and the gate moves
behind it, to about 2026-12-17 to 12-21 (guess). Probe P3 (it needs a projector), the overnight 4096² run
and step 7 do not hold the gate.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 1 | **Is the liquid pushed twice for one press?** On 2026-11-28 the owner chose the whole-glass press (38w-28: Lava Pop's kick presses the whole clock glass, at a real hand's rock), and the dish's flow is now about 12 times faster (measured). That pace is the pick and stays. Its cost: the 768² carries went from 3 passes to 13 to 33. The question is only whether the gap's squeeze and the dish's own push move the same liquid twice (18a-13h, "one press not two"), which would make the flow faster than a squeezed film's physics allows (liquid pushed outward, faster further out and the faster the gap closes). Finish the paused slowdown thread's runs: the face map and stages at 768² with `beatSqueeze`, `kickGlass` and `plateRock` each off, and at the parents of #1044 and #1056. Its handoffs (`solver-substeps-52-13a-1`, `gpu-speed-batch-d`, 2026-11-29) are in the project's files and its logs on the Air under `~/cg-scratch/solver10x/`. | whether the extra passes are a bug fixed at its source: the largest saving on offer | S | 3 | owner's eyes if Beat Squeeze changes | new; 38w-28, 18a-13h |
| 1b | **The fix, if step 1 finds one.** One press: the dish takes the gap's squeeze as its source and the gap's own push goes. It changes what `npm run squeeze` measures and the pace of every pressed look, so it is filmed before and after, and step 6's baseline is taken after it. | passes back toward 3 at 768² | M, engine | 2 | 1; owner (the films) | 18a-13h |
| 2 | **Never clamp a carry; step the grid down, not the rate. Shipped 2026-11-29 (thread "Stop clamping carries and pace the oil mix").** At the 33-pass cap colour travels only 30 to 90% as far as its liquid (measured). carryPlan now counts capped and clamped steps on the GPU (`sub[3]`, `sub[4]`), the solver reads them back every step through a ring (`carryHeard`, src/gpu/fluid/reads.ts) with the fastest face in grids a second, and the governor (lib/carryWatch.ts) steps to the next smaller grid on a capped step, never halves the rate where half the rate would cap, and does not climb into a grid the press's fading peak (half-life 30 s) would cap. `npm run carrycap` (logic) replays it; `npm run substeps` fails on any capped or clamped carry on its plate and holds the counts' known answer; `chromaglassDebug().carry` gives the counts to the Mac checks. Owed: the 768² colour-travel reading on the Air under Lava Pop, before (capped) and after (the governor at 512²), 53-2c. | colour that keeps up with its liquid | S | 1 | none | new; `18-physics.md` (13 cells a step) |
| 2b | **The governor's cost model.** It still believes 30 steps a second halves the work, which stopped being true when the pass count was tied to the step's length (and the film already levels twice when a step is over 20 ms). Scale a step's predicted cost with its pass and levelling counts, and stop dropping the rate first. The step's time is also capped at 0.05, so above Speed 0.125 a plate at 30 steps a second already runs slower than real time. `npm run rungs` replays it. Before stage C picks tiers. | the clamp (step 2) and the refusal to climb both come from this | M, engine | 1 | 2 | 14aa-4; H3a (the cost model, half done, `docs/roadmap.md`) |
| 3 | **Pace the oil's mix in real time. Shipped 2026-11-29 (same thread).** The oil and water separate by a Cahn-Hilliard step (a rule that makes two liquids un-mix and round into drops). It ran four substeps of a fixed 0.012 (`fluid.ts`), not scaled by seconds or cell size, so drops ripened (small ones feeding big ones) at a rate set by the machine's step rate and grid. `mixCHPlan` (src/gpu/fluid/phase.ts) now scales it by the step's real seconds and by n/384 (not 9ae's (n/384)²: the phase field's sharp-interface scaling, M ∝ ε², Magaletti et al. 2013; cheaper, and finer grids ripen less, toward real oil's none). 384² at 60 is today's to the bit; 768² takes 8 substeps (was 4), 512² 6, 256² 3. `npm run oilpace` (4 s, SwiftShader): small drops' loss at 30 steps a second 0.373 of 60's on main, 0.997 now; 384² loses 0.356 of 256²'s (law 0.444; main 0.207). Every oil look at 512² and up un-mixes a little faster a step: film owed, 53-3b. | drops that behave the same on every machine; rung 0 of step 16 | S | 2 | none | new; as 9ae |
| 4 | **Measure the smear.** Two standard known answers: LeVeque's swirl (winds a pattern into a thin spiral and exactly unwinds it) and Zalesak's slotted disc, run at the plate's real pass plan with the holds, rim and drift on. Prints lost contrast and edge width in cells at 256², 512², 768². Then a 4096² overnight run for passive dye only (the oil's lengths are in cells, so a finer oil is a different model). | the number every carry change is judged by, beside speed | S | 1, then 8 overnight | 2 for the 4096² run | new; 47a-4 |
| 5 | **Four probes.** **P1 shipped 2026-12-06** (the per-pass readout PR #642 already landed as `14ab-17` #1164; 256² and 512² pass costs and pass counts at fixed 60 steps/s measured on Apple M4 Metal below), **53-5d (P2) shipped 2026-12-06** (pass count per tile at 512² and 768² measured below), and **P4 (`53-5f`) shipped 2026-12-06** (the 128 empty indirect dispatches cost ~0.7–1.2 ms GPU time on M4 Metal; step 10 should skip them). Remaining piece split to its own item below: **53-5e** (P3: governor log of one two-hour set, warm, in the Mac app, at the projector's size, with the Mac's thermal state, on battery and on power). | the real 512² split; which carry road; what small tiers thin | S each (P1 S to M) | 5, plus 3 to 4 for P3 | P3's projector: owner | 46d, 52-13a-5; 14j |
| 5b | **Measure the governor's budget. Measured 2026-12-06 (`WORK_BUDGET_MS` raise split to `53-5b-2`).** On the Air (headed Metal Chromium, `Classic`, `steps=60`): cool/uncontended held `0/481` (`0.0%`) missed refreshes (`> 24.2 ms`) at `11.74`, `12.08`, `12.93`, `13.67` and `13.91 ms`, jumping to `74/402` (`18.4%`) at `15.11 ms` single-step (`workMs=16.47`); sustained/loaded 1 s bins measured **11 ms** `2.80%` (`42/1500` by `workMs`) / `4.61%` (`72/1562` by `stepMs + drawMs`), **12 ms** `6.19%` (`58/937`) / `9.33%` (`77/825`), **13 ms** `15.30%` (`108/706`) / `18.85%` (`223/1183`), **14 ms** `16.76%` (`114/680`) / `29.47%` (`160/543`). Governed `WORK_BUDGET_MS = 9` baseline (`1280×800`, `2x`): `poster-1969` (`121s`) and `classic` (`127s`) end at `256²@1` `30/s` (`workMs=8.20/8.23 ms`, `step=7.53/9.70`, `draw=4.24/3.63`), `npm run stutter -- --seconds 90 --looks poster-1969,classic` `6/6` ok (`256²@1` `30/s`). Raising `WORK_BUDGET_MS` `9 → 11` locally failed 6/165 lines in `scripts/rungs-120.mjs` (`46e`/`46e-3`/`46e-4`/`46e-5`), split to `53-5b-2` for Claude Code; candidate Stage B target stays `384²` at 60 (`≤ 11 ms`). | whether stage B's goal is real (`11 ms` sustainable) | S | 1 | none | new; 14j |
| 5c | **A step-time gate.** The 768² step went from 8.7 ms (September) to 88 to 140 ms (November) on the same Air and no check went red. A Mac-shard line: Classic, a fixed seed, 256² and 512², alternating pairs against main, median of five, red at more than 10% slower. | every later saving stays saved | S | 1 | none | new; 52-13a |
| 6 | **Today's baseline, per look.** **Shipped 2026-12-06** (41 house looks pace/form/spectrum + 30 s drops alive measured below; The Well split to `53-6b`; `filmHold` `512²` instability filed as `53-16a`; `npm run film` bundler fix filed as `53-6c`). | step 14's targets; which rung of step 16 | S | 3 (an afternoon behind the queue) | 3; 1b if built | new |
| 7 | **Judging tools.** With the owner: a forced choice of ours against real show footage with grain, framing, colour and compression matched (about 150 trials to tell 60% from 50% at power 0.8, counted), and paired preference between our own variants for small steps, which the forced choice sits too near ceiling to see. reelreader calibrated on 8 real shows, not 3, and its pace bar on more than two performances. | the scores every visual step tries to move | S | 0 | owner | new; reelreader |

New items from steps 2 and 3 (2026-11-29):

- **53-2c** The 768² colour-travel reading on the Air (Lava Pop's press, `readCarry` and the colour's
  travel against its liquid's): before, at the cap; after, the governor at 512² with the carries
  under it. And a Mac check that runs a pressed look for a minute and fails on any
  `chromaglassDebug().carry.clamped` (54r-1a's soak can read the same counts).
- **53-2d** `npm run substeps`' bars are red on main (2026-11-29, adece67): substeps median 7,
  largest 23, against 3 and 11 measured at c594a3fc. The plate asks for more passes since; that is
  step 1's question (the faster flow), not a carry fault. Moved only by step 1 or 1b.
- **53-2b audit (2026-12-05, `origin/main` `69121833`, no code changed):** still open; waits on Claude Code for cross-domain export shape, check updates, and real-GPU pass-cost baselines (`PLAN.md` places `53-2b` / `14aa-4` in "Next in" after `53-5` P1/P2/P4, `53-5b`, and `53-6`):
  1. *Cross-domain export change:* `QualityGovernor` (`src/lib/governor.ts`) only receives scalar `stepMs` (`solverStepMs` in `src/gpu/gpuTimes.ts` via `src/lib/gpuPasses.ts`) and `CarryReading` (`{ speed, capped, clamped, cap }` in `src/lib/carryWatch.ts`, wired through `PlateRenderer.carry` in `src/sim/frameTypes.ts`, `src/engine/start.ts`, and `src/components/LiquidVisualizer.tsx`). Predicting step cost from pass counts (`carrySub[1]`, `mixCHPlan`, `phaseCHPlan`, `soapPlan`, `slumpPlan`) and `SurfaceHeight` levelling (`levelSubs = seconds > 0.02 ? 2 : 1` in `src/gpu/surfaceHeight.ts`) requires expanding the GPU → engine → `PlateRenderer` → `QualityGovernor` exports across domains.
  2. *Check ownership (`docs/plan/46-quality-efficiency-hunt.md` "14aa-4 is Claude's to write checks for first"):* `npm run rungs` (`165/165` on `69121833`) and `npm run carrycap` (`12/12` on `69121833`) still assert the old policy (`scripts/rungs.mjs`: `a machine that cannot hold the rate gives up the rate first`, `and only then starts giving up the picture`, `coming back, the picture is restored before the step rate`, `it gives sixty up within 6 s of opening`; `scripts/carrycap.mjs`: `and with nothing heard the same frames halve the rate first, as main does`). Stopping the governor from dropping the rate first requires Claude Code to rewrite those checks first.
  3. *0.05 s step cap (`src/sim/fluidSimulation.ts` `this.dt = ... Math.min(Math.max(wantDt, DT_FLOOR), 0.05 * fineShare(this.dtSeconds))`):* `fineShare(1/30) = 1`, so above Speed 0.125 a 30 Hz step caps at `dt = 0.05`; `npm run halfstep` (`9/9`) leaves 30 Hz `dt` unchecked (`46e-7`), `regStepScale` in `fluidSimulation.ts` normalises by `fineShare(this.dtSeconds)`, and lifting `dt` to `0.10` at 30 Hz doubles `stepDisplacement` (and carry substeps) while the governor still drops the rate first, so it needs `46e-7` / `53-2b` checks and real-GPU verification together with the cost model.
- **53-3b** Film one oil look before and after 53-3 at 512² on the Air (the looks un-mix 4/3 as
  much a step there now, 2× at 768²).
- **53-3c** The mix's other per-step numbers: acidity diffuses 0.04 in cell units a step and
  mixRelax runs PHASE_RELAX passes a step, neither in seconds or metres. Pace them as 53-3 did.
- **53-3d** Real oil does not ripen in a show (it barely dissolves in water). The oil's
  Cahn-Hilliard still moves oil between drops through the water at a rate that falls with the
  grid; a degenerate mobility, 4c(1-c), as the ferrofluid's (29c, `npm run ferrorest`) would stop
  it at any grid. Every oil check (droplaw, filmhold, pinch, beads, oilride) re-read before it lands.
- **53-3e** ~~Below 384² the oil's edge now loses to the smears paced per step~~: not so, for
  `dropcolour` at least (19ak-28b, measured 2026-12-05): its solver fields were the same with and
  without 53-3 to a few thousandths, and the red was the display's rounding (53-3f). Whether the
  Lava Lamp's wax rounds less at 256² since 53-3: barely (0.784 → 0.778 on the Air). But
  `lavacycle`'s 128² wax does change at 53-3 (19ak-28c, the Air's bisect): with its swelling
  taken out it still rises to 0.38 (0.12 before, bar 0.25). That is this item's real case: find
  what lifts a wax that un-mixes a third as fast a step, and pace it (53-3c) or answer it.
  **Answered 2026-12-06 (53-3g):** nothing lifts the wax; its edge is dragged off. With the swelling
  taken out the bodies stay on the floor (0.08 to 0.12 of the height) while the oil in cells under
  half full grows from 13% to 52% in a minute and the warm water carries it up: the centre of mass
  climbs on haze. 256² (11%) and 384² (9%) hold. Not 53-3c's per-step numbers: the edge's relaxation
  against the flow's strain, which the ε² law lowers with the cell.
- ~~**53-3g** Hold the oil's edge below 256²~~ **Shipped 2026-12-06.** The phase field's mobility has
  two bounds (Jacqmin 1999): small enough to ripen as the sharp limit does (53-3's M ∝ ε²), and large
  enough that the edge stays in equilibrium against the flow's strain, a rate in seconds the grid
  does not change. mixCHPlan holds the relaxation at least at 256²'s a second (MIX_CH_HOLD_GRID);
  256² and finer are 53-3's to the bit, so `oilpace` reads the same (6/6 on the Air). 128² on the Air,
  Lava Lamp: haze with the swelling out 52% → 19%, its lift 0.30 → 0.15 (bar 0.25); the lit lamp's
  haze 42–49% → 18–20%, its swings 0.19–0.65 → 0.13–0.73. Swept: holds of 160, 192 and 224 still
  haze (46%, 37%, 32% by a minute), 288 and up do not (15% or less).
- **53-3h** Read the flow's strain for the hold instead of one grid (53-3g's floor is one number for
  every flow: a stirred plate strains the edge harder than a lamp's convection). The relaxation a
  second in cells, M·dt, against the largest |∇u| the carries already see, with a margin measured
  on the lamp and on a stirred Classic dish at 128² and 256².
- **53-3i** The Lava Lamp's haze at 384² climbs to 30% in 90 s (256² 23%): finer grids are not
  clean either, so the edge loses to something besides the hold at the app's grid. Measure where the
  haze is born (the carry's minmod face, the bodies' passes) on the Air.

New items and P1 measurements from step 5 (2026-12-06):

- ~~**53-5 P1** *Each pass's cost and pass count at 256² and 512² at a fixed 60 steps a second*~~ **Shipped 2026-12-06** (the `?debug` per-pass readout PR #642 already landed as `14ab-17` #1164). Measured on `origin/main` (`69121833`, Apple M4, Metal, `Classic`, simulated audio, `?debug&stages&look=classic&tier=local&steps=60`, alternating pairs in headed Chromium plus `npm run stages -- --steps 60` headless):
  - **256²**: holds 59.5–60.0 steps/s (`frameMs` 16.84–16.92 ms in headed pairs; headless `npm run stages` `frameMs` 79.1 ms / 19.0 steps/s); whole solver step **5.16–6.91 ms** (`8.22 ms` headless), `plate` drawing **3.50–4.60 ms/frame** (`4.52 ms` headless); `?debug` `status.gpuPasses` **10.85–12.76 ms/frame** (`solver step` 5.33–6.27, `plate` 3.50–4.07, `surfaceHeight` 0.97–1.27, `slosh` 0.80–1.16). Split across 20 solver stages (**8.28–8.38 ms** headed, **12.01 ms** headless): `surfaceHeight` 1.64–1.68 ms (20%), `thin gap` 1.21–1.25 ms (15%), `slosh` 0.86–0.96 ms (10–12%), `mix` 0.83–0.93 ms (10–11%), `bodies` 0.63–0.71 ms (8%), `advect dye` 0.61–0.65 ms (7–8%), `mix force` 0.52–0.60 ms (6–7%), `carry heat` 0.34–0.42 ms (4–5%), `thin body` 0.35–0.40 ms, `dye disperse` 0.29–0.35 ms, `slump` 0.24–0.29 ms. **Pass counts**: carry substeps `n` = **1–5** (median 3, Courant 0.38–1.95, `capped=0`, `clamped=0`); whole mode runs `7.98` compute passes/step, `226.9` direct dispatches/step, `128.0` indirect dispatches/step (4 carries × 32 indirect slots).
  - **512²**: `dt` fixed at 1/60 s (wall-clock rate falls to 12.9–34.3 steps/s headed / 19.6 steps/s headless because step + draw > 16.67 ms); whole solver step **18.21–21.81 ms** (`23.83 ms` headless), `plate` drawing **4.15–5.31 ms/frame** (`5.39 ms` headless); `?debug` `status.gpuPasses` **32.39–38.80 ms/frame** (`solver step` 22.49–28.40, `plate` 4.11–5.41, `surfaceHeight` 3.57–5.21, `slosh` 0.85–1.08). Split across 19–20 solver stages (**26.38–31.68 ms** headed, **28.56 ms** headless): `surfaceHeight` 6.03–6.20 ms (19–24%), `mix` 4.17–5.08 ms (15–16%), `advect dye` 3.44–4.96 ms (13–16%), `bodies` 2.42–2.52 ms (8–9%), `mix force` 1.40–2.96 ms (5–9%), `thin gap` 1.87–2.57 ms (7–8%), `carry heat` 1.64–2.44 ms (6–8%), `slump` 1.67–1.96 ms (5–7%), `dye disperse` 1.01–1.05 ms (3–4%), `thin body` 0.64–1.09 ms, `slosh` 0.00–0.77 ms. **Pass counts**: carry substeps `n` = **7–13** (median 11, Courant 2.58–4.94, `capped=0`, `clamped=0`); whole mode runs `7.20` compute passes/step, `266.2` direct dispatches/step, `128.0` indirect dispatches/step (4 carries × 32 indirect slots, of which 80–104 are `(0,0,1)` empty jobs). Note: `npm run stages` does not yet print individual drawing passes (`plate`) or carry substep/dispatch counts.
- ~~**53-5d** *(from 53-5 P2; S)*: Pass count per tile (e.g. 8×8 / 16×16 / 32×32 tiles) at 512² and 768², to measure how skewed the Courant number is across tiles and decide step 9a (per-tile passes vs flux-form semi-Lagrangian carry).~~ **Shipped 2026-12-06** (measured on `origin/main` `7376265d`, Apple M4, Metal, `Classic` / `classic`, `seed=1`, simulated audio, `?debug&look=classic&seed=1&tier=local&sim=<N>&steps=60`, 40 samples spaced `0.1` s `simTime` over `simTime 1.0–5.1 s`, reading `carryFaces` + `hsMob` per tile with bit-exact `0.000e+0` agreement against `carrySub.c`; `n = clamp(ceil(c / 0.4), 1, 33) | 1`):
  - **512²** (`14.4 steps/s`, `capped=12`, `clamped=3`; global `n = 7–33`, med `13.0`, mean `13.15`, Courant `2.44–14.16`, med `4.54`):
    - **8×8** (`3324/4096` active): active mean `n = 3.99` (med `3.48`, raw `3.47`, `p50=3.8, p90=5.8, p95=6.4`), `60.5%` need `n<=3`, `85.5%` `n<=5`, `0.1%` hit `globalN`; carry cell-substeps vs global: `31.6%` within-dish (**3.40×** fewer), `27.2%` all w/ rim=1 (**3.93×**), `25.6%` active-only (**4.19×**).
    - **16×16** (`856/1024` active): active mean `n = 4.41` (med `3.93`, raw `3.90`, `p50=4.3, p90=6.5, p95=7.0`), `51.9%` `n<=3`, `80.4%` `n<=5`, `0.4%` `globalN`; work vs global: `35.0%` within-dish (**3.05×**), `30.6%` w/ rim=1 (**3.48×**), `29.2%` active-only (**3.65×**).
    - **32×32** (`224/256` active): active mean `n = 5.06` (med `4.67`, raw `4.57`, `p50=5.0, p90=7.5, p95=8.3`), `39.4%` `n<=3`, `71.2%` `n<=5`, `1.2%` `globalN`; work vs global: `40.2%` within-dish (**2.63×**), `36.2%` w/ rim=1 (**2.91×**), `35.2%` active-only (**3.00×**).
  - **768²** (`7.3 steps/s`, `capped=476`, `clamped=369`; global `n = 25–33`, med `33.0`, mean `31.60`, Courant `9.28–200.14`, med `15.56`; 11 uncapped samples med `27.0`, 29 capped at `33`):
    - **8×8** (`7392/9216` active): active mean `n = 5.21` (med `4.53`, raw `4.71`, `p50=4.9, p90=7.7, p95=9.1`), `44.1%` `n<=3`, `76.2%` `n<=5`, `91.8%` `n<=9`, `0.2%` `globalN`; work vs global: `16.5%` within-dish (**6.76×**; uncapped `15.6%` / **6.58×**, capped `16.8%` / **6.83×**), `13.8%` w/ rim=1 (**7.98×**), `13.2%` active-only (**8.43×**).
    - **16×16** (`1884/2304` active): active mean `n = 5.99` (med `5.30`, raw `5.49`, `p50=5.4, p90=9.2, p95=11.4`), `34.2%` `n<=3`, `67.3%` `n<=5`, `88.3%` `n<=9`, `0.4%` `globalN`; work vs global: `18.9%` within-dish (**5.77×**; uncapped `18.0%` / **5.65×**, capped `19.3%` / **5.82×**), `16.0%` w/ rim=1 (**6.77×**), `15.5%` active-only (**7.06×**).
    - **32×32** (`484/576` active): active mean `n = 7.41` (med `6.66`, raw `6.92`, `p50=6.4, p90=12.3, p95=16.4`), `22.5%` `n<=3`, `52.6%` `n<=5`, `80.3%` `n<=9`, `0.9%` `globalN`; work vs global: `23.4%` within-dish (**4.58×**; uncapped `22.5%` / **4.50×**, capped `23.8%` / **4.61×**), `20.2%` w/ rim=1 (**5.30×**), `19.7%` active-only (**5.45×**).
  - **For step 9a:** Skew inside the dish is high (`<1%` of tiles ask for `globalN`); `8×8` or `16×16` per-tile passes cut carry cell-substeps by **3.1–4.2×** at 512² and **5.8–8.4×** at 768², while `32×32` loses ~20–25% of that saving (`2.6–3.0×` / `4.6–5.5×`). Note step `53-1` still gates whether the `33`-pass spikes come from a double-push before building 9a vs 9b.
- **53-5e** *(from 53-5 P3; owner + projector; 3–4 Air h)*: A governor log of one two-hour set, warm, in the Mac app, at the projector's size, with the Mac's thermal state, on battery and on power.
- **53-5e audit (2026-12-06, `origin/main` `9f550e3e`, no source, check, or Mac-app code changed):** `53-5e` remains open for an owner + projector session and Mac-app / harness wiring:
  1. *Owner + physical rig blockers:* `system_profiler SPDisplaysDataType` on this Mac sees only `Color LCD` (`2560 x 1664 Retina`, no projector attached), `pmset -g batt` reads `AC Power` (an automated run cannot switch physically between battery and AC power), and two warm two-hour sets (`3–4 Air h`) exceed the 40-minute foreground run cap. `Gate 1` above already notes P3 does not hold the gate.
  2. *Protected Mac-app boundaries & current logging gaps:* `desktop/`, `scripts/desktop.mjs`, and `mac/` are out of bounds here. In Electron (`desktop/`), `scripts/soak.mjs` already logs per-minute `grid`, `stepRate`, `p50`/`p99`/`worst`, and `thermal` (`powerMonitor.getCurrentThermalState()` + `pmset -g therm`) to `minutes.jsonl`, but does not open a projector window (`StagePixels`), record power source / Low Power Mode, or drain `QualityGovernor.moveLog` (capped at `MOVE_LOG = 64` in `src/lib/governor.ts`) and `stepMs`/`drawMs`/`workMs`/`postLevel`. In `mac/Sources/ChromaGlassNative/`, no `ProcessInfo` thermal-state or Low Power Mode bridge exists yet (wired in Stage C under `53-12b`).
- ~~**53-5f** *(from 53-5 P4; S)*: A step with the 128 empty indirect dispatches removed (4 carries × 32 `dispatchWorkgroupsIndirect` slots; 124–128 empty at 256² `n=1–5`, 80–104 empty at 512² `n=7–13`), alternating pairs against main, to decide whether step 10 skips them.~~ **Shipped 2026-12-06** (measured on `origin/main` `9f550e3e`, Apple M4, Metal, `Classic`, `seed=1`, `?debug&look=classic&seed=1&tier=local&sim=<N>&steps=60`, 5 alternating pairs per condition in headed Metal Chromium plus 40 alternating triplets in an isolated Metal microbenchmark):
  - **The 4 carries (`128` indirect slots/step):** `bodyAdvectSplitOnSub`, `bodyAdvectSub`, and `mixAdvectSub` via `carrySubsteps` (`src/gpu/fluid/passes.ts:1185-1195`, 96 slots) **plus** `surfaceAdvectOn` via `SurfaceHeight.step` (`src/gpu/surfaceHeight.ts:320-325`, 32 slots). All 4 read `this.carryInd` (`16` pairs × 2 halves).
  - **256² `audio=none` (bit-identical `n = 1` every step, `127.2 → 0.0` indirect dispatches/frame, all 128 empty removed):** `solver step` GPU `6.237 → 5.150 ms` (`med(B-A) = -0.875 ms`, `-15.48%` paired), `solver step + surfaceHeight` `7.452 → 6.343 ms` (`-0.686 ms` paired, `-9.91%`); stage split: `advect dye` `0.583 → 0.337 ms` (`-0.241 ms`, `-42.28%`), `carry heat` `0.431 → 0.186 ms` (`-0.230 ms`, `-56.83%`), `mix` `1.071 → 0.844 ms` (`-0.154 ms`, `-21.27%`).
  - **256² `audio=simulated` (`n = 1–7` med `3`, `128.0 → 9.2` indirect dispatches/frame via `carryHeard` `f[1]`):** `solver step` `5.669 → 5.504 ms` (`-0.165 ms`, `-2.91%`), `surfaceHeight` `1.006 → 0.921 ms` (`-0.085 ms`, `-8.44%`), total `6.674 → 6.425 ms` (`-0.250 ms`, `-3.74%`), `frameMs` `22.70 → 18.26 ms` (`-1.460 ms`); stage split: `advect dye` `0.665 → 0.573 ms` (`-0.092 ms`), `carry heat` `0.374 → 0.271 ms` (`-0.097 ms`).
  - **512² `audio=simulated` (`n = 9–15` med `11`, `171.4 → 52.1` indirect dispatches/frame, `~80–104` empty removed/step):** `solver step` `20.586 → 19.496 ms` (`-0.433 ms` paired, `-2.10%`), `surfaceHeight` `3.588 → 3.314 ms` (`-0.221 ms`, `-6.17%`), total `24.238 → 22.810 ms` (`-0.842 ms` paired, `-3.47%`), `simMs` `17.736 → 16.083 ms` (`-5.930 ms` paired), `frameMs` `55.10 → 45.96 ms`, `steps/s` `21.5 → 23.1`; stage split: `advect dye` `4.032 → 3.654 ms` (`-0.294 ms`), `carry heat` `2.358 → 1.883 ms` (`-0.498 ms`).
  - **Isolated Apple M4 Metal microbenchmark (40 alternating triplets, `0` vs `88` vs `128` `(0,0,1)` `dispatchWorkgroupsIndirect` with `setPipeline` + `setBindGroup`):** `0` empty `med 0.000 ms` (`mean 0.023 ms`), `88` empty `med 0.852 ms` (`mean 0.763 ms`, `diff88Med = 0.786 ms`), `128` empty `med 1.180 ms` (`mean 1.108 ms`, `diff128Med = 1.180 ms`) — ~**8.5 µs GPU overhead per empty indirect dispatch**.
  - **For step 10:** **Yes, skip them.** Even `(0,0,1)` indirect dispatches cost ~0.7–1.2 ms/step across the 4 carries (more than the 0.1–0.4 ms guess). Note for step 10's design: because `carryPlan` computes `n` on the GPU and `carryHeard` reads `carrySub[1]` back 1–2 frames late, skipping slots must include a sliding-max/speed headroom (e.g. recent peak + margin) across both `carrySubsteps` and `SurfaceHeight.step` (`surfaceAdvectOn`) so a sudden kick never drops an active pair.
- **53-5b-2** *(from 53-5b; Claude Code; S)*: Raise `WORK_BUDGET_MS` in `src/lib/governor.ts` from `9` to `11` (and update `budgetAt(120)`'s `5.5 ms` comment) alongside `scripts/rungs-120.mjs`. Testing `WORK_BUDGET_MS = 11` locally passed `scripts/rungs.mjs` (`calm` at `768²@2.00 = 11.625 ms ≥ 11`, `busy = 12.9 ms ≥ 11`) but failed 6/165 checks in `scripts/rungs-120.mjs`: (1) `nibble` (`4.9 ms` at 120 Hz) sits below `budgetAt(120) = 5.5 ms` so `feather` climbs back into `120/s` and skips 32 steps (`46e-4`); (2) `Poster` (`512²@1.00`, `4.0 + 8.2`) climbs back to `60/s` at 120/144 Hz and undoes the climb (`46e`, `46e-5`); and (3) `light` (`768²@2.00 = 11.625 ms` at 60 Hz) predicts `10.69 ms < 11` at 144 Hz (`46e-3`) because `workAt` (`src/lib/governor.ts:878`) scales `step` by `rate * emaFrame * 0.001` (`< 1` at 144 Hz two-refresh frames) rather than `rate / 60`. Fix `workAt` / update `scripts/rungs-120.mjs`'s replay inputs and re-measure governed `poster-1969` and `classic` before and after.
- **53-5c audit (2026-12-06, no code or checks changed):** `53-5c` stays open because adding a check script and Mac-shard entry (`scripts/checks.json`, `.github/workflows/checks.yml`) is Claude Code's alone (`AGENTS.md`, `docs/handoff.md`), and three CI/measurement facts came out of measuring the proposed protocol on `origin/main` (`eb29af67`, Apple M4 Metal, `?debug&look=classic&seed=1&tier=local&sim=<N>&steps=60`, simulated audio, headless Chromium):
  1. *Instant EMA vs sampled window:* A single `solver step` readout at `t = 10 s` (`GpuProfiler` EMA, `alpha = 0.1`) swung enough at `256²` (`4.26–6.37 ms` in run 1: `A med 5.394 ms` vs `B med 5.022 ms`, `medB/medA = -6.90%`, `med(B_i/A_i) = -11.79%`; in run 2: `A med 6.184 ms` vs `B med 7.144 ms`, `medB/medA = +15.51%`, `med(B_i/A_i) = +21.61%`) to falsely trip a `>10%` gate on an A/A run against itself, because simulated audio (`Beat Squeeze`/`kickGlass`) modulates carry substeps (`n = 1–5`) while headless Chromium runs `31–52 steps/s`. Taking a 4 s window (`20 × 200 ms`, `t = 10..14 s`) on the same `256²` run 2 held A/A well inside 10% (`winMed`: `6.574 vs 6.598 ms`, `medB/medA = +0.37%`, `med(B_i/A_i) = -6.37%`; `winMean`: `6.493 vs 6.466 ms`, `medB/medA = -0.42%`, `med(B_i/A_i) = -5.71%`). `512²` at `t = 10 s` was already tight (`A med 17.336 ms` vs `B med 17.184 ms`, `-0.88%`, `med(B_i/A_i) = -0.04%`).
  2. *No Mac shards on PRs (`19ak-20`) & checkout depth:* `checks.yml`/`scripts/reach.mjs` run Mac shards only on `main` deploys, and `checks.yml:488` checks out `fetch-depth: 1`; comparing against `main` on a deploy needs `HEAD^1` (`fetch-depth: 2` or worktree fetch) rather than PR base.
  3. *`macos-15` lacks `timestamp-query` & shard budget:* `macos-15` grants `timestamps false` (`docs/plan/14-show-at-the-gig-2.md`), so GPU `solver step` timestamps only exist on `owner-mac`, and 5 alternating pairs across both grids take `~3.8–5 min` against the 18-min Mac shard `ROOM`.

New baseline measurements and split items from `53-6` (2026-12-06, `origin/main` `c895d7e2`, Apple M4 Metal):

- **53-6 (pace, form size, and detail spectrum slope per look, 41 house looks):** measured 2026-12-06 on `origin/main` (`c895d7e2`, Apple M4 Metal, `60 s` takes on `seed=1` via `scripts/film.mjs` with `--external:reelreader`, `gpu=mid&tier=local`, simulated audio, `4` samples/s in `reelreader 0.3.7`; `*` marks 4 takes with `spectrum.reliable=false`):
  - **Summary (`41` looks vs real shows `REAL_SHOWS` `turnover 1.51–2.43 s`, `spectrum -2.7 to -3.2`):** median `turnover = 3.67 s` (`28/41 > 2.43 s`, `23/41 > 3.0 s`, `5/41` in `1.5–2.43 s`, `8/41 < 1.5 s`); median `scaleX = 5.0%`; median `spectrum = -3.16` (`9/41` inside `-2.7..-3.2`, `13/41 > -2.7` shallower/too noisy or dotted, `19/41 < -3.2` steeper/too smooth). Hero `classic`: `turnover 4.82 s` (was `10.7 s` on 2026-11-12), `own 2.82 %/s`, `whole 0.45`, `13.6%×27.3%`, `spectrum -2.08`.
  - | Look | turn (s) | own (%/s) | whole | scaleX%×Y% | forms | edge% | spec | col | swells/m | calm |
    |---|---|---|---|---|---|---|---|---|---|---|
    | acid-trip | 0.49 | 9.60 | 0.44 | 4.7×4.6 | 12 | 2.32 | -2.61 | 74.4 | 2.0 | 6% |
    | aurora-borealis | 2.73 | 1.32 | 0.12 | 3.6×11.3 | 8 | 1.44 | -3.23 | 141.9 | 1.0 | 5% |
    | bass-drop | 1.75 | 3.96 | 0.61 | 6.9×7.1 | 3 | 2.12 | -4.25 | 139.1 | 0.0 | 4% |
    | cell-bloom | 3.07 | 2.66 | 0.77 | 8.2×10.0 | 4 | 4.14 | -2.09* | 139.2 | 2.0 | 28% |
    | chemical-clock | 4.98 | 2.26 | 0.42 | 11.3×10.4 | 5 | 3.69 | -3.86 | 98.9 | 1.0 | 3% |
    | chemical-garden | 90.09 | 0.10 | 0.31 | 9.4×7.4 | 1 | 1.59 | -4.69 | 65.2 | 5.9 | 58% |
    | classic | 4.82 | 2.82 | 0.45 | 13.6×27.3 | 2 | 3.58 | -2.08 | 106.5 | 1.0 | 24% |
    | classical-vibe | 0.70 | 4.86 | 0.38 | 3.4×3.6 | 32 | 1.56 | -3.16 | 98.6 | 0.0 | 0% |
    | clock-glass | 2.26 | 1.84 | 0.38 | 4.2×4.2 | 11 | 2.41 | -3.21 | 81.0 | 2.0 | 8% |
    | comet | 22.43 | 0.82 | 0.30 | 18.4×11.4 | 10 | 2.69 | -3.22 | 91.1 | 2.0 | 14% |
    | crowd-plate | 4.54 | 2.86 | 0.44 | 13.0×10.1 | 5 | 4.54 | -4.09 | 112.8 | 0.0 | 2% |
    | cyberpunk | 0.79 | 4.85 | 0.56 | 3.8×3.5 | 11 | 2.51 | -3.54 | 80.2 | 2.0 | 20% |
    | ferro-paint | 1.62 | 2.48 | 0.31 | 4.0×4.5 | 26 | 1.86 | -3.43 | 100.5 | 4.9 | 50% |
    | foam-cells | 19.00 | 0.17 | 0.18 | 3.2×4.9 | 16 | 1.98 | -2.44 | 117.8 | 3.0 | 20% |
    | foam-light | 7.46 | 0.25 | 0.16 | 1.9×2.1 | 17 | 0.96 | -0.91 | 61.9 | 1.0 | 14% |
    | fractal-dream | 0.40 | 9.24 | 0.09 | 3.7×4.3 | 13 | 2.12 | -2.80* | 44.8 | 3.9 | 58% |
    | galaxy | 11.37 | 0.50 | 0.36 | 5.7×18.4 | 11 | 1.78 | -2.99 | 107.9 | 1.0 | 26% |
    | home-movie | 2.74 | 2.85 | 0.34 | 7.8×9.0 | 3 | 3.88 | -3.30 | 124.6 | 0.0 | 6% |
    | jellyfish-bloom | 3.09 | 1.38 | 0.13 | 4.3×4.9 | 1 | 2.25 | -3.18 | 151.0 | 3.0 | 14% |
    | lace-run | 0.64 | 9.66 | 0.34 | 6.2×9.0 | 2 | 2.66 | -3.42 | 114.0 | 1.0 | 18% |
    | lava-lamp | 6.58 | 1.34 | 0.49 | 8.8×9.3 | 1 | 2.47 | -2.97* | 88.8 | 1.0 | 33% |
    | louche | 18.86 | 0.52 | 0.34 | 9.9×7.1 | 4 | 2.51 | -4.43 | 108.7 | 1.0 | 18% |
    | macro-bead | 0.47 | 10.23 | 0.37 | 4.8×5.2 | 9 | 2.19 | -3.00 | 92.3 | 2.0 | 20% |
    | magnet-garden | 5.50 | 0.71 | 0.32 | 3.9×4.3 | 9 | 3.41 | -3.58 | 99.7 | 3.9 | 30% |
    | microscopic-chaos | 4.39 | 1.36 | 0.86 | 6.0×5.6 | 17 | 2.97 | -4.14* | 100.8 | 0.0 | 8% |
    | milk-marble | 44.12 | 0.39 | 0.21 | 17.3×15.0 | 3 | 2.81 | -3.89 | 122.1 | 0.0 | 12% |
    | mushy-mushy | 2.90 | 2.86 | 0.47 | 8.3×9.5 | 22 | 1.48 | -1.17 | 48.0 | 1.0 | 4% |
    | neon-coral-reef | 2.60 | 2.24 | 0.13 | 5.8×8.7 | 17 | 2.29 | -3.59 | 174.8 | 3.0 | 12% |
    | night-sea | 9.12 | 0.55 | 0.33 | 5.0×8.1 | 3 | 2.33 | -3.14 | 100.9 | 1.0 | 14% |
    | oil-and-water | 2.25 | 2.11 | 0.29 | 4.7×6.7 | 12 | 1.93 | -3.63 | 118.8 | 0.0 | 2% |
    | poster-1969 | 4.41 | 1.65 | 0.28 | 7.3×6.5 | 6 | 3.22 | -4.37 | 138.6 | 2.1 | 20% |
    | red-cabbage | 4.91 | 2.25 | 0.29 | 11.0×13.0 | 4 | 4.29 | -3.02 | 115.7 | 1.0 | 5% |
    | roy | 3.67 | 0.76 | 0.33 | 2.8×2.8 | 38 | 0.63 | -1.05 | 158.8 | 0.0 | 12% |
    | saffron-lace | 11.18 | 0.49 | 0.25 | 5.4×6.9 | 7 | 2.65 | -2.40 | 110.7 | 2.0 | 20% |
    | soap-film | 2.91 | 0.78 | 0.35 | 2.3×2.2 | 16 | 1.16 | -1.93 | 107.0 | 0.0 | 9% |
    | soapy-mess | 1.27 | 2.37 | 0.54 | 3.0×3.2 | 30 | 0.96 | -2.18 | 48.1 | 0.0 | 2% |
    | solar-flare | 1.54 | 3.27 | 0.33 | 5.0×4.3 | 12 | 1.88 | -2.59 | 124.6 | 3.0 | 17% |
    | splodascope | 5.64 | 0.63 | 0.23 | 3.5×4.3 | 10 | 2.09 | -2.77 | 81.2 | 0.0 | 12% |
    | stardust-collapse | 1.32 | 3.28 | 0.52 | 4.3×4.4 | 15 | 1.49 | -1.92 | 111.9 | 0.0 | 0% |
    | turing-print | 9.04 | 0.25 | 0.28 | 2.3×2.1 | 23 | 0.70 | -2.48 | 80.1 | 0.0 | 7% |
    | velvet-underground | 14.23 | 0.58 | 0.95 | 8.3×8.1 | 5 | 2.05 | -3.61 | 132.5 | 0.0 | 12% |
- **53-6 (30 s drops alive at two grids × two rates, with what kills them):** measured on `splodascope` (`filmHold=1`, `oilTension=0.9`, `plateRock=0.45`, `rotationSpeed=0.04`) and `classic` (`filmHold=0.8`, `oilTension=0.9`, `plateRock=0.3`, `beatSqueeze=1` at 120 bpm), counting 4-connected oil bodies (`c >= 0.5`, physical min area `>= 6 * (N/256)^2` cells; raw `>= 6` cells also tracked), core oil (`c >= 0.5`), diffuse haze (`0.005 <= c < 0.5`), and open-rim oil loss (`1 - Σc(30s)/Σc(0s)`):
  - **`splodascope` (`35` drops laid):**
    - `256² @60/s` baseline: `35 → 34` (`97%`), `oil 100.00%` (`rimLoss 0.00%`), `core 97.8%`, `haze 3.8%→5.4%`. Control `still` (`rock=0, rot=0`): `35 → 33` (`94%`, `oil 100.00%`, `core 98.1%`, `haze 3.8%→5.1%`). Control `noHold` (`filmHold=0`): `35 → 13` (`37%`, `oil 100.00%`, `core 99.9%`, `haze 3.2%`, `maxArea 273→858e-4` — pure **merging**). Control `stillNoHold`: `35 → 19` (`54%`, `oil 100.00%`, `core 99.2%`, `haze 3.9%` — touching merges + ripening).
    - `256² @30/s` baseline: `35 → 56` (`160%`, `small 1→6`), `oil 99.85%` (`rimLoss 0.15%`), `core 95.9%`, `haze 4.0%→7.6%`.
    - `512² @60/s` baseline: `35 → 132` (`377%`, `raw 171`, `small 1→99`), `oil 98.91%` (`rimLoss 1.09%`), `core 94.1%`, `haze 2.0%→6.5%`. Control `still`: `35 → 151` (`431%`, `small 1→123`, `oil 98.96%`, `haze 6.0%`). Control `noHold` (`filmHold=0`): `35 → 21` (`60%`, `oil 99.98%`, `core 99.4%`, `haze 2.0%` — clean **merging** without shattering).
    - `512² @30/s` baseline: `35 → 410` (`1171%`, `raw 786`, `small 1→400`), `oil 79.95%` (**`rimLoss 20.05%`**), `core 35.4%`, `haze 2.2%→45.3%`. Diagnostic on `512² @30/s still` (`rock=0, rot=0, squeeze=0`): `filmHold=1` hits `courant=22.23` (`n=33`, `capped=2`, `clamped=2`) by step 5 and `courant=14.01` (`capped=11`, `clamped=10`) by step 15, confirming `filmHold` (`mixFilm` unclipped with `pull ∝ N²` and `1/rate` doubling) violently tears drop edges at `512²`, creating carry smear/haze and pushing `1–20%` of the oil over the open rim (split to `53-16a`).
  - **`classic` (`78` bodies at `256²`, `151` bodies at `512²`):**
    - `256² @60/s` baseline: `78 → 75` (`96%`), `oil 100.00%`, `core 93.3%`, `haze 5.7%→11.8%`, `maxArea 53.3→97.8e-4`. Control `still`: `78 → 86` (`110%`, `core 95.0%`, `haze 10.2%`). Control `noHold` (`filmHold=0`): `78 → 28` (`36%`, `oil 100.00%`, `core 97.3%`, `haze 8.0%`, `maxArea 53.3→401.0e-4` — **merging** kills 64%).
    - `256² @30/s` baseline: `78 → 70` (`90%`), `oil 98.85%` (`rimLoss 1.15%`), `core 91.8%`, `haze 6.1%→12.3%`, `maxArea 53.3→141.1e-4`.
    - `512² @60/s` baseline: `151 → 366` (`242%`, `raw 508`, `small 35→285`), `oil 97.12%` (`rimLoss 2.88%`), `core 75.6%`, `haze 4.3%→24.6%`. Control `still`: `151 → 401` (`266%`, `oil 97.11%`, `haze 17.2%`). Control `noHold` (`filmHold=0`): `151 → 42` (`28%`, `oil 95.52%` / `rimLoss 4.48%`, `core 91.1%`, `haze 8.2%`, `maxArea 48.8→718.7e-4` — **merging** + `4.5%` **open-rim leak**).
    - `512² @30/s` baseline: `151 → 428` (`283%`, `raw 629`, `small 35→377`), `oil 90.68%` (**`rimLoss 9.32%`**), `core 46.7%`, `haze 4.6%→46.0%`.
  - **What this decides for step 16:** Before comparing finer oil-edge rungs (rung 1 anti-ripening vs rung 2 conservative phase field), `filmHold` at `512²` (especially at `30 Hz`) must be stabilised (`53-16a`) because it currently shatters drops (`35 → 410`) and drives `9–20%` rim/clamp oil loss on its own; with `filmHold=0`, **merging** is the dominant drop killer (`35 → 13` / `37%` on `splodascope`, `78 → 28` / `36%` on `classic` at `256²`), while **carry smear** raises `haze` (`+6.1%` driven vs `+4.5%` still on `classic` `256²`, `+20.3%` vs `+12.9%` at `512²`) and **open-rim leak** removes `0–1.15%` at `256²` (`4.48%` at `512²` `classic noHold`).
- **53-6b** *(from `53-6`; S–M)*: Known answers for the solver itself from **The Well** (expert solvers' output, CC-BY-4.0: shear flow, Rayleigh-Bénard cells, Gray-Scott patterns), compared by growth rates, spectra and pattern wavelengths, never by pixels (no local Well data or Python `h5py` in this workspace).
- **53-6c** *(found running `npm run film`, 2026-12-06; S)*: `package.json`'s `"film"` and `"showreel"` scripts bundle `reelreader/scripts/watch.mjs` with `esbuild` without `--external:reelreader`, causing `watchweights.mjs`'s dynamic `import('./watch.mjs')` to fail at runtime with `Cannot find module '.../node_modules/.cache/watch.mjs'`.
- **53-16a** *(found measuring `53-6` drops alive, 2026-12-06; S–M)*: Stabilise `filmHold` at `512²` and `30/s`: `mixFilm` is unclipped on the open thin gap (`cells < 0`) with `pull ∝ N²` and `1/rate` scaling, driving `courant=22.23` (`n=33`, `capped/clamped`) by step 5 on a completely still `splodascope` `512² @30/s` plate, shattering `35` drops into `410` specks (`45.3%` haze, `20.05%` oil lost over rim). Check owed: 30 s `splodascope` and `classic` drop-survival + Courant check at `512² @60` and `512² @30`.

## Stage B. Make the step cheap and right (steps 8 and 10 in days; step 9 in months)

**Gate 2** opens when the Air holds the target step 5b sets, under a press. About a week
after gate 1 if step 1 finds a bug. If it does not, the target is reset to what steps 8
and 10 reach, and step 9 is the Mac app's road to 768², not the web's road to 512².

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 8 | **Leaner heavy kernels.** The film's state as one number where it is carried (52-13a-2 scalar `f32` state shipped 2026-12-06, 768² `surfaceHeight.step` `17.80 → 11.50 ms`; `52-13a-2b` dye's faces open); the ferrofluid's faces built once; step 5's GPU counter trace read; passes fused and half precision only where the trace says memory is the limit. | the film is the costliest kernel, about 25 ms at 768² | S each | 3 | none | 52-13a-2b, -6 |
| 9 | **One carry that strides.** Road chosen from steps 1 to 5, and only if step 1 finds the faster flow is right. (a) Per-tile passes: each tile runs only the passes its own fastest face needs, with what crosses each tile border summed so nothing is lost; guess 1.2 to 1.5 times on a 768² step, nothing at 256². A Mac-app item for 768²: alone it cannot reach a 512² target. (b) A flux-form semi-Lagrangian carry: each face's flux follows the area swept back along the flow, so one heavier pass covers several cells (Lin and Rood 1996); it must also take on the per-face holds, the rim, the drift and the corner transport, and keep colour non-negative in a squeeze. | the carry's cost at 512² and up; less blur where passes are many | L, engine: 4 to 9 weeks by the estimate red team (H2c took 8 to 11 PRs over three weeks); 8 to 18 by the scale's engine rule | 4 | 1, 2, 4, 5 | 52-13a; new |
| 9b | **An in-between image at 30 steps a second: a named shortcut, parked** (2026-11-29, the plan's call at the owner's word: not built unless stages B and C leave a tier that cannot hold 60 real steps). A second image drawn with the dye moved half a step along the solver's own velocity gives 60 images a second for one cheap display pass (guess under 1 ms). It is drawn, not solved, so it stands outside "physics writes, rendering reads" and needs the owner's ruling before it is built at all. If allowed: an opt-in for a tier that cannot hold 60 real steps, never a reason to stop stage B, with 60 real steps as the item that replaces it. A same-or-different test on the projector may switch it off; it gates nothing. | smoother motion on machines held at 30 | S to M | 1 | owner (the ruling first) | new |
| 10 | **Fewer empty jobs and a leaner solve.** The open plate's coarse levels in one pass and a warm start with one cycle; **skip the 128 empty indirect dispatches** (`53-5f` measured 2026-12-06: ~0.7–1.2 ms GPU cost across all 4 carries including `surfaceAdvectOn` in `surfaceHeight.ts`). 46s as written (skip the heat's carry behind a flag while the temperature is uniform) was tried and closed unbuilt on 2026-11-29: every coloured cell is heated every step, so the flag froze heat in place (38f-1's bug). It stays open only for a carry that can be skipped safely. | ~0.7–1.2 ms across 256²–512² (P4 measured) | S to M | 1 | 5 | H2c-1b, H2c-2, 46s |
| 11 | **A higher-order carry where step 4 still shows smear.** PPM or WENO5 (a parabola per cell, or three fits weighed by smoothness) for dye and heat; each pass reads about twice as much (guess). Order cannot keep a sharp edge sharp, so the oil's edge is step 16's. | threads and swirled colour stay streaky at 512² and up | M, engine | 2 | 4; 9 done or cancelled by 1 | new; 47a-2 on |

After step 9: per-step amounts made twice as hard at 120 steps a second (46e-7).

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 12 | **Remember where this machine settled** (new work: no item stores a settled rung). The GPU's name sets only the opening rung; the governor then climbs on real timing. Store the settled rung and rate per adapter. No benchmark at launch (it would add 2 s to a 3 to 15 s cold start). Phones open at 256² until a per-rung memory count and one timed phone say otherwise (iOS kills a page that uses too much memory, so the step-down never runs). A timing fallback where `timestamp-query` is missing. An opt-in private count of visitors' GPUs only with the owner's word. (The execution plan's last text timed a pressed plate for two seconds at first launch; the engine red team's reading of the governor, taken here, is that it already measures those seconds.) | the first 10 to 25 s of every later visit; no reload on a phone | S each | 2 | 2b | new; 14j |
| 12b | **Heat and power into the governor; change rung only at a Go.** The Mac app reads the system's thermal state and Low Power Mode; on a warning the rung steps down at the next look change, where the cut hides it, not mid-phrase. | no stutter at minute forty | S to M | 1 | 2b | 14j; new |
| 12c | **Can one levelling of the film cover 1/30 s? Shipped 2026-12-06.** Yes: one Backward-Euler solve (`seconds > 0.04 ? 2 : 1` in `src/gpu/surfaceHeight.ts`) covers `1/30 s` within the 15% ripple-decay bar across `256²`–`768²` (`8.91%–9.03%` at `k2 = 157.1/m`, `1.38%` at `k1 = 62.8/m`), keeps the `256²`/`512²` meniscus (`lcErr` `0.64%`/`1.68%`, `massErr` `0.00000%`) and `thin=0` flow conservation (`0.09207%` at `256²`, `0.07489%` at `512²`, `< 0.1%`), matches the lab picture within `0.114/255` mean (Physical) and `0.438/255` (Classic+caustics), and cuts `surfaceHeight` GPU pass time at 30 Hz (`5.01 → 2.60 ms` at `512²`, `12.80 → 7.69 ms` at `768²` on Metal). Below 25 Hz (`10–20 Hz`) stays on two substeps so `10 Hz` holds `13.34%` (< 15%) instead of `25.66%`. | a solve a step at 30 | S | 1 | none | new |
| 12d | **Shader compile time at launch, with a cold-open bar.** 13.5 of a 15.5 s cold open is compiling 65 pipelines (measured, the efficiency hunt's report in the project's files; 14v-10's own run reads 8.75 s and 56 pipelines). The display shader cut into passes, compiled for what a look uses. Device-loss recovery (§54) is as slow as this is. Its bar is `openingtime --bar`'s 52 asked before the first step (main asks 88 on Lava Pop's Classic), owed since 2026-12-05 (19ak-30c): this PR takes `--owed=count` out of its run line in `scripts/checks.json`. | the first impression; seconds of dark after a GPU loss | L (the 14v family took 15 PRs over 54 days) | 2 | none | 50e, 14v-10 (46a and 46m, the family's first two, shipped) |
| 13 | **A quiet page first, then decide the worker.** The 6.8 to 10.1 ms of late frames was measured on a probe page under a synthetic load, and 14f-midi has since cut renders from 121 to 10 a second. Do the page-quietening batch (`46h` PR `#1203` and `46p` PR `#1205` open awaiting review; `46j` first 3 sites shipped `#1162`, `fillPlateUniforms` shipped here `42,184.8 → 1,971.5 B/call`), then re-run `npm run offthread` against the real page (`53-13-1..4` below). The plate in a worker stays a later decision, priced honestly: L, after the rest of 50c (about 10 more moves at 20 KB each), with seven page-only dependencies to carry (recording, video pours, the projector window, the Metal bridge among them). | jitter, weeks sooner | S each; the worker L+ | 3 | none | 46h, 46j (`53-13-1`, `53-13-2`), 46n (`53-13-3`), 46p, `53-13-4`; then 50c-7c, 50c-7d, 50d = 52-12, 13-native-6 |
| 13b | **120 Hz in the Mac app: two one-hour probes on the M5 Max's first day.** The private WebKit preference that lifts the 60 Hz cap (WebKit 294338), and the `offthread` worker page loaded in the Mac app. The Metal benches stay synthetic job chains. No "real step encoded in Metal": that is a port of the solver, which 52-13b rules out, and H2c-1 showed job fees are inside the noise. | whether 120 Hz needs native drawing | S | 0 | the M5 Max | 52-13b with 13.8b; 13-native-7 |

- **53-12d-1 (partly shipped — first piece of `53-12d`, 88 → 80 asked, 86 → 78 ledger):** deferred pipelines unasked on Classic (`scaleDye:rgba32float`, `mgZero`, and the old-plate current kernels `currentForces`, `curDivergence`, `curPressure`, `curGradient` behind `open.thinGap`), fused `mixRelax` into `mixUpdate` and `bodyLay` into `bodyLand`, and avoided the extra `scaleDye:dye` + second `bodyUnspread` dispatch in `disperseDye`. `openingtime --bar --runs 1 --owed=count` stays with `--owed=count` until the remaining items hit `<= 52`.
- **53-12d-2 (open, next piece of `53-12d`):** Display/plate pass split (`50e`, open in PR `#1206` on `src/gpu/wgsl/plate.ts`) and per-look compilation of `plate/display` variants.
- **53-12d-3 (open, remaining piece of `53-12d`):** Fuse thin-gap multigrid, warm-start, and carry setup kernels (`hsRestrict0`/`hsRestrict`, `hsProlong0`/`hsProlong`, `hsSmooth0`/`hsSmooth`, `hsWarmDot`/`hsWarmFit`/`hsWarmScale`, `carryCourant`/`carryPlan`, `heatPack`/`heatUnpack` once verified against `ferro-paint`).
- **53-12d-4 (open, remaining piece of `53-12d`):** Trim `surfaceHeight` (10 pipelines in Classic's ahead list) and slump/carry format variants until `node scripts/openingtime.mjs --bar --runs 1` asks at most `52` pipelines before Classic's first step, then remove `--owed=count` in `scripts/checks.json`.

- **53-12b audit (2026-12-06, `origin/main` `815a12f6`, no source, check, or Mac-app code changed):** still open; no code or check changes made here because `53-12b` hits four blockers owned by Claude Code / the owner:
  1. *Open upstream dependency (`53-2b` / `14aa-4`):* `53-12b` lists `Needs: 2b`, and `53-2b` is still open on `origin/main` (blockers recorded in PR `#1237`). `QualityGovernor` (`src/lib/governor.ts`) still drops the step rate (`60 → 30`) before stepping down a rung (`slow` / `dropping`), and `npm run rungs` (`165/165`) + `npm run carrycap` (`12/12`) enforce that policy.
  2. *Protected Mac-app boundaries (`mac/`, `desktop/`, `scripts/macshell.mjs`):* neither `desktop/preload.cjs` nor `mac/Sources/ChromaGlassShellCore/Resources/bridge.js` exposes system thermal state or Low Power Mode on `window.__CHROMAGLASS_NATIVE__`, and `npm run macshell -- --core` (`84 of 84 passed`) holds both bridges to one contract unless a member is listed in `OWED` in `scripts/macshell.mjs`. Both Mac apps and the check files are out of bounds for this run.
  3. *Cross-domain export changes (`src/app` → `src/components` → `src/lib`):* routing look changes ("Go": `sendLook`, `deckGo`, and song-change fades in `src/app/useLookFades.ts`, `src/app/useWallLook.ts`, `src/app/useSongChangeFades.ts`) through `LiquidVisualizerHandle` (`src/components/visualizerHandle.ts` / `src/components/LiquidVisualizer.tsx`, which is over the 100 KB ceiling in `npm run sizes`) into `QualityGovernor` (`src/lib/governor.ts`) and feeding thermal/power signals into the governor requires changing exports across domains.
  4. *Owner decisions, missing checks, and baseline:* which moves defer to a Go vs act immediately (`failRung` `'memory'` and carry cap `'carry'` vs thermal warnings, severe thermal states, and long single-look sets with no Go) and whether the step-down hides inside a cut (`docs/plan/53-speed-then-visuals-2.md` "Tests that are the owner's to design") need the owner's ruling/eyes, no `53-12b` check exists yet (Antigravity never writes or edits checks), and the warm two-hour baseline ("no stutter at minute forty") is still owed under `53-5e` (`#1243`).
- **53-13b audit (2026-12-06, `origin/main` `f1dfc482`, no source, check, or Mac-app code changed):** still open; no source, check, or Mac-app code changed here because `53-13b` hits three blockers:
  1. *Missing 120 Hz / M5 Max hardware (`Needs: the M5 Max`):* `system_profiler SPHardwareDataType SPDisplaysDataType` and `NSScreen.screens` on this Mac show `Apple M4` (`Mac16,12`) with a `60` Hz `Built-in Retina Display` (`2560 x 1664 Retina`), not the M5 Max and not a 120 Hz ProMotion panel. Neither Probe 1 (lifting `WKWebView`'s 60 Hz `requestAnimationFrame` cap, WebKit 294338) nor Probe 2 (loading `scripts/offthread.mjs`'s `OffscreenCanvas` worker page in `WKWebView`) can measure 120 Hz cadence here (Stage H schedules both probes on the M5 Max's first day after `50h`).
  2. *Protected Mac-app and check boundaries (`mac/`, `desktop/`, `scripts/offthread.mjs`, `scripts/macshell.mjs`):* `mac/` and check scripts are out of bounds for this run. Inspecting `mac/Sources/ChromaGlassNative/KeepDrawing.swift` and `ShowWindow.swift` shows only `hiddenPageDOMTimerThrottlingEnabled`, `hiddenPageDOMTimerThrottlingAutoIncreases`, `pageVisibilityBasedProcessSuppressionEnabled`, and `windowOcclusionDetectionEnabled` are toggled (via `_set<Key>:` / `setValue(false, forKey:)`); no 60 FPS preference is set. Inspecting `WKPreferences` on this Mac shows `PreferPageRenderingUpdatesNear60FPSEnabled` (`"Prefer Page Rendering Updates near 60fps"`) lives in `WKPreferences._features` / `_experimentalFeatures` with `default = 1` (toggled via `_setEnabled:forFeature:` / `_setEnabled:forExperimentalFeature:`, not a `_set<Key>:` selector).
  3. *Owner decision:* `53-13b` decides whether 120 Hz needs native drawing (`52-13b` with `13.8b`; `13-native-7`) once measured on the M5 Max.
- **53-12c-1** *(found measuring 53-12c, 2026-12-06; S)*: `scripts/surfaceheight.mjs` tests (a) meniscus and (c) conservation only at `60 Hz` (`256²`), not `30 Hz`; add `30 Hz` meniscus and flow-conservation checks there, and check `512²` `thinGap=1` sharp oil-rim clamping in `surfaceFluxFinish` (`max(0.0, hNew + divMp)` gained `+0.29%` at `dt=0.012` / `+1.05%` at `dt=0.024` over 300 steps at `30 Hz` vs `0.061%` at `60 Hz`, whereas `main`'s old `levelSubs=2` blew up to `0` at step 21–24).
  - **53-12c-1 audit (2026-12-06, `origin/main` `f6b376cc`, no source or check code changed):** still open; no `scripts/` or `src/` changes made here because adding `30 Hz` checks to `scripts/surfaceheight.mjs` is Claude Code's alone (`docs/handoff.md`) and `surfaceFluxFinish` has no red check on `origin/main` yet (`npm run surfaceheight` passes `5/5`). Measured on Apple Metal (`origin/main` `f6b376cc`):
    1. *30 Hz meniscus (`60` steps = `2 s`, `120` steps = `4 s`):* `256²` (`60` steps) `lcErr=0.64%`, `maxErr=0.24%`, `rmsErr=0.10%`, `massErr=-0.00000%`; `256²` (`120` steps) `lcErr=0.41%`, `maxErr=0.18%`, `rmsErr=0.04%`, `massErr=0.00000%`; `512²` (`60` steps) `lcErr=1.68%`, `maxErr=0.59%`, `rmsErr=0.19%`, `massErr=0.00000%` (all inside `< 10%`).
    2. *30 Hz flow conservation (`10 × 30 = 300` steps vs `60 Hz` `10 × 60 = 600` steps):* `256²` `thin=0` `dt=0.012` `+0.09186%` (`dt=0.024` `+0.09207%`, vs `60 Hz` `+0.05957%`), `256²` `30 Hz` `thin=1` `dt=0.012` `-0.00000%` (all `< 0.1%`). At `512²` `thin=1`, `60 Hz` `dt=0.012` holds `+0.03252%`, while `30 Hz` exceeds `0.1%` (`+0.31498%` at `dt=0.012`, `+0.80773%` at `dt=0.024`).
    3. *Root cause of clamping gain and old `levelSubs=2` blow-up:* `surfaceFluxFinish` (`src/gpu/wgsl/surfaceHeight.ts:433`) clamps `hNew = max(0.0, hNew + divMp)`. Because `sum(divMp) = 0`, any cell clamped to `0.0` leaves its neighbors keeping the incoming flux, creating net mass on the grid right after `lab.vel` flushes steepen the rim (`512²` `30 Hz` `dt=0.024` `thin=1`: step 1 clamped `14` cells, `worst=(163,267)` `z=1.23e-3` `raw=-3.03e-4`, `+0.00648%`; step 2 clamped `1` cell; steps `3..30` clamped `0`; step 31 after the second `lab.vel` flush clamped `75` cells, `worst=(311,251)` `z=1.04e-3` `raw=-3.28e-3`, `+0.23011%`; step 32 clamped `14`, `+0.25266%`). Under `53-12c`'s old `levelSubs=2` (`seconds > 0.02 ? 2 : 1`), `s=0`'s clamped spikes fed `s=1`'s `mob = h³/(3μ)` with warm-started `pWarm`, triggering cubic runaway after step 31 (`max|p|`: `211` → `4.99e3` → `1.74e4` → `6.57e5` → `5.21e8` at step 34, then `NaN` across all `262144` cells at step 35 where `max(0.0, NaN)` zeroed `h`).
    4. *Scratch-tested candidate fixes (no `src/` files edited):* setting `pWarm = 0.0` in `surfacePrepLevel` stopped the `levelSubs=2` blow-up (`+0.00228%` / `-0.00000%`) but degraded `256²@30Hz` meniscus (`lcErr 0.64% → 2.50%`, `maxErr 0.24% → 5.24%`) and ripples (`k1@60 0.72% → 2.29%`, `384@30 9.00% → 10.46%`) while leaving `+0.00648%` gain on `levelSubs=1`; conservative FCT cell-outflow limiting (`min(1, hOld / outSum)` per donor cell in `surfaceFluxFinish`) preserved `pWarm` meniscus (`0.64%`), ripples (`k1@60 0.72%`, `k2@60 4.73%`, `384@30 9.02%`), and `256² thin=0` (`0.05957%` / `0.09207%`), reduced `512²` `thin=1` `30 Hz` mass error to `0.00000%` (`dt=0.012` and `0.024`), and eliminated the `levelSubs=2` blow-up (`-0.00000%`). Check owed: `30 Hz` meniscus (`256²`) and flow-conservation (`256²` `thin=0` + `512²` `thin=1` at `30 Hz` within `0.1%`) in `scripts/surfaceheight.mjs` before deciding/landing the `surfaceFluxFinish` flux limiter.

Remaining page-quietening and worker-decision items split from `53-13` (2026-12-06, `origin/main` `0cbac9bf`):

- **53-13-1** *(from `46j`; S)*: Eliminate per-step allocations in `PatchBay.fold` (`src/lib/sceneMap.ts`, measured `5,847.7 B/call` on `origin/main` `0cbac9bf` with 4 cords + 1 extra) and `stepPlateBeads` / `BeadField.step` (`src/sim/beadStep.ts`, `src/lib/beads.ts`, measured `14,373.7 B/call` on `origin/main` `0cbac9bf` for 12 beads). Check owed: `npm run eargc` lines for both.
- **53-13-2** *(from `46j`; S each)*: Remaining `46j` allocators (`deriveStep` in `src/sim/fluidSimulation.ts`, `sourceSettings` in `src/lib/plateSources.ts` / `src/engine/frame/draw.ts`, per-frame `engineStatus` comparison object in `src/engine/debug.ts`, and placing the 186 KB frame allocation), plus the `npm run eargc` line owed for `fillPlateUniforms`.
- **53-13-3** *(from `46n`; S each)*: Remaining per-frame GPU device calls (`WebGPUFrameProbe` separate `submit()` and per-frame `createView()` / `bindGroup()` in `src/gpu/probe.ts`, `WebGPUPostChain` writing `this.ubo` up to 3× before one submit in `src/gpu/post.ts`, `readbackAsync` `sim` rewrite, `packDye` + `packVel` kernel merge).
- **53-13-4** *(needs `46h` `#1203`, `46p` `#1205`, `53-13-1..3`; S)*: Re-run `npm run offthread` against the **real page** (simulated band + fader / Go fade on the app, vs `scripts/offthread.mjs`'s synthetic `14.3 ms × 10/s + 636 KB/frame` probe; on `origin/main` `0cbac9bf` at 30/s refresh the synthetic probe measured `21.8 → 14.3 ms late at the 95th`) to decide `50d = 52-12`.

A rule, not a build: never depend on subgroups. The Mac app lacks them (measured 2026-11-28);
Safari and iPhone by the vendors' tables. Using them also shifts the plate's bits (52-11b).

Stages D to H, the slots, the physics queue's table, what was left out and the sources are in
`53-speed-then-visuals-2.md`.
