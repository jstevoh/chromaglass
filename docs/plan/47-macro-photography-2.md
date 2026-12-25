# 47. The closeup as a macro photographer films liquid (continued)

Part 2 of 2 of §47; it begins at 47p. The section starts in `47-macro-photography.md`.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

The owner asked (2026-11-28, after a brainstorm of who else could use it) for the watch tool
(`npm run watch`, 47v, 47x) to be packaged for public use: liquid and VJ artists, and anyone who
studies how a video looks and moves (film students, editors, colourists, ad teams, video
makers, video QA). It reads look and motion, not content. Its public name is **reelreader**,
under the MIT licence (the owner, 2026-11-28). Five pieces, one PR each, in this
order; the README is `docs/watch.md`, the plugin's layout `docs/watch-plugin-plan.md`.

- **47p-7a** the open reelreader items (47p-3b, 47p-3c, 47p-4b, 47p-5c to 47p-5i, 47p-6c to
  47p-6f, 47x-6b, 47x-9, 47x-17, and 47x-16's bands, whose quarantined check stays here; and 47p-5j, written here after the move, to carry over) now live in jstevoh/reelreader's PLAN.md under the same
  ids; work on them happens there. What stays here is ChromaGlass's side: the owner's ratings
  for 47x-15, the settings map, and our films as references.
- **47p-7c** adopt 0.3.7's new reads, each its own thread (ranked in the owner's 0.3.5 findings
  and the 12-06 uses scan): the real-show benchmark and compare first, then the frame-cadence
  read on our takes, lurch and motion p90 and dead stretches, `--metrics-only`, sound in before
  and after.
  - **47p-7c-2** every launch look under the jitter bar on the owner's Macs: the
    first table is the before; each look over it is a V1 item of its own, named by where its
    hitches come from (the page missing refreshes, the step clock with the page on time, or the
    recorder). Then the same take from the Mac app (Electron, the rehearsal's) and the native
    app's recorder (13-native-5), since a show plays there and not in a test Chromium.
    - **47p-7c-2l** (`V1`, `S`, Air): the 2i reading on a real GPU, once "Keep Classic at 384² on
      the Air" (47p-7c-2g) has freed the Air: under the film lock, `npm run jitter` on the six
      looks, then `npm run jitter -- --capture submit`, then `-- --twin-beside`, alternated
      twice. Adopt `captureStream(0)` + `requestFrame()` in `useRecorder.ts` (and change its
      macshell-live line with it) only if the submit takes read fewer hitches a minute on the
      looks and the twin at the same `GPU done`; otherwise record why and leave the timer.
      - *Audit note (`#1308`):* `47p-7c-2i`'s cloud/check part shipped in `#1304` (`979b541a`); if the Air reading adopts `captureStream(0)` + `requestFrame()` in `useRecorder.ts`, driving `track.requestFrame()` after `device.queue.submit(...)` (`src/gpu/stage.ts` / `src/components/LiquidVisualizer.tsx`) also needs a cross-domain hook (`src/lib/frameTaps.ts` ↔ `src/hooks/useRecorder.ts` or `src/app/useRecording.ts`) and paused/proxy/watermarked paths (`paintAgain` / `watermarkRaf`) kept pumping.
      - 2026-12-18, #1719: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-18, #1772: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #1782: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
      - 2026-12-18, #1792: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #1792: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
      - 2026-12-18, #1822: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #1822: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
      - 2026-12-18, #1937: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #1937: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
      - 2026-12-18, #2006: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #2006: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
      - 2026-12-18, #2097: Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute   classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /   277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8   and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
      - 2026-12-19, #2097: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.   Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,   oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain   578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.   Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6   (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.   The need stays.
    - **47p-7c-2j** (`V1`, `S`): cut `ferro-paint` (`74.3 ms` p50 / `158.2 ms` p90) and `lava-lamp`
      (`26.3 ms` p50 / `96.8 ms` p90) per-frame GPU completion under one 16.7 ms refresh so neither
      async `rAF` nor `captureStream` falls 2–8 frames behind submission.
      **Tried 2026-12-10 (#1396, branch `antigravity/feed-47p-7c-2j-ferro-lava-frame`, closed
      unmerged as a WIP after CHANGES 12-10):** cached phase field once a step, 8×8 tiles with
      empty-tile exits in the phase/split/mix kernels, fused `bodyPartition` outputs, lazy
      `phaseRelax` reads, early exits in the plate passes. Its own Left list stood open:
      `heatAdvectSub` tiling slowed Ferro Paint's carry heat 1.28 → 1.84 ms/step (revert it),
      Lava Lamp's `framecost` at 384²/30 never finished, `npm run standing` read 4/5 and
      `carryheld`'s Courant line was undiagnosed. Failed there: 16×16 tiles (`splitSubTiled`
      1.61 → 1.97 ms, `phaseMu` 3.78 → 4.24 ms on the M4) and tile barriers on four-neighbour
      kernels without many empty tiles (`heatAdvect` 1.19 → 1.86, `surfaceAdvect` 1.61 → 1.98).
      Next try starts from that branch's kept kernels, one at a time, each with a `framecost`
      A/B against main on the MacBook Pro under maclock.
    - **47p-7c-2d** (2026-12-06, the probe, PR #1292): `npm run framecost` reads where a look's
      missed refreshes come from (rAF stamps and the app's rAF cost, GPU passes, stage split,
      a Chromium trace, a Record-button take, every pass timed with `--allpasses`). Mac only.
    - **47p-7c-2f** Classic's misses are not Beat Squeeze. Five alternated Air runs (12-06,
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
    - **47p-7c-2g** Classic at 384² on the Air is about 5% over the GPU even when nothing else
      runs; the fix gives up the grid. To keep 384² there instead, cut the frame's GPU work:
      the drawing at sixty redraws a field that changes thirty times a second (plate 6.3 ms,
      surface height 1.9, slosh 1.7 every frame), and the step's mix (3.4), surface height
      (3.4) and dye advection (3.1) lead it. Runs 5 and 8 also read the squeeze stage at
      15–17 ms a step once (0.2 normally): find what made it.
      **First part shipped (2026-12-07):** the derive (each field's neighbourhood at the grid's
      size) and the caustic trace ran on every frame, so at thirty steps on sixty hertz every
      other one redrew the same bytes; they now run only after a write, as the pack does
      (H2c-9), keyed also on the uniforms the derive's WGSL reads (`deriveKept`, plate.ts).
      `npm run framereads`: 120 layer derives to 30, 60 traces to 30, pictures equal to a
      fresh plate's. **Air timing (2026-12-07, 3 alternated pairs, Classic `rung=3&steps=30`,
      384² confirmed, AC, under the film lock):** GPU time per frame fell in every pair,
      stepping frames 27.8 → 22.7 ms and drawing frames 18.4 → 14.0 ms (medians, mean of 3),
      whole-GPU busy 90 → 88%; the display pass 3.86 → 3.24 ms (`--allpasses`). Misses per
      minute did not follow (282 → 239 mean, runs swing 36–566 over the session), and every
      stepping frame still ends after the 16.7 ms refresh, so 384² is still over the Air:
      the step itself is next (47p-7c-2g-2).
    - **47p-7c-2g-2** The squeeze stage is the largest in the Air's step. Under `--allpasses`
      the after build read 12.58 ms a step in all six samples (equal to two decimals, while its
      per-frame share moved 6.4–6.6 ms: a stuck reading or a real constant cost), and the before
      build flipped between 0.13 ms and 9.8 ms (those frames ran 35–47 ms); survey run 8 read
      12.8. Find which it is, then cut the stage's cost without changing the physics; mix
      (2.9), surface height (2.9) and dye advection (2.9–3.7) follow it.
      **Second part shipped (2026-12-09, from Antigravity's #1326, landed with a Claude review):**
      the canvas keeps its finished picture and a frame with no write and no display word
      changed draws it through a blit instead of the display (`keptFrame`, `displayKept`,
      plate.ts); the squeeze stage is not opened when it has nothing to dispatch (the stale
      12–17 ms Metal reading: an empty pass's timestamps, and the profiler now marks a label
      seen only on a valid reading); `filmReach`/`filmSqueeze`, the oil's 5×5 hand-over scan and
      `mixSmooth` (a shared tile) do the same sums with less work. `npm run samelook`: 6 looks,
      0.00% of pixels differ; `npm run wgsl` 281 shaders. No check reached the blit (a blit
      that drew nothing left `framereads` at 27/27): three lines added, 30/30, and the same
      blank blit fails two of them. Owed: the Air timing of this build (47p-7c-2g-3).
    - **47p-7c-2g-3b** Follow-up to `47p-7c-2g-3`: measure `KEPT_BYPASS_STREAK` (on vs off) on the
      MacBook Pro at 120 steps on 120 Hz (`--display native`, HDR), and add the `framereads` check
      (Claude Code) that consecutive step-and-draw frames bypass and release `keptFrame` while a
      non-step frame resumes it.
      **Audit (2026-12-09, `origin/main` `3b040aa9`):** `47p-7c-2g-3` shipped in `#1381`
      (`2a2814a5`, `src/gpu/plate.ts:127,911-945,1131-1139`, `KEPT_BYPASS_STREAK = 8` and
      `releaseKept()`) and `npm run framereads` passes `30/30` on Metal. Left with no source or
      check edits for two blockers: (1) this machine is the 60 Hz MacBook Air (`Mac16,12`, M4,
      `2560 x 1664 Retina`), not the 120 Hz ProMotion HDR MacBook Pro needed to measure 120 steps
      on 120 Hz (`--display native`, HDR); and (2) adding the `framereads` check in
      `scripts/framereads-owed.mjs` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    - **47p-7c-2k-2** `npm run framereads` (`scripts/lab-plateframes.ts` `freeze` /
      `scripts/framereads-owed.mjs`) did not catch the invalid `"plateframes freeze"` command
      buffer because `freeze` logged `[lab] gpu error` without failing a check line; add a
      check (Claude Code) that `freeze` records no validation error and copies non-empty
      fields.
      **Audit (2026-12-08, `origin/main` `bcc8020c`):** `47p-7c-2k` shipped in `#1323` (`cec46573`,
      `src/gpu/fluid/passes.ts:772` `FIELD_USAGE`), and `npm run framereads` passes `23/23` on Metal
      with zero `[lab] gpu error` lines, while `scripts/lab-plateframes.ts:122-136` `freeze()` still
      has no `validation` error scope or byte check and `scripts/framereads-owed.mjs:188` asserts
      neither (nor is `viewTex` in `scripts/mutants.json`). Left with no code or check edits because
      adding/editing checks in `scripts/` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    - **47p-7c-2l-2** On `origin/main` (`bcc8020c`), `npm run encode -- --owed=h2c2` reads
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
    - **47p-7c-2n** (`V1`, `S`, 2026-12-07) Lava Lamp stuttered on the owner's new 120 Hz Mac: the
      governor took 1024² at sixty steps and held it with frames done 47.5 ms after their submit (p50,
      five and a half refreshes), the GPU 94% busy and 1745 refreshes a minute missed, while its
      average frame read 8 to 16 ms (`npm run framecost`, the Mac's first baselines). Cause: its GPU
      budget was a 60 Hz frame's 9 ms on every screen at sixty steps and below, so on 120 Hz a
      frame's 6.4 ms predicted cost (77% of the GPU) read as room. **Built (this PR):** the budget is
      the same 54% share of the screen's refresh on every screen (4.5 ms at 120 Hz, 9 at 60 as
      before), and the GPU's own lag behind its submits (`queue.onSubmittedWorkDone`, one probe in
      flight, `src/gpu/gpuLag.ts`) steps down past 2 refreshes and blocks a climb past 1.5. `npm run
      rungs` 171/171 (Lava never takes 1024² on the Mac's measured costs, Chemical Clock still
      does; 6 lines red on main); the 120 Hz controls now hold calm plates to their 60 Hz moves up
      to the first their GPU cannot draw at that refresh. **Measured** on the new Mac (120.5 Hz panel,
      1440×900 at one pixel, unpinned): Lava 0 refreshes missed a minute (was 1745), GPU lag 5-8 ms,
      device 47%; Chemical Clock 0; Classic 512² 0. The debug status now carries the governor's
      moves and, when the climb clock runs out with nothing taken, why (`trail`; framecost prints
      it). Both looks hold 512², not the 768² the replay expected: see 47p-7c-2r.
      - 2026-12-21, #1869: The Lava Lamp fix still holds; its 47.5 ms fed-lag case still sinks, rightly,   because there the plate's own work is what is fed.
      - 2026-12-21, #1937: The Lava Lamp fix still holds; its 47.5 ms fed-lag case still sinks, rightly,   because there the plate's own work is what is fed.
      - 2026-12-21, #2006: The Lava Lamp fix still holds; its 47.5 ms fed-lag case still sinks, rightly,   because there the plate's own work is what is fed.
      - 2026-12-21, #2097: The Lava Lamp fix still holds; its 47.5 ms fed-lag case still sinks, rightly,   because there the plate's own work is what is fed.
    - **47p-7c-2o** (`V1`, `S`, 2026-12-07) `npm run jitter`'s control on a 120 Hz screen: the take is
      captured at 60 a second, so a planted miss of one 120 Hz refresh is half a captured frame and
      no read can see it (the new Mac found 0 of 3), and the twin control read 22 hitches a minute
      with a 39% clock there. **Built (this PR):** the control reads the page's refresh first and a
      planted miss leaves one captured frame's refreshes undrawn (two at 120 Hz). The new Mac then
      found 1 of 3 (the clean control clean): two undrawn refreshes at 120 Hz hold the canvas three
      refreshes, which a 60 a second capture can land either side of; try leaving `2 × per - 1`
      undrawn (a repeat at either capture phase) before anything else. **Owed:** `npm run
      jitter -- --control` and the full run on the new Mac; if the twin is still over the floor
      there, try the twin at `captureStream(0)` + `requestFrame` per paint, else run that Mac's
      baselines with its display set to 60 Hz and say so on the table.
      **Per-Mac (50h-5 PR):** on the MacBook Pro the control now plants three refreshes (`2 × per
      - 1`, as above) and sets the clean take's one-refresh wobble aside (`scripts/macbars.mjs`);
      the cause of the wobble is 47p-7c-2v.
      **Audit (2026-12-08, `origin/main` `ae9287e9`):** checked `#1316` (`6b64ea80`) and
      `scripts/jitter.mjs:278,304,310-312`: `controlPage` still sets `skip = per - 1` and
      records with `captureStream(60)` by default. On this 60 Hz Mac (`59.5 Hz`, `per = 1`, where
      `2 × per - 1` is still `1`), `npm run jitter -- --control` passes cleanly (`0.0/min`, 3 of 3
      planted 1-refresh misses found) and `npm run jittermarks` passes all checks. Left with no
      code or check edits: `npm run jitter -- --control` is a check in `scripts/checks.json`
      (`tools` shard), so editing `scripts/jitter.mjs` belongs to Claude Code (`AGENTS.md`,
      `docs/handoff.md`), and testing `2 × per - 1` or the twin's `captureStream(0)` fallback
      requires the 120 Hz Mac.
    - **47p-7c-2p** (`V1`, after 2n's Mac reading) On a 120 Hz screen at sixty steps every image is
      drawn twice, and the second draw is half the GPU a heavy look spends (Lava at 1024²: 120 × 2 ms
      of drawing beside 60 × 12.8 of steps). Since 2n a plate whose drawing does not fit 120 times a
      second gives up its rung there. The look-first lever is to draw at the step rate instead
      (the draw gate's ambient pacing, 60 draws a second) before any rung, keeping the pointer and
      camera moves at 120 only where they fit; a governor lever beside the step rate, replayed in
      `npm run rungs` against the 60 Hz moves.
      **Blocked on check ownership & cross-domain seam (2026-12-08 audit on `ae9287e9`):** no
      source or check code changed here. (1) `npm run rungs` (`176/176`) has no red or `--owed`
      check for `47p-7c-2p`; instead, `scripts/rungs-120.mjs` (`fitsShare`, `upToFit`, lines
      230–237, 282–285, 350–358, 406–415, 455–458) asserts the `47p-7c-2n` rule that `light`
      at 120 Hz stops at `512²@1` (120 steps/s) rather than climbing to `512²@2` at 60 draws/s
      and `mid` stays under the 4.5 ms 120 Hz share, and `replayAt` (`scripts/rungs-120.mjs:130–165`)
      does not wire any governor draw-pacing lever into `DrawGate`. Claude Code must write/update
      the `scripts/rungs-120.mjs` checks first (`AGENTS.md`, `docs/handoff.md`). (2) Wiring a
      new draw-pacing export from `QualityGovernor` (`src/lib/governor.ts`) to `DrawGate`
      (`src/lib/drawGate.ts`) crosses into `src/components/LiquidVisualizer.tsx` (`drawGate` at
      `:2037`, `:2070`, `:3818`; `governorRef` at `:1086`, `:3592`) and `src/engine/debug.ts`,
      and needs a decision on how pointer/camera moves hold 120 Hz where they fit alongside
      `47p-7c-2r` (`#1328`, where Lava's `1024²` step measured `24 ms` on the MBP so `1024²`
      no longer fits even at 60 draws/s, making Retina/4K/draw-bound plates like `47p-7c-2q` the
      primary target).
    - **47p-7c-2r** (`V1`, 2026-12-07, found by 2n's Mac reading) On the new Mac the governor opens
      Lava and Chemical Clock at 512² and never climbs, though 768² holds for both (pinned, 60 s:
      0 refreshes missed quiet and while recording; Lava GPU work 4.2-4.8 ms of a 4.48 budget, lag
      ~10 ms, device 64%; Clock work ~3.0, device 48%). 1024² holds for neither (Lava work 20-26 ms,
      825 missed a minute; Clock clean quiet but 854 a minute while recording). The gate is the
      climb's prediction (`workAt`), which scales a step by the cells: from 512², 768² predicted
      5.61 ms for Lava (step 4.28, draw 0.71) and 5.41 for the Clock (step 3.64, draw 1.22), against
      measured steps 512→768 ×1.8 (Lava) and ×1.0 (Clock), not ×2.25, and 768→1024 ×5.6 and ×2.7
      (a big GPU's cost is part fixed per pass and part cache, not cells alone). Fix to build: the
      governor keeps each grid's measured step and predicts from it where it has one; a never-tried
      rung may be tried while the GPU's work is well under its budget (a share to set from these
      runs); and a rung whose settled work comes out well over the budget is left at once as a
      failure, so a wrong guess costs one settling period and is not retried on the same costs.
      Replay the Mac's measured costs in `npm run rungs` (Lava and Clock end at 768², neither parks
      at 1024²) and keep every Air line. Then the same on the Retina and projector displays (2q).
      **Built (this PR):** the governor keeps each grid's step as it stood once settled (`stepAt`,
      kept at the end of the settling and again on leaving) and prices a climb to a measured grid at
      that; a grid never measured is tried when the plate's work is under 0.75 of the budget and
      its cells price it under 1.4 (Lava 768² from 512² 1.25, the Clock's 1.21; Lava's 1024² from
      768² 1.7, never tried); a rung above the opening one whose work stays over 1.2 of the budget
      for 1.5 s after its settling goes back (`'over'`), the grid and not the step rate, and its
      measured step keeps it from being tried again; a step on the current grid that moves more
      than 35% from the one kept (a new look, a layer on) lets every grid's measurement go. `npm
      run rungs` 174/174, three new lines in `scripts/rungs-measured.mjs` replaying each grid's
      measured costs, lag and misses (red on main: both stay at 512²): Lava 512²→768² at 10.5 s
      and stays; the Clock 512²→768² at 10.5 s, tries 1024² at 21 s, back at 25 s (3.5-4.0 s
      there), never again; a lighter look after the Clock gets 1024² back. Then, after the
      check-skeptic (one 10 ms hitch in the step's timing wiped the memory): a drift must hold 3 s,
      the try gate reads draw + step × rate × frame (the average frame swings ±0.3 ms at 120 Hz),
      0.75/1.4 → 0.9/1.6 from the Mac's recorded range, and the replay carries ±10% scatter and a
      hitch every 10 s for 600 s. **Measured on the MBP** (39b26ae, framecost `--settle 40`,
      ~/cg-scratch/climb-2r/run1): Lava quiet 512²→768² at 101.6 s, then 0 misses at 768² (87 in
      the window, all one 724 ms freeze at the climb itself: 47p-7c-2t); Lava recording held 512²
      (its 512² step read 5.74 ms recording, so 768² priced 7.84 of 4.54, 1.73, over the 1.6 cap);
      the Clock quiet 512²→768² (24 s)→1024² (34.8 s)→back `over` at 61.6 s and held 768² with
      1024² priced at what it measured, 0 misses; the Clock recording tried 1024², fell behind,
      and the GPU-behind rule gave up sixty steps (`1024²/30` for 33 s, 143 misses a minute). Fixed
      in the same PR: on a rung above the opening one, a GPU behind its submits gives back the
      rung it climbed from, not the rate (not for a busy tab, whose rate is still the free thing:
      rungs.mjs's control); replayed as "Chemical Clock, recording, behind at 1024²" (red without
      it: `dropping 1024²/30`). **Second MBP run** (b3e78ee, run2): quiet, both end 768²/60 with
      0 misses (GPU 56% Clock, 68% Lava); the rate never left sixty. Recording, both climbed into
      the recorder's start (100-140 ms frames for about 3 s) and ended at 512²: the Clock left
      768² `over` at 36 ms of work, a transient, and then priced 768² at 14.4 ms for the session;
      Lava tried 1024² from 768² (priced 1.41 of the budget, 4 s at 19.7 ms). Fixed in the same
      PR: a drift must hold 5 s, past the recorder's start; an untried grid is tried only from the
      opening rung (Lava's 512²→768² and 768²→1024² price the same 1.4-1.7, so the cells say
      nothing past one rung), and that one rung is tried again on its cells' price when its
      retry clock runs out, measured or not, so a transient reading does not shut it for the
      session (`npm run rungs` "a 768² left on a transient", red without it: ends 512²). With
      that the 46e-4 mid plate is back on its share. **Third MBP run** (80ef458, which kept a
      visit's lowest step instead): all four phases ended 768²/60 with 0 misses, no long frames,
      neither look on 1024² recording; but the lowest step priced the Clock's 1024² at 4.18 of
      4.48 (it left at 6.3: its cost there grows over the visit), so it would be back at every
      retry, and the step at leaving is kept again. **Fourth MBP run** (4c02b1a, settle 120 s):
      Lava quiet 768² 0 misses; the Clock's 1024² was retaken at its retry clock (measured step
      priced 4.41 of 4.48 with that moment's drawing) and left again, a 217 ms frame and 83
      misses; Lava recording left 768² `over` at 5.4 ms (1.2) without a miss. Fixed in the same
      PR: a measured grid the plate has left is retaken only under 0.85 of the budget (`RETAKE`),
      and the first rung's cells-price retry only follows a leave more than 2 times over
      (`SUSPECT_OVER`, the recorder's start was 8). `npm run rungs` 176/176 (the retake line red
      without `RETAKE`). Open from that run: 47p-7c-2u. **Fifth MBP run** (d20f3e3, settle 120 s):
      0 misses in all four phases, no long frames, sixty steps throughout; the Clock held 768²
      quiet and recording and never retook 1024² (measured 4.72-5.48 of 4.48); Lava recording
      768²; but Lava quiet held 512² for 200 s, its 512² step reading 5.8-6.2 ms that run (3.6-4.3
      in others) so 768² priced 7.76-8.30 (1.73-1.85), over the 1.6 try cap. `EXPLORE_OVER` 1.6
      → 2: with tries only one rung above the opening one, the cap no longer guards Lava's 1024².
    - **47p-7c-2s-a** (S, Claude) `src/lib/governor.ts` is 88 KB, past the 40 KB warning: the memo (`StepMemo`, `memo`,
      `loadMemo`, `carry`, `keepHeld`, `openOnHeld`) is the natural first split into a
      `governorMemo.ts` beside it, as a pure move in its own PR.
    - **47p-7c-2t** (`V1`, 2026-12-08, found by 2r's MBP run) A rung change freezes the plate: Lava Lamp's
      climb 512²→768² on the new Mac was a 724 ms gap (one 729 ms animation frame, the GPU's work done
      745 ms after its submit), 87 refreshes in one go. Every rung move pays it, and 2r makes more of
      them (the Clock moves three times in its first minute). Find what the 0.7 s is (pipelines
      rebuilt for the new size, the regrid copy, textures allocated) with `npm run framecost`'s trace
      across a pinned move, and make a move cost a frame: build the new grid's resources beside the
      old one and swap. Bar: no gap over 2 refreshes at a move.
      **Built (this PR, `npm run gridmove`):** the 0.7 s was compiles first. A move carries the plate
      with `takeOver`, which projects the carried flow with the old plate's projection; a thin plate
      (every look) never runs it in a step, so `prepare` stopped building it for a thin opening, and
      the first move of every show compiled eleven pipelines on its frame (the lab: the old way builds
      all eleven at the first move, the Air's app the same, 11 on every first move under `?swap=0`).
      Now they are built behind the show (`gpu/fluid/move.ts`), and the new solver is built beside the
      playing one and the plate carried across once the GPU has made it (`engine/solverSwap.ts`, one
      layer at a time; an allocation that fails leaves the old solver playing). Physics unchanged.
      **Measured on the Air** (d49bf81, Lava Lamp and Classic, 60 Hz): 256²↔384² every move 1.01
      refreshes, nothing built on the frame, 25/25 (the old way builds the 11 there, gaps 1.01 on a warm
      shader cache: the stop is the cold-cache case the new Mac hit); 384²↔512² cannot be judged on
      the Air, which does not hold 512² (settled gaps 3 to 6 refreshes, the GPU process waiting on a
      full queue, `WaitForCommandsToBeScheduled`), and the check fails naming the grid rather than
      pass. Owed: 47p-7c-2t-b.
    - **47p-7c-2t-d** (`V1`, 2026-12-09, split from 47p-7c-2t-c) Only if 47p-7c-2t-b on the
      120 Hz MacBook Pro still finds a gap at the swap frame: skipping `project()` on a Thin Gap
      carry (`takeOver`), which changes the carried flow and requires a Claude check asserting
      that the thin solve's first step leaves the same field (and updating `gridmove`'s lab
      expectation).
      - *Not needed (2026-12-11):* the MacBook Pro's headed read above finds no gap at the swap
        frame at 512²⇄768² on either look (1.35-1.43 refreshes, bar 2.5), so `project()` stays
        on the Thin Gap carry. Reopen only if a plugged-in headed read finds one.
      - *Audit (2026-12-10, `origin/main` `6ea7eb51`; no source or check code changed — awaits
        `47p-7c-2t-b` MBP reading and Claude Code check/brief):* (1) *Prerequisite gate
        unmet:* `47p-7c-2t-b` (`npm run gridmove -- --grids 512,768 --looks
        lava-lamp,chemical-clock` on the 120 Hz MacBook Pro) is still open (`#1404` `Left:`
        and lines above); this machine is the 60 Hz MacBook Air (`Mac16,12`, `M4`,
        `1920 x 1080 @ 60.00Hz`), which cannot hold `512²`/`768²` at refresh. (2) *Check
        ownership & missing red check (`AGENTS.md`, `docs/handoff.md`):* `takeOver`
        (`src/gpu/fluid/inputs.ts:1393-1408`) unconditionally runs `this.project(pass)` after
        `carryArea` on `carry.vel` (`FieldCarry` at `inputs.ts:1346-1371` does not carry
        `thinLive`, and `FluidCore.clear()` leaves `this.thinLive = false` before `takeOver` in
        `src/sim/fluidSimulation.ts:611-612`). Skipping `this.project(pass)` on a Thin Gap
        carry changes the carried velocity field before the first thin step (`thinProject` in
        `src/gpu/fluid.ts:945`), has no red Claude check on `origin/main` asserting that the
        thin solve's first step leaves the same field, and directly breaks
        `scripts/gridmove.mjs:216-221` (`labHalf`), whose control asserts that `moveWay.ahead`
        false builds all 11 `TAKE_OVER_KEYS` (`src/gpu/fluid/move.ts:26-30`) projection
        pipelines on the first move's frame and that the show asks for 11 more pipelines than
        the control.
    - **47p-7c-2t-e** (`V1`, 2026-12-10, found in Antigravity's #1415) `npm run gridmove`'s app
      half on the 60 Hz Air read 11/15 on main `6ea7eb51`: the steady hold at 256² and 384²
      took 7.0–8.0 refreshes a move against the bar's 2.5, where #1339's Air run read 1. One
      reading, by a run that may have shared the GPU: rerun it on the Air under maclock, and if
      it holds, bisect #1339..`6ea7eb51` (#1404's clear slices are the first suspect).
      - *Audit (2026-12-10, `origin/main` `d88b539c`; no source or check code changed — check
        ownership blocker in `scripts/gridmove.mjs`):* (1) *Rerun under `maclock` holds, and
        `#1339` fails identically (no regression in `#1339..6ea7eb51`):* on the 60 Hz MacBook Air
        (`Mac16,12`, `Apple M4`, `28E850` `1920 x 1080 @ 60.00Hz`) under `maclock`, `npm run
        gridmove -- --no-build` read `11/15 ok` on `origin/main` (`d88b539c`: `to 384²` `100 ms`
        / `6.02` refreshes, pre/settled `7.03`/`8.03`; `to 256²` `100 ms` / `6.02` refreshes,
        pre/settled `8.04`/`8.03`; `built on the frame: none`; `--trace` `133.4 ms` / `8.04` and
        `116.6 ms` / `7.02`, with `IOSurfaceImageBacking::WaitForCommandsToBeScheduled::Dawn` at
        `349.6 ms` and `243.4 ms`) AND also read `11/15 ok` on `#1339` (`8e04983a`: `to 384²`
        `116.7 ms` / `7.03` refreshes, pre/settled `8.04`/`8.04`; `to 256²` `133.3 ms` / `8.03`
        refreshes, pre/settled `8.04`/`8.04`; `built on the frame: none`). `#1404`'s clear slices
        are not the cause; `main` deploy `48617939968` (`d88b539c`) also passed `npm run gridmove`
        on the MacBook Pro runner (`16.7 ms` / `16.8 ms`, `1.01` refreshes). (2) *Root cause is
        headless Chromium on macOS (`scripts/gridmove.mjs:239`):* on the same Air under `maclock`
        (`lava-lamp` `256² → 384² → 256²`, `1280×800`), headed (`headless: false`) holds `pre 1.2 /
        move 1.21 / steady 1.21` (`256² → 384²`, `upMs 113.8`, `18.6 ms`, `60 steps/s`, `solver
        step 8.31 ms`) and `pre 1.21 / move 1.17 / steady 1.21` (`384² → 256²`, `upMs 113.4`,
        `18 ms`, `60 steps/s`, `solver step 6.90 ms`), whereas headless (`headless: true`, what
        `scripts/gridmove.mjs` uses) throttles to `pre 8.03 / move 6.02 / steady 8.04` (`21.44 ms`
        solver step, `15.7 steps/s`) and `pre 8.04 / move 8.04 / steady 8.03` (`12.27 ms` solver
        step, `13.8 steps/s`). Unlike `scripts/jitter.mjs:147-149` and `scripts/framecost.mjs:39,68`
        (headed on `darwin` because headless Chromium paces `requestAnimationFrame` by its own
        timer), `scripts/gridmove.mjs` is headless and is check code owned by Claude Code
        (`AGENTS.md`, `docs/handoff.md`).
      - *2026-12-11:* `npm run gridmove -- --headed` added (a window, paced by the display); CI
        stays headless, since the MacBook Pro runner reads 1.01 there. Open: the Air's hand run
        with `--headed` against the 2.5 bar; whether CI's Mac lane should be headed too waits on
        one green Mac run with it (a headed window on the runner is unproven).
    - **47p-7c-2v** (`V1`, 2026-12-08, found by 50h-5) The Record button's takes on a 120 Hz
      screen are uneven on their own. Chromium's canvas capture at `captureStream(60)` keeps a
      paint only if a sixtieth of a second has passed since the last it kept; at 120.5 Hz two
      refreshes are 16.6 ms, a hair under, so it keeps every second paint or every third, and a
      clean 2D control's 60 fps file has intervals of 16.6 and 24.9 ms (clock 20-21%, 8 to 27
      one-refresh gaps in 12 s on the MacBook Pro, CI 8e04983 and ce4a1bd). A plate take there
      carries the same wobble before the app adds any. Try capture at each kept paint
      (`captureStream(0)` + `requestFrame` on every second refresh, by the refresh clock), or
      capture at the screen's own rate, and read the control's clock under 5% on that Mac.
      **Audit (2026-12-09, `origin/main` `3b040aa9`):** no source or check code changed here.
      (1) `feed-COMMON.txt` freezes Record ("never touch desktop/, mac/, the stream or Record").
      (2) `scripts/macshell-live.mjs:169` (`npm run macshell -- --core` in `scripts/checks.json`)
      requires `src/hooks/useRecorder.ts:309` to call `captureStream(fps)`, and `controlPage`
      (`scripts/jitter.mjs:292`, `npm run jitter -- --control`) is check/harness code under
      `scripts/` owned by Claude Code (`AGENTS.md`, `docs/handoff.md`). (3) Driving
      `track.requestFrame()` from kept WebGPU paints requires a cross-domain export between
      `src/hooks/useRecorder.ts` and `src/lib/frameTaps.ts` / `LiquidVisualizer` (`#1308` note
      under `47p-7c-2l`), while capturing at 120 Hz instead of `options.fps = 60` changes
      output frame rate semantics (an owner decision). (4) This Mac is the 60 Hz Air (`M4`,
      `59.5 Hz` measured; `npm run jitter -- --control` clock `4.4%`, `674.2/min`, worst
      `18.3 ms`), not the 120 Hz MacBook Pro (`M5 Max`) needed to read the `< 5%` clock bar.
    - **47p-7c-2w** (`V1`, the owner, 2026-12-12: on the 120 Hz MacBook Pro the plate keeps "switching
      to lower performance", "pixelated"; "stay in the highest resolution as much as possible") **Built
      (this PR).** Cause: at sixty steps a 120 Hz screen drew each of the liquid's images twice, and
      the governor's 120 Hz line (4.47 ms of every 8.3, 53-5b-3) paid for both drawings, at two pixels
      on the Retina screen four times a one-pixel drawing: Lava Lamp and Chemical Clock sat at one
      pixel (2q's Retina rows), and spare room went to 120 steps a second, never to the pixels. Fix:
      the show's draw gate (`imageGate`, lib/drawGate.ts) draws each image once on a 120 or 240 Hz
      screen while the solver steps sixty or fewer (`?steps=` read as the loop reads it), so the
      governor is fed 60 Hz frames and prices the plate against 11 ms; every refresh while a take
      records (`holdEveryRefresh`, until 2v), at 120 steps, on 60/90/144/165 Hz, and with
      `?draws=every`. Checks: `npm run rungs` (rungs-images.mjs, three lines), `npm run toprung` (the
      Mac: share of each look's time at 768² and at two pixels, both ways). MBP numbers (`npm run toprung -- --seconds 60 --shots`, 1344dab, built-in
      Retina at 120.5 Hz, 2026-12-12; window 1512×826 of 1512×993 points, not quite fullscreen): share
      of 60 s at two pixels, main's way → once an image: Chemical Clock 0 → 100 % (768² 96 %), Poster,
      1969 0 → 100 % (768² 100 %), Lava Lamp, Ferro Paint and Acid Trip 0 → 100 % (512²), Oil & Water
      0 → 3 %, Classic, Splodascope, Clock Glass and Galaxy 0 → 0 %; drawn 120.0 → 62.7 to 69.2 a
      second; no quiet-window miss either way (`npm run framecost -- --display native`, three looks).
      Main's way held every look at one pixel with its average work 2.6 to 4.2 ms of 4.47 (the 2x rung
      priced 13 to 24 ms against 11, its drawing four times the one-pixel one). Classic ended at 256²
      once an image against 384² main's way: two `carry` moves (27.7 s, 39.5 s), the thin gap's capped
      carries, not the GPU (`npm run framecost` once an image held it at 384², one carry move): 2w-d.
      Gives up: 120 steps a second on a 120 Hz screen (46e-4) is no longer offered while images are
      drawn once. Open: **47p-7c-2w-a** offer 120 steps again on top of the top rung, drawing every
      refresh only once the 120 Hz line fits there; **2w-b** read 13-native-120c (133.5 frames a second
      counted) and 120d (30 steps against Chromium's 61) again in the native app after this, since a
      second callback in one refresh and a doubled drawing are both what this gate turns down;
      **2w-c** a rung between 512² and 768² at two pixels, so a look that misses 768² by a little is
      not sent to 512².
      **2w-d** (2026-12-12, from 2w's MBP run) The other half of the drops is not the GPU: Classic,
      Oil & Water, Splodascope and Clock Glass leave 512² and 384² on `carry` moves (the thin gap's
      fastest face more cells a step than the carry takes, 53-2), both ways. A finer grid is more cells
      a step at the same flow, so the carries cap first at the top. Carry in more substeps at a fine
      grid (52-13a-1's substeps, priced as work) instead of giving the grid up, so the governor trades
      GPU time for the grid and not the grid for the flow.
      **2w-e** (2026-12-12, same run) Galaxy (a one-pixel drawing 2.8 ms), Clock Glass and Splodascope
      cannot draw at two pixels in 11 ms (2x priced 13 to 14 ms): a 1.5-pixel rung (2.25 times the
      pixels, not four) between 512²@2 and 512²@1, and the plate's drawing cost per look read
      (`npm run framecost` passes) for what makes Galaxy's four times Classic's.
      Built (this PR, the Galaxy half): the passes read on the MBP (`framecost --display native
      --query rung=1|2`, ~/cg-scratch/galaxy-2we): Galaxy is not four times Classic's to draw at
      two pixels, and its two pixels are not four times its one. Pinned at 512²@2 it did 8.4 ms of
      GPU work a frame (plate 4.16, particle splat 0.82, the two layers' steps 3.38) with no refresh
      missed in 24 s; at 512²@1, 6.2 (plate 1.96). The drawing went 2.75 → 4.98 ms, 1.8 times, so
      pricing the pixels at four (14.4 of 11) was the whole fault. The governor now keeps each
      rung's drawing as measured (`drawAt`, by grid and pixels, this look's only) and tries the one
      rung above the opening one that only adds pixels by the untried grid's rules (`EXPLORE_UNDER`,
      `EXPLORE_OVER`), only where each drawing is an image (sixty steps, through the image gate or on
      a 60 Hz screen); a pixel rung it leaves does not count its grid left. `npm run rungs` lines
      47p-7c-2w-e (scripts/rungs-pixels.mjs): Galaxy climbs to 512²@2 at 10.5 s and holds ten
      minutes; a look whose drawing really is four times tries once and is back in 4 s; neither at
      90 Hz nor drawing every refresh is it tried. Open: **2w-e-2** the 1.5-pixel rung, for a look
      whose two pixels do not fit once measured (Clock Glass and Splodascope are carry-capped first,
      2w-d); **2w-e-3** keep `drawAt` across sessions with `stepAt` (engine/governor.ts `readStepMemo`), so a look tries
      its pixels once per machine and not once per visit; **2w-e-4** Classic's 2x row: 88 refreshes
      missed pinned at 512²@2 with a 10.1 ms step, which is the solver (2w-d), not its drawing (2.6).
      **2w-e-5** (2026-12-12, from 2w-e's MBP run: Galaxy recording a take at two pixels missed 92.6
      refreshes a minute, 13.8 at one pixel, 0 in the quiet window) **Built (this PR).** Cause: a take
      held the gate to every refresh (`holdEveryRefresh`), because `captureStream(60)` keeps every
      second image of a plate drawn once an image on a 120.5 Hz screen, so the 4.98 ms two-pixel drawing
      was paid twice a step. Of the two fixes the brief named, the cheaper by the Mac's own measures:
      the take asks its track for a frame per drawn image (`captureStream(0)` + `requestFrame` from the
      frame task, lib/takeFrame.ts `TakeFrames`, kept no closer than 0.8 of the take's frame interval),
      so the gate draws once an image through a take: sixty drawings of 4.98 ms a second (about 300 ms
      of GPU), against 600 held every refresh and 330 dropped to one pixel, and the film keeps two
      pixels. Chromium only (the page, Electron, Android); WebKit records as before. `npm run rungs`
      lines 47p-7c-2w-e-5 (scripts/rungs-take.mjs, each red with the keep rule broken); a 2D take in
      cloud Chromium kept 181 of 181 and 91 of 91 asked frames, none between; macshell's encoder line
      holds the asked take to `fps`. Open: **2w-e-5a** the MBP Record-button row at two pixels (Galaxy,
      jitter's take through the Record button, `--display native`): refreshes missed a minute while
      it records, against 92.6 before; **2w-e-5b** the asked capture in WebKit (Safari, the iPhone,
      the native app's take, macshell's take lines), read on a Mac and an iPhone before it is turned
      on there; **2w-e-5c** `npm run jitter`'s controls record at `captureStream(60)` while the looks
      now record asked: record the controls as the app does, so the floor is the same capture's (until
      then `--capture submit` is like for like); **2w-e-5d** the free site's watermarked and portrait
      takes paint their own canvas only when the plate draws, so a plate that never draws (no WebGPU,
      as in a cloud box's headless Chromium) writes a take of a few frames where it wrote black ones:
      say so on the Record panel rather than save a near-empty file.
    - **47p-7c-2u** (`V1`, 2026-12-08, found by 2r's fourth MBP run) Chemical Clock, about three
      minutes in on the new Mac, stepped 768²→512²→384² on capped carries (`carry`, 185 and 194 s;
      its 768² work had risen to 7.0-7.8 ms, lag 13.6), and ended the quiet window at 384². Is the
      Clock's cost and flow growing with the reaction (more front, faster carries), and does main
      do the same at 512² past three minutes? Run framecost `--settle 240` on main and on 2r, and
      read `carries` beside the work. The fix is the reaction's, not the governor's, if main does.
    - **47p-7c-2w-d** (`V1`, 2026-12-12, from 2w's MBP run: Classic, Oil & Water, Splodascope and
      Clock Glass leave their top grid on `carry` moves, both ways) **Built (this PR).** Cause: the
      thin gap's most substeps were a count of cells, 33 of 0.4 (13.2 cells a step), on every grid,
      so the same liquid that fitted on 384² capped on 768² for being measured in cells half the
      size, and the governor (53-2) gave up the grid for it or would not climb. Fix, the Courant
      condition as it is: the most substeps grow with the grid above 384² (`carrySubstepsAt`, 45 on
      512², 67 on 768², 89 on 1024², odd; each solver's `substepCap`, `substepPairs`), so the cap is
      the same distance on the plate on every grid, and the governor's carry watch reads a grid's cap
      the same way (`CarryWatch.capAt`, the reading's `capGrid`). Every encoded pair is a dispatch
      whether it runs or not (all 33 encoded on 512²'s 22: 217 dispatches a quiet thin step against
      main's 193, `npm run encode`, and GitHub's Mac VM drew 3 to 6 frames a second against 14 to
      59), so a step encodes main's 16 pairs until the last steps' fastest face asked for more than
      12, then twice that, up to the grid's most (`carryPairsFor`, a fading peak in reads.ts): a quiet
      step is main's step to the dispatch (193). A step that needs more on a fine grid is real GPU
      time, which the governor prices as the step's measured cost. Checks: `npm run carrycap` (16:
      Classic's press, 8 cells a step on 384², climbs to and holds 768² where the flat cap held it at
      512²; the table of caps; what a step encodes; the wiring), `npm run substeps` (the forced step's
      count is what it encoded, capped against the grid's own), `npm run carryheld`. MBP numbers
      (`npm run toprung -- --seconds 60 --ways once`, main 31c021e against 969bc44, one run each,
      window 1512×826 of 993 points, 2026-12-12), grid p50 and end, main → this: Splodascope 384²,
      ends 384² on a `carry` move → 512², ends 512², no carry move (its fastest face 12.2 cells a step
      on 384², under the cap); Classic, Oil & Water and Clock Glass unchanged, still `carry` moves:
      their fastest faces were 64.5, 153.9 and 20.7 cells a step on 384² (17%, 40% and 5% of the plate
      in one sixtieth of a second), past any cap a grid could give them: 2w-d-3. Chemical Clock no
      carries (2.0 cells), both ended 768²@2 (main climbed at 47 s, this at 78 s, held both times by
      cost, 11.0 and 11.3 ms of 11). Open: **2w-d-3** (`V1`, 2026-12-12, the MBP run above) find the
      faces Classic, Oil & Water and Clock Glass report at 20 to 154 cells a step on 384²: no liquid
      between the glasses moves 40% of the plate in a sixtieth of a second, so a face is reading a
      velocity the liquid does not have (a pinch where the gap is near zero, the air edge, the rim),
      and that one face sets every carry's substeps and the governor's grid. Read `readCarry`'s
      Courant with the face's place (carryCourant could keep its cell) under each look's kick and
      press, and fix the physics there, not the cap. **2w-d-3, first half shipped** (2026-12-12,
      the PR of the thread "Find the oil face moving too fast to carry"): the GPU keeps the place.
      carryCourant keys each workgroup's fastest face with its cell and axis (the Courant number
      on a log scale, half a percent a step), carryPlan reads it back as the step's face (sub[6])
      and keeps the fastest the solver has carried with the narrower of its gaps over rest, that
      gap's squeeze rate and the cells round it past the rim or the air edge (sub[7..11]);
      `readCarry().at`/`.peak`, `carryHeard.peak`, `CarryWatch.where`, the debug status's
      `carryPeakAt`, and `npm run toprung` prints it. `npm run carryheld` holds it (the step's
      face is the CPU's fastest, 1.0000 of it; the kernel on made numbers keeps the face, 0.2 of
      rest, rate -1.5, two cells past the rim, and a slower step leaves the peak). What the cloud
      found: the app on software WebGPU (`?lockstep=1`, the band in real time) read Classic at 60.8
      cells a step on 384² (192² run), the face on the rim of a film pinched to the floor (0.14 of
      rest, 0.41 of the radius) beside a flank still closing; but there the band lands a kick on
      every step, and the lab's Classic plate kicked every step reads the same (36.8 on 256²,
      gap 0.133, the floor), while kicked at the band's 122 bpm (every 30 steps) it reads 3.5,
      and every 12 steps (overlapping kicks) 3.5 too. So the MacBook Pro's 64.5, 153.9 and 20.7
      are something the cloud does not play at the Mac's pace; Oil & Water and Clock Glass have
      no Beat Squeeze at all. Open: **2w-d-3b** (`V1`, Mac) run `npm run toprung -- --looks
      classic,oil-and-water,clock-glass --ways once` on the MBP and read the `fastest face` line:
      where, what gap, closing or not, rim or air; then fix the phenomenon it names (the
      suspects left: a bubble arriving whole in one step, the band's velocity pushes, a cover or
      Plate Shape change laid in one step, Random Evolve's hands). **2w-d-3b, first read**
      (2026-12-13, thread "Find the fast oil face on the MacBook Pro", MBP on 90634a1, 60 s once,
      window not full screen, every look at 30 draws a second, grid p50 256²): Classic's fastest
      face 428.2 cells a step on 512² (321 on 384²), the east face of cell 278,238, 0.11 of the
      radius out, gap 0.99 of rest, squeeze rate +1.68 (opening), 0 of 25 cells past the rim or
      the air edge, the same face in all 120 samples (one spike, held); Oil & Water 9.9 on 512²
      and Clock Glass 6.1 on 256², both under the cap this run. So not a pinch, not the rim, not
      the air edge: a face in open film at rest gap. Since this PR carryPlan also keeps that
      face's parts (sub[12..18]): the solver's step it came on (a grid move's first steps or a
      show's), the face as carried and the solve's own (the difference what the step lays on
      after the solve: slosh, drift, ferro ride), the forces' u* there (with the oil's capillary
      flux) and the oil's share in its two cells; `npm run carryheld` holds them on made numbers
      (162/162), toprung prints "its parts:". Second read (60 s, on e726461): no spike, every look
      under the cap (Classic 13.9 on 384², the solve's; Oil & Water and Clock Glass from the
      oil's forces, u* -6.9 and 23.2, the solve taking half of Clock Glass's back). Third read
      (180 s a look, with main merged, MBP on battery at 15%, so Chromium's battery saver at 30
      draws a second): Classic's spike again, 578.7 cells a step on 512² (434 on 384²), east face
      of 272,246, 0.07 of the radius out, gap 0.85 closing (-1.90), oil 0.45 | 0.53 either side,
      solver step 332; the solve's own face 1015.9 from a u* of -14.7, the cell velocities
      (clamped at VEL_BOUND) taking 437.2 back. No press, pour or bubble lays that much liquid in a
      step, so the solve itself made it: carryPlan now also keeps the solve's P, the mobility and
      each cell's four faces round the peak (sub[19..30], carryheld 163/163, toprung "round it:"),
      to tell a cell that did not conserve from a channel. Fourth read (Classic, 300 s): no big
      spike; the held 512² peak (18.4) came at solver step 347, after the step rate's 60 → 30
      drop at 4.9 s (512² cannot have run 347 steps at sixty by then), and the third read's step
      332 likewise just after its drop at 5.4 s: **the spikes follow the rate halving on 512²**.
      An ordinary closing face read round it balanced (each cell's four faces sum 0.3). Lab
      (scratch probe, Classic's dish and kicks, `lastStep` taken at 60 and at 30 a second, the
      solver's dt, damping, gapSpring and magnetSeconds with it): 256² reads 2.4 cells a step
      at sixty and 4.4 at thirty, the doubling a longer step should give; 512² reads 3.5 to 7.7
      at sixty and 9 to 23 at thirty (3 to 4 times), alternating step to step, the peak's u*
      -37.7 on an oil edge (0.45 | 0.16), the solve -23.4. Not the capillary spread's bound:
      capSpreadFor's S (MσΔt, cells³ a step) goes 1.35 → 2.7 → 10.8 → 21.6 (256² and 512², 60
      and 30) and its widest needed spread, 3.0 cells at 21.6, is under CAP_REACH's 6.4. Open:
      **2w-d-3f** (`V1`, physics; named 2w-d-3e here first, renumbered since #1544 took that id;
      **SHIPPED**, its account below after 2w-d-3e: the water films' capillary pull spread at a
      thread's width) find what in a step at 512² grows past the step's doubling at
      thirty a second and alternates: the semi-implicit tension's history (K', P' laid at the old
      step's Δt and spread, capFace's P = P' + G(2K − K' − P') assumes equal steps), the warm
      start's two pressures from the old Δt, or the drag c = 1/(1 + kΔt); then catch a big spike
      on the MBP plugged in (its four reads ran on battery under 20%, Chromium's battery saver at
      30 draws a second) with `round it:` to say whether the solve conserved there. **2w-d-3c** (`V1`, physics) **SHIPPED**: overlapping
      glass kicks summed their depths (lib/glassPress.ts, held only by the floor), so a second
      kick closed a film the first had thinned as easily as an open one. A push on a squeeze
      film raises 1/h² by its impulse (Stefan, F = 3πμR⁴(−dh/dt)/2h³), so kicks now meet there,
      1/h² = 1/rest² + Σ(1/h_k² − 1/rest²) (`filmPress`, `filmDepth`); a lone kick lays bit for
      bit what it did. `npm run glassfilm` (new, 5 FAIL before): the glass matches the squeeze
      film integrated by RK4 within 3e-10, together or one after the other (two kicks of 0.012
      leave 0.0159, the old sum 0.024); Classic's own kick every step for 2 s thins the film to
      0.249 of rest, where the sum sat on the floor (0.133). The lab (classichand's hand kicked
      every step, 2 s at 256², oil on): middle third's gap 0.00406 → 0.0121, the carry's peak
      Courant 24.6 at the floor (gap 0.133) → 5.0 at 0.81 of rest, off the pinch. `npm run
      glassfast`'s reference takes the same rule (still bit for bit, 0.50 of its cost). Found on
      the way: **2w-d-3d** (`V1`, physics) **SHIPPED**: in that lab run the oil's total (classichand's
      `mix` sum) grew +102% in 2 s before and +64% after. Both: the sum read area (mix.r is the
      oil's share of the column, carried as a volume since 38w-37, so a press that thins each body
      to 0.4 of rest spreads it +66% wider, as a drop squeezed between glasses does, while Σ c·h
      held to the cell), and the oil's volume then fell 0.42% in 1 s and 1.04% in 2, all of it on
      the steps where the share reached 1.25: the press drives oil over the open rim, it packs in
      the trough's first ring past it to c ≈ 4 for a few steps, and mixUpdate's runaway guard cut
      an open dish at 1.25 (the sealed bottle's was widened to ±8 for this in 27f-9q). Both now ±8;
      classichand's total is read as a volume (the same number at rest). `npm run oilkept` (new,
      open shard): volume −0.415% → −0.003% in 1 s kicked every step, the packing past 1.25 seen,
      the area +67%. **2w-d-3e** (`V1`, physics) **SHIPPED** why the volume carry packs a trough column past
      full at all: the trough's own column. The thin solve holds the cells past the open rim (and
      the grid's edge rows) at p = 0 and asks no continuity there, so what a press drives over the
      rim stops in them (the bead a cover glass squeezes out at its edge), while the oil's carry
      divided the oil's volume by the gap. Measured (scratch probe on oilkept's dish, 256²): inside
      the dish the share stood at most 1.3% over full under the press (the solve's own residual)
      and 0.2% settled; the trough packed to 3.95 in a third of a second and the cell one in to
      1.64 as the lift carried it back; with every cell laid as oil (any move off 1 is the water
      and the gap disagreeing) deep inside kept 1 within 0.35%, the trough hit the guard's 8 in
      five steps. Now each trough cell keeps its bead (liquid past the gap) and the bead's oil
      (mixVolumed in wgsl/fluid.ts, in the mix gap buffer's last two thirds), the share is the
      oil's share of gap and bead together, and grid moves carry the beads (wgsl/fluid/bead.ts:
      folded into the carried mix's fourth channel, laid back). `npm run oilkept` (asks 2 and 4
      new): largest share 3.95 → 1.0135, oil volume +0.001% with 2.5% of it standing in beads,
      a pressed same-grid move and a move to 192² keep it to 1e-6 (dropping the beads lost 2.5%);
      oil everywhere: 8 → 1.017. The ±8 guard is only a guard again. **2w-d-3e-b** (`V1`,
      physics) the bead never drains: a real one is pulled back by its meniscus and spreads along
      the rim, while here it stands where it landed (39 rest gaps tall at the tangent strips after
      a second of kicks, the strip a cell wide between the circle and the grid's wall) and only
      the next lift's flow takes it back; and the inside's 1.3% (the solve's residual under a
      press) is still divided by the gap. **2w-d-3e-c** (`V1`, checks) **SHIPPED**: `npm run
      pinch` went red on main with 3e ("makes and loses no oil", Σ c 17940.2 → 17868.1, −0.40%;
      the commit before it 17940.2 → 17940.2). No oil was lost: its corner threads reach past the
      rim, and after 3e the oil a trough cell's bead holds is kept apart from the share, which
      pinch's Σ c never read. It now reads the volume as oilkept and classichand do (Σ c·h over
      rest plus the beads' oil): 17940.2 → 17940.2, 72.2 of it in beads. **2w-d-3f** (`V1`,
      physics) **SHIPPED**: Classic's spikes on the MacBook Pro (428 and 579 cells a step on 512²,
      in open film at rest gap, flipping sign, a few steps after the governor halved the rate;
      the thread "Find the fast oil face on the MacBook Pro", PR #1541, named this as its open
      item) were the oil's surface tension in the water films between drops. A film's pull is
      laid as a thread's and spread among the threads' cells (19ak-31), at the thread's width,
      but capPull slows only a thread's pull: a film's is whole. The thread's width answers the
      slowed pull, the same at every grid and rate (0.9 cells on Classic); a whole pull's waves
      move eight times as far a step on 512² as on 256² and twice as far at thirty a second, so
      past the explicit step's limit each step threw the film's short waves back larger. Now a
      film with a whole pull is its own kind (KIND_FILM in wgsl/fluid/capFace.ts): it joins the
      threads' cells as before and gathers at its own pull's width, the body's. On 256² at
      sixty the two widths are one number, so Film Hold's measurements stand there; a dish with
      no films lays what it did. Lab (Classic at 512², fifteen steps at sixty then nine at
      thirty, a kick every half second): Oil Tension 0 from the drop on took the flow away;
      Film Hold 0 read 1.9 times sixty's; main 5.7 → 15.3 cells a step (2.7 times, capped 4 of
      9); this 4.9 → 10.0 (2.1, the step's own doubling, none capped). `npm run filmrate` (new,
      open shard; 0.3 s at each rate, each opened by a kick): 3.90 → 8.24 (2.12), its control
      lab on main's one line 3.86 → 14.84 (3.84, two steps capped). Classic's dish at 384²
      (classicdish seed 1): 133 of 133 cells either way, water drops held in them 18 → 16 of 18
      (bar 75%): ~~**2w-d-3f-c**~~ shipped (12-13): 19ak-54 then slowed a film's pull as a
      thread's, which at 384² (slow share 0.106) let go of the held drops 18 → 13 of 18 and
      turned classicdish's water web (5.0 → 25.7 levels, bar 10) and ring (97.5 → 89.4%, bar
      92) red, all three at that one change (main before it read 16, 5.0, 97.5). A held drop of
      water is a film to filmSqueeze, so its own rounding went with the slowing; slowing the
      curvature but not Film Hold's take-back held 2 of 18 (the take-back then outpulls the
      drop's tension). Fix: a film keeps its whole pull up to `FILM_S_MOST` 16 cells³ a step
      (capFaces' S, measured 3.77 at 256², 12.7 at 384², 30.2 at 512² at sixty, 60.3 at 512² at
      thirty) and is slowed to that S past it, never below a thread's share. classicdish seed 1
      18 of 18 drops, web 2.36, ring 97.3%, 13/13; filmrate 3.77 → 7.90 (2.10; at 32 it read
      2.77), control 3.84 capped; substeps median 3, largest 15; filmhold 35 → 33. ~~**2w-d-3f-d**~~
      shipped (12-13): past S 16 (512² at sixty and up, Oil Tension raised) a film's pull was
      slowed for the step, not the liquid. Now a film keeps its whole pull at every S and is
      spread along its edge only: its kind (KIND_FILM) carries the angle of its edge, and
      capSpread walks the edge each way (FILM_WALK, turning with it), gathering at the body's
      width, so the film's other edge two or three cells across is never read; FILM_S_MOST is
      gone. filmrate 4.06 → 9.50 (2.34, the window's end 2.23), none capped, control 3.84 capped;
      substeps median 3, largest 13; filmhold 35 → 33; pinch 6/6; classicdish seed 1 at 384²
      18 of 18 drops, ring 97.2%, web 2.64 (12/13: the web line's control asks dark6 === 0
      exactly and reads a hair over, as on main; its bar is its own thread's, 12-13). At 512²
      (classicdish seed 1, `CLASSICDISH_N=512`, 12-14) it holds 11 of 41 drops where main before
      it holds 13 of 41 and the walk with main's pull share (×0.53) 12 of 41, the bare dish 2:
      all three red on the 75% bar, so the walk is not what loses them; and its water web reads
      2.28 levels where main's reads 10.30 (red, bar 10). Opened **2w-d-3f-e** below.
      **2w-d-3f-e** (`V1`, open) water drops laid in Classic's cells hold at 384² (18 of 18) but
      not at 512² (11–13 of 41 on main and since 3f-d alike): find what lets a held drop go on the
      finer grid (a drop of the same plate size is more cells across, so its tension pull per
      step and its film's squeeze read differently), not a bar for 512².
      Owed: **2w-d-3f-b** (`V1`,
      Mac) a plugged-in MacBook Pro `npm run toprung -- --looks classic` read past a 60 → 30
      drop on 512², the fastest face under the cap. Also open: **2w-d-2** (a shortcut, said so in the PR) the plan is read back a step to three
      late, so a press whose need jumps past the encoded reserve is carried in those substeps for
      those steps (the clamp and held outflow keep every amount; the colour runs a little behind),
      counted as `short` (carryPlan's sub[5]). Replace it with a plan the GPU sizes without the CPU:
      every pair encoded only where a dispatch of no workgroups costs nothing measurable (read
      per GPU), or the carries' substeps looped inside one dispatch per tile.
      **2w-d-3g** (`V1`, physics; found by 13-native-6a-2c, 2026-12-13) the oil tension's step is
      unstable once a wide body's S (MσΔt, cells³ a step, capFaces) passes about a hundred:
      Classic at 1024² and sixty a second is S 241 (512² 30.2, 768² 102; S goes as N³). On
      Dawn (software Vulkan, the helper's Classic, one step a frame) the fastest carry face reads
      16 → 40 → 66 → 74 cells a step over the first four steps, flipping sign (u* −39, +63, −96,
      +106), then sits at 50 to 70; 512² reads 1.5 then 3 to 6 and settles. In real speed that is
      five to ten times 512²'s for the same dish, where the law gives the same speed on any grid,
      so it is the step's, not the liquid's, and since 2w-d (#1509) the carry pays for it in full
      (89 substeps a step, the Dawn plate's 1024² row 30% heavier). Measured, each 5 steps at
      1024²: Oil Tension 0 → 0 cells a step (the tension is all of it); Oil Tension 0.45 (S 120)
      still grows, 8 → 30; Oil Tension 0.112 (S 30, 512²'s) reads 2 to 5 like 512², so it is S,
      not the grid as such. Ruled out, each at 1024² with Classic's own settings: CAP_REACH 16 → 24
      (the spread's cap is 6.4 cells, S 241 asks 6.9; no change), Film Hold 0 (still 8 → 51),
      FILM_REACH 6 → 12 (no change), the thin solve at 8 V-cycles, not 2 (no change). The first
      step, with no history (P = G·K), is already 16 cells a step against 512²'s 1.5 (the law's
      2×), so it is in what the pull is given at a high S, not only in Hysing's recurrence: Jury's
      bound (capSpreadFor's g(3μ + 2) < 4 along the edge) holds at S 241 (3.6) and yet it grows, so
      a mode the along-the-edge wave model does not see (across the band, or between two edges a
      spread apart) is past its own limit. Fix the step so a high S is stable, the law kept whole
      (no clip, no slowing of the wide pull), then `npm run dawnplate -- --app --in-flight 1 --grid
      1024` on the laptop should read the 1024² row back at 17–18 a second or better.
      **Part one found and fixed (2026-12-14)**: the spread along the edge was two passes (x, then y),
      each among the cells of one law, and the pass along y skipped the cells beside a slanted band
      (no edge of their own), so on a slant the spread was a few cells of band, a box, not the
      Gaussian capSpreadFor sizes: the along-the-edge model was right, the spread was not what it
      modelled off the grid's axes. One round drop of R 120 at 512² with its tension raised
      eightfold (S 241, on Dawn): waves about nine cells long at multiples of four round the drop
      grew three to four times a step, the fastest face 0.3 → 12 cells a step in eight steps; with
      each law's sums kept in its own field and read whole along y, under 0.25 for 30 steps, the
      laid wave dying at the law's rate; S 30 (512²) reads as before (0.981/0.875/0.357 of waves
      6/12/24 after six steps, both). `npm run capwave` (new, plate shard): R 240 at 1024², with
      the old cut as its control. Classic itself is better and not yet steady: at 1024² on Dawn the
      fastest face reads 9 → 37 → 29 → 59 → 36 → 32 (was 16 → 40 → 66 → 71 → 68 → 59), so
      **2w-d-3h** carries the rest.
      **2w-d-3h** (`V1`, physics; found by 2w-d-3g, 2026-12-14) Still open. What 2026-12-14's thread
      measured (Dawn on the cloud, Classic, the fastest face a step; handoff film-tension-2wd3h-b):
      (a) THREAD's walks and broad() stop at THREAD_REACH 12 cells, short of 2h on 1024² (20 at rest,
      40 lifted), so no lifted body there reads wide; out to 2h, ~20,000 cells read as bodies one to
      two gaps across ("ribbons") and ~6,000 as threads. (b) A ribbon slowed only where a thread is
      near (100 of last step's thread cells within 16 set a mark kept while 24 stay; a mark in the
      faces field's w) keeps pinch (beads 4.89 widths, main 4.51) and calms 512² at sixty (1.0–1.6,
      main 1.2 → 3.3) but at thirty filmrate reads 2.47 → 7.89 (main today 3.73 → 6.56): small
      bodies pulled whole at S 60. (c) Every cell taking both laws' spreads gives most of the 1024²
      gain (3 → 7.8 over ten steps, main 9 → 59) but fails substeps at 256² even alone on main
      (median 9, largest 33; bars 7, 20), and a slowed cell taking the body's spread scaled to its
      share fails too (largest 29). (d) Films whole at the body's width fail substeps (as #1549).
      Without (c) the 1024² run reads 8 → 37 → 21–29.
      (e) Tried 2026-12-14 (thread "Keep small oil drops moving beside big ones", no code shipped;
      diff ribbon-own-width.diff in the handoff folder): on (b), a ribbon no thread is near got a
      kind of its own (whole pull, read at the middle) spread only among ribbon cells, in a third
      field, at its own width: the body's but never past a rest gap's reach (h₀/2.5: 2.04 cells on
      512², 4.1 on 1024²). Worse: 1024² 13 → 43 → 28–35, capped from the second step; 512² at
      sixty 1.2 → 4.7 → 1.9. The same own pool at the body's width: 1024² 13 → 39 → 33–41, 512²
      1.2 → 2.4 → 1.2. A lone ribbon cell inside a whole body's edge laid P ≈ 525 beside the body's
      350 (its own spread sums only itself). Neither the ribbons' width nor their pool is it.
      (f) What runs 1024² once ribbons are whole, peeled one layer at a time (Dawn, (b) with the
      near box 8 cells, set 25, keep 6): the slowed cells left beside whole bodies are not ribbons
      (none marked) but water films, 85,000–105,000 cells at FILM_SHARE (16/241 of the pull): the
      fastest face sits where a film's P (−40 to +40) meets a body's (320–360); 1024² 8 → 37 → 24–25.
      With films whole on the body's law as well (a diagnostic only: it fails substeps, (d)) it still
      reads 8 → 39 → 24–28, and the fastest face moves to lone thread cells (tw.x ≠ 0, a walk across
      reading narrower than the gap at a body's tip or corner) inside a body's edge: P 130–450 beside
      the body's −10. So every layer is one thing: a lone patch of one law inside an edge of
      another, whose spread sums only itself, so its P is the drive's noise. Next idea: decide the
      law per body, not per cell (last step's kinds by a w-weighted majority over the edge, which
      the 2w-d-3g thread tried only on the 512² ×8 stand-in that (a)'s thread found is not 1024²),
      with ribbons whole as (b) and films as 2w-d-3f-d (#1574) has them; measure 1024² first
      (probe3, ~4 min for 6 steps), then filmrate, substeps, pinch.
      (g) The law per edge, by a vote (2026-12-14, thread "Pick each oil body's edge rule once", PR
      #1590, on top of 3f-d's film walk #1586): capVote sums round each cell, in a box a 32nd of the
      grid each way (32 cells at 1024², 8 at 256²), the edges' weight w and that of cells whose own
      read is thin; capFace leaves the vote in the faces field's w, and next step's capCurve slows an
      edge only where 85% of that weight is thin (a thread with its beads), else pulls it whole and
      reads it as the body (curvMid, the body's law). A thread's own cells (tw.x ≠ 0) vote too: kept
      slowed, a lone thread cell inside a wide edge was filmrate's fastest face at thirty (512²,
      2.96 → 7.14, 2.42, past 2.4); voting, 3.08 → 6.53 (2.12; main on the same box 3.60 → 8.38,
      2.33); films are as 3f-d has them. Only past VOTE_S_LEAST (S 16): under it classicdish (384²) lost held drops
      (14/18, 14/16; main 18, 16) and its water went a mottled web (spread 17.7; main 2.3), so there
      every cell's own read decides, to the bit. Dawn, Classic: 1024² 12 9.5 15 14 17 26 23 29 35,
      none capped (main 12 23 23 25 39 33 31 42 49, capped from the fifth); 512² at thirty's step peak
      3.5 over 14 steps (threads kept slowed 7.1) (main at sixty 1.2 → 3.7 → 2.7). Tried: a majority in a 33-cell box, 15 → 45 capped; 85% there, 15 → 30. Left,
      so 3h stays open: 1024² at 20–30 is not the law's 2–8 (one law everywhere reads 1.7–3.4 but
      fails pinch); the vote's edges (a box's threshold crossing still splits one body's edge); the
      thin cells voted whole grow (13k → 45k over 9 steps at 1024²); a vote by the body itself
      (its connected oil) rather than a box; then the MacBook Pro's 1024² rung, and classicdish at
      512² once 3f-e lets it read (the vote runs there).
      Fixed on the way (#1575): the trough bead's buffer (#1569) lacked COPY_DST, so clearMixBead's
      write was refused (droplaw's first line red) and a cleared mix kept its beads' oil.
      The item as found:
      Classic's dish at S 241 still runs
      to 30–60 cells a step after 2w-d-3g's spread fix; one round drop at the same S does not. What
      is Classic's own is threads and films (KIND_SLOW: THREAD_PULL's slowed pull, a film's
      FILM_SHARE, spread at their narrow width) beside wide bodies' whole pull: its band kinds are a
      mosaic (512², one small water hole's edge half wide, half thread). Measured at 512² with the
      tension raised eightfold (Dawn, 8 steps): every cell on the wide law (whole pull, curvMid, the
      body's spread; no thread slowing, no film share) reads 1.6 → 5.4; the kinds kept but every
      pull whole (no slowing) runs away (9 → 57): so a whole pull at a narrow spread runs, and
      something about the slowed laws beside the whole one does too. Tried, no change: the kind
      read at the edge's middle, not the cell; the kind by a w-weighted majority over 5×5 and 7×7;
      a thread film's Film Hold take-back slowed with its pull (it is laid whole after capPull
      today: a real inconsistency, but not this); no history in cells with no edge. Probe recipe:
      the handoff (film-tension-2wd3g). Then the dawnplate 1024² row on the laptop.
    - **47p-7c-2q** (`V1`, the owner, 2026-12-07: "optimize the system for this new Mac and its
      display/GPU; things will be projected a lot, so manage projectors too") The new Mac's baselines
      so far are 1440×900 at one pixel on its own panel; its Retina 3024×1986 at two pixels, ProMotion
      and the HDR/P3 canvas are unmeasured, and a show usually plays on a 60 Hz projector on a second
      display. What follows the display the plate is drawn on, and what does not yet: the governor's
      refresh since 2n is the plate's own cadence (so a window on a 60 Hz projector is judged at 60
      Hz), the ladder is the stage's (14c); `npm run framecost` and `npm run jitter` read the page's
      own refresh but run only on the built-in panel. Owed: baselines on that Mac at its Retina scale
      with HDR on, and with the plate on a 60 Hz second display (a projector or a TV standing in),
      each row naming its display (refresh, pixels, SDR or HDR); then fix what they show, one PR each.
      The projector to plan for (the owner, 12-07): his own 4K laser projector, 3840×2160 (by XPR),
      HDR10/HLG over HDMI, 60 Hz (to confirm off the Mac's display list when it is attached): tune
      the stage's ladder, pacing and HDR canvas for 4K60 HDR on that second display, not 1080p.
      Tooling built (2026-12-08, this PR): `--display native` (no viewport emulation, the window
      fullscreen, so the scale, canvas pixels, refresh and HDR are the screen's) and `--screen
      internal|external|<label words>` (the window put on that screen before the app loads, since
      the stage picks its canvas format once) on both runs, and every row names its display
      (`scripts/display.mjs`: label, built in or not, points and pixels, scale, refresh from the
      page's own stamps, SDR/HDR and P3, the plate canvas and whether the app's canvas is HDR this
      frame, beside macOS's own display list); `npm run displayname` holds its sums to known
      answers. Retina rows measured 2026-12-08 on dda12c2 (MBP, built-in XDR 3024×1986 px at 2x,
      120.5 Hz, HDR and P3 read true once Playwright's sRGB flag was dropped; window 1512×771 pt,
      canvas 3024×1542 rgba16float, see 2q-c; two framecost runs native, one on the old page):

      | look | native 2x: grid, quiet misses, GPU work / budget, recording misses | old 1x page: grid, recording misses |
      |---|---|---|
      | Classic | 512², 0/min, 4.2-4.3 / 4.48 ms, 74/min then 0 | 512², 410/min (a run of 60 Hz presents from 8 s) |
      | Lava Lamp | 512² (drawn 1x), 0/min, 3.1 / 4.48, 0 | 768², 0 |
      | Chemical Clock | 512² (drawn 1x), 0/min, 3.0 / 4.48, 0 | 768² (tried 1024²), 2.2/min |

      So at the show's scale nothing misses a refresh quietly, but the 2x canvas costs Lava and the
      Clock their 768² rung, Classic runs at the budget's edge, and the HDR canvas is never shown as
      HDR (2q-a). Owed: the projector's rows (4K60 on a second display), then 2q-a..d.
    - **47p-7c-2q-a** (`V1`, 2026-12-08, from 2q's Retina rows) On the XDR panel the stage builds the
      HDR canvas (rgba16float, headroom read) but every frame of all three looks read `hdrNow` false
      ("SDR now") with nothing recording: one of `screenDirect`'s inputs (`src/engine/frame/draw.ts`:
      a projector pass from a non-identity wall output, a camera without the chain, a draft, a frame
      copy wanted) holds the show SDR on the owner's own screen, so 52-3's highlights never reach it.
      Expose which in `chromaglassDebug().webgpu.screen` (a `why`), read it on the MBP, fix the
      cause; bar: `now` true on all three looks in the quiet phase of `framecost --display native`.
      **Partly shipped (2026-12-09):** exposed the frame's SDR-hold reason in
      `chromaglassDebug().webgpu.screen.why` (`gpuState.ts`, `frame/draw.ts`, `start.ts`), reproduced
      `"SDR now: TV feed"` (`now: false`) on all three looks with `?screen=hdr`, and fixed
      `tvFeedWanted()` (`src/lib/tvFeed.ts`) to require `sender !== null && sender.tapping`
      (`useRemote` keeps `TvFeedSender` registered for the whole session even with no TV watching).
      Verified on this Mac (`28E850`, 60 Hz) with `--query screen=hdr`: `framecost --display native`
      reads `rgba16float HDR now` (`now: true`, `top: 2`) on Classic, Chemical Clock and Lava Lamp.
      **Open:** confirm `now` true on all three looks in `framecost --display native` (without
      `?screen=hdr`) on the owner's MBP XDR panel, and add the check owed for `tvFeedWanted()` and
      `screen.why`.
    - **47p-7c-2q-b** (`V1`, 2026-12-08) At the Retina's 2x the governor holds 512² where the 1x page
      held 768² (Lava's 768² priced 4.95-5.9 of 4.48 ms, the Clock's 6.8-7.1), and Lava and the Clock
      draw the plate at 1x (their takes 1512×771) while Classic draws 2x at 4.2-4.3 of 4.48 ms (one run
      burst 74 misses/min while recording, the next 0). Decide the Retina trade by look (draw scale
      vs grid, 2p's draw rate), from the measured passes (`plate` 1.8 ms at 2x vs 0.5 at 1x on Classic).
      **Audit (2026-12-09, `origin/main` `f36f89bd`):** no source or check code changed here.
      (1) Owner decision & eyes on a real GPU required: the item asks to "Decide the Retina trade
      by look (draw scale vs grid, 2p's draw rate)" between sharper solver grid (`768²@1x`, which
      `qualityLadder` in `src/lib/platform.ts:229-233` does not currently offer on `2x`: `768@2
      512@2 512@1 384@1 256@1`), sharper 2x canvas (`512²@2x`, where `QualityGovernor` in
      `src/lib/governor.ts:1120` skips `untried` exploration because `grid === costRung.grid`),
      and `47p-7c-2p`'s 60 draws/s rate on 120 Hz. (2) Check ownership & missing check on `main`:
      `scripts/rungs.mjs:147,153,177` (`npm run rungs`, `177/177`) hard-pins the existing 2x
      ladder (`768@2 512@2 512@1 384@1 256@1 | weak 4, mid 3, strong 2`), while `47p-7c-2p`
      itself remains blocked on `scripts/rungs-120.mjs` ownership and a cross-domain
      `QualityGovernor` → `DrawGate` / `LiquidVisualizer.tsx` / `engine/debug.ts` seam (`891-905`
      above); Claude Code must write the chosen bar/check first (`AGENTS.md`, `docs/handoff.md`).
      (3) Hardware mismatch: this Mac is `Mac16,12` (M4, 60 Hz external `28E850` `1920×1080`
      display), not the 120.5 Hz ProMotion HDR MacBook Pro (`3024×1986` Retina at 2x, `4.48 ms`
      budget) needed to measure or judge the Retina 2x trade.
    - **47p-7c-2q-c** (`V1`, harness) On macOS the harness cannot make its window fullscreen: CDP's
      window state, the page's `requestFullscreen()` with a gesture, `--start-fullscreen` and `--kiosk`
      all leave a maximised 1512×771 pt window (Playwright's Chromium is never the frontmost app). Rows
      say so ("window not fullscreen"); 78% of the screen's pixels. Try an app-mode window (no tab
      strip or address bar) or activating the browser first, then retake the Retina rows.
      **Partly shipped (2026-12-10):** measured on macOS that activating the main Chromium process
      (`NSRunningApplication.activate()`) still left a tabbed window at `top: 88`, `1920×992` under
      both CDP `windowState: 'fullscreen'` and `requestFullscreen()`, and a `popup` window still kept
      a 35 pt bar (`1920×1045`), whereas an app-mode window (`--app=data:text/html,...`) via
      `launchChromiumContext` (`scripts/chromium.mjs`) + `openDisplayPage` (`scripts/display.mjs`,
      used by `scripts/framecost.mjs` and `scripts/jitter.mjs` on `--display native` headed runs)
      enters true fullscreen (`left: 0, top: 0, 1920×1080` on `28E850`) and stays borderless after
      navigating to the app's origin. Verified on `28E850` (`1920×1080` pt at 2x = `3840×2160` px,
      `59.9 Hz`): `framecost --display native` went from `window 1920×992 pt; canvas 3840×1984`
      (`window not fullscreen`) to `canvas 3840×2160` at `x:0, y:0` with no `problems`, and
      `jitter --display native` also ran `1920×1080` pt (`3840×2160` px twin) with no window problem.
      **Open:** retake the Retina rows on the owner's MBP built-in XDR panel (`3024×1964` at 2x,
      120 Hz; not attached to this Mac).
    - **47p-7c-2q-d** (`V1`, harness) The jitter run at 2x: the twin control was not clean (8.1
      hitches/min, clock 6.4%; at 1x on the Air 0), and Lava's and the Clock's takes came out
      1512×771 against 3024×1542 controls (the app draws them at 1x). Size the twin to each look's
      canvas, not the window, and find what the recorder drops at 3024×1542 before reading 2x takes.
      **Partly shipped (2026-12-09):** `scripts/jitter.mjs` (`controlPage`, `controlTake`, look loop)
      now sizes the twin control (and `--twin-beside` via `#liquid-canvas`) to each look's own
      canvas pixels rather than the window's, caching one clean twin per distinct recorded size so a
      1x look on a 2x screen is judged against a 1x twin instead of a 2x window control (verified on
      `28E850` `--display native`: `classic` at `1920×992` now judges against `twin-1920×992` at
      `117.0/min` instead of `3840×1984` at `793.3/min`, with `twin beside` at `1920×992` and no
      size mismatch error; `--display harness` at `1440×900` reuses the initial `1440×900` twin).
      On this M4 Air (`Mac16,12`, `60 Hz`), a `3024×1542` control probe shows software VP9 in
      `MediaRecorder` drops across all four controls (`old` 2D flat silent `176.2/min`, `webgpu`
      `296.6/min`, `sound` `180.3/min`, `twin` `391.2/min`, `--capture submit` `640.1/min`, `vp8`
      `124.9/min`), whereas hardware `avc1` MP4 (`video/mp4;codecs=avc1.64002A,mp4a.40.2`) drops
      `24.7/min` (`clock 7.0%`, 592 frames vs 351–454 on VP9).
      **Open:** read the `3024×1542` four-control breakdown and retake `npm run jitter -- --display native`
      on the owner's 120.5 Hz M5 Max MacBook Pro (`3024×1964` at 2x, not attached to this Mac) to
      confirm Lava/Clock (`1512×771`) and Classic (`3024×1542`) against their own canvas-sized
      twins; any change to `src/hooks/useRecorder.ts` (`Record` frozen) or `npm run jitter -- --control`
      bars remains out of scope for harness feed runs.
  - **47p-7c-3** reelreader counts one missed refresh twice: a gap in the clock and then a skip on
    the frame that closes it, because a step is judged per frame and not per second (a made film
    with one frame left out and the motion kept to time reads gap 3.000 s and skip 3.033 s); and
    MediaRecorder's first interval reads as a gap at 0.000 s in every take. `dropsOf` in
    `scripts/jittermarks.mjs` folds the one into the other and leaves out the first 0.25 s; sent
    to reelreader to do in the read itself (its R-195 and R-196). When a release does, drop the fold and keep
    `npm run jittermarks` (b) and (e) as the proof.
- **47p-5j** the refit only learns "real show or take" when every take is marked below 4: `likedOf`
  takes the clips marked 4 or 5, which were all real shows, so the bands are the real shows'
  again, and the fit cannot see what makes one take better than another. Fit within a group
  (the top third of each source) when the liked clips all come from one source, or say on the
  card that the fit is only the source.

Later, not now: photosensitivity (flash) screening, real units (mm/s), dance and pose, "what is
in it". The reference library stays private and ships empty (watch-plugin-plan.md, point 3).

## 47q. The structure and light read: what a frame is made of (the owner's ask, 2026-11-28) (M)

Sent three macro films of soap foam (dark-field light, pink cores, blue walls, glints and
satellite bubbles), the watch tool gave whole-frame statistics, and the owner asked what our
reel tool was missing: "you don't seem to see a lot of the things in the images that make them
different from our own generated ones, or things that would help us build simulated physics
versions". Our takes beside them were "sad illustrated versions".

47q-2 to 47q-7 are the read's own and, with the rest of reelreader (47p-7), are made in
jstevoh/reelreader under the same ids; they are kept here for the history until that plan holds
them. 47q-8 and 47q-9 are the plate's and stay here.

- **47q-2** a round dish in a dark frame: the app's takes hold the dish inside black corners,
  which read as border and as smooth blocks. Find the lit disc (the footage read's autocrop
  sees rectangles only) and read inside it; until then crop to the picture.
- **47q-3** focus layers under a sharp layer: a block holding a sharp reflection over a soft
  foam reads sharp, so the owner's foam film reads one focus layer where the eye sees two.
  Split each block's gradients into two populations, or read layers per pixel at edges.
- **47q-4** dish or camera: a steady turn reads alike from either. A second layer that does not
  turn (a background off the dish) or one that turns at another rate tells them apart.
- **47q-5** the illustrated index's bands were set on four films and three takes (2026-11-28);
  refit them on the owner's ratings when there are some (47p-5f).
- **47q-6** the structure read in report.html and the report card, and `--vs` against a
  reference's structure in the watch itself (watch.mjs is at 99.5 KB: a pure split first).
- **47q-7** per-cell motion: follow cells between stills for coarsening (von Neumann's law, a
  cell's area changes at a rate set by its sides minus six) and neighbour swaps (T1 events).
- **47q-8** the fringe on our takes reads 2.7 to 6.6 px though the plate has no lens: the
  recordings are 4:2:0 and scaled, and the plate's own dispersion may shift colours. Read it on
  an uncompressed still from the plate before trusting the app side of the fringe.
- **47q-9** a lens-character fringe on the plate (lateral chromatic aberration), which the
  owner's films show at about 1.1 px outward.
## Order

47a-1 first (the cheapest fix for the photograph's serrated, soft closeup), then 47b (one
lighting term on the bend the plate already computes, the biggest change to the look for
its size) and 47j (caustics, which the films watched over time showed to be most of the
picture, and which 47b's dark field shows best), 47c, 47d (with 38q; 47d-1 shipped), 47a, 47e (its glitter half shipped; 47e-1, 47e-2), 47f, 47k; 47b-2 and 47b-3 after 47b-1; 47g,
47h, 47i and 47n when wanted; reelreader's own items, 47q-2 to 47q-7 among them, in its repository's PLAN.md (47p-7a); 47q-8 and 47q-9 (the plate's side of the fringe) before the next foam look is judged; 47w-3, 47v-4, 47v-7 and 47v-8 whenever the watch tool is next touched; 47y
as each of its bullets' items comes up; 47z-1, 47z-2, 47z-3, 47z-4 in that order (the owner asked
for the drops' physics and their colour, 2026-11-12; ~~47z-5~~ shipped early, 2026-11-13, as Foam
Cells), then 47z-7 after 47z-3, 47z-8 and 47z-6 after 28k-2 (a). Each its own thread
and PR.
