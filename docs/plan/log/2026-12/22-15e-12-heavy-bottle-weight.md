# 15e-12: route a bottle's weight through the closed dish's circulation

Ships: 15e-12

A poured bottle's weight (`liquidDrive`) was laid straight into the thin gap's open-rim solve (`p = 0`), so a heavy drop reaching the downhill rim under a steady tilt left through it instead of stopping against the dish's wall.

- `src/gpu/wgsl/thinGap.ts` (`hsLiftSource`): added bindings 7–9 (`liquids0`, `liquids1`, `phase`) and `A.a.w = κ_l`, folding `w_eff = (liquids0.a − liquids1.g) * max(1 − oil − ph, 0)` into the same closed-dish `φ = wd + κc + κ_l w_eff` that relaxes `Ψ = 0` on the rim.
- `src/gpu/fluid.ts`: removed the `liquidDrive` kernel build and `stage('liquid drive', ...)` dispatch; passed `liqK = LIQUID_FALL * seconds / (PLATE_METRES * Math.max(disp, 1e-9) * ROCK_FALL)` and the liquids/phase textures to `hsLiftSource` in both the `lifting` and `closing` branches. Kept the `ROCK_FALL * this.coverH2 * rockGain * p.rockX` / `kappa` lines intact (`scripts/oillift.mjs` line 5, `scripts/gap.mjs`).
- `src/gpu/fluid/passes.ts`, `src/gpu/wgsl/fluid/forces.ts`, `src/gpu/fluid/constants.ts`, `src/gpu/fluid/README.md`, `src/gpu/wgsl/fluid/README.md`: removed the dead `driveLiquids` method and `liquidDrive` kernel and updated comments.

## Notes
- **15e-12**: Retained `max(1 − oil − ph, 0)` in `liquidOf` because `scripts/liquidfall.mjs` check 5 pours an oil lens into both `mixT` and `liquids1.g` and requires it to rise once rather than twice, and `#1204` (`9x`/`9ac`) added `− ph` so ferrofluid buoyancy from `phaseTilt` is not double-counted.
- **15e-12**: `npm run liquidfall` waited over 15 minutes behind deploy run `51014296609` (`open` and `show` shards active, `tools` and `plate` queued) and was stopped per instructions. `npm run wgsl`, `npm run liquidfall`, `npm run oillift`, `npm run liquidpush`, `npm run draught`, and the heavy-drop-at-rim measurement remain to run once the Mac runner is free (or in CI / review).
- **15e-12**: Check owed: `oillift`'s rim line for a heavy drop held against the downhill rim by a steady 6° tilt (keeps 98.5% over six readings).
