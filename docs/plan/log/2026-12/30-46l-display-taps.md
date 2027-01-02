# 46l: skip unused milk, dome curvature, and projector scene texture taps

Ships: 46l

Removes the three unused display-shader texture fetch sites identified in §46l without changing any rendered pixel:
- `src/gpu/wgsl/plate/layer0.ts` & `src/gpu/wgsl/plate/layer1.ts`: guard `milkTransmission` (9 texture taps per layer = 18 taps per pixel on a two-layer plate) inside `U.lampGround > 0.001`, since `onMilkyGround` and layer 1's dark-ground path never read `t0`/`t1` when the lamp ground is off; `displayLean.ts` also folds `U.lampGround > 0.001` to `false` on dark-ground looks.
- `src/gpu/wgsl/plate/phaseChem.ts`: compute the ferrofluid standing-dome curvature `lapView` directly from the four neighbor samples (`pE`, `pW`, `pN`, `pS`) already loaded for `heightGrad` instead of calling `viewAt(...)` four more times.
- `src/gpu/wgsl/output.ts`: move `textureSampleLevel(scene, ...)` into the `else` branch so mapped surfaces drawing `frontOnly`, `backOnly`, or `filmOnly` skip the overwritten `scene` sample.

## Found
- **53-13-4d** (S, open): `useBlackout` (`src/app/useBlackout.ts:31-43`) calls `setBlackoutGain(next)` inside a 16 ms (60 Hz) `showInterval` for the 1.1 s blackout fade, triggering ~68 full React `App` re-renders per blackout toggle. Routing `blackoutGain` through `SettingRide` (`src/lib/ride.ts`) removes those renders just like `53-13-4b`/`53-13-4c`, once `scripts/rowfade.mjs:608-615`'s source regex is updated by Claude Code (`docs/plan/needs/53-13-4d-blackout-ride-check.md`).

## Notes
- **46l**: Verified bit-for-bit preservation via WGSL compilation (`npm run wgsl`) and display/projector checks.
