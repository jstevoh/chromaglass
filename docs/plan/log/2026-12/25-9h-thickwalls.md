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

**Judged on the owner's Mac (real GPU, Metal), 12-25.** The change was merged onto `main` (`cf39f42`) and every ferrofluid check was run once on both trees on the MacBook Pro, before and after, and Magnet Garden and Ferro Paint were filmed 40 s each way (Chromium on the MacBook Pro, physics only, colour not judged).

| check | main | with the walls |
|---|---|---|
| `thickwalls` (this PR's harness, copied onto main) | 2 of 6 | 6 of 6 |
| `spikes` | 7 of 7 | 7 of 7 |
| `maze`, `domes`, `ferrolook`, `ferropour`, `bondmaze`, `ferroedge`, `ferrorest` | all ok | all ok |
| `ferrodye` | 3 of 5 | 3 of 5, the same two lines |
| `fingers -- --owed=far` | 4 of 6 | 4 of 7 |

`spikes` is green on the real GPU both ways (10 domes 0.026 apart, 5.3% white, against main's 13 domes 0.028 apart, 4.0% white), so the 4 of 7 read before this does not carry to Metal and no bar of `spikes` moves. `fingers`' far region reads a free width of 0.0180 over 21.0% and a held width of 0.0153, ratio 0.85 inside 0.75 to 1.33 (main 0.0324, 0.0194, 0.60): the owed line passes, so `far` leaves `--owed` in `scripts/checks.json` here, and `thickwalls` is registered there too (open shard). The films, read by reelreader: Ferro Paint's form scale is 2.28% of the width before and 1.46% after, Magnet Garden's 2.97% and 2.62%; the liquid is a little slower in both (4.2 to 3.4 and 1.9 to 1.7% of the width a second), and both pictures turn over faster (half-life 0.8 s before, 0.3 s after).

**Answers `docs/plan/needs/9h-spikes-fingers-checks.md`**, which this PR deletes. `npm run spikes` needs no move and no fix. `npm run fingers`' `far` line passes and leaves `--owed`. Its far control's floor and its line 1 were put to the owner with the before and after film. The owner answered the first on 2026-12-25 ("Move the far floor, line 1 later"): the control's width bars, 0.02 to 0.06 of the plate and set around main's coarsened 0.0324, are now 0.25 to 0.75 of `mazePeriodOf`'s wavelength, the band `thickwalls` uses (0.0104 to 0.0313 at 384²). The walls' 0.0180 passes it and main's 0.0324 fails it as too wide; that is the band held against the readings Metal already gave, not a new run, and the run is owed (`docs/plan/needs/9h-fingers-far-metal.md`). Line 1 stays red and is the owner's call after stills (`docs/plan/needs/9h-fingers-bars.md`); the check was red on main on the real GPU before this (4 of 6), so nothing green turns red. The six readings the need asked to retake are in the table above.

## Found
- **9h-2** (S, open): `npm run fingers` is red on main on the real GPU and no run had said so. On Metal at `cf39f42` it reads 4 of 6: the hand's magnet draws 3 fingers on the +0.06 circle where the bar is 7 (3/18/13/3 on the four circles), and the black is drawn 15% where the bar is under 15%. `npm run culprit` finds the check in none of main's last 40 runs. With 9h's walls it reads 4 of 7: 0/9/16/6 with the hand's magnet and 5/0/0/0 under the spike onset, and the far control's floor `free.end.width > 0.02` sits above a true-wavelength wall (0.0164 at 384², 0.0180 measured). The owner moved the far floor on 2026-12-25 (see above); line 1 waits on the owner's answer (`docs/plan/needs/9h-fingers-bars.md`), and a still of each case, to say whether the fingers under the onset are the thin-gap labyrinth's own (the magnet's normal field raises the local Bond number in `mazePeriod`) or a fault, is owed with it.

## Notes
- **9p**: keeping `repel` out of `phaseMu.g` (`local` alone) made `npm run fingers -- --owed=far`'s held/free width ratio pass (`0.85`, band `0.75–1.33`).
- **9h**: check moves owed for `scripts/fingers.mjs` (`free.end.width > 0.02` pins `main`'s coarsened 16-cell walls on 384² where a physical 16-cell labyrinth's half-period is `0.0164` raw `2A/P`; `0.8 * SPIKE_ONSET` rim fingers and `+0.06` ring count under full coil) and `scripts/spikes.mjs` (dome/foot counts with `ferroLabyrinth: 0.58` under sharp-interface `α`).
- **9h**: `npm run spikes` reads 7 of 7 on the real GPU with the walls, so the `scripts/spikes.mjs` move the line above expected is not owed.
- **9h**: the far control's width bars in `scripts/fingers.mjs` moved on the owner's answer (2026-12-25) from 0.02 to 0.06 of the plate to 0.25 to 0.75 of the wavelength; with them `fingers` is expected at 6 of 7 on Metal with the walls, red on line 1 alone. One Metal run on the new bar is owed.
- **29b**: the two `ferrodye` lines 29b logged as owed moves read the same on Metal on main and with the walls (36% left; 41% kept, 89% with the exchange off), so 9h does not change them.
