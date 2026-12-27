/**
 * The dye all the way round each bubble, read once a frame for the film the bubble leaves
 * on the glass (PLAN 38h-16cf).
 *
 * What was wrong. A bubble pressed on both glasses is tinted by the dye on a ring round it
 * (Bubble Tint, plate/bubbleLit.ts ringShare), and every pixel of the bubble read that ring
 * at twelve points. Points cannot see how wide a thing is. A thread of dye 1.5 mm across on
 * the ring of a 10 mm bubble is a sixty-sixth of the way round: between two points it left no
 * trace, under one it counted for a twelfth, and one whole side of the bubble took its color.
 * Measured (npm run bubblering): the film was off by up to 0.54 of natural-log density, half
 * as deep again as the ring asked, and as the thread drifted by it switched on and off.
 *
 * More points a pixel is not the way out. The ring of a 10 mm bubble is 500 cells long on a
 * 1024 grid, and a sliver is seen for what it is only when every cell is. But the ring is the
 * same for every pixel of a bubble, so it is walked here once, a cell at a step, and kept as
 * the mean dye of sixteen stretches. The plate weighs those by the pixel's place and reads no
 * texture at all for it, where it read twelve.
 *
 * Why sixteen are enough where twelve points were not. A mean over a stretch keeps every bit
 * of dye in it, by its width; only where in the stretch it lay is lost. The nearest the film
 * comes to its ring is two thirds of the way out, and seen from there the ring is blurred over
 * about 30 degrees, more than the 22.5 of a stretch. Each bit is shared between the two
 * stretches it lies between by how near it is to each, so a drifting thread hands over
 * smoothly and never at a step.
 *
 * It is the dye that is averaged and not the light, because absorption adds in the exponent:
 * the mean amount of dye is what the mean of the logs of the light was, the sum the plate made.
 * Not so exactly where the decode bends the amount (the closeup's film level, Spectral). There
 * this is the light through the mean film, which is what dye that has run together shows.
 *
 * It is written into the bubbles' own list, since the plate has no slot left for another buffer
 * (landedRoom, gpu/bubbleCaustic.ts): the list claims room for more bubbles than there can be,
 * and the rings lie where the discs of those would.
 */
import { AIR_CAPACITY } from '../fluid/constants';

/** Stretches the ring is kept in, and the vec4fs that takes a bubble: two half-float pairs a stretch. */
export const RING_ARCS = 16;
export const RING_VEC4S = RING_ARCS / 2;
/** Bubbles the list claims room for so that `cap` bubbles' rings fit where discs would be, two vec4fs each. */
export const airListRoom = (cap: number) => cap + (cap * RING_VEC4S) / 2;
/** Every reader of the list on the plate knows this many bubbles' room before anything else is laid in it. */
export const AIR_LIST_ROOM = airListRoom(AIR_CAPACITY);
/**
 * The ring's radius in plate uv: one and a half of the bubble's and 0.8 mm. Past the hole the
 * bubble leaves in the solver's grid, and still the liquid it stands in.
 */
export const RING_OUT_WGSL = 'fn ringOutOf(R: f32) -> f32 { return R * 1.5 + 0.004; }';

const ARC = (2 * Math.PI) / RING_ARCS;

export const FILM_RING_WGSL = /* wgsl */ `
// Words and not vec4s: two stretches share a vec4, and two invocations may not write one vector's parts at once.
@group(0) @binding(0) var<storage, read_write> list: array<u32>;
@group(0) @binding(1) var dye: texture_2d<f32>;
const DENSITY_SCALE = 8.0;
${RING_OUT_WGSL}
fn stored(p: vec2i) -> vec4f { return textureLoad(dye, clamp(p, vec2i(0), vec2i(textureDimensions(dye)) - 1), 0); }
// Blended as it is stored, a root of the density, and squared after, because that is how the plate draws the liquid the
// film lies beside (decodeFluid). Squared first, a clear gap 1.5 mm wide weighed a quarter less in the film than on screen.
fn dyeAt(uv: vec2f) -> vec4f {
  let q = uv * vec2f(textureDimensions(dye)) - 0.5;
  let b = vec2i(floor(q));
  let w = fract(q);
  let a = mix(mix(stored(b), stored(b + vec2i(1, 0)), w.x), mix(stored(b + vec2i(0, 1)), stored(b + vec2i(1, 1)), w.x), w.y);
  return a * a * DENSITY_SCALE;
}
// One bubble a workgroup, one stretch an invocation.
@compute @workgroup_size(${RING_ARCS}) fn main(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_id) l: vec3u) {
  let at = 8u * wg.x;
  let centre = vec2f(bitcast<f32>(list[at]), bitcast<f32>(list[at + 1u]));
  let ring = ringOutOf(bitcast<f32>(list[at + 2u]));
  // A cell at a step. The ceiling is the ring of a bubble a third of the dish across at 1024 cells, a guard against a bad radius.
  let steps = i32(clamp(ceil(ring * f32(textureDimensions(dye).x) * ${ARC.toFixed(7)}), 4.0, 128.0));
  var sum = vec4f(0.0);
  for (var s = -steps; s < steps; s++) {
    let off = (f32(s) + 0.5) / f32(steps);
    let ang = (f32(l.x) + off) * ${ARC.toFixed(7)};
    sum += (1.0 - abs(off)) * dyeAt(centre + vec2f(cos(ang), sin(ang)) * ring);
  }
  // Never quite nothing: a word of all noughts is how the plate knows no ring was laid, and a half too small leaves a
  // word some GPUs read as nothing altogether (landedTexel, plate/bubbleLit.ts). Under a thousandth of the faintest dye drawn.
  let d = clamp(sum / f32(steps), vec4f(1e-4), vec4f(60000.0));
  let word = ${2 * AIR_CAPACITY * 4}u + wg.x * ${RING_VEC4S * 4}u + 2u * l.x;
  list[word] = pack2x16float(d.rg);
  list[word + 1u] = pack2x16float(d.ba);
}`;

/** The plate's side of it. After shared.ts (dyeDepth, lampThrough), bubbleShape.ts (airGeo) and bubbleLit.ts (ringShare). */
export const RING_FILM_WGSL = /* wgsl */ `
${RING_OUT_WGSL}
/** Whether bubble i's ring was laid: not on the frames before the pass is built, nor for air no list laid (i under 0). */
fn ringLaid(i: i32) -> bool {
  return i >= 0 && bitcast<u32>(airGeo[${2 * AIR_CAPACITY} + ${RING_VEC4S} * i].x) != 0u;
}
/**
 * The log of what a whole gap of the liquid round bubble i lets through, as a pixel sees it
 * that lies at (a share of the ring's radius) along the unit direction out.
 */
fn ringThroughLog(i: i32, at: f32, out: vec2f) -> vec3f {
  var d = vec4f(0.0);
  var share = 0.0;
  for (var k = 0; k < ${RING_VEC4S}; k++) {
    let w = bitcast<vec4u>(airGeo[${2 * AIR_CAPACITY} + ${RING_VEC4S} * i + k]);
    let a = f32(2 * k) * ${ARC.toFixed(7)};
    let one = ringShare(at, dot(out, vec2f(cos(a), sin(a))));
    let two = ringShare(at, dot(out, vec2f(cos(a + ${ARC.toFixed(7)}), sin(a + ${ARC.toFixed(7)}))));
    d += one * vec4f(unpack2x16float(w.x), unpack2x16float(w.y)) + two * vec4f(unpack2x16float(w.z), unpack2x16float(w.w));
    share += one + two;
  }
  d /= share;
  // As little as the plate itself calls clear water (decodeFluid).
  if (d.a < 0.001 / DENSITY_SCALE) { return vec3f(0.0); }
  let amount = dyeDepth(d.a) * gapScale * (1.0 + 3.0 * clamp(U.colourBody, 0.0, 1.0));
  return log(max(lampThrough(exp(-d.rgb / d.a), amount), vec3f(1e-6)));
}
`;
