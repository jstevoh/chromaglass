#!/usr/bin/env node
/**
 * The shared optics hold to the laws, and the GPU's twin to the CPU's (PLAN 52-1).
 *
 *   npm run optics      (the lab's adapter: SwiftShader in a cloud session, Metal on a Mac)
 *
 * src/lib/optics.ts is the light-and-lens layer's one copy of each law
 * (Fresnel, Snell, Cauchy, the spectral bands, Airy's thin film, the shaped
 * lights), and src/gpu/wgsl/optics.ts is the same in WGSL. A law can be
 * wrong in a way that still looks fine on one look, which is how the plate
 * came to carry a dozen stand-ins that disagree (PLAN 52, the audit), so
 * each is asked for a property of the physics it can be checked against
 * without trusting the code that computes it:
 *
 *   1. Fresnel: straight on, ((n1 − n2)/(n1 + n2))²; Stokes' reciprocity,
 *      the same share reflected going in as coming out along the refracted
 *      ray; total reflection just past water's critical angle, not before;
 *      at Brewster's angle only the s wave, cos² 2θB / 2.
 *   2. Snell: n1 sin θ1 = n2 sin θ2, the ray stays in its plane of
 *      incidence, goes through to the far side, unit length, and null
 *      exactly when there is no real angle.
 *   3. Cauchy: water and BK7 at the tabulated indices, dispersion the right
 *      way round.
 *   4. The bands: a filter passing everything is white, (1, 1, 1), at every
 *      band count, and a band's own colour is the colour of its wavelengths;
 *      the colour matching is CIE 1931's table and the lamp peaks at Wien's
 *      526.9 nm. Beer–Lambert is e^−2 at σ·m = 2.
 *   5. Thin film: straight on it is lib/filmTable.ts's Airy sum to rounding;
 *      a film of no thickness is the bare interface's Fresnel; a thick film
 *      washes out to the incoherent sum of its two faces; off the normal a
 *      quarter-wave coat is darkest at its own wavelength (the inside path).
 *   6. The film's 16 bands against a 1 nm sum of the same light: within a
 *      tenth of soap's brightest order.
 *   7. The shaped lights: a disc and a ring hit and missed where geometry
 *      says, the edge at half with blur, and a flat water surface under a
 *      disc reflecting Fresnel's 2 per cent of it.
 *   8. The GPU's twin returns the CPU's answer for every function, case for
 *      case, to 1e-4 (f32 against f64), at 8 and 16 bands, each reading its
 *      own band table back; its lights are aimed at chosen radii, so the
 *      cases compare light with light, not nothing with nothing.
 *   9. And it can fail: the WGSL with p-polarisation written as s, and the
 *      film without its band's washing out, each miss line 8.
 */
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const e = (v) => v.toExponential(1);

const out = 'node_modules/.cache/optics-cpu.mjs';
await build({
  stdin: { contents: "export * from './src/lib/optics.ts'; export { filmReflectance as tableReflectance } from './src/lib/filmTable.ts'; export { cie, planck } from './src/lib/filmTable.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const O = await import(`../${out}`);

let seed = 52001;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ── 1. Fresnel ─────────────────────────────────────────────────────────
{
  const w = O.fresnel(1, 1, 1.333), g = O.fresnel(1, 1, 1.5168);
  const ww = ((1.333 - 1) / 2.333) ** 2, gg = ((1.5168 - 1) / 2.5168) ** 2;
  check('Fresnel straight on is ((n1 − n2)/(n1 + n2))²: water 0.0204, BK7 0.0422', Math.abs(w - ww) < 1e-12 && Math.abs(g - gg) < 1e-12, `${w.toFixed(4)}, ${g.toFixed(4)}`);
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const n1 = 1 + rnd() * 0.6, n2 = 1 + rnd() * 0.6, c1 = rnd();
    const s2 = (n1 / n2) ** 2 * (1 - c1 * c1);
    if (s2 >= 1) continue;
    const c2 = Math.sqrt(1 - s2);
    worst = Math.max(worst, Math.abs(O.fresnel(c1, n1, n2) - O.fresnel(c2, n2, n1)));
  }
  check('Stokes: the same share reflected going in and coming back out along the refracted ray', worst < 1e-12, `worst ${e(worst)}`);
  const crit = Math.asin(1 / 1.333);
  const before = O.fresnel(Math.cos(crit - 0.002), 1.333, 1), after = O.fresnel(Math.cos(crit + 0.002), 1.333, 1);
  check("water to air: total reflection just past the critical angle (48.6°), and not just before it", after === 1 && before < 1, `${before.toFixed(3)} at −0.1°, ${after} at +0.1°`);
  /*
    Stokes holds with p written as s, so off the normal Fresnel is held to a
    number that does not come from its own formula: at Brewster's angle,
    tan θB = n2/n1, the p wave is not reflected at all and the refracted ray
    is square to the reflected one, so rs = −sin(θB − θt) = −cos 2θB and the
    unpolarised share is cos² 2θB / 2 (water 0.0391).
  */
  const tb = Math.atan(1.333), brew = O.fresnel(Math.cos(tb), 1, 1.333), brewWant = Math.cos(2 * tb) ** 2 / 2;
  check("at Brewster's angle (53.1° on water) only the s wave reflects: cos² 2θB / 2", Math.abs(brew - brewWant) < 1e-12, `${brew.toFixed(4)} against ${brewWant.toFixed(4)}`);
}

// ── 2. Snell ───────────────────────────────────────────────────────────
{
  let worst = 0, plane = 0, len = 0, nullBad = 0, side = 0;
  for (let k = 0; k < 300; k++) {
    const i = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    const n = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    const n1 = 1 + rnd() * 0.6, n2 = 1 + rnd() * 0.6;
    const sinI = Math.hypot(...cross(i, n));
    const t = O.refract(i, n, n1, n2);
    const tir = (n1 / n2) * sinI > 1;
    if (tir !== (t === null)) { nullBad++; continue; }
    if (!t) continue;
    worst = Math.max(worst, Math.abs(n1 * sinI - n2 * Math.hypot(...cross(t, n))));
    plane = Math.max(plane, Math.abs(dot(t, cross(i, n))));
    len = Math.max(len, Math.abs(Math.hypot(...t) - 1));
    // The sine law, the plane and the length all hold for the ray turned back
    // out the way it came; only this says it went through.
    if (dot(t, n) * dot(i, n) <= 0) side++;
  }
  check('Snell: n1 sin θ1 = n2 sin θ2, in the plane of incidence, through to the far side, unit length, null exactly at total reflection',
    worst < 1e-12 && plane < 1e-12 && len < 1e-12 && nullBad === 0 && side === 0, `sine law ${e(worst)}, plane ${e(plane)}, length ${e(len)}, ${side} turned back, ${nullBad} wrong nulls`);
}

// ── 3. Cauchy ──────────────────────────────────────────────────────────
{
  const W = O.CAUCHY_WATER, G = O.CAUCHY_GLASS;
  const w589 = O.cauchy(W.a, W.b, 589), w400 = O.cauchy(W.a, W.b, 400), w700 = O.cauchy(W.a, W.b, 700), g589 = O.cauchy(G.a, G.b, 589);
  check('Cauchy: water 1.3330 at 589 nm and 1.3435 at 400 (Hale and Querry), BK7 1.5168, blue bent more than red',
    Math.abs(w589 - 1.333) < 0.001 && Math.abs(w400 - 1.3435) < 0.001 && Math.abs(g589 - 1.5168) < 0.001 && w400 > w589 && w589 > w700,
    `${w400.toFixed(4)} / ${w589.toFixed(4)} / ${w700.toFixed(4)}, glass ${g589.toFixed(4)}`);
}

// ── 4. The bands ───────────────────────────────────────────────────────
{
  let worst = 0, hue = true;
  for (const n of [4, 8, 16]) {
    const b = O.bands(n);
    const white = O.bandsToRgb(b, b.nm.map(() => 1));
    worst = Math.max(worst, ...white.map((c) => Math.abs(c - 1)));
    if (n === 16) {
      const blue = b.nm.findIndex((nm) => nm > 440), red = b.nm.findIndex((nm) => nm > 610);
      const cb = b.rgb[blue], cr = b.rgb[red];
      hue = cb[2] > cb[0] && cb[2] > cb[1] && cr[0] > cr[1] && cr[0] > cr[2];
    }
  }
  check('the bands: everything passed is white (1, 1, 1) at 4, 8 and 16 bands (4 stays for smooth spectra such as dye); 450 nm is blue, 620 nm red', worst < 1e-9 && hue, `white off by ${e(worst)}`);
  /*
    White is (1, 1, 1) by the bands' own normalising, whatever the colour
    matching and the lamp return, so the two are held to numbers from
    outside the code: the CIE 1931 2° table at 450, 550 and 600 nm, to 1% of
    each function's peak (the order of the Wyman fit's published error), and
    Wien's law for the lamp, its peak at 2.8978e6 nm·K / 5500 K = 526.9 nm.
  */
  const CIE = [[450, [0.3362, 0.038, 1.7721]], [550, [0.4334, 0.995, 0.0087]], [600, [1.0622, 0.631, 0.0008]]];
  const PEAK = [1.0622, 1.0, 1.7826];
  let cieOff = 0;
  for (const [l, want] of CIE) { const got = O.cie(l); for (let c = 0; c < 3; c++) cieOff = Math.max(cieOff, Math.abs(got[c] - want[c]) / PEAK[c]); }
  let pk = 0, pl = 0;
  for (let l = 400; l < 700; l += 0.1) { const p = O.planck(l, O.LAMP_KELVIN); if (p > pk) { pk = p; pl = l; } }
  const wien = 2.8978e6 / O.LAMP_KELVIN;
  check("the colour matching is CIE 1931's table to 1% of its peaks, and the lamp peaks where Wien's law puts 5500 K", cieOff < 0.01 && Math.abs(pl - wien) < 0.5,
    `worst ${(cieOff * 100).toFixed(2)}% of a peak, lamp at ${pl.toFixed(1)} nm against ${wien.toFixed(1)}`);
}

// ── Beer and Lambert ─────────────────────────────────────────────────────
{
  const two = O.beer(400, 0.005), none = O.beer(-3, 1), back = O.beer(10, -1);
  check('Beer–Lambert: e^−2 through σ·m = 2, and no light made by a negative coefficient or length', Math.abs(two - Math.exp(-2)) < 1e-15 && none === 1 && back === 1,
    `${two.toFixed(5)}, ${none}, ${back}`);
}

// ── 5. Thin film, against the table and the limits ──────────────────────
{
  let table = 0;
  for (let d = 0; d <= 1200; d += 37) for (let nm = 400; nm <= 700; nm += 23) {
    table = Math.max(table, Math.abs(O.filmReflectance(1, 1.33, 1, d, nm, 1, 0) - O.tableReflectance(1, 1.33, 1, d, nm, 1)));
  }
  check("straight on, the film is lib/filmTable.ts's Airy sum (the shader's table), to rounding", table < 1e-12, `worst ${e(table)}`);
  let bare = 0;
  for (let k = 0; k < 100; k++) {
    const c = 0.05 + 0.95 * rnd(), n2 = 1.2 + rnd() * 0.4;
    bare = Math.max(bare, Math.abs(O.filmReflectance(1, 1.47, n2, 0, 400 + 300 * rnd(), c, 25) - O.fresnel(c, 1, n2)));
  }
  check('a film of no thickness is the bare interface: Airy at d = 0 is Fresnel from n0 into n2, at any angle', bare < 1e-12, `worst ${e(bare)}`);
  const r01 = ((1 - 1.33) / 2.33) ** 2, inc = (2 * r01) / (1 + r01);
  let off = 0;
  const seen = [];
  for (const d of [2000, 5000, 20000]) {
    const thick = O.filmRgb(d, 1, 1, 1.33, 1);
    const o = Math.max(...thick.map((c) => Math.abs(c - inc) / inc));
    off = Math.max(off, o);
    seen.push(`${d / 1000} µm ${(o * 100).toFixed(1)}%`);
  }
  /*
    The film's phase off the normal, δ = 4π n1 d cosθ1 / λ with θ1 the angle
    inside the film: nothing above sees it (the table is straight on, a film
    of no thickness has no phase, the thick limit is straight on). An
    anti-reflection coat, n1 = 1.38 on glass of 1.52, is darkest where it is a
    quarter wave along its own inside path, 4 n1 d cosθ1 = λ: cut for 550 nm at
    0°, 45° and 60°, the darkest wavelength must be 550 at each, and straight
    on as dark as ((n0 n2 − n1²)/(n0 n2 + n1²))², 0.0126. With the outside
    angle in the phase, or none, the darkest moves tens of nanometres.
  */
  let qOff = 0, q0 = 0;
  const qSeen = [];
  for (const deg of [0, 45, 60]) {
    const c0 = Math.cos((deg * Math.PI) / 180), n1 = 1.38, n2 = 1.52, c1 = Math.sqrt(1 - (1 - c0 * c0) / (n1 * n1)), d = 550 / (4 * n1 * c1);
    let m = Infinity, ml = 0;
    for (let l = 400; l <= 700; l += 0.05) { const r = O.filmReflectance(1, n1, n2, d, l, c0, 0); if (r < m) { m = r; ml = l; } }
    if (deg === 0) q0 = m;
    qOff = Math.max(qOff, Math.abs(ml - 550));
    qSeen.push(`${deg}° ${ml.toFixed(1)} nm`);
  }
  const qWant = ((1.52 - 1.38 ** 2) / (1.52 + 1.38 ** 2)) ** 2;
  check('off the normal the phase runs along the inside path: a quarter-wave coat is darkest at its 550 nm at 0°, 45° and 60°, and as dark as the textbook says',
    qOff < 0.5 && Math.abs(q0 - qWant) < 1e-6, `${qSeen.join(', ')}; ${q0.toFixed(5)} against ${qWant.toFixed(5)}`);
  check("a thick film (2, 5 and 20 µm) washes out to the incoherent sum of its two faces, 2R/(1 + R), within 2%, not false colours", off < 0.02, `${seen.join(', ')} off ${inc.toFixed(4)}`);
}

// ── 6. Banded film against the fine spectrum ─────────────────────────────
const fineRgb = (() => {
  const w = [];
  for (let l = 380.5; l < 780; l += 1) {
    const s = O.planck(l, O.LAMP_KELVIN), [X, Y, Z] = O.cie(l);
    w.push([l, [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map((c) => c * s)]);
  }
  const tot = [0, 1, 2].map((c) => w.reduce((a, [, v]) => a + v[c], 0));
  return (f) => [0, 1, 2].map((c) => w.reduce((a, [l, v]) => a + (v[c] / tot[c]) * f(l), 0));
})();
let filmErr = 0;
{
  for (let d = 0; d <= 600; d += 10) for (const c of [1, 0.6]) {
    const got = O.filmRgb(d, c, 1, 1.33, 1), want = fineRgb((l) => O.filmReflectance(1, 1.33, 1, d, l, c, 0));
    filmErr = Math.max(filmErr, ...got.map((v, i) => Math.abs(v - want[i])));
  }
}
/*
  Soap reflects at most about 0.16 of the lamp at its brightest order (the
  first-order silver at 150 nm), so this is the error as a share of the
  lamp's white, in linear light. The bar is a tenth of that brightest order,
  0.016: past it a film's hue visibly moves. When this was written 8 bands
  under the anti-aliasing window read 0.022, which is why the film keeps its
  own 16 (lib/optics.ts, FILM_BANDS).
*/
check("the film's 16 bands against a 1 nm sum of the same light, soap to 600 nm, straight on and at 53°: within 0.016 of the lamp",
  filmErr < 0.016, `${filmErr.toFixed(4)}`);

// ── 7. Shaped lights and the specular ─────────────────────────────────────
{
  const disc = { pos: [0, 0, 1], axis: [0, 0, -1], kind: 0, rIn: 0, rOut: 0.1, radiance: [8, 6, 4] };
  const ring = { ...disc, kind: 1, rIn: 0.08, rOut: 0.12 };
  const up = [0, 0, 1];
  const at = (L, x, blur = 0) => O.lightAlong(L, [x, 0, 0], up, blur)[0];
  const ok = at(disc, 0) === 8 && at(disc, 0.15) === 0 && at(ring, 0) === 0 && at(ring, 0.1) === 8 && at(ring, 0.15) === 0
    && Math.abs(at(disc, 0.1, 0.01) - 4) < 1e-9 && Math.abs(at(ring, 0.08, 0.01) - 4) < 1e-9 && O.lightAlong(disc, [0, 0, 0], [0, 0, -1])[0] === 0;
  check('a disc and a ring are hit and missed where the geometry says, half at the edge with blur, nothing behind the ray', ok,
    `disc ${at(disc, 0)}/${at(disc, 0.15)}, ring ${at(ring, 0)}/${at(ring, 0.1)}/${at(ring, 0.15)}, edges ${at(disc, 0.1, 0.01).toFixed(3)}/${at(ring, 0.08, 0.01).toFixed(3)}`);
  const S = { normal: [0, 0, 1], height: 0.002, liquid: 0.002, film: 0, ior: 1.333, filmIor: 1.33 };
  const flat = O.specular(S, [0, 0, -1], [0, 0, 0], disc);
  const filmed = O.specular({ ...S, film: 1e-4 }, [0, 0, -1], [0, 0, 0], disc);
  const F = O.fresnel(1, 1, 1.333);
  check("still water under a disc light mirrors it at Fresnel's 2 per cent, and a vanishing film is the same surface",
    Math.abs(flat[0] - 8 * F) < 1e-12 && Math.max(...filmed.map((v, i) => Math.abs(v - flat[i]))) < 1e-6, `${flat[0].toFixed(4)} of 8, film ${filmed[0].toFixed(4)}`);
}

// ── 8 and 9. The GPU's twin ─────────────────────────────────────────────
const L12 = (L) => [...L.pos, L.kind, ...L.axis, L.rIn, ...L.radiance, L.rOut];
const cases = [], want = [], kinds = [];
const add = (kind, c, w) => { kinds.push(kind); cases.push(c); want.push(w); };
for (let k = 0; k < 40; k++) {
  const n1 = 1 + rnd() * 0.6, n2 = 1 + rnd() * 0.6, c = rnd();
  add('Fresnel', [0, c, n1, n2], [O.fresnel(c, n1, n2)]);
}
for (let k = 0; k < 40; k++) {
  const i = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), n = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
  const n1 = 1 + rnd() * 0.6, n2 = 1 + rnd() * 0.6;
  const k2 = 1 - (n1 / n2) ** 2 * (1 - dot(i, n) ** 2);
  if (Math.abs(k2) < 1e-3) continue; // f32 cannot say which side of the critical angle this is
  const t = O.refract(i, n, n1, n2);
  add('Snell', [1, ...i, ...n, n1, n2], t ? [...t, 1] : [0, 0, 0, 0]);
}
for (let k = 0; k < 40; k++) {
  const n0 = 1 + rnd() * 0.4, n1 = 1.2 + rnd() * 0.4, n2 = 1 + rnd() * 0.6, d = rnd() * 3000, nm = 400 + rnd() * 300, c = rnd(), bw = [0, 25, 50, 100][k % 4];
  add('thin film', [2, n0, n1, n2, d, nm, c, bw], [O.filmReflectance(n0, n1, n2, d, nm, c, bw)]);
}
const filmCases = [];
for (let k = 0; k < 30; k++) filmCases.push([rnd() * 3000, 0.1 + 0.9 * rnd(), 1, 1.25 + rnd() * 0.25, 1 + rnd() * 0.5]);
/*
  Rays aimed, not thrown: random rays at a light mostly miss it, and a twin
  that returns nothing for every light would agree with the CPU's nothing.
  So each ray is aimed at a point picked in advance on the light's plane, at
  a radius in the disc, on each edge and a blur's width either side of it,
  in a ring's hole and its band, and outside; and the specular cases set
  the surface's normal to the half vector between the view and such a
  point, so the mirror image lands where it was aimed. The count of lit
  cases is part of the check.
*/
const perp = (a) => unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
const aimAt = (L, o, r) => {
  const u = perp(L.axis), p = L.pos.map((v, i) => v + r * u[i]);
  const d = unit(p.map((v, i) => v - o[i]));
  return d;
};
const radii = (L, w) => L.kind
  ? [0.5 * L.rIn, L.rIn - w, L.rIn, L.rIn + w, 0.5 * (L.rIn + L.rOut), L.rOut - w, L.rOut, L.rOut + w, 1.5 * L.rOut]
  : [0, 0.5 * L.rOut, L.rOut - w, L.rOut, L.rOut + w, 1.5 * L.rOut];
let lit = { disc: 0, ring: 0, specular: 0 };
for (let k = 0; k < 8; k++) {
  const L = { pos: [rnd() - 0.5, rnd() - 0.5, 0.5 + rnd()], axis: unit([0.3 * (rnd() - 0.5), 0.3 * (rnd() - 0.5), -1]), kind: k % 2, rIn: 0.05 + 0.05 * rnd(), rOut: 0, radiance: [1 + rnd() * 9, 1 + rnd() * 9, 1 + rnd() * 9] };
  L.rOut = L.rIn + 0.08 + 0.1 * rnd(); // a band wider than two blur widths, so its edges do not meet
  const o = [rnd() - 0.5, rnd() - 0.5, 0], blur = 0.005 + rnd() * 0.015;
  const t = Math.hypot(...L.pos.map((v, i) => v - o[i]));
  for (const r of radii(L, blur * t)) {
    const d = aimAt(L, o, r), w = O.lightAlong(L, o, d, blur);
    if (w[0] > 0.99 * L.radiance[0]) lit[L.kind ? 'ring' : 'disc']++;
    add('light along a ray', [4, ...L12(L), ...o, ...d, blur], w);
  }
}
for (let k = 0; k < 40; k++) {
  const L = { pos: [0.4 * (rnd() - 0.5), 0.4 * (rnd() - 0.5), 0.3 + rnd() * 0.3], axis: [0, 0, -1], kind: k % 3 === 0 ? 1 : 0, rIn: 0.03, rOut: 0.08 + 0.1 * rnd(), radiance: [1 + rnd() * 19, 1 + rnd() * 19, 1 + rnd() * 19] };
  const view = unit([0.3 * (rnd() - 0.5), 0.3 * (rnd() - 0.5), -1]), blur = 0.005 + rnd() * 0.02;
  const at = [0.2 * (rnd() - 0.5), 0.2 * (rnd() - 0.5), rnd() * 0.004];
  const target = aimAt(L, at, L.kind ? 0.5 * (L.rIn + L.rOut) : (k % 4) * 0.16 * L.rOut);
  const normal = unit(target.map((v, i) => v - view[i]));
  const S = { normal, height: at[2], liquid: rnd() * 0.004, film: k % 2 ? rnd() * 1200 : 0, ior: 1.33 + rnd() * 0.2, filmIor: 1.33 };
  const w = O.specular(S, view, at, L, blur);
  if (w[0] > 0) lit.specular++;
  add('specular', [5, ...S.normal, S.height, S.liquid, S.film, S.ior, S.filmIor, ...view, ...at, ...L12(L), blur], w);
}
for (let k = 0; k < 10; k++) {
  const sigma = [rnd() * 2000, rnd() * 2000, k % 3 ? rnd() * 2000 : -50], m = k % 4 ? rnd() * 0.003 : -0.001;
  add('Beer', [8, ...sigma, m], [0, 1, 2].map((c) => O.beer(sigma[c], m)));
}
add('constants', [9], [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, O.CAUCHY_OIL.a, O.CAUCHY_OIL.b]);
/*
  Fully lit, by the geometry: a disc at its centre, half its radius and a
  blur inside its edge (3 of 6 radii), a ring a blur inside each edge and
  midway (3 of 9), and every specular, aimed well inside its light.
*/
check('the twin\'s lights are aimed: the rays the geometry puts fully inside a disc or a ring are fully lit, and every specular sees its light',
  lit.disc === 12 && lit.ring === 12 && lit.specular === 40, `${lit.disc} of 24 disc rays (12 inside), ${lit.ring} of 36 ring rays (12 inside), ${lit.specular} of 40 speculars lit`);
for (let k = 0; k < 10; k++) {
  const a = 1.3 + rnd() * 0.3, b = 2000 + rnd() * 4000, nm = 380 + rnd() * 400;
  add('Cauchy', [6, a, b, nm], [O.cauchy(a, b, nm)]);
}

const compare = (got, n) => {
  const worst = {};
  for (let k = 0; k < cases.length; k++) {
    const w = want[k];
    const g = got[k];
    const err = Math.max(...w.map((v, i) => Math.abs(v - g[i]) / Math.max(1, Math.abs(v))));
    worst[kinds[k]] = Math.max(worst[kinds[k]] ?? 0, err);
  }
  return worst;
};

const { page, close } = await openLab({ entry: 'scripts/optics-entry.ts' });
try {
  const fmt = (w) => Object.entries(w).map(([k, v]) => `${k} ${e(v)}`).join(', ');
  let allOk = true, line = [];
  for (const n of [8, 16]) {
    const got = await page.evaluate(([c, n]) => window.optics.run(c, n), [cases, n]);
    if (typeof got === 'string') { check(`the WGSL twin compiles at ${n} bands`, false, got); allOk = false; continue; }
    const worst = compare(got, n);
    const fgot = await page.evaluate(([c, n]) => window.optics.run(c.map((f) => [3, ...f]), n), [filmCases, n]);
    let fw = 0;
    for (let k = 0; k < filmCases.length; k++) {
      const [d, c, n0, n1, n2] = filmCases[k];
      const w = O.filmRgb(d, c, n0, n1, n2);
      fw = Math.max(fw, ...w.map((v, i) => Math.abs(v - fgot[k][i])));
    }
    worst['film colour'] = fw;
    /*
      The band table is the one thing the band count changes (the film keeps
      its own 16), so each leg reads its own table back: every band's weight
      and centre, and the count, width and glass's constants.
    */
    const B = O.bands(n), bandCases = [...B.rgb.map((_, i) => [7, i]), [10]];
    const bgot = await page.evaluate(([c, n]) => window.optics.run(c, n), [bandCases, n]);
    let bw = 0;
    B.rgb.forEach((w, i) => { bw = Math.max(bw, ...[...w, B.nm[i]].map((v, c) => Math.abs(v - bgot[i][c]) / Math.max(1, Math.abs(v)))); });
    const tail = bgot[n], tw = [O.CAUCHY_GLASS.a, O.CAUCHY_GLASS.b, n, B.width];
    bw = Math.max(bw, ...tw.map((v, c) => Math.abs(v - tail[c]) / Math.max(1, Math.abs(v))));
    worst[`${n} bands' table`] = bw;
    const ok = Object.values(worst).every((v) => v < 1e-4);
    allOk &&= ok;
    line.push(`${n} bands: ${fmt(worst)}`);
  }
  check('the GPU twin gives the CPU\'s answer for every function, case for case, within 1e-4, at 8 and 16 bands', allOk, line.join(' | '));

  const mutants = [
    ['p-polarisation written as s', ['let rp = (n1 * cosT - n2 * c) / (n1 * cosT + n2 * c);', 'let rp = (n1 * c - n2 * cosT) / (n1 * c + n2 * cosT);']],
    ["the film without its band's washing out", ['return inc + vis * (coh - inc);', 'return coh;']],
  ];
  for (const [name, m] of mutants) {
    const got = await page.evaluate(([c, n, m]) => window.optics.run(c, n, m), [cases, 8, m]);
    const caught = typeof got === 'string' ? `not run: ${got}` : (Object.values(compare(got, 8)).some((v) => v >= 1e-4) ? 'caught' : 'missed');
    check(`and it can fail: ${name} misses the twin`, caught === 'caught', caught);
  }
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
