# 29e: Ferro Drop look

Ships: 29e

Added the `ferro-drop` ("Ferro Drop") preset so one black ferrofluid drop walks calmly through three colours in a closeup that rides the drop rather than the dye it pushed aside.

- **Look (`src/presets.ts`, `src/presetPlate.ts`, `docs/osc.md`).** Added `ferro-drop` ("Ferro Drop") to `PRESETS` (so desk and phone list it together) with `hueJourney: 0`, `magnetWalk: 0.3`, `magnetStrength: 0.7`, `macroCells: 0`, `ferroLabyrinth: 0`, `phaseAmount: 0.9`, `phaseScale: 0.35`, `phaseSharp: 0.75`, `phaseDisplace: 1`, `macroZoom: 2`, `macroCamera: 'follow'`, and `macroRelief: 0.8`. Added `PRESET_CONTRACTS['ferro-drop'] = [7, 23, 20]` (icy blue, lavender, magenta), `PRESET_INJECT_STYLES['ferro-drop'] = ['drop', 'pour']`, `PRESET_LIQUIDS['ferro-drop'] = ['water', 'oil', 'water']`, and `PRESET_PHASE_POUR['ferro-drop'] = 'onedrop'`. Added `` `ferro-drop` `` to `docs/osc.md`. Left `src/sim/fluidSimulation.ts` unchanged (uses `plainSeed`).
- **Pour (`src/lib/phasePour.ts`, `scripts/plate.mjs`).** Added `'onedrop'` to `PhasePourShape` and returned a single central splat (`x: 0.5, y: 0.5, r: 0.06 + s * 0.14, amount: 0.9`), keeping `ring` and `scatter` unchanged. Extended the allowed shape list in `scripts/plate.mjs` to `['ring', 'scatter', 'onedrop']`.
- **Follow (`src/lib/macroCamera.ts`, `src/gpu/solverTypes.ts`, `src/gpu/fluid/core.ts`, `src/gpu/fluid/inputs.ts`, `src/gpu/fluid/reads.ts`, `src/engine/frame/macro.ts`).** Exported `ferroDropAt(phase, size)` (4-connected flood fill over `>= 0.5` returning the largest body's centroid or `null`, with reusable scratch buffers), added `MacroField.drop?: { x: number; y: number } | null`, and updated `MacroCamera.aimed` to ride `field.drop` in Follow (skipping bare-glass dye landing and resetting lead velocity on transition) while leaving `drop: null`/omitted unchanged. Added `PHASE_READ_SIZE` (96) and non-blocking `readPhaseAsync(ask?)` on `FluidReads` (optional on `PlateSolver`) reusing `downsample` into a lazy 96×96 `rgba32float` texture and two-slot `ReadbackRing`, dropping stale landings across `clearPhase()`. Wired `src/engine/frame/macro.ts` to poll `readPhaseAsync` every 0.2 s while Follow is on with live ferrofluid, locate the drop with `ferroDropAt`, ease between reads, and hand `drop` to `macroCamRef.current.update`.
- **Checks (`scripts/checks.json`).** Removed `-- --owed=look,onedrop,follow` from the `ferrodroplook` entry. No lines or bars in `scripts/ferrodroplook.mjs` were changed.

## Found

- `src/presets.ts` is 102,224 bytes after adding `ferro-drop` (176 bytes under the 100 KB limit in `npm run sizes`).
- `npm run phone` stops on the same two pre-existing failures noted on `main` in `#2170` (`8-tabs-b-2`: portrait plate share 66% vs 67%, and line 994 `phone-open-more` intercepted by `phone-sheet-tabs`).

## Notes

- Updated `src/lib/README.md`, `src/gpu/README.md`, `src/gpu/fluid/README.md`, and `src/engine/README.md` for the new exports and behaviour.
- Measured on `main` (`26b15361d`) before the change: `npm run ferrodroplook -- --owed=look,onedrop,follow` read `4/4 checks passed (look, onedrop, follow owed)` with `follow` at `3.72` at worst and `3.01` on average. After: `npm run ferrodroplook` read `7/7 checks passed` with `follow` at `0.12` at worst and `0.09` on average.
- Verified `readPhaseAsync` + `ferroDropAt` on the real WebGPU solver (`256²` grid, downsampled to `96²`): detached droplet ignored (`{ x: 0.3019, y: 0.6220 }` for drop at `(0.3, 0.62)` and droplet at `(0.85, 0.15)`), `clearPhase()` + re-pour invalidated stale read (`{ x: 0.7006, y: 0.3518 }` for `(0.7, 0.35)`), `simF[0..1]` restored to `256, 192`, `readField('dye')` length `147456`, zero uncaptured WebGPU errors.
