#!/usr/bin/env node
/**
 * A drop of oil on a curved clock glass goes to the deep middle and joins the
 * others there; on flat glasses it stays where it was put (PLAN
 * 12-tv-loops-5b). Measured on the GPU solver alone (scripts/lab.mjs) at
 * 256²: a thin gap, Oil Tension 0.9, the plate level, nothing stirring.
 *
 *   npm run domedrift
 *
 * What was reported. Clock Glass left to Evolve for half an hour (the owner's
 * TV film, 2026-12-14) broke into ever smaller dark holes. On the owner's
 * MacBook at 768² it held 14 oil bodies at the start and 34 to 68 from minute
 * 8 on, most of them a few hundred cells: Evolve's drops, each sitting where
 * it landed. A real clock-glass dish gathers them, because the oil does not
 * wet the glass and every edge of a body is a meniscus bent 2/h across the
 * gap: where the gap is deeper that pressure is less, so a drop on the dome
 * is pushed toward the middle (Reyssat 2014; domeCurve in
 * src/gpu/wgsl/fluid/capillary.ts says it at length). The solver took the
 * 2/h off every wide body, right between flat glasses and wrong on a dome, so
 * on main nothing moved the drops.
 *
 *   1. One drop of radius 8 half way out from the middle to the rim, on Plate Shape 0.6 (Clock Glass's): its middle moves in
 *      by at least 1.5 cells every hundred steps (main: 0.00).
 *   2. The same drop between flat glasses (Plate Shape 0) moves less than
 *      half a cell: the term is exactly zero there.
 *   3. On Plate Shape −0.6 (the glasses touching in the middle, the gap
 *      deepest at the rim) the drop moves out, as fast.
 *   4. Two drops on one radius of the dome close on each other, 0.6 cells
 *      every hundred steps at least (the outer one is pushed harder, the
 *      dome's slope growing outward), until they meet; between flat glasses
 *      they hold their distance.
 *   5. Every dish makes and loses no oil: its volume, Σ c·h over the rest
 *      gap, within 0.5% (a drop going into a deeper gap draws its footprint
 *      in, as it should).
 *
 * The dome is laid first (SETTLE steps with no oil): the lab's gap starts at
 * the cover's.
 *
 * DOMEDRIFT_STEPS (default 600) sets the run; the bars scale with it.
 *   And any GPU validation error fails the run.
 *
 * About twenty minutes on software WebGPU at DOMEDRIFT_STEPS=150, the least it
 * takes (the bars scale with it); the Mac's plate shard runs the default 600.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256;
const STEPS = Number(process.env.DOMEDRIFT_STEPS ?? 600);
// Below 150 steps every bar is a few cells' worth of nothing (at 0 they are 0 and pass on 0).
if (!Number.isFinite(STEPS) || STEPS < 150) throw new Error(`domedrift: DOMEDRIFT_STEPS ${STEPS} is under 150`);
const SETTLE = 150;
// Bars per hundred steps (the cloud runs 150 to keep inside its ten minutes; the Mac shard the full 600).
const DRIFT_LEAST = 1.5 * STEPS / 100;
const CLOSE_LEAST = 0.6 * STEPS / 100;
const STILL_MOST = 0.5;
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });

async function run(curve, drops) {
  const t0 = Date.now();
  const r = await page.evaluate(async ({ N, STEPS, SETTLE, curve, drops }) => {
    const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: 0.9, oilBodies: 0, diff: 0, plateCurve: curve };
    await lab.create(N, N);
    // The dome first: the lab's gap starts at the cover's and opens to the rest dome over about 150
    // steps, and oil laid before that is read over one gap and kept over another (its Σ c·h rose 30%).
    lab.solver().layOil(() => 0);
    for (let s = 0; s < SETTLE; s += 50) await lab.step(50, T);
    lab.solver().layOil((x, y, n) => {
      let c = 0;
      for (const d of drops) {
        const r = Math.hypot(x - d.x, y - d.y) * n;
        c = Math.max(c, Math.max(0, Math.min(1, 0.5 + (d.r - r) / 2)));
      }
      return c;
    });
    const read = async () => {
      const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
      /*
        The oil's volume, Σ c·h over the rest gap, as \`npm run pinch\` and
        \`npm run oilkept\` read it: the solver keeps c·h (mixVolumed), so a
        drop going into a deeper gap draws in its footprint, Σ c, which is
        printed beside it.
      */
      const sq = await lab.squeeze();
      if (!sq) throw new Error("domedrift: no squeeze to read the oil's volume by");
      const hAt = (k) => { const i = k % n, j = (k - i) / n; return sq.gap[Math.min(sq.n - 1, Math.floor((i + 0.5) * sq.n / n)) + Math.min(sq.n - 1, Math.floor((j + 0.5) * sq.n / n)) * sq.n] / 0.03; };
      let total = 0, area = 0;
      for (let k = 0; k < n * n; k++) { const c = Math.max(0, d[k * 4]); area += c; total += c * hAt(k); }
      // The bodies: 4-connected cells over half oil, each with its oil-weighted middle.
      const seen = new Uint8Array(n * n);
      const bodies = [];
      for (let k0 = 0; k0 < n * n; k0++) {
        if (seen[k0] || d[k0 * 4] <= 0.5) continue;
        const stack = [k0];
        seen[k0] = 1;
        let w = 0, sx = 0, sy = 0, cells = 0;
        while (stack.length) {
          const k = stack.pop();
          const i = k % n, j = (k - i) / n, c = d[k * 4];
          w += c; sx += c * i; sy += c * j; cells++;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
            const q = ii + jj * n;
            if (!seen[q] && d[q * 4] > 0.5) { seen[q] = 1; stack.push(q); }
          }
        }
        if (cells >= 4) bodies.push({ x: sx / w / n, y: sy / w / n, cells });
      }
      // The live gap after the dome was laid: the middle's over the drop's ring (x 0.75), the depth the drop goes toward.
      const g = (u, v) => sq.gap[Math.min(sq.n - 1, Math.floor(u * sq.n)) + Math.min(sq.n - 1, Math.floor(v * sq.n)) * sq.n];
      return { total, area, bodies, deeper: g(0.5, 0.5) / g(0.75, 0.5) };
    };
    const a = await read();
    for (let s = 0; s < STEPS; s += 50) await lab.step(Math.min(50, STEPS - s), T);
    const b = await read();
    return { a, b, n: N };
  }, { N, STEPS, SETTLE, curve, drops });
  console.log(`  Plate Shape ${curve}, ${drops.length} drop(s): ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return r;
}

const one = [{ x: 0.75, y: 0.5, r: 8 }];
// Two drops on one radius, 17 cells apart edge to edge: the outer one is pushed in harder (the dome's slope grows with the radius), so on a dome they close.
const two = [{ x: 0.62, y: 0.5, r: 8 }, { x: 0.75, y: 0.5, r: 8 }];
const fromMiddle = (b) => Math.hypot(b.x - 0.5, b.y - 0.5) * N;
const bySize = (r) => r.bodies.slice().sort((p, q) => q.cells - p.cells);
const mainBody = (r) => bySize(r)[0];
// A drop read whole: the main body at the end holds most of what the dish held as one (not a fragment's middle).
const whole = (r) => mainBody(r.b) && mainBody(r.b).cells >= 0.9 * mainBody(r.a).cells * (r.b.area / r.a.area);
const kept = (r) => Math.abs(r.b.total / r.a.total - 1);
let res;
try {
  res = {
    dome: await run(0.6, one),
    flat: await run(0, one),
    bowl: await run(-0.6, one),
    pairDome: await run(0.6, two),
    pairFlat: await run(0, two),
  };
} finally {
  await close();
}

const moved = (r) => fromMiddle(mainBody(r.a)) - fromMiddle(mainBody(r.b));
const dIn = moved(res.dome), dFlat = Math.hypot((mainBody(res.flat.b).x - mainBody(res.flat.a).x) * N, (mainBody(res.flat.b).y - mainBody(res.flat.a).y) * N), dOut = -moved(res.bowl);
console.log(`domedrift: ${N}², ${STEPS} steps; from the middle, cells: dome ${fromMiddle(mainBody(res.dome.a)).toFixed(1)} → ${fromMiddle(mainBody(res.dome.b)).toFixed(1)}, flat ${fromMiddle(mainBody(res.flat.a)).toFixed(1)} → ${fromMiddle(mainBody(res.flat.b)).toFixed(1)}, bowl ${fromMiddle(mainBody(res.bowl.a)).toFixed(1)} → ${fromMiddle(mainBody(res.bowl.b)).toFixed(1)}`);
// The pair's gap, between the two largest bodies' middles. Once they are one body, 0, but only if that body holds
// nine tenths of the pair's footprint and its middle lies between where the two were: a drop lost or broken is no meeting.
const apart = (r) => bySize(r).length >= 2 ? Math.hypot(bySize(r)[0].x - bySize(r)[1].x, bySize(r)[0].y - bySize(r)[1].y) * N : 0;
const met = (r) => {
  if (r.b.bodies.length !== 1) return true;
  const [p, q] = bySize(r.a), m = r.b.bodies[0];
  return m.cells >= 0.9 * (p.cells + q.cells) * (r.b.area / r.a.area) && m.x > Math.min(p.x, q.x) && m.x < Math.max(p.x, q.x);
};
const closeDome = apart(res.pairDome.a) - apart(res.pairDome.b), closeFlat = apart(res.pairFlat.a) - apart(res.pairFlat.b);
console.log(`  pair, middles apart: dome ${apart(res.pairDome.a).toFixed(1)} → ${apart(res.pairDome.b).toFixed(1)} (${res.pairDome.b.bodies.length} bodies), flat ${apart(res.pairFlat.a).toFixed(1)} → ${apart(res.pairFlat.b).toFixed(1)} (${res.pairFlat.b.bodies.length})`);
for (const [k, r] of Object.entries(res)) console.log(`  ${k}: volume ${r.a.total.toFixed(1)} → ${r.b.total.toFixed(1)}, footprint Σ c ${r.a.area.toFixed(1)} → ${r.b.area.toFixed(1)}`);
check('0. the dome is laid: its gap deeper in the middle than at the drop (Plate Shape 0.6), shallower on the bowl (−0.6), the same between flat glasses',
  res.dome.a.deeper > 1.1 && res.bowl.a.deeper < 0.9 && Math.abs(res.flat.a.deeper - 1) < 0.01,
  `middle over the drop's ring: dome ${res.dome.a.deeper.toFixed(2)}, bowl ${res.bowl.a.deeper.toFixed(2)}, flat ${res.flat.a.deeper.toFixed(2)}`);
check('1. on a dome (Plate Shape 0.6) the drop goes in toward the deep middle', dIn >= DRIFT_LEAST && whole(res.dome), `${dIn.toFixed(2)} cells in (at least ${DRIFT_LEAST.toFixed(1)})`);
check('2. between flat glasses it stays put', dFlat < STILL_MOST, `${dFlat.toFixed(2)} cells (under ${STILL_MOST})`);
check('3. on a bowl (Plate Shape −0.6) it goes out toward the deep rim', dOut >= DRIFT_LEAST && whole(res.bowl), `${dOut.toFixed(2)} cells out (at least ${DRIFT_LEAST.toFixed(1)})`);
check('4. two drops on one radius of the dome close on each other; between flat glasses they hold their distance',
  closeDome >= CLOSE_LEAST && met(res.pairDome) && bySize(res.pairDome.b).length >= 1 && Math.abs(closeFlat) < STILL_MOST && res.pairFlat.b.bodies.length === 2,
  `dome ${closeDome.toFixed(2)} cells closer (at least ${CLOSE_LEAST.toFixed(1)}), flat ${closeFlat.toFixed(2)} (under ${STILL_MOST})`);
const worst = Math.max(...Object.values(res).map(kept));
check('5. no oil made or lost', worst < 0.005, `worst ${(worst * 100).toFixed(2)}%`);
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));
const failed = checks.filter((c) => !c.ok);
console.log(failed.length ? `domedrift: ${failed.length} FAIL` : 'domedrift: all ok');
process.exit(failed.length ? 1 : 0);
