# 54i-11: browser measurements and checks for Stage mode, status strip and live/next shape cues
Need: check
Item: 54i-11
Waits: check line owed for Stage mode outside-plate luminance (< 1/3 of off at 1440x900), fixed status strip across all desk tabs and phone screens, and shape/place distinction between live and next
Added: 2026-12-18

`54i-11` adds:
1. `stageMode` setting (`0 | 1`, default `0`) toggling `:root[data-stage-mode="true"]` dark-booth theme tokens in `src/index.css`, with controls in `Settings -> Master`, `StageStatusStrip`, `PhoneStage` More sheet and `PhonePlay` sheet.
2. `[data-testid="stage-status-strip"]` on every desk tab (`Perform`, `Sequence`, `Setup`) and `[data-testid="phone-status-strip"]` on `PhoneStage` and `PhonePlay`, each holding fixed slots for Live, Armed, Ear, Wall and Lost.
3. Shape/place live vs next distinction on the status strip (`data-slot-shape="solid"` vs `"dashed"` with `▸`), `LookChip` (solid ring + top-left circle badge vs dashed outline + bottom-right `▸` badge), `CueRow` (solid dot vs `▸` + dashed border) and the desk plate bar (`data-plate-shape="solid"` vs `"dashed"`).

Still needed on the Mac runner:
- Run `npm run phone` and `npm run layout` on `antigravity/feed-54i-11-stagemode`.
- Measure mean luminance outside the plate at `1440x900` with Stage mode off vs on (verifying on is well under a third of off) and add assertions covering the strip on every desk tab + phone and shape/place live-vs-next cues.
- Optional: if `Back` without a prior `laterWrites` stamp should also preserve `stageMode`, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`).
