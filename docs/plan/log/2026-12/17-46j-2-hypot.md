# 46j-2: replace Math.hypot in frame, step, and cell code with hypot

Ships: 46j-2

Swapped per-frame, per-step, and per-cell `Math.hypot` calls for `hypot(x, y)` from `src/lib/hypot.ts`, avoiding V8's per-call heap array allocation (~80 B per call).

Swapped across the item's territory:
- `src/lib/oilLay.ts` (14 → 5): swapped the 9 per-cell calls in `clockGlassCell`, `discCell`, `lavaLampCell`, `layDiscs`, and `foamCell`.
- `src/lib/beads.ts` (11 → 1): swapped 10 per-step / per-frame calls in `BeadField.step` (`dropsMode`, `sx`/`sy`, `inner`, `tiny`, rim check) and `rasterDrops`. Left the pair-force distance at line 672 (`d = Math.hypot(dx, dy)`) because `Math.sqrt(dx * dx + dy * dy)` shifts float64 by 1 ULP over 1,200 steps and moves the bit-exact `RINGS_FINGERPRINT` in `scripts/drops.mjs` (`64fc541f:341` → `0b4779a9:341`, while all other 35 checks pass).
- `src/sim/fluidSimulation.ts` (8 → 0): swapped all calls in `thinPatch`, `depositBubbleRims`, `fillPoppedHoles`, `fingerDrag`, `blowDirected`, and `blowWind`.
- `src/lib/bubbleDye.ts` (6 → 0): swapped all per-cell calls in `depositRim` and `fillHole`.
- `src/lib/macroCamera.ts` (5 → 0): swapped all per-frame and per-cell calls in `auto`, `aimed`, `lockNear`, `recenter`, and `acquire`.
- `src/engine/coverPinch.ts` (5 → 0): swapped all touch-move gesture calls in `pinchSpan`, `applyZoomPinch`, `updateTouch`, and `onTouchMove`.
- `src/lib/tipPad.ts` (3 → 0): swapped pointer/key tilt calls in `padTilt`, `onPad`, and `keysTilt`.
- `src/lib/pressRing.ts` (3 → 0): swapped all per-cell calls in `landsOnPlate` and `pressCells`.
- `src/gpu/fluid.ts` (3 → 0): swapped per-step calls in `writeSim` and `step` (including the 4-arg check via nested `hypot(hypot(...), hypot(...))`).

Left as `Math.hypot`:
- `src/lib/oilLay.ts` (5): `splodascopeDiscs` (line 150) and `classicDiscs` (lines 439, 474, 479, 500) pack discs once on look seed / settings change rather than per frame, per step, or per cell.
- `src/lib/beads.ts` (1): pair-force distance at line 672 (split to `46j-2b`).
- `src/lib/vortexFilaments.ts` (5): `ringLength`, `relay`, `ringRadius`, and setup `seedRingDye` (split to `46j-2c`, because 1-ULP rounding in `ringLength` alters the unstable thin-core `a = R/22.5` trajectory in `npm run vortexrings` check `(b)` on Linux CI: `-11.3%` at 120 points, `-12.3%` at 220 points vs `-17.5%` / `-7.8%` with `Math.hypot`).
- Other briefs' files: `src/gpu/fluid/phase.ts`, `src/lib/slosh.ts`, `src/lib/lens.ts` (with `46j-3`), and `src/lib/bubbles.ts` / `src/lib/squish.ts` (done in `46j`).

## Found
- **46j-2a** (S, open): Check line owed — add a lint rule refusing `Math.hypot` under `src/` outside set-up code (`docs/plan/needs/46j-2-lint.md`).
- **46j-2b** (S, open): Swap the pair-force `Math.hypot(dx, dy)` in `src/lib/beads.ts` (`BeadField.step`) to `hypot` and re-pin `RINGS_FINGERPRINT` in `scripts/drops.mjs` (`64fc541f:341` → `0b4779a9:341`; `docs/plan/needs/46j-2b-drops-fingerprint.md`).
- **46j-2c** (S, open): Swap `src/lib/vortexFilaments.ts` (`ringLength`, `relay`, `ringRadius`) to `hypot` / `hypot3` once `56-1b-2` (curved-segment kernel) removes the thin-core `a = R/22.5` instability in `npm run vortexrings` `(b)`.
