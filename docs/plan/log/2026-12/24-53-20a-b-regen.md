# 53-20a-b: marginal regeneration replaces border diffusivity

Ships: 53-20a-b

Replaced `BORDER_DIFFUSIVITY` (`5e-7 m²/s`) and `BORDER_SUCTION_COEF` (`2.8e-6`) in `src/lib/soapFilm.ts` and `src/gpu/wgsl/soapFilm.ts` with `marginalRegeneration()` (`PINCH_PLUME_RATE = 0.14`, capillary-gravity reach `lambda_c = 2 pi sqrt(sigma / (rho |g|))`) plus `MENISCUS_SUCTION_COEF = 3.0e-6` in `drainToBorder()`, with a new `scripts/regen.mjs` harness (`npm run regen`).

When Laplace suction pinches a side-border cell thinner than the film immediately behind it within one capillary-gravity wavelength, `marginalRegeneration()` sheds thin film inward and draws an equal area of thicker interior film outward to feed the border — strictly one-way (never from a thick border to a thin interior, never between two interior cells), strictly horizontal (zero vertical flux), and volume-conserving. The existing incompressible Darcy buoyancy solver then lifts those shed thin patches upward as plumes through the interior. Running `marginalRegeneration()` before `drainToBorder()` keeps an even film's first step undisturbed at the interior and top wire while matching `g = -9.81` mirror symmetry. The GPU kernel `soapBorderAndSpots` (`src/gpu/wgsl/soapFilm.ts`) mirrors the CPU pass row-by-row with no new buffers or bind-group changes, and removes the diffusive `dSteps` sub-loop.

Measured (on this branch, before the run hit the time limit during `soapplate`):
- `node scripts/regen.mjs --ref=origin/main` → `2/6 checks passed (ref origin/main)` (R1 `max jump change 1.63e+2 nm`, R2 `max jump change 1.63e+2 nm`, R3 `max interior drop 4.22e+1 nm, border drained 27439.7 nm·cells`, R6 found `BORDER_DIFFUSIVITY` and `BORDER_SUCTION_COEF` in both files)
- `npm run regen` → `6/6 checks passed` (R1 `0.00e+0 nm`, R2 `0.00e+0 nm`, R3 `0.00e+0 nm, border drained 27947.8 nm·cells`, R4 `thinning centroid rose 16.6 mm (row 44.9 → 28.3); top 635.1 vs mid 705.3 nm (70.2 nm thinner); peak upward v -1.01e-3 m/s; drift 5.7e-16`, R5 `bottom 635.1 vs mid 705.3 nm (70.2 nm thinner)`, R6 `none found`)
- `npm run soapfilm` → `33/33 checks passed` (C8 `downTop 0.0e+0 nm`, `downBottom 0.396 nm`, `mirror 1.4e-3 nm`, `mismatch 5.2e-16`, `top quarter thinnest from 40 s; at 120 s quarter means 464 531 589 631; the film lost 30.8%`)
- `npm run soapdrain` → `7/7 checks passed` (C2 `relative drift 5.68e-16`, C3 `800 → 150 nm (0.19)`, C5 `h(0.3H) fell ×2.07, shape spread 0.14 (worst at z/H 0.90), S(0.9)/S(0.3) 0.57, m 1.07 (R² 0.99, t0 0 s)`, C6 `3 mm over 1 mm drained 0.61`, C7 `thinnest 7.78 nm`)
- `npm run wgsl` → `checked 373 shaders`
- `npm run soapgpu` (`apple metal-3`) → `32/32 checks passed` (32f `RMS difference 0.071% of the reference's change; lost 1.125% against the reference's 1.125%`; cost `2.74 ms` at `256 × 256`)
- `npm run lint` → `exit 0`
- `npm run sizes` → `all passed`

## Notes
- **53-20a-b** (check move owed for nonlinear suction law): `scripts/soapfilm.mjs` C8 line 4 mathematically pins linear Darcy border suction `outflow ∝ (sigma / r) / zeta × (h - black)` on a single `0.01 s` step of an even `8×8` film (`r 0.5/1 = 2`, `r 2/1 = 0.5`, `sigma ×2 = 2`, `zeta ×2 = 0.5`, `300/800 = (300 - 8)/(800 - 8)`). Gros, Bussonnière, Nath and Cantat (2021)'s nonlinear Poiseuille pinch flux `q_mr = (sigma / 12 mu) h^(5/2) / r^(3/2)` matches the suction speed at `h = 800 nm, r = 1 mm` (`4.71e-5 m/s` vs `4.67e-5 m/s`) but scales as `r^(-3/2) mu^(-1) h^(5/2)` and yields Monier exponent `m ≈ 0.61` (`R² = 0.998`, `spread = 0.05` with zero diffusivity in our scratch probe), outside `soapdrain.mjs` C5's `m ∈ [1, 2]` window. `MENISCUS_SUCTION_COEF = 3.0e-6` therefore stays linear Darcy so `soapfilm` and `soapdrain` remain green untouched.
- **53-20a-b** (left from interrupted run): `npm run soapplate` was canceled at the time limit while starting under `maclock` and `npm run quick -- --dry` was not run yet; `scripts/regen.mjs` is not yet registered in `scripts/checks.json` (checks manifest changes are left to Claude Code).
- **53-20a-b** (`src/gpu/wgsl/soapFilm.ts`): `fluxes` remains bound at binding 5 and unused `let nUf` / `let nVf` remain in `BORDER_AND_SPOTS` so the bind-group layout stays unchanged.
