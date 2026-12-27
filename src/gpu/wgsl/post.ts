/**
 * The post chain in WGSL (docs/webgpu-plan.md, P3; docs/filters-plan.md, F0),
 * twin of the GLSL in `src/lib/postChain.ts`.
 *
 * With no effect on, none of this runs: the plate finishes the frame itself
 * and draws straight to the canvas, the projector or the camera. With one on,
 * the plate draws into the chain's picture unfinished, the effects run over
 * it, and the finish does the last three things — the dimmer, the mark, the
 * dither.
 *
 * The finish is not written here. It is `FINISH_WGSL` from the plate's own
 * shader, the same text the plate runs when it finishes a frame itself, which
 * is how the GLSL does it too (`FINISH_GLSL`, shared between the plate shader
 * and this chain). Two copies of those lines would be two pictures the first
 * time one of them changed. It reads `U.dimmer`, `U.markOn` and `U.markRect`,
 * which is why this pass's table names them the same.
 *
 * There were two chains once, and `npm run post` ran both over the same
 * picture and compared them. The GLSL one went at P7, and so did the gate;
 * `npm run fx` is what holds this one.
 */

import { POST_STRUCT } from './postFields';
import { FINISH_WGSL } from './plate';
import { LIGHT_WGSL } from './plateLight';
import { PHYSICAL_EXPOSURE, PHYSICAL_WGSL } from './physicalLight';

/** The bindings and helpers both passes share. */
const HEAD = /* wgsl */ `
${POST_STRUCT}
@group(0) @binding(0) var<uniform> U: Post;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var picture: texture_2d<f32>;
@group(0) @binding(3) var markTex: texture_2d<f32>;

fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }

/*
  Which way up this pass stores its picture: see FLIP_Y in wgsl/plate.ts.
  The effects and the ring's blit always write a texture, so the chain always
  compiles them flipped; the finish may write the canvas instead, and takes
  whichever it is given. (No backticks in here: one inside a WGSL comment
  ends the TypeScript template literal holding it.)
*/
override FLIP_Y: f32 = 1.0;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  // Unflipped, as the plate's own vertex stage leaves it: the dither and the
  // grain hash coordinates, and a flip here would be a different pattern.
  out.uv = xy * 0.5 + 0.5;
  return out;
}
`;

/**
 * Randomness for effects, deterministic: from the frame count and a seed,
 * never `Math.random` or the wall clock. Integer hashing (PCG), because a
 * sin-based float hash differs from GPU to GPU — and now from API to API,
 * which is the same argument twice over.
 */
export const FX_RANDOM_WGSL = /* wgsl */ `
fn fxPcg(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

/** 0..1 from a pixel, the frame and the seed. */
fn fxRand(pixel: vec2u, frame: u32, seed: u32) -> f32 {
  return f32(fxPcg(pixel.x ^ fxPcg(pixel.y ^ fxPcg(frame ^ fxPcg(seed))))) / 4294967295.0;
}
`;

/** The finish: the dimmer, the mark, the dither, onto whatever comes next. */
export const FINISH_PASS_WGSL = `${HEAD}${LIGHT_WGSL}${PHYSICAL_WGSL}${FINISH_WGSL}
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  // GL counts fragment rows up from the bottom and the dither hashes that
  // coordinate, so a frame drawn either way dithers the same pixels.
  let fragGl = vec2f(in.pos.x, U.resolution.y - in.pos.y);
  // On Physical the picture is light, and this is where it becomes one: the exposure, the curve, the encode (physicalLight.ts).
  return pictureOut(tex2(picture, in.uv).rgb, 1, in.uv, fragGl, markTex);
}
`;

/**
 * A test effect for the harness, never in a look: seeded noise over the
 * picture (mode 1), or the picture from `U.layer` of the history ring
 * (mode 2). The real effects (docs/filters-plan.md, F1–F9) are written
 * against this shape after the cutover.
 */
export const TEST_PASS_WGSL = `${HEAD}${FX_RANDOM_WGSL}
@group(0) @binding(4) var history: texture_2d_array<f32>;

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  var c = tex2(picture, in.uv).rgb;
  if (U.mode == 1) {
    // The GL's fragment coordinate, taken from the uv rather than from the
    // position: they are the same number unflipped, and this one stays the
    // same number when FLIP_Y mirrors the geometry. An effect's randomness
    // has to be the pixel's, not the row's, or a frame drawn into a texture
    // and the same frame drawn to the canvas are different pictures.
    let px = vec2u(in.uv * U.resolution);
    c = mix(c, vec3f(fxRand(px, U.frame, U.seed)), 0.5);
  } else if (U.mode == 2) {
    c = textureSampleLevel(history, samp, in.uv, i32(U.layer), 0.0).rgb;
  }
  return vec4f(c, 1.0);
}
`;

/**
 * A copy, for the history ring: the picture into one layer of it, scaled
 * down on the way. The ring is a stack of past frames and this pass writes
 * one of them, so it cannot be the test effect's shader with the mode off —
 * that one samples the ring, and a texture cannot be read and written in the
 * same pass.
 */
export const BLIT_WGSL = /* wgsl */ `
override FLIP_Y: f32 = 1.0;
@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var picture: texture_2d<f32>;

struct BlitOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex fn vs(@builtin(vertex_index) i: u32) -> BlitOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: BlitOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}

@fragment fn fs(in: BlitOut) -> @location(0) vec4f {
  return textureSampleLevel(picture, samp, in.uv, 0.0);
}
`;

// Kodak TRI-X Reversal Film 7266, technical data sheet H-1-7266 (March 2022:
// daylight 1/50 s, reversal process D-94A at 24 C, diffuse visual density).
// The 16 points sit straight in trix7266Density below, so the fit error to the
// published table is 0.000 D (the sheet's graph line itself reads to ~0.02 D).
const TRIX_7266_LOG_H0 = -3.1;
const TRIX_7266_LOG_STEP = 0.2;
// Clear film base prints as screen white (1.0): projecting a reversal strip
// puts Dmin at the open gate, and Dmax (2.586) at 10^-(2.586 - 0.213) = 0.00424.
const TRIX_7266_DMIN = 0.213;
// One exposure-index shift along log10 exposure: places 18% mid-grey (log10 0.18
// = -0.745) at log10 H = -1.30 (0.05 lux-s, 10 / 200 for EI 200), where the curve
// prints D = 0.862 (linear 0.224, byte ~129/255), bare lamp white 1.0 at D = 0.260
// (byte ~243/255), and bright highlights reach clear base at ~2.85 lamps.
const TRIX_7266_EXPOSURE_SHIFT = -0.555;

/**
 * Film stock (F1, docs/filters-plan.md E6).
 *
 * The texture of the era's projected film. Light shows ran 16mm loops and
 * slides beside the liquid plates, all projected, and the plate itself sat on
 * an overhead projector — so the era's look is not a filter over the picture,
 * it is what the picture was photographed on.
 *
 * Four things, in the order light meets them:
 *
 *   the gate    the frame wanders a fraction of a pixel, and its edge is a
 *               soft rounded rectangle rather than the screen's corners
 *   the curve   a toe and a shoulder: shadows compress, highlights roll off,
 *               and nothing clips to flat white the way a digital frame does;
 *               Mono (kind 4) uses Kodak TRI-X Reversal 7266's published curve
 *   the dyes    a per-channel crossover, which is what gives each stock its
 *               cast, and a saturation response that is not flat
 *   the grain   dye clouds per channel on colour stocks, one silver layer on
 *               Mono (kind 4), heaviest in the mid-tones, re-rolled on the
 *               *film* frame rather than the display's
 *
 * Grain is per channel on colour film because colour film has three dye layers,
 * each with its own clumps, which is why its grain reads as colour speckle.
 * Black-and-white film has one silver image, so its clumps attenuate red, green
 * and blue together and its grain reads as grey. Heaviest in the mid-tones
 * because the toe and the shoulder have less dye or silver to clump.
 *
 * (No backticks in this comment: one inside a WGSL comment ends the
 * TypeScript template literal holding it.)
 */
export const STOCK_PASS_WGSL = `${HEAD}${FX_RANDOM_WGSL}${PHYSICAL_WGSL}

/** The stock's own character: lift, gain, gamma, and a per-channel crossover. */
struct Stock {
  lift: vec3f,
  gain: vec3f,
  gamma: f32,
  sat: f32,
  toe: f32,
  shoulder: f32,
};

fn stockOf(kind: i32) -> Stock {
  var s: Stock;
  // 16mm reversal: cool and saturated, with a hard shoulder — reversal film
  // has nowhere to go once it is full.
  s.lift = vec3f(0.005, 0.008, 0.016);
  s.gain = vec3f(0.98, 1.00, 1.06);
  s.gamma = 1.12; s.sat = 1.18; s.toe = 0.16; s.shoulder = 0.78;
  if (kind == 1) {
    // A slide stock: warm, with deep blacks and a long shoulder.
    s.lift = vec3f(0.004, 0.004, 0.006);
    s.gain = vec3f(1.07, 1.00, 0.93);
    s.gamma = 1.22; s.sat = 1.10; s.toe = 0.10; s.shoulder = 0.86;
  } else if (kind == 2) {
    // Faded sixties colour negative: a magenta cast and blacks that have
    // lifted with age, which is what most surviving footage actually is.
    s.lift = vec3f(0.055, 0.038, 0.052);
    s.gain = vec3f(1.04, 0.94, 1.02);
    s.gamma = 0.92; s.sat = 0.82; s.toe = 0.26; s.shoulder = 0.72;
  } else if (kind == 3) {
    // Super 8: soft, warm, and grainy enough that the grain is the look.
    s.lift = vec3f(0.030, 0.022, 0.018);
    s.gain = vec3f(1.09, 1.00, 0.88);
    s.gamma = 1.02; s.sat = 0.94; s.toe = 0.22; s.shoulder = 0.70;
  }
  // Kind 4 (Mono) bypasses stockOf in fs and prints Kodak TRI-X Reversal 7266
  // from trix7266Density directly in linear scene light (PLAN 52-10b).
  return s;
}

/*
  Kodak TRI-X Reversal Film 7266 diffuse visual density against log10 exposure
  (data sheet H-1-7266, March 2022, daylight 1/50 s, process D-94A at 24 C).
  Log exposures run from -3.1 to -0.1 in 0.2 steps; values outside hold the
  published Dmax (2.586) and Dmin (0.213). Linear interpolation matches the
  published table with 0.000 D fit error (reading error of the printed graph
  is ~0.02 D).
*/
fn trix7266Density(logH: f32) -> f32 {
  var d = array<f32, 16>(
    2.586, 2.581, 2.576, 2.564, 2.507, 2.381, 2.109, 1.687,
    1.245, 0.862, 0.573, 0.397, 0.302, 0.244, 0.224, 0.213,
  );
  let t = clamp((logH - (${TRIX_7266_LOG_H0.toFixed(1)})) / ${TRIX_7266_LOG_STEP.toFixed(1)}, 0.0, 15.0);
  let i = min(i32(t), 14);
  return mix(d[i], d[i + 1], t - f32(i));
}

/*
  The characteristic curve: a toe, a straight portion and a shoulder.

  Digital clips — everything above one is one. Film does not: the shoulder
  rolls it off, so a bright plate keeps its shape where a clipped frame goes
  to a flat white blob. The toe does the same at the bottom, which is why
  film shadows are grey and full of detail rather than crushed.
*/
fn curve(x: f32, toe: f32, shoulder: f32) -> f32 {
  let v = clamp(x, 0.0, 4.0);
  let lo = smoothstep(0.0, max(toe, 0.001) * 2.0, v) * toe;
  let mid = clamp((v - toe) / max(shoulder - toe, 0.001), 0.0, 1.0) * (shoulder - toe) + toe;
  let hi = 1.0 - exp(-(max(v - shoulder, 0.0) * 1.6));
  return clamp(select(mid, shoulder + hi * (1.0 - shoulder), v > shoulder) * select(1.0, lo / max(toe, 0.001), v < toe), 0.0, 1.0);
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let amt = clamp(U.stock, 0.0, 1.0);
  if (amt <= 0.001) { return vec4f(tex2(picture, in.uv).rgb, 1.0); }

  /*
    The gate wanders. A projector does not hold a frame perfectly still — the
    pin registers it and the film breathes — and a fraction of a pixel is
    enough to read as film rather than as video. On the film frame, so it
    moves at the film's rate and not the display's.
  */
  let wob = vec2f(
    fxRand(vec2u(7u, 11u), U.stockFrame, U.seed) - 0.5,
    fxRand(vec2u(13u, 17u), U.stockFrame, U.seed) - 0.5);
  let uv = in.uv + wob * U.stockWeave / max(U.resolution, vec2f(1.0));

  var c = tex2(picture, uv).rgb;
  var grey: f32;
  if (U.stockType == 4) {
    /*
      Mono prints Kodak TRI-X Reversal 7266 directly from linear scene light
      before anything bends it (PLAN 52-10b). Clear film base (Dmin) maps to
      screen white 1.0. Because grain, gate and the return below work in display
      values (and Physical decodes back before the finish encodes once at
      1/2.2), physDisplay here only hands the screen light into that shared tail.
    */
    let lin = select(physLight(c), max(c, vec3f(0.0)), physicalOn());
    let expo = dot(lin, vec3f(0.2126, 0.7152, 0.0722));
    let logH = log2(max(expo, 1e-10)) * 0.3010299956639812 + (${TRIX_7266_EXPOSURE_SHIFT.toFixed(3)});
    let trans = pow(10.0, -(trix7266Density(logH) - ${TRIX_7266_DMIN.toFixed(3)}));
    c = physDisplay(vec3f(trans));
    grey = c.g;
  } else {
    let s = stockOf(U.stockType);
    /*
      The stock's numbers (lift, the curve's toe and shoulder, its gamma) were
      set on display values, so on Physical the light is encoded for them
      without a clamp and decoded after (PLAN 52-2). What that changes is what
      the curve is given: a highlight at four lamps arrives at 1.88 and rides
      the shoulder, which is what the shoulder was written for and never saw
      (the display cut everything at 1 before it).
    */
    if (physicalOn()) { c = physDisplay(c * ${PHYSICAL_EXPOSURE.toFixed(4)}); }

    // The dyes: a per-channel crossover is what a stock's cast actually is.
    c = (c + s.lift) * s.gain;
    c = vec3f(curve(c.r, s.toe, s.shoulder), curve(c.g, s.toe, s.shoulder), curve(c.b, s.toe, s.shoulder));
    c = pow(max(c, vec3f(0.0)), vec3f(s.gamma));
    grey = dot(c, vec3f(0.299, 0.587, 0.114));
    c = mix(vec3f(grey), c, s.sat);
  }

  /*
    Grain, heaviest in the mid-tones.

    Colour film has three dye layers, each with its own clumps, so it rolls one
    random number per channel and reads as colour speckle. Black-and-white film
    (Mono, stockType 4) holds one silver image, so a single clump stops red,
    green and blue alike: it reuses the first draw across all three channels,
    keeping the same per-channel strength as the colour stocks rather than
    averaging the three (which would cut the rms by sqrt(3)). Using select keeps
    every colour stock's bytes identical. The toe and the shoulder have less dye
    or silver to clump, so the weight peaks in the middle of the curve.
  */
  if (U.stockGrain > 0.001) {
    let cell = max(U.stockGrainSize, 1.0);
    let g = vec2u(in.uv * U.resolution / cell);
    let weight = 4.0 * grey * (1.0 - grey);
    let nr = fxRand(g, U.stockFrame, U.seed) - 0.5;
    let rgb = vec3f(
      nr,
      fxRand(g + vec2u(101u, 0u), U.stockFrame, U.seed ^ 0x9e37u) - 0.5,
      fxRand(g + vec2u(0u, 211u), U.stockFrame, U.seed ^ 0x85ebu) - 0.5);
    let n = select(rgb, vec3f(nr), U.stockType == 4);
    c = c + n * U.stockGrain * 0.28 * weight;
  }

  /*
    The gate's own edge: a rounded rectangle, slightly soft, because a
    projector's aperture is a cut piece of metal and not the screen.
  */
  if (U.stockGate > 0.001) {
    let d = abs(in.uv - 0.5) * 2.0;
    let r = 0.12;
    let corner = length(max(d - (1.0 - r), vec2f(0.0))) / r;
    let edge = max(max(d.x, d.y), corner);
    c = c * mix(1.0, smoothstep(1.0, 1.0 - 0.06 - 0.05 * U.stockGate, edge), U.stockGate);
  }

  // A fade between the picture and the photograph of it, in whatever the picture holds (light on Physical).
  /*
    On Physical the photograph is a print, already through the stock's own
    curve, and the share of the picture left unphotographed takes the
    finish's curve here, so that what leaves this pass is all of one kind
    (light the screen can show) and the finish only encodes it
    (a negative lightModel: shownOf, physicalLight.ts).
  */
  let plain = tex2(picture, in.uv).rgb;
  if (physicalOn()) { return vec4f(mix(tonedOf(plain), physLight(c), amt), 1.0); }
  return vec4f(mix(plain, max(c, vec3f(0.0)), amt), 1.0);
}
`;
