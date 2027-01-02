/**
 * Spatial plate zones & edge strip sampling for small-club stage lights (PLAN 63-4).
 *
 * Samples 5 stage areas (`left`, `centre`, `right`, `top`, `bottom`) plus an
 * 8-point clockwise outer edge ring (`TL, T, TR, R, BR, B, BL, L`) directly from
 * each live layer's existing `ReadGate` CPU mirror (`gpu.rbDyeView` or CPU
 * `densityR/G/B`), rotating by each dish's turn angle so stage-left/right pars
 * and flanking LED pixel bars follow where dye actually sits on the wall — with
 * zero extra GPU readback or dispatch.
 */

import { rimMask } from './rimMask.ts';

/** Eight clockwise sectors around the outer border: TL, T, TR, R, BR, B, BL, L. */
export const EDGE_RING_COUNT = 8;

/** Spatial zone assignment choices for a fixture group in a Venue Rig (PLAN 63-4). */
export const LIGHTS_ZONES = [
  'auto', 'left', 'centre', 'right', 'top', 'bottom', 'edge', 'edge-left', 'edge-right',
] as const;
export type LightsZone = (typeof LIGHTS_ZONES)[number];

/** Compact spatial colour report carried on the 20 Hz `lights` feed (~140 bytes JSON). */
export interface PlateZones {
  left: string;
  centre: string;
  right: string;
  top: string;
  bottom: string;
  /** 8 clockwise edge-ring `#rrggbb` colours: `[TL, T, TR, R, BR, B, BL, L]`. */
  edge: string[];
}

/** One layer's existing CPU dye mirror handed to `zonesFromLayers`. */
export interface ZoneLayerGrid {
  /** Interleaved RGBA Float32Array (`gpu.rbDyeView`) when running on WebGPU, else null. */
  rgba?: ArrayLike<number> | null;
  /** Separate CPU RGB arrays when running without WebGPU. */
  r?: ArrayLike<number> | null;
  g?: ArrayLike<number> | null;
  b?: ArrayLike<number> | null;
  size: number;
  thinGap: boolean;
  /** Dish turn in radians, anticlockwise as the audience sees it. */
  angle?: number;
}

// 5 named areas (0..4: left, centre, right, top, bottom) + 8 edge ring sectors (5..12).
const BUCKETS = 5 + EDGE_RING_COUNT;
const sumR = new Float64Array(BUCKETS);
const sumG = new Float64Array(BUCKETS);
const sumB = new Float64Array(BUCKETS);
const cnt = new Float64Array(BUCKETS);

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const hexByte = (v: number): string => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');

/**
 * Convert a bucket's mean RGB into `#rrggbb`, preserving relative zone
 * brightness against the plate's brightest zone (`refPeak`) so empty corners
 * dim out while dyed zones stay rich and saturated.
 */
function zoneHex(r: number, g: number, b: number, refPeak: number): string {
  const peak = Math.max(r, g, b);
  if (peak <= 0.001 || refPeak <= 0.001) return '#000000';
  // Scale gently so full-dye zones hit ~0.95 while dimmer areas retain spatial contrast.
  const intensity = clamp01(peak / Math.max(refPeak, 0.08));
  const scale = (0.95 * Math.pow(intensity, 0.72)) / peak;
  return `#${hexByte(r * scale)}${hexByte(g * scale)}${hexByte(b * scale)}`;
}

/**
 * Map a wall-space `(wx, wy)` point (`+x` right, `+y` up) on the outer ring
 * into a clockwise sector index `0..7` starting at top-left:
 *   0: TL (-135° / 135°), 1: T (90°), 2: TR (45°), 3: R (0°),
 *   4: BR (-45°), 5: B (-90°), 6: BL (-135°), 7: L (180°).
 */
function edgeSector(wx: number, wy: number): number {
  // Angle clockwise from top-left (-0.707, +0.707 = 3π/4 rad in standard math coords).
  const a = Math.atan2(wy, wx); // -π..π, 0 = right, π/2 = top
  // Rotate so top-left (3π/4) maps to 0 and clockwise increases 0..2π.
  let cw = (Math.PI * 0.75 - a) % (Math.PI * 2);
  if (cw < 0) cw += Math.PI * 2;
  return Math.floor(((cw / (Math.PI * 2)) * EDGE_RING_COUNT + 0.5)) % EDGE_RING_COUNT;
}

/**
 * Sample spatial zone colours across all live layers in audience wall space.
 * Uses a ~32×32 coarse stride over the existing CPU readback mirror (~1024
 * cells/layer, < 0.05 ms, zero GPU cost). Returns null if no layers are given.
 */
export function zonesFromLayers(layers: readonly ZoneLayerGrid[]): PlateZones | null {
  if (!layers.length) return null;
  sumR.fill(0);
  sumG.fill(0);
  sumB.fill(0);
  cnt.fill(0);

  let anySampled = false;
  for (let l = 0; l < layers.length; l++) {
    const layer = layers[l];
    const n = layer.size | 0;
    if (n <= 0) continue;
    const rgba = layer.rgba ?? null;
    const cr = layer.r ?? null;
    const cg = layer.g ?? null;
    const cb = layer.b ?? null;
    if (!rgba && (!cr || !cg || !cb)) continue;

    anySampled = true;
    const rim = layer.thinGap ? rimMask(n) : null;
    const step = Math.max(1, Math.floor(n / 32));
    const angle = layer.angle ?? 0;
    const cosA = angle ? Math.cos(angle) : 1;
    const sinA = angle ? Math.sin(angle) : 0;

    for (let j = 0; j < n; j += step) {
      // Standard screen coordinates: gy +0.5 at top (j=0), -0.5 at bottom (j=n-1).
      const gy = 0.5 - (j + 0.5) / n;
      const row = j * n;
      for (let i = 0; i < n; i += step) {
        const idx = row + i;
        if (rim && !rim[idx]) continue;

        let rVal: number, gVal: number, bVal: number;
        if (rgba) {
          const o = idx * 4;
          rVal = rgba[o];
          gVal = rgba[o + 1];
          bVal = rgba[o + 2];
        } else {
          rVal = cr![idx];
          gVal = cg![idx];
          bVal = cb![idx];
        }

        const gx = (i + 0.5) / n - 0.5;
        const wx = angle ? gx * cosA - gy * sinA : gx;
        const wy = angle ? gx * sinA + gy * cosA : gy;
        const r2 = wx * wx + wy * wy;

        // 5 stage areas
        if (wx < -0.14) { sumR[0] += rVal; sumG[0] += gVal; sumB[0] += bVal; cnt[0] += 1; }
        if (r2 < 0.085) { sumR[1] += rVal; sumG[1] += gVal; sumB[1] += bVal; cnt[1] += 1; }
        if (wx > 0.14)  { sumR[2] += rVal; sumG[2] += gVal; sumB[2] += bVal; cnt[2] += 1; }
        if (wy > 0.14)  { sumR[3] += rVal; sumG[3] += gVal; sumB[3] += bVal; cnt[3] += 1; }
        if (wy < -0.14) { sumR[4] += rVal; sumG[4] += gVal; sumB[4] += bVal; cnt[4] += 1; }

        // Outer edge ring (r >= 0.25)
        if (r2 >= 0.0625) {
          const bIdx = 5 + edgeSector(wx, wy);
          sumR[bIdx] += rVal;
          sumG[bIdx] += gVal;
          sumB[bIdx] += bVal;
          cnt[bIdx] += 1;
        }
      }
    }
  }

  if (!anySampled) return null;

  let refPeak = 0;
  for (let k = 0; k < BUCKETS; k++) {
    if (cnt[k] <= 0) continue;
    const inv = 1 / cnt[k];
    const p = Math.max(sumR[k] * inv, sumG[k] * inv, sumB[k] * inv);
    if (p > refPeak) refPeak = p;
  }

  const hexOf = (k: number) => (cnt[k] > 0
    ? zoneHex(sumR[k] / cnt[k], sumG[k] / cnt[k], sumB[k] / cnt[k], refPeak)
    : '#000000');

  const edge: string[] = [];
  for (let s = 0; s < EDGE_RING_COUNT; s++) edge.push(hexOf(5 + s));

  return {
    left: hexOf(0),
    centre: hexOf(1),
    right: hexOf(2),
    top: hexOf(3),
    bottom: hexOf(4),
    edge,
  };
}
