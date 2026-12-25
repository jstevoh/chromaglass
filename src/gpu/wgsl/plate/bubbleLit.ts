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
  return unpack2x16float(bitcast<u32>(airGeo[${2 * AIR_CAPACITY} + (i >> 2)][i & 3]));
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
  return vec2f(l.y, clamp(l.x / max(l.y, 1e-5), 0.0, 1.0));
}
`;
