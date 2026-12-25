# 18g-8i: counter-current two-phase carry across the open rim

Ships: 18g-8i

On an open rim face since 18g-8e, oil leaves at G·c·(p′ − e_o) while water enters
at G·(1 − c)·p′ (plus c and 1 − c of the face's star flux). The oil carry
(`mixVolumed` in `src/gpu/wgsl/fluid.ts`) multiplied only the face's net
velocity `vOut` by a cell-summed, clamped oil-drive ratio `Ω` (`mob[3·nn + k]`),
which clipped whenever `|oilOut| > |outAll|`, mixed a corner cell's two rim
faces, and turned counter-current faces with `vOut <= 0` into inward oil flux.

Added `rimOilFlux` in `mixVolumed` (`src/gpu/wgsl/fluid.ts`) to carry each open
rim face's exact oil flux directly from `mob` (`m`, `b`, `J = c·e_o`) and
`carryFaces` (`vOut`):

- `vOil = c·vOut + (1 − c)·vJ`, with `vJ = −n·G·J / hf1`, which equals
  `c·(star_out + n·G·(p′ − e_o)) / hf1` algebraically and sums with the water
  sub-face `(1 − c)·vOut − (1 − c)·vJ` to `vOut` exactly, matching the solve
  and the trough bead's `wFlux`.
- Computed per face so corner cells never mix two rim faces and faces with zero
  or inward net flow still send oil out.
- Outward oil is held to `0.95 / nRim` of `c_d·h0_d` per substep; inward oil
  (possible only when last step's valve stayed open as `p′` fell below `e_o`)
  is held to `min(c_d, c_t)` of the inward net flux and `0.45·c_t·h0_t` (reading
  only `src` and `mixGap`'s read-only `h0` plane to avoid racing trough writes
  to `mixGap`'s bead planes).
- Interior faces, shut oil valves (`b > 0`), and the sealed bottle
  (`A.a.x > 0.5`) return immediately with zero extra reads.

Added `scripts/rimflux.mjs` (`npm run rimflux`, `scripts/checks.json` shard
`fifth`) measuring the 128² edge lens over 108 steps.

Measured before the fix on `main` (`49d68e22a`, Metal, Air):
- `npm run rimflux` (main): `FAIL` — `carried 64.272 against driven 210.417 (ratio 0.305; G·c·(p′ − e_o) alone 197.138, net outward 90.752, trough gain 64.272); dish oil 180.613 → 116.341; 3167 open face-steps (3161 counter-current); peak face C oil 0.5705 net 0.4938`; `total oil 185.409 → 185.409 (0.000%), dish Σh 12828.0 → 12828.0 (0.000%)`.
- `npm run rimhold` (main): `8/8 checks passed` (`edge` `0.9%`, `diagonal` `79.7%`, `light` `99.7%`, `lightDiagonal` `100.0%`, `lightWeak` `47.9%`, `middle` `100.0%`, pours weak `10.15` / full `0.94`).

After-fix GPU verification (`npm run rimflux`, `npm run rimhold`, `npm run sealed`, `npm run lavaround`, `npm run wgsl`) could not finish in this run because `maclock` was held for 42+ min by another session (`Move plate surface sharing off global ids`, queue `#9 of 9`); recorded in `docs/plan/needs/18g-8i-mac.md`. `npm run lint`, `npm run sizes`, and Node WGSL composition of `mixAdvectSub` and `mixAdvectSubAir` passed.

## Notes
- **18g-8h**: `scripts/lavaround.mjs`'s `GUARD` swap was already fixed on `main` (lines 167–170 match each live guard by its following line).
- **18g-8i**: per-face `vJ` from `mob[2·nn + kd]` avoids the clamping and corner-cell mixing of the cell-summed ratio `Ω` (`mob[3·nn + k]`). `Ω` remains written by `hsGradient` for the unprimed / short-buffer `lipShare` fallback.
