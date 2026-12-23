# 9t-6: dispatch audit and Mac/phone measurement need (no code changed)

Ships: none

**9t-6** (`docs/plan/09-ferrofluid.md:123-125`) asks to measure the standing ferrofluid film's cost (up to four patches of `128²` on `384²`, eight substeps each, `13` dispatches per substep) on a Mac and a phone. It is still open on `origin/main` (`29983122d`); `docs/plan/53-speed-then-visuals-2.md:111` tracks it among the cost-of-a-feature items closing when measured, and `docs/judging.md:665` asks for `status.frameMs` with Magnet held plus three fingers on the Magnet on a phone.

No source or check files were changed. A WebGPU `timestamp-query` measurement script was queued under `maclock` for 15 minutes at position `#4 of 4` behind deploy shards on `owner-mac` and `reelreader-mac-2`, then cancelled per the 15-minute deploy-queue wait cap. The phone reading requires a physical phone (`docs/judging.md:665`).

Verified from source and pure-Node evaluation on `origin/main` (`29983122d`):
- `patchSize(384) = 128`, `FILM_SECOND = 0.006862 s`, `SPIKE_ONSET = 0.032552`, `FILM_FROM = 0.5`.
- At 60 Hz (`1/60 s`): `total = 2.4287` time units, clamped to `subs = 8`, `dt = 0.25`. At 30 Hz (`1/30 s`): `total = 4.8574`, clamped to `subs = 8`, `dt = 0.25`.
- Exact dispatches (`src/gpu/standing.ts`): `1` `film:window` (`48×48` workgroups) plus `107` dispatches per patch (`filmGather` `1`, `filmSum` `1`, `8 × (4 filmFft + filmPressure + filmFlux + 4 filmFft + filmApply + filmSum + filmTake)` = `104`, `filmScatter` `1`), totalling **108 / 215 / 322 / 429** dispatches/step for 1 / 2 / 3 / 4 patches (**64 / 128 / 192 / 256** `filmFft` dispatches/step).
- Both shipped ferrofluid looks exceed `SPIKE_ONSET` on their own: `magnet-garden` (`0.0776` on axis at strength `0.9`, height `0.3`) and `ferro-paint` (`0.0518` at strength `0.6`, height `0.3`); `scripts/standing.mjs`'s hand magnet reads `0.8022` on axis. Four magnets spaced at `(0.25,0.25)`, `(0.75,0.25)`, `(0.25,0.75)`, `(0.75,0.75)` plan `1, 2, 3, 4` distinct `FilmMagnet` patches in `planStandingPatches`.

## Notes
- **9t-6**: Queued `Need: mac` (`docs/plan/needs/9t-6-film-cost-mac.md`) to measure `npm run stages` on `magnet-garden` and `ferro-paint` at `384²`, plus an isolated/per-kernel timestamp pass across 1–4 `128²` patches (8 substeps each) when `owner-mac` is idle. Worth inspecting in that breakdown: `filmSum` runs as a single 256-thread workgroup looping over `16,384` cells (9× per patch), `filmScatter` dispatches across the full `384²` plate once per patch (`48×48` workgroups × 4 patches), and `filmFft` computes `cos`/`sin` per butterfly with column-major strided loads/stores (`64` dispatches per patch). Phone reading (three fingers on Magnet, `status.frameMs`, governor step-down) remains open for a physical phone (`docs/judging.md:665`).
