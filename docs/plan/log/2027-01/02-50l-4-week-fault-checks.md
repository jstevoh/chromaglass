# 50l-4: the January retune's shader and look faults become checks and mutants

Ships: 50l-4, 50l-4e, 50l-4g

PRs 2715 and 2717 (the January show's retune) fixed six faults in the shaders and the looks with no check behind any of them, so each could come back with every check green. This gives each a check that was shown red on its fault, and a line in `scripts/mutants.json` so the weekly mutation run keeps showing it. All six were fixed in PR 2717; PR 2716 added features and fixed none.

| Fault | Check (`scripts/checks.json` name, shard) | Today | With the fault back |
|---|---|---|---|
| `STICK_SLIP_STEP` divides by almost nothing and has no ceiling | "A hand's drag on thick paint is a finite number on a paused plate and a thin edge" (`npm run shaderfaults -- --part=slip`, fifth) | 8 of 8 cells finite and at the release law's own drag and move (within a hundredth and a fiftieth), drag at most 15 times, the snap 0.09 of its limiter at most, the step held once in `hsPrep` | not finite on 3 of 8: a paused hand, a thin edge, a flow of 1e10 |
| the oil's gradient, which draws the dark rim, read at the place the crisp interface snapped to | "An oil pool's dark rim is whole all the way round in the close-up" (`--part=rim`, fifth) | faintest ray 0.90 of the darkest, bar 0.7 | 0.38 |
| Stardust Collapse's side lamp left amber | "Stardust Collapse's side lamp is the cool one its dyes were chosen for" (`npm run lookfaults -- --part=sidelight`, logic) | blue the most of the lamp's light, 22 times the red, bar 8 | amber: 0.05; a green lamp 4.5 and a violet one 3 fail too |
| Magnetic Lattice far over `SPIKE_ONSET` | "Magnetic Lattice rests at the spikes' onset, not far over it" (`--part=lattice`, logic) | 1.007 of the onset, spikes 0.0002 of the way, bar 0.01 | 8.55 of the onset, spikes all the way |
| the slit-scan film 1024 places round, read in straight lines | "The slit-scan tunnel's near wall keeps a fine stripe a stripe" (`npm run slitfine`, lab) | in the worst of eight stretches, 341 stripes: second harmonic 0.0031 of the stripe, bar 0.015; 512 stripes: third harmonic 0.0113, bar 0.035; the film's own line 2048 | in the best stretch, 0.0572 on a 1024 film; 0.0873 read in straight lines |
| Fractal Tunnel's shader off the shaders' list | "Every lens type has its shader, its hint and its place, and Fractal Tunnel draws its own" (`--part=lens`, logic) and "Every lens shader compiles as the plate compiles it, and a misspelt one is refused" (`npm run shaderfaults -- --part=lenses`, fifth) | four lists of 11, each name and hint its own lens's, 17 looks each drawing the lens it was made for, 11 compiled by the app's own lens pass | shaders 10, Fractal Tunnel draws sonoluminescence; a misspelt lens and one the pass's bindings cannot draw are refused |

Each check builds its own control: the fault's text written back into the source it bundles (found exactly once, the edit counted), so the control cannot drift from the code. Ten mutants were put back one at a time in this tree and each turned its expected check red for the line that names the fault.

One reviewer pass read the first cut for ways to pass while measuring nothing, and each hole it found is closed: the stick-slip cells had no known answers (a step that ignored the hand passed; now the cell under a slow hand must read 10.2 times, and 11.7 is what it reads with the hand left out) and nothing said the solver uses the step (now `hsPrep` must hold it once, before the drag is applied); the lens shaders were compiled against a layout the check wrote itself (now the app's own pass compiles them); a look could draw the wrong lens as long as some lens existed (now a table of seventeen); the side lamp's bar of 2 let a violet lamp through (now blue the largest part and 8 times the red); the stripes were judged on the average of eight stretches (now the worst). The rim's line does not measure where the rim sits, a shift of a hundredth of the pool left it at 0.89, and its name and words now say only what it holds.

The slit-scan bars come from what a film of W places does to K stripes: it holds a copy of them at W − K, which the read lets through as sinc² (straight lines) or sinc⁴ (cubic). 341 stripes put a 1024 film's copy on their second harmonic (theory 0.0625, measured 0.0622), and 512 stripes put today's film's copy on their third (theory 0.111 in straight lines, measured 0.0891; 0.0104 through the cubic).

The three `shaderfaults` parts are on the Mac shard `fifth` beside `fastflow`, because GitHub's Linux runners have no Vulkan driver; a cloud session runs them on Mesa's software Vulkan in 12 seconds.

50l-4g: `npm run musicstir` was red on main too, 24 of 27, since the same retune. Slit Tunnel, Slit Gate and Broken Signal are each laid over a house look (`src/presetsCut.ts`, `src/presetsVideo.ts`) and kept that look's stir cord, as deep as the house look's Turbulence and Sound Drive asked, after the retune gave them their own: Slit Tunnel 0.17 where its dials owe 0.38, Slit Gate 0.25 for 0.35, Broken Signal 0.22 for 0.27. `stirForDials` (`src/lib/stir.ts`, new) sets a look's one stir cord to the depth its own two dials ask, and both layers call it; 27 of 27, and the other eleven laid looks read what they read before. The band stirs the three looks more than it did on main: that is what the retune's dials said, and no film has judged it. Two mutants hold it.

50l-4e: `npm run accentlooks` was red on main, 80 of 81, "each has a press on the kick for it to weigh: none on spark-field". PR 2717 set Spark Field's `beatSqueeze` to 0 and `kickGlass` to false while the look kept its Accent the One (0.75, `src/presetsAccent.ts`) and a description that says the kick presses the glass. Both are put back as 59-18 and 57-34 shipped them; 81 of 81. A mutant holds it.

## Found
- **50l-4** (S, shipped): the six faults of the January retune as checks and mutants; this entry.
- **50l-4a** (S, open, Mac): the stick-slip fault's washed-out plate was not reproduced in the whole solver in the cloud: nine plates with the old step stayed finite on Mesa's Vulkan. The check holds the step's own text instead, where the old lines are not finite on three cells. A reading on Metal of the old step under a hand on a paused plate would say whether the whole solver can be held too.
- **50l-4b** (S, open, Antigravity, Mac film): Magnetic Lattice rests at 1.007 of the onset, but its kick cord (depth 0.16, travel 3) takes the strength to 1.00, which is 1.94 of the onset: the spikes stand fully for the cord's release, 0.28 s. Whether the white flare comes back on loud kicks needs a film: `docs/plan/needs/50l-4b-lattice-kick-film.md`.
- **50l-4c** (S, open, Antigravity): with the rim read at its own place, small thorns point outward along the outside of an oil pool's rim at the cell's scale at Zoom 3 (the wholeness check passes; a picture shows them).
- **50l-4d** (S, open): `cartridgePass.compile()` takes a pipeline whose `revision >= this.compilingRevision`; an older compile that ends late is refused, but the test reads as if `===` was meant. Read it and say which.
- **50l-4e** (S, shipped): Spark Field's press on the kick, above.
- **50l-4g** (S, shipped): the stir cord of a look laid over a house look follows its own dials, above.
- **50l-4h** (S, open, Antigravity, Mac film): Slit Tunnel and Slit Gate under a band at their stir of 0.38 and 0.35, about twice what main drew since the retune: is it the stir the retune meant, or should their Turbulence come down?
- **50l-4i** (S, open): the rim's check holds the rim whole, not where it sits; a line that finds the rim's radius against the pool's edge would hold the rest.
- **50l-4f** (S, open): PR 2716's features (the logo shelf, Logo Stencil, the HD Pour Map) have no checks; they are owed with their reading on the native app.

## Notes
- **50l-1**: none of these six were in the mutation run's first report; they are new faults, from a week's merges.
- **59-18**, **57-34**: Spark Field presses on the kick again (50l-4e).
- **57-6**: a look laid over a house look now takes its stir cord's depth from its own dials (50l-4g).
