/**
 * The camera in WGSL (docs/webgpu-plan.md, P3), twin of the GLSL in
 * `src/lib/cameraPass.ts`.
 *
 * The two have to take the same photograph: `npm run camera` runs both over
 * the same scene, the same aux attachment and the same uniforms and compares
 * the frames. Read the GLSL for why a line is the way it is — the comments
 * here cover only what the port changes.
 *
 * What the port changes:
 * - Sampling is always `textureSampleLevel(t, samp, uv, 0.0)`. The disc and
 *   the bloom ring sample inside per-pixel branches, where WGSL forbids the
 *   implicit derivatives `textureSample` needs.
 * - The uniforms are one buffer, `U`, generated from `cameraFields.ts`.
 * - `gl_FragCoord` is `U.resolution.y - pos.y`: WebGPU counts framebuffer
 *   rows down where GL counts them up, and the dither hashes that coordinate,
 *   so counting it the other way would be a different dither on every pixel.
 *   The uv needs no such correction — the vertex stage leaves it as the
 *   GLSL's, and the frame simply comes out of memory the other way up.
 */

import { CAMERA_STRUCT } from './cameraFields';
import { LIGHT_WGSL } from './plateLight';
import { PHYSICAL_EXPOSURE, PHYSICAL_WGSL } from './physicalLight';
import { AUX_HEIGHT_MAX_MM } from '../../lib/lens';

const fLit = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

/**
 * Physical camera sensor parameters (PLAN 52-10): photon counting (Poisson
 * shot noise, scaled by exposure) and Gaussian read noise in linear light
 * before any tone curve or display gamma.
 *
 * At the default `U.grain = 0.6` and `PHYSICAL_EXPOSURE = 1`, one lamp unit
 * corresponds to 6000 photoelectrons (`SENSOR_BASE_ELECTRONS / 0.6`, a
 * 48,000-electron full well at `TONE_WHITE = 8` lamps), with 1.5 e- of
 * Gaussian read noise.
 *
 * The sensor hands on light with its mean kept: whatever a pixel received is
 * what the camera passes on, on average, at every level. 52-10's first build
 * (#1683) held black with a 3 e- black pedestal and an sRGB-style toe in
 * light, `pow(12.92 (raw - bp), 2.2)` below about 0.01 of the lamp. A toe
 * like that is not the identity: it took 62% of the light at 0.005 of the
 * lamp and all of it under the pedestal, so every dim tail the lens draws
 * lost its light (19ak-65b, 2026-12-18, measured on SwiftShader): the glare
 * veil's share past 0.05 of the frame went from 40.5% to 28.3% of the moved
 * light (glarelight, lab16) and a defocused highlight kept 7.13 of its
 * 8.05 (irisbokeh, lab38, bar 5%). No pointwise function of the noisy count
 * can both crush black and keep the mean at every level (the Poisson family
 * is complete: only the identity is unbiased for all of them), so the noise
 * is held instead: it is drawn in full where the pixel's light is more than
 * `SENSOR_FLOOR_SIGMAS` of its own noise (from about 11 electrons, 0.0018
 * of the lamp, up: every level the photon transfer line in `sensornoise`
 * reads), and under that its size is scaled down to that many sigmas of the
 * light, around the light, so it is still zero-mean and a true black is
 * drawn black (the thin lens's black between its dots stays under 3 of
 * 255). That uses the light the pixel received, which a real sensor does
 * not know: it stands in for a camera's black clip and shadow noise
 * reduction, which hide the read floor in black. The plan item to replace
 * it with a real black-level pipeline is 19ak-65c.
 */
const SENSOR_BASE_ELECTRONS = 3600;
const SENSOR_READ_NOISE_E = 1.5;
const SENSOR_FLOOR_SIGMAS = 3.0;

/**
 * ISO 9358 / measured-lens Glare Spread Function (GSF) parameters (PLAN 38q-1b):
 *   GSF(r) = ((p/2 - 1) / (pi * r0^2)) * (1 + (r / r0)^2)^(-p/2)
 * where r is angular distance in units of frame height.
 * Real multi-element lenses measured per ISO 9358 (Talvala et al. 2007,
 * "Veiling Glare in High Dynamic Range Imaging"; CIE 146 / Spencer et al. 1995)
 * exhibit a tight core (r0 = 0.006 of frame height) and an isotropic power-law
 * tail r^(-p) across the entire field with exponent p = 2.25 (convergent 2D
 * integral since p > 2). Each blurred mip level of the linear-light pyramid
 * contributes a circularly symmetric Gaussian G_sigma(r) whose exact Student-t
 * scale-mixture density over ln(sigma) reproduces GSF(r) seamlessly with zero
 * gaps between taps and exact energy conservation.
 */
export const GLARE_CORE_R = 0.006;
export const GLARE_POWER = 2.25;
/** Gaussian downsample step std in source texels (> Nyquist so every mip is smooth and isotropic). */
export const GLARE_SIGMA_STEP = 2.0;

/** One level's share of the glare law, near levels first and then the far ones (`wgsl/glare.ts` reads it too). */
export const GLARE_WEIGHT_WGSL = /* wgsl */ `
fn glareWeight(m: i32) -> f32 {
  var w = array<f32, 12>(
    U.glareW0.x, U.glareW0.y, U.glareW0.z, U.glareW0.w,
    U.glareW1.x, U.glareW1.y, U.glareW1.z, U.glareW1.w,
    U.glareW2.x, U.glareW2.y, U.glareW2.z, U.glareW2.w,
  );
  return w[m];
}
`;

/** Maximum blurred levels in the glare, near mips and far grids together (they fit 3 vec4f uniform slots). */
export const GLARE_MAX_MIPS = 12;

export const CAMERA_WGSL = /* wgsl */ `
${CAMERA_STRUCT}
${LIGHT_WGSL}
${PHYSICAL_WGSL}
@group(0) @binding(0) var<uniform> U: Camera;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var scene: texture_2d<f32>;   // the plate, drawn
@group(0) @binding(3) var aux: texture_2d<f32>;     // normal.xy (biased), height, bubble mask
@group(0) @binding(4) var glare: texture_2d<f32>;   // linear-light Gaussian mips, the near glare (PLAN 38q-1b)
@group(0) @binding(5) var glareVeil: texture_2d<f32>; // the far glare added up, on a grid wider than the frame (38q-1d)
@group(0) @binding(6) var glareGain: texture_2d<f32>; // one pixel: what the exposure makes good (38q-1d)

fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }

fn sampleScene(uv: vec2f) -> vec3f {
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
  return tex2(scene, uv).rgb;
}

fn loadScene(uv: vec2f, dims: vec2i) -> vec3f {
  let ip = vec2i(floor(uv * vec2f(dims)));
  if (any(ip < vec2i(0)) || any(ip >= dims)) { return vec3f(0.0); }
  return textureLoad(scene, ip, 0).rgb;
}

/*
  Axial colour (PLAN 52-9d, src/lib/lensAxial.ts): red, green and blue each have their own focal
  plane, so one tap is three reads at three radii. The lens holds one iris, so the tap pattern (its
  polygon, its cat's eye) is laid out once at the widest colour's radius and each colour shrinks it
  by its own share, rel. With no axial colour every share is 1 and the picture is the old one.
*/
fn axialPlanes() -> vec3f { return vec3f(U.axialMm.x, 0.0, U.axialMm.y); }
fn widest(coc: vec3f) -> f32 { return max(coc.g, max(coc.r, coc.b)); }

fn gatherIrisTap(uvScene: vec2f, off: vec2f, ca: vec2f, stepScale: vec2f, tap: vec2f, rel: vec3f) -> vec3f {
  let o = tap * stepScale;
  return lightIn(vec3f(
    sampleScene(uvScene + off + ca + o * rel.r).r,
    sampleScene(uvScene + off + o * rel.g).g,
    sampleScene(uvScene + off - ca + o * rel.b).b,
  ));
}

fn lensUndistortNorm(p: vec2f) -> vec2f {
  let rd = length(p);
  if (rd < 1e-6 || (U.k1 == 0.0 && U.k2 == 0.0)) { return p; }
  var ru = rd;
  for (var i = 0; i < 6; i++) {
    let r2 = ru * ru;
    let r4 = r2 * r2;
    let g = ru * (1.0 + U.k1 * r2 + U.k2 * r4) - rd;
    let gp = max(0.1, 1.0 + 3.0 * U.k1 * r2 + 5.0 * U.k2 * r4);
    ru = max(0.0, ru - g / gp);
  }
  return p * (ru / rd);
}

fn camHash(v: u32) -> u32 {
  var h = v * 747796405u + 2891336453u;
  h = ((h >> ((h >> 28u) + 4u)) ^ h) * 277803737u;
  return (h >> 22u) ^ h;
}

fn sensorNextU32(rng: ptr<function, u32>) -> u32 {
  *rng = *rng * 747796405u + 2891336453u;
  let s = *rng;
  let word = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (word >> 22u) ^ word;
}

// Non-zero uniform in (0, 1) so log() never sees 0.
fn sensorRand(rng: ptr<function, u32>) -> f32 {
  return (f32(sensorNextU32(rng) >> 8u) + 0.5) * 5.9604644775390625e-8;
}

fn sensorGauss(rng: ptr<function, u32>) -> f32 {
  let u1 = sensorRand(rng);
  let u2 = sensorRand(rng);
  return sqrt(-2.0 * log(u1)) * cos(6.283185307179586 * u2);
}

// Exact Poisson photon count for mean mu: Knuth inter-arrival product for
// mu < 10, Hormann PTRS transformed rejection for 10 <= mu <= 1e5 (with
// log(mu/k) factored to avoid f32 cancellation), and CLT above 1e5.
fn sensorPoisson(mu: f32, rng: ptr<function, u32>) -> f32 {
  if (mu <= 0.0) { return 0.0; }
  if (mu < 10.0) {
    let lim = exp(-mu);
    var k = 0.0;
    var p = 1.0;
    for (var i = 0; i < 64; i++) {
      p *= sensorRand(rng);
      if (p <= lim) { break; }
      k += 1.0;
    }
    return k;
  }
  if (mu > 1e5) {
    return max(0.0, round(mu + sqrt(mu) * sensorGauss(rng)));
  }
  let b = 0.931 + 2.53 * sqrt(mu);
  let a = -0.059 + 0.02483 * b;
  let invalpha = 1.1239 + 1.1328 / (b - 3.4);
  let vr = 0.9277 - 3.6224 / (b - 2.0);
  for (var it = 0; it < 32; it++) {
    let u = sensorRand(rng) - 0.5;
    let v = sensorRand(rng);
    let us = max(0.5 - abs(u), 1e-6);
    let k = floor((2.0 * a / us + b) * u + mu + 0.43);
    if (k < 0.0) { continue; }
    if (us >= 0.07 && v <= vr) { return k; }
    if (us < 0.013 && v > us) { continue; }
    let lhs = log(v * invalpha / (a / (us * us) + b));
    var rhs = -mu;
    if (k >= 0.5) {
      rhs = k * log(mu / k) + (k - mu) - 0.5 * log(k) - 0.9189385332046727 - 1.0 / (12.0 * k) + 1.0 / (360.0 * k * k * k);
    }
    if (lhs <= rhs) { return k; }
  }
  return round(mu);
}

/*
  One photosite: an exact Poisson count of the light's photoelectrons and a
  signed Gaussian read noise, in light. Where the light is under
  SENSOR_FLOOR_SIGMAS of its own noise (shot and read together), the noise
  about it is scaled to that many sigmas, so the mean stays the light and a
  black pixel stays black; the floor at zero then cuts under 0.2% of draws,
  in the far tail (see SENSOR_FLOOR_SIGMAS above for why the noise is held
  this way and not crushed by a toe).
*/
fn sensorChannel(signal: f32, px: vec2u, ch: u32, tBits: u32, electronsPerLamp: f32) -> f32 {
  var rng = camHash(px.x ^ camHash(px.y ^ camHash(ch ^ camHash(tBits))));
  let mu = signal * electronsPerLamp;
  let photons = sensorPoisson(mu, &rng);
  let readE = ${fLit(SENSOR_READ_NOISE_E)} * sensorGauss(&rng);
  let sigmaE = sqrt(mu + ${fLit(SENSOR_READ_NOISE_E * SENSOR_READ_NOISE_E)});
  let held = clamp(mu / (${fLit(SENSOR_FLOOR_SIGMAS)} * sigmaE), 0.0, 1.0);
  return max(signal + (photons - mu + readE) * held / electronsPerLamp, 0.0);
}

fn hash(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn aces(x: vec3f) -> vec3f {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3f(0.0), vec3f(1.0));
}

const DISC = array<vec2f, 12>(
  vec2f(-0.326, -0.406), vec2f(-0.840, -0.074), vec2f(-0.696,  0.457), vec2f(-0.203,  0.621),
  vec2f( 0.962, -0.195), vec2f( 0.473, -0.480), vec2f( 0.519,  0.767), vec2f( 0.185, -0.893),
  vec2f( 0.507,  0.064), vec2f( 0.896,  0.412), vec2f(-0.322, -0.933), vec2f(-0.792, -0.598));

const DISC48 = array<vec2f, 48>(
  vec2f( 0.1021,  0.0000), vec2f(-0.1303,  0.1194), vec2f( 0.0200, -0.2273), vec2f( 0.1643,  0.2143),
  vec2f(-0.3015, -0.0533), vec2f( 0.2856, -0.1817), vec2f(-0.0955,  0.3554), vec2f(-0.1822, -0.3508),
  vec2f( 0.3953,  0.1444), vec2f(-0.4112,  0.1697), vec2f( 0.1982, -0.4236), vec2f( 0.1465,  0.4670),
  vec2f(-0.4415, -0.2559), vec2f( 0.5180, -0.1139), vec2f(-0.3161,  0.4496), vec2f(-0.0730, -0.5635),
  vec2f( 0.4483,  0.3778), vec2f(-0.6033,  0.0249), vec2f( 0.4401, -0.4379), vec2f(-0.0294,  0.6367),
  vec2f(-0.4187, -0.5018), vec2f( 0.6633,  0.0892), vec2f(-0.5620,  0.3910), vec2f( 0.1536, -0.6826),
  vec2f( 0.3552,  0.6199), vec2f(-0.6944, -0.2215), vec2f( 0.6745, -0.3116), vec2f(-0.2922,  0.6982),
  vec2f(-0.2608, -0.7251), vec2f( 0.6939,  0.3647), vec2f(-0.7708,  0.2032), vec2f( 0.4381, -0.6814),
  vec2f( 0.1394,  0.8110), vec2f(-0.6605, -0.5115), vec2f( 0.8449, -0.0700), vec2f(-0.5840,  0.6313),
  vec2f( 0.0043, -0.8720), vec2f( 0.5939,  0.6547), vec2f(-0.8918, -0.0826), vec2f( 0.7226, -0.5484),
  vec2f(-0.1644,  0.9037), vec2f(-0.4952, -0.7870), vec2f( 0.9075,  0.2487), vec2f(-0.8470,  0.4346),
  vec2f( 0.3347, -0.9028), vec2f( 0.3671,  0.9018), vec2f(-0.8894, -0.4215), vec2f( 0.9506, -0.2931));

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
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}

${GLARE_WEIGHT_WGSL}
// Lateral chromatic shift from the glass's Abbe number (PLAN 31f-1, 52-9d).
fn physicalCa(uvRef: vec2f, off: vec2f) -> vec2f {
  let disp = select(0.0, 1.0 / max(U.abbeV, 1.0), U.caScale > 0.0);
  return (uvRef - 0.5) * (0.5 * U.caScale) + off * (3.0 * disp);
}

// Relative illumination in display units: cos^p(theta) times cat's-eye pupil overlap (PLAN 31f-1, 52-9e).
fn physicalVig(theta: f32, sPupil: f32) -> f32 {
  let cosTerm = select(1.0, pow(max(0.0, cos(theta)), U.cos4Power), U.cos4Power > 0.0);
  var pupil = 1.0;
  if (sPupil > 0.0 && sPupil < 1.0) {
    pupil = (acos(sPupil) - sPupil * sqrt(1.0 - sPupil * sPupil)) * 0.636619772;
  } else if (sPupil >= 1.0) {
    pupil = 0.0;
  }
  return pow(max(0.0, cosTerm * pupil), 1.0 / 2.2);
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let uv = in.uv;
  let aspect = U.resolution.x / max(1.0, U.resolution.y);
  let ax = vec2f(1.0 / aspect, 1.0);            // an offset that is round on screen
  let rad = (uv - 0.5) * vec2f(aspect, 1.0);

  var uvScene = uv;
  var pUndist = vec2f(0.0);
  var col: vec3f;
  var vig = 1.0 - smoothstep(0.45, 1.15, length(rad) * 1.3) * 0.55 * U.vignette;

  if (U.lensMode < 0.5) {
    let a = tex2(aux, uv);
    let n = a.xy * 2.0 - 1.0;
    let h = a.z;
    let bub = a.w;

    // ── Refraction, lateral colour, fall-off & depth of field ───────
    // Under Light = Physical, Classic uses its glass's Abbe lateral colour
    // (52-9d), cos⁴θ fall-off (52-9e), and thin-lens circle of confusion
    // (52-9a: 50 mm f/4 on 36 mm, flat field, aux.z in mm, 48-tap disc) while
    // keeping Light Classic bit for bit.
    let off = n * (h * 0.028 + bub * 0.045) * U.refraction * ax;
    if (physicalOn()) {
      let ca = physicalCa(uv, off);
      let sensorMmPerRad = U.sensorWidthMm / max(aspect, 1.0);
      let theta = atan(length(rad * sensorMmPerRad) / max(1.0, U.focalLengthMm));
      vig = physicalVig(theta, 0.0);

      let zMm = h * ${AUX_HEIGHT_MAX_MM.toFixed(1)};
      let coc3 = abs(zMm - U.focus - axialPlanes()) * U.cocScale;
      let coc = widest(coc3);
      let rel = coc3 / max(coc, 1e-6);
      let r = coc / U.resolution.y;
      // Each colour by its own blur: under a third of a pixel it is sharp, and read between pixels
      // so its bent and fringed edges are smooth; over that it is the disc, on nearest pixels.
      // Reading the disc between pixels widens it by up to a pixel, most of a small one (4 mm off
      // at f/2 and the whole dish: 2.21 px against the law's 1.22, scripts/thinlens.mjs 2), and
      // choosing for all three by the widest would change green the moment Chromatic left 0.
      col = vec3f(sampleScene(uv + off + ca).r, sampleScene(uv + off).g, sampleScene(uv + off - ca).b);
      if (coc >= 0.35) {
        var disc = vec3f(0.0);
        let dims = vec2i(textureDimensions(scene));
        for (var i = 0; i < 48; i++) {
          let o = DISC48[i] * r * ax;
          disc += lightIn(vec3f(loadScene(uv + off + ca + o * rel.r, dims).r, loadScene(uv + off + o * rel.g, dims).g, loadScene(uv + off - ca + o * rel.b, dims).b));
        }
        col = select(col, lightOut(disc / 48.0), coc3 >= vec3f(0.35));
      }
    } else {
      let ca = (off * 0.18 + rad * ax * 0.0035 * length(rad)) * U.chromatic;
      var coc = abs(h - U.focus) * U.aperture * 9.0 + length(rad) * U.aperture * 1.2;
      coc *= 1.0 - bub * 0.5;
      let r = coc / U.resolution.y;

      if (coc < 0.6) {
        col = vec3f(tex2(scene, uv + off + ca).r, tex2(scene, uv + off).g, tex2(scene, uv + off - ca).b);
      } else {
        // A defocused pixel is the mean of the light round it (PLAN 38p, plateLight.ts). lightIn and
        // lightOut are that decode and encode on Classic and nothing on Physical, where the scene is
        // light already (physicalLight.ts, PLAN 52-2).
        col = vec3f(0.0);
        for (var i = 0; i < 12; i++) {
          let o = DISC[i] * r * ax;
          col += lightIn(vec3f(tex2(scene, uv + off + ca + o).r, tex2(scene, uv + off + o).g, tex2(scene, uv + off - ca + o).b));
        }
        col = lightOut(col / 12.0);
      }
    }
  } else {
    // ── Physical lens mapping & Brown-Conrady distortion (PLAN 31f-1, 31f-3) ─
    let sensorMmPerRad = U.sensorWidthMm / max(aspect, 1.0);
    let fMm = max(1.0, U.focalLengthMm);
    let sq = max(U.anamorphicSqueeze, 0.5);
    let pNorm = (rad * sensorMmPerRad) / fMm;
    let pSensorIn = vec2f(pNorm.x / sq, pNorm.y);
    let pUndistSensor = lensUndistortNorm(pSensorIn);
    pUndist = vec2f(pUndistSensor.x * sq, pUndistSensor.y);
    let theta = select(atan(length(pUndistSensor)), min(length(pUndistSensor), 1.55), U.mapping > 0.5);
    var pRect = pUndist;
    if (U.mapping > 0.5) {
      let ru = length(pUndistSensor);
      if (ru > 1e-5) { pRect = pUndist * (tan(theta) / ru); }
    }
    let radScene = pRect * (fMm / sensorMmPerRad);
    uvScene = radScene / vec2f(aspect, 1.0) + 0.5;

    let inFrame = all(uvScene >= vec2f(0.0)) && all(uvScene <= vec2f(1.0));
    let a = select(vec4f(0.5, 0.5, 0.0, 0.0), tex2(aux, clamp(uvScene, vec2f(0.0), vec2f(1.0))), inFrame);
    let n = a.xy * 2.0 - 1.0;
    let zMm = a.z * ${AUX_HEIGHT_MAX_MM.toFixed(1)};
    let bub = a.w;

    let off = n * (a.z * 0.028 + bub * 0.045) * U.refraction * ax;
    let ca = physicalCa(uvScene, off);

    // Depth of field: thin-lens or Scheimpflug tilted focal plane, plus Petzval field curvature.
    let radMm = pUndist * fMm;
    let rImgMm = length(radMm);
    let petzvalCoc = rImgMm * rImgMm * U.petzvalScale;
    let dz = zMm - U.focus - axialPlanes();
    var baseCoc = dz * U.cocScale;
    if (abs(U.tiltRad) > 1e-5 && U.scheimpflugStop > 0.0) {
      let xImg = dot(radMm, U.tiltDir);
      let sinT = sin(U.tiltRad);
      let di = max(fMm * 1.001, U.scheimpflugSi + xImg * sinT);
      let doDist = max(vec3f(1.0), (xImg / max(U.scheimpflugM, 1e-4)) * sinT + (U.scheimpflugSo - dz));
      let maxRes = max(U.resolution.x, U.resolution.y);
      baseCoc = 0.5 * (fMm / U.scheimpflugStop) * di * (1.0 / di + 1.0 / doDist - 1.0 / fMm) * (maxRes / max(U.sensorWidthMm, 1.0));
    }
    let coc3 = abs(baseCoc - petzvalCoc);
    let coc = widest(coc3);
    let rel = coc3 / max(coc, 1e-6);
    let r = coc / U.resolution.y;
    let squeeze = vec2f(1.0 / sq, 1.0);

    // Cat's-eye pupil offset s: clips the pupil radially so off-axis bokeh discs swirl tangentially.
    let sPupil = U.pupilVignette * U.vignette * (length(pUndistSensor) / max(1e-5, U.sensorEdgeTan));

    if (coc < 0.35) {
      col = vec3f(sampleScene(uvScene + off + ca).r, sampleScene(uvScene + off).g, sampleScene(uvScene + off - ca).b);
    } else {
      let radLen = length(rad);
      let useCatseye = sPupil > 0.001 && radLen > 1e-5;
      let sShape = min(sPupil, 0.85);
      let aR = 1.0 - sShape;
      let aT = sqrt(max(0.0, 1.0 - sShape * sShape));
      let er = select(vec2f(1.0, 0.0), rad / radLen, radLen > 1e-5);
      let et = vec2f(-er.y, er.x);
      let stepScale = squeeze * r * ax;
      let blades = i32(round(U.bladeCount));
      col = vec3f(0.0);
      var wSum = 0.0;
      if (blades >= 3) {
        // Partition the regular N-gon into N sectors and each sector into M^2 equal
        // sub-triangles, sampling their centroids in fixed screen orientation after
        // the radial cat's-eye check (so the polygon does not spin with er) to fill
        // the iris cleanly in linear light.
        let mGrid = clamp(i32(ceil(coc * 0.35)), 3, 11);
        let invM = 1.0 / f32(mGrid);
        let dAng = 6.28318530718 / f32(blades);
        for (var s = 0; s < blades; s++) {
          let a0 = f32(s) * dAng;
          let a1 = a0 + dAng;
          let v0 = vec2f(cos(a0), sin(a0));
          let v1 = vec2f(cos(a1), sin(a1));
          for (var i = 0; i < mGrid; i++) {
            for (var j = 0; j < mGrid - i; j++) {
              for (var t = 0; t < 2; t++) {
                if (t == 1 && i + j > mGrid - 2) { break; }
                let sub = select(1.0 / 3.0, 2.0 / 3.0, t == 1);
                let tap = v0 * ((f32(i) + sub) * invM) + v1 * ((f32(j) + sub) * invM);
                var accept = true;
                if (useCatseye) {
                  let ur = dot(tap, er);
                  let ut = dot(tap, et);
                  accept = (abs(ur) + sShape) * (abs(ur) + sShape) + ut * ut <= 1.0001;
                }
                if (accept) {
                  col += gatherIrisTap(uvScene, off, ca, stepScale, tap, rel);
                  wSum += 1.0;
                }
              }
            }
          }
        }
        if (wSum < 0.5) {
          col = gatherIrisTap(uvScene, off, ca, vec2f(0.0), vec2f(0.0), vec3f(1.0));
          wSum = 1.0;
        }
      } else {
        for (var i = 0; i < 48; i++) {
          var tap = DISC48[i];
          var accept = true;
          if (useCatseye) {
            let ur = tap.x * aR;
            let ut = tap.y * aT;
            accept = (abs(ur) + sShape) * (abs(ur) + sShape) + ut * ut <= 1.0001;
            tap = er * ur + et * ut;
          }
          if (accept) {
            col += gatherIrisTap(uvScene, off, ca, stepScale, tap, rel);
            wSum += 1.0;
          }
        }
      }
      col = lightOut(col / max(wSum, 1.0));
    }

    // Relative illumination in linear light: cos^p(theta) times cat's-eye pupil overlap.
    vig = physicalVig(theta, sPupil);
  }

  // ── Bloom ───────────────────────────────────────────────────────
  // Under Light Classic on Classic (lensMode < 0.5 && !physicalOn()), light
  // past 0.55 in display values (0.268 of linear light) adds to the scene so
  // existing looks stay bit-for-bit. Under Light Physical (PLAN 52-2c) or on
  // physical lens types (lensMode >= 0.5, PLAN 38q-1 / 38q-1b), bloom is the
  // lens's own ISO 9358 veiling-glare spread function on linear light with no
  // threshold: separable Gaussians, near ones as mips and far ones on grids
  // wider than the frame, decoded via lightIn before downsampling and weighted by the Student-t scale-mixture of
  // the power-law GSF, conserving energy via mix(L_direct, L_psf, scatter).
  if (U.bloom > 0.001) {
    if (U.lensMode < 0.5 && !physicalOn()) {
      var glow = vec3f(0.0);
      for (var i = 0; i < 8; i++) {
        let ang = f32(i) * 0.7853981634;
        let d = vec2f(cos(ang), sin(ang)) * ax;
        let s1 = lightIn(tex2(scene, uv + d * 0.012).rgb);
        let s2 = lightIn(tex2(scene, uv + d * 0.032).rgb);
        glow += max(s1 - 0.268, vec3f(0.0)) * 0.7 + max(s2 - 0.268, vec3f(0.0)) * 0.4;
      }
      // Only where light past the knee reached this pixel. Under Light Classic
      // lightIn and lightOut are pow 2.2 and its inverse, and Metal's pow does
      // not undo itself to the bit: a pixel with no glow at all came back up
      // to one level off once it was written to 8 bits, so on the Macs the dim
      // slide (all under the knee) moved under bloom where SwiftShader moved
      // nothing, and lenstypes' 38q-1 control went red on every Mac deploy
      // once its Classic render moved to Light Classic (#1655). With no glow
      // the colour is left as it came, which is what "adds the light past the
      // knee" means; a pixel that does take glow is drawn exactly as before.
      if (any(glow > vec3f(0.0))) {
        col = lightOut(lightIn(col) + glow * (U.bloom * 0.14));
      }
    } else {
      let nMips = min(i32(U.glareLevels), ${GLARE_MAX_MIPS});
      if (nMips > 0 && all(uvScene >= vec2f(0.0)) && all(uvScene <= vec2f(1.0))) {
        let lin = lightIn(col);
        var psf = lin * U.glareCore;
        for (var m = 0; m < nMips; m++) {
          psf += textureSampleLevel(glare, samp, uvScene, f32(m)).rgb * glareWeight(m);
        }
        // The far levels, already weighted and summed, read off the middle of
        // a grid wider than the frame; and the exposure that makes good the
        // light they lost past its edge (wgsl/glare.ts, PLAN 38q-1d).
        psf += tex2(glareVeil, (uvScene - 0.5) * U.glareFar.zw / U.glareFar.xy + 0.5).rgb;
        psf *= textureLoad(glareGain, vec2i(0), 0).rgb;
        let scatter = clamp(U.bloom * 0.35, 0.0, 0.85);
        col = lightOut(mix(lin, psf, scatter));
      }
    }
  }

  // ── The sensor ──────────────────────────────────────────────────
  /*
    On Physical the camera counts photons and adds electronic read noise in
    linear light, before the film stock or finish tone curve (PLAN 52-10).
    Mean photoelectrons scale with incident irradiance, exposure and the
    inverse sensor grain gain; each RGB photosite draws an exact Poisson
    photon count plus signed Gaussian read noise, held under a few sigmas of
    the light where the light is dim so the mean is kept and black stays
    black (sensorChannel), and hands on light uncut. Classic stays untouched
    below for bit-exact parity.
  */
  if (physicalOn()) {
    let lin = max(col * pow(max(vig, 0.0), 2.2), vec3f(0.0));
    var sensed = lin;
    if (U.grain > 0.001) {
      let exposure = ${fLit(PHYSICAL_EXPOSURE)};
      let electronsPerLamp = (${fLit(SENSOR_BASE_ELECTRONS)} / max(U.grain, 0.05)) * exposure;
      let px = vec2u(max(floor(uv * U.resolution), vec2f(0.0)));
      let tBits = select(bitcast<u32>(U.time), 0u, U.time == 0.0);
      sensed = vec3f(
        sensorChannel(lin.r, px, 0u, tBits, electronsPerLamp),
        sensorChannel(lin.g, px, 1u, tBits, electronsPerLamp),
        sensorChannel(lin.b, px, 2u, tBits, electronsPerLamp),
      );
    }
    return vec4f(mix(max(tex2(scene, uv).rgb, vec3f(0.0)), sensed, U.amount), 1.0);
  }
  let mapped = aces(col * 1.12);
  col = mix(clamp(col, vec3f(0.0), vec3f(1.0)), mapped, U.filmic);
  col *= vig;
  let luma = dot(col, vec3f(0.299, 0.587, 0.114));
  col += (hash(uv * U.resolution + fract(U.time * 47.3)) - 0.5) * 0.04 * U.grain * (0.15 + 0.85 * smoothstep(0.02, 0.5, luma));

  let plain = tex2(scene, uv).rgb;
  var outc = mix(plain, clamp(col, vec3f(0.0), vec3f(1.0)), U.amount);
  // GL's fragment coordinate, counted up from the bottom row as the GLSL has
  // it, so the dither falls on the same pixels in both.
  let frag = vec2f(in.pos.x, U.resolution.y - in.pos.y);
  let dth = hash(frag) + hash(frag + vec2f(17.31, 5.73)) - 1.0;
  outc += U.dither * dth * step(1.0 / 255.0, max(outc.r, max(outc.g, outc.b))) / 255.0;
  return vec4f(outc, 1.0);
}
`;

/**
 * Separable Gaussian downsample pass for the camera's veiling-glare pyramid
 * (PLAN 38q-1b), for the near half of its levels; the wide half is in
 * wgsl/glare.ts, which can see past the frame (38q-1d). Reads exact texels via textureLoad and decodes Classic
 * display values with lightIn before any averaging (DECODE = 1 on the first
 * horizontal pass from scene) so bilinear interpolation never averages encoded
 * sRGB values. Always rendered with FLIP_Y = -1 to keep scene orientation.
 */
export const GLARE_BLUR_WGSL = /* wgsl */ `
${CAMERA_STRUCT}
${PHYSICAL_WGSL}
@group(0) @binding(0) var<uniform> U: Camera;
@group(0) @binding(1) var src: texture_2d<f32>;

override AXIS: u32 = 0u;
override DECODE: u32 = 0u;
override FLIP_Y: f32 = -1.0;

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
  out.uv = xy * 0.5 + 0.5;
  return out;
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let srcSize = vec2i(textureDimensions(src));
  let center = in.uv * vec2f(srcSize) - 0.5;
  let c = select(center.y, center.x, AXIS == 0u);
  let fixedF = select(center.x, center.y, AXIS == 0u);
  let limit = select(srcSize.y, srcSize.x, AXIS == 0u) - 1;
  let fixedLimit = select(srcSize.x, srcSize.y, AXIS == 0u) - 1;
  let mid = i32(round(c));
  let fixedCoord = clamp(i32(round(fixedF)), 0, fixedLimit);
  let inv2s2 = 0.5 / (${GLARE_SIGMA_STEP.toFixed(1)} * ${GLARE_SIGMA_STEP.toFixed(1)});
  var sum = vec3f(0.0);
  var wSum = 0.0;
  for (var k = -6; k <= 6; k++) {
    let coord = clamp(mid + k, 0, limit);
    let d = f32(mid + k) - c;
    let w = exp(-(d * d) * inv2s2);
    let p = select(vec2i(fixedCoord, coord), vec2i(coord, fixedCoord), AXIS == 0u);
    var tap = textureLoad(src, p, 0).rgb;
    if (DECODE != 0u) { tap = lightIn(tap); } else { tap = max(tap, vec3f(0.0)); }
    sum += tap * w;
    wSum += w;
  }
  return vec4f(sum / wSum, 1.0);
}
`;
