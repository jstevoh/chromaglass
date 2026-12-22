/**
 * Pure-Node law checks for `npm run polar` (PLAN 31p-1, 31p-3, 31p-3b).
 *
 * Moved verbatim out of `scripts/polar.mjs` (PLAN 31p-3b-size) so that file
 * stays under the 40 KB warning (`npm run sizes`). Sections A, F (numbers)
 * and F3 (numbers) run here with the caller's `L`, `check`, `rnd` and `deg`,
 * keeping the same seeded random sequence and check lines.
 */
export function checkPolarLaws(L, check, rnd, deg) {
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
}
