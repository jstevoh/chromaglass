/**
 * Stage lighting, film colour tables, milk forward scatter, dish coordinates,
 * blend modes and LED platform gradients (PLAN 50e, moved verbatim from
 * `../plate.ts`).
 */

import { filmTableWgsl } from '../../../lib/filmTable';
import { LAMP_FIELD_WGSL } from '../lampField';
import { RING_LIGHT_WGSL } from '../ringLight';
import { EDGE_LIGHT_WGSL } from '../plateTransmit';
import { CLOSEUP_DEPTH_WGSL } from '../closeupDepth';
import { BUBBLE_FILM_WGSL } from '../bubbleFilm';
import { PROJECTOR_NA } from '../caustic';
import { DISH_GAP_METRES, DISH_METRES } from '../../../lib/turntable';

const MILK_N_WATER = 1.333;
const MILK_TAN_W = PROJECTOR_NA / Math.sqrt(MILK_N_WATER * MILK_N_WATER - PROJECTOR_NA * PROJECTOR_NA);
const MILK_GAP_UV = DISH_GAP_METRES / DISH_METRES;
const MILK_CONE_SHARE = PROJECTOR_NA * PROJECTOR_NA;
const fMilk = (v: number) => v.toFixed(8);

/** One lamp for every material, and what a dye edge does with it. */
export const LIGHTING = /* wgsl */ `
fn sobelNormal(t: texture_2d<f32>, air: texture_2d<f32>, fuv: vec2f) -> vec3f { return gradNormal(sobelGrad(t, air, fuv)); }

// Where the lamp is, seen from the plate: only the photograph's softbox
// reads it now (the photo style is dye on paper, lit from the front). On the
// glass every edge takes the light from beneath (EDGE_LIGHT_WGSL, 38h-2).
fn lampDir(fuv: vec2f, lamp: vec4f) -> vec3f {
  return normalize(vec3f(lamp.xy - fuv, max(0.15, lamp.z)));
}

fn thinFilmColour(t: f32) -> vec3f {
  return 0.5 + 0.5 * cos(6.28318530718 * (t + vec3f(0.0, 0.33, 0.67)));
}

// A soap film's own colours, reflected and transmitted, one entry every
// 20 nm from none to 1260 nm (lib/filmTable.ts works them out from Airy's
// sum and the CIE matching functions, the research's item 8). The rainbow
// above goes round the same three hues for ever; a real film is black
// where it is thinnest, then silver, straw, purple, blue, green-gold,
// orange, magenta, and paler orders after, washing out to grey.
${filmTableWgsl()}
${LAMP_FIELD_WGSL}
${RING_LIGHT_WGSL}
${EDGE_LIGHT_WGSL}
${CLOSEUP_DEPTH_WGSL}
${BUBBLE_FILM_WGSL}

// Read one of the two tables at t rainbow periods, one period being one
// interference order of soap (FILM_NM_PER_T nm), linearly between entries.
// Indexed straight from the constants, as the camera's DISC is: a copy to a
// function var would be a kilobyte of private memory a pixel on a backend
// that did not fold it away.
fn filmTableAt(t: f32, transmit: bool) -> vec3f {
  let x = clamp(max(t, 0.0) * FILM_NM_PER_T / FILM_MAX_NM, 0.0, 1.0) * f32(FILM_STEPS - 1u);
  let i = min(u32(floor(x)), FILM_STEPS - 2u);
  let f = x - f32(i);
  if (transmit) { return mix(FILM_T[i], FILM_T[i + 1u], f); }
  return mix(FILM_R[i], FILM_R[i + 1u], f);
}

// The film colour a look asks for: the rainbow at Film Physics 0, exactly
// as it always was (the branch, not a mix at zero, so not one bit of any
// look moves), the reflected soap film at 1. tR is the rainbow's phase,
// which may drift with time as it always has; tP the film's thickness in
// periods, which must not, since a film that thickened with the clock
// would wash every look out to grey in a minute.
fn filmColourAt(tR: f32, tP: f32) -> vec3f {
  let rainbow = thinFilmColour(tR);
  if (U.filmPhysics > 0.0) { return mix(rainbow, filmTableAt(tP, false), U.filmPhysics); }
  return rainbow;
}


// Screen uv to the plate's own uv. u_camZoom magnifies about u_camCenter,
// which the macro camera parks on a bead.
fn uvToFluid(uv: vec2f, c: f32, s: f32) -> vec2f {
  var p = (uv - 0.5) * U.resolution;
  p = vec2f(c * p.x - s * p.y, s * p.x + c * p.y);
  let scale = max(U.resolution.x, U.resolution.y) * 1.5 / 128.0;
  return p / (scale * 128.0 * U.camZoom) + U.camCenter;
}

/**
 * Local dye velocity in plate-uv per unit of the cell clock — macro detail
 * rides the paint (lib/detailFlow.ts). The flow is packed signed, in the
 * solver's own units and half float (PACKED_VEL_FORMAT in pack.ts).
 */
fn fluidFlow(vtex: texture_2d<f32>, fuv: vec2f) -> vec2f {
  return tex2(vtex, fuv).rg * U.flowRate;
}

const MILK_GAP_UV: f32 = ${fMilk(MILK_GAP_UV)};
const MILK_TAN_W: f32 = ${fMilk(MILK_TAN_W)};
const MILK_CONE_SHARE: f32 = ${fMilk(MILK_CONE_SHARE)};
const MILK_DIAG: f32 = 0.70710678;

/**
 * Radius of the projector head lens's acceptance cone across the liquid
 * layer, in plate UV units: h_uv * tan(theta_w), where Snell's law sets
 * n_w * sin(theta_w) = PROJECTOR_NA inside water. Scales strictly with the
 * gap and stays fixed in plate units across camera zoom (PLAN 38i).
 */
fn milkHaloRadius(gap: f32) -> f32 {
  return max(0.0, gap) * MILK_GAP_UV * MILK_TAN_W;
}

/**
 * Transmitted fraction of a ray crossing scattering coefficient sc (1/mm)
 * over gap (in rest-gap units of DISH_GAP_METRES): the unscattered direct
 * beam exp(-tau) plus the fraction of diffuse forward-scattered light
 * (T_KM - direct) collected inside the projector lens's numerical aperture
 * (sin²(theta_NA) = NA² for Lambertian forward flux exiting to air).
 * Because exp(tau) >= 1 + tau for all tau >= 0, diffuse forward flux is
 * always non-negative and direct + fwd <= T_KM = 1 / (1 + tau) <= 1.
 */
fn milkSampleTransmit(sc: f32, gap: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(1.0); }
  let tau = MILK_KAPPA * (max(0.0, sc) * MILK_GAP_MM * max(0.0, gap));
  let direct = exp(-tau);
  let diffuseTotal = vec3f(1.0) / (vec3f(1.0) + tau);
  let fwd = (diffuseTotal - direct) * MILK_CONE_SHARE;
  return direct + fwd;
}

/**
 * Projector lamp transmission through a scattering layer (PLAN 18j, 38i).
 *
 * The previous version extinguished the straight beam and then added an
 * empirical forward halo (0.08 * halo * exp(-0.6 * sc)) over a fixed 0.020
 * blur regardless of gap or zoom, pushing transmission above 1.0 in a bright
 * rim ringing every pool. Light scattered forward into the lens's acceptance
 * cone comes from the beam, not on top of it: averaging the conservative
 * per-ray transmission (direct + lens-collected forward scatter) over a
 * 9-tap disc of physical radius gap * tan(theta_w) in plate units keeps
 * direct + forward <= 1 at every pixel, leaves no surround pixel above clear
 * liquid, doubles the halo width with the gap, and keeps zero-scatter liquid
 * bit-for-bit unchanged.
 */
fn milkTransmission(tIn: vec3f, vtex: texture_2d<f32>, fuv: vec2f, gap: f32) -> vec3f {
  let sc = max(0.0, tex2(vtex, fuv).a);
  let r = milkHaloRadius(gap);
  if (r <= 1e-6) {
    if (sc <= 0.001) { return tIn; }
    return tIn * milkSampleTransmit(sc, gap);
  }
  let rd = r * MILK_DIAG;
  let s0 = max(0.0, tex2(vtex, fuv + vec2f( r, 0.0)).a);
  let s1 = max(0.0, tex2(vtex, fuv + vec2f(-r, 0.0)).a);
  let s2 = max(0.0, tex2(vtex, fuv + vec2f(0.0,  r)).a);
  let s3 = max(0.0, tex2(vtex, fuv + vec2f(0.0, -r)).a);
  let s4 = max(0.0, tex2(vtex, fuv + vec2f( rd,  rd)).a);
  let s5 = max(0.0, tex2(vtex, fuv + vec2f(-rd,  rd)).a);
  let s6 = max(0.0, tex2(vtex, fuv + vec2f( rd, -rd)).a);
  let s7 = max(0.0, tex2(vtex, fuv + vec2f(-rd, -rd)).a);
  if (sc <= 0.001 && s0 <= 0.001 && s1 <= 0.001 && s2 <= 0.001 && s3 <= 0.001 &&
      s4 <= 0.001 && s5 <= 0.001 && s6 <= 0.001 && s7 <= 0.001) {
    return tIn;
  }
  let sum = milkSampleTransmit(sc, gap)
    + milkSampleTransmit(s0, gap) + milkSampleTransmit(s1, gap)
    + milkSampleTransmit(s2, gap) + milkSampleTransmit(s3, gap)
    + milkSampleTransmit(s4, gap) + milkSampleTransmit(s5, gap)
    + milkSampleTransmit(s6, gap) + milkSampleTransmit(s7, gap);
  return tIn * (sum / 9.0);
}
`;

/** The dishes, the blends, and the LED platform's wheel. */
export const GEOMETRY = /* wgsl */ `
// Each layer's own dish when the layers are spread: the lead plate large and
// a little right of centre, the second smaller at the left, the way three
// projectors overlap on one screen. Returns (inside, rim).
fn layerDish(uvScreen: vec2f, layer: i32, aspect: f32) -> vec2f {
  // Both dishes stay inside the plate's inscribed circle (radius 0.5 of the
  // frame height), so the square plate's corners never show through a dish.
  let s = U.dishSpread;
  let c = select(vec2f(0.5 - 0.304 * s / aspect, 0.5 + 0.06 * s), vec2f(0.5 + 0.144 * s / aspect, 0.5 - 0.02 * s), layer == 0);
  /*
    The dish opens out of the frame rather than snapping into it.

    This began at 0.98 for both layers, which is the plate's *inscribed*
    circle — so the instant dishSpread crossed the 0.001 gate below, every
    corner outside that circle became background. On a 1060x700 frame that is
    48% of it, going black in one step at a setting of 0.003, which produces
    no visible spread at all to pay for it. Measured as 51-62% of the frame at
    rgb(0,0,0) with the dye underneath it untouched: 106 colours over 36,789
    wet cells, the renderer hiding a plate that was perfectly healthy.

    It is a fader a performer can ride, so easing it up from nothing did this
    too. Now the dish starts big enough to cover the frame's corners — its own
    diagonal, so it holds at any aspect — and closes to the inscribed circle
    over the first tenth of the travel. At zero it is the frame; by 0.1 it is
    the dish it always was; above that nothing has changed.
  */
  let cover = sqrt(aspect * aspect + 1.0) * 1.02;
  let opening = smoothstep(0.0, 0.10, s);
  let rad = mix(cover, select(mix(0.98, 0.36, s), mix(0.98, 0.66, s), layer == 0), opening);
  let d = (uvScreen - c) * vec2f(aspect, 1.0);
  let dr = length(d) / 0.5;
  let inside = 1.0 - smoothstep(rad - 0.02, rad + 0.012, dr);
  let rim = smoothstep(rad - 0.03, rad - 0.01, dr) * (1.0 - smoothstep(rad - 0.004, rad + 0.012, dr));
  return vec2f(inside, rim);
}

// With the layers spread, each dish is a whole plate: the dish's disc is the
// plate's inscribed circle, so the corners of the square glass stay hidden
// and everything on the plate is in the picture, rotated with the plate.
fn dishToPlate(uvScreen: vec2f, layer: i32, aspect: f32, c: f32, s: f32) -> vec2f {
  let sp = U.dishSpread;
  let cen = select(vec2f(0.5 - 0.304 * sp / aspect, 0.5 + 0.06 * sp), vec2f(0.5 + 0.144 * sp / aspect, 0.5 - 0.02 * sp), layer == 0);
  // The same opening as layerDish, or the picture would not sit in the dish
  // that is drawn for it.
  let cover = sqrt(aspect * aspect + 1.0) * 1.02;
  let opening = smoothstep(0.0, 0.10, sp);
  let rad = mix(cover, select(mix(0.98, 0.36, sp), mix(0.98, 0.66, sp), layer == 0), opening);
  var d = (uvScreen - cen) * vec2f(aspect, 1.0) / (rad * 0.5);   // dish edge at |d| = 1
  d = vec2f(c * d.x - s * d.y, s * d.x + c * d.y);
  return 0.5 + d * 0.5;
}

// Blend mode functions
fn blendScreen(a: vec3f, b: vec3f) -> vec3f    { return 1.0 - (1.0 - a) * (1.0 - b); }
fn blendLighter(a: vec3f, b: vec3f) -> vec3f   { return max(a, b); }
fn blendExclusion(a: vec3f, b: vec3f) -> vec3f { return a + b - 2.0 * a * b; }
fn blendMultiply(a: vec3f, b: vec3f) -> vec3f  { return a * b; }
fn blendOverlay(a: vec3f, b: vec3f) -> vec3f {
  return mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(vec3f(0.5), b));
}

fn applyBlend(dst: vec3f, src: vec3f, mode: i32) -> vec3f {
  if (mode == 0) { return blendScreen(dst, src); }
  if (mode == 1) { return blendLighter(dst, src); }
  if (mode == 2) { return blendExclusion(dst, src); }
  if (mode == 3) { return blendMultiply(dst, src); }
  if (mode == 4) { return blendOverlay(dst, src); }
  return blendScreen(dst, src);
}

// LED platform analytical conic gradient
fn ledColor(t: f32) -> vec3f {
  // ledMode: 0=single, 1=ocean, 2=fire, 3=cyberpunk, 4=rainbow
  if (U.ledMode == 0) {
    return U.ledColor;
  } else if (U.ledMode == 1) {
    // ocean
    if (t < 0.25) { return mix(vec3f(0.0, 0.0, 0.2), vec3f(0.0, 0.2, 0.4), t * 4.0); }
    if (t < 0.5)  { return mix(vec3f(0.0, 0.2, 0.4), vec3f(0.0, 0.4, 0.6), (t - 0.25) * 4.0); }
    if (t < 0.75) { return mix(vec3f(0.0, 0.4, 0.6), vec3f(0.0, 0.6, 0.8), (t - 0.5) * 4.0); }
    return mix(vec3f(0.0, 0.6, 0.8), vec3f(0.0, 0.0, 0.2), (t - 0.75) * 4.0);
  } else if (U.ledMode == 2) {
    // fire
    if (t < 0.25) { return mix(vec3f(0.2, 0.0, 0.0), vec3f(0.8, 0.0, 0.0), t * 4.0); }
    if (t < 0.5)  { return mix(vec3f(0.8, 0.0, 0.0), vec3f(1.0, 0.4, 0.0), (t - 0.25) * 4.0); }
    if (t < 0.75) { return mix(vec3f(1.0, 0.4, 0.0), vec3f(1.0, 0.8, 0.0), (t - 0.5) * 4.0); }
    return mix(vec3f(1.0, 0.8, 0.0), vec3f(0.2, 0.0, 0.0), (t - 0.75) * 4.0);
  } else if (U.ledMode == 3) {
    // cyberpunk
    if (t < 0.33) { return mix(vec3f(1.0, 0.0, 0.235), vec3f(0.0, 0.94, 1.0), t / 0.33); }
    if (t < 0.66) { return mix(vec3f(0.0, 0.94, 1.0), vec3f(0.988, 0.933, 0.039), (t - 0.33) / 0.33); }
    return mix(vec3f(0.988, 0.933, 0.039), vec3f(1.0, 0.0, 0.235), (t - 0.66) / 0.34);
  } else {
    // rainbow
    if (t < 0.16667) { return mix(vec3f(1.0, 0.0, 0.0), vec3f(1.0, 1.0, 0.0), t * 6.0); }
    if (t < 0.33333) { return mix(vec3f(1.0, 1.0, 0.0), vec3f(0.0, 1.0, 0.0), (t - 0.16667) * 6.0); }
    if (t < 0.5)     { return mix(vec3f(0.0, 1.0, 0.0), vec3f(0.0, 1.0, 1.0), (t - 0.33333) * 6.0); }
    if (t < 0.66667) { return mix(vec3f(0.0, 1.0, 1.0), vec3f(0.0, 0.0, 1.0), (t - 0.5) * 6.0); }
    if (t < 0.83333) { return mix(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 1.0), (t - 0.66667) * 6.0); }
    return mix(vec3f(1.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), (t - 0.83333) * 6.0);
  }
}
`;
