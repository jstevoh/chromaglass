# 31p-3b: cellophane layers as a third retarder in the polarizing dish's series

Ships: 31p-3b

Added a third linear retarder of fixed retardation (`CELLOPHANE_NM = 400` nm per layer) representing sheets of cellophane laid on the plate, in series after the moulded dish and the liquid (`src/lib/polarDish.ts`, `src/gpu/wgsl/platePolar.ts`).

The work shipped in three parts:

1. `src/lib/polarDish.ts`: added `CELLOPHANE_NM = 400`, general N-retarder Stokes-rotation laws `seriesNTransmission` and `seriesNSpectral` (with `seriesTransmission` and `seriesSpectral` delegating to them), and exact 3-retarder Poincaré decompositions `series3Weights`, `series3Transmission`, `series3Colour`, and `series3Spectral`.
2. `src/gpu/wgsl/platePolar.ts`, `src/gpu/wgsl/plateFields.ts`, `src/gpu/plateUniforms.ts`: added `polarSeries3` (mirroring `series3Colour` via `polarSeriesM` and 13 `polarCS` lookups) and `cellophaneLayers` / `cellophaneAngle` uniforms. At `cellophaneLayers = 0` (the default), `polar()` takes the exact existing two-retarder or liquid-only branch so today's look holds byte for byte; with `cellophaneLayers > 0` and `dishStress = 0`, `polarSeries` puts liquid and cellophane in series, and with both `dishStress > 0` and `cellophaneLayers > 0`, `polarSeries3` puts dish, liquid, and cellophane in series.
3. Settings, desk, MIDI, and phone: added `cellophaneLayers` (`0..6`, step `1`, default `0`) and `cellophaneAngle` (`0..180°`, default `45°`) to `src/types.ts`, `src/lib/midi.ts`, `src/lib/deskPins.ts` (`lamp`), `src/lib/sequencer.ts`, `src/lib/drift.ts` (`NO_DRIFT`), `src/lib/readout.ts`, `src/lib/controlHelp.ts`, `src/lib/settingsMap.ts`, `src/components/settings/LookSections.tsx` (under `Polarisers` / `Dish Stress`), and `src/components/RemoteControl.tsx` (where the dish's other polarizer controls live).

Measured via `scratch/cellophane-check.mjs` (numbers + software/Mac WebGPU lab):
3-retarder Jones matrix check gave plane worst `8.9e-16`, quarter-wave worst `8.9e-16`, 27-weight sum worst `1.3e-15`, and `series3Colour` vs `series3Spectral` worst `0.0049` (bar `< 0.02`).
Two layers (`400 nm` each) at the same axis vs one layer of `800 nm` gave worst `4.4e-16` in numbers and `0.2` levels in the lab (`[57 73 48]` vs `[57 73 48]`).
Crossed layers of equal retardation between crossed polarizers cancelled to `2.1e-16` in numbers; in the lab, dish (`440 nm`) + 1 layer (`400 nm`) same axis added to `840 nm` (`[88 94 40]` vs `[89 94 40]`, err `0.8` levels) while crossed (`443 nm` vs `400 nm`) cancelled down to `[20 25 31]` (dish alone `[82 54 0]`).
3-retarder series (`dishStress: 0.3` + flow + `cellophaneLayers: 1`) over 1024 pixels gave mean `3.17`, 95th percentile `8.0` levels against `series3Colour`.
`cellophaneLayers = 0` vs `origin/main` in the lab gave `0` byte differences (flow-only `0`, with `dishStress` `0`).
`npm run polar` `39/39 ok`, `npm run wgsl` `checked 357 shaders`.

## Found

## Notes
- **31p-3b**: `docs/plan/needs/31p-3b-polar-check.md` tracks adding the 31p-3b assertions to `scripts/polar.mjs`.
