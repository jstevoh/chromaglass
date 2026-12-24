# 18a-13o: substep the slosh dish past the dial's lean and lift the phone-tip clamp

Ships: 18a-13o

Past the phone's tip (`1` per axis, `√2` corner), `tipPlate` capped the slosh dish's held tilt (`extTiltX`/`extTiltY`) at `√2` and `sloshAccel` clamped each axis to `±1`, because `sloshSteps` kept its Courant limit only up to `SLOSH_LEAN` (1× the dial's lean).

- `src/lib/slosh.ts`: `sloshSteps(seconds, spin = 0, accel = 0)` now adds the steep-tilt flow speed (`SLOSH_LEAN_RUN * √(aR)`, `SLOSH_LEAN_RUN = 2.5`) and pile height (`2aR/g`) into the Courant bound `SLOSH_SPIN_COURANT` (0.7) whenever `|a| > SLOSH_G * SLOSH_LEAN`, combining cleanly with spin when both are present. Below or at `SLOSH_LEAN` it stays at `SLOSH_DT` (7 substeps at 60 Hz). Added `sloshAccelFast(was, accel, r, seconds)` (decay capped at `SLOSH_LEAN_FADE = 1`), matching `sloshSpinFast`, so a steep wave released mid-swing keeps extra substeps while it decays back to `SLOSH_LEAN`. Removed the `±1` clamp on `extX`/`extY` in `sloshAccel` (kept `fin()`).
- `src/gpu/slosh.ts`: mirrors `accelFast` and passes `this.accelFast` to `sloshSteps`, resetting on `level`, so the GPU and CPU reference step identically.
- `src/lib/handTilt.ts`: removed the `Math.SQRT2` clamp on `extTiltX`/`extTiltY` in `tipPlate`, so a steep hand slops the dish as far as it tips it (up to `KNOB_CORNER`).

Measured:
- `npm run slosh` `half-period 0.7 s, at 2 times the dial's lean`: Courant dropped from `0.91` to `0.58` (mass `3.0e-8`, 0 resets); all other checks identical and green.
- `npm run sloshgpu` (Apple Metal-3): 8/8 passed, GPU matches CPU reference to `2.3e-5` worst across all cases.
- `npm run spinslosh`: all passed, unchanged.
- `npm run restingdish`: all passed.
- Scratch verification (`slosh_18a13o_verify.mjs`): resonant rocking on water at 0.6 s half-period stayed under `0.7` (`1.82×`: `0.640`, `2.57×`: `0.577`, `3.57×`: `0.607`, `5.0×`: `0.566`, all 0 blowups); snap-release of `3.57×` mid-wave stayed at `0.608` (control without `accelFast` envelope reached `1.131`); combined `2.57×` tilt + `4.7 rad/s` spin stop stayed at `0.431`.
- `npm run handtilt`: 30/31 passed; the one failure is the existing pin of the old shortcut (`scripts/handtilt.mjs:205`, `slosh tilt length 2.5713` vs `Math.SQRT2`).

Carried by Claude Code from Antigravity's branch onto fresh main, with the two check moves its note said were owed. On the owner's answer (12-22, "Move the bar to the knobs' corner"), `scripts/handtilt.mjs` now asks that the slosh's held tilt reaches the knobs' whole corner, `KNOB_REACH·√2`, in the rock's direction, in place of the phone's `√2`. And `scripts/slosh.mjs`'s resonance line at twice the dial's lean now asks the same Courant limit as the lines inside it: it used to excuse that lean ("past the limit and not asked of it"), because the step could not keep it there; with the step cut past the lean it can, so the excuse is gone. That is a tightening.

Measured on the carry (cloud, SwiftShader for the GPU):
- `npm run handtilt`: all passed, `the slosh's tilt reaches the knobs' corner with the rock, in the same direction — slosh tilt length 2.5713 of 2.5713`.
- `npm run slosh`: all passed, `half-period 0.7 s, at 2 times the dial's lean: mass conserved, no dry cell, finite, inside the scheme's Courant limit — ... Courant 0.60 < 0.9` (main excused it at 0.91).
- `npm run spinslosh`, `npm run restingdish`: all passed.

## Found
- **18a-13o-2**: No check yet snaps a steep tilt back to level mid-wave (`sloshAccelFast`'s envelope; Antigravity's scratch run read Courant 0.61 with it and 1.13 without), or follows `tipPlate → sloshAccel` past the phone's `√2` into the dish's step. Both want a line in `scripts/slosh.mjs` beside the resonance loop.

## Notes
- **18a-13o**: Check move owed: `scripts/handtilt.mjs:205` pins `Math.SQRT2` for `Math.hypot(plate.extTiltX, plate.extTiltY)`; 18a-13o lifts that limit to `KNOB_REACH * Math.SQRT2` (`2.5713`). Check owed: no repo check yet exercises resonant rocking above `1×` `SLOSH_LEAN` under `SLOSH_SPIN_COURANT` (0.7), snap-release of a steep tilt with `sloshAccelFast`, or `tipPlate → sloshAccel` past the phone's `√2`.
- **18a-13o**: The handtilt bar and the slosh 2× Courant line moved in the carry (see above); what stays owed is 18a-13o-2.
