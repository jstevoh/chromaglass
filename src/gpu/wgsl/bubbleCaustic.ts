/**
 * Where a bubble throws the light it bends (PLAN 38h-16ap).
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
 * brightened; what one place gains another lost.
 *
 * How a ring is drawn. One flat brightness to a ring showed as a stack of
 * steps in a wide glow and as grain in a thin rim (a line a texel wide either
 * catches a texel's middle or misses it). So each edge between two rings is a
 * ramp, worked out in the fragment shader from the true distance to the
 * bubble's middle, and both rings share it: where one fades the next has
 * already come up, and an even field stays exactly even. A ramp is as wide as
 * the narrower of its two rings, so the steps close into one slope, and never
 * narrower than a texel and the lamp's own disc, whose blur it also stands for
 * (discRamp). The light is shared over the area the ramps really cover (landed()),
 * so the sum holds to the last digit also at a fold and on the axis, where
 * a ring has no width and its light no bound.
 *
 * What the lens takes in is its aperture (`na`): 0.25 is the projector's, the
 * one the drops and the still bubble are drawn with. A ray bent past it never
 * reaches the wall, and that is the real limit on how bright the rim can be,
 * so it is the quantity the dial opens past real (lib/bubbleGlow.ts).
 *
 * One lamp and one focus for every bubble (PLAN 38h-16cw, 38h-16ar). Until then
 * this pass had two of each. The bulb the plate is lit by fills nine tenths of
 * the lens's aperture, which is what makes the ring of a bubble in focus and the
 * shade of one out of it (bubbleShade.ts), but the light landed here was blurred
 * by the liquid caustics' lamp, a half angle of 0.02, eleven times narrower. At
 * the dials a show opens with the bulb's disc is 0.45 mm in radius where it
 * lands, and it was drawn 0.04: the flat window of a bubble stayed a white coin
 * cut out with a knife, and the wall's light, a third as bright beside it, read
 * as a thick dark ring. Traced through one lamp, a bubble 3.2 mm across keeps
 * 0.58 of the lamp's light at 0.35 of its radius and 0.25 at 0.65; drawn, it was
 * 0.79 and 0.20, and is now 0.64 and 0.22. A bubble 2.4 mm across had 0.92 of it in
 * its middle where the trace has 0.37, and has 0.38 (scripts/bubbledyes.mjs).
 *
 * The narrow lamp also had to be hidden for the smallest. A ball under the gap's
 * width throws nearly all its light past its own disc, so it was given a share of
 * the focus distance, the fourth power of its size, and that share bunched what
 * was left into a bright point in its middle, tinted by the dye there: the orange
 * dot in Classic's small bubbles. A projector has one focal plane. Every
 * bubble has the whole throw now, and what lights a small one is what does so on
 * a wall: the lamp's cone reaching round it (bubbleShade.ts).
 *
 * Shortcuts, all named: the ray bends at the bubble's middle plane, not at two
 * heights of it, so the lamp spreads a millimetre less than it does from the far face
 * of a flat bubble, and one about 3 mm across keeps 0.96 of the lamp in its very
 * middle where the trace has 0.78; the bend is along the radius, where a lobed outline's true
 * normal leans a little off it; two touching bubbles each throw a whole rim
 * (the flat wall between them bends light another way, and it is
 * the drawing in bubblesDrops.ts that knows the wall); one index
 * stands for the three colours; the lamp's disc is laid as a flat ramp along the
 * radius that holds its level and its spread and not its rounded shoulder (discRamp),
 * and what the lens cuts from its side leaves it a smaller disc, not a lens shape.
 */
import { LAMP_FIELD_WGSL } from './lampField';
import { AIR_RIM_WGSL } from './air';
import { AIR_GEO_VEC4S } from './bubbleShape';
import { BUBBLE_BULB_FILL, N_OIL_RGB, N_WATER_RGB } from '../../lib/bubbleOptics';
import { DISH_GAP_FIELD_UV, DISH_REST_GAP } from '../../lib/turntable';
import { PROJECTOR_NA } from './caustic';

const f = (v: number) => v.toFixed(6);

export const BUBBLE_CAUSTIC_WGSL = /* wgsl */ `
struct Params {
  /** How far past the bubble the lens is focused, in plate uv: downstream of the lamp positive. */
  throwUv: f32,
  /** Sine of the widest ray the lens takes in. */
  na: f32,
  /** A texel of the target, plate uv. */
  texel: f32,
  spare: f32,
  sectors: u32,
  rings: u32,
  pad: vec2u,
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

/**
 * A ray through the wall where its slope's sine is s: its sine in the room,
 * and the share of its light that gets there. The dish's outer face counts
 * against a ray going straight out, as lib faceLeaves does for the drawn
 * bubble: the clear liquid beside it pays that face too, and the lamp's own
 * level is already what is left after it.
 */
fn bent(s: f32, n: f32) -> vec2f {
  let st = n * s;
  if (st >= 1.0) { return vec2f(1.0, 0.0); }
  let sinIn = sin(2.0 * (asin(st) - asin(s)));
  let sinOut = n * sinIn;
  if (sinOut >= 0.999) { return vec2f(1.0, 0.0); }
  let back = faceBack(sqrt(1.0 - s * s), sqrt(1.0 - st * st), n);
  let outBack = faceBack(sqrt(1.0 - sinIn * sinIn), sqrt(1.0 - sinOut * sinOut), n);
  let straight = faceBack(1.0, 1.0, n);
  return vec2f(sinOut, (1.0 - back) * (1.0 - back) * (1.0 - outBack) / (1.0 - straight));
}

/** The gap (x, field units) and the oil's share (y) at uv: packView's words, wgsl/plate/view.ts viewTexel. */
fn liquidAt(uv: vec2f) -> vec2f {
  let d = vec2i(textureDimensions(view0));
  let q = textureLoad(view0, clamp(vec2i(uv * vec2f(d)), vec2i(0), d - 1), 0);
  return vec2f(unpack2x16unorm(q.w).x * 0.06, unpack2x16unorm(q.x).y);
}

/**
 * Twice the integral of |t| below an edge at x whose ramp is 2h wide, less the
 * part every edge shares: x squared, signed, for a hard edge. A ring between
 * two edges covers pi times the difference, on both sides of the axis.
 */
fn landed(x: f32, h: f32) -> f32 {
  let p = abs(x + h); let m = abs(x - h);
  return (p * p * p - m * m * m) / (6.0 * h);
}

/** The bulb's half width as the lens sees it, a sine: the slants every point of the dish is lit with. */
const BULB = ${f(BUBBLE_BULB_FILL * PROJECTOR_NA)};

fn slope(sine: f32) -> f32 {
  return sine / sqrt(max(1.0 - sine * sine, 1e-4));
}

/**
  The slopes a ray bent to the sine b lands by: their middle, and what one unit of the bulb's sine is worth beside it.

  The bulb sends every slant within its own spread of the bend, and past the first tenth of the bend the aperture cuts
  off the outer side of that, so what is left lands nearer in, and in a smaller disc. Landed by the whole bulb's middle,
  a ball of 0.8 mm put 0.91 of the liquid's light beside itself for 0.82 traced. Taken from two slants a quarter of the
  way in from each side, because a slope runs away from its sine on a lens opened past real, where one slant for all of
  it left 3 of the light in 100 in the wrong place.
*/
fn sent(b: f32) -> vec2f {
  let low = max(b - BULB, -P.na); let high = max(min(b + BULB, P.na), low + 1e-5);
  let near = slope(0.75 * low + 0.25 * high); let far = slope(0.25 * low + 0.75 * high);
  // What is left is taller than it is wide; the caller lays it as the disc of the same area.
  return vec2f(0.5 * (near + far), BULB * 2.0 * (far - near) / (high - low));
}

/**
  A ring's light where it lands is a circle of radius c with a disc of radius a laid over every point of it. It is drawn
  as a flat ramp along the radius, both sides of the axis, and this is the ramp (its middle, half its width) that holds
  what the eye would catch: the light per area on the axis, and the mean square distance from it. Out past the disc
  that is the disc seen edge on, a box of half width a sqrt(3)/2, a little nearer in, so a wide window keeps its
  level; on the axis it is the whole disc; between them the ramp just reaches the axis. With the box at c everywhere
  a bubble 6 mm across racked 7.5 mm away lost a quarter of the light it should have near its axis.
*/
fn discRamp(c: f32, a: f32) -> vec2f {
  let x = abs(c);
  let u = 1.4142136 * a * x;
  let p = sqrt(a * a + u); let q = sqrt(max(a * a - u, 0.0));
  var o = 0.5 * vec2f(p - q, p + q);
  if (x > 0.7071068 * a) { o = vec2f(sqrt(0.5 * x * x + 0.25 * a * a)); }
  if (x > a) { o = vec2f(sqrt(x * x - 0.25 * a * a), 0.8660254 * a); }
  return vec2f(select(o.x, -o.x, c < 0.0), o.y);
}

struct Out {
  @builtin(position) pos: vec4f,
  /** From the bubble's middle, plate uv. */
  @location(0) off: vec2f,
  /** The ring's two edges, signed along the radius it left by, and half of each one's ramp. */
  @location(1) edges: vec4f,
  @location(2) light: vec2f,
};

/*
  How far along the slope's sine an edge stands, 0 at the window and 1 at the last ray: even steps to the power that
  bunches them. The two ends are written out and never worked out. The last one is a base of 0, and 0 is what
  1 - n/n is only on paper: a GPU that divides by multiplying by 1/n can land a hair under it, and a power is a
  logarithm underneath, so the last ring's edge came back as not-a-number. Rings are added up and then blended, so
  that one ring reached every texel it touched. On the owner's Mac the dial at 1 turned 97% of the plate black and at a
  half put a torn black edge round every bubble, while the software GPU the checks run on got an exact 0 and drew it well.
*/
fn edgeStep(i: i32, n: i32, bunch: f32) -> f32 {
  if (i <= 0) { return 0.0; }
  if (i >= n) { return 1.0; }
  return 1.0 - pow(f32(n - i) / f32(n), bunch);
}
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Out {
  var o: Out;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let d = airGeo[2u * i];
  if (d.z <= 0.0 || d.w <= 0.0) { return o; }
  let quad = v / 6u;
  let ring = quad % P.rings;
  let corner = v % 6u;
  let outer = corner == 1u || corner == 2u || corner == 4u;
  let fwd = corner == 2u || corner == 4u || corner == 5u;
  let turn = 6.2831853 / f32(P.sectors);
  let th = f32((quad / P.rings + select(0u, 1u, fwd)) % P.sectors) * turn;
  // The liquid and the outline at this corner's own angle, so two sectors agree along the line they share.
  let liq = liquidAt(d.xy + vec2f(cos(th), -sin(th)) * d.z);
  let n = mix(${f(N_WATER_RGB[1])}, ${f(N_OIL_RGB[1])}, liq.y);
  let halfGap = 0.5 * ${f(DISH_GAP_FIELD_UV)} * select(${f(DISH_REST_GAP)}, liq.x, liq.x > 0.001);
  // A bubble still rounding from a merge is an ellipse, and throws its light from the outline it has (PLAN 38h-16ax):
  // its stretch is the list's last part, one vec4 a bubble. A round one is multiplied by exactly one.
  let stretch = airGeo[arrayLength(&airGeo) / ${AIR_GEO_VEC4S}u * ${AIR_GEO_VEC4S - 1}u + i].xy;
  let edge = rimAt(th, airGeo[2u * i + 1u]) * d.z * stretchAt(vec2f(cos(th), -sin(th)), stretch);
  let lens = min(edge, halfGap);
  let flatTop = edge - lens;
  // Past the steepest wall whose light the lens takes there is nothing to draw: the rings are spent on the part that lands.
  // s where the bend meets the aperture, by halving (the bend grows with s all the way).
  var lo = 0.0; var hi = 1.0 / n;
  let widest = min(P.na + BULB, 0.998);
  for (var k = 0; k < 12; k++) {
    let m = 0.5 * (lo + hi);
    if (n * sin(2.0 * (asin(min(n * m, 1.0)) - asin(m))) < widest) { lo = m; } else { hi = m; }
  }
  // The edges: the middle, the end of the flat window (the middle again for a ball), then steps of the slope's sine.
  // Even steps on the real lens. On one opened past real the last rays leave almost along the plate, and an even last
  // step spread its light evenly from 10 mm out to 58: a twentieth of a small bubble's light lay past 14 mm where the
  // trace puts 1 part in 250, and showed as a haze round the next bubble along. So the steps shorten toward the end
  // as the lens opens, by the square of its aperture (6% off even on the real one).
  let bunch = 1.0 + P.na * P.na;
  // Four of them, this ring's two and one either side, because a ramp is shared with the ring past it.
  var s: vec4f; var r: vec4f; var c: vec4f;
  for (var k = 0; k < 4; k++) {
    let at = clamp(i32(ring) + k - 1, 0, i32(P.rings));
    s[k] = lo * edgeStep(at - 1, i32(P.rings) - 1, bunch);
    r[k] = select(flatTop + lens * s[k], 0.0, at == 0);
    c[k] = r[k] + P.throwUv * sent(bent(s[k], n).x).x;
  }
  if (r[2] <= r[1]) { return o; }
  // The disc a ring is blurred by is its own, taken at its middle, for both its edges. Each edge had the disc of its own
  // ray, shared with the next ring; the disc shrinks fast where the aperture closes on it, and a ramp that narrows from
  // one edge to the other gathers its ring's light in the middle: half again what the trace puts inside a sixth of the
  // way out of a 0.8 mm ball.
  let mids = 0.5 * (s[1] + s[2]);
  let bm = bent(mids, n);
  let taken = pupilPass(vec3f(bm.x / P.na), vec3f(BULB / P.na)).x;
  let mid = sent(bm.x);
  let disc = abs(P.throwUv) * mid.y * sqrt(taken);
  var x = vec2f(discRamp(c[1], disc).x, discRamp(c[2], disc).x);
  var h = discRamp(0.5 * (r[1] + r[2]) + P.throwUv * mid.x, disc).y;
  if (ring == 0u) {
    // A pancake's window is a disc itself, and a disc spread by a disc keeps the level of the larger one, 1 over its
    // area, out to where the smaller one starts to matter.
    let big = max(flatTop, disc); h = 0.8660254 * min(flatTop, disc);
    x = vec2f(0.0, sqrt(big * big - h * h / 3.0));
  }
  // A ramp is never narrower than a texel, nor than the ring beside it is wide, or the steps from ring to ring show. The
  // window's own edge is a real corner in the wall: it gets no more than the texel and the lamp.
  let soft = sqrt(P.texel * P.texel + 4.0 * h * h);
  let wide = abs(c.yzw - c.xyz);
  let last = ring + 1u == P.rings;
  let w0 = max(soft, select(min(wide.x, wide.y), 0.0, ring <= 1u));
  let w1 = max(soft, select(min(wide.y, select(wide.z, wide.y, last)), 0.0, ring == 0u));
  // Smaller edge first; then the side of the axis most of the ring lands on is made the near one.
  var e = select(vec4f(x[1], x[0], 0.5 * w1, 0.5 * w0), vec4f(x[0], x[1], 0.5 * w0, 0.5 * w1), x[0] <= x[1]);
  let thin = max(0.25 * P.texel - (e.y - e.x), 0.0);
  e.x -= 0.5 * thin; e.y += 0.5 * thin;
  let light = (r[2] * r[2] - r[1] * r[1]) / (landed(e.y, e.w) - landed(e.x, e.z)) * bm.y * taken;
  // The wedge of dyed liquid the ray crossed: none under a pancake's window, all of the gap at its edge (bubbleLight, share).
  let ball = min(edge / halfGap, 1.0);
  o.light = vec2f(light, light * clamp(1.0 - ball * sqrt(1.0 - mids * mids), 0.0, 1.0));
  // The sides are judged on the bubble's round outline, so every corner of the ring turns together.
  let far = x[0] + x[1] + 2.0 * (d.z - edge) < 0.0;
  if (far) { e = vec4f(-e.y, -e.x, e.w, e.z); }
  o.edges = e;
  let near = max(select(e.x - e.z, 0.0, e.x < e.z), 0.0);
  let reach = max(e.y + e.w, e.z - e.x) / cos(0.5 * turn);
  o.off = vec2f(cos(th), -sin(th)) * select(near, reach, outer) * select(1.0, -1.0, far);
  let uv = d.xy + o.off;
  o.pos = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  return o;
}

fn between(t: f32, e: vec4f) -> f32 {
  return clamp(0.5 + 0.5 * (t - e.x) / e.z, 0.0, 1.0) - clamp(0.5 + 0.5 * (t - e.y) / e.w, 0.0, 1.0);
}

@fragment fn fs(o: Out) -> @location(0) vec4f {
  // What lands here from this side of the axis and from the far one. Not held above nothing: where two ramps of different
  // widths cross, one ring is a little under and the next as much over.
  let r = length(o.off);
  let l = o.light * (between(r, o.edges) + between(-r, o.edges));
  // The dyed part first, the light second: how the plate has to read them back (wgsl/plate/bubbleLit.ts, landedTexel).
  return vec4f(l.y, l.x, 0.0, 0.0);
}
`;
