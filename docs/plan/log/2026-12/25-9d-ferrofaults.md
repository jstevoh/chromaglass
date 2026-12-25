# 9d: ferrofluid smaller faults (draft WIP, stopped at time limit)

Ships: none

Draft work in progress for the three `9d` faults in `docs/plan/09-ferrofluid.md`
(sub-half brown ghost smears, Ferro Maze white table clipping, and the kick
pulse), committed as-is when the session reached its time limit.

Three shader edits and a draft measurement script are included:
`src/gpu/wgsl/fluid/labyrinth.ts` (`phaseMu`) raises `wellNeed` inside labyrinth
regions (`alpha > 0.0`) with `wellWall = 15.65 * k2 * baseWell` (capped by the
explicit biharmonic limit `(1.9 / max(A.b.x, 1e-4) - 64.0) / 16.0`) and drops
`repel * (1.0 - close) * step(1e-6, A.b.z)` from `mu.g`;
`src/gpu/wgsl/plate/shared.ts` (`onGround`) multiplies `bg * f.rgb` instead of
painting opaque `f.rgb` on bright lit light tables (`U.ledPlatform != 0 && milkScatter <= 0.001 && dot(bg, vec3f(0.299, 0.587, 0.114)) > 0.5`)
so clear Pure White `[15]` liquid (`[0, 0, 0]` absorbance) no longer clips
`#f4f3ef` to 255; `src/gpu/wgsl/plate/phaseChem.ts` rolls meniscus excess past
`0.96` smoothly toward `0.99` on Classic (`U.lightModel <= 0.001`); and
`scripts/ferrofaults.mjs` (wired as `npm run ferrofaults` in `package.json`,
not added to `scripts/checks.json`) measures all three faults.

## Notes
- **9d**: `npm run ferrofaults` (384², `thinGap=1`, 240 steps, Mac GPU) went
  from `2/7 checks passed` before the shader edits (`ferro-paint` haze `46.6%`,
  `magnet-garden` haze `29.2%`, `ferro-maze` haze `13.8%`, `ferro-maze` + Pure
  White `any255 46.01%`, bare `#f4f3ef` meniscus `any255 1.59%`, `ferro-maze`
  kick `frameD 2.67 -> 4.06`) to `7/7 checks passed` after (`ferro-paint` haze
  `16.0%`, `magnet-garden` haze `11.7%`, `ferro-maze` haze `4.0%`, `ferro-maze`
  + Pure White `any255 1.53%`, bare `#f4f3ef` meniscus `any255 0.00%`,
  `ferro-maze` kick `frameD 2.80 -> 3.87`).
- **9d**: Regressions left to fix before shipping: `npm run spikes` reported
  `5/7 checks passed` (4 domes `0.030` apart vs pitch `0.04` in 3 pieces, and
  `4 of 4` domes lit vs `0.0` at feet; A/B probe showed `origin/main` had
  `domes=3`, dropping `repel` from `mu.g` moved it to `domes=4`, and
  `wellScale 8.0 + noRepel` gave `domes=8`); `npm run fingers` reported
  `4/5 checks passed` (9 of 12 sectors at `+0.09`, vs 11 of 12 on
  `origin/main`; A/B probe isolated the sector drop to `wellWall`, while
  `noRepelOnly` kept 11 of 12 sectors); and `npm run ferrokick` reported
  `1/2 checks passed` (`in 0.00108`, within `0.0005`, not yet A/B'd against
  `origin/main`). Remaining queued checks (`royopen`, `milk`, `benday`,
  `linearlight`) did not finish before the time limit. `npm run litstage`
  (`9/15`) and `npm run leandisplay` (`5 failed`, identical when reverting
  `shared.ts`, `phaseChem.ts`, or both) were pre-existing on `origin/main`.
  The `magnet-garden` and `ferro-paint` 120 bpm kick-cord pulse is tracked by
  PR `#2126` (`57-10`).
