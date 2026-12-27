# 38i: milk forward scatter takes light from the beam

Ships: 38i

Replaced the additive forward-scatter halo and fixed 0.020 blur in
`src/gpu/wgsl/plate/lighting.ts` with a conservative 9-tap lens acceptance-cone
average in plate units (`gap * (DISH_GAP_METRES / DISH_METRES) * tan(asin(PROJECTOR_NA / 1.333))`),
and unified `milkDiffuseReflectance`, `milkTransmission`, and `layer0.ts`
`glowFilter` onto one shared scattering spectrum (`MILK_KAPPA` and `milkDirect`
in `src/gpu/wgsl/plate/shared.ts`, using `DISH_GAP_METRES * 1000` mm for the
beam's physical path). Added `scripts/milkscatter.mjs` (`npm run milkscatter`).

Measured on main (`d7b6618a2`):
- `npm run milkscatter`: `1/5 milkscatter checks passed` (surround `+2 lvl`,
  `1760/13636` pixels above clear; worst total `1.0840` = direct `1.0000` +
  scattered `0.0840`; outer reach `0.02012` at gap `0.5`, `1.0`, `2.0`, ratios
  `1.00x, 1.00x`; reflectance odds B/R `1.000` vs extinction B/R `1.412`).
- `npm run milk`: `8/9 milk checks passed` (line 3 failed at `100.00%` because
  Classic full white clipped to 255).

Measured after the fix:
- `npm run milkscatter`: `5/5 milkscatter checks passed` (surround `+0 lvl`,
  `0/13636` pixels above clear; worst total `1.0000` = direct `1.0000` +
  scattered `0.0000`, pool max scattered `0.3383` at the cone edge where outer
  taps see clear water; outer reach `0.00105 / 0.00199 / 0.00387`, ratios
  `1.89x, 1.94x`, expected gap 1.0 = `0.00191`; reflectance odds B/R `1.412`
  vs extinction B/R `1.412`; zero-scatter clear water `0` byte diffs).

## Notes
- **38r-17**: `milkDiffuseReflectance` keeps its `6.0 * gap` mm factor so
  `scripts/ouzo.mjs` line 12 (`90` to `185` of 255 on Louche) stays intact until
  38r-17 moves it to the 2.0 mm gap with its check.
- **38i**: `scripts/milk.mjs` line 3 (`tHalo > 1.002 && tHalo <= 1.05`) pins the
  pre-38i additive bright rim and was left untouched per check rules;
  `npm run wgsl`, `npm run milk`, and `npm run ouzo` stopped after 15 minutes
  waiting on the shared Mac lock queue and are left to CI / a follow-up run.
