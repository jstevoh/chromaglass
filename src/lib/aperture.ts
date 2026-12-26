/**
 * Aperture point-spread laws for every plate highlight (PLAN 47d-2).
 *
 * `lib/glint.ts` defines the lens geometry (magnification, defocus disc
 * radius, Airy radius, iris blades, diffraction share). This module computes
 * the exact Cauchy scale-mixture weights that turn the 1D Lorentzian profile
 * `(r_a / π) / (t² + r_a²)` along each iris blade normal into a small cascade
 * of 1D Gaussians — the 1D twin of the ISO 9358 veiling-glare pyramid in
 * `gpu/camera.ts` (PLAN 38q-1b) — so every specular highlight in linear light
 * receives the lens's real aperture disc and chromatic six-pointed star in
 * O(1) cost per pixel with zero noise and exact energy conservation.
 */

import {
  IRIS_BLADES,
  SPIKE_SHARE,
  WAVELENGTH,
  WIDE_OPEN,
  airyRadiusPx,
  defocusRadiusPx,
} from './glint';

/** Number of 1D Gaussian scale levels per diffraction spike axis. */
export const STAR_LEVELS = 7;
/** Standard deviation of the finest 1D Gaussian level, pixels. */
export const STAR_SIGMA0 = 0.8;
/** Pixel step multiplier between taps for each cascade transition `l -> l + 1`. */
export const STAR_STEPS = [1, 2, 4, 8, 16, 32] as const;
/** Incremental 1D Gaussian sigma added at each cascade transition `l -> l + 1`, pixels. */
export const STAR_KSIG = [1.0, 2.0, 4.0, 8.0, 16.0, 32.0] as const;

/** Effective cumulative sigma of each level in the 1D Gaussian cascade, pixels. */
export const STAR_SIGMAS: readonly number[] = (() => {
  const out = [STAR_SIGMA0];
  let s2 = STAR_SIGMA0 * STAR_SIGMA0;
  for (let i = 0; i < STAR_KSIG.length; i++) {
    s2 += STAR_KSIG[i] * STAR_KSIG[i];
    out.push(Math.sqrt(s2));
  }
  return out;
})();

/** Upper cap on the separable 3-rhombi defocus box blur radius, pixels. */
export const DISC_MAX_RADIUS_PX = 48;
/** Total fraction of in-focus highlight energy transferred to one spike pair (two opposite arms). */
export const SPIKE_PAIR_SHARE = (SPIKE_SHARE * Math.PI) / IRIS_BLADES;
/** Number of opposite spike-pair axes (3 for a 6-blade iris). */
export const STAR_AXES = IRIS_BLADES / 2;

function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const e = 1 - poly * Math.exp(-x * x);
  return x < 0 ? -e : e;
}

/**
 * Exact Cauchy scale-mixture weights over `STAR_SIGMAS` for a Lorentzian of
 * half-width `airyPx` (pixels).
 *
 * Since `r_a / (π (t² + r_a²)) = ∫ G_σ(t) √(2/π) (r_a/σ) exp(-r_a²/(2σ²)) d(ln σ)`,
 * the CDF of `σ` is `erfc(r_a / (σ √2))`, so every level's weight is the exact
 * difference across its logarithmic bin edges. `core + sum(weights) + tail === 1`.
 */
export function cauchyScaleWeights(airyPx: number): { core: number; weights: number[]; tail: number } {
  const ra = Math.max(1e-5, airyPx);
  const lnS = STAR_SIGMAS.map((s) => Math.log(s));
  const half = 0.5 * Math.log(2);
  const edges = [lnS[0] - half];
  for (let i = 0; i < lnS.length - 1; i++) edges.push(0.5 * (lnS[i] + lnS[i + 1]));
  edges.push(lnS[lnS.length - 1] + half);
  const cdf = (s: number) => 1 - erf(ra / (s * Math.SQRT2));
  const core = cdf(Math.exp(edges[0]));
  const weights = STAR_SIGMAS.map((_, i) => Math.max(0, cdf(Math.exp(edges[i + 1])) - cdf(Math.exp(edges[i]))));
  const tail = Math.max(0, 1 - cdf(Math.exp(edges[edges.length - 1])));
  return { core, weights, tail };
}

/**
 * In-focus diffraction share `focusW` (0..1) for a highlight at gap depth `z`
 * when focused at `zf`, matching `SPLAT_WGSL` in `gpu/wgsl/glint.ts` with a
 * pixel-scale point core (`aPx = 0.5`).
 */
export function apertureFocusWeight(z: number, zf: number, stop: number, zoom: number, maxRes: number): number {
  const rDefocus = defocusRadiusPx(z, zf, stop, zoom, maxRes);
  const airyG = airyRadiusPx(WAVELENGTH[1], stop, zoom, maxRes);
  const core2 = 0.5 + airyG * airyG;
  return core2 / (core2 + rDefocus * rDefocus);
}

/**
 * Precomputed per-level RGB scale-mixture weights for the 6-blade diffraction
 * star and the exact energy-conserving core weight left at the highlight centre.
 */
export interface StarWeights {
  /** Per-level `[r, g, b]` weights multiplied by `SPIKE_PAIR_SHARE`. */
  levels: [number, number, number][];
  /** Un-diffracted `[r, g, b]` fraction kept at the source pixel so `core + 3 * sum(levels) === 1`. */
  core: [number, number, number];
  /** Upper-glass defocus radius at the active stop/focus/zoom, pixels. */
  discRadiusPx: number;
  /** Iris blade visibility (0 = wide-open circle approximation, 1 = sharp hexagon). */
  blades: number;
}

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Compute all aperture star and disc parameters for a single frame. */
export function computeStarWeights(zf: number, stop: number, zoom: number, maxRes: number): StarWeights {
  const safeStop = Math.max(0.5, stop);
  const rgb = WAVELENGTH.map((wl) => cauchyScaleWeights(airyRadiusPx(wl, safeStop, zoom, maxRes)));
  const levels: [number, number, number][] = [];
  const sumRgb: [number, number, number] = [0, 0, 0];
  for (let l = 0; l < STAR_LEVELS; l++) {
    const lr = rgb[0].weights[l] * SPIKE_PAIR_SHARE;
    const lg = rgb[1].weights[l] * SPIKE_PAIR_SHARE;
    const lb = rgb[2].weights[l] * SPIKE_PAIR_SHARE;
    levels.push([lr, lg, lb]);
    sumRgb[0] += lr;
    sumRgb[1] += lg;
    sumRgb[2] += lb;
  }
  const core: [number, number, number] = [
    Math.max(0, 1 - STAR_AXES * sumRgb[0]),
    Math.max(0, 1 - STAR_AXES * sumRgb[1]),
    Math.max(0, 1 - STAR_AXES * sumRgb[2]),
  ];
  return {
    levels,
    core,
    discRadiusPx: Math.min(DISC_MAX_RADIUS_PX, defocusRadiusPx(1.0, zf, safeStop, zoom, maxRes)),
    blades: smoothstep(WIDE_OPEN, WIDE_OPEN * 2, safeStop),
  };
}
