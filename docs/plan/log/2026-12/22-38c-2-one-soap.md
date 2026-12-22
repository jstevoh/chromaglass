# 38c-2: One soap, not three

Ships: 38c-2

Retired `liquids0.r`'s duplicate soap path (`soapThin` and `liquidForces`'s gradient body-force term, which the projection deleted as a pure gradient) and stopped the 6 s exponential fade of soap in CPU `LiquidPhase` (`DECAY_SECONDS.soap`). Every bottle's soap on the GPU now lands once in `mix.g` (regardless of `surfactantFlow`, while `marangoniFlux` stays gated on `surfactantFlow > 0.001`), where it moves the dye conservatively and keeps its total; direct `addLiquidDrop(..., { soap }, ...)` callers route `soap` to `addMix` and write `0` to `liquids0.r`, while `FluidSimulation` zeroes `what.soap` before calling `addLiquidDrop` so it lays soap once via `addMix`.

Measured (Mac GPU `apple metal-3` unless noted):
- `npm run soap` → `all 12 soap checks pass` (`0.02828 → 0.02828`, `-0.00%`)
- `npm run liquids` → `23/23 checks passed`
- `npm run wgsl` → `checked 363 shaders`
- `npm run lint` → `exit 0`
- `npm run sizes` → `ok 2452 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against cbbc516a4`
- `PW_WEBGPU=1 node scratch/verify-38c-2.mjs` → `all 4 verify-38c-2 checks pass` (`addLiquidDrop({ soap: 1 })` keeps `liquids0.r` `0 → 0`, lays dome `0.00565` in `mix.g`, matches `addMix({ soap: 1 })` identically at `surfactantFlow: 1`: `44.37%` vs `44.37%`, `r2 0.001948` vs `0.001948`, dye `92.5 → 92.5`, soap `0.00565 → 0.00565`; Soap bottle preserves `liquids1.g` and `liquids1.b`)

## Notes
- **15e-5**: `soapThin` is removed and `liquidForces`'s soap term is gone. On `npm run liquidsgpu`, the four `15e-5` owed lines now print `passes now` only because `surfactantFlow` is 0 and dye stays put (`0.938` / `0.930` from tiny float drift, not soap motion). What `Surfactant Flow` should mean once every poured soap moves the surface at 0 remains an owner decision under `15e-5`.
- **38c-2**: Check moves owed (left untouched per feed rules):
  - `scripts/encode-owed.mjs`: `LIQUIDS_DISPATCHES` `8` → `7`, `LIQUIDS_THIN` `68` → `67`, `LIQUIDS_PRESSED` `4` → `3` (one fewer dispatch per step without `soapThin`).
  - `scripts/liquidpush.mjs`: pins `soapThin` dye thinning with `surfactantFlow` unset (heavy drop slide passed on open plate `1.13e-1` and thin gap `3.75e-1`, `alone`/`two`/`clear` `1.000×`).
  - `scripts/regrid.mjs`: line 306 (`named` includes `['l0', 0]`) pins soap in `liquids0.r`; all other channels and `mix` soap (`0.804% → 0.804%`) passed.
  - `scripts/liquidsgpu.mjs`: pins `liquids0.r` (`landed(0)`) and `soapThin` dye erasure with `surfactantFlow` unset; glycerine, milk, and all three `carryLiquids` travel checks passed.
