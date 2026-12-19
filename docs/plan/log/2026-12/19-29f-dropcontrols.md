# 29f: ferrofluid drop controls on desk and phone (audit, no code changed)

Ships: none

**29f audit (2026-12-19, no code changed)**: blocked on missing setting keys and shader uniforms for light position and light size (`key` is hardcoded in `src/gpu/wgsl/plate/phaseChem.ts:119` and `KEY.tanU`/`KEY.tanV` in `src/gpu/wgsl/ferroDrop.ts:346`, while no shader change is allowed here), territory exclusions (`src/types.ts`, `src/gpu/`, `src/lib/midi.ts`, `src/components/desk/deskEqual.ts`, `src/components/settings/ChemistrySections.tsx`), unshipped `29e` ("A Ferro Drop look") and open `9e-4` (ring light vs corner key), and no `29f` check on `main`. Adding the light-position and light-size setting keys/uniforms (or resolving `9e-4`/`29e` on which drop controls belong on desk and phone) and widening territory with a Claude check clears `29f`.

## Found
(none)

## Notes

- **29f**: Audited against `origin/main` (`fce4db01b`):
  - **Relief / 3D (`macroRelief`)**: `macroRelief` (`src/types.ts:1223`, default `0.7`) is already wired through `src/gpu/plateUniforms.ts:669`, `src/gpu/ferroDrop.ts:41`, `src/gpu/wgsl/plate/phaseChem.ts:187`, `src/lib/deskPins.ts:308` (`FROM_PANEL`, `section: 'macro'`), and `src/components/settings/LookSections.tsx:1182-1190` (`MacroSection`, visible when `macroZoom > 1.05`). It is absent from `src/lib/midi.ts` (`LEARNABLE_SETTINGS`), `src/components/phone/` (`PhoneStage.tsx`, `PhoneLookControls.tsx`), and `PHONE_STAGE_SETTING_KEYS` in `src/components/desk/deskEqual.ts:124-144` (outside territory; `scripts/deskmemo.mjs` fails if `PhoneStage.tsx` reads a `PINNABLE` setting missing from `PHONE_STAGE_SETTING_KEYS`). `src/components/GuidePanel.tsx:410` describes Relief only as the apparent thickness of the film.
  - **Light position ("where the light is")**: no setting key exists in `src/types.ts` (`DEFAULT_SETTINGS`), and no uniform exists in `src/gpu/wgsl/plateFields.ts` or `src/gpu/plateUniforms.ts`. `src/gpu/wgsl/plate/phaseChem.ts:119-120` hardcodes `let key = normalize(vec3f(-0.55, 0.45, 0.7));` and passes `keyPlate` to `ferroDropSeen` (`src/gpu/wgsl/ferroDrop.ts:496`). `docs/plan/09-ferrofluid.md:220` (`9e-4`) also keeps an open question on lighting the closeup drop with the ring light instead of the corner key.
  - **Light size / drop size ("light size" in brief, "how big the drop is" in `docs/plan/29-ferro-drop.md:251`)**: no setting key or uniform exists for the drop light's size (`src/gpu/wgsl/ferroDrop.ts:346` hardcodes `KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) }`). For drop size, `phaseScale` ("Domain Size") lives in `src/components/settings/ChemistrySections.tsx:403` (outside territory, not on phone) and `magnetSize` lives in `ChemistrySections.tsx`, `ToolOptions`, and `PhoneStage.tsx` (`tool === 'magnet'`).
  - **Upstream & checks**: `29e` ("A Ferro Drop look", `docs/plan/29-ferro-drop.md:248`, paired with `29f` in `docs/handoff-macro-ferro-drop.md:83`) has not shipped, and no `29f` check exists in `scripts/ferrodrop.mjs`, `scripts/desk.mjs`, or `scripts/phone.mjs`. Tracked in `docs/plan/needs/29f-dropcontrols.md`.
