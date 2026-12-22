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

- **58-1** *(S, Antigravity; 8)* The Regular/Macro switch and the short zoom, built on today's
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
- **58-2** *(M, Claude)* The dish size as a value each solver carries. `DISH_METRES` /
  `PLATE_METRES` is a compile-time 0.2 m read in about fifty files, so every quantity in real
  units (surface tension, viscosity, capillary length, film thickness) converts to cells through
  one fixed number. Make it a field of the solver, set when the solver is made, default 0.2 m.
  An export between domains changes shape: `src/gpu/fluid`, `src/sim`, `src/engine` and their
  READMEs. Pass mark: every lab check reads the same numbers as main at the default, and a lab line
  that a solver made at 25 mm reports a capillary length of about twenty cells (water).
- **58-3** *(L, Claude; the hardest job of the section)* Macro's own solver. A second, small solver
  over about 25 mm at about eight times finer cells, aimed where the camera aims. Two ways to
  measure before choosing: a nested patch driven at its edges by the whole plate under the aim (the
  plate's flow and dye flow in and out, so Macro still answers the music and the hands), or an
  independent small dish seeded from the plate's dye on the cut. Leaning to the nested patch.
  Pass mark: a lab check that the Macro field's detail finer than the plate's grid stands at the
  macro films' 2.2 to 3.1 (the films' fine-over-coarse ratio), that the capillary length spans at
  least fifteen cells, and the frame budget held on the MacBook Pro and the Air (a needs file for
  the Mac readings).
- **58-4** *(S, Claude check, then Antigravity)* The closeup's exposure. Macro reads darker and
  harder than the whole plate. A lab check first (mean light and contrast of the same look in
  Regular and in Macro, red on main), then the fix in the closeup's light, never a gain painted on
  top.
- **58-5** *(S, after 58-3)* Macro's zoom from 1 to 2 over the solver's own field, and
  `macroZoom = 8z` retired. The phone and desks need no change.
