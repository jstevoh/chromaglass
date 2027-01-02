# 37x-12o: Clear and Drain take the oil beads with the liquid

Ships: 37x-12o

`makeDrain` (`src/engine/frame/drain.ts`) cleared each layer's solver, the pour map and the bubbles, and was never handed `beadsRef`, leaving old oil beads standing on bare glass after Clear or Drain (Acid Trip showed it best). `beadsRef` is now part of `DrainRefs` and passed by `makeDrain({…})` in `src/engine/mount.ts`:

- **Clear on layer 0** empties `beadsRef.current` alongside `bubblesRef.current.clear()` and `clearPourMap()`. Clear on an upper layer leaves both bubbles and beads intact.
- **Drain** empties `beadsRef.current` on the frame the drain finishes (`drainFrameRef.current > DRAIN_FRAMES`), not at the press, so beads laid while the liquid runs out are cleared too.
- With the Beads dial up, `stepPlateBeads` still lays a fresh carpet within half a second after Clear; keeping oil off until the next pour remains **37x-12p** (for the owner).
- Removed ` -- --owed=clear,drain,wired` from the `clearbeads` run line in `scripts/checks.json`.

All Clear and Drain entry points (desk, phone `PhoneStage`/`PhonePlay`/`PhoneOwnPanels`, remote, command palette, cast/wall feed, and worker `inbox.take`) raise `clearTriggerRef`/`drainTriggerRef` and run through `makeDrain`; no alternate Clear or Drain path bypasses it.

Verification against `scripts/clearbeads.mjs` is currently blocked by an unrelated regression on `origin/main`: commit `28adb30b4` (#2646, 57-70) added `dropMoveRef` to `DrainRefs` after `d3ee9cf19` (#2731) added `scripts/clearbeads.mjs`, so `dish()` in `scripts/clearbeads.mjs` lacks `dropMoveRef` and throws `TypeError: Cannot read properties of undefined (reading 'current')` at `drain.ts:106` both before and after this change. `scripts/clearbeads.mjs` was left untouched per the brief. A scratch copy identical except for `dropMoveRef: { current: [] }` in `dish()` ran against `origin/main` (`6 passed, 3 failed`: Clear left 58 of 58, Drain left 65 of 65, `wired` handed 14 things without `beadsRef`) and against this branch with no `--owed` (`9 passed, 0 failed`: Clear 0 of 58, Drain 0 of 65, `wired` handed 15 things including `beadsRef`, upper-layer Clear kept 58 of 58).

## Notes

- **37x-12o**: check fix owed in `scripts/clearbeads.mjs:75-87` (`dish()` needs `dropMoveRef: { current: [] }` after #2646 `28adb30b4` added `dropMoveRef` to `DrainRefs`). Side note: `layPlate` (`src/engine/lay.ts`, look changes rather than Clear/Drain) also calls `fluid.clearAll()`, `clearPourMap()` and `bubblesRef.current.clear()` without clearing `beadsRef`; left untouched as outside this item.
- **37x-12p**: unchanged — owner decision on whether oil should stay off the glass after Clear until the next pour.
