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
9 ms leaves room for the compositor and for timestamps that under-count, and nobody has
measured how much room that needs. The owner chose the order on 2026-11-29: measure first
(step 5b), then set the target from the number. A candidate, not a decision: 384² at 60 on
the web, and 512² at 60 in the Mac app once its engine's gap is known. Even carries that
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

Unmeasured: any phone, Windows PC or the M5 Max; each pass's cost at 256² and 512²; the
pass count at 512²; where the Air settles at minute forty of a real show.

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
| 2 | **Never clamp a carry; step the grid down, not the rate.** At the 33-pass cap colour travels only 30 to 90% as far as its liquid (measured). The governor treats a capped carry as overload and leaves the rung; a check fails on any clamped carry. | colour that keeps up with its liquid | S | 1 | none | new; `18-physics.md` (13 cells a step) |
| 2b | **The governor's cost model.** It still believes 30 steps a second halves the work, which stopped being true when the pass count was tied to the step's length (and the film already levels twice when a step is over 20 ms). Scale a step's predicted cost with its pass and levelling counts, and stop dropping the rate first. The step's time is also capped at 0.05, so above Speed 0.125 a plate at 30 steps a second already runs slower than real time. `npm run rungs` replays it. Before stage C picks tiers. | the clamp (step 2) and the refusal to climb both come from this | M, engine | 1 | 2 | 14aa-4; H3a (the cost model, half done, `docs/roadmap.md`) |
| 3 | **Pace the oil's mix in real time.** The oil and water separate by a Cahn-Hilliard step (a rule that makes two liquids un-mix and round into drops). It runs four substeps of a fixed 0.012 (`fluid.ts`), not scaled by seconds or cell size, so drops ripen (small ones feeding big ones) at a rate set by the machine's step rate and grid. Scale it as 9ae did for the ferrofluid. Every oil look changes a little: filmed before and after. | drops that behave the same on every machine; rung 0 of step 16 | S | 2 | none | new; as 9ae |
| 4 | **Measure the smear.** Two standard known answers: LeVeque's swirl (winds a pattern into a thin spiral and exactly unwinds it) and Zalesak's slotted disc, run at the plate's real pass plan with the holds, rim and drift on. Prints lost contrast and edge width in cells at 256², 512², 768². Then a 4096² overnight run for passive dye only (the oil's lengths are in cells, so a finer oil is a different model). | the number every carry change is judged by, beside speed | S | 1, then 8 overnight | 2 for the 4096² run | new; 47a-4 |
| 5 | **Four probes.** P1: each pass's cost at 256² and 512² at a fixed 60 steps a second, the pass count printed; it lands the per-pass readout (PR #642, under a new id, since 14ab-16 is taken). P2: pass count per tile at 512² and 768². P3: a governor log of one two-hour set, warm, in the Mac app, at the projector's size, with the Mac's thermal state, on battery and on power. P4: a step with the 128 empty jobs removed. | the real 512² split; which carry road; what small tiers thin | S each (P1 S to M) | 5, plus 3 to 4 for P3 | P3's projector: owner | 46d, 52-13a-5; 14j |
| 5b | **Measure the governor's budget.** The Air's miss rate at 11, 12, 13 and 14 ms of GPU work a frame. Then raise `WORK_BUDGET_MS` with the numbers printed before and after, or keep the reset target above. | whether stage B's goal is real | S | 1 | none | new; 14j |
| 5c | **A step-time gate.** The 768² step went from 8.7 ms (September) to 88 to 140 ms (November) on the same Air and no check went red. A Mac-shard line: Classic, a fixed seed, 256² and 512², alternating pairs against main, median of five, red at more than 10% slower. | every later saving stays saved | S | 1 | none | new; 52-13a |
| 6 | **Today's baseline, per look.** Pace and form size (the 2026-11-12 read predates four merges that moved pace); drops alive after 30 s at two grids and two rates, with what kills them (ripening, the carry's smear, the open rim's leak, merging); the detail spectrum slope (how fast fine detail falls away with size: a free browser smoke fluid reads −1.45, real shows −2.7 to −3.2, measured). Known answers for the solver itself from The Well (expert solvers' output, CC-BY-4.0: shear flow, Rayleigh-Bénard cells, Gray-Scott patterns), compared by growth rates, spectra and pattern wavelengths, never by pixels. | step 14's targets; which rung of step 16 | S | 3 (an afternoon behind the queue) | 3; 1b if built | new |
| 7 | **Judging tools.** With the owner: a forced choice of ours against real show footage with grain, framing, colour and compression matched (about 150 trials to tell 60% from 50% at power 0.8, counted), and paired preference between our own variants for small steps, which the forced choice sits too near ceiling to see. reelreader calibrated on 8 real shows, not 3, and its pace bar on more than two performances. | the scores every visual step tries to move | S | 0 | owner | new; reelreader |

## Stage B. Make the step cheap and right (steps 8 and 10 in days; step 9 in months)

**Gate 2** opens when the Air holds the target step 5b sets, under a press. About a week
after gate 1 if step 1 finds a bug. If it does not, the target is reset to what steps 8
and 10 reach, and step 9 is the Mac app's road to 768², not the web's road to 512².

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 8 | **Leaner heavy kernels.** The film's state as one number where it is carried (52-13a-2 counts 64 bytes a cell a pass down to 16); the ferrofluid's faces built once; step 5's GPU counter trace read; passes fused and half precision only where the trace says memory is the limit. | the film is the costliest kernel, about 25 ms at 768² | S each | 3 | none | 52-13a-2, -6 |
| 9 | **One carry that strides.** Road chosen from steps 1 to 5, and only if step 1 finds the faster flow is right. (a) Per-tile passes: each tile runs only the passes its own fastest face needs, with what crosses each tile border summed so nothing is lost; guess 1.2 to 1.5 times on a 768² step, nothing at 256². A Mac-app item for 768²: alone it cannot reach a 512² target. (b) A flux-form semi-Lagrangian carry: each face's flux follows the area swept back along the flow, so one heavier pass covers several cells (Lin and Rood 1996); it must also take on the per-face holds, the rim, the drift and the corner transport, and keep colour non-negative in a squeeze. | the carry's cost at 512² and up; less blur where passes are many | L, engine: 4 to 9 weeks by the estimate red team (H2c took 8 to 11 PRs over three weeks); 8 to 18 by the scale's engine rule | 4 | 1, 2, 4, 5 | 52-13a; new |
| 9b | **An in-between image at 30 steps a second: a named shortcut, parked** (2026-11-29, the plan's call at the owner's word: not built unless stages B and C leave a tier that cannot hold 60 real steps). A second image drawn with the dye moved half a step along the solver's own velocity gives 60 images a second for one cheap display pass (guess under 1 ms). It is drawn, not solved, so it stands outside "physics writes, rendering reads" and needs the owner's ruling before it is built at all. If allowed: an opt-in for a tier that cannot hold 60 real steps, never a reason to stop stage B, with 60 real steps as the item that replaces it. A same-or-different test on the projector may switch it off; it gates nothing. | smoother motion on machines held at 30 | S to M | 1 | owner (the ruling first) | new |
| 10 | **Fewer empty jobs and a leaner solve.** The open plate's coarse levels in one pass and a warm start with one cycle; the 128 empty jobs skipped only if P4 shows they cost (they already get no GPU work). 46s as written (skip the heat's carry behind a flag while the temperature is uniform) was tried and closed unbuilt on 2026-11-29: every coloured cell is heated every step, so the flag froze heat in place (38f-1's bug). It stays open only for a carry that can be skipped safely. | guess 0.1 to 0.4 ms at 256² | S to M | 1 | 5 | H2c-1b, H2c-2, 46s |
| 11 | **A higher-order carry where step 4 still shows smear.** PPM or WENO5 (a parabola per cell, or three fits weighed by smoothness) for dye and heat; each pass reads about twice as much (guess). Order cannot keep a sharp edge sharp, so the oil's edge is step 16's. | threads and swirled colour stay streaky at 512² and up | M, engine | 2 | 4; 9 done or cancelled by 1 | new; 47a-2 on |

After step 9: per-step amounts made twice as hard at 120 steps a second (46e-7).

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 12 | **Remember where this machine settled** (new work: no item stores a settled rung). The GPU's name sets only the opening rung; the governor then climbs on real timing. Store the settled rung and rate per adapter. No benchmark at launch (it would add 2 s to a 3 to 15 s cold start). Phones open at 256² until a per-rung memory count and one timed phone say otherwise (iOS kills a page that uses too much memory, so the step-down never runs). A timing fallback where `timestamp-query` is missing. An opt-in private count of visitors' GPUs only with the owner's word. (The execution plan's last text timed a pressed plate for two seconds at first launch; the engine red team's reading of the governor, taken here, is that it already measures those seconds.) | the first 10 to 25 s of every later visit; no reload on a phone | S each | 2 | 2b | new; 14j |
| 12b | **Heat and power into the governor; change rung only at a Go.** The Mac app reads the system's thermal state and Low Power Mode; on a warning the rung steps down at the next look change, where the cut hides it, not mid-phrase. | no stutter at minute forty | S to M | 1 | 2b | 14j; new |
| 12c | **Can one levelling of the film cover 1/30 s?** One measurement, with conservation checks and the lab picture. If yes, every tier saves a solve at 30 steps. (The first plan's "level every second step" saves nothing while the 20 ms guard stands.) | a solve a step at 30 | S | 1 | none | new |
| 12d | **Shader compile time at launch, with a cold-open bar.** 13.5 of a 15.5 s cold open is compiling 65 pipelines (measured, the efficiency hunt's report in the project's files; 14v-10's own run reads 8.75 s and 56 pipelines). The display shader cut into passes, compiled for what a look uses. Device-loss recovery (§54) is as slow as this is. | the first impression; seconds of dark after a GPU loss | L (the 14v family took 15 PRs over 54 days) | 2 | none | 50e, 14v-10 (46a and 46m, the family's first two, shipped) |
| 13 | **A quiet page first, then decide the worker.** The 6.8 to 10.1 ms of late frames was measured on a probe page under a synthetic load, and 14f-midi has since cut renders from 121 to 10 a second. Do the page-quietening batch (46j is PR #1045, an open draft), then re-run `npm run offthread` against the real page. The plate in a worker stays a later decision, priced honestly: L, after the rest of 50c (about 10 more moves at 20 KB each), with seven page-only dependencies to carry (recording, video pours, the projector window, the Metal bridge among them). | jitter, weeks sooner | S each; the worker L+ | 3 | none | 46h, 46j, 46n, 46p; then 50c-7c, 50c-7d, 50d = 52-12, 13-native-6 |
| 13b | **120 Hz in the Mac app: two one-hour probes on the M5 Max's first day.** The private WebKit preference that lifts the 60 Hz cap (WebKit 294338), and the `offthread` worker page loaded in the Mac app. The Metal benches stay synthetic job chains. No "real step encoded in Metal": that is a port of the solver, which 52-13b rules out, and H2c-1 showed job fees are inside the noise. | whether 120 Hz needs native drawing | S | 0 | the M5 Max | 52-13b with 13.8b; 13-native-7 |

A rule, not a build: never depend on subgroups. The Mac app lacks them (measured 2026-11-28);
Safari and iPhone by the vendors' tables. Using them also shifts the plate's bits (52-11b).

Stages D to H, the slots, the physics queue's table, what was left out and the sources are in
`53-speed-then-visuals-2.md`.
