#!/usr/bin/env node
/**
 * A small oil cell between the glasses stays round (PLAN 38w-7).
 *
 *   npm run cellround      (the lab: any adapter that computes; lab28)
 *
 * What was reported: filmed 2026-11-21, Classic's smallest cells read as
 * rounded squares, not discs. A drop of oil squashed between two glasses is
 * round: its surface tension pulls the rim to the shortest outline for its
 * area, and the glass has no axes. Only the solver's square cells do, so any
 * fourfold shape a still drop takes, the same way round on every drop, is
 * the grid printed on the liquid.
 *
 * Laid: seven drops of oil (radius 3 to 8 cells) in clean water on
 * a 192² thin gap, each centre off the cell grid by its own fraction, with
 * Classic's liquid settings (Oil Tension, Oil Bodies, Film Hold, the gap) on
 * the lab's plate, not the whole look as the app runs it, on a
 * still plate (no rock, no stir, no hand), stepped five seconds. Each drop is
 * found as a body of the oil field over half, and its rim read along 128
 * rays from its centroid where the field (bilinear) crosses one half, to a
 * fiftieth of a cell. Of the radius r(θ): the fourfold Fourier part over the
 * mean (a true square reads 0.07; its sign says which way the square sits:
 * negative for corners on the diagonals, the grid's own square), and the
 * stray from round, the rms of r(θ) with its mean, its offset and its
 * ellipse (harmonics 0 to 2) taken out, in cells.
 *
 * Measured, SwiftShader, 2026-12-14, the five drops of 4.5 to 8 cells (as laid:
 * fourfold 0.0008, so the lay is round):
 *
 *                                          fourfold   signed    stray
 *   normals by central differences (the control)
 *                                           0.0049    -0.0049   0.025
 *   normals isotropic (grad, src/gpu/wgsl/fluid/capillary.ts)
 *                                           0.0014     0.0000   0.012
 *   no capillary step (Oil Tension 0; a scratch probe, drops placed apart)
 *                                           0.0004     0.0000   0.011
 *
 * Measured, SwiftShader, 2026-12-18, Jain's phase field (53-16):
 *
 *   edge 0.40 cells, as it came (#1715)     fails: stray 0.042
 *   edge 0.75, curvature as a divergence of nine round normals, the edge
 *   force read through a three-cell blur    0.0010    -0.0005   0.014
 *     (round, but pinch's threads beaded 5.55 widths apart: not landed)
 *   Measured 2026-12-19, the hybrid that landed: edge 0.50, curvature as
 *   above, half a Cahn-Hilliard step before Jain's (phase.ts MIX_PHASE_CH)
 *                                           0.0011    -0.0011   0.012
 *   the control (axis normals, gradIn too)  0.0057    -0.0057   0.026
 *
 * Asked:
 *
 *   1. the drops are round: their mean fourfold part ≤ ROUND4
 *   2. not one square: the mean signed fourfold part within ±COMMON4 (a
 *      grid's print is the same way round on every drop; a drop's own
 *      wobble is not). Under ROUND4, so it asks more than line 1 does: a
 *      mean signed part can never be larger than the mean part itself
 *   3. the mean stray from round ≤ STRAY cells
 *   4. each drop kept its size (its mean radius within SIZE_KEPT of the
 *      laid), so a plate that dissolved, merged or lost its drops cannot pass
 *   5. the control, the same lab with the edge's normals (grad) by central
 *      differences along the axes as they were, fails lines 1, 2 and 3: the bars part the two, so they read the
 *      grid's print, not a number either would pass. Its per-drop signs, at
 *      4.5 to 8 cells: -0.0020 -0.0049 -0.0065 -0.0059 -0.0051, every one
 *
 * Printed, not judged: the drops of 3 and 3.5 cells (under Classic's lay's
 * floor; Cahn–Hilliard shrinks them, PLAN 53-3d) and each drop's numbers.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const N = 192;
const STEPS = 300;
const RADII = [3, 3.5, 4.5, 5, 6, 7, 8];
const JUDGED = 4;       // cells: the drops judged are those laid at least this big
const ROUND4 = 0.0025;  // the control 0.0049, now 0.0014
const COMMON4 = 0.0012; // the control -0.0049, now 0.0000, as laid -0.0005
const STRAY = 0.018;    // cells: the control 0.025, now 0.012, no tension 0.011
const SIZE_KEPT = 0.1;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/* The control: the edge's normals as they were before PLAN 38w-7, the oil's gradient by central differences along the axes. */
const ISO_HEAD = 'fn grad(p: vec2i, n: f32) -> vec2f {\n  let ne = cs(p + vec2i(1, 1), n);';
const OLD_GRAD = `fn grad(p: vec2i, n: f32) -> vec2f {
  return 0.5 * vec2f(cs(p + vec2i(1, 0), n) - cs(p - vec2i(1, 0), n), cs(p + vec2i(0, 1), n) - cs(p - vec2i(0, 1), n));
}
fn gradIso(p: vec2i, n: f32) -> vec2f {
  let ne = cs(p + vec2i(1, 1), n);`;
/* And the same for the normals the curvature differences, which grad's stencil reads off one 5 × 5 read (53-16). */
const ISO_IN_HEAD = 'fn gradIn(c: ptr<function, array<f32, 25>>, k: i32) -> vec2f {\n';
const OLD_IN = `fn gradIn(c: ptr<function, array<f32, 25>>, k: i32) -> vec2f {
  return 0.5 * vec2f((*c)[k + 1] - (*c)[k - 1], (*c)[k + 5] - (*c)[k - 5]);
}
fn gradInIso(c: ptr<function, array<f32, 25>>, k: i32) -> vec2f {
`;
const CONTROL = {
  name: 'grad-axes',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]capillary\.ts$/ }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(ISO_HEAD).length - 1;
      if (found !== 1) throw new Error(`cellround: the control found ${found} of 1 isotropic gradient in wgsl/fluid/capillary.ts`);
      const foundIn = s.split(ISO_IN_HEAD).length - 1;
      if (foundIn !== 1) throw new Error(`cellround: the control found ${foundIn} of 1 isotropic gradient on a read in wgsl/fluid/capillary.ts`);
      return { contents: s.replace(ISO_HEAD, OLD_GRAD).replace(ISO_IN_HEAD, OLD_IN), loader: 'ts' };
    });
  },
};

const run = (page) => page.evaluate(async ({ N, STEPS, RADII }) => {
  const s0 = lab.look('classic').settings;
  if (!(s0.oilTension > 0)) throw new Error('cellround: Classic no longer has Oil Tension: no capillary step to read');
  const over = { thinGap: 1, bubbleClear: 1, advection: s0.advection, plateCurve: s0.plateCurve, depthDrag: s0.depthDrag, platePressure: s0.platePressure,
    oilTension: s0.oilTension, oilBodies: s0.oilBodies, filmHold: s0.filmHold, diff: s0.diffusionRate, turbScale: 0 };
  await lab.create(N, N);
  const s = lab.solver();
  // On a ring round the middle, far from each other and the rim, each centre off the cell grid by its own fraction.
  const laid = RADII.map((r, i) => {
    const t = (i / RADII.length) * 2 * Math.PI + 0.3;
    return { r, x: (Math.round(N * (0.5 + 0.22 * Math.cos(t))) + 0.13 + 0.11 * i) / N, y: (Math.round(N * (0.5 + 0.22 * Math.sin(t))) + 0.71 - 0.09 * i) / N };
  });
  for (const d of laid) s.addMix(d.x, d.y, d.r / N, { oil: 1 });
  const read = async () => {
    const m = await s.readChemistry('mix');
    if (m.n !== N) throw new Error(`cellround: the mix is ${m.n}², the plate ${N}²`);
    const c = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : m.data[(i + j * N) * 4];
    const bil = (x, y) => {
      const i = Math.floor(x - 0.5), j = Math.floor(y - 0.5), fx = x - 0.5 - i, fy = y - 0.5 - j;
      return (c(i, j) * (1 - fx) + c(i + 1, j) * fx) * (1 - fy) + (c(i, j + 1) * (1 - fx) + c(i + 1, j + 1) * fx) * fy;
    };
    const seen = new Uint8Array(N * N), out = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (seen[i + j * N] || c(i, j) < 0.5) continue;
      const st = [[i, j]]; seen[i + j * N] = 1;
      let sx = 0, sy = 0, sw = 0, cells = 0;
      while (st.length) {
        const [a, b] = st.pop(), w = c(a, b);
        sx += (a + 0.5) * w; sy += (b + 0.5) * w; sw += w; cells++;
        for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const p = a + da, q = b + db;
          if (p >= 0 && q >= 0 && p < N && q < N && !seen[p + q * N] && c(p, q) >= 0.5) { seen[p + q * N] = 1; st.push([p, q]); }
        }
      }
      if (cells < 6) continue;
      const cx = sx / sw, cy = sy / sw, K = 128, rs = [];
      for (let k = 0; k < K; k++) {
        const t = (k / K) * 2 * Math.PI, dx = Math.cos(t), dy = Math.sin(t);
        let r = 0.1, prev = bil(cx, cy), hit = NaN;
        for (; r < 30; r += 0.02) {
          const v = bil(cx + dx * r, cy + dy * r);
          if (v < 0.5) { hit = r - 0.02 * (0.5 - v) / Math.max(1e-6, prev - v); break; }
          prev = v;
        }
        rs.push(hit);
      }
      if (rs.some((r) => !Number.isFinite(r))) continue;
      const fit = [0, 1, 2, 4].map((h) => {
        let a = 0, b = 0;
        rs.forEach((r, k) => { const t = (k / K) * 2 * Math.PI; a += r * Math.cos(h * t); b += r * Math.sin(h * t); });
        return [a / K, b / K];
      });
      const mean = fit[0][0];
      let stray = 0;
      rs.forEach((r, k) => {
        const t = (k / K) * 2 * Math.PI;
        let m = mean;
        for (const h of [1, 2]) m += 2 * (fit[h][0] * Math.cos(h * t) + fit[h][1] * Math.sin(h * t));
        stray += (r - m) ** 2;
      });
      // The fourfold part: its size over the mean, and its cos 4θ share (negative: corners on the diagonals, the grid's square).
      out.push({ cx, cy, mean, four: 2 * Math.hypot(...fit[3]) / mean, signed: 2 * fit[3][0] / mean, stray: Math.sqrt(stray / K) });
    }
    return out;
  };
  // Each drop found again by its laid centre.
  const match = (bodies) => laid.map((d) => {
    let best = null, bd = Infinity;
    for (const b of bodies) { const e = Math.hypot(b.cx - d.x * N, b.cy - d.y * N); if (e < bd) { bd = e; best = b; } }
    return bd < d.r ? { laid: d.r, ...best } : { laid: d.r, missing: true };
  });
  await lab.step(1, over, true);
  const start = match(await read());
  await lab.step(STEPS - 1, over, true);
  return { start, end: match(await read()) };
}, { N, STEPS, RADII });

const plain = await openLab();
const control = await openLab({ plugins: [CONTROL], tag: CONTROL.name });
let now, then;
try {
  if (control.js === plain.js) throw new Error('cellround: the control built the same bundle as the plain lab (its edit matched nothing)');
  [now, then] = await Promise.all([run(plain.page), run(control.page)]);
} finally { await plain.close(); await control.close(); }

const row = (d) => d.missing ? `${String(d.laid).padStart(4)} cells laid: gone`
  : `${String(d.laid).padStart(4)} cells laid: r ${d.mean.toFixed(2)}, fourfold ${d.four.toFixed(4)} (signed ${d.signed >= 0 ? '+' : ''}${d.signed.toFixed(4)}), stray ${d.stray.toFixed(3)} cells`;
for (const [name, r] of [['laid (the lay itself)', now.start], ['five seconds on', now.end], ['the control (normals along the axes), five seconds on', then.end]]) {
  console.log(`   ${name}:`);
  for (const d of r) console.log(`     ${row(d)}`);
}

const judged = (r) => r.filter((d) => d.laid >= JUDGED);
const mean = (r, k) => r.reduce((a, d) => a + d[k], 0) / r.length;
const summary = (r) => { const j = judged(r).filter((d) => !d.missing); return { n: j.length, four: mean(j, 'four'), signed: mean(j, 'signed'), stray: mean(j, 'stray') }; };
const a = summary(now.end), b = summary(then.end), laidAt = summary(now.start);
const want = judged(now.end).length;
console.log(`   judged (laid ≥ ${JUDGED} cells): laid fourfold ${laidAt.four.toFixed(4)}; now ${a.four.toFixed(4)}, signed ${a.signed.toFixed(4)}, stray ${a.stray.toFixed(3)}; control ${b.four.toFixed(4)}, signed ${b.signed.toFixed(4)}, stray ${b.stray.toFixed(3)}`);

check(`the drops are round (mean fourfold part ${a.four.toFixed(4)} ≤ ${ROUND4})`, a.n === want && a.four <= ROUND4);
check(`not one square (mean signed fourfold part ${a.signed.toFixed(4)} within ±${COMMON4})`, a.n === want && Math.abs(a.signed) <= COMMON4);
check(`the stray from round is small (mean ${a.stray.toFixed(3)} cells ≤ ${STRAY})`, a.n === want && a.stray <= STRAY);
const sizes = judged(now.end).map((d) => (d.missing ? Infinity : Math.abs(d.mean / d.laid - 1)));
check(`each drop kept its size (worst ${(100 * Math.max(...sizes)).toFixed(1)}% off the laid radius ≤ ${100 * SIZE_KEPT}%)`, sizes.every((e) => e <= SIZE_KEPT));
check(`the control, normals along the axes, fails lines 1, 2 and 3 (fourfold ${b.four.toFixed(4)} > ${ROUND4}, signed ${b.signed.toFixed(4)} < -${COMMON4}, stray ${b.stray.toFixed(3)} > ${STRAY})`,
  b.n === want && b.four > ROUND4 && b.signed < -COMMON4 && b.stray > STRAY);

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
