# Archive: 22. Spin the plate

The closed items of [`docs/plan/22-spin.md`](../22-spin.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**22d. The CPU solver gets the bulk lag and not the swirl.**~~ Dropped with the CPU
  solver's stepping (2.6, decided 2026-10-06; 3.1). Where there is no
  WebGPU, `FluidSimulation`'s own step (`LiquidVisualizer.tsx`) turns the picture
  with the liquid but has no swirl; give it `spinSwirl`'s few lines.
- ~~**22n. A spun plate's liquid did not heap, lag or overshoot.**~~ **Shipped**
  (`npm run spinslosh`, `npm run sloshgpu` case 6). Story in `docs/plan-shipped.md` §22n.
  Its shortcut, named so it is replaced: the open dish's flow is the glass's frame's
  and is laid over the solver's, whose frame turns with the thin gap's liquid (ω_l),
  so while the thin gap's liquid lags the glass (a third of a second on water, a
  sixtieth on the thick liquid) the two frames differ by that lag. Properly one
  liquid has one lag: when the open dish runs, its own turn should be the frame's.
- ~~**22n-1. Five looks woke the open dish in their opening.**~~ **Shipped** (`npm run
  spinslosh` 7, `npm run startup` on the Mac). 22n woke the dish on a change of speed past
  0.25 rad/s²; deploy 835 on the owner's Mac found Fractal Dream, Velvet Underground, Cell
  Bloom, Chemical Clock and Clock Glass asking for the dish's kernels in their opening with
  no list naming them: a frame stalled while the opening compiled moves the dish to its
  motor (0.02 to 0.09 rad/s) in one step, which read as several rad/s². Now the dish wakes
  on the liquid's lag behind a change (summed, let go at the dish's drag) past the speed a
  steady spin needs, so no motor wakes it however the frames fall and a flick still does.
- ~~**22s-1. `npm run flick` still models a flick on water, while the gap drags at 22 cSt.**~~ **Shipped 2026-12-06 (19ak-37):** `flick.mjs` reads τ off the page from `fluids[0].spinDrag(settings)`, the call the frame loop makes; the trailing lines (2 to 5b) run on water with Thin Gap off, where the liquid really trails (1 cSt, τ ≈ 0.33 s under the 2 mm cover); a new line 7 holds the thin gap to its own viscosity (caught the glass by 0.3 s, where water's τ would leave it at about 0.6). On a thin plate a flick does not trail visibly, and that is the physics: 22 cSt in 2 mm spins up in about 15 ms. Main's deploy of 375c1e5 had read 5/8 (the liquid at the glass's 1.790 rad/s 0.54 s on, the picture 0.944 rad with the glass's 0.988 against water's 0.501). The five quarantine entries are out. History:
  38v-4 (#924) made the thin gap's spin drag read the layer's own viscosity
  (`layerSpinDrag` in `src/lib/turntable.ts`: `thicknessViscosity`, 22 cSt at the default
  thickness), so the liquid is dragged up to the dish in about 8 ms. `scripts/flick.mjs`
  still works its drag time out for water (`TAU.thin`, 1 cSt), about 0.2 s. On main's deploy
  of 2026-11-22 (ebfa3324) the liquid read 1.826 rad/s 0.33 s after the flick against the
  dish's 1.825, the check's drag time wanting 1.159; the picture turned 0.590 rad with the
  glass's 0.609. The physics now does what 38v-4 says; the check measures the old model.
  *Fix:* read the drag time from `layerSpinDrag` on the page's settings, and ask whether a
  flick still trails visibly on a thin plate (a thick, water-thin look, or Thin Gap off, if the
  trailing is the feature to keep). Five lines quarantined on PRs and main's deploys (the turntable line, "a dish the turntable turns drags the same water the same way", passed on ebfa3324's deploy and failed on f825ee6b's, 1.829 rad/s against a drag time wanting 1.132, so it joined the other four the same day)
  2026-11-22 to 2026-12-06 (19ak-18); `flick.mjs` now prints the "n/m checks passed" tally a
  quarantine is counted against. The fix takes the entries out.
- **22o. The open dish's staircase rim brakes a turning flow.** — **Shipped** 2026-12-22, #1951 (`docs/plan/log/2026-12/22-22o-cut-cell-rim.md`). The slosh dish is a
  Cartesian 64² grid inside a circle; its rim is cell faces, and a flow going round
  the rim meets each step face-on, is turned back and loses energy in the jumps it
  makes there. With no drag at all a lag of 2 rad/s loses 12% of itself in its first
  0.4 s, and a hard stop's overshoot is 74% of Ω/k on water and the default Thickness
  (`npm run spinslosh` 4 prints the share). A cut-cell rim (the face's normal the
  circle's, its length the wetted part) or a polar grid would take it out.
  - 2026-12-22, #1951: Check moves owed in `scripts/spinslosh.mjs`: line 142 `mass(d)` sums `d.h[k]` without `d.alpha[k]` (call `d.mass()` or weight by `d.alpha[k]`; `d.mass()` itself reads `5.77e-8`, `7.70e-9`, `-2.82e-8` on those three runs); line 237 pins water overshoot `< 0.9` of `Ω/k` because the staircase rim took a quarter, and without it water overshoots `104%` of `Ω/k_0` (due to heaped depth lowering `k_eff` below `k_0`). GPU check owed: `npm run sloshgpu` waited over 15 minutes on `owner-mac`'s deploy shard (`run 51025797772`) so it was stopped per `feed-COMMON.txt` and remains to be run once the Mac GPU is free (along with `npm run wgsl` to confirm Tint compiles `src/gpu/wgsl/slosh.ts`).
  - 2026-12-22, #1951: Carried by a Claude PR with the two spinslosh moves the cut-cell rim owed (the old needs file is gone). `mass(d)` now weights each wet cell by its area `alpha[k]`: test 1 drift 5.89e-4 → 5.77e-8, test 8 water at 4.7 and 9.4 rad/s 2.57e-4 / 2.07e-3 → 8e-9 / 3e-8. Test 4's water overshoot bar was "0.6 to 0.9 of Ω/k" because the staircase rim took a quarter of the turn; it is now "within 5% of the floor's drag law integrated at the water's own k_eff" (and still more than 0.6 of Ω/k): 6.24 rad against 6.12 rad, 1.019x. The staircase rim's 4.44 rad would read about 0.73x of that and fail it. `npm run spinslosh` all passed.
  - 2026-12-22, #1951: The GPU dish's first frame with the inlined rim geometry ran past 6.5 minutes on software WebGPU until the device was lost (main's first frame is 2.5 s). The rim's cell geometry and host cells now come from a one-time `sloshGeom` pass into two textures that the step reads, holding exactly what the inlined calls returned. With that, `npm run sloshgpu` passes all its lines on software WebGPU (every case cell for cell with the reference, the largest gap 1.7e-5), and `npm run wgsl` compiles all 365 shaders. That was the waiting needs file's ask, so it is gone; the Mac's own `sloshgpu` runs in main's sweep.
