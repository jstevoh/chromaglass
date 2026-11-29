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
 *   mobility `4m(1 - m)` (to prevent Ostwald ripening, `ferrorest.mjs`), which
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
  CH_SUBSTEPS,
  DYE_WEIGHT,
  LIQUID_DENSITY,
  NU_REF,
  PLATE_METRES,
  REST_GAP_METRES,
  SPIN_OIL_LIGHT,
  THIN_GAP_THICKNESS,
  oilBodyLn,
  oilLightnessOf,
  thinGapViscosity,
} from './constants';
import { FILM_FROM, type FilmMagnet } from '../standing';
import type { GpuStepParams } from '../solverTypes';
import { MAGNET_RADIUS, discFieldVec } from '../wgsl/magnetDisc';
import {
  FERRO_DENSITY,
  SPIKE_B_REF,
  SPIKE_FULL,
  SPIKE_ONSET,
  SPIKE_PITCH,
  WATER_DENSITY,
  fieldOnAxis,
} from '../wgsl/spikes';

/** Reference grid where the baseline Cahn-Hilliard mobility (`0.006 + 0.012 * sharp` x 4 at 60 Hz) was tuned. */
export const PHASE_CH_GRID = 384;
/** Maximum per-substep `M * dt` aimed for when choosing substeps, matching the `phaseSharp = 1` baseline (`0.018`). */
export const PHASE_CH_MAX_M = 0.018;
/** Hard explicit stability cap under `1.9 / 80 = 0.02375` (`phaseMu` double-well headroom). */
export const PHASE_CH_STABLE = 0.022;
/** Cap on Cahn-Hilliard substeps per solver step. */
export const PHASE_CH_SUBSTEPS = 16;

/** Rosensweig capillary length `l_c` in metres, from `SPIKE_PITCH = 2 pi l_c / PLATE_METRES`. */
const FERRO_LC = (SPIKE_PITCH * PLATE_METRES) / (2 * Math.PI);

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
  const mStepRef = CH_SUBSTEPS * (0.006 + 0.012 * sh);
  const dxRef = PLATE_METRES / PHASE_CH_GRID;
  const dx = PLATE_METRES / Math.max(1, n);
  const mStep = mStepRef * (s * 60) * ((dxRef * dxRef) / (dx * dx));
  const subs = mStep > 0
    ? Math.max(1, Math.min(PHASE_CH_SUBSTEPS, Math.ceil(mStep / PHASE_CH_MAX_M - 1e-9)))
    : 0;
  const mSub = subs > 0 ? Math.min(PHASE_CH_STABLE, mStep / subs) : 0;
  out[0] = subs;
  out[1] = mSub;
  return out;
}

/** Pull scalar `A.a.x` passed to `phaseCapillary` on a thin gap. */
export function phaseCapillaryPull(coverH2: number, perSecond: number, n: number): number {
  return FERRO_TENSION_GAP * coverH2 * perSecond * n * n;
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
): boolean {
  const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
  if (!(seconds > 0)) return false;
  const upright = Math.max(0, Math.min(1, p.plateUpright ?? 0));
  const gl = Math.hypot(p.gravityX ?? 0, p.gravityY ?? -1) || 1;
  const gx = (upright * (p.gravityX ?? 0)) / gl;
  const gy = (upright * (p.gravityY ?? -1)) / gl;
  const rg = p.rockGain ?? 1;
  const tx = rg * (p.rockX || 0) + gx;
  const ty = rg * (p.rockY || 0) + gy;
  if (Math.hypot(tx, ty) <= 1e-6) return false;
  const wWater = (FERRO_DENSITY - WATER_DENSITY) / LIQUID_DENSITY;
  const scale = thin
    ? (FERRO_FALL * coverH2 * seconds) / (PLATE_METRES * Math.max(disp, 1e-9))
    : (wWater * DYE_WEIGHT * seconds) / Math.max(disp, 1e-9);
  out[offset] = scale * tx;
  out[offset + 1] = scale * ty;
  if (thin && oilOn) {
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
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
      s += (m.strength * discFieldVec(Math.hypot(x - m.x, y - m.y), m.height, radius)[1]) / SPIKE_B_REF;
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
    const closePair = active.some((a, i) => active.some((b, j) => j > i && Math.hypot(a.x - b.x, a.y - b.y) < 1 / 12));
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
