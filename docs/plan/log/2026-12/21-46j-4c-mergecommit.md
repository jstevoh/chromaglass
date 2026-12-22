# 46j-4c: inline `commit` in `stepBubbleMerges`

Ships: 46j-4c

`stepBubbleMerges` (`src/lib/bubbleStep.ts`) asked TurboFan for 1,209 bytes of callees before considering `liquidAtCell`: two `sampleRingLiquid` calls (265 bytes each), `ContactDrain.commit` (280), `getPrev` (152), `stretchOf` (76), two `isHeld` calls (37 each), `keepNext` (67), and `hypot` (30). Even without `commit` that came to 929 bytes against V8's 920-byte cumulative inlining budget, so `commit` stayed out-of-line at 920, and cutting the budget to 800 dropped the second `sampleRingLiquid` as well (boxing its three float arguments on every touching pair).

Swapping `hypot` for inline `Math.sqrt(ddx * ddx + ddy * ddy)`, hoisting `MAX_STRETCH = stretchOf(0.95)`, scanning `held` inline, and putting `sampleRingLiquid` behind one call site with a `!snap || !poured` fast path brings `stepBubbleMerges`'s callees to 764 bytes (499 without a species snapshot), so `commit` inlines at both 920 and 800. Every trajectory matches bit for bit across the busy field, the merge-every-step field, and a species-plus-held-straw field.

Measured with `--max-inlined-bytecode-size-cumulative` on a deterministic merge-every-step field added to `scripts/eargcbubbles.mjs` and `scripts/eargc.mjs` (40 pairs = 80 bubbles in thick oil at `gapThickness = 0` on two concentric rings, two merges on every step of a 20-step window, no `ContactDrain.grow()`):

- Budget 800: `775.6 B a merge at 800` → `411.6 B a merge at 800` (40 merges on 20/20 steps, 0 collections; bar 600).
- Control at budget 300: `1918.8 B a merge` → `1506.8 B a merge` (above 600).
- Budget 920 (default): `412.0 B a merge` before (without `commit` inlined) and `412.0 B a merge` after (with `commit` inlined). `commit` takes no float arguments and returns `void`, so leaving it un-inlined at 920 did not allocate.
- `46j-4b` busy field at budget 800: `10.3 B a bubble a step at 800` → `5.8 B a bubble a step at 800` (4 merges, 0 collections; control `160.6 B at 300`).
- `npm run bubblephysics`: 32/32 before and after.

The first version of the eargc line held the 800 reading under a fixed 600 B. On a cloud Linux runner main's code read 473 B a merge at 800 (six runs), under that bar, so the line passed on the code it was written to catch. The line now asks the 800 reading for no more than 10% over the same field at a budget of 3000, where every callee inlines (361 B in the cloud before and after, five runs each): main's code reads 1.31x and fails, this change reads 1.00x and passes, and the control at 300 reads 4.10x (over 1.5x). V8's own 920 was not used as the reference because main's code reads 361 on most runs and 521 on some there.

## Found
- **46j-4d** (S, open): `stepBubbleMerges` still allocates ~254 B a merge on the steady-state path from `events.push({ kind: 'merge', x, y, r })` (~203 B) and the discarded 1-element return array of `bs.splice(j, 1)` (~139 B standalone; ~254 B combined with the event object). Replacing `bs.splice(j, 1)` with an in-place shift loop removes the splice array allocation without changing the API.
- **46j-4e** (S, open): when a live species snapshot (`snap && poured`) is passed to `BubbleField`, `sampleRingLiquid` already carries an inlined `liquidAtCell` (426 bytes, 691 in all), so `commit` (280) still falls outside the 920-byte budget in `stepBubbleMerges` (`691 + 152 + 67 = 910`). `commit` takes no float arguments and returns `void`, so it allocates nothing there; folding it into `stepBubbleMerges` would only be needed if it moves onto a hot per-pair path.

## Notes
- **46j-4c**: carried by Claude from Antigravity's PR 1878 with the eargc line made relative (above); the trim in `bubbleStep.ts` is Antigravity's, unchanged.
- **46j-4c**: `src/lib/bubbleStep.ts` keeps `ContactDrain.commit()` unchanged on the exported class; no exports changed.
