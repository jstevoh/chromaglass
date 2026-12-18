# 46j: the bubbles' garbage placed and cut, and the plate's uniforms on the garbage check

Ships: 46j, 53-13-2c

**The bubbles (46j).** `BubbleField.step` made 1,622 B a bubble a step on main (080c2fc), read
by `npm run eargc`, warm. A sampling heap profile put most of it in `Math.hypot`: V8 runs it as
a builtin that gathers its arguments into a heap array on every call, optimized or not (79.7 B
a call for two arguments, 87.7 for three, against 0.0 for `Math.sqrt(x * x + y * y)`; every
other `Math` function measured 0). bubbles.ts called it ten times a bubble a step and squish.ts
twice a cell's frame; both now call `hypot` from the new `src/lib/hypot.ts`. Then the strain's
four taps: the step is long enough that V8 inlined the sampler only at its first call site, and
a call that is not inlined boxes every double handed to it (`--trace-turbo-inlining`: considered
five times, inlined once). The four taps are one call site in a loop now, inlined. The check's
field reads 54 B a bubble a step (bar lowered 1,700 → 400 B; main's code put back reads 1,622
and fails it). `bubblephysics` 31/31, `lift` and `gridlay` unchanged.

**The plate's uniforms (53-13-2c, the line 46j's fourth site owed).** `eargc` has a
`fillPlateUniforms` line: the plate's own view at the defaults with a moving magnet, 600
frames, warm, least of three windows. 2,042 B a frame (bar 3 KB); the code just before 53-13
(940e1a0~1) reads 38 to 41 KB and fails it; 53-13-2's own tree (9054cc5) read 1.7 KB. The
control: the frame's time reached the buffer and 157 of the layout's 159 fields were written
in the window.

**The bar grid (53-13-2c's "tighten BarGrid's bar").** eargc warmed it six passes, which left
`scoreBeats` and `estimate` in V8's baseline tier (every double boxed): 1.1 KB a frame. Forty
passes (about 0.1 s more) read 94 to 114 B, what a show minutes in runs. Bar 4 KB → 400 B.

eargc 27/27 → 28/28, 5.2 s.

## Found

- **46j-2** (S, open): `Math.hypot` in frame code elsewhere, 80 B a call. About a hundred calls outside this
  PR's files: oilLay (14), beads (10), fluidSimulation (8), lens (6), bubbleDye (6),
  vortexFilaments (5), macroCamera (5), engine/coverPinch (5), gpu/fluid/phase (4), tipPad,
  slosh, pressRing, gpu/fluid.ts (3 each). Swap the ones that run per frame or per cell for
  `hypot` from src/lib/hypot.ts, then a lint line that refuses `Math.hypot` under src/ outside
  set-up code.
- **46j-3** (S, open): `fillPlateUniforms` still makes 2.0 KB a frame, by a sampling profile: 767 B in its own
  body, 280 B in `UniformPack.set`, 146 B in `clamp01`, 120 B in `lensToPlateUniforms`. A
  function that long runs its callees un-inlined (as the bubbles' step did), so the next cut is
  likely splitting it into a few functions V8 can optimize whole.
- **46j-4** (S, open): the bubbles' step still makes 54 to 145 B a bubble (54 in eargc's field, 145 in a
  busier one), in the step's own body; not placed.
- **46j-5** (S, open): the ear's reading, `AudioFeatures.update`, makes 6.5 KB an update (bar 8 KB); the
  biggest per-frame allocator eargc reads now.
- **46j-6** (S, open): eargc measures the plate's uniforms at rest only. A fuller view (audio on, macro 0.6, zoom
  4, twelve bubbles, two layers with the close-up window, camera and post chain on) read 2.55 KB
  a frame against 2.0 at rest, 85% of the 3 KB bar. Add it as a second view under the same bar
  once 46j-3's cut lands; today it would sit too near the bar to hold on CI.

## Notes

- **53-13-2c**: 46j's remaining sites (`FluidSimulation.step`/`deriveStep`, `sourceSettings`,
  `makeStatusPublisher`, `UniformPack.scalar`/`get`, `rowsToWrite`, `SongShape.update`,
  `BeadPacker.packBeads`, and the `screenrange` change) are still owed eargc lines; this PR
  does the plate's uniforms and the bar grid's bar only.
