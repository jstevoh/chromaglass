# 38w-3d: a pour film spreads by Harkins' coefficient against the surface already there

Ships: 38w-3d

A fresh pour's surfactant film (`layPourFilm` in `src/gpu/fluid/wet.ts`) always assumed clean water (`σ_water = 72.8 mN/m`) underneath, so pouring glycerine (`63.4 mN/m`) onto a full milk film (`46.0 mN/m`) added the same `Γ·S₀` as on clean water (`×1.000`) and diluted the milk film's mean `S₀` from `26.80` to `18.10 mN/m` (`×0.675`), and pouring milk onto a full glycerine film laid its full clean-water `S₀` (`×1.000`).

`oilSpreadSplat` (`src/gpu/wgsl/fluid/wet.ts`) now accepts a flag in `A.b.w` (set only by `layPourFilm` through `splatSpread`'s `againstSurface = true`; RM-D's `pourOilSpread` leaves it `0` so its oil-lens coverage stays unchanged). When `A.b.w > 0.5`, each cell computes the existing film's surface pressure `Π(Γ) = S₀·(1 − (1 − min(Γ, 1))²)` (the same form as `piAt` in `oilSpreadFlux`) and uses Harkins' spreading coefficient against that local surface (`S = σ_local − σ_drop = S₀_clean − Π_local`, Harkins & Feldman 1922). Where `S > 0`, the drop lays its coverage with that reduced `S`; where `S ≤ 0`, it lays nothing (no `Γ`, no `Γ·S₀`, no tracer tag), leaving any stronger film undiluted. `-- --owed=film,partial` was removed from `pourover`'s line in `scripts/checks.json`.

Measured (Mac, `PW_WEBGPU=1`, SwiftShader), main (`4e6a68539`) → branch:
- `npm run pourover`: `2/4` → `4/4`
  - `c1`: `S₀ 9.40 and 26.80 mN/m` → `S₀ 9.40 and 26.80 mN/m`
  - `c2`: `milk's Γ at the second spot 0.0000; added Γ·S₀ ×1.000` → unchanged
  - `1. film`: `added Γ·S₀ 112.8 over milk, 112.8 over clean water: ×1.000; mean S₀ 26.80 → 18.10 mN/m, ×0.675` → `added Γ·S₀ 0.0 over milk, 112.8 over clean water: ×0.000; mean S₀ 26.80 → 26.80 mN/m, ×1.000`
  - `2. partial`: `S₀ laid 26.8 mN/m over glycerine, 26.8 over clean water: ×1.000; coverage ×1.00` → `S₀ laid 17.4 mN/m over glycerine, 26.8 over clean water: ×0.649; coverage ×1.00`
- `npm run pourstreaks -- --owed=streaks`: `4 passed, 0 failed` → `4 passed, 0 failed` (milk reach `20.8%` / `×6.26` → `17.1%` / `×5.13`, glycerine `15.0%` → `12.1%`, control `3.3%`: held-stream steps after the first land on the film already laid instead of stacking fresh clean-water `S₀`; blue kept `×1.000`, desorption `τ 3.00 s`, exclusions unchanged).
- `npm run physics`: `20/20 checks passed` → `20/20 checks passed`.
- `npm run lint`: `exit 0`; `npm run sizes`: `all passed`; `npm run wgsl`: `checked 364 shaders`.

## Notes
- **38w-3d**: what is real is Harkins' spreading coefficient against the cell's local film tension `σ_local = σ_water − Π(Γ)` (Harkins & Feldman 1922). What remains a named shortcut is `oilSpreadSplat` not yet reading the carrier's wetness (`wet`) when computing `Π_local` (it assumes the poured cell is wet, unlike `piAt`), `plateSigma` defaulting to `0.030` separately, and the existing oil-film model setting aside the drop–bulk interfacial tension for soluble films.
- **38w-3d**: `pourFilm` keeps `this.filmPeak = this.filmLeft() + cov` as a conservative upper bound for releasing the field after desorption, even when a pour lands on an already covered cell and lays less (or zero) coverage.
- **38w-3**: `pourstreaks`'s reach on a held stream dropped from `20.8%` to `17.1%` for milk (`×6.26` → `×5.13`) and `15.0%` to `12.1%` for glycerine because later frames of the same held stream now see the film already laid underneath; both remain well above the bar (`≥ 1.5`, glycerine strictly between milk and `3.3%`).
- **38w-3d**: on a cell already saturated with the same liquid (e.g. a second pour of milk onto milk), `f32` rounding in `cur.g / cur.r` could leave `S` at `+1e-9` rather than `0.0` (which adds negligible `Γ·S₀`, though full `addCov` would halve the stored mean `S₀` if it ever happens). Not touched here because the brief specifies `S > 0`.
