# 38r-16b: the rim's pinned meniscus in the pressure solve

Ships: 38r-16b

With air standing at the cover's rim (`wetDirty && rimIsAir`), `wetAdvect` refused liquid out past the cover's edge, but the thin-gap pressure solve left every rim face open to its white ground-edge roughness, asking for outward flow where roughness outweighed a gentle pull's suction and stacking the refused liquid in rim cells (`w` up to 1.62 on `main` at Thickness 0.6, hand −0.15 and −0.10, and 1.30 at hand −0.40).

Added a Signorini complementarity active-set pass to the pressure solve while air stands at the rim: `wetJump` grows to a third plane holding each liquid cell's 4-bit rim-pin mask (`+x, −x, +y, −y`), `wetDivSave` copies the open-rim RHS `this.div` into lazy `wetDiv`, and `FluidCover.thinSolveStep` wraps `thinSolve` with 10 monotone `wetPinUpdate` + 2-V-cycle passes that close every liquid-to-rim-air face (and `!hsIn` cardinal grid-edge face via `hsDirBit`/`hsRimDirPinned`) asking for `fluxOut > 0` and subtract its open-rim contribution from `baseDiv`. `hsEdge`, `hsOilEdge`, and `hsGradient` return `0.0` on pinned faces so the solve operator and the carry agree on no-flux. Also fixed the inverted sign of the `!hsIn` grid-edge boundary term in `hsGradient` and `wetAdvect` to match `hsDivergence`, while keeping `onRim` / `isRim` on the circular `OPEN_RIM` boundary (extending `onRim` to `q.x == 0 || …` seeded a mode-4 square in `airedge`: `corr` 0.59 / 0.69, `band share` 0.39 / 0.47).

With no air at the rim (`wetJumpZero`), every kernel stays on the unchanged path bit for bit (`onepass` thin and open pressure solves: `0` words differ; `encode`: `193` dispatches against at most `193`).

New harness `scripts/rimpin.mjs` (`npm run rimpin`):
- Before (`origin/main` `3893715ad`, 3 failed, 1 passed):
  - gentle pull (Thickness 0.6, hand −0.15, seed 1): `outFaces=3191`, `maxOutV=17.9386`, `maxRimW=1.6151` at `(64,186)` (step 10), `volErr=0.172%`
  - gentler pull (Thickness 0.6, hand −0.10, seed 3): `outFaces=3682`, `maxOutV=19.1517`, `maxRimW=1.6223` at `(175,148)` (step 13), `volErr=0.176%`
  - hard pull before ceiling (Thickness 0.6, hand −0.40, seed 1): `outFaces=818`, `maxOutV=7.6862`, `maxRimW=1.3019` at `(186,64)` (step 2), `volErr=0.040%`
- After (all 4 passed):
  - gentle pull (Thickness 0.6, hand −0.15, seed 1): `outFaces=0`, `maxOutV=0.0000`, `step1MaxW=1.0043` (70 cells >1.001), `maxLiqW=1.3040`, `maxAirW=1.4825`, `volErr=0.181%`
  - gentler pull (Thickness 0.6, hand −0.10, seed 3): `outFaces=0`, `maxOutV=0.0000`, `step1MaxW=1.0219` (1749 cells >1.001), `maxLiqW=1.4062`, `maxAirW=1.5697`, `volErr=0.210%`
  - hard pull before ceiling (Thickness 0.6, hand −0.40, seed 1): `outFaces=0`, `maxOutV=0.0000`, `step1MaxW=1.0054` (135 cells >1.001), `maxLiqW=1.0054`, `maxAirW=1.0294`, `volErr=0.043%`
  - critical force at the rim (`P_hold=62.35 Pa`): pinned at `49.05 Pa` and `59.05 Pa` (`bead=0.0000 mL`, `dh=0.000 µm`, `err=0.0000%`), releases at `69.05 Pa` (`bead=3.6219 mL`, `dh=-193.864 µm`, `err=0.0000%`).

`npm run airedge`: all 4 passed (`0.6` at `−0.4`: mode `27.9`/`30.6`, share `0.66`, corr `−0.05`; `0.6` at `−0.15`: mode `15.5`/`15.2`, share `0.86`, corr `−0.09`; `0.9` at `−0.4`: mode `28.6`/`30.1`, share `0.72`, corr `0.09`; hard/gentle `1.80`, `0.6`/`0.9` `0.97` against n_max's `1.02`).

## Found
- **38r-16f** (S, open): interior air cells directly inside the rim still overfill on steps 2–20 (`maxAirW=1.4825` at hand −0.15, `1.5697` at hand −0.10, e.g. `(9,54)` and `(184,132)`) even with `outFaces=0` on every rim face. Surface tension `σκ` at a 1–2 cell concave indentation drives liquid from interior liquid cells into those air cells treated as infinite `p=0` voids for the full 16 ms step (measured `east=8.88` into `(183,132)`), and `wetAdvect`'s `liquidReach` extrapolates that velocity across air–air faces into the dead-end pocket against the blocked rim before `wetRelax` clears it.

## Notes
- **38r-16b**: `scripts/rimpin.mjs` (`npm run rimpin`) is added without modifying `scripts/checks.json` or any existing check; `npm run onepass` matched bit for bit on all thin-gap and open-plate pressure solves (`0` words differ at 128², 256², and 130²), while `256²: the levelled surface height` differed by `1.61e-8` in untouched `surfaceHeight`; `npm run encode` matched `193` dispatches on the thin step (`<= 193`), with pre-existing `46v-2` lines (`3 functions made in step's source`, untouched `src/gpu/fluid.ts`) and owed `H2c-2`; `npm run lint` reported `linthypot` note `src/lib/lens.ts 6 → 0` (untouched).
