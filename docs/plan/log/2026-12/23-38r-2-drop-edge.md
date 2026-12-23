# 38r-2, 38r-2b: the drop's edge and the checks under the real 2 mm gap

Ships: 38r-2, 38r-2b

Carries Antigravity's #1942 (`DROP_HALF_GAP` 0.016 → 0.005, the real 2 mm gap's half) with what
it turned red, on the owner's 12-22 card ("Re-pick the test drops", no bar moved, the gap kept).
It answers `docs/plan/needs/38r-2-droplens.md` (deleted here).

- **The drop's edge (38r-2b).** `beadEdge()` in `src/gpu/wgsl/beadShape.ts`: where the plate
  reads the bead list, the drop lens's gradient and the projector's band are softened over a
  screen pixel (never wider than the texel); where it reads a picture, over a texel, as before.
  A ball under the real gap is 2.5 texels of the 512² mask across its radius, so a texel either
  way read its dome as level.
- **The test drops.** `npm run droplens` 13/22 → 22/22: the ball is 0.9 of the half gap shot at
  10.4x, the big drop a pancake at 3x, its dark band read as the darkest pair of pixels, the far
  stripe moved to just past the reach (0.081, the reach 0.074; the skeptic pass found 0.109 left a
  reach half as long again passing). `npm run domesurface` reads at 6x (6/6), `npm run beadround`
  at 6x in two rows (3/3; shader spread 0.18 px, control least 1.95 against 1.75 on main).
- **The CPU drops mask (src/lib/beads.ts `rasterDrops`).** Its hole fill took a neighbour filled a
  moment before in the same pass, where the GPU's reads the pass before. Under pancakes that moved
  `npm run beadmask`'s plate-draw line past its bar (26 values past 4 levels, most 72; main 17,
  most 45). Now 0 mask bytes past 8 levels and 1 plate value past 4 (most 5), 26/26.
- Also green: drops 36/36, nolight 16/16, steadycam 9/9, bubblephysics 33/33.

## Found
- **38r-2c** (S, open): the app's Drops mode still draws its drops from the 1024 × 512 picture
  (`rasterDrops`, `beadArgs.wide`), so `beadEdge()` is a texel there and a ball drop under the real
  gap still reads its dome over 2.5 texels. droplens's lens lines read the list (the rings' path);
  its `drops` pair line is the only one on the picture. Draw the drops from a list too, or read
  the picture's gradient analytically.

## Notes
- **19ak-59**: `npm run bubbleround`'s "in oil, no grid in the relief by a bubble" is red on main
  before this change (main 4bdf8d1 in the cloud: the ring 8.8 levels past a round picture's, bar 8),
  the line 19ak-59 tracks; this PR leaves the bubbles' shape alone.
