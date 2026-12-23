# 38r-2: re-read scripts/droplens.mjs for DROP_HALF_GAP = 0.005
Need: check
Item: 38r-2
Run: `npm run droplens`
Waits: Claude Code to update `scripts/droplens.mjs` so the ball checks use a drop smaller than the real 2 mm half gap (`0.005`, `0.96` cells at `192`) instead of `Rs = 3 / 192`, and to decide on `38r-2b` (`bubblesDrops.ts` `soft` using `1/512` mask texel vs screen pixel `spx`, and `droplens.mjs` passing a `512²` canvas mask whose outer-texel antialiasing swallows the dark band past `0.960` of `Rb`)
Added: 2026-12-22

With `DROP_HALF_GAP = 0.005` (`src/gpu/wgsl/plate/view.ts`), `npm run droplens` printed `13/22 checks passed` on the Mac GPU:
- `Rs = 3 / 192` is now a pancake (`dropFlat = 0.68`, `halfPoint = 0.917`), so the ball checks (`turnedOk` left/right and top/bottom `0%`, `reach` `0 px`, `small.dark` `78%` at `0.75..0.85`, `clear.dark` `78%`, `early/late` `0%` at `0.7`, `mag` `×1.024`) fail.
- `Rb = 7 / 192` projected band only reaches `68%` at rest (`half as bright Infinity of the radius out`, predicted `0.965`) and `Infinity` when pressed (`0.0150` gap, `rhoPress = 0.0025`, predicted shift `0.018`), because the dark band (`0.960..1.000` of `Rb`) sits inside the `512²` canvas mask's outer-texel antialiasing and `bubblesDrops.ts:350-359` softens `DROP_CORE` by `1/512` instead of `spx`.
