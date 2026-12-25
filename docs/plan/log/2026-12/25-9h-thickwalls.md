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
