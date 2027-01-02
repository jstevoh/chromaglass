# 50l-4: the January retune's shader and look faults become checks and mutants

Ships: 50l-4, 50l-4e

PRs 2715 and 2717 (the January show's retune) fixed six faults in the shaders and the looks with no check behind any of them, so each could come back with every check green. This gives each a check that was shown red on its fault, and a line in `scripts/mutants.json` so the weekly mutation run keeps showing it. All six were fixed in PR 2717; PR 2716 added features and fixed none.

| Fault | Check (`scripts/checks.json` name, shard) | Today | With the fault back |
|---|---|---|---|
| `STICK_SLIP_STEP` divides by almost nothing and has no ceiling | "A hand's drag on thick paint is a finite number on a paused plate and a thin edge" (`npm run shaderfaults -- --part=slip`, fifth) | 7 of 7 cells finite, drag at most 15 times | not finite on 3 of 7: a paused hand, a thin edge, a flow of 1e10 |
| the oil rim's slope read at one place and its height at another | "An oil pool's rim is lit all the way round, on the pool's own edge" (`--part=rim`, fifth) | faintest ray 0.90 of the darkest, bar 0.7 | 0.38 |
| Stardust Collapse's side lamp left amber | "Stardust Collapse's side lamp is the cool one its dyes were chosen for" (`npm run lookfaults -- --part=sidelight`, logic) | 22 times as much blue as red, bar 2 | 0.05 |
| Magnetic Lattice far over `SPIKE_ONSET` | "Magnetic Lattice rests at the spikes' onset, not far over it" (`--part=lattice`, logic) | 1.007 of the onset, spikes 0.0002 of the way, bar 0.01 | 8.55 of the onset, spikes all the way |
| the slit-scan film 1024 places round, read in straight lines | "The slit-scan tunnel's near wall keeps a fine stripe a stripe" (`npm run slitfine`, lab) | 341 stripes: second harmonic 0.0023 of the stripe, bar 0.015; 512 stripes: third harmonic 0.0104, bar 0.035 | 0.0622 on a 1024 film; 0.0891 read in straight lines |
| Fractal Tunnel's shader off the shaders' list | "Every lens type has its shader, its hint and its place, and Fractal Tunnel draws its own" (`--part=lens`, logic) and "Every lens shader compiles as the plate compiles it, and a misspelt one is refused" (`npm run shaderfaults -- --part=lenses`, fifth) | four lists of 11, 11 pipelines | shaders 10, Fractal Tunnel draws sonoluminescence |

Each check builds its own control: the fault's text written back into the source it bundles (found exactly once, the edit counted), so the control cannot drift from the code. Eight mutants were put back one at a time in this tree and each turned its expected check red for the line that names the fault.

The slit-scan bars come from what a film of W places does to K stripes: it holds a copy of them at W − K, which the read lets through as sinc² (straight lines) or sinc⁴ (cubic). 341 stripes put a 1024 film's copy on their second harmonic (theory 0.0625, measured 0.0622), and 512 stripes put today's film's copy on their third (theory 0.111 in straight lines, measured 0.0891; 0.0104 through the cubic).

The three `shaderfaults` parts are on the Mac shard `fifth` beside `fastflow`, because GitHub's Linux runners have no Vulkan driver; a cloud session runs them on Mesa's software Vulkan in 12 seconds.

50l-4e: `npm run accentlooks` was red on main, 80 of 81, "each has a press on the kick for it to weigh: none on spark-field". PR 2717 set Spark Field's `beatSqueeze` to 0 and `kickGlass` to false while the look kept its Accent the One (0.75, `src/presetsAccent.ts`) and a description that says the kick presses the glass. Both are put back as 59-18 and 57-34 shipped them; 81 of 81. A mutant holds it.

## Found
- **50l-4** (S, shipped): the six faults of the January retune as checks and mutants; this entry.
- **50l-4a** (S, open, Mac): the stick-slip fault's washed-out plate was not reproduced in the whole solver in the cloud: nine plates with the old step stayed finite on Mesa's Vulkan. The check holds the step's own text instead, where the old lines are not finite on three cells. A reading on Metal of the old step under a hand on a paused plate would say whether the whole solver can be held too.
- **50l-4b** (S, open, Antigravity, Mac film): Magnetic Lattice rests at 1.007 of the onset, but its kick cord (depth 0.16, travel 3) takes the strength to 1.00, which is 1.94 of the onset: the spikes stand fully for the cord's release, 0.28 s. Whether the white flare comes back on loud kicks needs a film: `docs/plan/needs/50l-4b-lattice-kick-film.md`.
- **50l-4c** (S, open, Antigravity): with the rim read at its own place, small thorns point outward along the outside of an oil pool's rim at the cell's scale at Zoom 3 (the wholeness check passes; a picture shows them).
- **50l-4d** (S, open): `cartridgePass.compile()` takes a pipeline whose `revision >= this.compilingRevision`; an older compile that ends late is refused, but the test reads as if `===` was meant. Read it and say which.
- **50l-4e** (S, shipped): Spark Field's press on the kick, above.
- **50l-4f** (S, open): PR 2716's features (the logo shelf, Logo Stencil, the HD Pour Map) have no checks; they are owed with their reading on the native app.

## Notes
- **50l-1**: none of these six were in the mutation run's first report; they are new faults, from a week's merges.
- **59-18**, **57-34**: Spark Field presses on the kick again (50l-4e).
