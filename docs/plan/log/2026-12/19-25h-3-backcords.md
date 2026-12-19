# 25h-3: area cords reach a back plate's own areas

Ships: 25h-3

**What was wrong.** Area cords and hand cords (`isAreaTarget`) always ran on
`activeLayerRef.current`, and `stepMusic.ts` skipped `areasOf` whenever
`activeLayerRef.current >= 1 && backDyesRef.current` (`own`), so no cord could
reach a back plate with its own look. In `palette.ts`, `heldBottle` returned
`null` off `activeLayerRef.current` and `musicSink` read `stylesOf` and
`liquidsOf` from `activeLayerRef.current` instead of the fluid's own layer. In
`PatchesSection.tsx`, `Plate` (`patch-layer-${i}`) was disabled for every
`isAreaTarget` cord, `areaHandler` dropped `layer` when picking an area, and
`AreaPicker` always showed the front look's areas.

**What changed.**
- `AreaHands.forLayer(layer, create?)` (`src/lib/areaCords.ts`) keeps per-plate
  hand state (gates, paddles, held bottles, press) lazily for layers `>= 1` and
  forgets all layers inside `AreaHands.forget()`.
- `src/engine/frame/stepMusic.ts` routes hand cords per plate using reusable
  per-layer lists (zero per-step allocations): cords with a numeric `layer` run
  on that plate in its own `areasOf(li)` even when `backDyesRef.current` is
  set, while unpinned cords (`undefined` or `'all'`) continue on
  `activeLayerRef.current` and skip front-look area indices when
  `active >= 1 && backDyesRef.current`. Each plate reads `harmonyOf(li)`,
  updates `layColour` for `li`, and receives its own `pressBass`.
- `src/engine/palette.ts` lets `heldBottle(layer, a)` read
  `areaHandsRef.current.forLayer(layer)?.picked(i, a)` and updates `musicSink`
  to resolve the plate index from `fluidsRef.current.indexOf(af)`.
- `src/components/settings/PatchesSection.tsx`, `patchLists.ts`, and
  `src/components/desk/deskEqual.ts` stop greying `Plate` for hand/area cords,
  include Layer 2 whenever `backLook` is active, preserve `layer` in
  `areaHandler`, and show the back look's areas in `AreaPicker`
  (`areasForCordLayer`) when a cord aims at `layer >= 1` on a built-in
  `backLook`.

**Measured** (node checks and scratch harness; lab half of `areacords` queued
15+ min behind `owner-mac` deploy shard):
- Scratch (`node scratch/25h-3-check.mjs`, front Velvet Underground, back Poster
  1969, `activeLayer = 0`): before adding `layer: 1` cords, front dye
  `342.4842`, heat `669.0834`, back dye `0.0000`, heat `0.0000`, bottle0
  `null`; after adding `areaHeat`, `areaPour`, `areaHue` on `layer: 1`, area 0,
  back dye `891.1147`, heat `891.1147`, bottle0 `2`, while front stayed at
  `342.4842`, heat `669.0834`. `5/5 scratch checks passed`.
- `npm run areacords -- --node`: `22/22 checks passed`; `npm run panel`:
  `275/275 checks passed`; `npm run soundcords`: all lines pass;
  `npm run panelkinds`: `21/21 panel-kind checks passed`; `npm run desk`:
  `54/54 checks passed`; `npm run deskmemo`: `30/30 checks passed`;
  `npm run musiccords`: `14 passed, 0 failed`; `npm run eargc`:
  `29/29 checks passed`; `npm run lint`: `exit 0`; `npm run sizes`: `ok`.

## Notes
- **25d**: `25h-3` ships on top of the existing `areasOf(1)` / `backDyesRef`
  machinery; `25d`'s offset-pool layout for shared-look two-plate looks stays
  open.
- **25h-3**: `scripts/backplate.mjs` `music` and `musicStyles` regexes updated
  to match per-plate `harmonyOf(li)` (`stepMusic.ts`) and `layerOf(af)`
  (`palette.ts`); both regexes fail on `origin/main` as control. Remaining
  check line owed and Mac lab run are in
  `docs/plan/needs/25h-3-backcords-check.md`.
