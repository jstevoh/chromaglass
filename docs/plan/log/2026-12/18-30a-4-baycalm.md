# 30a-4: patch bay skips off-screen and non-cord re-renders

Ships: 30a-4

Measured `origin/main` (`1e903872`) on `/?debug&look=bass-drop` with simulated audio using a `MutationObserver` and fiber-work counter (`scratch/measure-baycalm.mjs`):
- Perform desk idle (`1060x700`, 3 s): `0 DOM writes (0.0/s)`, `patchWork=0` (previous work in 46f, 30a-3, 46h, and 53-13-2b already removed per-frame `App` audio state and off-screen `BandStrip` draws).
- Perform desk with 60 Hz MIDI fader ride (2 s): `0 DOM writes (0.0/s)`, `patchWork=0`.
- Settings sheet open on Sound (`PatchesSection` mounted `hidden` off screen) with 60 Hz MIDI fader ride (2 s): `2415 DOM writes (1207.5/s)` (`attributes:INPUT:name` / `type`, `patchWork=2668` across `23` `appRenders`), because `PatchesSection` was not memoised and reconciled all `<input>` elements while hidden.
- On screen `BandStrip` draws (1.5 s each): `90, 90`.

Changed (inside `src/components/settings/PatchesSection.tsx`, `src/components/settings/HandControls.tsx`, `src/components/settings/patchLists.ts`, `src/components/phone/BandStrip.tsx`, `src/components/phone/AreaPicker.tsx`):
- Added `sameMapping`, `patchesSectionEqual`, and `usePatchCordCallbacks` in `src/components/settings/patchLists.ts` and wrapped `PatchesSection` in `React.memo(..., patchesSectionEqual)`. While `!shown('patches')`, `PatchesSection` skips re-renders completely; when shown, it re-renders only when the bay's own settings (`layerCount`, `shapeImpact`, `lfo1..4`, `env1..2`, `sceneMappings` compared field-by-field), `pins`, `lookAreas`/`areaColours`, `focusSection`, `embed`, or `!!readEar` change.
- Wrapped `HandControls` and `MusicHandsFold` (`HandControls.tsx`), `BandStrip` (`BandStrip.tsx`), and `AreaPicker` (`AreaPicker.tsx`) in `React.memo` with ref-backed stable `readEarStable` and cached per-cord callbacks (`usePatchCordCallbacks`), so cord rows skip re-renders on sibling or LFO changes and `BandStrip` continues reading live audio through refs when on screen.

## Found
(none)

## Notes
- **30a-4**: Permanent `MutationObserver` check line in `scripts/stripdraw.mjs` or `scripts/renders.mjs` (and post-edit `stripdraw`, `phone`, and `scratch/measure-baycalm.mjs` run after Mac deploy `50401094472` clears) tracked in `docs/plan/needs/30a-4-baycalm-check.md`.
