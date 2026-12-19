# 52-4b: the back plate's lights through the front surface, per band

Ships: 52-4b

Under Light = Physical, `src/gpu/wgsl/plate/layer1.ts` now evaluates the back plate's near field (`derived1`), normal (`surfaceNormal` / `gradNormal` / `sobelNormal`), wall light (`wallLight1`), boundary contrast (`edge1`), meniscus (`meniscus`), lamp-ground relief (`reliefVec`), and back-plate ring light (`backRingLight`) at each band's own Cauchy ray `fuv1 + surfRay.xy * bandK[i]` whenever `surfOn()` is active and the bands separate by at least `0.1 * phasePx1` (`allBands`, matching `backFluid` in `src/gpu/wgsl/plateSurface.ts`). Each band also keeps its own raw and gooey-contrasted coverage (`aB`) so additive rim brightening and the gooey edge sit on each band's own dye rather than bleeding across `fluid1.a = max(a_R, a_G, a_B)`. When `!allBands` (Classic or flat Physical), the single-pass `i = 1` path executes the same arithmetic in the same order as `main` and leaves `backfoam.mjs:102` and `lampcontrol.mjs:102-106` intact. `scripts/checks.json` drops `--owed=fringe` from `npm run backband`.

Measured on `origin/main` (`79727e21b`): `npm run backband -- --owed=fringe` read white ground `0.255 px against 0.258 (0.99 of Cauchy's)`, level top `0.000 px`, black-ground green shift `14.628 px against 14.707`, black-ground fringe `0.167 px against 0.258 (0.65 of Cauchy's)`, weights `0.86, 0.87, 0.86`.
Measured on branch: `npm run wgsl` compiled `69` lean displays (`79.2–103.8 KB` against `391.3 KB` whole) and `358` shaders; `npm run backband` read white ground `0.260 px against 0.258 (1.01 of Cauchy's)`, level top `0.000 px`, green shift `14.618 px against 14.707`, weights `0.86, 0.85, 0.85`, and black-ground fringe `0.349 px against 0.258 (1.35 of Cauchy's)` via `scripts/backband.mjs:146`'s `g = (hi + lo) / 2` thresholding.

## Found
(none)

## Notes
- **52-4b**: With `boundaryContrast = 0.45` and `gooeyEffect = 0.45` under `lightModel = 1`, the black-ground disc has a bright 1-px rim (`hi = 248`) around a `140` interior; `scripts/backband.mjs:146`'s `g = (hi + lo) / 2 = 124` clips the lower half of the rim and leaves only `16` levels above `g` in the interior, amplifying subpixel phase aliasing across one pixel (`0.28x–1.55x` in a 2D CPU twin, reading `1.35x` at `14.62 px` on GPU) even when the unthresholded centroid (`sum(y * v) / sum(v)`) is `0.99x` of Cauchy's (`docs/plan/needs/52-4b-backband-measure.md`). `npm run surface` and `npm run backfoam` could not run locally because `owner-mac` remained held by deploy runs (`50496930544`+); `backfoam.mjs:102` and `lampcontrol.mjs:102-106` source checks match.
