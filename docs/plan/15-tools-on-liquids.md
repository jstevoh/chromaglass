# 15. Every tool on every liquid

This section is in 2 files, cut between items: `15-tools-on-liquids.md`, `15-tools-on-liquids-2.md`.

Asked 2026-09-27 ("Shouldn't blowing and finger also move around the ferrofluid?",
then "look at the liquid and tools interactions across all of them"). Read from the
code, with the velocity numbers measured in the lab. The whole table is in
`docs/tool-by-liquid.md`. What it found, by what a
performer would notice first:

## 15j. Found with 15i

- A cast display that cannot mirror the show's canvas runs a plate of its own and is
  sent the settings, never the hands. So nothing poured by hand reaches it, and when a
  hand's first Ferrofluid pour turns the amount up there, it lays the look's ring over a
  plate the hand never touched. Sending the hands' gestures to it (as the remote's are
  applied with `applyGesture`) would close both.
- Ferrofluid poured by hand and a look change: a cut leaves it in the solver, hidden by
  the new look's Ferrofluid at 0 (the next pour clears it); a look that fades in clears
  it at the half-way point when the incoming look asks for none. One rule for both, and
  whether hand-poured ferrofluid should stay visible through a look change, is the
  owner's call.
- A Back fades to the previous settings as they were, so after a hand's pour turned
  Ferrofluid up they carry its 0.6, and the Back lays the previous look's ring half way.
  The previous look's own amount would need keeping beside its settings.
- A new solver after a hand's pour lays nothing now, so the pour (and, on a look with
  ferrofluid of its own, the look's) is gone from the new grid until 9w carries the phase
  across (#266).

## 15b. A tool's push lasts one step (why Blow and Finger barely move anything)

**Partly shipped** (2026-10-04): the Finger is a solid in the thin layer and moves every liquid (`npm run fingerflow`). What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

**Shipped for the Finger on a thin gap (every look; `npm run fingerflow`), not yet
judged on the Mac (`docs/judging.md` §33).** The owner's OK for the feel change came
2026-10-04 ("start with the making liquids real work").

Left, each its own plan item:

- **15b-old.** With Thin Gap off (and on the CPU engine) the old plate keeps the clamp
  and the Finger keeps its push and its carries. Not worth a lasting-current route
  while every look is thin; if a look is turned back off for its cost (judging 2.1),
  revisit.
- **15b-inside.** The penalised solid is a porous disc: the liquid (and its colour)
  under the hand rides with it, where a real fingertip has no liquid inside it and
  parts what is ahead of it. Measured against exact potential flow (RK4): on `main`
  a cross-path stripe's displacement falls monotonically (`+0.189 → +0.090 → +0.048
  → 0`, `1.65×` `darcyDrift`), with `0.0584` left inside the disc and `0.0865` inside
  a small pool (`trail 0.6127`). Excluding hand cells directly on the fixed grid
  (`thinFaceVel = 0` or `mob = 0`) breaks `div = 0` at the hand boundary (`fingerflow`
  Check 5 `-0.75%`–`-0.85%`, Check 7 `pool` `-56.8%`–`-61.9%` at `capDye = 6.0`;
  small-pool trail worsens `0.6127 → 0.6807`); left open for a moving-frame / ALE
  exclusion that conserves `pool`.
## 15g. Blow as air on a thin film, not a carry (replaces 15c's shortcut)

*Shipped so far* (first part): on a thin gap the moving Blow is the breath's shear on the surface, ½ρ_air C_f U², a body force for as long as the breath goes on (`src/lib/breath.ts`; `npm run airblow`), and its push and its three carries no longer run there. Since 15g-11 that stress lands as a jet along the surface, a plume ahead of the hand whose direction is kept while the hand is down, and since 15g-12 the wind lays no bubbles (`npm run blowrange`). Story in `docs/plan-shipped.md` §15g (moved 2026-10-29, 19m-2). Not yet judged on the Mac (judging §44). Open, each its own PR:

- **15g-3 The film's free surface.** The solve holds the film's height as the gap (a
  rigid lid), so liquid the breath pushes ahead piles into no bow wave and the film
  does not thin where the air hits. Real for a covered plate, not for an open dish.
  Needs the gap to move with the flow, dh/dt + div(h u) = 0, with gravity and surface
  tension pulling it flat; shared with 18c (a pour that adds liquid).
- **15g-4 Thin Gap off.** The old plate keeps the push and the carries (as 15b-old
  keeps the Finger's); it goes when the old plate does.
- **15g-6 The breath's numbers.** 8 m/s at the surface and C_f 0.01 are a firm breath
  from a few centimetres, set so the air moves a pool about as far as the carries did on
  the Mac (at 6 m/s `npm run tools` read a third of it), not a measurement. A phone
  recording of a real breath across a dish of oil (`npm run watch`) would set the speed
  the colour goes at, against the lab's 13.07% of the plate over a 1.5 s stroke (2.72% while the stress was a disc under the hand, before 15g-11). The jet's shape has the same standing: a core of five footprints and a spread of 0.15 are a round jet's and a wall jet's textbook numbers (`src/lib/breath.ts`), not a measurement of a breath over this dish.
- ~~**15g-8 The stroke's straw on GitHub's runners.**~~ **Shipped** (#636): the check's Blow
  stroke moved 0.68 of a cell a move, so one move in three was no move, and a runner with
  50–80 ms frames held the Blow still long enough to blow the straw 18 to 27 times a stroke. It is
  paced by the plate now (a move each cell and a quarter, the next after 120 ms or two frames):
  0 straw steps on GitHub's Mac, the pool kept 356 → 356 and 277 → 279. Story in
  `docs/plan-shipped.md` §15g-8. What the straw does to the dye when it does blow is 15g-8b.
  - **15g-8c The old plate's bubbles still multiply and paint back.** With Thin Gap off
    `airExclude` still deletes the colour under a bubble and the CPU's `depositBubbleRims` puts it
    back as a ring from the readback mirror, frames behind on a slow machine. Every look runs a
    thin gap, so this is the plate switched off it; the fix is the same accounting in the old
    carries (a source where the air arrives, colour per unit of liquid), then the CPU's half goes.
    Check written first: `npm run bubbleair` id `oldplate` (Thin Gap off: a whole, drifting and
    popped bubble keep the colour to 0.1%, main −2.6%, −6.6%, −2.6%; the hole fills to 0.5, main
    0.000; no `depositBubbleRims` left in src/).
    - 2026-12-25, #2332: the drift's total no longer keeps it open: every `oldplate` line of   `npm run bubbleair` holds as a plain line. What is left of it is `airExclude` itself, which   15g-8c asked to go and 38h-16f kept and made keep the dye; 38h-16v (a height field the solver   carries) is what would replace it.
    - 2026-12-25, #2332: built in part. Off the thin gap the plate's total now holds through a bubble's   arrival and its pop, the hole fills back, and `depositBubbleRims` is gone. The drift's total   (38h-16w above) is what keeps it open.
    - 2026-12-25, #2258: the drift's total no longer keeps it open: every `oldplate` line of   `npm run bubbleair` holds as a plain line. What is left of it is `airExclude` itself, which   15g-8c asked to go and 38h-16f kept and made keep the dye; 38h-16v (a height field the solver   carries) is what would replace it.
    - 2026-12-25, #2234: built in part. Off the thin gap the plate's total now holds through a bubble's   arrival and its pop, the hole fills back, and `depositBubbleRims` is gone. The drift's total   (38h-16w above) is what keeps it open.
  - **15g-8e Every carry of what the liquid holds takes the air.** With 15g-8b the colour, the
    poured liquids, the oil's colour, the reaction and the species riding with the colour move per
    unit of liquid under a bubble; the species carried alone (`passes.ts`, A.a.y 0), the maze's own
    path and the oil's mix (`mixAdvectSub`) do not. So under a bubble with Oil Bodies a body's
    colour and its edge can part, and two setups `npm run thick` holds equal differ under air.
    Give each the same accounting (airLiquid takes any amount carry), with a lab case per carry.
    *The oil's mix shipped 2026-12-11* (`mixAdvectSubAir`, wgsl/fluid/airCarry.ts; 38h-19c's first
    half): the mix's upwind values take the colour's donor rule where a face has air, airGive
    before each substep on the colour's own arguments, airShed after. Left in a whole bubble's
    middle: 0.220 of the pool's oil (main) to -0.008, the amount kept to 0.000%.
    Check written first: `npm run bubbleair` ids `species`, `mix`, `maze` (no more left in a whole
    bubble's middle than the colour's own carry leaves there, 0.005 over it at most, today a bar of
    0.011; main 0.343 for the species alone, 0.203 for the oil's mix, 0.031 on the maze's path,
    which takes the air but has no airShed after it).
  - **15g-8f-2 What the solve costs on a real GPU.** The passes grow with the widest bubble: two for
    a bubble up to about five and a half cells, four at eight, eight at 38, twenty-two for one of
    115 cells at 384², per field per substep. A cloud
    session has no GPU to time it on. The reading is asked for in
    `docs/plan/needs/15g-8f-2-donor-solve-cost-mac.md`; if it is dear, the tiles with air in them can
    be listed once and dispatched alone.
  - **15g-8f-3 A pool that covers the plate loses colour while a big bubble is held in it.** Radius
    0.3 in a pool to the walls: 8.5% of the colour goes over the sixty steps of the hold, the same on
    main and here. Why was not looked into.
  - **15g-8f-4 A very big bubble's popped hole is rich at its very centre.** Radius 0.3, popped in one
    step: the few cells at the middle come back at up to 1.45 of the pool with the solve finished,
    where the old carry left a wide middle 10 to 20% short inside a rich ring. More passes do not
    change it. Why was not looked into, nor whether a look ever pops one that big at once.
  - **15g-8g The app still presses the glass under every bubble.** `LiquidVisualizer` lays a
    standing 'press' squish on each bubble's footprint "so the field flows round the bubbles". With
    the solve's air shut (15g-8d) the liquid goes round them by itself; the press is a shortcut that
    dents the gap under the air, a source the solve then has to answer. Measure the plate with and
    without it (`npm run holeline`, `bubbles`, the Mac's `tools`), and take it out if the flow round
    a bubble is the same. Measured (`npm run bubbleair`): in the lab the flow round a drifting
    bubble is the same with the app's press and without it to 0.09%, nothing runs through it
    either way, and the press dents the gap under it 0.0300 → 0.0273, so it goes; owed id `press`
    (no applySquish with the presser 'bubble' left in src/). Still the Mac's `bubbles`/`tools`. **Thin-gap half shipped** (PR #1288, 19ak-38d-2d): no squeeze under a pocket on a thin gap (it held the gap at the solver's floor and, beside the kick's pressed glass, blew the dye up on GitHub's Mac; `npm run bubblephysics` 15). The old plate keeps it until its own air carries the colour (15g-8c), so the owed `press` line stays owed.
    - 2026-12-26, #2382: Still owed in `npm run bubbleair` (`--owed=species,press`), as is the species' own line.
- **15g-10 The drop's splash presses as the hand.** `applySquish` with the `splash` stroke
  (`src/sim/fluidSimulation.ts`, the drop's landing) takes the default presser, the hand, so a
  drop falling during a Blow stroke would count in `npm run tools`' "presses no glass along
  the way" as the hand's (none falls there: the section runs with Rain Drip 0, so it can only
  ever be a false red, never a miss; found in #623's review). Give the splash its own presser
  (`Presser` in `src/lib/squish.ts`) when `fluidSimulation.ts` has the bytes: it sits at its
  size ceiling.

- **15g-13 One held breath a plate.** A remote's breath is held in one record on the solver
  (`FluidSimulation.held`), so two remotes blowing the same plate at once take turns at it:
  each message replaces the other's, and the plate blows from whichever spoke last. Give
  each remote hand its own (performGesture knows the hand's id; the solver would take a
  small table keyed by it), and measure two pads' strokes moving two pools at once.
- **15g-14 The plume's rows.** The breath's stress is written into the `breath` grid on
  the CPU and uploaded by rows, and a plume crosses many more rows than the disc did
  (`npm run frameuploads`: a slanted breath wrote 139 rows of 192, where the disc wrote
  about 30), on every step of a stroke. It is 0.4 MB a step at worst and passes the
  uploads check, but the jet is five numbers (landing, footprint, way, share): hand them
  to `hsBody` as uniforms and let the shader evaluate `jetShare`, so a breath uploads
  nothing. Measure the Mac's frame time through a long stroke before and after.
- **15g-16 A gale blows the pool over the rim.** At Amount 2.5 the jet's plume reaches the
  dish's rim from the middle of the plate, the rim is open (what is carried past it
  leaves, `src/gpu/wgsl/fluid/dye.ts`), and a 1.5 s stroke from the middle sent 36.17% of
  a pool's colour over it (`npm run airblow`, software; the disc's gale moved the pool
  14.6% and kept it all). The breath itself keeps the colour: the same gale started 0.2
  of the plate along moved the pool 37.06% and kept it to 0.00%, which is what check 6
  now holds. So this is the plate as built, and a real gale does empty a dish. For the
  owner to decide: whether a breath should empty the plate at the top of the Amount, or
  the rim should hold the liquid back as a dish's wall does (the film piles there,
  15g-3). Also seen and not looked into: under the same default breath a pool with
  ferrofluid in it went 23.96% of the plate (the ferrofluid 29.89%) where the colour
  alone went 13.07%.
## 15f. Found with 15c

- ~~The Finger carries the oil (`carryMix`) whenever the dye mirror is current...~~
  **Shipped** (`pq-hands`): `FluidSimulation.fingerDrag` now gates `carryMix` on `this.gpu.rbDyeLanded >= this.oilPressAfter` and updates `oilPressAfter = this.gpu.rbDyeIssued + 1`.
- The Press's ring (`pressDye`) keeps 99.4% of a pool of colour a puff blows out over
  30 readings, not all of it: a nearest-cell gather does not tile a small ring
  exactly, and the counted stretch that makes a flat plate exact does not on an
  uneven one. Small next to the 21% the eraser lost, but a ring that splits each
  palm cell exactly among the cells that read it would keep all of it.
- A remote hand's Blow (performGesture: the phone as the laptop's remote, a pen, OSC,
  a replayed take) goes through the same `blowWind`, but no check drives it through
  the app: `npm run wind` runs the functions it calls, and `npm run tools` only the
  mouse. A gesture sent through the remote's link in `tools` would close it.

## 15d. Press moves the colour out of an oil body but leaves the oil, and leaves the ferrofluid

**Partly shipped** (#210): a press carries the oil with its colour, and a pressed ferrofluid pool keeps its volume under Thin Gap (`npm run pressoil`, `npm run ferropress`). What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (#210): the press carries the oil to the dye's ring by one straight-out map (`src/lib/pressRing.ts`; `npm run pressoil` 11/11), and the gap's drag takes the ferrofluid's own viscosity (`FERRO_NU`; `npm run ferropress`). Story in `docs/plan-shipped.md` §15d (moved 2026-10-29, 19m-2). Still owed: the straight-out dye and the ferrofluid's faster answer judged on the Mac (judging §18, §23), and `npm run press`, the only app check of the dye ring's shape, is not in CI: worth bringing into the tools shard.

*Open, found building it:*
- **With Thin Gap off a press still greys the ferrofluid.** The old solver's flow cannot
  carry a press (15b), and dividing by the gap there piled twelve times a pool's volume
  under the palm (lab). The press moves to Thin Gap ("Press draws liquid back on lift",
  18a-3), which is on in every look since #248, so only a look turned back to the old
  plate shows this now.
- **The glass flattens the spikes.** A Rosensweig spike stands from a free surface; under
  a palm pressed to a sixth of the gap there is no room for one, and the field there
  makes a flat labyrinth instead. The spikes (`spikes.ts`, `phaseMu`'s wells) do not
  know the gap. For the standing domes (9t), whose thickness field is where a cap by the
  gap belongs.
- **The labyrinth's scale follows the gap.** In a Hele-Shaw cell the labyrinth's period
  goes as the gap times an exponential in the inverse magnetic Bond number (2M²h/σ,
  Langer, Goldstein and Jackson 1992), so a press (a sixth of the gap) should melt the
  maze under the palm into a round pool and the lift should bring it back. The maze's
  period is `MAZE_PERIOD` wherever the glass is.
- **The lift's fingers do not show.** In water (the ferrofluid five times thicker) the
  lift is the unstable direction, but the Cahn–Hilliard rounding takes a bumpy edge
  back faster than the lift grows it (`ferropress` prints 0.024 for both). The
  interface's tension lives in the separation, not in the flow's pressure, so the
  fingers' scale is not Saffman–Taylor's own (π·b/√Ca); a capillary pressure jump in
  the thin solve would make it so.
- **The separation conserves area, not volume.** `phaseCH`, `phaseRelax` and
  `phaseSeparate` move the share between cells of different gaps as if they were equal:
  a full pool's edge sitting across a palm's rim gained 1.6% volume in forty steps held
  (lab, with the first cut's excess). Small with the solve's own flux; worth a c·h form
  once the glass moves the ferrofluid often.

*Shipped* (`pq-hands`, fixes **"a press can still make dye"**): old-plate `squeezeOut`
moves live GPU `dye` through `dyePress` (`src/gpu/wgsl/fluid/dye.ts`) / `FluidInputs.pressDye`
using the same area-preserving ring map as `mixCarry` (`pressGpuDye` / `squeezeStep` in
`src/lib/pressRing.ts`), keeping 0.0000% dye delta over 10 presses in the lab (`bottles` 45/45).

## 15e. The liquids' own forces on the GPU plate

**The check shipped** (`npm run liquidsgpu`, the Mac plate shard, about a minute on Metal; 4 min 26 s on SwiftShader, 2026-10-27). The GPU has
carried the liquids in fields of its own since the liquids were ported (every pour goes to
`WebGPUFluid.addLiquidDrop` through onDeposit, `liquidPhase` stands aside as `gpuNative`,
and `liquidForces` in `wgsl/fluid.ts` pushes the flow with liquidPhase.ts's constants), and
nothing measured it: `npm run liquids` holds only the 96² stand-in. The check lays the
stand-in's four scenes (now one copy, `scripts/liquidStandIn.mjs`, shared by both checks)
on the lab's GPU solver on the thin gap the looks use, and holds each liquid to the
stand-in's bar and to its size within a factor of two, with the deltas folded every step
and on a still plate. SwiftShader, 2026-10-27 (effect = one less the share left):

| Liquid | Stand-in | GPU, a fold every step | GPU, a still plate |
|---|---|---|---|
| Soap, dye left at its spot at 0.5 s / 2 s | 44% / 54% | 89% / 72% | 99.6% / 99.6% |
| Glycerine, speed against colour alone | 0.023 | 0.047 | 0.047 |
| Milk, spread against bare dye | 0.996 | 0.988 | 1.000 |
| Silicone, dye left in the middle | 0.8% | 61% | 99.3% |
| Glycerine on the old plate (no thin gap) | 0.023 | 0.999 | — |

Neither plate's soap moves the dye it clears: the spot loses exactly what the whole plate
loses (GPU, soap 149 to 107 at the spot and 507 to 465 on the plate; stand-in, 150 to 66
and 507 to 423), so both clear by erasing (15e-5), and the table's soap and silicone rows
compare two erasures. 21 lines gated and 16 were owed to the items below; an owed line
prints, and fails the run the day it passes (one that reads no number fails too), so the
fix that makes one pass also makes it gate. Since 15e-1 shipped the still plate reads what
the fold-every-step plate reads (the table's third column is its second), 27 lines gate
and 11 are owed. Briefs 11 (15e-2) and 12 (15e-5) in the shared briefs.

- **15e-3. On the old plate (no thin gap) glycerine's body does nothing.** The body's
  drag takes `body · 2.6 · dt` of the velocity a fold, 1% at the lab's dt, and the old
  plate's velocity is made again each step (15b), so the pool falls at 0.999 of colour
  alone where the stand-in's crawls at 0.023. Every look is Thin Gap, so this is the
  plate with Thin Gap switched off; the real fix is the species' viscosity on that plate
  too, or saying in the Thin Gap control that the old plate has no thick liquids.
- **15e-4. Milk's held edge is under 2% on either plate.** `repel` damps the flow leaving
  the pool (a named stand-in, 18d), and on the stand-in it leaves the pool 0.4% tighter
  than bare dye, on the GPU 1.2%: both pass the bar and neither is an edge anyone could
  see, so the GPU's "as strong as" line (three times the stand-in) cannot be judged until
  milk holds its edge by a real interfacial tension (18d's Cahn–Hilliard phase per
  immiscible bottle). Milk is miscible with water, so the honest look may be that it
  does not hold an edge at all; the owner's eyes on real milk in water decide.
- **15e-8. Weight and polarity are not yet measured on the GPU.** liquids.mjs holds the
  stand-in to oil riding up a tilt while syrup settles, nothing moving on a level plate,
  oil and syrup parting where they meet and a finger mixing them; liquidsgpu has only the
  four liquids' scenes. Lay those four on the GPU the same way, with the same owed rule,
  before or with Brief 11, which changes the forces they would measure.
## 15h. The Comb: marbling's rake, as a tool (proposed 2026-09-28)

Marbling is one of this plan's three reference columns (5.6 % of pixels on a hard edge
and a contrast of 6.5, against our 2.4 % and 0.8), and its structure comes from a rake
drawn through the colour: the nonpareil, the chevron, the bouquet. There are nine tools
and no comb (`DESK_TOOLS`, `desk/tools.ts`). 15b found that only a hand-written,
conserving carry actually moves liquid under a tool, and 9n (#206) and 15d (#210) have
built that carry for the ferrofluid and the oil. A Comb is N parallel carries a stroke,
on the dye, the oil bodies and the ferrofluid alike, with the tine count and spacing on
Tool Amount; a second pass at right angles makes the chevron. On the phone each finger
is a rake, and OSC gets `/comb`. *Measure:* a lab check in the manner of
`npm run ferrohands` (N parallel bands moved a stroke, mass exact), and
`npm run detail`'s hard-edge share after a two-way comb against the Marbling column.
