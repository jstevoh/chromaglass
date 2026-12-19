# 46j-3: split fillPlateUniforms and inline UniformPack f32 writes

Ships: 46j-3

`fillPlateUniforms` was one 470-line function making ~95 `UniformPack.set` calls and ~160 field clamps. At `eargc`'s five warmup passes (3,000 calls) V8 stayed in Maglev, where `UniformPack.set` (426 B bytecode + 89 B inlined, using `arguments` and `Set.add`) exceeded Maglev's 100 B single-callee limit, and `Math.max`/`Math.min` inside `clamp01`/`clamp` stayed un-inlined builtins, boxing non-Smi float64 arguments on every call (`1,786 B a frame` at rest in `eargc`, `2,435 B a frame` in the fuller 46j-6 view on `origin/main` `5c08039a`).

- `src/gpu/uniforms.ts` (`UniformPack`): precomputes layout slot offsets/kinds once per `Layout` (`WeakMap`), tracks `seen` in a `Uint8Array` instead of a `Set<string>`, and adds `baseOf` plus `write1`–`write4` (23–60 B bytecode, no `Map` lookup or `arguments` overhead) so V8 inlines f32 writes without boxing float64s.
- `src/gpu/plateUniformsParts.ts` and `src/gpu/plateUniforms.ts`: splits `fillPlateUniforms` into focused per-section helpers (`fillPlateStagePart`, `fillPlateGlintPart`, `fillPlatePolarPart`, `fillPlateMixerPart`, `fillPlateLampRigPart`, `fillPlateHarmonyPart`, `fillPlateMoirePart`, `fillPlateFilmPart`, `fillPlateBubblesAndMacroPart`, `fillPlateAudioAndParticlesPart`, `fillPlateCloseupAndFinishPart`) plus two small helpers in `plateUniforms.ts` (`fillPlateProjectorAndFocus`, `fillPlateDyeAndFilmOptics`), shrinking `plateUniforms.ts` from 38.6 KB to 16.7 KB, and replaces `Math.max`/`Math.min` in `clamp`/`clamp01`/`finClamp` with branch clamps (preserving `NaN` and `+0` parity).
- `src/lib/lens.ts`: adds an optional in-place `out?: PlateLensUniforms` parameter to `lensToPlateUniforms` (reused from module scratch in `plateUniforms.ts`, avoiding per-frame input/output/tuple allocations), avoids the 3-element tuple allocation in `lensToProjectorUniforms`'s prism path, and swaps all 6 `Math.hypot` calls for `hypot` from `src/lib/hypot.ts`.

Measured: `npm run eargc` 28/28, `fillPlateUniforms` at rest `1,786 B` → `513 B a frame` (`0` collections, 157/159 fields written); scratch script over three views (`defaults`, `movingMagnet`, `fuller` with audio on, macro 0.6, zoom 4, twelve bubbles, two layers with close-up window, camera and post chain on): `0` differing Float32 words out of 604 in each view, and fuller view `2,435 B` → `731 B a frame` (`0` collections).

Landed by Claude Code as a re-carry (lands #1712, 2026-12-19), rebuilt on main after 51a-5 with `lamps` on `PlateView` and `projectorGains(..., view.lamps)` kept. `npm run eargc` 31/31 on this tree: the plate's uniforms at rest `493 B a frame`, `0` collections, 159 of 161 fields written (main's lamp fields explain 157/159 → 159/161). Parity, wider than the three views above: main's `fillPlateUniforms` and this branch's, both bundled, fed 400 seeded random views (settings perturbed, camera on and off, macro, bubbles, two layers, shutters and lamps, odd widths, derived on), three frames each: `0` of 241,600 packed words differ, and the same views throw on both sides. Control: adding `1e-7` to the branch's `pack.set` values makes 1,168 words differ.

## Notes
- **46j-6**: `fillPlateUniforms` now measures `513 B` at rest and `731 B` in the fuller view; ready for `eargc` to add the fuller view and tighten the 3 KB bar (`docs/plan/needs/46j-6-eargc-fuller-check.md`).

## Found
- **46j-3** `scripts/linthypot.mjs` still allows 6 `Math.hypot` calls in `src/lib/lens.ts`, which now has 0, and `npm run lint` warns to lower `ALLOWED` to 0. Left for the check's own commit so the ratchet moves on its own.
