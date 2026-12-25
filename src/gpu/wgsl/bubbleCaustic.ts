/**
 * Where a bubble throws the light it bends (PLAN 38h-16al).
 *
 * The plate's shader draws a bubble as the lens would show it focused exactly
 * on its middle: each point of the wall shows what the ray through it carries,
 * and a ray bent past the lens's cone shows dark. That is a true picture of
 * one plane only. A projector's lens is focused by hand on two millimetres of
 * liquid, and a bubble's wall bends light by tens of degrees, so half a
 * millimetre either way the bent light has already landed somewhere else: it
 * leaves the dark ring and piles up in a hard bright line, outside the outline
 * one way and inside it the other. That line is most of why a real bubble
 * reads as glass, and the plate had none of it: racking the lens changed
 * nothing at a bubble.
 *
 * So the rays are followed. Each bubble of the list (WebGPUAir.geo) is cut
 * into rings of its wall and sectors of its outline. A ring at radius r bends
 * its light outward by the angle the wall has there, and at the plane the lens
 * is focused on, D downstream of the bubble, it lands at r + D tan(theta).
 * The ring is drawn there, additively, as bright as its light is
 * squeezed: the area it came from over the area it lands on. Nothing is
 * brightened; what one place gains another lost. Where the map folds (the edge
 * of a cap, D upstream) the landed ring has no width and its light no bound,
 * so a ring is drawn no narrower than a texel and a half and its light shared
 * over that: the sum still holds, and the line is as sharp as the target.
 *
 * What the lens takes in is its aperture (`na`): 0.25 is the projector's, the
 * one the drops and the still bubble are drawn with. A ray bent past it never
 * reaches the wall, and that is the real limit on how bright the rim can be,
 * so it is the quantity the dial opens past real (lib/bubbleFocus.ts).
 *
 * Shortcuts, all named: the ray bends at the bubble's middle plane, not at two
 * heights of it; the bend is along the radius, where a lobed outline's true
 * normal leans a little off it; two touching bubbles each throw a whole rim
 * (the flat wall between them bends light another way, and it is
 * the drawing in bubblesDrops.ts that knows the wall); one index
 * stands for the three colours.
 */
import { LAMP_FIELD_WGSL } from './lampField';
import { AIR_RIM_WGSL } from './air';
import { BUBBLE_BULB_FILL, N_OIL_RGB, N_WATER_RGB } from '../../lib/bubbleOptics';
import { DISH_GAP_FIELD_UV, DISH_REST_GAP } from '../../lib/turntable';
import { PROJECTOR_NA } from './caustic';

const f = (v: number) => v.toFixed(6);

/** The lamp's points a landed ring is drawn from when its disc is wider than a texel: the middle, and six round it. */
export const BUBBLE_LAMP_POINTS = 7;

export const BUBBLE_CAUSTIC_WGSL = /* wgsl */ `
struct Params {
  /** How far past the bubble the lens is focused, in plate uv: downstream of the lamp positive. */
  throwUv: f32,
  /** Sine of the widest ray the lens takes in. */
  na: f32,
  /** A texel of the target, plate uv. */
  texel: f32,
  /** The lamp's disc where it lands, radius in plate uv. */
  lampUv: f32,
  points: u32,
  sectors: u32,
  rings: u32,
  pad: u32,
};
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> airGeo: array<vec4f>;
@group(0) @binding(2) var view0: texture_2d<u32>;
${AIR_RIM_WGSL}
${LAMP_FIELD_WGSL}

/** Fresnel's share reflected at a face, unpolarised: cosines on the two sides, n the ratio of the first index to the second. */
fn faceBack(ci: f32, ct: f32, n: f32) -> f32 {
  let rs = (n * ci - ct) / (n * ci + ct);
  let rp = (ci - n * ct) / (ci + n * ct);
  return 0.5 * (rs * rs + rp * rp);
}

/** A ray through the wall where its slope's sine is s: its sine in the room, and the share of its light that gets there. */
fn bent(s: f32, n: f32) -> vec2f {
  let st = n * s;
  if (st >= 1.0) { return vec2f(1.0, 0.0); }
  let sinIn = sin(2.0 * (asin(st) - asin(s)));
  let sinOut = n * sinIn;
  if (sinOut >= 0.999) { return vec2f(1.0, 0.0); }
  let back = faceBack(sqrt(1.0 - s * s), sqrt(1.0 - st * st), n);
  let outBack = faceBack(sqrt(1.0 - sinIn * sinIn), sqrt(1.0 - sinOut * sinOut), n);
  return vec2f(sinOut, (1.0 - back) * (1.0 - back) * (1.0 - outBack));
}

/** The gap (x, field units) and the oil's share (y) at uv: packView's words, wgsl/plate/view.ts viewTexel. */
fn liquidAt(uv: vec2f) -> vec2f {
  let d = vec2i(textureDimensions(view0));
  let q = textureLoad(view0, clamp(vec2i(uv * vec2f(d)), vec2i(0), d - 1), 0);
  return vec2f(unpack2x16unorm(q.w).x * 0.06, unpack2x16unorm(q.x).y);
}

struct Out {
  @builtin(position) pos: vec4f,
  @location(0) @interpolate(flat) light: vec2f,
};

@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) inst: u32) -> Out {
  var o: Out;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  o.light = vec2f(0.0);
  let i = inst / P.points;
  let d = airGeo[2u * i];
  if (d.z <= 0.0 || d.w <= 0.0) { return o; }
  let quad = v / 6u;
  let sector = quad / P.rings;
  let ring = quad % P.rings;
  let corner = v % 6u;
  let outer = corner == 1u || corner == 2u || corner == 4u;
  let fwd = corner == 2u || corner == 4u || corner == 5u;
  // The liquid and the rim are read once a sector, at its middle, so both of its ring's ends bend alike and the ring's light is one number.
  let turn = 6.2831853 / f32(P.sectors);
  let mid = (f32(sector) + 0.5) * turn;
  let liq = liquidAt(d.xy + vec2f(cos(mid), -sin(mid)) * d.z);
  let n = mix(${f(N_WATER_RGB[1])}, ${f(N_OIL_RGB[1])}, liq.y);
  let halfGap = 0.5 * ${f(DISH_GAP_FIELD_UV)} * select(${f(DISH_REST_GAP)}, liq.x, liq.x > 0.001);
  let edge = rimAt(mid, airGeo[2u * i + 1u]) * d.z;
  let lens = min(edge, halfGap);
  let flatTop = edge - lens;
  // Past the steepest wall whose light the lens takes there is nothing to draw: the rings are spent on the part that lands.
  // s where the bend meets the aperture, by halving (the bend grows with s all the way).
  var lo = 0.0; var hi = 1.0 / n;
  let widest = min(P.na * (1.0 + ${f(BUBBLE_BULB_FILL * PROJECTOR_NA)} / P.na), 0.998);
  for (var k = 0; k < 12; k++) {
    let m = 0.5 * (lo + hi);
    if (n * sin(2.0 * (asin(min(n * m, 1.0)) - asin(m))) < widest) { lo = m; } else { hi = m; }
  }
  // Ring 0 is the flat window (none for a ball), the rest even steps of the slope's sine.
  let s0 = select(lo * f32(ring - 1u) / f32(P.rings - 1u), 0.0, ring == 0u);
  let s1 = select(lo * f32(ring) / f32(P.rings - 1u), 0.0, ring == 0u);
  let r0 = select(flatTop + lens * s0, 0.0, ring == 0u);
  let r1 = flatTop + lens * s1;
  if (r1 <= r0) { return o; }
  let b0 = bent(s0, n); let b1 = bent(s1, n);
  let x0 = r0 + P.throwUv * b0.x / sqrt(1.0 - b0.x * b0.x);
  let x1 = r1 + P.throwUv * b1.x / sqrt(max(1.0 - b1.x * b1.x, 1e-4));
  // Across the axis a ring lands as a disc; everywhere else as a ring, on this side or the far one.
  var a = min(x0, x1); var b = max(x0, x1);
  if (a < 0.0 && b > 0.0) { b = max(-a, b); a = 0.0; }
  let across = b <= 0.0;
  if (across) { let t = a; a = -b; b = -t; }
  // The lamp has a size, so nothing lands narrower than its disc's spacing or a texel and a half.
  let least = max(1.5 * P.texel, select(0.0, 0.8 * P.lampUv, P.points > 1u));
  if (b - a < least) { let m = 0.5 * (a + b); a = max(m - 0.5 * least, 0.0); b = a + least; }
  let mids = 0.5 * (s0 + s1);
  let bm = bent(mids, n);
  let taken = pupilPass(vec3f(bm.x / P.na), vec3f(${f(BUBBLE_BULB_FILL * PROJECTOR_NA)} / P.na)).x;
  let light = (r1 * r1 - r0 * r0) / (b * b - a * a) * bm.y * taken / f32(P.points);
  // The wedge of dyed liquid the ray crossed: none under a pancake's window, all of the gap at its edge (bubbleLight, share).
  let ball = min(edge / halfGap, 1.0);
  o.light = vec2f(light, light * clamp(1.0 - ball * sqrt(1.0 - mids * mids), 0.0, 1.0));
  let th = (f32(sector) + select(0.0, 1.0, fwd)) * turn + select(0.0, 3.14159265, across);
  let k = inst % P.points;
  let lampTh = f32(k) * 1.04719755;
  let lamp = select(vec2f(cos(lampTh), sin(lampTh)) * 0.76 * P.lampUv, vec2f(0.0), k == 0u);
  let uv = d.xy + lamp + vec2f(cos(th), -sin(th)) * select(a, b, outer);
  o.pos = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  return o;
}

@fragment fn fs(o: Out) -> @location(0) vec4f {
  // The dyed part first, the light second: how the plate has to read them back (wgsl/plate/bubbleLit.ts, landedTexel).
  return vec4f(o.light.y, o.light.x, 0.0, 0.0);
}
`;
