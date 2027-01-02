# 18g-8i: counter-current two-phase carry across the open rim

Ships: 18g-8i

On an open rim face since 18g-8e, oil leaves at G·c·(p′ − e_o) while water enters
at G·(1 − c)·p′ (plus c and 1 − c of the face's star flux). The oil carry
(`mixVolumed` in `src/gpu/wgsl/fluid.ts`) multiplied only the face's net
velocity `vOut` by a cell-summed, clamped oil-drive ratio `Ω` (`mob[3·nn + k]`),
which clipped whenever `|oilOut| > |outAll|`, mixed a corner cell's two rim
faces, and turned counter-current faces with `vOut <= 0` into inward oil flux.

Added `rimOilFlux` in `mixVolumed` (`src/gpu/wgsl/fluid.ts`) to carry each open
rim face's exact oil flux directly from `mob` (`m`, `b`, `J = s_o·e_o`, `s_o`) and
`carryFaces` (`vOut`):

- `vOil = s_o/(1 − b)·(vOut − vJ) + vJ`, with `vJ = −n·G·J / hf1`, `s_o` the oil's open share of the
  face and `b` what is shut (both written by `hsPrep`, below). It sums with the water sub-face to
  `vOut` exactly, matching the solve and the trough bead's `wFlux`.
- Computed per face so corner cells never mix two rim faces and faces with zero
  or inward net flow still send oil out.
- Outward oil is held to `0.95 / nRim` of `c_d·h0_d` per substep; inward oil
  (possible only when last step's valve stayed open as `p′` fell below `e_o`)
  is held to `min(c_d, c_t)` of the inward net flux and `0.45·c_t·h0_t` (reading
  only `src` and `mixGap`'s read-only `h0` plane to avoid racing trough writes
  to `mixGap`'s bead planes).
- Interior faces return immediately with zero extra reads, and a shut oil valve (`s_o = 0`) passes
  only what the outward flow sweeps with it, and none on a face with a shut part. The sealed bottle's rim stays shut by `lipShare`'s own line (below).

Added `scripts/rimflux.mjs` (`npm run rimflux`, `scripts/checks.json` shard
`fifth`) measuring the 128² edge lens over 108 steps.

Measured before the fix on `main` (`49d68e22a`, Metal, Air):
- `npm run rimflux` (main): `FAIL` — `carried 64.272 against driven 210.417 (ratio 0.305; G·c·(p′ − e_o) alone 197.138, net outward 90.752, trough gain 64.272); dish oil 180.613 → 116.341; 3167 open face-steps (3161 counter-current); peak face C oil 0.5705 net 0.4938`; `total oil 185.409 → 185.409 (0.000%), dish Σh 12828.0 → 12828.0 (0.000%)`.
- `npm run rimhold` (main): `8/8 checks passed` (`edge` `0.9%`, `diagonal` `79.7%`, `light` `99.7%`, `lightDiagonal` `100.0%`, `lightWeak` `47.9%`, `middle` `100.0%`, pours weak `10.15` / full `0.94`).

**The solve asked for liquid nobody had (2027-01-02).**

With the carry above alone the check still failed: carried 44.558 of 119.400 driven (ratio 0.373,
108 steps, software WebGPU). The carry was right and the solve was not. `hsPrep` opened each
liquid's share of the rim face as if the shares of the cells beside it held all step:

- The water drawn back in came at `1 − c` of the face however little water the trough had. Beside a
  trough cell 0.96 oil most of it was not there to draw. Its share is now also what is water of the
  trough's cell (the wetter of two at a corner). Ratio 0.373 → 0.869.
- The oil left at `c` of the face though the cell empties as it goes: a rim cell of 0.046 was asked
  for 0.055 in one step. Water follows the oil in, so dc/dt = −C·c and the share through the step
  is `c·(1 − e^−C)/C`, C the cells of oil the face pulled last step. Ratio 0.869 → 0.999.

`hsPrep` writes the oil's share to the mobility buffer's fourth plane (in place of `Ω`, now gone)
and `hsGradient` writes the pull to a new fifth one.

Software WebGPU, 128² edge lens, at this point (the share changed once more, in the next section):

| run | carried / driven | ratio |
| --- | --- | --- |
| carry alone, 108 steps | 44.558 / 119.400 | 0.373 |
| and the trough's water, 108 | 58.356 / 67.120 | 0.869 |
| and the cell's oil, 108 | 53.623 / 53.699 | 0.999 |
| 216 steps | 81.012 / 81.088 | 0.999 |
| 432 steps | 125.325 / 125.402 | 0.999 |
| same time, 54 whole steps | 39.201 / 39.278 | 0.998 |
| same time, 108 halves | 39.559 / 39.559 | 1.000 |
| same time, 216 quarters | 39.917 / 39.917 | 1.000 |

**A fast press packed the oil in at the rim (2027-01-02).**

`oilkept` kicks the glass down on a dish of oil, and with the share above its fullest column went to 6.62 times
full in 18 steps (main 1.125). On that plate about ten cells' worth of liquid crosses a rim face in one step. The share
counted only the oil the cell held when the step began, so the face was nearly all shut (`b` 0.98) while the oil behind
kept arriving. The oil that flows in behind goes out too, in the same step: dc/dt = F·c_in − C·c, so the share through
the step is

    s_o = w + (c − w)·(1 − e^−C)/C,   w = (F/C)·c_in

with F the cells of liquid the cell's inner faces brought last step and c_in the oil in what they brought. F = 0 gives
the share above, and a rim with no oil at it or behind it keeps its old shares exactly. `hsGradient` writes F to a sixth
plane, so the buffer is eight bytes a cell more than on main. The carry had two matching faults: its two fall-back bounds
held a face's outflow to a share of 1 where a packed cell holds more (main's own 1.12 is this; 19ak-113 finds the same),
and a face whose cell was full could not pass the whole flow. Software WebGPU:

| | `oilkept`, fullest column (at most 1.05) | `rimflux`, carried / driven |
| --- | --- | --- |
| main | 1.1217, red | 0.305 (Metal) |
| the share above | 6.35, red | 53.623 / 53.699, 0.999 |
| now | 1.0253, 5 of 5 | 55.774 / 57.285, 0.974 |
| now, at half the step | | 54.061 / 54.061, 1.000 |
| now, with the oil behind not counted | 2.0342, red | |

The 2.6% left at the whole step is oil the solve has coming in and going out within one step, more than the cell holds
to give; at half the step it is gone. The half-step line reads 1.643% (at most 5%).

Check changes: `rimflux` adds up what the solve drives from the oil's open share `s_o` the solve used, where
it took all of `c`. With `s_o = c` and `b = 0` the two sums are the same. The 10% bar did not move. A new line halves the
time step over the same time and holds the oil lost to 5% (it reads 1.643%). 4/4 in software WebGPU;
the Metal readings are below. The owner approved the changed sum on 2027-01-02. Each fault put back alone turns a
check red (all three are in `scripts/mutants.json`): the oil's share back at `c` reads 0.866 (3/4), the trough's water not
counted reads 0.363 and −6.549% at half the step (2/4), and the oil behind not counted turns `oilkept` red (2.0342).

`rimhold`'s lenses over their first 120 steps, `main` (4b9a22544) against this branch, oil kept in the
dish (software WebGPU; its full six seconds are 3240 steps a lens, too slow there, so that is the Mac reading below, as are its pours):

| lens | main | branch |
| --- | --- | --- |
| light glass, at the edge | 100.00% | 100.00% |
| light glass, on the diagonal | 100.00% | 100.00% |
| standard glass, in the middle | 100.00% | 100.00% |
| standard glass, at the edge | 64.01% | 71.48% |
| standard glass, on the diagonal | 81.46% | 91.32% |
| light glass, a hundredth of the tension | 82.76% | 85.71% |

So what the rim held it still holds, and oil the glass squeezes out now leaves more slowly than on `main`.

**On Metal, 2027-01-02, each once on one Mac, at 3a91bf015** (main at be3d88bbe):

- `rimflux` 4/4: carried 55.777 of 57.286 (0.974), the half step 1.648%, oil kept to 0.000%.
- `oilkept` 5/5, the fullest column 1.0253. Main is red on that line, 1.1218.
- `rimhold` 8/8: the light glass keeps 99.9% at the edge and 100.0% on the diagonal, the middle 100.0%, the weak tension
  75.0%; the standard glass is left with 2.3% at the edge and 0.5% on the diagonal; pours 4.95 and 1.18.
- `sealed` 6/6. `lavaround` 10/10: the lip opened on purpose loses 11.43%, wax free at 17 of 41 readings (more on that
  below). `wgsl` 440 shaders, none refused.

The share before the fast press was counted (40ed274e9) read `rimflux` 0.999, pours 4.35 and 1.36, and the rest within a
tenth of a point of these. `lavaround` crashed on main too until #2814.

**With 19ak-113 merged in** (#2831, 87615a0f, the same bound found on `main`). Main's bound lets liquid past full cross at
its own share both ways, where this branch had it only on the way out. `rimOilFlux` now holds it both ways in all three
of its branches. Software WebGPU: `oilkept` 6/6, line 2 at 1.0253 and the new line 6 (the glass pressed and let up) at
1.0332, both under 1.05; `rimflux` 4/4 unchanged at 0.974 and 1.643%; 442 shaders, none refused.

**The lamp's seal had a check that could not fail.** The line `lavaround` lost here opens the lamp's lip on purpose, to see
that its meter reads a leak: main's disc lost 13.02%, this branch's 0.00%. It opens the lip by taking out `lipShare`'s one
line for a sealed dish, and `rimOilFlux` had a second such line above it, so nothing opened. The sealed rim now goes to
`lipShare` like any face with no oil drive of its own. Software WebGPU, 128² with wax laid against the glass, 4 s:

| | lip opened on purpose, oil lost | as shipped, oil at the end |
| --- | --- | --- |
| before this PR (dc23e16f1) | 0.732% | 3232.956 |
| 40ed274e9 | 0.000% | 3232.956 |
| now | 0.731% | 3232.956 |

As shipped the three plates hold the same oil in every cell to a millionth at every reading in software WebGPU. On Metal they part in the last bit within the first second (no cell differs between
two runs of one build; main against ed6f2bc36 differs by 5e-4 at 1 s) and a lamp's blobs then drift apart, as they do from any
nudge that small. The wax's free readings of 41, with the wax laid 0, ±1e-6, 2e-6 and 4e-6 over: main 30, 19, 18, 16, 14
(mean 19.4), ed6f2bc36 17, 25, 24, 20, 18 (mean 20.8). So the 17 against 30 first read there is not a change in the lamp.

**Tried and failed:**
- Letting the face's share fall as the cell empties inside each carry substep (the exponential in the carry, not in `hsPrep`):
  the packing went (1.039) but `rimflux` read 0.844, because the solve had already driven the face at the whole-step share.
- Writing a sealed rim's shut share as exactly 0 or 1 to bring the lamp back bit for bit on Metal: not one cell changed.
- `rimhold` whole, or one of its lenses whole, in software WebGPU: no reading after 28 minutes.
- Halving `dt` alone runs twice the steps of the same size: `magnetSeconds` has to halve with it.

## Notes
- **18g-8h**: `scripts/lavaround.mjs`'s `GUARD` swap was already fixed on `main` (lines 167–170 match each live guard by its following line).
- **18g-8i**: a look with no oil at its rim keeps the old shares exactly (`s_o = 0`, `b = 0`), so only looks whose oil reaches the rim can change.
