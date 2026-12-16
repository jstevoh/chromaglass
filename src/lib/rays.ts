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

/**
 * What of the plate the rays frame (PLAN 52-13l): the plate's own view, as the
 * plate shader's uniforms hold it this frame, so the wall drawn by rays shows
 * what the plate shows and not the whole dish from a metre up.
 *
 * Why it matters. The first rays framed the whole 20 cm dish and its margin
 * whatever the plate showed, and the plate at its rest zoom shows two thirds
 * of the dish across the screen's longer side (`uvToFluid` in wgsl/plate.ts:
 * a screen pixel over 1.5 times the longer side, at Macro Zoom 1). Filmed side
 * by side on the lamp, the plate's dye filled its frame and the rays' sat in
 * the middle of a white field: colourfulness 25 against 51 (52-13y), from the
 * share of the frame the dye covered and not from the finish.
 *
 * The plate's framing is an affine map from the screen to the plate: a centre
 * (the plate uv at the screen's middle), a scale and a turn. It is written as
 * three numbers and a turn so the app can stand its camera on them:
 *  - `cx`, `cy`: the plate uv at the picture's middle;
 *  - `span`: how much of the plate (in uv) the picture's height covers;
 *  - `turn`: the plate's spin (the turntable, `rotation0`), radians, as
 *    `uvToFluid` turns the screen by it: plate = centre + R(-turn) (screen
 *    offset in heights) × span, screen up being the plate's (sin, cos) of it.
 * Two ways the plate frames layer 0, both read here from its uniforms:
 *  - the plate's camera (`uvToFluid`): centre `camCenter`, the screen's height
 *    over 1.5 times its longer side over `camZoom`, which is the Macro Zoom
 *    and the closeup alike (the camera's shot);
 *  - the dishes spread (`dishToPlate`, Dish Spread above 0.001): the lead
 *    dish's own disc, a little right of the middle, the dish's diameter the
 *    disc's; outside the disc the plate draws the stage, the rays the margin.
 * The kaleidoscope folds the screen into wedges, which a camera cannot: the
 * rays frame the plate's unfolded view under it. The second plate's throw is
 * not followed because the rays draw the lead plate only.
 *
 * Each frame the page sends the plate's own numbers, read from the uniforms
 * the plate was just given (never a second working-out of them, as the
 * dimmer is not, 52-13q), and the app lays its camera and lamps on them
 * (RayFields.swift). `span` 0, which an older page sends, is the whole dish.
 */
export interface RayView { cx: number; cy: number; span: number; turn: number }
/** The plate's uniforms that frame layer 0 (wgsl/plate.ts `uvToFluid`, `dishToPlate`), as plateUniforms.ts packs them. */
export interface RayViewUniforms {
  /** The plate's canvas, pixels (`resolution`). */
  width: number; height: number;
  /** `camCenter`, plate uv, and `camZoom`. */
  cx: number; cy: number; zoom: number;
  /** `rotation0`, radians. */
  rotation: number;
  /** `dishSpread`, 0 to 1 (already eased out under the closeup). */
  dishSpread?: number;
}
/** The whole dish, as the rays framed it before 52-13l and as a body with no view is read. */
export const RAY_VIEW_WHOLE: RayView = { cx: 0.5, cy: 0.5, span: 0, turn: 0 };
const smooth01 = (e0: number, e1: number, x: number) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
export function rayView(u: RayViewUniforms): RayView {
  const fin = (v: number, d: number) => (Number.isFinite(v) ? v : d);
  const w = Math.max(1, fin(u.width, 1)), h = Math.max(1, fin(u.height, 1)), aspect = w / h, turn = fin(u.rotation, 0);
  const sp = Math.max(0, Math.min(1, fin(u.dishSpread ?? 0, 0)));
  if (sp > 0.001) {
    // dishToPlate for layer 0, its centre, cover and opening as written there.
    const cen = [0.5 + 0.144 * sp / aspect, 0.5 - 0.02 * sp];
    const cover = Math.sqrt(aspect * aspect + 1) * 1.02, open = smooth01(0, 0.1, sp);
    const rad = cover + (0.98 + (0.66 - 0.98) * sp - cover) * open;
    const dx = (0.5 - cen[0]) * aspect / rad, dy = (0.5 - cen[1]) / rad;
    const c = Math.cos(-turn), s = Math.sin(-turn);
    return { cx: 0.5 + c * dx - s * dy, cy: 0.5 + s * dx + c * dy, span: 1 / rad, turn };
  }
  const zoom = Math.max(1e-3, fin(u.zoom, 1));
  return { cx: fin(u.cx, 0.5), cy: fin(u.cy, 0.5), span: h / (Math.max(w, h) * 1.5 * zoom), turn };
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
  /** The glint pass's satellite buffer read back whole (eight floats a speck: `Sat` in gpu/wgsl/satellites.ts), or null. */
  satellites?: Float32Array | null;
  dyeStrength: number;
  /** The finish's dials; left out, no tail is written and the app finishes at a dimmer of 1 and the knee at the lamp. */
  finish?: RayFinishInput;
  /** What of the plate the picture frames (52-13l); left out, the whole dish. */
  view?: RayView;
  dish?: number;
  depth?: number;
  sentAt?: number;
}

function writeSphere(body: Float32Array, o: number, u: number, v: number, r: number, dish: number, depth: number): number {
  body[o++] = (u - 0.5) * dish;
  body[o++] = (v - 0.5) * dish;
  body[o++] = bubbleCentreZ(r, depth);
  body[o++] = r;
  body[o++] = FILM_TOP_NM;
  body[o++] = FILM_WATERLINE_NM;
  body[o++] = FILM_IOR;
  body[o++] = 0;
  return o;
}

/**
 * The fields as the bytes the app reads (mac/Sources/ChromaGlassRay/RayFields.swift):
 *
 *   0  u32 magic "CGR1"      4 u32 frame       8 u32 heights' side (0: level)
 *   12 u32 dye's side        16 u32 motion's side (0: none)   20 u32 spheres
 *   24 u32 lamp (0 bright, 1 dark, 2 gels)     28 f32 the view's turn, radians
 *   32 f32 dish, m           36 f32 depth, m   40 f32 dye strength
 *   44 f32 the view's centre u, 48 f32 its v, 52 f32 its span (0: the whole dish), 52-13l
 *   56 f64 sent, ms since the epoch
 *
 * then heights (side² f32, metres), the dye (side² × 4 f32, absorbance a
 * metre), the motion (side² × 2 f32, plate uv the liquid there moved since
 * the last fields) and the spheres (the bubble list followed by any live
 * satellite specks, 8 f32 each: centre x, y, z and radius in metres, the
 * film at the crown and the waterline in nm, its index, and the medium
 * inside, 0 for air), and, when `finish` is given, its tail
 * (RAY_FINISH_MAGIC above).
 */
export function encodeRayFields(f: RayFieldsInput): Uint8Array {
  const dish = f.dish ?? DISH_METRES, depth = f.depth ?? DISH_GAP_METRES;
  const hs = f.heights ? f.heights.side : 0, ds = f.dye.side, ms = f.vel ? f.vel.side : 0, n = Math.max(0, f.bubbles.count);
  const sat = f.satellites;
  const satSlots = sat ? Math.floor(sat.length / 8) : 0;
  let liveSpecks = 0;
  for (let i = 0; i < satSlots; i++) {
    if (sat![i * 8 + 5] >= 0.5) liveSpecks++;
  }
  const spheres = n + liveSpecks;
  const floats = hs * hs + ds * ds * 4 + ms * ms * 2 + spheres * 8;
  const tail = f.finish ? RAY_FINISH_BYTES : 0;
  const out = new Uint8Array(RAY_FIELDS_HEADER + floats * 4 + tail);
  const head = new DataView(out.buffer, 0, RAY_FIELDS_HEADER);
  head.setUint32(0, RAY_FIELDS_MAGIC, true);
  head.setUint32(4, f.frame >>> 0, true);
  head.setUint32(8, hs, true);
  head.setUint32(12, ds, true);
  head.setUint32(16, ms, true);
  head.setUint32(20, spheres, true);
  head.setUint32(24, RAY_LAMPS.indexOf(f.lamp), true);
  head.setFloat32(32, dish, true);
  head.setFloat32(36, depth, true);
  head.setFloat32(40, f.dyeStrength, true);
  // The view (52-13l): a body without one leaves the four zero, which the app reads as the whole dish, as before.
  if (f.view && Number.isFinite(f.view.span) && f.view.span > 0 && [f.view.cx, f.view.cy, f.view.turn].every(Number.isFinite)) {
    head.setFloat32(28, f.view.turn, true);
    head.setFloat32(44, f.view.cx, true);
    head.setFloat32(48, f.view.cy, true);
    head.setFloat32(52, f.view.span, true);
  }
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
    o = writeSphere(body, o, p[i * 4], p[i * 4 + 1], Math.max(0, p[i * 4 + 2]) * dish, dish, depth);
  }
  // Satellite specks (PLAN 52-13j): each live speck is already a sphere of air in metres (not a share of the dish).
  for (let i = 0; i < satSlots; i++) {
    const k = i * 8;
    if (sat![k + 5] < 0.5) continue;
    o = writeSphere(body, o, sat![k], sat![k + 1], Math.max(0, sat![k + 2]), dish, depth);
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
