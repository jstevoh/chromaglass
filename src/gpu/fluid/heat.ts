/**
 * The lamp's heat diffusion on the older solver path (`heatVisc`), beside
 * `soap.ts` so `../fluid.ts` stays under its 100 KB limit (PLAN 36e-6).
 *
 * Heat diffuses through water with thermal diffusivity `KAPPA_WATER` ≈ 1.4e-7 m²/s,
 * about 350 times faster than a dye or salt does (Lewis number Le ≈ 350).
 * Heat previously shared the dye's `diffusionRate`, leaving the 12 presets
 * with `diffusionRate` at 0 with no heat spreading at all. Now heat has its
 * own physical diffusivity term; `doubleDiffusion` raises the heat's alone
 * to simulate double-diffusive convection (salt fingers).
 *
 * Precision: in `rgba16float` (FP16), heat's per-step change at real κ is below
 * half-float precision (~0.0009 cells²/step, truncating to 0.0% on SwiftShader).
 * The step's duration in physical seconds is `seconds` (from `magnetSeconds`).
 * We accumulate `heatSeconds` until the accumulated heat diffusion coefficient
 * reaches ≥ 0.02, where half-float changes survive quantization without loss,
 * or whenever `doubleDiffusion` is elevated.
 *
 * While the plate's boil runs (`boilLive`), `stepPlateBoil` already conducts
 * heat sideways across the water-and-glass sandwich (`PLATE_BOIL_WGSL` `q_cond`,
 * at water and glass together) and keeps the float32 temperature in
 * `boilAlpha.g`. Running `heatVisc` on top of it diffused the heat twice
 * (1.53× `4κt` at Double Diffusion 0, and 27.6× more at Double Diffusion 1).
 * Skipping `heatVisc` and clearing `heatSeconds` while `boilLive` is true keeps
 * one diffusion at the sandwich's own κ and leaves nothing accumulated for
 * the first step after the boil ends.
 */
import { DYE_WEIGHT, HEAT_LIFT, KAPPA_WATER, LAMP_HEAT, OIL_THERMAL_DSIGMA, oilTensionOf, PLATE_METRES } from './constants';
import { hypot } from '../../lib/hypot';

/**
 * Compute `[nextHeatSeconds, heatVisc]` into `out` with zero per-frame allocations.
 */
export function heatViscPlan(
  boilLive: boolean,
  n2: number,
  doubleDiff: number,
  magnetSeconds: number | undefined,
  heatSeconds: number,
  out: Float64Array,
  plate = PLATE_METRES,
): Float64Array {
  if (boilLive) {
    out[0] = 0;
    out[1] = 0;
    return out;
  }
  const seconds = Math.max(0, Math.min(0.1, magnetSeconds ?? 1 / 60));
  let nextSeconds = heatSeconds + seconds;
  const heatRate = (KAPPA_WATER / (plate * plate)) * (1 + 99 * doubleDiff) * n2;
  const heatA = nextSeconds * heatRate;
  let heatVisc = 0;
  if (heatA >= 0.02 || doubleDiff > 0) {
    heatVisc = heatA;
    nextSeconds = 0;
  }
  out[0] = nextSeconds;
  out[1] = heatVisc;
  return out;
}

/**
 * Pack `mixForce` / `rimLaplace` uniform arguments cleanly (`heat.ts` keeps `../fluid.ts` under 100 KB).
 */
export function mixForceArgs(
  p: { gravityX?: number; gravityY?: number; gravityReach?: number; magnetSeconds?: number },
  pull: number,
  cells: number,
  upright: number,
  sealed: boolean,
  buoy: number,
  oil: number,
  thin: boolean,
  coverH2: number,
  perSecond: number,
  n: number,
  plate = PLATE_METRES,
): [number, number, number, number, number, number, number, number] {
  const gl = hypot(p.gravityX ?? 0, p.gravityY ?? -1) || 1;
  const gx = upright * (p.gravityX ?? 0) / gl;
  const gy = upright * (p.gravityY ?? -1) / gl;
  const dt = p.magnetSeconds ?? 1 / 60;
  const lamp = upright > 0.001 ? LAMP_HEAT * upright * dt : 0;
  const thermoPull = oil * oilTensionOf(OIL_THERMAL_DSIGMA, thin, plate) * (thin ? coverH2 : 1) * perSecond * n * n;
  const wax = buoy * DYE_WEIGHT * perSecond;
  const heatLift = buoy * HEAT_LIFT * perSecond;
  // On a level plate (lamp == 0) A.a.w is unread by mixForce, so pass exact thermoPull; when upright, mixForce derives dσ/dT from A.a.x.
  const reachOrThermo = lamp > 0 ? Math.max(0.05, Math.min(0.5, p.gravityReach ?? 0.3)) : thermoPull;
  return [pull, cells, lamp, reachOrThermo, gx, gy, sealed ? 0 : wax, sealed ? 0 : heatLift];
}
