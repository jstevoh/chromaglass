# 31s-3b: exact texel-dense Gaussian for `blurAlpha`'s wide branch

Ships: 31s-3b

Replaced the wide 5×5 bilinear stencil in `blurAlpha` (`src/gpu/wgsl/plate/shared.ts`, used whenever `blurFluid * U.gridSize >= 0.5` or `U.derivedOn <= 0.5`) with a separable Gaussian over the integer texel grid using hardware bilinear tap pairing (`BLUR_W5_SIGMA = 0.9614115`, `BLUR_MAX_PAIRS = 11`, 1-texel C1 smoothstep boundary taper `blurPairWeight`, and closest-texel `dMin2` shift to avoid `exp` underflow at tiny `sig`). The 3×3 narrow branch (`U.derivedOn > 0.5 && bTex < 0.5`) is unchanged.

For `bTex <= 4.16` (covering every shipped preset, 640 px defaults, `filmrings`' wide shot, and 1920 px max Gooey × PostBlur at grid 768), every texel in the `2 * tCount` footprint is weighted once with its exact Gaussian weight (`9` taps at `bTex = 0.50–0.75`, `16` at `1.08`, `25` at `1.26`, `64` at `2.67`, `121` at `4.00`). Past `BLUR_MAX_PAIRS` (`bTex > 4.16`, only reachable at high Gooey × PostBlur on small windows with large grids), a fixed 11×11 separable Gaussian spans `±2.2 * sigma` uniformly (121 taps) instead of attempting invalid cross-texel pairing.

Measured with pure-Node exact-WGSL mirror (`scratch/blur-31s3b-exact-wgsl.mjs`, `const_field_err=3.33e-16 anyNaN=false`):
- `b = 0.50` (`pair`, 9 taps): `iso 1.11 -> 1.026`, `knot 4.60 -> 0.81` (`peak 1.03`), `sig 0.594 -> 0.433`
- `b = 0.75` (`pair`, 9 taps): `iso 1.29 -> 1.015`, `knot 3.58 -> 1.35` (`peak 1.35`), `sig 0.799 -> 0.690`
- `b = 1.08` (`filmrings` wide, `pair`, 16 taps): `iso 1.43 -> 1.004`, `knot 21.95 -> 1.24` (`peak 1.24`), `sig 1.062 -> 1.012`
- `b = 1.26` (640 px defaults, `pair`, 25 taps): `iso 2.51 -> 1.001`, `knot 4.04 -> 1.10` (`peak 1.10`), `sig 1.260 -> 1.202`
- `b = 2.00` (`pair`, 36 taps): `iso Inf -> 1.004`, `knot >999 -> 1.03` (`peak 1.03`), `sig 1.923 -> 1.847`
- `b = 2.67` (1920 px max, `pair`, 64 taps): `iso Inf -> 1.002`, `knot 2.56 -> 1.01` (`peak 1.01`), `sig 2.593 -> 2.494`
- `b = 4.00` (`pair`, 121 taps): `iso Inf -> 1.001`, `knot >999 -> 0.96` (`peak 1.06`), `sig 3.846 -> 3.703`

## Found
- **31s-3d** (S, open): `blurAlpha` extreme fallback for `bTex > 4.16` (high Gooey × PostBlur on small windows with large grids, e.g. `640 px` at `grid 768`, where `bTex` reaches `12.0`): currently caps at a uniform 11×11 separable Gaussian spanning `±2.2 * sigma` (121 taps). Replacing it with a two-pass separable blur when `bTex > 4.16` would make even that extreme corner texel-dense and isotropic.

## Notes
- **31s-3b**: `npm run filmrings` waited 15 min on the Mac GPU queue behind deploy run `51267618257` (`plate` shard ended, `show` shard at 8 min) and was stopped per the queue rule. GPU harnesses owed once the Mac queue clears: `npm run filmrings`, `npm run wgsl`, `npm run leandisplay`, `npm run samelook`.
- **31s-3b**: Check owed (Claude writes checks): assert `blurAlpha` wide-branch isotropy and knot smoothness across `bTex = 1.08, 1.26, 2.67` (plus `filmrings`' `wide` shot, currently printed only).
