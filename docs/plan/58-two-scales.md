# 58. Two scales: Regular and Macro, a short zoom in each (asked 2026-12-22)

*Asked 2026-12-22: "Should we just have macro vs regular mode to simplify things? The zoom
doesn't work that well? Or maybe we have limited zoom for macro vs regular?" The owner chose two
modes with a short zoom in each (2026-12-22), in place of today's free Macro Zoom from 1x to 16x.*

*Why the free zoom disappoints. The dish is 0.2 m across on a 192-cell grid, so one cell is about
1 mm of liquid. At 16x the frame shows about twelve cells, and everything that moves (the flow,
the menisci, the bubbles) is still the size it was on the whole plate: the camera magnifies, but
the liquid has nothing finer to show. Fine Detail (47a) carries dye finer than the grid, and only
the dye. The capillary length of water, the scale below which surface tension beats gravity and
the liquid starts to bead, curl and climb, is 2.7 mm: about three cells today, so the physics that
makes a real macro shot look like a macro shot happens below what the solver can see. The closeup
also reads too dark and too contrasty beside the whole plate (seen on the TV loops).*

*The design. Regular is the whole dish with a zoom of about 1x to 2x. Macro is a second scale: the
solver itself runs over a field about 25 mm across at about eight times finer cells, so the
capillary length spans about twenty cells and the beading, the meniscus and the thin films are
solved, not magnified. Macro also zooms about 1x to 2x. Going between them is a cut, like changing
lenses, never a zoom ramp through the 2x to 8x gap that neither scale draws well. The phone gets
the same switch, and its pinch stays inside the mode's range.*

- **58-1-stage** (`src/lib/sequencer.ts:86`): `STAGE_CLOSEUP_ZOOM = 4` is no longer read since `stageCloseup` keeps the closeup in its scale (Regular 2x or the saved Macro zoom). Delete it, or give it a meaning inside a scale.

- **58-1-phone-run** (checks): `npm run phone` in a cloud session stops at the landscape tool row's magnet tap (outside the viewport) and its portrait reading is 66% of 800 points on the plate against 67%, both on main too, so it never reaches the zoom in the cloud. The zoom's phone check was run alone (`phoneZoomIn`: Macro at 1.25 is 10x, ok).
- **58-2c** Of the kernels, only the air edge, the film's drain, the capillary fin and the
  labyrinth's per-cell period (38d-2's, which merged beside this) read `S.dish` today; the rest take their metres from the CPU side (as the dye's molecular diffusion
  does, which is what `npm run dishsize` measures). A check that a kernel's own metres follow
  `S.dish` (say the air edge's curvature on a 25 mm solver) is owed with 58-3.
  - 2026-12-23, #1988: The kernel-level check of `S.dish` stays open.
  - 2026-12-23, #2097: The kernel-level check of `S.dish` stays open.
  - 2026-12-23, #2332: The kernel-level check of `S.dish` stays open.
  - 2026-12-23, #2035: The kernel-level check of `S.dish` stays open.
- **58-3** *(L, Claude; the hardest job of the section)* Macro's own solver. A second, small solver
  over about 25 mm at about eight times finer cells, aimed where the camera aims. Two ways to
  measure before choosing: a nested patch driven at its edges by the whole plate under the aim (the
  plate's flow and dye flow in and out, so Macro still answers the music and the hands), or an
  independent small dish seeded from the plate's dye on the cut. Leaning to the nested patch.
  Pass mark: a lab check that the Macro field's detail finer than the plate's grid stands at the
  macro films' 2.2 to 3.1 (the films' fine-over-coarse ratio), that the capillary length spans at
  least fifteen cells, and the frame budget held on the MacBook Pro and the Air (a needs file for
  the Mac readings).
  - 2026-12-22, #1959: builds on this: make a second solver with `dishMetres: 0.025` and the physics is at   that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`   reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the   dish cancels out of it and it is right at any size.
  - 2026-12-23, #1992: Measured, not shipped: the check `npm run macrodish` above, and the engine cut split   into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish   (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass   mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,   satellites), which needs 58-3a.
  - 2026-12-23, #1992: The nested patch (driven at its edges by the plate) was not built: every kernel would   need open edges, and the independent dish showed the blocker without it. Decide between them   again once 58-3a holds.
  - 2026-12-22, #2006: builds on this: make a second solver with `dishMetres: 0.025` and the physics is at   that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`   reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the   dish cancels out of it and it is right at any size.
  - 2026-12-23, #2006: Measured, not shipped: the check `npm run macrodish` above, and the engine cut split   into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish   (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass   mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,   satellites), which needs 58-3a.
  - 2026-12-23, #2006: The nested patch (driven at its edges by the plate) was not built: every kernel would   need open edges, and the independent dish showed the blocker without it. Decide between them   again once 58-3a holds.
  - 2026-12-23, #1988: What a drop's "amount" means in a 25 mm dish (a pipette's volume, or the same share   of the plate) is a design choice; `dropImpact.ts` keeps the plate's share for now. The   standing film's patch in cells and `MAGNET_RADIUS` (plate units) are left as they are until   Macro shows what it needs.
  - 2026-12-22, #2097: builds on this: make a second solver with `dishMetres: 0.025` and the physics is at   that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`   reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the   dish cancels out of it and it is right at any size.
  - 2026-12-23, #2097: Measured, not shipped: the check `npm run macrodish` above, and the engine cut split   into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish   (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass   mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,   satellites), which needs 58-3a.
  - 2026-12-23, #2097: The nested patch (driven at its edges by the plate) was not built: every kernel would   need open edges, and the independent dish showed the blocker without it. Decide between them   again once 58-3a holds.
  - 2026-12-23, #2097: What a drop's "amount" means in a 25 mm dish (a pipette's volume, or the same share   of the plate) is a design choice; `dropImpact.ts` keeps the plate's share for now. The   standing film's patch in cells and `MAGNET_RADIUS` (plate units) are left as they are until   Macro shows what it needs.
  - 2026-12-22, #2332: builds on this: make a second solver with `dishMetres: 0.025` and the physics is at   that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`   reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the   dish cancels out of it and it is right at any size.
  - 2026-12-23, #2332: Measured, not shipped: the check `npm run macrodish` above, and the engine cut split   into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish   (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass   mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,   satellites), which needs 58-3a.
  - 2026-12-23, #2332: The nested patch (driven at its edges by the plate) was not built: every kernel would   need open edges, and the independent dish showed the blocker without it. Decide between them   again once 58-3a holds.
  - 2026-12-23, #2332: What a drop's "amount" means in a 25 mm dish (a pipette's volume, or the same share   of the plate) is a design choice; `dropImpact.ts` keeps the plate's share for now. The   standing film's patch in cells and `MAGNET_RADIUS` (plate units) are left as they are until   Macro shows what it needs.
  - 2026-12-22, #2035: builds on this: make a second solver with `dishMetres: 0.025` and the physics is at   that scale wherever 58-2 reached; 58-2b lists where it did not. phase.ts's `phaseCHPlan`   reads `PLATE_METRES` twice but only as a ratio (`dxRef / dx = n / PHASE_CH_GRID`), so the   dish cancels out of it and it is right at any size.
  - 2026-12-23, #2035: Measured, not shipped: the check `npm run macrodish` above, and the engine cut split   into 58-3a (first) and 58-3b. Plain dye stirred by a vortex is barely finer on the small dish   (detail finer than the plate's grid 1.07 against 1.03 on the 200 mm plate at 8x), so the pass   mark's 2.2 to 3.1 has to come from the oil's own physics at those cells (menisci, necks,   satellites), which needs 58-3a.
  - 2026-12-23, #2035: The nested patch (driven at its edges by the plate) was not built: every kernel would   need open edges, and the independent dish showed the blocker without it. Decide between them   again once 58-3a holds.
  - 2026-12-23, #2035: What a drop's "amount" means in a 25 mm dish (a pipette's volume, or the same share   of the plate) is a design choice; `dropImpact.ts` keeps the plate's share for now. The   standing film's patch in cells and `MAGNET_RADIUS` (plate units) are left as they are until   Macro shows what it needs.

- **58-3a-2** *(S, Claude)* Whether a stirred or pinching drop at Macro's cells still needs an
  implicit capillary step: only the resting drop was measured. 58-3b's cut should stir the clock
  glass at 25 mm in `macrodish` (a fifth line) before it ships.

- **58-3b** *(M, Claude; after 58-3a)* The cut itself: on Macro, an independent 25 mm solver made
  through the solver swap (`src/engine/solverSwap.ts`, the dish passed at `buildSolver`), seeded
  from the plate's dye and oil under the camera's aim (a crop of the carry), the camera's zoom
  read over its own field (the engine's `macroZoom` × dish / 0.2), and the Regular plate's carry
  parked to come back on the cut out.

- **58-3c** *(S, Claude)* The viscosity in the step (`fluid.ts`, the advection's `nu`) is not
  scaled by the dish, unlike the other dish terms. Measured harmless today (64 times the
  viscosity changed nothing on the 25 mm dish, since the thin gap's drag dominates) but wrong in
  units; make it the dish's when 58-3a touches the step.
  - 2026-12-23, #2006: still open; the viscosity's scale was not touched.
  - 2026-12-23, #2097: still open; the viscosity's scale was not touched.
  - 2026-12-23, #2332: still open; the viscosity's scale was not touched.
  - 2026-12-23, #2035: still open; the viscosity's scale was not touched.
- **58-4** *(S, Claude check, then Antigravity)* The closeup's exposure. Macro reads darker and
  harder than the whole plate. A lab check first (mean light and contrast of the same look in
  Regular and in Macro, red on main), then the fix in the closeup's light, never a gain painted on
  top.
- **58-5** *(S, after 58-3)* Macro's zoom from 1 to 2 over the solver's own field, and
  `macroZoom = 8z` retired. The phone and desks need no change.
  - 2026-12-23, #1992: waits on 58-3b as before.
  - 2026-12-23, #2006: waits on 58-3b as before.
  - 2026-12-23, #2097: waits on 58-3b as before.
  - 2026-12-23, #2332: waits on 58-3b as before.
  - 2026-12-23, #2035: waits on 58-3b as before.

- **58-2d** The plate's display shaders still bake the dish: glint, satellites, the
  caustic's CausticParams, plateSurface (FERRO_LC_M, DISH_M, SURF_DISH_M), plateLamp, phaseChem,
  ringLight and lampField's STAGE_METRES. They want one Plate uniform fed from
  `fields[0].dishMetres`, which this PR already carries. On the way: `FARADAY_PLATE` in
  wgsl/plateFaraday.ts and `FILM_TOP` in wgsl/standing.ts are never read, and can go with it.

- **58-1a** (S, open): `closeupland` serves on port 4793 and opens `localhost`. On this Mac another
  program listens on `127.0.0.1:4793`, `vite preview` takes the IPv6 side of the same port, and
  Chrome lands on either one. In a probe the first load got the other program's answer and the
  second got the app, with the show open in under 5 s. So "the show never opened" is a port clash
  and not the app. The check should open the address by number, or refuse a port that is taken on
  either address family.
