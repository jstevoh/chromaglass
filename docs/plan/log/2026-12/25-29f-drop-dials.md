# 29f: ferrofluid drop dials on the desk and the phone

Ships: 29f

Put the ferrofluid drop's three dials where a performer can reach them on both the desk and the phone, and lifted `bead`, `light` and `size` out of `--owed` in `scripts/checks.json`.

- Added `dropLight` (0–360°, default `0`, MIDI-learnable in `macro`) to `src/types.ts`, `src/lib/panelLearnable.ts`, `src/lib/deskPins.ts`, `src/lib/readout.ts`, `src/lib/controlHelp.ts` (126 characters), `src/lib/drift.ts` (`NOT_THE_LOOK`, beside `macroRelief`), `src/gpu/wgsl/plateFields.ts` and `src/gpu/plateUniformsParts.ts`.
- In `src/gpu/wgsl/plate/phaseChem.ts`, rotated the corner key light around the screen's axis while keeping its height (`0.7`) before transforming into the plate's frame, leaving `vec3f(-0.55, 0.45, 0.7)` untouched when `U.dropLight == 0.0` so existing looks stay bit-identical on every adapter.
- Added **Drop Light** beside **Relief / 3D** in `MacroSection` (`src/components/settings/LookSections.tsx`), and added **Relief / 3D** (`phone-drop-bead`), **Domain Size** (`phone-drop-size`) and **Drop Light** (`phone-drop-light`) to `src/components/phone/PhoneLookControls.tsx` and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts`.
- Updated `docs/guide.md`, `src/components/phone/README.md`, and regenerated `mcp/assistant-settings.json` via `npm run build`.
- Before (`origin/main` `26b15361d`): `npm run dropcontrols -- --owed=bead,light,size` printed `3/3 checks passed (bead, light, size owed)`.
- After: `npm run dropcontrols` (no `--owed`) prints `7/7 checks passed`; at `dropLight: 0`, `0 values differ from today`, at `90`, `-130° at 0.66 of the radius, turned 89°`, and at `180`, `-39° at 0.68 of the radius, turned 180°`.
- Regression checks: `npm run ferrodrop` `15/15 checks passed`, `npm run domes` `4/4 checks passed`, `npm run ferrolook` `10/10 checks passed`, `npm run panelkinds` `21/21 panel-kind checks passed`, `npm run deskmemo` `38/38 checks passed`, `npm run plate` `53/53 checks passed`, `npm run panel` `284/284 checks passed`, `npm run desk` `65/65 checks passed`, `npm run assistantsettings` `3/3 checks passed`, `npm run wgsl` `checked 373 shaders`, `npm run lint` `exit 0`, `npm run sizes` `all passed`.

## Notes

- **29f**: The `phone.mjs` run (`PHONE_PORT=4399 npm run phone`) passed all three Look controls checks (`phone-look-classic-cell`, `Ben-Day Dots`, `Projector Focus`), then hit two unrelated issues outside `PhoneLookControls.tsx`: `portrait: the plate fills the screen and keeps 67% of it or more — canvas fills the screen; 66% of 800 points land on the plate`, and a `TimeoutError` at `scripts/phone.mjs:994` (`phone-open-more` intercepted by `phone-sheet-tabs` left open after `tabBottlesRead`). Baseline `npm run phone` on `26b15361d` could not run earlier because port `4183` was held by another process.
