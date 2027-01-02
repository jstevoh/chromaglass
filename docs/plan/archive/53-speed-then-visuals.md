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
- **53-2b-1** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-step-rates.md`). (S, done here): the governor's kept step costs carry the rate they were read at; a
  rate change is not a different plate, and sixty is priced with sixty's own step
  (`src/lib/stepRates.ts`, `scripts/rungs-rates.mjs`).

- **8-tabs-b-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-phone-sheet-close.md`). (S, open): the phone harness is red on main. `npm run phone` stops at scripts/phone.mjs:994 (143 lines ok, then
  a TimeoutError): after More › Tabs draws Perform's bottles, the `phone-sheet-tabs` sheet stays
  over the bar and intercepts the tap on `phone-open-more`. The same on main without this diff
  (143 ok, same line), so it is not 28g-7a's; the Tabs sheet came with #1940 (8-tabs-b).
  `npm run controller`, which drives RemoteSongs, is 25/25 with this diff.
  - 2026-12-25, #2332: `npm run phone` stops on the same two pre-existing failures noted on `main` in `#2170` (`8-tabs-b-2`: portrait plate share 66% vs 67%, and line 994 `phone-open-more` intercepted by `phone-sheet-tabs`).
  - 2026-12-25, #2332: `phone-sheet-tabs` must stay open on both tab pick and bottle pick — picking a tab switches which tab's stacked panels are displayed, and picking a bottle in `More › Tabs › Perform` matches `phone-sheet-dye` (`PhoneStage.tsx:745`), which stays open so the user can read the description and adjust dye/colour/stacked panels. Closing the sheet on pick would also break `scripts/phoneTabs.mjs:31-32` (which asserts the tapped bottle radio stays mounted and `aria-checked="true"` after the tap) and open PR #2170 (which tests the other seven in-place panels staying open). `git show e2567efbd -- scripts/phone.mjs` confirms PR #1940 removed the `phone-sheet-scrim` tap that previously followed `phone-tab-open-bottles`. See `docs/plan/needs/8-tabs-b-2-phone-scrim.md` (`check move owed: scripts/phone.mjs:994`).
  - 2026-12-25, #2332: its needs file is settled. The 66% portrait plate share it shared the red with was   fixed earlier (see 25-8-tabs-b-2-phone-red).
  - 2026-12-25, #2332: unchanged by this: `npm run phone` still fails the 67% portrait plate line (66%) and   still stops at the "Full layout" step.
- **16a-stacks-d** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-16a-stacks-d-luckyfades.md`). (S, open): Randomise (useLucky) does not go through the look fades, so
  rolling off a stacked look seems to leave its back look on plate 1. Nothing measures it yet.
  - 2026-12-19, #1822: Randomise (`useLucky`) lays its look through neither road, so it is still   open.
  - 2026-12-19, #1937: Randomise (`useLucky`) lays its look through neither road, so it is still   open.
  - 2026-12-19, #2006: Randomise (`useLucky`) lays its look through neither road, so it is still   open.
  - 2026-12-19, #2097: Randomise (`useLucky`) lays its look through neither road, so it is still   open.
  - 2026-12-19, #2332: Randomise (`useLucky`) lays its look through neither road, so it is still   open.
  - 2026-12-24, #2332: `npm run luckyfades` runs the real `useLucky`, `useLookFades`, `makeEngineState`,   `makeInbox`, `makePlate`, `makeActs`, `BackLook`, and `PatchBay` on the fixed show clock.
  - 2026-12-24, #2332: On `origin/main` before the fix: `10/27 checks passed` (front snapped `56/56`, `49/49`,   `46/46`; `backCurve=0/24`, `0/23`, `0/21`; `backDyes` stayed `moire-garden` / `moire-star`;   `leakedKeys=24/58`, `23/58`, `21/58`). With the fix: `27/27 checks passed`.
- **53-16b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-thin-dome-drain-capbound.md`). (S, open): a thin thread's breakup is sensitive to how far the edge force is spread, and capFace's bound must be the transfer function of whatever blur the edge force reads (cos⁴ for [1 4 6 4 1], cos² for [1 2 1]): change one, change both, and run pinch, cellround and filmrate together.

- **53-16e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-notes.md`). (S, open): filmhold's line 4 (the hold makes and loses no oil, within 1%) is red on main, 9377.2 → 9041.7 (3.6%), and on this edge, 9377.2 → 9048.2 (3.5%); the control without the hold loses 4.4 to 4.6%, so the loss is the lay's or the read's, not the hold's. Not caused here; it needs its own look.
  - 2026-12-25, #2332: already shipped by #1680 (`f3234f885`, `docs/plan/log/2026-12/17-rim-lens-drain.md`, merged 2026-12-21) — the same issue as `47z-2e`, already archived as shipped by #2097 (`docs/plan/archive/47-macro-photography.md:769`). Line 4 of `scripts/filmhold.mjs` had summed area (`Σ c`, which falls under the bowed glass/press as the crowd spreads into thicker gap: `9377.2 → 9041.7`, −3.6% on main, `9377.2 → 9048.2`, −3.5% on #1808; control −4.4% to −4.6%), not volume; the owner chose (2026-12-17) to count volume (`Σ c·h/REST` plus beads' oil, as `oilkept` does) with the 1% bar unchanged. In #1680 (cloud) it read `volume 11024.6 → 11029.2` (+0.04%), control `11024.6 → 11030.9`, 6/6; on `main` (`5ea8a4f2b`, Deploy run `51554912070`, `Checks / WebGPU (macOS) · fifth`, job `159360295867`, 2026-12-24) it read `ok   the hold makes and loses no oil — volume 11024.7 → 11024.7 (area 9377.3 → 9046.0, which a press may change; control's volume 11024.7 → 11024.7)`, `6/6` (and `docs/plan/log/2026-12/24-53-16a-oil-speckle.md:29` reports `filmhold` 6 of 6 on Metal after 53-16a). No code changed; `53-16e` is listed on `Ships:` so the next plan fold closes and archives the duplicate entry at `docs/plan/53-speed-then-visuals.md:345` (both were already cited together as `47z-2e/53-16e in #1680` in `docs/plan/50-agent-workflow.md:913`).

- **53-16g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-three-stuck-checks.md`). (S, open): `npm run lampzero` cannot finish in a cloud session today. Its first lab's page is lost about four to six minutes in (`page.evaluate: Execution context was destroyed`, at `everyLook`), three times on this tree and once on a copy of main at 8d7dd15, so it is the machine and not this change; main's deploy runs it on its own runners. Worth finding what the page dies of there (memory for every look's pixels in one evaluate is the first guess, unmeasured) so `quick` can run it again.
  - 2026-12-25, #2332: a check that brings back about ten 512² pictures or more in one `page.evaluate` as plain numbers will die the same way.

- **53-12d-6** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-12d-6-gate-closing-lift.md`). (S, open, waits on 46v-2's `fluid.ts`): a thin opening's lift and stir are still
  asked late on four looks (comet, galaxy, bass-drop: `hsLiftSource:thin`, `hsLiftRelax:thin`;
  cyberpunk, acid-trip: `hsLiftSource:thin`). `fluid.ts`'s closing branch runs `hsLiftSource` and
  `hsLiftRelax` through `hsRun` ungated (it builds on the frame), and `prepare` makes them ahead
  only for `open.oilLift`. Gate the closing lift like `stirReady`, or make them ahead when the
  look rocks or drips on a thin plate; counted against 53-12d-4's bar of 52.
  - 2026-12-25, #2332: no longer waits on this: `fluid.ts` is free again, with 4,209 bytes under its ceiling.
  - 2026-12-25, #2332: `cyberpunk` and `acid-trip` also compiled `fluid/hsLiftRelax:thin` on a frame on `main`   because `src/presetsBeat.ts` sets `plateUpright: 0` on both, turning `open.sealed` off.

- **53-16h** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-three-stuck-checks.md`). (S, check) `npm run lavaround` throws before it measures: its guard control wants
  `let g = vec2f(-8.0, 8.0);` exactly once in `src/gpu/wgsl/fluid/oil.ts` and finds it three times
  (the old job, a comment and 53-16's new job).

- **53-16o** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-16op-drop-checks.md`). (S, open): `filmrate` weighs one kick, and one kick's ratio moves by 0.4 when the kick is scaled by a part in a hundred thousand (the note on 53-3k below). Kick several times, hold the mean and print the spread, so a change of 0.1 can be told from the swing; its 2.4 was set on single readings.
  - 2026-12-25, #2332: Before this change, on main (SwiftShader, 512²), the one kick `filmrate` weighed already read its   last four steps at 2.47 against 2.4, so line 1 was red there. Whether that is the plate or the kick is what   the mean is for.
  - 2026-12-25, #2332: `docs/checks-map.md` still calls `filmwait`'s drops "two held pairs"; they are eight. Left, as an   open PR edits that line.

- **53-16p** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-16op-drop-checks.md`). (S, open): `filmwait` passes on main by where its drops happen to sit. The large pair joins at 18.4 s as laid, 19.7 s with the radii 1% larger, 21.3 s laid half a cell down (a ratio of 5.27 where the check allows 5.2) and near 22.1 s half a cell across, against a bar of 22 s. With 53-16a the same four read 16.8, 17.6, 16.8 and 17.6 s, but half a cell across its small pair closes at 2.1 s (main's touches at 1.3 s and parts again), far ahead of the law, so the check would fail there on either. Lay each pair at several sub-cell places and hold the median.
  - 2026-12-25, #2332: A lab plate with no dish still has a round glass: large drops laid about 0.48 of the plate from   the middle lost 5.8% of the oil in the first quarter second. A check that lays drops near a corner should   keep inside it.

- **53-17-1 Row 17 of §53 as built here (M).** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-17-shear-thinning.md`). Carreau's law in the thin gap's drag, per cell, lagged a step and eased, with the Shear Thinning dial on the desks, the phone, the remote and MIDI, and `npm run shearthin`. The row is written `| 17 |` with no bold id, so `npm run planlog` cannot take `53-17` in a Ships line; this id stands for the row, which this PR ships whole but for what the items below leave open.
  - 2026-12-25, #2332: the row's "adds passes, counted per look" is held as: no look sets the dial, so every look's count is today's (`npm run shearthin` line 7 reads the preset files and the default). The lab's pool on an upright plate falls under its own weight at drip 0 (about 0.12 of the reading, extrapolated from the falls at drip 0.05, 0.5 and 2: 0.128, 0.225, 0.540), so a check that reads "speed is linear in drip" is wrong by that offset; `shearthin` reads ratios at a fixed push instead.

- **53-19a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-19a-ink-spectra.md`). (M, Antigravity, open): `src/lib/inkSpectra.ts` from the PhotochemCAD tables
  (omlc.org: 037 fluorescein, 009 rhodamine B, 123 chlorophyll a, 041 beta-carotene, 080 quinine
  sulfate; yields 0.97, 0.7, 0.32, none, 0.546), absorbed and re-emitted wavelength by wavelength
  and summed through the CIE functions. Pass mark: `npm run blacklight` with nothing owed, 10/10.
  - 2026-12-25, #2332: pure chlorophyll a turns from green to blue with depth in sRGB, not to the red of   pumpkin-seed oil; the red turn belongs to a mixture and is not asked here. Beta-carotene has no   emission table upstream, which is right: it does not glow.

- **53-21a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-21-foam-ages.md`). (S, done): Foam Light's cells are dark glass: `GROUND_RADIANCE` 0.22 to 0.05, the middle of a cell
  at 0.027 of white against the reference film's 0.022.

- **53-21g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-21-foam-ages.md`). (M, done): Foam Coarsening, the dial and its two kernels, on the desk, the remote, the phone and MIDI,
  0 by default; `npm run foamage` (the law by count of sides against a control, oil conserved) and
  `npm run foamagemarks` in CI.

- **53-16s** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-16s-capillary-spread-1024.md`). (S, open): on 1024² at sixty (S 241.39) the capillary step's spread is the
  reach's whole 6.4 cells where the bound asks for 6.91, so the worst wave grows by 3.608
  against `CAP_LIMIT` 3; past S of about 272 the step's own bound of 4 is broken. Either
  `CAP_REACH` grows with the grid or the step is split there. `npm run capbound` line 5
  holds today's 3.608 under 4 and is the line to tighten to 3.
  - 2026-12-25, #2332: cost. 1024² at the default tension reads 45 cells a pass, not 33, in the two   spread passes. The frame time on a real GPU was not read.
  - 2026-12-25, #2332: `npm run capwave` in full (about twenty minutes on software) was not run on this branch; its   own drop and step were, on Dawn: 0.22 of a cell on main after 24 steps, 0.02 here.
- **53-2b-4** — **Shipped** 2026-12-26, #2476 (`docs/plan/log/2026-12/26-53-2b-4.md`). (S, open): the memo saved while at thirty holds thirty's step costs, and a launch
  opens at sixty, so it reads them as a different plate after five seconds, as before this change.
  Save the rate with the memo, in `src/lib/governorMemo.ts`, where the split (47p-7c-2s-a) put
  the memo's code. Check: `npm run ratememo`.
  - 2026-12-26, #2476: `src/lib/governor.ts`'s `carry()` previously did not copy `rates` alongside `stepMemo`, so a ladder rebuild (wall attach/detach) would have lost `kept` and learnt ratios; `StepRates.copyFrom` keeps them paired.
  - 2026-12-26, #2476: When `StepRates.settle` accepts a reading within `RATE_DRIFT` (or rescales `stepAt`), `QualityGovernor.remember()` now updates `stepMemo.rate` and emits even when `GovernorMemo.remember` sees no drift, so the store keeps `stepAt` and `rate` consistent after rate changes mid-session too.
  - 2026-12-26, #2467: the store in `src/engine/governor.ts` has to carry the rate too, not only the memo's code.

- **53-17e Only the carrier thins.** — **Shipped** 2026-12-25, #2312 (`docs/plan/log/2026-12/25-37x-12a-pad-thins.md`). A poured bottle's liquid (glycerine, syrup, paint) keeps its own Newtonian drag; a per-liquid index belongs with 37x-12a. The floor is water at room temperature whatever the plate's warmth.
  - 2026-12-25, #2312: per-liquid Carreau shear index is whole for `pourInk(…, carrier)`; bottle liquids in `src/lib/liquidProps.ts` keep Newtonian `n = 1` until their own items assign indexes.

- **53-21n** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-ag-notes.md`). (M, open): under Foam Coarsening the films go sooner than the foam's own. At the dial's 1, 16 cells
  are lost to popped films in 20 s against the control's 9 (26 cells left against 31), and at 3.3 s the films
  about to pop number 32 against 8. So a small cell is merged into its neighbour before it shrinks to nothing:
  one cell shrank away where `npm run foamage` line 3 asks three more than the control's one. What was found
  and fixed on the way is in the story above (a film's gas trailing its cells broke every film; it now rises
  in step). What is left may be the real thing in part (a film thins as its small cell empties), or the
  transfer taking oil from a film's own faces; read which faces lose oil in the steps before a film pops.
  - 2026-12-26, #2467: already shipped by #2392 (`df521017d`, `53-21b`): on `origin/main` (`8bdfefe2c`), `npm run wgsl` passed (`checked 400 shaders`), `npm run foamage -- --seconds 20` read `7/9` (`1 cells shrank away, 14 lost to popped films` vs control `1` and `14`, share `-0.0003..1.0021`), and `npm run foamage` (60 s, Metal) read `8/9` (`16 cells shrank away, 8 lost to popped films` vs control `1` and `14`, `38` to `19` against `29`, mean cell `1.48` of control; law `60.2` cells²/s per side, correlation `0.83`, partial `0.69`, zero `5.2`; dry law ok `-12.3` on `28` and `197.8` on `7`; straight line `96%`, halves `1.12`, only red on control `1.25` from `53-21i`; oil×gap `-0.58%`; share `-0.0003..1.0021`). Remaining finding in `foamGasField` (`src/gpu/wgsl/fluid/foamGas.ts`): diffuse edge cells (`0.5 <= c < 0.9`) are still pinned to `c̃·P` and newly opened film cells seed from `0.0 + rise`, producing negative gas (`-1.41e-2` at 20 s, `-1.25e-2` at 60 s). Pinning only `oilAt >= 0.9` with `interiorAt` and seeding `shut(g)` from flanking cells cleared negative gas (`0.00e+0..1.17e-2`), cut oil×gap drift (`-0.36%`), raised correlation (`0.85`), and shrunk `26` cells (`38` to `14`, `0` interior left at 60 s), but dropped 7-sided readings from `7` to `4` (line 5 red, `7/9`), so `foamGasField` was left unchanged until `53-21h` adds more interior cells or adjusts the run.
