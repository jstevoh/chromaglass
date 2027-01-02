#!/usr/bin/env node
/**
 * Drops alive: how many of a look's drops of oil are still drops thirty seconds on.
 *
 *   npm run dropsalive                          (Splodascope, 512², sixty steps a second, thirty seconds)
 *   LOOK=classic RATE=30 npm run dropsalive     (HOLD=0: the same plate with Film Hold off; N, SECONDS and --seed= too)
 *
 * A report, not a check: one line a run and no bar. It is the count PLAN 53-6 first took by hand. On 512²
 * Splodascope's 35 drops were 132 bodies after thirty seconds at sixty steps a second, 151 when left still and
 * 21 with Film Hold off, and at thirty steps a second the still plate's fastest face ran to 22 cells a step,
 * capped and clamped, by the fifth step: Film Hold shattered the drops it was there to keep. That found 53-16a,
 * and that row asks for the count again once the hold is mended. Thirty seconds at 512² is a minute on Metal
 * and hours on SwiftShader, so no shard runs this; `npm run oilspeckle` holds the first 25 steps of the same
 * crowd in CI.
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
 */
import { openLab } from './lab.mjs';

const N = Number(process.env.N) || 512, RATE = Number(process.env.RATE) || 60, SECONDS = Number(process.env.SECONDS) || 30;
const HOLD = process.env.HOLD === undefined ? 'look' : Number(process.env.HOLD), LOOK = process.env.LOOK || 'splodascope';
const seedArg = process.argv.find((a) => a.startsWith('--seed='));
const SEED = seedArg ? Number(seedArg.slice('--seed='.length)) : 11;
if (!Number.isFinite(SEED)) throw new Error(`dropsalive: bad --seed=${seedArg?.slice('--seed='.length)}`);
const { page, close } = await openLab();
let r;
try {
  r = await page.evaluate(async ({ N, RATE, SECONDS, HOLD, LOOK, SEED }) => {
    await lab.create(N, N);
    const { settings: s, dyes } = lab.look(LOOK);
    const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate,
      filmHold: HOLD === 'look' ? s.filmHold : HOLD, dt: 0.004 * 60 / RATE, magnetSeconds: 1 / RATE };
    const discs = LOOK === 'classic' ? lab.classicDiscs(SEED, dyes.length, N) : lab.splodascopeDiscs(SEED, dyes.length);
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
  }, { N, RATE, SECONDS, HOLD, LOOK, SEED });
} finally { await close(); }
const a = r.rows[0], z = r.rows[r.rows.length - 1];
const c = r.carry;
console.log(`alive ${LOOK} ${N}² at ${RATE}/s, seed ${SEED}, Film Hold ${r.hold}, ${r.laid} discs laid: bodies ${r.rows.map((x) => x.bodies).join(' ')} (every 5 s); specks of oil ${r.rows.map((x) => x.specks).join(' ')}; specks of water ${r.rows.map((x) => x.holes).join(' ')}; oil area left ${(100 * z.oil / a.oil).toFixed(2)}%; ${c ? `fastest face ${Number(c.peak).toFixed(2)} cells a step (at step ${c.step}; ${Number(c.now).toFixed(2)} on the last, in ${c.n} substeps), carries capped on ${c.capped} steps and clamped on ${c.clamped}` : 'no carry reading'}`);
process.exit(0);
