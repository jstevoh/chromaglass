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
  if (U.filmPhysics <= 0.0) { return rainbow; }
  return mix(rainbow, filmTableAt(tP, false), U.filmPhysics);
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

/**
 * Forward scattering halo around milky pools (PLAN 18j).
 * A soft 4-tap blur of the packed scattering coefficient (vtex.a).
 */
fn milkScatterHalo(vtex: texture_2d<f32>, fuv: vec2f) -> f32 {
  let d = 0.020;
  let s0 = tex2(vtex, fuv + vec2f(-d, -d)).a;
  let s1 = tex2(vtex, fuv + vec2f(d, -d)).a;
  let s2 = tex2(vtex, fuv + vec2f(-d, d)).a;
  let s3 = tex2(vtex, fuv + vec2f(d, d)).a;
  return (s0 + s1 + s2 + s3) * 0.25;
}

/**
 * Projector lamp transmission with aperture loss and forward halo (PLAN 18j):
 *
 * Collimated beam extinction with projector aperture loss:
 * T_direct = exp(-kappa * sc * f_loss * d_eff * gap).
 * - kappa = vec3f(0.85, 0.95, 1.20): casein micelles (50-300 nm) exhibit
 *   Rayleigh-Gans scattering (~lambda^-1.5), scattering blue more than red
 *   and giving transmitted light a warm cast (tR > tB).
 * - f_loss = 0.90: f/2.0 projector lens collects ~10% of forward-scattered
 *   light, losing 90% out of the lens pupil (PLAN 18j).
 * - d_eff = 1.0 mm: shortcut for the effective optical thickness of the
 *   illuminated liquid layer in show conditions (diluted emulsion).
 * Forward lobe halo: fwd = (halo * 0.08) * exp(-sc * 0.6) * vec3f(1.05, 1.0, 0.92)
 * adds forward-scattered light collected by the lens. Just outside the pool
 * boundary (sc ~ 0, halo > 0), this adds light on top of the unattenuated
 * beam, forming a soft bright forward halo (T > 1.0).
 */
fn milkTransmission(tIn: vec3f, vtex: texture_2d<f32>, fuv: vec2f, gap: f32) -> vec3f {
  let sc = max(0.0, tex2(vtex, fuv).a);
  let halo = milkScatterHalo(vtex, fuv);
  if (sc <= 0.001 && halo <= 0.001) { return tIn; }
  let ext = exp(-vec3f(0.85, 0.95, 1.20) * (sc * 0.90) * gap);
  let fwd = (halo * 0.08) * exp(-sc * 0.6) * vec3f(1.05, 1.0, 0.92);
  return tIn * ext + fwd;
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
