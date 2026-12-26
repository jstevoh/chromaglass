# Archive: 53. Speed, then visuals: one order for the solver and the picture (continued)

The closed items of [`docs/plan/53-speed-then-visuals-3.md`](../53-speed-then-visuals-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage C. Every machine at the grid it can hold, without jitter (beside stage B)

- **53-12d-3b (open, Claude Code — remaining 2 fusions from `53-12d-3`, worth −2 pipelines):** — **Shipped** 2026-12-18, #1716 (`docs/plan/log/2026-12/18-fuse-restrict-plan-53-12d-3b.md`). Fuse `hsRestrict0`/`hsRestrict` (blocked on `scripts/encode-solve.mjs` lines 130/215/243 reading `pipeline.label` `'hsRestrict0'` for `cyclesThin === 2` while `scripts/onepass.mjs` requires `'hsRestrict'` on coarse levels) and `carryCourant`/`carryPlan` (blocked on `scripts/substeps.mjs` lines 108/113-117/135/190 requiring `KERNELS.carryCourant` to contain `THIN_FACE` while `KERNELS.carryPlan` must exist with `sub[4] += ...` and must not match `REBUILDS` = `/fn tfCell\(|fn tfFlow\(/`). Both require updating the check harnesses alongside the fusion.
- **53-13-3d** — **Shipped** 2026-12-18, #1730 (`docs/plan/log/2026-12/18-engine-owed-checks.md`). (S, open): `askRead` (fluid/reads.ts) makes a `new Float32Array(data)` for each landed
  reading. Landed readings are rarer than frames, so it is small; a ring of views kept per
  buffer, as the probe now does, would make it none.
- **53-3k-3** — **Shipped** 2026-12-19, #1745 (`docs/plan/log/2026-12/19-53-3k-3-law-off.md`). (S, idea): a law-off arm for `npm run joinpace`. Its stepped control hands the
  capillary pull sixty's S too, so it can never go red because of `capPaceOf`; today only the
  1.20 read before this item shows the band failing without the law. A lab-only switch that
  makes `capPaceOf` return 1, run at thirty, would show it on every run.
- **53-12d-4 (open, remaining piece of `53-12d`):** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-12d-4-opening-at-51.md`). Trim `surfaceHeight` (10 pipelines in Classic's ahead list) and slump/carry format variants until `node scripts/openingtime.mjs --bar --runs 1` asks at most `52` pipelines before Classic's first step, then remove `--owed=count` in `scripts/checks.json`.
  - 2026-12-17, #1653: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #1698: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-18, #1716: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #1772: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-18, #1772: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #1792: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-18, #1792: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #1822: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #1671: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the   cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
  - 2026-12-18, #1822: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #1937: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #1937: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the   cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
  - 2026-12-18, #1937: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #2006: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #2006: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the   cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
  - 2026-12-18, #2006: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #2097: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #2097: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the   cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
  - 2026-12-18, #2097: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-17, #2332: The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline   whichever way it compiles.
  - 2026-12-17, #2332: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the   cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
  - 2026-12-18, #2332: Classic's asked count before its first step (`openingtime --bar`) should read two fewer   wherever both kernels were in the ahead list; read on main's Mac run, not here.
  - 2026-12-25, #2332: 88 → 76 here (ledger 83 → 71). The plan's line says "Trim `surfaceHeight` (10   pipelines in Classic's ahead list)": nine of the ten no longer wait; the tenth, `surfaceSeedMix`,   lays the oil's surface on the first step and stays in an oil look's opening.
  - 2026-12-25, #2332: A Mac reading is owed, `docs/plan/needs/53-12d-4-opening-mac.md`: the opening's seconds on   Metal, how long after the first step each part starts, part 5's new line, and a film of the first   seconds for a pop when levelling starts.
  - 2026-12-25, #2332: the Mac reading in `docs/plan/needs/53-12d-4-opening-mac.md` now covers these parts too,   with a film of an oil look's first two seconds.
  - 2026-12-25, #2362: the opening has one pipeline of room under the bar again.
  - 2026-12-25, #2332: slump's and levelling's starts and the frame gap are read. `filmDrain`,   `capFace`, `mixPour`, `heatPack` and `dyeDisperse` start when built only from PR 2262, which   this build did not have; their starts, the two films and `startup` parts 2 and 5 on the   51-pipeline opening stay in `docs/plan/needs/53-12d-4-opening-mac.md`.

- **53-12d-4a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-12d-4-opening-at-51.md`). (S, open): `openingtime --bar` counts every pipeline asked up to the poll that first
  sees a step, so it counts the first five builds behind the show (88 against a ledger of 83, 76
  against 71). Reading the count at the step itself (the ledger's `opening` list plus on-frame builds)
  would make the owed number 71 today. A check change: its own PR with a `check-skeptic` pass.

- **53-12d-4b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-12d-4-opening-at-51.md`). (M, open): six kernels Classic waits for and never asks in its first 40 steps:
  `decay:rgba32float`, `mixPour:rgba32float`, `air/air splat`, `hsKrylov:thin`,
  `bodyAdvectSub:rgba32float`, `upsampleDelta:r32float`. Each needs its own condition (a live mix or
  bodies, an opening flag for the air, pours kept until built in `filmDrain.ts`, walls for the Krylov
  solve), and `passes.ts` is 169 bytes under the size limit, so each is a move beside it first.

- **53-12d-4c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-12d-4-opening-at-51.md`). (M, open, wants a Mac film): the cap's four kernels (`capSpread`, `capVote`, `capFace`,
  `capCurve`) are the three slowest compiles of the opening (4.38, 3.63 and 3.52 s on software WebGPU).
  Starting the cap when built is the same mechanism, but the cap shapes the oil's edge from the first
  frame, so it needs a before and after film of an oil look's first two seconds.

- **53-12d-4d** — **Shipped** 2026-12-25, #2362 (`docs/plan/log/2026-12/25-53-12d-4f-split-carry-one-kernel.md`). (M, open): film drain (two kernels) with `mixFilm` and `mixFilmMu`, and the two
  `hsLift` kernels, by the same mechanism; then the fusions (`surfaceAdvect` with `surfaceAdvectOn`,
  `bodyAdvectSplitSub` with `bodyAdvectSplitOnSub`, 53-12d-3b's `carryCourant` with `carryPlan`).
  Together with 4a to 4c these reach about 52.
  - 2026-12-25, #2332: its film part is here and its `hsLift` part shipped in #2227. The fusions are left, as   53-12d-4f.

- **53-12d-4f** — **Shipped** 2026-12-25, #2362 (`docs/plan/log/2026-12/25-53-12d-4f-split-carry-one-kernel.md`). (S, open): one pipeline of room is left under the bar. The fusions 53-12d-4d names
  (`surfaceAdvect` with `surfaceAdvectOn`, `bodyAdvectSplitSub` with `bodyAdvectSplitOnSub`,
  `carryCourant` with `carryPlan`) are the next ones to take when something needs it.
  - 2026-12-25, #2362: tried for the software cost and dropped: loading both textures always (110 against 86 ms), one branch   at the top with a copy of the work for each substep (123 against about 70), splitting once in a pass   beforehand (`encode` allows no more passes a step: 193 of 193), and a WGSL `override` (two pipelines again).   Not tried: reading the 13 to 20 distinct cells a cell needs once, in place of about 60 loads.

- **53-12d-4i** — **Shipped** 2026-12-26, #2383 (`docs/plan/log/2026-12/26-53-12d-4i-lava-pop-starts-moving.md`). (S, open): in Lava Pop the drops can be seen to start moving all at once, about 0.09 s after
  the oil's own pull (`capCurve`, `capSpread`, `capVote`, `capFace`) is built, 0.77 s after the first step. The
  timing points to those parts but it is one film, not proof: film it again with their start held back and see
  whether the motion moves with it. If it does, build them before the first step (four pipelines, and the
  bar has room for one) or ease the pull in from nothing over its first half second.
