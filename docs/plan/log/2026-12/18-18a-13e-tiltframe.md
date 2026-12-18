# 18a-13e-2: turn phone tilt and Plate Rock into the dish's fluid frame

Ships: 18a-13e-2

Turned the phone's tilt, Evolve's resting tip, and Plate Rock's swing into each layer's fluid frame by `plateAngle`, matching `downhill()` and the Tilt knobs (`src/lib/handTilt.ts`, `src/lib/slosh.ts`, `src/sim/sloshStep.ts`, `src/sim/fluidSimulation.ts`, `src/engine/pointer.ts`). Previously `tipPlate` turned only the Tilt knobs (`h[0], h[2]`) by `plateAngle` while leaving `h[PHONE_X]`, `h[REST_X]`, `swingX` (`p.tiltX`, `p.rockX = swingX + x * 1.1`, `p.extTiltX`) in screen axes, and `stepPlateSlosh` handed `swingX, swingY` to `rockAccel` unturned. Because `tipPlate` now turns `externalTiltRef` every step, the 5-finger grab in `src/engine/pointer.ts` no longer pre-turns `(sx, sy)` by `view.turn(view.layer())`.

Measured with `scratch/18a-13e-tiltframe.mjs` (`tipPlate` + `FluidSimulation.step` -> `stepPlateSlosh` -> `setSlosh` and `rockX, rockY`):
- On `origin/main` with phone tipped toward screen-right `(1, 0)`: turntable `0°` -> slosh screen angle `0.0°` (`0.4905, 0.0000`), rock `0.0°` (`0.2650, 0.0000`); `90°` -> slosh `90.0°` (`0.0000, 0.4905`), rock `90.0°` (`0.0000, 0.2650`); `180°` -> slosh `180.0°` (`-0.4905, 0.0000`), rock `180.0°` (`-0.2650, 0.0000`). Plate Rock `swing = (1, 0), sway = 1` was off by the same turntable angle (`0.0°`, `90.0°`, `180.0°`).
- On branch: phone tipped toward screen-right `(1, 0)` gives slosh screen `(0.4905, 0.0000)` (`0.0°`) and rock screen `(0.2650, 0.0000)` (`0.0°`) at all three angles (`0°`, `90°`, `180°`), matching `Gravity` (`plateUpright = 1, tiltDirection = 90`). Plate Rock `swing = (1, 0), sway = 1` likewise gives slosh screen `(0.4905, 0.0000)` (`0.0°`) and rock screen `(0.2400, 0.0000)` (`0.0°`) at all three angles.

## Found
- **18a-13e-2** (S, open): the second half of `18a-13e` — turning the phone's tilt, Evolve's resting tip, and Plate Rock (`swingX, swingY` and `x * 1.1`) into the dish's fluid frame by `plateAngle`, alongside `downhill()` and the Tilt knobs.

## Notes
- **18a-13e**: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
- **18a-13e-2**: `scripts/handtilt.mjs:233` (`at the default (and absent) each plate gets...`, `4.7e+0`) and `scripts/oillift.mjs:313` (`let x = h[PHONE_X] +`, `p.rockX = swingX + x * PHONE_ROCK`) still pin the old unturned behavior and need Claude's check moves (`docs/plan/needs/18a-13e-tiltframe-check.md`), alongside a new check line for the 0°/90°/180° turntable screen-right slosh and rock angles.
