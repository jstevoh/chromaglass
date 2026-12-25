# 53-12d-6: gate thin-plate lift and closing weight until built

Ships: 53-12d-6

In `src/gpu/fluid.ts`, both the `lifting` and `closing` branches of `'thin body'` called
`hsRun` on `hsLiftSource` and `hsLiftRelax` / `hsLiftRelaxOil` before checking `liftBuilt`.
On looks that open on a flat, non-oil, rocking thin plate (`comet`, `galaxy`, `bass-drop`,
and also `cyberpunk` and `acid-trip`, which `src/presetsBeat.ts` flattens to `plateUpright: 0`
so `open.sealed` is false), those calls compiled `fluid/hsLiftSource:thin` and
`fluid/hsLiftRelax:thin` synchronously on a frame.

Both branches are now gated by `liftReady(relax)` / `liftKernelReady(name)` (zero-allocation,
so `step` still allocates no functions and keeps `encode` clean): when a kernel is missing,
`hsRun` is skipped and `closed` stays `[0, 0]` (the direct-weight fallback `hsBody` already
uses when `A.b.w` is 0). Outside a pending behind-the-show prepare (`!this.pipelines.isBehind`),
each missing kernel is requested once via `prepareCompute` off the frame, matching `sealReady`
and `stirReady`. `prepareThinGap()` also builds `hsLiftSource:thin` and `hsLiftRelaxOil:thin`
alongside `buildStir()`, so labs awaiting `prepareThinGap()` still have them from step 1.
`prepare()` and `opening.ts` are untouched, adding zero pipelines to any look's opening wait
against 53-12d-4's bar of 52.

Measured on Mac Metal (warm shader cache):
- `node scripts/openingtime.mjs --bar --runs 1 --owed=count`: `85 (the ledger's opening lists 83)`
  before (`first step 1.05 s, building 0.39 s`) and after (`first step 1.61 s, building 0.60 s`).
- `npm run encode`: `32/33 checks passed` before and after (H2c-2 owed on `main`: 193 dispatches
  against at most 184); thin gap 512² 30 steps: `128 direct and 65 indirect dispatches a step`,
  `16.3 KB a step (86 B a dispatch)` → `15.7 KB a step (83 B a dispatch)`, `step` `1.86 KB` →
  `1.79 KB`, `0 functions made in step's source, 43 stages`.
- `node scratch/check_lift_late.mjs` (startup check 5's `openings()` logic, 40 steps and 3 s on
  `classic`, `comet`, `galaxy`, `bass-drop`, `cyberpunk`, `acid-trip`): on `main` (`6c46e85b2`),
  all five non-classic looks recorded `onFrame` containing `fluid/hsLiftSource:thin` and
  `fluid/hsLiftRelax:thin`; after this change, none of the six do (only `cyberpunk`'s unrelated
  `plate/surfaceWrite` remains in `onFrame`).
- `npm run draught`: `10/10 checks passed` (`Rain Drip 0.5` and `Plate Rock` both keep `100.0%`).
- `npm run oillift`: `8/9 checks passed` before (`main` `6c46e85b2`) and after; line 4
  (`the rim holds a lens`) reads `0.5% of its oil kept` on both (pre-existing on `main`).
- `npm run planlog`: `planlog: all ok`.

## Found
- **53-12d-6b** (S, open, waits on 53-12d-4 / PR #2215): on a warm Mac cache, `prepareShow`'s
  `later` queue can finish building `hsLiftSource:thin`, `hsLiftRelax:thin`, `stirSource:thin`,
  and `stirFlow:thin` within `OPENING_SECONDS` (3 s), so once `liftReady`/`stirReady` open,
  `startup.mjs` check 5 still sees them in `ledger.asking` (`late`), even though nothing
  compiled on a frame. Once #2215's `startsBuilt`/`gated` registration lands, register the gated
  lift and stir kernels there too.

## Notes
- **53-12d-2**: `plate/plate blit bgra8unorm` (all except `galaxy` in the warm Mac run) and
  `plate/surfaceWrite` (`cyberpunk`) remain unrelated plate-side late asks / on-frame compiles.
- **53-12d-6**: `cyberpunk` and `acid-trip` also compiled `fluid/hsLiftRelax:thin` on a frame on `main`
  because `src/presetsBeat.ts` sets `plateUpright: 0` on both, turning `open.sealed` off.
