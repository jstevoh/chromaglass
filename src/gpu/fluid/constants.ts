/**
 * The solver's constants, the shapes it hands out and the few physics helpers they are
 * derived with: what was the top of `gpu/fluid.ts` above its class, moved here unchanged
 * (PLAN 19ai-7) so each file of the class can import them. `gpu/fluid.ts` re-exports the
 * ones it exported before, so nothing outside the solver changed its imports.
 */

import type { SolverCarry } from '../solverTypes';
import type { KeepPool } from './keep';
import { SOLVER_VEL_FORMAT } from '../wgsl/pack';
import { OIL_TRACE } from '../wgsl/oilTrace';
import { DISH_METRES, DISH_REST_GAP, DISH_GAP_METRES, DISH_GAP_FIELD_METRES, OIL_NU, thicknessViscosity } from '../../lib/turntable';
import { OIL_THERMAL_DSIGMA, WATER_SIGMA } from '../../lib/liquidProps';

/*
  How many bubbles the air field has room for.

  `MAX_BUBBLES` in `lib/bubbles.ts` is 40 today, and that cap exists because
  the compositor looped over them per pixel. The field does not care — the
  splat costs the area the discs cover — so this is sized for where H6 is
  going rather than for where the list is now, and raising the list's cap
  needs nothing here.
*/
export const AIR_CAPACITY = 512;

/** What `handOver` copies out: the fields, on the device they were copied on. */
/** One step of `groupAt`'s walk: what it found here, and where each next object leads. */
export type GroupNode = { kids: Map<unknown, GroupNode>; group?: GPUBindGroup };

export interface FieldCarry extends SolverCarry {
  readonly device: GPUDevice;
  /** A keep's (handOver(at)): the solver's scratch its textures are, which readKept reads through and leaves standing (keep.ts, 54r-1n-i). None on a move's carry. */
  readonly pool?: KeepPool;
  readonly dye: GPUTexture | null;
  readonly vel: GPUTexture | null;
  readonly phase: GPUTexture | null;
  readonly mix: GPUTexture | null;
  /**
   * Whether `mix`'s fourth channel is the trough's bead oil (mixBeadFold, a
   * solver with a bead buffer): only then does `takeOver` lay it back as oil.
   * Without one it is Cahn–Hilliard's potential, which the next step makes
   * again, and laying it as oil put ~3% more oil on an old plate at every move
   * (`npm run regrid` line 4, red from 47p-7c-2w-d-3e until PLAN 54r-4).
   */
  readonly mixBeads?: boolean;
  /**
   * Whether bubbles stood on the plate, so the solver that takes it over does
   * not lay them as new (`airStands`, core.ts). Required, unlike its
   * neighbours: a carry that leaves it out reads as a dish with no bubbles,
   * and the crowd's whole volume is then pushed into the plate in one step.
   * The kept plate (keep.ts) left it out at first, and nothing said so.
   */
  readonly airStood: boolean;
  /** Contact film drainage progress (PLAN 47z-3 / 28k-2), carried alongside `mix`. */
  readonly filmDrain?: GPUTexture | null;
  readonly oilDye: GPUTexture | null;
  readonly rxn: GPUTexture | null;
  readonly lies: GPUTexture | null;
  readonly surfaceHeight: GPUTexture | null;
  /** Oil Bodies' tally of the oil poured: the oil is carried, so its tally is. */
  readonly oilPoured: number;
  /** Soap poured into the mix (PLAN 38c-2): the soap is carried in the mix, so its flag is. */
  readonly soapPoured?: boolean;
  /** And the oil's tension against water, N/m (oilSigma, PLAN 38e): the oil's, so carried with it. */
  readonly oilSigma: number;
  /** Bottle-poured oil kinematic viscosity (m²/s) and density (g/cm³), or null when laid with no bottle (PLAN 38s). */
  readonly oilNuPoured: number | null;
  readonly oilRhoPoured: number | null;
  /**
   * The poured liquids (PLAN 18d-10): the species (each bottle's share and
   * what it is made of) and the two fields of their forces, with the last
   * bottle's tension and density. A governor's move used to drop them all.
   */
  readonly species: GPUTexture | null;
  readonly liquids0: GPUTexture | null;
  readonly liquids1: GPUTexture | null;
  readonly speciesPoured: { sigma: number; rho: number } | null;
  /** The ouzo's ethanol and oil (PLAN 48s), which go wherever the species goes: null with no Ouzo on the plate. */
  readonly solvent: GPUTexture | null;
  /** The chemical garden's metal, silicate and precipitate (PLAN 48t): null with no garden on the plate. */
  readonly garden: GPUTexture | null;
  /** Poured shear-thinning liquids' sidecar (share, sum share*lnNu, sum share*(n-1)/2; PLAN 37x-12a): null with none poured. */
  readonly pouredShear?: GPUTexture | null;
  /** The Gray–Scott field and whether Turing Reagent fed it, carried across a rung change only while live (PLAN 46n, 50g). */
  readonly chem: GPUTexture | null;
  readonly reagentLive: boolean;
  /** Clear carrier wetness mask (PLAN RM-F), carried across a rung change only while live. */
  readonly carrierWet: GPUTexture | null;
}

/** What the app used to scan the whole field for (see `measure`). */
export interface FieldStats {
  /** Dye per cell, averaged over the plate. */
  meanDensity: number;
  /** The plate's average absorption, channel by channel. */
  meanColor: [number, number, number];
  /** The thickest cell — "is there anything on the plate". */
  maxDensity: number;
  maxVx: number;
  maxVy: number;
  /** The fastest flow anywhere, for the macro detail pass. */
  maxSpeed: number;
  /** Which copy these numbers came from; it rises as fresh ones land. */
  at: number;
}

/**
 * Red-black Gauss-Seidel sweeps in the projection (H2).
 *
 * Twelve where there were twenty-four Jacobi passes, because Gauss-Seidel
 * converges about twice as fast per unit of arithmetic and a sweep is two
 * half-grid dispatches — the same work as one Jacobi pass. The residual
 * after twelve sweeps is measured against the residual after twenty-four
 * Jacobi passes by `chromaglassDebug().webgpu.pressureSelfTest()`, which is
 * the only honest way to claim the two are equivalent.
 */
export const PRESSURE_SWEEPS = 12;
/*
  The projection as multigrid V-cycles rather than sweeps alone (see
  mgRestrict0 in wgsl/fluid.ts): two cycles of two sweeps each way per level,
  and enough sweeps at the coarsest (a few cells across) to finish it there.
*/
export const MG_CYCLES = 2;
export const MG_SWEEPS = 2;
export const MG_COARSE_SWEEPS = 16;
/** Workgroups summing the projection's right-hand side for its plate mean (divTiles). */
export const DIV_GROUPS = 64;
/**
 * Workgroups summing the dye the air displaced this step over the plate
 * (`airLiftTiles`, wgsl/fluid/gap.ts). Each writes five partial sums; the
 * fold's three answers sit after them, so the buffer holds `AIR_LIFT_GROUPS * 5 + 3`
 * vec4f. 64 groups of 64 threads is 4096 strides over the plate, nine cells
 * a thread at 192 and 256 at 1024, as the projection's mean is taken.
 */
export const AIR_LIFT_GROUPS = 64;
/** The Thickness a thin gap runs at when a look does not set one: a light oil (PLAN §18a). */
export const THIN_GAP_THICKNESS = 0.45;
/**
 * A ferrofluid's kinematic viscosity, m²/s, in a thin gap (wgsl/thinGap.ts,
 * hsPrep). A light hydrocarbon ferrofluid of the kind sold for display and
 * art (6 mPa·s at 1.2 g/cm³, Ferrotec's EFH1 data sheet): five times water,
 * and a quarter of Thin Gap's default clear liquid (Thickness 0.45, 22
 * mm²/s, a light oil). So on the default plate the ferrofluid is the
 * thinner of the two and fingers where it pushes the oil (a press); in
 * water it is the thicker and fingers where the water pushes it (a lift).
 */
export const FERRO_NU = 5e-6;
/** The thin gap's kernels (wgsl/thinGap.ts): built before the opening's first step, or when first turned on in a show that opened without it. */
export const THIN_GAP_KERNELS = ['hsBody', 'hsPrep', 'hsDivergence', 'hsWarm', 'hsKrylov', 'hsSmooth', 'hsCoarsen', 'hsRestrict', 'hsProlong', 'hsTail', 'hsGradient', 'carryCourant', 'carryClamped', 'heatPack'];
/** Air-give, its donor solve and ferrofluid face-build kernels, built behind the show (unless the opening asks for ferrofluid). */
export const THIN_GAP_LATER_KERNELS = ['airGiveSub', 'airGiveThin', 'airDonorStart', 'airDonorStartSplit', 'airDonorSub', 'airDonorSubSplit', 'airDonorThin', 'phaseFaces'];
/** Air-edge kernels built behind the show (PLAN 38r-16). */
export const WET_SUBSTEPS = 97;
export const WET_PAIRS = (WET_SUBSTEPS - 1) / 2;
export const AIR_EDGE_KERNELS: [string, string][] = [
  ['wetInit', 'r32float'], ['wetGapInit', 'r32float'], ['wetGapSeen', 'r32float'],
  ['wetSmooth', 'r32float'], ['wetPrep', 'rgba16float'], ['wetDivSave', 'r32float'], ['wetPinUpdate', 'rgba16float'], ['wetCourant', 'r32float'],
  ['wetPlan', 'r32float'], ['wetAdvect', 'r32float'], ['wetRelax', 'r32float'],
  ['wetSharpen', 'r32float'], ['wetToAir', 'rgba16float'],
];
/** The least step displacement a bubble's air pushes the thin solve's liquid at (fluid.ts, PLAN 15g-8b): Classic's is 0.00065. */
export const AIR_DISP_LEAST = 1e-5;
/*
  The carries' substeps on a thin gap (carryPlan in wgsl/fluid.ts): what one
  substep may carry across a face, in cells, and the most substeps a step
  takes. 0.4 leaves the flux step's own clamp (0.45) a margin for the
  limiter's slope. The app's Press at 1× asks 21 at most: its fastest face
  is 8 cells a step on a 384² solver under Classic's clock (`npm run
  presslift`), with the glass closing as h³ (squeezeUpdate). 33 leaves room
  for a harder press and a finer solver. Odd, since the first substep runs
  alone and the rest in pairs. A step that needs one costs, for each carry,
  one substep and thirty-two dispatches of no workgroups (sixteen pairs),
  and once a step the Courant pass and the plan: with Oil Bodies and the
  mix on, three carries, so ninety-six empty dispatches a step.
*/
export const CARRY_COURANT = 0.4;
export const CARRY_SUBSTEPS = 33;
export const CARRY_PAIRS = (CARRY_SUBSTEPS - 1) / 2;
/*
  The grid CARRY_SUBSTEPS was sized on (PLAN 47p-7c-2w-d), and the most
  substeps a solver of any grid takes (`carrySubstepsAt`).

  What was wrong. The cap was a number of cells, 13.2 a step, on every grid.
  But a cell is a smaller piece of the plate on a finer grid, so the same
  liquid crosses twice the cells a step on 768² as on 384²: the cap that
  left Classic's press room at 384² (8 cells a step) capped it at 768² (16),
  and the governor, told that a capped carry is colour left behind (PLAN
  53-2), stepped the grid down, or would not climb to it (`fits`). On the
  owner's MacBook Pro, which has the GPU for 768² at two pixels to the
  point, Classic, Oil & Water, Splodascope and Clock Glass sat at a lower
  grid and one pixel for that alone (`npm run toprung`, 2026-12-12).

  The physics says the cap is a distance on the plate, not a count of
  cells. An explicit upwind carry is stable, and keeps every amount, only
  while no face carries more than its cell holds in one go (the Courant,
  Friedrichs and Lewy condition): the substeps a step needs are the
  fastest face's speed times the step's seconds over the cell's width, so
  they grow with the grid for the same liquid. So the most substeps grow
  with it too: CARRY_SUBSTEPS on CARRY_GRID and below, in proportion above
  (odd, as the plan runs the first alone and the rest in pairs): 45 on
  512², 67 on 768², 89 on 1024², the same 3.4% of the plate a step on
  each. A step that needs fewer runs no more than it did: a pair the plan
  does not need is an indirect dispatch of no workgroups. The cost of a
  finer grid's extra substeps under a press is real work on the GPU, and
  the governor already prices it, by the step's measured time, as it
  prices every other part of a finer grid.
*/
export const CARRY_GRID = 384;
/*
  And the cap is a length of time, a sixtieth of a second (PLAN 46e-7e-3).

  What was wrong. The same Courant condition that makes the cap a distance
  on the plate makes it a distance a length of time: the substeps a step
  needs are the fastest face's speed times the step's seconds over the
  cell's width. A step at thirty is two sixtieths, so the same liquid needs
  twice the substeps of a step at sixty, and the cap was the same count a
  step at every rate. Since 46e-7e lets a step at thirty be twice sixty's
  `dt` (full Speed the same pace a second at 30, 60 and 120), a plate driven
  hard at thirty capped where the same plate at sixty did not: on the lab's
  rocked Classic plate at Speed 0.3, 16.4 cells a step at 256² and 32.9 at
  384² against 13.2, every step capped, and the governor, told a capped
  carry is colour left behind (53-2), stepped the Air's grid down for a
  carry that sixty's cap carries whole in the same second.

  So the most substeps are a sixtieth's, times the step's share of a
  sixtieth: twice at thirty, which is sixty's substeps a second, not more.
  The GPU does the same carrying a second at thirty as at sixty, in half the
  steps. Above sixty a step keeps sixty's cap (a share of one, never less):
  a smaller cap there saves nothing a quiet step spends, since a step only
  runs the substeps its fastest face asks (carryPlan). Held at two, as
  `stepShare` holds the rest of a step (sim/stepping.ts), because the
  governor never steps slower than thirty (STEP_RATES) and a solver sizes
  its buffers for that once (`carrySubstepsAt(n, CARRY_SHARE_MOST)`,
  core.ts).
*/
export const CARRY_RATE = 60;
export const CARRY_SHARE_MOST = 2;
/** A step of `seconds` as a share of the cap's sixtieth, held to [1, CARRY_SHARE_MOST]; a step of no known length is a sixtieth. */
export function carryShareOf(seconds: number | undefined): number {
  return seconds !== undefined && Number.isFinite(seconds) && seconds > 0 ? Math.min(CARRY_SHARE_MOST, Math.max(1, seconds * CARRY_RATE)) : 1;
}
/** The most substeps a step of `share` sixtieths takes on a grid of `n` (odd): CARRY_SUBSTEPS a sixtieth on CARRY_GRID and below, in proportion to the grid above it and to the step's share. */
export function carrySubstepsAt(n: number, share = 1): number {
  const s = Math.min(CARRY_SHARE_MOST, Math.max(1, Number.isFinite(share) ? share : 1));
  return Math.max(CARRY_SUBSTEPS, Math.ceil(CARRY_SUBSTEPS * Math.max(n, CARRY_GRID) * s / CARRY_GRID) | 1);
}
/*
  The pairs a step encodes, of the solver's most (PLAN 47p-7c-2w-d).

  Every pair a step encodes is two dispatches a carry, run or not: a pair the
  plan does not need is given no workgroups, but it is still a dispatch the
  page asks for and the GPU walks past. Encoding a 768² solver's 33 pairs on
  every step, where 16 were encoded before, was 36 more dispatches a quiet
  thin step on 512² (`npm run encode`: 217 against main's 181) for substeps
  that only a press uses, and GitHub's Mac VM drew the plate at 3 to 6 frames
  a second against 14 to 59. So a step encodes CARRY_PAIRS, as it always
  did, until the carries ask for more than three quarters of them, and then
  twice what they asked, up to the solver's most: `peak` is the pairs the
  fastest face of the last steps needed (its Courant number over
  CARRY_COURANT), fading (reads.ts, `hearCarry`). A quiet step, and every
  step on 384² and below, is the step it was.

  What this gives up, said here and in PLAN 47p-7c-2w-d-2: the plan is read
  back a step to three late, so a press whose need jumps past what is
  encoded before the readback lands is carried in the encoded substeps for
  those steps, as every step past 33 was before this item (the flux step's
  clamp and the held outflow keep every amount; the colour runs a little
  behind its liquid). carryPlan counts those steps as `short`, apart from
  the capped steps the governor acts on.
*/
export function carryPairsFor(peak: number, most: number): number {
  return peak <= 0.75 * CARRY_PAIRS ? CARRY_PAIRS : Math.min(most, Math.max(CARRY_PAIRS, Math.ceil(2 * peak)));
}
/*
  The most of a cell one substep's flux step carries across a face (the
  `clamp(ve * k, -0.45, 0.45)` in bodyAdvect and its kin, wgsl/fluid/carry.ts):
  past it the colour stays behind its liquid. carryPlan counts the steps
  whose fastest face asks more of the cap's substeps than this (PLAN 53-2),
  and `npm run substeps` holds the kernels' literal to it.
*/
export const CARRY_CLAMP = 0.45;
/*
  carryPlan's buffer (wgsl/fluid/carry.ts), in bytes: twelve floats to PLAN
  47p-7c-2w-d-3 (the substeps, the counts, the fastest face and what lay
  there), thirty-one since 47p-7c-2w-d-3b (the solver's steps, the peak's
  step and its parts, the solve's P, mobility and faces round it), rounded
  up to thirty-two. The step's readback copies all of it.
*/
export const CARRY_SUB_BYTES = 128;
/*
  The most whole cells a step the glass's drift is taken out of the carries
  by (driftCells): driftShift gathers that many cells into the one against
  the wall. Full Plate Rock drifts the film 5 cells a step on 384²; past
  the most what is left rides as flow, in substeps.

  Eight a sixtieth of a second, so a distance in a length of time, as the
  carries' own cap is (`carrySubstepsAt`, PLAN 46e-7e-3): a step at thirty
  is two sixtieths and the glass goes twice as far in it, so it takes out
  sixteen (`driftMostOf`). Held at eight a step at every rate, a slide that
  fit a sixtieth left its excess over eight in the carries at thirty: on
  the lab's rocked, pressed Classic plate with the glass sliding 5.7 cells a
  sixtieth on 128², thirty's fastest face asked 3.5 times sixty's a step,
  not twice (PLAN 46e-7e-7), and the excess was all the slide's.

  And a distance on the plate, not a count of cells (PLAN 46e-7e-8): eight
  cells of DRIFT_GRID's 128², a sixteenth of the plate a sixtieth, so 24 on
  384², 32 on 512², 48 on 768² and 64 on 1024². The glass slides the same
  plate widths a second on every grid, so on a finer grid it crosses more
  cells, as the carries' own cap grows with the grid for the same reason
  (47p-7c-2w-d). Held at eight cells on every grid, the same slide left more
  of itself in the carries the finer the grid: on the lab's rocked, pressed
  Classic plate at 384² with the glass at 17 cells a sixtieth (the slide of
  `npm run driftrate`'s plate), eight and a half were taken out and the carries'
  fastest face asked 13.3 cells a step, every step at the 33 substeps' cap
  (12 capped, which the governor answers by giving up the grid, 53-2); taken
  out whole, 5.2 cells a step and 14 substeps, none capped, and the step
  31 % quicker on SwiftShader. Below 128² the most stays eight cells (a
  larger share of a coarse plate, as it was): no grid takes out less than
  before. The shift is exact whatever its length (a whole-cell move, nothing
  interpolated) and costs only the wall's cells a gather of what is pushed
  into them, and only as many as the drift actually moves, not the most.
*/
export const DRIFT_MOST = 8;
export const DRIFT_GRID = 128;
/** The most whole cells of the glass's drift a step of `seconds` takes out of the carries on a grid of `n`: DRIFT_MOST a sixtieth on DRIFT_GRID and below, in proportion to the grid above it, times the step's share (`carryShareOf`, [1, 2]). */
export function driftMostOf(seconds: number | undefined, n: number = DRIFT_GRID): number {
  const g = Number.isFinite(n) ? Math.max(n, DRIFT_GRID) : DRIFT_GRID;
  return Math.round(DRIFT_MOST * carryShareOf(seconds) * g / DRIFT_GRID);
}
/*
  And the least, in cells a step, worth taking out: below it the drift costs
  the carries nothing (a fifth of a cell is half their 0.4), and taking it
  out would cost every carried field a pass.
*/
export const DRIFT_LEAST = 0.2;
/** Iterations a step of the ferrofluid's own pressure, which keeps it from packing past full (phaseRelax). */
export const PHASE_RELAX = 6;
/*
  C_α, how much of what the flux step's limiter withheld at a moving edge of
  the ferrofluid is given back (phaseCompress in wgsl/fluid.ts, PLAN 29c-1).
  1 is all of it: the second-order flux the limiter cut at each face to stay
  monotone, ½c(1 − c) of the face's slope by the share withheld (wgsl/fluid.ts,
  withheld), which is what spreads a dragged drop's trailing edge. Nothing at
  rest whatever it is, nothing on a smooth profile, and nothing on the deep
  plate (the step).
*/
export const PHASE_COMPRESS = 1;

/**
 * How many cells the edge of a laid pour takes, from clear liquid to full
 * ferrofluid (phaseSettle; PLAN 9aa).
 *
 * The real edge between a ferrofluid and the water it lies in is molecules
 * wide, so this is only what the grid can carry: under two cells the drawn
 * line steps along the grid, and every cell more is a wider rim of
 * half-ferrofluid round every body, which since the real absorption (38j) is
 * drawn as the dark film the settling is there to remove.
 */
export const PHASE_EDGE_CELLS = 2.5;
/*
  The mix's forces, each in plate widths a second at full strength (see
  mixForce), set in the lab (scripts/lab.mjs) so each effect is plainly
  there at full and gone at zero.

  OIL_TENSION is σ for the capillary force (σ κ ∇c̃, see mixForce), in
  plate widths: κ and ∇c̃ are taken in cells, so the step multiplies it by
  N² and a drop rounds up in the same time on a 256 grid as on a 512. At
  full a drop a tenth of the plate across goes from a smear to round in
  about a second, which is how an oil drop on a real dish behaves; the
  Korteweg force it replaced (−σ c ∇μ) had its own σ and no N², and a
  second-derivative field under it that did not scale either.

  Between two glasses the tension moves the oil as Darcy moves it, h²/12μ
  times σ∇κ, so it carries the gap's h² as every body force here does
  (OIL_LIFT below): 4e-4 was set in the lab on the 6 mm gap, and on the 2 mm
  one (PLAN 38r) a drop rounds nine times slower. Kept at 4e-4 the half
  sheets in `npm run oillift` settled off the rim at 0.017 mm/s against a
  lens that now rises nine times slower too (0.71 mm/s), over the frame's 2%
  of it. PLAN 38e put σ in N/m from each bottle in place of the 4e-4 on a
  thin gap (oilMobility, after LIQUID_DENSITY): the 4e-4 at 6 mm was
  σ = 0.0239 N/m by that law (OIL_TENSION_SIGMA).

  Only between two glasses. The old open plate has no gap and no Darcy
  drag for the h² to come from, so it keeps the 4e-4 it was set at: carried
  there too, the strip of oil `npm run physics` lays on the old plate
  rounded from an aspect of 5.58 to 4.87 in its 0.72 s against under 3.9
  (the Mac's run on the first try of this, PLAN 38r part 2). There it is
  scaled by the oil's σ over OIL_TENSION_SIGMA, since a capillary force is
  σ times the curvature with or without a gap (oilTensionOf).
*/
export const OIL_TENSION = 4e-4;
/*
  The most the oil's surface tension may move the liquid in a step, in cells
  (see mixForce), on the old plate; and a thread's THREAD_PULL slowing is
  counted in it everywhere. A drop rounding up is a slow thing, a second or
  so for a drop a tenth of the plate across, which is a fraction of a cell a
  step on any grid; the cap is there for the moment a fresh pour is breaking
  up, when the force is at its largest and least real.

  On the open thin gap nothing clips a wide body's force since PLAN 38e-2b
  (a thread and its beads keep this clip, WIDE_ACROSS): it is laid at the
  pressure solve's faces, where a round drop's force is exactly a
  gradient (wgsl/fluid/capFace.ts, `npm run droplaw`). This clip there,
  half a cell a step, had held every drop under about forty-five cells'
  radius at 512² to 1–2% of the Hele-Shaw rounding rate, and 38e-2's six
  times looser one on wide bodies (OIL_WIDE_CELLS) still bound on finer
  grids; they were there because the force laid at the cells left a
  spurious current at every edge that grew with σ.
*/
export const OIL_CELLS = 0.5;
/*
  The oil's tension in a sealed bottle (a standing plate, PLAN 27f-9q), as a
  multiple of the thin gap's own (oilTensionOf), and the most it may move
  the liquid in a step.

  Reported: Lava Lamp's wax would not hold round; it hung in stalks and
  sheets. In the gap of a Hele-Shaw cell the wax's weight and its surface
  tension are both resisted by the same Darcy drag, 12μ/h², so what
  decides a blob's shape is their ratio, the Bond number Δρ g R²/σ, and the
  gap drops out of it. PLAN 38r took the gap from 6 mm to 2 mm and scaled
  the tension by h² (then OIL_TENSION_GAP, a ninth; oilMobility now) but not the standing plate's
  weight (DYE_WEIGHT and HEAT_LIFT, laid by sealWeight), which
  is what keeps the lamp's approved cycle at its speed (PLAN 27f-9h, #820).
  So in the lamp every blob was nine times as heavy against its own skin as
  at the 6 mm the tension was set on, and a heavy blob in a lamp draws out.

  The consistent Bond number is nine. Four is what holds (scratch roundlab,
  256², 180 s, the lamp's own settings, oil conserved to the cell in all):
  today's tension rounds to 0.58 (a body's area against the disc its
  perimeter would hold), four times it to 0.81–0.87 with the wax's
  area over half oil 5.1% at 120 s against today's 5.0%, and nine times
  to 0.94 but with that area falling to 3.0% at 120 s and 2.1% at 180:
  at full strength the explicit force (mixForce) sheds the interface off
  as a haze. That is a shortcut of the solver, not the wax, and PLAN
  27f-9s is to lay the capillary implicitly so the full nine can stand.
  Since PLAN 59-37b a standing bottle (bottle.ts) does lay it at the
  faces, with a cap on the pull a step carries, so the four stays: the
  nine is not tried there yet. SEALED_CELLS is now the tipped plates'
  short of a bottle (Gravity under 0.9).

  SEALED_CELLS: at OIL_CELLS' half a cell the cap cut the stronger force
  where it rounds a blob (nine times under it: 0.73, against 0.94); one cell is the
  Courant limit an explicit carry may move in a step.
*/
export const SEALED_TENSION = 4;
export const SEALED_CELLS = 1;
export const DYE_WEIGHT = 0.12;
export const HEAT_LIFT = 0.06;
/*
  The oil's own weight against the water, cold, and how much more than the
  water it swells when warmed (PLAN 27f-9c, Oil Weight; mixForce and
  sealSource lay both).

  What was reported (the Mac film of Lava Lamp sealed, 2026-11-11): the
  wax stayed in the plate but the plate was red wall to wall, with no
  separate blobs and no clear liquid. The wax was dye, and dye is one liquid
  with the water: it mixes. A real lamp's wax is an immiscible liquid (a
  paraffin blend, a few per cent heavier than the liquid round it cold) that
  holds itself in bodies by its surface tension, and it rises because it
  swells with heat more than the liquid does, so it is lighter warm. The
  engine's immiscible phase is the oil (Oil Tension's Cahn–Hilliard mix), and
  until now its weight was fixed at "lighter than the water" (the mineral
  oil of a light show's dish): 0.15 of a unit of dye, the number mixForce
  carried since PLAN §18f.

  OIL_RHO is the oil's density over the water's at full Oil Weight in the
  dye's units (the units Dye Weight lays: a unit of dye is a heavy ink), so
  the dial's −1..1 runs from 3 units lighter to 3 heavier, and
  OIL_WEIGHT_DEFAULT, −0.05, is the 0.15 lightness every oil look had, so
  they keep it. The scale is the heat's, not the mineral oil's: the lamp
  warms the wax on the bottom glass to about 15 of the heat's units, and the
  heat lifts a cell HEAT_LIFT/DYE_WEIGHT = half a unit of dye per unit of
  heat (three halves in the oil), so a wax that is to sink once it has
  cooled to a fifth of that and still lift off the lamp weighs one to two
  units cold. Measured in the lab (128², Lava Lamp's settings): at 0.24
  (the first scale's 0.8) the risen wax cooled to the bath's heat, about 1,
  where its weight and its swelling all but cancelled, and it hung in the
  upper half for good (the oil's centroid 0.28 → 0.58 of the plate's height
  in 48 s and never back). The far ends are past any real oil, as the dials'
  rule asks (PLAN 27h).

  OIL_EXPAND is the oil's heat lift beyond the water's, per unit of oil: the
  heat lifts a cell by HEAT_LIFT × T × (1 + OIL_EXPAND × c). Paraffin's
  volumetric expansion is about 7.6e-4 per kelvin and water's 2.1e-4 at 20 °C
  (4.6e-4 at 50 °C, CRC Handbook), so the oil swells two to three and a half
  times what the water does: 2 is the low end, a warm lamp's. Every oil has
  it, light or heavy, and it acts only where a heat and a gravity in the
  plate meet (a standing plate with its lamp), which no oil look stood on
  before this.
*/
export const OIL_RHO = 3;
export const OIL_WEIGHT_DEFAULT = -0.05;
export const OIL_EXPAND = 2;
/*
  No melt. A first cut gave a heavier oil a melt too (WAX_MELT, 2 of the
  heat's units over ±0.5, the weight turned from heavy to as light across
  it): paraffin grows 10 to 15% in volume on melting, which is what a real
  lamp runs on. Measured on Lava Lamp's own step (`npm run lavawax`'s, against
  a lab built without it), it changed nothing the plate does: the wax's centre of
  mass at six seconds 0.24 of the height with it, 0.23 without, against 0.13
  with no heat. The wax settles over the lamp where its warmth and swelling
  balance its weight, and the melt's turn did not move that balance. So it
  went (its two Sim slots are padding now, SIM_FLOATS); a lamp that cycles is PLAN 27f-9e, and a melt that does
  something comes back with it, measured.
*/
/** The oil's density over the water's in dye units, from Oil Weight (−1..1; left out, the mineral oil's −0.15). */
export function oilRhoOf(weight: number | undefined): number {
  const w = Number.isFinite(weight) ? Math.max(-1, Math.min(1, weight as number)) : OIL_WEIGHT_DEFAULT;
  return OIL_RHO * w;
}
/**
 * The oil's lightness as a share of the mineral oil's, for the passes that
 * carry a lightness of their own in real units (the oil's lift up a rocked
 * plate, OIL_LIFT; the centrifuge, SPIN_OIL_LIGHT): 1 at the default, 0 for
 * an oil as heavy as the water, below zero for one heavier (it then falls
 * down the rocked plate and goes out to the rim of a turning dish).
 */
export function oilLightnessOf(weight: number | undefined): number {
  return -oilRhoOf(weight) / (OIL_RHO * -OIL_WEIGHT_DEFAULT);
}
/*
  The lamp's heat in watts and real seconds (PLAN 38f-3; `npm run heat`
  lines 10 to 13 measure each number here against the law worked in SI).

  What it replaced. The lamp warmed dark dye at 0.24 K/s, worked out for a
  millimetre of water and no glass, and on the look's clock (S.dt, Speed ×
  0.2 a step), so a fast look heated fast and a slow one hardly at all; Heat
  Decay cooled by heatDecay^(4·dt), on the same clock. And the temperature
  is a half float (the velocity's z). At the app's step a look's dt is about
  0.002, so Heat Decay 0.99 took 9e-5 of the heat a step, under half the
  half float's last bit (2.4e-4 to 4.9e-4 of the value), and every store
  rounded the plate back to the temperature it had: measured in the lab at
  the app's dt, ten kelvin at 0.99 was 9.977 after ten seconds and after a
  hundred (line 11). Nothing cooled. The lamp's own step, 5e-4 K, was lost
  the same way once the dye was about a kelvin warm, so a plate under the
  lamp warmed to where its rounding stopped it and stayed: the heat every
  look showed was the half float's, not the lamp's.

  What it is. The sandwich (the liquid across the gap, two glasses) is one
  temperature through its depth, as src/lib/lampBoil.ts has it: across 2 mm
  of water conduction evens the depth out in h²/π²κ, three seconds, and the
  heating and cooling below take minutes. A square metre of it holds
    C = ρc_water·h + 2·ρc_glass·t  (4.18e6 × 2 mm + 2 × 2.1e6 × 2 mm = 16.8 kJ/m²K)
  per kelvin, at the cover's gap h. The lamp puts LAMP_IRRADIANCE into it
  times the share the dye takes (Beer–Lambert, 18b): a kilowatt a square
  metre at the stage behind the projector's heat filter, so dark dye warms
  at I/C, 0.060 K/s at the 2 mm gap. The air takes h_air·ΔT off each face
  and each face radiates εσ((T_room + ΔT)⁴ − T_room⁴):
    C dΔT/dt = I·a − 2·h_air·ΔT − 2εσ((T₀ + ΔT)⁴ − T₀⁴)
  Heat Decay is the air: h_air = HEAT_STILL + HEAT_AIR·(−ln v) a face, the
  still air's own natural convection (a few kelvin over the room, a plate's
  width across: about 5 W/m²K, never none) and a fan's on top. At Classic's
  0.98 that is 150 W/m²K, a projector's fan blowing hard on the glass, and
  the plate's time constant C/(2h_air + 4εσT₀³·2) is 54 s; at the 0.99 most
  looks have, 77 W/m²K and 102 s; at Lava Lamp's 0.995, 41 W/m²K, a gentle
  draught, 3 minutes; at 0.998, 19 W/m²K, a room's drift, 6 minutes. The
  dial's bottom, 0.8, is 1600 W/m²K, past any fan and a 5 s plate (a
  setting may ramp past real; the law under it stays), and its top, 1, is
  the still air alone, 14 minutes. A dark pool under the lamp settles at
  I·a/(2h_air + 8εσT₀³), 6.1 K at 0.99 and 49 K at 1, as a black plate under
  a kilowatt with no fan does get hot (the fields that read the heat clamp
  it at 50, forces.ts and thinGap.ts).

  HEAT_AIR, 7200, is the one number not out of a table (PR 614's): it puts
  the looks' spread of Heat Decay, 0.90 to 0.998, on the range real air
  gives, a fan to a room's drift, and Classic's 0.98 on the minute its
  plate was laid to take. The radiation's 10 W/m²K (both faces, linearised
  at the room) and the still air's are the floor under it.

  The step's real seconds (magnetSeconds), not the look's clock: a lamp
  heats in watts whatever Speed the liquid moves at, as the standing lamp's
  cool glass (lampCoolOf) and the heat's diffusion (heatViscPlan) already
  do. The air's loss is exact over the step (it is linear); the radiation is
  explicit, a few W/m²K, far inside its stability. And the result is
  rounded to a half float at random (heatRound in wgsl/fluid/dye.ts), up
  with the chance the remainder is of the step between the two halves, so
  that a change under the last bit lands on average instead of never.

  Local gap and air (PLAN 38f-3b): `heatSlots` divides by C at the cover's
  mean gap (`S.cover * GAP_METRES`), and `decayKernel` (`wgsl/fluid/dye.ts`)
  binds `squeeze.read` and the air field to scale all three terms by
  cMean / cLocal, using `hWater = hGap * (1 - air)` so a press that halves
  the liquid drops C to three quarters and an air pocket drops water's share.
*/
export const HEAT_ROOM = 20;              // °C, the room the plate cools toward; ΔT is stored over it
export const RHOC_WATER = 4.18e6;         // J/m³K, water's volumetric heat
export const RHOC_GLASS = 2500 * 840;     // J/m³K, soda-lime glass (lampBoil's RHO_C_GLASS)
export const GLASS_METRES = 2e-3;         // each of the two glasses
export const LAMP_IRRADIANCE = 1000;      // W/m² at the stage behind the heat filter (18f's kilowatt)
export const HEAT_STILL = 5;              // W/m²K, a face: still air's natural convection
export const HEAT_AIR = 7200;             // W/m²K per unit of −ln(Heat Decay), a face, a fan's on top
export const HEAT_EMISSIVITY = 0.9;       // glass in the thermal infrared
export const STEFAN_BOLTZMANN = 5.670e-8; // W/m²K⁴
/** The sandwich's heat a square metre per kelvin at a gap of `gapMetres` (C above). */
export function sandwichHeatOf(gapMetres: number): number {
  const h = Number.isFinite(gapMetres) ? Math.max(0, gapMetres) : REST_GAP_METRES;
  return RHOC_WATER * h + 2 * RHOC_GLASS * GLASS_METRES;
}
/**
 * The heat's three numbers for a step (writeSim; dye.ts's decay pass):
 * f[17] the air's loss over the step, 2·h_air·s/C (the heat kept is
 * exp(−that)); f[50] the lamp's warming over the step for dye that takes
 * all of it, I·dimmer·s/C in kelvin; f[56] the radiation's coefficient,
 * 2εσ·s/C per K⁴. `seconds` is the step's real seconds.
 */
export function heatSlots(f: Float32Array, heatDecay: number | undefined, dimmer: number | undefined, gapMetres: number, seconds: number | undefined): void {
  const v = Number.isFinite(heatDecay) ? Math.max(1e-3, Math.min(1, heatDecay as number)) : 0.98;
  const s = Number.isFinite(seconds) ? Math.max(0, Math.min(0.1, seconds as number)) : 1 / 60;
  const c = sandwichHeatOf(gapMetres);
  f[17] = (2 * (HEAT_STILL + HEAT_AIR * -Math.log(v)) * s) / c;
  f[50] = ((Number.isFinite(dimmer) ? (dimmer as number) : 1) * LAMP_IRRADIANCE * s) / c;
  f[56] = (2 * HEAT_EMISSIVITY * STEFAN_BOLTZMANN * s) / c;
}
/**
 * The lamp under a standing plate: heat a second into the wax where the plate goes out of view, at full Gravity.
 * Only where the wax is dye: a wax that is a liquid of its own is warmed by the floor's glass (LAMP_GLASS below).
 */
export const LAMP_HEAT = 6;
/*
  The cool top of a lamp (PLAN 27f-9e): where the heat a standing plate's
  lamp lays goes out again.

  Reported (the 38f-1 lab, 192², 16 s): with the heat carried, Lava Lamp's
  wax rose in plumes and gathered at the top, and stayed there. Nothing took
  its heat but Heat Decay, a per-look fade on the look's clock (decayVel),
  which on Lava Lamp's step (0.0013 of a unit against a sixtieth of a
  second) is a time constant of about ten minutes: a risen body was still
  light when the take ended.

  In a thin gap every parcel of the liquid touches both glasses, a
  millimetre either side, and that is where its heat goes: across the gap
  by conduction, whose slowest mode in a slab of thickness h between two
  walls held at one temperature dies as exp(−π²κt/h²). At the rest gap of
  2 mm that is 2.9 s for water (κ = 1.4e-7 m²/s) and 5.8 s for a paraffin
  wax (KAPPA_WAX below). A real lava lamp's blob, ten times wider than its
  distance to any wall, keeps its heat for minutes and cools on the liquid
  round it; a gap's blob cools on the glass, in seconds, which is the gap's
  own physics and not a speed-up.

  Where the glass is cold. A lava lamp's top is its cooler: the heat the
  lamp puts in at the floor leaves through the cap and the upper glass,
  while the lower glass stands in the lamp's own warm air, rising off the
  base, and rides the warm liquid behind it (a 2 mm gap conducts about
  k/(h/2) = 600 W/m²K to its glass against still air's 10 from it, so a
  glass the air does not cool sits within a few percent of its liquid). So
  the column holds a gradient, warm below and cool above, and that is what
  turns a rising blob round: warmed on the floor, it keeps its heat through
  the warm lower part and gives it up in the cool upper one. LAMP_COOL_FROM
  is where the cool glass starts, as a share of the plate's height from the
  floor, and it comes in over a sheet of glass's fin length,
  √(k t / h_air) = √(1.0 W/mK × 3 mm / 10 W/m²K) ≈ 17 mm (GLASS_FIN, in the
  plate's widths of 0.2 m), the distance over which a glass sheet carries
  heat sideways before the air has taken it.

  Measured in the lab (128², Lava Lamp's settings, 30 s; the oil's centre
  of mass as a share of the height, the lay at 0.35):
    no cooling (Heat Decay alone): up to 0.73 by 12 s and there at 30 s;
    the cool glass from the lamp's own band (0.22 of the height) up: up to
    0.46 at 6 s and down by 10 s, then the pool on the floor turned over
    in itself and never let a blob go (its top always in the cold), 0.29
    at 30 s;
    from 0.35: 0.52 at 6 s, 0.28 at 16 s, 0.39 at 24 s, a shallow cycle;
    from the half: 0.59 at 8 s, 0.31 at 18 s, 0.50 at 30 s, rising
    again: the cycle, about 25 s round. So the half.

  A shortcut, named (PLAN 27f-9g): the glass's temperature is laid by
  height (riding the liquid below LAMP_COOL_FROM, the room's above) rather
  than given a temperature of its own that the liquid warms and the air
  cools (the lumped glass and air of lib/lampBoil.ts), so a lamp run for an
  hour does not warm up as a real one does, and the cool line does not
  move with how hot the lamp runs.
*/
export const KAPPA_WAX = 7e-8;       // m²/s: liquid paraffin, k ≈ 0.16 W/mK over ρc ≈ 780 kg/m³ × 2.9 kJ/kgK
/*
  The fin in metres, 17 mm, is the physics; GLASS_FIN is that length in
  plate widths on the default 0.2 m plate, kept for the readers that work
  in plate units. The lamp's kernel divides the metres by the solver's own
  width (S.dish, PLAN 58-2), so a narrower plate's glass warms a larger
  share of it, as a real one would.
*/
export const GLASS_FIN_METRES = 0.017;
export const GLASS_FIN = GLASS_FIN_METRES / DISH_METRES;
export const LAMP_COOL_FROM = 0.5;
/*
  The warm floor of a lamp (PLAN 27f-9h): the glass over the bulb, in the
  heat's units, and the other end of the gradient the cool top makes.

  Reported: on the owner's machine the lamp's wax rose once and then hung
  ("no second rise from the floor" in a 90 s film), and `npm run lavacycle`
  went red when the wax was made paler. Measured in the lab (128², Lava
  Lamp's settings, a sample every 2 s for 180 s, the oil's centre of mass as
  a share of the height): the paler wax rose to 0.60 at 11 s and hovered at
  0.49 to 0.50 from 22 s on; the wax the check was written on went round
  once or twice and was hovering too by 60 to 80 s, past the 30 s the check
  looked at. The maps showed why. The bulb was a kick of LAMP_HEAT a second
  into the wax alone, in a band over the floor, with the water under it
  left cold. The wax's neutral heat is about 1.3 of the heat's units, so a
  body entering the band was light again within a quarter of a second, long
  before it had sunk through it: the band was a thermostat with the wax
  parked on its upper edge, one weightless slab, the water below it at 0.
  No dial moved it (stronger gravity, a thinner liquid, slower cooling, no
  cooling by the room at all), and it could not have: a body in a liquid
  this thick has no inertia, its speed is its weight at that moment, and a
  system of two such numbers (height, heat) that comes to rest somewhere
  stays there. A lamp goes round on two things the kick did not have. The
  liquid round the wax is warm below and cool above, so a body is lighter
  against it the higher it gets, and it warms slowly, by conduction from the
  floor, so it has sunk all the way down before it is light again.

  So the bulb is what it is in a lamp: it heats the glass floor, and the
  floor heats whatever lies on it, water and wax alike, by the same
  conduction across the gap that the cool glass takes it out by (S.lampCool,
  the wax at its own κ), toward the floor's temperature, over the same fin
  length of glass (GLASS_FIN) up from the floor. LAMP_GLASS is that
  temperature. Measured, the same lab:
    4: up to 0.57, then a swing that dies to 0.34 to 0.40 by 180 s;
    6: down to 0.15 at 8 s (wax laid cold sinks first), 0.60 at 22 s, 0.19
    at 42 s, 0.64 at 56 s, 0.23 at 76 s, 0.60 at 90 s, 0.22 at 108 s, 0.62
    at 122 s, and 0.24 to 0.62 still at 180 s: about 32 s round, in whole
    fat bodies, the water at 2.7 on the floor, 1.0 a quarter of the way
    up, 0.4 in the middle and 0 at the top;
    8: 0.25 to 0.62, 26 s round, the wax torn into more and smaller bodies.
  And the kick kept beside the warm floor (floors of 2, 3 and 4) hovered
  every time: it is the kick that stops the lamp. The projector's own light
  on the wax (LAMP_IRRADIANCE, heatSlots) was left on throughout; with it off and the
  floor at 3 the wax never left the floor.

  The same shortcut as the cool glass's (PLAN 27f-9g): the floor's
  temperature is laid, not computed from a bulb's watts and the air's
  cooling, so Gravity turns the whole lamp on or off and does not dim it.
*/
export const LAMP_GLASS = 6;
/**
 * How far a standing plate's glass draws a water cell's heat down in one
 * step (S.lampCool, writeSim): the gap's slowest conduction mode, π²κ/h²,
 * at the gap the cover holds (metres), times the step's real seconds. The
 * heat a cell keeps is exp(−that), the wax's at its own κ (mixForce).
 */
export function lampCoolOf(gapMetres: number, seconds: number | undefined): number {
  const h = Number.isFinite(gapMetres) ? Math.max(1e-5, gapMetres) : REST_GAP_METRES;
  const s = Number.isFinite(seconds) ? Math.max(0, Math.min(0.1, seconds as number)) : 1 / 60;
  return (Math.PI * Math.PI * KAPPA_WATER * s) / (h * h);
}
/*
  Vorticity confinement's push, as a fraction of the local spin, per step.
  The Swirl dial scales it up to 2 (PLAN 27h-2; fluid.ts holds the top). It
  puts back the spin the grid smooths away, so it keeps an unforced plate
  stirring at today's 1 as at 2; at 2 the stir levels off, feeding itself
  no more than 1 does (`npm run widedials`, 128²: mean speed ×1.02 from step
  300 to 600 at 2, ×1.11 at 1).

  The other dials whose top fluid.ts holds (27h-2). Heat Spread runs to 2:
  199 times water's κ (KAPPA_WATER), past nature for a show, through an
  implicit Jacobi that is stable at any rate; on a fine grid at the top its
  four passes under-converge, spreading the heat less than asked, never
  wrongly. Dye Weight runs to 2, a dye 28% heavier than its liquid
  (dyeDensityContrast, lib/turntable.ts). Pushes Dye runs to 1.2 in the same
  passes: each of a cell's four neighbours takes at most the push's share of
  it (k·max(f − f′, 0) + d·min(f, f′) ≤ k, as d < k), so a pass gives away at
  most 4·DISPLACE_PUSH·s, 0.86 at 1.2, under the 1 where it would overshoot.
  The step's parameters (sim/fluidSimulation.ts, at its size ceiling) bound
  Pushes Dye only at 2; its top is held in fluid.ts.
*/
export const CONFINE = 0.35;
/** Cahn–Hilliard substeps a step for the oil (see the 'mix' stage). */
export const CH_SUBSTEPS = 4;
/*
  Where the oil's mixture stops being able to sit still (its spinodal), as a
  share of oil from either pure liquid: the deep quench of mixMu's free
  energy (wgsl/fluid/capillary.ts, PLAN 38f-2). The old quartic double well
  put it at 0.21, so a smear of oil under a fifth full was stable for ever: a
  rising wax plume's trailing edge, once the carry had spread it, stayed a
  coloured haze. Wax and water mix to parts per million, so their spinodal
  lies within a few per cent of the pure liquids; 0.05 is as near as the
  explicit step allows (the wall's curvature, OIL_WELL / OIL_SPINODAL, sets
  its limit: below).
*/
export const OIL_SPINODAL = 0.05;
/*
  The free energy's slope at the spinodal (its peak), set so the curvature
  between the two spinodals is −1, the old quartic's at half full: the edge's
  width is what it was. The wall's curvature is then OIL_WELL / OIL_SPINODAL =
  9, and the explicit Cahn–Hilliard step on this stencil holds while
  M·dt·(64 + 8 × 9) < 2, M·dt < 0.0147, over the 0.012 the mix stage runs.
*/
export const OIL_WELL = 0.5 - OIL_SPINODAL;
/*
  Film Hold at 1, as a chemical potential: what the water in a film one
  cell thick costs the oil, against the double well's own height and its
  steepest pull. Set in the lab against the packed splodascope plate (npm
  run filmhold) when the well was the quartic (1/16 high, 0.19 at a fifth
  full); the deep well (OIL_WELL, PLAN 38f-2) is 0.11 high and pulls 0.45
  at its spinodal, so the hold is now about 1.3 times that pull, not 3, and
  filmhold still passes 6/6 on it (35 → 29 drops held, no oil made).
*/
export const FILM_MU = 0.6;
/*
  Film Hold at 1, as a push (mixFilm): the force on an edge with another
  edge touching it across the water, as a curvature, in the capillary
  force's own units (σκ∇c̃), so it scales with Oil Tension as the pull it
  answers does. The spurious pull across a film is the curvature of the
  waist the blur reads, up to about one over a cell. On the open thin gap
  and in a bottle the same number is a pressure jump at the film's edge (filmPush,
  wgsl/fluid/capFace.ts).
*/
export const FILM_PUSH = 1.5;
/**
 * Post-rupture van der Waals / capillary bridge pull in units of the oil's own pull σ. While a film is intact
 * (`drainF > 0`) Film Hold's push keeps the drops 4-6 cells apart so `mixSmooth` cannot bridge them; once the
 * drained film ruptures, this pull brings the facing interfaces across that grid gap in ~0.3-0.5 s without
 * depending on `filmHold`. Both are laid at the faces on the open thin gap and in a bottle (filmPush,
 * wgsl/fluid/capFace.ts), and at the cells on a plate sealed lying down and the old plate (`mixFilm`).
 */
export const FILM_RUPTURE_PULL = 2.0;
/*
  The clear film (PLAN §20b, wgsl/film.ts), on a grid of its own.

  FILM_GRID is the prototype's (lace.py, 384²), whose numbers the kernels
  keep, so a hole is the size the prototype found on any solver that grid
  fits in; a smaller solver runs the film on its own grid and tears coarser.

  FILM_MAX is the thickest film Clear Film lays, at 1: the prototype's plateau,
  under the other glass's 0.9. FILM_RATE is the film's own time a second of the
  show. The prototype's lace took about five units, so at 0.15 a thin film
  (0.3 of the gap) tears in a second or two over the dust and a thick one
  (0.8) holds for twenty seconds and more, which is the pace a real film
  dewets at on a light show's dish. FILM_DT is the explicit step's limit
  (2 / M(64σ + 8·wall) is 2.6e-4 at the film's stiffest, see filmUpdate), so
  a second takes 0.15 / 2.2e-4 ≈ 680 substeps, twelve a frame at 60 frames;
  a slow frame takes no more than FILM_SUBSTEPS and the film runs slower
  rather than unstable. On a thin gap the flow carries it in the colour's
  planned substeps (fluid/filmCarry.ts, PLAN 19ak-43f); FILM_CARRY substeps
  only on a plate with no plan.
*/
export const FILM_GRID = 384;
export const FILM_MAX = 0.86;
export const FILM_RATE = 0.15;
export const FILM_DT = 2.2e-4;
export const FILM_SUBSTEPS = 12;
export const FILM_CARRY = 2;
/** The precursor film the glass keeps wet, as in wgsl/film.ts (F_HP): no film is laid thinner. */
export const FILM_HP = 0.06;
/** Liesegang's inner electrolyte, spread evenly through the gel. */
export const LIES_B0 = 0.2;
/*
  The ferrofluid maze (see phaseMu, mazeForce). Its period, in plate widths:
  set from the field's own stability analysis rather than tuned, so the maze
  is the same size on every grid. For the Ohta–Kawasaki energy with a
  screened repulsion α/(k² + m²) and unit surface stiffness, the fastest
  growing wavenumber is k*² = √α − m²; so from the period wanted, k*, then
  m = 0.4 k* (a screening longer than a stripe, shorter than a pool) and
  α = (k*² + m²)².
*/
export const MAZE_PERIOD = 0.045;
/*
  How much finer Maze Detail can make it: at 1 the period is a third of
  MAZE_PERIOD, 0.015 of the plate.

  The owner's references (Chemical Bouillon's ferrofluid films) run fingers
  about a sixtieth of the frame wide, and MAZE_PERIOD drew them two to three
  times wider than that in the lab. It stays the default because every look
  made so far was made with it. It cannot just be made smaller, though,
  because of the twelve-cell floor in step(): a period is only as fine as the
  grid can hold, and turning Detail up on a smaller grid stops at the floor
  rather than washing the stripes out to grey. Where it stops, by grid
  (qualityLadder in lib/platform.ts): 256² at 0 (the default is already at
  the floor there), 384² at 0.33, 512² at 0.59, 768² at 0.96, and only 1024²
  reaches 0.015. The hosted site tops out at 512², so there the top two
  fifths of the slider do nothing; the other way, mapping the slider onto
  what each grid can hold, would give each machine a different maze for the
  same setting, which is what the constant period was chosen to avoid. The
  step from default to finest is geometric, so each part of the slider
  changes the size by the same ratio.
*/
export const MAZE_FINEST = 3;
/*
  How hard the maze's own potential moves the liquid, in plate widths a
  second per unit of its gradient (per cell). From the lab at 256²: drops
  turn to starfish in two seconds and to a branched maze in eight; the
  experiments give a second or a few for a viscous Hele-Shaw maze. Scaled
  by the grid over 256: at a given Maze Detail the maze is the same size in
  the plate on every grid, so on a finer one its potential changes less per
  cell. Maze Detail itself is not scaled for: a finer maze has the sharper
  force per cell, and it forms faster for it (its growth goes as the
  wavenumber to the fourth). The step's motion stays capped at MAGNET_CELLS
  a step, and `npm run maze` finds no grid printed through the black at
  Detail 0.5 on 512²; a 768² or 1024² plate at full Detail is only judged by
  eye (docs/judging.md).
*/
export const MAZE_GAIN = 2;
/*
  The share of the maze's field that is uniform (a coil under the whole plate);
  the hand magnet adds the rest where it is. Set to 1 because `mazePeriod`
  (`wgsl/fluid/labyrinth.ts`) and `mazeBond.ts` compute the Bond-number period
  from the coil's full field `COIL_TESLA * ferroLabyrinth`; holding `chi` to
  0.45 everywhere outside the magnet left the repulsion less than half the
  strength that period assumes, widening the equilibrium walls and letting
  domains coarsen (PLAN 9h).
*/
export const MAZE_UNIFORM = 1;
/*
  A magnet close enough to stand the ferrofluid up into spikes (the Magnet
  tool pressed under the glass; wgsl/spikes.ts has why and where, and
  spikesOnAxis how far into them a magnet is). What changes under them,
  each ramped in with the spikes so a magnet brought up slowly (Magnet
  Height on a fader) never steps:

  The magnet's pull at half, where there is a maze field: at full it held
  the pool packed round under the magnet, the one round blob that was
  reported, and the domes need the liquid to be able to spread out between
  them. The maze's flow at twice: it is what carries the liquid into the
  domes and out of the valleys (mazeForce, from μ); at the maze's own gain
  the pool had barely begun to part after four seconds. Both were chosen by
  rendering the lab's Magnet Garden with the magnet held, pull 1 and 0.5,
  flow 1, 2 and 4: at pull 1 the domes stayed packed in one raspberry, and
  at four times the flow the pool thinned to grey, the plate past half full
  falling from 8.6% to 7.3% in five seconds on 384². Without a maze field
  (the Magnet on Classic, which pours ferrofluid to gather) the pull stays
  whole: gathering along the hand is what `npm run magnet` holds that tool
  to, and the domes were only tuned on the ferrofluid looks.

  The half was a tuning, not physics: a magnet's pull on a ferrofluid does
  not weaken because peaks have formed. It stood in for what the model
  lacked, a layer that can stand taller than full: a real Rosensweig peak
  rises out of the layer and draws the liquid from the valleys into it,
  while the plate's was capped at full, so a pool pulled together could
  only spread sideways and the domes stood shoulder to shoulder, the gaps
  between them 16% of the plate near the magnet (PLAN.md §9f, `npm run
  domes`). That layer is now there (PLAN §9t, src/gpu/standing.ts), and
  both these act only past its window: under it the film shapes the layer
  and the plate's pull and maze flow step aside (STAND_ASIDE), the flow
  carrying only the layer's mean there (wgsl/fluid.ts, carried).
  What is left of them is the ring between the window (0.083 of the plate
  from the magnet on 384², fading out by 0.125) and the spikes' reach
  (0.155), where they still carry the pool's edge in and the fingers out
  (9i), and the values are the ones those were judged with. Whether that
  ring wants them now is PLAN 9t's question for a look on the Mac.
*/
export const SPIKE_PULL = 0.5;
export const SPIKE_FLOW = 2;
/*
  Past the spikes, fingers (PLAN.md §9i, `npm run fingers`). A pool bigger
  than the spikes' reach stayed round past them: the maze's repulsion was
  screened at the look's own reach, and a dipole's field reaches a long
  way. So under the hand's magnet the maze field is at least as strong as
  its spikes (field, in step), and pushes from further.

  HAND_SCREEN: how far the push reaches, as the screening's share of the
  maze's wavenumber squared (0.16 for the look's own maze, which sets its
  period: m = 0.4 k*). A pool pushed only from within five cells of each
  point had its edge wrinkle and stop; from four times as far (0.04) it
  goes out in fingers. The repulsion α is set with it so the fastest
  wavelength stays the maze's: k*² = √α − m², so √α = (1 + share) k*².

  Only on a look with a Labyrinth. The first version gave the hand's magnet
  this field on every look, Classic too, with the pull eased so the edge
  could get out; on the Mac `npm run ferro` then found a close magnet on
  Classic no longer gathered scattered drops, which is that tool's job
  there, and with the pull whole Classic's fingers came out grey (7, 1, 0
  and 0 on the four circles of `npm run fingers`). Classic is left as it
  was; fingering it is PLAN.md §9o.
*/
export const HAND_SCREEN = 0.04;
/** The reactions' own grids (see gridSplat). */
export const BZ_GRID = 256;
/*
  The Oregonator's own time a second of show (the bz stage). A real dish of
  ferroin BZ turns its spirals once in tens of seconds and its waves crawl a
  few millimetres a minute. The reaction ran twelve steps of 0.01 a solver
  step, 7.2 of its units a second at sixty steps, and one turn of the model's
  spiral is 5.3 units (the lab: the oxidised catalyst at a point peaked every
  0.73 s; the showreel saw blue rings pulse every 0.75 s, a metronome). At
  0.26 a turn takes 20 s, the quick end of a real dish. The shortcut, named:
  the model's wavelength is a fifth of the plate, so the plate is a patch of
  the dish about 6 mm across, as under a magnifier, and at the real period
  its waves cross it at the real speed for their wavelength (about 0.01 of
  the plate a second). On the show's clock (seconds a step), not a count of
  steps, so the governor's step rate does not change the chemistry's.
*/
export const BZ_PER_SECOND = 0.26;
/*
  The grid the reaction's diffusion lengths are given on (stepChemistry): the
  middle rung, so the coral and the print keep about the size the looks were
  judged at on the Mac, now on every rung. CHEM_STABLE is the explicit step's
  D·dt with headroom under its 1/4, and CHEM_MOST caps a frame's substeps,
  past which the reaction grows more slowly rather than costing more.
*/
export const CHEM_REF = 384;
export const CHEM_STABLE = 0.2;
export const CHEM_MOST = 24;
export const LIES_GRID = 128;
export const CURRENT_ITERS = 10;
/*
  The spun dish's swirl (spinSwirl, PLAN.md §22).

  It runs while the dish and its liquid are moving against each other, or
  the liquid is turning fast enough to be a centrifuge, and then for five of
  the slowest drag times the plate can have (its widest gap, the look's own
  liquid) so what it made dies away rather than stopping dead; then its field
  is emptied and it stops. A plate nobody spins never runs it.

  The two thresholds are where it stops being visible. The dish against its
  liquid: at 1e-3 rad/s the swirl at the rim is under 5e-4 plate widths a
  second, a cell of 768 in three seconds, for as long as the lag lasts. The
  centrifuge: at 0.05 rad/s water's drift outward is 3e-4 plate widths a
  second at the rim with the heaviest dye. Since 22h (#252) the look's own
  turning is on the same dish, so a look with music routed to rotation sways
  its dish under its liquid and runs the swirl on most steps while it plays
  (PLAN 22k: what that costs, `npm run swirlcost`), and since 22j (#261)
  a look whose motor turns its liquid past the centrifuge's floor runs it on
  every step; a look nobody turns leaves both at exactly zero.
*/
export const SWIRL_DISH_MIN = 1e-3;
export const SWIRL_SPIN_MIN = 0.05;
/** The oil's density under the look's liquid, Δρ/ρ (lib/turntable.ts, dyeDensityContrast's note). */
export const SPIN_OIL_LIGHT = 0.12;
export const SQUEEZE_SWEEPS = 5;
export const VISC_ITERS = 4;
/*
  How much of the grid's checkerboard the dye loses a step, the diffusion's
  share included (dampGrid). A twentieth: the grating the closeup showed is
  gone in a second (4% of it left at sixty steps), and on a pressed plate
  what the presses grow is held to a fifth of what it reaches without.
  The price is the finest diagonal the liquid draws for itself: ripple four
  cells across at 45° keeps 81% over the same second, six cells 98%, and
  anything along the grid all of it. Stronger clears faster and softens
  those more; this clears what a look already has before an audience
  notices it going.

  The old plate's only (PLAN 18a-8b). The pass was written for a checkerboard
  the flow kept laying: the thin solve's cells held a velocity mode its
  pressure never saw, and the carries rode it into the colour. Since 18a-8
  (#1022) the faces are the thin flow's state and that mode is gone (`npm run
  gridnull`: 0.93 of a laid checkerboard kept after a step, now 4e-8), so on a
  thin gap, where every look opens, the step runs no pass. Asked on grating's
  pressed plate with Thin Gap on (`npm run grating`, section 7), the dye's band
  within 0.2π of the checkerboard after ten seconds of pushes and presses reads
  2.94e-3 of the dye with no pass and 2.85e-3 with this one forced on: 1.03,
  the moving fronts' own edges either way, where the old plate reads 0.64 and
  grows 6.33e-3 with none. What the pass still cost there was the liquid's
  finest diagonals (texture four cells across kept 0.82 of itself over a
  second, 0.99 without) and three full-grid passes a step on the dye, three
  more on the oil's (`npm run stages`' `dye grid`, 3 to 9% of a layer's step on
  Metal at 18m-5). The colour on a thin gap now loses its fine pattern only to
  its own diffusion, as a real liquid's does. The old plate's collocated
  projection still lays the checkerboard (gridnull's control keeps 0.84 of
  it), so the pass stays there.
*/
export const GRID_DAMP = 0.05;
/** The CPU solver's hard speed limit, in plate units per unit time. */
export const MAX_SPEED = 0.002;
/*
  The plate as a Hele-Shaw cell (PLAN §18a, wgsl/thinGap.ts): its real size.

  The drag between two glasses is 12ν/h², which needs the gap in metres.
  The plate is a clock glass of about eight inches, 0.2 m, on an overhead
  projector's stage, and the glasses are 2 mm apart in the middle at rest
  (lib/turntable.ts DISH_GAP_METRES, PLAN 38r: it was 6 mm). The gap field
  is in gap units, 0.03 at rest (REST_GAP), so the tightest the squeeze
  allows (0.004) is 0.27 mm; a field value is a length only through
  GAP_METRES, metres per unit, never through the plate's width. The same
  0.03 is the unit the mobility is written in, so M is about c on an open
  plate. The turntable's dish, because hsPrep reads the clear liquid's
  viscosity back out of 12ν/G² with that G (PLAN 18d) and the two must agree.
*/
export const PLATE_METRES = DISH_METRES;
/*
  PLATE_METRES is now the default of a value each solver carries
  (FluidCore.dishMetres, PLAN 58-2), not the one width every pass reads:
  a pass inside the solver reads `this.dishMetres`, and a function here that
  turns a real quantity into cells takes the width as its last argument,
  PLATE_METRES when left out, so every caller outside the solver (the lab's
  checks, the harnesses, the render side, which still draws the 0.2 m plate
  until PLAN 58-2b) reads the same number it always did.

  dishMetresOf is the one gate a width passes. Anything not a finite
  positive length, and anything outside 5 mm to 1 m, comes back as the
  default: a solver is never made at a width the kernels were not meant to
  see. The narrowest a clock glass's patch can sensibly be is a few
  capillary lengths of water (2.7 mm), so 5 mm; the widest is a tray a
  projector cannot light past, so 1 m. Macro's 25 mm (PLAN 58-3) sits
  inside, as does the Regular plate's 0.2 m.
*/
export const DISH_LEAST_METRES = 0.005;
export const DISH_MOST_METRES = 1;
export function dishMetresOf(metres: number | undefined): number {
  if (typeof metres !== 'number' || !Number.isFinite(metres)) return PLATE_METRES;
  if (metres < DISH_LEAST_METRES || metres > DISH_MOST_METRES) return PLATE_METRES;
  return metres;
}
/*
  Water's capillary length, √(σ/ρg) with σ = 72.8 mN/m (lib/liquidProps.ts
  WATER_SIGMA), is 2.72 mm: the distance over which surface tension beats
  gravity, the size of a meniscus's rise against a wall and of the neck a
  drop pinches through. capillaryCells is how many of a solver's cells it
  spans, the one number that says whether a grid can draw those things at
  all. The 0.2 m plate on its 192 grid gives 2.6 cells, which is why a
  zoomed Regular plate shows no meniscus; a 25 mm Macro field on the same
  grid gives 20.9 (PLAN 58-2's pass mark, `npm run dishsize`).
*/
export const WATER_CAPILLARY_METRES = Math.sqrt(WATER_SIGMA / (1000 * 9.81)); // water's 1000 kg/m³ written out: LIQUID_DENSITY is declared further down, and a const read before its line throws
export function capillaryCells(n: number, plate = PLATE_METRES): number {
  return WATER_CAPILLARY_METRES / (plate / Math.max(1, n));
}
export const REST_GAP = DISH_REST_GAP;
/** The rest gap in metres (2 mm), and metres per unit of the gap field. */
export const REST_GAP_METRES = DISH_GAP_METRES;
export const GAP_METRES = DISH_GAP_FIELD_METRES;
// The film a full press leaves, as a share of the rest gap (PLAN 38l): lib/sheet.ts owns it, since the rhythm sheet takes the same suction cell by cell.
export { STEFAN_FILM } from '../../lib/sheet';
/*
  Real molecular diffusion of food dye in water (PLAN 18h).
  Audit correction: the old Jacobi diffusion rate at default 0.0002 measured an
  effective D ≈ 1.7e-5 m²/s in the lab (~40,000× real food dye in water ~4e-10 m²/s,
  not "about 1000×").
*/
export const D_MOLECULAR = 4.0e-10; // m²/s
/*
  Thermal diffusivity of water (PLAN 18h): kappa ≈ 1.4e-7 m²/s (Lewis number
  Le ≈ 350 against dye). Heat gets its own physical diffusivity so the 12
  presets with diffusionRate at 0 still spread heat.
*/
export const KAPPA_WATER = 1.4e-7; // m²/s
/*
  The forces' own physics on a thin gap (PLAN 18a-2, wgsl/thinGap.ts's
  hsBody, hsPrep and hsDivergence).

  The reference liquid: the default Thickness, the one every look's forces
  were tuned on. A body force is read as the speed it drives this liquid to
  at the rest gap, so on the default Thickness nothing moves differently,
  and on any other the liquid answers as its viscosity says (hsPrep).
*/
export const NU_REF = thinGapViscosity(THIN_GAP_THICKNESS);
/*
  Hold Apart: the tension between two waters that differ only in their dye
  (PLAN 18d-6, forcesB in wgsl/fluid/forces.ts has the stress).

  What was there: a push between unlike colours, sized by two dials at once
  (Polarity times Blob Surface Tension, 0.02 or so in every look), written
  as a step's velocity along the gradient of the squared colour difference.
  Two dyes in the same water are one liquid. They have no interface to
  carry a tension, and they mix: by the dye's own diffusion (D_MOLECULAR
  below, 4e-10 m²/s) and by the flow folding one into the other, the light
  through both taken out band by band (the plate's Beer–Lambert sum). So
  the real number is nothing, and that is the dial's 0 and every look's
  default (the owner, 2026-11-27: dyes mix as real dyes do, with a Hold
  Apart dial past real).

  Not quite nothing, which is where the dial's law comes from. A steep
  change of composition in one liquid does carry a stress while it lasts,
  K(|∇c|² I − ∇c⊗∇c) (Korteweg 1901; Joseph 1990): tension along the edge
  and none across it, K∫|∇c|² dn of it in all, falling as the edge spreads.
  Measured between glycerine and water it is about half a millinewton a metre on a
  fresh edge (Petitjeans and Maxworthy 1996), and it goes as the square of the
  difference, so between two dilute dyes in the same water (a per cent or
  less of dye) it is some 1e-7 N/m: a millionth of what the dial's 1 lays.
  The dial scales that stress and nothing else, so past 0 the colours
  behave as two liquids that will not quite mix: an edge between them
  pulls itself short, a pool rounds, a filament draws back, and an edge
  that has blurred holds less than a sharp one.

  HOLD_APART_SIGMA is the tension a sharp step of one unit of absorbance
  carries at the dial's 1, in N/m: 0.025, a cooking oil's against water,
  which is also what Oil Tension lays at its 1 (OIL_TENSION_GAP worked back
  through the same mobility is 0.024). The grid cannot hold the real edge
  between two streams of dye (micrometres to a tenth of a millimetre), and
  the few cells it does hold are too sharp to difference, so the stress is
  read from a blurred copy of the dye on a grid of its own (holdSoft,
  holdStress and forcesB in wgsl/fluid/forces.ts say what the dye's own
  cells cost), and K is set for that blur as a diffuse-interface model's
  is for its edge: a sharp step blurred to a Gaussian of width b carries
  K/(2√π·b) per unit squared, so K = 2√π·b·σ. HOLD_APART_FINE is that
  grid's cells to a logical cell, 2, so half a millimetre each on any
  solver grid. HOLD_APART_BLUR is b in those cells: a five-tap binomial a
  cell apart and another HOLD_APART_WIDER cells apart, √(1 + 3²), which is
  1.6 mm on the plate. Both were measured against a straight edge leaning
  across the grid, which a tension must leave alone: the false flow along
  it is the stencil's error and falls with the blur's width in cells, 27%
  of the flow that rounds a pool at one cell, 9.5% at one and a half, 1.8%
  at 2.2 and 0.9% at these 3.2 (`npm run forces` 6 asks for under 2%). An
  edge already wider than the blur carries less, and a pool or a filament
  narrower than it carries less too. Read as a speed through the gap's mobility h²/12μ at the
  reference liquid (NU_REF, as every force on the thin gap is; hsPrep
  gives each liquid its own), and by the cover's h² on a live cover
  (coverH2).

  HOLD_APART_CELLS is the most it may move the liquid in a step, in cells,
  as OIL_CELLS is the oil's: the stress goes as the square of the step, and
  a pool poured to the dye's cap beside clear water would ask for sixty
  times a unit step's.
*/
export const HOLD_APART_SIGMA = 0.025;
export const HOLD_APART_FINE = 2;
export const HOLD_APART_WIDER = 3;
export const HOLD_APART_BLUR = Math.sqrt(1 + HOLD_APART_WIDER * HOLD_APART_WIDER);
export const HOLD_APART_CELLS = 0.5;
/**
 * Hold Apart's stress coefficient for a step (`S.tension`), for gradients taken in the stress's own cells (`HOLD_APART_FINE` to a logical one): the dial (0 real, 1 an
 * oil's tension across a sharp unit step of dye), the cover's h² (1 at the rest gap), seconds over the step's
 * displacement, and the logical grid (the stress's own is worked out from it here).
 */
export function holdApartPull(holdApart: number, coverH2: number, perSecond: number, logical: number, plate = PLATE_METRES): number {
  const dial = Number.isFinite(holdApart) ? Math.max(0, Math.min(1, holdApart)) : 0;
  if (dial <= 0) return 0;
  const mobility = (REST_GAP_METRES * REST_GAP_METRES) / (12 * NU_REF * LIQUID_DENSITY);
  const cells = logical * HOLD_APART_FINE;
  return dial * 2 * Math.sqrt(Math.PI) * HOLD_APART_BLUR * HOLD_APART_SIGMA * (mobility / (plate ** 3)) * coverH2 * perSecond * cells * cells;
}
/*
  Rain Drip's weight: the speed a unit of dye over the plate's mean drives
  the reference liquid to at the rest gap, per unit of the slider, in the
  flow's per-step speeds. Set so a pool of colour falls as fast as it did on
  the thin gap before (lab, Rain Drip 0.5, a pool of 1: 0.079 against
  0.083), where it fell because the whole plate slid downhill out of the
  dish at 0.092 round it; now it falls through clear liquid that rises past
  it (the plate's mean 0.001). Measured by hand in the lab against main;
  `npm run forces` holds the physics, not this number. Linear in the dye, as
  Boussinesq weight is (the mix's Dye Weight saturates with a tanh): a pool
  poured thick, up to the dye's cap of 6, is that much heavier and falls
  that much faster.
*/
export const DRIP_WEIGHT = 0.5;
/**
  Rain Drip as the solver reads it: the look's dial times how far the plate is
  tipped (Gravity, plateUpright, 0 flat to 1 on the wall). The in-plane share
  of gravity is g sin θ, so a level plate has none and heavy dye there only
  slumps (hsBody); it fell down a flat plate in every look that set it (PLAN
  38u-12). A plate rocked by a hand has its own weight in the rock's term.
*/
export const dripOf = (p: { drip?: number; plateUpright?: number }): number => {
  const d = Number.isFinite(p.drip) ? (p.drip as number) : 0;
  const u = Number.isFinite(p.plateUpright) ? Math.max(0, Math.min(1, p.plateUpright as number)) : 0;
  return d * u;
};
/** The thin gap's body-force weight of Rain Drip: DRIP_WEIGHT per unit of dripOf, nothing under 0.01. */
export const dripWeightOf = (p: { drip?: number; plateUpright?: number }): number => (dripOf(p) > 0.01 ? DRIP_WEIGHT * dripOf(p) : 0);
/*
  Updraft's shear, over the old push it is made from. The old push was only
  on the colour, and a pool pushed while the clear liquid round it is not
  goes at about half the push (Darcy's: the liquid round it has to get out
  of its way); the draught's shear is on all of it, so it is halved to move
  a pool as fast as it went (lab, by hand against main: a pool 0.0179 at
  the full push against 0.0096 before).
*/
export const AIR_SHEAR = 0.5;
/*
  Plate Rock's tilt, as the dye's weight down the tilted plate (PLAN 27a).

  A hand rocking the clock glass tips the plate a few degrees. Flat on the
  projector gravity is straight through the glass and moves nothing; tipped
  by θ it has g·sinθ in the plate, and between two glasses a liquid denser
  than the one round it slides downhill at Darcy's speed h²Δρ g sinθ / 12μ
  while the lighter one rises past it. A plate of one liquid evenly coloured
  does not move at all (no weight is heavier than its neighbour): what moves
  is the colour, where it is thicker than the plate's mean.

  It went through the half-resolution current as a stir, × 0.2 of the
  spring's swing and × tanh of the dye over the mean, and was capped there
  with everything else the current carries. Measured in the lab on a thin
  gap at the default Speed (dt 0.003), forty pools of colour rocked at
  0.9 Hz at the most the app ever handed it: the picture differed from the
  same plate left still by 0.024 at most over two seconds (the dye's L1
  change against its total), where Turbulence at 0.5 moves it 0.72. Plate
  Rock was a dial that did nothing a person could see.

  So on a thin gap it is a body force in `hsBody`, with Rain Drip's
  heavy colour: `rock` is the plate's tilt (sinθ: the app's spring at
  full Plate Rock swings to about 0.2 on a strong kick, twelve degrees,
  which a hand on a clock glass does), and ROCK_FALL is how fast a unit of
  dye over the mean falls on a plate stood straight up, in the flow's
  per-step speeds, read against the reference liquid as every body force
  is. Its size: dyed water in a light mineral oil (Δρ about 150 kg/m³) in
  the plate's 2 mm middle, tipped fifteen degrees, would slide at about 3%
  of the plate a second (it was a quarter in the 6 mm gap the plate had
  before PLAN 38r: Darcy goes as h²); colour in the same liquid (Δρ of ten
  or so) at a fifteenth of that. ROCK_FALL puts a pool at 0.73 in the flow's
  speeds at twelve degrees (`npm run rides`), about 6% of the plate a second
  at the default Speed, so a kick at full Plate Rock swings a pool a few
  percent of the plate and the spring brings it back: about twice what
  dyed water would do in a real 2 mm sandwich, which is a dial past nature
  (the owner, 10-30: settings may ramp past real, on the real law). Kept
  where the looks were tuned rather than cut to the real speed, at which a
  rocked plate barely moves. With forty
  pools rocked as the app rocks them the colour moved 0.43 against 0.028
  before, where a look's own stir moves it 0.79.

  That was on the 6 mm gap. Its 12 is a weight through Darcy's h² as the
  oil's lift is (OIL_LIFT, which carries REST_GAP_METRES²), so it carries the
  gap's h² too: held at 12 on the 2 mm gap the colour's weight stood nine
  times its old share against the oil's lift, a dye as heavy against the oil
  as Δρ 400 kg/m³ (dyed water is 150), and Clock Glass's coloured lens rose at
  21% of a plain one's (`npm run oillift`, bar 80%). On 2 mm a rocked pool
  slides a ninth as far, as a real sandwich does; a look that wants the old
  swing turns Plate Rock past real (PLAN 38r-3, 38r-8).
*/
export const ROCK_FALL = 12 * (DISH_GAP_METRES / 0.006) ** 2;
/*
  The oil rising up the same tipped plate (PLAN 27f-5, hsBody). Unlike the
  colour's weight this is not tuned: a light mineral oil is 12% lighter than
  the water (SPIN_OIL_LIGHT, the centrifuge's own), and between two glasses a
  column of it, tipped by θ, rises through the reference liquid at Darcy's
  Δρ g sinθ h₀² / 12μ_ref at the rest gap, which is how hsPrep reads a body
  force: 2 mm, 22 cSt, so 1.8 cm/s per unit of sinθ (it was 0.16 m/s in the
  6 mm gap before PLAN 38r), a column's speed with nothing round it to push
  aside. A round lens has the water to push round
  it (in a liquid of its own thickness it goes at half that, Hele-Shaw's
  inclusion), and on the default Plate Rock's leans of a few degrees it rises
  a fraction of a millimetre a lean. This is that free speed in m/s per unit sinθ; the
  step turns it into the flow's per-step speed as the breath's is turned.
  `npm run oillift` measures the lens against the same formula worked out in
  SI there, and the frame against moving.
*/
/*
  The grid the oil's lift is relaxed on (hsLiftSource, hsLiftRelax): the
  solver's own, up to LIFT_MOST on a side, coarser past it (a 384 or 512
  plate). Half the side was tried, a quarter the cells: Ψ is one integration
  smoother than the oil's edge, but a lens of the plate's usual size is only
  four of those cells across its radius, and in the lab a lens rose at 91% of
  the speed Darcy gives its own soft edge, against 97% on the solver's grid.
  The cost is the sweeps, LIFT_SWEEPS a step of over-relaxed red-black
  Gauss–Seidel, warm from the last step, which keep up with an oil that
  moves a few millimetres a lean: from cold, at the grid's best ω, about 200
  sweeps on a 192 plate, a third of a second of rocking. Short of converged
  it is still a closed circulation, a lens a little slow and never the frame.
*/
export const LIFT_MOST = 256;
export const LIFT_SWEEPS = 8;
/*
  Built behind the show with them: the sealed bottle's source and flow
  (PLAN 27f-9, wgsl/fluid/seal.ts), which relax on hsLiftRelax with buffers
  of their own. A standing plate lays its weight on the open rim until they
  are in (sealReady), as it always did.
*/
export const SEAL_KERNEL_NAMES = ['sealSource', 'hsLiftRelax', 'sealFlow'];
/*
  And Turbulence's stir on the thin gap (PLAN 18a-25, wgsl/fluid/stir.ts),
  relaxed on hsLiftRelax too: until they are in (stirReady) the thin gap is
  not stirred, rather than stirred out through its open rim. With it the
  momentum carry's own solve, which runs only beside the stir (PLAN 62-2f,
  carryMomentum in cover.ts).
*/
const CARRY_CLOSE_NAMES = ['carrySource', 'carryLevel', 'carryTail', 'carryFlow'];
export const STIR_KERNEL_NAMES = ['stirSource', 'hsLiftRelax', 'stirFlow', ...CARRY_CLOSE_NAMES];
export const LIFT_KERNELS = ['hsLiftSource', 'hsLiftRelax', 'hsLiftRelaxOil', 'sealSource', 'sealFlow', 'stirSource', 'stirFlow', ...CARRY_CLOSE_NAMES];
/*
  The oil's own kinematic viscosity, from Oil Thickness (PLAN 38w-31): the
  same log scale as the clear liquid's Thickness, 10^(3t) times water's, so
  0 is water and 1 is glycerine. Left out it is OIL_THICKNESS, the light
  mineral oil at 50 mm²/s (lib/turntable.ts OIL_NU) that every oil look was
  built on. Not every oil is that one, and the one that showed it was the
  lava lamp's: #946 gave the oil bodies their own drag, at fifty, and Lava
  Lamp's wax, which is molten paraffin, stopped sinking (`npm run lavawax`:
  77% of the cold wax stayed up for 3 s, 49% before). Molten paraffin is
  about 9 mm²/s at a lamp's 60 °C, 7 at 70 °C and 4 at 100 °C (Anton Paar's
  table; ExxonMobil's Prowax 610 sheet gives 3.5 to 4.5 at 100 °C), so a
  lamp's wax is about a sixth as thick as the mineral oil, thinner than the
  default clear liquid (22 mm²/s), and a Hele-Shaw drop of it rides the
  flow at 2/(1 + λ) of its speed with λ about 0.35, not 1.9. The heat
  thins both liquids together on top of this (hsPrep's tempVisc, 2% a
  degree, close to paraffin's own 2.2%).
*/
// The default is written log10(50)/3 here and in types.ts alike, so it is the same double, and that
// double (or a key left out) gives back OIL_NU itself, not 10^(3t)'s 4.9999999999999990e-5: every
// look that never names the key keeps the ln B it had before this setting, to the last bit.
export const OIL_THICKNESS = Math.log10(50) / 3;
export const oilNuOf = (t?: number) => !Number.isFinite(t) || t === OIL_THICKNESS ? OIL_NU : thicknessViscosity(Math.max(0, Math.min(1, t as number)));
/*
  ln B, the oil's drag over the plate's clear liquid at viscosity nu (hsPrep's
  oilBody, PLAN 27f-7), for an oil of Oil Thickness t: the oil lift's
  circulation relaxes with B on its faces (hsLiftRelaxOil), so that what
  hsPrep's drag divides out it laid in first. Over water (nu = 1e-6) it is
  the Sim's oilVisc, which hsPrep's oilBody takes the clear liquid's off.
*/
export const oilBodyLn = (nu: number, t?: number) => Math.log((1 - SPIN_OIL_LIGHT) * oilNuOf(t) / nu);
export function liftGrid(n: number): number { return Math.max(2, 2 * Math.floor(Math.min(LIFT_MOST, n) / 2)); }
export const OIL_LIFT = SPIN_OIL_LIGHT * 9.81 * REST_GAP_METRES ** 2 / (12 * NU_REF);
/*
  A bottle's heavy liquid sliding down the same tipped plate (PLAN 15e-10,
  15e-12, hsLiftSource / hsBody in wgsl/thinGap.ts). The law is the oil's lift with the sign
  and the density its own: a column whose density is ρ(1 + w) in a plate of
  the reference liquid, tipped by θ, feels w ρ g sinθ more than the liquid
  round it, and between two glasses that weight drives it at Darcy's
  w g sinθ h₀² / 12ν_ref at the rest gap, which is how hsPrep reads a body
  force. This is that speed in m/s per unit of w and of sinθ: 2 mm, 22 cSt,
  about 0.15 m/s, so a syrup (w 0.35) tipped twelve degrees would go at
  1.1 cm/s with nothing round it to push aside, before its own viscosity
  (the species field, 18d) and the water it has to push round it (half, for
  a drop as thin as the water; 2/(1 + λ) of that for one λ times thicker)
  take their share. Not tuned: the liquids' field carries w as each
  bottle's `weight` (bottles.ts, about its density less one), and the step
  turns this into the flow's per-step speed as the breath's and the lift's
  are turned.
*/
export const LIQUID_FALL = 9.81 * REST_GAP_METRES ** 2 / (12 * NU_REF);
/*
  A drop of ink slumping under its own weight on a level plate (PLAN 18m,
  wgsl/slump.ts has the physics).

  DYE_LAYER is how deep a layer of the dyed liquid one unit of dye is, in
  metres: the plate stores an amount of dye per cell, and the current's flux
  goes as the cube of a depth. Set by volume, from the drop the audit and
  `npm run slump` lay: the lab's soft disc 0.04 of the plate across in
  radius at 1.4 units in its middle (8 mm on the 0.2 m plate) holds
  1.4·πr²/2 = 1.41e-4 unit·m², and a drop from a dropper is 0.05 mL (twenty
  to the millilitre), so a unit is 5e-8/1.41e-4 = 0.36 mm of the liquid. The
  dye's cap of six units is then 2.1 mm, a little more than the plate's 2 mm
  middle (PLAN 38r; it was a third of the 6 mm gap before): a pool poured
  that thick is a column from glass to glass, which slumps only as it thins
  (wgsl/slump.ts, the exchange flow's (1 − η/b)³), and a look's pale wash of a few tenths a film a tenth of a millimetre deep,
  which (at the cube) barely moves: pools slump, washes and threads stay.
*/
export const DYE_LAYER = 3.55e-4;
/*
  The implicit slump's plan (wgsl/slump.ts, "The step", "And the
  substeps"; fluid/slump.ts, PLAN 18m-1a). The step is backward Euler, stable
  at any rate, so these are for accuracy, not stability. SLUMP_COURANT is how
  many cells the fastest face may move in a substep (the slower of its
  viscous rate and its Froude front, as a face is held; on the default
  light-oil Thickness the viscous one): with lagged K a
  pool at the dye's cap drains a cell a substep from its edge in, so one cell
  a substep is a drain that runs at the front's own speed on every plate.
  At 1024² with Dye Weight 1 at 60 Hz the front's Courant number is 2.75 a
  frame (u_f = 0.032 m/s at half the 2 mm gap), so three substeps; one at
  256² and 512² with food colouring. SLUMP_SUBSTEPS caps a long frame (the
  step's seconds are held to 0.1): six times the substeps a 60 Hz frame wants
  at 1024² would be 17, and past the cap a substep crosses more than a cell,
  which slows the drain and nothing else. SLUMP_SWEEPS caps the red-black
  sweeps a substep, planned as 2a + 2 from the largest face rate a (four at
  the least: six at 256² with Dye Weight 1, nine at 512², the cap at 768²
  and 1024², where a is about nine a substep). In the CPU model of the
  kernels the deep pool of `npm run slump` 12 leaves 3.8e-6 of its L2 as
  residual at 256², 2.7e-5 at 1024², and at most 2.9e-4 of its dye on the
  checkerboard (the bar is 1e-3). The fluxes are taken from what the sweeps
  reached, so a residual moves the dye a hair less far, never makes or
  loses any.
*/
export const SLUMP_COURANT = 1;
export const SLUMP_SUBSTEPS = 8;
export const SLUMP_SWEEPS = 12;
/** The Froude number for a gravity current front in the slumping regime (Huppert and Simpson 1980). */
export const FROUDE_FRONT = 1.19;
/** The dye's cap per cell (decayDye), the deepest layer the slump has to be ready for. */
export const DYE_CAP = 6;
/*
  The clear liquid's density, kg/m³, to turn a Blow's stress into the speed
  it drives the liquid to (τh/2μ, μ = ρν; lib/breath.ts). The plate's
  liquids are water and oils, 0.8 to 1.26 of water's; the clear liquid is
  taken as water's, as liquidProps takes the poured ones' against it.
*/
export const LIQUID_DENSITY = 1000;
/*
  The oil's surface tension in newtons a metre (PLAN 38e): what mixForce's
  σ is, in the flow's units, for a tension σ between the oil and the water.

  Between two glasses a curved interface is a jump in pressure σκ
  (Young–Laplace), and the liquid answers a pressure gradient as Darcy
  says, u = (h²/12μ)(f − ∇p). So the capillary force σκ∇c (mixForce) is
  read, as every body force on a thin gap is (hsPrep), as the speed it
  drives the reference liquid to at the rest gap: h₀²σκ∇c/12μ_ref, with
  h₀ = REST_GAP_METRES, the gap itself and not a number typed for it. In
  plate widths, with κ and ∇c per plate width, that is oilMobility(σ)·κ∇c
  plate widths a second; mixForce takes κ and ∇c in cells, so the host
  multiplies by N², and by the cover's (h/h₀)² (coverH2) on a live cover.
  A slightly oval drop of radius R then relaxes at λ = h²σ/(4μR³).

  It was a 0–1 dial times OIL_TENSION_GAP, the lab's 4e-4 at 6 mm carried
  to 2 mm by h² (PLAN 38r): by this law that number is σ = 0.0239 N/m
  (OIL_TENSION_SIGMA, `npm run gap` holds it), so the shelf's sunflower oil
  at 0.027 (lib/liquidProps.ts interfacialTension) rounds 13% faster than
  the looks did and the silicone at 0.037 55% faster, each now its own.
  The dial is unchanged in range and is the share of the oil's own tension.

  The cap was 38e's second half: on the open thin gap there is none since
  PLAN 38e-2b (OIL_CELLS says why); a sealed plate tipped short of a
  bottle keeps SEALED_CELLS for its haze (27f-9q), and a standing bottle
  has none either since PLAN 59-37b (bottle.ts).
*/
export function oilMobility(sigma: number, plate = PLATE_METRES): number {
  return (REST_GAP_METRES ** 2 * sigma) / (12 * LIQUID_DENSITY * NU_REF) / plate ** 3;
}
export { OIL_THERMAL_DSIGMA };
/** The σ, N/m, that the lab's OIL_TENSION was on the 6 mm gap by oilMobility's law. */
export const OIL_TENSION_SIGMA = OIL_TENSION * (REST_GAP_METRES / 0.006) ** 2 / oilMobility(1);
/*
  mixForce's σ for an oil of tension `sigma` N/m: Darcy's on a thin gap,
  OIL_TENSION scaled by σ on the old open plate. The open plate's number is
  the same law on its 6 mm gap (OIL_TENSION_SIGMA is defined so), so it is a
  speed in plate widths a second and goes as one over the dish cubed exactly
  as oilMobility does: on a 25 mm field the same oil rounds a drop of the
  same size in metres 512 times faster in plate widths, which is the same
  speed in metres a second. Before 58-2b the open branch kept the 0.2 m
  plate's number at every dish; at the 0.2 m default the factor is exactly 1.
*/
export function oilTensionOf(sigma: number, thin: boolean, plate = PLATE_METRES): number {
  return thin ? oilMobility(sigma, plate) : (OIL_TENSION * sigma / OIL_TENSION_SIGMA) * (PLATE_METRES / plate) ** 3;
}
/*
  The liquid's thickness, as a kinematic viscosity in m²/s, from the
  Thickness dial (0 to 1): water (1 mm²/s) at 0, glycerine (about a thousand)
  at 1, on a log scale, which is how viscosities are spread: a light mineral
  oil sits near 0.45, a heavy one near 0.6, olive oil near 0.63, syrup at
  the top. The drag time h²/12ν in the middle of the plate is then about
  three seconds for water, a tenth of a second at 0.45, and a millisecond
  for glycerine.
*/
export function thinGapViscosity(thickness: number): number {
  return thicknessViscosity(thickness);   // lib/turntable.ts, where the cover glass reads it too
}
/** The drag time ρh²/12μ, in seconds, at the plate's rest gap, for a Thickness. */
export function thinGapDragSeconds(thickness: number, gap = REST_GAP): number {
  const h = gap * GAP_METRES;
  return (h * h) / (12 * thinGapViscosity(thickness));
}
/*
  How hard the magnet pulls the liquid where the ferrofluid is, per unit of
  magnetic energy gradient, in real seconds (phaseForce): the speed, in
  plate widths a second, that one unit of ∇ψ a plate width drives the
  reference liquid to at the rest gap, which is how hsPrep reads a body
  force (PLAN 18a-2). What that is in tesla, metres and seconds is worked
  out and printed by `npm run magnetgain` (PLAN 29c-2): the solver's ψ is
  the Langevin energy of a ferrofluid in the rod's field, so one unit of
  it is (χ/2μ₀)(SPIKE_B_REF·Br)²/MAGNET_E joules a cubic metre, and
  Darcy's speed for a force f between the glasses is f·h²/12μ, so the pull
  of Ferrotec's EFH1 (χ 2.64 by its sheet) under an N52 rod comes to
  GAIN_phys = (χ/2μ₀)(SPIKE_B_REF·Br)² h₀² / (12 ρ ν_ref L² MAGNET_E),
  6.4e-6 seconds at the 2 mm rest gap. This is 0.93 of it (2.1 at the χ
  of 1.2 some papers give the same fluid).

  It was a tenth of the real pull while the gap was 6 mm (PLAN 38r): the
  real pull goes as h₀², so the 2 mm sandwich's is a ninth of what the 6 mm
  dish's was, and the gain the looks were tuned on is now the real one. What
  follows is why it was held below the 6 mm pull, kept because it says what
  the gain does and does not set. Nearer a magnet than 0.3 of
  the plate the pull asks for more than a step can carry at any gain the
  plate has had: the hand's magnet asks 7.8 plate widths a second at
  this gain, against the 0.375 that MAGNET_CELLS allows on 384², so
  there the guard is the drop's speed and the gain does not show (a
  real drop under a hand's magnet is pinned to it, at metres a second;
  the solver draws it following at the grid's own limit, PLAN 29c-5).
  The gain sets only the far field: how fast a pool a third of the
  plate off creeps toward a look's own magnet, which every look with a
  magnet was tuned on, and at the real pull Magnet Garden's and Ferro
  Paint's own would gather the whole plate at the guard's speed. A real
  plate's far pools stay where they were poured for a reason the solver
  does not have, the contact line's pinning on the glass, which holds a
  small drop against a weak field's pull outright (PLAN 29c-6: add it,
  then set the gain to the physics). Calibrated in the lab before any of
  this was known: a hand-held magnet a fifth of the plate from a pool
  draws it in at a quarter of the plate a second.
*/
export const MAGNET_GAIN = 6e-6;
/*
  The most one step of the magnet may add to a cell, in plate widths a
  second: a guard, not a limit on the pull. At half a plate a second it
  clipped the edge of a pool nearest the magnet and not the far one, which
  flattened the pull, and a dragged magnet left the ferrofluid behind (CI:
  0.023 of the plate against a hand that crossed 0.65 of it).
*/
export const MAGNET_CAP = 3;
/*
  And never more than this many cells a step, whatever the look's clock.

  The pull is in real seconds, so a slow look (a tiny step) multiplies it:
  on Classic, five times the lab's, it asked for velocities of several
  hundred, fifty cells a step, which the velocity's own advection and the
  ferrofluid's flux step (0.45 of a cell) cannot carry, and the dragged
  ferrofluid went nowhere (CI: 0.003 of the plate). In cells a step the cap
  means the same on every look and every grid. The ferrofluid's flux step is
  substepped to match (PHASE_SUBSTEPS).

  And no more than those substeps can carry (0.45 of a cell each): at 6,
  on a machine drawing ten frames a second (each step then a tenth of a
  second of pull), the flux step was asked for more than its limit and the
  plate lost an eighth of its ferrofluid in a few seconds (CI: 86% kept).
*/
export const MAGNET_CELLS = 2.4;

/*
  Ferro Pushes Dye's two exchanges at full (phaseDisplace in wgsl/fluid.ts),
  per pass, and passes a step. A cell gives away at most 4·(push + inside) of
  its dye in one pass, so the two together stay at or under a quarter or the
  exchange would overshoot and ring. The push is most of it because it is
  what the eye sees: the colour moved ahead of a growing finger and packed
  along the edge. The inside only has to walk dye poured under a pool out to
  the edge eventually, since the middle is drawn black.
*/
export const DISPLACE_PUSH = 0.18;
/*
  Oil Bodies at full (bodyPartition): how fast each colour is evened out
  through its own liquid across an edge, a pass; how much of the colour
  stranded in the wrong liquid, deep in it, is handed over a pass; and
  passes a step. The first is a diffusion's rate and stays at or under a
  quarter; each exchange is held besides to a fifth of what the giver has.
  How fast the oil's colour evens out inside a body is the dye's own
  diffusion in the oil (bodyInside, below).
*/
export const BODY_EVEN = 0.2;
export const BODY_HAND = 0.1;
export const BODY_PASSES = 2;
/*
  How fast a dye spreads through the oil it is dissolved in, m²/s
  (bodyPartition's inside rate, PLAN 12-tv-loops-5t).

  What was reported: Clock Glass's oil bodies gather in the dish's deep
  middle (12-tv-loops-5b) and read as one big black body for most of a
  half hour; its five oils are dyed red, amber, cobalt, coral and teal, and
  merged bodies took on one colour, every channel absorbed, which through a
  lamp is black. Dyes mixed in one oil do darken that way (the dye is kept
  as absorbance, and two filters stacked pass only what both pass), so the
  question was how fast a merged body should become one colour.

  The answer was a fixed rate, 0.02 of the concentration step a pass, two
  passes a step: 0.04 cells² a step, a diffusion coefficient of about
  4e-8 m²/s at 768² and sixty steps a second, which levels a body ninety
  cells across within the half hour. A dye in an oil does not move like
  that. Its molecules diffuse by Stokes and Einstein, D = kT / (6π η r):
  an oil-soluble dye (Oil Red O, the Sudans; a molecular weight near 400
  and a radius near half a nanometre) in the plate's light mineral oil
  (OIL_NU, 5e-5 m²/s, about 860 kg/m³, so η = 0.043 Pa·s) at a room's
  20 °C gives 4.05e-21 / (6π · 0.043 · 5e-10) = 1.0e-11 m²/s, four
  thousand times slower. In a show's half hour that carries a colour
  sqrt(2Dt) = 0.2 mm, under a cell at any grid the plate runs: two oils
  that merge keep their colours side by side, marbled by the flow that
  stirs them, as a real dish's merged oils do for hours. What mixes them
  is the stirring, and the carry does that.

  The water's own dye diffuses at its own real rate (D_MOLECULAR, scaled
  by Diffusion Rate); the oil's is not on that dial, since nothing a
  performer does changes how fast a dye moves through an oil.
*/
export const OIL_DYE_DIFFUSION = 1.0e-11;
/** bodyPartition's inside rate, cells² a pass: the oil dye's own diffusion over a step of `dt` seconds on a grid of `n2` cells. */
export function bodyInside(dt: number, n2: number, plate = PLATE_METRES): number {
  return (OIL_DYE_DIFFUSION / (plate * plate)) * dt * n2 / BODY_PASSES;
}
/*
  How strongly the water's colour caught in oil is steered back (bodyPartition;
  the oil's in water is carried home by oilDyeCarry.ts, PLAN 47z-1d-carry):
  the gain on the blurred oil's step across a face, so that any step at all
  points the way (it saturates at a fifth of a cell's colour a face), and how
  many blurs make the field it follows, each reaching two cells further.
  Beyond the reach, colour with no oil anywhere near is the water's.

  What is blurred is the oil's share times BODY_WAY, held at one: a cell of oil
  with a trace of water in it, up to OIL_TRACE's full share, counts as all oil
  (PLAN 38h-16aw). With a gain this steep any dip in the field is a way home, so
  a trace of water inside a drop drew the water's colour in from all round to its
  own middle and stood there as a dark spot. Now only water that is a liquid of
  its own dips the field, and every way in it leads there, from the full reach.
*/
export const BODY_DRIFT = 2000;
export const BODY_REACH_BLURS = 4;
export const BODY_WAY = 1 / (1 - OIL_TRACE.full);
export const DISPLACE_INSIDE = 0.06;
export const DISPLACE_ITERS = 2;
export const PHASE_SUBSTEPS = 6;
export const GRAIN_PERIOD = 6;

export const VEL = SOLVER_VEL_FORMAT;
export const R32 = 'r32float';
export const RG32 = 'rg32float';
export const RGBA32 = 'rgba32float';

/** Grooved Glass (PLAN 59-9, wgsl/fluid/shared.ts grooved()): channels across the dish, and how far each side of the cover's gap they go at full depth, 1.65 in a channel, 0.35 on the land. */
export const GROOVE_ACROSS = 13;
export const GROOVE_DEPTH = 0.65;

/** The Sim uniform, laid out as WGSL sees it (see SIM_STRUCT). */
export const SIM_FLOATS = 60;      // 36 scalars (33 is the vec2's alignment), the fingers' three magnets at 36..47, the magnets' radius at 48, surfaceClear at 49, lampHeat at 50, the cover's gap at 51, the oil's weight and expansion at 52..53 (PLAN 27f-9c), the lamp's glass cooling at 54 (PLAN 27f-9e), the oil's ln B over water at 55 (oilBodyLn, PLAN 38w-31), the heat's radiation at 56 (heatSlots, PLAN 38f-3), Phase Edge's double well at 57 (phaseWellOf, PLAN QA-33b-3), the plate's width in metres at 58 (FluidCore.dishMetres, PLAN 58-2), Grooved Glass at 59 (PLAN 59-9), the last free one: a uniform struct binds at a multiple of 16 bytes, so 54 floats (216) failed validation against the 224 it asks, and 57 floats ask 240
/** Named word offsets in `Sim` (`SIM_STRUCT`, `src/gpu/wgsl/fluid/shared.ts`), shared by `writeSim` and `halfStep.ts`. */
export const SIM_DISP = 4;
export const SIM_LAMP_COOL = 54;
