# src/sim

The module code that used to sit above the visualizer component (PLAN.md 19ai-3): each
plate layer's `FluidSimulation`, the grid and the solver's constants, the hands' and
bottles' helpers, the step's switches, the dice, and the shapes a frame passes around.
The component in `components/LiquidVisualizer.tsx` imports all of it; nothing here imports
the component.

## Start here

- `fluidSimulation.ts` (172 KB, grep it): `FluidSimulation`, one layer: its seeding
  (`seedPreset`; `addOilDensity` lays a colour as the oil's own, PLAN 47z-1), pours and doses, spin drag (`spinDrag(settings)` returning `{ nu, gap, tau }` for this layer's viscosity and `gpu.coverMetres`, PLAN 38v-4), and the hand-off to the GPU solver (`attachGpu`,
  `dropGpu`, `syncFromGpu`). `oilPending` (`wait.pending` via `mixWait.ts` or `owed.pending` via `solverLay.ts`) says whether a look's oil waits for that solver, which the show asks before it builds its pipelines (`gpu/opening.ts`).
- `frameTypes.ts`: `FrameDigest`, `VisualizerRender`, `FrameView`, `PlateRenderer`,
  `SongShapeReport`, `LookPhase`, `SentFrame`: the shapes the frame, the song render and the checks share.
  `SentFrame` is a video's frame the page sent an engine in a worker as a bitmap, kept in `FrameView.film.frame`
  (optional) and the engine's `pourFrameRef` (PLAN 50d-5e-2). The film's is a `FilmFrame`, whose picture is
  that bitmap or, on the Mac helper, a `HostPicture` (an IOSurface the app decoded the film into, which the draw
  opens on its device as a `HostTexture`, PLAN 13-native-6b-3). One `FilmFrame` box is refilled for each frame
  while a film plays, and its `n` (frames put in it) is what tells a draw a new frame came (PLAN 13-native-6b-3c).
  `PlateRenderer.carry` (optional) is every layer's carries as one `CarryReading` for the governor (PLAN 53-2). `FrameView.shutters` (optional) carries the projectors' shutter vanes from the stage clocks (PLAN 51a), `FrameView.lamps` (optional) each projector's filament state (PLAN 51a-5), and `FrameView.rack` each projector's focus dissolve share (PLAN 51c).
- `filmExposure.ts`: `filmLevels` (the plate's film level and near-peak from the CPU's dye, every third cell) and `filmGainOf`, the Exposure's and the macro close-up's reading, moved from `engine/frame/macro.ts` so the lab reads the same (`npm run gelpool`, PLAN 12-tv-loops-5n-e); `FilmLevels`.
- `constants.ts`: `GRID_SIZE`, `GRID_SCALE`, the macro zoom (`macroZoomOf`, the Macro Zoom alone since PLAN QA-32c: `macroMode` no longer floors it at 4x; `MACRO_PRESET_ZOOM`, what a flag-only saved look or stage is given), Turing's rates, the currents; `dishSpreadOf`, how far apart the dishes are drawn, from the corded settings (PLAN 50d-5e-1e).

## Contracts

- The fields themselves live on the GPU (`src/gpu/fluid.ts`); a layer here lays what is
  poured and reads back what it needs. The real-physics rule applies here as in the solver.
- `FluidSimulation.step(settings, time, noise2D)` takes no sound, and `fluidSimulation.ts`
  never names the analyser's data (PLAN 38u-4, 38u-5): the music reaches a step only as the
  settings the patch bay folded, through a cord. `npm run musicstir` fails if that changes.
- Imports `src/lib`, `src/types`, `presets`, `presetPlate`, the `AudioData` type from
  `hooks/useAudioAnalyzer` (`frameTypes.ts` only, for the song render), and from `src/gpu` the solver's types and constants
  (`solverTypes`, `fluid`, `post`, `kit`, `wgsl/magnetDisc`); never `components/`.
- `src/gpu` and `src/lib` never import this folder.
- Checks read these files as text or bundle them: `panel`, `plate`, `oillift`, `cellride`
  and `pacing` read `fluidSimulation.ts`; `frameuploads` and `videoflow` bundle it. A move
  out of it carries their patterns with it.

## Files

- `beadStep.ts`: `stepPlateBeads` (oil bead stepping and live gap/liquid wiring, moved out of `LiquidVisualizer.tsx`, PLAN 18i-2, 19ai-10).
- `constants.ts`: the grid, the macro zoom, Turing's drift, the currents' gains.
- `dice.ts`: `DICE` (seeded randomness; `keep` is Keep Full's, PLAN 18a-22; `rest` is Evolve's hand on a resting dish, PLAN 12-tv-loops-5g), the palette window.
- `dropSplash.ts`: `layDrop` (a colour drop: on a thin gap its volume and dye queued through lib/dropImpact.ts, else the stamp; its crater, and satellites only past Cossali's K using the falling liquid's own ρ, σ, μ and live `coverMetres` gap, splitting drop dye and volume across central drop and satellites; a last `what` carries the bottle's liquid into every pour, PLAN 18c-13), `ownDye` (the colour a hand's drop carries on a dish dyed apart: a drop of water the water's dye, a drop of oil an oil's, as the dyes' solubility has it, PLAN 12-tv-loops-5s; `layDrop` asks it first), `waterInk` (on Clock Glass a feed's water drop's strength of ink, the next of `dyedApart.inks` in turn: full, house and clear water, mean 1; an oil drop, a performer's, a phone's or the music's own drop, and every other look 1, PLAN 12-tv-loops-5w), `feedDrops` (on round the one call that lays a feed's drop: Keep Full, the resting feed, Evolve), `dropBottle` (a hand's drop from a bottle: `layDrop` with its liquid, and the bottle's deposit told the volume came already), `layStream` (a stream held on the plate: one held share a step with its colour laid at the strength of a column of the same drop, `dropColumnDye`; the stamp when nothing pours) and `stepPlateDrops` (the drops on their way in, a step at a time), PLAN 18c-2, 18c-3, 18c-10, 18c-13; moved out of `fluidSimulation.ts` with its old `splash()`. `FluidSimulation.autoInject` takes a last `volume` (false for a fresh plate's lay and a bottle whose own pour brought it) and the sim holds `drops`.
- `fluidSimulation.ts`: `FluidSimulation`.
- `pump.ts`: a look's own syringe pump (PLAN 48t-5): `LOOK_PUMPS` (Chemical Garden's salt at 0.25 mL/s), `pumpRun`, `pumpSpot` (a sunflower of needles from the middle, the reverse runs into the last salt's), `stepPump` (one solver step of the needle's stream through `layStream`, called from `engine/frame/step.ts` beside Keep Full, Evolve on or off), `PUMP_REVERSE`, `PUMP_REACH`, `PUMP_SPOTS`.
- `gapLays.ts`: `layGaps`, the step's gap changes laid in turn (the clock glass, the popped bubbles' piles, the rhythm sheet), on the plate's pieces it names (`GapPlate`), PLAN 38h-16ay. On the thin gap the glass and the piles go through the solver's `layGlass`, which keeps them held (PLAN 59-57m); the sheet lays its own way everywhere.
- `hueJourney.ts`: `hueJourneyTurns`, the hue journey's step on the wall clock (moved out of the frame loop with PLAN 18a-22).
- `kickLay.ts`: `layKick` (FluidSimulation's `pressKick`, moved out for the size budget, PLAN 38w-28): a one-radius kick on a thin gap to the rhythm sheet, a wider one on a thin gap to the rigid clock glass (`GlassPress`, lib/glassPress.ts, no KickRelease), and on the old plate the discs and KickRelease as before; `KickPlate`, the pieces of the sim it writes (its `dishKicks` too).
- `sheetGapSync.ts`: `SheetGapSync`, pairing the rhythm sheet's Stefan suction with the GPU's async plate gap readback and its matched `held` snapshot across frame latency (PLAN 38l-3).
- `keepFull.ts`: Keep Full, the dropper topping up a dish left running (PLAN 18a-22): `keepFullState(look)`, `stepKeepFull`, `keepFullDose` (the pure decision), `keepFullHands`, `KEEP_FULL_*`. Lays through `dropBottle` on `DICE.keep`.
- `frameTypes.ts`: the frame's shapes.
- `FluidSimulation.carry` is public since PLAN 54r-4: the engine's ring (`engine/liquidRing.ts` `ringLay`) sets it to the kept liquid uploaded to a new device, and `attachGpu` takes it over as a move's.
- `mixWait.ts`: `mixWait()` (a look's oil laid before its solver is built: kept, played onto the solver when it attaches, put back if that solver goes before it has spoken, dropped on a clear or when a carry holds it; PLAN 27f-9m, `npm run oillaid`).
- `nightLay.ts`: `layNightThreads`, Glow Ink's opening: eight threads drawn by the look's own needle (`lib/needleStroke.ts`), called from `solverLay.ts` (PLAN 62-1).
- `noteVoicesStep.ts`: `handleNoteVoiceEvent`, `queueMelodyDrops`, `stepMelodyAndVoices` (MIDI note voices and Melody Walk stepped into the plate, PLAN 24.3).
- `oilFilms.ts`: `oilFilms(p, oilTension, oilBodies, filmHold, meniscus, foamCoarsen, filmStick, filmPop)`, the oil's own settings clamped into the step's params: Oil Tension, Oil Bodies, and the five of the water films between a look's oil cells, Film Hold, Meniscus, Foam Coarsening (`foamCoarsen`, PLAN 53-21), Sticky Films (`filmStick`, 47z-6) and Film Popping (`filmPop`, 47z-7). Moved out of `FluidSimulation.deriveStep` because that file is over its size budget and may not grow; the class still reads each setting itself, so `npm run panel` can see it does.
- `plateSnapshot.ts`: `buildPlateSnapshot`, `applyPlateSnapshot`, `captureSimSnapshot`, `restoreSimSnapshot` (full GPU + CPU solver, bubble, bead and palette snapshot/restore for 8 s Undo, PLAN 49a).
- `thinGapNow.ts`: `thinNow`, whether the plate is a thin gap now (FluidSimulation's `thinGap`): the attached solver's own `thinGapLive` once it has run a step, the look's Thin Gap before that, so a kick or a held glass on a new solver's first step is laid as the thin gap it is (PLAN 19ak-32b); `stepped`, told by FluidSimulation after each solver step (kept by the solver's identity, so a new solver starts unstepped). `gapLaw(p, thickness, thinning)` writes the gap liquid's rheology into a step's parameters, Thickness (`gapThickness`) and Shear Thinning (`shearThinning`, PLAN 53-17), each held to 0..1; `deriveStep` reads the two settings itself (`npm run panel` looks for them in the class) and the arithmetic is here because fluidSimulation.ts may not grow.
- `pourLay.ts`: `pourToGpu`, a bottle's pour handed to the GPU (moved out of the onDeposit hook): on a thin gap its volume and species through `pour` (which lays the pour's film with it), on an open dish with Pool Depth up the pour's surfactant film alone through `layPourSurface`, at its share of the pool's column (PLAN 18c, 47g-9).
- `pressLay.ts`: `layPress`, a press's disc laid through `squishCell` and counted by who pressed (moved out of `applySquish`); on a thin gap with `pressBowl` it only counts, the solver holding the bowl (PLAN 18a-14). `layLift`, a lift's step laid and counted; with a `SpokesLay` (the solver's `liftSpokes`) it only counts, the solver laying the spokes at its cells (PLAN 18a-15). `pressOverStep` (and `PRESS_STEP_S`, a sixtieth): a held press's rate laid as one step's share of it, so the Press tool's hand and a bubble's standing squeeze close the glass over seconds, not steps (PLAN 18a-5, `npm run pressclock`). `handPress`, the Press tool's step on the glass (its three bowls and the old plate's carry, out of the frame loop so `pressclock` and `heldpress` press with it), through a `PressHand`, its last argument `share` (1 when left out) the room's Closest Viewers share of the palm's width: the bowls' radii `PALM_RADII` (30, 18 and 8 cells) × share at the same rate (PLAN 59-57b, `npm run viewers`); `bubbleSqueeze`, a bubble's standing squeeze a step; `BassPresses`, the plate's fixed `PRESS_SPOTS` list of `BassPress` slots matched by position and released through `bowlLay` (PLAN 38x-3, `FluidSimulation.pressBasses`).
- `speciesPoll.ts`: `SpeciesPoller` (`speciesShare` and `speciesSnapshot` polled once a second on a thin gap; a render waits for each read, gpu/kit.ts `trackLanding`, PLAN 19ak-35b) and `stepPlateBubbles` (handing the snapshot to `BubbleField` on a thin gap and stepping the bubbles), with `BubbleField.warmth` set for the step to how far over the room the liquid is at a place, in kelvin (PLAN 38h-20, 38h-21).
- `paintLay.ts`: a brush's stroke as paint: `PAINTS`, `loadBrush` (two paints dragged side by side in one bristle track, one never fully mixed with the other), `paintWind` (Windblown's lay, called from `solverLay.ts` `layPainted`), `windStroke` (one fresh stroke for `brushwork.ts`), `sweep` (the way the wind has laid them over). `npm run windblown`, PLAN 21q.
- `tufts.ts`: `TUFTS`, the clumps Windblown has rooted to the glass, and `standing(u, v)`, the stem a point belongs to and how far up it is.
- `windField.ts`: `WindField`, the wind over the liquid (the Wind and Wind Flutter dials): two patterns of air passing at two speeds, their drag on the open liquid, and the planted stems (`Roots`, by look id) as damped springs held at the foot (`tuftRoots` makes them from `tufts.ts`), which hold the liquid round them to their own speed.
- `brushwork.ts`: `Brushwork`, the painter (the Brushwork dial, `STROKES` 24 a second at 1): each stroke laid a piece every third step through the solver's `layOver`, the pieces in one step never overlapping.
- `galaxyLay.ts`: `layGalaxy`, Galaxy's opening lay, moved whole out of `fluidSimulation.ts` for the size budget (bit for bit the same plate).
- `solverLay.ts`: `layClassicOnSolver` (Classic's dye and oil cells laid at the solver's own grid through `FluidInputs.layDye`, not on the CPU's 192² and carried up bilinearly, which blurred every rim; PLAN 38w-8), `layOilCrowdPreset` (Clock Glass, Splodascope and Classic seeding moved out of `fluidSimulation.ts`; all three lay on the solver via `SolverSeeds` when available, PLAN 38w-12), `CrowdPresetId`, `SolverSeeds` (`captureWithOil`, `shareWithOil`, `scaledWithOil`, `addOilShare`, `takeBackOil`, `scaleOilSince`, `resampleRgba`, `dropFromGpu`: captures and adds `oilAdd` alongside dye on fades so oil colours arrive with the fade, PLAN 4a-clock-fade; keeps each captured seed's laid arrays per seed and resamples/replays across regrids and device loss, PLAN 38w-13, 38w-14), `SolverSeeds.plain()`, `SolverSeeds.dyedApart` (the water's dye and the oils' as `layOilCrowdPreset` laid them, and on Clock Glass the hand drops' `inks` and whose `turn` is next, cleared by the next lay; read through `FluidSimulation.seeds`, now public, by `ownDye`, PLAN 12-tv-loops-5s), `clearCarriedArrays` (zeros CPU dye and flow arrays when a carried GPU solver takes them at its own grid, PLAN 9z), `OwedLay` (a look that lays directly on the solver grid without `mixWait`, `SOLVER_OIL_LOOKS`: `'classic'`, `'clock-glass'`, `'splodascope'`, `'foam-cells'`, `'foam-light'`, `'windblown'`, whose CPU dye and `oilAdd` are taken back and the look laid again at the first attach that carries no plate; PLAN 38w-21, 38w-12), `layNightSeaPlankton`, `layPlainPreset` (Night Sea's starting plankton patches on `GlowPlate` and a plain preset's seeding, PLAN 48c-1) and `dishMean` (seedPreset's measure of what a look laid).
- `openingPicture.ts`: the map a look's opening picture is set down through (Opening Variety, PLAN 59-55): `drawOpening(variety, areaR, layer)`, `placeBlob`, `smallestArea`, and `splat`, the lay's blob (moved from `FluidSimulation.splatBlob`). `FluidSimulation.seedPreset` takes the variety as its fourth argument, 0 the lay as it was, null the plate's last map again (`npm run opening`).
- `seedBudget.ts`: `seedBudgetOf`, the Dye Budget the plate's seeded dye is held against: the look's own, or for a saved copy its origin's (`lib/lookOrigin.ts`, PLAN 59-53).
- `spraySplatter.ts`: real-volume pouring helpers `layVolumeDisc`, `laySpray`, `laySplatter`, `layStreak`, `layPour`, and `streamMomentum` (jug/stream horizontal impact momentum aimed by hand drag, PLAN 18a-20), replacing curl-free radial velocity kicks with volume sources and log-normal `dropRadius` droplets (PLAN 18c-3b, 18k).
- `stepping.ts`: the step's pinned grid, timings, `?prepare=0`, `?debug` (`DEBUG_PAGE`) and recovery switches (`RECOVERY_TRIES`, `recoveryWaitMs`, `recoveryRemainingMs`),
  `resolveSimResolution`, `engineLabel`, `pressSheetKick` (sheet kick with live cover gap),
  `dtCeiling` (the most a step's dt may be: 0.05 a sixtieth, so 0.05 at sixty, 0.1 at thirty,
  half at 120; full Speed the same pace a second at every rate, PLAN 46e-7e), `stepShare` (the share for what a step lays
  and a hand pushes: two at thirty, PLAN 46e-7b) and `perSecond` (the step's dampings held per
  second at every rate; the solver's own pushes held as the speeds it reads them as, 46e-7b;
  `npm run halfstep`, `npm run pushrate`), and the frame loop's own laws a second (PLAN 46e-7,
  `npm run toolrate`): `chanceIn` (a chance a sixtieth, rolled a step), `everyDue` and
  `dueCount` (a clock of sixtieths on a hand's step count, and how many fall due a step: two
  throws at thirty), `speedShare` and `chemDtOf` (the look's Speed with the step's length taken out).
- `musicAir.ts`: `musicAirRolls`, the dish's roll for a slug's air, a chance a slug at any step rate (PLAN 46e-7c; it took the step's seconds until then).
- `lookAir.ts`: the air a look lays by itself, for the kick, Evolve and the stills: `airRoom(field, amount, fizz)` (is there room for more; bubbles the liquid let go take none while Fizz is up), `layLookAir(field, dice, x, y, asked, spread, amount)` (lays it, no larger than a ball that fits the gap there), and what they are made of, `airCount`, `airOpen`, `largestAir`, `halfGapCells`, `QUIET_AIR` (PLAN 33q-6). Air put down by hand does not go through it.
- `sloshStep.ts`: `stepPlateSlosh` and `DishKick`: steps the tilted slosh dish and glass cover rock into reusable scratches for `FluidSimulation.stepSlosh` (PLAN 53-13-2).
- `ringsLay.ts`: the Rings tool's lay (PLAN 56-1a; on hold since 56-1k, when `layRing` lays nothing): `layRing` (a vortex pair through `lib/vortexPair.ts` into the velocity deltas, and the bottle's dye as its slug), `ringShape`, `ringDue` (a held hand's cadence), `RING_B`, `RING_CORE`, `RING_SPEED`, `RINGS_EVERY`. Called from `engine/frame/stepHands.ts` and the visualizer's `performGesture`.
- `areaLays.ts`: `layBesideAreas`, the dye a few looks lay round their areas (Cell Bloom's and Red Cabbage's rings, Galaxy's three), for `layLook`.
- `clearFilm.ts`: `clearFilmStep`, the clear film's dials onto the step (PLAN 59-60).
- `vortexRingsLayer.ts`: the Vortex Rings look's layer (PLAN 56-1b): `VortexRingsLayer` (`fire`, `fade`, `step(seconds, settings, fire, kick, bass01)` through a `RingsPhase` of idle, run and after, `paint(sink, seconds, settings)` the cores' crossings and the dye near the sheet into a `DyeSink`, `segments(out, settings)` for the GPU's ring pass), `RingsLayerSettings`, `nuOfEdge` (Edge as the water's viscosity, Re 316 to 100,000), `TIME_RATE`, `MAX_G_DT`, `PLATE_PER_UNIT`, `hueRgb`. Run from `engine/frame/stepRings.ts`.
- `tools.ts`: `HandTool` (every tool a hand can hold, the one list since 56-1a), the hands' settle and hold, the bottles' laying and reach (`layBottle`, `areaSink`), remote held-pad tracking (`recordRemoteHold`, `syncBoilHolds`), `kickCenter` (`stirAlongMove` retired in PLAN 15g-9).

## Checks

`npm run quick`; by hand `lint`, `plate`, `panel`, `pacing`, `cellride`, `oillift`, `musicstir`,
`turing`, `desk`, `phone`; the app's on the Mac.
