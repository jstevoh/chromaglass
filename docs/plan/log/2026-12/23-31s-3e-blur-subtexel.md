# 31s-3e: `blurAlpha` stops moving edges under a texel

Ships: 31s-3e

**What was wrong.** 31s-3b (PR 2002) made `blurAlpha`'s wide branch an exact Gaussian over the texel grid. That is right for a wide sigma, but under about 0.7 texel a Gaussian sampled only at the texel centres no longer adds up to a straight line on a straight ramp. So the blurred edge sits somewhere that depends on where the edge falls between two texels, not only on where it really is. A mirror of the shader in Node (float32) put a linear ramp off by 0.058 texel at sigma 0.433 (bTex 0.45), 0.023 at 0.5 and 0.004 at 0.6. The back-plate lights carry (52-4b, AG #1804) showed it: its black-ground fringe read 0.317 px against 0.258 (1.23, bar 1.2) on main 4221243a, and moved 0.95 to 1.25 as the edge stepped through four quarter-texel positions. On the main before PR 2002 the same carry read 0.99.

**What changed** (`src/gpu/wgsl/plate/shared.ts`, inside `blurAlpha`'s wide branch only): each texel's weight is now the exact area of the texel's bilinear tent under a Gaussian, cut hard at ±2.5 sigma (`BLUR_CUT`), instead of the Gaussian's value at the texel centre. A tent convolved with any kernel reproduces constants and straight ramps exactly on a texel grid, whatever the sigma, so the weights add up to one and the edge sits where it is. The weight is a second difference of the twice-integrated cut Gaussian, `J(d+1) − 2J(d) + J(d−1)`. `blurRamp` is J, written with an Abramowitz–Stegun erf (`blurCdf`, error under 1.5e-7). Sigma is widened by `BLUR_WIDEN = 1.0475619` so that the cut keeps the Gaussian's variance. As sigma goes to 0, the kernel becomes plain bilinear. The tent makes the hard cut continuous, so the kernel is C1 and is zero where a texel leaves the window. The 3×3 narrow branch, the tap pairing and the 11×11 fallback are unchanged. `blurPairWeight` and the `dMin2` shift are gone. With the wider window, the pair count covers up to bTex 3.97 (was 4.16) before the fallback.

**Measured.**
- Node mirror: a ramp is reproduced to about 1e-6 texel at every sigma (was 0.058/0.023/0.004 at sigma 0.433/0.5/0.6).
- With the 52-4b carry on top: the fringe ratio at the four edge positions is 1.03/1.05/1.03/0.95 (was 1.23/1.25/1.11/0.95). `npm run backband` 4/4, black ground 0.266 px vs 0.258 (1.03).
- `npm run filmrings` 18/18. Soap-film knot at zoom 3 is 1.33/1.17 (x/y), was 8.22/7.07 in 31s-3b's read. Defaults zoom 3 is 1.09/1.13. Wide shot second difference is 1.00/1.00 at zoom 1.3 and 1.03/0.98 at zoom 3.
- `npm run wgsl` checked 370 shaders. `npm run samelook`: all checks passed. `npm run lint`, `npm run sizes` and `npm run planlog` are ok.

**Tried, rejected:** a smooth taper on top of the tent kernel, in place of the hard cut. It cuts into the tent, and the ramp is off by 3.8e-2 texel.

## Found
- **31s-3e** (S, shipped here): `blurAlpha`'s wide branch moved an edge by up to 0.058 texel under sigma 0.7, depending on where the edge fell between texels (found landing 52-4b over 31s-3b).
- **31s-3f** (S, open): no check reads `blurAlpha`'s shift-linearity on its own. 52-4b's backband reads it through the fringe. A node check that mirrors the wide branch and asserts that a ramp is kept within 1e-3 texel at sigma 0.3–4 would hold it directly. That check was owed for 31s-3b too.

## Notes
- **31s-3d**: the fallback threshold moved from bTex 4.16 to 3.97 (a 2.5 sigma window instead of 2.2 sigma).
