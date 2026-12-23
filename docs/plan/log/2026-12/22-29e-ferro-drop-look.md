# 29e: Ferro Drop look blocked on single-drop pour export, drop tracking, and missing check

Ships: none

**29e audit (2026-12-22, no code changed)**: blocked on an export shape change (`PhasePourShape` in `src/lib/phasePour.ts:32` only allows `'ring' | 'scatter'`, pinned by `scripts/plate.mjs:70`), missing per-frame ferrofluid drop tracking (`src/engine/frame/macro.ts:119` passes dye `readDensity` to `MacroCamera`, while `src/gpu/fluid/reads.ts:232` `readPhase()` is async check-only), and no `29e` check on `main` (plus unshipped `29b`/`29d` describing dye roll-off and ripples in the look); adding a single-drop `PhasePourShape` (updating `scripts/plate.mjs:70`), per-frame drop position tracking or a magnet-follow contract for `MacroCamera`, and a failing `29e` check clears it.

## Notes
- **29e**: No source or check files changed. Tracked in `docs/plan/needs/29e-ferro-drop-look.md`.
- **29e**: `macroCells` (`src/types.ts:1669`) already defaults to `0`, `ferroLabyrinth` (`src/types.ts:1378`) defaults to `0`, `macroRelief` (`src/types.ts:1673`) defaults to `0.7`, and `magnetWalk` exists (`src/engine/frame/magnet.ts:102`). Both `PhonePlay.tsx` and `PhoneStage.tsx` list presets from `PRESETS`, so a new preset ships on desk and phone together once the single-drop pour, drop-following camera, and check exist.
- **29e**: Upstream `29b` (dye riding on and rolling off the drop) and `29d` (wake folds and capillary ripples) remain open in `docs/plan/29-ferro-drop.md`, `29c-5` (magnet speed cap) is open in PR `#1917`, and `29f` already tracks its own missing controls/checks in `docs/plan/needs/29f-dropcontrols.md` (which cites open `29e` and `9e-4`).
