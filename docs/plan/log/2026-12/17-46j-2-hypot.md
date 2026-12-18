# 46j-2: replace Math.hypot in frame, step, and cell code with hypot / hypot3

Ships: 46j-2

Swapped per-frame, per-step, and per-cell `Math.hypot` calls for `hypot(x, y)` and a new three-argument `hypot3(x, y, z)` in `src/lib/hypot.ts` (`src/lib/README.md` updated for the new export), avoiding V8's per-call heap array allocation (~80 B for 2 args, ~88 B for 3 args).

Swapped across the item's territory:
- `src/lib/oilLay.ts` (14 → 5): swapped the 9 per-cell calls in `clockGlassCell`, `discCell`, `lavaLampCell`, `layDiscs`, and `foamCell`.
- `src/lib/beads.ts` (10 lines, 11 calls → 0): swapped all per-step calls in `BeadField.step` and per-frame calls in `rasterDrops`.
- `src/sim/fluidSimulation.ts` (8 → 0): swapped all calls in `thinPatch`, `depositBubbleRims`, `fillPoppedHoles`, `fingerDrag`, `blowDirected`, and `blowWind`.
- `src/lib/bubbleDye.ts` (6 → 0): swapped all per-cell calls in `depositRim` and `fillHole`.
- `src/lib/vortexFilaments.ts` (5 → 2): swapped `ringLength` and `relay` to `hypot3`, and `ringRadius` to `hypot`.
- `src/lib/macroCamera.ts` (5 → 0): swapped all per-frame and per-cell calls in `auto`, `aimed`, `lockNear`, `recenter`, and `acquire`.
- `src/engine/coverPinch.ts` (5 → 0): swapped all touch-move gesture calls in `pinchSpan`, `applyZoomPinch`, `updateTouch`, and `onTouchMove`.
- `src/lib/tipPad.ts` (3 → 0): swapped pointer/key tilt calls in `padTilt`, `onPad`, and `keysTilt`.
- `src/lib/pressRing.ts` (3 → 0): swapped all per-cell calls in `landsOnPlate` and `pressCells`.
- `src/gpu/fluid.ts` (3 → 0): swapped per-step calls in `writeSim` and `step` (including the 4-arg check via nested `hypot(hypot(...), hypot(...))`).

Set-up calls left as `Math.hypot`:
- `src/lib/oilLay.ts` (5): `splodascopeDiscs` (line 150) and `classicDiscs` (lines 439, 474, 479, 500) pack discs once on look seed / settings change rather than per frame, per step, or per cell.
- `src/lib/vortexFilaments.ts` (2): `seedRingDye` (lines 342, 347) seeds grains once when a ring collision fires rather than every step or frame.

Left out (other briefs working in them): `src/gpu/fluid/phase.ts`, `src/lib/slosh.ts`, `src/lib/lens.ts` (with `46j-3`), and `src/lib/bubbles.ts` and `src/lib/squish.ts` (done in `46j`).

Measured 10,000 warm calls under `node --expose-gc` (before → after):
- `foamCell`: 224.9 → 88.3 B/call (0 collections)
- `depositRim`: 31320.8 → 216.4 B/call (0 collections)
- `ringLength`: 5776.6 → -6.2 B/call (0 collections)

## Found
- **46j-2a** (S, open): Check line owed — add a lint rule refusing `Math.hypot` under `src/` outside set-up code (`docs/plan/needs/46j-2-lint.md`).
