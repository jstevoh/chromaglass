
import { readFileSync, writeFileSync } from 'node:fs';
import { openLab } from '../scripts/lab.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const N = +arg('n', 128), SECONDS = +arg('seconds', 60), MODE = arg('mode', 'swell'), CH = arg('ch', 'main'), OUT = arg('out', '');
const swapIn = (name, filter, from, to) => ({ name, setup(b) { b.onLoad({ filter }, (a) => {
  const s = readFileSync(a.path, 'utf8'); const found = s.split(from).length - 1;
  if (found !== 1) throw new Error(`${name}: found ${found}`);
  return { contents: s.replace(from, to), loader: 'ts' }; }); } });
const plugins = [];
if (MODE === 'no-swell') plugins.push(swapIn('no-swell', /src[\\/]gpu[\\/]fluid\.ts$/, 'f[53] = OIL_EXPAND;', 'f[53] = 0;'));
if (MODE === 'no-cold') plugins.push(swapIn('no-cold', /src[\\/]gpu[\\/]fluid[\\/]constants\.ts$/, 'export const LAMP_COOL_FROM = 0.5;', 'export const LAMP_COOL_FROM = 1.5;'));
// The oil's CH at the old pace, 0.048 a step whatever the grid (before 53-3).
if (CH === 'old') plugins.push(swapIn('old-ch', /src[\\/]gpu[\\/]fluid[\\/]phase\.ts$/, '(Math.max(MIX_CH_HOLD_GRID, n) / PHASE_CH_GRID)', '1'));
const HOLD = arg('hold', '');
if (HOLD) plugins.push(swapIn('hold', /src[\\/]gpu[\\/]fluid[\\/]phase\.ts$/, 'export const MIX_CH_HOLD_GRID = 256;', `export const MIX_CH_HOLD_GRID = ${HOLD};`));
// 53-3's law alone, no floor (main before this fix).
if (CH === 'law') plugins.push(swapIn('law-ch', /src[\\/]gpu[\\/]fluid[\\/]phase\.ts$/, 'export const MIX_CH_HOLD_GRID = 256;', 'export const MIX_CH_HOLD_GRID = 1;'));
const lab = await openLab({ plugins, tag: `diag-${MODE}-${CH}-${N}-${HOLD}` });
lab.page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) console.log('GPU', m.text().slice(0, 200)); });
const t0 = Date.now();
const r = await lab.page.evaluate(measureRun, { seconds: SECONDS, N });
await lab.close();
const f = (v) => v.toFixed(2);
const lines = [`mode ${MODE} ch ${CH} hold ${HOLD || 256} n ${N} ${SECONDS}s wall ${((Date.now() - t0) / 1000).toFixed(0)}s`,
  `com   ${r.t.map((m) => f(m.oilY)).join(' ')}`,
  `body  ${r.t.map((m) => f(m.bodyY)).join(' ')}`,
  `haze% ${r.t.map((m) => (100 * m.hazeShare).toFixed(0)).join(' ')}`,
  `hazeY ${r.t.map((m) => f(m.hazeY)).join(' ')}`,
  `oil   ${r.t.map((m) => m.oil.toFixed(0)).join(' ')}`,
  `neg   ${r.t.map((m) => m.neg.toFixed(0)).join(' ')}`];
console.log(lines.join('\n'));
if (OUT) writeFileSync(OUT, lines.join('\n') + '\nDONE\n');

/** In the page: lay the look's wax as the app does (lavawax's lay) and sample the oil's centre of mass once a second. */
async function measureRun({ seconds, N }) {
  const look = lab.look('lava-lamp').settings;
  for (const k of ['oilTension', 'oilBodies', 'oilWeight', 'oilThickness', 'solutalBuoyancy', 'heatDecay', 'buoyancy', 'advection', 'damping', 'turbulenceScale', 'doubleDiffusion', 'plateUpright']) {
    if (!Number.isFinite(look[k])) throw new Error(`lavacycle: Lava Lamp's ${k} is ${look[k]}, not a number`);
  }
  if (!(look.oilWeight > 0)) throw new Error(`lavacycle: Lava Lamp's Oil Weight is ${look.oilWeight}: this check is about a heavy wax`);
  if (!(look.plateUpright > 0)) throw new Error(`lavacycle: Lava Lamp's Plate Upright is ${look.plateUpright}: no lamp stands under a lying plate`);
  const WAX = lab.dyeOf([0.86, 0.08, 0.24]);
  const visc = look.viscosity === 'thick' ? 1.5 : 0.5;
  const sh = Math.max(0, Math.min(1, look.sharpness ?? 0));
  const tu = Math.max(0, Math.min(1, look.turbulenceScale));
  const p = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, plateUpright: look.plateUpright, solutalBuoyancy: look.solutalBuoyancy,
    gravityX: 0, gravityY: -1, gravityReach: 0.3, dt: 1 / 60, heatDecay: look.heatDecay, currentBuoy: look.buoyancy * 0.3, maxCurrent: 0.3,
    doubleDiffusion: look.doubleDiffusion, oilTension: look.oilTension, oilBodies: look.oilBodies, oilWeight: look.oilWeight, oilThickness: look.oilThickness,
    advection: look.advection, diff: look.diffusionRate ?? 0, damping: look.damping || 0.99, visc, nu: visc * 0.0001,
    sharpness: sh * (0.225 - 0.09 * sh), turbScale: tu * (1 + 3 * tu ** 3), turbDetail: Math.round(look.turbulenceDetail ?? 3),
    platePressure: look.platePressure ?? 0.4 };
  await lab.create(N);
  const s = lab.solver();
  // Half a minute, on the wall's clock (the only wait here that is): four labs compile at once, and a hosted Mac's three cores are not this one's.
  for (let k = 0; k < 120 && !s.sealReady(); k++) await new Promise((q) => setTimeout(q, 250));
  if (!s.sealReady()) throw new Error('lavacycle: the sealed bottle never built (sealReady false after 30 s)');
  await lab.step(1, p);
  for (const b of lab.lavaBodies) s.addMix(b.x, b.y, b.r, { oil: 1 });
  const L = 192, d = new Array(L * L * 4).fill(0);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const c = lab.lavaLampCell((i + 0.5) / L, (j + 0.5) / L, L);
    if (c.dye > 0) { const k = (j * L + i) * 4; d[k] = WAX[0] * c.dye; d[k + 1] = WAX[1] * c.dye; d[k + 2] = WAX[2] * c.dye; d[k + 3] = c.dye; }
  }
  lab.addDye(d); lab.flush();
  const measure = async () => {
    const mix = await lab.chemistry('mix');
    if (!mix) throw new Error('lavacycle: no mix to read on a plate laid with oil');
    const m = mix.n;
    let oil = 0, oilY = 0, body = 0, bodyY = 0, haze = 0, hazeY = 0, neg = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const x = (i + 0.5) / m, y = (j + 0.5) / m;
      if ((x - 0.5) ** 2 + (y - 0.5) ** 2 > 0.25) continue;
      const raw = mix.data[(j * m + i) * 4];
      if (raw < 0) neg += raw;
      const c = Math.max(0, raw);
      oil += c; oilY += c * y;
      if (c >= 0.5) { body += c; bodyY += c * y; } else { haze += c; hazeY += c * y; }
    }
    // A NaN cell would read as a centre of mass of 0, wax on the floor: a dead plate is an error, not a fall.
    if (!Number.isFinite(oil) || !(oil > 0)) throw new Error(`lavacycle: the plate's oil is ${oil}`);
    return { oil, oilY: oilY / oil, bodyY: bodyY / Math.max(body, 1e-9), hazeShare: haze / oil, hazeY: hazeY / Math.max(haze, 1e-9), neg };
  };
  const t = [await measure()];
  // The rate the shaders were handed this step (Sim slot 54) and the gap it was drawn for, read off the solver itself.
  const rate = { k: s.simF[54], gap: s.coverMetres };
  for (let k = 0; k < seconds; k++) {
    await lab.step(60, p);
    const m = await measure();
    if (!(m.oil >= 0.9 * t[0].oil)) throw new Error(`lavacycle: oil lost from the plate at ${k + 1} s, ${m.oil.toFixed(0)} of ${t[0].oil.toFixed(0)} left`);
    t.push(m);
  }
  // After the samples, so they are the look's own: one step on twice the real seconds, one on a twelfth of the dt.
  await lab.step(1, { ...p, magnetSeconds: 1 / 30 });
  rate.twice = s.simF[54];
  await lab.step(1, { ...p, dt: 1 / 720, magnetSeconds: 1 / 60 });
  rate.smallDt = s.simF[54];
  return { t };
}

