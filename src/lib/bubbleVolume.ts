/**
 * One air-volume law for trapped bubbles between two glasses, and the one
 * reading of the live gap under a bubble (PLAN 38h-16d, 38h-20c).
 *
 * A pocket narrower than the gap (plan radius r <= half-gap ρ) is a ball
 * held off both glasses by surface tension, holding 4/3 π r³. Past the
 * half-gap it is a pancake: a flat cylinder of radius f = r − ρ spanning the
 * gap 2ρ, ringed by a half-torus meniscus of tube radius ρ (by Pappus,
 * 2πρ f² + π²ρ² f + 4/3 π ρ³). Both meet at 4/3 π ρ³ when r = ρ.
 *
 * `bubbleRadius` is the exact closed-form inverse (cube root for a ball,
 * quadratic in f for a pancake), so merges, tears, inflation, breath, cover
 * moves and drift across a curved dish all conserve real air volume with no
 * iteration and no allocation. `bubbleGapAt` is the single reading of the
 * live gap at a point, preferring the solver's async gap readback
 * (`gapField`) when landed and falling back to the closed-form curved rest
 * law (`fluid/gap.ts`).
 */
import { DISH_GAP_FIELD_METRES, DISH_GAP_RANGE, DISH_REST_GAP } from './turntable';

const FOUR_THIRDS_PI = (4 / 3) * Math.PI;
const PI2 = Math.PI * Math.PI;
const SHARED = new Float64Array(4);

/*
  One implementation for both the pure functions and the hot-loop `void`
  wrappers (PLAN 46j-4b, 46j-4c, 46j-4f): `volInto` and `radiusInto` cross
  function boundaries through a typed array and return `void`, so they box
  no float arguments or return values once V8 optimizes them — either by
  inlining them or by compiling them standalone as leaf helpers with no calls
  inside them. Measured on `eargcbubbles.mjs --merge-alone` (PLAN 46j-4f):
  that did NOT hold for `pairVolumesInto`, a wrapper called once a merge
  that read `buf[2..3]` and held `va` across two `volInto` calls. Under the
  800-byte cumulative inlining budget on Node 22, TurboFan inlined
  `pairReach` (351), `getPrev` (152), `keepNext` (67) and `radiusInto` (179)
  — 749 bytes in all — leaving `pairVolumesInto` (69) and `commit` (280) out
  of line; unoptimized `pairVolumesInto` boxed all four array reads (226.2 B
  a merge against 162.2 at 3000, 1.39x). On Node 25 at budget 630, even after
  Maglev compiled `pairVolumesInto`, leaving it out of line boxed three reads
  held live across the `volInto` calls (+48.0 B a merge, 244.4 against 196.4).
  `stepBubbleMerges` therefore calls the leaf `volInto` directly.
*/

/** Read `(r, rho)` from `buf[0..1]`; write air volume to `buf[0]`. */
export function volInto(buf: Float64Array): void {
  const r = buf[0], rho = buf[1];
  if (!(r > 0) || !(rho > 0)) { buf[0] = 0; return; }
  if (r <= rho) { buf[0] = FOUR_THIRDS_PI * r * r * r; return; }
  const f = r - rho;
  buf[0] = 2 * Math.PI * rho * f * f + PI2 * rho * rho * f + FOUR_THIRDS_PI * rho * rho * rho;
}

/** Read `(volume, rho)` from `buf[0..1]`; write plan radius to `buf[0]`. */
export function radiusInto(buf: Float64Array): void {
  const volume = buf[0], rho = buf[1];
  if (!(volume > 0) || !(rho > 0)) { buf[0] = 0; return; }
  const ball = FOUR_THIRDS_PI * rho * rho * rho;
  if (volume <= ball) { buf[0] = Math.cbrt(volume / FOUR_THIRDS_PI); return; }
  const p = Math.PI * rho;
  const u = volume / p - (4 / 3) * rho * rho;
  buf[0] = rho + (Math.sqrt(p * p + 8 * u) - p) * 0.25;
}

/** Air volume of a pocket of plan radius `r` in a gap of half-gap `rho` (same units for both). */
export function bubbleVolume(r: number, rho: number): number {
  SHARED[0] = r; SHARED[1] = rho;
  volInto(SHARED);
  return SHARED[0];
}

/** Plan radius `r` of a pocket holding `volume` of air in a gap of half-gap `rho` (exact inverse of `bubbleVolume`). */
export function bubbleRadius(volume: number, rho: number): number {
  SHARED[0] = volume; SHARED[1] = rho;
  radiusInto(SHARED);
  return SHARED[0];
}

/**
 * Resize a pocket of radius `r` when the half-gap under it changes from
 * `rhoFrom` to `rhoTo`, keeping its air volume unchanged. A ball that fits in
 * both gaps keeps its exact radius without rounding through `cbrt`.
 */
export function bubbleResize(r: number, rhoFrom: number, rhoTo: number): number {
  SHARED[0] = r; SHARED[1] = rhoFrom; SHARED[2] = rhoTo;
  resizeInto(SHARED);
  return SHARED[0];
}

/** Volume of a pocket divided by the gap 2ρ: the glass-to-glass column area its air would fill (same squared units as `r`). */
export function bubbleColumn(r: number, rho: number): number {
  if (!(r > 0) || !(rho > 0)) return 0;
  return bubbleVolume(r, rho) / (2 * rho);
}

/**
 * The share of a column of gap 2ρ that a pocket of plan radius `r` fills
 * where it stands, averaged over its disc: its volume over πr²·2ρ. Under
 * the half-gap the pocket is a ball (2r/3ρ); past it, the pancake above,
 * climbing towards 1 as the flat middle takes over. Same units for r and ρ.
 */
export function voidShare(r: number, rho: number): number {
  if (!(r > 0) || !(rho > 0)) return 0;
  if (r <= rho) return (2 * r) / (3 * rho);
  return Math.min(1, bubbleVolume(r, rho) / (Math.PI * r * r * 2 * rho));
}

/**
 * Live gap in metres at `(x, y)` in `0..grid` coordinates. Samples the
 * solver's async gap readback (`gapField`, `gapSide`² floats in gap units)
 * bilinearly when present and `> 0.001`, matching `airHalfGap` in
 * `gpu/wgsl/bubbleOptics.ts` (PLAN 38h-16w), and otherwise falls back to the
 * closed-form rest dish law (`fluid/gap.ts`). Returns `gapMetres` verbatim on
 * a flat dish with no field so flat checks keep exact bit equality.
 */
export function bubbleGapAt(
  x: number,
  y: number,
  grid: number,
  gapMetres: number,
  gapCurve: number,
  gapField: Float32Array | null,
  gapSide: number,
): number {
  SHARED[0] = x; SHARED[1] = y; SHARED[2] = gapMetres; SHARED[3] = gapCurve;
  gapInto(SHARED, grid, gapField, gapSide);
  return SHARED[0];
}

/** Read `(x, y, gapMetres, gapCurve)` from `buf[0..3]`; write live gap (m) to `buf[0]`. */
export function gapInto(buf: Float64Array, grid: number, gapField: Float32Array | null, gapSide: number): void {
  const x = buf[0], y = buf[1], gapMetres = buf[2], gapCurve = buf[3];
  if (gapField !== null && gapSide > 0 && gapField.length === gapSide * gapSide) {
    const fx = Math.max(0, Math.min(gapSide - 1, (x / grid) * gapSide - 0.5));
    const fy = Math.max(0, Math.min(gapSide - 1, (y / grid) * gapSide - 0.5));
    const i0 = Math.floor(fx), j0 = Math.floor(fy);
    const i1 = Math.min(gapSide - 1, i0 + 1), j1 = Math.min(gapSide - 1, j0 + 1);
    const tx = fx - i0, ty = fy - j0;
    const g00 = gapField[j0 * gapSide + i0];
    const g10 = gapField[j0 * gapSide + i1];
    const g01 = gapField[j1 * gapSide + i0];
    const g11 = gapField[j1 * gapSide + i1];
    const g0 = g00 + (g10 - g00) * tx;
    const g1 = g01 + (g11 - g01) * tx;
    const g = g0 + (g1 - g0) * ty;
    if (g > 0.001) { buf[0] = g * DISH_GAP_FIELD_METRES; return; }
  }
  const bow = DISH_REST_GAP * gapCurve * 2;
  if (bow === 0) { buf[0] = gapMetres; return; }
  const ux = x / grid - 0.5, uy = y / grid - 0.5;
  const r2 = Math.min(1, (ux * ux + uy * uy) * 4);
  const units = Math.min(DISH_GAP_RANGE[1], Math.max(DISH_GAP_RANGE[0], gapMetres / DISH_GAP_FIELD_METRES - bow * (r2 - 0.5)));
  buf[0] = units * DISH_GAP_FIELD_METRES;
}

/** Read `(r, addVolume, rho)` from `buf[0..2]`; write inflated radius to `buf[0]`. */
export function injectInto(buf: Float64Array): void {
  const add = buf[1], rho = buf[2];
  buf[1] = rho;
  volInto(buf);
  buf[0] += add;
  radiusInto(buf);
}

/** Read `(r, rhoFrom, rhoTo)` from `buf[0..2]`; write resized radius to `buf[0]`. */
export function resizeInto(buf: Float64Array): void {
  const r = buf[0], rhoFrom = buf[1], rhoTo = buf[2];
  if (!(r > 0) || !(rhoFrom > 0) || !(rhoTo > 0) || rhoFrom === rhoTo || (r <= rhoFrom && r <= rhoTo)) return;
  volInto(buf);
  buf[1] = rhoTo;
  radiusInto(buf);
}
