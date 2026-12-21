# 25h-5: areacords check line for a saved copy of an area look
Need: check
Item: 25h-5
Waits: check line owed: areacords, a saved copy of an area look keeps its areas
Added: 2026-12-19

`UserPreset` (`src/lib/userPresets.ts`) now records `fromPreset?: string` when saved from a built-in (or from a saved look that already carries one), registers it via `registerSavedPresetOrigin` (`src/lib/plateAreas.ts`), and `plateAreas(presetId, fromPreset?)` falls back to `fromPreset` / the registered origin so a saved copy of an area look keeps its areas and area cords work. Old saved looks without `fromPreset` still return `null` and play as before.

Wanted in `scripts/areacords.mjs`:
1. Save a copy of an area look (e.g. `velvet-underground`) via `makeUserPreset(..., 'velvet-underground')` and round-trip through `saveUserPresets` / `loadUserPresets` and `parsePresetFile(serializePreset(...))`; assert `plateAreas(copy.id)` equals `PRESET_AREAS['velvet-underground']` and `layAngle(copy.id, 1.234) === 0`.
2. Control: a saved look without `fromPreset` returns `plateAreas(old.id) === null` and keeps its drawn `layAngle`.
