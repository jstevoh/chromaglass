/**
 * The bubbles' landed light as the plate draws it (PLAN 38h-16ap).
 *
 * gpu/bubbleCaustic.ts lands the lamp's light, bent by each bubble's rim, on
 * the plane the lens is focused on, and keeps it as a grid over the plate: the
 * light as a share of the lamp's, and that light times the share of the
 * layer's dye it crossed. The grid rides inside the bubbles' own list
 * (landedRoom, gpu/bubbleCaustic.ts), because the plate has no slot left. bubblesDrops.ts reads it in two places. Inside a
 * bubble it is the bulb's light (bubbleLanded, wgsl/bubbleOptics.ts). Outside,
 * it falls on top of what the plate already shows, which is what a caustic is:
 * light that belongs to the rim, landed beside it.
 *
 * How much of the way to take it (landedShare). At no throw at all the light
 * has gone nowhere and the picture is the one in focus, which bubbleLight
 * draws exactly from the angles and a texture could only draw as finely as its
 * texels. So the two are blended over the first 0.3 mm, where the light has
 * moved less than a texel or two.
 */
import { AIR_CAPACITY } from '../../fluid/constants';

const f = (x: number) => x.toFixed(6);
/** The throw over which the drawn picture hands over to the landed light, metres. */
export const LANDED_FROM = 0.00005;
export const LANDED_WHOLE = 0.0003;

export const BUBBLE_LIT_WGSL = /* wgsl */ `
/** The landed light's side in texels, 0 when the bubbles' list carries none. */
fn landedSide() -> i32 {
  let room = i32(arrayLength(&airGeo) / (2u + AIR_GEO_NBR_VEC4S)) - ${AIR_CAPACITY};
  if (room <= 0) { return 0; }
  return i32(round(sqrt(f32(room) * 8.0)));
}
/** How much of the bubbles' light to take where it lands, 0 to 1: nothing in focus, or where no bubble was thrown. */
fn landedShare() -> f32 {
  if (landedSide() == 0) { return 0.0; }
  return smoothstep(${f(LANDED_FROM)}, ${f(LANDED_WHOLE)}, abs(U.bubbleThrow));
}
/*
  One texel. Four pack into a vec4 as pairs of half floats. The light is the
  high half of its word and the dyed part the low one: a GPU may read a word
  whose high half is nothing as nothing altogether, and where no light lands
  the dyed part is nothing too.
*/
fn landedTexel(p: vec2i, side: i32) -> vec2f {
  let q = clamp(p, vec2i(0), vec2i(side - 1));
  let i = q.y * side + q.x;
  let halves = bitcast<u32>(airGeo[${2 * AIR_CAPACITY} + (i >> 2)][i & 3]);
  // A half with all five exponent bits up is infinity or not-a-number, and one of those in a bilinear read blackens
  // the plate round it. No light lands there that anyone could name, so it counts as none. Asked of the bits, because
  // a compiler told to assume ordinary numbers may drop the question when it is asked of the value.
  let broken = (halves & 0x7c00u) == 0x7c00u || (halves & 0x7c000000u) == 0x7c000000u;
  return select(unpack2x16float(halves), vec2f(0.0), broken);
}
/** The landed light at a point of the plate: its share of the lamp's, and the share of the layer's dye it crossed. */
fn landedAt(at: vec2f) -> vec2f {
  let side = landedSide();
  let q = at * f32(side) - 0.5;
  let b = vec2i(floor(q));
  let w = fract(q);
  let l = mix(
    mix(landedTexel(b, side), landedTexel(b + vec2i(1, 0), side), w.x),
    mix(landedTexel(b + vec2i(0, 1), side), landedTexel(b + vec2i(1, 1), side), w.x), w.y);
  // Where two rings' ramps cross one can carry a little less than nothing and the next as much over. The sum is right,
  // but its last texel can still be a hair under 0, and a lamp takes no light away.
  return vec2f(max(l.y, 0.0), clamp(l.x / max(l.y, 1e-5), 0.0, 1.0));
}
/*
  What the film of liquid on the glass takes from the lamp inside a bubble
  (Bubble Tint, lib/bubbleTint.ts). logThrough is the log of what a whole gap of
  the liquid round the bubble lets through, averaged over the ring of samples:
  a mean of logs, because absorption adds in the exponent, so the tint is the
  mean dye's and has no seam where one sample hands over to the next. A film of
  a share f of the gap lets through that to the power f.

  Only where the bubble presses both glasses. A smaller one is a ball that
  floats clear of them and leaves nothing, so the film comes in as the radius
  (ball, in half gaps) reaches the glass.
*/
fn wetFilm(logThrough: vec3f, ball: f32) -> vec3f {
  let share = U.bubbleWet * smoothstep(0.8, 1.0, ball);
  if (share <= 0.0) { return vec3f(1.0); }
  return exp(logThrough * share);
}
`;
