# 18a-13e-2: move handtilt/oillift old-frame pins and add turned-plate slosh check line
Need: check
Item: 18a-13e-2
Waits: check move owed (`scripts/handtilt.mjs:233` and `scripts/oillift.mjs:313`) and check line owed for phone tilt and Plate Rock slosh/rock direction at turntable 0°, 90°, and 180°
Added: 2026-12-18

`18a-13e-2` turns the phone's tilt, Evolve's resting tip, and Plate Rock (`swingX, swingY` and `x * PHONE_ROCK`) into each dish's fluid frame by `plateAngle` in `src/lib/handTilt.ts` (`tipPlate`), `src/lib/slosh.ts` (`rockAccel`), `src/sim/sloshStep.ts` (`stepPlateSlosh`), and `src/sim/fluidSimulation.ts` (`stepSlosh`), and drops the redundant pre-turn in `src/engine/pointer.ts`.
1. `scripts/handtilt.mjs:214-235`: `before` did not rotate `ext` or `swingX, swingY` by `angle = i / 40`, so line 233 (`at the default (and absent) each plate gets...`) now prints `FAIL` (`largest difference 4.7e+0`). Rotate `before` by `angle` (just like `downhill()`).
2. `scripts/oillift.mjs:313`: the regexes `/let x = h\[PHONE_X\] \+/` and `/p\.rockX = swingX \+ x \* PHONE_ROCK/` pin the old unturned lines in `src/lib/handTilt.ts` before `hx/hy` and `rx/ry` were rotated by `(c, s)`. Update the regexes to match the rotated `tipPlate`.
3. Add a check line verifying that with the turntable at 0°, 90°, and 180°, a phone tipped toward screen-right (and Plate Rock swung toward screen-right) yields a slosh acceleration and Plate Rock vector toward screen-right (0.0° in screen axes) in all three.
