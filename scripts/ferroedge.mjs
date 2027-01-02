#!/usr/bin/env node
/**
 * Phase Edge sets how wide the ferrofluid's edge rests, and Magnet Strength
 * past 1 reaches the field it asks for under the music (PLAN QA-33b-3).
 *
 *   npm run ferroedge     (node, float64, a second)
 *
 * What was reported: on Magnet Garden the seven Ferrofluid dials flattened
 * the plate (QA-33b-3). Two of the causes were numbers, not flows, and are
 * held here; the third (the ferrofluid packed past full against the dish's
 * open rim, where the thin gap's pressure is not solved) is the shaders'
 * phaseOut and packDamp, which the lab's ferro checks run.
 *
 * ## Phase Edge
 *
 * The ferrofluid's edge is a diffuse interface, Cahn–Hilliard's: a free
 * energy W·f(c) + ½|∇c|² with the double well f = c²(1 − c)², whose
 * derivative is 2c(1 − c)(1 − 2c). Since PLAN 9aa-13 the clear side of the
 * well is the double obstacle's, and the whole is scaled so the edge's tension and
 * width stay the quartic's, so the numbers below still hold. The check reads the term
 * phaseMu writes, and the separation's mobility, out of the shader's own text
 * (labyrinth.ts) and runs those.
 * A flat edge at rest balances the two, c′ = √(2W) c(1 − c), so
 * c = 1 / (1 + e^(−√(2W) x)) and its width from 10% to 90% is
 * 2 ln 9 / √(2W) cells: W is what says how sharp the edge is, and the
 * mobility M only how fast it gets there. Phase Edge used to reach only M,
 * so the dial moved the edge's width by a cell over its whole travel.
 *
 * The check relaxes a 1-D edge with the solver's own discrete operator
 * (W·f′(c) less the 3-point Laplacian) to rest, at the W phaseWellOf gives
 * along the dial, and asks:
 *
 *  1. the dial's default (0.35), the owner's looks (0.3486) and the two
 *     looks at 0.75 keep W = 1, the edge they always had, and phaseCHPlan
 *     plans them exactly as it did before W followed the dial;
 *  2. the resting width follows 2 ln 9 / √(2W) within the grid's own error
 *     (under 10%: measured 1% at W 0.25, an edge six cells wide, and 6.6% at
 *     W 2.2, where it is two cells and the 3-point Laplacian is no longer
 *     the continuum's), and narrows monotonically as the
 *     dial goes up: at 0 it is twice as wide as at 1;
 *  3. every substep phaseCHPlan plans stays inside the explicit biharmonic
 *     step's limit for that W, M dt (64 + 16 W) under 1.9 (the limit
 *     phaseMu itself is held to).
 *
 * ## The magnet's pulse
 *
 *  4. magnetPulse at a dial up to 1 is what the old pulse was, min(1, …),
 *     everywhere on a grid of energy and kick; past 1 it is capped at the
 *     dial, so Magnet Strength 3 reaches 3 on a loud kick, not 1.
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

mkdirSync('node_modules/.cache', { recursive: true });
const out = `node_modules/.cache/ferroedge-${process.pid}.mjs`;
await build({
  stdin: { contents: "export * from './src/gpu/fluid/phase.ts'; export { CH_SUBSTEPS } from './src/gpu/fluid/constants.ts'; export { magnetPulse } from './src/lib/magnetSize.ts'; export { LABYRINTH_KERNELS } from './src/gpu/wgsl/fluid/labyrinth.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { phaseWellOf, phaseCHPlan, PHASE_CH_STABLE, PHASE_CH_MAX_M, PHASE_CH_SUBSTEPS, PHASE_CH_GRID, CH_SUBSTEPS, magnetPulse, LABYRINTH_KERNELS } = await import(`../${out}`);
rmSync(out, { force: true });

// The shader's own well and mobility, compiled from its text: a copy of the formula here
// would go on passing when the shader's changed.
const wgsl = (src, re, what) => {
  const m = src.match(re);
  if (!m) { console.log(` FAIL ${what} is not where this check reads it in labyrinth.ts`); process.exit(1); }
  return m[1];
};
const select = (f, t, c) => (c ? t : f);
const wellText = wgsl(LABYRINTH_KERNELS.phaseMu, /let local = ([^;]+);/, 'the well');
const edgeWell = Number(wgsl(LABYRINTH_KERNELS.phaseMu, /const EDGE_WELL = ([\d.]+);/, 'EDGE_WELL'));
const wellMu = new Function('EDGE_WELL', 'select', `return (c, well, lap) => ${wellText};`)(edgeWell, select);
const mobOf = (kernel) => new Function('min', `return (cp, cq) => ${wgsl(LABYRINTH_KERNELS[kernel], /fn mob\(cp: f32, cq: f32\) -> f32 \{ return ([^;]+); \}/, `${kernel}'s mobility`)};`)(Math.min);

// 1. The saved looks keep their edge, and their plan.
{
  const kept = [0.3486, 0.35, 0.5, 0.75].map((s) => [s, phaseWellOf(s)]);
  // phaseCHPlan before W followed the dial (main at 3eb55f2f), written out: M dt per substep paced by
  // the real seconds and 1/dx², split into substeps of PHASE_CH_MAX_M at most, each held to PHASE_CH_STABLE.
  const before = (sh, seconds, n) => {
    const mStep = CH_SUBSTEPS * (0.006 + 0.012 * sh) * (seconds * 60) * ((n * n) / (PHASE_CH_GRID * PHASE_CH_GRID));
    const subs = Math.max(1, Math.min(PHASE_CH_SUBSTEPS, Math.ceil(mStep / PHASE_CH_MAX_M - 1e-9)));
    return [subs, Math.min(PHASE_CH_STABLE, mStep / subs)];
  };
  const plans = [];
  for (const n of [128, 192, 256, 512, 1024]) for (const secs of [1 / 120, 1 / 60, 1 / 30]) for (const sh of [0.3, 0.3486, 0.35, 0.5, 0.75]) {
    const a = phaseCHPlan(sh, secs, n, new Float64Array(2)), b = before(sh, secs, n);
    plans.push(a[0] === b[0] && Math.abs(a[1] - b[1]) < 1e-15);
  }
  check('the default, the owner\'s looks and the looks at 0.75 keep the double well they always had (W = 1)',
    kept.every(([, w]) => w === 1), kept.map(([s, w]) => `${s} → ${w}`).join(', '));
  check('phaseCHPlan plans those looks exactly as it did, substeps and M dt', plans.every(Boolean), `${plans.filter(Boolean).length}/${plans.length}`);
}

// 2. The edge at rest, relaxed with the solver's own operator.
const restWidth = (W) => {
  const N = 160;
  let c = new Float64Array(N);
  for (let i = 0; i < N; i++) c[i] = i < N / 2 ? 0 : 1;
  // Allen–Cahn descent of the same energy: the same rest profile as Cahn–Hilliard, reached quickly.
  const dt = 0.2 / (2 + W);
  for (let it = 0; it < 40000; it++) {
    const nx = new Float64Array(N);
    nx[0] = 0; nx[N - 1] = 1;
    for (let i = 1; i < N - 1; i++) {
      const ci = c[i];
      const mu = wellMu(ci, W, c[i + 1] + c[i - 1] - 2 * ci);
      // Held to 0..1, as the shares phaseMu reads are.
      nx[i] = Math.max(0, Math.min(1, ci - dt * mu));
    }
    c = nx;
  }
  const at = (v) => { for (let i = 1; i < N; i++) if (c[i - 1] < v && c[i] >= v) return i - 1 + (v - c[i - 1]) / (c[i] - c[i - 1]); return NaN; };
  return at(0.9) - at(0.1);
};
{
  const dial = [0, 0.15, 0.3, 0.35, 0.75, 0.85, 1];
  const rows = dial.map((s) => { const W = phaseWellOf(s); return { s, W, w: restWidth(W), want: (2 * Math.log(9)) / Math.sqrt(2 * W) }; });
  const worst = Math.max(...rows.map((r) => Math.abs(r.w / r.want - 1)));
  check('the edge rests at 2 ln 9 / √(2W) cells from 10% to 90%, the double well\'s own width', worst < 0.1,
    rows.map((r) => `${r.s}: W ${r.W.toFixed(3)} width ${r.w.toFixed(2)} (want ${r.want.toFixed(2)})`).join('; ') + `; worst ${(worst * 100).toFixed(1)}%`);
  const mono = rows.every((r, k) => k === 0 || r.w <= rows[k - 1].w + 1e-9);
  const span = rows[0].w / rows[rows.length - 1].w;
  check('Phase Edge narrows the edge as it goes up, twice as wide at 0 as at 1', mono && span > 2 && span < 3.5,
    `widths ${rows.map((r) => r.w.toFixed(2)).join(' ≥ ')}, 0 over 1 ${span.toFixed(2)}×`);
}

// The tension the repulsion is scaled by (phaseMu's sigma, √(2W)/6) is the one this well has: ∫√(2f) dc from
// empty to full, f the running sum of the well's own slope.
{
  const M = 200000, said = 1 / Number(wgsl(LABYRINTH_KERNELS.phaseMu, /let sigma = sqrt\(2\.0 \* well\) \/ ([\d.]+);/, 'the tension'));
  let f = 0, tension = 0;
  for (let i = 0; i < M; i++) { const c = (i + 0.5) / M, df = wellMu(c, 1, 0) / M; tension += Math.sqrt(Math.max(0, 2 * (f + df / 2))) / M; f += df; }
  check('the two halves of the well meet at one height, and its tension is the one the repulsion is scaled by',
    Math.abs(f) < 1e-6 && Math.abs(tension / (said * Math.SQRT2) - 1) < 1e-3, `full less empty ${f.toExponential(1)}; ∫√(2f) dc ${tension.toFixed(5)} against ${(said * Math.SQRT2).toFixed(5)}`);
}

// 3. A thread thinner than the gap gathers (PLAN 9aa-13). A finger pulled out to 15% of the gap has to
// draw itself together or be drawn back: ferrofluid does not dissolve in what is round it. The well and
// mobility main had until then spread this thread from 17 cells over 2% to 47 and its peak from 0.15 to
// 0.04 (the deep plate's, to 0.01), which is the film that stood between the magnet's fingers.
{
  const N = 120, dt = 0.02;
  const run = (kernel) => {
    const mob = mobOf(kernel);
    let c = Float64Array.from({ length: N }, (_, i) => 0.15 * Math.exp(-(((i - N / 2) / 6) ** 2)));
    const was = Math.max(...c), from = c.filter((v) => v > 0.02).length, sum0 = c.reduce((a, b) => a + b, 0);
    for (let it = 0; it < 40000; it++) {
      const cl = c.map((v) => Math.max(0, Math.min(1, v)));
      const mu = cl.map((v, i) => wellMu(v, 1, cl[Math.min(N - 1, i + 1)] + cl[Math.max(0, i - 1)] - 2 * v));
      const nx = Float64Array.from(c);
      for (let i = 1; i < N; i++) { const f = dt * mob(cl[i - 1], cl[i]) * (mu[i - 1] - mu[i]); nx[i] += f; nx[i - 1] -= f; }
      c = nx;
    }
    return { kernel, was, from, peak: Math.max(...c), wide: c.filter((v) => v > 0.02).length, kept: c.reduce((a, b) => a + b, 0) / sum0 };
  };
  const arms = ['phaseCH', 'phaseCHVolume'].map(run);
  check('a thread of ferrofluid at 15% of the gap draws together, on the deep plate and the thin one', arms.every((a) => a.peak > 1.5 * a.was && a.wide < a.from && Math.abs(a.kept - 1) < 1e-9),
    arms.map((a) => `${a.kernel}: peak ${a.was.toFixed(2)} → ${a.peak.toFixed(2)}, cells over 2% ${a.from} → ${a.wide}, ${(a.kept * 100).toFixed(2)}% kept`).join('; '));
}

// 3. Every plan stays inside the explicit step's limit for its W.
{
  let worst = 0, at = '';
  for (let s = 0; s <= 1.0001; s += 0.05) for (const n of [128, 256, 512, 1024]) for (const secs of [1 / 120, 1 / 60, 1 / 30]) {
    const W = phaseWellOf(s);
    const [subs, m] = phaseCHPlan(s, secs, n, new Float64Array(2));
    const k = m * (64 + 16 * W);
    if (subs > 0 && k > worst) { worst = k; at = `Phase Edge ${s.toFixed(2)}, ${n}², ${(1 / secs).toFixed(0)} steps/s, ${subs} substeps`; }
  }
  check('every Cahn–Hilliard substep stays under the explicit limit, M dt (64 + 16 W) < 1.9', worst > 0 && worst < 1.9, `worst ${worst.toFixed(3)} at ${at}; PHASE_CH_MAX_M ${PHASE_CH_MAX_M}`);
}

// 4. The magnet's pulse.
{
  const old = (ms, e, k) => Math.min(1.0, ms * (0.4 + 0.4 * e + 0.8 * k));
  let same = 0, all = 0;
  for (let ms = 0.05; ms <= 1.0001; ms += 0.05) for (let e = 0; e <= 1.0001; e += 0.1) for (let k = 0; k <= 1.0001; k += 0.1) {
    all++; if (Math.abs(magnetPulse(ms, e, k) - old(ms, e, k)) < 1e-12) same++;
  }
  check('a Magnet Strength up to 1 pulses with the music exactly as it did', same === all, `${same}/${all} the same`);
  const loud = magnetPulse(3, 1, 1), quiet = magnetPulse(3, 0, 0), mid = magnetPulse(2, 0.5, 0.25);
  check('Magnet Strength 3 reaches 3 on a loud kick (was held to 1), and 1.2 at silence', Math.abs(loud - 3) < 1e-12 && Math.abs(quiet - 1.2) < 1e-12 && Math.abs(mid - 1.6) < 1e-12,
    `3 loud ${loud}, 3 silent ${quiet}, 2 at half ${mid} (old ${old(3, 1, 1)}, ${old(3, 0, 0)}, ${old(2, 0.5, 0.25)})`);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
