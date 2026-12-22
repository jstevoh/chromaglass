# 58-1: two scales, Regular and Macro, with a short 1× to 2× zoom in each

Ships: 58-1

Added the `plateScale` setting (`'regular' | 'macro'`, default `'regular'`) and restricted the user-facing zoom control to 1× to 2× inside each mode while keeping `macroZoom` as the engine's magnification input (Regular at zoom z drives `macroZoom = z`; Macro at zoom z drives `macroZoom = 8z`).

- `src/lib/plateScale.ts`: shared helpers for scale/zoom conversion, cut detection, mode clamping, and legacy saved-look migration (`<= 2` → Regular at that zoom; `> 2` → Macro at `macroZoom / 8`, held to 1–2).
- `src/types.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/controlHelp.ts`: added `plateScale`, kept `sanitizePatch` accepting `macroZoom` in the engine range 1–16 so legacy and Macro looks survive sanitization before migration.
- `src/lib/midi.ts`, `src/hooks/useMidi.ts`, `src/app/useControllers.ts`: added `plate-scale-toggle` MIDI action (`Scale: Regular / Macro`) and changed `macroZoom` learnable range to 1–2, mapped through the active scale.
- `src/lib/userPresets.ts`, `src/lib/lookFade.ts`: migrated legacy looks and built-in presets by `macroZoom`, added `plateScale` to `LOOK_BASE` and `STRUCTURE`, and made cross-scale transitions cut in one frame instead of ramping.
- `src/lib/macroCamera.ts`: snapped `smoothZoom` on cross-scale jumps so switching modes is a cut with no ramp through 2× to 8×.
- `src/lib/sequencer.ts`, `src/hooks/useShowSequencer.ts`, `src/app/useSongScore.ts`, `src/lib/lucky.ts`: kept sequencer stages, song-score zooms, and Lucky inside the current scale.
- `src/components/settings/LookSections.tsx`, `src/components/desk/DeskPanels.tsx`, `src/components/desk/deskEqual.ts`, `src/components/RemoteControl.tsx`, `src/components/phone/PhoneStage.tsx`, `src/components/phone/PhonePlay.tsx`, `src/components/MacroZoomChip.tsx`, `src/App.tsx`: added the Regular/Macro switch and 1×–2× zoom everywhere; extracted `MacroZoomChip` to shrink `App.tsx` under its size ceiling; separated `setScaleZoom` (1–2 UI slider) from `pinchZoom` (engine zoom clamped to active mode).
- `docs/guide.md`: rewrote Macro Zoom documentation for the two scales.

## Found
- **58-1** (`src/lib/macroCamera.ts`): `smoothZoom` still eased smoothly on jumps between 1–2× and 8–16×; snapped directly on cross-scale cuts (`isScaleCut`).
- **58-1** (checks): `scripts/panel.mjs`, `scripts/phone.mjs`, `scripts/closeupland.mjs`, `scripts/camerahand.mjs`, and `scripts/sanitize.mjs` pin parts of the old 1–16 free-zoom behaviour or do not yet list `plateScale` (listed under Left in the PR body).

## Notes
- **58-1**: check owed for saved-look scale mapping (`macroZoom` 1, 1.6, 3.5, 16 → Regular 1, Regular 1.6, Macro 1, Macro 2), verified with a throwaway script under `scratch/`.
- **58-2 / 58-3**: `macroZoom = 8z` stays until Macro gets its own solver.
