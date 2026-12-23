# 38r-2: a drop is a pancake past half the real 2 mm gap

Ships: 38r-2

`DROP_HALF_GAP` in `src/gpu/wgsl/plate/view.ts` moved from `0.016` (half the old 6 mm gap) to `0.005` (half the real 2 mm rest gap `DISH_GAP_METRES / 2 / DISH_METRES`, matching `airHalfGap` in `src/gpu/wgsl/bubbleOptics.ts`). At 0.005 (0.96 cells of a 192 grid at rest) only droplets under a cell are balls, and the median (`1.18` cells) and common three-cell beads touch both glasses as pancakes.

`mergeRelax` in `src/lib/beads.ts` now takes its unit as `HALF_GAP_UV = (0.5 * DISH_GAP_METRES) / DISH_METRES` (`0.005`, `0.96` cells at 192) instead of `3 * grid / 192`, with `MERGE_TAU_S` scaled by `(HALF_GAP_UV / (3 / 192)) ** 3` (`0.005898` s) so a three-cell drop keeps its tuned `0.18` s relaxation time (`npm run drops` `36/36 checks passed`, `4.24 cells in 0.510 s`, `2.12 cells in 0.065 s`).

The closeup camera's bubble wall (`src/gpu/wgsl/plate/bubblesDrops.ts:169` and `src/gpu/wgsl/bubbleShape.ts:304`) keeps the old `0.016` through a temporary `camBubbleHalfGap(uv)` helper so this PR does not move `38h-18e` ahead of its `airlens` and `closeupdepth` re-derivation (`npm run closeupdepth` `5/5 passed`).

`npm run droplens` ran `13/22 checks passed` on the Mac GPU: the `Rs = 3 / 192` ball checks fail because a three-cell drop is now a pancake (`dropFlat = 0.68`, `halfPoint = 0.917`). See `docs/plan/needs/38r-2-droplens.md` and `## Found` below.

## Found
- **38r-2b** (S, open): At `DROP_HALF_GAP = 0.005` (`2.56` texels on a `512²` mask), the projected drop's dark band (`t >= DROP_CORE`, `0.960..1.000` of a `7`-cell drop's radius) lies inside the outer texel of `beadTex`'s antialiasing when a `512²` canvas mask is passed (as `scripts/droplens.mjs` does), and `src/gpu/wgsl/plate/bubblesDrops.ts` softens `DROP_CORE` by `px = 1 / textureDimensions(beadTex).y` (`1/512`) instead of screen pixel `spx`, making `soft = 0.273` (`smoothstep(0.436, 0.982, t)`). Measured in `npm run droplens`: `Rb = 7 / 192` only darkens to `68%` at rest (`edge = Infinity`) and `Infinity` when pressed to half gap (`0.0025`, `1.28` mask texels). Soften by `spx` and/or evaluate the projected band from the analytic bead list (`beadRingsAt`, `38h-17`).

## Notes
- **38h-18e**: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
