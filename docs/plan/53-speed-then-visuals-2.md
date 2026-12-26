# 53. Speed, then visuals: one order for the solver and the picture (continued)

Part 2 of 3 of §53; it begins at stage D. The section starts in `53-speed-then-visuals.md`,
which has the sizes, the three budgets and stage A; stages B and C are in
`53-speed-then-visuals-3.md`.

## Stage D. What every viewer sees (after step 6's baseline)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 14 | **Real pace and real form size**, aimed at step 6's numbers: the slow looks worked harder by real means (thinner liquids, bigger drops, firmer hands); the viscosity mode that does nothing on the thin gap fixed (13 looks set a thin viscosity mode the gap never reads); water's "mud" checked against the grid. Held inside a pass budget per rung until step 9 lands. Known answers: one OpenFOAM 3D run of the real 2 mm gap per regime. | forms larger and turning faster where step 6 shows a gap | M for its first PR; eight ids, so a P as a family | 3 | 1, 2, 6 | 48q-1 to -5, 38w-28, 38w-36, 38w-37 |
| 15 | **More folding.** The thin gap's drag stops a free vortex in nine steps (47a-4), so fine detail is missing because the flow does not fold the dye, not because the carry smears it. The stir bar's vortex as a tool, then a drop on a thin layer spreading by Marangoni flow (surface tension pulling liquid along the surface; 47g, L, the owner's call). The sharpness step for 256², where a better carry buys nothing. | dye drawn into finer threads by the flow itself | S, then L | 1 | 6; owner for 47g | 47f, 47g |
| 16 | **Drops that survive: the oil-edge ladder.** Rung 0 is step 3. First what 38w-29 left: the oil's colour riding the oil's own flux shipped on the thin gap on 2026-11-27, since a sharper edge strands more colour in the water; off the thin gap and with air remain, and its Cahn-Hilliard-flux half was tried and lost colour twice as fast. Rung 1, if step 6 says ripening: the ferrofluid's anti-ripening mobility on the oil, checked against the Lava Lamp's haze cleanup, which relies on ripening (38f-2). Rung 2: the ferrofluid's sharpening flux tried on the oil (S); then a conservative phase field (Jain 2022) in place of the eight Cahn-Hilliard jobs a step (M): Film Hold's push, the soap and acid diffusion and the sealed bottle's packed wax must move with it, and it runs per carry pass (guess 5 to 10% of a 768² step). Rung 3, only if rung 2 falls short: a THINC edge, then volume of fluid (L). Known answers for a gap with no inertia: Paterson's relaxation time, the Taylor-Saffman drop speed, the Saffman-Taylor finger width. | a spray of small drops stays a spray through a song; crisp menisci, so crisper caustics | S, S, M to L, then L | 4 | 3, 4, 6 | 38w-29's rest, 38e-2d, 38e-2e, 38e-3, 47z-2 on, 47k-2, 47k-3, 18c's open drops, 38w-18, 47a-3; new |
| 17 | **Shear-thinning liquids.** A liquid that thins the faster it is sheared (Carreau's law), as paints and polymer inks do, set per cell in the thin gap's drag, lagged a step and damped. A thinner liquid flows faster, so it adds passes, counted per look. Fingers narrow and side-branch (Lindner 2000). Threads that bead like pearls later. | fingers that break the way real paints do | M | 1 | 14 | 48u |
| 18 | **Colour from thickness.** **Partly shipped (`18l-8a`, #1445, 2026-12-11):** `DEFAULT_SETTINGS.thicknessOptics = 1` across all 48 presets (`0` overrides), `oil-and-water` (`0.6`) and `red-cabbage` (`0.4`) pins dropped, `Layer Depth` `1..3`, `0.3` floor dropped in `layer0.ts`, `detail.ts` uses `gapScale`, `npm run densedye` `5/5`. **Remaining retune (`18l-8b`, `18l-8c`, audited 2026-12-12 on `10877735`; no code changed — blocked on owner's eyes on a real GPU, owner decisions, and missing red check):** `18l-8b` (`13` active looks at `transmission < 1` + `vortex-rings` on hold, including `roy`'s `0.5` pin for `benday` and 3 `moire-*` looks inherited from `classic`/`clock-glass`) and `18l-8c` (`44/48` active looks at `saturationBoost !== 1`, `DEFAULT_SETTINGS.saturationBoost = 1.45`, `presetsOwner.ts`) both require Mac look checks, owner decisions, and a Claude Code red check on `main`. | dye that deepens where drops pool | S for the retune (18l-8 is M in the plan) | 1 | owner (`18l-8a` shipped) | 18l-8a (shipped #1445), 18l-8b, 18l-8c |
| 19 | **Real dye spectra, after a basis study.** Absorbance adds, so any fixed set of numbers stays exact under mixing; the limit is that K numbers hold only K independent inks. §18l puts five on a plate and black light needs each ink's own spectrum. The study decides how many numbers the dye carries (six channels is about 1.5 times the dye's bytes). Then real spectra, black light (a UV dial; fluorescein and rhodamine inks blaze green and orange) and dichromatism (pumpkin-seed oil green thin, red thick). Known answer: a blue lamp gives a green glow and a red lamp gives none. | true black light; hue that turns as a drop thins | S, then M to L | 2 | the study | 52-7 = 18l-1, 18l-2 to -7, 47c, 31p-5, 38u-19, 52-3b; new |

## Stage E. Each liquid family (as threads free)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 20 | **Soap film drainage.** The film's edge as a flux boundary into the frame's meniscus (Lalli and Giusti 2024), the Marangoni flow stepped semi-implicitly; known answer: fringe positions collapse onto one curve over time (Monier 2024). The magnetic soap film and vortex particles that keep swirls crisp after it. | dark thin patches rising as plumes through the bands | M | 2 | none | 32i, 32j, 38c-1 |
| 21 | **Foam.** Darker cells; a 60 s check that mean cell area grows linearly and that five-sided cells shrink while seven-sided grow (von Neumann's law); if it fails, foam cells as a power diagram under the built optics. | foam that reads as gas cells, not drawn cells | S, then M | 2 | owner (38m is judging only) | 47b-17 on, 38g-2, 38m, 33b to 33g, 52-2f |
| 22 | **Ferrofluid under a moving magnet.** The gear drop first (a rotating field; known answer: its spin rate against Yu and Christov 2023), then the drag of a moving magnet and spikes that hop and merge (Rigoni 2025). A shaped magnet's field comes last (10 to 100 times the first guess). After #1142. | spikes that follow a magnet you move | M for the gear drop; the sections behind it a P | 2 | #1142 | 29c-13 (written into §29 by PR #1142), 29a-10, 9ac; then §09, 38d, §29 |
| 23 | **Three or four inks that will not mix**, each pair with its own tension: drops inside drops, lenses floating at a boundary (Mirjalili and Mani 2024). | compound drops and lenses | L; one more carried field per extra ink (guess +15% of a 768² step each) | 3 | 16 rung 2 | new |

**53-20 audit on `origin/main` (`10877735`, Metal GPU, 2026-12-13; no source or check code changed):** `53-20` and its carried items (`32i`, `32j`, `38c-1`) have not shipped (`npm run soapfilm` `32/32`, `npm run soapgpu` `32/32` at `1.96 ms`/step `256²` on `apple metal-3`, `npm run soapplate` `27/27`, `npm run soap` `12/12`, `npm run soapbreak` `4/4`, `npm run physics` `20/20`). Stopped without changing code due to three blockers:
1. *Missing Claude Code brief & red check on `main` (`AGENTS.md`, `docs/handoff.md`):* no check exists on `main` for Lalli & Giusti (2024) meniscus flux boundary, Monier (2024) fringe-position collapse, `32i` real `ζ` + time-rate scaling, `32j` semi-implicit surfactant `Γ` transport on the soap film, `38c-1` Jensen (1995) `r ∝ t^(3/4)` front radius, or the magnetic soap film / vortex particles (`32k-3`).
2. *Check conflicts with Claude-owned checks:* `scripts/soapfilm.mjs` (`C8` explicit Frankel bisection + `exp(-V*dt/dx)` on the 1-cell border ring at `ZETA = 1.5`), `scripts/soapgpu.mjs` (`C4` `uf = vf = 0` walls shut, `32f` cell-by-cell within `5%` of `src/lib/soapFilm.ts`, `2%` flow / `5%` change RMS), `scripts/soapplate.mjs` (`8` `ceiling = (1000*9.81*20e-9)/1.5`), and `scripts/soap.mjs` (`4` second-moment growth within `20%` of `4·D_CAP·t` at explicit `SOAP_SPREAD_MAX`) all fail if meniscus flux, real `ζ`, `Γ` transport, or semi-implicit `38c-1` Marangoni speed land before Claude Code updates those checks.
3. *Cross-domain exports, size ceiling, and owner / real-GPU decisions:* `32i` changes `soapFilmRate` defaults across `src/types.ts` and `Soap Film` (`src/presets.ts`), `38c-1` scales bursts ~700× (`K ≈ 0.07 m²/s` vs `1.04e-4 m²/s`) across soap/milk looks and must stay out of `src/gpu/fluid.ts` (`99 KB` vs `100 KB` cap), `32j` / meniscus flux changes `SoapFilm` / `SoapFilmGpu` / `SoapFilmPlate` / `scripts/soapgpu-cpu.ts` buffer/export contracts, and "the magnetic soap film and vortex particles" need an owner design/UI spec (`src/types.ts`, desk, MIDI, phone) and real-GPU judging.
- *Suggested single-PR split once Claude writes the brief and red checks:* `53-20a` Lalli & Giusti (2024) meniscus flux boundary + Monier (2024) fringe collapse (`src/lib/soapFilm.ts`, `src/gpu/wgsl/soapFilm.ts`, `32f-1`); `53-20b` `32i` real `ζ` + `soapFilmRate` time scaling (`src/gpu/soapAir.ts`, `src/gpu/soapFilmPlate.ts`); `53-20c` `32j` semi-implicit surfactant `Γ` Marangoni plug flow on the soap film and `38c-1` semi-implicit plate Marangoni (`src/gpu/fluid/soap.ts`, `src/gpu/wgsl/fluid/oil.ts`); `53-20d` magnetic soap film + vortex particles (`32k-3`).
  - 2026-12-25, #2332: the plan gives no elasticity; the check uses 0.04 N/m, with 0.005 and 0.4 for the   soft and stiff ends. An elastic film stretches (thickness follows gamma, 0.6% top to bottom at   0.04 N/m), so today's divergence-free path is its limit at infinite elasticity, which `limit`   reads. A hidden run of small explicit steps would pass `stiff`; the brief asks for an implicit   solve in words. The elastic branch must run with no weight on the film (`poke` at g = 0).
  - 2026-12-25, #2184: the plan gives no elasticity; the check uses 0.04 N/m, with 0.005 and 0.4 for the   soft and stiff ends. An elastic film stretches (thickness follows gamma, 0.6% top to bottom at   0.04 N/m), so today's divergence-free path is its limit at infinite elasticity, which `limit`   reads. A hidden run of small explicit steps would pass `stiff`; the brief asks for an implicit   solve in words. The elastic branch must run with no weight on the film (`poke` at g = 0).

- **53-20f** (S, open): `scripts/checks.json` still words soapdrain's entry as "Owed (collapse,
  border, black)" though it runs with nothing owed since 53-20a-b, and its collapse line's
  spread reads 0.14 against a bar of 0.15: close enough that a harmless change may trip it.

- **53-20g** (S, open): black film stands still in a film that can stretch. The elastic step of the
  model leaves its black cells where they are and closes the faces beside them, so with Film
  Stretch up the black spots do not rise and the top black band does not grow by gathering them
  (`blackMove` runs only in the film that cannot stretch). A real black spot is lighter than the film round
  it and floats up through it. First the model (`src/lib/soapFilmElastic.ts`), with a line in
  `soaptension`, then the GPU copy with one in `soapgpu`.

- **53-23 audit (2026-12-13 on `origin/main` `10877735`, no source or check code changed — blocked on `53-16` Rung 2, owner decisions, cross-domain exports, real-GPU judging, and Claude Code check ownership):**
  1. *Unshipped prerequisite (`Needs: 16 rung 2`):* Mirjalili and Mani (2024) extends the two-phase conservative Allen–Cahn / Jain (2022) phase field to $N$ phases, and `53-16` Rung 2 has not landed on `origin/main`: `stepMixStage` (`src/gpu/fluid/filmDrain.ts:73-111`), `mixCHPlan` (`src/gpu/fluid/phase.ts:146-233`), and `src/gpu/wgsl/fluid/oil.ts` still run the two-phase Cahn–Hilliard double-well solver (`mixAdvect` + `mixMu`/`mixUpdate`), while `53-16a` (`filmHold` at `512²`/`30 Hz`), `53-3d`, `53-3h`, and `53-3i-1` remain open.
  2. *Current state on `origin/main` (`10877735`):* `RM-D`'s `multiPhase` (`src/gpu/fluid/wet.ts:33-36, 164-213, 520-531`, `src/gpu/wgsl/fluid/wet.ts:117-194`, `src/lib/miscibility.ts:13-124`) is an un-advected, uncoupled 4-component Flory–Huggins diffusion prototype (`layMultiPhase`, defaulting to `['water', 'oil', 'silicone', 'alcohol']` where `'oil:silicone'` has $\chi = 0.2 < 2.0$, miscible) with no velocity carry, no pairwise capillary forces, no plate rendering, and no `scripts/` check; `scripts/drops.mjs:538` ("compound drops") checks `BeadField` passenger beads (`src/lib/beads.ts:712`), not N-phase immiscible inks.
  3. *Owner decisions & cross-domain exports:* Requires owner decisions on which 3 or 4 immiscible inks/bottles (`src/bottles.ts:53-58, 134-144, 196-207`) and looks carry independent phase fields, whether pairwise tensions $\sigma_{ij}$ (3 pairs for 3 inks, 6 for 4) and optical indices live in `Settings`/desks/phone/MIDI (`src/types.ts`, `src/presets*.ts`) or only per bottle, and how this unifies with `10.5-bodies` (`docs/plan/41-specs-sound-plates-fluids.md:44`), `RM-D`, and `28k-2 (a)` / `47z-6` / `47z-8`. Adding extra carried phase fields, pairwise tension parameters, and per-phase dye/optics packing also changes cross-domain exports across `src/gpu/solverTypes.ts` (`GpuStepParams`, `PlateSolver`), `src/gpu/wgsl/pack.ts:82-213` (`OIL_PACK_WORDS = 5`, `packDyeBodies`, `packOil` currently packing only `oilDye` + `water` + `mixT.r`), `src/gpu/plate.ts`, `src/sim/fluidSimulation.ts`, `src/types.ts`, and `src/components/{desk,phone}/` (note `src/gpu/fluid.ts` is already `99658` bytes against the `100 KB` `sizes` ceiling).
  4. *Check ownership & real-GPU timing/judging (`Air h: 3`, `docs/judging.md`):* No Claude Code brief or red check exists on `origin/main` for `53-23` (Neumann-triangle lens contact angles, compound-drop engulfment, per-phase mass conservation, and the `+15%` per extra ink `768²` step-cost estimate), and compound drops, floating lenses, and triple-junction refraction require real-GPU `768²` timing and the owner's eyes on a real GPU.

## Stage F. Light and lens (tier 2 when the frame has room, tiers 3 and 4 always)

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 24 | **The photograph's light, each part matched to a Mitsuba render of the same lab frame** (a free reference renderer: exact light through our surfaces, real indices, the lamp's spectrum). One at a time under Light = Physical: exposure as a meter, glare of several sizes, light past the lamp, caustics wherever seen, a real lens with iris-shaped out-of-focus light, grain in linear light, lights as objects. Rainbow edges (dispersion): the caustic tracer run once per band. | highlights, focus and fringes that behave like a camera's, each closer to the reference by a printed amount | S for the reference; M each, about ten parts, so a P to L as a family | 4 for the reference; films on the M5 Max | none | 52-2b, -2c, -2d, 52-4a to -4e, 52-5, 52-8, 52-9 = 47d = 38q, 52-10, 31f, 27d-c3, 47j, 48f-11, 47d-2; new |

## Stage G. Liquid open to air (open-dish looks; after stage B)

Between two glasses none of this can happen; these are looks with the cover off.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 25 | **Thin-film looks.** `surfaceHeight.ts` already levels the oil by the thin-film equation at plate resolution. Open to air, with surface tension pulling down the temperature gradient, it makes heated-oil hexagons that tear into dry holes (Bénard-Marangoni, Böhmer 2025), beading and rivulets. Known answer: the onset at the paper's critical Marangoni number. | a flat oil layer that dimples into hexagons as it heats, then tears | M | 3 | 2, 9 | 18f-2 = 48h; new |
| 26 | **Waves and rings.** The slosh dish already solves two shallow-water layers, but on a 64² grid with two-glass drag and no surface tension. For an open dish (the slosh already solves the 6 mm depth): one-wall drag, capillary waves so a landing drop throws rings, at 256² (guess 2 ms); 512² is 10 to 20 ms (guess), so tier 3 up. | ripples and rings | M to L | 3 | 2, 9; owner (38r-1 is the owner's call) | 38r-1, 42d, 18a-13g; new |
| 27 | **Drops that land from above, as particles** (MLS-MPM): a pipette drop that falls, crowns and throws satellites. From straight above a fall shows little, so it needs a tilted or side view. H1's scatter and velocity read carry over. | a drop you watch land | L (a new particle solver) | 3 | 26 | new; H1 |

## Stage H. The studio, on the M5 Max (from its arrival, early December)

The first day is the M5 Max's bring-up (50h: the lock, a runner, the baselines re-shot),
then the day-one protocol (about 7.5 hours of runs) and step 13b's two probes.

| # | Step | Decides or changes | Size | Air h | Needs | Carries |
|---|---|---|---|---|---|---|
| 28 | **Rays, developed until clearly better than the plate, then released** (the owner, 2026-11-29: "continue developing the ray tracing before releasing it"). 52-13v is the road and the bar: the picture first (the washed-out bright field, a dark field that keeps the dye, the grain ring, glints and specks, framing), then the physics the plate has and the rays lack (oil on water as two surfaces, the meniscus round a bubble, foam cells), then motion and speed (the denoiser on a moving plate, tier times on the M5 Max), then release with the Mac app. Rays stay a development setting until reelreader's numbers pass and the owner picks the rays film over the plate's. | glass, bubbles and caustics as a photograph shows them | L | 0 (the M5 Max) | the M5 Max; owner | 52-13v, 52-13b to -13w, 13.8c, 13.8e, 52-3a |
| 28b | **A dye grid twice as fine**, dye only (34 MB at 512², 76 MB at 768², about 8 times the dye's carry, counted), judged by step 4. At 768² it needs step 9 or a raised cap. | crisper threads | M | 0 | 9 | 47a-2 on, 1m, 1o |
| 29 | **Swirls that live for minutes** in the tank, soap and lava looks, where drag is low (flow maps, Sun 2025; guess 16 ms at 768² on the Air). Also a candidate for the dye's smear beside step 9. | vortex pairs that keep their shape and leapfrog | L | 0 | the M5 Max; 4 | new |

## Slots, kept open, and left out

**Slots when a thread is free (S to M each), each a real phenomenon:** liquid crystal that
changes colour with heat (48g), multilayer "beetle" colour as a dial past one soap film,
milky ouzo with colour-dependent scattering, an alcohol drop bursting on oil (48w). The
particle dye (H1) stays open: Galaxy and Stardust Collapse use it and Sparkle (47e) needs it.

**Native-only GPU tools, once the plate is on a Metal surface (13-native-6):** mesh shaders
to build the caustic mesh on the GPU, raster order groups, indirect command buffers.

**What a buyer would see in the default looks within a month** (by about 2026-12-29), from
the execution plan's own marks: steps 1, 3, 8, 10, 12, 14, 15 (the stir bar), 16 (rungs 0
and 1), 18 and 21 (darker cells). The rest are dials, tiers, later ships or the studio.

**The owner's physics queue of 2026-11-27 keeps its order.** Its built PRs land first. This
file adds steps beside it and re-orders none of it. Where a batch and a step are the same
work it is done once, at whichever comes first (adopted 2026-11-29, the plan's call at the
owner's word; undone by striking this sentence).

| The queue's batch (in its order) | Also carried by |
|---|---|
| caustics (47j's closeup half) | step 24 |
| a clean grid with less jitter (18a-8, the grid-size items) | queue order only |
| the music's physics (48f, 48c, 48r, the cord-only honesty items) | queue order only |
| real dye colour (18l, 38p) | steps 18, 19 |
| oil that breaks up (38w-27, the bead and foam items) | steps 16, 21 |
| the ferrofluid (9aa, 9t, 38j) | queue order; step 22 adds the moving magnet |
| the new phenomena (48s to 48z) | 48u in step 17, 48w a slot; the rest queue order |
| heat (18f-2, 18e-3) | 18f-2 in step 25; 18e-3 queue order |
| tools that move liquid (18a-3, 15b, 15e) | queue order only |
| drops and pours (18c, 18a-19) | 18c's open drops in step 16 |
| edges and glow from real optics (18b-3, 18e, 38i) | queue order; step 24 for the lens |
| each liquid by its own numbers (38s, RM-D) | queue order; step 14 uses its numbers |
| the closeup (47a to 47d, 29a to 29d) | steps 19 (47c), 24 (47d), 28b (47a-2 on), 22 (§29) |

**Kept as they are, outside this order.** The new phenomena waiting on the owner's pick (§48),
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
GPU); temporal blocking and mixed-precision multigrid before the counter trace; WebGPU's
compatibility mode as a port (a probe only); bindless tables and subgroup-matrix (years
from Safari); a learned upscaler on the web; generative upscalers and frame interpolation
for films (they invent detail and motion). The frontier survey's own "looked at and left
out" and "checked and not worth it now" lists stand as written in the project's files.

**Duplicates under one home** (`PLAN.md`'s "One home" table): 38q = 47d = 52-9; 18f-2 =
48h; 18l-1 = 52-7's spectra (its Airy film and Lamp Ground parts stay 52-7's); 50d = 52-12;
13.8b holds what 52-13b calls its MetalFX step. 14j, H3a and 50f are three separate pieces,
not one. **Id collisions to renumber when next edited:** 47b-4, 38h-12 and 38f-2 each name
two items; PR #642 carries 14ab-16, an archived item about something else.

## Tests that are the owner's to design

None holds up a build. Each says where to back off once the better version exists.

- **Blur.** Can viewers tell 256² from 512², or ours from the 4096² dye, at show size?
- **30 steps, 30 with the in-between image, 60.** Same or different on the projector, by
  face speed in projector pixels a frame? Says whether step 9b, if allowed, stays on.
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
repository. Code read at main `4f8dd3a` to `ca669f3`; the draft of this file was red-teamed
against the code on 2026-11-29 and corrected from it.
