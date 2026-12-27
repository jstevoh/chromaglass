/**
 * How much of the lamp a bubble hides from a point of the focus plane (PLAN 38h-16cu).
 *
 * The owner's opening dials focus the lens two millimetres past the bubbles, and
 * in Classic every bubble under about 1.2 mm stood there as a black dot: 0.15 of
 * the light of the liquid beside it, at every zoom, with the dials on or off. In
 * focus that is what a small ball is. It is a strong diverging lens with dyed
 * liquid over and under it, and a ray trace of one 0.8 mm across says 0.19. Two
 * millimetres past it the same trace says 0.56, and the edge is gone.
 *
 * What the drawing had left out is the light that never touched the bubble. The
 * lamp is not a point: the plate's bulb fills nine tenths of the lens
 * (BUBBLE_BULB_FILL), so the light through any point of the focus plane comes
 * down a cone, and D past the bubbles that cone crosses their plane as a disc of
 * radius D·tan(asin(0.9·NA)), 0.45 mm at the opening dial. A ball smaller than
 * that disc cannot hide all of it from anywhere. bubbleCaustic.ts moved each
 * bubble's own bent light to where it lands and left the bubble's shadow behind,
 * full black and cut with a knife, as if the lens were still in focus for it.
 *
 * So this pass draws the shadow at the same focus as the light. At each point it
 * is the share of the lamp's disc the bubble's outline covers, two circles'
 * overlap over the disc's area, which has a closed form: no rays, no sampling.
 * Inside the outline 1 less that share is the plain liquid's light arriving from
 * round the bubble, and outside it the plate loses that share, which is what the
 * inside gained. Summed over the plate the shade is each bubble's own area to the
 * last digit, so nothing is made or lost.
 *
 * Shortcuts, named: a lobed outline is taken at each angle as a circle of the
 * radius it has there; two bubbles that touch each hide a whole disc, so the
 * sum is held at one where it is read; and the bubble's own light keeps the
 * narrower lamp it was landed with (LAMP_HALF_ANGLE, PLAN 38h-16ar), which moves
 * where in the bubble its light is and not how much of it there is.
 *
 * It has no pow and no division that can meet a nothing: a GPU may make not-a-number of
 * either (38h-16bn), and these are added up over the plate.
 */
import { AIR_RIM_WGSL } from './air';
import { AIR_GEO_VEC4S } from './bubbleShape';
import { BUBBLE_BULB_FILL } from '../../lib/bubbleOptics';
import { PROJECTOR_NA } from './caustic';

/** The tangent of the widest ray the plate's bulb sends through a point: its disc on the bubbles' plane, per metre of throw. */
export const BULB_SPREAD = Math.tan(Math.asin(BUBBLE_BULB_FILL * PROJECTOR_NA));

export const BUBBLE_SHADE_WGSL = /* wgsl */ `
/** The landed light's own numbers (bubbleCaustic.ts Params). */
struct Params {
  throwUv: f32,
  na: f32,
  texel: f32,
  lampUv: f32,
  sectors: u32,
  rings: u32,
  pad: vec2u,
};
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> airGeo: array<vec4f>;
${AIR_RIM_WGSL}

struct Out {
  @builtin(position) pos: vec4f,
  /** From the bubble's middle, plate uv, y up. */
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) bubble: u32,
};

/** The lamp's disc on the bubbles' plane, radius in plate uv: never under a texel, which could not hold a sharper edge. */
fn lampDisc() -> f32 {
  let b = abs(P.throwUv) * ${BULB_SPREAD.toFixed(6)};
  return sqrt(b * b + P.texel * P.texel);
}

/** The outline's radius at an angle, plate uv: the one the plate draws and the light is thrown from. */
fn outline(i: u32, th: f32) -> f32 {
  let stretch = airGeo[arrayLength(&airGeo) / ${AIR_GEO_VEC4S}u * ${AIR_GEO_VEC4S - 1}u + i].xy;
  return rimAt(th, airGeo[2u * i + 1u]) * airGeo[2u * i].z * stretchAt(vec2f(cos(th), -sin(th)), stretch);
}

/** The share of a disc of radius b, its middle r from a circle of radius R's, that lies inside the circle. */
fn covered(r: f32, R: f32, b: f32) -> f32 {
  if (r >= R + b) { return 0.0; }
  if (r <= abs(R - b)) { return min(1.0, (R / b) * (R / b)); }
  // Past those two r is over |R - b|; the floor is for R and b alike to the last bit.
  let d = max(r, 1e-7);
  let a1 = acos(clamp((d * d + b * b - R * R) / (2.0 * d * b), -1.0, 1.0));
  let a2 = acos(clamp((d * d + R * R - b * b) / (2.0 * d * R), -1.0, 1.0));
  let kite = max((R + b - d) * (d + b - R) * (d + R - b) * (d + R + b), 0.0);
  return clamp((b * b * a1 + R * R * a2 - 0.5 * sqrt(kite)) / (3.14159265 * b * b), 0.0, 1.0);
}

@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
  var o: Out;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let d = airGeo[2u * i];
  if (d.z <= 0.0 || d.w <= 0.0) { return o; }
  // A fan round the middle, one slice a sector. Its corners reach a little past the shade so that the straight side between two
  // of them still clears it, and past a lobe that peaks between them.
  let corner = v % 3u;
  let turn = 6.2831853 / f32(P.sectors);
  let th = f32((v / 3u + select(0u, 1u, corner == 2u)) % P.sectors) * turn;
  let reach = (outline(i, th) * 1.1 + lampDisc()) / cos(0.5 * turn);
  o.off = vec2f(cos(th), sin(th)) * select(reach, 0.0, corner == 0u);
  o.bubble = i;
  let uv = d.xy + vec2f(o.off.x, -o.off.y);
  o.pos = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  return o;
}

@fragment fn fs(o: Out) -> @location(0) vec4f {
  let r = length(o.off);
  let th = select(0.0, atan2(o.off.y, o.off.x), r > 1e-7);
  return vec4f(covered(r, outline(o.bubble, th), lampDisc()), 0.0, 0.0, 1.0);
}
`;
