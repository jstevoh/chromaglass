/**
 * Shared WGSL includes for both the derive pass and the display composite
 * (PLAN 50e, moved verbatim from `../plate.ts`): uniform and sampler bindings,
 * Catmull-Rom sampling and Beer-Lambert / milk ground helpers, the 5x5 gooey
 * decode, and the full-screen quad vertex stage with `FLIP_Y`.
 */

import { PLATE_STRUCT } from '../plateFields';
import { PH_WGSL } from '../../../lib/phIndicator';
import { PROJECTOR_WGSL } from '../projectors';
import { LIGHT_WGSL } from '../plateLight';
import { SLOPE_WGSL } from '../plateSlope';
import { DISH_GAP_METRES } from '../../../lib/turntable';
import { LEAN_FLOOR } from '../../../lib/coverLean';

/** Bindings every plate shader shares. */
export const HEAD = /* wgsl */ `
${PLATE_STRUCT}
@group(0) @binding(0) var<uniform> U: Plate;
@group(0) @binding(1) var samp: sampler;

const PI = 3.14159265359;
const DENSITY_SCALE = 8.0;

fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }
fn modf2(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
`;

/**
 * Catmull-Rom, which passes through its samples.
 *
 * The B-spline it replaced was reachable through `U.bspline` for as long as
 * there was something to compare against; the difference between them is
 * most of why the plate used to look soft, and `npm run plate` measures the
 * weights themselves rather than the two side by side.
 */
export const SAMPLING = /* wgsl */ `
fn bicubicSigned(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  let texSize = vec2f(U.gridSize);
  let samplePos = uv * texSize;
  let texPos1 = floor(samplePos - 0.5) + 0.5;
  let f = samplePos - texPos1;

  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2;
  let off12 = w2 / w12;

  let p0 = (texPos1 - 1.0) / texSize;
  let p3 = (texPos1 + 2.0) / texSize;
  let p12 = (texPos1 + off12) / texSize;

  let acc = tex2(t, vec2f(p12.x, p0.y)) * (w12.x * w0.y)
          + tex2(t, vec2f(p0.x, p12.y)) * (w0.x * w12.y)
          + tex2(t, vec2f(p12.x, p12.y)) * (w12.x * w12.y)
          + tex2(t, vec2f(p3.x, p12.y)) * (w3.x * w12.y)
          + tex2(t, vec2f(p12.x, p3.y)) * (w12.x * w3.y);
  let wsum = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return acc / wsum;
}

fn textureBicubic(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  return max(bicubicSigned(t, uv), vec4f(0.0));
}

fn decodeDensity(a: f32) -> f32 { return a * a * DENSITY_SCALE; }

/*
  How much deeper than nominal the liquid is here: the gap between the two
  glasses over its resting 0.03 (18l-8a: drawn on every look; Layer Depth
  may ramp past 1 to exaggerate depth contrast, never switches the law off).
  Beer and Lambert say what light gets through goes as exp(−absorbance × path),
  and the path is the gap: a press pales the colour under the palm, a deep pool
  saturates. Set per layer by the display pass (the front plate's gap is the
  only one it has), 1 everywhere else.
*/
var<private> gapScale: f32 = 1.0;

/*
  The pool under a tipped top glass, as a share of its level depth, at a
  plate's own uv (Rock Depth, lib/coverLean.ts): a straight slope through 1 at
  the middle. The floor is the film both glasses keep where they touch.
*/
fn leanDepth(lean: vec2f, fuv: vec2f) -> f32 { return max(1.0 + dot(lean, fuv * 2.0 - 1.0), ${LEAN_FLOOR}); }

/*
  The lamp through the dye (PLAN 18b): what fraction of the lamp, colour by
  colour, gets through the dye the last decode read. Left by every decode
  for the caller to pick up straight after, as gapScale is handed in, so the
  dozen places that decode do not each grow a second return.

  The solver keeps the dye the physical way, as absorbance per channel, and
  the dyes already mix subtractively there. What the picture did with that
  was paint: the dye's tint laid over a black ground at an opacity made from
  the total, with a darkness fudge (x1.7 for dark dyes) and a cap at 0.95, so
  clear water was black and the dye was light. On a projector the dye is a
  filter: the lamp comes up through the gap and Beer and Lambert say what is
  left of it is exp(-absorbance x amount), wavelength by wavelength. Clear
  water passes the whole lamp, a thin wash tints it, a deep pool saturates
  and then goes dark. Nothing is capped and nothing is fudged; the amount is
  the one the opacity is made from without the fudge, so the same pool is
  the same depth of dye on either ground.
*/
var<private> dyeThrough: vec3f = vec3f(1.0);
/*
  Raised by the bubbles round their own samples of the liquid (bubblesDrops.ts),
  so a decode fills dyeThrough whatever the ground. On the dye-as-light ground
  (Lamp Ground 0, no glow) the decode leaves it at 1 because nothing on that
  ground looks through the dye; a bubble there does. Its ring is lit by the
  light the dye beside it traps and scatters (layerLight), and its film of
  liquid is a filter, and both read clear water where the dye should have
  been: the ring's trapped light on that ground added 0 of 255, with the dye
  beside it at 184 (38h-16r). A flag and not the gate opened for good, because the
  plate's own decodes would then pay an exp per layer for a number that
  ground never reads.
*/
var<private> wantThrough: bool = false;

fn lampThrough(unit: vec3f, amount: f32) -> vec3f {
  // unit is exp(-a) for one unit of the dye, so unit^amount is exp(-a·amount).
  let rgb = pow(max(unit, vec3f(1e-4)), vec3f(max(amount, 0.0)));
  if (U.spectral > 0.001) { return mix(rgb, spectralThrough(unit, max(amount, 0.0)), U.spectral); }
  return rgb;
}

${LIGHT_WGSL}
fn lightThrough(unit: vec3f, thickness: f32) -> vec3f {
  var base = unit;
  if (U.spectral > 0.001) { base = mix(unit, spectralThrough(unit, gapScale), U.spectral); }
  if (U.transmission <= 0.001) { return base; }
  // The 4.0 ceiling was dropped once 18l-2 lifted the packed dye's cap at 8,
  // so deep cores keep darkening with absorbance instead of stalling at 4.
  // The 0.35 floor stays on the black ground: below it unit^th approaches
  // white faster than opacity reaches zero, painting a milky halo on black
  // (18l-3b; on the lamp ground, lampThrough is unclamped).
  let th = max(thickness * gapScale, 0.35);
  var t = pow(max(unit, vec3f(1e-4)), vec3f(th));
  if (U.spectral > 0.001) { t = mix(t, spectralThrough(unit, th), U.spectral); }
  return mix(base, t, U.transmission);
}

fn sampleLayer(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureBicubic(t, uv); }

/*
  The lamp ground at this pixel (PLAN 18b): the lamp at full, through what
  the mixer has under the glass (the LED ring, the gel, the lumia), set by
  the display pass beside bgColor, which stays the black ground the dye was
  always painted on. Two grounds, not one at Lamp Ground's brightness: a
  fader halfway is then half of each picture, where one grey ground under
  both drew the paint lifted by grey and the lamp's half at a quarter (the
  pre-push review).
*/
var<private> lampBg: vec3f = vec3f(1.0);
var<private> milkScatter: f32 = 0.0;
var<private> milkGap: f32 = 1.0;
${PROJECTOR_WGSL}

/**
 * Milky liquids scatter light (Mie / Kubelka-Munk, PLAN 18j, 38i).
 *
 * One wavelength-dependent scattering spectrum for both reflectance and
 * extinction (PLAN 38i): casein micelles (~50-300 nm, Rayleigh-Gans) tilt
 * blue higher than red while large fat globules (1-10 um, Mie) scatter flat,
 * giving MILK_KAPPA = (0.85, 0.95, 1.20). Using the same spectrum on both
 * sides produces a faintly cool diffuse backscatter on black ground and a
 * warm amber shadow in transmitted projector light, instead of treating one
 * liquid as flat Mie in reflection and Rayleigh-Gans in extinction.
 *
 * 1. Black Ground (diffuse backscatter):
 *    In two-flux Kubelka-Munk theory, a non-absorbing scattering layer has
 *    optical scattering depth Sd and diffuse reflectance R_KM = Sd / (1 + Sd),
 *    conserving energy (R + T = 1.0) per channel. The 6.0 mm rest factor
 *    remains until PLAN 38r-17 moves it to DISH_GAP_METRES (2.0 mm) together
 *    with ouzo's translucency bar (scripts/ouzo.mjs line 12).
 */
const MILK_KAPPA: vec3f = vec3f(0.85, 0.95, 1.20);
const MILK_GAP_MM: f32 = ${(DISH_GAP_METRES * 1000).toFixed(6)};

fn milkDiffuseReflectance(sc: f32, gap: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(0.0); }
  let sd = MILK_KAPPA * (sc * (6.0 * gap));
  return sd / (vec3f(1.0) + sd);
}

/**
 * Direct (unscattered) projector beam surviving a scattering slab of local
 * thickness gap * DISH_GAP_METRES with reduced scattering coefficient sc
 * (1/mm). Shared by milkTransmission and layer0's glowFilter so both
 * attenuate the straight beam with the same law (PLAN 38i).
 */
fn milkDirect(sc: f32, gap: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(1.0); }
  let tau = MILK_KAPPA * (max(0.0, sc) * MILK_GAP_MM * max(0.0, gap));
  return exp(-tau);
}

/*
  A decoded dye f over the ground bg, on the ground the look asks for
  (Lamp Ground, PLAN 18b): at 0 the tint painted over bg at its opacity, as
  the plate always drew; at 1 the lamp filtered through the dye, which is
  what a lamp under a dish does; between, the one fading into the other.
  through is the dyeThrough the decode of f left.

  Milky liquids scatter light (PLAN 18j): on the black ground, diffuse
  backscattering provides an opaque white body (Kubelka–Munk) for dye to sit on;
  on the lamp ground, forward extinction and halo attenuate the transmission.
*/
fn onGround(bg: vec3f, f: vec4f, through: vec3f) -> vec3f { return onMilkyGround(bg, f, through, milkScatter, milkGap); }

/*
  The same with the milk handed over instead of read from milkScatter and milkGap. The front plate asks here (layer0.ts), so
  only the bubbles set those two, after the two passes' cut: set on both sides they were carried across it, a float each, though
  a bubble always writes its own milk over what crossed (npm run halves).
*/
fn onMilkyGround(bg: vec3f, f: vec4f, through: vec3f, sc: f32, gap: f32) -> vec3f {
  var painted = mix(bg, f.rgb, f.a);
  if (sc > 0.001) {
    let rKM = milkDiffuseReflectance(sc, gap);
    let effBg = mix(bg, vec3f(1.0), rKM);
    painted = mix(effBg, f.rgb, f.a);
  }
  if (U.lampGround > 0.001) { return onWall(mixLight(painted, lampBg * through, U.lampGround)); }
  return painted;
}

/* The bare ground, where no plate is: the black one, the lamp, or between. */
fn groundOf(bg: vec3f) -> vec3f {
  if (U.lampGround > 0.001) { return onWall(mixLight(bg, lampBg, U.lampGround)); }
  return bg;
}

/*
  The look's saturation grade, which keeps the hue (PLAN 18l).

  It was mix(luma, c, s) and then a clamp of each channel to 0..1. Most
  looks grade at 1.45, and the dye's colours already sit near the edge of
  what the screen can show, so the push carried most of them past it, and
  the clamp then cut each channel on its own: a soft orange and a deeper
  one both landed on the same clipped orange, an amber leaning to yellow
  turned yellow, and every in-between hue a mixture had made was pressed
  flat onto the gamut's edge. Measured in the lab with the grade at 1
  against 1.45, the plate showed a fifth to two fifths more distinct
  colours (Classic 62 to 75, Velvet Underground 57 to 79).

  So the push is along the line from grey to the colour, and as that line
  reaches the edge of the gamut it eases in short of it (a smooth minimum
  of the asked push and the most that fits, with no channel cut on its
  own), so the hue and the brightness stay and two colours that were
  different stay different. Where the push fits with room to spare it is
  the push asked for, to a fraction of a percent (at twice the room it is
  0.3% short). A gradient crossing the edge stays a gradient (an early
  return to the old push there made a step of 48 bytes in the blue between
  a red of 0.999 and one of 1.0, the pre-push review).

  What the push about grey could not give, a second push gives about the
  colour's brightest channel: that channel stays where it is and the
  others spread away from it, as far as the old clamped push spread them
  and no further, easing in before the dimmest reaches 0. Both pushes move
  every channel by the same scale about the same point, so neither turns
  the hue. (Spread by the whole of the push asked, a near-white paper with
  a faint tint went pink: in npm run benday the white of a wash's paper
  fell from over 60% of it to 20%.) Without it a colour already touching the edge
  (a warm glint at full red, a bright yellow) got no push at all, where
  the old clamp had deepened it, and on Magnet Garden the glints at the
  feet of the ferrofluid's domes stayed bright enough to rival the white
  point on their tops: in npm run spikes 4.0 places half a pitch off the
  tops lit against 16 tops, where the old clamp read 0.5. With the second
  push it reads 0.5 again (the hue still kept).
*/
fn saturate3(c: vec3f, s: f32, top: f32) -> vec3f {
  // The old push, clamped: what the grade gave before, and still gives at 1 or under.
  let lu = dot(c, vec3f(0.299, 0.587, 0.114));
  let asked = clamp(vec3f(lu) + (c - vec3f(lu)) * s, vec3f(0.0), vec3f(top));
  if (s <= 1.0) { return asked; }
  let l = clamp(lu, 0.0, top);
  let d = c - vec3f(l);
  // The largest push that keeps every channel inside 0..top.
  var room = 1e6;
  for (var i = 0; i < 3; i++) {
    if (d[i] > 1e-5) { room = min(room, (top - l) / d[i]); }
    if (d[i] < -1e-5) { room = min(room, l / -d[i]); }
  }
  // A smooth minimum of the push asked and the room, never under no push.
  let k = max(1.0, s / pow(1.0 + pow(s / room, 6.0), 1.0 / 6.0));
  // On the screen's range: a highlight lifted past top is white there already.
  let g = clamp(vec3f(l) + d * k, vec3f(0.0), vec3f(top));
  // The rest of the push, about the brightest channel, as far as the dimmest
  // allows: to the spread the old clamped push gave (asked), no further.
  let hi = max(g.r, max(g.g, g.b));
  let spread = hi - min(g.r, min(g.g, g.b));
  if (spread < 1e-5 || hi <= 1e-5) { return g; }
  let want = max(asked.r, max(asked.g, asked.b)) - min(asked.r, min(asked.g, asked.b));
  let rest = max(1.0, want / spread);
  let room2 = hi / spread;
  let k2 = max(1.0, rest / pow(1.0 + pow(rest / room2, 6.0), 1.0 / 6.0));
  return clamp(vec3f(hi) + (g - vec3f(hi)) * k2, vec3f(0.0), vec3f(top));
}

/*
  The rims, lines, cells, gloss and the closeup's detail are drawn on the
  dye's tint (the meniscus darkens it). On a
  lamp ground the tint is not what is drawn, so what they did is carried
  over as the ratio of the tint's brightness after them to before, where
  there is dye to carry it. A shortcut, named in PLAN 18b: 18e makes these
  edges from refraction (the light the lens's aperture loses), which on the
  lamp ground are dark lines and on the black ground the same light missing.
*/
fn reliefOf(tintNow: vec3f, tintDecoded: vec3f, aDecoded: f32) -> f32 {
  let w = vec3f(0.299, 0.587, 0.114);
  let r = clamp((dot(tintNow, w) + 0.02) / (dot(tintDecoded, w) + 0.02), 0.0, 2.0);
  return mix(1.0, r, smoothstep(0.02, 0.2, aDecoded));
}

/*
  A colour the chemistry makes (the pH indicator, the BZ wave, Liesegang's
  bands), drawn at weight w. Painted, it is laid over what is there; on a lamp
  ground it is one more absorber in the gap, the colour as a filter at the
  same weight, so a BZ front is a pale blue wave through the orange with the
  dye still showing under it.
*/${PH_WGSL}
fn chemOnGround(c: vec3f, painted: vec3f, tint: vec3f, w: f32) -> vec3f {
  if (U.lampGround > 0.001) { return mixLight(painted, c * pow(max(tint, vec3f(1e-3)), vec3f(w)), U.lampGround); }
  return painted;
}
`;

/** The blur the gooey edge is made of, and the decode every plate goes through. */
export const DECODE = /* wgsl */ `
// Standard deviation of the 5x5 truncated Gaussian W5 (in units of blurFluid),
// matching the 3x3 narrow branch's variance (2 * 0.19138 * 1.554^2 = 0.9243).
const BLUR_W5_SIGMA: f32 = 0.9614115;
// Maximum bilinear-paired taps per axis in the texel-dense branch (2 * 11 = 22
// consecutive texels, covering up to sigma = 3.82 / bTex = 3.97 at 121 taps max).
const BLUR_MAX_PAIRS: i32 = 11;
// The wide branch's Gaussian is cut hard at BLUR_CUT of its own sigma (PLAN
// 31s-3e). A cut keeps 0.9112564 of the variance at 2.5, so the Gaussian is
// drawn BLUR_WIDEN wider (1 / sqrt(0.9112564)) and the blur has the sigma asked
// for. BLUR_CUT_PHI and BLUR_CUT_CDF are the unit normal's density at 2.5 and
// its tail below -2.5, which every texel's weight needs at the cut.
const BLUR_CUT: f32 = 2.5;
const BLUR_WIDEN: f32 = 1.0475619;
const BLUR_CUT_PHI: f32 = 0.0175283;
const BLUR_CUT_CDF: f32 = 0.0062097;

/*
  The unit normal's cumulative distribution, from Abramowitz and Stegun's
  erf 7.1.26 (absolute error under 1.5e-7, so a weight is good to about a
  millionth of the whole kernel, far under one 8-bit step of the picture).
*/
fn blurCdf(z: f32) -> f32 {
  let a = abs(z) * 0.70710678;
  let t = 1.0 / (1.0 + 0.3275911 * a);
  let poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  let e = 1.0 - poly * exp(-a * a);
  return 0.5 + 0.5 * select(e, -e, z < 0.0);
}

/*
  J(x), the second integral of the cut Gaussian g (sigma s, cut at +-L =
  BLUR_CUT * s): J(x) = integral from -inf to x of (x - y) g(y) dy, so J'' = g.
  A texel at distance d from the sample then weighs J(d + 1) - 2 J(d) + J(d - 1),
  which is the bilinear tent convolved with g, read at d (PLAN 31s-3e). Written
  out: x (Phi(B/s) - Phi(-L/s)) + s (phi(B/s) - phi(L/s)) with B = min(x, L),
  and 0 left of the cut; L/s is BLUR_CUT, so the cut's two terms are constants.
*/
fn blurRamp(x: f32, s: f32) -> f32 {
  let L = BLUR_CUT * s;
  if (x <= -L) { return 0.0; }
  let z = min(x, L) / s;
  return x * (blurCdf(z) - BLUR_CUT_CDF) + s * (0.39894228 * exp(-0.5 * z * z) - BLUR_CUT_PHI);
}

fn blurAlpha(t: texture_2d<f32>, fuv: vec2f, blurFluid: f32) -> f32 {
  let bTex = blurFluid * U.gridSize;
  if (U.derivedOn > 0.5 && bTex < 0.5) {
    let d = blurFluid * 1.554;
    let k = vec3f(0.19138, 0.61724, 0.19138);
    var acc = 0.0;
    for (var j = 0; j < 3; j++) {
      for (var i = 0; i < 3; i++) {
        acc += k[i] * k[j] * tex2(t, fuv + vec2f(f32(i - 1), f32(j - 1)) * d).a;
      }
    }
    return acc;
  }
  /*
    Wide branch (PLAN 31s-3b): the old 5x5 stencil stepped by blurFluid, which
    exceeds 1 texel whenever bTex > 1.0 (e.g. 1.08 in filmrings' wide shot,
    1.26 at 640 px defaults, 2.67 at 1920 px max). Any drop or rim narrower
    than the stride slipped between taps and spawned a 5x5 ghost lattice, while
    plain bilinear taps centred on fuv stacked every slope jump on the texel
    centres (knot ratios 4 to >999 in the filmrings fold). So the blur reads
    every texel in its footprint once, two at a time through one bilinear tap
    each (the pair's weights w0, w1 set where between them the tap lands).

    What each texel weighs (PLAN 31s-3e). 31s-3b gave it the Gaussian's height
    at the texel, exp(-d^2 / 2 sigma^2). That is the right weight when sigma is
    several texels, and wrong under about 0.7 of one: a Gaussian sampled at
    whole texels is not the same shape as the sample point moves between them,
    so a smooth ramp blurred that way comes back moved toward the nearest texel
    centre, up to 0.058 texel at sigma 0.43, 0.023 at 0.5 and 0.004 at 0.6.
    The back plate's lights read their band's edge off this blur (backband,
    PLAN 52-4b): at sigma near 0.5 the blue fringe read 0.317 px for Cauchy's
    0.258, and moved by a quarter of its width as the edge slid a quarter
    pixel. The dye field between texels is the bilinear one (the tent: what
    every other read of it sees), so the blur here is that field blurred:
    the tent convolved with the Gaussian, read at each texel. Its weights sum
    to the same total wherever the sample sits and a ramp comes back exactly
    where it was (1e-6 texel at every sigma, checked in Node before this was
    written), it falls to plain bilinear as sigma goes to 0, and it is the
    narrow branch's own model (bilinear taps of a 3-point stencil of the same
    variance), so the two meet without a jump at bTex 0.5.

    The Gaussian is cut hard at BLUR_CUT sigmas, not tapered: the tent smooths
    the cut, so the kernel stays smooth in d (its slope is continuous) and is
    already zero where a texel leaves the window, and a taper laid on top of
    the kernel, as 31s-3b had, cut into the tent and moved the ramp again.

    Past BLUR_MAX_PAIRS (bTex > 3.97, only reachable at high Gooey and Post
    Blur on small windows with large grids), a fixed 11x11 separable Gaussian
    spans +-2.2*sigma uniformly so tap count stays bounded at 121 instead of
    attempting invalid bilinear pairing across strides > 1 texel.
  */
  let sig = bTex * BLUR_W5_SIGMA;
  let inv2s2 = 1.0 / (2.0 * max(sig * sig, 1e-6));
  let s = max(sig * BLUR_WIDEN, 1e-4);
  let wantT = i32(ceil(BLUR_CUT * s + 1.0));
  if (wantT <= BLUR_MAX_PAIRS) {
    let tCount = max(2, wantT);
    let invGrid = 1.0 / U.gridSize;
    let p = fuv * U.gridSize;
    let ix = floor(p.x - 0.5);
    let iy = floor(p.y - 0.5);
    let fx = p.x - (ix + 0.5);
    let fy = p.y - (iy + 0.5);
    var xs: array<f32, 11>;
    var wxs: array<f32, 11>;
    var ys: array<f32, 11>;
    var wys: array<f32, 11>;
    var wxSum = 0.0;
    var wySum = 0.0;
    // J one texel left of the first and at the first, rolled one texel on per
    // weight, so each texel costs one blurRamp per axis.
    let k00 = f32(-(tCount - 1));
    var jxm = blurRamp(k00 - 1.0 - fx, s);
    var jx0 = blurRamp(k00 - fx, s);
    var jym = blurRamp(k00 - 1.0 - fy, s);
    var jy0 = blurRamp(k00 - fy, s);
    for (var m = 0; m < tCount; m++) {
      let k0 = k00 + f32(2 * m);
      let k1 = k0 + 1.0;

      let jx1 = blurRamp(k1 - fx, s);
      let jx2 = blurRamp(k1 + 1.0 - fx, s);
      let wx0 = max(jxm - 2.0 * jx0 + jx1, 0.0);
      let wx1 = max(jx0 - 2.0 * jx1 + jx2, 0.0);
      jxm = jx1;
      jx0 = jx2;
      let wxsM = wx0 + wx1;
      let tx = select(0.5, wx1 / wxsM, wxsM > 1e-12);
      xs[m] = (ix + k0 + tx + 0.5) * invGrid;
      wxs[m] = wxsM;
      wxSum += wxsM;

      let jy1 = blurRamp(k1 - fy, s);
      let jy2 = blurRamp(k1 + 1.0 - fy, s);
      let wy0 = max(jym - 2.0 * jy0 + jy1, 0.0);
      let wy1 = max(jy0 - 2.0 * jy1 + jy2, 0.0);
      jym = jy1;
      jy0 = jy2;
      let wysM = wy0 + wy1;
      let ty = select(0.5, wy1 / wysM, wysM > 1e-12);
      ys[m] = (iy + k0 + ty + 0.5) * invGrid;
      wys[m] = wysM;
      wySum += wysM;
    }
    let invWx = 1.0 / max(wxSum, 1e-12);
    let invWy = 1.0 / max(wySum, 1e-12);
    var result = 0.0;
    for (var j = 0; j < tCount; j++) {
      let yPos = ys[j];
      var row = 0.0;
      for (var i = 0; i < tCount; i++) {
        row += wxs[i] * tex2(t, vec2f(xs[i], yPos)).a;
      }
      result += wys[j] * row;
    }
    return result * invWx * invWy;
  }

  let rFallback = 5;
  let stepTex = 2.2 * sig / f32(rFallback);
  let step = stepTex / U.gridSize;
  var wf: array<f32, 11>;
  var wfSum = 0.0;
  for (var i = -rFallback; i <= rFallback; i++) {
    let d = f32(i) * stepTex;
    let w = exp(-(d * d) * inv2s2);
    wf[i + rFallback] = w;
    wfSum += w;
  }
  let invWf = 1.0 / max(wfSum, 1e-12);
  var result = 0.0;
  for (var j = -rFallback; j <= rFallback; j++) {
    let wy = wf[j + rFallback];
    let dy = f32(j) * step;
    var row = 0.0;
    for (var i = -rFallback; i <= rFallback; i++) {
      row += wf[i + rFallback] * tex2(t, fuv + vec2f(f32(i) * step, dy)).a;
    }
    result += wy * row;
  }
  return result * invWf * invWf;
}

/*
  How deep a density of dye reads, before the darkness, the gap and Colour
  Body scale it: what decodeFluid, the oil's decode (plateInterface.ts) and
  the film's read (plateThinFilm.ts) all start from, so the three agree.

  On the lamp ground the Exposure dial no longer reaches the dye (PLAN
  12-tv-loops-5n-g): it is the iris, a gain on the whole picture's light
  (irisGain, laid in the display pass). It was a stretch here, (density - film level) × film gain,
  and every fresh pool fed to Chemical Clock's purple wash went near black
  on the owner's films; npm run gelpool found that stretch read a pool on
  the wash 9 to 21 times deeper than Beer and Lambert give it on the same
  plate. Taking only the gain out, so the dial subtracted a depth (the iris
  written in depth), was tried and still read the red 17 times deeper: the
  plate lays dye as a layer of opacity over the lamp, not as a product of
  filters, so a depth taken off the wash moves the wash and the pool by
  different amounts of light. A gain on the finished light multiplies both.

  On a black ground (dye drawn as light, Lamp Ground 0) the dial still
  stretches as it did: there the stretch is what darkens the space between
  Velvet Underground's and Aurora Borealis's cells (PLAN 28i-2), and a gain
  on light would only brighten them, 5 to 11 times on the lab. What a
  camera does there is a black point in light (a sensor's black level),
  PLAN 12-tv-loops-5n-j. Mixed by Lamp Ground's share, as the fader mixes
  its two grounds.

  The close-up (macroOn) keeps its level and gain: a frame zoomed onto a
  small subject is exposed and printed for it, the gain the slope of the
  print's curve (a film's gamma) held to the subject in view. Whether that
  slope should be a stock's own rather than the subject's is PLAN
  12-tv-loops-5n-i.
*/
fn dyeDepth(td: f32) -> f32 {
  let exposed = max(0.0, td - U.filmLevel) * U.filmGain;
  let onBlack = mix(td * 2.8, exposed, U.exposure);
  let plain = mix(onBlack, td * 2.8, clamp(U.lampGround, 0.0, 1.0));
  return mix(plain, exposed, clamp(U.macroOn, 0.0, 1.0));
}

/*
  The Exposure dial: the camera's iris, or an eye adapted to the room, on
  the plate's light (PLAN 12-tv-loops-5n-g). A lens or an eye multiplies the
  light that reaches it, out = gain × light, so the ratio of a pool's light
  to its surround's, the contrast the dye made, is the one Beer and Lambert
  give, whatever the gain (Weber's law is that ratio, and the reason a print
  reads the same in a dim room as a bright one); what is brighter than white
  clips, as an over-exposed frame does, or rolls off the stock's shoulder on
  Physical. The dial opens the iris by its share of the depth the decode
  gives the plate's film level (where the plate's densest seventh begins,
  read off the plate each frame, sim/filmExposure.ts), so the gain follows
  the dish's wash as the eye's adaptation does, slewed with the level.

  Which depth is a meter's choice, and any choice keeps every ratio. A
  camera meters for a mid grey; this meters for a mid-dark dye: the plain
  2.8 × density, times decodeFluid's darkness factor (1 + 1.7 × darkness)
  at a darkness of a half, IRIS_DEPTH = 2.8 × 1.85. Chosen on the lab (six
  lamp-ground looks with an Exposure, the same nine pools on a wash at a
  film level of 0.44): the plain depth alone (2.8) left them a mean of 0.43
  natural-log units darker than the stretch had them, Turing Print by 1.07;
  the darkest dye's (2.8 × 2.7) 0.34 brighter; this one 0.02 darker (Turing
  Print 0.46 darker, its ground no longer bleached; Microscopic Chaos and
  Lava Lamp 0.24 brighter), every look's colourfulness up. Up to
  IRIS_STOPS stops: more than that is a white frame, not a picture.

  Only on the lamp ground (transmitted light, where the ratio is Beer and
  Lambert's), by its share as Lamp Ground fades; dye drawn as light on black
  keeps the stretch for now (dyeDepth, PLAN 12-tv-loops-5n-j). In display
  values (the 1 / 2.2 power), where the display pass composes, so the gain
  is of light. The close-up's own exposure (dyeDepth) stands in for it as
  macroOn rises, so a close-up is exposed once, not twice. At Exposure 0 the
  pass does not multiply (the same bytes as before).
*/
const IRIS_STOPS = 4.0;
const IRIS_DEPTH = 5.18;
fn irisGain() -> f32 {
  let depth = IRIS_DEPTH * clamp(U.exposure, 0.0, 1.0) * max(U.filmLevel, 0.0)
    * clamp(U.lampGround, 0.0, 1.0) * (1.0 - clamp(U.macroOn, 0.0, 1.0));
  return pow(min(exp(depth), exp2(IRIS_STOPS)), 1.0 / 2.2);
}

fn decodeFluid(t: texture_2d<f32>, fuv: vec2f, blurFluid: f32, useBlur: bool) -> vec4f {
  dyeThrough = vec3f(1.0);
  let raw = textureBicubic(t, fuv);
  var rawAlpha = raw.a;
  if (useBlur) { rawAlpha = blurAlpha(t, fuv, blurFluid); }

  let totalDensity = decodeDensity(rawAlpha);
  if (totalDensity < 0.001 / DENSITY_SCALE) { return vec4f(0.0); }

  let absTotalDensity = decodeDensity(raw.a);
  if (absTotalDensity < 0.001 / DENSITY_SCALE) { return vec4f(0.0); }

  let norm = 1.0 / absTotalDensity;
  let unit = vec3f(
    exp(-decodeDensity(raw.r) * norm),
    exp(-decodeDensity(raw.g) * norm),
    exp(-decodeDensity(raw.b) * norm),
  );
  let lt = lightThrough(unit, absTotalDensity);

  let darkness = 1.0 - max(lt.r, max(lt.g, lt.b));
  let depth = dyeDepth(totalDensity);
  let m = clamp(U.macroOn, 0.0, 1.0);
  /*
    Colour Body: dye that reads as a solid body of colour rather than a
    tint the light shows through. Thin dye goes opaque sooner, and its
    colour is pushed away from grey, so a thin wash is still the colour
    itself, not a paler one. At 0 this is the dye as it always was.
  */
  let body = clamp(U.colourBody, 0.0, 1.0);
  let amount = depth * gapScale * (1.0 + 3.0 * body);
  if (U.lampGround > 0.001 || U.glow > 0.001 || U.uvLamp > 0.001 || wantThrough) { dyeThrough = lampThrough(unit, amount); }
  // Written out as it always was, not as amount × the fudge: the same
  // product in another order can round a byte apart, and at Lamp Ground 0
  // the picture is today's to the byte (npm run lamp).
  let thickness = depth * (1.0 + darkness * 1.7) * gapScale * (1.0 + 3.0 * body);
  var alpha = 1.0 - exp(-thickness);
  alpha = min(mix(0.95, 0.995, m), alpha);
  var ltBody = lt;
  if (body > 0.001) {
    let l = dot(lt, vec3f(0.299, 0.587, 0.114));
    ltBody = clamp(vec3f(l) + (lt - vec3f(l)) * (1.0 + 0.8 * body), vec3f(0.0), vec3f(1.0));
  }

  return vec4f(ltBody, alpha);
}

${SLOPE_WGSL}
`;

/** A full-screen triangle, and the uv the GLSL's vertex stage produced. */
export const VERT = /* wgsl */ `
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

/*
  Which way up this pass stores its picture (docs/webgpu-plan.md, P3).

  A WebGPU render target's first row is its top, and a full-screen quad's
  uv.y of 1 lands there — so a pass that samples at uv.y 1 reads the *last*
  row, and a picture handed from one pass to the next comes out upside down. Drawn straight to the canvas that never shows, which is why it took
  the camera being switched on to see it: the mark moved from seven tenths
  down the screen to two tenths.

  So a pass writing into a texture another pass will sample flips its clip
  space, which puts uv.y 0 in row 0 — the convention WebGL's own framebuffers
  have, and the one every consumer here and in the parity harnesses already
  assumes. Drawing to the canvas, it does not flip.

  (No backticks in this comment: one inside a WGSL comment ends the
  TypeScript template literal holding it.)

  An override constant rather than a uniform: the two pipelines differ by a
  sign that never changes within a pass, and the harnesses go on compiling
  the unflipped one without knowing this exists.
*/
override FLIP_Y: f32 = 1.0;
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  // Two triangles' worth of corners, as the quad the GLSL draws.
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  // The same uv the GLSL's vertex stage produces, not flipped: the film grain
  // hashes it, so a flip here would be a different grain. WebGPU's frame comes
  // out of memory the other way up, which the harness turns over when it
  // compares.
  out.uv = xy * 0.5 + 0.5;
  return out;
}
`;
