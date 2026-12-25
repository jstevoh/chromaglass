# 46v-3, 46v-4: the solver step stops building lists

Ships: 46v-3, 46v-4

- **46v-3** (step's own garbage). After the stage closures went (46v-2), what the step still
  made each time was mostly array literals: every dispatch was handed its reads, its arguments
  and sometimes its targets as a fresh `[...]`, a hundred of them in `fluid.ts`. The callees
  only read the array while the call runs (a bind group that misses copies it), so the same
  array can be filled and handed over again. `src/gpu/fluid/lists.ts` holds one array per
  length, `FluidFields.arg8` takes eight numbers where a list of them was built, and the step
  hands over no literal now. Heap sampling at a 128² grid over six hundred steps: the step's
  own allocation 1.58 KB to 0.89 KB a step, the whole encode 11.6 KB to 11.0 KB.
- **46v-4** (the timing arrow). `stepParticles` made a new `(label) => ...` on every step the
  stages were timed. It is one field now, `particleTiming`.
- `npm run encode` counts both in the source, each with a control that puts one literal or the
  arrow back and must be counted.

## Found

- **46v-5** (S, open): `src/engine/frame/draw.ts` makes a new `(label) => ...` for `splatParticles` on every frame
  the stages are timed: the same shape as 46v-4, outside this change's files.
  Keep one arrow beside it, as `FluidFields.particleTiming` does.
- **46v-6** (S, open): the step still samples 0.89 KB a step. Break it down by line (the
  sampler counts what V8 inlines into `step` as the step's own) and cut what is a list or a
  function; a boxed number may be all that is left.

## Notes

- **46v-2** the three arrows handed to `new DropDye` are still in the step and are being
  removed on another branch; `encode`'s function-count line stays red until that lands.
