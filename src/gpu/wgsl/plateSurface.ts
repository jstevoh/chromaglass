/**
 * Every layer's one real surface (PLAN 52-4), and the lens's rays refracted
 * through it (PLAN 52-6).
 *
 * What was asked. The owner, on the foam and the bubbles (2026-11-28): our
 * looks read "like a cartoon vs. a photograph", and he wants the picture
 * pushed as far toward the real thing as a real-time GPU goes. The audit
 * that followed (/mnt/project-files/photoreal-2026-11-28/audit-code.md, "3.
 * Surfaces and refraction") found that the plate has no surface. Five
 * looks each hold a height of their own, in five units, read by five pieces
 * of the display: the oil's free surface in metres (SurfaceHeight, which only
 * the caustic trace read), the ferrofluid's phase past 1 as its domes in
 * capillary lengths, the shaken dish's eta in metres in a buffer only its own
 * lens law read, the soap film's thickness in nanometres, and, for every
 * other look, the dye's own density read as a height (plateSlope.ts, which
 * calls itself "a stopgap until the light is traced"). Dye in water has no
 * surface: two dyes at these strengths move the index in the fourth decimal
 * and mix, so there is nothing at the boundary to tilt a ray (the 18e-5 note
 * in plateSlope.ts says the same of the lines that used to be drawn there).
 *
 * So this is the surface, once per layer, from the physics that makes it:
 *
 *   height   the top interface above the dish's floor, metres: the top
 *            glass where the gap holds it (the view's gap,
 *            DISH_GAP_FIELD_METRES a unit), the ferrofluid's domes on it
 *            (its phase past full, FILM_H0 capillary lengths a unit) and
 *            the standing wave's eta (gpu/faraday.ts);
 *   oil      the oil's layer against the top, metres, whose underside is
 *            the second interface (oilAt says where it comes from);
 *   liquid   the liquid a ray crosses under it, metres: the height less a
 *            bubble's air (an air share a of the column is air, not water);
 *   film     a thin film's thickness over it, nm (the soap film's own h,
 *            the lead plate only; 0 where there is none);
 *   ior      the water's index under the oil (the derive pass's optical
 *            path over the column's rest gaps, the oil's share taken out:
 *            water, its dye's rise, a poured liquid's);
 *   slope    dh/dx and dh/dy, central differences one cell apart, from which
 *            the normal is exact, (−sx, −sy, 1) normalised;
 *   kappa    the mean curvature, the sum of the two principal curvatures,
 *            1/m, positive on a dome: −∇·(∇h / √(1 + |∇h|²)) by face fluxes,
 *            the conservative form, second order and exact for a sphere to
 *            within (dx/R)². Laplace's pressure is σκ: the number the
 *            check (npm run surface) holds against a dome's 2/R and a
 *            wave's A k².
 *
 * Why a storage buffer, and why binding 27. The display binds sixteen
 * sampled textures already (bindings 2 to 17), every device's default limit,
 * and two layers' surfaces as textures would be four more. It binds eight
 * storage buffers too (18, 20, 21, 23 to 27), the default limit again: a
 * ninth, tried first, failed the display's pipeline on SwiftShader. So the
 * surface shares binding 27 with the caustic trace's light (wgsl/caustic.ts).
 * Under Physical (PLAN 52-4d), the buffer holds both: a header of one cell's
 * width opens the buffer (first word SURFACE_TAG, which no Focus's dz equals),
 * followed by both layers cell after cell, and then the caustic header and wall
 * light at 4 + 8*n^2. Classic's reader checks word 0 and Physical's checks
 * 4 + 8*n^2; when no trace is valid at the tail it draws its first-order shadowgraph.
 * Four u32 a cell, each two half floats: 16 bytes, 2 MB
 * for both layers at 256, 32 MB at the finest 1024 grid. The index is stored
 * less clear water's 1.333 (as derived .w is, PLAN 38u-20): a half float near
 * 1.333 steps by 1e-3, ten times a dye's rise; near 0 it holds 1e-7.
 *
 * Who runs it. Only Light = Physical (U.lightModel, PLAN 52-1's key): under
 * Classic the pass is not encoded and the display binds the 16-byte stand-in,
 * so Classic is today's picture to the byte.
 */
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES, DISH_REST_GAP } from '../../lib/turntable';
import { BEAD_TILE } from '../../lib/beadPack';
import { AIR_RIM_WGSL } from './air';
import { BEAD_STRUCT_WGSL } from './beadMask';
import { SPIKE_PITCH } from './spikes';
import { FILM_H0, PHASE_VIEW_TOP } from './standing';
import { opticsWgsl } from './optics';

/** u32 words a cell holds in the surface buffer (two half floats each); the buffer opens with one such header. */
export const SURFACE_WORDS = 4;
/**
 * The header's first word, as a float: no Focus's dz, so the caustic
 * reader that shares binding 27 (wgsl/caustic.ts tracedLight) declines it.
 */
export const SURFACE_TAG = 3.0e38;
/** The surface kernel's workgroup side. */
export const SURFACE_GROUP = 8;

const f = (v: number) => v.toPrecision(9);

/** One capillary length of the ferrofluid's layer, metres: the plate's LC (SPIKE_PITCH / 2π of a plate) on the 0.2 m dish. */
const FERRO_LC_M = DISH_METRES * SPIKE_PITCH / (2 * Math.PI);

export const SURFACE_KERNEL = /* wgsl */ `
struct SurfaceArgs { n: u32, layer: u32, beads: f32, bubbles: f32, layerDepthM: f32, pad0: f32, pad1: f32, pad2: f32 };
struct BeadSurfArgs { S: u32, tiles: u32, wide: u32, amount: f32 };
${AIR_RIM_WGSL}
${BEAD_STRUCT_WGSL}
const BEAD_TILE_PX: f32 = ${BEAD_TILE}.0;
@group(0) @binding(0) var<uniform> A: SurfaceArgs;
// The derive pass's layer (.w, the column's optical path less 1.333).
@group(0) @binding(1) var derivedSrc: texture_2d<f32>;
// The front plate's physics, packed (packView): phase and oil in .x, the gap in .w's low half.
@group(0) @binding(2) var viewSrc: texture_2d<u32>;
// The oil's layer, metres (SurfaceHeight, PLAN 31s-1), 1x1 with none.
@group(0) @binding(3) var heightSrc: texture_2d<f32>;
// The bubbles' air share and disc index, 1x1 with none.
@group(0) @binding(4) var airSrc: texture_2d<f32>;
// The standing wave's eta, metres, n x n, periodic (gpu/faraday.ts); 4 floats with no shaker.
@group(0) @binding(5) var<storage, read> etaSrc: array<f32>;
// The soap film's thickness, nm, n x n, edges clamped (soapFilm.ts); 4 floats with none.
@group(0) @binding(6) var<storage, read> soapSrc: array<f32>;
@group(0) @binding(7) var<storage, read_write> surf: array<vec4u>;
// The bubbles as airSrc was stamped (WebGPUAir.geo): interleaved disc and rim pairs.
@group(0) @binding(8) var<storage, read> airGeo: array<vec4f>;
// The oil beads' list and tile index (BeadMask.list), or S = 0 when a picture stands in.
@group(0) @binding(9) var<uniform> beadArgs: BeadSurfArgs;
@group(0) @binding(10) var<storage, read> beadList: array<Bead>;
@group(0) @binding(11) var<storage, read> beadTiles: array<u32>;
// The beads' rasterised mask (for beadDrops > 0 with walls/ovals, or a canvas mask).
@group(0) @binding(12) var beadTex: texture_2d<f32>;
// Marangoni pool layer thickness H = h / h₀ (r32float, PLAN 47g, 47g-4); 1×1 blank when Pool Depth is 0.
@group(0) @binding(13) var layerSrc: texture_2d<f32>;

const N_CLEAR: f32 = 1.333;
const DISH_M: f32 = ${f(DISH_METRES)};
const GAP_UNIT_M: f32 = ${f(DISH_GAP_FIELD_METRES)};
const REST_GAP_M: f32 = ${f(DISH_GAP_METRES)};
const REST_GAP: f32 = ${f(DISH_REST_GAP)};
const FERRO_RISE_M: f32 = ${f(FILM_H0 * FERRO_LC_M)};
// The house oil's index (calcOpl's 0.137 over water).
const OIL_N: f32 = 1.47;

fn texelOf(dims: vec2u, uv: vec2f) -> vec2i {
  return clamp(vec2i(floor(uv * vec2f(dims))), vec2i(0), vec2i(dims) - 1);
}

// A float texture read between its texels (textureLoad: a 32-bit float is not filterable).
fn loadBilin(t: texture_2d<f32>, uv: vec2f) -> f32 {
  let dims = vec2i(textureDimensions(t));
  let q = uv * vec2f(dims) - 0.5;
  let b = vec2i(floor(q));
  let w = q - floor(q);
  let hi = dims - 1;
  let a = textureLoad(t, clamp(b, vec2i(0), hi), 0).r;
  let c = textureLoad(t, clamp(b + vec2i(1, 0), vec2i(0), hi), 0).r;
  let d = textureLoad(t, clamp(b + vec2i(0, 1), vec2i(0), hi), 0).r;
  let e = textureLoad(t, clamp(b + vec2i(1, 1), vec2i(0), hi), 0).r;
  return mix(mix(a, c, w.x), mix(d, e, w.x), w.y);
}

// The column the gap holds, metres, and its depth in rest gaps (calcOpl's h).
fn gapOf(q: vec4u) -> vec2f {
  let gap = unpack2x16unorm(q.w).x * 0.06;
  if (gap <= 0.001) { return vec2f(REST_GAP_M, 1.0); }
  return vec2f(gap * GAP_UNIT_M, clamp(gap / REST_GAP, 0.3, 3.0));
}

fn viewQ(uv: vec2f) -> vec4u {
  let dims = textureDimensions(viewSrc);
  if (dims.x <= 1u) { return vec4u(0u); }
  return textureLoad(viewSrc, texelOf(dims, uv), 0);
}

// The shaken dish's wave (PLAN 52-4e). The wave is solved on its own grid (FARADAY_N, 256 a
// side) whatever the plate's, and this pass lays it on layer 0's height and then differences
// that height for the slope and the curvature the lens and the traced light read. So how the
// wave is read between its own samples is the wave's slope on every plate that is not 256 a
// side, and the read used to be the two-sample one a texture sampler does: straight lines
// between samples. A straight line's slope is a staircase and its curvature is nothing along
// a segment and everything at a sample, so the stencil's differences read the staircase, not
// the wave. Measured with a wave whose slope and curvature are known in closed form, 17
// waves across the dish one way and 15 the other at 20 micrometres (the surface check, line
// (g)), as the RMS error over the plate against the wave's own:
//
//   plate 256 (its own grid)  slope 2.6%, curvature 1.3%: the stencil's own error, the floor
//   plate 384                 slope 4.0%, curvature 14.0%
//   plate 512                 slope 3.5%, curvature 7.7%
//
// Read instead through the cubic that passes through every sample with a continuous slope
// (Catmull-Rom, four samples each way), the same wave reads
//
//   plate 384                 slope 1.2%, curvature 2.8%
//   plate 512                 slope 0.7%, curvature 7.2%
//
// With the stencil's own share taken out (what a central difference at the plate's spacing
// makes of the true wave), the read between samples alone is 3.0% then 0.3% of the slope on
// 384 and 2.9% then 0.15% on 512: that is what the check's bars hold.
//
// and the 256 plate's numbers do not move by a digit, because on its own grid a cell's centre
// is a sample and the cubic gives the sample back; the early return below only saves the
// sixteen reads there (a shortcut for speed that changes no value).
//
// Why this cubic and not a smoother one. A B-spline's second derivative is continuous where
// this one's jumps at every sample, which is why the 512 plate's curvature barely moves: at
// exactly two cells a sample every stencil straddles one jump, with either read. But a
// B-spline laid straight on the samples does not pass through them: it is a blur, and it
// would lower a wave of s samples to (2 + cos(2 pi / s)) / 3 of its height (about 2.5% at that
// wave, a tenth at 32 across the dish), a wave the solver did not make. Passing
// through the solver's samples comes first (physics writes, rendering reads); a B-spline with
// its samples prefiltered would give both, and is the follow-up the plan log names.
fn etaCell(c: vec2i, n: i32) -> f32 {
  return etaSrc[u32(((c.y % n) + n) % n) * u32(n) + u32(((c.x % n) + n) % n)];
}
// Catmull-Rom's four weights at a fraction t between the second and third of four samples.
fn etaWeights(t: f32) -> vec4f {
  let t2 = t * t;
  let t3 = t2 * t;
  return vec4f(-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1.0, -1.5 * t3 + 2.0 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2);
}
fn etaAt(uv: vec2f) -> f32 {
  let n = i32(round(sqrt(f32(arrayLength(&etaSrc)))));
  if (n < 4) { return 0.0; }
  // On the wave's own grid a cell's centre is a sample: read it as it is.
  if (n == i32(A.n)) { return etaCell(vec2i(floor(uv * f32(n))), n); }
  let p = uv * f32(n) - 0.5;
  let b = vec2i(floor(p));
  let w = p - floor(p);
  let wx = etaWeights(w.x);
  let wy = etaWeights(w.y);
  var sum = 0.0;
  for (var j = 0; j < 4; j++) {
    var row = 0.0;
    for (var i = 0; i < 4; i++) { row += wx[i] * etaCell(b + vec2i(i - 1, j - 1), n); }
    sum += wy[j] * row;
  }
  return sum;
}

fn soapAt(uv: vec2f) -> f32 {
  if (A.layer != 0u) { return 0.0; }
  let n = i32(round(sqrt(f32(arrayLength(&soapSrc)))));
  if (n < 4) { return 0.0; }
  let c = clamp(vec2i(floor(uv * f32(n))), vec2i(0), vec2i(n - 1));
  return soapSrc[c.y * n + c.x];
}

fn layerOn() -> bool { return A.layer == 0u && A.layerDepthM > 0.0 && textureDimensions(layerSrc).x > 1u; }
fn layerThickness(uv: vec2f) -> f32 { return max(loadBilin(layerSrc, uv), 0.0) * A.layerDepthM; }

// The top interface above the floor, metres, at a cell's centre: the top glass where the gap holds it,
// or the Marangoni pool's h₀·H when Pool Depth > 0, plus the domes and the wave on it.
fn heightAt(c: vec2i) -> f32 {
  let n = i32(A.n);
  let cc = clamp(c, vec2i(0), vec2i(n - 1));
  let uv = (vec2f(cc) + 0.5) / f32(n);
  let q = viewQ(uv);
  var h = select(gapOf(q).x, layerThickness(uv), layerOn());
  // The ferrofluid's domes: the layer stood up past full (PLAN §9t, plate.ts's rise).
  h += max(unpack2x16unorm(q.x).x * ${PHASE_VIEW_TOP}.0 - 1.0, 0.0) * FERRO_RISE_M;
  if (A.layer == 0u) { h += etaAt(uv); }
  return h;
}

/*
  The oil's layer under the top, metres. Oil floats, so it lies against the
  top and its underside is the second interface a ray crosses, oil to
  water. Its thickness is the derive pass's (caustic.ts surfacePath): the
  oil's own SurfaceHeight where the solver carries one (31s-1), held inside
  the gap; else the view's oil share of the column, as a layer that deep.
  Where an oil drop's share falls from 1 to 0 across a cell or two, its
  underside stands nearly upright, which is the meniscus wall a ray is
  bent by at every drop's rim.
*/
fn oilAt(uv: vec2f, q: vec4u, gap: f32) -> f32 {
  if (textureDimensions(heightSrc).x > 1u) { return clamp(loadBilin(heightSrc, uv), 0.0, gap); }
  return unpack2x16unorm(q.x).y * gap;
}

// The face flux of the unit normal's horizontal part, ∇h / √(1 + |∇h|²).
fn flux(g: vec2f) -> vec2f { return g * inverseSqrt(1.0 + dot(g, g)); }

/*
  Which bubble of airGeo a texel of airSrc names (wgsl/air.ts): -1 for none
  or boiling steam.
*/
fn surfAirIndex(v: f32) -> i32 {
  let k = i32(floor(v + 0.5));
  if (k >= AIR_LOOK_IN && k < AIR_LOOK_IN + AIR_LOOK_SPAN) { return k - AIR_LOOK_IN; }
  if (k >= AIR_LOOK_SKIRT && k < AIR_LOOK_SKIRT + AIR_LOOK_SPAN) { return k - AIR_LOOK_SKIRT; }
  return -1;
}

/*
  Crossed thickness in metres at distance dm inside a non-wetting disc of
  radius Rm under gap 2*rho (PLAN 52-4a). Both oil beads and air bubbles in
  a Hele-Shaw cell follow the same surface-tension geometry: a sphere of
  chord 2*sqrt(R^2 - d^2) when R <= rho, and a pancake spanning the full gap
  out to R - rho with a half-round rim of radius rho out to R when R > rho.
*/
fn heleShawChord(Rm: f32, dm: f32, rho: f32) -> f32 {
  let rFlat = max(Rm - rho, 0.0);
  let rCap = min(Rm, rho);
  let u = max(0.0, dm - rFlat);
  return 2.0 * sqrt(max(0.0, rCap * rCap - u * u));
}

/*
  Air thickness in metres at uv under column height gap (PLAN 52-4a).
  Reads the bubble index from the four texels of airSrc around uv and evaluates
  the exact disc/rim in airGeo so bubbles narrower than the gap are spherical
  caps (2r at the middle) rather than columns spanning the whole gap. Falls
  back to the air field's coverage for boiling steam pockets or unindexed air.
*/
fn airThickness(uv: vec2f, gap: f32) -> f32 {
  let dims = vec2i(textureDimensions(airSrc));
  if (dims.x <= 1 || A.bubbles <= 0.001 || A.layer != 0u) { return 0.0; }
  let q = uv * vec2f(dims) - 0.5;
  let b = vec2i(floor(q));
  let hi = dims - 1;
  let n = i32(arrayLength(&airGeo)) / 2;
  let rho = 0.5 * gap;
  var airM = 0.0;
  var maxLook = 0.0;
  var hasListed = false;
  var seen = array<i32, 4>(-1, -1, -1, -1);
  for (var j = 0; j < 4; j++) {
    let tc = clamp(b + vec2i(j & 1, j >> 1), vec2i(0), hi);
    let look = textureLoad(airSrc, tc, 0).a;
    maxLook = max(maxLook, look);
    let idx = surfAirIndex(look);
    if (idx < 0 || idx >= n) { continue; }
    hasListed = true;
    var dup = false;
    for (var m = 0; m < j; m++) { if (seen[m] == idx) { dup = true; } }
    if (dup) { continue; }
    seen[j] = idx;
    let d = airGeo[2 * idx];
    let rim = airGeo[2 * idx + 1];
    let off = uv - d.xy;
    let dist = length(off);
    let edge = rimAt(atan2(-off.y, off.x), rim) * d.z;
    if (dist < edge) {
      let thick = select(0.0, heleShawChord(edge * DISH_M, dist * DISH_M, rho), d.w > 0.0); // d.w is the pocket's share of its column (bubbles.ts voidShare): the chord already is its shape
      airM = max(airM, thick);
    }
  }
  if ((!hasListed && maxLook >= f32(AIR_LOOK_BOIL)) || (n == 0 && !hasListed)) {
    airM = max(airM, clamp(loadBilin(airSrc, uv), 0.0, 1.0) * gap);
  }
  return clamp(airM, 0.0, gap);
}

fn beadTexAt(uv: vec2f) -> vec4f {
  let dims = vec2i(textureDimensions(beadTex));
  let wide = dims.x > dims.y;
  let q = select(uv, vec2f(clamp(uv.x * 0.5, 0.5 / f32(dims.x), 0.5 - 1.0 / f32(dims.x)), uv.y), wide);
  let p = q * vec2f(dims) - 0.5;
  let b = vec2i(floor(p));
  let w = p - floor(p);
  let hi = dims - 1;
  let a = textureLoad(beadTex, clamp(b, vec2i(0), hi), 0);
  let c = textureLoad(beadTex, clamp(b + vec2i(1, 0), vec2i(0), hi), 0);
  let d = textureLoad(beadTex, clamp(b + vec2i(0, 1), vec2i(0), hi), 0);
  let e = textureLoad(beadTex, clamp(b + vec2i(1, 1), vec2i(0), hi), 0);
  return mix(mix(a, c, w.x), mix(d, e, w.x), w.y);
}

fn beadOilFromTex(uv: vec2f, gap: f32) -> f32 {
  let dims = textureDimensions(beadTex);
  if (dims.x <= 1u) { return 0.0; }
  let m = beadTexAt(uv);
  if (m.r < 0.02) { return 0.0; }
  let px = 1.0 / f32(dims.y);
  let hx = beadTexAt(uv + vec2f(px, 0.0)); let hx2 = beadTexAt(uv - vec2f(px, 0.0));
  let hy = beadTexAt(uv + vec2f(0.0, px)); let hy2 = beadTexAt(uv - vec2f(0.0, px));
  let g = vec2f(hx.b - hx2.b, hy.b - hy2.b) / (2.0 * px * max(m.r, 0.05));
  let g2 = dot(g, g);
  let h = clamp(m.b / m.r, 0.0, 1.0);
  // At a drop's very centre the central difference cancels; bound by the largest drop radius (0.045 uv).
  let R_uv = select(0.045, min(inverseSqrt(g2), 0.045), g2 >= 1.0);
  let Rm = R_uv * DISH_M;
  let edgeDistM = h * Rm;
  let rho = 0.5 * gap;
  let rCap = min(Rm, rho);
  let u = max(0.0, rCap - edgeDistM);
  return 2.0 * sqrt(max(0.0, rCap * rCap - u * u)) * smoothstep(0.02, 0.6, m.r);
}

fn beadOilFromList(uv: vec2f, gap: f32) -> f32 {
  let S = f32(beadArgs.S);
  let T = beadArgs.tiles;
  let pos = uv * S;
  let tc = clamp(vec2i(floor(pos / BEAD_TILE_PX)), vec2i(0), vec2i(i32(T) - 1));
  let t = u32(tc.y) * T + u32(tc.x);
  let list = T * T + 1u;
  let rho = 0.5 * gap;
  var oil = 0.0;
  for (var k = beadTiles[t]; k < beadTiles[t + 1u]; k++) {
    let b = beadList[beadTiles[list + k]];
    let rr = b.p.z;
    let d = length(pos - b.p.xy);
    if (d >= rr) { continue; }
    let thick = heleShawChord((rr / S) * DISH_M, (d / S) * DISH_M, rho) * clamp(b.p.w, 0.0, 1.0);
    oil = max(oil, thick);
  }
  return oil;
}

/*
  Oil beads' thickness in metres at uv under gap (PLAN 52-4a).
  Rings (wide == 0) read the exact bead discs from the tile index; drops
  (wide == 1, flattened walls and ovals) and canvas masks (S == 0) convert
  the mask's dome b/r (drop radii from the rim) into metres.
*/
fn beadThickness(uv: vec2f, gap: f32) -> f32 {
  if (A.layer != 0u || A.beads <= 0.001) { return 0.0; }
  if (beadArgs.S > 0u && beadArgs.tiles > 0u && beadArgs.wide == 0u) {
    return beadOilFromList(uv, gap);
  }
  return beadOilFromTex(uv, gap);
}

@compute @workgroup_size(${SURFACE_GROUP}, ${SURFACE_GROUP})
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = A.n;
  if (id.x >= n || id.y >= n) { return; }
  let c = vec2i(id.xy);
  let dx = DISH_M / f32(n);
  var h = array<f32, 9>();
  for (var k = 0; k < 9; k++) { h[k] = heightAt(c + vec2i(k % 3 - 1, k / 3 - 1)); }
  // h[k] at (k % 3 - 1, k / 3 - 1): 4 the centre, 3 and 5 west and east, 1 and 7 the rows either side.
  let sx = (h[5] - h[3]) / (2.0 * dx);
  let sy = (h[7] - h[1]) / (2.0 * dx);
  let fe = flux(vec2f(h[5] - h[4], (h[8] + h[7] - h[2] - h[1]) * 0.25) / dx).x;
  let fw = flux(vec2f(h[4] - h[3], (h[7] + h[6] - h[1] - h[0]) * 0.25) / dx).x;
  let fs = flux(vec2f((h[8] + h[5] - h[6] - h[3]) * 0.25, h[7] - h[4]) / dx).y;
  let fn_ = flux(vec2f((h[5] + h[2] - h[3] - h[0]) * 0.25, h[4] - h[1]) / dx).y;
  let kappa = -((fe - fw) + (fs - fn_)) / dx;

  let uv = (vec2f(c) + 0.5) / f32(n);
  let q = viewQ(uv);
  let hasLayer = layerOn();
  let hLayer = select(0.0, layerThickness(uv), hasLayer);
  let gap = select(gapOf(q).x, hLayer, hasLayer);
  let airM = airThickness(uv, h[4]);
  let liquid = max(0.0, h[4] - airM);
  let baseOil = oilAt(uv, q, gap);
  let beadOil = beadThickness(uv, gap);
  let oil = min(liquid, max(baseOil, beadOil));
  /*
    The derive pass's path is the column's mean index times its rest gaps
    (calcOpl, with surfacePath's oil), or (n - 1)·h when a Marangoni pool
    layer is active (PLAN 47g-4): the mean over the column gives the water's
    own index with the oil's share taken out (Arago–Biot). Only baseOil
    entered derivedSrc.w, so phi here uses baseOil rather than beadOil to
    keep the water's index intact at a bead's rim. Where the gap is nearly
    all base oil it is clear water's.
  */
  let rawPath = textureLoad(derivedSrc, texelOf(textureDimensions(derivedSrc), uv), 0).w;
  let phi = baseOil / max(gap, 1e-6);
  var ior = N_CLEAR;
  if (hasLayer) {
    let hRest = hLayer / REST_GAP_M;
    ior = select(N_CLEAR, (rawPath - phi * (OIL_N - 1.0) * hRest) / max((1.0 - phi) * hRest, 1e-5) + 1.0, phi < 0.98 && hRest > 1e-5);
  } else {
    let mean = (rawPath + N_CLEAR) / gapOf(q).y;
    ior = select(N_CLEAR, (mean - phi * OIL_N) / max(1.0 - phi, 1e-3), phi < 0.98);
  }
  if (A.layer == 0u && id.x == 0u && id.y == 0u) { surf[0] = vec4u(bitcast<u32>(${SURFACE_TAG.toExponential()}), n, 0u, 0u); }
  surf[1u + A.layer * n * n + id.y * n + id.x] = vec4u(
    pack2x16float(vec2f(sx, sy)),
    pack2x16float(vec2f(h[4], liquid)),
    pack2x16float(vec2f(soapAt(uv), ior - N_CLEAR)),
    pack2x16float(vec2f(kappa, oil)),
  );
}
`;

/*
  The display's read of the surface, and the rays (PLAN 52-6).

  How the projector sees through a surface. The lens images the plate, so
  every pixel on the wall is light that left one point of the liquid's top
  inside the lens's cone. Traced back from the lens, that ray meets the top
  nearly straight down (the lens is a metre up and a pixel's cone a few
  degrees), is bent by Snell's law at the top's own normal into the liquid,
  crosses the liquid's thickness, and leaves through the dish's flat glass
  floor into the air below. What it shows is what it crossed and what it
  lands on: the layer's own dye where it crossed (a shift of the liquid's
  thickness times the bent ray's slope: at a slope of 0.1 in a 2 mm column,
  0.05 mm, a twentieth of a cell, so the front's own dye barely moves, which
  is the truth of a thin layer), and the layer behind where it lands, Back
  Depth further down in air, where the same slope carries it 2.5 mm at
  75 mm: three cells at 256, the refracted image of the deeper foam the
  owner's macro films show through every cell of the top one. The flat
  floor bends the ray again, by Snell's law out of the liquid into air, so
  the deviation the back plate sees is the surface's tilt less the liquid's
  share of it, (n − 1)·α for a small tilt α, which is a thin prism's.

  Dispersion. Each band has its own index (Cauchy's law for water, PLAN
  52-1's CAUCHY_WATER, the column's rise above water added to each), so red,
  green and blue land a few per cent of the shift apart: at the back plate's
  three cells, a tenth of a cell, the coloured fringe at every border of
  the deeper foam. The front's own shift is a twentieth of a cell, so its
  fringe would be under a hundredth of a pixel and is not drawn; the back's
  is drawn by decoding the back plate once a band (backFluid) only where the
  bands land more than a tenth of a screen pixel apart.

  The bands' wavelengths are the display's primaries' dominant ones (610,
  550, 465 nm), not a spectral integral: the 8- and 16-band integration is
  PLAN 52-2's, which owns the linear HDR picture this will be drawn into.
*/
export const SURFACE_READ_WGSL = /* wgsl */ `
// The display's one include of the shared optics (PLAN 52-1): a second one would declare its structs twice.
${opticsWgsl(8)}

const SURF_DISH_M: f32 = ${f(DISH_METRES)};
const SURF_N_CLEAR: f32 = 1.333;
const SURF_BANDS: vec3f = vec3f(610.0, 550.0, 465.0);
const OIL_N_589: f32 = 1.47;

// The green ray's shift of the back plate (xy, plate-0 uv) and the red and blue rays' own (zw: as a multiple of the green's).
var<private> surfRay: vec4f = vec4f(0.0);

// Physical light (any amount of the Light dial, lib/lightModel.ts) on the projected plate; the camera's views keep their own optics for now (PLAN 52-4c).
// Physical, the projector's view, and a surface written this frame: with none (its pipeline not built, or held by a check) Physical draws Classic's geometry.
fn surfOn() -> bool { return U.lightModel > 0.001 && U.photo <= 0.5 && U.macroOn <= 0.001 && surfSide() > 0; }

// The surface shares binding 27 with the traced light (wgsl/caustic.ts), whose header sits at word 0 (Classic) or 4 + 8*n^2 (Physical, 52-4d): word 0's tag distinguishes them.
fn surfSide() -> i32 {
  if (arrayLength(&causticLight) < 8u || causticLight[0] != bitcast<u32>(${SURFACE_TAG.toExponential()})) { return 0; }
  return i32(causticLight[1]);
}

/* A layer's surface at a point: the top as the shared optics has it, and the oil under it (its thickness and the slope of its underside). */
struct SurfHere { top: OpticsSurface, oil: f32, under: vec3f };

fn surfCell(layer: i32, c: vec2i, n: i32) -> array<f32, 8> {
  let k = clamp(c, vec2i(0), vec2i(n - 1));
  let i = 4 * (1 + layer * n * n + k.y * n + k.x);
  let q = vec4u(causticLight[i], causticLight[i + 1], causticLight[i + 2], causticLight[i + 3]);
  let a = unpack2x16float(q.x); let b = unpack2x16float(q.y);
  let d = unpack2x16float(q.z); let e = unpack2x16float(q.w);
  return array<f32, 8>(a.x, a.y, b.x, b.y, d.x, d.y, e.x, e.y);
}

// A layer's surface at a point of its plate, bilinear between cells; level and clear where none is held.
fn surfaceHere(layer: i32, uv: vec2f) -> SurfHere {
  let n = surfSide();
  if (n < 2) { return SurfHere(OpticsSurface(vec3f(0.0, 0.0, 1.0), 0.0, 0.0, 0.0, SURF_N_CLEAR, 1.33), 0.0, vec3f(0.0, 0.0, 1.0)); }
  let p = uv * f32(n) - 0.5;
  let b = vec2i(floor(p));
  let w = p - floor(p);
  let s00 = surfCell(layer, b, n); let s10 = surfCell(layer, b + vec2i(1, 0), n);
  let s01 = surfCell(layer, b + vec2i(0, 1), n); let s11 = surfCell(layer, b + vec2i(1, 1), n);
  var s = array<f32, 8>();
  for (var k = 0; k < 8; k++) { s[k] = mix(mix(s00[k], s10[k], w.x), mix(s01[k], s11[k], w.x), w.y); }
  // The oil's slope from the same four cells, the bilinear's own derivative, per metre.
  let cellM = SURF_DISH_M / f32(n);
  let go = vec2f(mix(s10[7] - s00[7], s11[7] - s01[7], w.y), mix(s01[7] - s00[7], s11[7] - s10[7], w.x)) / cellM;
  let top = OpticsSurface(normalize(vec3f(-s[0], -s[1], 1.0)), s[2], s[3], s[4], s[5] + SURF_N_CLEAR, 1.33);
  // The underside lies the oil's thickness below the top: its slope is the top's less the oil's.
  return SurfHere(top, s[7], normalize(vec3f(-(vec2f(s[0], s[1]) - go), 1.0)));
}

fn surfaceAt(layer: i32, uv: vec2f) -> OpticsSurface { return surfaceHere(layer, uv).top; }

// The liquid's index in a band: the column's rise over water added to water's own (Cauchy).
fn surfBandIor(ior: f32, nm: f32) -> f32 {
  return ior + optCauchy(CAUCHY_WATER.x, CAUCHY_WATER.y, nm) - optCauchy(CAUCHY_WATER.x, CAUCHY_WATER.y, 589.0);
}

// The oil's index in a band (Cauchy, 52-1's CAUCHY_OIL, held to the house oil's 1.47 at 589 nm).
fn surfOilIor(nm: f32) -> f32 {
  return OIL_N_589 + optCauchy(CAUCHY_OIL.x, CAUCHY_OIL.y, nm) - optCauchy(CAUCHY_OIL.x, CAUCHY_OIL.y, 589.0);
}

/*
  The lens's ray traced down through a layer: Snell at the top into the
  oil (or the water where there is none), Snell again at the oil's
  underside into the water, across the water to the flat floor, and Snell
  out into the air below. Returns the shift where it crossed the layer (xy,
  plate uv) and its slope in the air below (zw). A glass over the liquid
  changes none of it: a thin glass's two faces are parallel, and a slab
  only offsets a ray by its thickness, which its own index leaves at a
  fraction of a millimetre.
*/
fn surfTrace(h: SurfHere, nW: f32, nO: f32) -> vec4f {
  let into = select(nW, nO, h.oil > 1e-7);
  let t = optRefract(vec3f(0.0, 0.0, -1.0), h.top.normal, 1.0, into);
  if (t.w == 0.0) { return vec4f(0.0); }
  var d = t.xyz;
  var shift = vec2f(0.0);
  if (h.oil > 1e-7) {
    shift += d.xy * (h.oil / max(-d.z, 1e-3));
    let u = optRefract(d, h.under, nO, nW);
    if (u.w == 0.0) { return vec4f(shift / SURF_DISH_M, 0.0, 0.0); }
    d = u.xyz;
  }
  shift += d.xy * (max(h.top.liquid - h.oil, 0.0) / max(-d.z, 1e-3));
  let o = optRefract(d, vec3f(0.0, 0.0, 1.0), nW, 1.0);
  if (o.w == 0.0) { return vec4f(shift / SURF_DISH_M, 0.0, 0.0); }
  return vec4f(shift / SURF_DISH_M, o.xy / max(-o.z, 1e-3));
}

// The front plate under Physical: its own dye's shift (returned), the back plate's for each band (surfRay).
fn surfaceRays(fuv: vec2f) -> vec2f {
  if (!surfOn()) { return vec2f(0.0); }
  let s = surfaceHere(0, fuv);
  let g = surfTrace(s, surfBandIor(s.top.ior, SURF_BANDS.y), surfOilIor(SURF_BANDS.y));
  let r = surfTrace(s, surfBandIor(s.top.ior, SURF_BANDS.x), surfOilIor(SURF_BANDS.x));
  let b = surfTrace(s, surfBandIor(s.top.ior, SURF_BANDS.z), surfOilIor(SURF_BANDS.z));
  let depth = U.backDz / SURF_DISH_M;
  let back = g.xy + g.zw * depth;
  let len2 = max(dot(back, back), 1e-20);
  surfRay = vec4f(back, dot(r.xy + r.zw * depth, back) / len2, dot(b.xy + b.zw * depth, back) / len2);
  return g.xy;
}

// A layer's normal under Physical, the surface's own; the given one otherwise.
fn surfaceNormal(layer: i32, uv: vec2f, given: vec3f) -> vec3f {
  if (!surfOn()) { return given; }
  return surfaceAt(layer, uv).normal;
}

// Where the back plate is read: the front's ray carried into layer 1's frame (turned by the two plates' rotations, over its zoom).
fn backRay(fuv1: vec2f) -> vec2f {
  if (!surfOn()) { return fuv1; }
  let a = U.rotation0 - U.rotation1;
  let c = cos(a); let s = sin(a);
  let d = vec2f(c * surfRay.x - s * surfRay.y, s * surfRay.x + c * surfRay.y) / max(U.layerZoom1, 1.0);
  surfRay = vec4f(d, surfRay.zw);
  return fuv1 + d;
}

/*
  The back plate decoded where each band's ray lands, once a band only where
  they part by more than a tenth of a pixel. One alpha must carry three
  bands' coverages: it is the largest of them, and each band's colour is
  scaled by its own coverage over it, so over the black ground every band is
  exactly its own decode times its own coverage; over a lit ground the ground
  shows through by the largest coverage, a fringe a tenth of a pixel to a few
  pixels wide.
*/
fn backFluid(fuv1: vec2f, px: f32, blurFluid: f32, useBlur: bool, dof: f32) -> vec4f {
  // One call site in a loop over the bands, red, green, blue, or green alone:
  // three calls were three inlined copies of the decode, and four copies of
  // Oil Bodies' decode were what crashed SwiftShader's compile (47z-1f).
  let spread = length(surfRay.xy) * max(abs(surfRay.z - 1.0), abs(surfRay.w - 1.0));
  let all = surfOn() && spread >= 0.1 * px;
  let k = vec3f(surfRay.z - 1.0, 0.0, surfRay.w - 1.0);
  var one = vec4f(0.0);
  var cov = vec3f(0.0);
  var thru = vec3f(0.0);
  var a = 0.0;
  for (var i = select(1u, 0u, all); i < select(2u, 3u, all); i++) {
    one = decodeFluidParts(layer1, parts1, fuv1 + surfRay.xy * k[i], blurFluid, useBlur, dof, 1);
    cov[i] = one[i] * one.a;
    thru[i] = dyeThrough[i];
    a = max(a, one.a);
  }
  if (!all) { return one; }
  dyeThrough = thru;
  return vec4f(cov / max(a, 1e-4), a);
}
`;
