# 14ag-11: gate `U.filmRing != 0` in the lean display

Ships: 14ag-11

`U.filmRing != 0` was not in `GATES` in `src/gpu/displayLean.ts`, so every lean display compiled
`videoRing` and its texture read inside `mixLamp` even though none of the 50 shipped presets turns
`filmRing` on.

Added `{ test: 'U.filmRing != 0', may: above('filmRing'), corded: [] }` as gate 38 of 52.
`filmRing` is listed in `NOT_A_TARGET` (`src/lib/sceneMap.ts`), like `ledPlatform`, so no cord can
raise it. At `U.filmRing == 0`, all three stand-alone sites fold to `false`:
- `src/gpu/wgsl/plateFilm.ts:39`: `U.filmOn == 0 || U.filmMix <= 0.001 || false`
- `src/gpu/wgsl/plateLamp.ts:56`: `U.filmOn != 0 && (U.mixPos.z < U.mixPos2.z || false) && U.filmMix > 0.001`
- `src/gpu/wgsl/plateLamp.ts:128`: `if (false && ...)` (stripped by `wgslStrip.ts`, dropping `videoRing`)

Measured on CPU (no GPU):
- Whole display WGSL: 388,896 bytes
- Classic lean display: 83,922 → 83,105 bytes (-817 bytes); `videoRing` removed (`true` → `false`)
- All 50 shipped presets lean display: 79,222–101,786 → 78,405–100,969 bytes (-817 bytes each)
- `filmRing` matched 3 stand-alone sites; 0 presets set `filmRing > 0`

## Notes

- **14ag-11**: The GPU/Metal checks (`npm run wgsl`, `npm run wgsl -- --time`, `npm run leandisplay`, `npm run videolamp`, `npm run openingtime`) waited 15 minutes at #3 of 3 behind deploy shards in `maclock` and were stopped per the queue-wait limit; recorded in `docs/plan/needs/14ag-11-mac-compile.md`.
