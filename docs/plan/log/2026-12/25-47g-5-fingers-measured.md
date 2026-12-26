# 47g-5: the layer does carry Troian's instability, and nothing in it sets the spacing

Ships: none

47g-5 asks whether a surfactant drop's front can finger on the layer, and says not to promise it until it is measured. It is measured now, from the physics up: on a CPU strip of the layer's law and on the layer itself. The thinned band ahead of a drop is unstable in the model, as Troian, Herbolzheimer and Safran (PRL 65, 333, 1990) say it is on a bench, and the ripple grows. It is slow (0.016 of the band's depth at 100 s against the plan's bar of 0.1), and its spacing is whatever the grid's cell allows, so there is no spacing to promise yet. No shader changed. `npm run layerpull` gains the heaped drop as lines 3 and c3, and the ripple as line 4 behind `--fingers`.

**The physics.** Troian's abstract puts the fingers down to "a thin layer which develops in front of the drop": the surfactant on the drop pulls the film ahead of it outward, the film just past the drop's edge thins, and the drop's thick edge then advances into a band that is thin and so slow to move (a film's mobility goes as its depth). A thick, mobile front pushing into a thin, stiff band is the unstable way round, which the abstract calls "mathematically similar to that in Hele-Shaw flow". Where the front bulges forward the band ahead of it is shorter, the same pull acts over less of it, and the bulge runs on. That last sentence, and the estimates below, are this entry's own working and not the paper's. Everything said here of the later papers (Matar and Troian 1997, Fischer and Troian 2003, Warner, Craster and Matar 2004, Jensen and Grotberg 1992) beyond their abstracts is recollection, not a reading.

**Why earlier readings saw nothing.** The 38w-3b and 47g-2 studies poured surfactant on a level layer, which has no thick drop: it thins its own centre and pushes a rim out, round. The app's pour does the same (it lays coverage, not depth). The state Troian describes has to be laid by hand: `setLayer` with a heap, then `pourOilSpread` over it.

**The CPU strip** (the layer's face law on a 512 by 512 strip, cell 0.39 mm, spreading pressure 0.016 N/m, viscosity at the layer's floor of 0.05 Pa·s, a parabolic drop 8 mm in half-width, 2% noise, the face limiter off and counted: it fired on no face). Ripple is the rms of the front's modes over its mean, the bar 0.1:

| Drop | Film ahead | Surfactant | Ripple | Spacing |
|---|---|---|---|---|
| 0.2 mm | 0.02, 0.005, 0.002 mm | one full film, insoluble | no growth | |
| 0.2 mm | 0.005 mm | soap solution | no growth (film ahead 0.26, rim 3.2) | |
| 0.05 mm | 0.005 mm | one full film | no growth | |
| 0.05 mm | 0.005 mm | three films (a reservoir) | 0.018 → 0.078 at 200 s | 1.67 mm |
| 0.05 mm | 0.005 mm | three films, pressure 0.035 N/m | 0.026 → 0.113 at 100 s | 1.67 mm |
| 0.05 mm | 0.002 mm | three films | 0.021 at 20 s, 0.067 at 100 s, 0.172 at 200 s | 1.67 mm (4.3 cells) |
| the same, second-order transport | | | the same pace | 1.67 mm |
| the same, surface curvature off | | | 0.052 → 0.079 | 1.67 mm |
| the same, weight a quarter and four times | | | the same to three figures | 1.67 mm |
| the same on 1024 (cell 0.20 mm) | | | 0.032 at 40 s, 0.082 at 100 s | 1.09 mm (5.6 cells) |

So it grows only when the drop is thin and carries more surfactant than one film (the film's law saturates at one full film, so a reservoir keeps the drop's own surface at one tension and all the pull acts past its edge). The growth rate agrees within about 15% across the two grids and the two transport orders, which is what says the instability is the equations' and not the grid's. The spacing is the other way: 4 to 6 cells whatever the cell, unmoved by weight (it is 0.0015 of the pull here) or by curvature. A first estimate of a capillary cut-off made before the runs (about 10 mm for this drop) was wrong by a factor of six to nine and is not to be reused.

**The layer itself** (`lab.create(128, 128, true, 0.05)`: 128 cells across a 50 mm dish, cell 0.39 mm; drop 0.05 mm on a 0.002 mm film, radius 8 mm, oil at three films poured 15% wider than the heap, 2% noise, step 0.05 s, 17 sub-steps; the layer's water constant to 7e-8):

| Plate time | Film ahead (of its depth) | Ripple, with oil | Strongest mode | Ripple, no oil |
|---|---|---|---|---|
| 0 | 1.00 | 0.0059 | (the noise) | 0.0059 |
| 10 s | 0.584 at 9.1 mm, rim 1.48 at 11.4 mm | 0.0071 | | |
| 20 s | 0.520, rim 1.56 at 13.0 mm | 0.0078 | | 0.0058 |
| 40 s | 0.451 | 0.0096 | 22, 2.5 mm | 0.0057 |
| 60 s | 0.414 | 0.0113 | 22, 2.6 mm | 0.0056 |
| 80 s | 0.391 | 0.0135 | 9 | 0.0056 |
| 100 s | 0.367 at 11.8 mm | 0.0156 | 22, 2.8 mm (7.2 cells) | 0.0055 |

The ripple grows 2.6 times in 100 s with the oil and not at all without it (the film ahead stays at 0.99 of its depth). It is the same instability the strip shows, at about a quarter of the strip's amplitude and at seven cells where the strip has four: the layer's film transport smooths more than the strip's.

**The check.** `scripts/layerpull.mjs`, three lines on that heap:

- **3. heap**: within 10 s the film just ahead of the drop is under 0.8 of its depth (within half a heap radius of the edge) and a rim over 1.2 stands past it (within one radius), the water kept to 1e-5 with and without oil. Reads 0.584 at 9.1 mm, 1.48 at 11.4 mm (the edge is at 8 mm), 6.1e-6 over the 100 s run.
- **c3. no oil**: the same heap with no oil, read over the seven rings where the oil made its shape (9.1 to 11.4 mm), keeps the film within 5%, and the heap itself has moved. Reads 0.999 to 1.001; moved 0.038 of the film's depth.
- **4. fingers** (only with `--fingers`; over twenty minutes on a software GPU): by 100 s the rings from the drop's edge to the rim ripple by 0.1, six cells or more crest to crest, and by twice the no-oil heap's ripple over the same rings. Reads owed at 128: 0.0059 at the start, 0.0071 at 10 s, 0.0156 at 100 s on the ring at 9.9 mm, against 0.0055 with no oil; strongest mode 22 round the ring, 2.82 mm crest to crest, 7.2 cells. `--owed=fingers` excuses it only while the cell is coarser than 0.1 mm and the ripple is still twice the control's; `--n=512` (step shortened by the cell's square, so the sub-steps stay at 17 and the limiter of 47g-11 stays out of it) is run without `--owed` and must pass.

The modes the measure leaves out as the square grid's own (multiples of 4) are printed beside it: 0.054 at 100 s, three times the ripple. So on this grid the square's print on a round front is still louder than the instability, one more reason the look is not there at 128.

One review pass of the check (the check-skeptic) found twelve ways the first draft could pass or be excused on nothing; all are closed in the script and said in its comments. The ones that changed a bar: the control was read at its own thinnest ring and not where the oil made its shape; "just ahead" was a word and not a position; the spacing bar of four cells could not fail (the measure drops anything shorter); an owed line was excused even at zero ripple; a malformed `--n` ran 128 without saying so. The numbers above are from the run after those changes and match the run before them.

`npm run layerpull` reads 5 of 9 in the cloud where main reads 3 of 7: the four reds are lines 1 and 2, 47g-10's, to the digit as on main.

## Found
- **47g-17** (S, open): a pour that carries surfactant lays coverage and no depth, so the drop Troian's instability needs (thick, on a film far thinner) is never made by the app: the layer under a pour starts level and thins from its own centre. The real thing has the poured liquid's own volume standing on the film. Lay it: a pour with Pool Depth on adds its volume to H over its footprint, and its oil is laid past the heap's edge (line 3's 15%, or better, coverage carried by the poured liquid). Line 3 then runs from a pour and not from `setLayer`.
- **47g-18** (M, open): nothing in the layer sets the spacing of the thinned band's ripple. Measured: 4 to 6 cells on the strip at two cell sizes, 7 cells on the layer, unmoved by weight or surface curvature. What sets it on a bench is not in the model at this scale; the candidates to read first (recollection of Matar and Troian and of Warner, Craster and Matar, to be checked against the papers before any is built) are the surfactant's own surface diffusion and the capillary term at the band's depth rather than the drop's, which the levelling solve holds at clean water's σ (47g-12). Until one is in and the spacing in millimetres holds across 256 and 512, a finger's width on the plate would be the grid's, and that is the look-imitating shortcut the plan forbids.
- **47g-19** (S, open): the oil has to cover the whole heap. Poured at the heap's own radius its soft edge falls inside the drop's foot (coverage 0.7 where the drop is a fifth of its height), the pull drags the foot out as a shelf four times the film and the film ahead never thins (1.00 at 10 s). A trap for any check or look that heaps a drop; folds into 47g-17 when the pour lays both.

## Notes
- **47g-5**: stays open, narrowed again. The instability is in the layer (ripple 0.0059 → 0.0156 in 100 s on the GPU, 0.021 → 0.172 in 200 s on the strip; flat without oil), and line 4 of `layerpull` is the measure the 47g-2 note asked for. What it waits on: the reading at 512 on a Mac (`docs/plan/needs/47g-5-fingers-metal.md`), then 47g-18. Not a look: at the layer's viscosity floor it takes minutes of plate time to reach a tenth, on a drop a twentieth of a millimetre deep.
- **47g-11**: not needed for the reading at 512 if the step is shortened by the cell's square, as line 4 does (17 sub-steps at any grid). It is still needed for the app, whose step is not shortened.
- **47g-10**: `layerpull` is in no shard of `scripts/checks.json`, so nothing runs lines 3 and c3 but a hand; it cannot be registered while its four reds stand, so registering it (lines 3 and c3 in a lab shard, about 7 minutes) is part of closing 47g-10. Otherwise untouched; its four reds read as on main (dye off 4.56e-5 and 1.45e-5, the alcohol rim 0.121 → 0.158 → 0.154 → 0.193, the soap centre 0.991).
- **38w-3b**, **38w-3g**: the pour's streaks line is not helped by this. Its plate is 1 mm deep with no heap; this instability wants a drop twenty times thinner on a film five hundred times thinner.
