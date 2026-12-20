# 38w-3b: thin-film thickness coupled to the pour film (lubrication model built; line 2 still under 0.1)

Ships: none

Added a conserved `r32float` film-thickness field `h` (`pourFilmH`) and capillary-pressure field `p` (`pourFilmP`) coupled to a fresh pour's surfactant film (`oilSpread`), following Troian, Herbolzheimer & Safran (PRL 65, 333, 1990) and Jensen & Grotberg (JFM 239, 255, 1992):

- `src/gpu/wgsl/fluid/pourFilm.ts` (`POUR_FILM_KERNELS`, spread into `WET_KERNELS` in `src/gpu/wgsl/fluid/wet.ts` without touching `oilSpreadSplat` or `oilSpreadFlux`):
  - `pourFilmPressure`: `p = −σ(Γ) ∇²h` with `σ(Γ) = max(0.01, 0.0728 − Π(Γ))` and zero-flux dish rim (`∂h/∂n = 0`).
  - `pourFilmFlux`: conservative face-flux transport with minmod TVD slope limiting, depth-averaged velocity `v_d = (h/2μ)∇σ − (h²/3μ)∇p` (`q = h v_d`) for `h`, and surface velocity `u_s = (h/μ)∇σ − (h²/2μ)∇p` for `dye` and `oilSpread` (with molecular `D_s = 10⁻⁹ m²/s` on `Γ` and the existing desorption `keep` applied only to `oilSpread`).
- `src/gpu/fluid/wet.ts`: added `pourFilmThickness()` (returns `0.0005` m while a pour film is live, `0` when none/spent/cleared/RM-D oil), `readPourFilmThickness()`, lazy allocation/clearing in `clear()`/`clearSlice()`, and coupled substepping in `stepCarrierWet()` only when `this.pourFilm` is true. Left `splatSpread` and `layPourFilm` untouched so open PR #1835 (`38w-3d`) has no hunk conflict.

No angular ripple or random noise was seeded. On the real GPU solver (`PW_WEBGPU=1`):
- `h` thins behind the front to `0.108 × h₀` after the 0.53 s hold (`0.058 × h₀` at 8.0 s) and piles a capillary ridge to `1.414 × h₀` (`1.226 × h₀` at 8.0 s), with dish volume ratio `1.000000` (exact conservation).
- `npm run pourstreaks` (no `--owed`):
  - `0 blue`: `ok` (`47.3, 47.3, 47.3: ×1.000`)
  - `1 reach`: `ok` (`20.8%` → `18.3%` milk, `15.0%` → `13.9%` glycerine, `3.3%` control: `×6.26` → `×5.50`)
  - `2 streaks`: `FAIL` (`0.003` → `0.012` for milk, `0.003` for control; bar `≥ 0.1` and `≥ 0.07` over control). Milk blue contrast across rings `[0.5, 0.6, 0.7, 0.8, 0.9] × reach`: `0.0126, 0.0078, 0.0139, 0.0118, 0.0125` (top modes at `0.7 × reach`: `m2:0.016 m4:0.013 m7:0.009 m1:0.009 m10:0.008`). Film `h` contrast across the same rings: `0.0011, 0.0017, 0.0022, 0.0027, 0.0031`.
  - `3 release`: `ok` (`193.6`, `×0.368`, `×0.368`, `τ 3.00 s`, `0.000`, `clock 0.00 s`); `pourFilmThickness()` `0.0005` just after → `0` at 30 s.
  - `4 none`: `ok` (`milk 193.57`, all 5 others `0.00`).
- `npm run pourover -- --owed=film,partial`: `2/2` (unchanged from main).
- `npm run physics`: `20/20 checks passed` (unchanged from main).
- `npm run fingers`: `4/4 checks passed` (unchanged from main).

## Found
- **38w-3b** (open, partial): the clean lubrication PDE on a uniform flat film `h₀` with `Π(Γ) = S₀(1 − (1 − min(Γ,1))²)` and no seeded ripple is asymptotically stable to infinitesimal transverse modes (Matar & Troian, Phys. Fluids 11, 3232, 1999), raising milk's median angular contrast 4× (`0.003 → 0.012`) while staying under `0.1`. Reaching `≥ 0.1` from physical dynamics without fake seeds needs either the thick-drop-on-thin-film regime (`h_drop ≫ h_pre`, Warner, Craster & Matar, JFM 510, 2004) with resolved capillarity, or the bulk shear-layer vortex-pair instability outside a soluble surfactant's clear zone (Roché et al., PRL 112, 208302, 2014).
- **38w-3b-shortcuts** (S, open): named shortcuts in this build: (1) `POUR_FILM_THICKNESS_M = 0.0005` m is a fixed quarter-gap thin film rather than coupled to `coverGap` or a poured drop's height; (2) `pourFilmFlux` caps per-face velocity at `±0.22` cells/substep and caps `subs` at `POUR_FILM_MAX_SUBS = 64` (sufficient for `128²`, explicit 4th-order capillarity would need semi-implicit pressure at `384²+`); (3) disjoining pressure is a hard floor `0.02 · h₀` instead of a van der Waals `A / h³` potential; (4) `pourFilmThickness()` returns the conserved mean `pourFilmMeanH` tracked on the CPU rather than reading back the GPU texture.

## Notes
- **38w-3d**: PR #1835 was open as a draft when this branch started; edits were kept strictly out of `oilSpreadSplat`, `splatSpread`, and `layPourFilm` so either merge order is conflict-free. Once #1835 merges, re-run `pourstreaks` with both `38w-3d` and `38w-3b` active.
- **38w-3**: `docs/plan/needs/38w-3-pourstreaks-register.md` remains open (this PR did not edit `scripts/checks.json`).
