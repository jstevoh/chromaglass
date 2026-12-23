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
- **58-1** (checks): `scripts/panel.mjs`, `scripts/phone.mjs`, `scripts/closeupland.mjs`, `scripts/camerahand.mjs`, and `scripts/sanitize.mjs` pin parts of the old 1–16 free-zoom behaviour or do not yet list `plateScale`. Moved in the carry onto the two scales (each named under Check changes in the PR); `phone.mjs` itself is unchanged.
- **58-1** (`src/lib/macroCamera.ts`): a cut from Regular at 2x into Macro sat on bare glass. Regular's 2x frame shows the pool's edge, so the landing asked when the closeup opened finished on the aim; the cut then showed an eighth of that frame, bare (the app's half of `npm run closeupland`: 0.000 of the frame lit, the pool 8.2 half-frames off). The camera now asks for a landing again on a cut in, as its reset does when the closeup opens. New node pin 6e in `closeupland`: fails without the fix (0.000 of the fullest frame's dye, both Hold and Follow), passes with it (0.933).
- **58-1-stage** (`src/lib/sequencer.ts:86`): `STAGE_CLOSEUP_ZOOM = 4` is no longer read since `stageCloseup` keeps the closeup in its scale (Regular 2x or the saved Macro zoom). Delete it, or give it a meaning inside a scale.
- **58-1-phone-run** (checks): `npm run phone` in a cloud session stops at the landscape tool row's magnet tap (outside the viewport) and its portrait reading is 66% of 800 points on the plate against 67%, both on main too, so it never reaches the zoom in the cloud. The zoom's phone check was run alone (`phoneZoomIn`: Macro at 1.25 is 10x, ok).

## Notes
- **58-1**: the saved-look scale mapping (`macroZoom` 1, 1.6, 3.5, 16 → Regular 1, Regular 1.6, Macro 1, Macro 2) is now pinned in `npm run camerahand` 2e–2f, through `cleanSettings` and through `lookOf`.
- **58-1**: built-in Cell Bloom was 3.5x and the legacy map would make it Macro at 8x, one pool in the frame; it is set to Regular at 2x instead, which keeps its three pools. Macro Bead and Lace Run were 2.1x and are Regular at 2x. They name no `plateScale`: a look takes `LOOK_BASE`'s Regular for every key it leaves out, and `src/presets.ts` is over 100 KB, so it may not grow (`npm run sizes`). The owner can flip Cell Bloom to Macro there with `plateScale: 'macro', macroZoom: 1`.
- **58-2 / 58-3**: `macroZoom = 8z` stays until Macro gets its own solver.
