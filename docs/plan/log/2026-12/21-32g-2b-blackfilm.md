# 32g-2b: DLVO common black film thickness, advected Vrij clock and buoyant black spots

Ships: 32g-2b

Replaced the hardcoded `NEWTON_BLACK_NM = 8` equilibrium thickness used by `drainToBorder`,
evaporation and `blackSpots` in `src/lib/soapFilm.ts` and `src/gpu/wgsl/soapFilm.ts` with a
24-step bisection of the DLVO disjoining pressure balance
`B exp(-h / lambda_D) - A / (6 pi h^3) = sigma / r` (`lambda_D = 1.5 nm`, `B = 7.5e5 Pa`,
steric/hydration floor `4 nm`). Fixed the one-sided advection leak at black/thick faces that
drained black cells to `0 nm` and created fake divergence above rising black spots (growing a
36-cell spot to 1108 cells in 60 s with `evap = 0`): when black cells are present, ordinary film
and Vrij's clock `age` advect with a masked divergence-free Darcy velocity (`ufT`, `vfT` /
`soapThickProject`), while black cells ride the full buoyant velocity (`u`, `v`) via
cohesion-smoothed, front-to-back conservative cell swaps (`soapBlackMove`) with a lateral
line-tension guard so spots stay coherent instead of scattering into single-cell specks. Dropped
`-- --owed=black` from `soapdrain` in `scripts/checks.json`.

Measured (node, on this branch):
- `npm run soapdrain` → `7/7 checks passed` (was `6/7` on `main`, `C7` failing with `0.26 nm`
  in the drain, `0.00 nm` in the spot run, lowest row `-4 mm`, `36 → 1108 cells`). `C2`
  relative drift `2.84e-16`; `C3` `800 → 156 nm (0.19)`; `C5` `h(0.3H) fell ×2.18, shape spread
  0.04, S(0.9)/S(0.3) 0.69, m 1.13 (R² 0.99, t0 0 s)`; `C6` `r 1.0255 mm, 1.0394 mm, 1.0469 mm;
  border volume over drained 1.00, 1.00, 1.00; 3 mm over 1 mm drained 0.59`; `C4` `count 36 → 36,
  centre row 40.50 → 40.50`; `C7` `thinnest 81.42 nm in the drain (first under 4 nm at never),
  8.00 nm in the spot's run; black film 8.00 → 8.00 nm; centre risen 36.46 mm, lowest row 34 mm;
  36 → 25 cells`.
- `npm run soapfilm` → `32/33 checks passed` (was `33/33` on `main`; only `C6 a ruptured cell
  stays black` failed because it tracks fixed grid indices `(i, j)` across the 120 s drain, see
  `docs/plan/needs/32g-2b-soap-refill-check.md`). `C7` `4 samples in a row; at t=120s film under
  30 nm 4.1%, dark 18.5%, saturated 13%, 8/12 hues`; `C8` `300 nm / 800 nm 0.3689 (wanted
  0.3687)`; `C9` `40 nm black at 1.78 s (Vrij 1.77 s), 55 nm at 8.75 s (Vrij 8.71 s)`.
- `npm run lint` → `exit 0`; `npm run sizes` → `all passed`; `npm run build` → `built in 8.50s`.
- GPU checks (`npm run wgsl`, `npm run soapgpu`, `npm run soapplate`) were queued on `maclock`
  behind `needs-2026-12-22-air` and a deploy; run them once the lock clears.

Named shortcuts kept:
- Fixed electrolyte parameters `DLVO_DEBYE_NM = 1.5` (~40 mM monovalent) and
  `DLVO_REPULSION_PA = 7.5e5` represent one soap formulation rather than a concentration dial.
- Discrete cell swaps with `BLACK_COHESION_SWEEPS = 2` and a binary lateral line-tension guard
  (`bNew >= bOld`) carry black spots coherently on the Eulerian grid without a full
  sharp-interface VOF/PLIC reconstruction or continuous line-tension force.
- `age` uses first-order upwind advection (monotone, no overshoots) rather than minmod.

## Found
- **32g-2c** (S–M, open): expose the DLVO electrolyte parameters (`DLVO_DEBYE_NM`,
  `DLVO_REPULSION_PA`) as soap-formulation constants/dial and replace the discrete cell-swap
  black-spot advection (`BLACK_COHESION_SWEEPS`, lateral `bNew >= bOld` guard) with a
  sharp-interface VOF/PLIC scheme with continuous line tension at the Mysels rim.

## Notes
- **32g-2b**: the three check lines that pinned fixed grid cells now follow the black film,
  the owner's choice (2026-12-22): `soapfilm` C6 and `soapgpu` C6 ask that no rupture mark is
  ever lost and no marked cell is over 30 nm, and the hole's black is held to the reference's
  count within 15% (it no longer has to grow, which only the old one-sided leak made it do).
  Measured: soapfilm 32/33 -> 33/33 (183 marks at 120 s, 0 lost, 0 over 30 nm; 2 fixed cells
  thicken again as black rises out of them), soapgpu 29/32 -> 32/32 (hole 45 -> 45 marks, 18251
  fixed-cell reads thick again as it rises, black 45 against the reference's 45). The needs
  file is done and removed. Landed as a Claude re-carry of the Antigravity PR. On main the
  shared `stepFilm` also runs the Node `--selftest` control, so the CPU control gained an
  optional `marks()` in its contract (scripts/soapgpu-cpu.ts) and the control reads the same
  C6 lines: `soapgpu -- --selftest` 32/32.
