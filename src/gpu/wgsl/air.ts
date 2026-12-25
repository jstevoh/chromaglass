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
  let lobe = pow(0.5 + 0.5 * cos(k * warped + ph), 5.0);
  let len = 1.0 + 0.25 * sin(theta + ph * 2.3) + 0.20 * sin(2.0 * theta + ph * 1.7);
  return sqrt(max(0.05, 1.0 + f * 2.0 * FINGER_REACH * (lobe * len - 63.0 / 256.0)));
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
  /** Bubble centre (y-down, matching builtin position) and radius in texels, for exact shared-edge bounds (38h-16x). */
  @location(5) @interpolate(flat) boxTex: vec4f,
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

/**
 * Green's-theorem flux sample at parameter t in (0, 1) along one canonical
 * axis-aligned texel edge (horizontal: y = c, x in [a, b]; vertical: x = c,
 * y in [a, b], both oriented positively so adjacent texels evaluate the exact
 * same segment and cancel to machine precision). Works for fingered rims too:
 * div((E(theta)^2 * H(r / E(theta)) / r) r_hat) = airChord(r / E(theta)).
 */
fn edgeFluxAt(isVert: bool, c: f32, a: f32, b: f32, t: f32, share: f32, wall: f32, rim: vec4f, px: f32) -> f32 {
  let d = abs(c);
  if (d <= 1e-7 * px) { return 0.0; }
  let span = b - a;
  let cross = select(-c * span, c * span, isVert);
  let dot = a * b + c * c;
  let dth = atan2(cross, dot);
  let ra = length(vec2f(a, c));
  let rb = length(vec2f(b, c));
  let rMax = max(ra, rb);
  let rMin = select(min(ra, rb), d, a <= 0.0 && b >= 0.0);
  let isRound = clamp(rim.x, 0.0, 1.0) <= 0.001;
  if (isRound && share > ${2 / 3} && rMax <= 1.0 - wall) { return 0.5 * cross; }
  if (isRound && rMin >= 1.0) { return chordRadial(1.0, share, wall) * dth; }
  let ta = select(atan2(c, a), atan2(a, c), isVert);
  let th = ta + dth * t;
  let proj = select(abs(sin(th)), abs(cos(th)), isVert);
  let r = min(rMax, d / max(1e-7, proj));
  if (isRound) {
    if (rMax <= 1.0) {
      let k0 = select(0.5, 0.75 * share, share <= ${2 / 3});
      return k0 * cross + (chordRadial(r, share, wall) - k0 * r * r) * dth;
    }
    return chordRadial(r, share, wall) * dth;
  }
  let e = max(rimAt(th, rim), 1e-3);
  return e * e * chordRadial(r / e, share, wall) * dth;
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
  // The quad reaches as far as the longest finger can, and the skirt past it.
  let reach = sqrt(1.0 + clamp(f.x, 0.0, 1.0) * 2.0 * FINGER_REACH * 1.25) + AIR_SKIRT / (max(A.grid, 1.0) * max(d.z, 1e-6));
  var o: VOut;
  o.pos = vec4f(centre + corner * (d.z * 2.0 * reach), 0.0, 1.0);
  o.local = corner * reach;
  o.amt = share;
  o.rim = f;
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
  let edge = rimAt(atan2(in.local.y, in.local.x), in.rim);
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
    the field equals 2*pi*H(1) = pi*share*R^2 wherever the pocket lands — for
    balls, pancakes and fingered rims alike, with only float16 rounding left.
  */
  let tx0 = (in.pos.x - 0.5 - cTex.x) * px;
  let tx1 = (in.pos.x + 0.5 - cTex.x) * px;
  let ty0 = (cTex.y - (in.pos.y + 0.5)) * px;
  let ty1 = (cTex.y - (in.pos.y - 0.5)) * px;
  let invArea = rTex * rTex;
  var a = 0.0;
  if (in.amt > 0.0) {
    for (var k = 0; k < 16; k++) {
      let t = (f32(k) + 0.5) / 16.0;
      let flux = edgeFluxAt(false, ty0, tx0, tx1, t, in.amt, in.wall, in.rim, px)
        + edgeFluxAt(true, tx1, ty0, ty1, t, in.amt, in.wall, in.rim, px)
        - edgeFluxAt(false, ty1, tx0, tx1, t, in.amt, in.wall, in.rim, px)
        - edgeFluxAt(true, tx0, ty0, ty1, t, in.amt, in.wall, in.rim, px);
      a += flux * invArea;
    }
    a /= 16.0;
    a = clamp(a, 0.0, 1.0);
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

