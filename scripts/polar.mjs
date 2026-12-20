#!/usr/bin/env node
/**
 * Polarised light (PLAN 31p-1): `npm run polar`.
 *
 * What was asked (the owner, 2026-11-14): the colours of the photograph of
 * moulded dishes between polarising sheets (references/still-polarized-dishes),
 * modelled on the real optics. The laws are in lib/polar.ts and the plate
 * computes them per pixel from the solver's flow (gpu/wgsl/platePolar.ts).
 * This holds the feature, not a moment of the plate:
 *
 *   A. The laws, in numbers (node). The plane-sheet law and the quarter-wave
 *      law against Jones matrices multiplied out, case by case. The shader's
 *      sum of three table colours against T integrated wavelength by
 *      wavelength, across retardations, axes, analyser turns and plates (the
 *      linearity the tables rest on, and their 20 nm rows). Nothing retarded
 *      between crossed sheets is black and between parallel ones white;
 *      crossed and parallel add to white at every pixel (complements). The
 *      Michel-Levy order: straw-white near 300 nm, orange near 450, the
 *      first-order red-purple at 550 (green the lowest), blue near 650.
 *      Plane sheets crossed are black along an isoclinic whatever the
 *      retardation; quarter-wave plates crossed are the same at every axis.
 *      Far past the table the orders are a grey of a half. The flow's
 *      stretch: simple shear stretches along 45 degrees at half its rate,
 *      and a turning without stretching (solid rotation) retards nothing.
 *
 *   B. Off is off (the lab, the real shaders). Polarisers at 0 is the plate
 *      to the byte with the analyser, quarter wave and Birefringence moved;
 *      at Polarisers 1 each of those moves the picture.
 *
 *   C. Still is dark. Under grey dye (the open plate at about half, so a gain
 *      error is not hidden by the clip), a plate with no flow is black between
 *      crossed sheets and the open plate between parallel ones.
 *
 *   D. A flow laid by hand and held to the law pixel by pixel. A turning,
 *      made the solver's own by one step: a vortex turning bodily in the
 *      middle and stretched toward the walls. Crossed and parallel add in
 *      light to the open plate at every pixel (this fails without the
 *      encode); every crossed pixel is a colour of the Michel-Levy chart; with
 *      plane sheets the diagonals (stretch along x and y) are black and the
 *      axes (stretch at 45) lit, and turned 45 degrees under the sheets the two
 *      swap (the axis carried to the wall); the vortex's middle moves and is
 *      dark (speed is not stretch). Three broken shaders were run against it,
 *      2026-11-14: no encode, the axis not carried, light from speed; each
 *      goes red.
 *
 *   E. A stirred plate lights in colour between crossed sheets, is black
 *      again at Birefringence 0, and with plane sheets leaves at least twice
 *      the near-black of the quarter-wave plates (the isoclinics).
 *
 *   F. The dish's own frozen stress (PLAN 31p-3, lib/polarDish.ts), a second
 *      retarder in series with the liquid. In numbers: the series law against
 *      the Jones matrices of the two retarders multiplied out, and its nine
 *      weights against the rotations at one wavelength; the shader's nine
 *      table colours against the spectrum while the sum stays in the table;
 *      with the dish retarding nothing it is the liquid's law exactly; along
 *      one axis the two add and across it they subtract. The dish: its
 *      retardation falls as 1/r from the moulding gate, its slow axis is the
 *      hoop, its wall is a high order, nothing outside the rim. Plane sheets
 *      crossed show the dark cross along the sheets through the gate and
 *      quarter-wave plates take it out. In the lab: at Polarisers 0 Dish
 *      Stress changes no byte; on a still plate between crossed quarter-wave
 *      plates each ring is the law's colour at its radius, times the open
 *      plate; plane sheets show the cross, and it stays on the sheets with
 *      the plate turned under them; on a gentle flow with the dish in, each
 *      pixel is the series law with the dish first and both axes on the
 *      wall; and on a laid flow with the dish in, crossed and parallel still
 *      add to the open plate.
 *
 *   F4. Cellophane in the lab (PLAN 31p-3b, section F3 has it in numbers):
 *      one and two layers alone are the one-retarder law at N times
 *      CELLOPHANE_NM at the cellophane's own angle; at the dish ring where
 *      the dish retards one layer, a layer along the dish's hoop adds to it
 *      and a layer across it cancels, on all four axes; a laid flow with the
 *      dish and a layer is the three retarders in series (dish, liquid,
 *      cellophane) and with no dish the two; at 0 layers the angle changes no
 *      byte and at Polarisers 0 the layers change none, each with a control
 *      that the dial does reach the picture elsewhere.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A. The laws ────────────────────────────────────────────────────
const lawsOut = 'node_modules/.cache/polar-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/polar.ts'; export * from './src/lib/polarDish.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
const deg = (d) => (d * Math.PI) / 180;
let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

{
  // Jones calculus, multiplied out: unpolarised light is the mean of two orthogonal inputs.
  const C = (r, i = 0) => ({ r, i });
  const add = (a, b) => C(a.r + b.r, a.i + b.i), mul = (a, b) => C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
  const mm = (A, B) => [0, 1].map((i) => [0, 1].map((j) => add(mul(A[i][0], B[0][j]), mul(A[i][1], B[1][j]))));
  const rot = (t) => [[C(Math.cos(t)), C(-Math.sin(t))], [C(Math.sin(t)), C(Math.cos(t))]];
  const ret = (d, t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(Math.cos(d), Math.sin(d))]]), rot(-t));
  const pol = (t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(0)]]), rot(-t));
  const through = (M) => {
    let s = 0;
    for (const v of [[C(1), C(0)], [C(0), C(1)]]) {
      const o = [add(mul(M[0][0], v[0]), mul(M[0][1], v[1])), add(mul(M[1][0], v[0]), mul(M[1][1], v[1]))];
      s += o[0].r ** 2 + o[0].i ** 2 + o[1].r ** 2 + o[1].i ** 2;
    }
    return s; // of the polariser's half: (mean of the two) / (1/2)
  };
  let worstP = 0, worstQ = 0;
  for (let k = 0; k < 300; k++) {
    const G = rnd() * 2500, th = rnd() * Math.PI, al = rnd() * Math.PI, l = 380 + rnd() * 400, d = (2 * Math.PI * G) / l;
    const plane = through(mm(pol(al), mm(ret(d, th), pol(0))));
    const quarter = through(mm(pol(al), mm(ret(Math.PI / 2, -Math.PI / 4), mm(ret(d, th), mm(ret(Math.PI / 2, Math.PI / 4), pol(0))))));
    worstP = Math.max(worstP, Math.abs(plane - L.polarTransmission(G, th, al, l, 0)));
    worstQ = Math.max(worstQ, Math.abs(quarter - L.polarTransmission(G, th, al, l, 1)));
  }
  check('the plane-sheet law is the Jones matrices multiplied out', worstP < 1e-9, `worst ${worstP.toExponential(1)} over 300 cases`);
  check('and so is the quarter-wave law', worstQ < 1e-9, `worst ${worstQ.toExponential(1)}`);
}
{
  let worst = 0, at = '';
  for (let k = 0; k < 400; k++) {
    const G = rnd() * 2900, th = rnd() * Math.PI, al = rnd() * Math.PI, q = k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : rnd();
    const a = L.polarColour(G, th, al, q), b = L.polarSpectral(G, th, al, q);
    if (a.length !== 3 || b.length !== 3) { worst = Infinity; break; }
    const e = Math.max(...a.map((v, c) => Math.abs(v - b[c])));
    if (!(e <= worst)) { worst = e; at = `G ${G.toFixed(0)} nm`; }
  }
  check("the shader's three table colours are T integrated wavelength by wavelength", worst < 0.02, `worst ${worst.toFixed(4)} (${at})`);
}
{
  const black = [0, 1].every((q) => L.polarColour(0, deg(30), deg(90), q).every((v) => Math.abs(v) < 1e-9));
  const white = [0, 1].every((q) => L.polarColour(0, deg(30), 0, q).every((v) => Math.abs(v - 1) < 1e-9));
  check('nothing retarded is black between crossed sheets and white between parallel ones', black && white);
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const G = rnd() * 2900, th = rnd() * Math.PI, al = rnd() * Math.PI, q = rnd();
    const a = L.polarColour(G, th, al, q), b = L.polarColour(G, th, al + Math.PI / 2, q);
    if (a.length !== 3 || b.length !== 3) { worst = Infinity; break; }
    worst = Math.max(worst, ...a.map((v, c) => Math.abs(v + b[c] - 1)));
  }
  check('a turn of the analyser by 90 degrees gives the complement: the two add to white', worst < 1e-9, `worst ${worst.toExponential(1)}`);
}
{
  const at = (G) => L.polarColour(G, deg(22.5), deg(90), 1);
  const [w, o, r, b] = [300, 450, 550, 650].map(at);
  const f = (c) => c.map((v) => v.toFixed(2)).join(' ');
  check('the Michel-Levy order: near-white at 300 nm, orange at 450, red-purple at 550 (green lowest), blue at 650',
    Math.min(...w) > 0.45 && o[0] > o[1] && o[1] > o[2] && r[1] < r[0] && r[1] < r[2] && b[2] > b[0] && b[2] > b[1],
    `300 [${f(w)}] 450 [${f(o)}] 550 [${f(r)}] 650 [${f(b)}]`);
}
{
  const iso = [200, 550, 1300].every((G) => L.polarColour(G, 0, deg(90), 0).every((v) => Math.abs(v) < 1e-9)
    && L.polarColour(G, deg(90), deg(90), 0).every((v) => Math.abs(v) < 1e-9));
  check('plane sheets crossed are black along an isoclinic (the stretch along a sheet) at any retardation', iso);
  let worst = 0;
  for (const G of [200, 550, 1300]) {
    const a = L.polarColour(G, 0, deg(90), 1);
    if (a.length !== 3) worst = Infinity;
    for (const th of [0.3, 0.9, 1.4, 2.5]) worst = Math.max(worst, ...L.polarColour(G, th, deg(90), 1).map((v, c) => Math.abs(v - a[c])));
  }
  check('quarter-wave plates crossed are the same colour at every axis: no isoclinics', worst < 1e-9, `worst ${worst.toExponential(1)}`);
}
{
  const far = L.polarSpectral(6000, deg(22.5), deg(90), 1), drawn = L.polarColour(6000, deg(22.5), deg(90), 1);
  check('far past the table the orders are a grey of a half, spectrum and shader alike',
    far.every((v) => Math.abs(v - 0.5) < 0.06) && drawn.every((v) => Math.abs(v - 0.5) < 1e-6), `spectrum [${far.map((v) => v.toFixed(3)).join(' ')}]`);
}
{
  const g = 2;
  const [G, th, e] = L.flowRetardation([0, 0], [g, 0], 1);
  check('simple shear stretches along 45 degrees at half its rate', Math.abs(e - g / 2) < 1e-12 && Math.abs(th - Math.PI / 4) < 1e-12 && Math.abs(G - L.BIREF_NM_PER_STRAIN) < 1e-9,
    `e ${e}, axis ${(th * 180 / Math.PI).toFixed(1)}°`);
  const [G2] = L.flowRetardation([0, 3], [-3, 0], 1);
  check('a solid rotation turns the liquid without stretching it, and retards nothing', G2 === 0);
}

// ── F (numbers). The dish and the liquid in series ────────────────
{
  // The same Jones helpers as above, again: the dish (1) is passed first, then the liquid (2).
  const C = (r, i = 0) => ({ r, i });
  const add = (a, b) => C(a.r + b.r, a.i + b.i), mul = (a, b) => C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
  const mm = (A, B) => [0, 1].map((i) => [0, 1].map((j) => add(mul(A[i][0], B[0][j]), mul(A[i][1], B[1][j]))));
  const rot = (t) => [[C(Math.cos(t)), C(-Math.sin(t))], [C(Math.sin(t)), C(Math.cos(t))]];
  const ret = (d, t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(Math.cos(d), Math.sin(d))]]), rot(-t));
  const pol = (t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(0)]]), rot(-t));
  const through = (M) => {
    let s = 0;
    for (const v of [[C(1), C(0)], [C(0), C(1)]]) {
      const o = [add(mul(M[0][0], v[0]), mul(M[0][1], v[1])), add(mul(M[1][0], v[0]), mul(M[1][1], v[1]))];
      s += o[0].r ** 2 + o[0].i ** 2 + o[1].r ** 2 + o[1].i ** 2;
    }
    return s;
  };
  let worstP = 0, worstQ = 0, worstW = 0;
  for (let k = 0; k < 300; k++) {
    const G1 = rnd() * 4000, t1 = rnd() * Math.PI, G2 = rnd() * 2500, t2 = rnd() * Math.PI, al = rnd() * Math.PI, l = 380 + rnd() * 400;
    const d1 = (2 * Math.PI * G1) / l, d2 = (2 * Math.PI * G2) / l;
    const both = mm(ret(d2, t2), ret(d1, t1));
    const plane = through(mm(pol(al), mm(both, pol(0))));
    const quarter = through(mm(pol(al), mm(ret(Math.PI / 2, -Math.PI / 4), mm(both, mm(ret(Math.PI / 2, Math.PI / 4), pol(0))))));
    worstP = Math.max(worstP, Math.abs(plane - L.seriesTransmission(G1, t1, G2, t2, al, l, 0)));
    worstQ = Math.max(worstQ, Math.abs(quarter - L.seriesTransmission(G1, t1, G2, t2, al, l, 1)));
    const q = rnd(), w = L.seriesWeights(t1, t2, al, q);
    const sum = w.k0 + w.kc1 * Math.cos(d1) + w.ks1 * Math.sin(d1) + w.kc2 * Math.cos(d2) + w.ks2 * Math.sin(d2)
      + w.kcp * Math.cos(d1 + d2) + w.kcm * Math.cos(d1 - d2) + w.ksp * Math.sin(d1 + d2) + w.ksm * Math.sin(d1 - d2);
    worstW = Math.max(worstW, Math.abs(sum - L.seriesTransmission(G1, t1, G2, t2, al, l, q)));
  }
  check('dish and liquid in series, plane sheets: the Jones matrices of the two retarders multiplied out', worstP < 1e-9, `worst ${worstP.toExponential(1)} over 300 cases`);
  check('and with the quarter-wave plates', worstQ < 1e-9, `worst ${worstQ.toExponential(1)}`);
  check("and the shader's nine weights are those rotations, at any quarter wave", worstW < 1e-9, `worst ${worstW.toExponential(1)}`);
}
{
  let worst = 0, at = '';
  for (let k = 0; k < 400; k++) {
    const G1 = rnd() * 1700, G2 = rnd() * 1200, t1 = rnd() * Math.PI, t2 = rnd() * Math.PI, al = rnd() * Math.PI, q = k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : rnd();
    const a = L.seriesColour(G1, t1, G2, t2, al, q), b = L.seriesSpectral(G1, t1, G2, t2, al, q);
    if (a.length !== 3 || b.length !== 3) { worst = Infinity; break; }
    const e = Math.max(...a.map((v, c) => Math.abs(v - b[c])));
    if (!(e <= worst)) { worst = e; at = `dish ${G1.toFixed(0)} nm, liquid ${G2.toFixed(0)} nm`; }
  }
  check("in series, the shader's nine table colours are T integrated wavelength by wavelength (the sum inside the table)", worst < 0.02, `worst ${worst.toFixed(4)} (${at})`);
  let worst0 = 0, worstAdd = 0, worstSub = 0;
  for (let k = 0; k < 200; k++) {
    const G1 = rnd() * 1400, G2 = rnd() * 1400, th = rnd() * Math.PI, t2 = rnd() * Math.PI, al = rnd() * Math.PI, q = rnd();
    const d = (a, b) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));
    worst0 = Math.max(worst0, d(L.seriesColour(0, rnd() * Math.PI, G2, t2, al, q), L.polarColour(G2, t2, al, q)));
    worstAdd = Math.max(worstAdd, d(L.seriesColour(G1, th, G2, th, al, q), L.polarColour(G1 + G2, th, al, q)));
    worstSub = Math.max(worstSub, d(L.seriesColour(G1, th, G2, th + Math.PI / 2, Math.PI / 2, q), L.polarColour(Math.abs(G1 - G2), th, Math.PI / 2, q)));
  }
  check("a dish that retards nothing leaves the liquid's own law", worst0 < 1e-9, `worst ${worst0.toExponential(1)}`);
  check('along one axis the two retardations add; across it, between crossed sheets, they subtract',
    worstAdd < 0.01 && worstSub < 0.01, `add ${worstAdd.toExponential(1)}, subtract ${worstSub.toExponential(1)} (the tables' rows)`);
}
{
  const [Gh] = L.dishRetardation(0.5 + 0.125, 0.5, 1), [Gq] = L.dishRetardation(0.5, 0.5 - 0.0625, 1);
  const [, thx] = L.dishRetardation(0.7, 0.5, 1), [, thy] = L.dishRetardation(0.5, 0.7, 1);
  const hoop = (t) => Math.abs(Math.cos(t));
  const [Gw] = L.dishRetardation(0.5 + 0.495, 0.5, 1), [Go] = L.dishRetardation(0.5 + 0.52, 0.5, 1), [Gg] = L.dishRetardation(0.5, 0.5, 1);
  const [Gh2] = L.dishRetardation(0.5 + 0.125, 0.5, 0.5);
  check('the dish: 1/r from the moulding gate, the hoop its slow axis, a high-order wall, nothing past the rim, in proportion to Dish Stress',
    Math.abs(Gq / Gh - 2) < 1e-9 && Math.abs(Gh - L.DISH_STRESS_NM * 2) < 1e-6 && hoop(thx) < 1e-9 && Math.abs(Math.sin(thy)) < 1e-9
      && Math.abs(Gw - L.DISH_WALL_NM) < 1e-6 && Go === 0 && Number.isFinite(Gg) && Gg > 0 && Math.abs(Gh2 - Gh / 2) < 1e-9,
    `half way ${Gh.toFixed(0)} nm, a quarter ${Gq.toFixed(0)}, wall ${Gw.toFixed(0)}, gate ${Gg.toFixed(0)}, outside ${Go}`);
  // Through the dish alone between crossed sheets: on the axes the hoop lies along a sheet (the dark cross), on the diagonals at 45.
  const at = (x, y, q) => { const [G, th] = L.dishRetardation(x, y, 0.5); return Math.max(...L.seriesColour(G, th, 0, 0, Math.PI / 2, q)); };
  const radii = [0.1, 0.18, 0.27, 0.4];
  const axes = radii.flatMap((r) => [at(0.5 + r, 0.5, 0), at(0.5, 0.5 - r, 0)]);
  const diag = radii.map((r) => at(0.5 + r * Math.SQRT1_2, 0.5 + r * Math.SQRT1_2, 0));
  const qa = radii.map((r) => at(0.5 + r, 0.5, 1)), qd = radii.map((r) => at(0.5 + r * Math.SQRT1_2, 0.5 + r * Math.SQRT1_2, 1));
  check('plane sheets crossed show the dish\'s dark cross along the sheets; quarter-wave plates take it out (the rings alone)',
    Math.max(...axes) < 1e-9 && Math.min(...diag) > 0.2 && qa.every((v, i) => Math.abs(v - qd[i]) < 1e-9) && Math.min(...qa) > 0.2,
    `plane: axes ${Math.max(...axes).toExponential(1)}, diagonals ${diag.map((v) => v.toFixed(2)).join(' ')}`);
}

// ── F3 (numbers). Cellophane: a third retarder in series (PLAN 31p-3b) ──
{
  /*
    Cellophane is a stretched film whose slow axis lies along the stretch, so
    each layer retards a fixed CELLOPHANE_NM; Layers stack along one axis
    (the plate's polarSeries3 takes N x CELLOPHANE_NM at Cellophane Angle,
    gpu/wgsl/platePolar.ts) after the dish and the liquid. These lines hold
    the law as #1721 wrote it (lib/polarDish.ts series3*), the way F holds the
    two-retarder one: against Jones matrices multiplied out, wavelength by
    wavelength, and then the shader's 27 weights and table colours against
    that. Then the two things a person sees with cellophane on a light box:
    two layers along one axis are one layer twice as thick (the colour climbs
    the Michel-Levy order), and two equal layers crossed cancel, so between
    crossed sheets the stack is black. And no layers is the two-retarder law
    untouched, whatever the angle, which is what lets Layers 0 be today's look.
  */
  const C = (r, i = 0) => ({ r, i });
  const add = (a, b) => C(a.r + b.r, a.i + b.i), mul = (a, b) => C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
  const mm = (A, B) => [0, 1].map((i) => [0, 1].map((j) => add(mul(A[i][0], B[0][j]), mul(A[i][1], B[1][j]))));
  const rot = (t) => [[C(Math.cos(t)), C(-Math.sin(t))], [C(Math.sin(t)), C(Math.cos(t))]];
  const ret = (d, t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(Math.cos(d), Math.sin(d))]]), rot(-t));
  const pol = (t) => mm(mm(rot(t), [[C(1), C(0)], [C(0), C(0)]]), rot(-t));
  const through = (M) => {
    let s = 0;
    for (const v of [[C(1), C(0)], [C(0), C(1)]]) {
      const o = [add(mul(M[0][0], v[0]), mul(M[0][1], v[1])), add(mul(M[1][0], v[0]), mul(M[1][1], v[1]))];
      s += o[0].r ** 2 + o[0].i ** 2 + o[1].r ** 2 + o[1].i ** 2;
    }
    return s;
  };
  let worstP = 0, worstQ = 0, worstW = 0, worstN = 0;
  for (let k = 0; k < 300; k++) {
    const G1 = rnd() * 4000, t1 = rnd() * Math.PI, G2 = rnd() * 2500, t2 = rnd() * Math.PI, G3 = rnd() * 2000, t3 = rnd() * Math.PI;
    const al = rnd() * Math.PI, l = 380 + rnd() * 400;
    const d1 = (2 * Math.PI * G1) / l, d2 = (2 * Math.PI * G2) / l, d3 = (2 * Math.PI * G3) / l;
    // The light meets the dish first, then the liquid, then the cellophane: R3 R2 R1.
    const all = mm(ret(d3, t3), mm(ret(d2, t2), ret(d1, t1)));
    const plane = through(mm(pol(al), mm(all, pol(0))));
    const quarter = through(mm(pol(al), mm(ret(Math.PI / 2, -Math.PI / 4), mm(all, mm(ret(Math.PI / 2, Math.PI / 4), pol(0))))));
    worstP = Math.max(worstP, Math.abs(plane - L.series3Transmission(G1, t1, G2, t2, G3, t3, al, l, 0)));
    worstQ = Math.max(worstQ, Math.abs(quarter - L.series3Transmission(G1, t1, G2, t2, G3, t3, al, l, 1)));
    worstN = Math.max(worstN, Math.abs(plane - L.seriesNTransmission([[G1, t1], [G2, t2], [G3, t3]], al, l, 0)));
    const q = rnd(), w = L.series3Weights(t1, t2, t3, al, q);
    const c = Math.cos, s = Math.sin;
    const sum = w.k0 + w.kc1 * c(d1) + w.ks1 * s(d1) + w.kc2 * c(d2) + w.ks2 * s(d2) + w.kc3 * c(d3) + w.ks3 * s(d3)
      + w.kcp12 * c(d1 + d2) + w.kcm12 * c(d1 - d2) + w.ksp12 * s(d1 + d2) + w.ksm12 * s(d1 - d2)
      + w.kcp13 * c(d1 + d3) + w.kcm13 * c(d1 - d3) + w.ksp13 * s(d1 + d3) + w.ksm13 * s(d1 - d3)
      + w.kcp23 * c(d2 + d3) + w.kcm23 * c(d2 - d3) + w.ksp23 * s(d2 + d3) + w.ksm23 * s(d2 - d3)
      + w.kcppp * c(d1 + d2 + d3) + w.kcppm * c(d1 + d2 - d3) + w.ksppp * s(d1 + d2 + d3) + w.ksppm * s(d1 + d2 - d3)
      + w.kcpmp * c(d1 - d2 + d3) + w.kcpmm * c(d1 - d2 - d3) + w.kspmp * s(d1 - d2 + d3) + w.kspmm * s(d1 - d2 - d3);
    worstW = Math.max(worstW, Math.abs(sum - L.series3Transmission(G1, t1, G2, t2, G3, t3, al, l, q)));
  }
  check('dish, liquid and cellophane in series, plane sheets: the Jones matrices of the three retarders multiplied out',
    worstP < 1e-9 && worstN < 1e-9, `worst ${worstP.toExponential(1)} over 300 cases (seriesNTransmission ${worstN.toExponential(1)})`);
  check('and with the quarter-wave plates', worstQ < 1e-9, `worst ${worstQ.toExponential(1)}`);
  check("and the shader's 27 weights are those rotations, at any quarter wave", worstW < 1e-9, `worst ${worstW.toExponential(1)}`);
}
{
  const d = (a, b) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));
  let worst = 0, at = '';
  /*
    The sums stay inside the tables (G1 + G2 + G3 up to 2900 nm against
    POLAR_MAX_NM 3000), as F's do: past the last row the shader fades the
    orders to the grey of a half on purpose (A's far line), so there the
    table and the spectrum part by design, not by a fault in the weights.
  */
  for (let k = 0; k < 400; k++) {
    const G1 = rnd() * 1000, G2 = rnd() * 700, G3 = Math.ceil(rnd() * 3) * L.CELLOPHANE_NM, t1 = rnd() * Math.PI, t2 = rnd() * Math.PI, t3 = rnd() * Math.PI;
    const al = rnd() * Math.PI, q = k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : rnd();
    const a = L.series3Colour(G1, t1, G2, t2, G3, t3, al, q), b = L.series3Spectral(G1, t1, G2, t2, G3, t3, al, q);
    if (a.length !== 3 || b.length !== 3) { worst = Infinity; break; }
    const e = d(a, b);
    if (!(e <= worst)) { worst = e; at = `dish ${G1.toFixed(0)} nm, liquid ${G2.toFixed(0)} nm, cellophane ${G3} nm`; }
  }
  check("in series of three, the shader's 27 table colours are T integrated wavelength by wavelength", worst < 0.02, `worst ${worst.toFixed(4)} (${at})`);
  let worst0 = 0, worstTwo = 0, worstAdd = 0, worstCross = 0, worstCrossT = 0;
  for (let k = 0; k < 200; k++) {
    const G1 = rnd() * 1400, t1 = rnd() * Math.PI, G2 = rnd() * 1000, t2 = rnd() * Math.PI, th = rnd() * Math.PI, al = rnd() * Math.PI, q = rnd();
    const N = L.CELLOPHANE_NM;
    worst0 = Math.max(worst0, d(L.series3Colour(G1, t1, G2, t2, 0, rnd() * Math.PI, al, q), L.seriesColour(G1, t1, G2, t2, al, q)));
    // Two layers stacked along one axis, as the light passes them one by one, against one layer twice as thick.
    worstTwo = Math.max(worstTwo, d(L.seriesNSpectral([[N, th], [N, th]], al, q), L.polarSpectral(2 * N, th, al, q)));
    worstAdd = Math.max(worstAdd, d(L.series3Colour(G1, th, 0, 0, 2 * N, th, al, q), L.polarColour(G1 + 2 * N, th, al, q)));
    // Two equal layers crossed between crossed sheets: whatever the wavelength, nothing comes through.
    const l = 380 + rnd() * 400;
    worstCrossT = Math.max(worstCrossT, L.seriesNTransmission([[N, th], [N, th + Math.PI / 2]], Math.PI / 2, l, 0));
    worstCross = Math.max(worstCross, ...L.series3Colour(N, th, 0, 0, N, th + Math.PI / 2, Math.PI / 2, 0));
  }
  check('no cellophane leaves the dish and the liquid\'s series law, at any Cellophane Angle', worst0 < 1e-9, `worst ${worst0.toExponential(1)}`);
  check('two layers along one axis are one layer of twice the retardation, and add to the dish\'s along it',
    worstTwo < 1e-9 && worstAdd < 0.01, `two layers ${worstTwo.toExponential(1)}, with the dish ${worstAdd.toExponential(1)} (the tables' rows)`);
  check('two equal layers crossed cancel: black between crossed sheets', worstCrossT < 1e-9 && worstCross < 0.01,
    `${worstCrossT.toExponential(1)} at one wavelength, ${worstCross.toExponential(1)} through the tables`);
}

// ── B to E: the real shaders, in the lab ──────────────────────────
const { page, close } = await openLab();
try {
  // F4's ring: the dish stress at which the dish alone retards one layer of cellophane (400 nm) at radius 0.15 of the plate.
  const CELL_R = 0.15;
  const cellS1 = L.CELLOPHANE_NM / L.dishRetardation(0.5 + CELL_R, 0.5, 1)[0];
  const out = await page.evaluate(async (cellArgs) => {
    const S = 192;
    const C = S >> 1;
    const stats = (px, ref) => {
      let sum = 0, max = 0, dark = 0, sat = 0, diff = 0, n = 0;
      for (let k = 0; k < px.length; k += 4) {
        const r = px[k], g = px[k + 1], b = px[k + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        sum += mx; max = Math.max(max, mx); if (mx < 24) dark++; if (mx > 60 && mx - mn > 60) sat++;
        if (ref) diff = Math.max(diff, Math.abs(r - ref[k]), Math.abs(g - ref[k + 1]), Math.abs(b - ref[k + 2]));
        n++;
      }
      return { mean: sum / n, max, dark: dark / n, sat: sat / n, diff };
    };
    // The middle half of the picture: the walls hold the flow still at the plate's edge, and that is strain.
    const middle = (px) => {
      const o = [];
      for (let y = S / 4; y < (3 * S) / 4; y++) for (let x = S / 4; x < (3 * S) / 4; x++) { const k = (y * S + x) * 4; o.push(px[k], px[k + 1], px[k + 2], 255); }
      return o;
    };
    const centre = (px) => { const k = (C * S + C) * 4; return [px[k], px[k + 1], px[k + 2]]; };
    const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    // Birefringence 0.75 on the lab's plate is the app's default 0.3: the app's flow is steeper at its own grid
    // (lib/polar.ts, the scale, measured on the owner's Mac). At Polarisers 0 it reaches nothing.
    const lamp = { lampGround: 1, birefringence: 0.75 };
    // A flow laid exactly, u(x, y), v(x, y) in the solver's units, then one step for the plate to carry it.
    const laid = async (fn) => {
      const { L } = await lab.create(256);
      lab.dye(0.5, 0.5, 0.7, [0.5, 0.5, 0.5], 0.9);
      const v = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
        const [u, w] = fn((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5);
        v[(i + j * L) * 4] = u; v[(i + j * L) * 4 + 1] = w;
      }
      lab.addVel(v); lab.flush(); await lab.step(1);
      return L;
    };
    const res = {};
    // A still plate under grey dye (the open plate well below white, so a gain error is not hidden by the clip).
    await lab.create(256);
    lab.dye(0.5, 0.5, 0.7, [0.5, 0.5, 0.5], 0.9);
    lab.flush(); await lab.step(6);
    const stillOff = Array.from(await lab.render(S, lamp));
    res.stillOffMean = stats(stillOff).mean;
    res.stillCrossed = stats(Array.from(await lab.render(S, { ...lamp, polariser: 1 })));
    res.stillParallel = stats(Array.from(await lab.render(S, { ...lamp, polariser: 1, analyserAngle: 0 })), stillOff);
    /*
      A flow laid by hand, u = -4y, v = 4x (a turning), and one step for the
      solver to make it its own: the walls take its flux through them away, so
      what stands is a vortex turning bodily in the middle (fast, unstretched)
      and stretched toward the walls, speed and stretch apart across the
      picture, with the four-fold symmetry of the box.
    */
    const L = await laid((x, y) => [-4 * y, 4 * x]);
    const vel = await lab.field('vel');
    const cell = (fx, fy) => { const i = Math.round(fx * L - 0.5), j = Math.round(fy * L - 0.5); const k = (i + j * L) * 4; return Math.hypot(vel[k], vel[k + 1]); };
    // The lab's camera at zoom 1 shows the middle two thirds of the plate (uvToFluid: a pixel is 1/(1.5 S) of the plate),
    // turned by `rotation`; the field's four-fold symmetry makes the turn's sense and the rows' direction not matter here.
    const pixelOf = (fx, fy, turn) => {
      const x = fx - 0.5, y = fy - 0.5, c = Math.cos(turn), s = Math.sin(turn);
      return [Math.round(S / 2 + (c * x + s * y) * 1.5 * S), Math.round(S / 2 + (-s * x + c * y) * 1.5 * S)];
    };
    const px3 = (img, [x, y]) => { const k = (y * S + x) * 4; return [img[k], img[k + 1], img[k + 2]]; };
    const vOff = Array.from(await lab.render(S, lamp));
    const vCross = Array.from(await lab.render(S, { ...lamp, polariser: 1 }));
    const vPar = Array.from(await lab.render(S, { ...lamp, polariser: 1, analyserAngle: 0 }));
    const vPlane = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0 }));
    const vTurned = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0 }, { zoom: 1, rotation: Math.PI / 4 }));
    // F. The same flow with the dish in, at a stress whose rings stay in the table across the middle half.
    // The look's saturation grade comes after the sheets (plate.ts); it is left out (1) so the sum reads the sheets' light.
    const vCrossD = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, dishStress: 0.3, saturationBoost: 1 }));
    const vParD = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 0, dishStress: 0.3, saturationBoost: 1 }));
    const vAlone = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, saturationBoost: 1 }));
    res.dishRatios = [];
    for (let y = S / 4; y < (3 * S) / 4; y += 3) for (let x = S / 4; x < (3 * S) / 4; x += 3) {
      res.dishRatios.push({ off: px3(vOff, [x, y]), cross: px3(vCrossD, [x, y]), par: px3(vParD, [x, y]), alone: px3(vAlone, [x, y]) });
    }
    // The middle half's pixels, as ratios to the open plate, for the identity and the curve.
    res.ratios = [];
    for (let y = S / 4; y < (3 * S) / 4; y += 3) for (let x = S / 4; x < (3 * S) / 4; x += 3) {
      const o = px3(vOff, [x, y]);
      res.ratios.push({ off: o, cross: px3(vCross, [x, y]), par: px3(vPar, [x, y]), plane: px3(vPlane, [x, y]) });
    }
    // On the diagonals the stretch lies along x and y (an isoclinic at no turn); on the axes at 45 degrees.
    const diag = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]], axes = [[0.3, 0.5], [0.7, 0.5], [0.5, 0.3], [0.5, 0.7]];
    const bright = (img, pts, turn) => pts.map(([fx, fy]) => Math.max(...px3(img, pixelOf(fx, fy, turn))));
    res.axis = { diag0: bright(vPlane, diag, 0), axes0: bright(vPlane, axes, 0), diag45: bright(vTurned, diag, Math.PI / 4), axes45: bright(vTurned, axes, Math.PI / 4) };
    // Speed against stretch: the vortex's middle is its fastest liquid short of the walls' layers, and unstretched.
    res.speed = { core: cell(0.56, 0.5), axis: cell(0.7, 0.5), coreLight: Math.max(...px3(vCross, pixelOf(0.53, 0.5, 0))) };
    // Each dial reaches the shader: at Polarisers 1 every one of them moves the bytes.
    const base = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5 }));
    res.reach = {
      analyserAngle: !same(base, Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 20 }))),
      quarterWave: !same(base, Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.2 }))),
      birefringence: !same(base, Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, birefringence: 0.9 }))),
    };
    // A stirred plate.
    await lab.create(256);
    lab.dye(0.5, 0.5, 0.3, [0.25, 0.12, 0.05], 0.3);
    lab.flush(); await lab.step(36, { turbScale: 0.3 });
    const off = Array.from(await lab.render(S, lamp));
    const offMoved = Array.from(await lab.render(S, { ...lamp, polariser: 0, analyserAngle: 20, quarterWave: 0.2, birefringence: 0.9 }));
    const crossed = Array.from(await lab.render(S, { ...lamp, polariser: 1 }));
    res.offIsOff = same(off, offMoved); res.control = !same(off, crossed);
    res.crossed = stats(crossed);
    res.plane = stats(Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0 })));
    res.none = stats(Array.from(await lab.render(S, { ...lamp, polariser: 1, birefringence: 0 })));
    // F. The dish (PLAN 31p-3). At Polarisers 0 its stress reaches nothing; at 1 it moves the stirred plate.
    res.dishOff = same(off, Array.from(await lab.render(S, { ...lamp, dishStress: 1 })));
    res.dishReach = !same(crossed, Array.from(await lab.render(S, { ...lamp, polariser: 1, dishStress: 0.5 })));
    // A still plate under grey dye: the dish alone between the sheets, its rings read along the axes and the diagonals.
    await lab.create(256);
    lab.dye(0.5, 0.5, 0.7, [0.5, 0.5, 0.5], 0.9);
    lab.flush(); await lab.step(6);
    // The look's saturation grade comes after the sheets (plate.ts), so the law is read with it at 1, the grade left out.
    const dOff = Array.from(await lab.render(S, { ...lamp, saturationBoost: 1 }));
    const dQ = Array.from(await lab.render(S, { ...lamp, polariser: 1, dishStress: 0.5, saturationBoost: 1 }));
    const dPlane = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0, dishStress: 0.5 }));
    // The plate turned a quarter of a right angle under the sheets: the dish's cross belongs to the sheets, so it stays on the screen's axes.
    const dPlaneTurned = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0, dishStress: 0.5 }, { zoom: 1, rotation: Math.PI / 4 }));
    const toPx = (fx, fy) => [Math.round(S / 2 + (fx - 0.5) * 1.5 * S), Math.round(S / 2 + (fy - 0.5) * 1.5 * S)];
    res.dish = { rings: [], axes: [], diag: [], axesT: [], diagT: [] };
    for (const r of [0.06, 0.09, 0.12, 0.15, 0.19, 0.24, 0.3]) {
      for (const [ux, uy] of [[1, 0], [0, -1], [Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2]]) {
        // The plate uv of the pixel actually sampled, so the law is asked at the pixel's own radius.
        const [x, y] = toPx(0.5 + r * ux, 0.5 + r * uy);
        const fx = 0.5 + (x + 0.5 - S / 2) / (1.5 * S), fy = 0.5 + (y + 0.5 - S / 2) / (1.5 * S);
        res.dish.rings.push({ fx, fy, off: px3(dOff, [x, y]), q: px3(dQ, [x, y]) });
        (ux === 0 || uy === 0 ? res.dish.axes : res.dish.diag).push(Math.max(...px3(dPlane, [x, y])));
        (ux === 0 || uy === 0 ? res.dish.axesT : res.dish.diagT).push(Math.max(...px3(dPlaneTurned, [x, y])));
      }
    }
    res.dish.lit = stats(dQ);
    /*
      F4. Cellophane (PLAN 31p-3b) on the same still plate: the liquid retards
      nothing, so the third retarder stands alone or beside the dish. The
      saturation grade is left out (1) so the sum reads the sheets' light.
      (a) One and two layers, under plane sheets crossed at the default 45
      degrees and under the quarter-wave half in with the analyser at 60 and
      the cellophane at 30 (a mirrored angle is invisible to the first and
      shows in the second). (b) The dish at the stress that retards one layer
      at radius CELL_R: its hoop is vertical on the plate's horizontal axis and
      horizontal on its vertical axis, so one layer laid at 90 degrees adds to
      it on the first and cancels it on the second, and the layer at 0 the
      reverse; the same ring reads both.
    */
    res.cell = { alone: [], ring: [] };
    for (const N of [1, 2]) {
      for (const [q, al, ang] of [[0, 90, 45], [0.5, 60, 30]]) {
        const img = await lab.render(S, { ...lamp, polariser: 1, quarterWave: q, analyserAngle: al, cellophaneLayers: N, cellophaneAngle: ang, saturationBoost: 1 });
        const pts = [];
        for (let y = S / 4; y < (3 * S) / 4; y += 6) for (let x = S / 4; x < (3 * S) / 4; x += 6) pts.push({ off: px3(dOff, [x, y]), got: px3(img, [x, y]) });
        res.cell.alone.push({ N, q, al, ang, pts });
      }
    }
    {
      const base = { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 60, saturationBoost: 1 };
      const both = async (ang) => Array.from(await lab.render(S, { ...base, dishStress: cellArgs.s1, cellophaneLayers: 1, cellophaneAngle: ang }));
      const c90 = await both(90), c0 = await both(0);
      const none = Array.from(await lab.render(S, base));
      for (const [ux, uy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
        const [x, y] = toPx(0.5 + cellArgs.r * ux, 0.5 + cellArgs.r * uy);
        const fx = 0.5 + (x + 0.5 - S / 2) / (1.5 * S), fy = 0.5 + (y + 0.5 - S / 2) / (1.5 * S);
        res.cell.ring.push({ fx, fy, horizontal: uy === 0, off: px3(dOff, [x, y]), c90: px3(c90, [x, y]), c0: px3(c0, [x, y]), none: px3(none, [x, y]) });
      }
    }
    /*
      The dish in series with a gentle flow, pixel by pixel. A streamfunction
      A (sin pi X sin pi Y + 0.6 sin 2 pi X sin 2 pi Y) puts no flux through
      the walls, so the solver's projection keeps it, and its strain turns
      through every axis across the middle half. A = 0.05 keeps the liquid
      under about 300 nm (the first order, where its colour changes slowly):
      the strain is read here from the forced velocity (lab.field), not the
      texture the display samples, and at A = 0.2 the higher orders turned
      that small difference into 25 levels of mismatch on the liquid alone.
      Analyser at 60 and quarter-wave half in, so every term of the law is
      weighted (crossed quarter-wave plates alone are blind to the axes).
    */
    {
      const A = 0.05, P = Math.PI;
      const Lf = await laid((x, y) => {
        const X = x + 0.5, Y = y + 0.5;
        return [A * (P * Math.sin(P * X) * Math.cos(P * Y) + 1.2 * P * Math.sin(2 * P * X) * Math.cos(2 * P * Y)),
          -A * (P * Math.cos(P * X) * Math.sin(P * Y) + 1.2 * P * Math.cos(2 * P * X) * Math.sin(2 * P * Y))];
      });
      const vel = await lab.field('vel');
      const sOff = Array.from(await lab.render(S, { ...lamp, saturationBoost: 1 }));
      const sDish = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 60, dishStress: 0.3, saturationBoost: 1 }));
      // F4 on the same flow: one layer at 30 degrees after the dish and the liquid, and the two ways the branch must stay shut.
      const sCell = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 60, dishStress: 0.3, cellophaneLayers: 1, cellophaneAngle: 30, saturationBoost: 1 }));
      const sCellLiquid = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 60, cellophaneLayers: 1, cellophaneAngle: 30, saturationBoost: 1 }));
      const sNoDish = Array.from(await lab.render(S, { ...lamp, polariser: 1, quarterWave: 0.5, analyserAngle: 60, saturationBoost: 1 }));
      const rr = (over) => lab.render(S, { ...lamp, saturationBoost: 1, ...over }).then(Array.from);
      const P1 = { polariser: 1, quarterWave: 0.5, analyserAngle: 60 };
      res.cellZero = {
        angleDish: [], angleOpen: [],
        // Polarisers 0: the layers reach nothing, with the dish in and out.
        polDish: same(sOff, await rr({ polariser: 0, dishStress: 0.3, cellophaneLayers: 3, cellophaneAngle: 20 })),
        polOpen: same(sOff, await rr({ polariser: 0, cellophaneLayers: 3, cellophaneAngle: 20 })),
        // Controls: at Polarisers 1 the layers, and their angle, move the picture.
        layersMove: !same(sDish, sCell), layersMoveNoDish: !same(sNoDish, sCellLiquid),
        twoMove: !same(sCell, await rr({ ...P1, dishStress: 0.3, cellophaneLayers: 2, cellophaneAngle: 30 })),
        angleMoves: !same(sCell, await rr({ ...P1, dishStress: 0.3, cellophaneLayers: 1, cellophaneAngle: 120 })),
      };
      // Layers 0: the angle reaches nothing, with the dish in and out.
      for (const ang of [0, 90, 135]) {
        res.cellZero.angleDish.push(same(sDish, await rr({ ...P1, dishStress: 0.3, cellophaneLayers: 0, cellophaneAngle: ang })));
        res.cellZero.angleOpen.push(same(sNoDish, await rr({ ...P1, cellophaneLayers: 0, cellophaneAngle: ang })));
      }
      const samp = (fx, fy) => {
        const gx = fx * Lf - 0.5, gy = fy * Lf - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gy), tx = gx - i0, ty = gy - j0;
        const at = (i, j, c) => vel[(Math.min(Lf - 1, Math.max(0, i)) + Math.min(Lf - 1, Math.max(0, j)) * Lf) * 4 + c];
        return [0, 1].map((c) => (at(i0, j0, c) * (1 - tx) + at(i0 + 1, j0, c) * tx) * (1 - ty) + (at(i0, j0 + 1, c) * (1 - tx) + at(i0 + 1, j0 + 1, c) * tx) * ty);
      };
      res.series = [];
      const h = 1 / Lf;
      for (let y = S / 4; y < (3 * S) / 4; y += 3) for (let x = S / 4; x < (3 * S) / 4; x += 3) {
        const fx = 0.5 + (x + 0.5 - S / 2) / (1.5 * S), fy = 0.5 + (y + 0.5 - S / 2) / (1.5 * S);
        const ux1 = samp(fx + h, fy), ux0 = samp(fx - h, fy), uy1 = samp(fx, fy + h), uy0 = samp(fx, fy - h);
        const du = [(ux1[0] - ux0[0]) / (2 * h), (ux1[1] - ux0[1]) / (2 * h)], dv = [(uy1[0] - uy0[0]) / (2 * h), (uy1[1] - uy0[1]) / (2 * h)];
        const a = 0.5 * (du[0] - dv[1]), b = 0.5 * (dv[0] + du[1]);
        res.series.push({ fx, fy, e: Math.hypot(a, b), tf: 0.5 * Math.atan2(b, a), off: px3(sOff, [x, y]), got: px3(sDish, [x, y]), cell: px3(sCell, [x, y]), cellL: px3(sCellLiquid, [x, y]) });
      }
    }
    return res;
  }, { s1: cellS1, r: CELL_R });
  out.cellS1 = cellS1;
  const f = (s) => `mean ${s.mean.toFixed(1)}, max ${s.max}, dark ${(100 * s.dark).toFixed(1)}%, coloured ${(100 * s.sat).toFixed(1)}%`;
  check('Polarisers at 0 is the plate to the byte with the analyser, quarter wave and Birefringence moved', out.offIsOff);
  check('control: Polarisers at 1 is not the same bytes', out.control);
  check('and at Polarisers 1 each of those dials reaches the picture', Object.values(out.reach).every(Boolean), JSON.stringify(out.reach));
  check('a still plate between crossed sheets is black', out.stillCrossed.max <= 3, f(out.stillCrossed));
  check('and between parallel sheets it is the open plate (grey dye, not clipped)', out.stillParallel.diff <= 3 && out.stillOffMean > 60 && out.stillOffMean < 200,
    `largest difference ${out.stillParallel.diff} levels, open plate mean ${out.stillOffMean.toFixed(0)}`);
  {
    const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const enc = (v) => { const x = Math.max(0, v); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; };
    /*
      Crossed and parallel are complements in light: on the open plate's grey,
      lin(crossed/off) + lin(parallel/off) = 1. The bar is the picture's own
      grain: each of the three numbers is rounded to a level and dithered by
      one, and the decode's slope near white is 2.4, so two terms can miss by
      about ten levels at a pixel; the mean holds the rest. Without the encode
      the sum misses by tens of levels.
    */
    let sumAll = 0, sumN = 0;
    let worstSum = 0, worstCurve = 0, lit = 0;
    const curve = [];
    for (let G = 0; G <= 3000; G += 4) curve.push(L.polarColour(G, 0, Math.PI / 2, 1).map(enc));
    for (const r of out.ratios) {
      for (let c = 0; c < 3; c++) {
        const sum = lin(r.cross[c] / r.off[c]) + lin(r.par[c] / r.off[c]);
        worstSum = Math.max(worstSum, Math.abs(sum - 1) * r.off[c]);
        sumAll += Math.abs(sum - 1) * r.off[c]; sumN++;
      }
      // And every pixel through the quarter-wave plates crossed is a colour on the Michel-Levy curve, times the open plate.
      const q = r.cross.map((v, c) => v / r.off[c]);
      let best = Infinity;
      for (const k of curve) best = Math.min(best, Math.max(...k.map((v, c) => Math.abs(v - q[c]) * r.off[c])));
      worstCurve = Math.max(worstCurve, best);
      if (Math.max(...r.cross) > 30) lit++;
    }
    check('crossed and parallel add, in light, to the open plate at every pixel of a laid flow', worstSum <= 12 && sumAll / sumN <= 2, `worst ${worstSum.toFixed(1)}, mean ${(sumAll / sumN).toFixed(2)} levels over ${out.ratios.length} pixels`);
    check('and every pixel crossed is a colour of the Michel-Levy chart on the open plate', worstCurve <= 8 && lit > out.ratios.length / 4, `worst ${worstCurve.toFixed(1)} levels, ${lit} of ${out.ratios.length} lit`);
    const A = out.axis;
    check('plane sheets crossed: where the stretch lies along x and y it is black, where it lies at 45 degrees it is lit',
      Math.max(...A.diag0) <= 5 && Math.min(...A.axes0) > 30, `diagonals ${A.diag0.join(' ')}, axes ${A.axes0.join(' ')}`);
    check('and turned 45 degrees under the sheets the two swap: the axis is carried to the wall',
      Math.max(...A.axes45) <= 5 && Math.min(...A.diag45) > 30, `diagonals ${A.diag45.join(' ')}, axes ${A.axes45.join(' ')}`);
    check('speed is not stretch: the vortex\'s middle turns bodily, at a fifth or more of the speed out on the axis, and stays dark',
      out.speed.core > 0.2 * out.speed.axis && out.speed.coreLight <= 30, `speed ${out.speed.core.toFixed(2)} in the middle against ${out.speed.axis.toFixed(2)} out on the axis, light ${out.speed.coreLight}`);
  }
  check('stirred, crossed sheets light it in colour', out.crossed.mean > 60 && out.crossed.sat > 0.2, f(out.crossed));
  check('at Birefringence 0 the stirred plate is black again: the light is the retardation\'s', out.none.max <= 3, f(out.none));
  check('the quarter-wave plates take the dark lines out: plane sheets leave at least twice the near-black',
    out.plane.dark >= 2 * Math.max(out.crossed.dark, 0.005), `plane ${(100 * out.plane.dark).toFixed(1)}%, quarter-wave ${(100 * out.crossed.dark).toFixed(1)}%`);
  {
    // F. The dish, in the lab.
    const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const enc = (v) => { const x = Math.max(0, v); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; };
    check('at Polarisers 0, Dish Stress changes no byte of the plate', out.dishOff);
    check('and at Polarisers 1 it reaches the picture', out.dishReach);
    /*
      Each ring, the dish alone between crossed quarter-wave plates on a still
      plate (the liquid retards nothing), is the law's colour at its pixel's
      radius times the open plate. Both are rendered with the look's
      saturation grade at 1: the grade comes after the sheets (plate.ts) and
      at its default 1.45 pushed every unclipped ring 13 to 25 levels from the
      law while the rings a channel clipped matched (measured 2026-11-15; that
      pattern is what gave the grade away). The bar: a level of rounding and
      dither on each of two numbers, and the law asked at the pixel's centre
      while the rings tighten toward the gate (a pixel spans about 12 nm of
      retardation at 1000 nm); measured worst 1 level along a whole radius.
      4 levels is far below a wrong order, a wrong radius or a wrong axis
      (each misses by tens).
    */
    let worstRing = 0, ringAt = '';
    for (const p of out.dish.rings) {
      const [G, th] = L.dishRetardation(p.fx, p.fy, 0.5);
      const want = L.seriesColour(G, th, 0, 0, Math.PI / 2, 1).map(enc);
      const e = Math.max(...want.map((v, c) => Math.abs(v * p.off[c] - p.q[c])));
      if (!(e <= worstRing)) { worstRing = e; ringAt = `${G.toFixed(0)} nm: [${p.q.join(' ')}] against [${want.map((v, c) => (v * p.off[c]).toFixed(0)).join(' ')}]`; }
    }
    check('the dish alone between crossed quarter-wave plates: each ring is the law\'s colour at its radius on the open plate',
      worstRing <= 4 && out.dish.lit.sat > 0.2, `worst ${worstRing.toFixed(1)} levels (${ringAt}), coloured ${(100 * out.dish.lit.sat).toFixed(1)}%`);
    check('plane sheets crossed: the dish\'s dark cross along the sheets, its rings lit on the diagonals',
      Math.max(...out.dish.axes) <= 5 && Math.min(...out.dish.diag) > 30, `axes ${out.dish.axes.join(' ')}, diagonals ${out.dish.diag.join(' ')}`);
    check('and with the plate turned 45 under them the cross stays on the sheets, not on the plate',
      Math.max(...out.dish.axesT) <= 5 && Math.min(...out.dish.diagT) > 30, `axes ${out.dish.axesT.join(' ')}, diagonals ${out.dish.diagT.join(' ')}`);
    /*
      The dish in series with a gentle flow, each pixel against the law
      (lib/polarDish.ts's seriesColour, the dish first): the dish's
      retardation and hoop at the pixel, the liquid's from the strain read
      off the forced velocity, both axes carried to the wall (uv y runs down
      the lab's screen, so a uv angle is its negative there). The liquid
      alone against its own law misses by a mean of 4.3 levels, which is
      the strain read from a field one texture away from the one the
      display samples, not the law; with the dish in, 4.85 (measured
      2026-11-15). Mutants of the shader measured the same way: the two
      retarders in the wrong order 22.5, the K terms swapped 16.8, a sign
      flipped in one 18.1, the dish's axis mirrored 24.8 or radial 26.5,
      the liquid's strain dropped with the dish in 36.9, the dish never
      taken 21.7. The bar, a mean of 8 and a 95th percentile of 20 (the
      shader's is 12.2, every mutant's 42 or more).
    */
    {
      const errs = [];
      for (const p of out.series) {
        const [G1, thUv] = L.dishRetardation(p.fx, p.fy, 0.3);
        const G2 = 0.75 * L.BIREF_NM_PER_STRAIN * p.e;
        const want = L.seriesColour(G1, -thUv, G2, -p.tf, (60 * Math.PI) / 180, 0.5).map(enc);
        errs.push(Math.max(...want.map((w, c) => Math.abs(w * p.off[c] - p.got[c]))));
      }
      const mean = errs.reduce((s, e) => s + e, 0) / errs.length;
      const p95 = [...errs].sort((a, b) => a - b)[Math.floor(0.95 * errs.length)];
      check('a flow with the dish in: each pixel is the two retarders in series, dish first, liquid second, both axes on the wall',
        errs.length > 500 && mean <= 8 && p95 <= 20, `mean ${mean.toFixed(2)}, 95th percentile ${p95.toFixed(1)} levels over ${errs.length} pixels`);
    }
    /*
      F4. Cellophane in the lab (PLAN 31p-3b), the shader against the laws
      lib/polarDish.ts keeps. The expected pixel is the law's colour, encoded,
      times the open plate's own pixel; the saturation grade is left out.
      The bars are set from measured numbers, each against the shader as it is
      and against mutants made in platePolar.ts and put back (2026-12-18, cloud
      lab, software WebGPU). Shader: one retarder alone worst 1.1 levels; dish
      and layer on the ring worst 2.0; laid flow with the dish, mean 3.17 and
      95th percentile 8.4; laid flow with no dish, 2.46 and 6.1. Mutants: the
      cellophane angle mirrored (the alone line 18.3, the two flow lines mean
      24.0 and 16.3); layers capped at one (alone 28.8, and 1 against 2 layers
      apart by 0 levels); the layer's 400 nm at 300 (alone 64.6, ring 20.2,
      flows mean 11.0 and 9.2, p95 22.4 and 20.4); dish and liquid swapped in
      the three-retarder series (mean 10.8, p95 24.3); the layer dropped under
      the dish (ring 40.0, flow mean 15.4, and the controls that a layer moves
      the picture fail); 20 nm of stray retardation at 0 layers (alone 17.2,
      ring 7.0, and the 0-byte line, which no other line sees, fails with
      every angle moving bytes); the liquid and the cellophane swapped in the
      series (flow with the dish mean 24.1, p95 47.3; with no dish 31.1 and
      42.5). The ring line's four points are two cases, since the dish axis
      and the layer angles (0 and 90) are unchanged by a mirror: it tells
      add from cancel, and the flow lines carry the sign of the angle; the
      cancelled pixel is also held within 4 levels of the plate with neither
      layer (2 on the shader, 5 with the stray 20 nm). One mutant is equivalent and not caught: the
      branch taken at 0 layers instead of skipped gives the same bytes, since
      zero retardation is the series law without the sheet, so only the
      shader's cost (not its picture) can tell the two, and no line here claims
      it. The bars sit between: 4 levels for one retarder, 4 on the ring, a
      mean of 6 and a 95th percentile of 14 for a laid flow.
    */
    {
      const deg = (v) => (v * Math.PI) / 180;
      const lvl = (want, p) => Math.max(...want.map((w, c) => Math.abs(w * p.off[c] - p.got[c])));
      // (a) One and two layers alone are the one-retarder law at N * CELLOPHANE_NM, at the cellophane's own angle.
      let worstA = 0, atA = '';
      for (const r of out.cell.alone) {
        const want = L.polarColour(r.N * L.CELLOPHANE_NM, deg(r.ang), deg(r.al), r.q).map(enc);
        for (const p of r.pts) {
          const e = lvl(want, p);
          if (!(e <= worstA)) { worstA = e; atA = `${r.N} layer, quarter wave ${r.q}, analyser ${r.al}, angle ${r.ang}: [${p.got.join(' ')}] against [${want.map((v, c) => (v * p.off[c]).toFixed(0)).join(' ')}]`; }
        }
      }
      const spread = (a, b) => Math.max(...a.pts.map((p, i) => Math.max(...p.got.map((v, c) => Math.abs(v - b.pts[i].got[c])))));
      const one = out.cell.alone.filter((r) => r.N === 1), two = out.cell.alone.filter((r) => r.N === 2);
      const apart = Math.min(...one.map((r, i) => spread(r, two[i])));
      check('cellophane alone, 1 and 2 layers, plane sheets crossed and the quarter wave half in: each pixel is the one-retarder law at N times CELLOPHANE_NM',
        worstA <= 4 && apart > 10, `worst ${worstA.toFixed(1)} levels (${atA}); 1 layer and 2 differ by at least ${apart} levels`);
      // (b) The dish and one layer on one axis add; crossed, they cancel.
      const oneAxis = (Ga, tha, Gb, thb, alpha, q, crossed) => {
        if (!crossed) return L.polarColour(Ga + Gb, tha, alpha, q);
        return Ga >= Gb ? L.polarColour(Ga - Gb, tha, alpha, q) : L.polarColour(Gb - Ga, thb, alpha, q);
      };
      let worstB = 0, atB = '', cancelled = 0, added = 0, apartB = 1e9, nearNone = 0;
      for (const p of out.cell.ring) {
        const [G1, thUv] = L.dishRetardation(p.fx, p.fy, out.cellS1);
        const th1 = -thUv, G3 = L.CELLOPHANE_NM;
        // The dish's hoop is vertical on the horizontal axis and horizontal on the vertical one.
        const addsAt90 = p.horizontal;
        for (const [ang, got] of [[90, p.c90], [0, p.c0]]) {
          const crossed = (ang === 90) !== addsAt90;
          const want = oneAxis(G1, th1, G3, deg(ang), deg(60), 0.5, crossed).map(enc);
          const e = Math.max(...want.map((w, c) => Math.abs(w * p.off[c] - got[c])));
          if (!(e <= worstB)) { worstB = e; atB = `${crossed ? 'crossed' : 'one axis'}: dish ${G1.toFixed(0)} nm + layer 400 nm, [${got.join(' ')}] against [${want.map((v, c) => (v * p.off[c]).toFixed(0)).join(' ')}]`; }
        }
        const sum = addsAt90 ? p.c90 : p.c0, cancel = addsAt90 ? p.c0 : p.c90;
        apartB = Math.min(apartB, Math.max(...sum.map((v, c) => Math.abs(v - cancel[c]))));
        nearNone = Math.max(nearNone, Math.max(...cancel.map((v, c) => Math.abs(v - p.none[c]))));
      }
      check('the dish and a layer on one axis add, crossed they cancel: at the ring where the dish retards one layer, the four axis points match the law and the two differ',
        out.cell.ring.length === 4 && worstB <= 4 && apartB > 10 && nearNone <= 4, `worst ${worstB.toFixed(1)} levels (${atB}); added and cancelled differ by at least ${apartB} levels; the cancelled pixel is ${nearNone} levels from the plate with neither`);
      // (c) Dish, flow and cellophane in series, pixel by pixel, against the three-retarder law; and the liquid with cellophane and no dish.
      const e3 = [], eL = [];
      for (const p of out.series) {
        const [G1, thUv] = L.dishRetardation(p.fx, p.fy, 0.3);
        const G2 = 0.75 * L.BIREF_NM_PER_STRAIN * p.e;
        const w3 = L.series3Colour(G1, -thUv, G2, -p.tf, L.CELLOPHANE_NM, deg(30), deg(60), 0.5).map(enc);
        e3.push(Math.max(...w3.map((w, c) => Math.abs(w * p.off[c] - p.cell[c]))));
        const wL = L.seriesColour(G2, -p.tf, L.CELLOPHANE_NM, deg(30), deg(60), 0.5).map(enc);
        eL.push(Math.max(...wL.map((w, c) => Math.abs(w * p.off[c] - p.cellL[c]))));
      }
      const mean3 = e3.reduce((s, e) => s + e, 0) / e3.length, p953 = [...e3].sort((a, b) => a - b)[Math.floor(0.95 * e3.length)];
      const meanL = eL.reduce((s, e) => s + e, 0) / eL.length, p95L = [...eL].sort((a, b) => a - b)[Math.floor(0.95 * eL.length)];
      check('a flow with the dish and a layer: each pixel is the three retarders in series, dish, liquid, cellophane, all axes on the wall',
        e3.length > 500 && mean3 <= 6 && p953 <= 14, `mean ${mean3.toFixed(2)}, 95th percentile ${p953.toFixed(1)} levels over ${e3.length} pixels`);
      check('and a flow with a layer and no dish is the liquid then the cellophane, two retarders in series',
        eL.length > 500 && meanL <= 6 && p95L <= 14, `mean ${meanL.toFixed(2)}, 95th percentile ${p95L.toFixed(1)} levels over ${eL.length} pixels`);
      // (d), (e) The branch stays shut at 0 layers and at Polarisers 0, to the byte, and each control moves the picture.
      const z = out.cellZero;
      check('Cellophane Layers at 0 leaves Cellophane Angle changing 0 bytes, with the dish in and out of the picture',
        z.angleDish.every(Boolean) && z.angleOpen.every(Boolean) && z.layersMove && z.layersMoveNoDish && z.angleMoves,
        `angle 0, 90, 135: dish in ${z.angleDish.join(' ')}, out ${z.angleOpen.join(' ')}; controls: one layer moves the picture ${z.layersMove} (no dish ${z.layersMoveNoDish}), the angle moves it at one layer ${z.angleMoves}`);
      check('Polarisers at 0 leaves Cellophane Layers (and the angle) changing 0 bytes, with the dish in and out; the layers move it at 1',
        z.polDish && z.polOpen && z.twoMove, `dish in ${z.polDish}, out ${z.polOpen}; two layers against one moves the picture at Polarisers 1: ${z.twoMove}`);
    }
    /*
      Crossed and parallel with the dish in add to the open plate wherever
      neither went out of the screen's gamut. The colours of the high orders
      the dish brings (a dish at 0.3 retards 1100 nm and more across the
      middle half) are partly outside sRGB: the spectrum's own light there
      has a negative primary (lib/polar.ts's Michel-Levy check shows -0.16
      red at 650 nm), the shader clips it to 0, and the clip takes up to 0.3
      of white from the sum (scratch, 20000 cases, the one-retarder law the
      same). A pixel with a channel at 0 or 1 level in either picture is
      that clip and is left out; at least half the pixels must remain.
    */
    let worstSum = 0, sumAll = 0, sumN = 0, moved = 0, kept = 0;
    for (const r of out.dishRatios) {
      if (Math.max(...r.cross.map((v, c) => Math.abs(v - r.alone[c]))) > 20) moved++;
      if (Math.min(...r.cross, ...r.par) <= 1) continue;
      kept++;
      for (let c = 0; c < 3; c++) {
        const sum = lin(r.cross[c] / r.off[c]) + lin(r.par[c] / r.off[c]);
        worstSum = Math.max(worstSum, Math.abs(sum - 1) * r.off[c]);
        sumAll += Math.abs(sum - 1) * r.off[c]; sumN++;
      }
    }
    check('a laid flow with the dish in: crossed and parallel still add to the open plate, and the dish moves most of the picture',
      kept >= out.dishRatios.length / 2 && worstSum <= 12 && sumAll / sumN <= 2 && moved > out.dishRatios.length / 2,
      `worst ${worstSum.toFixed(1)}, mean ${(sumAll / Math.max(sumN, 1)).toFixed(2)} levels over the ${kept} of ${out.dishRatios.length} pixels in gamut; ${moved} moved by the dish`);
  }
} finally {
  await close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} ok`);
process.exit(failed.length ? 1 : 0);
