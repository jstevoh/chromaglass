# 9r: directed ferrofluid carry skips the gather search

Ships: 9r

**What was wrong.** `phaseCarry` (`src/gpu/wgsl/fluid/phase.ts`) searched every cell in the
`(2R + 1)^2` box around `p` for every hand carry of the ferrofluid, including directed strokes
(the Finger and a directed Blow, `A.b.w <= 0.5`). Only a radial puff (`outward = true`,
`A.b.w > 0.5`) needs that search, because each sender's outward vector depends on its offset from
the hand's centre. On a 512² plate with the remote's widest directed Blow (`amt = 6`,
`radius = 16`, `r = 64 px`, `hop = 29 px`, `rim = 28540 cells`), the loop ran `4032` loop steps
and `3971` candidate checks per rim cell (`113565944` checks total), taking `4.140`–`5.490` ms a
call on Apple Metal (`apple metal-3`).

**What changed.** Added a direct-read branch in `phaseCarry` for `A.b.w <= 0.5`, matching
`mixCarry`'s approach: every cell shifts by the same integer `shift = vec2i(round(A.b.xy * A.b.z * S.n))`,
so only `p` itself (when `p + shift` leaves the plate or `shift` is zero) and `q = p - shift`
(when on the plate and `shift` is non-zero) can land on `p`. The two terms are added in the same
`(j, i)` order as the radial gather loop so boundary cells where both send to `p` stay
bit-for-bit identical. Radial puffs (`A.b.w > 0.5`) keep the gather loop unchanged.

Added `scripts/carryskip.mjs` (`npm run carryskip`), which pins the original gather-loop
`phaseCarry` verbatim as a reference via an esbuild plugin, checks exact `Uint32Array` bit equality
across 7 scenes (512² widest directed Blow `+x`, both diagonals, 64² edge-overlap for both step
signs, 64² zero-cell rounded hop, and 64² radial puff), instruments `fn main` on the GPU to count
per-cell candidate checks and loop iterations, and compares uninstrumented 512² directed Blow
dispatch time.

**Measured (`apple metal-3`).**
- Before fix (`origin/main` `3be13bba5`): `npm run carryskip` failed `4/6` — `max 3971 checks/cell (3971.0 mean rim), 4032 loop steps/cell, total 113565944 checks, 5.490 ms/call` (gather ref `4.160 ms/call`, `0.76×`).
- After fix: `npm run carryskip` passed `6/6` — `max 2 checks/cell (2.0 mean rim), 0 loop steps/cell, total 290684 checks, 0.080 ms/call` (gather ref `4.140 ms/call`, `51.75×`); `7/7 scenes 0 differing bits`; radial puff kept `max 306 loop steps/cell, 291 checks/cell`; no GPU errors.
- `npm run wgsl`: `checked 373 shaders` (`296 compute and 85 render built`, both red controls ok).
- `npm run ferrohands`: `4/4 checks passed` (`worst 0.0000%` mass drift).
- `npm run lint` and `npm run sizes` passed.

## Notes

- **9r**: `scripts/carryskip.mjs` is not yet registered in `scripts/checks.json` because the
  gather-loop reference baseline (`512²` with `R = 31`) has not yet been timed on SwiftShader.
  Time `npm run carryskip -- --software` before placing it in a `lab` shard or `plate`.
