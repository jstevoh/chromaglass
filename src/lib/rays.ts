/**
 * The plate drawn by rays in the native Mac app (PLAN 52-13d): the settings that
 * choose it, the physics the page does before the fields leave it, and the
 * bytes the fields cross in.
 *
 * What it is. On a Mac with hardware ray tracing (Apple silicon from the M3),
 * the app's ray tracer (mac/Sources/ChromaGlassRay) can draw the projector in
 * place of the plate shader. It follows light through the scene the solver
 * has: the liquid's surface, the dye, each bubble as the exact sphere it is.
 * The page still runs the solver; what crosses to the app each frame is that
 * state (the fields), not a picture, and the app draws the picture and
 * presents it on the projector drawn by Metal (13-native-1b). The website, the
 * Electron app and the phone are untouched: there Rays does nothing.
 *
 * Why the work is split this way. The fields are the solver's, so they are
 * read where the solver is; what a bubble's shape is in metres, and how deep
 * the dye's colour goes, are physics the page already knows the inputs of, so
 * they are worked out here once, in one place `scripts/rayscene.mjs` reads
 * too, and the app only lays out a scene and lights it.
 */
import { DISH_GAP_METRES, DISH_METRES } from './turntable';
import { physicalLight } from './lightModel';

/** Rays's steps, the setting's value as an index: off, then the tracer's own tiers (RayRenderer.swift) cheapest first. */
export const RAY_TIERS = ['off', 'still', 'low', 'high', 'max'] as const;
export type RayTierName = (typeof RAY_TIERS)[number];

/**
 * The lamp the rays are lit by. In the scene these are only where the lamps
 * stand and what colour they are; the rays do the rest:
 *  - bright field: a lamp under the dish that fills the lens, so level liquid
 *    is the lamp's white and a bubble, a lens that spreads light, reads dark
 *    with a bright core;
 *  - dark field: the lamp under the dish is a ring wholly outside what the
 *    lens sees, so level liquid is black and only light a bubble or a slope
 *    bends reaches the camera, as rims and the double lines of a foam's
 *    borders (what the owner's foam film shows, and the plate's Foam Optics);
 *  - gels: dark field with an azure gel under the dish and a rose one over it,
 *    the two colours of that film.
 */
export const RAY_LAMPS = ['bright', 'dark', 'gels'] as const;
export type RayLampName = (typeof RAY_LAMPS)[number];
/**
 * Bright field by default. Dark field was the first choice (the foam work's,
 * and reelreader found it drew a film's double-line edges), but the first film
 * of the live rays (`node scripts/rayfilm.mjs`, the Mac, 2026-11-29) showed
 * what dark field does to dye: level liquid bends no light, so a wash of dye
 * over it sends none to the lens, and the plate's three colours were gone,
 * the picture black but for bubble rims and the dish's edge (colourfulness 3
 * to the plate's 62). Under bright field the same film kept the dye and showed
 * the bubbles as lenses in it (colourfulness 27). Dark field stays one step
 * away on the Rays Lamp, and a dark field that keeps the dye is PLAN 52-13t.
 */
export const RAY_LAMP_DEFAULT = 0;

const pick = (v: number | undefined, n: number, d = 0) => {
  const k = Math.round(Number.isFinite(v) ? (v as number) : d);
  return Math.max(0, Math.min(n - 1, k));
};
export function raysTier(s: { rays?: number }): RayTierName { return RAY_TIERS[pick(s.rays, RAY_TIERS.length)]; }
export function raysLamp(s: { raysLamp?: number }): RayLampName { return RAY_LAMPS[pick(s.raysLamp, RAY_LAMPS.length, RAY_LAMP_DEFAULT)]; }

/**
 * How strong the dye is in the rays' liquid, as a multiple of the solver's
 * absorbance. The rays work in linear light, and so does the plate's Physical
 * light (52-2): there Beer's law with the solver's own absorbance is the
 * colour, so 1. The plate's Classic light shows exp(-absorbance) as a display
 * value, and a display value T is linear light T^2.2, which is Beer's law with
 * 2.2 times the dye (scripts/rayscene.mjs measured the same square both ways).
 * So under Classic the rays carry 2.2 times the dye, and the projector's
 * colour is as deep drawn by rays as drawn by the plate.
 */
export const RAYS_DYE_CLASSIC = 2.2;
export function raysDyeStrength(s: { lightModel?: number }): number { return physicalLight(s) ? 1 : RAYS_DYE_CLASSIC; }

/** Water's capillary length, sqrt(sigma / (rho g)) = sqrt(0.072 / 9810), in metres. */
export const CAPILLARY_METRES = 0.0027;
/** A bubble's soap film, nm thick at the crown and at the waterline (drained thin at the top, thick where it meets the liquid), and its index. */
export const FILM_TOP_NM = 120, FILM_WATERLINE_NM = 650, FILM_IOR = 1.33;

/**
 * Where a bubble's centre sits, in metres above the glass, for a bubble of
 * radius `r` in liquid `depth` deep. The solver's bubble list is a list of
 * discs and does not carry this, so it is physics put here: a bubble much
 * smaller than the capillary length is held almost wholly under the surface by
 * tension, a sphere with a small cap showing, and a big one sits higher, a
 * dome; the share of its diameter above the waterline goes from a tenth to a
 * half as the radius passes that length. One wider than the liquid is deep
 * rests on the glass. (The meniscus each one lifts round itself is 52-13f.)
 */
export function bubbleCentreZ(r: number, depth: number): number {
  const above = 0.1 + 0.4 * Math.min(1, r / CAPILLARY_METRES);
  return Math.max(depth + r * (2 * above - 1), Math.min(r, depth));
}

/**
 * The finish's tail after the spheres (PLAN 52-13q): `CGT1`, then the plate's
 * dimmer and the tone curve's knee as f32, and one f32 kept for the screen's
 * top (52-3a), 16 bytes. The wall drawn by rays is the plate's wall, so it
 * answers the plate's dials: its Brightness (the dimmer, with the flash
 * guard's gain already in it, as the plate's finish is handed it) and its
 * Light dial (the knee where the tone curve starts to roll off, at the lamp's
 * white under Classic, at half of it at Light 1). A tail and not two of the
 * header's spare floats: those are the view's centre and span (52-13l), and a
 * tail is skipped by an app that reads only as far as the spheres.
 */
export const RAY_FINISH_MAGIC = 0x31544743;
export const RAY_FINISH_BYTES = 16;
export interface RayFinishInput {
  /** The plate's dimmer with the flash guard's gain folded in, 0 to 1 (plate.pack's 'dimmer'). */
  dimmer: number;
  /** Where the tone curve's shoulder starts, as a share of the lamp's white: physicalLight.ts `toneKnee` of the Light dial. */
  knee: number;
}

/** Bytes before the fields; the app's RayFields.swift reads the same offsets. */
export const RAY_FIELDS_HEADER = 64;
/** "CGR1", little-endian. */
export const RAY_FIELDS_MAGIC = 0x31524743;
export const RAY_FIELDS_ROUTE = 'cgframe://frame/fields';

export interface RayFieldsInput {
  frame: number;
  lamp: RayLampName;
  /** The liquid's top in metres on a square grid, or null for level liquid at `depth`. */
  heights: { side: number; data: Float32Array } | null;
  /** The solver's dye, RGBA on a square grid, as absorbance through the whole depth. */
  dye: { side: number; data: Float32Array };
  /** The solver's velocity, RGBA (xy used) on a square grid, and how far the dye moved per unit of it since the last fields sent, in plate uv. */
  vel: { side: number; data: Float32Array } | null;
  travel: number;
  /** The bubble list as the plate is handed it: x, y in plate uv, r as a share of the dish, one spare, four floats a bubble. */
  bubbles: { packed: Float32Array; count: number };
  dyeStrength: number;
  /** The finish's dials; left out, no tail is written and the app finishes at a dimmer of 1 and the knee at the lamp. */
  finish?: RayFinishInput;
  dish?: number;
  depth?: number;
  sentAt?: number;
}

/**
 * The fields as the bytes the app reads (mac/Sources/ChromaGlassRay/RayFields.swift):
 *
 *   0  u32 magic "CGR1"      4 u32 frame       8 u32 heights' side (0: level)
 *   12 u32 dye's side        16 u32 motion's side (0: none)   20 u32 spheres
 *   24 u32 lamp (0 bright, 1 dark, 2 gels)     28 u32 0
 *   32 f32 dish, m           36 f32 depth, m   40 f32 dye strength
 *   44 f32 0, 48 f32 0, 52 f32 0 (the view's centre and span, 52-13l)
 *   56 f64 sent, ms since the epoch
 *
 * then heights (side² f32, metres), the dye (side² × 4 f32, absorbance a
 * metre), the motion (side² × 2 f32, plate uv the liquid there moved since
 * the last fields) and the spheres (8 f32 each: centre x, y, z and radius in
 * metres, the film at the crown and the waterline in nm, its index, and the
 * medium inside, 0 for air), and, when `finish` is given, its tail
 * (RAY_FINISH_MAGIC above).
 */
export function encodeRayFields(f: RayFieldsInput): Uint8Array {
  const dish = f.dish ?? DISH_METRES, depth = f.depth ?? DISH_GAP_METRES;
  const hs = f.heights ? f.heights.side : 0, ds = f.dye.side, ms = f.vel ? f.vel.side : 0, n = Math.max(0, f.bubbles.count);
  const floats = hs * hs + ds * ds * 4 + ms * ms * 2 + n * 8;
  const tail = f.finish ? RAY_FINISH_BYTES : 0;
  const out = new Uint8Array(RAY_FIELDS_HEADER + floats * 4 + tail);
  const head = new DataView(out.buffer, 0, RAY_FIELDS_HEADER);
  head.setUint32(0, RAY_FIELDS_MAGIC, true);
  head.setUint32(4, f.frame >>> 0, true);
  head.setUint32(8, hs, true);
  head.setUint32(12, ds, true);
  head.setUint32(16, ms, true);
  head.setUint32(20, n, true);
  head.setUint32(24, RAY_LAMPS.indexOf(f.lamp), true);
  head.setFloat32(32, dish, true);
  head.setFloat32(36, depth, true);
  head.setFloat32(40, f.dyeStrength, true);
  head.setFloat64(56, f.sentAt ?? 0, true);
  const body = new Float32Array(out.buffer, RAY_FIELDS_HEADER, floats);
  let o = 0;
  if (f.heights) { body.set(f.heights.data.subarray(0, hs * hs), o); o += hs * hs; }
  // The solver's dye is absorbance through the whole depth; the rays want it a
  // metre, so that Beer's law through `depth` gives the plate's own colour back.
  const dd = f.dye.data;
  for (let i = 0; i < ds * ds * 4; i++) body[o + i] = i % 4 === 3 ? 0 : Math.max(0, dd[i] || 0) / depth;
  o += ds * ds * 4;
  if (f.vel) {
    const v = f.vel.data, k = Number.isFinite(f.travel) ? f.travel : 0;
    for (let i = 0; i < ms * ms; i++) { body[o + i * 2] = (v[i * 4] || 0) * k; body[o + i * 2 + 1] = (v[i * 4 + 1] || 0) * k; }
    o += ms * ms * 2;
  }
  const p = f.bubbles.packed;
  for (let i = 0; i < n; i++) {
    const r = Math.max(0, p[i * 4 + 2]) * dish;
    body[o++] = (p[i * 4] - 0.5) * dish;
    body[o++] = (p[i * 4 + 1] - 0.5) * dish;
    body[o++] = bubbleCentreZ(r, depth);
    body[o++] = r;
    body[o++] = FILM_TOP_NM; body[o++] = FILM_WATERLINE_NM; body[o++] = FILM_IOR; body[o++] = 0;
  }
  if (f.finish) {
    const at = RAY_FIELDS_HEADER + floats * 4, t = new DataView(out.buffer, at, RAY_FINISH_BYTES);
    const unit = (v: number, d: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
    t.setUint32(0, RAY_FINISH_MAGIC, true);
    t.setFloat32(4, unit(f.finish.dimmer, 1), true);
    t.setFloat32(8, Math.max(1e-3, unit(f.finish.knee, 1)), true);
    t.setFloat32(12, 1, true);
  }
  return out;
}
