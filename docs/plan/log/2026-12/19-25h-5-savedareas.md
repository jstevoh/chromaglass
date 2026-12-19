# 25h-5: a saved copy of an area look keeps its built-in origin and areas

Ships: 25h-5

`UserPreset` (`src/lib/userPresets.ts`) now carries an optional `fromPreset?: string` naming the built-in look a saved preset was made from (inherited when saving a copy of a saved look that already carries one, and omitted for old saved looks or looks begun from New). `src/lib/plateAreas.ts` adds `registerSavedPresetOrigin(presetId, fromPreset)` and falls back in `plateAreas(presetId, fromPreset?)` to that origin's `PRESET_AREAS`, so `layAngle`, seeding, liquid dosing, area cords, and the patch bay's `AreaPicker` see the built-in's areas on saved copies while old saved looks without `fromPreset` still return `null` and play as before.

`useUserPresets.ts`, `useLookDocument.ts`, and `App.tsx` pass `pinnedPresetId` (or its saved `fromPreset`) when saving or overwriting a look, keeping `App.tsx` under its size ceiling (-6 bytes). Saved looks are shared by desk and phone through `useLookDocument`, so no phone-only change was needed.

## Found
- **25h-5a** (S, open): in worker mode (`?engine=worker` or the Dawn helper), the worker thread does not read `localStorage` or run `useUserPresets`, so `extras` on `applyPreset`/`adoptPreset`/`sendBack` (`src/engine/handle.ts`, `src/engine/acts.ts`, `src/app/useWallLook.ts`) will need `fromPreset` forwarded once #1724 and #1753 merge.

## Notes
- **25h-5**: check line owed in `scripts/areacords.mjs` (`docs/plan/needs/25h-5-savedareas.md`); `npm run areacords` lab half waited >15 min on the owner's Mac deploy `50429521037` on `main` and is left for CI/Mac follow-up.
