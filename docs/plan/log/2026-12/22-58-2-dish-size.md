# 58-2: the dish's size is a solver's own, not a constant

Ships: 58-2

Macro (58-3) needs a solver whose dish is about 25 mm across, so that water's capillary length
(2.7 mm) is about twenty cells instead of the clock glass's three. Until now the dish was 0.2 m
baked in: `PLATE_METRES` in `src/gpu/fluid/constants.ts`, read by fluid.ts, core.ts and the
fluid modules beside them, and a literal in three kernels. Now `FluidCore` takes `dishMetres`
(checked by `dishMetresOf` into 1 mm to 2 m, 0.2 m otherwise), keeps it as a readonly field,
and every length on the solver's side reads it: the free helpers that turn metres into cells
take it as an optional last argument, and the kernels read it from the Sim uniform's slot 58,
`S.dish` (the pipeline cache is shared by every solver on a device, so a literal compiled into
the WGSL could not differ between two solvers). The engine hands it on: `SwapBuildOpts`
carries `dishMetres`, and a grid move keeps the old solver's.

At the default nothing changes: the lab's checks read the same numbers as main (gap, microscope,
physics, dish, maze, spikes, straw, soap; see the PR). `npm run dishsize` is the pass mark: a
solver made at 25 mm reports a capillary length of 20.9 cells (2.62 at 0.2 m), carries 0.025 in
its uniform, and spreads a dye spot by molecular diffusion 64 times as fast in cells, matching
D·t/cell² within a fraction of a percent at both sizes.

## Found

- **58-2b** The rest of the dish's lengths still read 0.2 m: module constants worked out from
  `PLATE_METRES` at load (mazeBond.ts, soap.ts's `SOAP_*`, `MAZE_SIGMA`, `FERRO_LC`,
  `FERRO_SIGMA`, `OIL_CELLS`, `SPIKE_PITCH`, phase.ts's `FERRO_LC` and `FERRO_TENSION_GAP`,
  which goes as the dish's cube), the non-thin branch of `oilTensionOf`, surfaceHeight.ts's
  metres a cell (lines 166 and 209, the height field's tail and its slope), and the
  plate's side (glow, glint, satellites, lampField, the turntable's `DISH_METRES`), plus the
  lab's and lookstills' own constructions. Each must read the solver's dish before Macro's
  solver (58-3) turns on the ferrofluid, the maze, the soap or the spikes at 25 mm. Today they
  are right only at the default.
- **58-2c** Of the kernels, only the air edge, the film's drain, the capillary fin and the
  labyrinth's per-cell period (38d-2's, which merged beside this) read `S.dish` today; the rest take their metres from the CPU side (as the dye's molecular diffusion
  does, which is what `npm run dishsize` measures). A check that a kernel's own metres follow
  `S.dish` (say the air edge's curvature on a 25 mm solver) is owed with 58-3.

## Notes

- **58-3** builds on this: make a second solver with `dishMetres: 0.025` and the physics is at
  that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`
  reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the
  dish cancels out of it and it is right at any size.
- **58-2** reached `src/gpu` and `src/engine` only: `src/sim` has no use of the dish's size,
  so it needed no change.
