/**
 * The shared optics in WGSL (PLAN 52-1): the twin of src/lib/optics.ts,
 * which says why each law is the way it is; read that first. This file
 * only writes the same laws for the GPU, and `npm run optics` holds the two
 * to each other on the adapter, case for case, to 1e-4.
 *
 * `opticsWgsl(bands)` returns the module for a band count (8 or 16; the
 * quality tiers in PLAN 52). The band weights are computed on the CPU, once,
 * by the same code the twin uses, and written into the source as constants,
 * so the GPU's colour of a spectrum is the CPU's by construction and the
 * check only has to catch a law written differently.
 *
 * Functions (all radiance linear, never clipped; lengths in metres, film
 * thickness and wavelength in nm; directions unit vectors, z up):
 *   optFresnel(cosI, n1, n2) -> f32        unpolarised, exact, 1 past critical
 *   optRefract(i, n, n1, n2) -> vec4f      xyz the direction, w 0 on total internal reflection
 *   optCauchy(a, b, nm) -> f32             with CAUCHY_WATER, CAUCHY_OIL, CAUCHY_GLASS (vec2f a, b)
 *   optFilmReflect(n0, n1, n2, dNm, nm, cosI, bandNm) -> f32
 *   optFilmRgb(dNm, cosI, n0, n1, n2) -> vec3f   the film's reflected light, always over FILM_BANDS (16)
 *   optBandRgb(i) -> vec3f, optBandNm(i) -> f32  each band's weight and centre, OPTICS_BANDS of them
 *   optBeer(sigma, metres) -> vec3f
 *   optLightAlong(L, o, d, blur) -> vec3f  a disc or ring light seen along a ray
 *   optSpecular(S, view, at, L, blur) -> vec3f  a surface's mirror image of a light
 */
import { type Bands, bands, FILM_BANDS, CAUCHY_WATER, CAUCHY_OIL, CAUCHY_GLASS } from '../../lib/optics';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** 8 or 16: `npm run optics` measured 4 bands 0.046 of the lamp off a soap film's colour, three times its bar. */
export type OpticsBands = 8 | 16;

export function opticsWgsl(n: OpticsBands = 8): string {
  const b = bands(n), fb = bands(FILM_BANDS);
  const list = (x: Bands) => x.rgb.map((w) => `vec3f(${f(w[0])}, ${f(w[1])}, ${f(w[2])})`).join(',\n    ');
  return /* wgsl */ `
const OPTICS_BANDS: u32 = ${n}u;
const OPTICS_BAND_WIDTH: f32 = ${f(b.width)};
const OPTICS_BAND_LO: f32 = ${f(b.nm[0])};
const OPTICS_FILM_BANDS: u32 = ${FILM_BANDS}u;
const OPTICS_FILM_WIDTH: f32 = ${f(fb.width)};
const OPTICS_FILM_LO: f32 = ${f(fb.nm[0])};
const CAUCHY_WATER = vec2f(${f(CAUCHY_WATER.a)}, ${f(CAUCHY_WATER.b)});
const CAUCHY_OIL = vec2f(${f(CAUCHY_OIL.a)}, ${f(CAUCHY_OIL.b)});
const CAUCHY_GLASS = vec2f(${f(CAUCHY_GLASS.a)}, ${f(CAUCHY_GLASS.b)});

struct OpticsSurface { normal: vec3f, height: f32, liquid: f32, film: f32, ior: f32, filmIor: f32 }
struct OpticsLight { pos: vec3f, kind: f32, axis: vec3f, rIn: f32, radiance: vec3f, rOut: f32 }

fn optBandRgb(i: u32) -> vec3f {
  var w = array<vec3f, ${n}>(
    ${list(b)});
  return w[i];
}
fn optBandNm(i: u32) -> f32 { return OPTICS_BAND_LO + OPTICS_BAND_WIDTH * f32(i); }
fn optFilmBandRgb(i: u32) -> vec3f {
  var w = array<vec3f, ${FILM_BANDS}>(
    ${list(fb)});
  return w[i];
}

fn optCauchy(a: f32, b: f32, nm: f32) -> f32 { return a + b / (nm * nm); }

fn optFresnel(cosI: f32, n1: f32, n2: f32) -> f32 {
  let c = clamp(cosI, 0.0, 1.0);
  let eta = n1 / n2;
  let sin2T = eta * eta * (1.0 - c * c);
  if (sin2T >= 1.0) { return 1.0; }
  let cosT = sqrt(1.0 - sin2T);
  let rs = (n1 * c - n2 * cosT) / (n1 * c + n2 * cosT);
  let rp = (n1 * cosT - n2 * c) / (n1 * cosT + n2 * c);
  return 0.5 * (rs * rs + rp * rp);
}

fn optRefract(i: vec3f, n: vec3f, n1: f32, n2: f32) -> vec4f {
  var m = n;
  var c = -dot(i, n);
  if (c < 0.0) { m = -n; c = -c; }
  let eta = n1 / n2;
  let k = 1.0 - eta * eta * (1.0 - c * c);
  if (k < 0.0) { return vec4f(0.0); }
  return vec4f(eta * i + (eta * c - sqrt(k)) * m, 1.0);
}

fn optAiryBand(r01: f32, r12: f32, cosD: f32, vis: f32) -> f32 {
  let A = r01 * r01 + r12 * r12;
  let B = 1.0 + r01 * r01 * r12 * r12;
  let x = 2.0 * r01 * r12;
  let coh = (A + x * cosD) / (B + x * cosD);
  let inc = 1.0 + (A - B) / sqrt(B * B - x * x);
  return inc + vis * (coh - inc);
}

fn optFilmReflect(n0: f32, n1: f32, n2: f32, dNm: f32, nm: f32, cosI: f32, bandNm: f32) -> f32 {
  let c0 = clamp(cosI, 0.0, 1.0);
  let s0 = 1.0 - c0 * c0;
  let s1 = n0 * n0 * s0 / (n1 * n1);
  let s2 = n0 * n0 * s0 / (n2 * n2);
  if (s1 >= 1.0 || s2 >= 1.0) { return 1.0; }
  let c1 = sqrt(1.0 - s1);
  let c2 = sqrt(1.0 - s2);
  let delta = 4.0 * 3.14159265 * n1 * max(dNm, 0.0) * c1 / nm;
  let spread = delta * bandNm / (2.0 * nm);
  let vis = exp(-0.5 * spread * spread);
  let cd = cos(delta);
  let a01 = (n0 * c0 - n1 * c1) / (n0 * c0 + n1 * c1);
  let b01 = (n1 * c0 - n0 * c1) / (n1 * c0 + n0 * c1);
  let a12 = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2);
  let b12 = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
  return 0.5 * (optAiryBand(a01, a12, cd, vis) + optAiryBand(b01, b12, cd, vis));
}

fn optFilmRgb(dNm: f32, cosI: f32, n0: f32, n1: f32, n2: f32) -> vec3f {
  var o = vec3f(0.0);
  for (var i = 0u; i < OPTICS_FILM_BANDS; i++) {
    o += optFilmBandRgb(i) * optFilmReflect(n0, n1, n2, dNm, OPTICS_FILM_LO + OPTICS_FILM_WIDTH * f32(i), cosI, OPTICS_FILM_WIDTH);
  }
  return o;
}

fn optBeer(sigma: vec3f, metres: f32) -> vec3f { return exp(-max(sigma, vec3f(0.0)) * max(metres, 0.0)); }

fn optLightAlong(L: OpticsLight, o: vec3f, d: vec3f, blur: f32) -> vec3f {
  let den = dot(d, L.axis);
  if (abs(den) < 1e-6) { return vec3f(0.0); }
  let t = dot(L.pos - o, L.axis) / den;
  if (t <= 0.0) { return vec3f(0.0); }
  let p = o + t * d - L.pos;
  let r = length(p - dot(p, L.axis) * L.axis);
  let w = max(blur * t, 1e-6);
  let outer = 1.0 - smoothstep(L.rOut - w, L.rOut + w, r);
  let inner = select(1.0, smoothstep(L.rIn - w, L.rIn + w, r), L.kind > 0.5);
  return L.radiance * (outer * inner);
}

fn optSpecular(S: OpticsSurface, view: vec3f, at: vec3f, L: OpticsLight, blur: f32) -> vec3f {
  let cosI = max(0.0, -dot(view, S.normal));
  let seen = optLightAlong(L, at, reflect(view, S.normal), blur);
  if (S.film > 0.0) { return seen * optFilmRgb(S.film, cosI, 1.0, S.filmIor, S.ior); }
  return seen * optFresnel(cosI, 1.0, S.ior);
}
`;
}
