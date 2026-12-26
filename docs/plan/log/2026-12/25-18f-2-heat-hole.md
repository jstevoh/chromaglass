# 18f-2: thermal Marangoni pull opens a film over a warm spot

Ships: none

Heat now pulls on water's free surface through the existing `marangoniVel` pass, in the same gradient as the soap film and on the same Soap Bursts dial (default 0, so looks at 0 are unchanged):

- Added `WATER_THERMAL_DSIGMA = 1.64e-4` N/(m·K) beside `OIL_THERMAL_DSIGMA` in `src/lib/liquidProps.ts` (Vargaftik, Volkov & Voljak 1983 / IAPWS R1-76).
- Bound velocity (`this.vel.read`, `.z` in kelvin above room) at binding 4 of `marangoniVel` (`src/gpu/wgsl/fluid/oil.ts`), moving `dst` to binding 5, and added `(γ/SOAP_DROP) * A.b.x * heat.z` outside the `[0, 1]` clamp on the film in `gm`.
- Passed `this.vel.read` in both `marangoniVel` calls in `surfaceFlow` (`src/gpu/fluid/alcohol.ts`), with `A.b.x` set to `1` without alcohol (where `effDial` carries Soap Bursts) and `Math.max(0, soap)` with alcohol (where `effDial` is `1` and soap's dial lives inside `tensionDrive`), so heat pulls nothing at Soap Bursts 0 even with alcohol on the plate.
- Tracked `heatLive` on the CPU without GPU readback (`src/gpu/fluid/core.ts`, `inputs.ts`, `passes.ts`, `fluid.ts`): cleared on `resetClearFlags`, set when `applyDeltas` uploads a non-zero `velAdd` `.z`, when `applySplats` carries a non-zero `temp` record (slot 10), when `heatSlots` yields positive lamp heating (`f[50] > 0`), when `stepPlateBoil` runs, when `takeOver` restores `carry.vel`, and on `applyFieldSnapshot`. Opened the `marangoni` stage gate on `(((!!mix && this.mixLive) || this.heatLive) && soap > 0.001) || alc > 0` and passed `this.blank('rgba')` when no mix is live.
- Removed `--owed=oil,soap` from the `heathole` entry in `scripts/checks.json`.

Before (`npm run heathole -- --owed=oil,soap` on `origin/main` `74db11097`):
- oil: `0.500` to `0.500` (open is under `0.25`)
- soap: `0.5` is `0.498` where `0.224` balances `58.5 K` (worst miss `0.274`); at half `0.498` where `0.226` balances `58.2 K` (worst miss `0.272`); `0.15` is `0.150`
- `5/5 checks passed (owed: oil, soap)`

After (`npm run heathole`, no `--owed`):
- oil: `0.500` to `0.000` (open is under `0.25`)
- soap: `0.5` is `0.224` where `0.226` balances `58.5 K` (worst miss `0.002` at `15.1 K`); at half `0.228` where `0.230` balances `58.2 K` (worst miss `0.004` at `41.0 K`); `0.15` is `0.000`
- totals kept: worst `0.006%` over seven runs (bar `0.05%`)
- `7/7 checks passed`

Preset impact: `mushy-mushy` (`src/presetsOwner.ts`) combines `surfactantFlow: 0.5368` with an `areaHeat` cord (`depth: 0.05`); its look will respond to that heat as it should. Other `surfactantFlow` looks (`milk-marble`, `soapy-mess`, `soap-film`, and cord-driven ones) have no `areaHeat` cord, though none set `dimmer: 0`, so lamp heating where dye absorbs light can also drive the thermal gradient while Soap Bursts is up.

## Notes
- **18f-2**: heat pulls on the surface and `npm run heathole` passes `7/7`; Bénard–Marangoni convection cells (from a uniformly heated floor) are not shown by this check, so the item stays open for that half. Note open draft PR #2228 (`38c-1b`) moves the Marangoni passes out of `src/gpu/wgsl/fluid/oil.ts` into `marangoni.ts`.
- **25h-1**: its `scripts/areacords.mjs` heat-cord line (comparing a heat cord opening the well's surface on a level plate against heat off) is now Claude Code's to write (`docs/plan/needs/25h-1-heat-hole-check.md`).
