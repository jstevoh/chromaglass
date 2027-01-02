# 53. Speed, then visuals: one order for the solver and the picture

Asked by the owner on 2026-11-29 after a night of research and three red teams: take the
open speed work, the open visual work and the new research, and put them in one order. This
file is that order. It holds 29 numbered steps in eight stages (A to H; since 2026-12-18 this file holds stage A, stages B and C are in `53-speed-then-visuals-3.md` and D onward in `53-speed-then-visuals-2.md`), plus lettered steps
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
a day was about 2026-12-10 to 12-14. The first show (54r-0) was about 2026-12-13 and
had first call on the Air, so the gate was moved behind it, to about 2026-12-17 to 12-21.
Since 2026-12-08 the show is 2026-12-30 and the new Mac takes a GPU lane, so the gate goes
back to about 2026-12-10 to 12-14 (guess) and lands well before the show's candidate (12-23). Probe P3 (it needs a projector), the overnight 4096² run
and step 7 do not hold the gate.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 1 | **Is the liquid pushed twice for one press?** Lab answer, 53-2e: yes. On 2026-11-28 the owner chose the whole-glass press (38w-28: Lava Pop's kick presses the whole clock glass, at a real hand's rock), and the dish's flow is now about 12 times faster (measured). That pace is the pick and stays. Its cost: the 768² carries went from 3 passes to 13 to 33. The question is only whether the gap's squeeze and the dish's own push move the same liquid twice (18a-13h, "one press not two"), which would make the flow faster than a squeezed film's physics allows (liquid pushed outward, faster further out and the faster the gap closes). Finish the paused slowdown thread's runs: the face map and stages at 768² with `beatSqueeze`, `kickGlass` and `plateRock` each off, and at the parents of #1044 and #1056. Its handoffs (`solver-substeps-52-13a-1`, `gpu-speed-batch-d`, 2026-11-29) are in the project's files and its logs on the Air under `~/cg-scratch/solver10x/`. | whether the extra passes are a bug fixed at its source: the largest saving on offer | S | 3 | owner's eyes if Beat Squeeze changes | new; 38w-28, 18a-13h |
| 1b | **The fix, if step 1 finds one. Code shipped 2026-12-16 (#1639; films owed on MBP).** One press: the gap's push is the squeeze film (53-2e), so the dish stops taking the glass as a head where the gap carries it; `npm run onepress` with no `--owed` is the bar (`4/4`, down stroke worst `0.998` at `0.4`, cycle worst `0.1%` at `0.1`, from main's `1.465` and `90.9%`). It changes what `npm run squeeze` measures and the pace of every pressed look, so it is filmed before and after (owed on MBP), and step 6's baseline is taken after it. | passes back toward 3 at 768² | M, engine | 2 | 1; owner (the films) | 18a-13h |
| 2 | **Never clamp a carry; step the grid down, not the rate. Shipped 2026-11-29 (thread "Stop clamping carries and pace the oil mix").** At the 33-pass cap colour travels only 30 to 90% as far as its liquid (measured). carryPlan now counts capped and clamped steps on the GPU (`sub[3]`, `sub[4]`), the solver reads them back every step through a ring (`carryHeard`, src/gpu/fluid/reads.ts) with the fastest face in grids a second, and the governor (lib/carryWatch.ts) steps to the next smaller grid on a capped step, never halves the rate where half the rate would cap, and does not climb into a grid the press's fading peak (half-life 30 s) would cap. `npm run carrycap` (logic) replays it; `npm run substeps` fails on any capped or clamped carry on its plate and holds the counts' known answer; `chromaglassDebug().carry` gives the counts to the Mac checks. Owed: the 768² colour-travel reading on the Air under Lava Pop, before (capped) and after (the governor at 512²), 53-2c. | colour that keeps up with its liquid | S | 1 | none | new; `18-physics.md` (13 cells a step) |
| 2b | **The governor's cost model.** It still believes 30 steps a second halves the work, which stopped being true when the pass count was tied to the step's length (and the film already levels twice when a step is over 20 ms). Scale a step's predicted cost with its pass and levelling counts, and stop dropping the rate first. The step's time is also capped at 0.05, so above Speed 0.125 a plate at 30 steps a second already runs slower than real time. `npm run rungs` replays it. Before stage C picks tiers. | the clamp (step 2) and the refusal to climb both come from this | M, engine | 1 | 2 | 14aa-4; H3a (the cost model, half done, `docs/roadmap.md`) |
| 3 | **Pace the oil's mix in real time. Shipped 2026-11-29 (same thread).** The oil and water separate by a Cahn-Hilliard step (a rule that makes two liquids un-mix and round into drops). It ran four substeps of a fixed 0.012 (`fluid.ts`), not scaled by seconds or cell size, so drops ripened (small ones feeding big ones) at a rate set by the machine's step rate and grid. `mixCHPlan` (src/gpu/fluid/phase.ts) now scales it by the step's real seconds and by n/384 (not 9ae's (n/384)²: the phase field's sharp-interface scaling, M ∝ ε², Magaletti et al. 2013; cheaper, and finer grids ripen less, toward real oil's none). 384² at 60 is today's to the bit; 768² takes 8 substeps (was 4), 512² 6, 256² 3. `npm run oilpace` (4 s, SwiftShader): small drops' loss at 30 steps a second 0.373 of 60's on main, 0.997 now; 384² loses 0.356 of 256²'s (law 0.444; main 0.207). Every oil look at 512² and up un-mixes a little faster a step: film owed, 53-3b. | drops that behave the same on every machine; rung 0 of step 16 | S | 2 | none | new; as 9ae |
| 4 | **Measure the smear (256²–768² shipped 2026-12-06; 4096² overnight still open).** `npm run smear` (`scripts/smear.mjs`, `lab8` shard, `23/23`) runs LeVeque's swirl and Zalesak's slotted disc through the plate's real carry (`carryPlan` + multi-substep cornered `bodyAdvect`) with holds, `OPEN_RIM` and sinusoidal drift on. Measured on Metal (`--software` SwiftShader within 0.01 pp): LeVeque `256² → 512² → 768²` lostContrast `3.10% → 1.77% → 1.27%`, edge `3.252 / 3.802 / 4.212` cells (`l1` `8.42% → 4.91% → 3.56%`); Zalesak `256² → 512² → 768²` lostContrast `15.97% → 8.70% → 6.22%`, edge `4.421 / 4.748 / 5.239` cells (`l1` `43.86% → 24.12% → 17.56%`). No-limiter mutant at `256²` jumps to `8.96%` / `9.077` cells (LeVeque) and `40.03%` / `8.684` cells (Zalesak). Remaining: a 4096² overnight run for passive dye only (the oil's lengths are in cells, so a finer oil is a different model). | the number every carry change is judged by, beside speed | S | 1 (256²–768² done), 8 overnight (4096² open) | 2 for the 4096² run | shipped (256²–768²); 4096² open; 47a-4 |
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
  **Green on main again** (2026-12-15, 50r-4, `78d468b`): `npm run substeps` 15/15, median 3,
  12.7 grids a step (bar 22). Nothing red to brief; the 768² question is step 1's, on the Air.
- **53-2b audit (2026-12-05, `origin/main` `69121833`, no code changed):** still open; waits on Claude Code for cross-domain export shape, check updates, and real-GPU pass-cost baselines (`PLAN.md` places `53-2b` / `14aa-4` in "Next in" after `53-5` P1/P2/P4, `53-5b`, and `53-6`):
  1. *Cross-domain export change:* `QualityGovernor` (`src/lib/governor.ts`) only receives scalar `stepMs` (`solverStepMs` in `src/gpu/gpuTimes.ts` via `src/lib/gpuPasses.ts`) and `CarryReading` (`{ speed, capped, clamped, cap }` in `src/lib/carryWatch.ts`, wired through `PlateRenderer.carry` in `src/sim/frameTypes.ts`, `src/engine/start.ts`, and `src/components/LiquidVisualizer.tsx`). Predicting step cost from pass counts (`carrySub[1]`, `mixCHPlan`, `phaseCHPlan`, `soapPlan`, `slumpPlan`) and `SurfaceHeight` levelling (`levelSubs = seconds > 0.02 ? 2 : 1` in `src/gpu/surfaceHeight.ts`) requires expanding the GPU → engine → `PlateRenderer` → `QualityGovernor` exports across domains.
  2. *Check ownership (`docs/plan/46-quality-efficiency-hunt.md` "14aa-4 is Claude's to write checks for first"):* `npm run rungs` (`165/165` on `69121833`) and `npm run carrycap` (`12/12` on `69121833`) still assert the old policy (`scripts/rungs.mjs`: `a machine that cannot hold the rate gives up the rate first`, `and only then starts giving up the picture`, `coming back, the picture is restored before the step rate`, `it gives sixty up within 6 s of opening`; `scripts/carrycap.mjs`: `and with nothing heard the same frames halve the rate first, as main does`). Stopping the governor from dropping the rate first requires Claude Code to rewrite those checks first.
  3. *0.05 s step cap (`src/sim/fluidSimulation.ts` `this.dt = ... Math.min(Math.max(wantDt, DT_FLOOR), 0.05 * fineShare(this.dtSeconds))`):* `fineShare(1/30) = 1`, so above Speed 0.125 a 30 Hz step caps at `dt = 0.05`; `npm run halfstep` (`9/9`) leaves 30 Hz `dt` unchecked (`46e-7`), `regStepScale` in `fluidSimulation.ts` normalises by `fineShare(this.dtSeconds)`, and lifting `dt` to `0.10` at 30 Hz doubles `stepDisplacement` (and carry substeps) while the governor still drops the rate first, so it needs `46e-7` / `53-2b` checks and real-GPU verification together with the cost model.
  - 2026-12-25, #2332: 2026-12-25: a part shipped as 53-2b-1 (above). Still open: the rate-first order   (53-2b-2, the owner's call), the prediction from pass counts (53-2b-3, a cross-domain export) and   the Mac baselines (53-2b-5). The 0.05 s cap the row names was lifted at thirty by 46e-7e.
  - 2026-12-25, #2467: 2026-12-25: a part shipped as 53-2b-1 (above). Still open: the rate-first order   (53-2b-2, the owner's call), the prediction from pass counts (53-2b-3, a cross-domain export) and   the Mac baselines (53-2b-5). The 0.05 s cap the row names was lifted at thirty by 46e-7e.

- **53-2b-2** (S, the owner's call): stop dropping the rate first. Once thirty has been read to
  save nothing on a plate (the step at thirty near twice sixty's), the governor could give the rung
  and keep sixty. That trades resolution for smoothness, against "keep the MacBook Pro at top
  resolution", and `npm run rungs` ("gives up the rate first", "and only then starts giving up the
  picture", "the picture is restored before the step rate") and `npm run carrycap` ("halve the
  rate first, as main does") assert today's order. Not built: `docs/plan/needs/53-2b-2-rate-first-owner.md`.

- **53-2b-3** (M, open): predict a step's cost at a rate never visited from its pass and levelling
  counts (`carrySub`, the Cahn-Hilliard and soap plans, `levelSubs`), so the first drop to thirty is
  priced before it is made. Needs the counts to cross GPU, engine and `PlateRenderer` to the
  governor, a change of shape between domains, so the owner is asked first; and real pass costs
  from a Mac. 53-2b-1 learns the same ratio by making the move once.

- **53-2b-5** (S, open): read the real ratio on the Air: Classic's step at thirty over its step at
  sixty, on the same grid. The replays use 1.45 to 2. `docs/plan/needs/53-2b-5-step-ratio-air.md`.

- **53-2b-6** (S, idea): a drop to thirty that bought nothing (the ratio near two and the frame no
  shorter) could be undone at once, as a lag drop that bought nothing is (47p-7c-2n-b), instead
  of waiting out the retry. Goes with 53-2b-2.
- **53-3b** Film one oil look before and after 53-3 at 512² on the Air (the looks un-mix 4/3 as
  much a step there now, 2× at 768²).
- **53-3d** Real oil does not ripen in a show (it barely dissolves in water). The oil's
  Cahn-Hilliard still moves oil between drops through the water at a rate that falls with the
  grid; a degenerate mobility, 4c(1-c), as the ferrofluid's (29c, `npm run ferrorest`) would stop
  it at any grid. Every oil check (droplaw, filmhold, pinch, beads, oilride) re-read before it lands.
  **Landed by #1632 (47z-1d) without that re-read**: 19ak-63 b, d, e (53-3d-1 oilpace's witness,
  53-3j a soft edge spreads to haze, the oil checks owed on the Air).
  - *Audit on `origin/main` (`230d6ade`, Metal GPU, 2026-12-06; no code changed — awaits Claude Code re-reading of the oil checks and CI manifest):* Testing face-midpoint degenerate mobility `4m(1-m)` (`m = 0.5*(clamp(cp,0,1)+clamp(cq,0,1))`) in `mixUpdate` (`src/gpu/wgsl/fluid/oil.ts`) stops Ostwald ripening at all grids, passes the shape/breakup checks (`droplaw` 14/14, halo 638→526 cells; `filmhold` 6/6, held 35→33 vs 35→34 and emptiest -0.011→-0.000; `pinch` 6/6, 4.89→4.54 widths/bead; `beads` 5/5; `oillift` 9/9; `lavawax` 3/3), and **breaks five checks** whose assertions depend on bulk mobility or need owner/Claude decisions first:
    1. `npm run oilpace` (`lab7` in CI): `6/6` on `main` (`256²/60` lost `3.77%`, `384²` `0.369×` of `256²`'s) → **`3/6 FAIL`** (`256²/60`, `256²/30`, `384²/60` all keep `1.0000` / `-0.00%`). Retire or rewrite before landing `4c(1-c)`.
    2. `npm run bodies`: `17/17` on `main` (`6.9e-4`) → **`16/17 FAIL`** (`9.5e-2` max oil diff `bodies: 0` vs `1` after 360 steps). GPU trace shows `noDye` keeps `mix`/`vel` bit-identical (`0.000e+0`) through 360 steps, while laying dye introduces a 1-ULP (`1.221e-4` float16) `vel` difference at step 2 on both `main` (`step 100: 6.188e-3 → step 360: 6.874e-4`) and `4m(1-m)` (`step 100: 3.721e-2 → step 360: 9.466e-2`); constant mobility relaxes the transient back under `1e-3`, whereas `4m(1-m)` leaves topological shifts unhealed.
    3. `npm run oilride`: on `main`, `thin` `98.3%` (`1/9 FAIL` vs `99.0%`, see `52-13a-7`), `--plate=air` `97.7%` (`1/11 FAIL` vs `98.5%`), `--plate=old` `98.6%` (`all 9 ok` vs `98.5%`). With `4m(1-m)`: `thin` `98.2%` (`1/9 FAIL`), `--plate=air` `97.5%` (`1/11 FAIL`), and `--plate=old` drops to `98.2%` (**`1/9 FAIL`**).
    4. `npm run lavaround`: `5/5` on `main` → **`3/5 FAIL`** (`lip open` leak meter drops `18.25%` → `0.48%` vs `>= 2%`; `the wax holds round` fails `0.812 against 0.800`, `< 0.12` diff, because `SEALED_TENSION=1, SEALED_CELLS=0.5` small blobs no longer dissolve/smear).
    5. `npm run lavacycle`: `7/7` on `main` → **`5/7 FAIL`** (`the wax comes down`: peak 2 at 40 s reaches `0.75` vs peak 1 at 19 s `0.66`, so `peakOf` picks 40 s leaving 0 s to fall; `no swelling`: `highest from 40 s on` rises `0.18` → `0.26` vs `<= 0.25` bar as `4m(1-m)` slows clearing faint haze in `0.01..0.1` — tied to `53-3h`/`53-3i`). (`npm run rimhold` already fails 3/7 on `origin/main`.)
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
- **53-3h** Read the flow's strain for the hold instead of one grid (53-3g's floor is one number for
  every flow: a stirred plate strains the edge harder than a lamp's convection). The relaxation a
  second in cells, M·dt, against the largest |∇u| the carries already see, with a margin measured
  on the lamp and on a stirred Classic dish at 128² and 256².
  - *Audit on `origin/main` (`a0ed2c4a` / `9253136c`, Metal GPU, 2026-12-06; no source or check code changed — awaits Claude Code / owner decision on `lavaround` vs `53-3d` and `lavacycle`'s `FALL_BY = 40`):* Tested a `carryStrain` pass over `carryFaces` (adjacent valid dish faces `mob >= 0`, Frobenius `|∇u|·dt_step = sqrt(ux² + vy² + uy² + vx²) * disp * n` reduced via `carryMost[1]` → `carrySub[5]` → `carryHeard.strain` in `s⁻¹`) feeding `mixCHPlan(seconds, n, out, strain)` (`due = max(lawDue, margin * strain * seconds)`, keeping `MIX_CH_HOLD_GRID = 256` fallback when `!thin`):
    1. *Baseline strains measured on Metal (`max |∇u|` across dish faces, `s⁻¹`):* `oilpace` `256²/60` `2.91` (`p99 0.29`), `256²/30` `4.78` (`p99 0.29`), `384²/60` `8.05–8.63` (`p99 0.40`); `Lava Lamp` `128²@20s` `7.98–8.16` (30 s peak `20.3–40.2`), `256²@20s` `31.93` (60 s peak `101.7`); `lavaround` (`256²`, `SEALED_TENSION = 4`) `50.1–77.6` (sweep `50–85 s⁻¹`); `Classic` hand (`Beat Squeeze` + `Plate Rock`) `128²` `24.8` peak (`1.68` between kicks), `256²` `48.9` peak (`6.9` between kicks); `Classic` `turbScale` (`0.5`) `128²` `10.5–19.1`, `256²` `139.9–245.8` (pinch spikes up to `1255`). Symmetric strain `|S|` and `128²`-coarsened `|S|` show the same 4× jump from `128²` (`5.94 s⁻¹`) to `lavaround` `256²` (`47.39` / `23.81 s⁻¹`).
    2. *What passes at `margin = 0.20`:* `npm run oilpace` (`6/6`, identical `0.9623 / 0.9618 / 0.9861`, `0.369×`, because `0.20 × 8.63 = 1.73 < 2.88`); `npm run lavacycle` (`7/7`, peak `0.69` at `19 s`, down to `0.12` by `40 s`, `no-swell` `0.18 → 0.13`); `npm run oilride -- --plate=air` (`97.7%` `1/11 FAIL` on `main` → **`98.6%` `all 11 ok`**); `npm run oilride -- --plate=old` (`98.6%` `all 9 ok`, while dropping `MIX_CH_HOLD_GRID` off `!thin` fails at `97.679%`); `npm run substeps` (`13/13`); `npm run wgsl` (`283` shaders). Stirred haze drops at `128²` and `256²` (`classic turb0.5` `256²`: `18.5% → 9.9%`, body cells `4888 → 5952`; `128²`: `29.5%` no-hold / `23.8%` `53-3g` → `20.9%`, body cells `849 / 983 → 1124`; `lava 256²`: `18.8% → 10.1%`; `lava 128²`: `41.8%` no-hold / `17.3%` `53-3g` → `15.6%`, `no-swell` haze `57.4% / 20.7% → 8.7%`).
    3. *Why `53-3h` cannot land as a global `M·dt` hold yet:* (a) **`npm run lavaround` (`256²`, `4/5 FAIL`):** at `margin = 0.20`, `50–85 s⁻¹` raises `M·dt/s` from `53-3g`'s `1.92 s⁻¹` to `~10–17 s⁻¹`, accelerating `53-3d`'s constant-mobility Ostwald ripening so the `3–6` wax bodies coalesce into `1` puddle (`0.589 against 0.524` vs `0.791 against 0.620` on `main`, `lip open` leak `18.25% → 2.55%`); even `margin = 0.05` (`~3.0 s⁻¹`) already drops roundness to `0.721` (failing `< as_it_was + 0.12`) and `margin = 0.10` drops to `0.628`, whereas `lavacycle` (`128²`) requires `margin >= 0.20` (`M_cell >= 1.92 s⁻¹`). (b) **`lavacycle` `FALL_BY = 40` razor-edge:** at `margin >= 0.22`, cleaner wax raises the second plume at `40 s` above peak 1 (`0.6865 > 0.6772` at `0.22`; `0.70 > 0.68` at `0.25`, `5/7 FAIL` as `peakOf` picks `40 s`; on `main` `t[19]` and `t[40]` both already print `0.67`). Needs `53-3d` (flux-form degenerate mobility `∇·(M(c,|∇u|)∇μ)`) or an owner/Claude decision on `lavaround` and `lavacycle` before landing.
- ~~**53-3i** The Lava Lamp's haze at 384² climbs to 30% in 90 s (256² 23%): finer grids are not
  clean either, so the edge loses to something besides the hold at the app's grid. Measure where the
  haze is born (the carry's minmod face, the bodies' passes) on the Air.~~ **Shipped 2026-12-06** (measured on `origin/main` `26bc5261`, Apple M4, Metal, `lava-lamp`, 90 s via `scripts/lab.mjs`):
  - **90 s haze (`c < 0.5` inside disc) climbs with grid and step substeps (`dt = 1/60`):** `128²` `21.6%` (`<0.01: 0.8%`, `0.01..0.02: 11.7%`, `0.02..0.05: 3.1%`, `0.05..0.1: 0.4%`, `>=0.9: 67.0%`, `meanSub=1.6`, `maxC=0.95`, `comp=3/3`), `256²` `20.6%` (`0.01..0.05: 15.7%`, `>=0.9: 71.6%`, `meanSub=3.5`, `maxC=2.43`, `comp=2/2`), `384²` `25.5%` (`0.01..0.02: 9.2%`, `0.02..0.05: 11.3%`, `0.05..0.1: 0.2%`, `>=0.9: 62.1%`, `meanSub=5.3`, `maxC=3.00`, `comp=3/4`), `512²` `31.0%` (`0.01..0.05: 21.3%`, `>=0.9: 55.1%`, `meanSub=7.1`, `maxC=5.30`, `comp=12/16`). At app `dt = 0.0012645` (`60/s`): `256²` `14.6%` (`0..0.1: 11.5%`), `384²` `27.2%` (`0..0.1: 21.2%`); at `dt = 0.00133, 30/s` (`lavaround` step): `256²` `36.6%` (`0.02..0.05: 22.2%`, `meanSub=5.9`, `comp=3/6`), `384²` `39.3%` (`0.02..0.05: 20.7%`, `meanSub=8.7`, `maxC=5.87`, `comp=15/20`).
  - **Pass-by-pass inside `stage('mix')` (`10`-step windows at `t = 10..90 s`, `384²`):** `mixAdvectSub` (`carry`) adds `+0.016%..+0.083%` (`dt=1/60`) / `+0.040%..+0.078%` (`dt=0.00126`) into `0..0.1` in every measured window, while `mixRelax` (`-0.001%..-0.017%`) and Cahn–Hilliard (`+0.059%..-0.078%`) only partially clear it (`256²` carry `0..0.1` is `-0.036%..+0.053%`).
  - **Not `bodies` passes, not `minmod`:** `oilBodies: 0` reads `26.2%` vs `25.5%` baseline and `solutalBuoyancy: 0` reads `25.5%`; `bodyPartition` keeps `96.9%–101.0%` of dye in `oilDye` with `3.6%–4.8%` of dye in `c < 0.1` water. `mixAdvect` already uses `superbee` for oil `.r` (`minmod` gives `62.2%` haze, `MC` `36.7%`, adding `ACROSS` corner transport `26.2%`, `PHASE_RELAX = 0` `28.8%`).
  - **Where the haze is born:** `mixAdvectSub` carry substeps shed oil off stretched edges into the `[0.01, 0.05]` metastable spinodal band below `OIL_SPINODAL = 0.05` (`0.05..0.1` stays `0.2%–0.7%` across all runs because `f'' < 0` clears it, whereas `f'' = +9 > 0` below `0.05` clears only by diffusion across `∝ n`-cell-wide wakes while `mixCHPlan` scales `M·dt ∝ n`). Doubling carry substeps at fixed velocity (`CARRY_COURANT 0.4 → 0.2`) raises `384²` haze `25.5% → 28.6%`; doubling/quadrupling CH (`ch-2x`/`ch-4x`) cuts `384²` haze `25.5% → 16.7%` (`core 77.0%`) / `13.3%` (`core 80.2%`, `0.02..0.05: 0.2%`); `OIL_SPINODAL = 0.02` (`MIX_CH_MAX_M = 0.005`) cuts `0.02..0.05` `11.3% → 0.1%` (`19.5%` total); `4m(1-m)` mobility (`53-3d`) worsens it to `35.9%`.
- **53-3i-1** *(from 53-3i; Claude Code; S to M)*: Clear the `[0.01, 0.05]` metastable haze shed by `mixAdvectSub` at `256²`–`512²` (either raising Cahn–Hilliard relaxation in `mixCHPlan` alongside `53-3h`, lowering `OIL_SPINODAL`, or compressing `mixAdvectSub` interfaces) without breaking `oilpace`, `lavacycle`, `lavaround`, or `53-3d`. Requires Claude Code brief, check updates, and real-GPU look review.
  - *Audit on `origin/main` (`5fb0bc5e` / `1a6c4acc`, 2026-12-10; no source or check code changed — awaits Claude Code brief/check updates and real-GPU look review):*
    1. *Check ownership & missing brief (`AGENTS.md`, `docs/handoff.md`):* `53-3i-1` is assigned to `Claude Code` and explicitly requires a Claude Code brief, check updates, and real-GPU look review; `scripts/checks.json`, `scripts/oilpace.mjs`, `scripts/lavacycle.mjs`, and `scripts/lavaround.mjs` carry no red check or target bar for `[0.01, 0.05]` metastable haze at `256²–512²`.
    2. *Candidate paths conflict with existing checks until `53-3h` / `53-3d` and check updates land:* (a) Raising `mixCHPlan` relaxation (`MIX_CH_STEP = 0.048`, `MIX_CH_MAX_M = 0.012` in `src/gpu/fluid/phase.ts:217-219`) breaks `scripts/oilpace.mjs:74` (`4` of `0.012` at `384²/60` "to the bit", `2/2` Node checks ok on `5fb0bc5e`), while global strain-scaled `M·dt` (`53-3h`) still breaks `npm run lavaround` and hits `lavacycle`'s `FALL_BY = 40` edge pending `53-3d`; (b) lowering `OIL_SPINODAL = 0.05` (`src/gpu/fluid/constants.ts:585`) raises wall curvature `OIL_WELL / OIL_SPINODAL` (from `9` to `24` at `0.02`), tightening the explicit stability ceiling `2 / (64 + 8 × 24) = 0.00781` below `MIX_CH_MAX_M = 0.012` (`oilpace` line 1 and `MIX_CH_SUBSTEPS = 24` at `768²/30` fail); (c) `mixAdvectSub` (`src/gpu/wgsl/fluid.ts:574`) already uses `superbee` without corner transport, matched by `bodyAdvectSplitSub` / `bodyAdvectSharpSub` (`src/gpu/wgsl/fluid.ts:575-600`) for `npm run oilride`, so interface compression requires coordinated `split.ts` / check updates and real-GPU look review.
    3. *Mac GPU queue note:* `npm run oilpace` passed its two Node `mixCHPlan` checks on `5fb0bc5e` (`4 of 0.012`, `0.0e+0` shortfall) before waiting 40 min on `owner-mac` deploys (`48492190338`, `48496870539`) and `maclock` queue contention, so it was stopped at the 40-min foreground cap (`feed-COMMON.txt`).

New items and P1 measurements from step 5 (2026-12-06):

- ~~**53-5 P1** *Each pass's cost and pass count at 256² and 512² at a fixed 60 steps a second*~~ **Shipped 2026-12-06** (the `?debug` per-pass readout PR #642 already landed as `14ab-17` #1164). Measured on `origin/main` (`69121833`, Apple M4, Metal, `Classic`, simulated audio, `?debug&stages&look=classic&tier=local&steps=60`, alternating pairs in headed Chromium plus `npm run stages -- --steps 60` headless):
  - **256²**: holds 59.5–60.0 steps/s (`frameMs` 16.84–16.92 ms in headed pairs; headless `npm run stages` `frameMs` 79.1 ms / 19.0 steps/s); whole solver step **5.16–6.91 ms** (`8.22 ms` headless), `plate` drawing **3.50–4.60 ms/frame** (`4.52 ms` headless); `?debug` `status.gpuPasses` **10.85–12.76 ms/frame** (`solver step` 5.33–6.27, `plate` 3.50–4.07, `surfaceHeight` 0.97–1.27, `slosh` 0.80–1.16). Split across 20 solver stages (**8.28–8.38 ms** headed, **12.01 ms** headless): `surfaceHeight` 1.64–1.68 ms (20%), `thin gap` 1.21–1.25 ms (15%), `slosh` 0.86–0.96 ms (10–12%), `mix` 0.83–0.93 ms (10–11%), `bodies` 0.63–0.71 ms (8%), `advect dye` 0.61–0.65 ms (7–8%), `mix force` 0.52–0.60 ms (6–7%), `carry heat` 0.34–0.42 ms (4–5%), `thin body` 0.35–0.40 ms, `dye disperse` 0.29–0.35 ms, `slump` 0.24–0.29 ms. **Pass counts**: carry substeps `n` = **1–5** (median 3, Courant 0.38–1.95, `capped=0`, `clamped=0`); whole mode runs `7.98` compute passes/step, `226.9` direct dispatches/step, `128.0` indirect dispatches/step (4 carries × 32 indirect slots).
  - **512²**: `dt` fixed at 1/60 s (wall-clock rate falls to 12.9–34.3 steps/s headed / 19.6 steps/s headless because step + draw > 16.67 ms); whole solver step **18.21–21.81 ms** (`23.83 ms` headless), `plate` drawing **4.15–5.31 ms/frame** (`5.39 ms` headless); `?debug` `status.gpuPasses` **32.39–38.80 ms/frame** (`solver step` 22.49–28.40, `plate` 4.11–5.41, `surfaceHeight` 3.57–5.21, `slosh` 0.85–1.08). Split across 19–20 solver stages (**26.38–31.68 ms** headed, **28.56 ms** headless): `surfaceHeight` 6.03–6.20 ms (19–24%), `mix` 4.17–5.08 ms (15–16%), `advect dye` 3.44–4.96 ms (13–16%), `bodies` 2.42–2.52 ms (8–9%), `mix force` 1.40–2.96 ms (5–9%), `thin gap` 1.87–2.57 ms (7–8%), `carry heat` 1.64–2.44 ms (6–8%), `slump` 1.67–1.96 ms (5–7%), `dye disperse` 1.01–1.05 ms (3–4%), `thin body` 0.64–1.09 ms, `slosh` 0.00–0.77 ms. **Pass counts**: carry substeps `n` = **7–13** (median 11, Courant 2.58–4.94, `capped=0`, `clamped=0`); whole mode runs `7.20` compute passes/step, `266.2` direct dispatches/step, `128.0` indirect dispatches/step (4 carries × 32 indirect slots, of which 80–104 are `(0,0,1)` empty jobs). Note: `npm run stages` does not yet print individual drawing passes (`plate`) or carry substep/dispatch counts.
- ~~**53-5d** *(from 53-5 P2; S)*: Pass count per tile (e.g. 8×8 / 16×16 / 32×32 tiles) at 512² and 768², to measure how skewed the Courant number is across tiles and decide step 9a (per-tile passes vs flux-form semi-Lagrangian carry).~~ **Shipped 2026-12-06** (measured on `origin/main` `7376265d`, Apple M4, Metal, `Classic` / `classic`, `seed=1`, simulated audio, `?debug&look=classic&seed=1&tier=local&sim=<N>&steps=60`, 40 samples spaced `0.1` s `simTime` over `simTime 1.0–5.1 s`, reading `carryFaces` + `hsMob` per tile with bit-exact `0.000e+0` agreement against `carrySub.c`; `n = clamp(ceil(c / 0.4), 1, 33) | 1`):
  - **512²** (`14.4 steps/s`, `capped=12`, `clamped=3`; global `n = 7–33`, med `13.0`, mean `13.15`, Courant `2.44–14.16`, med `4.54`):
    - **8×8** (`3324/4096` active): active mean `n = 3.99` (med `3.48`, raw `3.47`, `p50=3.8, p90=5.8, p95=6.4`), `60.5%` need `n<=3`, `85.5%` `n<=5`, `0.1%` hit `globalN`; carry cell-substeps vs global: `31.6%` within-dish (**3.40×** fewer), `27.2%` all w/ rim=1 (**3.93×**), `25.6%` active-only (**4.19×**).
    - **16×16** (`856/1024` active): active mean `n = 4.41` (med `3.93`, raw `3.90`, `p50=4.3, p90=6.5, p95=7.0`), `51.9%` `n<=3`, `80.4%` `n<=5`, `0.4%` `globalN`; work vs global: `35.0%` within-dish (**3.05×**), `30.6%` w/ rim=1 (**3.48×**), `29.2%` active-only (**3.65×**).
    - **16a-stacks-f** (S): `backplate`'s stack checks read App's source text; none runs a hard
      load. Move stackOnLay's decision into a pure function in `src/lib/stackedLook.ts` and check
      in node that Lava Star sends `moire-star` with no fade, over Lava's own keys.
    - **16a-stacks-a** (S, open): deck mode's Go uses the back plate for its crossfade, so a
      stacked look played in deck mode shows its front alone.
    - **16a-stacks-b** (S, open): Revert after a stacked look leaves its back look on.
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
- **53-5b-2** *(from 53-5b; Claude Code; S)*: **Built (this PR, 2026-12-09).** `WORK_BUDGET_MS` `9 → 11` for a 60 Hz (or slower) screen at sixty steps (at thirty it stays 9, `THIRTY_BUDGET_MS`, see the Air reading); a faster screen keeps `FAST_SCREEN_SHARE = 0.54` of its refresh (the `4.5 ms` of 120 Hz that `47p-7c-2n` #1316 measured), and `workAt` prices a step over the judged refresh (`screenMs()`), not the average frame. Not superseded by #1316/#1328: they made the budget a share of the refresh anchored on the same constant, so the 60 Hz number was still 9. Raising it everywhere raised that share to 66 % and the replay of the owner's 120 Hz Mac's measured costs let Lava take 1024² and Chemical Clock settle on it (`npm run rungs` 167/176; at sixty steps on 120 Hz a step lands every other frame, so the average sits half a step under the stepping frame, while 53-5b measured sixty on 60 Hz, where they are the same frame). 11 at 60 Hz alone was 172/176: a 120 Hz screen judged 60 Hz (Poster at sixty, one refresh in eight missed) priced sixty steps over its short average frame, between 9 and 11 ms against 12.2, and climbed and fell back (46e). The build: 176/176. The old item's failing lines (`nibble`, `budgetAt(120)`) named code #1316 replaced. Air reading (`npm run framecost -- --looks classic,chemical-clock,lava-lamp --seconds 20 --settle 60 --no-record`, 2026-12-09, on power, one run a build, main `768fda5b` against 11 at sixty and thirty `5808103b`): Classic and Lava Lamp missed 0 refreshes a minute on both and held 384²/30 (Classic ended on 256² after a 26.5 ms carry transient); every 512² was priced 14.4–16.6 ms, over 11. Chemical Clock at thirty held 384² at 11 (its average 8.4–10.5 ms; main held 256², "384² would cost 10.47 of 9.00", 0 missed), stepping frames done 13.0/16.6 ms after submit (p50/p90), and missed 50 refreshes in one second (122 a minute) before falling to 256² (Time Machine was running; one run). So 11 holds only where every frame steps, which is what 53-5b measured; at thirty the 60 Hz budget stays 9 (`rungs` line `53-5b-2`: a 384² averaging 12.1 ms with 20 ms stepping frames is left at 9 and kept at 11; a control averaging 8.7 is kept). `53-5e`'s audit still stands: the warm two-hour log is owed, and at 11 ms it is the reading that says whether the budget holds at minute forty.
- **53-5b-3** *(from 53-5b-2; Claude Code; S to M)*: **Built (this PR, 2026-12-11).** One line on every screen, read twice (`priceOf` in `src/lib/governor.ts`): no frame's GPU work past `WORK_BUDGET_MS` (11 ms, a time: the 120 Hz Mac held Lava's 768² stepping frames of 7 to 8.5 ms and the Clock's 1024² at 7.4, the Air's Clock missed at 13), and the average frame under `lineAt(R) = 13 × R / 16.7 − 2` ms (11.0 at 60 Hz, 4.47 at the Mac's 120.5: a share of the refresh less 2 ms every refresh pays, fitted through the Air's 66 % and the Mac's 54 %). A state is priced at the larger, against 11; climbs, `EXPLORE_UNDER`/`EXPLORE_OVER`, `LEAVE_OVER`, the GPU-over test of the missed-refresh rule and the 30→60/60→120 rate climbs all use it. `THIRTY_BUDGET_MS` and `FAST_SCREEN_SHARE` are gone. On a 60 Hz screen at sixty it is 53-5b's 11 exactly; on the 120 Hz Mac at sixty the average still decides (4.47 for 4.48). `npm run rungs` 179/179: new lines 53-5b-3 (and a pair taken or refused by the price alone, 10.9 vs 11.3 ms stepping) (the Air's grids, a 384² step of 12, 13, 13.5, 14, 15 ms at thirty: on main 12 to 13.5 held 384² for 152 s of 180; now 12 tries it once for 4 s, 13 to 15 never); the 53-5b-2 control restated from a 4 ms step (13.2 ms stepping, the frame the Air missed with) to 2.8 (10.5); `rungs-120.mjs`'s `fitsShare` written to the new line. Air reading: see the PR. Original text: hold the **stepping frame**, not the average, to the budget on every screen, and retire `THIRTY_BUDGET_MS` and `FAST_SCREEN_SHARE` for one line. At thirty steps on a 60 Hz screen (where the Air runs Classic and Chemical Clock) a frame with a step costs the average and half a step more: the Air's Clock at 384²/30 averaged under 11 with stepping frames at 16.6 ms p90 and missed 50 refreshes in a second (53-5b-2's reading). The exploration and leave rules (`EXPLORE_UNDER`, `LEAVE_OVER`, 47p-7c-2r) price the average too. Price a climb on `draw + step × ceil(rate × frame)` against a refresh-sized line (53-5b's numbers put it at 11 ms of 16.7 for the Air; the MBP held Chemical Clock's stepping frames at 7.4 of 8.3), then let `FAST_SCREEN_SHARE` go. Check: a `rungs` replay of a 30-step plate whose step is 12–15 ms.
  - *Audit on `origin/main` (`83c064f6`, 2026-12-09; no source or check code changed — awaits Claude Code brief/check and 120 Hz MacBook Pro / 60 Hz Air measurements):*
    1. *Baseline on `origin/main` (`83c064f6`):* `npm run rungs` (`177/177 checks passed`), `npm run carrycap` (`12/12 checks passed`), `npm run cadence` (`29/29 checks passed`), `npm run halfstep` (`9/9 checks passed`). Replaying a 30-step 60 Hz plate (`[512, 384, 256]`, `draw = 4.2 ms` as in `scripts/rungs.mjs:857-864`, 180 s) shows why `origin/main`'s average-frame pricing fails `53-5b-3`'s target: with `step384 = 12, 13, 13.5 ms`, `256²` explores `384²` via `EXPLORE_UNDER` (`here = 6.87–7.20 < 0.9 × 9`) and keeps `384²/30` (`avgWork = 10.52–11.31 <= LEAVE_OVER * THIRTY_BUDGET_MS = 10.8 ms` or barely above at settle, stepping frames `16.20–17.70 ms`); `step384 = 14–15 ms` still explores `384²` at `14.5 s` before leaving `over` at `18.5 s` (`256²/30`).
    2. *Check ownership (`AGENTS.md`, `docs/handoff.md`, `feed-COMMON.txt`):* `53-5b-3` is assigned to `Claude Code`, no red check for it exists on `origin/main`, and writing the requested `rungs` replay of a 30-step `12–15 ms` plate (plus updating existing `scripts/rungs*.mjs` assertions) is Claude Code's alone.
    3. *Existing `scripts/rungs*.mjs` checks pin `FAST_SCREEN_SHARE` and average-frame pricing:* `scripts/rungs-120.mjs:231-235` (`fitsShare`) hardcodes `m.draw + m.step * rate / hz < 9 * Math.min(1, 60 / hz)` (`4.5 ms` average at 120 Hz) for `46e`, `46e-3`, and `46e-4`. Moreover, switching `workAt` / `here` / `byCells` / `LEAVE_OVER` to `draw + step * ceil(rate * frame)` under a single refresh-sized line creates incompatible bounds across existing assertions until Claude Code updates them alongside the line choice: `scripts/rungs-120.mjs:457-459` (`46e-4` `mid` at 120 Hz) requires `768²@2` (`3.0 + 3.375 = 6.375 ms` stepping) not to be kept (`budget(120 Hz) <= 6.375 ms`), whereas `scripts/rungs-120.mjs:518-520` (`47p-7c-2n` `clockMac` at 120.5 Hz) requires `1024²` (`1.2 + 6.2 = 7.4 ms` stepping) to be kept, and `scripts/rungs-measured.mjs:146-148` (`47p-7c-2r` `lavaDear512`/`lavaQuiet` at 120.5 Hz) requires `512²` (`6.94 ms` stepping) to explore `768²` (`here < 0.9 * budget` ⇒ `budget(120.5 Hz) > 7.71 ms`) and keep `768²` (`8.51 ms` stepping). At 60 Hz, `scripts/rungs.mjs:813-817` (`light` `768²@2`, `11.625 ms` stepping) requires `budget(60 Hz) <= 11.625 ms`, while `scripts/rungs.mjs:857-864` (`53-5b-2` `fitRun`, `384²/30`, `13.2 ms` stepping) sits right on `LEAVE_OVER * 11 = 13.2 ms`.
    4. *Hardware / real-GPU calibration:* Reconciling the Air's `11 ms` of `16.7 ms` (`0.66 × refresh`, every frame stepping) with the 120.5 Hz MacBook Pro's `7.4 ms` of `8.3 ms` (`0.89 × refresh`, alternating stepping frames) into one refresh-sized line requires Claude Code's design decision and validation on the 120.5 Hz MacBook Pro and 60 Hz Air (this machine is `Mac16,12`, Apple M4, 60 Hz 4K display).
  - 2026-12-17, #1689: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1660: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #1698: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1698: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #1772: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1772: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #1792: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1792: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #1822: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1822: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #1937: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #1937: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #2006: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #2006: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #2097: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #2097: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #2332: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #2332: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
  - 2026-12-17, #2467: the Air's governor at 30 no longer joins drops a fifth slower than the Pro.
  - 2026-12-17, #2467: (the governor's 30 on the Air): drops there merge about a fifth slower in seconds   than on the Pro at 60 or 120 until 53-3k-1.
- **53-5c audit (2026-12-06, no code or checks changed):** `53-5c` stays open because adding a check script and Mac-shard entry (`scripts/checks.json`, `.github/workflows/checks.yml`) is Claude Code's alone (`AGENTS.md`, `docs/handoff.md`), and three CI/measurement facts came out of measuring the proposed protocol on `origin/main` (`eb29af67`, Apple M4 Metal, `?debug&look=classic&seed=1&tier=local&sim=<N>&steps=60`, simulated audio, headless Chromium):
  1. *Instant EMA vs sampled window:* A single `solver step` readout at `t = 10 s` (`GpuProfiler` EMA, `alpha = 0.1`) swung enough at `256²` (`4.26–6.37 ms` in run 1: `A med 5.394 ms` vs `B med 5.022 ms`, `medB/medA = -6.90%`, `med(B_i/A_i) = -11.79%`; in run 2: `A med 6.184 ms` vs `B med 7.144 ms`, `medB/medA = +15.51%`, `med(B_i/A_i) = +21.61%`) to falsely trip a `>10%` gate on an A/A run against itself, because simulated audio (`Beat Squeeze`/`kickGlass`) modulates carry substeps (`n = 1–5`) while headless Chromium runs `31–52 steps/s`. Taking a 4 s window (`20 × 200 ms`, `t = 10..14 s`) on the same `256²` run 2 held A/A well inside 10% (`winMed`: `6.574 vs 6.598 ms`, `medB/medA = +0.37%`, `med(B_i/A_i) = -6.37%`; `winMean`: `6.493 vs 6.466 ms`, `medB/medA = -0.42%`, `med(B_i/A_i) = -5.71%`). `512²` at `t = 10 s` was already tight (`A med 17.336 ms` vs `B med 17.184 ms`, `-0.88%`, `med(B_i/A_i) = -0.04%`).
  2. *No Mac shards on PRs (`19ak-20`) & checkout depth:* `checks.yml`/`scripts/reach.mjs` run Mac shards only on `main` deploys, and `checks.yml:488` checks out `fetch-depth: 1`; comparing against `main` on a deploy needs `HEAD^1` (`fetch-depth: 2` or worktree fetch) rather than PR base.
  3. *`macos-15` lacks `timestamp-query` & shard budget:* `macos-15` grants `timestamps false` (`docs/plan/14-show-at-the-gig-2.md`), so GPU `solver step` timestamps only exist on `owner-mac`, and 5 alternating pairs across both grids take `~3.8–5 min` against the 18-min Mac shard `ROOM`.

New baseline measurements and split items from `53-6` (2026-12-06, `origin/main` `c895d7e2`, Apple M4 Metal):

- **53-5b-5a** *(Claude Code; S, mac: mbp)* read the reserve's edge on the native Metal path:
  at 120.5 Hz, the rung the line lets in last for Lava Lamp (768²) and Chemical Clock (1024²),
  count misses with the show drawing through the Dawn helper. A miss there where the browser held
  is the first reading that would move `FRAME_RESERVE_MS` (need filed).
  - 2026-12-21, #1848: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-21, #1937: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-22, #1937: (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²   14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:   remotestamp 53 of 53 on the model; the real phone is owed.
  - 2026-12-21, #2006: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-22, #2006: (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²   14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:   remotestamp 53 of 53 on the model; the real phone is owed.
  - 2026-12-21, #2097: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-22, #2097: (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²   14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:   remotestamp 53 of 53 on the model; the real phone is owed.
  - 2026-12-21, #2332: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-22, #2332: (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²   14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:   remotestamp 53 of 53 on the model; the real phone is owed.
  - 2026-12-21, #2467: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50   10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90   15.1 ms. Locked; the native half has no driver yet.
  - 2026-12-22, #2467: (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²   14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:   remotestamp 53 of 53 on the model; the real phone is owed.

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
- **53-6b** *(from `53-6`; S–M; **first part shipped `npm run rxntheory`**)*: Known answers for the solver itself from **The Well** (expert solvers' output, CC-BY-4.0: shear flow, Rayleigh-Bénard cells, Gray-Scott patterns), compared by growth rates, spectra and pattern wavelengths, never by pixels (no local Well data or Python `h5py` in this workspace).
  - *First part (`npm run rxntheory`, `scripts/rxntheory.mjs`):* analytic linear-stability known answers on CPU reference grids for both reaction-diffusion kernels in `src/gpu/wgsl/fluid/reactions.ts`: (1) `grayScott` (`turing-print` `F=0.04, k=0.06, Du=0.16, Dv=0.08`: growth rate `2.6655e-2` vs `2.7013e-2`, `-1.33%`, peak bin `7/7` `wl=18.29` cells; `chemistryPattern=0.8` `F=0.038, k=0.059`: `1.0269e-2` vs `1.0322e-2`, `-0.51%`, peak bin `5/5` `wl=12.80` cells; `Du/Dv=1` control fails Turing peak at `bin=1`); (2) `rxnStep` (`chemical-clock` Oregonator BZ `eps=0.05, q=0.002, f=1.4, Du=1, Dv=0` — not Gray-Scott): growth rate `10.1865` vs `10.4504` (`-2.53%`), monotone dispersion peaking at `k*=0` (`lam(0)=10.8449`). *Stays open:* GPU shader verification of `grayScott`/`rxnStep` against these known answers, shear-flow and Rayleigh-Bénard known answers, and Well `h5py` dataset comparison.
- **53-16a** *(found measuring `53-6` drops alive, 2026-12-06; S–M)*: Stabilise `filmHold` at `512²` and `30/s`: `mixFilm` is unclipped on the open thin gap (`cells < 0`) with `pull ∝ N²` and `1/rate` scaling, driving `courant=22.23` (`n=33`, `capped/clamped`) by step 5 on a completely still `splodascope` `512² @30/s` plate, shattering `35` drops into `410` specks (`45.3%` haze, `20.05%` oil lost over rim). Check owed: 30 s `splodascope` and `classic` drop-survival + Courant check at `512² @60` and `512² @30`.
  - 2026-12-21, #1861: two open drafts, #1850 (Film Hold takes back only the waist pull) and #1853 (damp   oil films by the slit's drainage); #1853 says it supersedes #1850 if it holds.
  - 2026-12-21, #2006: two open drafts, #1850 (Film Hold takes back only the waist pull) and #1853 (damp   oil films by the slit's drainage); #1853 says it supersedes #1850 if it holds.
  - 2026-12-21, #2097: two open drafts, #1850 (Film Hold takes back only the waist pull) and #1853 (damp   oil films by the slit's drainage); #1853 says it supersedes #1850 if it holds.
  - 2026-12-24, #2080: its three causes are mended as above and `oilspeckle` holds them in CI, and at sixty steps a second the thirty seconds stay almost free of speckle. `Ships` waits for thirty steps a second (53-16r).
  - 2026-12-24, #2149: `oilspeckle` runs in lab42. The same PR's run found main's `macguard` red too, on every PR: the harnesses had asked for a 101st port (`scripts/wallshape.mjs`), and lsof takes 100 on one `-i`. `harnessreap.mjs` could not look, so no leftover server was stopped, and `macports.sh`, which throws lsof's errors away, read every port as free. Both now list every TCP listener and keep the block's ports, each with a check in the selftest.
  - 2026-12-21, #2332: two open drafts, #1850 (Film Hold takes back only the waist pull) and #1853 (damp   oil films by the slit's drainage); #1853 says it supersedes #1850 if it holds.
  - 2026-12-24, #2332: its three causes are mended as above and `oilspeckle` holds them in CI, and at sixty steps a second the thirty seconds stay almost free of speckle. `Ships` waits for thirty steps a second (53-16r).
  - 2026-12-24, #2332: `oilspeckle` runs in lab42. The same PR's run found main's `macguard` red too, on every PR: the harnesses had asked for a 101st port (`scripts/wallshape.mjs`), and lsof takes 100 on one `-i`. `harnessreap.mjs` could not look, so no leftover server was stopped, and `macports.sh`, which throws lsof's errors away, read every port as free. Both now list every TCP listener and keep the block's ports, each with a check in the selftest.
  - 2026-12-21, #2467: two open drafts, #1850 (Film Hold takes back only the waist pull) and #1853 (damp   oil films by the slit's drainage); #1853 says it supersedes #1850 if it holds.
  - 2026-12-24, #2467: its three causes are mended as above and `oilspeckle` holds them in CI, and at sixty steps a second the thirty seconds stay almost free of speckle. `Ships` waits for thirty steps a second (53-16r).
  - 2026-12-24, #2467: `oilspeckle` runs in lab42. The same PR's run found main's `macguard` red too, on every PR: the harnesses had asked for a 101st port (`scripts/wallshape.mjs`), and lsof takes 100 on one `-i`. `harnessreap.mjs` could not look, so no leftover server was stopped, and `macports.sh`, which throws lsof's errors away, read every port as free. Both now list every TCP listener and keep the block's ports, each with a check in the selftest.

- **53-16d** (S, done here): oilpace's control could not tell this edge's pace from a wrong one at its reading time. It lays an edge 6.239 cells wide and read how far it narrows in 1 s; with Jain's sharpening beside the half share the 256² plate narrows 2.546 cells in that second, and the control's arm (the plan scaled by the grid squared, 2.25 times the step) reaches the edge's resting width, 2.10 cells, before the second is out, so it read 1.625 of the plain arm's instead of about 2.25 and landed inside line 3's band (1.35 to 1.65). Main read 1.94 there, already short of 2.25 for the same reason. The reading time is a check input, so it was the owner's to change: asked 2026-12-19, the owner chose the 0.5 s reading, and `scripts/oilpace.mjs` now has `SECONDS` 0.5 with every bar, arm and control as they were. At 0.5 s the check is 7/7 on both edges: this one narrows 1.337 cells, 384² 1.500 of 256²'s (the law's 1.500), the control 2.048; main 1.019, 1.500 and 2.406. What the shorter reading gives up is written in the script's header: the plate check's floor (narrowed more than 0.5 cells) has 1.019 over it on Cahn-Hilliard alone where it had 2.196.

- **53-16f** (S, note for #1715's lane): any term added to `faceFlux` beside Jain's own must not ride `tau`, which carries the flow term; share the step over `mEff` instead.

- **53-59** (S-M, open, after launch, waits on 52-13a-5): red-black (or four-colour) Gauss-Seidel
  as the smoother in the projection's V-cycle in place of damped Jacobi. Gauss-Seidel halves the
  error per sweep that Jacobi does in about two, and the red-black split keeps it parallel; the
  dye slump and ferro drop already run it. Same Poisson equation, same answer, fewer sweeps.
  Worth it only if the trace shows the V-cycle's smoothing sweeps among the four heavy kernels.

- **53-60** (S-M, open, after launch, waits on 52-13a-5): f16 storage for the coarse multigrid
  levels only, the fine level and the residual kept f32. This is the "mixed-precision multigrid"
  the Not-doing list holds until the counter trace: do it only if the trace says those levels
  are memory-bound. Pass bar: the projection's divergence after the solve no worse than today's.

- **53-61** (M-L, open, after launch, research, Mac only): a learned preconditioner for the
  pressure solve, run on Metal 4's tensor path (the M5's neural accelerators). Unlike the
  "neural pressure solvers" in Not doing, it only picks the starting guess or the smoother's
  weights; the exact solve still runs to the same tolerance, so the physics is unchanged and a
  bad guess costs only iterations. Measure sweeps saved against the net's own cost before any
  shipping work.

- **53-12d-6b** (S, open, waits on 53-12d-4 / PR #2215): on a warm Mac cache, `prepareShow`'s
  `later` queue can finish building `hsLiftSource:thin`, `hsLiftRelax:thin`, `stirSource:thin`,
  and `stirFlow:thin` within `OPENING_SECONDS` (3 s), so once `liftReady`/`stirReady` open,
  `startup.mjs` check 5 still sees them in `ledger.asking` (`late`), even though nothing
  compiled on a frame. Once #2215's `startsBuilt`/`gated` registration lands, register the gated
  lift and stir kernels there too.
  - 2026-12-25, #2332: the late `:thin` lift and stir asks were read on the Air after a cold cache, on   comet, galaxy, acid-trip and bass-drop.
  - 2026-12-25, #2467: the late `:thin` lift and stir asks were read on the Air after a cold cache, on   comet, galaxy, acid-trip and bass-drop.

- **53-16m** (S, open): where two drops close through a held film at 512, the water left between them breaks into a line of beads instead of draining (Splodascope, a small drop joining a ring, about 20 specks at 25 steps). With no film's law at all (`capCurve`'s `film` false) the two stay apart and nothing beads, so the law's spread along a short film is the place to look; `classicdish` holds its water drops by that law.

- **53-16r** (M, open): at thirty steps a second Splodascope and Classic still break into speckle on the 512 grid, before 53-16a and after it (table above). `oilspeckle` stops at 25 steps, under a second at thirty, and cannot see it. The fastest face grows about fourfold from sixty, not twofold, and Classic meets the substep cap, so the thirty-step case looks to be a limit of a term stepped explicitly rather than the three causes above; find which term by putting each back alone at thirty, then `npm run dropsalive` with `RATE=30`.

- **53-16q** (M, open): since 53-16a the film test lets go of true films as well as pockets. Down the middle of a film the blurred oil's gradient points along the film, so `filmFaces` walks along it and meets only water, and water wider than five cells between two drops is no film at all (`FILM_FACES`): on Classic's plate at 512 `filmSqueeze` marks 7152 cells, 5606 of them in a film in open water, and 1415 are still films. The checks and films above do not miss the rest, and two tests that kept a true film of any width failed `filmwait` and `filmhold` (the story above). Whether those cells need the film's law or the take-back is the thing to measure first, by `dropsalive`'s count on Classic.
  - 2026-12-25, #2332: the test of a true film (`filmFaces`) is gone with the two laws that asked it; nothing in the   oil's tension asks which cells are a film's now. What it let go of has no reader left.
  - 2026-12-25, #2467: the test of a true film (`filmFaces`) is gone with the two laws that asked it; nothing in the   oil's tension asks which cells are a film's now. What it let go of has no reader left.

- **53-16s-1** (S): **the tension step under a lifted glass with the thinnest liquids.** The thinnest pair (Thickness 0 and Oil Thickness 0) under a glass lifted to twice
  its gap is S 37,900 on 1024² at sixty, still past the reach (S 11,500). No scene sets it; the
  bound there wants the step split, or the tension's seconds capped as the bottle's are.

- **53-16s-2** (S): **the tension step at thirty a second with the thinnest liquids.** A step longer than 1/60 s is spread at half its own S at least (53-3k-1), a choice measured at
  S 241. It holds a drop still to S 9471 over 28 steps and does not at 18942: there an oval of
  2.7 cells grew on a drop of radius 120 in 28 steps, its fastest face under 1 cell a step. That
  is 1024² at thirty steps a second with both thickness dials at 0. Main's 6.4 cells are far
  under that width too, so it is not new; the law past 1/30 s wants its own bound there.

- **53-17a The rate is a closure, not the gap's integral.** Each cell uses one rate, the wall's 6U/h for a Newtonian parabola. A shear-thinning liquid's profile across the gap is blunter than a parabola, and the exact Darcy mobility integrates Carreau's law over the gap (Kondic 1998, eq. 3). The closure has the right plateau, knee, slope and floor; the exact mobility differs by a factor of order one in the power-law range. Build the integrated mobility as a small table in n and λ·rate. [V2, S]

- **53-17b The liquid's memory is fixed.** The share eases over `SHEAR_SETTLE_S` = 0.05 s, chosen to damp the lagged update. Real paints rebuild their structure over seconds (thixotropy), which leaves a thinned track behind a stroke. A dial for that time, with the damping kept as its floor. [V2, S]

- **53-17c No finger reading yet.** The lab's pool is too small and too brief to grow a finger: the check prints the pool's widening (1.01, 1.06, 1.41 across the push over along it at dial 0, 0.5, 1) and holds no bar to it. A 512² Saffman-Taylor run on Metal measuring finger width and side branches against the dial, and a look that uses the dial, are the row's "fingers that break the way real paints do". Needs file `53-17-shear-thinning-metal.md`. [V3, M]

- **53-17d Two terms are not thinned.** The in-plane viscous term (`A.b.y`) and the cover's squeeze film (`coverStep`) still read the rest viscosity. Both are small beside the gap's drag at the plate's scales; thin them from the same stored share. [V1, S]

- **53-17f The stored share is not in snapshots and is not cleared with the plate.** It is never read at dial 0 and eases to the new plate's value in about 0.05 s, so a restore or a clear at a raised dial starts from the old share for three steps. Add it to `snapshot.ts` if a check ever reads those steps.
  - 2026-12-25, #2312: `hsShearPoured` is cleared on `clear()` and when `speciesShare()` flushes the species field, but is not yet captured in `snapshot.ts` (matching `hsShear`).

- **53-17h The panel's "the solver actually reads" line reads one file.** It looks for `settings.<name>` in the solver class's own source, and that file is at its size ceiling, so every new per-plate setting has to find its bytes there or be read as a phantom. Teach the line to follow the class's calls into the modules beside it (and hold that the call is made), so a read may live where the size rule sends it. [S]

- **53-17g Cost on Metal is unread.** One storage buffer read and written per cell in `hsPrep` when the dial is up, and more carry passes as the liquid thins (5 at full dial under the lab's hardest push). Needs file as above.

- **53-19b** (L, open, after 53-19a and 18l-1a's choice of how many bands the plate carries):
  the plate draws `inkLight`: a UV Lamp dial with its phone control, the emission term in the
  plate's shader, and a lab line that every look is unchanged to the bit with the UV Lamp at 0.
  Needs its own lab check first (`docs/plan/needs/53-19-blacklight-plate.md`).
  - 2026-12-25, #2332: still waiting on its lab check (`docs/plan/needs/53-19-blacklight-plate.md`) and   18l-1a's choice of how many bands the plate carries before building the plate shader and UV Lamp   dial.
  - 2026-12-25, #2467: still waiting on its lab check (`docs/plan/needs/53-19-blacklight-plate.md`) and   18l-1a's choice of how many bands the plate carries before building the plate shader and UV Lamp   dial.
  - 2026-12-26, #2467: two halves of 38h-16n wait here, because three absorbances a cell cannot say which ink made them: a   dissolved dye's low scatter (0.001 to 0.01 of what it takes) and a fluorescent dye's light moved to a longer   wavelength. No setting for the kind of ink was added.
  - 2026-12-26, #2467: no lab check yet: the plate holds no fluorophore, and how it will is a choice that   waits on 18l-1a (`docs/plan/needs/53-19-blacklight-plate.md`).

- **53-19c** (S, open): `blacklight` holds the emission's colour only loosely (channel order and
  ratios), not each band's shape, and asks one mixed layer, never one ink laid over another.

- **53-21c** (S, open, the owner's call): the film's own level is `GROUND_RADIANCE` 0.04, and at it `npm run foamoptics`
  goes red on "lit azure" (a cell draws at a luma of 38, the line counts from 40: 21.6% against 40%). Should
  that line count a cell from the film's level, so the ground can go there? Asked in `docs/plan/needs/53-21-owner-eyes.md`.

- **53-21d** (S, open): `npm run foamoptics`' lone-bubble line (the dark wall's centre within 3 px of the plate's) is red
  on a cloud session's software GPU at main's own ground: 3.22 px at 0.22 and 3.11 px at 0.05 with Light 0
  (2.58 and 2.50 with Light 1). It is green on GitHub's runner in the nightly sweep. Either the bar is a hair
  tight for a software GPU's rounding or the wall is drawn a fifth of a pixel off; find which.

- **53-21e** (S, open): the film's highlights sit at 0.85 of white (99th centile) and Foam Light's at 0.31 to 0.40.
  With the cells dark the films and rings carry the picture, and ours are half as bright as the film's.

- **53-21f** (S, open): `npm run foam` reads 6/7 on main (525d21a) in a cloud session before this change: "no oil
  made or lost" at −2.04% against 1%. It is a Mac shard's check (`fifth`); say whether it is red there too.

- **53-21b** (M, open): the shortcuts in Foam Coarsening, to replace with the real thing. The rate: the top of the
  dial is about eleven thousand times a froth's, and a real froth's pace is a dial of 0.0001. The cells are oil
  standing for gas, so a cell's pressure is the solver's Hele-Shaw pressure smoothed to one number a cell, not a
  gas's. The transfer does not look at the giving cell's own share, so the share runs to −0.101 and 1.092
  in 20 s at the dial's 1 (`npm run foamage` line 9, red against 0.05; it was −0.027 and 1.023 before main's
  one-tension edge).
  - 2026-12-26, #2467: stays open for its other two parts (the dial's show pacing, ~11,000x a real froth's rate, and replacing oil cells standing for gas with real gas pressure) and for measuring the new transfer on `npm run foamage` line 9 (`-0.101..1.092` on main against `0.05`) alongside `53-21m` (the control lay itself overshoots to `1.208` at `1.7 s` with the dial at `0`).

- **53-21h** (M, open): the dry law, the row's own words: five-sided cells shrink while seven-sided grow.
  `npm run foamage` line 5 is red by one reading: five-sided −3.7 cells²/s on 22 readings, seven-sided +66.1 on
  5 where it asks 6, zero at 5.3 sides (10 interior cells of 38 in the lay). A lay with more interior cells, or
  the full 60 s, gives the sevens to read. The zero is still under six: thinner films against the cell (47z-8's
  smaller cells go the wrong way; a finer grid or a film two cells across) move it up. Or measure the border's
  radius and ask the border-crossing model's zero in place of six, which is the owner's call since it changes
  what the row asks. The row's fallback, cells as a power diagram under the built optics, is still there.

- **53-21i** (M, open): a Foam Cells foam left alone loses its films. With Foam Coarsening at 0 and nothing
  pressed, on a 384² plate, 38 cells are 31 after 20 s, the first film gone at about 3 s (22 after 20 s before
  main's one-tension edge); 47z-7 words the films as holding until a kick presses one. Find whether they break
  (Film Hold too weak at rest), drain (oil×gap fell 1.2% in the same run, 53-21f) or thin under what the check
  reads as a film. Until then no check can ask that the mean cell grows in a straight line for a minute by gas
  alone (`npm run foamage` line 7, red: the control's mean cell 1.19 of its start against 1.1). A second thing
  the line owes: a foam still leaving a near-regular lay speeds up before it runs straight (von Neumann's own
  made foam's second half is 2.53 times its first, the plate's 2.48), so the ask wants a foam past its lay, a
  longer run or a rougher lay, and not a wider bar on the halves.

- **53-21k** (S, open): the dial's 0.5 was read only before main's one-tension edge (line 7.3 cells²/s per side,
  correlation 0.66, 5.2 in the first five seconds against 10.9 at the dial's 1; the oil share reached 1.058 at
  one sample). Read it again on the merged tree, with a flag for the dial in `npm run foamage`: that the rate
  is the dial's in proportion, and whether the share's overshoot scales with it.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on the check-authoring lane (adding a dial flag to `npm run foamage`, where `scripts/foamage.mjs:222` hardcodes `[['gas', 1], ['control', 0]]`; Antigravity does not edit check scripts under `scripts/**`, and `53-21k` asks for no `src/` change since `src/gpu/fluid/foamGas.ts:144` already multiplies `rate` by `dial`, while `foamGasField` takes no `dial` and `FOAM_GAS_FACE_MAX` is `0.05`) and on the Mac GPU queue (`maclock` waited 15m0s behind deploy shards `reelreader-mac-2`/`reelreader-mac` and queued readings `53-21n-base` and `53-21m`, exiting `75` before launching the throwaway dial `1`/`0.5`/`0` probe). Cleared by Claude Code adding the `--dial` flag to `scripts/foamage.mjs` and running `npm run foamage` at dial `0.5` beside `1` and `0` on a Mac once the queue clears (also tracked in `docs/plan/needs/53-21-foamage-mac.md`), plus comparing the early 0–1 s share overshoot noted in `53-21m`.

- **53-21m** (S, open): the share line of `npm run foamage` reads the oil share only where it samples, every
  1.7 s in a 20 s run and every 5 s in the 60 s one, and the first second after the lay is not seen by either. A
  one second run, sampled every tenth of a second, shows the lay itself overshooting with the dial at 0 and no gas
  moving: the control's largest share goes 1.0007 at 0.1 s, 1.25 at 0.6 s, 1.18 at 1.0 s, and it read 1.048 by
  1.7 s in the longer runs. With the dial at 1 the peak is 1.37 at 0.5 s and the smallest share -0.026 at 0.3 s, so
  the gas adds about 0.11 to a swing that is the foam's own. Read the share's range every step, ask the
  coarsening run to stay within the bar of the control's range, and find what in the lay swings a quarter past
  full (whether it is new since the 12-25 merges is not known).
  - 2026-12-26, #2467: stays open for the check change in `scripts/foamage.mjs` (read the share's range every step, compare the coarsening run against the control's range; `docs/plan/needs/53-21m-foamage-step-share.md`) and Mac GPU re-verification of this fix alongside `rimhold`, `oilkept`, `foam`, and `foamage -- --seconds 20`.
  - 2026-12-26, #2467: `npm run oilkept` is red on main before this change, on line 2 (no column packed past   full): the largest share is 1.0616 at the trough's rim on 4b00a6c3 and 1.0620 here, against 1.05.   The 12-23 runs were 5 of 5, so something since moved it. Not touched here.

- **53-21p** (S, open): the oil the gas moves is not in the oil's book. Main's 47z-1d-carry, merged under this
  branch after the 20 s reading, sends an oil's dye after the oil its two edge kernels put through each face;
  the gas's transfer moves oil through a film too and writes nothing there, so the dye of a cell that is
  emptying is left behind and only finds its way home up the oil's slope. In a real foam the gas crosses the
  film and the colour stays in the liquid, so it may be right that the dye does not follow; look at a shrinking
  cell's colour with the dial up and decide, and if it should follow, write the transfer in the book. A 3.3 s
  run on the merged tree holds its films (38 cells of 38, 14 films about to pop against 32 before that merge).

- **53-22c** (S, open): a sharp-edged ferrofluid disc under the coil field locks to the grid's four-fold on the thin-gap flow (modes 4, 8 and 12 from 0.0008 to 0.027 in 20 steps at N_Br 37, this entry's table) and under the slope-weighted force on the plain plate. The edge normal and the face-by-face Laplacian carry the lattice's anisotropy; an isotropic stencil for both is the first thing to try. Proof: a field arm on a sharp disc whose modes 4, 8 and 12 stay beside their neighbours.

- **53-22d** (S, open): `lab.addPhase` lays a paraboloid whose edge carries about a fifth of the equilibrium tension (∫c′² 0.045 against 0.2357 at Phase Sharp 0.75, 192 cells), and it does not settle inside a check's few hundred steps. A check that reasons from the plate's tension on a freshly laid drop is reasoning from the wrong number. Wanted: a lab helper that lays a drop with the equilibrium tanh edge, and a printed ∫c′² beside any check that depends on it. Changing what `geardrop` lays is the owner's answer, not this item's.
