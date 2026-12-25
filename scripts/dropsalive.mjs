#!/usr/bin/env node
/**
 * Drops alive: how many of a look's drops of oil are still drops thirty seconds on.
 *
 *   npm run dropsalive                          (Splodascope, 512², sixty steps a second, thirty seconds)
 *   LOOK=classic RATE=30 npm run dropsalive     (HOLD=0: the same plate with Film Hold off; N and SECONDS too)
 *   npm run dropsalive -- --thirty              (the check: both looks at thirty steps a second, ten seconds, with bars)
 *
 * A report but for `--thirty`: one line a run and no bar. It is the count PLAN 53-6 first took by hand. On 512²
 * Splodascope's 35 drops were 132 bodies after thirty seconds at sixty steps a second, 151 when left still and
 * 21 with Film Hold off, and at thirty steps a second the still plate's fastest face ran to 22 cells a step,
 * capped and clamped, by the fifth step: Film Hold shattered the drops it was there to keep. That found 53-16a,
 * and that row asks for the count again once the hold is mended. Thirty seconds at 512² is a minute on Metal
 * and hours on SwiftShader, so no shard runs the whole of it; `npm run oilspeckle` holds the first 25
 * steps of the same crowd in CI, and `--thirty` ten seconds of it on the Mac.
 *
 * The plate is the look's oil as the app lays it (LOOK splodascope, its crowd as `npm run filmhold` lays it, or
 * classic, its dish as `npm run classicdish`'s classicDiscs), with the look's own liquid settings and Film Hold
 * on a thin gap, and nothing stirring it: on a still plate whatever breaks a drop or joins two is the oil's own
 * doing. The dye is left out, which the oil does not feel (filmhold's crowd holds 33 of 35 on main with it and
 * without).
 *
 * Counted every five seconds: the bodies (4-connected oil, c ≥ ½, of at least 6·(N/256)² cells, 53-6's own
 * floor), the specks of oil under that, and the specks of water that small shut in the oil. Then the oil's area
 * left at the end, and the carries' Courant number: the fastest face in cells a step, the solver's fastest yet
 * and the last step's, with how many steps the carries were capped or clamped on. Shattering reads as more
 * bodies than were laid and specks by the hundred; merging as fewer bodies and no specks.
 *
 * `--thirty` (PLAN 53-16r). The first 25 steps came clean and the plate still broke: at thirty steps a second a step
 * is twice as long, and Classic and Splodascope were in pieces some seconds later. An edge cell now answers a step by
 * the share of it that it can hold (stepGain, src/gpu/wgsl/fluid/capFace.ts), so both looks are run ten seconds at
 * thirty and asked that no reading has specks and that the drops are still there. The control is the same two looks
 * with the share put out (always a whole step), which must not pass.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const N = Number(process.env.N) || 512, RATE = Number(process.env.RATE) || 60, SECONDS = Number(process.env.SECONDS) || 30;
const HOLD = process.env.HOLD === undefined ? 'look' : Number(process.env.HOLD), LOOK = process.env.LOOK || 'splodascope';

/** One plate, left alone for SECONDS: the counts every five of them, and the carry's. */
const alive = async ({ LOOK, RATE, SECONDS }, opts = {}) => {
const { page, close } = await openLab(opts);
try {
  return await page.evaluate(async ({ N, RATE, SECONDS, HOLD, LOOK }) => {
    await lab.create(N, N);
    const { settings: s, dyes } = lab.look(LOOK);
    const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate,
      filmHold: HOLD === 'look' ? s.filmHold : HOLD, dt: 0.004 * 60 / RATE, magnetSeconds: 1 / RATE };
    const discs = LOOK === 'classic' ? lab.classicDiscs(11, dyes.length, N) : lab.splodascopeDiscs(11, dyes.length);
    const sv = lab.solver();
    for (const b of discs) sv.addMix(b.x, b.y, b.r, { oil: b.oil });
    const least = 6 * (N / 256) ** 2;
    const count = async () => {
      const f = await sv.readField('mix', 'gpu'), seen = new Uint8Array(N * N);
      let bodies = 0, specks = 0, holes = 0, oil = 0;
      for (let q = 0; q < N * N; q++) oil += f[q * 4];
      for (const water of [false, true]) for (let q = 0; q < N * N; q++) {
        if (seen[q] || (f[q * 4] < 0.5) !== water) continue;
        const st = [q]; seen[q] = 1; let size = 0;
        while (st.length) {
          const v = st.pop(), x = v % N, y = (v - x) / N; size++;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
            const k = xx + yy * N; if (!seen[k] && (f[k * 4] < 0.5) === water) { seen[k] = 1; st.push(k); }
          }
        }
        if (water) { if (size < least) holes++; } else if (size >= least) bodies++; else specks++;
      }
      return { bodies, specks, holes, oil };
    };
    await lab.step(1, over, true);
    const rows = [await count()];
    let carry = null;
    for (let t = 5; t <= SECONDS; t += 5) { await lab.step(5 * RATE - (t === 5 ? 1 : 0), over); rows.push(await count()); carry = await lab.carry(); }
    return { hold: over.filmHold, rows, laid: discs.length,
      carry: carry && { now: carry.courant, n: carry.n, capped: carry.capped, clamped: carry.clamped, peak: carry.peak && carry.peak.courant, step: carry.peak && carry.peak.step } };
  }, { N, RATE, SECONDS, HOLD, LOOK });
} finally { await close(); }
};
const say = (r, { LOOK, RATE }) => {
  const a = r.rows[0], z = r.rows[r.rows.length - 1], c = r.carry;
  console.log(`alive ${LOOK} ${N}² at ${RATE}/s, Film Hold ${r.hold}, ${r.laid} discs laid: bodies ${r.rows.map((x) => x.bodies).join(' ')} (every 5 s); specks of oil ${r.rows.map((x) => x.specks).join(' ')}; specks of water ${r.rows.map((x) => x.holes).join(' ')}; oil area left ${(100 * z.oil / a.oil).toFixed(2)}%; ${c ? `fastest face ${Number(c.peak).toFixed(2)} cells a step (at step ${c.step}; ${Number(c.now).toFixed(2)} on the last, in ${c.n} substeps), carries capped on ${c.capped} steps and clamped on ${c.clamped}` : 'no carry reading'}`);
};
if (!process.argv.includes('--thirty')) {
  say(await alive({ LOOK, RATE, SECONDS }), { LOOK, RATE });
  process.exit(0);
}

let passed = 0, failed = 0;
const check = (name, ok, detail) => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
/** The share of a step put out: every edge cell answers by the whole of it, as it did. Loud if the line has moved. */
const whole = {
  name: 'whole-step', setup(b) {
    b.onLoad({ filter: /gpu[\\/]wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), at = 'let gain = stepGain(slowed, film.y / max(A.a.x, 1e-12));';
      if (src.split(at).length !== 2) throw new Error('dropsalive control: the share of a step is not where the control expects it');
      return { contents: src.replace(at, 'let gain = 1.0;'), loader: 'ts' };
    });
  },
};
const run = async (LOOK, opts) => { const at = { LOOK, RATE: 30, SECONDS: 10 }, r = await alive(at, opts); say(r, at); return r; };
const most = (r) => Math.max(...r.rows.map((x) => x.specks + x.holes));
// Each look's plate as laid (bodies, so a count that found nothing cannot pass), its specks at any reading and the share of
// its drops still drops at the end. Drops only join, so more of them than were laid is a break into pieces too big to be
// specks, asked at every reading; and the plate has to have moved and kept its oil, or whole drops say nothing.
// Set from Metal at c0713dba9, with the share and with the control's whole step: specks at most 0 and 11 (Splodascope), 1 and
// 253 (Classic); drops at least 91% and 97%, 74% and 54%; fastest face 3.5 and 19.5, 8.0 and 36.0 cells a step. Splodascope has
// only begun to break at ten seconds, so the face, which runs away first, is asked beside the specks it goes on to make.
const BARS = { splodascope: { laid: 30, specks: 5, left: 0.8, face: 12 }, classic: { laid: 150, specks: 5, left: 0.64, face: 12 } };
const read = (r, bar) => {
  const [a] = r.rows, drops = r.rows.map((x) => x.bodies / a.bodies), oil = r.rows.map((x) => x.oil / a.oil), peak = r.carry?.peak;
  const measured = r.rows.length === 3 && a.bodies >= bar.laid && Number.isFinite(peak) && peak > 0.1 && oil.every((v) => v > 0.8 && v < 1.05);
  return { measured, kept: most(r) <= bar.specks && peak <= bar.face && Math.min(...drops) >= bar.left && Math.max(...drops) <= 1.1,
    said: `at most ${most(r)} specks at a reading (bar ${bar.specks}), drops ${drops.map((v) => (100 * v).toFixed(0)).join(' ')}% of those laid (bars ${100 * bar.left} and 110), oil ${oil.map((v) => (100 * v).toFixed(0)).join(' ')}%, fastest face ${peak?.toFixed(2)} (bar ${bar.face})` };
};
for (const [look, bar] of Object.entries(BARS)) {
  const now = read(await run(look), bar), was = read(await run(look, { plugins: [whole], tag: 'dropsalive-whole' }), bar);
  check(`${look} at thirty steps a second keeps its drops whole for ten seconds`, now.measured && now.kept, now.said);
  check(`the control: with every edge answering a whole step, as it did, ${look} does not`, was.measured && !was.kept, was.said);
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
