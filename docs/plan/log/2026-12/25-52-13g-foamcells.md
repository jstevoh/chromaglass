# 52-13g: foam cells as clipped spheres (page half)

Ships: none

`52-13g` stays open until the Mac tracer's half (`52-13g-2`, `docs/plan/needs/52-13g-foam-cells-mac.md`) lands; this PR ships the page's half.

Added `src/lib/rayCells.ts` (keeping `src/lib/rays.ts` well under 40 KB) to compute each pressed bubble's 3D radical planes (`off_i = (d² + R_i² − R_j²) / (2 d)` along the unit line of centres, symmetric film thickness across both sides, none for separated or enclosed spheres) and each Plateau border where three mutually crossing cells meet (the point on their radical axis in the plane of the three centres when inside all three spheres, its unit direction along `n_a × n_b`, and radius `0.1 × min(R_i, R_j, R_k)`). `src/engine/frame/rays.ts` (`raysFrame`) gathers the frame's spheres once with `packRaySpheres`, computes `computeFoamCells` once, and passes `cells` to `encodeRayFields` (direct callers of `encodeRayFields` without `cells` compute them from the exact `f32` spheres written into the body). `encodeRayFields` appends a `CGP1` tail (`RAY_CELLS_MAGIC = 0x31504743`, chosen to avoid `metalProjector.ts`'s `CGF1`) after the finish (`CGT1`) and oil (`CGO1`) tails when any pair crosses, leaving today's body unchanged up to the tail so older Mac readers skip it. `decodeRayFields` reads `spheres[i].planes` and `scene.borders` directly from those bytes (never recomputing them from the spheres). Updated `src/lib/README.md` for the changed exports and dropped `cells,borders` from `--owed` on `raycontract`'s line in `scripts/checks.json` (`--owed=wall,cells,borders` → `--owed=wall`).

Shortcut kept: walls are flat radical planes rather than curved Plateau caps of radius `R_i R_j / (R_j − R_i)`, and three planes of unequal bubbles do not hold the 120° rule (`52-13g-3`). Wall film thickness (symmetric mean of crown and waterline, 385 nm) and Plateau border radius (`0.1` of the smallest cell) are not yet derived from a foam liquid fraction (`52-13g-4`).

Measured before and after (node, no Mac GPU):
- Before: `npm run raycontract -- --owed=wall` → `7 of 22 FAILED` (lines 10, 11, 11b, 12, 12b, 13, 13b); `npm run raycontract -- --owed=wall,cells,borders` → `all 22 ok (wall, cells, borders owed)` (15 held ok, 7 owed).
- After: `npm run raycontract -- --owed=wall` → `all 22 ok (wall owed)` (21 ok, `wall` owed; 0 failures).

## Notes
- **52-13g**: page half shipped in this PR; `52-13g` remains open for `52-13g-2` (Mac tracer reader `RayFields.swift`, `trace.msl`, and `npm run raytrace` line; `docs/plan/needs/52-13g-foam-cells-mac.md`).
- **52-13g-2**: still owed on the MacBook Pro (`CGP1` tail magic `0x31504743`, 12-byte header `[magic, planeCount, borderCount]`, 24-byte plane records `[u32 sphere, f32 nx, ny, nz, off, film]`, 40-byte border records `[u32 i, j, k, f32 x, y, z, dx, dy, dz, r]`).
- **52-13g-3**: flat radical plane shortcut remains; replace with curved Plateau cap and 120° rule once cells draw.
- **52-13g-4**: film thickness and border radius await foam liquid fraction on the body.
