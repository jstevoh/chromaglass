# 38x-2: Plate Spin's Driven by as a cord

Ships: 38x-2

`audioMappings.rotation` (Plate Spin's "Driven by") now rides a `role: 'spin'` cord in `sceneMappings` instead of being read directly in `src/engine/frame/house.ts`.

- Added `'spin'` to `MUSIC_ROLES` (`src/types.ts`) and `ROLE_NAMES` in `src/components/settings/HandControls.tsx` and `src/components/phone/PhonePatches.tsx`, so the desk's folded music hands and the phone's Sound sheet list and edit the cord's Depth.
- Added the `spin` cord (`source: 'sound'`, `setting: 'rotationSpeed'`, `depth: 1`, `mode: 'follow'`, `role: 'spin'`, no Sound Drive master) in `musicCordsFor`, added `rotation: ['spin']` to `ROUTE_ROLES` and exported `SPIN_ROUTE` (`src/lib/musicCords.ts`) so `MotionSections.tsx` rewires it without mentioning `'rotation'` in Sound's wiring (`panelOneHome.mjs`).
- Added `withSpinCordOnce` and bumped `PRESET_VERSION` from 5 to 6 (`src/lib/userPresets.ts`) so looks saved before version 6 with `audioMappings.rotation` set gain the `spin` cord once when reopened.
- Excluded `m.role === 'spin'` from `PatchBay.fold`'s `onSetting` (`src/lib/sceneMap.ts`) so the cord is not also folded directly onto `rotationSpeed`.
- Updated `src/engine/frame/house.ts` to read the `role: 'spin'` cord (and its `readingFade` across a look change), scaling only `musicSpeed` by the cord's depth while leaving the band's sway direction whole.
- Wired `src/components/settings/MotionSections.tsx`'s "Driven by" select to `musicRouteOf` / `withMusicRoute` (also writing `audioMappings.rotation` for `spin.mjs` and older readers), narrowed `SoundSection.tsx`'s local `MusicRoute` type to `'velocity' | 'density' | 'color'`, and added `'rotation'` to `src/lib/lucky.ts`'s `withMusicRoute` loop.
- Baseline on `origin/main` (`485e85c99`): `npm run musichands -- --owed=air,spin,press` → `17/17 checks passed (air, spin, press owed)`. After: `npm run musichands -- --owed=air,press` → `23/23 checks passed (air, press owed)` (half depth `0.50 / 0.50`, cord pulled `0.0306 / -0.0306` matching motor alone, moved to treble `-0.2686 / -0.6372`, Lucky `36 of 36 looks`, reopened version 5 look gains 1 spin cord and matches `0.0212 / -0.0503`).

## Notes
- **38x-2**: check move owed: `scripts/checks.json:431` still passes `--owed=air,spin,press`; `npm run musichands -- --owed=air,spin,press` fails with `spin is still in --owed — all 7 of its lines pass, so it is no longer owed: take "spin" out of --owed`.
- **38x-2**: check move owed: `scripts/desk.mjs:577-581` pins the old `audioMappings.rotationFade` lines (`fade.from !== 'none'`, `toFeat`) in `src/engine/frame/house.ts`; the item replaces them with `spinCord.readingFade` (`fromFeat = fade.from.feature`, `toFeat = fade.to.feature`).
- **38x-2**: check move owed: `scripts/turntable.mjs:467` pins `if (currentAudioData && currentSettings.audioMappings)` in `src/engine/frame/house.ts`; the item reads `currentSettings.sceneMappings`.
