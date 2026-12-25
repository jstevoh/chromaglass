# 53-22b: the coil field was built on the plain plate and measured; two of its lines miss, and the thin-gap flow is where it belongs

Ships: none

53-22b asks for the gear drop built to 53-22a's spec: Yu & Christov's static crossed field (a wire's ring field plus an anti-Helmholtz radial field) on a ferrofluid drop, so the rim grows teeth whose count the radial Bond number sets and which the cross term turns. The field was written into the solver and run against `npm run geardrop`. It grows teeth and turns them the right way, and it misses the bars of lines 3 and 4. Nothing in the solver or the check changes in this PR: `scripts/geardrop.mjs`, its plate, its bars and its window stand as they were, and `--owed=teeth,spin` stays in `scripts/checks.json`.

**Why the code is not in this PR.** The check's owed rule is strict on purpose: a line prints "owed" only while every field arm is as round as the control, and "any other way of failing is red, not owed". A field that grows teeth and misses the bars therefore turns lab41 red on main. The two commits (the field in `src/gpu/wgsl/fluid/shared.ts` and `labyrinth.ts`, a new `src/gpu/fluid/gear.ts`, three optional `GpuStepParams` keys, four more floats in the sim uniform) are kept as patches in the project's shared files, in the handoff folder `geardrop-53-22b-2026-12-25`, with the probe that printed the tables below.

**What was built.** In the check's own units the field is h = √N_Br · r̃ + ±√|N_Ba| · perp(r̃)/r̃², with r̃ the distance from the plate's centre over the drop's length L. The Kelvin potential |h|² and the normal traction χ(h·n)² go into the flow's chemical potential only (the Cahn–Hilliard side keeps its own), scaled by the equilibrium tension √(2·well)/6 over L, so the two Bond numbers mean what the paper's mean. All 373 kernels compiled and the typecheck was clean on that tree.

**What the check measured** (`node scripts/geardrop.mjs --owed=teeth,spin`, 192 cells, 240 steps; 4 of 6, lines 3 and 4 red by the owed rule):

| Arm | N_Br, N_Ba | Wants | Read |
| --- | --- | --- | --- |
| A | 37, 1 | 6 to 8 teeth past 0.05 | 6 teeth at step 100 |
| B | 12.25, 1 | 3 to 5, fewer than A | round: leads 6, most 0.046 at step 240 |
| C | 37, 0 | teeth, turning under 0.15 of A's | 6 teeth at step 100; turns 4.12°/100 steps, 0.30 of A's |
| D | 37, −1 | teeth, turning −0.75 to −1.33 of A's | 6 teeth at step 120; −8.96°/100 steps, −0.65 of A's |
| E | 37, 0.25 | turning 0.35 to 0.65 of A's | 9.38°/100 steps, 0.68 of A's |
| F | 0, 0 | round | most 0.0103 |

A turns 13.86° per 100 steps over 16 reads (swept 20.2°), toward +θ as the spec says. Lines 0, 1, 2 and 5 pass (volume drift 0.000%).

**Why it misses, measured.**

- The drop the check lays (`lab.addPhase(0.5, 0.5, 0.12, 0.9)`) is a paraboloid, not an edge: 0.9 at the centre, 0.5 at about 15.4 cells, zero at 23. The tension the flow sees is ∫c′² across the edge, and on this drop it reads about 0.045 against the equilibrium 0.2357, a fifth. Cahn–Hilliard moves M·dt = 0.015 a step at 192 cells and does not sharpen it within 240 steps (the sum was unchanged over 120). So on the check's drop the tension does not set the tooth count; the solver's own cutoff does, and A and B both lead 6.
- The plain plate's flow is inertial (damping 0.99 a step), not Darcy. The spec's counts come from the Darcy growth λ(k) ∝ k(Λ − k²), which peaks at 7 for A and 4 for B; the inertial flow's spectrum is flat enough that the seeds decide. On a sharp disc of the same mass (radius 15.5 cells, which is L) A leads 4 at about 0.125 a step and B leads 4 then 3 at about 0.033.
- A second form of the force, weighted by the edge's own slope (the same on an equilibrium edge), made B lead 4 on the check's drop but too slowly (0.0356 at step 240) and A and C lead 3 to 4; on the sharp disc it locks A to the grid's four-fold. More gain (2.25×) on the first form left B leading 6.
- C's turning without a wire (0.30 of A's) comes with the lead changing late (6 to 3 or 4 after step 160), so the angle read follows a different mode than it started on.

**The thin-gap flow.** The solver already has the apparatus's own flow: `thinGap` (§18a) gives the ferrofluid the gap's drag, a variable-mobility projection, capillary tension in physical units and the phase compression that holds an edge. The same field, unchanged, with `thinGap: 1` added to the probe's plate:

| Drop | Arm | Read |
| --- | --- | --- |
| the check's | B | leads 4 from step 60, passes 0.05 near step 145, 0.172 at step 240; mode 4 turns about 14° per 100 steps, steadily |
| the check's | A | leads 5 (0.041 at step 80; modes 4, 8 and 9 close behind), then the drop drifts off centre (2.3 cells by step 160) and mode 2 leads |
| sharp disc | A and B | both lock to mode 4 with 8 and 12 beside it inside 20 steps (0.0008 to 0.027 and 0.012): the grid's four-fold |

So on the thin-gap flow the weak arm reads what the spec says, and the strong arm is two teeth short. These three rows are from a scratch probe that reads the same rim harmonics as the check, not from the check itself, which lays its drop on the plain plate.

## Found
- **53-22c** (S, open): a sharp-edged ferrofluid disc under the coil field locks to the grid's four-fold on the thin-gap flow (modes 4, 8 and 12 from 0.0008 to 0.027 in 20 steps at N_Br 37, this entry's table) and under the slope-weighted force on the plain plate. The edge normal and the face-by-face Laplacian carry the lattice's anisotropy; an isotropic stencil for both is the first thing to try. Proof: a field arm on a sharp disc whose modes 4, 8 and 12 stay beside their neighbours.
- **53-22d** (S, open): `lab.addPhase` lays a paraboloid whose edge carries about a fifth of the equilibrium tension (∫c′² 0.045 against 0.2357 at Phase Sharp 0.75, 192 cells), and it does not settle inside a check's few hundred steps. A check that reasons from the plate's tension on a freshly laid drop is reasoning from the wrong number. Wanted: a lab helper that lays a drop with the equilibrium tanh edge, and a printed ∫c′² beside any check that depends on it. Changing what `geardrop` lays is the owner's answer, not this item's.

## Notes
- **53-22b**: stays open. Build it on the thin-gap flow, not the plain plate: the coil field on should bring the thin-gap flow on by itself (the apparatus is a Hele-Shaw cell; `fluid.ts` decides `want` from `p.thinGap` alone today, and the lab awaits `prepareThinGap()` only when a step's overrides carry `thinGap`), so the check's plate does not change. What is left after that is the strong arm: on the check's drop it leads 5 where the bar wants 6 to 8, the laid seed of mode 7 is ten times smaller than its neighbours' (0.0004 against 0.003 to 0.005), the soft edge is about 8 cells wide against a 14-cell wavelength at k = 7, and the drop drifts (mode 1 is unstable in the paper too, slowly). The field belongs beside `phaseCapillary` in that flow's own units.
- **53-22b**: tried and measured not to work, so not to be tried again: the field on the plain plate's inertial flow in either force form; more gain; a sharp disc on either flow; waiting for Cahn–Hilliard to sharpen the laid drop. Bolting a Darcy drag onto the plain plate was reasoned out, not run: the drag that tames A starves B.
- **53-22b**: the two dials, the phone sliders and `docs/guide.md` are still owed with the build. If the strong arm cannot reach 6 to 8 on the check's drop inside its 240 steps, the drop or the window is the owner's to change; no bar moves otherwise.
