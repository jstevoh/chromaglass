# 53-12d-5: the first liquid keep and the first grid move no longer compile on a frame

Ships: 53-12d-5

The open shard's three long reds on main (run 50079397664 on the MacBook Pro, edde3b3) had two
causes, neither in the opening's own list.

**The liquid ring's first keep (54r-4) compiled four kernels on the show's first frame.**
`keepLiquid` starts with its last keep at 0, so it keeps on the first frame, and `handOver(256)`
asked `carryArea` at three formats and `mixBeadFold` through `computePipeline`, which builds on
the spot. Check 2 waited for 75 of 79 (those four missing), check 3 counted them among the 15
built on a frame, and check 5 listed them late on every look. A keep now takes only kernels
already built (`PipelineCache.builtCompute`, `FluidCore.builtPipeline`): one missing starts its
build off the frame and the keep gives null, whole, since a plate restored without its bead oil
would be another look; the ring keeps again 3 s later. A grid move still builds what it needs.

**The first grid move raced the queue behind the show.** The governor may move 8 s in (first
climb at 8.09 s in that run); the 253 later builds ran from 5.16 s to 22.96 s at about 70 ms
each, and `takeOver`'s eleven `TAKE_OVER_KEYS` were near the end, so all eleven built on the
move's frame. `movesFirst` (gpu/fluid/move.ts) puts a move's and a keep's kernels first among the
later compute ones in `prepareShow`, behind only the render pipelines: built within about a
second of the show stepping.

Measured in the cloud (SwiftShader, `PW_WEBGPU=1 STARTUP_LOOK_CAP=90 npm run startup`): check 5's
late list no longer names `carryArea` or `mixBeadFold` on any look (main: on all six it measured),
and check 3's list names neither. `npm run keepliquid` 5/5 (its lab asks again every 50 ms, as
the ring does 3 s later), `npm run gridmove` all ok (0 built on a move's frame). Checks 1-4 and 6
read SwiftShader's device losses in the cloud; the Mac's reading is a need.

## Found
- **53-12d-5** (S, Claude Code): the liquid ring's first keep and the first grid move compile
  nothing on a frame: the keep takes built kernels only, a move's kernels build first behind the
  show (`builtCompute`, `movesFirst`).
- **53-12d-6** (S, open, waits on 46v-2's `fluid.ts`): a thin opening's lift and stir are still
  asked late on four looks (comet, galaxy, bass-drop: `hsLiftSource:thin`, `hsLiftRelax:thin`;
  cyberpunk, acid-trip: `hsLiftSource:thin`). `fluid.ts`'s closing branch runs `hsLiftSource` and
  `hsLiftRelax` through `hsRun` ungated (it builds on the frame), and `prepare` makes them ahead
  only for `open.oilLift`. Gate the closing lift like `stirReady`, or make them ahead when the
  look rocks or drips on a thin plate; counted against 53-12d-4's bar of 52.

## Notes
- **53-12d-2**: check 5 also lists `plate/plate blit rgba8unorm` late on classic, comet,
  cyberpunk, acid-trip and bass-drop, and `plate/surfaceWrite` on cyberpunk: the plate's own
  list, left to brief J's `plate.ts` work.
- **53-12d-4**: `fluid/upsampleDelta:r32float` is waited for by a look and asked by none in the
  cloud run (on the Mac run it was `marangoniFlux` and `filmAdvect`): candidates to move behind.
- **H2c-2** (`npm run encode`) reads 193 dispatches against at most 184 on main edde3b3 too,
  before this change.
