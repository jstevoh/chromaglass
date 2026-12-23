# 38c-2: One soap, not three

Ships: 38c-2, 15e-5

Retired `liquids0.r`'s duplicate soap path (`soapThin` and `liquidForces`'s gradient body-force term, which the projection deleted as a pure gradient) and stopped the 6 s exponential fade of soap in CPU `LiquidPhase` (`DECAY_SECONDS.soap`). Every bottle's soap on the GPU now lands once in `mix.g`, where it moves the dye conservatively and keeps its total; direct `addLiquidDrop(..., { soap }, ...)` callers route `soap` to `addMix` and write `0` to `liquids0.r`, while `FluidSimulation` zeroes `what.soap` before calling `addLiquidDrop` so it lays soap once via `addMix`.

Carried by a Claude session onto main 877715f (38c-1's real front speed had landed after Antigravity's Mac run), with the owner's answer to what Surfactant Flow means now (card, 2026-12-22, "Soap always spreads"): a poured soap drives the real Marangoni spread even at Surfactant Flow 0, and the dial adds more on top. The solver keeps `soapPoured` (set by `addMix` with soap, cleared by Lay oil and Clear, carried through a regrid and a snapshot), and `soapStrength(dial, poured)` in `src/gpu/fluid/soap.ts` gives `BOTTLE_SOAP` 0.5 + 0.5·dial once a bottle has poured, the bare dial before. A plate nobody has poured soap on looks the same as today at every dial.

Measured by Antigravity on the Mac before main moved (`apple metal-3`):
- `npm run soap` → `all 12 soap checks pass` (`0.02828 → 0.02828`, `-0.00%`)
- `npm run liquids` → `23/23 checks passed`
- `npm run wgsl` → `checked 363 shaders`
- `npm run lint` → `exit 0`
- `npm run sizes` → `ok 2452 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against cbbc516a4`
- `PW_WEBGPU=1 node scratch/verify-38c-2.mjs` → `all 4 verify-38c-2 checks pass` (`addLiquidDrop({ soap: 1 })` keeps `liquids0.r` `0 → 0`, lays dome `0.00565` in `mix.g`, matches `addMix({ soap: 1 })` identically at `surfactantFlow: 1`: `44.37%` vs `44.37%`, `r2 0.001948` vs `0.001948`, dye `92.5 → 92.5`, soap `0.00565 → 0.00565`; Soap bottle preserves `liquids1.g` and `liquids1.b`)

Measured on the carry (cloud, SwiftShader, main 877715f plus this diff):
- `npm run liquidsgpu` → 32/32 gating lines ok, exit 0: `soap drives dye out of the spot` (149 → 139, 0.069 gone against 0.000 with no bottle behind it), `silicone opens the middle` (67 → 60, 0.108 gone against 0.000), dye kept 1.000 for both.
- `npm run liquidpush` → 9/9 ok, the soap's own spread read from `mix.g`.
- `npm run encode` → every liquids line ok (217 against 210, thin 67 more, pressed 3 more).
- `npm run lint` exit 0, `npm run sizes` ok, `npm run wgsl` 370 shaders.
- `npm run soap` → 10 of 13: `a poured soap spreads with Surfactant Flow at 0, and the dial adds on top — second moment grows 8.099e-2 in 4 s at 0, 1.134e-1 at 1`, and its control `the same soap with no bottle behind it stays where it was put at 0 — second moment 0.002137 → 0.002137`. The three reds are main's own 38c-1a lines, with main's numbers (22.1% against 50.9%; 4·D_cap·t 1.562e-3; the open rim).
- `npm run regrid` → all ok, exit 0: `the poured liquids come across: the species, the bottle's soap in the mix, ...` (species share 370.58 → 370.57, worst channel off by 0.122%).

## Found
- **38c-1a**: `npm run soap` on main 587319b is 9 of 12. Red there before this carry, from 38c-1's real front speed: `same drop on a plate soaped ten seconds before does next to nothing` (22.1% against 50.9%), `soap's by what its cap in metres and seconds says` (4·D_cap·t 1.562e-3) and the open-rim line. Their bars move only on the owner's answer: `docs/plan/needs/38c-1a-soap-bars.md`.
- **H2c-2**: `npm run encode`'s `one V-cycle a projection` line is red on main (two cycles, 193 against at most 184). The bar is set on the thin bare step, which this carry does not touch; H2c-2 is closed on the owner's "Keep the full solve", so the line asks for a step the plan no longer means to build.

## Notes
- **15e-5**: `soapThin` is removed and `liquidForces`'s soap term is gone. On `npm run liquidsgpu`, the four `15e-5` owed lines now print `passes now` only because `surfactantFlow` is 0 and dye stays put (`0.938` / `0.930` from tiny float drift, not soap motion). What `Surfactant Flow` should mean once every poured soap moves the surface at 0 was the owner's to decide; the answer is in the next note.
- **38c-2**: Check moves owed (left untouched per feed rules):
  - `scripts/encode-owed.mjs`: `LIQUIDS_DISPATCHES` `8` → `7`, `LIQUIDS_THIN` `68` → `67`, `LIQUIDS_PRESSED` `4` → `3` (one fewer dispatch per step without `soapThin`).
  - `scripts/liquidpush.mjs`: pins `soapThin` dye thinning with `surfactantFlow` unset (heavy drop slide passed on open plate `1.13e-1` and thin gap `3.75e-1`, `alone`/`two`/`clear` `1.000×`).
  - `scripts/regrid.mjs`: line 306 (`named` includes `['l0', 0]`) pins soap in `liquids0.r`; all other channels and `mix` soap (`0.804% → 0.804%`) passed.
  - `scripts/liquidsgpu.mjs`: pins `liquids0.r` (`landed(0)`) and `soapThin` dye erasure with `surfactantFlow` unset; glycerine, milk, and all three `carryLiquids` travel checks passed.
- **15e-5**: shipped by this carry. The four owed `15e-5` lines in `scripts/liquidsgpu.mjs` gate now: soap and silicone push their dye out of the spot through the real Marangoni stage and keep every bit of it. The old lines read `liquids0.r` and an erasing of dye; they read `mix.g` and a 10× margin over the same pour with no bottle behind it (the control).
- **38c-2**: the check moves Antigravity left owed are made here, on the owner's card: `encode-owed.mjs` counts (8 → 7, 68 → 67, 4 → 3), `liquidpush.mjs` reads the soap's spread from `mix.g`, `regrid.mjs` carries `mix` soap where it carried `liquids0.r`, `soap.mjs` check 2 is now `a poured soap spreads with Surfactant Flow at 0, and the dial adds on top` with its no-bottle control, and `liquidsgpu.mjs`'s two `as strong as the stand-in` lines are gone with the stand-in.
- **38c-2**: the line above that once said soap lands "regardless of surfactantFlow, while marangoniFlux stays gated" no longer holds: the stage runs whenever a bottle has poured.
