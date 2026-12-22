# 29e: Ferro Drop look needs single-drop pour, drop-following camera, and a check
Need: check
Item: 29e
Waits: a single-drop `PhasePourShape` export (`src/lib/phasePour.ts:32`) and `scripts/plate.mjs:70` update, per-frame ferrofluid drop tracking in `src/engine/frame/macro.ts:119` / `src/lib/macroCamera.ts` (today `MacroCamera` reads dye `readDensity` only, and `src/gpu/fluid/reads.ts:232` `readPhase()` is async check-only), owner/plan call on whether `29e` lands before `29b`/`29d`, and a failing `29e` check in `scripts/` verifying the preset on desk and phone
Added: 2026-12-22

`29e` (`docs/plan/29-ferro-drop.md:245`) asks for a Ferro Drop look with one drop, three dyes, a calm magnet walk, the closeup following the drop, and cells off, on the desk and the phone. On `origin/main` (`d3205c20d`):

- **One drop**: `src/lib/phasePour.ts:32` exports `export type PhasePourShape = 'ring' | 'scatter';` with no single-drop shape, and `scripts/plate.mjs:70` fails any `PRESET_PHASE_POUR` entry outside `['ring', 'scatter']`.
- **Closeup following the drop**: `src/engine/frame/macro.ts:119` passes `subject.readDensity` (total dye density, which `phaseDisplace` pushes away from ferrofluid) to `macroCamRef.current.update(...)`; `src/lib/macroCamera.ts` has no ferrofluid or magnet reference, and `WebGPUFluid.readPhase()` (`src/gpu/fluid/reads.ts:232`) is documented as check-only async readback.
- **Check and upstream**: no `29e` or `ferro-drop` check exists on `main` (`npm run ferrodrop` only exercises `ferro-paint` and `magnet-garden` in the lab), `scripts/rig.mjs:295` pins `docs/osc.md` to `src/presets.ts`, `29b` and `29d` remain open in `docs/plan/29-ferro-drop.md`, and `29c-5` is open in PR `#1917`. `29f` is already filed in `docs/plan/needs/29f-dropcontrols.md`.
