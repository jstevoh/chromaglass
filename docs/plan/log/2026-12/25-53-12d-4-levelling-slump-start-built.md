# The opening stops waiting for the surface's levelling and the dye's slump

Ships: none

53-12d-4 stays open: 88 → 76 asked before Classic's first step, against the owner's bar of 52.

`node scripts/openingtime.mjs --bar --runs 1 --owed=count` on main `5bb1df5` (software WebGPU, three
runs) read 88 pipelines asked of WebGPU before Classic's first step, 83 of them in the ledger's opening
list and five more that the first wave behind the show starts before the check's 50 ms poll sees the
first step. First step at 15.45 s, 14.43 s of it building.

Twelve of the 83 were kernels a part of the step runs with, not kernels the first step cannot start
without: the nine of `SurfaceHeight.step` (the oil surface's advection, its levelling's multigrid) and
the dye's three slump kernels. They now start when built:

- `PipelineCache.startsBuilt(builds)` (`src/gpu/kit.ts`) says whether a part may run yet. In a lab, a
  harness and a `?prepare=0` opening it is always yes, so every lab picture is as it was. In a show it
  is no only between the end of the opening's builds and the end of the list built behind it
  (`isBehind`), and only until the part's own kernels are built; it starts no build itself.
- `prepareShow` builds those twelve first behind the show (`startsFirst`, ahead of a grid move's
  kernels). How long the wait is depends on the GPU. On software WebGPU in a cloud session it was
  timed: Classic's slump started 28 s after the first step and its levelling 190 s after (about 9 s a
  slump kernel and 18 s a surface kernel, one at a time on the compute lane). On a Mac it is not
  measured yet; about a second is an estimate from the 70 ms a kernel that
  `docs/plan/log/2026-12/17-53-12d-5-keep-move-cold-open.md` read for builds behind the show.
- While levelling waits, the surface is laid again from the step's mix on every step
  (`SurfaceHeight.lay`), so it stays on its oil as the flow carries it. That holds for a look that lays
  its own oil and for one that pours it at the seed height onto a clear plate, which is Classic. The
  first version of this change missed the second: `npm run surfaceheight` part (e) read 13.764% of the
  poured surface left where it was poured while the oil moved on; it now reads 0.000%, and 9.049% once
  the wait is over and levelling moves it, which is the control that the part does start. A surface a
  keep, a carried field or the host has shaped is left alone.
- The ledger behind `npm run startup` records the ask of such a part's kernel only when that ask builds
  it on the frame, so a look is not called leaky for running a part that waited for its kernels.
- That alone would have let a part that never starts read as green: nothing asked early, nothing built
  on a frame, and the part off for the whole show. So while a harness holds the ledger, `startsBuilt`
  writes each kernel in the ledger's `gated` with the time its part first found them all built, and
  `npm run startup` part 5 (`scripts/startupgates.mjs`) fails a look where one had not started when the
  look's time ran out and was never asked for, and fails if one is back on the opening's list. Both
  faults were put into the code by hand and read on Classic through the same two functions: with the
  surface's kernels never read as built it printed `not started when the look's time ran out, and
  never asked for: classic (surfaceHeight/surfaceAdvect, …` for all nine, and with the slump's rows
  built ahead it printed `back on the opening's list: classic (fluid/slumpFaces:r32float,
  fluid/slumpSmooth:r32float, fluid/slumpApply:rgba32float)`. With the faults out, Classic, Macro Bead and Galaxy read through the same two functions with a 260 s cap
  answered `ok: true`, `12 kernels start when built, in 3 looks`: the slump's gate opened 27 to 33 s
  after each look's first step and Classic's levelling 190 s after it.

After: **76 asked (the ledger's opening lists 71)**, on the same software WebGPU, read twice: first
step at 13.84 s before main was merged in and at 15.19 s after (14.10 s of it building). One run each
on a shared machine, so the seconds are noise here and only the count is claimed. `--owed=count` stays in the check's run
line; only its `why` gained the new number. The bar is the owner's and was not touched.

What a cloud session could not show. `npm run startup` is a Mac check: on software WebGPU its parts
1, 1b, 2 and 4 are red on main too, and part 5 gives a look twenty seconds, where the levelling needs
about two hundred here, so part 5's new line can only pass on a Mac (or with `STARTUP_LOOK_CAP=240`).
Part 5 on this branch also names reds that are on main and are not this change's: Classic's
`plate/plate blit rgba8unorm` asked late (53-12d-6, `docs/plan/needs/53-12d-5-open-shard-mac.md`) and
the two `hsLift` thin kernels in five looks
(`docs/plan/log/2026-12/17-53-12d-5-keep-move-cold-open.md`). `npm run slump` did not finish in a
cloud session (forty minutes with no line printed, stopped); the slump's lab never waits, so its
numbers are not expected to move, but that is not measured here.

This is the order things start in, not a shortcut in the physics: levelling and the slump are the same
kernels with the same numbers, starting a beat after a show's first frame. The phone runs the same engine
and gets the same opening; nothing in `src/components/phone/` changes.

## Found
- **53-12d-4a** (S, open): `openingtime --bar` counts every pipeline asked up to the poll that first
  sees a step, so it counts the first five builds behind the show (88 against a ledger of 83, 76
  against 71). Reading the count at the step itself (the ledger's `opening` list plus on-frame builds)
  would make the owed number 71 today. A check change: its own PR with a `check-skeptic` pass.
- **53-12d-4b** (M, open): six kernels Classic waits for and never asks in its first 40 steps:
  `decay:rgba32float`, `mixPour:rgba32float`, `air/air splat`, `hsKrylov:thin`,
  `bodyAdvectSub:rgba32float`, `upsampleDelta:r32float`. Each needs its own condition (a live mix or
  bodies, an opening flag for the air, pours kept until built in `filmDrain.ts`, walls for the Krylov
  solve), and `passes.ts` is 169 bytes under the size limit, so each is a move beside it first.
- **53-12d-4c** (M, open, wants a Mac film): the cap's four kernels (`capSpread`, `capVote`, `capFace`,
  `capCurve`) are the three slowest compiles of the opening (4.38, 3.63 and 3.52 s on software WebGPU).
  Starting the cap when built is the same mechanism, but the cap shapes the oil's edge from the first
  frame, so it needs a before and after film of an oil look's first two seconds.
- **53-12d-4d** (M, open): film drain (two kernels) with `mixFilm` and `mixFilmMu`, and the two
  `hsLift` kernels, by the same mechanism; then the fusions (`surfaceAdvect` with `surfaceAdvectOn`,
  `bodyAdvectSplitSub` with `bodyAdvectSplitOnSub`, 53-12d-3b's `carryCourant` with `carryPlan`).
  Together with 4a to 4c these reach about 52.

## Notes
- **53-12d-4**: 88 → 76 here (ledger 83 → 71). The plan's line says "Trim `surfaceHeight` (10
  pipelines in Classic's ahead list)": nine of the ten no longer wait; the tenth, `surfaceSeedMix`,
  lays the oil's surface on the first step and stays in an oil look's opening.
- **53-12d-1**: its line reads "88 → 80 asked"; main read 88 again on 2026-12-25 before this change
  (the ledger 83), so later work added what it took out.
- **53-12d-4**: A Mac reading is owed, `docs/plan/needs/53-12d-4-opening-mac.md`: the opening's seconds on
  Metal, how long after the first step each part starts, part 5's new line, and a film of the first
  seconds for a pop when levelling starts.
