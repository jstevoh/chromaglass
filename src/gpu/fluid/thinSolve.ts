/**
 * The thin gap's pressure solve after its divergence: the warm start, then
 * the V-cycles, each taken as a direction of flexible conjugate gradients
 * (PLAN 48t-9, wgsl/thinKrylov.ts). Moved here from fluid/passes.ts with its
 * reasons, so the step's own file says only where the solve sits.
 *
 * Warm-started: the solve begins from the last step's P, not from zero.
 * It looked as if it began from zero: hsP was cleared under the bind group
 * key 'clear pressure', which the old plate's clear of `press` had already
 * built on `press`, so it zeroed `press` (which hsGradient then overwrites)
 * and left hsP as the last step had it; after a groups.clear() the first
 * caller took the key, and the thin gap went cold. Every number Thin Gap
 * was measured and shipped on came from the warm start, and a cold one does
 * not reach them in hsCycles V-cycles: in `npm run thingap` a press on a
 * 130² grid moved its ring 63% of the way the displaced volume puts it,
 * against 100% warm (128² is 100% either way). A Hele-Shaw cell's pressure
 * changes smoothly from one step to the next, so the last step's is the
 * standard first guess; it is chosen here rather than left to whichever
 * clear ran first (PLAN 18a-12).
 *
 * The warm start fitted to this step (wgsl/thinWarm.ts, PLAN 38r-12): at
 * 2 mm the flow dies on the gap's viscous time, under a step, and the last
 * step's P alone was a worse first guess than zero.
 *
 * More V-cycles with air on the plate (the count is the caller's). A
 * bubble's core takes no part in the solve (hsPrep, PLAN 15g-8d), and the
 * step after one lands, the warm start is the step it pushed its liquid out
 * on: in two cycles the flow round it was left 4% short of conserving the
 * liquid, a ring 4% bright in the colour (`npm run bubbledye`, the bubble
 * put down whole, 1.042 against 1.009), in four it is what the plate held.
 * So twice the cycles on the step a bubble lands whole or pops and the step
 * after. A drifting bubble changes the solve a little each step: two cycles
 * left a cell 1.079 of the pool round one, three 1.036, four 1.031, so
 * three while any air is down. Four on every step with air cost the Mac's
 * Bass Drop, whose kicks blow bubbles, its rhythm check's bar
 * (`SQUEEZE_GPU=1` squeeze.mjs: 199 steps in 12 s against 200, where other
 * PRs read 210 to 239). Those counts were measured on plain V-cycles; with
 * the Krylov step each is at least as far along (thinKrylov.ts), so they
 * stand as they are.
 *
 * Why Krylov round the V-cycle (PLAN 48t-9): the chemical garden's walls,
 * one cell of glass grown into the gap at a thousand times the open
 * plate's drag, are invisible to multigrid's coarse grids, and a few plain
 * V-cycles a step left the pockets between them filling
 * (`npm run gardenpump`). The why at length is wgsl/thinKrylov.ts's.
 *
 * Cost: the Krylov step adds five dispatches to each V-cycle's twenty-odd
 * (two reductions over the plate, two one-group sums, one pass over the
 * cells), and keeps no new state across steps but its direction.
 *
 * Only a plate with walls takes it (`walls`, the caller's: a live chemical
 * garden, or grooved glass, `glassGrooves > 0`). On a plate without them the
 * V-cycle alone converges at the rate every Thin Gap number was measured at
 * (`npm run thingap`, `bubbledye`: the same readings with the Krylov step and
 * without), and the nine dispatches it cost a step there broke the thin step's
 * dispatch budget (`npm run encode`, H2c-3: 202 against at most 193) for
 * nothing seen. So the open plate's step is main's, dispatch for dispatch, and
 * the Krylov step is paid only where the drag or conductance jumps sharply
 * from cell to cell.
 *
 * Why grooved glass needs it too (PLAN 59-14, `npm run oilpack`): at full
 * depth the winding channels are 1.65× and the land 0.35× of the cover's gap,
 * a 105× jump in Hele-Shaw conductance (M ∝ h³) across 2-cell walls repeating
 * across the plate. With bilinear prolongation and piecewise-constant
 * restriction, the plain V-cycles actually diverged on that jump (at 128² on
 * step 1, max |∇·(hu)|Δt/h went 0.016 at 2 cycles → 0.040 at 8 → 0.372 at 16
 * → 35.48 at 32; 7.24e37 after 15 steps). Even at 2 cycles the residual
 * divergence compressed oil past full inside the channels (1.83 at 128², 7.98
 * at 512² hitting the ±8 guard and losing 0.2% oil), even where every cell
 * around the peak already held c = 1.0 (`mixAdvectSub` alone packed to 4.04 at
 * 128² and 17.97 at 512²). Wrapping the V-cycles in FCG(1) with the two extra
 * cycles drops the residual below 1e-4 and holds max oil fraction at 1.0000 on
 * both grids without clamping or deleting oil.
 */
import { WARM_GROUPS } from '../wgsl/thinWarm';

/**
 * Whether the V-cycles are taken as conjugate-gradient directions. Off, the
 * solve is the plain V-cycles it was before PLAN 48t-9; `npm run gardenpump`
 * turns it off for its control (the garden's walls at their real drag must
 * pile liquid without it, or the check measures nothing).
 */
export const THIN_KRYLOV = true;

/**
 * V-cycles added to a step's solve while a chemical garden is on the plate
 * (PLAN 48t-9). Its walls are columns whose drag is a thousand times the
 * liquid's, and they close off pockets: the lowest modes of the solve are
 * each pocket's pressure against the plate's, which the V-cycle (averaging
 * across the walls on its coarse levels) cannot see, and a conjugate
 * gradient takes out about one such mode an iteration. Measured in
 * `npm run gardenpump` (128², the pump 30 s, ln 1000): the two cycles every
 * plate gets left the worst column at 1.063 of its height with three reads
 * over the 1.05 bar; two more read 1.006 and none over, better than the old
 * plain cycles at four hundred (1.021). Plain V-cycles at the same four pile
 * 2.37: the extra cycles do nothing without the Krylov step, so this is
 * only worth its cost with it. Only garden plates pay, for these and the
 * Krylov step: about fifty dispatches a step more.
 */
export const GARDEN_CYCLES = 2;

/** The bound resources for one level of the thin multigrid (`passes.ts` `hsLevels`). */
export interface ThinLevel {
  mob: GPUBuffer;
  smooth: (GPUBuffer | GPUTexture)[];
  restrict: (GPUBuffer | GPUTexture)[];
  prolong: GPUBuffer[];
  zero: GPUBuffer[];
  coarsen: GPUBuffer[];
  warm: (GPUBuffer | GPUTexture)[];
  krylov: (GPUBuffer | GPUTexture)[];
}

/** What the solve needs from the plate: a dispatch of one of the thin kernels, a V-cycle on the fine grid, and a named args buffer. */
export interface ThinRig {
  run(pass: GPUComputePassEncoder, name: string, args: GPUBuffer, res: (GPUBuffer | GPUTexture)[], count?: number): void;
  cycle(pass: GPUComputePassEncoder): void;
  arg(name: string, x: number, y?: number, z?: number): GPUBuffer;
}

/**
 * The warm start, then `cycles` V-cycles, on a plate of `n`² cells with its
 * rim open to air or not (`openEdge`), the V-cycles taken as Krylov
 * directions when the plate has `walls`. `warm` and `krylov` are level 0's
 * bound resources for hsWarm and hsKrylov. Each args buffer holds one value
 * a submit (`arg4`), so each different (stage, first) pair has its own name.
 */
export function thinSolve(rig: ThinRig, pass: GPUComputePassEncoder, warm: (GPUBuffer | GPUTexture)[], krylov: (GPUBuffer | GPUTexture)[], n: number, cycles: number, openEdge: number, walls: boolean): void {
  const total = cycles + (walls ? GARDEN_CYCLES : 0);
  const wide = WARM_GROUPS * 64;
  rig.run(pass, 'hsWarm', rig.arg('warm dot', openEdge, 0), warm, wide);
  rig.run(pass, 'hsWarm', rig.arg('warm fit', 0, 1), warm, 64);
  rig.run(pass, 'hsWarm', rig.arg('warm scale', 0, 2), warm, n * n);
  if (!THIN_KRYLOV || !walls) {
    for (let c = 0; c < total; c++) rig.cycle(pass);
    return;
  }
  if (total > 0) rig.run(pass, 'hsKrylov', rig.arg('krylov save', 0, 0), krylov, n * n);
  for (let c = 0; c < total; c++) {
    rig.cycle(pass);
    if (c > 0) {
      rig.run(pass, 'hsKrylov', rig.arg('krylov conj', openEdge, 1), krylov, wide);
      rig.run(pass, 'hsKrylov', rig.arg('krylov beta', 0, 2), krylov, 64);
    }
    rig.run(pass, 'hsKrylov', c > 0 ? rig.arg('krylov dir', openEdge, 3, 0) : rig.arg('krylov dir0', openEdge, 3, 1), krylov, wide);
    rig.run(pass, 'hsKrylov', rig.arg('krylov alpha', 0, 4), krylov, 64);
    rig.run(pass, 'hsKrylov', c > 0 ? rig.arg('krylov step', 0, 5, 0) : rig.arg('krylov step0', 0, 5, 1), krylov, n * n);
  }
}
