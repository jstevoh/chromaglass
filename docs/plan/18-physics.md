# 18. The physics under the look: where the plate imitates a result instead of simulating it

This section is in 3 files, cut between items: `18-physics.md`, `18-physics-2.md`, `18-physics-3.md`.

A second pass, on 2026-10-30, read the code again after 18a–18m had shipped and ranked what still imitates in §38 (`38-realism-audit.md`); it lists only what is not open here, and names the item here that each finding sharpens.

Asked 2026-09-28. The owner's standing rule is to build from the chemistry and physics
of the liquids, not from a picture of their result, and to name any shortcut kept for
speed. This section is the audit that rule asked for: every place found in the solver
(`src/gpu/wgsl/fluid.ts`), the plate's optics (`src/gpu/wgsl/plate.ts`) and the tools,
drops, bubbles and bottles (`LiquidVisualizer.tsx`, `src/lib/`) where the code paints
how a liquid looks instead of simulating what makes it look that way. Each item says
where the shortcut is, what the real phenomenon is, what simulating it would take, and
what it would cost at the 768² rung. The costs are estimates from the per-stage table in
`docs/webgpu-plan.md` (Classic, two layers, 768², 6.58 ms a step on the M4) and the
plate pass's 2.0 ms, not measurements. Every item is read from the code; nothing here
has been built or measured yet.

The owner asked for all of these in the plan and picked 18a, the thin-gap flow, to
build first (2026-09-28); it starts in its own thread.

Three threads already own a piece of this, and their items are ranked here rather than
written twice: Classic's fingering push (the "grates" thread; its PR adds the plan item
for real Saffman–Taylor fingering), the ferrofluid's pull and the dye between the domes
(9f), and Blow (15c, with 15b and 15g).

## The one finding under most of the rest

**The plate has no velocity that obeys physics and remembers.** `decayVel` multiplies
the velocity by `damping` (a per-step factor with no dt in it) and then clamps every
cell to `MAX_SPEED` 0.002 (`src/gpu/fluid.ts`, `src/gpu/wgsl/fluid.ts` `decayVel`).
`docs/evaluation-2026-09.md` measured 99.7% of dyed cells sitting at that cap. So what
carries the dye is the noise stirring added after the pressure solve (`forcesB`:
turbulence, spin, vibration, drip, smear, air) and the half-resolution lasting current
(`cur`), which was added beside the main field to get some memory back. The viscosity,
the velocity's own advection and the second projection (about 2.4 ms, a third of the
step) work on a field the clamp then throws away. That one decision is why a tool's push
lasts one step (15b), why every tool moves the colour by a hand-written carry (15g), why
a press or a pour pushes nothing that the projection does not delete (bubbles-plan H),
and why viscous fingering could not be shown when it was built (physics-plan "What is
not here": the closed plate balances every source with a uniform sink).

A plate of liquid between two glasses is a Hele-Shaw cell. Its depth-averaged flow obeys
ρ∂u/∂t = −∇p + f − (12μ/h²)u, with ∇·(hu) = −∂h/∂t plus any source. The drag time
ρh²/12μ is about 0.02 s for water in a 0.5 mm gap, about 2 s in a 5 mm one, and nothing
for glycerine. The plate's memory should come from the gap and the liquid's viscosity,
not from a clamp.

## Ranked

By what the show gains against what it costs, GPU time first, since the show must hold
its frame rate live. "Free" means no new passes or texture reads.

| # | Item | Gain | GPU cost | Needs |
|---|---|---|---|---|
| 18a | The plate is a Hele-Shaw cell | Large: tools move every liquid, thick liquids stop, fingering becomes possible | About −2 ms a step (a saving) | Retuning every look; the owner's feel call (15b) |
| 18b | The lamp shines through the dye | Large: gels colour the dye, overlaps darken, thin washes are pale | Free | A per-look choice of ground. **Shipped** (#256), behind Lamp Ground; eleven looks on it (#262, 18b-1) |
| 18c | A pour adds liquid | Large: a drop shoves the colour outward into rings | Free | Better with 18a's open rim |
| 18d | Each liquid has its real properties | Large: glycerine crawls, thin fingers into thick, alcohol punches holes | +0.5–0.7 ms, less CPU | 18a |
| 18e | Edges come from refraction | Moderate to large: one mechanism for every edge, and a focus ring to play | <0.1 ms | None. **Partly shipped** (#355); 18e-1 to 18e-4 open |
| 18f | Heat comes from the lamp | Moderate: dark regions warm and move; the lamp's own cells | Nearly free | **Shipped** (#352) |
| 18g | Colour leaves by flushing, not fading | Moderate: the plate turns over like a real one; drying | ~0.3 ms | **18g-1 shipped** (#362), **18g-6 shipped** (the rim holds the oil), **18g-7 shipped** (#641, the oil's relaxation stops at the rim); 18g-2..5, 18g-8 open |
| 18h | Dye diffuses physically; heat its own kappa | Moderate: holds sharp edges | About equal to today | **Partly shipped** (#357) |
| 18i | Bubbles and beads live by physics, not timers | Moderate: less "sticker" behaviour | CPU only | **Shipped** (#358, then 38b with #603); Bretherton lubrication, Saffman-Taylor lobes, Reynolds film drainage merge, bead speed lag; no timers left, the rim drains |
| 18j | Milky liquids scatter | Moderate for milk, paint and latex | Free to +0.4 ms | **Shipped** (#353) |
| 18k | Smaller ones | Small | Free to small | See each |
| 18l | A dye has more than one colour | Large: every pool a ramp from pale tint to deep core, mixtures that walk between their dyes, five dyes on the plate | Free | **Shipped** (#281); real dye spectra (18l-1) after |
| 18m | A drop slumps under its own weight | Large where the liquid is thin: a pool of ink sinks and runs out as a flat, sharp-edged pool, r ∝ t^⅛ | 10 dispatches on the default Thickness (a faces pass, four red-black sweeps, an apply), up to 3 × 26 at 1024² with Dye Weight 1 (18m-1b) | None. **Shipped** (#364); ~~18m-1~~ (#371), ~~18m-1a~~ (implicit step, grid-free Froude front; 18m-1b its cost), ~~18m-5~~, ~~18m-5a~~ and ~~18m-5b~~ shipped, 18m-2 to 18m-4 and 18m-5c after |

## 18a. The plate is a Hele-Shaw cell (replaces the speed clamp)
**Partly shipped**: Thin Gap is built and on in every look (#248), the Press draws the liquid back, and 18a-2 (forces that are forces) is done. What is open is below: the findings along the way, 18a-2's open findings, and the steps left for later PRs. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (Thin Gap, on in every look since #248): one velocity field with the gap's implicit drag in place of the clamp, a variable-coefficient projection with an open rim, the noise stirring kept as a declared stir dial. The item as first written (where, the shortcuts it removes, what it takes, cost, what is lost, subsumes, ships as) is in `docs/plan-shipped.md` §18a (moved 2026-10-29, 19m-2).

- **Found along the way, open:**
  - **Depth Drag does nothing on a thin gap** (found with 18a-every). It is the old
    plate's stand-in for the gap's mobility, and a thin gap has the real one (h³/12μ):
    on Classic domed, the rim already runs at 0.156 of the centre with the dial at 0
    (Mac, `npm run depth`). Hide or retire the dial while Thin Gap is on, on the
    desks, the phone and the remote, so a performer does not turn a dial that moves
    nothing.
  - **The oil's press on a thin gap has no app check** (found with 18a-every). On a
    thin gap the flow carries Oil Bodies' oil and its colour out and back; `bottles`
    measures only the old plate's move. Add an Oil & Water leg to `tools`' let-go
    check: the oil under the palm goes out and comes back with its colour.
  - **Thin Gap's cost on the Mac is still unread** (18a-11, Wave 2's 2.1). The owner
    picked every look before it was read. The governor steps the grid down if a
    Mac cannot keep up, so the risk is a coarser plate, not a stopped one; read it.
  - **The lab still steps the old plate.** Its step parameters (`BASE` in
    `scripts/lab-entry.ts`) have no `thinGap`, so every lab check and `look` render
    that does not ask for the thin gap measures the plate no look plays now. Decide,
    check by check, which measure the solver as shipped (move them to the thin gap,
    and rebaseline only what moved for a reason the check names) and which measure
    the old plate on purpose as a control.
  - **The ferrofluid's carry is not in these substeps.** Since #229 `phaseAdvect`
    carries the ferrofluid as a volume on the thin solve's face fluxes, in a fixed
    six substeps (PHASE_SUBSTEPS) where the Press at 1× asks up to 21 of 0.4 a
    cell (`npm run presslift`). Put it on `carryPlan`'s count, as the dye, the
    bodies and the mix are. `ferropress`'s press, now as hard as the h³ closing
    makes it, keeps the volume in six,
    so measure what the 0.45-a-cell clamp leaves behind instead: the pool's edge
    against where its volume puts it. `phaseRelax` still keeps Σc, not Σc·h
    (under 0.1% in that check).
  - **The app's let-go check read a pool still spreading**: fixed (each pool its own control on the calm plate, the ambient seeding off for its runs). Story in `docs/plan-shipped.md` §18a (moved 2026-10-29, 19m-2).
  - **On the Mac the thin Press barely clears the colour from under the palm.**
    The share of the colour within 0.05 of the palm went 76% → 69% held → 68%
    after the lift (its idle pool 78% → 76% → 72%; Thin Gap off 72% → 1%). The
    lab's press takes the middle's colour to ×0.171. Find what the app's Press
    lays on a thin gap that the lab's does not (radius, depth, the bowl's 3×,
    the stroke's per-frame rate), and measure it under the palm. Those shares
    were read with the ambient seeding laying colour far out, which lowers every
    share and the held one most; read them again with it off before chasing it.
  - **The substeps' ceiling.** 33 substeps of 0.4 cover 13 cells a step; the
    Press at 1× on 384² asks 8. A Press at 2× Amount on a 512² solver, or a
    machine-starved step (a longer step's spring), can ask more, and past it the
    flux clamp leaves the colour behind again. Read it on the Mac (`readCarry`).
  - **The press's rate is the hand's, not the film's.** Stefan's law has the palm's
    size (R⁴) and the liquid's viscosity in it; the shader keeps only the h³, so a
    thick liquid does not yet press slower than a thin one under the same hand.
  - **The colour runs a little ahead of its liquid on a slope of the gap**: the
    carries' face velocities are rebuilt from cells (18a-8), and in the bowl the
    colour left under the palm's middle is 0.75 of what the gap there holds.
  - **The lift is a spring, and liquid fills it.** A real glass lifted off a thin
    film is held by the film's suction (Stefan, h³) and air comes in from the edge
    as fingers (Saffman–Taylor, the unstable stroke). The plate has no air phase in
    the gap, so the liquid always fills, and the lift's spokes are still a drawn
    seed of where the glass opens first. Needs an air phase in the thin solve.
  - **The bowl's width is the tool's.** A bent glass's dent is as wide as its
    bending length under the load (the glass's stiffness against the film); the
    bowl takes the Press's radius as it was.
  - **The splash still lays flat discs on a thin gap** (Blow's puff now lays `breathDimple`
    without `blowDye`/`blowPhase` on thin gap, §15g-2 / §15b-blow, and old-plate `pressDye`
    moved onto GPU `dyePress`, §15d). A drop's splash still lays flat discs with pushes and
    dye multiplies (`18a-3`).
  - **The old solver's glass still springs on the look's clock**, about 14 s
    to half way on Classic. Since #248 a look runs it only with Thin Gap turned off;
    on a thin gap the glass lifts in the show's seconds (1.55 s to half way at the
    default Press Lift), so a look tuned on the old 14 s may feel bouncier: part of
    judging §30.
- **Left for later PRs, each its own thread (the shortcuts this one keeps, named):**
    - **Found, open:**
      - **Vibration does nothing on a thin gap.** On the thin gap (every look since
        #248) the old ripple moves a uniformly dyed plate by 0.0001 (lab, full
        Vibration): it is a per-step push at 3 Hz on a liquid whose drag takes it
        in a tenth of a second, about a thousandth of what it was tuned to on the
        old plate (a fiftieth of a wave). Tried as the glass ringing in a Chladni
        mode, a gap source beside the press (−∂h/∂t, kept reversible by bending back
        in the shape it rang in): the colour rippled 0.125 at full Vibration as the
        old tuning asked, but the colour's carry did not give it all back. After
        40 steps of ringing 0.027 stayed (21% of the peak), after 160 steps 0.049,
        and half the ring left a ninth as much (residual going as amplitude^1.6): the
        face fluxes' upwinding diffuses the ripple each half cycle, which leaves a
        standing grating at the mode's wave, the fault §0 took out. Waits for a
        carry that is not first order (18a-8), then ship the ringing glass.
      - **A uniform force drains across the open rim.** Glass Smear and Updraft move
        the whole liquid, and the rim (p = 0) lets it leave one side and come in the
        other, where a real dish holds its liquid and a uniform shear makes no mean
        flow at all. Before this they moved only the colour, which left the same way.
        With 18a-7 (the rim follows the dish).
      - **The forces' sizes are still the looks' numbers**, read at the default liquid,
        not newtons: the magnet's, the oil's tension and Rain Drip's weight belong in
        real units once 18d gives each liquid its density, viscosity and tension.
        And the magnet's and the oil's per-step caps (`MAGNET_CAP`, `OIL_CELLS`) are
        still speed caps on a force.
      - **A slid glass smears colour across the gap**, not only along: the top of the
        column goes at U and the bottom stays, so colour spreads along the slide
        (Taylor dispersion). The depth-mean flow carries the mean; 18h's dispersion
        along the flow would give the smear its smear.
      - **The cost**: one more full-grid copy a step when a body force runs, unread
        on the Mac (18a-11).
      - **Updraft blows downhill.** Its push is a fixed −y, which is the plate's
        downhill at the default Tilt Direction (where Rain Drip now falls), and it
        does not turn with Tilt Direction. Kept as it was (every look with it was
        tuned on it); whether an updraft should rise against Rain Drip is a look
        question for the owner on the Mac (judging §32).
  - **18a-3, tools as solids.** The Finger is one now (15b: Brinkman in the thin solve,
    its carries retired on a thin gap, `npm run fingerflow`). The rest: a hand's push is imposed along its direction (a
    penalised solid in the limit where the solid wins), not a disc moving at the hand's
    velocity (Brinkman), and the hand-written carries (`carryDye`, `carryMix`,
    `fingerCarry`, `pressDye`, `pressMix`, `blowDye`, `blowOil`, `blowCarry`) still run
    on top of the flow, so with Thin Gap on the colour is moved twice. Retire them one
    at a time against `finger`, `wind`, `pressoil`, `ferrohands`, `tools`.
  - **18a-4, the current into the field (shipped).** A thin gap takes the current's
    drive (Buoyancy's heat lift, Center Gravity's pull, the boil's lift; the rock was
    already hsBody's) at its own cells in `forcesB` (`currentDrive`, `boilLift` in
    wgsl/fluid/forces.ts), as the speed it drives at the rest gap, capped as before,
    and runs none of the current's four kernels (13 dispatches a step). It settles on
    what the current settled on, without the current's Damping lag (a lag of seconds
    on top of the drag's milliseconds) and without the M grid's 2×2 facets.
    `npm run thincurrent`. The old plate keeps its current as it was.
    - **18a-4b, open.** The `cur` textures and the four kernels now serve the old plate
      only: they could build with `oldPlateBuilds` (as 18a-8c did for dampGrid), and the
      M-grid textures be made only when the old plate runs. A plate that falls back from
      thin to old picks up the current where it stood when the thin gap took over.
    - **18f-visc, open (found 2026-11-28, Mac GPU).** `npm run heat` line 6 is red on main
      (da4dde79) and here alike: "thin-gap mobility rises with heat" reads 1.888 against a
      bar of 1.4–1.8 (cold 0.00829, warm 0.01566). Real water's μ(20 °C)/μ(50 °C) is
      1.0016/0.5465 = 1.83, so the bar's "~2%/K" may be the thing that is off, or the
      warm plate's speed carries more than the viscosity. Measure which before moving it.
  - **18a-5b, the presses laid per event.** A pad's or a remote's 'press' gesture
    (`performGesture`) and a Touch tool's move (`sim/tools.ts`) lay a dent per event, not
    per step, so how fast they close follows the event rate (a MIDI pad's or a phone's
    message rate). A held gesture could carry its seconds held. And the old plate's pile
    (`applySquish`, 45 presses' steps) still counts steps. (S; not reported.)
  - **18a-6, inertia for water.** The velocity's self-advection is dropped. The reduced
    Reynolds number Re·h/L is under 0.1 for oils and near 2 for water in the plate's
    6 mm middle, so water in a deep gap has more inertia than this keeps. Measure it on
    Water looks and bring back a cheap advection if it shows.
  - **18a-7, the rim follows the dish.** The open rim is the plate's inscribed circle;
    with Dish Spread (two dishes) or a round-dish vignette each dish has its own edge,
    and the solver does not know it. And the inscribed circle touches the square's four
    sides, where the box's wall, not the open rim, meets the liquid: a flow across the
    plate is stopped at those four points (a lab probe of a uniform push read the speed
    at the wall down to 0.54 of the rest and a sideways jet of 1.9 beside it), and the
    pressure that takes it out reaches the middle for two steps (`npm run thingap`
    prints that first step). The rim should sit a cell or two inside the square, or the
    cells outside it count as open too.
  - **18a-8c, the grid filter's kernels still compile at every opening: shipped 2026-11-27.**
    No opening had run `dampGridCurv`, `dampGridLimit` or `dampGrid` since 18a-8b (every
    look opens on a thin gap), yet every opening waited for them. They are now built with
    the old plate's own pipelines (`FluidFields.gridBuilds`, in `oldPlateBuilds`): waited for
    by a look that opens with Thin Gap off, otherwise built off the frame when Thin Gap is
    first turned off (`prepareOldPlate`, the plate staying thin until they are in). The stage
    (`FluidFields.dampGrids`) asks for all three before running any, so a kernel that failed
    to build cannot leave `dampGrid` adding a stale `scratchA` and the swap handing the plate
    that. Measured with the opening's own list (`WebGPUFluid.prepare` for `openingOf`): a thin
    opening waits for 46 fluid pipelines on main, 43 now; an old-plate opening 39, unchanged.
    Found on the way: `run` does not skip a kernel that is still compiling, as the 18a-8b
    note had it; `computePipeline` builds a missing one synchronously on the frame, and only
    a failed build returns null. The stale-scratch risk was the failed build's.
  - **18a-10, the in-plane viscosity.** The viscosity stage (0.91 ms) still runs with
    Thin Gap on. In a gap it is the Brinkman correction to the drag, of order h²/L²
    against it; measure whether any look shows it, and drop it for the time if not.
  - **18a-12, the thin gap's pressure was never cleared: shipped, as a warm start.** The clear is gone and the warm start is the choice, said in `thinProject`. Story in `docs/plan-shipped.md` §18a-12 (moved 2026-10-29, 19m-2). The open question (whether `hsCycles` from cold should converge on a grid that is not a power of two) is answered by 38r part 2 (#650): it did not, because the multigrid's levels stopped at the first odd level (130² had one coarse level, 65²), and the 2 mm gap's stiffer mobility contrast made the stale pressure read as a ring that came back 18% past where it began (`npm run thingap` at 130²). The levels now halve rounding up down to under four cells (130 → 65, 33, 17, 9, 5; even ladders unchanged), and the thin solve's coarsening takes an odd level's missing face as two faces in series.
  - **18a-13, tilt sloshes the liquid: shipped** (the owner, 2026-10-20: tip it one way
    and then the other and the colour should slop and mix). A shallow-water dish on the
    CPU (`lib/slosh.ts`) fed by the owner's tilt alone, its flow added to the thin solve's
    velocity after the solve, behind a new **Slosh** dial at 0 (the plate as it was, bit
    for bit; `npm run slosh`). How it was found and measured is in
    [`docs/plan-shipped.md`](docs/plan-shipped.md) §18a-13; the owner's eyes on the pace
    are `docs/judging.md` §58. Shortcuts, each named in the code, and the items that
    replace them:
    - **18a-13b. The rim's boundary layer.** The rim is free-slip; a real dish's wall
      holds a thin layer still and sheds a vortex when the wave turns there. The
      drag too is the covered gap's (12ν/h², Poiseuille between two walls), where a
      layer with a free top drags at 3ν/h², four times weaker, and water's Stokes
      layer at slosh frequencies is thinner than the gap (about 0.25/s against the
      0.33/s used). It moves the pace the owner judges in §58, so replace it before
      tuning `SLOSH_LEAN` against it.
    - **18a-13c. Drawing the depth.** The dye does not feel the depth (the dish moves
      it, it does not thin where the liquid is shallow), so a wave never shows as a
      brighter crest or a lamp-lit slope. The dish now writes the depth of both layers
      for the plate (`WebGPUSlosh.depth`, the solver's `sloshDepth`): red the depth
      over rest, green the oil's share. What draws it: Beer–Lambert through the
      depth (a crest holds more dye) and the lamp's light bent by the surface's
      slope and focused by its curvature (a shadowgraph, brightness against
      −D∇²depth). The display pass is at WebGPU's sixteen textures, so the depth
      rides in a spare channel (the derive pass's alpha is free) rather than a new
      binding; touches the plate shader, so `pops`, `straw`, `ferrolook`, `mixer`,
      `grainedge`, `lampzero` and a `look` render.
    - **18a-13f. The tilt pad: one joystick for Gravity and Tilt Direction** (S to M,
      built once, never landed). Tilting the plate takes two dials today (18a-13m gave it
      two knobs, 18a-13n a full swing); a pad you push the way you want the liquid to run
      is one hand on the desk, the phone and the remote. #422 (branch
      `claude/tilt-slosh-vr6dnp`, closed unmerged 2026-11-07; found by the closed-PR sweep
      of 2026-11-29) built it: `src/components/ui/TiltPad.tsx` and `src/lib/tiltPad.ts`
      (the pad's x and y to Gravity and Tilt Direction and back), a desk panel, the
      phone's stage and the remote, and `npm run tiltpad` (480 lines). Its base is
      2026-10-24, before the desk's layout and the phone's rows were rebuilt, so the
      re-carry takes `tiltPad.ts` and its check as they are and puts the pad in today's
      Gig deck and phone layout (`npm run phone`, `npm run desk`, `npm run panelkinds`).
    - **18a-13e. Hold Gravity's moves out of the slosh.** The dial is hand-only, but the
      tilt it follows is Gravity × Tilt Direction as the plate sees them, so a look
      (Lava Lamp has Gravity 1), Evolve or a patch on Gravity slops the liquid too. If
      the owner wants only the hand's own tilt, keep the hand's value apart from the
      applied one and feed `sloshAccel` that. Also the phone's tilt reaches the dish in
      screen axes while Gravity's direction is turned by the turntable's angle, so with
      the plate turned a tipped phone slops at that angle; Plate Rock's `ext.x * 1.1`
      does the same. Turn both into the fluid frame together.
      - 2026-12-18, #1726: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #1772: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #1792: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #1822: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #1937: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #2006: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #2097: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #2332: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
      - 2026-12-18, #2035: the second half (turning phone tilt and Plate Rock into the fluid frame) shipped as `18a-13e-2`. The first half (keeping the hand's Gravity apart from a look's, Evolve's, or a patch's Gravity before feeding `sloshAccel`) was left untouched and still waits on the owner.
    - **18a-13g. Lenses that move and pull back.** The dish reads where the oil is
      from the plate every frame and holds each lens at its capillary thickness: a
      lens has no inner wave and one stretched thinner does not dewet into droplets.
      Carrying h₁ in the dish (its own mass equation, the plate's oil following it)
      and a disjoining pressure would let the dish move the lens's outline itself.
    - **18a-13h. One press, not two. Shipped 2026-12-16 (#1639; films owed on MBP).** A kick's glass presses the thin gap
      (`pressKick`, lib/squish.ts) and the dish (its head) at once, so near the glass
      the liquid is pushed out twice. Measured 2026-12-15 (53-2e, `npm run onepress`): the
      gap's push alone is Stefan's squeeze film to 0.2% (continuity: the volume the gap loses
      inside R leaves through R's edge, h deep); with the dish handed the kick, 1.28-1.47 times
      it while the glass closes, and the dish's flow lags the glass and rings on after it is
      up, which a lid on a film never does. So the one press to keep is the gap's: the dish
      stops taking the glass as a head where the gap's squeeze carries it (53-1b, #1639:
      `layKick` and `stepPlateSlosh` drop `radii.length > 1` whole-glass kicks; `npm run onepress`
      4/4 with no `--owed`, worst `0.998` on down stroke and `0.1%` over cycle). Moves what `npm run squeeze`
      measures, so it wanted the owner's eyes on Beat Squeeze first (27f-3; judging skipped 2026-11-29, 54h-2).
    - **18a-13h-3. The dish stops taking the sheet's dent too** (the fix 18a-13h-2 measured): `layKick`
      and `stepPlateSlosh`/`sloshStep` drop the one-radius kick on a thin gap as #1639 dropped the
      whole glass, so on Classic's thin gap the dish takes no kicks; lib/slosh.ts shortcut (h) and
      src/sim/README.md say so; take `dent,ring` out of `--owed` (never edit a line or a bar). The
      dish's kernel and its ring on a deep tray stay (`npm run sloshgpu` drives the kernel with its
      own frames, not through `layKick`; `scripts/classichand.mjs` stubs `dishKicks: []`). Moves what
      `npm run squeeze` reads on the rhythm sheet, so films on the MacBook Pro as #1639's are owed.
    - **18a-13i. A look that tips its dish waits for the dish's kernels in its opening:
      shipped** (2026-10-29; found by the first deploy run on the owner's Mac, `npm run
      startup`). `gpu/opening.ts` has a `slosh` flag read by `WebGPUSlosh.prepare` and
      `addSlosh`. Story in `docs/plan-shipped.md` §18a-13i.
    - **18a-13k. The remote's tilt may pour uphill.** `RemoteControl.tsx` sends
      `y = (beta − 40)/30`, so the top edge raised reads as +y, and +y in the plate is the
      top of the screen (`downhill`, Tilt Direction 0): the liquid would run toward the edge
      that went up. The in-app Tilt (`tiltReading`) has it the right way, and `npm run
      tippad` ties the pad to that one. Not yet seen on a phone; check by hand with the
      remote on a tipped plate before changing the sign, and fold it into 18a-13e's turn
      into the dish's frame. (The Tilt knobs, 18a-13m, already turn theirs into the dish:
      `stepHandTilt`'s `angle`, the place to turn the phone's too once its sign is checked.)
    - **18a-13o-2**: No check yet snaps a steep tilt back to level mid-wave (`sloshAccelFast`'s envelope; Antigravity's scratch run read Courant 0.61 with it and 1.13 without), or follows `tipPlate → sloshAccel` past the phone's `√2` into the dish's step. Both want a line in `scripts/slosh.mjs` beside the resonance loop.
  - **18a-14, a light press looked pixelated: shipped** (2026-11-22; the owner: "when I use
    the press tool on a small size, the pressed area becomes pixelated", with Press Amount
    low on its slider). The thin-gap press laid its bowl, a clamped plate's deflection
    −3·amount·(1 − d²/R²)², on the 192² CPU grid at a rounded centre and radius, and the
    bilinear upsample carried it to the 384²/512² solver as flat facets with creases. The
    film's closing (Stefan's law in `squeezeUpdate`) changes rate at each crease, so the
    liquid driven out of the gap left in a polygon. At a full Amount the middle reaches the
    gap's floor and hides it; at a low one every crease shows. The press is now one GPU
    record (`PlateSolver.pressBowl`, falloff `plate`) with an unrounded centre and radius,
    evaluated at every solver cell inside the same upsample pass (`upsampleDeltaPress`),
    so the step folds once and the Reynolds source sees a smooth dh/dt. Desk and phone
    share `applySquish`. `npm run pressfacets` (gpu=high, 512²): crease score of the
    bowl's curvature 0.70–0.73 on main, 0.01–0.05 now; at gpu=mid (an even 2×, where the
    relaxation rounds most of it) 0.04–0.10 against 0.01–0.05. Open: 18a-15.
  - **18a-15, the rest of the thin gap's laying at solver cells: shipped** (2026-11-28). The
    bass's hand (`BassPress`) and the lift's spokes (`layLift`) laid the gap on the 192²
    grid, and the sheet's channel (the rhythm sheet's change, and since 38w-28 a kick's
    clock glass pressed whole) came up by the bilinear. The bass's bowl is now the solver's
    (`BowlLay`, pressBowl's records); the spokes are a record of their own (`liftSpokes`,
    `spokeLift` in wgsl/splat.ts: squish.ts's `liftShare`, a function of a point, in WGSL,
    every edge of a spoke eased so the glass has no crease); the sheet's channel comes up by
    Catmull–Rom (`upsampleCubic`). Two seams in the lift's spokes went too (`onSpoke`: each
    spoke's props changed at its crest, and an odd count's wobble jumped at the −x axis; a
    drop's splash keeps its old spokes). A kick's hold and release on a thin gap were in
    this PR too, until 38w-28 moved that kick to GlassPress, which the cubic now carries.
    `npm run gridlay` (lab, 512² over 192²): the share of curvature between the CPU's
    samples, 0 for facets and 1 for smooth glass, main → now: bass down 0.13 → 1.00,
    deeper 0.37 → 1.00, let go 0.23 → 0.99, lift 0.00 → 1.14, sheet 0.00 → 0.73, clock
    glass 0.00 → 0.99; each no more curvature than main's or, for the lift, its formula at
    every solver cell (0.00% rms); the same volume (within 3%) and pattern (0.98 to 1.00 at
    the 192² scale). `npm run lift`'s centre-against-rim line now reads the mean over 16
    presses (one press's spokes are a small sample). Then 18a-15b.
  - **18a-15b, the sheet solved at the solver's grid.** The rhythm sheet still solves at
    192² and is only interpolated smoothly; its dent's edge is the 192² solve's. Solve it on
    the GPU at N (it is a plate equation, the same stencil the thin gap's pressure uses) if
    a dent's rim is ever seen to be coarse. (S–M; not reported.)
  - **18a-16, the draught slid the dish out over its rim: shipped** (2026-11-26; reported as
    Solar Flare, filmed to Hymn to the Dawn, fading to an empty dish by 2:40). On the owner's
    Mac with no music every build since 11-21 drained Solar Flare to 5–7% of its dye in 150 s;
    PLAN 38v-1 took away the treble's white sparks, which had been pouring 1200–3900 of dye a
    ten seconds back in and hid it (Hymn: 0.26–0.35 held before 38v-1, 0.01 after). On a thin
    gap dye leaves only over the open rim, and Air's uniform −y shear went straight into the
    gap's solve (p = 0 past the rim), a through-flow. A closed dish answers a uniform stress
    with its own pressure; what a draught moves is its curl. hsBody lays the gusts as ∇⊥χ, χ a
    noise held to zero over the dish's outer tenth (`AIR_GUST`). `npm run draught` (lab, 128²,
    Air 0.35, 600 steps): dye kept 0% → 100%, the gusts' rms 1.73e-2 → 1.69e-2, mean flow
    6.9e-2 → 5e-8. Then 18a-17.
  - **18a-17, the colour's weight poured out over the open rim: shipped** (2026-11-27). Rain
    Drip on a standing plate and Plate Rock's colour weight with no oil (hsBody,
    `S.up * A.a.x * w`, `A.b.xy * w`) laid a body force into the open-rim solve, and the
    dish's heavy colour left over the downhill rim: Rain Drip 0.5 kept 1.8% of its dye in
    600 lab steps, Plate Rock tipped at sinθ 0.27 kept 0.5%. A clock glass's colour falls
    and pools against its wall. With no oil both are now one in-plane weight laid as the
    closed dish's circulation, as the oil's lift is (hsLiftSource, hsLiftRelax on the
    colour alone; `A.b.w` 2). `npm run draught` 5–8: Rain Drip keeps 99.8% and its colour's
    middle falls 0.14 of the plate; Plate Rock keeps 100% and moves 0.18 downhill; the
    control (the weight laid straight again) keeps 1.8% and 0.5%. Open: 18a-21.
  - **18a-18, pour off screen and watch it flow in: shipped** (2026-11-27; the owner: "pour
    things off screen and have them flow into the visible canvas"). The dish always ran past
    the picture (the wall's long side is the plate over 1.5, so on 16:9 the open rim is a sixth
    of the plate past the sides and nearly a third past the top and bottom), but no hand could
    reach it. lib/pointerPlate.ts (fluidPointAt moved out of the visualizer, unchanged off the
    band) carries the bottle's tools (Dropper, Pour, Spray, Splatter, Streak) in the outer 16%
    of each half of the screen out to 0.05 of the plate past the edge (1 cm of the dish), held
    inside 0.46 of the rim; the mouse, a finger on the phone's stage and the remote pad's drops
    all reach. What brings it in is the pour's own volume (18c-1). `npm run edgepour`: the
    mapping (identity off the band to the bit, each edge 0.0500 past, no pixel moving it over
    0.0027 of the plate) and the lab (128², a Pour held 5 s at the 16:9 wall's right and top
    edge: 0% in view after a step, 18.1% and 18.9% in view at 5 s; the same colour with no
    volume 0.00%). Open: 18a-19, 18a-20.
  - **18a-21, the rest through the open rim.** (a) Rain Drip on a standing plate with oil
    still lays its colour's whole weight directly (κ is the lift over the tilt's weight;
    a standing plate's oil is 27f-6), so a standing oil look's colour can still leave over
    the bottom rim. (b) 18a-16's gust noise χ is a new noise, not the Hodge projection of a
    draught's stress onto closed flows through the same Ψ solve. (c) 15e-12, a heavy
    bottle's weight (`liquidDrive`), the same fix. (d) Past LIFT_MOST (256) Ψ's grid is
    coarser than the solver's, so on a 384 or 512 plate Rain Drip's finest fingers are
    laid at 256 (27f-7's shortcut, now on every Rain Drip look). (e) The opening waits for
    the lift kernels only for a rocked oil look (Opening.oilLift), so a Rain Drip or rocked
    look's first seconds, until hsLiftSource and hsLiftRelax are built, still lay the weight
    into the open rim; widen the wait if `npm run startup` has the slack. A Blow's breath is local
    and stays open: its liquid comes back.
  - **18a-22, Keep full: a dish left running is topped up with the dropper: shipped** (the
    owner, 2026-11-27: "We also need an automatically apply liquid option if I decide to leave
    the player running. I left it going and the plate just emptied eventually"). Why it
    emptied: the Mac app that evening was 1.3.1751 (9:18 AM PST 11-26), before 18a-16 (#968,
    Lava Pop's Air 0.02 was the draught's uniform shear sliding the dish out over the open
    rim) and 18a-17 (#979); and every look's Evaporation still takes dye a step, a night's
    worth of it most of the dish (18g-3 is the real fix: solvent leaves, the dye stays).
    Nothing poured any back with Evolve off. Keep Full (`keepFull`, a room switch beside
    Random Evolve on both desk rows, the settings sheet, the phone and the phone remote) is
    the hand on the dropper and nothing else: below 80% of the look's own amount it lets a
    real drop of the look's own bottle, in the look's colours, fall where the dish is
    palest (the hand's own Drop, with its volume on the thin gap), until 95%, at a pace set
    by how empty the dish was when it began (a drop every 3.5 s just under the line to 0.4 s
    on an emptied dish) and held until full: following the dish as it filled stalled an
    emptied Lava Pop at 0.43 of 0.80 on the Mac, its small slow drops near the top only
    matching what it loses on its own (18a-23). sim/keepFull.ts; the hue journey moved to
    sim/hueJourney.ts beside it to keep the visualizer's size. `npm run keepfull` (node: the
    sums, the wiring, every surface), `npm run keepfullapp` (the Mac: Lava Pop's leak, an
    emptied dish refilled and the hand stopping).
  - **18a-23, Lava Pop's dye leaks out with nothing driving it: shipped** (2026-11-27; the
    owner: "I left it going and the plate just emptied eventually"). Measured on the owner's
    Mac on main (a scratch run of the app, the dish's own measure inside the rim, every 15 s):
    4–5% of the dish's dye every 120 s, about half in half an hour, the same with Evaporation,
    Air and Plate Rock each at 0 and all three at 0 (0.823 → 0.778). In the lab (Lava Pop's own step from the app's deriveStep, the app's own
    lay of its oil cells and water, 128²) the press, centre gravity, vibration and buoyancy
    each changed nothing; the oil did (0.36% gone in 400 steps with Oil Tension on, 0.02%
    off). Liquid crossing the rim was not it: a trial pool past the rim that counted and gave
    back every colour the step's carry moved over it took in 0.11 while the dish lost 121 in
    600 steps. It was Oil Bodies' bodyPartition (each liquid's colour evened out across the
    oil's edge, and colour astray drifting back to its own liquid down the oil's blur), which
    read the cells past the rim as neighbours: they hold no oil and no colour, decayDye clears
    them every step, and the water's colour at the rim levelled and drifted into them. Its
    faces now stop at the rim, as dyeDisperse's and the oil's relaxation (18g-7) already did.
    `npm run rimdye`: kept 98.851% → 99.967% in 600 steps (lost 121.0 → 3.4), Oil Bodies off
    3.0; over 2400 lab steps 89.78% → 99.62%. Open: 18a-24.
  - **18a-24, the rest of a still dish's loss, and the rim's exchange.** (a) With Oil Bodies
    off, Lava Pop's lay still loses 0.03% in 600 lab steps (3 of 10534), not yet traced. A
    candidate: gridFilter's three `pastRim` and slump's rim test count the radius only, so the
    grid's own edge cells at the four compass points (inside r 0.5, cleared by decayDye as
    `pastOpenRim` counts them) are still dish to those passes. (b)
    The oil's surface tension drives a slow back and forth of liquid over the open rim (0.50
    out against 0.54 in round the ring, lab units), whose colour is cleared going out and comes
    back clear; it carries little now (the trial pool above), but a free meniscus would resist
    it (the gap closing outward raises its suction), and the liquid round the cover glass is
    the dish's own, so what comes back should carry what went out. A pool past the rim that
    keeps it (tried here: a mixed ring of the meniscus's volume, π h / 4R of the dish) is the
    model if it ever matters; Oil Bodies' own share past the rim (oilDye, never cleared there)
    would have to be cleared with it, or bodyUnspread raises the dye to it.
    (c) With oil at the rim Oil Bodies costs the closed dish more than the plate loses without
    it: in a mist of oil laid through Lava Pop's water (19ak-63), 3.10 against 2.90 in 600 steps
    at 0.4%, 3.88 at 0.8% (the old step's own rim haze; `rimdye` line 4 red there), 11.85 at 3%. Some path besides the faces 18a-23 closed carries the
    colour out where the oil touches the rim; find it before a stirred dish runs for an hour.
## 18b. The lamp shines through the dye (replaces paint over black)
**Partly shipped**: Lamp Ground is built (#256) and the looks that go on the lamp are chosen by rule (18b-1, #262); its byte-for-byte line at 0 runs on the CPU rasteriser since 2026-10-11 (`npm run lampzero`, 19z). What is open is below, from 18b-8 on. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

- **18b-8. The dishes too deep for the lamp.** Eighteen looks are dishes by their own
  description but fail the rule with the dye they were given for black: on the lamp the
  dish goes black (ink over 30%) and the colour goes with it: Classic, Deep Ocean, Acid
  Trip, Bass Drop, Boiling Point, Fractal Dream, Velvet Underground, Neon Coral Reef, Oil
  Wheel, Macro Bead, Cell Bloom, Glycerine Drift, Oil & Water, Magnet Garden, Ferro Paint;
  Jellyfish Bloom and Lacing Run keep under a tenth of their lit colour; Agate keeps 46%
  of it. Several say outright that
  they are lit from beneath (Deep Ocean, Jellyfish Bloom, Velvet Underground, Oil Wheel,
  Magnet Garden), so on a real projector they would be on the lamp. Each wants its dye
  thinned for the lamp (Dye Budget, or the dish's own amounts), judged by the same rule,
  rather than the black ground keeping it: a look stays dark on a projector only by being
  deep dye (18b-2). One look at a time, `lamp-gallery` before and after.

- **18f-5** (S, Claude, open): an even film of alcohol breaks an even film of oil into stripes one cell wide. On the thin gap
  (`thinGap` 1), Soap Bursts 0, Alcohol Bursts 1, an even 0.05 of alcohol over an even 0.5 of oil
  turns into a checkerboard of 0.9 and 0.09 within half a second, with 3.05 piled at the rim. Alcohol
  leaves at the dish's edge and the pull starts there. A pattern at the size of the grid's own cells is
  the solver's, not the liquid's. Seen in the lab at 64 and 128 cells, not yet looked for in the app.
A trap for the next lab check: laying a field over the whole square loses 21.5% on the first step,
because the dish is round. A check that counts a total steps once first.
