# 38w-3f: the flow under the pour film was modelled with depth, and at the plate's thickness of liquid it cannot finger

Ships: none

38w-3f asks whether the radial fingers of a milk pour (38w-3b, line 2 of `npm run pourstreaks -- --owed=streaks`) come from the flow under the film: the surface runs outward, the liquid beneath returns, and Roché et al. (PRL 112, 208302, 2014) film vortex pairs where the surface flow stops. That flow was built on the CPU with depth and run on the check's own plate. It spreads round. Nothing in the solver or the check changed; line 2 is still owed and its bar (0.1, and 0.07 over the control) is untouched.

**What was built.** A liquid layer cut into K levels through its depth (2 or 4), each with its own momentum: hydrostatic shallow water with a free surface on a staggered grid, third-order upwind advection of momentum, exchange between levels from continuity (so a level running outward draws the one below it back), viscosity through the depth solved implicitly with no slip on the glass and the film's pull (the gradient of the same Π(Γ) as the 47g layer) as a stress on the top. The coverage rides the surface's own velocity, reconstructed from the top level and the stress, and desorbs in 3 s; the dye rides each level and crosses levels with the exchange. So the model holds what the one-layer film could not: a surface that outruns the bulk, a return flow, inertia, and vortices about the vertical. The plate is the check's: 128 cells over 0.2 m, the pour off centre at (0.5 + 0.37/N, 0.5 + 0.19/N), 8 held steps and 112 after at 1/15 s, milk's S₀ 0.0268 N/m, and the check's two measures copied from it. The blue's total held at 70.29 in every run.

**What it measured** (streaks is the check's line 2; the bar is 0.1; 1 mm deep, two levels, 2% noise in the pour unless said; Re is the surface speed times the depth over the kinematic viscosity):

| Run | Reach | Streaks | Re |
|---|---|---|---|
| The plate's viscosity (0.05 Pa·s) | 10.1% | 0.005 | 1.4 |
| The same, a water-tension pour (the control) | 3.0% | 0.006 | 0 |
| The same over a stagnant ambient film (Mizev's) | 4.8% | 0.007 | |
| Water's viscosity (0.001 Pa·s) | 14.5% | 0.063 | 339 |
| Water's, a smooth pour (no noise) | 14.4% | 0.060 | |
| Water's, inertia switched off | 15.4% | 0.036 | |
| Water's, 3 mm deep | 12.6% | 0.042 | 104 |
| Water's, over a stagnant ambient film | 6.4% | 0.028 | |
| Water's, with the surface's capillary pressure (0.07 N/m) | 14.4% | 0.004 | 219 |
| Water's, four levels | 24.0% | 0.004 | 394 |
| Water's, four levels, 3 mm deep | 24.0% | 0.026 | 182 |

At the plate's own viscosity the reading is the control's, 0.005, while the reach is 3.4 times the control's (line 1 holds in this model too). At water's viscosity two levels read 0.06, which looked like the start of something until the picture was opened: a round ring around a dry hole (the surface pulls the top level away faster than the bottom one refills it, depth down to 0.00 of rest) and one bright notch on the side the pour's sub-cell offset points to, left where the hole closes last. One notch spread over modes 6 and 7 is what the streak measure read. It is not seeded by the noise (0.060 without it), and it does not survive a finer cut of the depth (four levels: 0.004) or the capillary pressure that a real dry spot's rim has (0.004).

**A ripple put in by hand is ironed out, not grown.** As a direct test of stability, an eleven-fold ripple of 30% was laid on the pour (a probe only, never a way to pass the check: 38w-3b records that seeding fails and imitates the look). Left alone (water-tension pour, nothing moves) it reads 0.071. Under the milk film's flow it reads 0.017 at the plate's viscosity and 0.007 at water's with four levels: the flow removes three quarters to nine tenths of it.

**Why, in plain terms.** When the liquid is thick or the layer thin enough that viscosity wins over inertia (Re near 1, the plate's case), the speed of the surface at any spot is fixed by the slope of the film's tension at that spot and nothing else: u = (h / 4μ)·∇σ for a closed dish of even depth h. A flow that is everywhere "downhill on tension" has no swirl in it, and the coverage it carries obeys a spreading law of the porous-medium kind, whose fronts are known to round themselves off. Letting the depth vary adds exactly the terms 38w-3b measured (best 0.032). So no model of a viscous thin layer, however many levels, grows fingers from a round pour; the two-layer idea of 38w-3f collapses onto the one-layer film in that regime. Roché's vortex pairs live where inertia wins: water a centimetre deep, surface speeds near 0.5 m/s, Re in the thousands, and a boundary layer under the surface about √(ν·r/u) ≈ 0.2 mm thick.

**What this model cannot say.** At water's viscosity the boundary layer (0.2 mm) is far thinner than a cell (1.56 mm) or a level (0.25 mm at best), and the model is hydrostatic, so it cannot hold Roché's vortex pairs if they are born in that boundary layer. The runs at water's viscosity show only that nothing coarser than that fingers. The runs at the plate's viscosity are resolved (the boundary layer there is wider than the layer is deep) and agree with the argument above.

The model is kept outside the repository with the handoff (`38w-3f-shear-layer-cpu.mjs`, about 190 lines, 16 to 140 s a run; `--mu --k --mm --noise --inertia --cap --amb --ripm --ripa --n --dump`).

## Found
- **38w-3g** (owner's call, open): what line 2 of `pourstreaks` should ask. The plate carries its liquid as a thin gap with a viscosity floor of 0.05 Pa·s (`src/gpu/fluid/layer.ts`), fifty times water's, at 1 mm: a regime in which a pour's film physically spreads round (this entry and 38w-3b). The fingers of milk on water belong to a deep, thin, fast liquid. Three ways on, none taken here: (a) keep line 2 owed until the plate has an inertial regime of its own (a pool several mm deep at water's viscosity, with the surface layer resolved; nothing of the kind is planned); (b) the owner decides the pour on this plate is right to spread round and line 2 is retired by the owner's word; (c) 38w-3h below first. Needs file `docs/plan/needs/38w-3g-streaks-owner.md`.
- **38w-3h** (L, open, behind the show): resolve the boundary layer once, offline. A CPU run of an axisymmetric-plus-perturbation or a small 3D sector of water, cells of 0.05 mm through the top millimetre, to see whether vortex pairs appear at the edge of the transparent zone at all and at what Re they stop. Only if they do is there something for a shader to carry (as a closure: where and how strongly the surface flow rolls up). Not a plate-time model.
- **38w-3i** (S, open, with whatever answers 38w-3g): a false positive of the streak measure. A single notch (one dry spot closing off centre) reads 0.06 to 0.08 in modes 6 and 7, two thirds of the bar. Line 2 is safe today because its bar is 0.1 and the pour does not dry the plate, but a later change that does should open the picture before trusting the number. A count of how many of the five rings agree on the top mode, or the spread of the contrast around the ring, would tell a notch from fingers; not added here (the check is not to be moved while its line is owed).

## Notes
- **38w-3f**: answered on the CPU as asked. The flow under the film, with depth, a return flow and inertia, reads 0.005 on the check's plate at the plate's viscosity (bar 0.1), and irons out a seeded ripple. Do not build a second layer on the GPU for fingers. What remains is the owner's call in 38w-3g and, if wanted, the resolved run of 38w-3h.
- **38w-3b**: stays owed, now waiting on 38w-3g and no longer on a model. Do not brief it as a build.
- **38w-3b**: the comment above `POUR_FILM_MONOLAYERS` in `src/gpu/fluid/wet.ts` (streaks wait on a thickness-coupled film) is still out of date; the PR that next touches the file should say instead that a viscous thin layer spreads round and point here.
- **47g-5**: the capillary term it left untried was run here on the layered model (0.07 N/m at water's viscosity): it smooths the rim and lowers the reading to 0.004; it does not set a fingering wavelength.
