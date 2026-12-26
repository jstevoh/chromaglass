# Archive: 47. The closeup as a macro photographer films liquid (continued)

The closed items of [`docs/plan/47-macro-photography-2.md`](../47-macro-photography-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-7c-2t-c**~~ *(shipped 2026-12-09)* (`V1`, 2026-12-08, from the closed Antigravity PR
  1341 on 2t) Built the three non-physics swap-frame fixes: (1) `FluidCore` tracks
  `plateClean` (reset on `submit()`, direct texture writes, and `coverGap` change) so
  `attachGpu`'s `gpu.clear()` skips re-clearing a solver the constructor or `clearSlice`
  already cleared (`attachGpu` 1 submit / 31 dispatches → 0 / 0); (2) dropped the duplicate
  first block in `FluidCore.clear()`, keeping `rxn`, `lies`, `mix`, `filmDrain`, `liquids0`,
  `liquids1`, `species`, and their Live flags reset once in the second block (`clear()` on a
  rich solver 54 → 40 dispatches); (3) `FluidWet.prewarmFrom` + `clearSlice` (`skipClear`
  in `FluidCore`), `WebGPUPlate.prepareLayers`, and `makeSolverSwap` pre-allocate active
  lazy fields and packed plate targets beside the playing solver and clear/fault them across
  4–5 frames in slices before `onSubmittedWorkDone()` and the swap (`384²→512²` swap+step+draw
  9 → 4 submits, 415 → 376 dispatches, 50 → 24 textures created, 250 → 169 buffers created,
  carried fields bit-for-bit/4-decimal-place identical). **Owed:** 47p-7c-2t-d.
~~**2w-d-3f-d-2**~~ shipped (12-14, with 3f-d): merged on 3g's main (each law's spread read
whole) the walk read filmrate 2.61 (3.87 → 10.08; main 1.76, bar 2.4). The fastest faces at
thirty sat where one drop's edge changed kind: a lone thread's cell (its oil, read along its
own normal, a bead) in a patch of film, and a film running into its drop's open edge. The walk
stopped at both and a wide body's spread took no film's, so the cells beside each cut were
spread from one side only, too narrow for the whole pull. Now every film cell walks (its pull
whole or a thread's), the walk runs on through its drop's wide cells, and the wide law takes
the films' pull: filmrate 3.80 → 7.44 (1.96, window's end 1.75), control 3.04; capwave all
ok; substeps median 3, largest 13. Every film cell on the walk alone read 2.36 (end 2.44);
a film's pull whole even where its oil reads as a thread 2.57.
- **47p-7c-2t-b** — **Shipped** 2026-12-17, #1668 (`docs/plan/log/2026-12/17-mbp-readings-gridmove-compile.md`). (`V1`, 2026-12-08, from 2t) The new Mac's own move, 512²→768² at 120 Hz, with
  `npm run gridmove -- --grids 512,768 --looks lava-lamp,chemical-clock` and `--query swap=0`
  beside it: the bar (no gap over 2 refreshes at the move) on the machine that reported 724 ms.
  The Air cannot hold 512². Also read `--query swap=beside` against the shipped way there: on
  the Air, at 256²↔384², building beside and building in place both cost one refresh, so what the
  build beside saves is only seen where a solver is hundreds of megabytes.
  - *Read (2026-12-11, MacBook Pro, `main` `e104b5d`, under maclock, on battery):* **headed**
    (`--headed`, 120 Hz, 7.2-7.6 ms refreshes) no move had a frame gap over the bar: lava-lamp
    → 768² 1.36 refreshes, → 512² 1.40; chemical-clock → 768² 1.35, → 512² 1.43; built on
    the frame: none in any move (24/25 ok). The one red is lava-lamp holding 768² once settled
    (4.59 refreshes after the move, bar 2.5): the grid, not the move (47p-7c-2r's climb
    rule). **Headless** (20/25) read 10-19 refresh gaps, but lava-lamp held neither grid even
    before the move (8.03 and 52.2 refreshes) and the refresh read 16.6 ms on a 120 Hz screen:
    headless Chromium's own pacing, as on the Air (47p-7c-2t-e). One headless stall stands
    alone: chemical-clock → 512² 316.7 ms (19.08 refreshes) with 1.01 before and after; not
    seen headed, one reading. So 47p-7c-2t-d's condition is not met: no swap-frame gap.
    Owed: the `--query swap=0` control and `swap=beside` on this Mac, plugged in; and
    lava-lamp at 768² once settled (47p-7c-2t-f).
- **47p-7c-2t-f** — **Shipped** 2026-12-17, #1668 (`docs/plan/log/2026-12/17-mbp-readings-gridmove-compile.md`). (`V1`, 2026-12-11, found by 2t-b's read) Lava Lamp on the 120 Hz MacBook
  Pro, headed, holds 512² (1.36 refreshes) but not 768² once settled after a move up (4.59
  refreshes against `gridmove`'s 2.5 bar; one reading, on battery). Re-read plugged in; if it
  holds, the governor should not have climbed (47p-7c-2r's leave-above-1.2x rule).
- **47p-7c-2s** — **Shipped** 2026-12-19, #1751 (`docs/plan/log/2026-12/19-47p-7c-2s-open-on-held.md`). (`V1`, 2026-12-08, found building 2r) Each grid's measured step lives as long as the
  governor (a session): on every launch Chemical Clock on the new Mac tries 1024² once and spends
  3.5-4 s there before it is measured over, missing refreshes while recording. Keep the
  measurements per GPU and look (localStorage, beside the ladder's memory in `engine/governor.ts`),
  dropped when the app's build changes the solver, so the try is once per machine, not per show;
  or rehearse it before doors. Replay: a second session on the same costs never visits 1024².
  **Built (this PR):** `QualityGovernor` (`src/lib/governor.ts`) exposes `StepMemo` (`stepAt`,
  `leftAt`), `memo`, `loadMemo`, `setHandover` (pausing `MEMO_DRIFT` during a crossfade so an
  outgoing look does not wipe the incoming look's memo), and `onMemo` (called only when `stepAt`
  or `leftAt` changes, zero work on steady frames); `rungFree` also applies `RETAKE` when a grid
  was previously left (`leftAt.has(grid)`). `src/engine/governor.ts` persists entries per
  `(gpu, look)` in `localStorage` (`chromaglass-governor-steps`, listed in `LEFT_OUT` of
  `src/lib/showKit.ts`), keyed by `SOLVER_BUILD` (`src/lib/appVersion.ts`, SHA-256 of
  `src/gpu/**/*.ts` defined in `vite.config.ts`) so solver-changing builds drop old entries, and
  `syncLook` swaps memos when `livePresetRef` changes. **Check owed:** add the two-session
  `makeGovernor` replay (`scripts/rungs-measured.mjs`) asserting a second session on the same
  costs never visits 1024², per-GPU/look isolation, and drop on `SOLVER_BUILD` change.
  - 2026-12-19, #1751: The memo is per GPU and look, not per screen: a projector launch (a different   ladder) opens on its held rung only when that grid and scale are on its ladder, else at the   ladder's start as before. An out-of-memory re-ladder still goes through the cap loop. The Air   reading of a real second launch is owed: `docs/plan/needs/47p-7c-2s-launch-air.md`.
- **47p-7c-2x** — **Shipped** 2026-12-19, #1828 (`docs/plan/log/2026-12/19-47p-7c-2x.md`). (S, bug) A real second launch opens at 512 although the memo holds 384 (Clock) or
  256 (Lava Lamp) for the same build, GPU and look. Either the memo is not read when a look is
  applied after launch, or the opening rung ignores it. Find which with the bug page's quality
  lines and make `npm run rungs` cover the path the real app takes.
  - 2026-12-19, #1828: check owed in `scripts/rungs-held.mjs` (see `docs/plan/needs/47p-7c-2x-rungs-below-start-check.md`).
  - 2026-12-20, #1841: the owed check stays in `docs/plan/needs/47p-7c-2x-rungs-below-start-check.md`.
- **47p-7c-2n-b** — **Shipped** 2026-12-21, #1869 (`docs/plan/log/2026-12/21-auto-outside-lag-retina.md`). (S, Claude) *Auto tells the plate's own lag from lag outside it (2026-12-21).*
  The lag verdict tests its own moves down the ladder and, when a walk to the floor buys
  nothing, undoes them and judges only the lag above `lagOutside`. Owed: the MacBook Pro's
  `lagMs` with and without the wall window on the projector (docs/plan/needs).
- **47p-7c-2n-c** — **Shipped** 2026-12-21, #1869 (`docs/plan/log/2026-12/21-auto-outside-lag-retina.md`). (S, Claude) *A fixed quality draws at the screen's dpr (2026-12-21).*
  `ladderTopDpr`, and the readout's `· N% pixels` when the plate draws fewer than the screen.
- **47p-7c-2f** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-step-rates.md`). Classic's misses are not Beat Squeeze. Five alternated Air runs (12-06,
  384² pinned, 30 steps a second, on AC): squeeze on, before and after 2e, 0 misses a
  minute in all four; squeeze off, 556. Earlier runs read the reverse (625/710 on, 0/108
  off). A run misses about none or about 550-700 a minute, whatever the squeeze does; in
  the missing run the app's own CPU was the lowest of the five and Chromium's GPU thread
  was 59% busy (10-30% in the others), mostly in IOSurface scheduling. Next: time each
  frame's GPU completion (onSubmittedWorkDone after each rAF) in both states, read the
  GPU's clock state (does the GPU lower its clock under an average load that the step
  frames then overflow?), and try submitting the step after the frame's present so no
  frame carries a whole step on top of a draw. Chemical Clock's sheet step is 2.7 ms in
  node (exp per cell, two FFTs): a cost to take later if the CPU turns out to matter.
  **Found (12-06, thread 3):** the GPU. Eight runs at 384² pinned with each frame's GPU
  completion timed (`npm run framecost`, now in its quiet window) read the whole GPU 93–97%
  busy (`ioreg`) and every frame done 50–97 ms after its submit, four to six refreshes
  behind: Classic asks 1053 ms of GPU a second (a 15.2 ms step at thirty, about 10 ms of
  drawing at sixty), just over the Air's rate, so whatever else warms the fanless Air (the
  reelreader runners, an ffmpeg, a backup) decides whether it fits (none missed) or not
  (600–1160 a minute). The governor held the rung: at thirty steps a missed refresh owes no
  second step, so its miss share never moved, and the average wandered either side of 22 ms.
  **Shipped:** at the floor, a share of missed refreshes over one in ten (about 200 frames)
  with the GPU over budget gives the next rung (lib/governor.ts, `npm run rungs` replays).
  - 2026-12-25, #2332: 2026-12-25: closed here. Its fix was on main already (`FLOOR_MISS_SHARE` and   `refreshMissShare` in `src/lib/governor.ts`) with its replay in `npm run rungs` ("47p-7c-2f:   Classic on the Air at thirty steps ..."), green on `e017870`; the row only lacked its strike.
- **47p-7c-2l-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-notes.md`). On `origin/main` (`bcc8020c`), `npm run encode -- --owed=h2c2` reads
  `21/22` (`112 B` per dispatch, `128 direct and 65 indirect dispatches a step`): `FAIL H2c-3`
  reads `193 dispatches a thin step against at most 192` (`65` indirect dispatches instead of
  `64`, added by `#1309` / `19ak-38d-2g` dispatching `carryClamped` via `carryPlan`'s indirect
  slot on every thin step). Claude Code / the owner's card decides whether `scripts/encode-solve.mjs`
  `TAIL_TOTAL` moves `198 → 199` (check-owned) or whether `carryClamped` avoids an indirect
  dispatch when no face exceeds the clamp.
  **Audit (2026-12-08, `origin/main` `ae9287e9`):** `npm run encode -- --owed=h2c2` still
  reads `21/22 checks passed` (`128 direct and 65 indirect dispatches a step`, `107 B a dispatch`),
  `FAIL H2c-3` (`193 dispatches a thin step against at most 192`). `clampCarried`
  (`src/gpu/fluid/fields.ts:209-218`, called by `planCarry` at `src/gpu/fluid/passes.ts:1125`)
  records `pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * CARRY_PAIRS)` on the CPU in
  the same compute pass right after `carryPlan`, before `carryCourant`/`carryPlan` execute on
  the GPU (it executes `(0, 0, 1)` workgroups when `clamps` is false, and cannot be skipped
  on the CPU without a mid-step GPU readback stall, while `#1309` already showed in `npm run
  thick` that checking the clamp inside the planned carries is slower). Because `scripts/encode.mjs:136-143`
  counts every `dispatchWorkgroupsIndirect` call, resolving `H2c-3` requires updating
  `scripts/encode-solve.mjs:84` (`TAIL_TOTAL` `198 → 199`) or how `scripts/encode.mjs`
  counts 0-workgroup indirect dispatches. Left with no source or check edits because
  changing checks in `scripts/` belongs to Claude Code / the owner's card (`AGENTS.md`, `docs/handoff.md`).
  - 2026-12-25, #2332: already shipped by #1346 (`d42a7082e`, `19ak-42c`, merged 2026-12-08). When `47p-7c-2l-2` was filed on `bcc8020c` (and audited in #1335 on `ae9287e9`), `npm run encode -- --owed=h2c2` read `21/22` because `H2c-3` failed at `193` against `192` after #1309 added `carryClamped`'s indirect dispatch (`128` direct + `65` indirect). #1346 raised `TAIL_TOTAL` `198 → 199` in `scripts/encode-solve.mjs` (the owner's decision card, 2026-12-08), bringing `npm run encode -- --owed=h2c2` back to `22/22` (`0 mgZero`, `193 against at most 193`), and #1484 (`0578b7eaa`) closed `H2c-2`/`H2c-2b` (the owner kept two V-cycles with no warm start). On `origin/main`, #1716 (`5027c2055`) kept `193` dispatches (`docs/plan/log/2026-12/18-fuse-restrict-plan-53-12d-3b.md:37`: `23/23`), and `sweep.yml` run `51717953009` (`ebcfea6303`, job `159877655210`, 2026-12-25) printed `ok   H2c-3: no mgZero dispatch (the first sweep reads zero), and a thin step that many dispatches lighter — 0 mgZero a step on the two plates, 193 dispatches a thin step against at most 193`, `owed  H2c-2: one V-cycle a projection, and a step at least 150 fewer dispatches than main — 2 and 2 cycles, 193 dispatches against at most 184`, and `23/23 checks passed` (commits between `ebcfea6303` and `b577a741c` only touch bottle, soap film, oil `capFaces`/`capPair`, `layer`/`layerMetres` getters, and garden/grooves `walls`, none active on `encode`'s bare thin-gap dye-drop plate). No code changed and no check was touched; `47p-7c-2l-2` is listed on `Ships:` so the next plan fold closes and archives `docs/plan/47-macro-photography-2.md:141`.
- **47p-7c-2s-a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47p-7c-2s-a-governorsplit.md`). (S, Claude) `src/lib/governor.ts` is 88 KB, past the 40 KB warning: the memo (`StepMemo`, `memo`,
  `loadMemo`, `carry`, `keepHeld`, `openOnHeld`) is the natural first split into a
  `governorMemo.ts` beside it, as a pure move in its own PR.
  - 2026-12-25, #2332: open PR #2197 (`53-2b-1`, draft) also edits `src/lib/governor.ts` (including   near `remember()`) for an unrelated change; whichever merges second will need to rebase/merge   that hunk.
  - 2026-12-25, #2332: 2026-12-25: the split merged while this change waited. `src/lib/stepRates.ts`   stays a module beside the governor, and its one call into the memo's costs was carried to the   governor's `remember()`, in front of `GovernorMemo.remember`.
