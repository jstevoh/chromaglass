/**
 * Ferrofluid rounding and Cahn-Hilliard pacing in real seconds and metres (PLAN 9ae).
 *
 * What was wrong before:
 * - Cahn-Hilliard (`phaseMu`, `phaseCH`, `phaseCHVolume` in `fluid.ts`) ran a
 *   fixed `CH_SUBSTEPS` (4) per solver step with per-substep mobility
 *   `0.006 + 0.012 * phaseSharp`, carrying neither the step's real seconds
 *   (`magnetSeconds`) nor the grid spacing `dx = PLATE_METRES / N`. At 30 steps
 *   a second it ran half as fast per second as at 60, and at 384^2 slower than
 *   at 256^2.
 * - Moreover, on a thin gap `phaseCHVolume` uses degenerate interface-only
 *   mobility (to prevent Ostwald ripening, `ferrorest.mjs`; `4m(1 - m)` then,
 *   `PHASE_MOB` in `labyrinth.ts` and on both plates since 9aa-13), which
 *   transports along the interface (surface diffusion, relaxing on `R^4 / (8 M dx^4)`
 *   at hundreds of seconds) rather than by bulk Hele-Shaw Darcy flow. Between
 *   two plates separated by `b`, a drop of radius `R` relaxes by two-phase
 *   Darcy flow driven by the Laplace pressure jump `sigma * kappa` on Paterson's
 *   (1981) timescale `tau_2 = 2 (mu_in + mu_out) R^3 / (b^2 sigma)` (the
 *   `12 mu R^3 / (b^2 sigma)` scale over `n(n^2 - 1) = 6` for mode 2).
 *
 * What this module provides:
 * - `phaseCHPlan`: scales the Cahn-Hilliard mobility by `seconds / dx^2` from
 *   the tuned `384^2` / 60 Hz baseline and substeps when needed to stay under
 *   the explicit stability ceiling (`1.9 / 80 = 0.02375` in `phaseMu`).
 * - `FERRO_SIGMA`, `FERRO_TENSION_GAP`, `phaseCapillaryPull`: the ferrofluid's
 *   physical interfacial tension `sigma = (rho_ff - rho_w) g l_c^2` from the
 *   Rosensweig capillary length `l_c = SPIKE_PITCH * PLATE_METRES / (2 pi)`
 *   (`wgsl/spikes.ts`), converted to a Hele-Shaw body force in `hsPrep` units
 *   (terminal Darcy speed of the reference liquid `NU_REF` at `REST_GAP_METRES`,
 *   scaled by `coverH2` when the cover glass moves), so `thinProject` solves
 *   the true two-phase Darcy rounding flow at any grid and step rate.
 */

import {
  CARRY_COURANT,
  CH_SUBSTEPS,
  DYE_WEIGHT,
  LIQUID_DENSITY,
  MAGNET_CAP,
  MAGNET_GAIN,
  NU_REF,
  PHASE_RELAX,
  PLATE_METRES,
  REST_GAP_METRES,
  SPIN_OIL_LIGHT,
  SPIKE_PULL,
  THIN_GAP_THICKNESS,
  oilBodyLn,
  oilLightnessOf,
  thinGapViscosity,
} from './constants';
import { FILM_FROM } from '../wgsl/standing';
import type { FilmMagnet } from '../standing';
import type { GpuStepParams } from '../solverTypes';
import { MAGNET_RADIUS, discFieldVec, discGap } from '../wgsl/magnetDisc';
import {
  FERRO_DENSITY,
  MAGNET_BS,
  MAGNET_E,
  SPIKE_B_REF,
  SPIKE_FULL,
  SPIKE_ONSET,
  FERRO_LC_METRES,
  WATER_DENSITY,
  fieldOnAxis,
} from '../wgsl/spikes';
import { hypot } from '../../lib/hypot';

/** Reference grid where the baseline Cahn-Hilliard mobility (`0.006 + 0.012 * sharp` x 4 at 60 Hz) was tuned. */
export const PHASE_CH_GRID = 384;
/** Maximum per-substep `M * dt` aimed for when choosing substeps, matching the `phaseSharp = 1` baseline (`0.018`). */
export const PHASE_CH_MAX_M = 0.018;
/** Hard explicit stability cap under `1.9 / 80 = 0.02375` (`phaseMu` double-well headroom). */
export const PHASE_CH_STABLE = 0.022;
/** Cap on Cahn-Hilliard substeps per solver step. */
export const PHASE_CH_SUBSTEPS = 16;

/**
 * Rosensweig capillary length `l_c` in metres, from `SPIKE_PITCH = 2 pi l_c / PLATE_METRES`
 * of the 0.2 m dish (spikes.ts FERRO_LC_METRES): a property of the liquid, so it
 * stays 1.27 mm at any dish; FERRO_TENSION_GAP's own PLATE_METRES cubed is the
 * old plate's and phaseCapillaryPull carries it to the solver's dish.
 */
const FERRO_LC = FERRO_LC_METRES;

/** Ferrofluid interfacial tension `sigma = (rho_ff - rho_w) g l_c^2` in N/m (~3.34 mN/m). */
export const FERRO_SIGMA = (FERRO_DENSITY - WATER_DENSITY) * 9.81 * FERRO_LC * FERRO_LC;

/**
 * Ferrofluid capillary pull coefficient in `hsPrep` body-force units (`1/s` at
 * rest gap, before `perSecond * N^2`), equal to `b_0^2 sigma / (12 mu_ref L^3)`.
 * Multiplied by `coverH2 * perSecond * N^2` and `kappa_cell * grad_cell(c)`,
 * `hsPrep` and `thinProject` yield the exact two-phase Darcy velocity
 * `-(b^2 / 12 mu(c)) (grad p - sigma kappa grad c)`.
 */
export const FERRO_TENSION_GAP =
  (REST_GAP_METRES * REST_GAP_METRES * FERRO_SIGMA) /
  (12 * LIQUID_DENSITY * NU_REF * PLATE_METRES * PLATE_METRES * PLATE_METRES);

/** Phase Edge below which the double well softens, and above which it steepens (phaseWellOf). */
export const PHASE_WELL_SOFT = 0.3;
export const PHASE_WELL_STEEP = 0.75;

/**
 * The Cahn–Hilliard double well's height W from Phase Edge (PLAN QA-33b-3).
 *
 * What was reported: Phase Edge reached only the mobility M (phaseCHPlan),
 * which sets how fast an edge relaxes and not how wide it rests, so the dial
 * moved the edge 7.83 → 8.93 cells over its whole travel (#1119's sweep). A
 * diffuse interface rests at a width that goes as √(κ / W) and costs a
 * tension that goes as √(κ W) (Cahn and Hilliard 1958), so the well is the
 * term that says how sharp an edge is: W up is a narrower, stiffer edge.
 * (The well's shape is `phaseMu`'s, in `labyrinth.ts`: since PLAN 9aa-13 its
 * clear side is the obstacle's, which makes the edge some 6% narrower at any W.)
 *
 * #1119 anchored W = 1 at 0.75 and ran it linearly down to 0.25 at 0. That
 * softened every look on the default 0.35 (and the owner's own looks at
 * 0.3486) to W = 0.6, an edge 29% wider than they have ever had, and the
 * desks' rule is that a dial's default keeps today's look. So W is 1 from
 * PHASE_WELL_SOFT to PHASE_WELL_STEEP, the span every saved look sits in
 * (0.3486, 0.35 and 0.75, with the music's cords riding up from 0.75),
 * which leaves the mobility to do what it always did there; it softens to
 * 0.25 at 0 (a wider, greyer edge) and steepens to 2.2 at 1, where
 * phaseCHPlan's stability cap (1.85 / (64 + 16 W)) still holds it.
 */
export function phaseWellOf(sharp: number | undefined): number {
  const sh = Math.max(0, Math.min(1, Number.isFinite(sharp) ? (sharp as number) : 0.35));
  if (sh < PHASE_WELL_SOFT) return 0.25 + 0.75 * (sh / PHASE_WELL_SOFT);
  if (sh > PHASE_WELL_STEEP) return 1.0 + 1.2 * ((sh - PHASE_WELL_STEEP) / (1 - PHASE_WELL_STEEP));
  return 1.0;
}

/** Minimum Phase Edge separation speed while a close magnet drives fingers with no Labyrinth (PLAN 9o). */
export const HAND_CH_SHARP = 0.75;

/**
 * Effective maze field strength for the solver step. On a look with no
 * Labyrinth, a magnet past the spikes' onset brings its own push field,
 * gated in `phaseMu` to once liquid has gathered under the hand (PLAN 9o).
 */
export function phaseMazeField(maze: number, spikeAmt: number): number {
  return Math.max(maze, spikeAmt);
}

/**
 * Effective Phase Edge for `phaseCHPlan`: raises Classic's slow default
 * (0.35) toward `HAND_CH_SHARP` while a close magnet's push runs with no
 * Labyrinth, so separation keeps up with the flow pulling fingers out.
 */
export function phaseSharpForHand(sharp: number, maze: number, spikeAmt: number): number {
  return maze > 0.001 ? sharp : Math.max(sharp, HAND_CH_SHARP * spikeAmt);
}

/**
 * Compute Ohta-Kawasaki screening `m²` and repulsion `α` from `period`, grid
 * `n`, `spikeAmt`, and `handScreen` (`HAND_SCREEN` from `constants.ts`).
 */
export function phaseMazeK(period: number, n: number, spikeAmt: number, handScreen: number): { m2: number; alpha: number } {
  const kk = (2 * Math.PI / Math.max(period * n, 12)) ** 2;
  const m2f = 0.16 + (handScreen - 0.16) * spikeAmt;
  return { m2: m2f * kk, alpha: ((1 + m2f) * kk) ** 2 };
}

/**
 * Compute Cahn-Hilliard substeps `[0]` and per-substep dimensionless `M * dt` `[1]`
 * into `out` (zero per-frame allocations), scaled by real `seconds` and `1 / dx^2`.
 */
export function phaseCHPlan(
  sharp: number,
  seconds: number | undefined,
  n: number,
  out: Float64Array,
): Float64Array {
  const s = Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 1 / 60);
  const sh = Math.max(0, Math.min(1, Number.isFinite(sharp) ? sharp : 0.35));
  const well = phaseWellOf(sh);
  const mStepRef = CH_SUBSTEPS * (0.006 + 0.012 * sh);
  const dxRef = PLATE_METRES / PHASE_CH_GRID;
  const dx = PLATE_METRES / Math.max(1, n);
  const mStep = mStepRef * (s * 60) * ((dxRef * dxRef) / (dx * dx));
  const safeCap = Math.min(PHASE_CH_STABLE, 1.85 / (64 + 16 * well));
  const targetM = Math.min(PHASE_CH_MAX_M, safeCap);
  const subs = mStep > 0
    ? Math.max(1, Math.min(PHASE_CH_SUBSTEPS, Math.ceil(mStep / targetM - 1e-9)))
    : 0;
  const mSub = subs > 0 ? Math.min(safeCap, mStep / subs) : 0;
  out[0] = subs;
  out[1] = mSub;
  return out;
}

/*
  The oil's Cahn-Hilliard step paced in real seconds and cell size (PLAN 53-3).

  What was wrong. The oil and the water un-mix by Cahn-Hilliard (mixMu and
  mixUpdate, wgsl/fluid/capillary.ts and oil.ts), which the 'mix' stage in
  fluid.ts ran as four substeps of a fixed M·dt = 0.012 in cell units a solver
  step, the ferrofluid's own bug before 9ae. Per step, not per second: at 30
  steps a second the oil un-mixed half as fast as at 60, at 120 twice as fast,
  and the governor moves the rate in a show. And in cells, not metres: the
  same plate on a coarser grid un-mixed faster in metres. Everything Cahn-
  Hilliard does to the drops moved with the machine: how fast a smeared edge
  sharpens back, how fast a haze clears into the bodies, how fast small drops
  feed big ones (ripening).

  What it should be. Real oil and water barely dissolve in each other, so real
  drops in a dish do not ripen at all on a show's time; the interface is a
  fraction of a micron, not the few cells the phase field gives it. The phase
  field is a model of a sharp interface, and the literature on when such a
  model behaves as the sharp interface does says how its mobility must scale
  with its width ε: Jacqmin (1999, J. Comput. Phys. 155) M ∝ ε^α with α in
  (1, 2], and Magaletti et al. (2013, J. Fluid Mech. 714) found the sharp limit
  for M ∝ ε². Here ε is a cell (the stencil's −∇²c with unit weight), so with
  the free energy's height σ/ε the dimensionless M·dt a second in cell units
  is M σ / dx³, and M ∝ dx² makes it 1/dx: per second, in cell units, the
  phase field relaxes in proportion to how many cells the plate has across.
  That is also what the job asks: the carry smears the edge at the flow's
  speed in cells a second, which on a finer grid is more cells for the same
  liquid, and the separation has to win the edge back as fast. Ripening in
  metres then falls with the cell (as dx², the drops' own radius cubed growing
  as dx³ times M a second), toward the none of real oil as the grid refines;
  it never agrees across grids, because the model's width is a cell
  (a metric width is PLAN 53 step 16's), but it no longer depends on the rate.

  So: 0.048 a step (four of 0.012) at the grid and rate the looks were made at,
  384² and 60 steps a second (PHASE_CH_GRID, as 9ae), scaled by the step's real
  seconds times 60 and by n / 384, in as many substeps of at most 0.012 as that
  needs (the explicit limit is 0.0147 with the deep well, constants.ts
  OIL_WELL, so 0.012 keeps today's margin). 384² at 60 is today's to the bit;
  768² at 60 takes 8, 512² 6, 256² 3, and 384² at 30 takes 8
  (and below 256² the floor that follows: 128² takes 256²'s 3).
  MIX_CH_SUBSTEPS caps it past any rung's grid at 30 steps a second (1024²
  asks 22); past the cap the mix runs slower than real time, said by
  `out[2]` (the share of the step's due it got), never unstable.
*/
/*
  And a floor under it, below 256² (PLAN 19ak-28c, 53-3g). The sharp-interface
  law above says how fast the phase field should ripen; it says nothing about
  whether its edge is still an edge. That is the other half of the literature's
  condition (Jacqmin 1999: the mobility must be large enough that the
  interface stays in equilibrium against the flow's strain, as well as small
  enough to ripen as the sharp limit does). The flow pulls the edge's profile
  apart at its strain rate, a rate in seconds that has nothing to do with the
  grid; the profile is a few cells wide on every grid, so the relaxation that
  holds it, M·dt a second in cell units, has to beat that strain by a margin
  that does not depend on the grid either. The ε² law lowers that relaxation
  with the cell (n / 384 a second), so below some grid it loses: the edge is
  dragged out into a haze the flow carries off. Measured on the Air (Metal,
  2026-12-06, Lava Lamp's wax on its warm floor with the swelling taken out,
  so the body itself cannot rise): at 128² on 53-3's pace the oil in cells
  under half full grew from 13% to 52% in a minute and its centre of mass
  climbed 0.12 → 0.30 with the bodies still on the floor (0.08 to 0.12),
  where at 256² it reached 11% (0.11 → 0.13) and at 384² 9%; the lit lamp at
  128² ran to 42 to 49% haze, against 23% at 256² and 30% at 384². So the
  relaxation is held at least at 256²'s a second: on finer grids the law
  rules, as 53-3 made it; on coarser ones the edge is held as on 256², and
  their ripening runs faster than the law in metres (toward none of real oil
  on fine grids either way). The floor is one number for every flow, a
  shortcut for reading the flow's own strain (PLAN 53-3h).
*/
/** The grid below which the oil's edge is held at this one's relaxation a second (mixCHPlan's floor). */
export const MIX_CH_HOLD_GRID = 256;
/** M·dt in cell units a solver step at 384² and 60 steps a second: today's four substeps of 0.012. */
export const MIX_CH_STEP = CH_SUBSTEPS * 0.012;
/** The most M·dt one substep takes: today's, under the explicit limit 0.0147 (constants.ts, OIL_WELL). */
export const MIX_CH_MAX_M = 0.012;
/** Cap on the oil's Cahn-Hilliard substeps a step: past 1024² at 30 steps a second (22). */
export const MIX_CH_SUBSTEPS = 24;

/** The oil's Cahn-Hilliard substeps `[0]`, M·dt each `[1]` and the share of real time it keeps `[2]`, into `out` (no allocation). */
export function mixCHPlan(seconds: number | undefined, n: number, out: Float64Array): Float64Array {
  const s = Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 1 / 60);
  const due = MIX_CH_STEP * (s * 60) * (Math.max(MIX_CH_HOLD_GRID, n) / PHASE_CH_GRID);
  const subs = due > 0 ? Math.max(1, Math.min(MIX_CH_SUBSTEPS, Math.ceil(due / MIX_CH_MAX_M - 1e-9))) : 0;
  const m = subs > 0 ? Math.min(MIX_CH_MAX_M, due / subs) : 0;
  out[0] = subs;
  out[1] = m;
  out[2] = due > 0 ? (subs * m) / due : 1;
  return out;
}

/*
  Conservative phase field for the oil/water interface (Jain 2022, J. Comput.
  Phys. 469, "Accurate conservative phase-field method for simulation of
  two-phase flows"; PLAN 53-16 rung 2).

  What was wrong with Cahn-Hilliard (`mixMu` + `mixUpdate`):
  - Eight to sixteen explicit substeps per step (`mixCHPlan`) cost 12-16
    dispatches at 512^2-768^2 and dissolved small drops / stretched filaments
    into sub-0.5 haze under stirring (`stircount`: 35.7% oil at c >= 0.5 at
    rate 8 on Metal, exponent -0.352 even at zero tension).
  - Jain (2022) is a second-order conservative Allen-Cahn regularization
    d_t c = div[ Gamma * (eps * grad c - 0.25 * (1 - tanh^2(psi / (2 eps))) n) ]
    using the signed-distance field psi = eps * ln(c / (1 - c)) to evaluate
    both the interface normal n = grad(psi)/|grad(psi)| and the face-interpolated
    sharpening flux. It preserves drop mass identically, does not dissolve small
    curved drops, scales interface regularization Gamma = Gamma_0 + c_Gamma |u|
    with local flow speed so stirred drops remain sharp without smearing, and
    needs only 1 baseline pass at 60 Hz up to 768^2 (parabolic bound 0.25 vs
    fourth-order Cahn-Hilliard's 0.0147).
*/
/**
 * Equilibrium tanh interface thickness in grid cells. Jain (2022) needs eps >= ~0.5 for
 * boundedness, and cellround's reader, given a perfectly round analytic drop with this
 * profile, reads its rim 0.023 cells from round at 0.40 (over the 0.018 bar before any
 * physics), 0.013 at 0.60 and 0.009 at 0.75. Jain's field alone, at any width, did not
 * pass both cellround and pinch (2026-12-18, cloud lab): at 0.40 drops strayed 0.042 from
 * round; at 0.75 they were round (stray 0.013) but pinch's 3.5-cell threads, nearly all
 * interface at that width, beaded 5.55 widths apart against the law's 4.7, and narrowing
 * the edge force's blur to fix that broke filmrate's step bound (capFace's cos⁴ is the
 * five-cell blur's own response; see MIX_PHASE_CH). So the edge stays at Jain's minimum,
 * 0.5, and the rounding a narrow edge lacks comes from MIX_PHASE_CH.
 */
export const MIX_PHASE_EPS = 0.5;
/*
  Which way an edge faces (PLAN 38h-16cv). What was reported: a fine dotted grid in pale
  patches of oil. The direction n in Jain's flux was taken from the two cells of a face
  alone and was then a whole unit for any difference at all, a thousandth as much as a
  rim. In oil mixed evenly at a share c the packing is then c(1 - c), and the spreading
  only meets it once two neighbours differ by 2c(1 - c): 0.48 at 0.6,
  0.23 at 0.87. So a grid of single cells was where the step came to rest. On a still dish
  at a 1024 grid's cell 63% of the cells of oil at 0.6 stood in one after ten steps and 73%
  at 0.87 after thirty (`npm run oilgrid`). A running liquid is worse, since the step's
  pace grows with its speed: at the pace of 0.3 a third of the cells were still in it after
  400 steps in a model of this step alone.

  Two things are different now. The slope of psi is taken at each cell from the cells on
  both sides of it, made a unit there and averaged to the face, which is how Jain has it:
  a grid's two sides are alike, so it faces nowhere and only the spreading acts on it. By
  itself that left 6.5% of the cells at ten steps, and dots three cells wide after, for a
  whole unit off a slope of nothing packs whatever noise there is as fast as a rim. So the
  unit is whole from a slope of a half a cell up and in proportion under it. An edge at rest
  has a slope of 1/MIX_PHASE_EPS, 2 a cell, so this is an edge spread to four times its
  width: down to there the packing is what it was, and a drop smeared by the carry is a
  drop again as soon as it was before. Below it the packing is four times the spreading,
  no longer without bound, and evenly mixed oil is left to Cahn-Hilliard, the law it does
  have, and comes apart later and into spots several cells wide. The four matters: with the
  packing only equal to the spreading there, drops two and three cells in radius melted in
  a model of the step (30 s), and at twice the spreading a smeared drop healed slower.
*/
/*
  And only at an edge (PLAN 38h-16aw). Jain's flux takes the slope's direction at unit
  length, so it packs a smear of a few per cent as hard as it packs a rim, and holds it:
  the pale specks in Classic's dye. Where the cells about a face do not hold both liquids
  it stands aside, both of its terms, and the Cahn-Hilliard step below takes the trace
  home (`atEdge`, wgsl/fluid/oil.ts, which has the measurements; `npm run oiltrace`).
*/
/** Baseline interface regularization speed in m/s at rest (paced by seconds/dx, matching oilpace's n/384 scaling). */
export const MIX_PHASE_GAMMA = 0.0012;
/** Flow-coupled regularization multiplier in Jain (2022): Gamma = Gamma_0 + MIX_PHASE_FLOW * |u|. */
export const MIX_PHASE_FLOW = 1.0;
/** Explicit 5-point parabolic stability cap on (Gamma * dt_sub / dx) * eps (< 0.25). */
export const MIX_PHASE_MAX_CFL = 0.20;
/**
 * Share of main's Cahn-Hilliard step (mixCHPlan, mixMu + mixUpdate) run before Jain's field
 * every step: the 53-16 hybrid. Why both. Jain's flux keeps an edge's profile and its mass
 * but has no surface diffusion: nothing in it moves oil from where the rim is more curved
 * to where it is less, so a drop the grid has nudged off round stays off round, and the
 * haze a stirred film leaves below c = 0.5 is held where it lies. Cahn-Hilliard is that
 * diffusion: its flux runs down the chemical potential μ = f'(c) − ∇²c, which is highest
 * on the most curved rim, so it rounds drops (the Gibbs-Thomson effect) and pulls a faint
 * haze back into the nearest body. Run alone it is also what dissolved small drops under
 * stirring (stircount, above), because at full strength it ripens them away. Half of its
 * step is enough to round them: cellround on the hybrid reads stray 0.012 (fourfold 0.0011, signed −0.0011), where Jain's
 * field alone at this width strayed 0.042; pinch beads at 4.51 widths (law 4.7, threads
 * 3.98 5.19 4.51 5.22) and filmrate's fastest face holds at 2.29× a sixty step at thirty
 * (bar 2.4, main 2.27), both with the edge force read through mixSmooth and capFace's cos⁴
 * as on main. Zero turns the hybrid off (Jain's field alone).
 *
 * Why before and not after. The order decides which of the two leaves the stored edge. With
 * the share after Jain's substeps the step ends on Cahn-Hilliard's softer profile, the edge
 * force reads a wider edge, and two discs take 1.062 of a hundred and twenty's seconds to
 * join at thirty (joinpace's bar is 1.05; Strang halves either side read 1.055, equal
 * substeps 1.051). Before, the step ends on Jain's profile at every rate and the join reads
 * 1.032. The before order once read 2.61 on filmrate, which looked like the other half of a
 * trade; it was a fault in Film Hold's push inside mixPhase instead (multiplied by the
 * face's speed, see faceFlux in wgsl/fluid/oil.ts), and with that mended the before order
 * holds both. Measured 2026-12-19, cloud lab.
 */
export const MIX_PHASE_CH = 0.5;
/** Odd cap on baseline substeps (must stay odd so 1 + 2 * pairs parity always ends in mix.read). */
export const MIX_PHASE_SUBSTEPS = 15;

/**
 * Plan the oil's conservative phase field step into `out` (zero allocations):
 * `out[0]` = odd minimum baseline substeps (>= 1),
 * `out[1]` = baseline dimensionless `Gamma_0 * seconds / dx` for the step,
 * `out[2]` = Film Hold's chemical-potential step integral (`chStep`; `mixFilmMu` already scales by `FILM_MU`).
 */
export function mixPhasePlan(seconds: number | undefined, n: number, out: Float64Array, plate = PLATE_METRES): Float64Array {
  const s = Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 1 / 60);
  const dx = plate / Math.max(1, n);
  const tau = (MIX_PHASE_GAMMA * s) / dx;
  const maxTau = MIX_PHASE_MAX_CFL / Math.max(MIX_PHASE_EPS, 0.25);
  const rawSubs = tau > 0 ? Math.max(1, Math.ceil(tau / maxTau - 1e-9)) : 1;
  const oddSubs = rawSubs % 2 === 0 ? rawSubs + 1 : rawSubs;
  out[0] = Math.min(MIX_PHASE_SUBSTEPS, oddSubs);
  out[1] = tau;
  out[2] = MIX_CH_STEP * (s * 60) * (Math.max(MIX_CH_HOLD_GRID, n) / PHASE_CH_GRID);
  return out;
}

/*
  Acidity diffusion and oil packing relaxation paced in real seconds and
  metres (PLAN 53-3c, `npm run mixpace`).

  What was wrong. Both sat per step and per cell in `stepMixStage`:
  - Acidity (`mix.b`) diffused by a literal `0.04` cells² a solver step
    (D ≈ 1.46e-6 m²/s at 256² and 60 Hz, several hundred times faster than real
    acid/base mutual diffusion in water, and scaling inversely with rate and
    n²). Converted to cells² a step as `MIX_ACID_D * s / dx²` (matching
    `SOAP_D` in `soap.ts`, using HCl's mutual diffusion 3.3e-9 m²/s; acetic
    acid is 1.2e-9, NaOH 2.1e-9, the bare proton 9.3e-9), it spreads at the
    same physical rate on every grid and step rate, capped at 0.24 under the
    five-point explicit limit 0.25.
  - Oil packing relaxation (`mixUpdate` with `A.b.z > 0.5`) ran `PHASE_RELAX`
    (6) passes of `0.24` per face regardless of step duration or grid size,
    so overfill (`c > 1`) cleared half as fast in seconds at 30 Hz as at 60 Hz
    and covered (256/384)² as much area at 384². Anchored to today's
    `PHASE_RELAX * 0.24` at `PHASE_CH_GRID` (384²) and 60 Hz (keeping 384²/60
    bit for bit, as `mixCHPlan` and `soapPlan` do) and scaled by `s * 60` and
    `(n / 384)²`, with substeps of at most `MIX_RELAX_MAX_K` (0.24) up to
    `MIX_RELAX_SUBSTEPS` (48, covering 768² at 30 Hz without clamping), excess
    oil relaxes at the same rate in real seconds across rungs.
*/
/** Mutual diffusivity of acid/base in water, m²/s (HCl 3.3e-9; acetic 1.2e-9, NaOH 2.1e-9, H+ 9.3e-9). */
export const MIX_ACID_D = 3.3e-9;
/** Explicit 5-point stability cap per acidity pass in `mixUpdate`. */
export const MIX_ACID_MAX_K = 0.24;
/** Excess-diffusion cells² per solver step at 384² and 60 Hz (PHASE_RELAX passes of 0.24). */
export const MIX_RELAX_STEP = PHASE_RELAX * 0.24;
/** Maximum face share per packing-relaxation pass, matching `mixUpdate`'s explicit 0.24 limit. */
export const MIX_RELAX_MAX_K = 0.24;
/** Cap on packing-relaxation passes per step (48 covers 768² at 30 Hz). */
export const MIX_RELAX_SUBSTEPS = 48;

/** Acidity diffusion `D * s / dx²` in cells² for one solver step, capped under the explicit limit. */
export function mixAcidStep(seconds: number | undefined, n: number, plate = PLATE_METRES): number {
  const s = Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 1 / 60);
  const dx = plate / Math.max(1, n);
  return Math.min(MIX_ACID_MAX_K, (MIX_ACID_D * s) / (dx * dx));
}

/** Oil packing relaxation passes `[0]`, per-pass face share `[1]` and real-time share `[2]` into `out` (no allocation). */
export function mixRelaxPlan(seconds: number | undefined, n: number, out: Float64Array): Float64Array {
  const s = Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 1 / 60);
  const ratio = Math.max(1, n) / PHASE_CH_GRID;
  const due = MIX_RELAX_STEP * (s * 60) * ratio * ratio;
  const subs = due > 0 ? Math.max(1, Math.min(MIX_RELAX_SUBSTEPS, Math.ceil(due / MIX_RELAX_MAX_K - 1e-9))) : 0;
  const k = subs > 0 ? Math.min(MIX_RELAX_MAX_K, due / subs) : 0;
  out[0] = subs;
  out[1] = k;
  out[2] = due > 0 ? (subs * k) / due : 1;
  return out;
}

/**
 * Pull scalar `A.a.x` passed to `phaseCapillary` on a thin gap.
 * FERRO_TENSION_GAP carries the default plate's L³; `plate` is this solver's
 * width (FluidCore.dishMetres, PLAN 58-2), so the ratio is exactly 1 on the
 * 0.2 m plate and a narrower one pulls harder per cell, as its cells are smaller.
 */
export function phaseCapillaryPull(coverH2: number, perSecond: number, n: number, plate = PLATE_METRES): number {
  return FERRO_TENSION_GAP * (PLATE_METRES / plate) ** 3 * coverH2 * perSecond * n * n;
}

/**
 * Free-column Darcy fall speed (`m/s` per unit `sin(theta)`) of EFH1 ferrofluid
 * (`1210 kg/m³` vs `1000 kg/m³` water) in the rest gap, read against `NU_REF`
 * just as `OIL_LIFT` and `LIQUID_FALL` are (PLAN 9ac).
 */
export const FERRO_FALL =
  (((FERRO_DENSITY - WATER_DENSITY) / LIQUID_DENSITY) *
    9.81 *
    REST_GAP_METRES *
    REST_GAP_METRES) /
  (12 * NU_REF);

/**
 * Write ferrofluid tilt/upright buoyancy `[fx, fy, dLnOil, oilBoost]` into
 * `out[offset .. offset + 3]` (zero per-frame allocations); returns `true` when
 * non-zero (PLAN 9ac).
 */
export function phaseTiltDrive(
  p: GpuStepParams,
  thin: boolean,
  coverH2: number,
  disp: number,
  oilOn: boolean,
  out: Float64Array,
  offset = 2,
  plate = PLATE_METRES,
): boolean {
  const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
  if (!(seconds > 0)) return false;
  const upright = Math.max(0, Math.min(1, p.plateUpright ?? 0));
  const gl = hypot(p.gravityX ?? 0, p.gravityY ?? -1) || 1;
  const gx = (upright * (p.gravityX ?? 0)) / gl;
  const gy = (upright * (p.gravityY ?? -1)) / gl;
  const rg = p.rockGain ?? 1;
  const tx = rg * (p.rockX || 0) + gx;
  const ty = rg * (p.rockY || 0) + gy;
  if (hypot(tx, ty) <= 1e-6) return false;
  const wWater = (FERRO_DENSITY - WATER_DENSITY) / LIQUID_DENSITY;
  const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
  // hsPrep multiplies body-force velocity deltas by NU_REF / nu, so passing
  // FERRO_FALL (defined against NU_REF) yields Δρ g b² / (12 μ_ff) in the
  // ferrofluid and Δρ g b² / (12 (μ_ff + μ_clear)) for a drop via thinProject.
  const scale = thin
    ? (FERRO_FALL * coverH2 * seconds) / (plate * Math.max(disp, 1e-9))
    : (wWater * DYE_WEIGHT * seconds) / Math.max(disp, 1e-9);
  out[offset] = scale * tx;
  out[offset + 1] = scale * ty;
  if (thin && oilOn) {
    out[offset + 2] = oilBodyLn(nu, p.oilThickness);
    out[offset + 3] = (SPIN_OIL_LIGHT * oilLightnessOf(p.oilWeight)) / wWater;
  } else {
    out[offset + 2] = 0;
    out[offset + 3] = 0;
  }
  return true;
}

/** Write up to three extra magnets into `Sim.mags` (`f[36..47]`), defaulting to `p.magnetHeight` and `p.magnetStrength`. */
export function writeExtraMagnets(f: Float32Array, p: GpuStepParams): void {
  const fin = (x: number | undefined, fb = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : fb);
  const magStrength = fin(p.magnetStrength, 0);
  const magHeight = fin(p.magnetHeight, 0.05);
  const extras = p.extraMagnets ?? [];
  for (let k = 0; k < 3; k++) {
    const m = extras[k];
    const mw = m ? fin(m.strength, magStrength) : 0;
    f[36 + k * 4] = fin(m?.x, 0);
    f[37 + k * 4] = fin(m?.y, 0);
    f[38 + k * 4] = m ? fin(m.height, magHeight) : magHeight;
    f[39 + k * 4] = mw > 0.0001 ? mw : 0;
  }
}

export interface StandingPatchPlan {
  spikeAmt: number;
  filmHeld: boolean;
  anyMagnet: boolean;
  filmMags: FilmMagnet[];
}

/**
 * Evaluate the largest `|Σ B_z|` across all active magnets on the plate so two
 * sub-onset fingers raise domes where their fields add, and attach the sibling
 * magnets to every patch so `lift` steps the combined vector field (PLAN 9t-11, 38k-3).
 */
export function planStandingPatches(
  phaseLive: boolean,
  filmHeld: boolean,
  p: GpuStepParams,
): StandingPatchPlan {
  const radius = p.magnetRadius ?? MAGNET_RADIUS;
  const active: { x: number; y: number; height: number; strength: number }[] = [];
  if (p.magnetStrength > 0.0001) {
    active.push({ x: p.magnetX, y: p.magnetY, height: p.magnetHeight, strength: p.magnetStrength });
  }
  for (const m of (p.extraMagnets ?? []).slice(0, 3)) {
    const w = m.strength ?? p.magnetStrength;
    const h = m.height ?? p.magnetHeight;
    if (w > 0.0001) active.push({ x: m.x, y: m.y, height: h, strength: w });
  }
  const anyMagnet = active.length > 0;
  if (!phaseLive || !anyMagnet) {
    return { spikeAmt: 0, filmHeld: false, anyMagnet, filmMags: [] };
  }
  const sumBz = (x: number, y: number): number => {
    let s = 0;
    for (const m of active) {
      s += (m.strength * discFieldVec(hypot(x - m.x, y - m.y), m.height, radius)[1]) / SPIKE_B_REF;
    }
    return Math.abs(s);
  };
  let bestBz = 0;
  let bestX = active[0].x;
  let bestY = active[0].y;
  const probe = (x: number, y: number) => {
    const b = sumBz(x, y);
    if (b > bestBz) { bestBz = b; bestX = x; bestY = y; }
  };
  if (active.length === 1) {
    bestBz = fieldOnAxis(active[0].strength, active[0].height, radius);
  } else {
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
    for (const m of active) {
      probe(m.x, m.y);
      x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x);
      y0 = Math.min(y0, m.y); y1 = Math.max(y1, m.y);
    }
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        for (let s = 1; s < 8; s++) {
          const f = s / 8;
          probe(active[i].x + (active[j].x - active[i].x) * f, active[i].y + (active[j].y - active[i].y) * f);
        }
      }
    }
    for (let j = 0; j <= 6; j++) {
      for (let i = 0; i <= 6; i++) {
        probe(x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * j) / 6);
      }
    }
  }
  const t = Math.max(0, Math.min(1, (bestBz - SPIKE_ONSET) / (SPIKE_FULL - SPIKE_ONSET)));
  const spikeAmt = t * t * (3 - 2 * t);
  let held = filmHeld;
  if (spikeAmt > 0) held = true;
  else if (bestBz < FILM_FROM * SPIKE_ONSET) held = false;
  const filmMags: FilmMagnet[] = [];
  if (held) {
    const soloSuper = active.some((m) => fieldOnAxis(m.strength, m.height, radius) >= SPIKE_ONSET);
    const closePair = active.some((a, i) => active.some((b, j) => j > i && hypot(a.x - b.x, a.y - b.y) < 1 / 12));
    if (!soloSuper || (active.length === 2 && closePair)) {
      filmMags.push({ ...active[0], radius, cx: bestX, cy: bestY, others: active.slice(1) });
    } else {
      active.forEach((m, i) => {
        if (sumBz(m.x, m.y) >= FILM_FROM * SPIKE_ONSET) {
          filmMags.push({ ...m, radius, others: active.filter((_, j) => j !== i) });
        }
      });
      if (!filmMags.length) filmMags.push({ ...active[0], radius, cx: bestX, cy: bestY, others: active.slice(1) });
    }
  }
  return { spikeAmt, filmHeld: held, anyMagnet, filmMags };
}

/*
  Peak magnetic energy gradient |∇ψ| per plate width for `phaseForce` (PLAN 29c-5).

  The solver's Kelvin force adds `MAGNET_GAIN * pull * perStep * ∇ψ` (central
  difference at `1/n`, `wgsl/fluid/phaseForces.ts`), which used to be clipped
  at a fixed `MAGNET_CELLS` (2.4 cells a step: 0.375 plate/s on 384², 0.19 on
  768²). Raising that limit to the grid's own carry ceiling (`substepsNow *
  CARRY_COURANT`, matching `carrySubstepsAt`) requires the phase's (and
  `mazeFlow` dye's) substep count to match the magnet's peak asked cells a
  step, just as `handSubs` already does for the Finger.

  For a single rod magnet, `|∇ψ(ρ)|` is rotationally symmetric, so the peak
  depends only on `(strength, height, radius, n)` and is cached here (zero
  elliptic-integral work per frame for a resting or moving magnet). For
  multiple magnets (`extraMagnets`), the monotone slope `ψ'(b)` evaluated at
  the summed peak field times the summed peak `|∇b|` is a triangle-inequality
  upper bound with zero allocations.
*/
function magnetEnergyAt(b: number): number {
  return (MAGNET_E * b * b) / (1 + b / MAGNET_BS);
}

function magnetEnergySlope(b: number): number {
  const s = 1 + b / MAGNET_BS;
  return MAGNET_E * MAGNET_BS * (1 - 1 / (s * s));
}

let cachedMagW = -1;
let cachedMagH = -1;
let cachedMagR = -1;
let cachedMagN = 0;
let cachedMagGrad = 0;
let cachedMagB = 0;
let cachedMagGradB = 0;

function singleMagnetPeaks(w: number, h: number, r: number, n: number): { grad: number; bMax: number; gradB: number } {
  if (w === cachedMagW && h === cachedMagH && r === cachedMagR && n === cachedMagN) {
    return { grad: cachedMagGrad, bMax: cachedMagB, gradB: cachedMagGradB };
  }
  const g = discGap(h);
  const rhoMax = Math.min(0.5, r + 5 * g);
  const step = Math.max(0.0005, Math.min(0.0025, g * 0.25, r / 20));
  const eps = 1 / Math.max(1, n);
  const fieldAt = (rho: number): number => {
    const v = discFieldVec(rho, h, r);
    return (w * hypot(v[0], v[1])) / SPIKE_B_REF;
  };
  let best = 0;
  let bestRho = 0;
  let bestGradB = 0;
  let bMax = fieldAt(0);
  const sample = (rho: number): number => {
    const rp = rho + eps;
    const rm = Math.max(0, rho - eps);
    const bp = fieldAt(rp);
    const bm = fieldAt(rm);
    const b0 = 0.5 * (bp + bm);
    if (b0 > bMax) bMax = b0;
    const gb = Math.abs(bp - bm) / (rp - rm);
    if (gb > bestGradB) bestGradB = gb;
    return Math.abs(magnetEnergyAt(bp) - magnetEnergyAt(bm)) / (rp - rm);
  };
  for (let rho = 0; rho <= rhoMax; rho += step) {
    const grad = sample(rho);
    if (grad > best) { best = grad; bestRho = rho; }
  }
  let half = step * 0.5;
  for (let k = 0; k < 3; k++) {
    const lo = Math.max(0, bestRho - half);
    const hi = Math.min(0.5, bestRho + half);
    const gLo = sample(lo);
    const gHi = sample(hi);
    if (gLo > best) { best = gLo; bestRho = lo; }
    if (gHi > best) { best = gHi; bestRho = hi; }
    half *= 0.5;
  }
  cachedMagW = w;
  cachedMagH = h;
  cachedMagR = r;
  cachedMagN = n;
  cachedMagGrad = best;
  cachedMagB = bMax;
  cachedMagGradB = bestGradB;
  return { grad: best, bMax, gradB: bestGradB };
}

/**
 * Peak gradient `|∇ψ|` (per plate width) across active magnets on grid `n`,
 * in `phaseForce`'s central-difference units (PLAN 29c-5).
 */
export function magnetPeakGrad(
  active: readonly { strength: number; height: number }[],
  radius: number,
  n: number,
): number {
  if (active.length === 0) return 0;
  if (active.length === 1) return singleMagnetPeaks(active[0].strength, active[0].height, radius, n).grad;
  let sumB = 0;
  let sumGradB = 0;
  for (let i = 0; i < active.length; i++) {
    const pk = singleMagnetPeaks(active[i].strength, active[i].height, radius, n);
    sumB += pk.bMax;
    sumGradB += pk.gradB;
  }
  return magnetEnergySlope(sumB) * sumGradB;
}

const activeMagScratch: { strength: number; height: number }[] = [];

/**
 * Compute the magnet's per-step cell ceiling (`out[offset]`) and peak asked
 * cells (`out[offset + 1]`), returning the maze/spike `pull` multiplier for
 * `phaseForce` (PLAN 29c-5). Zero allocations per frame.
 */
export function magnetStepPlan(
  magnetOn: boolean,
  p: GpuStepParams,
  maze: number,
  spikeAmt: number,
  n: number,
  substepsNow: number,
  out: Float64Array,
  offset = 6,
): number {
  const capCells = substepsNow * CARRY_COURANT;
  out[offset] = capCells;
  if (!magnetOn) {
    out[offset + 1] = 0;
    return 0;
  }
  // Under a maze field the magnet's pull gives way to the dipoles' repulsion
  // (stacked into rings rather than a maze otherwise), eased further under spikes.
  const pull = (1 - 0.75 * maze) * (maze > 0.001 ? 1 - (1 - SPIKE_PULL) * spikeAmt : 1);
  activeMagScratch.length = 0;
  if (p.magnetStrength > 0.0001) activeMagScratch.push({ strength: p.magnetStrength, height: p.magnetHeight });
  const extras = p.extraMagnets;
  if (extras) {
    const count = Math.min(3, extras.length);
    for (let i = 0; i < count; i++) {
      const m = extras[i];
      const w = m.strength ?? p.magnetStrength;
      const h = m.height ?? p.magnetHeight;
      if (w > 0.0001) activeMagScratch.push({ strength: w, height: h });
    }
  }
  const seconds = Math.max(0, p.magnetSeconds ?? 0);
  const peakGrad = magnetPeakGrad(activeMagScratch, p.magnetRadius ?? MAGNET_RADIUS, n);
  const rawCells = MAGNET_GAIN * pull * seconds * peakGrad * n;
  out[offset + 1] = Math.min(rawCells, MAGNET_CAP * seconds * n, capCells);
  return pull;
}
