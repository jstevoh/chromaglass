// Where the light goes on the fingers check's 0.09 circle: node scratch/gapprobe.mjs
// ARMS=deep,thin  CASES=hand,none  N=384 STEPS=360 OUT=dir TAG=name
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from '../scripts/lab.mjs';
const N = +(process.env.N || 384), STEPS = +(process.env.STEPS || 360), OUT = process.env.OUT || '', TAG = process.env.TAG || 'main';
const ARMS = (process.env.ARMS || 'deep,thin').split(','), CASES = (process.env.CASES || 'hand,none').split(',');
if (OUT) mkdirSync(OUT, { recursive: true });
const HAND = { magnetStrength: 0.9, magnetHeight: 0.15 * 0.9, magnetSeconds: 1 / 60 };
const GARDEN = { ferroLabyrinth: 1, phaseSharp: 0.75, phaseTension: 0.3 * 0.45 };
const ARM = {
  deep: {},
  thin: { thinGap: 1, gapThickness: 0.45 },
  thinapp: { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, meanDensity: 0 },
};
const S = 420, { page, close } = await openLab();
try {
  for (const arm of ARMS) for (const cs of CASES) {
    const t0 = Date.now();
    const over = { ...GARDEN, ...(cs === 'hand' ? HAND : { magnetStrength: 0 }), ...ARM[arm] };
    const f = await page.evaluate(async ({ N, STEPS, over, S, BIG }) => {
      await lab.create(N);
      const cols = [[0.02, 0.36, 2.0], [2.0, 0.4, 0.48], [0.02, 0.8, 1.05]];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) lab.dye(0.12 + i * 0.25, 0.12 + j * 0.25, 0.16, cols[(i + j) % 3], 1.3);
      lab.flush(); await lab.step(2, over.thinGap ? { thinGap: over.thinGap, gapThickness: over.gapThickness } : {});
      lab.addPhase(0.5, 0.5, 0.25, 0.9);
      const before = await lab.phase();
      const times = [];
      const at = new Set([60, 120, 180, 240, 300].filter((q) => q < STEPS));
      for (let k = 0; k < STEPS; k += 4) { await lab.step(4, { phaseDisplace: 1, magnetX: 0.5, magnetY: 0.5, ...over }); if (at.has(k + 4)) times.push([k + 4, (await lab.phase()).data]); }
      const after = await lab.phase();
      const set = lab.look('magnet-garden').settings;
      const px = Array.from(await lab.render(S, set, {}));
      const big = BIG ? Array.from(await lab.render(1080, set, {})) : null;
      lab.solver().clearPhase();
      const bare = Array.from(await lab.render(S, set, {}));
      return { n: after.n, before: before.data, after: after.data, times, px, bare, big };
    }, { N, STEPS, over, S, BIG: !!OUT });
    const n = f.n, area = f.before.filter((v) => v > 0.5).length, edge0 = Math.sqrt(area / Math.PI) / n;
    const lum = (px, u, v) => { const x = Math.floor((0.5 + (u - 0.5) * 1.5) * S), y = Math.floor((0.5 - (v - 0.5) * 1.5) * S), k = (x + y * S) * 4; return (px[k] + px[k + 1] + px[k + 2]) / 765; };
    const bins = [0, 0.005, 0.02, 0.05, 0.1, 0.2, 0.5, 9];
    console.log(`\n${TAG} ${arm} ${cs}: poured edge ${edge0.toFixed(3)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    for (const off of [0.06, 0.09, 0.12, 0.15]) {
      const M = 1440, r = edge0 + off; let gL = 0, gB = 0, g = 0, clear = 0, clearL = 0; const b = bins.slice(1).map(() => [0, 0, 0]);
      for (let i = 0; i < M; i++) {
        const a = i / M * 2 * Math.PI, u = 0.5 + r * Math.cos(a), v = 0.5 + r * Math.sin(a), c = f.after[Math.floor(u * n) + Math.floor(v * n) * n], L = lum(f.px, u, v), B = lum(f.bare, u, v);
        const q = bins.findIndex((t, k) => c < bins[k + 1]); b[Math.max(0, q)][0]++; b[Math.max(0, q)][1] += L; b[Math.max(0, q)][2] += B;
        if (!(L < 0.2 && c > 0.2)) { g++; gL += L; gB += B; if (c < 0.02) { clear++; clearL += L; } }
      }
      console.log(`  +${off} gaps ${(100 * gL / g).toFixed(1)}% lit (dye alone ${(100 * gB / g).toFixed(1)}%), clear of ferro ${(100 * clear / g).toFixed(0)}% of gaps lit ${(100 * clearL / Math.max(1, clear)).toFixed(1)}%`);
      if (off === 0.09) b.forEach((q, k) => console.log(`     ferro ${bins[k]}-${bins[k + 1]}: ${(q[0] / 14.4).toFixed(1)}% of circle, lit ${q[0] ? (100 * q[1] / q[0]).toFixed(1) : '-'}%, dye alone ${q[0] ? (100 * q[2] / q[0]).toFixed(1) : '-'}%`));
    }
    // Film: amount held at shares 0.02..0.2 within 0.35 of the magnet, over time.
    for (const [k, d] of [[0, f.before], ...f.times, [STEPS, f.after]]) {
      let film = 0, fa = 0, mass = 0, top = 0, half = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = d[x + y * n]; mass += c; top = Math.max(top, c); if (c > 0.5) half++; if (Math.hypot((x + .5) / n - .5, (y + .5) / n - .5) < 0.35 && c > 0.02 && c < 0.2) { film += c; fa++; } }
      console.log(`     step ${k}: film cells ${(100 * fa / n / n).toFixed(2)}% of plate holding ${(100 * film / mass).toFixed(1)}% of the mass; past half ${(100 * half / n / n).toFixed(2)}%; peak ${top.toFixed(3)}; mass ${mass.toFixed(1)}`);
    }
    if (OUT) writeFileSync(`${OUT}/${TAG}-${arm}-${cs}.json`, JSON.stringify({ n, big: f.big }));
  }
} finally { await close(); }
