# 52-4b: black-ground disc centroid measure in scripts/backband.mjs
Need: check
Item: 52-4b
Run: npm run backband
Waits: fix `scripts/backband.mjs:146` (`chan`'s `g = (hi + lo) / 2` threshold on `light = true`) so it measures the black-ground disc's centroid without amplifying subpixel rim-clipping aliasing (`0.349 px`, `1.35 of Cauchy's`) when per-band `boundaryContrast` and `gooeyEffect` are active
Added: 2026-12-19

With `52-4b` built in `src/gpu/wgsl/plate/layer1.ts`, `npm run backband` passes all three controls (white ground `1.01 of Cauchy's`, level top `0.000 px`, green shift `14.618 px` vs `14.707`, weights `0.86, 0.85, 0.85` of Classic's), while the black-ground `fringe` line reads `0.349 px against 0.258 (1.35 of Cauchy's)` (and `1.26` with `boundaryContrast = 0`, `1.47` with `gooeyEffect = 0`, `0.95` only when both are `0`). A 2D CPU twin matching the GPU render (`1.45` at `14.6 px` with `chan()`) shows the unthresholded centroid (`sum(y * v) / sum(v)`) is `0.99 of Cauchy's`, while `g = (hi + lo) / 2 = 124` (half of the `248` rim peak, only `16` below the `140` disc interior) clips the lower rim and swings `0.28x–1.55x` across one pixel of subpixel phase.
