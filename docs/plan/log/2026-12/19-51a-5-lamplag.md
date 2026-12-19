# 51a-5: projector lamp filament thermal lag

Ships: 51a-5

Walked each projector lamp's filament thermal state (`StageClocks.lamps`, effective variac voltage in `[0, VARIAC_MAX]`) in real time via `walkLamps` in `src/lib/projectorBank.ts` (called by `turnClocks` in `src/lib/stageClocks.ts`) and wired `lamps` through `FrameView` (`src/sim/frameTypes.ts`), `makePresent` (`src/engine/frame/present.ts`), `resetPlateClocks` (`src/engine/clocks.ts`), and `PlateView` (`src/gpu/plateUniforms.ts`) into `projectorGains`. Luminous flux `Φ = u^3.4` follows a first-order lag with `LAMP_RISE_SECONDS = 0.12` s and `LAMP_FALL_SECONDS = 0.10` s at rated temperature (and `LAMP_FALL_SECONDS / (T / T_rated)³` when cooling from overdrive above 3200 K, since radiative power scales as `T⁴`). Mapping flux back to effective variac voltage lets `lampColour` cool a yanked lamp down the Planck blackbody curve through amber to dark while keeping any settled fader bit-identical to `projectorGains` without `lamps`.

Measured at 60 Hz (`scratch/lamplag-measure.mjs`):
- `100% -> 0` fall to 10% light: `0.2333 s` (14 frames; main `0.0167 s`, instant)
- `0 -> 100%` rise to 90% light: `0.2833 s` (17 frames; main `0.0167 s`, instant)
- `100 -> 160 V` rise to 90% of step: `0.2833 s` (`0.2333 s` to 90% of 160 V flux; main `0.0167 s`, instant)
- `160 -> 100 V` fall to 10% of step: `0.2000 s` (faster cooling from hot overdrive)
- Rest max diff across `[0, 0.4, 0.6, 1, 4/3]`: `0`

## Found

## Notes
- **51a-5**: named shortcut — below rated voltage (`u <= 1`), `walkLamps` holds `LAMP_FALL_SECONDS = 0.10` s constant instead of solving the nonlinear `dT/dt` radiative ODE down to room temperature (where `Φ ∝ T^8.1` makes a linear temperature filter's 90% light rise and fall span ~4.2τ vs ~0.32τ).
