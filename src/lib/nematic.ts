/**
 * The active liquid crystal's constants (PLAN 34a-18, rebuilt as 34a-22-nematics).
 *
 * Pure, so the GPU solver (`gpu/nematicPlate.ts`, `gpu/wgsl/nematic.ts`), the
 * checks and the settings read one set of numbers. Lengths are in cells of the
 * director's own grid and times in seconds of the show: a cell is
 * 0.2 m / 128 = 1.56 mm of the plate.
 *
 * Where the numbers come from. Four of them make the texture, and it is two
 * lengths and a threshold that they set, not a taste for each:
 *
 *   The core. A defect's middle is disordered over sqrt(K / A), which is one
 *   cell here. It was a third of a cell (K 0.22, A 1.65), so a defect sat
 *   pinned to the grid and elasticity did nothing in a minute: what moved the
 *   texture was the bilinear carry's own blur, some thirty times stronger.
 *
 *   The spacing. A straight bundle of an extensile nematic buckles where its
 *   activity beats its stiffness, (1 + lambda) Z / 2 > K, and the wave that
 *   grows fastest is some 2 pi SCREEN / sqrt(sqrt(B / K) - 1) cells long, with
 *   B the left side. At the top of the dial that is about 17 cells, an eighth
 *   of the plate, and the model this was tuned in (128 by 128, the full
 *   equations, 40 s) holds 20 to 30 defects of each sign there, for ever.
 *
 *   The threshold is real: below an Active Nematic of about 0.15 the same
 *   liquid lies still and its defects meet and vanish.
 */

/** The director grid's side (128 by 128). */
export const NEMATIC_N = 128;

/** Landau and de Gennes: how fast the order parameter returns to its own value, 1/s. */
export const NEMATIC_LANDAU_A = 4;

/** Frank's one elastic constant over the rotational viscosity, cells squared a second. */
export const NEMATIC_ELASTIC_K = 4;

/**
 * The active flow at the top of the dial, cells squared a second: a stress
 * -zeta Q drives the liquid at Z times the divergence of Q (per cell), against
 * the glass's drag. The flow it makes is about 1.4 cells a second, 2 mm/s on
 * the plate. Kinesin and microtubule films run at some 10 micrometres a second
 * with a texture a tenth of a millimetre across: the same picture, here drawn
 * a hundred times larger so a room can see it, which is the one thing past real.
 */
export const NEMATIC_ACTIVITY_MAX = 30;

/**
 * The screening length, in cells: how far the layer's own viscosity carries a
 * push sideways before the glass's drag stops it, sqrt(eta / friction).
 */
export const NEMATIC_SCREEN = 3.5;

/** Flow alignment, Beris and Edwards' lambda: how far a rod turns into a strain. Under 1 for rods of finite length. */
export const NEMATIC_TUMBLE_LAMBDA = 0.78;

/** Planar anchoring at the oil's edge, 1/s: the rods lie along it. */
export const NEMATIC_ANCHOR_W = 8;

/** Sweeps of the flow's solve a step; each starts from the last step's answer. */
export const NEMATIC_FLOW_SWEEPS = 4;

/** Clamped Active Nematic strength in `[0, 1]`; `0` when off. */
export function activeNematicStrength(dial: number): number {
  return Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
}

/** The active flow's strength for the dial, cells squared a second. */
export function nematicActivity(dial: number): number {
  return activeNematicStrength(dial) * NEMATIC_ACTIVITY_MAX;
}
