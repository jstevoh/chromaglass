/**
 * Lazy 2D Beris–Edwards Q-tensor active nematics constants and dimensionless
 * transfer functions (PLAN 34a-18).
 *
 * Pure module shared by the GPU compute solver (`gpu/nematicPlate.ts`,
 * `gpu/wgsl/nematic.ts`) and UI / tests. Allocated on the GPU ONLY when
 * `activeNematic > 0.001`, paying zero passes and zero VRAM on every other look.
 */

/** Simulation grid resolution of the Q-tensor nematic director field (128×128). */
export const NEMATIC_N = 128;

/** Landau–de Gennes bulk nematic ordering stiffness `a` driving equilibrium `S = 2|Q| → 1`. */
export const NEMATIC_LANDAU_A = 1.65;

/** One-constant Frank elasticity `K` smoothing director curvature and healing defect cores. */
export const NEMATIC_ELASTIC_K = 0.22;

/** Peak dimensionless extensile active stress `ζ` at `activeNematic = 1`. */
export const NEMATIC_ACTIVITY_MAX = 2.4;

/** Flow-aligning tumbling parameter `λ` coupling strain-rate tensor `E` into `Q`. */
export const NEMATIC_TUMBLE_LAMBDA = 0.78;

/** Planar anchoring coupling `W` docking the nematic director tangentially to oil/water menisci. */
export const NEMATIC_ANCHOR_W = 2.2;

/** Clamped Active Nematic strength in `[0, 1]`; `0` when off. */
export function activeNematicStrength(dial: number): number {
  return Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
}

/** Dimensionless Beris–Edwards extensile activity `ζ` for the `activeNematic` dial. */
export function nematicActivity(dial: number): number {
  return activeNematicStrength(dial) * NEMATIC_ACTIVITY_MAX;
}
