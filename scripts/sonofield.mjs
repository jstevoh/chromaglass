/**
 * The sound in the dish and the bubbles that shine in it, behind Physics Lens
 * 9 (PLAN 34a-22-sonoluminescence): `npm run sonofield`. In the lab, on the
 * real kernels.
 *
 * The lens draws one thing, the light of bubbles the solver carries, so this
 * asks whether the sound is the sound that dish would hold, whether the
 * bubbles do what such a sound does to them, whether the picture is their
 * light, and whether any look without the lens pays for it or moves by one
 * bit because of it. Each answer is worked out here another way than the
 * kernel works it out:
 *
 *   table   rows of the table in lib/sono.ts, by solving the bubble's own
 *           equations again (scripts/sonobubble.mjs)
 *   stand   the sound on a level dish, a domed one and one with a ring of oil
 *           lying in it, against the same wave solved straight (a complex
 *           tridiagonal system along the radius, twenty times as fine, with
 *           no time in it and no square cells)
 *   damp    a dish strewn with bubbles: how quiet they leave it, against that
 *           solve with each bubble's loss from its own equations
 *   drift   one bubble let go at seven places: how fast and which way it
 *           goes, from the direct solve's slope and the bubble's equations
 *   pair    two of them side by side: how fast they close, against a row of
 *           mirrored bubbles summed between the two sheets of glass
 *   light   the picture of the bubbles holds all the light they gave and no
 *           more, still or flying, and is a number everywhere; the loose light
 *           spreads and leaves as a thin sheet's does, and a dye takes its share
 *   lens    the lens on known light over known dye, by hand
 *   places  a person's own cartridge drawn after it gets back the noise whose
 *           place the lens's own light stood in
 *   flow    in the app's own step, the liquid takes the push that the bubbles
 *           give it, and a dish without the lens does not stir
 *   again   the same show twice is the same to the bit, and a plate held still
 *           is held
 *   move    the grid moves under it, as the governor moves it in a show: the
 *           sound and every bubble are where they were
 *   off     with the lens off, the app's step asks the device for exactly what
 *           a build with the feature cut out asks for, and its liquid and its
 *           dye are equal to the bit, before the lens is ever on and after
 *
 * and each has a build with the fault it is there to find, which must fail
 * it. `--part=stand,light` runs some of them, `--keep` skips the faults.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { sonoRow } from './sonobubble.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const parts = arg('part').split(',').filter(Boolean);
const want = (p) => parts.length === 0 || parts.includes(p);
const faults = !process.argv.includes('--keep');

const lines = [];
const say = (part, ok, name, got) => lines.push({ part, ok, name, got });
const n = (v, d = 4) => (v === undefined || v === null ? 'none' : Number(v).toPrecision(d));
const near = (a, b, rel, abs = 0) => Math.abs(a - b) <= Math.abs(b) * rel + abs;

/** A build of the lab with lines of the source changed. A line that has moved throws: a control cannot pass by changing nothing. */
const patched = (name, file, pairs) => ({
  name,
  setup(b) {
    b.onLoad({ filter: new RegExp(`src/${file.replace(/[/.]/g, (c) => (c === '/' ? '[\\\\/]' : '\\.'))}$`) }, (a) => {
      let s = readFileSync(a.path, 'utf8');
      for (const [from, to] of pairs) {
        if (s.split(from).length !== 2) throw new Error(`${name}: the line this fault changes has moved (${from})`);
        s = s.replace(from, () => to);
      }
      return { contents: s, loader: 'ts' };
    });
  },
});

// ---------------------------------------------------------------- the answers

/** One bubble under `pa`, from its own equations: kept, as each takes some milliseconds. */
const solved = new Map();
const bubble = (pa) => {
  const k = Math.round(pa);
  if (!solved.has(k)) { const { row, rgb } = sonoRow(k); solved.set(k, { push: row[0], drift: row[1], radius: row[2], rate: row[3], loss: row[4], light: 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] }); }
  return solved.get(k);
};
/** And between two solutions 500 Pa apart, for a sum over thousands. */
const between = (pa, of) => { const i = Math.floor(pa / 500), t = pa / 500 - i; return bubble(i * 500)[of] * (1 - t) + bubble((i + 1) * 500)[of] * t; };

const FINE = 2000;
/** Where the grid's wave is held at nothing: the middle of the first cell past the rim, which over a round rim on square cells is half a cell out of it on average. */
const edgeOf = (K) => K.SONO_RIM_M + 0.5 * K.dish / K.SONO_N;
/**
 * The standing sound along the radius, P in p = Re(P e^(i w t)), from
 *   (h / rho) P'' ... :  div(h / rho grad P) + (w^2 h / rho c^2)(1 - i loss) P + (h / rho c^2) w^2 S = 0
 * with P' = 0 in the middle and P = 0 at the edge. `of(r)` gives the depth, the share of oil and what the bubbles take.
 */
function standing(K, drive, of) {
  const R = edgeOf(K), d = R / FINE, w = 2 * Math.PI * K.SONO_HZ, r = (i) => (i + 0.5) * d;
  const at = (q) => { const { h, oil, took } = of(q); return { m: h * ((1 - oil) / K.SONO_RHO + oil / K.SONO_OIL_RHO), g: h * ((1 - oil) / (K.SONO_RHO * K.SONO_C ** 2) + oil / (K.SONO_OIL_RHO * K.SONO_OIL_C ** 2)), loss: took + K.SONO_BASE_LOSS }; };
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => { const q = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
  const cp = [], dp = [];
  for (let i = 0; i < FINE; i++) {
    const { g, loss } = at(r(i)), lo = i ? at(i * d).m * i * d / (r(i) * d * d) : 0, hi = at((i + 1) * d).m * (i + 1) * d / (r(i) * d * d);
    const sounder = 1 / (1 + Math.exp((r(i) - K.SONO_DISC_M) / K.SONO_DISC_EDGE_M));
    const b = [-(lo + hi * (i === FINE - 1 ? 2 : 1)) + w * w * g, -w * w * g * loss], rhs = [-g * w * w * drive * K.SONO_ATM * sounder, 0];
    const p = i ? [b[0] - lo * cp[i - 1][0], b[1] - lo * cp[i - 1][1]] : b;
    cp.push(div([hi, 0], p));
    dp.push(div(i ? [rhs[0] - lo * dp[i - 1][0], rhs[1] - lo * dp[i - 1][1]] : rhs, p));
  }
  const P = new Array(FINE);
  for (let i = FINE - 1; i >= 0; i--) { const q = i < FINE - 1 ? mul(cp[i], P[i + 1]) : [0, 0]; P[i] = [dp[i][0] - q[0], dp[i][1] - q[1]]; }
  const read = (q) => { const s = Math.max(0, Math.min(FINE - 1.001, q / d - 0.5)), i = Math.floor(s), t = s - i; return [0, 1].map((c) => P[i][c] * (1 - t) + P[i + 1][c] * t); };
  return { P: read, slope: (q) => { const a = read(q - 2e-4), b = read(q + 2e-4); return [0, 1].map((c) => (b[c] - a[c]) / 4e-4); } };
}
/** The grid's sound beside the straight solve's, over every cell well inside the rim: how far apart, as a share of the whole, once the two agree when the cycle starts. */
function beside(K, field, P) {
  const N = K.SONO_N, dx = K.dish / N, a = [], b = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = Math.hypot((i + 0.5) * dx - K.dish / 2, (j + 0.5) * dx - K.dish / 2);
    if (r < K.SONO_RIM_M - 2 * dx) { const k = (j * N + i) * 4; a.push([field[k], field[k + 1]]); b.push(P(r)); }
  }
  let re = 0, im = 0, sb = 0, sa = 0;
  a.forEach((p, i) => { const q = b[i]; re += p[0] * q[0] + p[1] * q[1]; im += p[1] * q[0] - p[0] * q[1]; sb += q[0] ** 2 + q[1] ** 2; sa += p[0] ** 2 + p[1] ** 2; });
  const c = re / Math.hypot(re, im), s = im / Math.hypot(re, im);
  let off = 0;
  a.forEach((p, i) => { const q = b[i]; off += (p[0] - (c * q[0] - s * q[1])) ** 2 + (p[1] - (c * q[1] + s * q[0])) ** 2; });
  return { off: Math.sqrt(off / sb), loud: Math.sqrt(sa / sb), rms: Math.sqrt(sb / a.length) };
}

/** The grid's sound and its slope at a place, metres from the middle, by least squares: a cubic in x and y through the seven cells each way. */
function slopeAt(K, field, x, y) {
  const N = K.SONO_N, dx = K.dish / N, ci = Math.round(x / dx + N / 2 - 0.5), cj = Math.round(y / dx + N / 2 - 0.5), A = Array.from({ length: 10 }, () => new Array(12).fill(0));
  const terms = (u, v) => [1, u, v, u * u, u * v, v * v, u ** 3, u * u * v, u * v * v, v ** 3];
  for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) {
    const q = terms(i + 0.5 - N / 2 - x / dx, j + 0.5 - N / 2 - y / dx), k = (j * N + i) * 4;
    for (let a = 0; a < 10; a++) { for (let b = 0; b < 10; b++) A[a][b] += q[a] * q[b]; A[a][10] += q[a] * field[k]; A[a][11] += q[a] * field[k + 1]; }
  }
  for (let a = 0; a < 10; a++) { const big = A.slice(a).reduce((m, row, i) => (Math.abs(row[a]) > Math.abs(A[m][a]) ? a + i : m), a); [A[a], A[big]] = [A[big], A[a]]; for (let b = 0; b < 10; b++) if (b !== a) { const f = A[b][a] / A[a][a]; for (let c = a; c < 12; c++) A[b][c] -= f * A[a][c]; } }
  const at = (a) => [A[a][10] / A[a][a], A[a][11] / A[a][a]];
  return { p: at(0), gx: at(1).map((v) => v / dx), gy: at(2).map((v) => v / dx) };
}

// ------------------------------------------------------------------ the parts

/** Places on the radius, metres, and how loud the sounder is for each, atmospheres: on slopes that run out and in, with the sound there from under one bar and a quarter to past one and three quarters. Nothing goes faster than the 3 m/s the kernel holds them to. */
const DRIFT = [[0.014, 1.9], [0.022, 1], [0.036, 1], [0.05, 1.3], [0.064, 1.7], [0.032, 1.1], [0.008, 1], [0.026, 1.12], [0.064, 2.35]];
const DISHES = {
  level: { gap: '0.003', oil: '0' },
  domed: { gap: '0.0036 - 0.0024 * (r / 0.1) ** 2', oil: '0' },
  'ringed with oil': { gap: '0.003', oil: 'r > 0.03 && r < 0.06 ? 1 : 0' },
};
/** Strewn 4 mm apart over the whole dish. */
const STREWN = 0.004;
const SHEET = [0, 0.004, 0.008, 0.016];

const READ = {
  table: (page) => page.evaluate(() => ({ rows: window.sonoLab.numbers.SONO_ROWS, step: window.sonoLab.numbers.SONO_ROW_PA })),

  stand: (page) => page.evaluate(async (DISHES) => {
    await window.lab.create(64, 64, false);
    const P = window.sonoLab, out = {};
    for (const [name, d] of Object.entries(DISHES)) {
      const errs = [await P.alone(d), await P.run(1, 0)];
      P.lay([]);
      errs.push(await P.run(40, 0.2, 0.05)); // a hundred and twenty cycles: what is left of the start is one part in a hundred thousand
      out[name] = { errs, field: await P.sound(), bubbles: (await P.bubbles()).length };
    }
    return out;
  }, DISHES),

  damp: (page) => page.evaluate(async (d) => {
    await window.lab.create(64, 64, false);
    const P = window.sonoLab, list = [], errs = [await P.alone({}), await P.run(1, 0)];
    for (let y = -0.094; y < 0.095; y += d) for (let x = -0.094; x < 0.095; x += d) if (Math.hypot(x, y) < 0.0945) list.push([x, y, 0]);
    // Put back where they were laid before each step, and short steps, so what they take is a thing to sum and not where they have got to. A cycle of the sound goes by in each.
    for (let i = 0; i < 90; i++) { P.lay(list); errs.push(await P.run(1, 1.9, 1 / 480)); }
    return { errs, field: await P.sound(), laid: list.length };
  }, STREWN),

  drift: (page) => page.evaluate(async (at) => {
    await window.lab.create(64, 64, false);
    const P = window.sonoLab, errs = [await P.alone({}), await P.run(1, 0)], out = [];
    P.lay([]);
    // One bubble at a time, in a sound that has settled and that nothing has damped: a new loudness, and what the last bubble took from it given back.
    for (const [r, drive] of at) {
      errs.push(await P.run(40, drive, 0.05));
      const field = await P.sound();
      P.lay([[r * 0.8, r * 0.6, 0]]);
      errs.push(await P.run(1, drive, 1 / 240));
      const [b] = await P.bubbles();
      out.push({ b: b ?? null, field });
      P.lay([]);
    }
    return { errs, out };
  }, DRIFT),

  pair: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const P = window.sonoLab, errs = [await P.alone({}), await P.run(1, 0)], out = [];
    P.lay([]);
    errs.push(await P.run(40, 0.62, 0.05));
    const one = async (list) => { P.lay(list); errs.push(await P.run(1, 0.62, 1 / 480)); const b = await P.bubbles(); P.lay([]); errs.push(await P.run(20, 0.62, 0.05)); return b; };
    for (const d of [0.0015, 0.003, 0.005, 0.008]) out.push({ d, both: await one([[-d / 2, 0, 0], [d / 2, 0, 0]]), left: await one([[-d / 2, 0, 0]]), right: await one([[d / 2, 0, 0]]) });
    return { errs, out };
  }),

  light: (page) => page.evaluate(async () => {
    await window.lab.create(64, 64, false);
    const P = window.sonoLab, errs = [], K = P.numbers;
    const dark = async (d) => { errs.push(await P.alone(d)); errs.push(await P.run(1, 0)); P.lay([]); errs.push(await P.run(40, 0.67, 0.05)); };
    // One step of one bubble, drawn on a dark picture: at rest in the loud middle, and carried 12 mm in the step by a liquid that runs.
    await dark({});
    P.lay([[0, 0, 0]]);
    errs.push(await P.run(1, 0.67, 1 / 60));
    const still = { light: await P.light(), b: (await P.bubbles())[0] };
    await dark({ vel: '[1, 0]' });
    P.lay([[-0.006, 0, 0]]);
    errs.push(await P.run(1, 0.67, 1 / 60, 0.06));
    const flies = { light: await P.light(), b: (await P.bubbles())[0] };
    // The loose light of one that is put back each step, on clear liquid and on two dyes: the eye's own memory is a third of a second, so two seconds of it is all of it.
    const loose = [];
    for (const dye of ['[0, 0, 0]', '[0.02, 0.05, 0.1]']) {
      await dark({ dye });
      let gave = 0;
      for (let i = 0; i < 48; i++) { P.lay([[0.5 * K.dish / K.SONO_N, 0.5 * K.dish / K.SONO_N, 0]]); errs.push(await P.run(1, 0.67, 0.05)); gave = gave * Math.exp(-0.05 / K.SONO_EYE_S) + (await P.bubbles())[0][4] * (1 - Math.exp(-0.05 / K.SONO_EYE_S)); }
      loose.push({ glow: await P.glow(), gave });
    }
    return { errs, still, flies, loose };
  }),

  lens: (page) => page.evaluate(async () => {
    const P = window.sonoLab, lab = window.lab, E = window.lensLab, S = 128;
    await lab.create(64, 64, false);
    // Dye on the right half only.
    lab.dyeDisc(0.72, 0.5, 0.16, [0.9, 0.35, 0.15], 0.6);
    lab.flush();
    await lab.step(1, { thinGap: 1, sono: 0 });
    const pts = [[38, 64], [90, 64]], dens = await lab.field('dye'), L = Math.round(Math.sqrt(dens.length / 4));
    // The density the solver reads out, where the lens reads the dye: the texture holds its root, and a texture is read straight between its texels.
    const dye = pts.map(([x, y]) => {
      const u = (x + 0.5 - S / 2) / (S * 1.5) + 0.5, v = (y + 0.5 - S / 2) / (S * 1.5) + 0.5;
      const px = u * L - 0.5, py = v * L - 0.5, i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j;
      const at = (a, b, c) => Math.sqrt(Math.max(0, dens[(b * L + a) * 4 + c]));
      return [0, 1, 2].map((c) => ((at(i, j, c) * (1 - fx) + at(i + 1, j, c) * fx) * (1 - fy) + (at(i, j + 1, c) * (1 - fx) + at(i + 1, j + 1, c) * fx) * fy) ** 2);
    });
    const out = [];
    const shot = async (name, stars, loose, over = {}) => {
      P.shine(stars, loose);
      const d = await E.draw(S, { kind: 9, params: [1], as: name, ...over });
      out.push({ name, stars, loose, over, error: d.error ?? null, drawn: !!(d.own && d.drawn), px: E.at(`${name}.lens`, pts), plate: E.at(`${name}.plate`, pts), depth: (await E.surface(pts.map(([x, y]) => [Math.floor(x / 2), Math.floor(y / 2)]))).cells.map((q) => q.liquid), dye });
    };
    await shot('dark', 0, [0, 0, 0]);
    await shot('stars', 0.2, [0, 0, 0]);
    await shot('loose light', 0, [0.1, 0.2, 0.05]);
    await shot('both', 0.1, [0.05, 0.05, 0.05]);
    await shot('dial 2', 0.1, [0.05, 0.05, 0.05], { params: [2] });
    await shot('physical', 0.1, [0.05, 0.05, 0.05], { physical: true });
    await shot('half', 0.1, [0.05, 0.05, 0.05], { mix: 0.5 });
    return { out };
  }),

  places: (page) => page.evaluate(async () => {
    const E = window.lensLab, S = 64, pts = [];
    for (let y = 2; y < S; y += 6) for (let x = 2; x < S; x += 6) pts.push([x, y]);
    await window.lab.create(64, 64, false);
    await window.lab.step(1, { thinGap: 1, sono: 0 });
    window.sonoLab.shine(0.1, [0.05, 0.05, 0.05]);
    const own = async (as) => { const d = await E.draw(S, { kind: 0, noise: true, as }); return { error: d.error ?? null, px: E.at(`${as}.lens`, pts) }; };
    const before = await own('before'), lens = await E.draw(S, { kind: 9, params: [1], as: 'between' }), after = await own('after');
    return { before, after, lens: { error: lens.error ?? null, px: E.at('between.lens', pts) } };
  }),

  flow: (page) => page.evaluate(async () => {
    const P = window.sonoLab, lab = window.lab, K = P.numbers, errs = [await (async () => { await lab.create(64, 64, false); return P.alone({}); })(), await P.run(1, 0)];
    P.lay([]);
    errs.push(await P.run(40, 1.9, 0.05));
    P.lay([[0.0112, 0.0084, 0]]);
    errs.push(await P.run(1, 1.9, 1 / 240));
    const b = (await P.bubbles())[0];
    P.lay([]);
    errs.push(await P.run(1, 1.9, 1 / 60)); // the speed its drag asks for is laid at the next step's start
    const u = await P.flow(), push = [0, 0];
    for (let i = 0; i < u.length; i += 2) { push[0] += u[i]; push[1] += u[i + 1]; }
    // The app's own step, on the closed dish, the open one, and without the lens.
    const own = async (thinGap, sono) => {
      await lab.create(64, 64, false);
      lab.flush();
      await lab.step(50, { thinGap, sono });
      const v = await lab.field('vel'), near = [0, 0, 0], f = sono === undefined ? null : await P.flow(true);
      let asked = 0;
      for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
        const k = (j * 64 + i) * 4, q = f ? (Math.floor((j + 0.5) * K.SONO_N / 64) * K.SONO_N + Math.floor((i + 0.5) * K.SONO_N / 64)) * 2 : -1;
        const a = f ? [f[q], f[q + 1]] : [0, 0];
        near[0] += v[k] * a[0] + v[k + 1] * a[1]; near[1] += v[k] ** 2 + v[k + 1] ** 2; near[2] += a[0] ** 2 + a[1] ** 2;
        asked = Math.max(asked, Math.hypot(...a));
      }
      return { along: near[0] / Math.sqrt(near[1] * near[2] || 1), speed: Math.sqrt(near[1] / 4096), asked };
    };
    return { errs, b, push, closed: await own(1, 1.9), open: await own(0, 1.9), none: await own(1, undefined) };
  }),

  again: (page) => page.evaluate(async () => {
    const P = window.sonoLab, lab = window.lab;
    const show = async () => {
      await lab.create(64, 64, false);
      lab.dyeDisc(0.4, 0.5, 0.15, [1, 0.4, 0.2], 1); lab.flush();
      await lab.step(40, { thinGap: 1, sono: 1.9 });
      return { bubbles: await P.bubbles(true), sound: await P.sound(true), light: await P.light(true), glow: await P.glow(true) };
    };
    const a = await show(), b = await show(), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const errs = [await P.alone({}), await P.run(40, 1.9)];
    const was = { bubbles: await P.bubbles(), glow: await P.glow(), light: await P.light() };
    errs.push(await P.run(5, 1.9, 0));
    return { errs, alive: a.bubbles.length, lit: a.light.sum, twice: same(a, b), held: same(was, { bubbles: await P.bubbles(), glow: await P.glow(), light: await P.light() }), still: was.bubbles.length };
  }),

  move: (page) => page.evaluate(async () => {
    const P = window.sonoLab, lab = window.lab, o = { thinGap: 1, sono: 1.9 };
    await lab.create(96, 64, false);
    await lab.step(39, o);
    const old = await P.sound(true);
    await lab.step(1, o);
    const all = async () => ({ bubbles: await P.bubbles(true), sound: await P.sound(true), light: await P.light(true), glow: await P.glow(true) });
    const was = await all(), { taken } = await lab.regrid(128);
    let is = null, next = null, sound = null;
    try { is = await all(); await lab.step(1, o); next = await P.bubbles(true); sound = await P.sound(true); } catch { /* no dish of sound: told below */ }
    // How hard it swings is worked out afresh from the wave in every step, so the wave is asked for by the step after.
    const apart = (a, b) => { let off = 0, sum = 0; for (let k = 0; k < a.length; k += 4) for (const c of [0, 1]) { off += (a[k + c] - (b?.[k + c] ?? 0)) ** 2; sum += a[k + c] ** 2; } return Math.sqrt(off / sum); };
    return { taken, lost: ['bubbles', 'light', 'glow'].filter((k) => JSON.stringify(was[k]) !== JSON.stringify(is?.[k])), alive: was.bubbles.length, lit: was.light.sum, now: is?.bubbles.length ?? 0, next: next?.length ?? 0, off: apart(was.sound, sound), usual: apart(old, was.sound) };
  }),

  off: (page) => page.evaluate(async () => {
    const P = window.sonoLab, lab = window.lab;
    const over = (sono) => ({ thinGap: 1, sono });
    const hash = async () => { let h = 2166136261; for (const f of ['vel', 'dye']) { const a = new Uint32Array(new Float32Array(await lab.field(f)).buffer); for (const v of a) h = Math.imul(h ^ v, 16777619) >>> 0; } return h; };
    await lab.create(96, 64, false); lab.dyeDisc(0.4, 0.5, 0.15, [1, 0.4, 0.2], 1); lab.flush();
    for (let k = 0; k < 10; k++) { lab.finger(20 + k, 32, 4, 1, 0.4); lab.flush(0.004); await lab.step(1, over(undefined), true, false); }
    await P.cost(1, over(undefined)); // whatever a step makes once
    const before = { hash: await hash(), cost: await P.cost(4, over(undefined)), held: P.held() };
    await lab.step(3, over(1.9));
    const on = { held: P.held(), cost: await P.cost(4, over(1.9)) };
    await lab.step(1, over(undefined));
    const after = { held: P.held(), cost: await P.cost(4, over(undefined)) };
    const s = { physicsLens: 0.9, physicsLensType: 9, physicsLensDetail: 0.5 }, has = (v, layer) => P.beside(v, layer).sono ?? null;
    return { before, on, after, beside: { on: has(s, 0), loud: has({ ...s, physicsLensDetail: 1 }, 0), back: has(s, 1), other: has({ ...s, physicsLensType: 3 }, 0), zero: has({ ...s, physicsLens: 0 }, 0) } };
  }),
};

/** What each part is held to: pushes lines as [ok, name, numbers]. */
const clean = (r) => r.errs.every((e) => e === null);
const refused = (r) => (clean(r) ? '' : `; refused: ${r.errs.find(Boolean)}`);
const JUDGE = {
  table(r) {
    const top = Math.max(...[150, 155, 160, 165, 170].map((p) => bubble(p * 1000).light)), names = ['push', 'drift', 'radius', 'rate', 'loss', 'light'], t = [];
    for (const i of [4, 14, 21, 25, 29, 32, 36, 40]) {
      const b = bubble(i * r.step), by = [...names.slice(0, 5).map((k) => b[k]), b.light / top];
      const off = by.map((v, k) => Math.abs(r.rows[i][k] - v) / Math.max(Math.abs(v), k === 5 ? 1e-3 : 1e-30));
      const w = off.indexOf(Math.max(...off));
      t.push([off[w] < 0.005, `a bubble under ${n(i * r.step / 1e5, 3)} bar does what the table says`, `furthest out is its ${names[w]}, ${n(r.rows[i][w], 4)} (${n(by[w], 4)})`]);
    }
    return t;
  },
  stand(r, K) {
    const of = { level: () => ({ h: 0.003, oil: 0, took: 0 }), domed: (q) => ({ h: 0.0036 - 0.0024 * (q / 0.1) ** 2, oil: 0, took: 0 }), 'ringed with oil': (q) => ({ h: 0.003, oil: q > 0.03 && q < 0.06 ? 1 : 0, took: 0 }) };
    const level = standing(K, 0.2, of.level), t = [];
    for (const [name, d] of Object.entries(r)) {
      const a = beside(K, d.field, standing(K, 0.2, of[name]).P), plain = beside(K, d.field, level.P);
      t.push([clean(d) && d.bubbles === 0 && a.off < 0.08, `the sound standing on a dish ${name === 'level' ? 'that is level' : name}`, `${n(a.off * 100, 2)}% from the wave solved straight, ${n(a.loud, 3)} as loud${refused(d)}`]);
      if (name !== 'level') t.push([plain.off > 0.15, 'control: that is not the level dish\'s sound', `${n(plain.off * 100, 3)}% from it`]);
    }
    return t;
  },
  damp(r, K) {
    // Each bubble stands for SONO_WEIGHT; what a cell's crowd takes of its sound is its loss over the sound's energy there, and the loss is the bubble's own. Solved round and round until it stands.
    const many = K.SONO_WEIGHT / STREWN ** 2, h = 0.003, w = 2 * Math.PI * K.SONO_HZ;
    let took = () => 0, P = standing(K, 1.9, () => ({ h, oil: 0, took: 0 })).P;
    const quiet = P;
    const size = (p) => Math.hypot(...p);
    let now = Array.from({ length: 200 }, () => 0);
    for (let k = 0; k < 60; k++) {
      const next = now.map((v, i) => { const pa = Math.max(1, Math.min(2e5, size(P((i + 0.5) * 0.0005)))); return 0.6 * v + 0.4 * many * between(pa, 'loss') / (h * pa * pa / (2 * K.SONO_RHO * K.SONO_C ** 2)) / w; });
      now = next; took = (q) => next[Math.min(199, Math.floor(q / 0.0005))];
      P = standing(K, 1.9, (q) => ({ h, oil: 0, took: took(q) })).P;
    }
    const a = beside(K, r.field, P), free = beside(K, r.field, quiet);
    return [[clean(r) && a.off < 0.12, 'bubbles strewn over the dish leave it as quiet as what they take', `${n(a.off * 100, 3)}% from the wave solved straight with their loss in it, ${n(a.loud, 3)} as loud, ${r.laid} laid${refused(r)}`],
      [free.loud < 0.7, 'control: they do take something', `${n(free.loud, 3)} of the sound there would be without them`]];
  },
  drift(r, K) {
    const t = [];
    DRIFT.forEach(([at], i) => {
      // The dish's own sound, which `stand` holds to the straight solve, with its slope from a cubic laid through the forty-nine cells round the place.
      const { b, field } = r.out[i], x = at * 0.8, y = at * 0.6, { p, gx, gy } = slopeAt(K, field, x, y), pa = Math.hypot(...p), q = bubble(pa);
      const dot = (g) => (p[0] * g[0] + p[1] * g[1]) / pa, turn = (g) => (p[0] * g[1] - p[1] * g[0]) / pa, hold = 12 * Math.PI * K.SONO_ETA * q.radius, secs = 1 / 240 / K.SONO_SLOW;
      const should = [gx, gy].map((g) => (q.push * dot(g) + q.drift * turn(g)) / hold), went = b ? [(b[0] - x) / secs, (b[1] - y) / secs] : [NaN, NaN];
      const both = (Math.abs(q.push) * Math.hypot(dot(gx), dot(gy)) + Math.abs(q.drift) * Math.hypot(turn(gx), turn(gy))) / hold, out = (v) => v[0] * 0.8 + v[1] * 0.6;
      const up = out(should) * (dot(gx) * 0.8 + dot(gy) * 0.6) > 0;
      t.push([Math.hypot(went[0] - should[0], went[1] - should[1]) < 0.15 * both + 0.002, `${n(at * 1000, 3)} mm out, under ${n(pa / 1e5, 3)} bar, it goes ${up ? 'up' : 'down'} the sound`, `${n(out(went), 3)} m/s outward (${n(out(should), 3)}); ${n(Math.hypot(went[0] - should[0], went[1] - should[1]) / both * 100, 2)}% of its two pushes off`]);
    });
    t.push([clean(r) && t.some((l) => l[1].includes('goes up')) && t.some((l) => l[1].includes('goes down')), 'some go up it and some down', refused(r) || 'no errors']);
    return t;
  },
  pair(r, K) {
    const t = [], secs = 1 / 480 / K.SONO_SLOW;
    for (const o of r.out) {
      const pa = o.both[0]?.[3] ?? 1, q = bubble(pa);
      // Bubbles half way up between two hard sheets see each other and every mirrored one, a depth apart, up and down for ever.
      let pull = 0;
      for (let m = -400; m <= 400; m++) pull += o.d / (o.d ** 2 + (m * 0.003) ** 2) ** 1.5;
      const force = K.SONO_RHO * q.rate ** 2 / (4 * Math.PI) * pull * Math.exp(-((o.d / K.SONO_REACH_M) ** 2)), v = 2 * force / (12 * Math.PI * K.SONO_ETA * q.radius);
      const gap = (a, b) => b[0] - a[0], two = o.both.length === 2 ? gap(o.both[0], o.both[1]) : NaN, alone = gap(o.left[0] ?? [NaN], o.right[0] ?? [NaN]), closes = (alone - two) / secs;
      t.push([near(closes, v, 0.1, 1e-4), `two bubbles ${n(o.d * 1000, 2)} mm apart close on each other`, `at ${n(closes, 3)} m/s (${n(v, 3)}) under ${n(pa / 1e5, 3)} bar`]);
    }
    t.push([clean(r), 'nothing was refused', refused(r) || 'no errors']);
    return t;
  },
  light(r, K) {
    const t = [], keep = Math.exp(-1 / 60 / K.SONO_EYE_S), texel = (K.dish * 1000 / r.still.light.side) ** 2;
    for (const [name, s] of [['at rest', r.still], ['flying', r.flies]]) {
      const gave = (s.b?.[4] ?? NaN) * (1 - keep), got = s.light.sum * texel, far = s.b ? Math.hypot(s.b[0] - s.b[5], s.b[1] - s.b[6]) * 1000 : NaN;
      t.push([s.light.bad === 0 && near(got, gave, 0.02) && (name === 'at rest' ? far < 1 : far > 8), `the light of a bubble ${name} is all in the picture`, `${n(got, 4)} of the ${n(gave, 4)} it gave, over ${n(far, 3)} mm; ${s.light.bad} texels not a number`]);
    }
    const pa = Math.hypot(...standing(K, 0.67, () => ({ h: 0.003, oil: 0, took: 0 })).P(0)), top = Math.max(...[150, 155, 160, 165, 170].map((p) => bubble(p * 1000).light));
    t.push([near(r.still.b?.[4] ?? NaN, bubble(r.still.b?.[3] ?? 1).light / top, 0.03, 0.01), 'and is what its own collapse gives', `${n(r.still.b?.[4], 3)} under ${n((r.still.b?.[3] ?? NaN) / 1e5, 4)} bar (${n(bubble(r.still.b?.[3] ?? 1).light / top, 3)}); ${n(pa / 1e5, 4)} bar by the straight solve`]);
    const N = K.SONO_N, dx = K.dish / N, cell = (dx * 1000) ** 2, m = N / 2;
    r.loose.forEach((s, i) => {
      const takes = i ? [0.02, 0.05, 0.1] : [0, 0, 0], all = [0, 0, 0];
      for (let k = 0; k < N * N; k++) for (let c = 0; c < 3; c++) all[c] += s.glow[k * 4 + c] * cell;
      const should = takes.map((d) => s.gave * K.GLOW_ESCAPE / (K.GLOW_ESCAPE + K.GLOW_DYE * d));
      t.push([all.every((v, c) => near(v, should[c], 0.05)), i ? 'a dye takes its share of each colour of it' : 'the loose light is all that was given', `${all.map((v) => n(v, 3)).join(', ')} (${should.map((v) => n(v, 3)).join(', ')})`]);
      if (i) return;
      // A point of light in a thin sheet falls away as the modified Bessel function K0 of the distance over the length it wanders before it leaves.
      const far = [4, 8, 12].map((d) => s.glow[(m * N + m + d) * 4]), K0 = (x) => { let q = 0; for (let u = 0; u < 12; u += 0.001) q += Math.exp(-x * Math.cosh(u)) * 0.001; return q; }, ell = Math.sqrt(K.GLOW_D / K.GLOW_ESCAPE);
      const ratio = [far[1] / far[0], far[2] / far[0]], by = [8, 12].map((d) => K0(d * dx / ell) / K0(4 * dx / ell));
      t.push([near(ratio[0], by[0], 0.05) && near(ratio[1], by[1], 0.08), 'and thins with distance as light in a thin sheet does', `${ratio.map((v) => n(v, 3)).join(', ')} of it twice and three times as far out (${by.map((v) => n(v, 3)).join(', ')})`]);
    });
    t.push([clean(r), 'nothing was refused', refused(r) || 'no errors']);
    return t;
  },
  lens(r) {
    const t = [], loose = 2 * Math.sqrt(1 - 1 / 1.333 ** 2) * 1.333 ** 2;
    for (const s of r.out) {
      const dial = s.over.params?.[0] ?? 1, mix = s.over.mix ?? 1, physical = !!s.over.physical;
      let worst = 0, at = '';
      s.px.forEach((px, i) => {
        const dye = s.dye[i], deep = s.depth[i] / 0.002, most = Math.max(...dye), body = 1 - Math.exp(-2.4 * most * deep);
        px.forEach((v, c) => {
          // The stars through half the depth (the plate's own 2.8 a unit of dye over 2 mm), the loose light by how much dye there is to send it up and what colour that dye leaves, in the flash's own white, on a film that closes up.
          const light = (s.stars * Math.exp(-2.8 * 0.5 * dye[c] * deep) + loose * s.loose[c] * body * (1 - 0.9 * dye[c] / Math.max(most, 1e-4))) * [0.99, 1, 1.35][c];
          const lit = 1 - Math.exp(-3.4 * dial * light), under = physical ? s.plate[i][c] : Math.max(0, s.plate[i][c]) ** 2.2;
          const sum = under * (1 - mix) + lit * mix, drew = physical ? v : Math.max(0, v) ** 2.2, off = Math.abs(sum - drew);
          if (!(off <= worst)) { worst = off; at = `light ${n(drew, 3)}, by hand ${n(sum, 3)}`; }
        });
      });
      t.push([s.drawn && !s.error && worst < 0.006, `the picture by hand: ${s.name}`, `worst ${n(worst, 2)}; ${at}${s.error ? `; ${s.error}` : ''}`]);
    }
    const d = r.out[0].dye;
    t.push([d[1][1] > 0.15 && d[0][1] < 0.01 && r.out[0].px.flat().every((v) => v < 0.01), 'control: one place is dyed and one is not, and with no light both are black', `dye ${n(d[1][1], 2)} and ${n(d[0][1], 2)}`]);
    return t;
  },
  places(r) {
    const flat = (q) => q.px.flatMap((p) => p.slice(0, 3)), a = flat(r.before), b = flat(r.after), off = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    return [[!r.before.error && !r.after.error && off === 0, 'a person\'s own cartridge drawn after this lens has its noise back', `${n(off, 3)} at most off the picture it drew before`],
      [Math.max(...a) - Math.min(...a) > 0.3 && !r.lens.error && flat(r.lens).some((v) => v > 0.05), 'control: that picture is noise, and the lens between drew light', `${n(Math.min(...a), 2)} to ${n(Math.max(...a), 2)}; the lens up to ${n(Math.max(...flat(r.lens)), 2)}`]];
  },
  flow(r, K) {
    const b = r.b, t = [], secs = 1 / 240 / K.SONO_SLOW, v = [0, 1].map((c) => (b[c] - [0.0112, 0.0084][c]) / secs), radius = bubble(b[3]).radius, cell = K.dish / K.SONO_N;
    // The force on a slipping bubble's wall, for as many as it stands for and as slow as their clock, held against the glass by 12 eta / h^2 over the column of liquid it is in: h is 3 mm here, and the solver's own glass is the rest gap's.
    const should = v.map((q) => 12 * Math.PI * K.SONO_ETA * radius * q * K.SONO_WEIGHT / K.SONO_SLOW / (0.003 * cell ** 2) * K.gapM ** 2 / (12 * K.SONO_ETA));
    t.push([clean(r) && [0, 1].every((c) => near(r.push[c], should[c], 0.08)) && Math.hypot(...should) > 1e-4, 'the speed a bubble\'s drag asks of the liquid is its force against the glass', `${n(r.push[0], 3)}, ${n(r.push[1], 3)} m/s (${n(should[0], 3)}, ${n(should[1], 3)})${refused(r)}`]);
    t.push([r.closed.speed > 1e-4 && r.closed.along > 0.3, 'in the app the liquid goes where they drag it', `${n(r.closed.speed, 3)} (solver units) over the dish, ${n(r.closed.along, 2)} along the push; most asked ${n(r.closed.asked, 3)} m/s`]);
    t.push([r.none.speed < r.closed.speed * 1e-3, 'control: the same dish without the lens does not stir', n(r.none.speed, 3)]);
    t.push([r.open.speed < r.closed.speed * 1e-3 && r.open.asked > 1e-4, 'on the open dish the bubbles are there and do not push', n(r.open.speed, 3)]);
    return t;
  },
  again(r) {
    return [[r.twice && r.alive > 50 && r.lit > 1, 'the same show twice is the same to the bit', `${r.alive} bubbles, light ${n(r.lit, 4)}`],
      [clean(r) && r.held && r.still > 50, 'and a plate held still is held', `${r.still} bubbles${refused(r)}`]];
  },
  move(r) {
    return [[r.taken && r.lost.length === 0 && r.alive > 50 && r.lit > 1, 'the grid moves, and the bubbles and their light are as they were', `${r.now} of ${r.alive} bubbles${r.lost.length ? `; not the same: ${r.lost}` : ''}`],
      [r.next > r.alive * 0.8 && r.off < 1.5 * r.usual && r.off < 0.5, 'and the sound goes on from where it was', `${n(r.off * 100, 2)}% changed over the next step (${n(r.usual * 100, 2)}% over the one before the move), ${r.next} bubbles`]];
  },
  off(r, K, cut) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), t = [];
    const c = (q) => `${q.textures} textures, ${q.buffers} buffers, ${q.passes} passes, ${q.dispatches} dispatches`;
    t.push([!r.before.held.plate && r.before.cost.sono === 0 && same(r.before.cost, cut.before.cost), 'the lens off, a step asks for what it asks for with the feature cut out', `${c(r.before.cost)}; cut out: ${c(cut.before.cost)}`]);
    t.push([r.before.hash === cut.before.hash, 'the lens off, the liquid and the dye are equal to the bit', `${r.before.hash.toString(16)}, cut out ${cut.before.hash.toString(16)}`]);
    t.push([r.on.held.plate && r.on.held.groups > 0 && r.on.cost.sono > 0 && r.on.cost.passes > r.before.cost.passes, 'control: the lens on, the same counter sees the sound', c(r.on.cost)]);
    t.push([!r.after.held.plate && r.after.held.groups === 0 && same(r.after.cost, r.before.cost), 'switched off again, it holds nothing and costs nothing', `${c(r.after.cost)}; ${r.after.held.groups} groups kept`]);
    const b = r.beside;
    t.push([near(b.on, 1.5, 1e-6) && near(b.loud, 2.4, 1e-6) && b.back === null && b.other === null && b.zero === null, 'the step asks for it with this lens up, as loud as Lens Detail, on the front plate, and never else', `half way ${b.on}, full ${b.loud}; back plate ${b.back}; another lens ${b.other}; lens at 0 ${b.zero}`]);
    return t;
  },
};

// ------------------------------------------------------------------- the runs

const KERNELS = 'gpu/wgsl/sono.ts', COVER = 'gpu/fluid/cover.ts', LENS = 'gpu/wgsl/lenses/sonoluminescence.ts', PLATE = 'gpu/sonoPlate.ts';
const NOPUSH = ['    if (this.sonoPlate && this.thinLive) this.addFlow(', '    if (this.sonoPlate && false) this.addFlow('];
/** The feature cut out of the step: what `off` is compared with. */
const CUT = patched('cut', COVER, [['    this.stepSono(enc, p);\n', ''], NOPUSH]);
/** Each part's fault, and how many of its lines must go red. */
const FAULT = {
  table: ['a row of the table written wrong', patched('row', 'lib/sono.ts', [['[1.434e-14, -1.859e-14, 0.00001199,', '[1.434e-14, -1.859e-14, 0.00001239,']])],
  stand: ['a sound that does not feel the depth', patched('flat', KERNELS, [['return 2.0 * a * b / (a + b) * (now[o] - p);', 'return (now[o] - p);']])],
  damp: ['bubbles that take nothing from the sound', patched('free', KERNELS, [['bed[k] = vec4f(moves, 1.0 / gives, (took +', 'bed[k] = vec4f(moves, 1.0 / gives, (0.0 * took +']])],
  drift: ['the push of a sound that runs outward left out', patched('nodrift', KERNELS, [['var force = row.push * slope + row.drift * phase;', 'var force = row.push * slope;']])],
  pair: ['a pull as in open water, with no glass', patched('open', KERNELS, [['let shut = 2.0 * sqrt(open) / s.z;', 'let shut = 0.0;']])],
  light: ['a trail drawn past the end of its own curve', patched('overrun', KERNELS, [['let x = clamp(at, -6.0, 6.0);', 'let x = at;']])],
  lens: ['loose light that does not take the dye\'s colour', patched('grey', LENS, [['let hue = vec3f(1.0) - 0.9 * dye / max(most, 1e-4);', 'let hue = vec3f(1.0);']])],
  places: ['places kept for the next shader', patched('kept', 'gpu/cartridgePass.ts', [['builtInId === undefined ? undefined : PLACES_BY_ID', 'builtInId === undefined ? this.pipelinePlaces : PLACES_BY_ID'], ['      this.pipelinePlaces = undefined;\n', '']])],
  flow: ['a push that is never laid', patched('nopush', COVER, [NOPUSH])],
  again: ['a held plate that is stepped', patched('unheld', PLATE, [['    if (dt <= 0) return;\n', '']])],
  move: ['a dish left behind by the grid', patched('behind', COVER, [['this.sonoPlate.take(enc, carry.sono, this.particleTiming);', 'this.sonoPlate.reset();']])],
  off: ['a sound carried whatever the lens', patched('always', COVER, [['    if (p.sono === undefined) {', '    if (false) {'], ['this.sonoPlate.step(enc, p.sono,', 'this.sonoPlate.step(enc, p.sono ?? 0,']])],
};

async function read(part, plugin) {
  const { page, close } = await openLab({ entry: 'scripts/lab-sono.ts', plugins: plugin ? [plugin] : [], tag: plugin?.name ?? '' });
  try { return await READ[part](page); } finally { await close(); }
}

const t0 = Date.now();
const names = Object.keys(READ).filter(want);
if (names.length === 0) { console.log(`no such part: ${parts}`); process.exit(1); }
const jobs = [];
for (const p of names) {
  jobs.push({ p, plugin: null });
  if (p === 'off') jobs.push({ p, plugin: CUT, cut: true });
  if (faults) jobs.push({ p, plugin: FAULT[p][1], fault: true });
}
let K = null;
// Three labs at a time: each is a browser drawing on the processor.
const queue = [async () => {
  const { page, close } = await openLab({ entry: 'scripts/lab-sono.ts', tag: 'numbers' });
  try { K = await page.evaluate(() => { const { SONO_ROWS, ...k } = window.sonoLab.numbers; return k; }); } finally { await close(); }
}, ...jobs.map((j) => async () => { const t = Date.now(); j.got = await read(j.p, j.plugin); j.took = Math.round((Date.now() - t) / 1000); })];
await Promise.all([0, 1, 2].map(async () => { for (let j = queue.shift(); j; j = queue.shift()) await j(); }));

for (const p of names) {
  const of = (f) => jobs.find((j) => j.p === p && f(j))?.got;
  const cut = of((j) => j.cut);
  for (const [ok, name, got] of JUDGE[p](of((j) => !j.plugin), K, cut)) say(p, ok, name, got);
  if (faults) {
    const red = JUDGE[p](of((j) => j.fault), K, cut).filter(([ok]) => !ok);
    say(p, red.length > 0, `fault put back: ${FAULT[p][0]}`, red.length ? `${red.length} red, first: ${red[0][1]} (${red[0][2]})` : 'nothing went red');
  }
}
let part = '';
for (const l of lines) {
  if (l.part !== part) { part = l.part; console.log(`\n${part}`); }
  console.log(`  ${l.ok ? 'ok  ' : 'FAIL'} ${l.name}: ${l.got}`);
}
const bad = lines.filter((l) => !l.ok).length;
if (process.argv.includes('--times')) console.log(`\n${jobs.map((j) => `${j.p}${j.fault ? ' (fault)' : ''} ${j.took} s`).join(', ')}`);
console.log(`\n${bad ? `${bad} FAILED of ${lines.length}` : `all ${lines.length} passed`} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(bad ? 1 : 0);
