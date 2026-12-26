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

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

- **53-12d-2 (open, next piece of `53-12d`):** — **Shipped** 2026-12-17, #1653 (`docs/plan/log/2026-12/17-50e-7a-pair-compile.md`). Display/plate pass split (`50e`, open in PR `#1206` on `src/gpu/wgsl/plate.ts`) and per-look compilation of `plate/display` variants.
- **53-13-3** — **Shipped** 2026-12-17, #1666 (`docs/plan/log/2026-12/17-device-calls-53-13-3.md`). *(from `46n`; S each)*: Remaining per-frame GPU device calls (`WebGPUFrameProbe` separate `submit()` and per-frame `createView()` / `bindGroup()` in `src/gpu/probe.ts`, `WebGPUPostChain` writing `this.ubo` up to 3× before one submit in `src/gpu/post.ts`, `readbackAsync` `sim` rewrite, `packDye` + `packVel` kernel merge).
  - 2026-12-18, #1691: its follow-ups 3b and 3c are closed by this entry; `FrameRider.after` now takes   `(encoder, target, view)` and `WebGPUPadGrab.encode` an optional last `view` (src/gpu/README.md).   NDI Out at the canvas's own size copies the texture and binds nothing, as before.

- **53-13-3b** — **Shipped** 2026-12-18, #1691 (`docs/plan/log/2026-12/18-device-calls-53-13-3bc.md`). (S, open): the rest of the 53-13-3 row, outside this territory: `readbackAsync`
  rewrites `sim` each call, and `packDye` + `packVel` could be one kernel.

- **53-13-3c** — **Shipped** 2026-12-18, #1691 (`docs/plan/log/2026-12/18-device-calls-53-13-3bc.md`). (S, open): the probe makes its own view of the canvas each frame; the stage already
  makes one for the painter. Hand it over through `FrameRider.after` (src/gpu/stage.ts) to save
  the second view a frame.

- **53-3k** — **Shipped** 2026-12-17, #1660 (`docs/plan/log/2026-12/17-53-3k-joinpace.md`). (S, open): two discs 4 cells apart (Classic's liquid, thin gap, Film Hold 0) join by
  the carry in 0.93 s at 256²/60 and 1.11 s at 256²/30 (read every step; the step alone never
  joins them), 19% slower at thirty steps a second. Find which pass is paced by steps (the
  carries' substeps, the tension's force a step) and hold it to seconds.
  - 2026-12-17, #1689: `npm run joinpace`'s PACE_MOST 1.3 → 1.05, as the item said, and line 3 now bands   30 against 120 as well (1.045). The margin at thirty is about 1.7% on SwiftShader, so Metal   may read near the bar.
  - 2026-12-17, #1660: shipped as the cause found and a guard; the pace in seconds is 53-3k-1. The item's   numbers (0.93 s and 1.11 s) were read before e0f338e's merges; the same plate now joins at   0.767 s and 0.933 s, the gap the same fifth.

- **53-3k-1** — **Shipped** 2026-12-17, #1689 (`docs/plan/log/2026-12/17-53-3k-1-sixtys-spread.md`). (M to L, open): hold the tension's pace to seconds. Either the tension implicit in
  the thin gap's pressure solve (p − σΔt ∂s(M ∂n p) = σκ on the edge, the Bänsch/Hysing coupling,
  so no spread is needed for stability), or the capillary chain and the flow it drives stepped at
  sixty's Δt whatever the frame rate (as costly as running at 60, which is what the governor's 30
  saves). Done when `joinpace`'s PACE_MOST comes down to 1.05 and still passes, at no more than
  one flow solve a frame.
  - 2026-12-17, #1689: 120 steps a second now joins at sixty's pace too (0.756 s against 0.641 before),   so no rate joins faster than the look the presets were tuned on. Metal's read of joinpace and   filmrate at thirty waits in docs/plan/needs/53-3k-1-joinpace-mac.md.

- **53-22a** — **Shipped** 2026-12-17, #1685 (`docs/plan/log/2026-12/17-53-22a-geardrop-spec.md`). (S, open, owner): choose the physical model and reference equation for 53-22's gear drop (`docs/plan/needs/53-22a-geardrop-spec.md`): either Yu & Christov (2021 Eqs. 1, 11, 12; 2023 Eqs. 3, 11) crossed radial + azimuthal fields with no rotating `w`, or a rotating in-plane field + normal/radial destabilizing field with Shliomis torque and its own named paper/equation and `Field spin` setting.
  - 2026-12-17, #1670: Yu & Christov (2021, 2023) assume instantaneous `M = chi H` and spin the `k_m`-toothed interface via the asymmetric normal-traction cross term `-2 chi sqrt(N_Ba N_Br) (e_theta . n)(e_r . n)` (2021 Eq. 14), not via magnetization lag. Their APS DFD 2023 abstract on magnetic torque (*"Magnetic torque-induced wave propagation on a ferrofluid thin film"*) models a 1D open-surface thin film rather than a confined Hele-Shaw droplet gear.

## Stage A. Fix the flow, and see where we are (days; set by the Air's queue)

- **53-5b-4** — **Shipped** 2026-12-18, #1709 (`docs/plan/log/2026-12/18-mbp-readings-metal-helper.md`). *(from 53-5b-3; Claude Code; S, mac: air + mbp)*: read the per-refresh cost the average's line reserves (`FRAME_RESERVE_MS`, 2 ms) instead of fitting it through two machines. It stands for the browser's compositing, the window server's and the passes the timestamps miss, which differ by GPU; 90, 144, 165 and 240 Hz were never measured (the line gives 144 Hz 3.4 ms of 6.9 and 240 Hz 1.25 of 4.2, a little under the 54 % before). A reading: `framecost`'s GPU lag minus the timed work per frame, at 60 and 120 Hz on both Macs. Also: a grid tried by `EXPLORE_UNDER` whose stepping frame lands between 11 and 13.2 ms (`LEAVE_OVER`) is kept by the price and left to the missed-refresh rule (47p-7c-2f); the Air's Clock missed at 13.0 p50, so whether `LEAVE_OVER` should be nearer 1 for a stepping frame (it was set for the 120 Hz Mac's noisy averages) wants an Air run.
  - *Air reading on `origin/main` (`305d3d58`, Apple M4, Metal, 59.9 Hz, `1440×900` 1x, AC, 2026-12-11; no code/check changed — awaits 120 Hz MBP reading & Claude Code brief/check):*
    1. *Unpinned `framecost` (`classic,chemical-clock,lava-lamp --seconds 20 --settle 60 --no-record`):* `classic` (`256²/30`, `0/min` missed) `lagMs 20.30 − workMs 5.97 = +14.32 ms` (`stepFrames 19.80/22.90`, `drawFrames 6.70/11.50`, `gpuPasses 6.42` mean / `6.13` last [`stage 0.14 + solver 12.22`], unlabelled `0.45 ms/frame`); `chemical-clock` (`384²/30`, `0/min` missed) `lagMs 15.22 − workMs 8.18 = +7.05 ms` (`stepFrames 15.40/17.00` [`116/741` > 16.7], `drawFrames 6.70/10.30`, `gpuPasses 7.74` mean / `8.14` last [`stage 4.17 + solver 8.67 = 12.84`, diffs `+2.56`/`+2.53 ms`], unlabelled `0.34 ms/frame`); `lava-lamp` (`256²/30`, `26.8/min` missed) `lagMs 16.00 − workMs 7.95 = +8.05 ms` (`stepFrames 16.10/18.70` [`214/738` > 16.7], `drawFrames 5.80/8.90`, `gpuPasses 7.98` mean / `7.92` last [`stage 3.55 + solver 8.66 = 12.21`, diffs `+3.89`/`+2.25 ms`], unlabelled `0.33 ms/frame`). At `30/s`, `GpuLag` keeps one probe in flight, so `15–20 ms` stepping frames skip drawing-only frames and inflate `lagMs − workMs`.
    2. *Pinned `256²/60` (`--query "rung=4&steps=60" --seconds 20 --settle 5 --no-record`):* `classic` (`0/min`) `lagMs 14.05 − workMs 10.77 = +3.28 ms` (`stepFrames.p50 13.70 − passMean 11.32 = +2.38 ms`); `chemical-clock` (`2.4/min`) `13.15 − 10.63 = +2.52 ms` (`12.60 − 10.49 = +2.11 ms`); `lava-lamp` (`0/min`) `15.22 − 10.57 = +4.65 ms` (`15.30 − 10.98 = +4.32 ms`). Unlabelled passes are `0.12–0.45 ms/frame`; GPU lag above timed passes is `2.1–2.6 ms` (`chemical-clock`), `2.4–3.3 ms` (`classic`), `2.3–4.7 ms` (`lava-lamp`).
    3. *`LEAVE_OVER` (`11–13.2 ms`):* Air `12.2–12.8 ms` stepping frames reach `15.4–19.8 ms` p50 (`lava-lamp` `26.8/min` missed). In `scripts/rungs.mjs` (`179/179`): global `<= 1.05` (`11.55 ms`) fails two `47p-7c-2r` 120 Hz lines (`rungs-measured.mjs`); stepping-only passes `179/179` at `1.15`, `1.1`, `1.05`, and fails `53-5b-2`/`53-5b-3` at `1.0` on a `384² 30→60` rate climb.
    4. *Remaining:* 120 Hz MBP `framecost` reading and Claude Code `FRAME_RESERVE_MS` / stepping-frame `LEAVE_OVER` check + update.
- **16a-stacks-e** — **Shipped** 2026-12-19, #1822 (`docs/plan/log/2026-12/19-stacked-hardload.md`). (S): a stacked look laid at once (remote, MCP, MIDI pad, sound cue) drew
  its front alone; it now sends its back look too.
- **16a-palette** — **Shipped** 2026-12-19, #1813 (`docs/plan/log/2026-12/19-stacked-looks.md`). (S): a palette lock coloured both plates; the back plate with a look of its
  own now keeps that look's dyes, and the lock colours the front alone.
- **16a-hold** — **Shipped** 2026-12-19, #1813 (`docs/plan/log/2026-12/19-stacked-looks.md`). (S): a one-plate look's Go reset Layers, Blend and Two Projectors under a held
  back look; `keepStack` keeps them while the back look is held.
- **16a-stacks** — **Shipped** 2026-12-19, #1813 (`docs/plan/log/2026-12/19-stacked-looks.md`). (S): two stacked presets, Ferro Paint over Quasicrystal Garden and Lava Lamp
  over Moiré Star, whose Go sends the front and the back look in one fade.
- **53-5b-5** — **Shipped** 2026-12-19, #1798 (`docs/plan/log/2026-12/19-53-5b-5-frame-reserve.md`). *(Claude Code; S)* set `FRAME_RESERVE_MS` from the two Macs' readings: the 120 Hz
  Mac's lag minus the governor's work is 2.2 to 2.7 ms against the 2 ms the line reserves.
- **53-16c** — **Shipped** 2026-12-20, #1836 (`docs/plan/log/2026-12/20-53-16c-chsub.md`). (S, idea): the Cahn-Hilliard share could cut its substeps instead of its step, ceil(substeps × share), saving dispatches at 768²; untested.
  - 2026-12-20, #1836: Measured on Metal against `main` (`4e6a68539`):   - `stepcuts`: 768² `mixMu` `8 → 4` (`392 → 384` dispatches, `M·dt` `8 × 0.006000 → 4 × 0.01200 = 0.04800`), 384² `mixMu` `4 → 2` (`332 → 328` dispatches); `stepcuts -- --owed=squeeze` `3/3`.   - `cellround` `5/5`, `pinch` `6/6`, `oilpace` `7/7` match `main` (`4e6a68539`).   - `joinpace` is `4/5` on both `main` (`30/60 1.061`, `60/120 0.987`, `30/120 1.048`) and this branch (`30/60 1.015`, `60/120 1.043`, `30/120 1.059`), bar `1.05`.   - `filmrate` is `1 FAIL` on both `main` (`4.02 → 11.93`, `2.97×`) and this branch (`4.47 → 11.17`, `2.50×`), bar `2.4×`.   - `joinpace` and `filmrate` remain red on Metal here even on unmodified `main` (`4e6a68539`), unlike the 12-19 cloud SwiftShader readings in `docs/plan/log/2026-12/19-53-16-hybrid-edge.md`; noted for follow-up.
  - 2026-12-20, #1831: check `npm run stepcuts -- --owed=chsub,squeeze`, line chsub. Pass: mixMu exactly   ceil(8 × MIX_PHASE_CH) = 4 at 768², same M·dt within 1%, no substep past MIX_CH_MAX_M. Feed brief   written 12-20.
- **53-12d-5** — **Shipped** 2026-12-17, #1671 (`docs/plan/log/2026-12/17-53-12d-5-keep-move-cold-open.md`). (S, Claude Code): the liquid ring's first keep and the first grid move compile
  nothing on a frame: the keep takes built kernels only, a move's kernels build first behind the
  show (`builtCompute`, `movesFirst`).
- **16a-stacks-c** — **Shipped** 2026-12-22, #2006 (`docs/plan/log/2026-12/22-16a-stacks-c.md`). (S, open): two bright looks stacked under Two Projectors blow out
  pink-white (Macro Bead over Cyberpunk Neon); a stack wants a dark-ground look over a lighter
  one. A Stack page in the looks browser could say so.
  - 2026-12-22, #2006: Check owed: a check asserting the desk's `All`/`Stack` toggle, `looks-stack-page`, `looks-stack-note`, `phone-stack-note`, and that stacked looks sit in their own `Stacked` group on both surfaces.
