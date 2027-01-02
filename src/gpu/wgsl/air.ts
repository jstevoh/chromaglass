/**
 * Air as a field (H6 · A, docs/bubbles-plan.md).
 *
 * Today a bubble is forty uniforms and a metaball loop in the compositor, and
 * what it does with them is `mix(outColor, c, opac)` — it **shades over** the
 * dye. That is the visibly wrong thing: a bubble is a hole in the liquid, and
 * a hole does not tint what is behind it, it removes it.
 *
 * So air becomes a quantity the plate carries, in 0–1, like dye. This file is
 * the first half of that: getting the air into a field, and taking the dye
 * out of where it is.
 *
 * ── Why coverage and not accumulation ──
 *
 * The particle splat next door is additive, because two particles landing on
 * a cell really do lay down twice the colour. Air is not like that. Two
 * bubbles overlapping do not make a cell twice as empty — a cell is empty or
 * it is not, and `1` means no liquid at all. So the blend is `max` and the
 * field saturates the way the thing it describes does.
 *
 * ── The orientation trap ──
 *
 * A render pass writes clip space, and clip space is y-up while the textures
 * here are read y-down (`FLIP_Y` in `wgsl/plate.ts` exists for exactly this).
 * A field flipped in y still looks like a plausible field — bubbles in it,
 * the right size, the right count — and every check that only asks "is there
 * air" passes on it. The check that catches it is the one that asks *where*,
 * against a position it chose, and `npm run bubbles` asks that.
 */

import { CHORD_A, CHORD_B } from '../../lib/airChord';

/*
  What a texel of the field's fourth channel says (PLAN 38h-15): which bubble
  of the list it belongs to, so the plate draws each one from its own disc
  (wgsl/bubbleShape.ts) and not from these texels. A texel inside a rim holds
  AIR_LOOK_IN plus the bubble's index; one up to AIR_SKIRT texels past it,
  where the texel is liquid but for the sliver of rim that may cross it,
  AIR_LOOK_SKIRT plus the index, so a pixel just
  outside a bubble still finds the bubble it is outside of; the boiling's
  steam pockets, which no list lays, AIR_LOOK_BOIL plus a number of their
  own. The blend is max, so inside always outranks a neighbour's skirt and
  the steam outranks both. Whole numbers under 2048, which half floats hold
  exactly; the span is the field's capacity (AIR_CAPACITY, checked where the
  field is made).
*/
/** How many bubbles the field's index can name. */
export const AIR_LOOK_SPAN = 512;
export const AIR_LOOK_BOIL = 1600;

export const AIR_RIM_WGSL = /* wgsl */ `
const AIR_LOOK_SKIRT: i32 = 1;
const AIR_LOOK_IN: i32 = 1024;
const AIR_LOOK_SPAN: i32 = ${AIR_LOOK_SPAN};
const AIR_LOOK_BOIL: i32 = 1600;
/** How far past a rim the index reaches, in texels. */
const AIR_SKIRT: f32 = 3.0;
/** A steam pocket's film and radius, which its look once packed (sixteen steps each: film 8, size 6 of 0.004 to 0.16). */
const AIR_BOIL_FILM: f32 = 0.5333333;
const AIR_BOIL_R: f32 = 0.017494;

/**
 * Half the peak-to-trough spread in r² at fingering 1, matching the old
 * FINGER_REACH = 0.9 scale while conserving the round bubble's area (PLAN 15g-19).
 */
const FINGER_REACH: f32 = 0.9;

/*
  How far the rim reaches at an angle, as a fraction of the round radius.

  Fingers, not a flower: each a narrow lobe (a raised cosine taken to a high
  power), spaced unevenly (the angle warped by a slower wave), and each its
  own length (low-harmonic modulation orthogonal to k >= 3). Because the
  perturbation is zero-mean in r² (subtracting the exact mean 63/256 of
  cos^10), the troughs dip where the liquid fingers inward and the bubble
  keeps the round disc's area A = V / b at every fingering level (PLAN 15g-19).
*/
fn rimAt(theta: f32, rim: vec4f) -> f32 {
  let f = clamp(rim.x, 0.0, 1.0);
  if (f <= 0.001) { return 1.0; }
  let k = round(max(rim.y, 3.0));
  let ph = rim.z;
  let warped = theta + 0.3 * sin(theta + ph * 1.3) / k;
  // The fifth power multiplied out, not pow: at the foot of a trough the raised cosine is nothing, or a rounding under it,
  // and a power of that may be not-a-number on a GPU (38h-16bn), which here would be a whole ring's edge.
  let c = 0.5 + 0.5 * cos(k * warped + ph);
  let lobe = c * c * c * c * c;
  let len = 1.0 + 0.25 * sin(theta + ph * 2.3) + 0.20 * sin(2.0 * theta + ph * 1.7);
  return sqrt(max(0.05, 1.0 + f * 2.0 * FINGER_REACH * (lobe * len - 63.0 / 256.0)));
}

/*
  How far a stretched pocket's rim stands out in the direction u (a unit
  vector), in units of the radius of the round pocket it would settle to.

  shape is the pocket's stretch as the list packs it: a vector along its long
  axis, as long as the share by which that half-axis passes the round radius
  (Bubble.sx, sy in lib/bubbles.ts). So its half-axes are 1 + s and
  1 / (1 + s), and the area, which is the air it holds over the gap, is the
  round one's whatever s is.

  This was worked out on the CPU, handed to the plate, and read by no shader:
  two pockets that met were two discs in one frame and one round disc in the
  next, and the pocket that a flow draws out was drawn round (38h-16ax). It
  is a factor on the rim and not a change to the point for a reason. The
  field, the plate's lens and the walls between pockets all read a point as
  its offset over the rim at its own angle, so a rim that stands further out
  in one direction carries every one of them there, and none of the optics
  laws has to know that a pocket can be anything but round.

  A round pocket returns 1 exactly, not a number close to it, so a plate with
  no stretched pocket on it is the same to the byte as it was.
*/
fn stretchAt(u: vec2f, shape: vec2f) -> f32 {
  let s = length(shape);
  if (s < 1e-6) { return 1.0; }
  let c = dot(u, shape) / s;
  let c2 = min(c * c, 1.0);
  let l = (1.0 + s) * (1.0 + s);
  return 1.0 / sqrt(c2 / l + (1.0 - c2) * l);
}
`;

/** What the splat is told. Kept flat: four floats, one binding. */
export const AIR_SPLAT_WGSL = /* wgsl */ `
struct AirU {
  count: u32,
  /** Half the gap under the layer's cover, as a fraction of the plate: what a pocket's wall is as wide as. */
  rho: f32,
  /** The field's size in texels, for the skirt. */
  grid: f32,
  pad1: f32,
};
@group(0) @binding(0) var<uniform> A: AirU;
${AIR_RIM_WGSL}
/** x, y, radius, all as a fraction of the grid, and the share of its column the pocket fills (1: read it from the radius and the gap). */
@group(0) @binding(1) var<storage, read> discs: array<vec4f>;
/** Each disc's rim: how far it has broken into fingers (0 round), how many, and their phase. */
@group(0) @binding(2) var<storage, read> fingers: array<vec4f>;
/** Each disc's stretch (stretchAt, in AIR_RIM_WGSL above): x, y, 0, 0, y down as the list is. */
@group(0) @binding(3) var<storage, read> shapes: array<vec4f>;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  /**
    The share of its column the pocket fills. One value for the whole disc,
    so flat: airChord branches on it (2/3 or less a ball, over it a pancake),
    and a value interpolated between four equal corners is allowed to come
    back a last bit off.
  */
  @location(1) @interpolate(flat) amt: f32,
  @location(2) @interpolate(flat) rim: vec4f,
  /** Which bubble of the list this is (AIR_LOOK, in AIR_RIM_WGSL above). */
  @location(3) @interpolate(flat) index: f32,
  /** How much of a pancake's radius its meniscus takes (chordRim, lib/airChord.ts); 1 for a ball. */
  @location(4) @interpolate(flat) wall: f32,
  /** Its stretch, y up, as local is. */
  @location(5) @interpolate(flat) shape: vec2f,
  /** Its centre (y down, as the builtin position is) and its radius, in texels: every texel works out the same edge from these (38h-16x). */
  @location(6) @interpolate(flat) boxTex: vec4f,
};

/**
 * Radial antiderivative H(u) = int_0^u s * airChord(s, share, wall) ds (38h-16x).
 * For a ball: share/2 * (1 - (1 - u^2)^(3/2)). For a pancake with flat core
 * c0 = 1 - wall: u^2/2 inside c0, then c0*wall/2 * (m*sqrt(1-m^2) + asin(m))
 * + (wall^2/3) * (1 - (1-m^2)^(3/2)) across the half-round meniscus.
 * At u = 1, 2*pi*H(1) = pi*share, the pocket's exact volume per unit R^2.
 */
fn chordRadial(u: f32, share: f32, wall: f32) -> f32 {
  if (u <= 0.0) { return 0.0; }
  if (share <= ${2 / 3}) {
    let s = min(1.0, u);
    let om2 = max(0.0, 1.0 - s * s);
    return 0.5 * share * (1.0 - om2 * sqrt(om2));
  }
  let c0 = 1.0 - wall;
  if (u <= c0) { return 0.5 * u * u; }
  let m = min(1.0, (u - c0) / wall);
  let om2 = max(0.0, 1.0 - m * m);
  return 0.5 * c0 * c0
    + 0.5 * c0 * wall * (m * sqrt(om2) + asin(m))
    + (wall * wall / 3.0) * (1.0 - om2 * sqrt(om2));
}

/** Air, or liquid, under this share of a texel is the sum's rounding (two steps of the field's half floats below 1). */
const AIR_SLIVER: f32 = 0.001;

/**
 * Sixteen times the air's flux across one texel edge, by Green's theorem
 * (38h-16x). The edge is horizontal (y = c, x from a to b) or upright (x = c,
 * y from a to b), in radii from the pocket's centre, and always runs the same
 * way, so the two texels that share it work out the same number and it
 * cancels between them.
 *
 * The rim stands at E(theta) radii: the fingers' reach times the stretch's
 * (rimAt, stretchAt), 1 for a round pocket. A point's depth is read at its
 * offset over the rim at its own angle, airChord(r / E), and the radial
 * vector E^2 H(r / E) / r has exactly that as its divergence whatever E does
 * with the angle, because it has no part along the angle to differentiate.
 * So one integral, E^2 H(r / E) over the angle the edge covers, is a round
 * pocket's, a fingered one's and a stretched one's. A stretched pocket needs
 * its E here and not only at the quad: without it the field held a round hole
 * under an oval one (38h-16ax drew the oval first, and the two met here).
 *
 * It is summed along the edge and not over the angle. The angle turns by
 * c / r^2 for each step along the edge, and H starts as r^2, so along the
 * edge the integrand is smooth and nearly flat even where the edge passes
 * the centre and covers half a turn at once; over the angle it is a spike at
 * each end that sixteen even steps still missed. Four points of Gauss's rule
 * hold the volume of a pocket 0.3 of a texel in radius to 0.12%, of one a
 * texel and up to 0.01%, and of a fingered one of two texels to 0.03%, with
 * a quarter of the rim's readings and, for a round pocket, no angle at all.
 */
const FLUX_AT = vec4f(-0.8611363116, -0.3399810436, 0.3399810436, 0.8611363116);
const FLUX_WEIGHT = vec4f(0.3478548451, 0.6521451549, 0.6521451549, 0.3478548451);
fn edgeFlux(upright: bool, c: f32, a: f32, b: f32, share: f32, wall: f32, rim: vec4f, shape: vec2f) -> f32 {
  let isRound = rim.x <= 0.001 && dot(shape, shape) < 1e-12;
  let mid = 0.5 * (a + b);
  let half = 0.5 * (b - a);
  // H over r^2 at the very middle: half the depth there.
  let k0 = select(0.5, 0.75 * share, share <= ${2 / 3});
  var sum = 0.0;
  for (var k = 0; k < 4; k++) {
    let s = mid + half * FLUX_AT[k];
    let p = select(vec2f(s, c), vec2f(c, s), upright);
    let r2 = dot(p, p);
    // At the centre itself there is no angle to read and none is needed.
    if (r2 < 1e-10) { sum += FLUX_WEIGHT[k] * k0; continue; }
    let r = sqrt(r2);
    var e = 1.0;
    if (!isRound) { e = max(rimAt(atan2(p.y, p.x), rim) * stretchAt(p / r, shape), 1e-3); }
    sum += FLUX_WEIGHT[k] * e * e * chordRadial(r / e, share, wall) / r2;
  }
  return 16.0 * select(-c, c, upright) * half * sum;
}

/** The share of its column a pocket of plan radius r fills in a gap of half-height rho: voidShare, lib/bubbles.ts. */
fn pocketShare(r: f32, rho: f32) -> f32 {
  if (r <= rho) { return ${2 / 3} * r / rho; }
  let x = rho / r;
  return 1.0 - ${CHORD_B} * x + ${CHORD_A} * x * x;
}

@vertex
fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VOut {
  let d = discs[i];
  /*
    A pocket packed as the whole column says nothing of its shape, and no
    pocket is one: voidShare reaches 1 only as r/rho goes to infinity. Its
    shape is read from what it does say, its radius, and the layer's own gap,
    so a list that gives a place and a size and no more (the labs' rigs do)
    lays the pocket surface tension would make of it there.

    Until 38h-16ae such a pocket was laid as a flat hole with a soft rim, a
    quarter of its radius wide: 0.77 of its disc, against the 0.90 a real
    one of 4 half-gaps fills and the 0.97 of one of 13. The dyed liquid left
    standing under that rim darkened the plate just inside the dark band,
    which is what made npm run bubblelook's band look pale beside it.
  */
  let share = select(d.w, pocketShare(d.z, max(A.rho, 1e-6)), d.w >= 1.0);
  // A quad as a triangle strip: (-1,-1) (1,-1) (-1,1) (1,1).
  let corner = vec2f(f32(v & 1u) * 2.0 - 1.0, f32((v >> 1u) & 1u) * 2.0 - 1.0);
  // The field is read y-down and written here in clip space, which is y-up.
  // Flipping the centre rather than the corner keeps the disc round.
  let centre = vec2f(d.x * 2.0 - 1.0, 1.0 - d.y * 2.0);
  let f = fingers[i];
  let sh = shapes[i].xy;
  // The quad reaches as far as the longest finger can on the long axis, and the skirt past it.
  let reach = sqrt(1.0 + clamp(f.x, 0.0, 1.0) * 2.0 * FINGER_REACH * 1.25) * (1.0 + length(sh)) + AIR_SKIRT / (max(A.grid, 1.0) * max(d.z, 1e-6));
  var o: VOut;
  o.pos = vec4f(centre + corner * (d.z * 2.0 * reach), 0.0, 1.0);
  o.local = corner * reach;
  o.amt = share;
  o.rim = f;
  o.shape = vec2f(sh.x, -sh.y);
  /*
    Its number in the list, and nothing else: its size, film and the number
    its clarity is drawn from were packed here in sixteen, sixteen and eight
    steps, and the plate now reads them from the list itself (38h-15).
  */
  o.index = f32(i);
  let root = sqrt(max(0.0, ${CHORD_B * CHORD_B} - ${4 * CHORD_A} * (1.0 - clamp(share, ${2 / 3}, 1.0))));
  o.wall = clamp((${CHORD_B} - root) / ${2 * CHORD_A}, 1e-3, 1.0);
  o.boxTex = vec4f(d.x * A.grid, d.y * A.grid, d.z * A.grid, 0.0);
  return o;
}

@fragment
fn fs(in: VOut) -> @location(0) vec4f {
  // Exact texel size in units of this bubble's radius, and exact shared texel edges from builtin position.
  let cTex = in.boxTex.xy;
  let rTex = max(in.boxTex.z, 1e-6);
  let px = 1.0 / rTex;
  let r = length(in.local);
  let edge = rimAt(atan2(in.local.y, in.local.x), in.rim) * stretchAt(in.local / max(r, 1e-6), in.shape);
  // Past the skirt, nothing.
  if (r > edge + AIR_SKIRT * px) { discard; }
  /*
    How much of the column is air here: the pocket's own chord (38h-16g),
    integrated over the texel square by Green's theorem along its four
    canonical edges (38h-16x).

    The 4x4 midpoint average (38h-16v) kept the mean over sub-texel offsets
    near the solid's volume, but any single pocket a texel or two in radius
    still varied by several percent depending on whether it landed on or
    between texel centres (5.5% at 1 texel, 1.7% at 2 texels). Converting the
    area integral to a boundary integral of H(u) = int_0^u s*airChord(s) ds
    makes adjacent texels share bit-identical edges of opposite sign (from
    in.pos.xy +- 0.5 against cTex), so interior edges cancel and the sum over
    the field equals 2*pi*H(1) = pi*share*R^2 wherever the pocket lands, for
    balls, pancakes, fingered and stretched rims alike, with only float16
    rounding left.
  */
  let x0 = (in.pos.x - 0.5 - cTex.x) * px;
  let x1 = (in.pos.x + 0.5 - cTex.x) * px;
  let y0 = (cTex.y - (in.pos.y + 0.5)) * px;
  let y1 = (cTex.y - (in.pos.y - 0.5)) * px;
  /*
    Most texels of a big pocket need no sum. The rim's lowest trough and its
    longest reach bound it at every angle (rimAt's own limits, times the
    stretch's short and long half-axes), so a texel wholly inside the flat
    middle of the lowest trough is all air, and one wholly past the longest
    reach has none. Both are what the sum comes to there, so the volume does
    not move; only the ring of texels between pays for it.
  */
  let fing = clamp(in.rim.x, 0.0, 1.0) * 2.0 * FINGER_REACH;
  let long = 1.0 + length(in.shape);
  let low = sqrt(max(0.05, 1.0 - fing * 63.0 / 256.0)) / long;
  let far = sqrt(1.0 + fing * 1.25) * long;
  let halfDiag = 0.70711 * px;
  var a = 0.0;
  if (in.amt > 0.0) {
    // Sixteen times the mean depth, either way, so that every texel's air goes through the one line below.
    if (in.amt > ${2 / 3} && r + halfDiag <= low * (1.0 - in.wall)) {
      a = 16.0;
    } else if (r - halfDiag < far) {
      // Counter-clockwise round the texel, over its own area (px squared).
      a = (edgeFlux(false, y0, x0, x1, in.amt, in.wall, in.rim, in.shape)
        + edgeFlux(true, x1, y0, y1, in.amt, in.wall, in.rim, in.shape)
        - edgeFlux(false, y1, x0, x1, in.amt, in.wall, in.rim, in.shape)
        - edgeFlux(true, x0, y0, y1, in.amt, in.wall, in.rim, in.shape)) * rTex * rTex;
    }
    a /= 16.0;
    a = clamp(a, 0.0, 1.0);
    /*
      The four edges are far larger than what is left when they cancel, so a
      texel with no rim in it comes back a few parts in ten thousand off 0 or
      1. The liquid's carry takes any air at all for a film to be solved
      (liquidAt, wgsl/fluid/airCarry.ts), so that much is said to be none.
    */
    if (a < AIR_SLIVER) { a = 0.0; }
    if (a > 1.0 - AIR_SLIVER) { a = 1.0; }
  }
  /*
    Where in the bubble this is, across and down in units of its radius, in
    0-1 and weighted by the coverage: the plate divides the coverage back
    out, so filtering between texels gives the true position (it is linear
    across a bubble) even at the rim. The slope of a height field was tried
    first and on a small bubble came out in visible wedges, a slope measured
    on a coarse grid being a step function. The height follows from this.
    The field is read y-down, and the quad's local position is clip space's y-up.
  */
  let q = clamp(in.local / max(edge, 1e-3), vec2f(-1.0), vec2f(1.0));
  // Past the rim, the skirt: which bubble is next door, and the sliver of it in this texel.
  let look = select(AIR_LOOK_IN, AIR_LOOK_SKIRT, r > edge);
  return vec4f(a, a * (0.5 + 0.5 * q.x), a * (0.5 - 0.5 * q.y), f32(look) + in.index);
}
`;

/**
 * Full-screen pass that merges the plate's boiling vapour fraction field
 * (`boilAlpha`, rg32float, PLAN §36e-2) into the `rgba16float` air field (`H6`),
 * reconstructing each steam pocket's outward radial coordinate `q` from the
 * coverage gradient so `plate.ts` shades boiling steam pockets with the same
 * refractive meniscus and wetting-film optics as blown bubbles.
 */
export const AIR_BOIL_WGSL = /* wgsl */ `
${AIR_RIM_WGSL}
@group(0) @binding(0) var boilAlpha: texture_2d<f32>;

struct BoilVOut {
  @builtin(position) pos: vec4f,
};

@vertex
fn vs(@builtin(vertex_index) v: u32) -> BoilVOut {
  let x = f32((v << 1u) & 2u) * 2.0 - 1.0;
  let y = f32(v & 2u) * 2.0 - 1.0;
  var o: BoilVOut;
  o.pos = vec4f(x, y, 0.0, 1.0);
  return o;
}

fn alphaAt(p: vec2i, n: i32) -> f32 {
  let c = clamp(p, vec2i(0), vec2i(n - 1));
  return clamp(textureLoad(boilAlpha, c, 0).r, 0.0, 1.0);
}

@fragment
fn fs(in: BoilVOut) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(boilAlpha));
  let p = clamp(vec2i(in.pos.xy), vec2i(0), dims - vec2i(1));
  let a = alphaAt(p, dims.x);
  if (a <= 1e-4) { discard; }
  let gx = 0.5 * (alphaAt(p + vec2i(1, 0), dims.x) - alphaAt(p - vec2i(1, 0), dims.x));
  let gy = 0.5 * (alphaAt(p + vec2i(0, 1), dims.x) - alphaAt(p - vec2i(0, 1), dims.x));
  let gl = sqrt(gx * gx + gy * gy);
  let outward = select(vec2f(0.0), vec2f(-gx, -gy) / gl, gl > 1e-5);
  let r = clamp(1.0 - a, 0.0, 1.0);
  let q = clamp(outward * r, vec2f(-1.0), vec2f(1.0));
  let idQ = floor(fract(sin(f32(p.x / 4) * 12.9898 + f32(p.y / 4) * 78.233) * 43758.5453) * 7.99);
  let look = f32(AIR_LOOK_BOIL) + idQ;
  return vec4f(a, a * (0.5 + 0.5 * q.x), a * (0.5 + 0.5 * q.y), look);
}
`;

