# 53-21b: direct bounded gas transfer across foam films

Ships: none

Replaced the face-by-face `foamGasPass` in `src/gpu/wgsl/fluid/foamGas.ts` (and its dispatch in `src/gpu/fluid/foamGas.ts`) with direct oil-edge-to-oil-edge transfer using matched fixed-point `i32` deltas (`foamGasPass` + `foamGasApply`), leaving the film's pure-water interior untouched and bounding every cell's transfer to its clamped `[0, 1]` oil and room. Also updated `filmAt` to select the narrowest axis by physical width across the film (`(d1 + d2 - 1) * stepLen`) instead of grid step count, which reduces 0..90 deg transfer anisotropy in CPU testing from 29% (`0.0180..0.0232`) to 8.5% (`0.0213..0.0232`).

Why: in the face-by-face pass, 4 Jacobi sweeps with a linear-distance `rise` guess (against `waterFace`-weighted resistance) and per-face clamping at `FOAM_GAS_FACE_MAX` left non-zero divergence inside pure-water film cells. In a 1D CPU replica of the old kernels, water film cells went to `-0.33305` (4 sweeps, linear rise), `-0.14236` (16 sweeps, harmonic rise), and `-0.04079` (64 sweeps, harmonic rise); in a 2D curved-film replica (`dp = 0.005`), the old pass hit `-0.49665`, and even workgroup-tiled RBGS with frozen oil cells and per-face clamping hit `-0.07323` to `-0.2254` (`1.09645` at `dp = 0.05`; `1.54927` unclamped).

With the new transfer (`FOAM_GAS_SCALE = 16777216`, `0.999 / (8 * cells)` budget per ray direction and `cells >= 2` overflow into `qb - sd`), a jittered 192^2 float32 CPU replica stayed strictly inside `0..1` (`neg: 0`, `over: 0`) across `dp = 0.0005`, `0.01`, and `100`, with oil-times-gap drift `3.11e-10` to `2.45e-9` and side-count rates `4: -111.4, 5: -1.7, 6: +147.7, 7: +264.6` at `dp = 0.0005`.

GPU verification (`npm run wgsl` and `npm run foamage -- --seconds 20`) was blocked during this run because `reelreader-mac-2` (`run 51907032207`, `test-mac`) held the Mac film queue past the 15-minute wait limit. Those checks remain to run once the Mac queue clears.

## Notes
- **53-21b**: stays open for its other two parts (the dial's show pacing, ~11,000x a real froth's rate, and replacing oil cells standing for gas with real gas pressure) and for measuring the new transfer on `npm run foamage` line 9 (`-0.101..1.092` on main against `0.05`) alongside `53-21m` (the control lay itself overshoots to `1.208` at `1.7 s` with the dial at `0`).
