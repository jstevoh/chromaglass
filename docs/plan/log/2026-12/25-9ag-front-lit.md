# 9ag, 28i-7i: Ferro Paint and Magnet Garden brightened over a white dish

Ships: 9ag, 28i-7i

No new setting and no shader change were needed: both looks reach every bar of `npm run ferrofront`
through their existing `ledColor`, `PRESET_CONTRACTS` and opening dye seeds, leaving every other
look byte-for-byte identical.

What was wrong:

- **Magnet Garden** (`src/presets.ts`, `src/sim/fluidSimulation.ts`): `ledColor` was `#1a1408`
  (near black) and the opening seed poured seven overlapping blobs (`sigma = 0.3` of the plate) at
  `2.2`, clamping median dye density at `5.56` (p90 `6.00`, the solver cap). Under Beer-Lambert that
  turned the golden pool deep red-orange (median luminance `0.23` against the labyrinth photo's
  `0.85`). Setting `ledColor: '#fff6e6'` and lowering the blob amount to `0.20` (still keeping the
  one warm family `PRESET_CONTRACTS['magnet-garden'] = [17, 1, 0]`) lifts the ground off the
  ferrofluid to `0.71` (colourfulness `140`, ferrofluid `0.001`).
- **Ferro Paint** (`src/presetPlate.ts`, `src/sim/fluidSimulation.ts`, `src/presets.ts`):
  `ledColor` was already `#fff6e6`, but the seed poured `2.6` per blob (p90 `5.17`, max `6.00` once
  `phaseDisplace: 1` packed it along the black edges), collapsing the dye to deep red (`0.28`,
  warm `0.99`, hue spread `0.04`). Its contract `[0, 17, 21, 2, 20]` was all warm after `28i-7`
  removed cool dye because alternating warm/cool cells mixed into mud. Restoring blue alongside
  warm (`[0, 1, 21, 7, 9]`: yellow, orange, coral, icy blue, cobalt), keeping warm (`j < 2`) and
  cool (`j >= 2`) in halves of their own, and lowering the blob amount to `0.45` keeps colourfulness
  at `101` (bar `89`), lifts dye luminance to `0.57` (photos `0.60`), shifts warm/spread to
  `0.72` / `0.51` (Colored I `0.62` / `0.44`), and keeps the ferrofluid black (`0.001`, cover
  `0.37`). Splitting horizontally also leaves both halves mixed under `ferrofront`'s left-half
  red/blue swap control (`warm 0.69`, `hue spread 0.55`).
- In `scripts/checks.json`, dropped `--owed=paintlight,painthue,gardenlight` from `ferrofront`.
  `scripts/ferrofront.mjs` was not touched.

Measured before and after:

- `npm run ferrofront`: `9/9 checks passed (paintlight, painthue, gardenlight owed)` →
  `12/12 checks passed`
  - Ferro Paint: `luminance 0.177 (the dye 0.28, its middle 0.21, the ferrofluid 0.00), colourfulness 132, warm 0.99, hue spread 0.04` →
    `luminance 0.348 (the dye 0.57, its middle 0.59, the ferrofluid 0.00), colourfulness 101, warm 0.72, hue spread 0.51`
  - Magnet Garden: `luminance 0.170 (the dye 0.23, its middle 0.23, the ferrofluid 0.00), colourfulness 133, warm 1.00, hue spread 0.00` →
    `luminance 0.523 (the dye 0.71, its middle 0.71, the ferrofluid 0.00), colourfulness 140, warm 1.00, hue spread 0.00`
- `npm run ferrolook`: `10/10 checks passed` → `10/10 checks passed`
- `npm run spikes`: `7/7 checks passed` → `7/7 checks passed`
- `npm run domes`: `4/4 checks passed` → `4/4 checks passed`
- `npm run plate`: `53/53 checks passed`
- `npm run lint`: `exit 0`
- `lampjudge`: not run here because `scripts/lampjudge.mjs` requires a `lamp-gallery` folder from
  `gallery.yml` (`GALLERY_GROUNDS=0,1`), which is captured on the Mac / workflow.

## Found

No new items. Note that in the live app `ferro-paint`'s lower opening dye mean (`0.276` at
`amount = 0.45`) puts `lookTarget` under `0.45`, so `sparseDark` activates for it (appropriate
for a light-dye plate), and `lookTarget` holds it at its seed density rather than refilling to
`1.0`. Under pure Beer-Lambert without Kubelka-Munk pigment scattering, manually raising Dye
Budget or pouring thick dye over the seed will still darken it. A future film on the Mac
(`docs/plan/needs/9ag-front-lit-film.md`) should verify both looks in motion, refresh the
gallery stills, and re-run `npm run lampjudge` on the new `lamp-gallery`.

## Notes

- **9ag**: Answered alongside **28i-7i** (on a 32×32 luminance-spread probe matching `landinglooks`'s metric, the updated Ferro Paint reads `67.4` against `28i-7i`'s bar of `20`, up from `13.9–16.6` on main). Before/after pictures dumped with `FERROFRONT_DUMP` and described in the PR; Mac film requested in `docs/plan/needs/9ag-front-lit-film.md`. Alternating warm/cool cells in Ferro Paint (`[0, 17, 21, 7, 9]` checkerboard) dropped colourfulness to `73–76` (failing `89`) because orange and blue mixed across every seam; splitting horizontally keeps colourfulness at `101`. At 200 steps in `ferrofront`'s `N=128` lab loop, both baseline and updated Ferro Paint show `phFilm = 0.63` (diffuse ferrofluid film between 0.12 and 0.5), reflecting the `N=128` phase spread past `STEPS = 40` rather than the dye seed or lighting. Pure Beer-Lambert with `scale = 1` and `ledColor: '#ffffff'` left both looks unchanged (`0.282` / `0.230`) because at densities `5.17–6.00` dye opacity is already saturated.
- **28i-7i**: Cleared by the same Ferro Paint dye brightening (`sd32` `67.4` against `20`); gallery and landing stills to be refreshed by the Mac film need.
