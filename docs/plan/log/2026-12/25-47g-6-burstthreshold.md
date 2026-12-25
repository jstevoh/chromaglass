# 47g-6: spreading-coefficient threshold where alcohol meets oil

Ships: none

Added Keiser et al.'s (Phys. Rev. Lett. 118, 074504, 2017) spreading parameter
`S = γ_oa − γ_ma(φ) − γ_mo(φ)` where Alcohol Bursts meets oil in the solver
(`src/lib/alcohol.ts`, `src/gpu/wgsl/fluid/alcohol.ts`, `src/gpu/fluid/alcohol.ts`).

- `γ_oa = 0.032` N/m (sunflower oil against air, Keiser et al. 2017).
- `γ_ma(φ)` from the existing `ALCOHOL_SIGMA` ethanol–water table (de Goede et al. 2018).
- `γ_mo(φ)` linearly in mass share from `WATER_OIL_SIGMA = 0.027` N/m (the shelf's `OIL_SIGMA`;
  Fisher, Mitchell & Parker 1985 report 23–26 mN/m across refined vegetable oils) to
  `ETHANOL_OIL_SIGMA = 0.002` N/m (Keshanidokht et al. 2022 report 24.4 ± 0.9 mN/m in water
  falling to 4.5 ± 0.08 mN/m at 90% v/v ethanol; intermediate fractions cannot be read cleanly
  by pendant drop as densities converge). S crosses zero near mass share `w ≈ 0.77` (`φ ≈ 0.81`):
  a tenth ethanol is well below (`S ≈ −41 mN/m`) and pure ethanol is above (`S = +8.2 mN/m`).
- Over bare water (`mix.r <= ALCOHOL_OIL_EDGE` on both sides of a face), `alcoholVel` keeps the
  existing water–ethanol tension difference bit for bit (`C4`, `C5`, and `npm run alcohol` line 2).
- Across any face touching oil (`max(oil_p, oil_q) > 0.01`), `alcoholVel` drives both sides by
  `max(0, S(φ_film)) / SOAP_DROP`, using a carried surface-film share `φ_film`
  (`alcoholFilmSync` + `alcoholFilm`) that does not dilute into the 2 mm bath beneath it while
  tracking evaporation and new pours via `solvent.g`. Both sides of the face use the same law so a
  weak drop in a hole does not unzip the oil boundary cell by cell.
- `tensionDrive` writes `.g` with the same `S(φ)` replacement on oil cells while keeping `.r` soap,
  `.b` oil, and `.a` column `φ`. `scripts/marangoniburst.mjs` and `scripts/checks.json` are
  unchanged (`--owed=threshold` kept).

Measured on `128²`, 200 mm plate, SwiftShader (`PW_WEBGPU=1`):

- Before (`origin/main` `3c597d4`): `npm run marangoniburst -- --owed=threshold --trace` → `5/5 checks passed (threshold owed)`; weak drop on oil `5.9 → 19.9 → 24.6 mm` (`× 3.40` at 2 s, `× 4.20` at 5 s), ethanol half-radius `4.7 → 19.9 → 24.6 mm`, oil beside it `1.00 → 0.00 → 0.00`; strong drop on oil `5.9 → 33.2 → 40.2 mm` (`× 5.67`); weak on water `5.9 → 19.9 mm` (`× 3.40`); weak with oil 90.5 mm away `5.9 → 19.9 mm` (`× 3.40`).
- After: `npm run marangoniburst -- --trace` → `5/6 checks passed`; `C1`–`C5` all `ok` (strong on oil `5.9 → 34.0 → 41.0 mm`, `× 5.80`; weak on water `5.9 → 19.9 mm`, `× 3.40`; weak with oil 90.5 mm away `5.9 → 19.9 mm`, `× 3.40`); weak drop on oil dye `5.9 → 5.9 → 5.9 mm` (`× 1.00`), most `7.4 → 7.4 → 7.4 mm`, middle body `7.9 → 7.9 → 7.9 mm`, bodies `1, 1`, colour `240.0 → 240.0`, ethanol sum `4.12 → 4.12 → 4.12`, oil beside it `1.00 → 1.00 → 1.00`. Only `B1`'s `half-alcohol radius` missed: `4.7 → 5.9 → 5.9 mm` (`× 1.25` vs `±15%`).
- Profile probe on the weak drop at 0, 0.1, 2, 5 s confirmed zero ethanol crossed the oil edge: `c+4` (`oil 0.105`) stayed `0.0218 → 0.0218 → 0.0218 → 0.0217` (evaporation only) and `c+5` (`oil 0.768`) stayed `0.0000`. Inside the bare-water hole (`c+0..c+3`, `oil 0.000`), the `1 − d²` dome (`0.0981..0.0523`) leveled to `0.0634` by internal Marangoni flow, dropping the cumulative share inside `r ≤ 4.69 mm` (and `5.47 mm`, no cell centers between them) from `62.8%` to `49.3%` — 0.7% below 50%, stepping the discrete median from `4.69` to `5.86 mm` (`× 1.25`).
- Why `φ_film` is required: with column-diluted `φ = solvent.g / tall` and `S(φ)` at oil faces, even with `γ_mo = 0` (`S(φ) = 0.032 − γ_ma(φ)`, turning `<= 0` at `φ <= 0.409`), `C3` diluted below critical by `r ≈ 10 mm` and stopped at `× 1.27` (`7.4 mm`) in the 2D model, short of `C3`'s `× 3` bar.

A phone draws the same solver plate, so there is no phone work.

## Notes
- **47g-6**: stays open for `B1`'s `alcHalf` check adjustment (`docs/plan/needs/47g-6-burstthreshold-check.md`), `--owed=threshold` removal once `B1` passes, and the later bursting items `47g-6b` through `47g-6f`.
