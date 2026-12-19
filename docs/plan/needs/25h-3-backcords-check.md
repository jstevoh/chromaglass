# 25h-3: back-plate area cord check line and backplate.mjs pin move
Need: check
Item: 25h-3
Waits: CI backplate pin update and an areacords check line for layer-pinned back-plate area cords
Added: 2026-12-19

1. **Check move owed (`scripts/backplate.mjs:281-282`).** `backplate.mjs` pins
   `harmonyOf(activeLayerRef.current)` in `src/engine/frame/stepMusic.ts`
   (`music`) and `const layer = activeLayerRef.current` in
   `src/engine/palette.ts` (`musicSink` / `musicStyles`). 25h-3 routes cords
   per plate (`harmonyOf(li)` and `fluidsRef.current.indexOf(af)`), so update
   those two regexes in `scripts/backplate.mjs`.
2. **Check line owed (`npm run areacords`).** Add a check line asserting that
   on a two-plate look whose back plate has its own look (`backDyesRef`), an
   area cord with `layer: 1` acts on plate 1's own areas and leaves plate 0
   alone, while unpinned front-look area cords (`layer` unset or `'all'`) do
   not reach `backDyesRef`'s areas.
3. **Mac lab (`npm run areacords`).** Timed out after 15+ min waiting on
   `owner-mac` deploy shard (`maclock`); run `npm run areacords` on CI/Mac once
   the shard clears.
