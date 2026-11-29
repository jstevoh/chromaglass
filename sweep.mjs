// Foam walls sweep + twitch read, run from a chromaglass checkout's root on the Mac (Metal).
// node sweep.mjs <outdir> [variants.json]
// Writes <outdir>/<name>.rgba (SIZE x SIZE) and <outdir>/report.json.
import { openLab } from './scripts/lab.mjs';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true });
const VARIANTS = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : [{ name: 'ship', na: null, set: {} }];
const N = 384, SIZE = Number(process.env.SIZE || 768), TW = Number(process.env.TWITCH || 0);

const scene = async ({ N, SIZE, variants, tw }) => {
  const lab = window.lab;
  const over = (s) => ({ thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, meniscus: s.meniscus });
  const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  await lab.create(N, N);
  const { settings: look, dyes } = lab.look('foam-light');
  const s = { ...look, satellites: 0 };
  const seeds = lab.foamSeeds(7, dyes.length, N);
  lab.solver().layOil((x, y, m) => lab.foamCell(x, y, m, seeds).oil);
  lab.flush();
  await lab.step(1, over(s), true); await lab.step(119, over(s));
  const shots = {};
  for (const v of variants) {
    const p = new Uint8ClampedArray(await lab.render(SIZE, { ...s, ...v.set }, { ...plain, ...(v.cam || {}) }));
    shots[v.name] = Array.from(p);
  }
  // Twitch: one solver step between frames; per frame the mean |change| and the mean |second difference| (drift cancels in it, flicker does not), with the optics on and off.
  const tws = {};
  if (tw > 0) {
    const fr = { on: [], off: [] };
    const sz = 384;
    for (let k = 0; k < tw; k++) {
      await lab.step(1, over(s));
      fr.on.push(new Uint8ClampedArray(await lab.render(sz, { ...s, bloom: 0 }, plain)));
      fr.off.push(new Uint8ClampedArray(await lab.render(sz, { ...s, bloom: 0, foamOptics: 0 }, plain)));
    }
    const again = [];
    for (let k = 0; k < 3; k++) { const p = new Uint8ClampedArray(await lab.render(sz, { ...s, bloom: 0 }, plain)); let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; again.push(h); }
    for (const key of ['on', 'off']) {
      const f = fr[key]; let d1 = 0, d2 = 0, big2 = 0, n1 = 0, n2 = 0;
      for (let k = 1; k < f.length; k++) for (let i = 0; i < f[k].length; i += 4) { const a = (f[k][i] + f[k][i + 1] + f[k][i + 2]) / 3, b = (f[k - 1][i] + f[k - 1][i + 1] + f[k - 1][i + 2]) / 3; d1 += Math.abs(a - b); n1++; }
      for (let k = 2; k < f.length; k++) for (let i = 0; i < f[k].length; i += 4) {
        const l = (q) => (q[i] + q[i + 1] + q[i + 2]) / 3; const v = Math.abs(l(f[k]) - 2 * l(f[k - 1]) + l(f[k - 2]));
        d2 += v; if (v > 24) big2++; n2++;
      }
      tws[key] = { d1: d1 / n1, d2: d2 / n2, flicker: big2 / n2 };
    }
    tws.again = again;
  }
  return { shots, tws };
};

const groups = {};
for (const v of VARIANTS) (groups[v.na ?? 'ship'] ??= []).push(v);
const report = {};
for (const [na, vs] of Object.entries(groups)) {
  const pl = na === 'ship' ? [] : [{ name: 'na', setup(b) { b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plateFoam\.ts$/ }, async (a) => {
    let src = readFileSync(a.path, 'utf8'); const k = src.split('export const FOAM_NA = 0.0625;').length - 1; if (k !== 1) throw new Error('FOAM_NA not found');
    return { contents: src.replace('export const FOAM_NA = 0.0625;', `export const FOAM_NA = ${na};`), loader: 'ts' }; }); } }];
  const lab = await openLab({ plugins: pl, tag: na === 'ship' ? '' : `na${na}` });
  try {
    const r = await lab.page.evaluate(scene, { N, SIZE, variants: vs, tw: na === 'ship' ? TW : 0 });
    for (const [name, px] of Object.entries(r.shots)) writeFileSync(`${OUT}/${name}.rgba`, Buffer.from(Uint8Array.from(px)));
    if (na === 'ship') report.twitch = r.tws;
  } finally { await lab.close(); }
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report));
