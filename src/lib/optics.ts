/*
  The shared optics (PLAN 52-1): the laws every look's light obeys, written
  once, on the CPU here and in WGSL beside it (src/gpu/wgsl/optics.ts), so
  the two can be held to each other number for number (`npm run optics`).

  Why a module of its own. The audit of 2026-11-28 (PLAN 52, the owner's
  "a cartoon vs. a photograph") found each look carrying its own copy of a
  law, or a stand-in for one: a Fresnel of pow(1 - n.z, 2.2) on the bubble
  film, a Blinn lobe from a fixed corner on the ferrofluid, a cosine rainbow
  for thin film, six hand-weighted colour bands for Spectral Mix, refraction
  as a sideways nudge of texture coordinates. Each was tuned until it looked
  about right on its own look, and none of them agree with each other, which
  is a large part of why the plate reads as drawn: in a photograph every
  highlight is the same light, seen in the same kind of surface, through the
  same lens. So the laws live here, exact where exactness is cheap, and the
  light-and-lens layer (PLAN 52-2 onward) and the foam rebuild draw with them.

  Units, the same everywhere in this file and its WGSL twin:
  - lengths in metres, except thin-film thickness and wavelength in nm;
  - directions as unit vectors in the plate's frame: x, y across the glass,
    z up out of the liquid toward the lamp or the camera;
  - light as linear radiance relative to the lamp's white, never encoded,
    never clipped: a highlight may be 40 times a white wall, and the finish
    (PLAN 52-2) decides what the screen can show of it.
*/

import { cie, planck } from './filmTable';

/* ── Indices ──────────────────────────────────────────────────────────── */

/*
  Cauchy's two-term law, n(λ) = A + B / λ², fitted where each material's
  index is tabulated. Water: 1.3435 at 400 nm, 1.3330 at 589, 1.3311 at 700
  (Hale and Querry 1973); A and B here give 1.3430, 1.3328 and 1.3302, inside
  a thousandth over the visible, which is all a lens of liquid can show. The
  mineral oils a light show uses read 1.47 at 589 with a little more
  dispersion; BK7 crown glass 1.5168. The colour fringe on a drop's edge and
  the spread of a caustic's colours come from these differences, so they are
  physical constants, not looks.
*/
export const CAUCHY_WATER = { a: 1.324, b: 3046 } as const;
export const CAUCHY_OIL = { a: 1.4556, b: 4900 } as const;
export const CAUCHY_GLASS = { a: 1.5046, b: 4200 } as const;

/** The index at `nm` nanometres by Cauchy's law. */
export function cauchy(a: number, b: number, nm: number): number {
  return a + b / (nm * nm);
}

/* ── Fresnel and Snell ────────────────────────────────────────────────── */

/**
 * The share of unpolarised light a smooth interface reflects, going from
 * index n1 into n2 at incidence cosine `cosI` (0..1, measured in n1): the
 * mean of Fresnel's s and p reflectances, exact, and 1 past the critical
 * angle. Schlick's approximation is the usual shortcut; it is within a few
 * per cent for glass in air but wrong by half near water's critical angle
 * from below, which is exactly where a drop's rim lights up, so the exact
 * form is used: it costs a square root.
 */
export function fresnel(cosI: number, n1: number, n2: number): number {
  const c = Math.min(1, Math.max(0, cosI));
  const eta = n1 / n2;
  const sin2T = eta * eta * (1 - c * c);
  if (sin2T >= 1) return 1;
  const cosT = Math.sqrt(1 - sin2T);
  const rs = (n1 * c - n2 * cosT) / (n1 * c + n2 * cosT);
  const rp = (n1 * cosT - n2 * c) / (n1 * cosT + n2 * c);
  return 0.5 * (rs * rs + rp * rp);
}

export type Vec3 = [number, number, number];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The mirror direction of `i` (travelling toward the surface) about the unit normal `n`. */
export function reflect(i: Vec3, n: Vec3): Vec3 {
  const k = 2 * dot(i, n);
  return [i[0] - k * n[0], i[1] - k * n[1], i[2] - k * n[2]];
}

/**
 * Snell's law in three dimensions: the direction `i` (unit, travelling
 * toward the surface) continues into index n2 from n1 across the unit
 * normal `n`, which may face either way. Null past the critical angle (all
 * of it is reflected, and `fresnel` says 1 there too).
 */
export function refract(i: Vec3, n: Vec3, n1: number, n2: number): Vec3 | null {
  let m = n;
  let c = -dot(i, n);
  if (c < 0) { m = [-n[0], -n[1], -n[2]]; c = -c; }
  const eta = n1 / n2;
  const k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  const s = eta * c - Math.sqrt(k);
  return [eta * i[0] + s * m[0], eta * i[1] + s * m[1], eta * i[2] + s * m[2]];
}

/* ── Spectral bands ───────────────────────────────────────────────────── */

/*
  Colour as light carries it is a spectrum; the screen takes three numbers.
  Where the physics is wavelength by wavelength (a dye's absorbance, a thin
  film's interference, a lens's dispersion) the layer works in N bands of
  equal width across 380 to 780 nm and turns them into linear sRGB at the
  end through the eye's response under the lamp: each band's weight is the
  CIE 1931 matching functions times the lamp's black-body power, summed over
  the band, through XYZ to linear sRGB, white-balanced so the lamp's own
  light is white. The weights are normalised so a filter passing everything
  in every band comes out exactly (1, 1, 1): a band count changes how fine
  the colour is, never how bright the plate is. 16 bands on the strongest
  GPUs, 8, 4 on phones (PLAN 52, Quality tiers).
*/
export const SPECTRUM_LO = 380;
export const SPECTRUM_HI = 780;
/** The projector's lamp: a halogen's colour temperature, the same 5500 K the film table is balanced to (lib/filmTable.ts). */
export const LAMP_KELVIN = 5500;

export interface Bands {
  /** How many. */
  n: number;
  /** Each band's centre, nm. */
  nm: number[];
  /** Each band's width, nm. */
  width: number;
  /** Each band's weight into linear sRGB; the columns sum to (1, 1, 1). */
  rgb: Vec3[];
}

const BANDS = new Map<string, Bands>();
/** N equal bands over the visible and their weights under a lamp at `kelvin`. */
export function bands(n: number, kelvin = LAMP_KELVIN): Bands {
  const key = `${n}:${kelvin}`;
  const had = BANDS.get(key);
  if (had) return had;
  const width = (SPECTRUM_HI - SPECTRUM_LO) / n;
  const xyz: Vec3[] = Array.from({ length: n }, () => [0, 0, 0]);
  // 1 nm steps: fine enough that a band's sum is its integral to a part in
  // ten thousand at 16 bands (25 nm each), and it runs once per band count.
  for (let l = SPECTRUM_LO + 0.5; l < SPECTRUM_HI; l += 1) {
    const b = Math.min(n - 1, Math.floor((l - SPECTRUM_LO) / width));
    const s = planck(l, kelvin);
    const [x, y, z] = cie(l);
    xyz[b][0] += s * x; xyz[b][1] += s * y; xyz[b][2] += s * z;
  }
  const rgb: Vec3[] = xyz.map(([X, Y, Z]) => [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ]);
  const tot: Vec3 = [0, 1, 2].map((c) => rgb.reduce((a, w) => a + w[c], 0)) as Vec3;
  for (const w of rgb) for (let c = 0; c < 3; c++) w[c] /= tot[c];
  const out = { n, nm: Array.from({ length: n }, (_, i) => SPECTRUM_LO + width * (i + 0.5)), width, rgb };
  BANDS.set(key, out);
  return out;
}

/** A spectrum given band by band (each a transmission or reflectance, 0 up) as linear sRGB. */
export function bandsToRgb(b: Bands, t: number[]): Vec3 {
  const o: Vec3 = [0, 0, 0];
  for (let i = 0; i < b.n; i++) for (let c = 0; c < 3; c++) o[c] += b.rgb[i][c] * t[i];
  return o;
}

/** Beer and Lambert: the share of light through `metres` of a medium of absorption coefficient `sigma` (1/m). */
export function beer(sigma: number, metres: number): number {
  return Math.exp(-Math.max(0, sigma) * Math.max(0, metres));
}

/* ── Thin film ────────────────────────────────────────────────────────── */

/*
  A film of index n1, d nm thick, between n0 (where the light comes from)
  and n2, reflects by Airy's sum of its two faces. With real indices and the
  phase δ = 4π n1 d cosθ1 / λ,

    R = (r01² + r12² + 2 r01 r12 cos δ) / (1 + r01² r12² + 2 r01 r12 cos δ),

  for each polarisation, s and p, with Fresnel's amplitude coefficients at
  the film's own angles; unpolarised light takes the mean. (lib/filmTable.ts
  has the straight-on form, and the two agree there to rounding: the check
  holds them.)

  A band is not one wavelength. Across a band of width Δλ the phase runs
  over about δ·Δλ/λ, and when that is a turn or more the band's light is an
  even mix of bright and dark orders: the fringes wash out, as a thick
  film's do to the eye, which is why oil on a puddle shows colour and a
  window pane does not. So each band's reflectance is the coherent Airy sum
  at its centre blended toward the fully averaged one by the fringes'
  visibility across the band:

    R = R_inc + V (R(δ) − R_inc),   V = exp(−σ²/2),   σ = δ Δλ / 2λ,

  where R_inc is Airy's sum averaged over a whole period of the phase, in
  closed form 1 + (A − B)/√(B² − x²) for R = (A + x cos δ)/(B + x cos δ), the
  two faces adding as intensities, and σ is the phase's spread over half a
  band: the bands sample the spectrum Δλ apart, so fringes finer than two
  bands cannot be told from coarser ones (Nyquist), and a Gaussian window
  of σ = Δλ/2 is the narrowest that lets none of them through as a false
  colour. Three versions were measured (`npm run optics`): cos δ times the
  box's sinc left a 20 µm film 11 per cent too red at 16 bands through its
  sidelobes and washed out to A/B, not the incoherent sum; a Gaussian with
  the box's own variance (σ = Δλ/√12) still let a 5 µm film alias 23 per
  cent at 16 bands; σ = Δλ/2 holds both within 2 per cent.

  The price of a window that wide is that it smooths a thin film's colour
  too, and 8 bands then miss soap's colours by 0.022 of the lamp, past the
  check's bar. So the film always takes its own 16 bands, whatever the
  tier's band count for smooth spectra like a dye's (FILM_BANDS): it is
  sixteen Airy sums where there is film, which every tier can afford. With the blend, a
  coarse band count cannot alias a thick film into false colours, and a
  band of no width is the exact sum, so straight on it is still the film
  table's to rounding.
*/

function airyBand(r01: number, r12: number, cosD: number, vis: number): number {
  const A = r01 * r01 + r12 * r12, B = 1 + r01 * r01 * r12 * r12, x = 2 * r01 * r12;
  const coherent = (A + x * cosD) / (B + x * cosD);
  const incoherent = 1 + (A - B) / Math.sqrt(B * B - x * x);
  return incoherent + vis * (coherent - incoherent);
}

/** Fresnel amplitude coefficients (s, p) from n1 into n2 at cosines c1 (in n1) and c2 (in n2). */
function amps(n1: number, n2: number, c1: number, c2: number): [number, number] {
  return [(n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2)];
}

/**
 * A thin film's reflectance at one wavelength, unpolarised, with the band's
 * washing out: `dNm` thick, index n1, between n0 and n2, at incidence
 * cosine `cosI` in n0; `bandNm` the band's width (0 for one wavelength).
 * Past total internal reflection at the film's face it reflects all.
 */
export function filmReflectance(n0: number, n1: number, n2: number, dNm: number, nm: number, cosI = 1, bandNm = 0): number {
  const c0 = Math.min(1, Math.max(0, cosI));
  const s0 = 1 - c0 * c0;
  const s1 = (n0 * n0 * s0) / (n1 * n1), s2 = (n0 * n0 * s0) / (n2 * n2);
  if (s1 >= 1 || s2 >= 1) return 1;
  const c1 = Math.sqrt(1 - s1), c2 = Math.sqrt(1 - s2);
  const delta = (4 * Math.PI * n1 * Math.max(0, dNm) * c1) / nm;
  const spread = (delta * bandNm) / (2 * nm);
  const vis = Math.exp(-0.5 * spread * spread);
  const cd = Math.cos(delta);
  const [a01, b01] = amps(n0, n1, c0, c1);
  const [a12, b12] = amps(n1, n2, c1, c2);
  return 0.5 * (airyBand(a01, a12, cd, vis) + airyBand(b01, b12, cd, vis));
}

/** The film's own band count on every tier (above: 8 alias a soap film's colour). */
export const FILM_BANDS = 16;

/** A thin film's reflected light, linear sRGB of the lamp's white (not gained: soap reflects about 0.04 to 0.16). */
export function filmRgb(dNm: number, cosI: number, n0: number, n1: number, n2: number): Vec3 {
  const b = bands(FILM_BANDS);
  return bandsToRgb(b, b.nm.map((nm) => filmReflectance(n0, n1, n2, dNm, nm, cosI, b.width)));
}

/* ── Surfaces and lights ──────────────────────────────────────────────── */

/**
 * What a layer's surface is at one place (PLAN 52-4 writes one per layer;
 * the foam rebuild writes its own): the shape light bounces off and bends
 * through, and what it is made of.
 */
export interface OpticsSurface {
  /** Unit normal, z up out of the liquid. */
  normal: Vec3;
  /** Height of the surface above the lower glass, metres. */
  height: number;
  /** Liquid under the surface, metres (what Beer–Lambert's path runs through). */
  liquid: number;
  /** A thin film on top, nm (0: none, a bare interface). */
  film: number;
  /** The liquid's index (the substrate under the film). */
  ior: number;
  /** The film's own index (soap 1.33, an oil slick 1.47). */
  filmIor: number;
}

/**
 * A light with a shape and a size (PLAN 52-5): a disc (a lamp's bulb seen
 * through its condenser, a softbox) or a ring (a macro ring light), lying in
 * the plane through `pos` square to `axis`, of `radiance` in linear light
 * relative to the lamp's white. A highlight in a curved surface is an image
 * of this shape, which is why a photograph's speculars are discs and rings
 * and our drawn ones were dots.
 */
export interface OpticsLight {
  pos: Vec3;
  axis: Vec3;
  /** 0 a disc (rIn ignored), 1 a ring. */
  kind: 0 | 1;
  rIn: number;
  rOut: number;
  radiance: Vec3;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * The light's radiance seen along the ray from `o` in direction `d`: the ray
 * meets the light's plane, and lands on the disc or the ring or not.
 * `blur` is the ray's own spread in radians (a pixel's footprint, the
 * surface's roughness), which softens the edge by blur times the distance,
 * as a real pixel integrates the light's edge rather than sampling it.
 */
export function lightAlong(L: OpticsLight, o: Vec3, d: Vec3, blur = 0): Vec3 {
  const den = dot(d, L.axis);
  if (Math.abs(den) < 1e-6) return [0, 0, 0];
  const rel: Vec3 = [L.pos[0] - o[0], L.pos[1] - o[1], L.pos[2] - o[2]];
  const t = dot(rel, L.axis) / den;
  if (t <= 0) return [0, 0, 0];
  const p: Vec3 = [o[0] + t * d[0] - L.pos[0], o[1] + t * d[1] - L.pos[1], o[2] + t * d[2] - L.pos[2]];
  const along = dot(p, L.axis);
  const r = Math.hypot(p[0] - along * L.axis[0], p[1] - along * L.axis[1], p[2] - along * L.axis[2]);
  const w = Math.max(blur * t, 1e-6);
  const outer = 1 - smooth(L.rOut - w, L.rOut + w, r);
  const inner = L.kind === 1 ? smooth(L.rIn - w, L.rIn + w, r) : 1;
  const k = outer * inner;
  return [L.radiance[0] * k, L.radiance[1] * k, L.radiance[2] * k];
}

/**
 * A surface's mirror reflection of a light, seen along `view` (unit, from
 * the eye toward the surface) at the point `at`: the light along the
 * reflected ray, times the surface's reflectance, which is Fresnel's for a
 * bare interface and Airy's spectrum where there is a film. Radiance, not
 * clipped.
 */
export function specular(S: OpticsSurface, view: Vec3, at: Vec3, L: OpticsLight, blur = 0): Vec3 {
  const cosI = Math.max(0, -dot(view, S.normal));
  const seen = lightAlong(L, at, reflect(view, S.normal), blur);
  if (S.film > 0) {
    const f = filmRgb(S.film, cosI, 1, S.filmIor, S.ior);
    return [seen[0] * f[0], seen[1] * f[1], seen[2] * f[2]];
  }
  const F = fresnel(cosI, 1, S.ior);
  return [seen[0] * F, seen[1] * F, seen[2] * F];
}
