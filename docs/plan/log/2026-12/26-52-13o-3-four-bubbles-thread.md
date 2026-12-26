# 52-13o-3: drop foam threads wholly inside a fourth bubble

Ships: 52-13o-3

Where four bubbles crowd one another, `computeFoamCells` emitted a Plateau border for every mutually crossing triple even when a fourth bubble had strictly lower power along the entire chord of the radical axis inside the three cells. In the Laguerre cell decomposition the page and tracer share, those points belong to the fourth bubble, not to the triple.

`src/lib/rayCells.ts` now tracks lower-indexed crossing neighbours (`adjLo`) and spheres wholly enclosed by a larger sphere (`enclosed`), trims each candidate triple's chord `[-half, half]` linearly against every neighbour crossing `i` (using `pow_l(P + t d) - pow_i(P + t d) = c0 + c1 t`), omits any border whose surviving segment is empty (`<= 1e-12 * ri` or `c0 < -1e-12 * ri²` when parallel), and keeps `t = 0` when exposed or moves the emitted point to the midpoint of `[tMin, tMax]` when a fourth bubble covers the plane-of-centres point while leaving part of the chord exposed.

Measured on `scratch/measure-52-13o-3.mjs` (nine crowding scenarios):
- Three 3 mm bubbles + one 1.2 mm bubble underneath: 4 borders (3 wholly inside a fourth bubble) -> 1 border (0 inside); same with bubble indices reversed (`4 -> 1`).
- Tight 2D square of four 3 mm bubbles with bubble 3 moved inward: 4 borders (2 wholly inside) -> 2 borders (0 inside).
- 3D tetrahedron with bubble 3 enclosing the chord of `(0, 1, 2)`: 4 borders (1 wholly inside) -> 3 borders (0 inside).
- Four bubbles with a 5 mm bubble enclosing bubble 0: 2 borders (1 wholly inside; 26 of 9,600 CPU-traced pixels differed up to 0.8065) -> 1 border (0 inside; 0 pixels differ).
- Partial cut covering `t = 0` (`z = 0.012000` inside bubble 3): 4 borders (`pointInside=1`) -> 4 borders (`pointInside=0`, emitted point shifted to `z = 0.011033` m).
- 3D tetrahedron (`D = 1.5 R`), three 3 mm bubbles + one 1.5 mm bubble wedged in the middle, and symmetric 2D square of four equal bubbles: all 4 borders kept (0 inside).

No export shape or `CGP1` wire format changed. `src/lib/rayCells.ts` alone changed.

## Found
- **52-13o-3b** (S, open): carry each Plateau border's exposed segment bounds `[tMin, tMax]` in `CGP1` and clip the rounded corner in `trace.msl` to that segment when a fourth bubble covers only part of the chord (as in a tetrahedral node where four threads meet). Requires a wire/export change between `src/lib/rays.ts` and `mac/Sources/ChromaGlassRay/`.

## Notes
- **52-13o-3**: check owed in `scripts/raycontractCells.mjs` for four crowding bubbles (omitting threads wholly inside a fourth bubble and placing surviving threads' points outside other bubbles' Laguerre cells).
