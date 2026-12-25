# 46j-4d: stop `stepBubbleMerges` allocating on every merge

Ships: 46j-4d

Replaced `bs.splice(j, 1)` with an in-place shift loop and `bs.length = last` (preserving bubble list order for later loop passes and readers such as `scripts/bubbleliquid.mjs`'s trace), pooled `'merge'` event objects on `BubbleStepScratch` (`mergeEvents` / `mergeEventsUsed`, reset beside `events` at the start of every `BubbleField.step()`, `clear()`, and `restore()`), and drained `this.events` in `BubbleField.step()` with `while (this.events.length > 0) this.events.pop()` instead of `this.events.length = 0` (which discards the array backing store in V8 13+ / Node 25 and forces a fresh allocation on the next step's first `events.push`). `stepBubbleMerges`'s arguments, return value, and exports are unchanged.

Measured on `main` (`02930cab2`) vs this branch:

- `npm run eargc` (`46j-4c`, merge-every-step field): `411.6 B a merge at 800 against 411.6 at 3000 (1.00x; 40 merges on 20/20 steps, 0 collections), 1506.8 B at 300 (3.66x)` → `188.4 B a merge at 800 against 188.4 at 3000 (1.00x; 40 merges on 20/20 steps, 0 collections), 1283.6 B at 300 (6.81x)` (-223.2 B/merge, -54.2%).
- `npm run eargc` (`46j-4`, busy field, steps 240–480): `4.3 B a bubble a step over 20 bubbles, 0 collections; 2 merges, 18 left, moved true, largest stretch 0.216` → `4.3 B a bubble a step over 20 bubbles, 0 collections; 2 merges, 18 left, moved true, largest stretch 0.216` (identical merges, count, and largest stretch to the digit).
- `npm run eargc` (`46j-4b`, busy field alone at 800/300): `5.8 B a bubble a step at 800 (2 merges, 0 collections), 182.9 B at 300` → `5.7 B a bubble a step at 800 (2 merges, 0 collections), 178.6 B at 300`.
- Steady-state isolation across 100 pre-merged fields (3,800 merges, scratch script): `301.03 B/merge` (`main`) → `251.05 B/merge` (shift only, `-50.0 B`) → `149.39 B/merge` (shift + pooled event, `-101.7 B`) → `72.12 B/merge` (shift + pooled event + `pop()` drain, `-77.3 B`; total `-228.9 B/merge`, -76.0%).
- Bit-for-bit trajectory parity vs `origin/main` (`Object.is` on every event and bubble field across every step): `busy(eargc): diffs=0, len=84592, merges=2, left=18`, `mergeevery: diffs=0, len=13818, merges=40, left=40, aliasFail=0`, and `multi-merge: IDENTICAL events_steps= 1 max_in_step= 6 left= 6`.
- `npm run bubblephysics`: `33/33 checks passed` (before and after).
- `npm run bubbleliquid`: `all 9 bubble liquid checks pass` (before and after).
- `npm run bubbles`: `15/18 checks passed` (3 unrelated optical/dye failures: dye left under bubble `1.664` vs `1.061`, saturation lost `38%`/`57%`, brightens thick/thin dye `0.336`/`0.336`; not re-run on `main` to avoid holding the GPU queue, and bit-for-bit trajectory parity confirms identical positions, radii, and events).

## Notes
- **46j-4d**: in-place shift was chosen over swap-with-last because `stepBubbleMerges` keeps the lower-index bubble on each merge (preserving `id`, straw priority, and loop order) and `scripts/bubbleliquid.mjs` compares bubble lists in index order.
- **46j-4d**: `while (this.events.length > 0) this.events.pop()` saves ~69–77 B/merge in steady state over `this.events.length = 0`, because V8 drops the array's backing store when `length` is assigned `0`.
- **46j-4d**: `BubbleStepHost`, `stepBubbleMerges`'s signature, and `src/lib/README.md` exports are unchanged. The remaining ~72 B/merge in steady state is outside the event/splice path (~33 B/merge inside the merge property writes and ~39 B/merge in pair/drain bookkeeping).
- **46j-4d**: `stepBubbleMotions`'s `bs.splice(i, 1)` on venting/dissolved removal was left untouched to keep this PR scoped to `stepBubbleMerges`.
