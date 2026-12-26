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
 * (a disc of radius R seen along a line spreads as a box of width R sqrt 3
 * does). The light is shared over the area the ramps really cover (landed()),
 * so the sum holds to the last digit also at a fold and on the axis, where
 * a ring has no width and its light no bound.
 *
 * What the lens takes in is its aperture (`na`): 0.25 is the projector's, the
 * one the drops and the still bubble are drawn with. A ray bent past it never
 * reaches the wall, and that is the real limit on how bright the rim can be,
 * so it is the quantity the dial opens past real (lib/bubbleGlow.ts).
 *
 * Shortcuts, all named: the ray bends at the bubble's middle plane, not at two
 * heights of it; the bend is along the radius, where a lobed outline's true
 * normal leans a little off it; two touching bubbles each throw a whole rim
 * (the flat wall between them bends light another way, and it is
 * the drawing in bubblesDrops.ts that knows the wall); one index
 * stands for the three colours; the lamp's disc is laid along the radius only,
 * which is exact where a ring is wide of the axis and close to it on the axis.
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
  /** The lamp's disc where it lands, radius in plate uv. */
  lampUv: f32,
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
  /*
    How far past THIS bubble the lens is focused, as a share of the throw.
    One focus shift for the whole plate made the smallest bubbles the
    darkest things on it: a ball is a diverging lens whose focal length is
    about its own size, so the 2 mm that softens a wide bubble's edge is
    several focal lengths for one 0.8 mm across. It spread that ball's light
    to a fifth and drew a near-black speck (0.31 of the liquid beside it,
    where in focus the same ball is 1.30, paler than the liquid, as a ball
    with thinner dye under it has to be). The owner, 2026-12-26: bubbles are
    distracting for their contrast with what is round them.

    So a ball is defocused in proportion: by the fourth power of its radius
    in half gaps, one where it first presses both glasses and so without a
    step from the pancakes, which keep the whole throw. The square was tried
    first and still left the two smallest at 0.47 and 0.50 of the liquid
    beside them; the fourth brings them to 0.65 and 0.78. The lamp's blur is the
    same distance times the lamp's angle and goes with it.

    A stated shortcut: a real projector has one focal plane, and its small
    bubbles do go dark when it is racked past them. Taken here because the
    dial is how a show opens, not a rack anybody made. The round radius
    (d.z), not the lobed edge, so that one bubble is at one focus. A
    product, not pow(), which is not a number at 0 on Metal.
  */
  let gaps = min(d.z / halfGap, 1.0);
  let focus = gaps * gaps * gaps * gaps;
  // Past the steepest wall whose light the lens takes there is nothing to draw: the rings are spent on the part that lands.
  // s where the bend meets the aperture, by halving (the bend grows with s all the way).
  var lo = 0.0; var hi = 1.0 / n;
  let widest = min(P.na * (1.0 + ${f(BUBBLE_BULB_FILL * PROJECTOR_NA)} / P.na), 0.998);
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
  var s: vec4f; var r: vec4f; var x: vec4f;
  for (var k = 0; k < 4; k++) {
    let at = clamp(i32(ring) + k - 1, 0, i32(P.rings));
    s[k] = lo * edgeStep(at - 1, i32(P.rings) - 1, bunch);
    r[k] = select(flatTop + lens * s[k], 0.0, at == 0);
    let b = bent(s[k], n).x;
    x[k] = r[k] + P.throwUv * focus * b / sqrt(max(1.0 - b * b, 1e-4));
  }
  if (r[2] <= r[1]) { return o; }
  // The window's own edge is a real corner in the wall: it gets no more than the texel and the lamp.
  let blur = sqrt(P.texel * P.texel + 3.0 * P.lampUv * P.lampUv * focus * focus);
  let wide = abs(x.yzw - x.xyz);
  let last = ring + 1u == P.rings;
  let w0 = max(blur, select(min(wide.x, wide.y), 0.0, ring <= 1u));
  let w1 = max(blur, select(min(wide.y, select(wide.z, wide.y, last)), 0.0, ring == 0u));
  // Smaller edge first; then the side of the axis most of the ring lands on is made the near one.
  var e = select(vec4f(x[2], x[1], 0.5 * w1, 0.5 * w0), vec4f(x[1], x[2], 0.5 * w0, 0.5 * w1), x[1] <= x[2]);
  let thin = max(0.25 * P.texel - (e.y - e.x), 0.0);
  e.x -= 0.5 * thin; e.y += 0.5 * thin;
  let mids = 0.5 * (s[1] + s[2]);
  let bm = bent(mids, n);
  let taken = pupilPass(vec3f(bm.x / P.na), vec3f(${f(BUBBLE_BULB_FILL * PROJECTOR_NA)} / P.na)).x;
  let light = (r[2] * r[2] - r[1] * r[1]) / (landed(e.y, e.w) - landed(e.x, e.z)) * bm.y * taken;
  // The wedge of dyed liquid the ray crossed: none under a pancake's window, all of the gap at its edge (bubbleLight, share).
  let ball = min(edge / halfGap, 1.0);
  o.light = vec2f(light, light * clamp(1.0 - ball * sqrt(1.0 - mids * mids), 0.0, 1.0));
  // The sides are judged on the bubble's round outline, so every corner of the ring turns together.
  let far = x[1] + x[2] + 2.0 * (d.z - edge) < 0.0;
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
