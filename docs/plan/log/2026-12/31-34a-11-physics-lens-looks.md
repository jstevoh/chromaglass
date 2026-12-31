# 34a-11: Physics Lens Controls & 10 Curated Liquid Physics Looks

Ships: 34a-11

Exposes the 6 solver-driven liquid physics material lenses built in `34a-10` as first-class controls (`physicsLens`, `physicsLensType`, `physicsLensDetail`) across Settings, Desks, MIDI, Phone Remote, and Audio/Scene patches, and adds 10 curated looks (6 pure material showcases + 4 blended looks) to the house shelf:

- **`src/lib/physicsLens.ts` & `src/types.ts`:** Adds `PhysicsLensSettings` (`physicsLens` 0..1 default `0`, `physicsLensType` 0..5 default `0`, `physicsLensDetail` 0..1 default `0.5`), `PHYSICS_LENS_TYPES` (`Mica`, `Schlieren`, `Polymer`, `Oobleck`, `Nematics`, `Opal`), and `physicsLensOn()`. Default `0` is an exact no-op so every existing look renders identically.
- **`src/components/settings/MotionSections.tsx`:** Embeds the **Physics Lens** controls directly inside Settings → Motion → **Fluid Physics** (blend slider, 6-material radiogroup, detail slider, with disabled-reason gating via `settingGate.ts` and full `deskmemo` / `desklayout` / `panel` parity).
- **Desk, MIDI, Sanitize & Fade parity:** Registered in `panelLearnable.ts`, `deskPins.ts` (under `physics`), `settingsMap.ts`, `controlHelp.ts`, `sanitizeSettings.ts`, `presetsDrumPlaces.ts`, and `lookFade.ts` (`WHOLE_STEPS`).
- **`src/engine/frame/draw.ts`:** Drives `WebGPUCartridgePass` from `view.settings.physicsLens` / `physicsLensType` / `physicsLensDetail` (zero per-frame allocations via hoisted scratch arrays) while still allowing `window.__cgCartridge` custom overrides to take precedence.
- **`src/presetsPhysics.ts`, `src/presetsLay.ts`, `src/presetPlate.ts`:** Adds 6 pure showcase looks (**Mica Silk**, **Schlieren Plume**, **Polymer Whip**, **Oobleck Drop**, **Living Silk**, **Black Opal**) and 4 blended looks (**Opal Lava**, **Mica Tide**, **Schlieren 16mm**, **Velvet Whip**) with dedicated bottle palettes, pours, and physical liquids.

## Found
- **34a-11** (M, open): Physics Lens settings (`physicsLens`, `physicsLensType`, `physicsLensDetail`) across Settings/Desks/MIDI/Phone + 10 curated showcase & blended liquid physics looks (`src/presetsPhysics.ts`).

## Notes
- **34a-11**: Verified with `npm run lint`, `npm run panel`, `npm run desk`, `npm run panelkinds`, `npm run sanitize`, `npm run plate`, `npm run readmes`, `npm run framesway`, `npm run sizes`, `npm run planlog`, and `npm run build`.
