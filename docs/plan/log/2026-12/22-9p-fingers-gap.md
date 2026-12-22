# 9p: record missing-check wall for `npm run fingers` gaps (no code changed)

Ships: none

Checked `9p` against `origin/main` (`d473522cc`), PR #200 (`9i`), open PRs, `docs/plan/log/`, and `docs/plan/needs/`; it has not shipped and has no open PR.

**9p audit (2026-12-22, no code changed)**: blocked on two checks that do not exist yet (`scripts/fingers.mjs` only tests `magnetStrength: 0`, `HAND` at `spikeAmt = 1`, and `FAR` at `0.8 * SPIKE_ONSET` where `spikeAmt = 0`), and Antigravity does not write or edit checks. Adding the intermediate-`spikeAmt` and far-labyrinth cases in `scripts/fingers.mjs` (or a sibling check) clears the wall; once those checks exist on `main`, any localization fix in `phaseMu` (`src/gpu/wgsl/fluid/labyrinth.ts`) can be measured against them alongside `npm run fingers` and `npm run maze`.

## Notes
- **9p**: `phaseMu` (`src/gpu/wgsl/fluid/labyrinth.ts`) computes `close = spikesClose(A.a)` once per workgroup, so while the hand magnet is held, `outVal.y = local + repel * (1.0 - close) * step(1e-6, A.b.z)` removes `repel` from `phaseCH` across the entire plate, including the uniform coil's `A.b.z` share far from the hand. On `N = 384` for the `HAND` magnet (`strength = 0.9`, `height = 0.135`, `radius = 0.05`, `coilChi = 0.45`, `period = 0.045`): `|Bz|` drops to `0.0198` at `r = 0.18` and `0.0066` at `r = 0.25` (`lc(Bz) = 0`), inside `fingers.mjs`'s measurement rings (`edge0 ≈ 0.165` + `[0.06, 0.09, 0.12, 0.15]`), whereas `sat` stays `0.7596` at `r = 0.25`, `0.5889` at `r = 0.30`, and `0.0959` at `r = 0.50` (`lc(|B|) = 0.998` at `r = 0.25`, `0.138` at `r = 0.30`, `0` at `r = 0.35+`). Replacing `close` with local `smoothstep(SPIKE_ONSET, SPIKE_FULL, |Bz|)` would therefore push `repel` back into `phaseCH` diffusion in the finger zone. At `Maze Detail = 0`, `wellNeed` peaks at `0.66 < baseWell = 1.0`, so only `.g`'s `repel` term changes at default Detail.
- **9p**: `npm run fingers` on `origin/main` waited >15 min behind `runnerhold.mjs` (`reelreader-mac-2` run `51002175477`, then deploy `51003183771` on `owner-mac`, tools shard) and was stopped per the 15-minute wait limit. No GPU shader edit was made without GPU measurement.
