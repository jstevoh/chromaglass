# 46j-4: BubbleField.step garbage cut by phase split and flat ContactDrain

Ships: 46j-4

**What was found.** On main (`fc62e5b8`), `BubbleField.step` allocated 50 B a bubble a step in `eargc`'s 12-bubble field (10 B in `Set.clear()` across `heldNow` and `touchingNow` at 241.4 B/step, and ~30 B/bubble at un-inlined `ringAt`, `hypot`, and `stretchOf` call sites after V8's inlining budget ran out in the long body) and 159.8 B a bubble a step in a busier 20-bubble field with touching, active drainage, merging, and strain (`--trace-turbo-inlining` and sampling heap profile placed `Map.set(key, float)` boxing every contact duration as a HeapNumber, `Set.add(key)` boxing keys >= 2^30 when `min(id1, id2) >= 16`, `Map.keys()` iterators, and five un-inlined `ringAt` calls).

**What changed.**
- `src/lib/bubbleStep.ts`: extracted `stepBubbleMotions`, `stepBubbleMerges`, `stepBubbleCrowding`, `BubbleStepScratch`, `ContactDrain` (ping-pong flat typed-array pair drainage table replacing `Map<number, number>` + `Set<number>`), `filmAt`, and `stretchOf`. Each phase is called once per step with scalar parameters passed via `scratch.params` (`Float64Array`), so V8 inlines `sampleRingLiquid`, `hypot`, `filmAt`, `stretchOf`, and the velocity sampler into the loops with zero boxed doubles.
- `src/lib/bubbles.ts`: `BubbleField.step` packs step parameters into `scratch.params`, collects held straw bubbles into `scratch.held` (`length = 0`, avoiding `Set.clear()`), and delegates to the three phase helpers.

**Measured.**
- `npm run eargc`: 28/28, bubbles line `50 B` (54 B in 46j log) → `10 B a bubble a step over 12 bubbles (0.1 KB a step), 0 collections; 12 left, moved true`.
- Scratch 20-bubble busier field (touching, draining, merging, straining): `159.8 B a bubble a step` on main → `1.3 B a bubble a step` on branch.
- 600-step busier-field trajectory comparison (9 remaining bubbles, 11 merges): largest position/radius/stretch/film difference `0` bit-for-bit.
- `npm run bubblephysics`: 31/31.

## Notes

- **46j-4**: `eargc.mjs` only tests the un-crowded 12-bubble swirl under a 400 B bar; a busier touching/merging field and a tightened bar are requested in `docs/plan/needs/46j-4-bubblestep-check.md`.
