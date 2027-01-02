# 47g-21: a shallow pool's life is its surface, not a clock

Ships: 47g-21

With Pool Depth up, `FluidLayer` (`src/gpu/fluid/layer.ts`) used to drop `dropLayer` when
`layerSettleSeconds` ran out (five levelling times of a 1 cm bump on the pool at rest, capped at
120 s), losing any standing pour heap and all its water in one frame (0.377 mm at 120.0 s on
0.1 mm, 0.270 mm at 7.7 s on 1 mm).

The layer's life is now its surface:
- While undriven and awake, every 8 steps (`LAYER_CHECK_EVERY`) two new kernels in
  `src/gpu/wgsl/fluid/layer.ts` (`layerStatsTiles`, `layerStatsFold`, `LAYER_REDUCE_GROUPS = 64`)
  reduce H into one 16-byte `vec4f` (`mean(H − 1)`, `max H`, `min H`, non-finite count) with a
  plain shared-memory tree (no `/*#if subgroups*/` marks, since `scripts/wgsl-entry.ts` compiles
  `KERNELS` without running `specialise`). `ReadbackRing` (`src/gpu/kit.ts`) reads those 16 bytes
  without stalling; no frame awaits and no whole-layer readback or indirect dispatch is used.
- Once `max − min ≤ LAYER_QUIET_SPAN` (`0.005` pools), the pool goes quiet: still handed to the
  plate through the same texture, no longer solved, and `layerWanted` returns false so it keeps
  no wet pass alive. It ends (`layerLive = false`, `layerDepthM = 0`) only when it is also back at
  rest (`|mean − 1| ≤ LAYER_REST_EPS`, `0.0005` pools) or when Pool Depth goes to 0.
- Changing Pool Depth to another positive value while quiet updates `layerDepthM` in
  `carrierWetWanted` and keeps the quiet pool drawn at the new depth.
- A pour (`addLayerCap`), a film, a soap or alcohol pull, or `setLayer` wakes the pool as it
  stood (never relaid at rest) and increments `layerWake`; each ring slot remembers its sequence
  number and wake count, discarding answers from before the last wake, an older readback epoch,
  or a disposed solver. Per-step array allocation in `driveShares` was replaced with scalar
  helpers (`soapShare`, `alcShare`).
- `layerSettleSeconds`, `LAYER_SETTLE_SCALE`, and `layerSettle` were removed. Across a grid move,
  `handOver`/`takeOver` carry `{ h, depthM, quiet }` instead of the clock's remainder: area
  averaging a level field leaves it level, so a quiet pool arrives quiet with its depth and water
  intact (and `layerWake` increments to invalidate pre-move reads).
- While testing at 512×512, a flat `setLayer(2, 1)` pool failed to go quiet because `f32`
  cancellation in `layerStart`, `layerSmooth`, and `layerRestrict` (multiplied by `M ≈ 343` and
  `ℓ² ≈ 48` at 512²) perturbed the flat pool past 0.005 pools a step (and by 0.0009 at 128²).
  Rewriting `LAYER_MG`'s `sums` and those three kernels in difference form `(u' − u, p' − p)` made
  a flat pool exact (`span 0.00e+0`, `quietExtra 0`) at both 128² and 512².

Measured against `main` (`8cbbfa4fd`):
- `PW_WEBGPU=1 npm run poolkeep` went from `5 passed, 0 failed, 8 owed` (with
  `--owed=hill,water,rest`) to `13 passed, 0 failed` (no `--owed`; `scripts/checks.json` drops
  `--owed=hill,water,rest`).
- `npm run regrid` gained one new line for a quiet pool twice its rest depth across `192 → 128`:
  `8/8 checks passed` (`quiet after 0 steps (0.0% of 52594 solve workgroups); before 2.0000 pools
  of 1.000 mm, moved 2.0000 of 1.000 mm, 10 s on 2.0000 of 1.000 mm`); control with `layer` carry
  removed failed (`after=null, later=null`).
- `npm run wgsl`: `checked 438 shaders` (`pipelines: 344 compute and 102 render built`).
- `npm run pourheap`: `9 passed, 0 failed`; `npm run finelayer -- --owed=pull,lag`: `8/8 checks
  passed (pull, lag owed)` (47g-20 `0.0e+0`); `npm run filmlevel`: `20 passed, 0 failed`.
- `npm run layerpull`: `5/9` on both `main` and this branch (same four pre-existing failures).
- `npm run marangonidrop`: `9/9` on `main`, `8/9` here — every physics check of line 7 passed,
  failing only on `the settle clock reads NaN s (the old solver's NaN)` because `layerSettle` was
  removed.
- Layer workgroups a step (0.1 mm syrup pour, 10 steps of 0.1 s): `128²` `9507` active (`13830`
  bare, `23337` total, `0` extra quiet); `512²` `372771` active (`225990` bare, `598761` total,
  `0` extra quiet).

`docs/plan/needs/47g-21-pool-life-check.md` was deleted and replaced with
`docs/plan/needs/47g-21-pool-life-owner-eyes.md`.

Round-1 review repair (CHANGES on `94508a7d`): `layerStatsTiles` previously scanned the whole
square grid and `layerStatsFold` divided by `n * n`. On a thin-gap dish (`thinGap: 1`), `openFace`
closes every face past `OPEN_RIM` (`0.5`), so the corners stayed at `H = 1` for ever and a level
pool of `1.5` inside the dish never fell to `LAYER_QUIET_SPAN` (`3173` extra workgroups a step on
the reviewer's 64-cell, 2 mm run, against `0` extra on a square). `askLayerCheck` now passes
`this.layerThin ? OPEN_RIM : 0` as `rim` (renamed from `pad0`), `layerStatsTiles` skips cells at or
past `A.rim` using the same `(vec2f(p) + 0.5) / f32(n)` test as `insideDish` while counting the
kept cells in `partials[wid.x * 2u + 1u].x` (buffer sized `LAYER_REDUCE_GROUPS * 32`), and
`layerStatsFold` divides by the counted cells instead of `n * n` so "back at rest" is unbiased on a
dish. Added the `thinGap: 1` dish arm to `scripts/poolkeep.mjs`, and removed the retired
`layerSettle` clock from line 7 of `scripts/marangonidrop.mjs` (agreed by the owner on 2027-01-02).
Non-drawing checks (`lint`, `sizes`, `readmes`, `planlog`, `checks`, `build`) passed after the
repair; the GPU re-runs waited past 20 minutes on the Mac lock and are listed under `Left:` on PR
#2809 for the reviewer in a cloud session.

## Found

- **47g-21-eyes** (S, open): a pour on a shallow pool watched past two minutes on 0.1 mm and past ten seconds on 1 mm on a real GPU (`docs/plan/needs/47g-21-pool-life-owner-eyes.md`).

## Notes

- **47g-21**: Check move owed: `scripts/marangonidrop.mjs:416,418,452` pins `layerSettle > 0 && < 120 && clockAt === clock`; 47g-21 removes the settle clock and its carry. Mutant for `scripts/mutants.json` is listed in the PR body under `Left:` (not edited here). No new control was added, so there is no phone part.
