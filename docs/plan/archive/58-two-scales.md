# Archive: 58. Two scales: Regular and Macro, a short zoom in each (asked 2026-12-22)

The closed items of [`docs/plan/58-two-scales.md`](../58-two-scales.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **58-1** — **Shipped** 2026-12-22, #1979 (`docs/plan/log/2026-12/22-58-1-twoscales.md`). *(S, Antigravity; 8)* The Regular/Macro switch and the short zoom, built on today's
  engine. A setting `plateScale` ('regular' | 'macro', default 'regular') and a zoom of 1 to 2 in
  each. The engine keeps reading `macroZoom` as the magnification it is today: Regular at zoom z
  sets `macroZoom = z`; Macro at zoom z sets `macroZoom = 8z` (today's closeup, until 58-3 gives
  Macro its own solver). The switch is a cut: the new magnification lands in one frame, with the
  plate's fade to hide it. The switch and the zoom on both desks, MIDI (a toggle and a 1 to 2
  zoom), the remote, and the phone (a switch beside the pinch, the pinch held to 1 to 2).
  Sequencer, Lucky, slow evolve and the auto map move the zoom only inside the mode and never flip
  the mode. Saved looks and the built-in presets map by their `macroZoom`: at most 2 is Regular at
  that zoom, above 2 is Macro at `macroZoom / 8` held to 1 to 2. Default keeps today's look
  (Regular at 1). docs/guide.md's Macro Zoom paragraphs rewritten.
  Pass mark: `npm run desk`, `npm run panel`, `npm run panelkinds`, `npm run phone` and
  `npm run lint` green, and a saved look at `macroZoom` 1, 1.6, 3.5 and 16 loads as Regular 1,
  Regular 1.6, Macro 1, Macro 2.
  - 2026-12-22, #1979: the saved-look scale mapping (`macroZoom` 1, 1.6, 3.5, 16 → Regular 1, Regular 1.6, Macro 1, Macro 2) is now pinned in `npm run camerahand` 2e–2f, through `cleanSettings` and through `lookOf`.
  - 2026-12-22, #1979: built-in Cell Bloom was 3.5x and the legacy map would make it Macro at 8x, one pool in the frame; it is set to Regular at 2x instead, which keeps its three pools. Macro Bead and Lace Run were 2.1x and are Regular at 2x. They name no `plateScale`: a look takes `LOOK_BASE`'s Regular for every key it leaves out, and `src/presets.ts` is over 100 KB, so it may not grow (`npm run sizes`). The owner can flip Cell Bloom to Macro there with `plateScale: 'macro', macroZoom: 1`.
  - 2026-12-22, #1937: goes to Antigravity: the switch on today's engine, proved by the desk, panel and phone   checks. 58-2 and 58-3 are solver work and stay with Claude.
  - 2026-12-22, #1937: Three built-in presets sit in the closeup today (`macroZoom` 2.1, 3.5, 2.1 in   `src/presets.ts`); the mapping puts them in Macro.

- **58-2** — **Shipped** 2026-12-22, #1959 (`docs/plan/log/2026-12/22-58-2-dish-size.md`). *(M, Claude)* The dish size as a value each solver carries. `DISH_METRES` /
  `PLATE_METRES` is a compile-time 0.2 m read in about fifty files, so every quantity in real
  units (surface tension, viscosity, capillary length, film thickness) converts to cells through
  one fixed number. Make it a field of the solver, set when the solver is made, default 0.2 m.
  An export between domains changes shape: `src/gpu/fluid`, `src/sim`, `src/engine` and their
  READMEs. Pass mark: every lab check reads the same numbers as main at the default, and a lab line
  that a solver made at 25 mm reports a capillary length of about twenty cells (water).
  - 2026-12-22, #1979: `macroZoom = 8z` stays until Macro gets its own solver.
  - 2026-12-22, #1959: reached `src/gpu` and `src/engine` only: `src/sim` has no use of the dish's size,   so it needed no change.
- **58-2b** — **Shipped** 2026-12-23, #1988 (`docs/plan/log/2026-12/23-dish-size-rest.md`). The rest of the dish's lengths still read 0.2 m: module constants worked out from
  `PLATE_METRES` at load (mazeBond.ts, soap.ts's `SOAP_*`, `MAZE_SIGMA`, `FERRO_LC`,
  `FERRO_SIGMA`, `OIL_CELLS`, `SPIKE_PITCH`, phase.ts's `FERRO_LC` and `FERRO_TENSION_GAP`,
  which goes as the dish's cube), the non-thin branch of `oilTensionOf`, surfaceHeight.ts's
  metres a cell (lines 166 and 209, the height field's tail and its slope), and the
  plate's side (glow, glint, satellites, lampField, the turntable's `DISH_METRES`), plus the
  lab's and lookstills' own constructions. Each must read the solver's dish before Macro's
  solver (58-3) turns on the ferrofluid, the maze, the soap or the spikes at 25 mm. Today they
  are right only at the default.

- **58-3a** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-macro-drop-tension.md`). *(L, Claude; before 58-3b)* The oil's tension at Macro's cells. On the open thin gap
  the capillary force is laid at the pressure solve's faces (`capFace`, `npm run droplaw`) with no
  clip since 38e-2b, and the thin gap's oil mobility goes as 1/dish³ (`oilMobility`), so at 25 mm
  it is 512 times stronger against the grid and the explicit step no longer holds its grid-scale
  modes. Wanted: a resting drop under 4 mm/s on the 25 mm dish at the oil's real σ (the
  `macrodish` gap line turned into an ok line). Ways to try: a semi-implicit capillary step (the
  surface's curvature taken at the new time, the usual cure for the capillary time-step limit),
  a balanced-force curvature (the same stencil for κ and ∇c, so a circle feels no net force), and,
  for features under the 2 mm gap, a Brinkman term where Hele-Shaw itself stops holding.
  - 2026-12-23, #2006: no implicit capillary step was built, the brief's choice; at rest the explicit   step holds once both terms are read at the dish's cells, at the plate's cost. Tried and not   the cause: the Meniscus setting (no change), and taking the dish's curvature out (plateCurve 0:   1.28 then 153 mm/s, still running away).
