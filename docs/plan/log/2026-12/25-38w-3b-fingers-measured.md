# 38w-3b: the thickness-coupled film was measured, and it does not finger

Ships: none

38w-3b asks for a pour of milk to spread in radial fingers, and names what should grow them: a film whose thickness is carried beside its coverage (Troian, Herbolzheimer & Safran, PRL 65, 333, 1990), exposed as `solver.pourFilmThickness()`. Before building that on the GPU it was run on the CPU, and it spreads round. Nothing in the solver or the check changed; `npm run pourstreaks -- --owed=streaks` stands as it was, line 2 still owed, its bar (0.1, and 0.07 over the control) untouched.

**What was run.** The plate already has a thickness-coupled film: the 47g layer (`src/gpu/wgsl/fluid/layer.ts`, Jensen & Grotberg's lubrication law, H = h/h₀ beside the coverage Γ), inert at Pool Depth 0, which is why the check's pour runs the fixed-depth diffusion. The model was a line-for-line CPU port of the layer's face law (volume flux `pull·H + g·ΔH`, surface velocity `2·pull + 1.5·g/H·ΔH`, the same Π(Γ), the same 3 s desorption) on the check's own plate: 128 cells, the pour off centre at (0.5 + 0.37/N, 0.5 + 0.19/N), 8 held steps and 112 after at 1/15 s, milk's S₀ 0.0268 N/m, μ 0.05 Pa·s, and the check's own two measures (the radius holding 90% of the blue, and the median over five rings of the contrast in modes 6 to 30 that are not multiples of 4). Sub-steps were explicit and chosen so no face limit binds.

**What it measured** (streaks is the check's line 2; the bar is 0.1):

| Layer depth | Poured heap (H a held step) | Other | Reach | Streaks | The 4k modes the check leaves out | H at the end |
|---|---|---|---|---|---|---|
| 1 mm | 0 | the layer as shipped | 9.4% | 0.026 | 0.025 | 0.025 to 1.05 |
| 1 mm | 0 | sub-step a quarter | 9.4% | 0.027 | 0.025 | 0.025 to 1.05 |
| 1 mm | 0 | no film (S₀ 0), the control | 3.0% | 0.005 | 0.002 | 1 |
| 0.3 mm | 0 | | 9.9% | 0.009 | 0.009 | 0.055 to 1.36 |
| 0.3 mm | 1 | | 11.2% | 0.003 | 0.010 | 0.56 to 1.36 |
| 0.1 mm | 0 | | 7.8% | 0.011 | 0.011 | 0.064 to 1.55 |
| 0.1 mm | 3 | | 9.0% | 0.004 | 0.003 | 0.93 to 4.13 |
| 1 mm | 0 | 5% white noise in H | 9.4% | 0.027 | 0.025 | 0.025 to 1.05 |
| 0.05 mm | 0 | 5% noise | 6.7% | 0.032 | 0.023 | 0.086 to 1.59 |
| 0.05 mm | 2 | 5% noise | 7.4% | 0.008 | 0.007 | 0.93 to 4.46 |
| 0.02 mm | 5 | 5% noise | 6.2% | 0.006 | 0.003 | 0.98 to 12.0 |
| 0.3 mm | 0 | 5% noise, S₀ 0.05 | 11.6% | 0.006 | 0.008 | 0.044 to 1.40 |
| 0.05 mm | 2 | gravity off, 2% noise | 7.5% | 0.012 | 0.009 | 0.96 to 6.05 |
| 0.1 mm | 1 | gravity off, 2% noise | 8.8% | 0.007 | 0.011 | 0.64 to 3.02 |
| 0.1 mm | 1 | gravity off, 2% noise, 256 cells | 8.2% | 0.003 | 0.007 | 0.47 to 3.03 |
| 0.05 mm | 2 | gravity off, 2% noise, never desorbs, 408 steps | 10.2% | 0.017 | 0.030 | 0.54 to 4.30 |
| 0.3 mm | 0.5 | 2% noise, never desorbs, 308 steps | 15.1% | 0.002 | 0.012 | 0.18 to 1.48 |

The best is 0.032 against 0.1, and it is not a finger: wherever the reading rises, the modes that are multiples of four (the grid's own, which the check leaves out for that reason) read the same, and the picture is a round disc with a drained ring behind the rim. A quarter of the sub-step moves the answer by 0.0003, so the sub-step cap and face guard are not what hides fingers on this plate. 5% noise in the thickness, which is far more than a levelled layer holds, is not amplified: 0.026 without it, 0.027 with it. The 256 plate reads lower, not higher.

**Why, in plain terms.** Troian's fingers need a thick drop pushing into a film many times thinner, kept that way for long enough for the difference in how easily the two move to grow a ripple; their drops are small and their films microns deep, where weight does not matter. On the dish the pour is 7 mm across on a layer up to a millimetre deep, weight levels a heap within a few steps, the film dissolves away in 3 s, and the drop is 4.5 cells wide. With weight switched off and the film made insoluble the model still does not finger at this size. The streaks seen in a real milk pour on millimetres of water are the other half of the plan item's sentence: Roché et al. (PRL 112, 208302, 2014) find a surface flow outward over a return flow beneath, and pairs of counter-turning vortices where the surface flow stops. That is a flow with depth in it, which neither the gap-averaged solver nor the layer carries.

The model is 55 lines of node and is kept with this thread's handoff, outside the repository, so the table can be rerun; its equations are the layer's, as named above.

## Found
- **38w-3f** (L, open): the shear layer under a pour film. The fingers of 38w-3b are measured not to come from the film's thickness (this entry's table), so what is left is Roché's: the surface runs outward over a return flow, and vortex pairs form at the edge of the corona where the surface flow stops. That needs the film's surface velocity and the bulk beneath it as two coupled layers (a surface layer and a return layer exchanging momentum through the depth), not one depth average. Start on the CPU at the check's plate as this entry did, with the check's own two measures, before any shader; build nothing on the GPU until a model reads 0.1 there with the control under it. Its contract in `scripts/pourstreaks.mjs` (line 2 is owed until `solver.pourFilmThickness` exists) names the wrong field for this and is renamed in the PR that builds it, with the bar unchanged. It takes the place of the return-current item the film's own PR found ("the surface flux carries the background dye outward with no return flow below it"), which was filed under an id a second item was also given and went to the archive as shipped when #1937 shipped that second item (`docs/plan/archive/38-realism-audit-2.md`); the return current was never built.

## Notes
- **38w-3b**: the thickness-coupled film is measured and does not finger on the check's plate: best 0.032 against the bar of 0.1 across seventeen runs (layer 0.02 to 1 mm, a poured heap or none, weight on and off, 2% and 5% noise in the thickness, the film soluble and insoluble, 128 and 256 cells), and what contrast there is sits equally in the grid's 4k modes. Do not build `pourFilmThickness` on the GPU expecting line 2 to pass; the item waits on 38w-3f. The note of 2026-12-20 that the next try starts from a semi-implicit step is answered too: a quarter of the sub-step changes the reading by 0.0003, so the step is a matter of cost, not of the answer. Moving the pour film onto the layer would also halve its reach (the dye rides the volume at about half the surface's speed: 9.4% against the fixed-depth film's 20.8%, the control near 3%), which line 1 would still pass (×3) but is a change of look for no fingers.
- **38w-3b**: `src/gpu/fluid/wet.ts` says above `POUR_FILM_MONOLAYERS` that streaks wait on a thickness-coupled film; that sentence is now out of date and is corrected by the PR that next touches the file (left alone here: an open PR works in the pour's code).
- **47g-5**: its question (does the layer's thinned region finger, and does a 128 to 192 grid resolve it) has a first answer from the same model: no at 128 and at 256, from a smooth start and from 2% to 5% noise in H, with weight on and off. Not tried: the capillary term the layer leaves out (47g-2), which sets the wavelength in Warner, Craster & Matar (JFM 510, 2004), and drops much wider than 4.5 cells.
