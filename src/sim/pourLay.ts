/**
 * A bottle's pour handed to the GPU's own fields: its volume on a thin gap,
 * and the surfactant film a fresh pour lays on an open dish's pool (moved out
 * of `FluidSimulation`'s onDeposit hook to keep that file under its size
 * budget; the thin gap's branch is unchanged).
 */
import type { PlateSolver } from '../gpu/solverTypes';
import { HELD_POUR, pourShare, speciesOf } from '../lib/liquidProps';
import type { LiquidDeposit } from '../lib/liquidPhase';
import { DISH_METRES } from '../lib/turntable';

/**
 * Pool Depth is in millimetres, 0 to 1 (`LAYER_DEPTH_MAX_MM` in
 * src/gpu/fluid/layer.ts): the depth of the water an open dish's pour lands in.
 */
const POOL_DEPTH_METRES_PER_UNIT = 1e-3;

/**
 * `x`, `y`, `radius` in plate units; `amount`, `seconds` as `deposit` gives
 * them (a held bottle's stream for `seconds`, else a one-shot dose); `push`
 * false when the volume came in already (a queued drop, sim/dropSplash.ts).
 * `layerDepth` is the Pool Depth setting.
 */
export function pourToGpu(
  g: PlateSolver, thinGap: boolean, layerDepth: number,
  x: number, y: number, radius: number, amount: number, seconds: number | undefined,
  what: LiquidDeposit, push: boolean | undefined,
): void {
  /*
    On a thin gap every bottle's pour is volume (PLAN 18c): it pushes the
    liquid there out of its way, radially, and what reaches the rim leaves
    the dish. A liquid that mixes with the clear one (glycerine, syrup,
    milk, alcohol) also lands in the species field as its share of the
    column, where the thin gap's drag takes its viscosity (PLAN 18d,
    lib/liquidProps.ts); a clear-liquid pour dilutes what it lands in. A
    held bottle puts down what its stream lets go in the step, a dose its
    amount (pourShare). Only on a thin gap: the old plate has no volume
    to push and no viscosity a cell. The pour's surfactant film (38w-3)
    comes with the volume, in the solver's `pour`.
  */
  if (thinGap) {
    if (g.pour && push !== false) g.pour(x, y, radius, pourShare(radius, amount, seconds, g.coverMetres), speciesOf(what), true, what);
    return;
  }
  /*
    An open dish with a pool under it (Pool Depth, PLAN 47g-9, 47g-17). A drop
    of milk on a dish of water brings both its own volume — standing as a
    rounded cap over its footprint — and a surface film whose tension is lower
    than water's, reaching just past the heap's foot so the clean water around
    pulls outward over the thin pool ahead of it (Jensen & Grotberg 1992;
    Troian et al. 1990). The film's share `take` stops at one pool depth
    (`pourShare`), as a monolayer's dose does, while the liquid's peak height
    `pool` is uncapped: a narrow stream on a tenth of a millimetre adds more
    than one pool under it. At Pool Depth 0 nothing is laid, so the old look
    (RM-D's fixed-depth spread, which a film would start) stays as it was.
  */
  if (!(layerDepth > 0) || !g.layPourSurface || !(amount > 0)) return;
  const depthMm = Math.min(1, layerDepth);
  const h0 = depthMm * POOL_DEPTH_METRES_PER_UNIT;
  const take = pourShare(radius, amount, seconds, h0);
  let pool = amount;
  if (seconds !== undefined) {
    const r = radius * (g.dishMetres ?? DISH_METRES);
    const dome = (Math.PI * r * r) / 2 * h0;
    pool = dome > 0 ? (amount * HELD_POUR * Math.max(0, seconds)) / dome : 0;
  }
  g.layPourSurface(x, y, radius, take, what, pool, depthMm);
}
