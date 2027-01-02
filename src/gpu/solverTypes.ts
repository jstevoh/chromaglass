import type { SloshDrive } from '../lib/slosh';
import type { LiquidBehaviour } from '../types';
/**
 * What a solver is told, and what the plate needs of one
 * (docs/webgpu-plan.md, P7).
 *
 * Both of these were declared in `lib/gpuFluid.ts`, the WebGL solver, because
 * that is where they were first needed — `PlateSolver` is the narrow face the
 * frame loop sees, and it existed so that two solvers could both be one.
 * There is one now, so they live beside it.
 */

/** Everything a step needs, already derived from settings by the caller. */
export interface GpuStepParams {
  dt: number;
  /**
   * How completely a bubble empties the dye under it (H6 · A).
   *
   * 1 is the physical answer — a bubble is a hole, and a hole holds no
   * liquid. Lower keeps some of the old look, where a bubble shaded what was
   * behind it rather than removing it, for presets built around that. 0
   * skips the stage altogether.
   */
  bubbleClear?: number;
  visc: number;         // Hele-Shaw viscosity (thick 1.5 / thin 0.5)
  nu: number;           // kinematic viscosity for momentum diffusion
  diff: number;         // dye / heat diffusivity
  /** Lab control for dispersion.mjs; 0 in the app (PLAN 18h / 18h-2). */
  kappaT?: number;
  /** Lab control for oilmarble.mjs: the oil dye's inside rate a pass, in place of its real diffusion (bodyInside); left out in the app (PLAN 12-tv-loops-5t). */
  bodyInside?: number;
  buoyancy: number;
  gravity: number;      // centre-gravity strength (already × 0.05)
  tiltX: number;        // plate tilt, applied as a uniform acceleration
  tiltY: number;
  cometX: number;
  cometY: number;
  advection: number;
  /** Interface sharpening, 0 = off. Counteracts the solver's own numerical diffusion. */
  sharpness: number;
  damping: number;
  heatDecay: number;
  turbScale: number;
  turbDetail: number;
  /** Hold Apart, 0 to 1 (PLAN 18d-6): 0 is real, two dyes in one water with no tension between them; past it the Korteweg stress of an edge of composition, an oil's tension across a unit step of dye at 1 (`holdApartPull`). */
  holdApart: number;
  /** The dome the two glasses leave at rest: <0 touches in the middle, >0 at the rim. */
  /*
    The second phase and the magnet under the glass (H7).

    The two liquids are kept apart by Cahn–Hilliard (see the phase stage in
    fluid.ts), which conserves and rounds; `phaseSharp` is its mobility, how
    fast a blurred edge separates again. `phaseTension` no longer reaches the
    GPU: Cahn–Hilliard carries its own surface tension, and the pairwise
    sharpening that took it set drops into blocky squares.
  */
  phaseSharp: number;
  phaseTension: number;
  /** Where the hand is holding it, in plate coordinates, 0..1. */
  magnetX: number;
  magnetY: number;
  /** How far below the glass. The control that matters most: it sets the falloff. */
  magnetHeight: number;
  magnetStrength: number;
  /**
    The magnet's radius in plate widths (wgsl/magnetDisc.ts): Magnet Size's,
    MAGNET_RADIUS at the tool's own size and when not given. It is a cylinder
    held with its face where the height says; a bigger one keeps the face
    there.
  */
  magnetRadius?: number;
  /**
    1 on a sparse dark look laid with a composition, where `decayDye` clears
    the thin mist between its bodies first (the surface-to-volume term); 0, and
    the same uniform decay as ever, on every other look. See `sparseDark` in
    lib/dyeTarget.ts.
  */
  surfaceClear?: number;
  /**
    The other fingers holding a magnet on a touch screen, up to three, in
    plate coordinates; each defaults to this magnet's height and strength when
    not given its own.
  */
  extraMagnets?: readonly { x: number; y: number; height?: number; strength?: number }[];
  /**
    Seconds of real time this step stands for, as the magnet counts it. The
    flow moves by `dt × advection`, which a slow look keeps tiny on purpose;
    a magnet pulls in real time however slow the look is, or a hand dragging
    it leaves the ferrofluid behind.
  */
  magnetSeconds: number;
  /*
    The liquids' own physics and chemistry (docs/physics-plan.md). All 0..1,
    all off by default, so every look that does not ask for them runs the
    solver it always did.
  */
  /** Vorticity confinement: small eddies spun back up (a look option). */
  vorticity?: number;
  /** Surface tension between oil and water (Cahn–Hilliard + capillary force). */
  oilTension?: number;
  /** Oil Bodies: the oil and the water each keep their own colour (see bodyPartition). */
  /** Oil Weight, −1..1: the oil's density against the water cold (constants.ts OIL_RHO; left out, −0.05, the mineral oil's lightness). PLAN 27f-9c. */
  oilWeight?: number;
  /** Oil Thickness, 0..1 on the Thickness scale: the oil's own viscosity (constants.ts oilNuOf; left out, the 50 mm²/s mineral oil). PLAN 38w-31. */
  oilThickness?: number;
  /** Shear Thinning, 0..1: the clear liquid thins as it is sheared, by Carreau's law with index 1 − 0.9 × this (lib/rheology.ts; left out or 0, a Newtonian liquid, the plate as it was). PLAN 53-17. */
  shearThinning?: number;
  /** Shear Thickening, 0..1: Wyart–Cates discontinuous shear thickening (Oobleck jamming) in hsPrep; 0 off (PLAN 34a-15). */
  shearThickening?: number;
  /** Odd Viscosity, −1..1: parity-breaking chiral odd/Hall viscosity in hsPrep + divergence-free Darcy–Hall flux in hsGradient; 0 off (PLAN 34a-15). */
  oddViscosity?: number;
  /** Oil Partition, 0..1: hydrophobic oil/water dye barrier + conservative TVD marbling sharpening; 0 off (PLAN 34a-17). */
  oilPartition?: number;
  /** Stick-Slip, 0..1: Coulomb/Stribeck static-vs-kinetic glass adhesion on cover & hand motion; 0 off (PLAN 34a-17). */
  stickSlip?: number;
  /** Active Nematic, 0..1: lazy 2D Beris–Edwards Q-tensor active nematics pass docked to oil menisci; 0 off (PLAN 34a-18). */
  activeNematic?: number;
  /** Physics Lens 2 shows: carry the elastic liquid's stress beside the plate and let it push (PLAN 34a-22-polymer). Absent on every other look. */
  polymer?: boolean;
  /** Physics Lens 6 shows: the shaken dish holds silicone oil with drops walking on it (PLAN 34a-22-pilotwave, gpu/walkers.ts). Absent on every other look. */
  walkers?: boolean;
  /** Physics Lens 9 shows: how hard the sounder pushes, atmospheres (lib/sono.ts sonoDrive, PLAN 34a-22-sonoluminescence). Absent on every other look. */
  sono?: number;
  /** The nematic lens is on: the liquid crystal is there to be seen with Active Nematic at 0, still but for what moves it (PLAN 34a-22-nematics). */
  nematicSeen?: boolean;
  oilBodies?: number;
  /** Film Hold: the water film between two drops of oil pushes back as it thins, so drops crowd without merging (FILM_WGSL). */
  filmHold?: number;
  /** Film Stick, 0..1: how strongly the two faces of a water film between oil cells attract, as the contact angle they would meet at, 0 to 90 degrees (PLAN 47z-6, wgsl/fluid/filmStick.ts). Needs Film Hold; 0, the default, adds nothing. */
  filmStick?: number;
  /** Film Popping, 0..1: how much of the soap holding the water films is gone, so they drain up to a thousand times faster and end when a hole opens by chance (PLAN 47z-7, wgsl/fluid/filmPop.ts). Needs Film Hold; 0, the default, leaves the clock as it was. */
  filmPop?: number;
  /** Foam Coarsening, 0..1: gas passes through a foam's films from the cells at higher pressure to those at lower, so small cells empty and the foam grows coarse (PLAN 53-21, wgsl/fluid/foamGas.ts). 0, the default, runs nothing. */
  foamCoarsen?: number;
  /** Meniscus: a drop's edge drawn as the half-round wall it is in the gap, half the gap wide, 0 the field's outline (PLAN 47b-7, wgsl/fluid/meniscus.ts). */
  meniscus?: number;
  /** The ferrofluid's labyrinth under a strong field (Ohta–Kawasaki). */
  ferroLabyrinth?: number;
  /** How fine the maze is: 0 keeps MAZE_PERIOD, 1 is a third of it (the grid still sets a floor of twelve cells). */
  mazeDetail?: number;
  /** How hard the ferrofluid pushes the dye aside where it moves (0 leaves the dye where it was, under the black). */
  phaseDisplace?: number;
  /**
   * A clear film against the glass (PLAN §20b, wgsl/film.ts): 0 none, and the
   * film run not at all; up, a film that thick (a share of FILM_MAX of the gap)
   * laid over the plate, which tears into lace by its own physics. Moved while
   * a film is on, the film is raised or lowered everywhere by the difference.
   * The front plate only (FluidSimulation passes 0 behind): the display reads
   * the film from the front plate's packed view alone, so a film on the back
   * plate would be computed and never seen (PLAN 20b-5).
   */
  clearFilm?: number;
  /** The film fed as a spiral galaxy, 0 none (Film Arms, fluid/filmArms.ts), and the music's two strikes on it: a kick's front out along the arms, a clap's new stars. */
  clearFilmArms?: number;
  clearFilmPulse?: number;
  clearFilmStars?: number;
  /** The dish's dust under the clear film: 1 in a show; 0 a clean dish, for a check. */
  filmDust?: number;
  /** Marangoni flow: liquid pulled away from where soap lowers the tension. */
  surfactantFlow?: number;
  /** First-order surfactant loss dial (0..1, 0 = none; soapBreakdownRate in soap.ts). */
  soapBreakdown?: number;
  /** Alcohol Bursts (0..2, 1 the real mixture's pull; PLAN 42n-1, fluid/alcohol.ts): 0 lays no ethanol for it and runs nothing. */
  alcoholBurst?: number;
  /** Dye makes the liquid heavier and heat lighter: buoyancy in the plate. */
  solutalBuoyancy?: number;
  /** How far the plate stands up (0 flat on the projector, 1 upright). */
  plateUpright?: number;
  /**
   * Which way is downhill in the plate, as a unit vector: Tilt Direction on
   * the screen, wherever the dish has been turned to. (0, −1) by default.
   */
  gravityX?: number;
  gravityY?: number;
  /** How far downhill from the centre the plate is still in view, in plate widths: the lamp sits just beyond. */
  gravityReach?: number;
  /** Heat diffusing faster than dye (the double-diffusive case). */
  doubleDiffusion?: number;
  /** The Belousov–Zhabotinsky reaction's spirals. */
  bzReaction?: number;
  /** Liesegang rings: precipitate bands behind a diffusing front. */
  liesegang?: number;
  /** Water Glass: the silicate the dish's own water holds, a share of the Water Glass bottle's, for a metal salt poured in to grow a chemical garden from (PLAN 48t, lib/garden.ts). The front plate's only. */
  waterGlass?: number;
  plateCurve: number;
  /** Grooved Glass, 0..1: winding channels in the glass (wgsl/fluid/shared.ts grooved(), PLAN 59-9); 0 or left out, plain glass. */
  glassGrooves?: number;
  /** Hele-Shaw wall drag, keyed to how far the gap is from nominal (F). */
  depthDrag: number;
  /**
   * Pool Depth, mm (PLAN 47g, gpu/fluid/layer.ts): the resting depth of the
   * water layer a spreading drop or a pour's surfactant film pulls on. 0 (the
   * default) leaves the film to RM-D's fixed-depth spreading; over 0 the layer
   * thins behind the front, piles into a rim and levels back under gravity.
   */
  layerDepth?: number;
  /**
   * The plate as a Hele-Shaw cell (PLAN §18a, wgsl/thinGap.ts): over 0.5, the
   * flow between the glasses has the gap's drag and a variable-mobility
   * projection with an open rim, in place of the speed clamp. Off (0) is the
   * solver every look was made on.
   */
  thinGap?: number;
  /** The liquid's thickness for a thin gap, 0 (water) to 1 (glycerine), log in viscosity. */
  gapThickness?: number;
  /**
   * The liquid on the plate and the cover glass on it (PLAN 38r-5,
   * lib/cover.ts): Liquid in mL (a change is liquid added or wicked off at the
   * rim), Cover weight in grams, and a two-finger pinch's hand on the glass,
   * −1 lifting to 1 pressing. Absent, the plate holds today's 62.8 mL under a
   * 157 g glass, which is today's 2 mm.
   */
  liquidMl?: number;
  coverGrams?: number;
  coverHand?: number;
  /** Whole-number seed for the ground cover rim's white per-cell roughness (PLAN 38r-16). */
  airSeed?: number;
  /**
   * The ferrofluid's kinematic viscosity in a thin gap, m²/s. Not a setting:
   * the default is a real ferrofluid's (FERRO_NU in fluid.ts), and only the
   * lab sets it, to hold a check against a ferrofluid as thick as the clear
   * liquid round it.
   */
  ferroViscosity?: number;
  /** The ferrofluid's momentum carried with it (phaseMomentum), 1 on; 0 is the lab's control, the step without it. */
  phaseMomentum?: number;
  /** Every liquid's momentum carried along itself on a thin gap (thinMomentum, fluid/fields.ts; PLAN 56-1a), 1 on; 0 is the lab's control, the step before. */
  inertia?: number;
  /** The moving edge's compression (phaseCompress, PLAN 29c-1) as a share of the strength the step runs at, 1 on; 0 is the lab's control, the step without it. */
  phaseCompress?: number;
  /**
   * For the lab only: 0 carries the ferrofluid by area under Thin Gap too,
   * as before the Press on the ferrofluid (PLAN 15d), so `npm run
   * ferropress` can hold its checks against what was there. Unset is on.
   */
  phaseVolume?: number;
  /** How fast the plates spring back toward that dome, per step. */
  gapSpring: number;
  /** How much of a press's squeeze survives into the next step. */
  gapMemory: number;
  /** How hard the hand is on the glass: scales the press's push on the flow. */
  platePressure: number;
  vibIntensity: number;
  vibFrequency: number;
  drip: number;         // rainDrip (0 = off)
  smearX: number;       // per-step shear, precomputed on the CPU
  smearY: number;
  air: number;          // airVelocity (0 = off)
  /** Clear carrier drying time in seconds (0 = Off, never dries; PLAN RM-F). */
  dryTime?: number;
  /** Share of the colour a pour's surface film carries outward with it, 0..1; absent is 1, all of it (Pour Sweep). */
  pourSweep?: number;
  evapFactor: number;
  time: number;
  /** Master dimmer / lamp brightness (0 blackout to 1 full brightness), scaling lamp heat (PLAN 18f). */
  dimmer?: number;
  /** Lamp Heat dial (0..1, default 0): two-band lamp irradiance and two-phase boil model (PLAN §36e-2). */
  heat?: number;
  /** Soap Film (0..1, default 0): the frame's draining film runs while it is up (PLAN 32d, gpu/soapFilmPlate.ts). */
  soapFilm?: number;
  /** The film's drain rate, its seconds per show second (default 1; PLAN 32i's time dial). */
  soapFilmRate?: number;
  /** The frame's tilt from flat, degrees (default 90, hanging; PLAN 32h): gravity along the film is g sin of it. */
  soapFilmTilt?: number;
  /** Film Stretch, 0 (default: a film that cannot stretch) to 100: its elasticity, lib/soapLamp.ts soapElasticity (PLAN 53-20e). */
  soapFilmElastic?: number;
  /** Nanometres thinner the film is drawn (default 0, most SOAP_THIN_MOST; PLAN 59-50, gpu/soapFilmPlate.ts freshFilm). */
  soapFilmThin?: number;
  /** Glow (0 off, else the light's brightness, 1 a fully charged sea at the stage's strength): the water's dinoflagellates flash where the flow shears them (PLAN 48c, gpu/glow.ts). The front plate's only. */
  glow?: number;
  /** The shear rate that fires them, per second (default 30, 0.03 Pa in seawater). */
  glowShear?: number;
  /** The seconds a fired cell takes to recharge (default 8). */
  glowRecharge?: number;
  /** The tank's side view (PLAN 47n, gpu/tankPlate.ts): Tank (0 off, else its glow), Feed cm/s, Dye Weight % heavier than water, Nozzle 0..1 across, Drain 0..1, Glow Hue degrees. The front plate's only. */
  tank?: number;
  tankFeed?: number;
  tankWeight?: number;
  tankNozzle?: number;
  tankDrain?: number;
  tankHue?: number;
  /** The dish on a shaker (PLAN 48f, gpu/faraday.ts): Shaker, the drive's Hz (0 no shaker), Shake, its peak acceleration in g, Second Tone and Second Shake (48f-5), and Rock, the strobe's slip in Hz (48f-6). The front plate's only. */
  faradayHz?: number;
  faraday?: number;
  faradayHz2?: number;
  faraday2?: number;
  faradayRock?: number;
  /** Held fingers on the glass blocking the cooling fan's air over the dish (plate coordinates 0..1, PLAN §36e-2). */
  boilHolds?: readonly { x: number; y: number; radius?: number }[];
  /**
   * The lasting current (see `stepCurrent`). Everything here is per second in
   * solver velocity units, except `currentDamp` (per step) and `maxCurrent`.
   */
  currentDamp: number;      // how much of the current survives a step (the Damping control)
  currentBuoy: number;      // heat rising: × the temperature field
  rockX: number;            // the plate's rock, × (density − mean): heavy dye slides downhill
  rockY: number;
  /** Plate Rock past real (lib/plateRock.ts rockPast): × the rock's pull on the colour and the oil's lift on a thin gap; 1 is the real gap's. */
  rockGain?: number;
  /** The cover glass's slide over the film, m/s (lib/plateRock.ts): on a thin gap the liquid is dragged toward half of it, as by Glass Smear. */
  coverX?: number;
  coverY?: number;
  currentGrav: number;      // a concave dish, × (density − mean): heavy dye pools in the middle
  meanDensity: number;
  maxCurrent: number;       // a speed that moves the dye at most ~¾ of a cell a step
  /**
   * The spinning dish (PLAN.md §22, lib/turntable.ts, `spinSwirl` in
   * wgsl/fluid.ts). The solver works in a frame turning with the liquid's
   * bulk; these say how the dish and the liquid move against that frame.
   * All absent or zero and the swirl never runs: a plate nobody spins steps
   * exactly as it did.
   */
  spinDish?: number;        // the dish's speed in the liquid's frame, Ω − ω_l, rad/s
  spinLiquid?: number;      // the liquid bulk's own speed, ω_l, rad/s: the centrifuge
  spinTau?: number;         // the bulk's drag time h²/12ν at the rest gap, s: the frame's own lag
  spinNu?: number;          // the look's liquid, m²/s (lib/turntable.ts, carrierViscosity)
  spinDyeWeight?: number;   // the dye's density over the liquid's, less one (dyeDensityContrast)
  /**
   * Dye carried by particles (H1): how much of the picture they are, 0 = off.
   *
   * The grid keeps the body of colour and particles add the structure it
   * cannot hold, so this is a dial rather than a switch between two plates,
   * and at 0 the solver does not allocate them at all.
   */
  particles: number;
  /** Seconds a particle carries its colour before it is reborn somewhere with dye. */
  particleLife: number;
  /**
   * The share of the grid's checkerboard the dye loses a step (dampGrid).
   * Left out, the solver's own GRID_DAMP on the old plate and none on a thin
   * gap (PLAN 18a-8b); the app never sets it. For `npm run grating`, to step
   * the same pressed plate with the pass off, or on a thin gap with it on.
   */
  gridDamp?: number;
  /**
   * For lab checks only (PLAN 1.3 / S18): mutate simF uniforms directly after writeSim
   * before copying to GPU buffer, allowing tests to inject corrupted uniform values.
   */
  rawSim?: (simF: Float32Array) => void;
  clearChemistry?(): void;
  seedChemistry?(x: number, y: number, radius: number): void;
  addReagent?(x: number, y: number, radius: number, amount: number, pattern_val: number): void;
  stepChemistry?(iters: number, feed?: number, kill?: number, Du?: number, Dv?: number, bath?: number, drift?: number, clock?: number): void;
  depositChemistry?(chem: any, amount: number, colour: [number, number, number], threshold?: number, print?: number, bath?: number, wetOnly?: number): void;
  /** The print is no longer being drawn: the plate shows the dye itself again (`WebGPUFluid.endPrint`). */
  endPrint?(): void;
  chem?: any;
  /** The Gray–Scott field has been seeded or poured into since it was last cleared. */
  chemLive?: boolean;
  /** Turing Reagent has been poured since then: the reaction runs on it without Chemistry. */
  reagentLive?: boolean;
}


/**
 * What one solver hands the next when the grid moves (PLAN 9w): the liquids
 * that live only on the GPU, copied out before the old solver goes. Opaque
 * here; `gpu/fluid.ts` holds what is in it.
 */
export interface SolverCarry {
  /** The grid it was copied from. */
  readonly n: number;
  /** Let its copies go. */
  destroy(): void;
}

/**
 * Full GPU field snapshot for plate-level Undo (PLAN 49a): holds exact copies
 * of dye, velocity, gap and active chemistry/phase fields on the same device
 * so a drained or cleared plate returns byte-for-byte before the wipe.
 */
export interface SolverSnapshot {
  /** Release copied GPU textures and buffers held by this snapshot. */
  destroy(): void;
}

/**
 * What the plate needs of a solver, whichever API it runs on
 * (docs/webgpu-plan.md, P3).
 *
 * `GpuFluid` below and `gpu/fluid.ts`'s `WebGPUFluid` both satisfy this, so
 * `FluidSimulation` can hold either without knowing which. What is *not* here
 * is anything one of them cannot do: `packInto` renders into a framebuffer,
 * which is WebGL's alone, so the WebGL renderer narrows to its own class at
 * the one place it needs it.
 */
export interface PlateSolver {
  /** The physical grid it is solving on. */
  readonly N: number;
  /** The crossfade between the pigment's two phases. */
  readonly grainMix: number;
  /** The coordinates the pigment rides, where the device can carry them. */
  readonly grainTexture?: unknown;
  /**
   * The dish at rest as the solver last laid it: the cover's mean gap (gap
   * units) and Plate Shape. The condenser is set for it (PLAN 19ak-74e).
   * Optional: the WebGL solver has no cover, and the plate reads the rest gap
   * and the setting's shape without it.
   */
  readonly restCover?: number;
  readonly restCurve?: number;
  /**
   * How much of the plate the air is taking, 0 when nothing is excluding.
   *
   * Optional because only the WebGPU solver carries an air field; the
   * budget servo that reads it treats absence as none (H6 · A).
   */
  readonly airDisplacing?: number;
  /**
   * Pour the second phase onto the plate, and take it off (H7).
   *
   * Optional because only the WebGPU solver carries a phase field.
   */
  addPhase?(x: number, y: number, radius: number, amount: number): void;
  /** Sort a laid pour into ferrofluid and clear liquid, the line at `level` of the poured sum (src/lib/phasePour.ts phasePourLevel; PLAN 9aa). */
  settlePhase?(level: number): void;
  addLiquidDrop?(x: number, y: number, radius: number, what: { soap?: number; body?: number; repel?: number; weight?: number; polarity?: number; bz?: number; viscosity?: number; tension?: number; density?: number }, amount: number, seconds?: number): void;
  clearPhase?(): void;
  /** Whether any ferrofluid is live on the plate (PLAN 29e). */
  readonly phaseIsLive?: boolean;
  /** Coarse phase field read back asynchronously for Follow (PLAN 29e), or null before the first read. */
  readonly rbPhaseView?: Float32Array | null;
  readonly rbPhaseSize?: number;
  /** Issue (when `ask` is true) and drain the coarse non-blocking phase readback; true when `rbPhaseView` updated. */
  readPhaseAsync?(ask?: boolean): boolean;
  /** The liquids' own physics and chemistry (docs/physics-plan.md): pours into the mix and the reactions. */
  /** `of`, the bottle the oil came from, for its tension against water (PLAN 38e, lib/liquidProps.ts interfacialTension); the shelf's Oil without it. */
  addMix?(x: number, y: number, radius: number, what: { oil?: number; soap?: number; acid?: number; viscosity?: number; tension?: number; density?: number; of?: LiquidBehaviour }): void;
  /** Lay the oil cell for cell, replacing the mix (Foam Cells' pressed drops, PLAN 47z-5): `oil` is asked at each cell's middle in plate units, with the mix's size. */
  layOil?(oil: (x: number, y: number, n: number) => number): void;
  /**
   * A look's dye laid at the solver's own grid (PLAN 38w-8): `dye` N²×4 in the
   * CPU's delta format (absorbance × amount per channel, then the amount),
   * `oil` the oil's own colour of it in the same format, or null. Held until
   * the next lay; false when the arrays are not N² (the caller then lays on
   * the CPU's grid). `layShare(k)` adds k of it to the plate.
   */
  layDye?(dye: Float32Array, oil: Float32Array | null): boolean;
  layShare?(k: number): void;
  /** Fresh strokes over the plate (sim/brushwork.ts): in each box, in cells with rows from the foot, a cell keeps `keep` of its dye and takes `add` in layDye's format. Boxes must not overlap. */
  layOver?(patches: readonly { x: number; y: number; w: number; h: number; keep: Float32Array; add: Float32Array }[]): void;
  /**
   * A pour on a thin gap (PLAN 18c, 18d): `take` of the column at the middle
   * comes in as new liquid, its volume pushing the plate's aside and out
   * over the rim, and, for a liquid that mixes with the clear one (`sp`),
   * its share into the species field. Plate units. A liquid with `ethanol`
   * or `anise` in it (volume fractions of the bottle, lib/liquidProps.ts)
   * lays those too, for the ouzo's cloud (PLAN 48s, lib/ouzo.ts), and one
   * with a metal salt or silicate (`metal`, `silicate`) lays those for the
   * chemical garden (PLAN 48t, lib/garden.ts).
   */
  /** The cover glass's gap on its liquid, metres (PLAN 38r-5): what a pour's share and the cover's drag are taken at. */
  readonly coverMetres?: number;
  /** The solver's field width, metres (PLAN 58-2, FluidCore.dishMetres): a cell is this over N. 0.2 m unless the solver was made for another. */
  readonly dishMetres?: number;
  /** The same in gap units (0.03 is 2 mm), as lib/turntable.ts dragSeconds takes it. */
  readonly coverUnits?: number;
  pour?(x: number, y: number, radius: number, take: number, sp: { lnNu: number; density: number; index: number; scatter?: number; tension?: number; ethanol?: number; anise?: number; metal?: number; silicate?: number } | null, volume?: boolean, what?: { tension?: number; density?: number; weight?: number; plankton?: number }, plateSigma?: number): void;
  /**
   * A fresh pour's surfactant film and volume on an open dish's pool (PLAN
   * 38w-3, 47g-9, 47g-17): the film is laid at `take` (capped at one pool's
   * depth) past the heap's edge, and the liquid is added as a rounded cap of
   * peak height `pool` (uncapped, defaulting to `take`) in a pool of `depthMm`
   * millimetres (creating the layer at rest if none exists yet). Plate units.
   */
  layPourSurface?(x: number, y: number, radius: number, take: number, what: { tension?: number; interfacial?: number; ethanol?: number; soap?: number; magnetic?: number }, pool?: number, depthMm?: number): void;
  /** Whether a pour's volume can be laid now without compiling on the frame that asks: its kernel is built behind the show (fluid.ts), and until it is, a drop is laid as a stamp (sim/dropSplash.ts). */
  pourReady?(): boolean;
  /** The share of the dish that is poured liquid, read back (PLAN 18d-2): the automation's headroom for thick liquids. */
  speciesShare?(): Promise<number>;
  /**
   * The species field downsampled to the logical grid (L × L × 4, rgba32float)
   * and the surface tension and density of the last poured species (PLAN 33f),
   * read back on the same one-second read as `speciesShare`. Null when no
   * species is live or after a clear.
   */
  speciesSnapshot?(): Promise<{ L: number; data: Float32Array; poured: { sigma: number; rho: number } } | null>;
  /** A pour onto the clear film (PLAN §20b): clear oil thickens it, a solvent lands where it can open a hole. Plate units. Nothing without a film. */
  addFilm?(x: number, y: number, radius: number, what: { film?: number; solvent?: number }): void;
  /** How much of the plate the oil poured since the last clear covers, 0..1 (Oil Bodies' budget). */
  readonly oilCover?: number;
  /** Oil Bodies: the oil dragged along a gesture as its colour is (carryDye), in plate units. */
  carryMix?(x: number, y: number, radius: number, ux: number, uy: number, take: number, hop: number): void;
  /**
   * Whether the last step ran the plate as a thin gap (PLAN §18a): then a
   * hand on the glass lays only the glass, and the flow carries the liquid
   * (lib/squish.ts). Optional because only the WebGPU solver has one.
   */
  readonly thinGapLive?: boolean;
  /** Nothing holds the glass down any more: the dent the thin gap carries is forgotten at its next update (sim/gapLays.ts). */
  dentsAtRest?(): void;
  /** Lay the glass's change of dent on a thin gap (the clock glass, the piles), landing at the next flush: `add` adds it to the grid it is handed and says how many cells it laid, which this returns. */
  layGlass?(add: (out: Float32Array) => number): number;
  /**
   * A press's bowl in the glass on a thin gap, at the solver's own cells
   * (PLAN 18a-14): centre and radius in logical cells, unrounded, the bowl
   * (1 − d²/r²)² deep 3·amount, folded at the next flush. Laid on the CPU's
   * 192² grid it came up through the bilinear upsample as facets.
   */
  pressBowl?(x: number, y: number, radius: number, amount: number): void;
  /** A kick on a dish of cornstarch: a puff of air at (x, y), logical cells, as hard as the kick presses a glass (lib/cornstarch.ts). Nothing with no cornstarch in the dish. */
  puff?(x: number, y: number, amount: number): void;
  /**
   * A lift's spokes opening the glass on a thin gap, at the solver's own cells
   * (PLAN 18a-15; lib/squish.ts `squishDisc`'s lift, `spokeLift` in
   * wgsl/splat.ts): centre (logical cells, a cell's middle), the press's
   * radius, the lift's reach, the opening at a spoke's full strength, and the
   * spokes (`spokesAt`). Folded at the next flush, as pressBowl's bowls are.
   */
  liftSpokes?(x: number, y: number, radius: number, reach: number, gap: number, count: number, phase: number, seed: number): void;
  /** Oil Bodies: the oil a press squeezes out, onto the ring (radius to outer) the dye lands on (pressOil). */
  pressMix?(x: number, y: number, radius: number, outer: number, take: number): void;
  /** Old-plate Press ring move directly on live GPU dye (squeezeOut, PLAN §15d). */
  pressDye?(x: number, y: number, radius: number, outer: number, take: number): boolean;
  /** The ferrofluid carried along a gesture, or straight out from its middle for a puff (Finger and Blow), in plate units. */
  carryPhase?(x: number, y: number, radius: number, ux: number, uy: number, take: number, hop: number, outward?: boolean): void;
  addRxn?(x: number, y: number, radius: number, what: { bz?: number; bzWake?: number }): void;
  addLiesegang?(x: number, y: number, radius: number, amount?: number): void;
  readonly chemistryLive?: { rxn: boolean; lies: boolean };
  /**
   * The liquids that never cross to the CPU (the ferrofluid, the mix, the
   * reactions), copied for the solver that replaces this one, and laid onto
   * that one's grid (PLAN 9w). Optional because only the WebGPU solver holds
   * any; `takeOver` is false when it could not take the carry (another
   * device's).
   */
  handOver?(): SolverCarry | null;
  takeOver?(carry: SolverCarry): boolean;
  /** Copy the live GPU fields for an 8 s Undo safety net (PLAN 49a). */
  takeSnapshot?(): SolverSnapshot | null;
  /** Restore fields captured by `takeSnapshot` back onto this solver. */
  restoreSnapshot?(snap: SolverSnapshot): boolean;
  /**
   * A frame of the video pour, its dye and its motion worked out on the GPU
   * and added to the CPU's deltas at the next flush (PLAN 14ab-2). Optional:
   * without it the app pours the frame through the CPU's arrays
   * (lib/videoFlow.ts). False when it poured nothing. `angle` is the dish's
   * turn in radians so the film and its flow land level on screen (37x-12e-j).
   */
  pourVideo?(src: HTMLVideoElement | HTMLCanvasElement | ImageBitmap, fresh: boolean, dt?: number, angle?: number): boolean;
  /**
   * A title poured as ink (PLAN 37x-10, lib/inkTitle.ts): `mask` n × n of
   * coverage 0..1, row 0 at the plate's bottom, sampled onto the solver's own
   * grid (area taps, as the video pour samples its frame) and added to the
   * dye as `density` of the ink `rgb` (absorbances) where the coverage is 1.
   * Optional: without it the app lays the mask through the CPU's arrays at
   * the logical grid. False when nothing was poured. `carrier` (PLAN
   * 37x-10g): on a thin gap, the liquid the ink is made up in, laid into the
   * species field under the same mask (`share` of the column at coverage 1,
   * its ln(ν/ν_water) and refractive index), so thick ink holds its letters.
   */
  pourInk?(mask: Float32Array, n: number, rgb: readonly number[], density: number, carrier?: { share: number; lnNu: number; index: number; mask?: Float32Array; shearIndex?: number }): boolean;
  step(p: GpuStepParams, deltasApplied: boolean): void;
  /**
   * `hands`, when a hand is in the liquid on a thin gap: L²×4 of (Σ χ·U, Σ χ, 0),
   * U the hand's own motion in cells a step and χ how much of the cell it
   * fills, held as a solid for the next step only (PLAN 15b; hsPrep).
   * `breath`, when a Blow's wind blows on a thin gap: L²×4 of (τx, τy, 0, 0),
   * the air's stress on the surface in pascals, for the next step only
   * (PLAN 15g; lib/breath.ts, hsBody).
   * `sheet`, when Beat Squeeze's rhythm sheet moved this step: L² of the
   * gap's change, solved (lib/sheet.ts), laid as it is: no film closing on
   * top and no ceiling at rest (squeezeUpdate's `sheetT`, PLAN 27f-4).
   * `rows`, a mask of the rows written since the last call, one byte a row
   * (lib/deltaRows.ts, PLAN 14ab-4), or null for all: outside them every array
   * is zero (`dyeMul` one), and only those rows, with the rows the last upload
   * wrote, go across.
   */
  /**
   * `oilAdd` (Oil Bodies): the part of `dyeAdd` a look's lay says is the
   * oil's own colour, L²×4, so the oil takes its colour and the water the
   * rest (PLAN 47z-1); left out, the frame's dye is shared by the oil under
   * each cell.
   */
  applyDeltas(dyeAdd: Float32Array, velAdd: Float32Array, dyeMul: Float32Array, dt: number, hands?: Float32Array | null, breath?: Float32Array | null, sheet?: Float32Array | null, rows?: Uint8Array | null, oilAdd?: Float32Array | null): void;
  /**
   * Drive the slosh dish for the next step (lib/slosh.ts SloshDrive: the tilt,
   * the water's viscosity, the presses, whether to lay it level first), or null
   * for none. The solver steps the dish on the GPU (gpu/slosh.ts) and lays its
   * two layers' flow over the flow the dye rides on a thin gap, after the gap's
   * solve (PLAN 18a-13, 18a-13a).
   */
  setSlosh(drive: SloshDrive | null): void;
  /** Start a read and take whatever has landed; false before the first. */
  readbackAsync(): boolean;
  /** Start a read of the plate gap's r channel (L × L) while the rhythm sheet is live (PLAN 38l-3); true when a fresh read lands. */
  readGapAsync?(): boolean;
  readonly rbGapView?: Float32Array;
  readonly rbGapIssued?: number;
  readonly rbGapLanded?: number;
  /** Called with the ring sequence at the moment a gap readback is encoded (PLAN 38l-3). */
  setGapIssueHook?(fn: ((seq: number) => void) | null): void;
  readonly rbDyeView: Float32Array;
  /** The dye readback's newest copy issued, and the one `rbDyeView` holds. */
  readonly rbDyeIssued: number;
  readonly rbDyeLanded: number;
  readonly rbVelView: Float32Array;
  /** The fields as the CPU last saw them, for carrying state across a change. */
  readback(): { dye: Float32Array; vel: Float32Array };
  drainStep(t: number): void;
  clear(): void;
  dispose(): void;
  clearChemistry?(): void;
  seedChemistry?(x: number, y: number, radius: number): void;
  addReagent?(x: number, y: number, radius: number, amount: number, pattern_val: number): void;
  stepChemistry?(iters: number, feed?: number, kill?: number, Du?: number, Dv?: number, bath?: number, drift?: number, clock?: number): void;
  depositChemistry?(chem: any, amount: number, colour: [number, number, number], threshold?: number, print?: number, bath?: number, wetOnly?: number): void;
  /** The print is no longer being drawn: the plate shows the dye itself again (`WebGPUFluid.endPrint`). */
  endPrint?(): void;
  chem?: any;
  /** The Gray–Scott field has been seeded or poured into since it was last cleared. */
  chemLive?: boolean;
  /** Turing Reagent has been poured since then: the reaction runs on it without Chemistry. */
  reagentLive?: boolean;
}
