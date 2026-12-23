# Archive: 20. Lace and holes: a pale film torn open over colour

The closed items of [`docs/plan/20-lace-and-holes.md`](../20-lace-and-holes.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 20b. A clear film that tears (the thin-film equation)

- ~~**20b-13. The film's own dye.**~~ Shipped (#684): Film Dye (`clearFilmDye`, with
  `clearFilmDyeColor`), Beer–Lambert over the film's thickness above its precursor;
  `npm run lace` 8. Story in [`docs/plan-shipped.md`](docs/plan-shipped.md) under 20b-13.

## 20c. The lace stays lace: a viscous film

- **20c-2. Settings tabs on the phone (shipped in #348's review).** Story in
  `docs/plan-shipped.md` §20c-2 (moved 2026-10-29, 19m).
- **20c-1. Macro closeup cell field is a look-alike shortcut (opt-in since 33g: no look draws it by default; retained pending physical Rayleigh–Bénard / Marangoni simulation).** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-20c-1-already-shipped.md`). The procedural `cellField` in `src/gpu/wgsl/plate.ts` (evaluated at 6x zoom and timed on `cellClock`, verified by `npm run cellride`) draws concentric circular Voronoi cells and slides them with a flow map rather than physically simulating buoyancy-driven or Marangoni surface-tension-gradient convection cells and silicone phase separation (§25f). While 20c introduces physical viscous film drag in the Hele-Shaw solver (`thinGap.ts`), the sub-grid macro cellular structure remains a procedural camera-pass effect until physical density-inversion and micro-droplet solver passes are available.
  - 2026-12-22, #1937: Leaving `macroCells` / `cellField` intact as opt-in (default `0`). Physical convection-cell and silicone phase-separation simulation remains open under `18f-2` and `25f`.
