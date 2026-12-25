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
import { CAUCHY_OIL, CAUCHY_WATER } from './optics';
import { BORDER_RADIUS_SHARE, computeFoamCells, type FoamCells, type RayBorder, type RayPlane } from './rayCells';

export { BORDER_RADIUS_SHARE, computeFoamCells };
export type { FoamCells, RayBorder, RayPlane };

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

/**
 * The oil's tail (PLAN 52-13n): "CGO1", little-endian, then the grid's side,
 * the oil's Cauchy A and B (n = A + B / λ², λ in nm), and side² f32 of the
 * oil's thickness in metres.
 *
 * Why a tail and not a second grid beside the heights. What a light show's
 * dish holds is two liquids that do not mix: water on the glass and oil
 * floating on it, so a ray from the lamp meets two faces, air to oil and oil
 * to water, each with its own index and so its own bend, its own Fresnel loss
 * and its own colour fringe. The tracer has held two layers with their media
 * since 52-13c; the page had only ever sent it one. Worse, the one it sent
 * when the solver carried a SurfaceHeight was the wrong one: that field is the
 * oil's own thickness (what plateSurface.ts reads it as), and it went out as
 * the liquid's top, so a dish with a 0.4 mm drop on it was drawn as 0.4 mm of
 * water where the drop was and bare glass everywhere else (found by
 * `npm run raycontract` line 4, 50r-2b). So the oil travels as what it is, a
 * thickness, and the reader stands it under the top it floats in.
 *
 * It goes after the spheres and after the finish's tail because every reader
 * so far reads the fields by the header's four counts and stops: an app built
 * before this reads the same heights, dye, motion, spheres and finish it
 * always did and never looks at the oil, where a grid put before the spheres
 * would have had it read thickness as bubbles. The indices ride with the
 * grid so the law is typed once, in lib/optics.ts, and the app is told it.
 */
export const RAY_OIL_MAGIC = 0x314f4743;
/** Bytes of the oil tail before its grid: the magic, the side, A and B. */
export const RAY_OIL_HEADER = 16;

/**
 * The foam cells' tail (PLAN 52-13g): "CGP1", little-endian (distinct from
 * metalProjector.ts's "CGF1"), then the directed plane count and Plateau border
 * count, then each plane (u32 sphere, 5 f32: nx, ny, nz, off m, film nm) and
 * each border (3 u32 cells i < j < k, 7 f32: x, y, z m, dx, dy, dz unit, r m).
 *
 * It rides after the spheres, the finish tail and the oil tail so an older
 * Mac reader (`RayFields.swift`) skips it cleanly until 52-13g-2 lands, and
 * `decodeRayFields` reads planes and borders from these bytes rather than
 * recomputing them from the spheres.
 */
export const RAY_CELLS_MAGIC = 0x31504743;
export const RAY_CELLS_HEADER = 12;
export const RAY_PLANE_BYTES = 24;
export const RAY_BORDER_BYTES = 40;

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
  /**
   * The oil floating on the water (52-13n): its thickness in metres on a square grid (the solver's SurfaceHeight), or
   * null or left out for a dish of water alone. Written as the oil's tail; the top stays `heights`.
   */
  oil?: { side: number; data: Float32Array } | null;
  /** Precomputed foam-cell planes and borders (52-13g), e.g. computed once in `raysFrame`; computed from the spheres if omitted, suppressed if null. */
  cells?: FoamCells | null;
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

function countLiveSpecks(sat: Float32Array | null | undefined): number {
  if (!sat) return 0;
  const satSlots = Math.floor(sat.length / 8);
  let live = 0;
  for (let i = 0; i < satSlots; i++) {
    if (sat[i * 8 + 5] >= 0.5) live++;
  }
  return live;
}

function writeAllSpheres(
  body: Float32Array,
  offset: number,
  bubbles: { packed: Float32Array; count: number },
  satellites: Float32Array | null | undefined,
  dish: number,
  depth: number,
): number {
  const n = Math.max(0, bubbles.count);
  const p = bubbles.packed;
  let o = offset;
  for (let i = 0; i < n; i++) {
    o = writeSphere(body, o, p[i * 4], p[i * 4 + 1], Math.max(0, p[i * 4 + 2]) * dish, dish, depth);
  }
  // Satellite specks (PLAN 52-13j): each live speck is already a sphere of air in metres (not a share of the dish).
  if (satellites) {
    const satSlots = Math.floor(satellites.length / 8);
    for (let i = 0; i < satSlots; i++) {
      const k = i * 8;
      if (satellites[k + 5] < 0.5) continue;
      o = writeSphere(body, o, satellites[k], satellites[k + 1], Math.max(0, satellites[k + 2]), dish, depth);
    }
  }
  return o;
}

/**
 * Gather a frame's bubbles and live satellite specks into the 8-float-per-sphere
 * layout written into the fields body (metres), so `raysFrame` can compute foam
 * cell planes and Plateau borders once before calling `encodeRayFields`.
 */
export function packRaySpheres(
  bubbles: { packed: Float32Array; count: number },
  satellites?: Float32Array | null,
  dish = DISH_METRES,
  depth = DISH_GAP_METRES,
): Float32Array {
  const n = Math.max(0, bubbles.count);
  const total = n + countLiveSpecks(satellites);
  const out = new Float32Array(total * 8);
  writeAllSpheres(out, 0, bubbles, satellites, dish, depth);
  return out;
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
 * (RAY_FINISH_MAGIC above), and, when `oil` is given, the oil's
 * (RAY_OIL_MAGIC above: u32 magic, u32 side, f32 A, f32 B, then side² f32
 * of thickness in metres), and, when any two spheres cross, the foam cells'
 * (RAY_CELLS_MAGIC above: u32 magic, u32 planes, u32 borders, then plane
 * records and border records). A tail is named by its magic and a reader walks
 * them in turn, so any subset may be present.
 */
export function encodeRayFields(f: RayFieldsInput): Uint8Array {
  const dish = f.dish ?? DISH_METRES, depth = f.depth ?? DISH_GAP_METRES;
  const hs = f.heights ? f.heights.side : 0, ds = f.dye.side, ms = f.vel ? f.vel.side : 0, n = Math.max(0, f.bubbles.count);
  const sat = f.satellites;
  const spheres = n + countLiveSpecks(sat);
  const floats = hs * hs + ds * ds * 4 + ms * ms * 2 + spheres * 8;
  const sphereOffset = hs * hs + ds * ds * 4 + ms * ms * 2;
  // When the caller did not precompute foam cells, compute them from the exact f32 sphere bytes we are about to emit.
  let sphereBuf: Float32Array | null = null;
  let cells: FoamCells | null;
  if (f.cells !== undefined) {
    cells = f.cells;
  } else if (spheres >= 2) {
    sphereBuf = new Float32Array(spheres * 8);
    writeAllSpheres(sphereBuf, 0, f.bubbles, sat, dish, depth);
    cells = computeFoamCells(sphereBuf, spheres);
  } else {
    cells = null;
  }
  const tail = f.finish ? RAY_FINISH_BYTES : 0;
  const os = f.oil ? Math.max(0, Math.floor(f.oil.side)) : 0;
  const oilTail = os > 0 ? RAY_OIL_HEADER + os * os * 4 : 0;
  const cellsTail = cells && (cells.planeCount > 0 || cells.borderCount > 0)
    ? RAY_CELLS_HEADER + cells.planeCount * RAY_PLANE_BYTES + cells.borderCount * RAY_BORDER_BYTES
    : 0;
  const out = new Uint8Array(RAY_FIELDS_HEADER + floats * 4 + tail + oilTail + cellsTail);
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
  if (sphereBuf) body.set(sphereBuf, sphereOffset);
  else writeAllSpheres(body, o, f.bubbles, sat, dish, depth);
  if (f.finish) {
    const at = RAY_FIELDS_HEADER + floats * 4, t = new DataView(out.buffer, at, RAY_FINISH_BYTES);
    const unit = (v: number, d: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
    t.setUint32(0, RAY_FINISH_MAGIC, true);
    t.setFloat32(4, unit(f.finish.dimmer, 1), true);
    t.setFloat32(8, Math.max(1e-3, unit(f.finish.knee, 1)), true);
    t.setFloat32(12, 1, true);
  }
  if (oilTail) {
    const at = RAY_FIELDS_HEADER + floats * 4 + tail, t = new DataView(out.buffer, at, oilTail);
    t.setUint32(0, RAY_OIL_MAGIC, true);
    t.setUint32(4, os, true);
    t.setFloat32(8, CAUCHY_OIL.a, true);
    t.setFloat32(12, CAUCHY_OIL.b, true);
    // A thickness is never under nothing, and a cell the solver left unset (NaN) is no oil.
    const d = f.oil!.data;
    for (let i = 0; i < os * os; i++) t.setFloat32(RAY_OIL_HEADER + i * 4, Math.max(0, d[i] || 0), true);
  }
  if (cellsTail && cells) {
    const at = RAY_FIELDS_HEADER + floats * 4 + tail + oilTail, t = new DataView(out.buffer, at, cellsTail);
    t.setUint32(0, RAY_CELLS_MAGIC, true);
    t.setUint32(4, cells.planeCount, true);
    t.setUint32(8, cells.borderCount, true);
    let p = RAY_CELLS_HEADER;
    for (let i = 0; i < cells.planeCount; i++) {
      const k = i * 5;
      t.setUint32(p, cells.planeSphere[i], true);
      t.setFloat32(p + 4, cells.planeData[k], true);
      t.setFloat32(p + 8, cells.planeData[k + 1], true);
      t.setFloat32(p + 12, cells.planeData[k + 2], true);
      t.setFloat32(p + 16, cells.planeData[k + 3], true);
      t.setFloat32(p + 20, cells.planeData[k + 4], true);
      p += RAY_PLANE_BYTES;
    }
    for (let i = 0; i < cells.borderCount; i++) {
      const c = i * 3, d = i * 7;
      t.setUint32(p, cells.borderCells[c], true);
      t.setUint32(p + 4, cells.borderCells[c + 1], true);
      t.setUint32(p + 8, cells.borderCells[c + 2], true);
      t.setFloat32(p + 12, cells.borderData[d], true);
      t.setFloat32(p + 16, cells.borderData[d + 1], true);
      t.setFloat32(p + 20, cells.borderData[d + 2], true);
      t.setFloat32(p + 24, cells.borderData[d + 3], true);
      t.setFloat32(p + 28, cells.borderData[d + 4], true);
      t.setFloat32(p + 32, cells.borderData[d + 5], true);
      t.setFloat32(p + 36, cells.borderData[d + 6], true);
      p += RAY_BORDER_BYTES;
    }
  }
  return out;
}

/** A medium a ray travels in: Cauchy's A and B (n = A + B / λ², λ in nm), and how much of the dye's absorbance it carries. */
export interface RayMedium { a: number; b: number; dye: number }
/** A surface between two media: its height over the dish's floor in metres on a square grid, and the media above and below it by their place in `media`. */
export interface RayLayer { side: number; heights: Float32Array; above: number; below: number }
export interface RaySphere { x: number; y: number; z: number; r: number; filmTopNm: number; filmWaterlineNm: number; filmIor: number; inside: number; planes: RayPlane[] }
/** The scene a body of fields is, as the tracer is to hold it (RayScene in the app's RayRenderer.swift). */
export interface RayFieldsScene {
  frame: number;
  lamp: RayLampName;
  dish: number;
  depth: number;
  dyeStrength: number;
  view: RayView;
  spheres: RaySphere[];
  /** Plateau borders read from the foam cells' tail (52-13g); empty when no three cells cross or no tail was written. */
  borders: RayBorder[];
  /** The media by index: air first, then (with oil) the oil, then the water. */
  media: RayMedium[];
  /** The surfaces, the upper first: the liquid's top, and with oil the oil's underside. */
  layers: RayLayer[];
  /** The finish's tail, or null where the body has none. */
  finish: RayFinishInput | null;
}

/**
 * The page's own reader of the bytes `encodeRayFields` writes: the scene the
 * app is to make of them, in the page's language, so that what the page means
 * by a body is written down where a check can hold it (`npm run raycontract`)
 * and the app's reader can be held to the same answer (`npm run raytrace`
 * line 7, on the Mac). It reads only the bytes: nothing of the frame that
 * wrote them is kept, so a body read after another was written is still
 * itself. Null for a body that is not the fields' (another magic, or shorter
 * than its header says); the app refuses those too, and a few more this does
 * not judge (a side past 4096, a lamp it does not know).
 *
 * The surfaces (52-13n). With no oil it is what the app has always built: one
 * surface, the liquid's top (level at the depth where no heights were sent),
 * air above it and water below. With oil there are two, as there are in the
 * dish. The top is the top as sent, and it is now the oil's upper face: air
 * above, oil below. The second is the oil's underside, the top less the oil's
 * thickness there, oil above and water below, on the oil's own grid (the top
 * read at the nearest of its cells where the two grids differ). The oil is
 * held between the floor and the top: a thickness more than the liquid is
 * deep is oil to the glass and no deeper. Where the oil is zero thick the
 * two surfaces are in the same place, which is a dish of water there: the
 * tracer has to cross both at once and lose light as one air to water face
 * does, not as two (the app's half, docs/plan/needs).
 *
 * The media. Air is 1. The oil's index is the one sent in its tail. The
 * water's is not in the bytes: the app types it (RayFields.swift) and this
 * reader takes it from the same law in lib/optics.ts. The dye is the water's:
 * the solver has one dye field and the plate draws it in the water, so the
 * water carries the dye's strength and the oil none. A show's oil carries its
 * own oil-soluble colour; that is a second dye field the solver has not got
 * (raycontract's "not held").
 *
 * The levels. The top is level at the dish's depth with the oil hung under
 * it, which is what `raycontract` line 4 asks and is right to a tenth of the
 * oil's thickness: a floating lens stands proud of the water round it by
 * its thickness × (1 − ρ oil / ρ water), 0.04 mm for a 0.4 mm drop of a
 * mineral oil. That last tenth, and the meniscus at the lens's edge, are the
 * plan's to add (found by 52-13n).
 */
export function decodeRayFields(bytes: Uint8Array): RayFieldsScene | null {
  if (bytes.byteLength < RAY_FIELDS_HEADER) return null;
  const h = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (h.getUint32(0, true) !== RAY_FIELDS_MAGIC) return null;
  const hs = h.getUint32(8, true), ds = h.getUint32(12, true), ms = h.getUint32(16, true), n = h.getUint32(20, true);
  const floats = hs * hs + ds * ds * 4 + ms * ms * 2 + n * 8;
  let at = RAY_FIELDS_HEADER + floats * 4;
  if (bytes.byteLength < at) return null;
  const dish = h.getFloat32(32, true), depth = h.getFloat32(36, true), dyeStrength = h.getFloat32(40, true);
  // A height that is no number is zero, as the app's reader makes it (RayFields.swift's `take`: a wrong field is
  // zero, not poison), so the two readers say the same of a body with a NaN in it.
  const grid = (from: number, count: number) => { const g = new Float32Array(count); for (let i = 0; i < count; i++) { const v = h.getFloat32(from + i * 4, true); g[i] = Number.isFinite(v) ? v : 0; } return g; };
  const top: RayLayer = hs > 0
    ? { side: hs, heights: grid(RAY_FIELDS_HEADER, hs * hs), above: 0, below: 1 }
    : { side: 1, heights: new Float32Array([depth]), above: 0, below: 1 };
  const spheres: RaySphere[] = [];
  for (let i = 0, o = at - n * 32; i < n; i++, o += 32) {
    const f = (k: number) => h.getFloat32(o + k * 4, true);
    spheres.push({ x: f(0), y: f(1), z: f(2), r: f(3), filmTopNm: f(4), filmWaterlineNm: f(5), filmIor: f(6), inside: f(7), planes: [] });
  }
  const borders: RayBorder[] = [];
  // The tails, each named by its magic, in whatever order they were written; the first word that is no tail's ends them.
  let finish: RayFinishInput | null = null;
  let oil: { side: number; a: number; b: number; from: number } | null = null;
  while (at + 4 <= bytes.byteLength) {
    const magic = h.getUint32(at, true);
    if (magic === RAY_FINISH_MAGIC && at + RAY_FINISH_BYTES <= bytes.byteLength) {
      finish = { dimmer: h.getFloat32(at + 4, true), knee: h.getFloat32(at + 8, true) };
      at += RAY_FINISH_BYTES;
    } else if (magic === RAY_OIL_MAGIC && at + RAY_OIL_HEADER <= bytes.byteLength) {
      const side = h.getUint32(at + 4, true), end = at + RAY_OIL_HEADER + side * side * 4;
      if (side < 1 || end > bytes.byteLength) break;
      oil = { side, a: h.getFloat32(at + 8, true), b: h.getFloat32(at + 12, true), from: at + RAY_OIL_HEADER };
      at = end;
    } else if (magic === RAY_CELLS_MAGIC && at + RAY_CELLS_HEADER <= bytes.byteLength) {
      const planeCount = h.getUint32(at + 4, true), borderCount = h.getUint32(at + 8, true);
      const room = bytes.byteLength - at - RAY_CELLS_HEADER;
      if (planeCount > Math.floor(room / RAY_PLANE_BYTES)) break;
      const borderRoom = room - planeCount * RAY_PLANE_BYTES;
      if (borderCount > Math.floor(borderRoom / RAY_BORDER_BYTES)) break;
      let p = at + RAY_CELLS_HEADER;
      for (let i = 0; i < planeCount; i++, p += RAY_PLANE_BYTES) {
        const si = h.getUint32(p, true);
        const nx = h.getFloat32(p + 4, true), ny = h.getFloat32(p + 8, true), nz = h.getFloat32(p + 12, true);
        const off = h.getFloat32(p + 16, true), film = h.getFloat32(p + 20, true);
        if (si < n && [nx, ny, nz, off, film].every(Number.isFinite)) {
          spheres[si].planes.push({ nx, ny, nz, off, film });
        }
      }
      for (let i = 0; i < borderCount; i++, p += RAY_BORDER_BYTES) {
        const ci = h.getUint32(p, true), cj = h.getUint32(p + 4, true), ck = h.getUint32(p + 8, true);
        const x = h.getFloat32(p + 12, true), y = h.getFloat32(p + 16, true), z = h.getFloat32(p + 20, true);
        const dx = h.getFloat32(p + 24, true), dy = h.getFloat32(p + 28, true), dz = h.getFloat32(p + 32, true);
        const r = h.getFloat32(p + 36, true);
        if (ci < n && cj < n && ck < n && [x, y, z, dx, dy, dz, r].every(Number.isFinite)) {
          borders.push({ cells: [ci, cj, ck], x, y, z, dx, dy, dz, r });
        }
      }
      at = p;
    } else break;
  }
  const air: RayMedium = { a: 1, b: 0, dye: 0 }, water: RayMedium = { a: CAUCHY_WATER.a, b: CAUCHY_WATER.b, dye: dyeStrength };
  const lampAt = h.getUint32(24, true), span = h.getFloat32(52, true);
  const scene: RayFieldsScene = {
    frame: h.getUint32(4, true), lamp: RAY_LAMPS[lampAt] ?? RAY_LAMP_DEFAULT, dish, depth, dyeStrength,
    view: span > 0 ? { cx: h.getFloat32(44, true), cy: h.getFloat32(48, true), span, turn: h.getFloat32(28, true) } : { ...RAY_VIEW_WHOLE },
    spheres, borders, media: [air, water], layers: [top], finish,
  };
  if (!oil) return scene;
  const s = oil.side, under = new Float32Array(s * s);
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      // The top over this cell of the oil: the nearest of the top's own cells.
      const ti = Math.min(top.side - 1, Math.floor(((i + 0.5) / s) * top.side)), tj = Math.min(top.side - 1, Math.floor(((j + 0.5) / s) * top.side));
      const t = Math.max(0, top.heights[tj * top.side + ti]), thick = Math.max(0, h.getFloat32(oil.from + (j * s + i) * 4, true) || 0);
      under[j * s + i] = t - Math.min(thick, t);
    }
  }
  scene.media = [air, { a: oil.a, b: oil.b, dye: 0 }, water];
  scene.layers = [{ ...top, above: 0, below: 1 }, { side: s, heights: under, above: 1, below: 2 }];
  return scene;
}
