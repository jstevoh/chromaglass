# Archive: 53. Speed, then visuals: one order for the solver and the picture (continued)

The closed items of [`docs/plan/53-speed-then-visuals-2.md`](../53-speed-then-visuals-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage E. Each liquid family (as threads free)

- **53-20a** — **Shipped** 2026-12-21, #1862 (`docs/plan/log/2026-12/21-53-20a-soapdrain.md`). (M, open): the soap film's drain as Monier 2024 measures it and its bottom border as
  a reservoir that grows and sucks as σ/r (32f-2), in src/lib/soapFilm.ts and its WGSL port with
  `npm run soapgpu` held to 5%; answers `npm run soapdrain`'s `collapse` and `border` lines. The
  split the 53-20 audit (row 20 of 53-speed-then-visuals-2.md) suggested.
  - 2026-12-21, #1862: `scripts/soapfilm.mjs` C8 moved, a bar change put to the owner (the PR merges only on his answer): the three lines that   pinned the old one-cell hydrostatic Frankel ring (frame-only change after one step, Frankel's   thickness with r(z) shrinking up the frame, quarter means rising top to bottom from `t = 30 s`,   which read `720 745 746 714` before buoyancy finishes sorting the bottom-drained film) became   lines on the new law: which faces drain and which row loses (bottom, never the top wire),   the same read upside down plus the gravity mirror, Laplace-suction ratios, and a thin top from   40 s with rising quarters at 120 s. A review against five wrong drains (half top and half   bottom, top wire instead of bottom, bottom only, fixed r, gravity's sign ignored) found the   first two passed a face count alone, so the row-loss reads were added; now each of the five   fails C8 (31, 32, 30, 30, 31 of 33). In   `src/gpu/wgsl/soapFilm.ts`, `soapTransport` binds `stats` as `read_write` so it keeps cumulative   `drained` in `stats[6]` and `borderRadius` in `stats[7]` (zeroed on `write(h)`), reusing the   existing `fluxes` and `stats` buffers with no new allocations.
- **53-20a-b** — **Shipped** 2026-12-24, #2139 (`docs/plan/log/2026-12/24-53-20a-b-regen.md`). (M, open): replace the two named shortcuts at the border, `BORDER_SUCTION_COEF`
  and `BORDER_DIFFUSIVITY` in `src/lib/soapFilm.ts`, with marginal regeneration itself: the
  meniscus pinch beside the border and the thin-film plumes it injects (Lalli and Giusti 2024),
  so the interior coupling comes from flow, not a diffusivity.
  - 2026-12-24, #2139: (check move owed for nonlinear suction law): `scripts/soapfilm.mjs` C8 line 4 mathematically pins linear Darcy border suction `outflow ∝ (sigma / r) / zeta × (h - black)` on a single `0.01 s` step of an even `8×8` film (`r 0.5/1 = 2`, `r 2/1 = 0.5`, `sigma ×2 = 2`, `zeta ×2 = 0.5`, `300/800 = (300 - 8)/(800 - 8)`). Gros, Bussonnière, Nath and Cantat (2021)'s nonlinear Poiseuille pinch flux `q_mr = (sigma / 12 mu) h^(5/2) / r^(3/2)` matches the suction speed at `h = 800 nm, r = 1 mm` (`4.71e-5 m/s` vs `4.67e-5 m/s`) but scales as `r^(-3/2) mu^(-1) h^(5/2)` and yields Monier exponent `m ≈ 0.61` (`R² = 0.998`, `spread = 0.05` with zero diffusivity in our scratch probe), outside `soapdrain.mjs` C5's `m ∈ [1, 2]` window. `MENISCUS_SUCTION_COEF = 3.0e-6` therefore stays linear Darcy so `soapfilm` and `soapdrain` remain green untouched.
  - 2026-12-24, #2139: (left from interrupted run): `npm run soapplate` was canceled at the time limit while starting under `maclock` and `npm run quick -- --dry` was not run yet; `scripts/regen.mjs` is not yet registered in `scripts/checks.json` (checks manifest changes are left to Claude Code).
  - 2026-12-24, #2139: (`src/gpu/wgsl/soapFilm.ts`): `fluxes` remains bound at binding 5 and unused `let nUf` / `let nVf` remain in `BORDER_AND_SPOTS` so the bind-group layout stays unchanged.
- **53-20c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-53-20c-soap-tension.md`). (M, Antigravity, open): the film carries `gamma` and `stepSoapFilm` takes
  `elasticity`, the surfactant's pull solved implicitly with the film's weight (a linearized
  solve on gamma each step, never thousands of small steps); absent or 0 stays today's path to
  the bit. Pass mark: `npm run soaptension` with nothing owed, 9/9, and `soapplate`, `soapdrain`
  and `regen` still green.

- **53-20e** — **Shipped** 2026-12-25, #2376 (`docs/plan/log/2026-12/25-53-20e-soap-film-stretch.md`). (M, open, after 53-20c): the GPU copy of that step and a film elasticity dial with
  its phone control, pinned to the model by `soapplate` and read on a Mac by `soapgpu`
  (`docs/plan/needs/53-20c-soaptension-plate.md`).
  - 2026-12-25, #2332: unblocked now that `53-20c` ships the CPU model and `npm run soaptension` is 9/9.

## Tests that are the owner's to design

- **30c-7** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-apc40-projectors-layout.md`). (S, open) A pad learned to a setting does nothing on `main`. `useMidi` sends a note's
  setting to the top of its range, and the pickup rule, on by default, refuses it as a fader that has
  not met the value yet, which a pad can never do; with pickup off it goes to the top and never comes
  back. Its light is never written either. **[pad]** and **[led]** hold the Decks pad to the toggle
  51c-5 needs; 51h's shutter pads, and any pad an operator learns to a switch, want the same.

- **30c-8** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-apc40-projectors-layout.md`). (S, open) Stepping to a layout that binds fewer pads leaves the last layout's lights on:
  only bound pads are sent a colour, so nothing puts the others out. The four layouts of today
  hide it while the library fills the Looks pads. **[led]** holds it for the new layout.
