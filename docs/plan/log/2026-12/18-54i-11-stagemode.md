# 54i-11: Stage mode and one status strip

Ships: 54i-11

Adds Stage mode (a dark-booth red/crimson theme across the desk and phone that leaves the plate canvas untouched, defaulting off) and one fixed five-slot status strip across every desk tab (`Desk.tsx` / `StageStatusStrip.tsx`) and both phone screens (`PhoneStage.tsx` and `PhonePlay.tsx` via `PhoneStatusStrip.tsx`) showing Live, Armed, Ear, Wall and Lost. Adds the `stageMode` setting (`0 | 1`, step `1`, default `0`) to `Master` (`PlaySections.tsx`), `LEARNABLE_SETTINGS` (`midi.ts`), `RIG_KEYS` and `SETUP_KEYS` (`lookFade.ts`), `NOT_A_TARGET` (`sceneMap.ts`) and `PHONE_STAGE_SETTING_KEYS` (`deskEqual.ts`). Distinguishes live from armed/next by both shape and place: solid circle + solid border + top-left badge for live vs dashed frame + right chevron `▸` + bottom-right badge for next/armed across the status strip, `LookChip`, `CueRow` and the plate bar indicator.

## Found
- **54i-11**: `App.tsx` sits at its byte ceiling in `scripts/sizes.mjs`; computing `stageStatus` and syncing `document.documentElement.dataset.stageMode` in `useDeskHandlers.ts` (passing `stageStatus` inside `status` and `phoneSave`) kept `App.tsx` unchanged in size.
- **54i-11**: slider track fills and thumbs in `src/index.css` used hardcoded `#fff` and `#FAFAFA`; pointing them at `var(--color-text)` preserves the default look while dimming sliders under Stage mode.

## Notes
- **54i-11**: visual browser checks (`npm run phone`, `npm run layout`, and the `1440x900` Playwright luminance/tab measurement) were left for the Mac runner / follow-up run (`docs/plan/needs/54i-11-stagemode-checks.md`).
- **54i-11**: `stageMode` is kept in `RIG_KEYS` (and not `SETUP_KEYS`) so `Go` and look changes never flip Stage mode while keeping `SETUP_KEYS` compatible with `scripts/rowfade.mjs`.
