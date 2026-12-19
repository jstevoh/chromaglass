# 25h-3: back-plate area cord check line in areacords
Need: check
Item: 25h-3
Waits: an areacords check line for layer-pinned back-plate area cords
Added: 2026-12-19

1. **Check line owed (`npm run areacords`).** Add a check line asserting that
   on a two-plate look whose back plate has its own look (`backDyesRef`), an
   area cord with `layer: 1` acts on plate 1's own areas and leaves plate 0
   alone, while unpinned front-look area cords (`layer` unset or `'all'`) do
   not reach `backDyesRef`'s areas.
2. **Mac lab (`npm run areacords`).** Timed out after 15+ min waiting on
   `owner-mac` deploy shard (`maclock`); run `npm run areacords` on CI/Mac once
   the shard clears.
