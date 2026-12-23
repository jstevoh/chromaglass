# 58-3: Macro's own 25 mm dish, measured before the cut

Ships: none

58-2 made the dish's width a value each solver carries, so Macro's own solver can be a 25 mm dish
on the same grid: 0.13 mm cells, water's capillary length about twenty cells. Before building the
cut onto it, this measured whether the looks' physics holds there, with the look Macro is for (the
clock glass: oil in water on the thin gap, with its tension, bodies and film). New check
`npm run macrodish` (shard plate), on a resting round drop, which real liquid holds still:

| dish, oil tension | fastest flow after 3 then 6 steps | ms a step (lab, N=192) |
|---|---|---|
| 200 mm, on | 0.98, 0.98 mm/s (the 4-cell staircase's edge current) | 778 |
| 25 mm, off | 0.00, 0.00 mm/s | 463 |
| 25 mm, on | 143, 860 mm/s, growing | 4722 |

A stir on the bare thin gap keeps the same share on both dishes after six steps (6.0% and 6.0%), as
the gap's drag (12ν/h² a second) says it should whatever the width. So the width reaches the step
soundly, and the oil's surface tension alone runs
away at the fine cells: 876 times the 200 mm plate's edge current, where the staircase law
(σh²/μdx²) gives 64, and growing step on step. The carries then take their cap of substeps, which
is why the step costs six times as much. Shipping the cut now would show the clock glass blowing up
the moment Macro is chosen, so the cut waits on 58-3a.

## Found

- **58-3a** *(L, Claude; before 58-3b)* The oil's tension at Macro's cells. On the open thin gap
  the capillary force is laid at the pressure solve's faces (`capFace`, `npm run droplaw`) with no
  clip since 38e-2b, and the thin gap's oil mobility goes as 1/dish³ (`oilMobility`), so at 25 mm
  it is 512 times stronger against the grid and the explicit step no longer holds its grid-scale
  modes. Wanted: a resting drop under 4 mm/s on the 25 mm dish at the oil's real σ (the
  `macrodish` gap line turned into an ok line). Ways to try: a semi-implicit capillary step (the
  surface's curvature taken at the new time, the usual cure for the capillary time-step limit),
  a balanced-force curvature (the same stencil for κ and ∇c, so a circle feels no net force), and,
  for features under the 2 mm gap, a Brinkman term where Hele-Shaw itself stops holding.
- **58-3b** *(M, Claude; after 58-3a)* The cut itself: on Macro, an independent 25 mm solver made
  through the solver swap (`src/engine/solverSwap.ts`, the dish passed at `buildSolver`), seeded
  from the plate's dye and oil under the camera's aim (a crop of the carry), the camera's zoom
  read over its own field (the engine's `macroZoom` × dish / 0.2), and the Regular plate's carry
  parked to come back on the cut out.
- **58-3c** *(S, Claude)* The viscosity in the step (`fluid.ts`, the advection's `nu`) is not
  scaled by the dish, unlike the other dish terms. Measured harmless today (64 times the
  viscosity changed nothing on the 25 mm dish, since the thin gap's drag dominates) but wrong in
  units; make it the dish's when 58-3a touches the step.
## Notes

- **58-3** Measured, not shipped: the check `npm run macrodish` above, and the engine cut split
  into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish
  (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass
  mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,
  satellites), which needs 58-3a.
- **58-3** The nested patch (driven at its edges by the plate) was not built: every kernel would
  need open edges, and the independent dish showed the blocker without it. Decide between them
  again once 58-3a holds.
- **58-5** waits on 58-3b as before.
