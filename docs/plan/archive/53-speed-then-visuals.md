# Archive: 53. Speed, then visuals: one order for the solver and the picture

The closed items of [`docs/plan/53-speed-then-visuals.md`](../53-speed-then-visuals.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage A. Fix the flow, and see where we are (days; set by the Air's queue)

- ~~**53-3f** The display's water colour at an oil edge, from its own word~~ **shipped
  2026-12-05** (found by 19ak-28b): Oil Bodies' display found the water's dye as the whole less
  the oil's, two 8-bit square-root codes, and in an edge cell where both are near 2.0 and the
  water's is 0.05 one rounding step (0.031) halved it, so an edge's colour jumped with a
  thousandth's change in the solver and with the step count (`dropcolour` 0.055 to 0.142 over 50
  to 120 steps at 128²; 0.002 or 0.101 at 256²). packOil packs the water's dye in a word of its own
  (OIL_PACK_WORDS 3, src/gpu/wgsl/pack.ts): `dropcolour` 4/4, 0.064 to 0.069 at 128², 0.066 at
  256². The pack is 12 bytes a cell where it was 8, on looks with Oil Bodies only.
- ~~**53-3g** Hold the oil's edge below 256²~~ **Shipped 2026-12-06.** The phase field's mobility has
  two bounds (Jacqmin 1999): small enough to ripen as the sharp limit does (53-3's M ∝ ε²), and large
  enough that the edge stays in equilibrium against the flow's strain, a rate in seconds the grid
  does not change. mixCHPlan holds the relaxation at least at 256²'s a second (MIX_CH_HOLD_GRID);
  256² and finer are 53-3's to the bit, so `oilpace` reads the same (6/6 on the Air). 128² on the Air,
  Lava Lamp: haze with the swelling out 52% → 19%, its lift 0.30 → 0.15 (bar 0.25); the lit lamp's
  haze 42–49% → 18–20%, its swings 0.19–0.65 → 0.13–0.73. Swept: holds of 160, 192 and 224 still
  haze (46%, 37%, 32% by a minute), 288 and up do not (15% or less).

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

- **53-12d-3 (shipped for the 4 non-check-blocked fusions — 81 → 76 asked, 79 → 74 ledger on Classic's opening; 282 → 277 WGSL shaders):** Fused `hsSmooth0` into `hsSmooth` (mode `A.a.x < 0.5`), `hsProlong0` into `hsProlong` (mode `A.a.x < 0.5`), `hsWarmDot`/`hsWarmFit`/`hsWarmScale` into `hsWarm` (`A.a.y` = 0/1/2), and `heatPack`/`heatUnpack` into `heatPack` (`A.a.y > 0.5`) after verifying `samelook` across all 6 looks (`ferro-paint` and `classic` 0.00% pixel delta at steps 5/20/60), `encode` (128 direct / 192 total dispatches/step unchanged), `foldzero` (38/38), `thingap` (16/16), `argnames` (9/9), `gridnull` (4/4), `ferrodye` (5/5), `heat` (14/15 matching main), and `onepass` (20/21 matching main, 0 words differ on thin solve).
- ~~**53-13-1** *(from `46j`; S)*: Eliminate per-step allocations in `PatchBay.fold` (`src/lib/sceneMap.ts`) and `stepPlateBeads` / `BeadField.step` (`src/sim/beadStep.ts`, `src/lib/beads.ts`).~~ **shipped** (#1278): `PatchBay.fold` replaces `Map`/`Set`/template-string/spread/iterator allocations with an ordered `BayCordState[]`, pre-allocated `LiveCord[]` and `Uint8Array` `touched`, reused `readingScratch`/`cordScratch`, `PER_LAYER_KEYS`, and dirty-key restoration on steady-state `base`/`plates` (`10,944.4 → 2,315.1 B/call`, `0 gc`, `PatchBay.fold` + `cordReading` bit-for-bit exact across 60 steps); `stepPlateBeads` and `BeadField.step` reuse module-level `liquidScratch`/`popScratch`/`paletteScratch` and `sampleBeadVelocity`/`sampleBeadDensity`, pass `velScratch` into `velocity(x, y, out)`, hoist `easeColour`, and replace `Map`/`Set`/array-list spatial hashing with `Int32Array` linked-list buckets (`bucketHead`/`bucketTail`/`beadNext`/`activeCells`) and `Uint8Array` `goneFlags` (`stepPlateBeads` `4,829.4 → 1,074.6 B/call` at `drops=0` and `4,964.3 → 1,074.6 B/call` at `drops=1`, `BeadField.step` `5,182.9 → 2,692.0 B/call`, `0 gc`, bit-for-bit `0.000e+0` parity).
- ~~**53-13-1b** *(from `53-13-1`; S)*: Replace `BandRange.read`'s `${lo}|${hi}|${hzPerBin}|${top}` key string (`src/lib/audioFeatures.ts`) with scalar field comparisons when a dragged-band cord is active.~~ **shipped**: `BandRange` replaces `${lo}|${hi}|${hzPerBin}|${top}` with scalar `hasBins`/`lastLo`/`lastHi`/`lastHzPerBin`/`lastTop` comparisons and an indexed `bins` loop (`BandRange.read([200, 900])` `262.0 → 54.4 B/call`, `0 gc`, `PatchBay.fold` with 2 active dragged-band cords `602.1 → 153.8 B/call`, `0 gc`, `maxDiff = 0.000e+0` across 721 frames vs `origin/main` `5acda898`).
- ~~**53-13-2**~~ *(from `46j`; S each; **shipped 2026-12-06, #1289**)*: Remaining `46j` allocators (`deriveStep` / `FluidSimulation.step` + `PressLifts`/`KickReleases` + `stepPlateSlosh`: `3,915.6 → 1,136.4 B/call`, `sourceSettings` prototype-backed overlay when `out` is passed: `4,597.6 → 0.1 B/call`, per-frame `EngineStatus` comparison object & `engineLabel` string moved to `makeStatusPublisher` in `src/engine/debug.ts`: `15.8 B/call` steady frame, `UniformPack.scalar`/`get(out)` 5 calls: `920.5 → 304.2 B/call`, `rowsToWrite` `bothScratch`: `448.2 → 248.2 B/call`, `readbackAsync` contiguous `dst.set(src)` avoiding 384 `subarray` views per readback, `draw.ts` scratch reuse, and `LiquidVisualizer.tsx` in-place `bubbleDebugRef` / `spinScratch` / removed IIFEs; live WebGPU CDP frame-allocation profile placed `syncFromGpu`, `barGrid.ts:351`, `BeadField.step`, `songShape.ts:141`, `AreaCords.step`, `packBeads`, `gpu/fluid.ts`, and `PatchesSection` React dev JSX).

## Stage A. Fix the flow, and see where we are (days; set by the Air's queue)

- ~~**53-6c** *(found running `npm run film`, 2026-12-06; S)*~~ — **Shipped (#1539, 2026-12-12)**: added `--external:reelreader` to `"film"`, `"showreel"`, `"pacing"`, and `"gig"` in `package.json` so `watchweights.mjs`'s dynamic `import('./watch.mjs')` resolves inside `node_modules/reelreader/scripts/` (`watchweights` in bundle `34 → 0`; `npm run pacing` `56 passed`).
- ~~**53-3c** The mix's other per-step numbers: acidity diffuses 0.04 in cell units a step and
  mixRelax runs PHASE_RELAX passes a step, neither in seconds or metres. Pace them as 53-3 did.
  *Check: `npm run mixpace` (50r-1), red, owed `acid,relax`; pass marks in its header.*~~ —
  **Shipped (#1609, 2026-12-15):** `mixAcidStep` (`MIX_ACID_D = 3.3e-9 m²/s`) and
  `mixRelaxPlan` (`MIX_RELAX_STEP = PHASE_RELAX * 0.24` at `384²`/60 Hz, scaled by
  `s * (n / 384)²` with `MIX_RELAX_MAX_K = 0.24` up to `MIX_RELAX_SUBSTEPS = 48`) in
  `src/gpu/fluid/phase.ts`, wired through `stepMixStage` (`src/gpu/fluid/filmDrain.ts`) and
  `A.b.w` in `mixUpdate` (`src/gpu/wgsl/fluid/oil.ts`); `--owed=acid,relax` removed from
  `scripts/checks.json` (`npm run mixpace` `5/5`: `D = 3.31e-9 m²/s`, `30: 0.997`, `384²: 1.000`;
  `relax` left `65.94%` at `256²/60`, `65.94%` at `30`, `65.43%` at `384²`; `acid` 0-floor
  control `0.00e+0 m²/s`).
- **53-2e** Shipped 2026-12-15: `npm run onepress` (lab, open part). The gap's push alone is the
  squeeze film to 0.2%; the dish handed the kick too, 1.28-1.47× on the down stroke, 65-91% off
  over press and release (owed to 1b). Step 1's lab answer: pushed twice. 1b: AG brief 2760.
