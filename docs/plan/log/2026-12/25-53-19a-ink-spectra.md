# 53-19a: measured ink spectra and fluorescence CPU reference

Ships: 53-19a

Added `src/lib/inkSpectra.ts` and `src/lib/inkSpectraData.ts`, the full-spectrum CPU reference
(300 to 780 nm, 2 nm steps, 241 samples per curve) for the five measured PhotochemCAD inks:
`fluorescein` (037, basic ethanol, yield 0.97), `rhodamineB` (009, ethanol, yield 0.7),
`chlorophyllA` (123, diethyl ether, yield 0.32; absorption reads 0 past 700 nm),
`betaCarotene` (041, hexane, absorption only; `041-ems.txt` is 404 upstream) and `quinine`
(080, 0.05 M sulfuric acid, yield 0.546). Tables were fetched from `omlc.org` on 2026-12-25 and
verified byte-for-byte against the local cache, linearly resampled onto the 2 nm grid with
out-of-range and negative readings clamped to 0, and emission shapes normalised to sum to 1.

`inkLight` keeps both the photon-energy (Stokes) factor (`λ_ex / λ_em`) and closed-form
transmission-geometry self-reabsorption (`(exp(-A_ex) - exp(-A_em)) / (A_em - A_ex)`), reuses
`cie` and `planck` from `src/lib/filmTable.ts`, and white-balances against the 5500 K lamp from
380 nm the same way `lampLinear` does. Removed `-- --owed=glow,uv,spectra,law,shade,turn` from
`scripts/checks.json` on the `"A blue lamp makes a dye glow green and a red lamp does not"`
entry; `scripts/blacklight.mjs` is untouched.

`npm run blacklight` moved from `4/4 checks passed (glow, uv, spectra, law, shade, turn owed)`
on `origin/main` to `10/10 checks passed` (UV bend `1.480`, Beer reading `2.008`, shade `0.596`
against law `0.587`). Also merged the duplicated `**Fluid physics.**` line in `src/lib/README.md`
(102,440 bytes -> under 100 KB) while keeping every unique entry so adding `inkSpectra` and
`inkSpectraData` passes `npm run sizes`. No plate drawing, dial, or phone control changes
(those belong to 53-19b).

## Notes
- **53-19b**: still waiting on its lab check (`docs/plan/needs/53-19-blacklight-plate.md`) and
  18l-1a's choice of how many bands the plate carries before building the plate shader and UV Lamp
  dial.
