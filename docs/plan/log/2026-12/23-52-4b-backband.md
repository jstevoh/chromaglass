# 52-4b: the back plate's lights through the front surface, per band

Ships: 52-4b

Under Light = Physical, `src/gpu/wgsl/plate/layer1.ts` now reads the back plate's near field, normal, wall light, boundary contrast, meniscus, lamp-ground relief and ring light at each band's own Cauchy ray (`fuv1 + surfRay.xy * bandK[i]`) whenever the surface is on and the bands part by at least a tenth of a pixel (`allBands`, as `backFluid` in `src/gpu/wgsl/plateSurface.ts`). Each band keeps its own coverage, so the rim and the gooey edge sit on each band's own dye. With the bands together (Classic, or a flat Physical top) the single pass runs main's arithmetic in main's order. Built by Antigravity as PR 1804, carried onto main here.

The check's read moved, on the owner's answer (2026-12-23, "do what's best" on the card "centroid read vs park"): on the black ground `scripts/backband.mjs` now weighs the light disc by all its light above the window's darkest pixel, not by what stands above the middle level. With the lights split per band the disc is a bright one-pixel rim (248) round a dimmer middle (140); the middle level (124) kept only the rim's upper half, and which rim pixels cleared it turned on where the rim fell across the pixel grid. The white ground keeps the middle level (a shadow, no rim, steady). The owed bounds move with the read (0.4/0.8 to 0.2/0.5 of Cauchy's: main reads 0.29 to 0.33 by the centroid), and `scripts/checks.json` drops `--owed=fringe`.

Measured in the lab (software WebGPU), disc swept by quarter pixels, on main with 31s-3e's blur (PR 2027) under it:
- middle-level read on the build: 1.45, 1.41, 1.17, 1.11 of Cauchy's at phases 0, 1/4, 1/2, 3/4 px (bar 0.8 to 1.2);
- centroid read on the build: 1.03, 1.05, 1.03, 0.95;
- main, lights still at the green ray: middle level 0.53 to 0.65, centroid 0.29 to 0.33.
- `npm run backband` on this branch: 4/4, white ground 1.03 of Cauchy's (0.266 px against 0.258), black-ground fringe 0.266 px against 0.258 (1.03).
- `npm run backband -- --owed=fringe` on main with the new read: 3/3 and fringe owed.

The same carry read 0.99 on the main before PR 2002 (31s-3b) and 1.23 on 4221243a after it, swinging 0.95 to 1.25 with the edge's phase: 31s-3b's sampled Gaussian moved edges under a texel at small sigma. That is fixed first, as 31s-3e (PR 2027), and this carry lands on top.

## Found
(none)

## Notes
- **52-4b**: Antigravity's needs file (52-4b-backband-measure, "is the middle-level read right?") is answered by this PR and not carried.
- **38w-19e**: the owner's same answer covers the held-press checks' method change in `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (lengthen the hold, radial share in magnitude form); it lands with PR 1802's carry once 38w-19f (held press not round on springy glass) is fixed.
