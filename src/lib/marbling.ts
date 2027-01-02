/**
 * Razor-sharp marbling, strict oil/water dye partitioning, and hand-on-glass
 * stick-slip kinematics for the thin-gap Hele-Shaw solver (PLAN 34a-17).
 *
 * Pure constants and dimensionless transfer functions shared between the
 * WebGPU solver (`gpu/fluid/cover.ts`, `gpu/wgsl/marbling.ts`) and UI / tests.
 */

/**
 * Hydrophobic phase-boundary barrier exponent across oil/water menisci in
 * `dyeDispersePartition`. At `oilPartition = 1` across a sharp meniscus
 * (`|φ_L - φ_R| = 0.8`), cross-interface diffusive/dispersive dye flux scales
 * by `exp(-24 * 0.8) ≈ 4.6e-9`, keeping oil-bound and water-bound dyes strictly
 * separated while preserving exact mass balance (`fE(p) ≡ fW(p+1)`).
 */
export const OIL_PARTITION_BARRIER = 24;

/**
 * Peak conservative TVD anti-diffusive flux gain in `marbleSharpen` at
 * `oilPartition = 1`. Bounded strictly under `0.25` with a minmod slope limiter
 * so combed Ebru / Suminagashi filaments compress to razor-sharp 1–2 cell
 * bands without overshoot, ringing, or negative pigment.
 */
export const MARBLE_SHARPEN_GAIN = 0.22;

/**
 * Coulomb / Stribeck static-to-kinetic yield scale for `stickSlip` in `hsPrep`.
 * Below the yield speed `v_c`, static glass adhesion multiplies wall drag
 * (`1 + strength * STICK_SLIP_PIN_GAIN`); past `v_c`, the fourth-power Stribeck
 * release snaps drag back to kinetic slip with a bounded elastic-meniscus kick.
 */
export const STICK_SLIP_PIN_GAIN = 14;
export const STICK_SLIP_CRIT_BASE = 0.14;
export const STICK_SLIP_CRIT_SPAN = 0.52;
export const STICK_SLIP_SNAP_GAIN = 0.28;

/** Clamped Oil Partition strength in `[0, 1]`; `0` when off. */
export function oilPartitionStrength(dial: number): number {
  return Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
}

/** Clamped Stick-Slip strength in `[0, 1]`; `0` when off. */
export function stickSlipStrength(dial: number): number {
  return Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
}

/**
 * Stribeck kinetic release factor in `[0, 1]` at dimensionless motion speed
 * `speed` and dial `strength`: `0` (statically pinned to the glass) well below
 * yield `v_c`, snapping steeply to `1` (free kinetic slip) past `v_c`.
 */
export function stickSlipRelease(speed: number, strength: number): number {
  const s = stickSlipStrength(strength);
  if (s <= 0) return 1;
  const v = Math.max(0, Number.isFinite(speed) ? speed : 0);
  const vc = STICK_SLIP_CRIT_BASE + STICK_SLIP_CRIT_SPAN * s;
  const r = v / vc;
  const r2 = r * r;
  const r4 = r2 * r2;
  return r4 / (1 + r4);
}
