# Archive: 46. The quality and efficiency hunt: a faster opening, no dropped frames, the look kept

The closed items of [`docs/plan/46-quality-efficiency-hunt.md`](../46-quality-efficiency-hunt.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Items

- **46-0 · The guards** (**shipped**, this PR): `npm run samelook` (the look kept, above;
  controls every run on Classic and Roy: the same tree twice byte for byte, the two trees'
  bundles differing exactly when src/ does, a rounding-sized change passing, and a coarser
  grid, half the picture's pixels, a tenth slower flow and Ferro Paint's magnet off each
  failing) and `openingtime --bar --owed=count` in Measure's browser2 part, on software WebGPU (Classic
  asks WebGPU for at most 52 pipelines before its first step, main 66; owed until 46a). Reviewed by a skeptic
  pass before merge; what it found and was fixed is in the PR.
- **46a-2 · A smaller display: shipped by 14v-12** (2026-11-14, a Claude thread, not
  Antigravity's: the owner's report of a thirty-second start on a phone). The opening
  compiles the display with only the effects its look can reach and builds the whole one
  behind the show; every look the same bytes (`npm run leandisplay`). Story in
  `docs/plan-shipped.md` §14v-12; what is left of it is 14v-14 and 14v-16.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46f · The ear's view and the desk's clock render themselves, not the shell**~~
  (**shipped**, `npm run renders`: components rendered a second with the band 5,840 → 11 on
  the laptop, 714 → 0 on the phone; no sound 531 → 1 and 65 → 0; story in
  `docs/plan-shipped.md`).
- ~~**46g · The poured liquids' fields are carried only once something is poured**~~
  (**shipped**, `npm run encode`: a thin-gap step 400 dispatches, direct and indirect, → 334,
  the open plate 500 → 494, and a liquid poured brings its carries back; `physics`,
  `liquids`; with it 14ab-11's first parts, the uploads of a step with bubbles or music
  1.33 MB → 0.04 to 0.24, and the liquids' step asking for no flush at all; story in
  `docs/plan-shipped.md`).
- ~~**46r · Three writes in one step shared the args name `'current grid'`**~~ (**shipped**
  with 15e-1, `npm run argnames`; story in `docs/plan-shipped.md`, "15e-1 (met again as
  14ab-16) and 46r"). 46r-1, above, was found with it.

## Items

- **46a · A faster opening** (**shipped** — story in [`docs/plan-shipped.md`](../plan-shipped.md#46a-a-faster-opening-2026-11-14)):
  Classic's opening ledger cut from 67 to 52 pipelines (WebGPU calls before the first step
  cut from 68 on main to 54–57 with `later` builds starting ahead of step 1; down from 66
  WebGPU / 65 ledger before `heatPack`/`heatUnpack` landed on main), via five back-to-back
  kernel fusions (`deltaFold`, `forcesB`, `grainStep`, `decay`, `packVel`), direct `cpuMulTex`
  sampling in `deltaFold` (keeping `cpuDyeTex`/`cpuVelTex` upsampling), `enc.clearBuffer` in
  `clear()` (keeping `mgZero` in `hsCycle()`), `velScratch` freeing `scaleDye:dye`, and
  deferring `jacobi:dye`, `airGiveSub:thin`/`airGiveThin:thin`, `beadDrops`/`beadHoles`/`beadFinish`,
  `packDyeBodies`, and `output` behind the opening (`later`). Removed `--owed=count` from
  `scripts/checks.json` (`openingtime --bar` still prints 54 > `OPENING_MOST = 52` because all
  52 ledger pipelines are drawn in Classic's first 40 steps after `#811` and `prepareShow` starts
  `later` before step 1 — flagged for `46-3`); `samelook` 0.00% diff across all 6 looks,
  `physics` 20/20, `thingap` 16/16, `argnames` 9/9, `liquidpush` 9/9, `dropcolour` 4/4, `videoflow` 24/24.
  Main's deploy open shard startup first-step time (was 15.48 s) to be recorded after merge.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46k · `dyeDisperse` runs as an exact no-op where diffusion is zero**~~ (**shipped**,
  `disperseDye` and `disperseWanted` in `src/gpu/fluid/passes.ts`: gated on `bodies || dm > 0
  || (kappaT > 0 && dispCells > 0)` so Classic and the other looks with Diffusion Rate at 0
  and no Oil Bodies skip the full-grid dispatch; Oil Bodies stays outside the gate because
  `bodyUnspread` clamps `dye` against `oilDye` after `slump` and `decayDye`; `samelook`,
  `physics`, `encode`; story in `docs/plan-shipped.md`).

## Items

- **46b · The frame budget's written items** (Antigravity): H2c-7, H2c-labels, ~~H2c-6~~ (shipped, 2026-11-13), ~~H2c-9~~ (shipped, 2026-11-26, 19ak-24a), ~~H2c-8 and H2c-5~~ (**shipped**: `encode` cleared `h2c5` and `h2c8`, `samelook` passed), then H2c-2 once H2c-3 and H2c-1 merge. Each
  takes its id out of its owed line and carries `same-look`; H2c-5 (first-order velocity) is
  a physics trade and ships only if `samelook` stays green.

## The audit of 2026-11-13: where a frame's CPU and GPU go, measured and read

- ~~**46o · Song ID listens and matches on the page's thread**~~ **retired with Song ID (2026-11-27)**: the owner retired automatic song identification, so nothing captures or matches any more and the hitch is gone with it; the brief was pulled from Antigravity's queue. The item stands for the day Song ID comes back from `archive/song-id/` (M): every six seconds with a
  local library, a new AudioContext and a ScriptProcessor for four seconds, then the match
  (a 192k-sample resample, about 86 FFTs) in one block. Into the ear's context by a worklet
  and the index's worker. Check: long tasks over 8 ms in 30 s with the band and one track.

## Items

- **46e · 120 Hz frames** (**shipped** 2026-11-28 with 52-12: the governor's missed step is a
  frame interval owing a step and a half (`MISS_STEPS` 1.45 in `src/lib/governor.ts`) or a frame
  that drew two steps, not 25 ms; `120hz` out of `--owed`, `npm run rungs` 155/155 with 46e-5
  owed, was 149 and two owed. The check-skeptic's first read found the first line, a step and a
  quarter, gave sixty up on an on-time 144 Hz plate; the 46e-3 lines below hold it. Poster at 120 Hz, the 18
  replays: steps skipped after the opening 1135, 31, 362, 20, 37 and 18 on six of them → 0 on
  all; sixty given up at 4.0 s on every one, was 4.0 to 60.0 s or never. Every control the
  same, so nothing is spent from the picture. Not yet seen on a real 120 Hz screen: the owner's
  ProMotion laptop arrives in December, 46e-2 records its stamps): 14aa-5. The real step clock and
  governor (and the draw gate, one clock) replayed on a 120 Hz screen with the 60 Hz
  replay's machines, at two stamp scatters (none, ±0.05 ms). On main, Poster's costs at one
  miss in eight give sixty up after 13.5 s, 60 s or never with regular stamps (1135 steps
  drawn two to a frame in three minutes on one seed), 4.3 to 12.1 s at ±0.05 ms, where 60 Hz
  gives it up at 4.0 s: a frame that holds the loop three refreshes is exactly 25.0 ms at
  120 Hz, and `frameMs > MISSED_MS` does not count it. Owed: no step skipped and at most 1 %
  of images held off a step's time after the opening, and sixty given up within 6 s.
  Controls (green on main, so the fix cannot spend the picture): every machine even at
  60 Hz; the light, Classic and feather plates even at 120 Hz and making the same moves as at
  60 Hz; Poster never below its 60 Hz picture; the replay's catch-up cap read from the
  visualizer. A governor with every line halved fails them. Two sketches pass (a miss past
  1.25 steps, `antigravity/46e-proof-throwaway.diff` in the project's shared files; or
  `frameMs >= MISSED_MS`); which is right is the build's to argue. The build takes `120hz`
  out of `--owed` in `scripts/checks.json`. Brief row: queue once Antigravity's credits are
  back (not queued).
