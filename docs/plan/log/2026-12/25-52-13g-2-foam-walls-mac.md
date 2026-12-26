# 52-13g-2: the Metal tracer reads the foam cells' walls

Ships: 52-13g-2, 52-13g

The page has sent each pressed bubble's walls since the page half (the `CGP1` tail), and the Metal tracer skipped them, so two bubbles pressed together were drawn as two whole domes through each other. `RayFields.swift` now reads the tail, `trace.msl` stops each sphere at its planes and draws one soap film where two cells meet, and the need file `52-13g-foam-cells-mac.md` is removed.

`npm run raytrace` has three new lines. 0j (cloud, CPU harness) takes two 3 mm bubbles 4.5 mm apart: of 6,570 pixels of the pair, 678 pass through the wall and none passes the wrong share (worst 0.0000145, bar 0.002); drawn as whole domes, 685 are wrong. 12 and 13 need a Mac and ran on a MacBook Air: all 46 lines ok. The app reads 6 walls and 1 border, as the page's reader does, and the walls change 1,519 of the pair's 12,652 pixels, none outside its outline.

## Found
- **52-13g-5** The Plateau borders are read and counted and not drawn: there is no liquid yet where three walls meet. Being built next, on this branch's buffer layout.
- **52-13g-6** In the walled picture of three pressed bubbles a small bright sliver stays low down where the bubbles meet. Not yet known whether it belongs there; line 13 does not look for it.

## Notes
- **52-13g**: both halves shipped. The walls are still flat radical planes (`52-13g-3`) with a fixed film thickness (`52-13g-4`).
