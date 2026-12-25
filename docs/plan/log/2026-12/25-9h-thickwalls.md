# 9h: Thin, even ferrofluid walls in Ferro Paint and the maze

Ships: 9h

On `main` (`8b9b60e7c`, 512² Thin Gap, 480 steps), ferrofluid walls coarsened two to four times wider than the Bond-number wavelength `λ` (`mazeBond.ts`):

- Ferro Paint (`detail 0.5`, `phys λ = 12.3` cells): `w2AP 15.9` cells (`1.29λ`), ridge p50/p90/max `19/27/47`, spectral `λ = 46.5` (`3.78λ`), cover `36.4%`, grey `71%`.
- Maze 18 (`detail 0`, `phys λ = 21.3` cells): `w2AP 37.9` cells (`1.78λ`), ridge p50/p90/max `43/63/89`, spectral `λ = 256.0` (`12.00λ`), cover `18.4%`, grey `37%`.

Four root causes drove the coarsening:

1. `phaseCapillary` (`src/gpu/fluid.ts`) applied `FERRO_SIGMA` surface tension alongside `mazeForce`'s Ohta–Kawasaki `local = W f'(c) - ∇²c` tension, double-counting surface tension by `1.86×` at 256², `2.30×` at 384², and `2.73×` at 512² (`phaseCapillary` scales as `N²` while `mazeForce` scales as `N`) with no opposing dipole repulsion. `phaseCapOn` now yields when `mazeFlow` runs (`ferrorest` still runs `phaseCapillary` when there is no labyrinth or spikes).
2. `MAZE_UNIFORM` (`src/gpu/fluid/constants.ts`) was `0.45`, holding the uniform coil's repulsion to 45% of the full coil field `mazePeriod` and `mazeBond.ts` use for `λ`. Now `MAZE_UNIFORM = 1`, and `phaseMu` takes `max(A.b.z, sat * (1 + FINGER_REPEL * close))` so the hand magnet does not double-add on top of the coil's saturation.
3. `mazePeriod` (`src/gpu/wgsl/fluid/labyrinth.ts`) set `α = ((1 + m_f²) k²)²` (`∝ k⁴`, linear stability) instead of the sharp-interface minimum-energy amplitude `α = σ C(m_f²) k³` (`mazeAlphaScale` in `src/gpu/fluid/mazeBond.ts`, `σ = √(2W)/6` in `phaseMu`), which let equilibrium stripes widen as `λ^(4/3)`.
4. `phaseMu` wrote `repel` into `.g` (Cahn–Hilliard diffusion in `phaseCH` / `phaseCHVolume`), smearing uniform-coil stripes into sub-half-full grey film; `.g` now carries `local` alone and `repel` moves ferrofluid only via `mazeForce`'s incompressible Darcy flow.

After the fix, new harness `scripts/thickwalls.mjs` (`npm run thickwalls`):

- Ferro Paint (`phys λ = 12.3` cells): `w2AP 6.9` cells (`0.56λ`), ridge p50/p90/max `7/11/27`, spectral `λ = 15.1` (`1.22λ`), cover `36.0%`.
- Maze 18 (`phys λ = 21.3` cells): `w2AP 8.6` cells (`0.40λ`), ridge p50/p90/max `9/15/25`, spectral `λ = 24.4` (`1.14λ`), cover `17.2%`.
- No-field control: `w2AP 45.4` cells (`2.13λ`); mass drift `0.0001%`.

## Notes
- **9p**: keeping `repel` out of `phaseMu.g` (`local` alone) made `npm run fingers -- --owed=far`'s held/free width ratio pass (`0.85`, band `0.75–1.33`).
- **9h**: check moves owed for `scripts/fingers.mjs` (`free.end.width > 0.02` pins `main`'s coarsened 16-cell walls on 384² where a physical 16-cell labyrinth's half-period is `0.0164` raw `2A/P`; `0.8 * SPIKE_ONSET` rim fingers and `+0.06` ring count under full coil) and `scripts/spikes.mjs` (dome/foot counts with `ferroLabyrinth: 0.58` under sharp-interface `α`).

## Judged on the owner's Mac (real GPU, Metal), 12-25

The change was merged onto `main` (`cf39f42`) and every ferrofluid check was run once on both trees on the MacBook Pro, before and after, and Magnet Garden and Ferro Paint were filmed 40 s each way (Chromium on the MacBook Pro, physics only, colour not judged).

| check | main | with the walls |
|---|---|---|
| `thickwalls` (this PR's harness, copied onto main) | 2 of 6 | 6 of 6 |
| `spikes` | 7 of 7 | 7 of 7 |
| `maze`, `domes`, `ferrolook`, `ferropour`, `bondmaze`, `ferroedge`, `ferrorest` | all ok | all ok |
| `ferrodye` | 3 of 5 | 3 of 5, the same two lines |
| `fingers -- --owed=far` | 4 of 6 | 4 of 7 |

- `spikes` is green on the real GPU both ways (10 domes 0.026 apart, 5.3% white, against main's 13 domes 0.028 apart, 4.0% white), so the 4 of 7 read on the software GPU does not carry to Metal and no bar of `spikes` moves.
- `fingers`' far region: free width 0.0180 over 21.0%, held 0.0153, ratio 0.85 inside 0.75 to 1.33 (main 0.0324, 0.0194, 0.60). The owed line passes, so `far` leaves `--owed` in `scripts/checks.json` here. `thickwalls` is registered there too (open shard).
- Films (reelreader): Ferro Paint's form scale 2.28% of the width before, 1.46% after; Magnet Garden 2.97% and 2.62%; liquid speed a little lower both (4.2 to 3.4 and 1.9 to 1.7% of the width a second).

## Found
- **`fingers` is red on main on the real GPU** (4 of 6): the hand's magnet reads 3 fingers on the +0.06 circle where the bar is 7, and the black is drawn 15% where the bar is under 15%. No run of main read by `npm run culprit` in its last 40 printed the check, so nothing had said so.
- **`ferrodye` is red on main on the real GPU** (3 of 5, the same with the walls): "where the black grows into colour, the colour leaves" (36% left) and "dye poured under a pool comes out of its middle" (41% kept after 600 passes, 89% with the exchange off).
- **`fingers`' two bars that the walls now miss wait on the owner's answer** (`docs/plan/needs/9h-fingers-bars.md`): the far region's control floor `free.end.width > 0.02` sits above a true-wavelength wall (0.0164 at 384²), and line 1 reads 0/9/16/6 with the hand's magnet and 5/0/0/0 under the spike onset.
- Both looks' pictures turn over faster with the walls: reelreader's half-life 0.8 s before, 0.3 s after.
