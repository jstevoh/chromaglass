# Archive: 47. The closeup as a macro photographer films liquid (continued)

The closed items of [`docs/plan/47-macro-photography-2.md`](../47-macro-photography-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-7c-2t-c**~~ *(shipped 2026-12-09)* (`V1`, 2026-12-08, from the closed Antigravity PR
  1341 on 2t) Built the three non-physics swap-frame fixes: (1) `FluidCore` tracks
  `plateClean` (reset on `submit()`, direct texture writes, and `coverGap` change) so
  `attachGpu`'s `gpu.clear()` skips re-clearing a solver the constructor or `clearSlice`
  already cleared (`attachGpu` 1 submit / 31 dispatches → 0 / 0); (2) dropped the duplicate
  first block in `FluidCore.clear()`, keeping `rxn`, `lies`, `mix`, `filmDrain`, `liquids0`,
  `liquids1`, `species`, and their Live flags reset once in the second block (`clear()` on a
  rich solver 54 → 40 dispatches); (3) `FluidWet.prewarmFrom` + `clearSlice` (`skipClear`
  in `FluidCore`), `WebGPUPlate.prepareLayers`, and `makeSolverSwap` pre-allocate active
  lazy fields and packed plate targets beside the playing solver and clear/fault them across
  4–5 frames in slices before `onSubmittedWorkDone()` and the swap (`384²→512²` swap+step+draw
  9 → 4 submits, 415 → 376 dispatches, 50 → 24 textures created, 250 → 169 buffers created,
  carried fields bit-for-bit/4-decimal-place identical). **Owed:** 47p-7c-2t-d.
