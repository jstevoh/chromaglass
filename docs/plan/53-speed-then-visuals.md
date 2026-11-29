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
| 768² | the Mac app's top rung | 3 | 76.5 | 22.7 | about 10; never held for long |

Measured 2026-11-28 on the Air in Chromium, 14 s a rung, cold. The 256² to 512² rows
predate 52-13a-1 (768²: 94.1 to 76.5 ms). In the Mac app's own engine (WKWebView) a 512²
step measured 22.5 ms against Chrome's 19.8 the same day. Tier 4 is the M5 Max studio.
At 768² the thin oil film, the dye's carry, the oil-water mix and the heat's carry are 78%
of the step; the three carries alone are 52% of a 768² step and 24% of a 256² one.

**Five tiers, chosen by timing and never by a GPU's name.** 0, remote: no WebGPU or a
software GPU (and TVs); the Mac's show streamed, the phone as its controller. 1: phones
and older laptops; 256², everything on, Classic light. 2: a good laptop or a new phone in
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
measured how much room that needs. Step 5b measures it; until it prints, the working target
is **384² at 60 on the web and 512² at 60 in the Mac app**, and the frame's budget is
written per refresh: draw + (steps a second ÷ refresh) × step ≤ budget.

**The draw (ms a frame).** Each light item in stage F reports its draw cost. On tier 2 it
is on when the frame has room, and the governor drops it before it drops the grid.

**The Air (Mac-hours).** The steps below ask for about 72 hours of runs (each a guess,
summed). With re-runs and the rebuild rate in the history that is 100 to 150 hours of Air
time over eight weeks (guess from measured ratios), two to three hours a day.
Films are batched two or three items a session. From its arrival (Dec 4 to 11) the M5 Max
takes the owner's films and stage H; the Air keeps probes, checks and test films.

Unmeasured: any phone, Windows PC or the M5 Max; each pass's cost at 256² and 512²; the
pass count at 512²; where the Air settles at minute forty of a real show.

## Stage A. Fix the flow, and see where we are (week 1)

**Gate 1** opens when steps 1 to 6 have printed. Their builds take hours, so the date is
the Air's queue: 6 to 10 Mac-hours, likely 2026-12-03 to 12-06 if the Air is kept for them.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 1 | **Is the 12 times faster flow right?** Since 2026-11-27 the dish's flow is about 12 times faster (measured), which took the 768² carries from 3 passes to 13 to 33. Finish the paused slowdown thread's runs: the face map and stages at 768² with `beatSqueeze`, `kickGlass` and `plateRock` each off, and at the parents of #1044 and #1056. Check against a squeezed film's physics (liquid pushed outward, faster further out and the faster the gap closes) and 18a-13h, one press not two. | whether the extra passes are a bug fixed at its source: the largest saving on offer | S | 3 | none | new; 18a-13h |
| 2 | **Never clamp a carry; step the grid down, not the rate.** At the 33-pass cap colour travels only 30 to 90% as far as its liquid (measured). The governor treats a capped carry as overload and leaves the rung; a check fails on any clamped carry. | colour that keeps up with its liquid | S | 1 | none | new; `18-physics.md` (13 cells a step) |
| 2b | **The governor's cost model.** It still believes 30 steps a second halves the work, which stopped being true when the pass count was tied to the step's length (and the film already levels twice when a step is over 20 ms). Scale a step's predicted cost with its pass and levelling counts, and stop dropping the rate first. `npm run rungs` replays it. Before stage C picks tiers. | the clamp (step 2) and the refusal to climb both come from this | M, engine | 1 | 2 | 14aa-4 |
| 3 | **Pace the oil's mix in real time.** The oil and water separate by a Cahn-Hilliard step (a rule that makes two liquids un-mix and round into drops). It runs four substeps of a fixed 0.012 (`fluid.ts`), not scaled by seconds or cell size, so drops ripen (small ones feeding big ones) at a rate set by the machine's step rate and grid. Scale it as 9ae did for the ferrofluid. Every oil look changes a little: filmed before and after. | drops that behave the same on every machine; rung 0 of step 16 | S | 2 | none | new; as 9ae |
| 4 | **Measure the smear.** Two standard known answers: LeVeque's swirl (winds a pattern into a thin spiral and exactly unwinds it) and Zalesak's slotted disc, run at the plate's real pass plan with the holds, rim and drift on. Prints lost contrast and edge width in cells at 256², 512², 768². Then a 4096² overnight run for passive dye only (the oil's lengths are in cells, so a finer oil is a different model). | the number every carry change is judged by, beside speed | S | 1, then 8 overnight | 2 for the 4096² run | new; 47a-4 |
| 5 | **Four probes.** P1: each pass's cost at 256² and 512² at a fixed 60 steps a second, the pass count printed; it lands the per-pass readout (PR #642, under a new id, since 14ab-16 is taken). P2: pass count per tile at 512² and 768². P3: a governor log of one two-hour set, warm, in the Mac app, at the projector's size, with the Mac's thermal state, on battery and on power. P4: a step with the 128 empty jobs removed. | the real 512² split; which carry road; what small tiers thin | S each (P1 S to M) | 5, plus 3 to 4 for P3 | P3's projector: owner | 46d, 52-13a-5; 14j |
| 5b | **Measure the governor's budget.** The Air's miss rate at 11, 12, 13 and 14 ms of GPU work a frame. Then raise `WORK_BUDGET_MS` with the numbers printed before and after, or keep the reset target above. | whether stage B's goal is real | S | 1 | none | new; 14j |
| 5c | **A step-time gate.** The 768² step went from 8.7 ms (September) to 88 to 140 ms (November) on the same Air and no check went red. A Mac-shard line: Classic, a fixed seed, 256² and 512², alternating pairs against main, median of five, red at more than 10% slower. | every later saving stays saved | S | 1 | none | new; 52-13a |
| 6 | **Today's baseline, per look.** Pace and form size (the 2026-11-12 read predates four merges that moved pace); drops alive after 30 s at two grids and two rates, with what kills them (ripening, the carry's smear, the open rim's leak, merging); the detail spectrum slope (how fast fine detail falls away with size: a free browser smoke fluid reads −1.45, real shows −2.7 to −3.2, measured). | step 14's targets; which rung of step 16 | S | 3 (an afternoon behind the queue) | 3 | new |
| 7 | **Judging tools.** With the owner: a forced choice of ours against real show footage with grain, framing, colour and compression matched (about 150 trials to tell 60% from 50% at power 0.8, counted), and paired preference between our own variants for small steps, which the forced choice sits too near ceiling to see. reelreader calibrated on 8 real shows, not 3. | the scores every visual step tries to move | S | 0 | owner | new; reelreader |

## Stage B. Make the step cheap and right (weeks 2 to 6)

**Gate 2** opens when the Air holds the target of step 5b under a press. About one week
after gate 1 if step 1 finds a bug; four to nine weeks if step 9 has to be built.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 8 | **Leaner heavy kernels.** The film's state as one number where it is carried (about 40 to 16 bytes a cell a pass, counted); the ferrofluid's faces built once; a GPU counter trace; passes fused and half precision only where the trace says memory is the limit. | the film is the costliest kernel, about 25 ms at 768² | S each | 3 | none | 52-13a-2, -5, -6 |
| 9 | **One carry that strides.** Road chosen from steps 1 to 5, and only if step 1 finds the faster flow is right. (a) Per-tile passes: each tile runs only the passes its own fastest face needs, with what crosses each tile border summed so nothing is lost; guess 1.2 to 1.5 times on a 768² step, nothing at 256². A Mac-app item: alone it cannot reach a 512² target. (b) A flux-form semi-Lagrangian carry: each face's flux follows the area swept back along the flow, so one heavier pass covers several cells (Lin and Rood 1996); it must also take on the per-face holds, the rim, the drift and the corner transport, and keep colour non-negative in a squeeze. | the carry's cost at 512² and up; less blur where passes are many | L (4 to 9 weeks; H2c took 8 PRs over 21 days) | 4 | 1, 2, 4, 5 | 52-13a; new |
| 9b | **An in-between image at 30 steps a second.** A second image drawn with the dye moved half a step along the solver's own velocity: 60 images a second for one cheap display pass (guess under 1 ms). It moves only what the solver says moves, but it is drawn, not solved, so it needs the owner's ruling under "physics writes, rendering reads". Built as an opt-in beside 60 real steps, then the owner's same-or-different test decides whether stage B's target can relax. | whether 60 solver steps a second are needed at all | S to M | 1 | owner (ruling, test) | new |
| 10 | **Fewer empty jobs and a leaner solve.** The open plate's coarse levels in one pass and a warm start with one cycle; the 128 empty jobs skipped only if P4 shows they cost (they already get no GPU work). Heat's every-step carry stays: skipping it freezes heat (38f-1's bug). | guess 0.1 to 0.4 ms at 256² | S to M | 1 | 5 | H2c-1b, H2c-2, 46s |
| 11 | **A higher-order carry where step 4 still shows smear.** PPM or WENO5 (a parabola per cell, or three fits weighed by smoothness) for dye and heat. Order cannot keep a sharp edge sharp, so the oil's edge is step 16's. | threads and swirled colour stay streaky at 512² and up | M, engine | 2 | 4; 9 done or cancelled by 1 | new; 47a-2 on |

After step 9: per-step amounts made twice as hard at 120 steps a second (46e-7).

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 12 | **Remember where this machine settled.** The GPU's name sets only the opening rung; the governor then climbs on real timing. Store the settled rung and rate per adapter. No benchmark at launch (it would add 2 s to a 3 to 15 s cold start). Phones open at 256² until a per-rung memory count and one timed phone say otherwise (iOS kills a page that uses too much memory, so the step-down never runs). A timing fallback where `timestamp-query` is missing. An opt-in private count of visitors' GPUs only with the owner's word. | the first 10 to 25 s of every later visit; no reload on a phone | S each | 2 | 2b | 14j, H3a, 50f |
| 12b | **Heat and power into the governor; change rung only at a Go.** The Mac app reads the system's thermal state and Low Power Mode; on a warning the rung steps down at the next look change, where the cut hides it, not mid-phrase. | no stutter at minute forty | S to M | 1 | 2b | 14j; new |
| 12c | **Can one levelling of the film cover 1/30 s?** One measurement, with conservation checks and the lab picture. If yes, every tier saves a solve at 30 steps. (The first plan's "level every second step" saves nothing while the 20 ms guard stands.) | a solve a step at 30 | S | 1 | none | new |
| 12d | **Shader compile time at launch, with a cold-open bar.** 13.5 of a 15.5 s cold open is compiling 65 pipelines (measured). The display shader cut into passes, compiled for what a look uses. Device-loss recovery (§54) is as slow as this is. | the first impression; seconds of dark after a GPU loss | L (the 14v family took 15 PRs over 54 days) | 2 | none | 50e, 46a, 46m, 14v-10 |
| 13 | **A quiet page first, then decide the worker.** The 6.8 to 10.1 ms of late frames was measured on a probe page under a synthetic load, and 14f-midi has since cut renders from 121 to 10 a second. Do the page-quietening batch, then re-run `npm run offthread` against the real page. The plate in a worker stays a later decision, priced honestly: L, after the rest of 50c (about 10 more moves at 20 KB each), with seven page-only dependencies to carry (recording, video pours, the projector window, the Metal bridge among them). | jitter, weeks sooner | S each; the worker L+ | 3 | none | 46h, 46j, 46n, 46p; then 50c-7c, 50c-7d, 50d = 52-12, 13-native-6 |
| 13b | **120 Hz in the Mac app: two one-hour probes on the M5 Max's first day.** The private WebKit preference that lifts the 60 Hz cap (WebKit 294338), and the `offthread` worker page loaded in the Mac app. No "real step encoded in Metal": that is a port of the solver, which 52-13b rules out, and H2c-1 showed job fees are inside the noise. | whether 120 Hz needs native drawing | S | 0 | the M5 Max | 52-13b with 13.8b; 13-native-7 |

A rule, not a build: never depend on subgroups. The Mac app lacks them (measured 2026-11-28);
Safari and iPhone by the vendors' tables. Using them also shifts the plate's bits (52-11b).

## Stage D. What every viewer sees (from week 2)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 14 | **Real pace and real form size**, aimed at step 6's numbers: the slow looks worked harder by real means (thinner liquids, bigger drops, firmer hands); the viscosity mode that does nothing on the thin gap fixed (five presets set a viscosity the gap never reads); water's "mud" checked against the grid. Held inside a pass budget per rung until step 9 lands. Known answers: one OpenFOAM 3D run of the real 2 mm gap per regime. | forms larger and turning faster where step 6 shows a gap | M | 3 | 1, 2, 6 | 48q-1 to -5, 38w-28, 38w-36, 38w-37 |
| 15 | **More folding.** The thin gap's drag stops a free vortex in nine steps (47a-4), so fine detail is missing because the flow does not fold the dye, not because the carry smears it. The stir bar's vortex as a tool, then a drop on a thin layer spreading by Marangoni flow (surface tension pulling liquid along the surface). The sharpness step for 256², where a better carry buys nothing. | dye drawn into finer threads by the flow itself | S, then L | 1 | 6 | 47f, 47g |
| 16 | **Drops that survive: the oil-edge ladder.** Rung 0 is step 3. First 38w-29 everywhere (the oil's colour rides the oil's own flux, since a sharper edge strands more colour in the water). Rung 1, if step 6 says ripening: the ferrofluid's anti-ripening mobility on the oil, checked against the Lava Lamp's haze cleanup, which relies on ripening (38f-2). Rung 2: the ferrofluid's sharpening flux tried on the oil (S); then a conservative phase field (Jain 2022) in place of the eight Cahn-Hilliard jobs a step (M): Film Hold's push, the soap and acid diffusion and the sealed bottle's packed wax must move with it, and it runs per carry pass. Rung 3, only if rung 2 falls short: a THINC edge, then volume of fluid (L). Known answers for a gap with no inertia: Paterson's relaxation time, the Taylor-Saffman drop speed, the Saffman-Taylor finger width. | a spray of small drops stays a spray through a song; crisp menisci, so crisper caustics | S, S, M, then L | 4 | 3, 4, 6 | 38w-29, 38e-2d, 38e-2e, 47z-2 on, 38w-18, 47a-3; new |
| 17 | **Shear-thinning liquids.** A liquid that thins the faster it is sheared (Carreau's law), as paints and polymer inks do, set per cell in the thin gap's drag, lagged a step and damped. Fingers narrow and side-branch (Lindner 2000). Threads that bead like pearls later. | fingers that break the way real paints do | M | 1 | 14 | 48u |
| 18 | **Colour from thickness.** The built Thickness Optics (on only in Oil & Water and Red Cabbage) tried on more looks: a retune. | dye that deepens where drops pool | S | 1 | none | 18l-8 |
| 19 | **Real dye spectra, after a basis study.** Absorbance adds, so any fixed set of numbers stays exact under mixing; the limit is that K numbers hold only K independent inks. §18l puts five on a plate and black light needs each ink's own spectrum. The study decides how many numbers the dye carries (six channels is about 1.5 times the dye's bytes). Then real spectra, black light (a UV dial; fluorescein and rhodamine inks blaze green and orange) and dichromatism (pumpkin-seed oil green thin, red thick). | true black light; hue that turns as a drop thins | S, then M to L | 2 | the study | 52-7 = 18l-1, 18l-2 to -7, 47c, 31p-5, 38u-19, 52-3b; new |

## Stage E. Each liquid family (weeks 3 to 9)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 20 | **Soap film drainage.** The film's edge as a flux boundary into the frame's meniscus (Lalli and Giusti 2024), the Marangoni flow stepped semi-implicitly; known answer: fringe positions collapse onto one curve over time (Monier 2024). The magnetic soap film and vortex particles that keep swirls crisp after it. | dark thin patches rising as plumes through the bands | M | 2 | none | 32i, 32j, 38c-1 |
| 21 | **Foam.** Darker cells; a 60 s check that mean cell area grows linearly and that five-sided cells shrink while seven-sided grow (von Neumann's law); if it fails, foam cells as a power diagram under the built optics. | foam that reads as gas cells, not drawn cells | S, then M | 2 | none | 47b-17 on, 38g-2, 38m, 33b to 33g, 52-2f |
| 22 | **Ferrofluid under a moving magnet.** The gear drop first (a rotating field), then the drag of a moving magnet and spikes that hop and merge (Rigoni 2025). A shaped magnet's field comes last (10 to 100 times the first guess). After #1142. | spikes that follow a magnet you move | M | 2 | #1142 | 29c-13, 29a-10, 9ac; then §09, 38d, §29 |
| 23 | **Three or four inks that will not mix**, each pair with its own tension: drops inside drops, lenses floating at a boundary (Mirjalili and Mani 2024). | compound drops and lenses | L | 3 | 16 rung 2 | new |

## Stage F. Light and lens (tier 2 when the frame has room, tiers 3 and 4 always; from week 2)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 24 | **The photograph's light, each part matched to a Mitsuba render of the same lab frame** (a free reference renderer: exact light through our surfaces, real indices, the lamp's spectrum). One at a time under Light = Physical: exposure as a meter, glare of several sizes, light past the lamp, caustics wherever seen, a real lens with iris-shaped out-of-focus light, grain in linear light, lights as objects. Rainbow edges (dispersion): the caustic tracer run once per band. | highlights, focus and fringes that behave like a camera's, each closer to the reference by a printed amount | S for the reference, M each | 4 | none | 52-2b, -2c, -2d, 52-4a to -4e, 52-5, 52-8, 52-9 = 47d = 38q, 52-10, 31f, 27d-c3, 47j, 48f-11, 47d-2; new |

## Stage G. Liquid open to air (open-dish looks; after stage B)

Between two glasses none of this can happen; these are looks with the cover off.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 25 | **Thin-film looks.** `surfaceHeight.ts` already levels the oil by the thin-film equation at plate resolution. Open to air, with surface tension pulling down the temperature gradient, it makes heated-oil hexagons that tear into dry holes (Bénard-Marangoni, Böhmer 2025), beading and rivulets. Known answer: the onset at the paper's critical Marangoni number. | a flat oil layer that dimples into hexagons as it heats, then tears | M | 3 | 2, 9 | 18f-2 = 48h; new |
| 26 | **Waves and rings.** The slosh dish already solves two shallow-water layers, but on a 64² grid with two-glass drag and no surface tension. For an open dish: one-wall drag, the 6 mm depth, capillary waves so a landing drop throws rings, at 256² (guess 2 ms); 512² is 10 to 20 ms (guess), so tier 3 up. | ripples and rings | M to L | 3 | 2, 9 | 38r-1, 42d, 18a-13g; new |
| 27 | **Drops that land from above, as particles** (MLS-MPM): a pipette drop that falls, crowns and throws satellites. From straight above a fall shows little, so it needs a tilted or side view. H1's scatter and velocity read carry over. | a drop you watch land | M to L | 3 | 26 | new; H1 |

## Stage H. The studio, on the M5 Max (from its arrival, Dec 4 to 11)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 28 | **Rays, developed until clearly better than the plate, then released** (the owner, 2026-11-29: "continue developing the ray tracing before releasing it"). 52-13v is the road and the bar: the picture first (the washed-out bright field, a dark field that keeps the dye, the grain ring, glints and specks, framing), then the physics the plate has and the rays lack (oil on water as two surfaces, the meniscus round a bubble, foam cells), then motion and speed (the denoiser on a moving plate, tier times on the M5 Max), then release with the Mac app. Rays stay a development setting until reelreader's numbers pass and the owner picks the rays film over the plate's. | glass, bubbles and caustics as a photograph shows them | L | 0 (the M5 Max) | the M5 Max; owner | 52-13v (PR #1154), 52-13b to -13w, 13.8c, 13.8e, 52-3a |
| 28b | **A dye grid twice as fine**, dye only (34 MB at 512², 76 MB at 768², about 8 times the dye's carry, counted), judged by step 4. At 768² it needs step 9 or a raised cap. | crisper threads | M | 0 | 9 | 47a-2 on, 1m, 1o |
| 29 | **Swirls that live for minutes** in the tank, soap and lava looks, where drag is low (flow maps, Sun 2025; guess 16 ms at 768² on the Air). Also a candidate for the dye's smear beside step 9. | vortex pairs that keep their shape and leapfrog | L | 0 | the M5 Max; 4 | new |

## Slots, kept open, and left out

**Slots when a thread is free (S to M each), each a real phenomenon:** liquid crystal that
changes colour with heat (48g), multilayer "beetle" colour as a dial past one soap film,
milky ouzo with colour-dependent scattering, an alcohol drop bursting on oil (48w). The
particle dye (H1) stays open: Galaxy and Stardust Collapse use it and Sparkle (47e) needs it.

**Kept as they are, outside this order.** The physics queue the owner set on 2026-11-27
keeps running: its built PRs land first, and a batch not yet started takes its place from
the steps above where one carries it. The new phenomena waiting on the owner's pick (§48),
the music-driven work (Faraday waves, timbre cords, plankton glow) and the instrument's
own features (§51, 31p, §42, §22, §25) change what the show can do more than how real it
looks; a pick slots in after step 16. Small main-thread costs with no step (46i, 46l,
46r-1, 14ab-10, -11, -14, 19d-lazy) are one batch after step 5. Eleven "cost of a feature"
items (18m-1b, 9t-6, 9t-10, 9v-cost, 29a-7, 18e-10, 31s-2d, 20b-3, 32d-4, 32k-4, 18a-10)
each close when P1 prints their pass.

**When the owner can spare an afternoon:** a real plate filmed for flow tracking (PIV) and
refraction (a dish, a lightbox, a dot pattern, a phone), so a differentiable solver can fit
drag, viscosity ratio and spreading rate to measured fields.

**Left out, with reasons** (also in `PLAN.md`'s Not doing): a learned closure for fine
detail (borrowed from turbulence, which the thin gap does not have; look again after step
11); tears of wine (needs a wetted wall and evaporating alcohol); a true 3D tank; APIC and
impulse PIC (they replace the grid carry every hold and rim rule is written for); lattice
Boltzmann (no new look, and the best Mac code is non-commercial); neural pressure solvers;
a full Metal port of the solver; a megakernel of persistent threads (it can hang an Apple
GPU); temporal blocking and mixed-precision multigrid before the counter trace.

**Duplicates under one home:** 52-9 = 47d = 38q; 18f-2 = 48h; 52-7 = 18l-1; 50d = 52-12;
13.8b is a step of 52-13b. **Id collisions to renumber when next edited:** 47b-4 and
38h-12 each name two items; PR #642 carries 14ab-16, an archived item about something else.

## Tests that are the owner's to design

None holds up a build. Each says where to back off once the better version exists.

- **Blur.** Can viewers tell 256² from 512², or ours from the 4096² dye, at show size?
- **30 steps, 30 with the in-between image, 60.** Same or different on the projector, by
  face speed in projector pixels a frame? Settles step 9b and stage B's target.
- **A rung change at a Go against mid-phrase.** Is the step-down noticed inside a cut?
- **Pace and scale.** Which change in step 14 moves the forced choice most?
- **Thickness colour.** Is a hue shift with thickness seen, or only a depth shift?
- **Foam coarsening.** Visible over a song?
- **Rainbow edges.** Real lens or cheap lens?

## Sources

The execution plan and its two red teams, the performance tier plan, the frontier survey
(ten paper-backed ideas and an any-year survey of unused methods), the engine half of the
non-visuals red team and its check of the estimates against the merge history, all dated
2026-11-28 to 11-29, and the handoffs they cite: in the project's files, not this
repository. Code read at main `4f8dd3a` to `0c14942`.
