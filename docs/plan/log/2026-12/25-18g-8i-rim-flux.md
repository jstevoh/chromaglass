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
  none. The sealed bottle's rim stays shut by `lipShare`'s own line (below).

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
and `hsGradient` writes the pull to a new fifth one. That is four more bytes a cell.

Software WebGPU, 128² edge lens:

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

Check changes: `rimflux` adds up what the solve drives from the oil's open share `s_o` the solve used, where
it took all of `c`. With `s_o = c` and `b = 0` the two sums are the same. The 10% bar did not move. A new line halves the
time step over the same time and holds the oil lost to 5% (it read −0.904%). 4/4 in software WebGPU;
the Metal readings are below. The owner approved the changed sum on 2027-01-02. Each fault put back alone turns it red
(both are in `scripts/mutants.json`): the oil's share back at `c` reads 0.866 (3/4), the trough's water not
counted reads 0.359 and −6.778% at half the step (2/4).

`rimhold`'s lenses over their first 120 steps, `main` (4b9a22544) against this branch, oil kept in the
dish (software WebGPU; its full six seconds are 3240 steps a lens, too slow there, so that is the Mac reading below, as are its pours):

| lens | main | branch |
| --- | --- | --- |
| light glass, at the edge | 100.00% | 100.00% |
| light glass, on the diagonal | 100.00% | 100.00% |
| standard glass, in the middle | 100.00% | 100.00% |
| standard glass, at the edge | 64.01% | 72.84% |
| standard glass, on the diagonal | 81.46% | 92.09% |
| light glass, a hundredth of the tension | 82.76% | 85.78% |

So what the rim held it still holds, and oil the glass squeezes out now leaves more slowly than on `main`.

**On Metal, 2027-01-02, each once on one Mac** (the branch at 6a7ed9f7f, whose shaders are 40ed274e9's; main at 4b9a22544):

- `rimflux` 4/4: carried 53.626 of 53.703 (0.999), the half step -0.898%, oil kept to 0.000%.
- `rimhold` 8/8: the light glass keeps 99.9% at the edge and 100.0% on the diagonal, the middle 100.0%, the weak tension
  75.0%; the standard glass is left with 2.4% at the edge and 0.4% on the diagonal; pours 4.35 and 1.36.
- `sealed` 6/6, every digit as on main. `wgsl` 436 shaders, none refused.
- `lavaround` crashed on both until #2814. With that, main (dfe6fe07c) passes 10 of 10 and 40ed274e9 passed 9.

**The lamp's seal had a check that could not fail.** The line `lavaround` lost here opens the lamp's lip on purpose, to see
that its meter reads a leak: main's disc lost 13.02%, this branch's 0.00%. It opens the lip by taking out `lipShare`'s one
line for a sealed dish, and `rimOilFlux` had a second such line above it, so nothing opened. The sealed rim now goes to
`lipShare` like any face with no oil drive of its own. Software WebGPU, 128² with wax laid against the glass, 4 s:

| | lip opened on purpose, oil lost | as shipped, oil at the end |
| --- | --- | --- |
| before this PR (dc23e16f1) | 0.732% | 3232.956 |
| 40ed274e9 | 0.000% | 3232.956 |
| now | 0.731% | 3232.956 |

As shipped the three plates hold the same oil in every cell to a millionth at every reading, so a sealed lamp plays as it did.

**Tried and failed:**
- `rimhold` whole, or one of its lenses whole, in software WebGPU: no reading after 28 minutes.
- Halving `dt` alone runs twice the steps of the same size: `magnetSeconds` has to halve with it.

## Notes
- **18g-8h**: `scripts/lavaround.mjs`'s `GUARD` swap was already fixed on `main` (lines 167–170 match each live guard by its following line).
- **18g-8i**: a look with no oil at its rim keeps the old shares exactly (`s_o = 0`, `b = 0`), so only looks whose oil reaches the rim can change.
