#!/usr/bin/env node
/**
 * The chemical garden and its look (PLAN 48t; `npm run garden`, the lab, a
 * few minutes on SwiftShader).
 *
 * What it holds. A Metal Salt poured into water glass (the Water Glass
 * bottle, or a dish whose own water holds its silicate: the Water Glass
 * setting) precipitates the metal's silicate where the two meet, one for
 * one, and the precipitate raises the column's drag a thousandfold, its
 * index and its scattering (src/lib/garden.ts says why each number). The
 * solver carries metal, silicate and precipitate in one field (`garden`)
 * and hands the thin solve and the plate the species with the precipitate's
 * three added (`gardenView`). This is the PR's lab measurements made a
 * check, on the real solver at 128², Chemical Garden's own step (the app's
 * deriveStep for the look, read on node from sim/fluidSimulation.ts):
 *
 *  0. The constants are the ones lib/garden.ts argues for, pinned to numbers
 *     fixed in advance, and the look and the bottles carry them: Chemical
 *     Garden's dish is Water Glass 1, its drops are both bottles, Metal
 *     Salt carries metal and Water Glass silicate, and no other look's dish
 *     holds silicate (so no other plate grows a garden).
 *  1. Nothing is made or lost: a salt held pouring into the middle of the
 *     dish for six seconds, then left to run on for two with no pour, keeps
 *     the dish's metal plus precipitate and its silicate plus precipitate
 *     through the two seconds, while the reaction goes on (the precipitate
 *     grows in them, so the line is not read on a still field). The metal
 *     never reaches the open rim; the silicate does (the pour's volume
 *     pushes the dish's water out over it), so its sum is taken inside the
 *     rim with what crossed it counted.
 *  2. None where they did not meet: in a dish of plain water (Water Glass 0)
 *     a salt poured alone makes no precipitate at all, and a Water Glass
 *     pour laid over it makes some at once.
 *  3. The plate and the thin solve are handed the species with the seal's
 *     drag, scattering and index added, cell for cell (`gardenView`): a
 *     sealed column ln 1000 more drag, 1.0/mm more scattering, 0.04 more
 *     index, nothing changed where no precipitate is, and each column's
 *     seal at its own grain (lib/garden.ts gardenGrain, the same hash: a
 *     kernel without the grain, or another hash, fails it).
 *  4. The walls hold: during the pour the liquid in sealed columns moves at
 *     under WALL_SLOW of the speed of the salt inside the garden.
 *  5. The garden grows walls, not a disc: most of the precipitate lies in
 *     columns the salt has left (the wall is a ring round the pour, not a
 *     filled patch under it), its inner edge well out from its middle, and
 *     the ring is fingered: the salt pushes the gel ahead of it hardest
 *     where the wall is thinnest, so the ring's inner edge, the line the
 *     salt meets it on, swings in and out round the sealed cells' own
 *     middle by over LOBED of its radius once its best circle (an offset
 *     one included) is taken off. 5b is its control on node, through the
 *     same reading: a round ring of the garden's size, the same ring two
 *     cells off centre, and a filled disc each fail it.
 *  6. A plate with no garden makes no garden field (none is made), and its
 *     plate is handed the species itself, float for float.
 *  7. Control for 1: a build whose reaction makes 2% more precipitate than
 *     it takes fails it; 7b, a build that takes twice the silicate it
 *     should, fails it too (the silicate's sum is a hundred times the
 *     metal's, so 7 alone could miss a wrong silicate line). Each must have
 *     grown precipitate, or an empty build would read as a failure.
 *  8. Control for 4: a build that hands the solve no drag for the seal
 *     fails it (so 4 reads the drag, not a slow corner of the dish), with
 *     the same hundred cell reads on each side 4 asks for.
 *
 *  9. Across a governor's move (`lab.regrid`, 192 → 128) the garden comes
 *     along as the species does: metal + precipitate kept, the walls still
 *     sealed; 10 is that line's control: without the hand-over the new
 *     solver holds no garden.
 *
 * And 2 is where, not whether: after the Water Glass, precipitate where it
 * met the salt and none on the salt it never reached, and in the held pour
 * no cell's metal or silicate goes below zero (a reaction that ignored the
 * lesser of the two would drive one negative).
 */
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const N = 128;
/** Steps of the held pour, and of the run on with none (60 a second of show). */
const POUR = 600, AFTER = 120;
/*
  The dish's sums through the run-on, as a share of themselves. The build
  keeps them to about 2e-8 (f32 sums over 16k cells, against amounts of
  tens); a reaction making 2% more precipitate than it takes is off by
  about 1e-4 in the same two seconds. Between the two by a factor of about
  fifty each way.
*/
const SUM_TOL = 2e-6;
/** A view cell against species + seal × the three: f32 on both sides. */
const CELL_TOL = 1e-5;
/*
  The garden's sums across a governor's move, 192 → 128: the area carry
  (carryArea) keeps a smooth field to float, but a wall a cell or two wide
  lands across coarse cells, and the first run read metal + precipitate
  0.24% off and the precipitate 1.4%. The ouzo's droplets, as sharp, are
  held to 1% (scripts/ouzo.mjs 7); the walls to twice that and the sum to
  half a percent, and the control without the hand-over loses all of it.
*/
const REGRID_TOL = 0.02;
/** A sealed column's liquid against the salt's inside the garden. */
const WALL_SLOW = 0.2;
/** The ring's inner radius round the pour, its spread over its mean: four times a round ring's. */
const LOBED = 0.12;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'garden', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { FluidSimulation } from './src/sim/fluidSimulation.ts';",
      "export { PRESETS } from './src/presets.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { setShowSeed } from './src/lib/rng.ts';",
      "export * as G from './src/lib/garden.ts';",
      "export { PRESET_LIQUIDS } from './src/presetPlate.ts';",
      "export { DEFAULT_LIQUID_TYPES } from './src/bottles.ts';",
      "export * as Pump from './src/sim/pump.ts';",
      "export { HELD_POUR, pourShare } from './src/lib/liquidProps.ts';",
    ].join('\n'),
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const G = app.G;

// Chemical Garden's step as the app makes it: the plate on node stepped a few seconds with nothing playing, then the step it asked for.
const look = app.PRESETS.find((p) => p.id === 'chemical-garden');
if (!look) throw new Error('garden: no look chemical-garden');
const settings = { ...app.DEFAULT_SETTINGS, ...look.settings };
app.setShowSeed(1);
const P = (() => {
  const sim = new app.FluidSimulation(96, 0, 0, 0.1);
  let t = 0;
  for (let k = 0; k < 200; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const p = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) p[k] = v;
  return p;
})();
if (P.thinGap !== 1) throw new Error(`garden: Chemical Garden's step is not a thin gap (thinGap ${P.thinGap})`);
if (P.waterGlass !== 1) throw new Error(`garden: Chemical Garden's step carries Water Glass ${P.waterGlass}, not 1`);
// The seal's grain cell by cell (lib/garden.ts gardenGrain, the hash gardenView makes on the GPU), for line 3's cell-for-cell view.
const consts = { seal: G.GARDEN_SEAL, drag: G.GARDEN_LN_DRAG, scatter: G.GARDEN_SCATTER, dn: G.GARDEN_DN, grain: Array.from({ length: N * N }, (_, c) => G.gardenGrain(c % N, Math.floor(c / N))) };

/** The held pour, the run on, and the view: parts 1, 3, 4 and 5, on whatever build the page holds. */
const gardenRun = (page) => page.evaluate(async ({ P, N, POUR, AFTER, consts }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  const sv = lab.solver();
  const at = (c) => [(c % N + 0.5) / N, (Math.floor(c / N) + 0.5) / N];
  const sums = (g) => {
    // a counts the torn membrane with the precipitate (r, PLAN 48t-2): a rupture moves the one into the other, and the sums keep both.
    let m = 0, s = 0, a = 0, sIn = 0, aIn = 0, mRim = 0;
    for (let c = 0; c < N * N; c++) {
      const [x, y] = at(c), r = Math.hypot(x - 0.5, y - 0.5);
      m += g[c * 4 + 1]; s += g[c * 4 + 2]; a += g[c * 4 + 3] + g[c * 4];
      if (r < 0.44) { sIn += g[c * 4 + 2]; aIn += g[c * 4 + 3] + g[c * 4]; } else mRim += g[c * 4 + 1];
    }
    return { m, s, a, sIn, aIn, mRim };
  };
  // A salt held pouring at the middle, its point wandering a cell or so as a hand's does.
  let fast = 0, slow = 0, nFast = 0, nSlow = 0;
  for (let k = 0; k < POUR; k++) {
    const x = 0.5 + 0.004 * Math.sin(k * 1.7), y = 0.5 + 0.004 * Math.cos(k * 2.3);
    if (k % 2 === 0) lab.addSpecies(x, y, 0.02, 0.25, 'metalsalt', true);
    await lab.step(1, P);
    // 4. Speeds a step into the pour's last second: the salt inside the garden against the sealed columns.
    if (k % 30 === 29 && k > POUR - 90) {
      const g = await sv.readField('garden'), v = await sv.readField('vel');
      for (let c = 0; c < N * N; c++) {
        const sp = Math.hypot(v[c * 4], v[c * 4 + 1]);
        if (g[c * 4 + 3] >= consts.seal) { slow += sp; nSlow++; }
        else if (g[c * 4 + 1] > 0.05) { fast += sp; nFast++; }
      }
    }
  }
  const poured = Array.from(await sv.readField('garden'));
  await lab.step(AFTER, P);
  const ran = Array.from(await sv.readField('garden'));
  // 3. What the plate is handed against the species and the seal.
  const species = await sv.readField('species'), view = await sv.readField('cloud');
  let viewWorst = 0, sealed = 0;
  for (let c = 0; c < N * N; c++) {
    const seal = Math.min(1, Math.max(0, ran[c * 4 + 3]) / (consts.seal * consts.grain[c]));
    if (seal >= 1) sealed++;
    const want = [species[c * 4], species[c * 4 + 1] + seal * consts.drag, species[c * 4 + 2] + seal * consts.scatter, species[c * 4 + 3] + seal * consts.dn];
    for (let k = 0; k < 4; k++) viewWorst = Math.max(viewWorst, Math.abs(view[c * 4 + k] - want[k]) / Math.max(1, Math.abs(want[k])));
  }
  // 5. Where the precipitate lies against where the salt is, and the ring's outer edge round the pour.
  let inSalt = 0, total = 0, lowest = 0;
  for (let c = 0; c < N * N; c++) lowest = Math.min(lowest, ran[c * 4 + 1], ran[c * 4 + 2]);
  let cx = 0, cy = 0, cn = 0;
  for (let c = 0; c < N * N; c++) if (ran[c * 4 + 3] >= consts.seal) { const [x, y] = at(c); cx += x; cy += y; cn++; }
  cx /= Math.max(1, cn); cy /= Math.max(1, cn);
  const edge = new Array(32).fill(0), inner = new Array(32).fill(1);
  for (let c = 0; c < N * N; c++) {
    const a = ran[c * 4 + 3];
    total += a;
    if (ran[c * 4 + 1] > 0.5 * ran[c * 4 + 3] && ran[c * 4 + 1] > 0.05) inSalt += a;
    if (a >= consts.seal) {
      // Round the sealed cells' own middle, so a ring that has drifted off the pour reads as round.
      const [x, y] = at(c), r = Math.hypot(x - cx, y - cy);
      const b = Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * 32) % 32;
      edge[b] = Math.max(edge[b], r);
      inner[b] = Math.min(inner[b], r);
    }
  }
  return {
    poured: sums(poured), ran: sums(ran), viewWorst, sealed,
    fast: fast / Math.max(1, nFast), slow: slow / Math.max(1, nSlow), nFast, nSlow,
    inSalt: inSalt / Math.max(1e-9, total), edge, inner, lowest,
  };
}, { P, N, POUR, AFTER, consts });

let main, met, plain, moved, unmoved;
{
  const { page, close } = await openLab({ tag: 'garden' });
  try {
    main = await gardenRun(page);
    // 2. Plain water in the dish: a salt alone, then Water Glass over it.
    met = await page.evaluate(async ({ P, N }) => {
      const Q = { ...P, waterGlass: 0 };
      await lab.create(N, N);
      await lab.step(1, { ...Q, dt: 1e-6 });
      const sv = lab.solver();
      const sum = async () => { const g = await sv.readField('garden'); let m = 0, a = 0; for (let c = 0; c < N * N; c++) { m += g[c * 4 + 1]; a += g[c * 4 + 3]; } return { m, a }; };
      lab.addSpecies(0.4, 0.5, 0.06, 0.6, 'metalsalt', true);
      lab.addSpecies(0.6, 0.5, 0.06, 0.6, 'metalsalt', true);
      await lab.step(30, Q);
      const alone = await sum();
      lab.addSpecies(0.4, 0.5, 0.1, 0.5, 'waterglass', true);
      await lab.step(3, Q);
      const after = await sum();
      // Where it formed: the Water Glass spans 0.3 to 0.5 and the second salt sits at 0.54 to 0.66, so none may form past 0.58.
      const g = await sv.readField('garden');
      let west = 0, east = 0;
      for (let c = 0; c < N * N; c++) { const x = (c % N + 0.5) / N; if (x < 0.5) west += g[c * 4 + 3]; else if (x > 0.58) east += g[c * 4 + 3]; }
      return { alone, after, west, east, live: sv.gardenLive === true, typed: typeof sv.gardenLive === 'boolean' };
    }, { P, N });
    // 6. Milk and glycerine in a plain dish: no garden.
    plain = await page.evaluate(async ({ P, N }) => {
      const Q = { ...P, waterGlass: 0 };
      await lab.create(N, N);
      await lab.step(1, { ...Q, dt: 1e-6 });
      lab.addSpecies(0.4, 0.45, 0.1, 0.6, 'milk', true);
      lab.addSpecies(0.6, 0.55, 0.1, 0.6, 'glycerine', true);
      await lab.step(5, Q);
      const sv = lab.solver();
      const species = await sv.readField('species'), view = await sv.readField('cloud'), garden = await sv.readField('garden');
      let same = true, scatter = 0, field = 0;
      for (let k = 0; k < species.length; k++) { if (species[k] !== view[k]) same = false; if (k % 4 === 2) scatter += species[k]; field += Math.abs(garden[k]); }
      return { live: sv.gardenLive === true, typed: typeof sv.gardenLive === 'boolean', made: sv.garden != null, same, scatter, field };
    }, { P, N });
    // 9, 10. A governor's move mid-garden, with and without the hand-over.
    const regridRun = (carry) => page.evaluate(async ({ P, carry, seal }) => {
      await lab.create(192, 128);
      await lab.step(1, { ...P, dt: 1e-6 });
      for (let k = 0; k < 120; k++) { if (k % 2 === 0) lab.addSpecies(0.5, 0.5, 0.02, 0.25, 'metalsalt', true); await lab.step(1, P); }
      const sums = async () => { const g = await lab.solver().readField('garden'); let m = 0, a = 0, sealed = 0; for (let c = 0; c < g.length / 4; c++) { m += g[c * 4 + 1]; a += g[c * 4 + 3] + g[c * 4]; if (g[c * 4 + 3] >= seal) sealed++; } return { m, a, sealed }; };
      const before = await sums();
      const { taken } = await lab.regrid(128, carry);
      const after = await sums();
      return { before, after, taken, live: lab.solver().gardenLive === true };
    }, { P, carry, seal: consts.seal });
    moved = await regridRun(true);
    unmoved = await regridRun(false);
  } finally { await close(); }
}

/** A control build: `at` in wgsl/fluid/garden.ts made `to`, found exactly once. */
const swap = (name, at, to, file = /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]garden\.ts$/) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(at).length - 1;
      if (found !== 1) throw new Error(`garden: the ${name} control found ${found} of 1 lines in ${a.path.replace(/^.*src/, 'src')}`);
      return { contents: s.replace(at, to), loader: 'ts' };
    });
  },
});
let more, loose, thirsty;
{
  const { page, close } = await openLab({ plugins: [swap('more-precipitate', 'was.a - tear + r)', 'was.a - tear + 1.02 * r)')], tag: 'garden-more' });
  try { more = await gardenRun(page); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [swap('no-drag', 'vec4f(0.0, ${GARDEN_LN_DRAG.toFixed(4)},', 'vec4f(0.0, 0.0,')], tag: 'garden-loose' });
  try { loose = await gardenRun(page); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [swap('more-silicate', 'was.b - r,', 'was.b - 2.0 * r,')], tag: 'garden-thirsty' });
  try { thirsty = await gardenRun(page); } finally { await close(); }
}

/** Part 1's two sums through the run on: metal + precipitate over the whole dish, silicate + precipitate inside the rim with the precipitate past it. */
const kept = (r) => {
  const metal = Math.abs((r.ran.m + r.ran.a) - (r.poured.m + r.poured.a)) / (r.poured.m + r.poured.a);
  // The silicate past the rim is emptied each step, so inside the rim silicate + precipitate may only fall, by what crossed; precipitate never crosses (metal never reaches the rim).
  const sil = ((r.ran.sIn + r.ran.aIn) - (r.poured.sIn + r.poured.aIn)) / (r.poured.sIn + r.poured.aIn);
  return { metal, sil, grew: r.ran.a - r.poured.a };
};
const K = kept(main), KM = kept(more), KS = kept(thirsty);
/*
  An edge's radius in 32 directions, less its best circle off centre (a +
  b cos θ + c sin θ: an offset circle is exactly that to first order), as a
  share of its mean: what is left is the lobes, mode 2 and up. Only
  directions the ring reaches count, and fewer than 28 reads as none.
*/
const spread = (e) => {
  const n = e.length, th = e.map((_, k) => ((k + 0.5) / n) * 2 * Math.PI - Math.PI);
  const ok = e.every((r) => r > 0 && r < 1);
  const a = e.reduce((s, r) => s + r, 0) / n;
  const b = (2 / n) * e.reduce((s, r, k) => s + r * Math.cos(th[k]), 0), c = (2 / n) * e.reduce((s, r, k) => s + r * Math.sin(th[k]), 0);
  const left = Math.sqrt(e.reduce((s, r, k) => s + (r - a - b * Math.cos(th[k]) - c * Math.sin(th[k])) ** 2, 0) / n);
  return { cv: ok ? left / Math.max(1e-9, a) : 0, m: a, n: e.filter((r) => r > 0 && r < 1).length };
};
/** The same two edges of a ring of sealed cells drawn on node at the check's grid: centre, inner and outer radius, and a radius rule. */
const drawn = (cx, cy, rule) => {
  const edge = new Array(32).fill(0), inner = new Array(32).fill(1);
  let sx = 0, sy = 0, n = 0;
  const cells = [];
  for (let c = 0; c < N * N; c++) {
    const x = (c % N + 0.5) / N, y = (Math.floor(c / N) + 0.5) / N, t = Math.atan2(y - cy, x - cx), r = Math.hypot(x - cx, y - cy);
    if (rule(r, t)) { cells.push([x, y]); sx += x; sy += y; n++; }
  }
  sx /= n; sy /= n;
  for (const [x, y] of cells) {
    const r = Math.hypot(x - sx, y - sy), b = Math.floor(((Math.atan2(y - sy, x - sx) + Math.PI) / (2 * Math.PI)) * 32) % 32;
    edge[b] = Math.max(edge[b], r); inner[b] = Math.min(inner[b], r);
  }
  return { E: spread(edge), I: spread(inner) };
};
const E = spread(main.edge), I = spread(main.inner);
// Controls for 5 on node, through the same reading: a round ring of the garden's size, the same two cells off the dish's middle, and a filled disc.
const ROUND = drawn(0.5, 0.5, (r) => r > 0.09 && r < 0.128);
const OFF = drawn(0.5 + 2 / N, 0.5 - 1 / N, (r) => r > 0.09 && r < 0.128);
const DISC = drawn(0.5, 0.5, (r) => r < 0.128);
const fingered = (x) => x.I.n >= 28 && x.I.cv > LOBED && x.I.m > 0.4 * x.E.m;

const grains = consts.grain.reduce((g, v) => ({ lo: Math.min(g.lo, v), hi: Math.max(g.hi, v), mean: g.mean + v / consts.grain.length }), { lo: Infinity, hi: 0, mean: 0 });
const salt = app.DEFAULT_LIQUID_TYPES.find((l) => l.id === 'metalsalt'), glass = app.DEFAULT_LIQUID_TYPES.find((l) => l.id === 'waterglass');
const dish = app.PRESET_LIQUIDS['chemical-garden'] ?? [];
const others = app.PRESETS.filter((p) => p.id !== 'chemical-garden' && ((p.settings.waterGlass ?? 0) > 0 || (app.PRESET_LIQUIDS[p.id] ?? []).some((b) => b === 'metalsalt' || b === 'waterglass'))).map((p) => p.id);
check('0. the constants are the argued ones, and the look and bottles carry them',
  G.SILICATE_MOLAR === 1.25 && G.METAL_MOLAR === 0.5 && G.GARDEN_RATE === 10 && G.GARDEN_SEAL === 0.05
  && Math.abs(G.GARDEN_LN_DRAG - Math.log(1000)) < 1e-12 && G.GARDEN_DN === 0.04 && G.GARDEN_SCATTER === 1.0
  && G.GARDEN_GRAIN === 0.6 && grains.lo >= 0.4 && grains.hi <= 1.6 && Math.abs(grains.mean - 1) < 0.01 && grains.hi - grains.lo > 1.1
  && Math.abs(G.gardenStep(0.3, 1, 1 / 60) - 0.3 * (1 - Math.exp(-10 / 60))) < 1e-12
  && salt?.behaviour?.metal === 1 && glass?.behaviour?.silicate === 1
  && dish.includes('metalsalt') && dish.includes('waterglass') && look.settings.waterGlass === 1 && others.length === 0,
  `dish ${dish.join(', ')}; other looks with silicate: ${others.join(', ') || 'none'}; grain ${grains.lo.toFixed(3)} to ${grains.hi.toFixed(3)}, mean ${grains.mean.toFixed(4)}`);
check(`1. nothing is made or lost: metal + precipitate and silicate + precipitate kept through ${AFTER} steps with no pour`,
  K.metal < SUM_TOL && Math.abs(K.sil) < SUM_TOL && K.grew > 0.1 && main.ran.mRim < 1e-6,
  `metal ${K.metal.toExponential(2)}, silicate inside the rim ${K.sil.toExponential(2)}; precipitate grew ${K.grew.toFixed(2)} in them; metal past the rim ${main.ran.mRim.toExponential(1)}`);
check('2. none where they did not meet: a salt alone in plain water makes none, Water Glass over it makes some there and none on a salt it never reached',
  met.typed && met.live && met.alone.m > 1 && met.alone.a === 0 && met.west > 0.1 && met.east === 0 && main.lowest >= -1e-6,
  `salt ${met.alone.m.toFixed(2)}, precipitate ${met.alone.a} alone; after the Water Glass ${met.west.toFixed(2)} where it met the salt, ${met.east} on the salt it never reached; least metal or silicate in the held pour ${main.lowest.toExponential(1)}`);
check('3. the plate is handed the species with the seal\'s drag, scattering and index added, cell for cell',
  main.viewWorst < CELL_TOL && main.sealed > 100, `worst ${main.viewWorst.toExponential(2)} over ${main.sealed} sealed columns`);
check(`4. the walls hold: sealed columns move at under ${WALL_SLOW} of the salt's speed inside the garden`,
  main.nSlow > 100 && main.nFast > 100 && main.slow < WALL_SLOW * main.fast,
  `${main.slow.toExponential(2)} against ${main.fast.toExponential(2)} (${(main.slow / main.fast).toFixed(3)}) over ${main.nSlow} and ${main.nFast} cell reads`);
check(`5. walls, not a disc: most precipitate lies where the salt has left, and the ring is fingered (inner edge spread over ${LOBED})`,
  main.inSalt < 0.5 && fingered({ I, E }),
  `${(100 * main.inSalt).toFixed(0)}% of it under the salt; inner edge ${I.m.toFixed(3)} ± ${(100 * I.cv).toFixed(1)}% past its best circle, outer ${E.m.toFixed(3)} ± ${(100 * E.cv).toFixed(1)}%, over ${I.n} of 32 directions`);
check('5b. control: a round ring of that size, the same ring off centre, and a filled disc all fail 5\'s edge',
  !fingered(ROUND) && !fingered(OFF) && !fingered(DISC),
  `round ± ${(100 * ROUND.I.cv).toFixed(1)}%, off centre ± ${(100 * OFF.I.cv).toFixed(1)}%, disc inner ${DISC.I.m.toFixed(3)} against outer ${DISC.E.m.toFixed(3)}`);
check('6. a plate with no garden makes no garden field and is handed the species itself',
  plain.typed && !plain.live && !plain.made && plain.same && plain.scatter > 0, `scatter in the species ${plain.scatter.toFixed(2)}`);
check('7. control: a reaction that makes 2% more precipitate than it takes fails 1',
  KM.grew > 0.1 && Number.isFinite(KM.metal) && !(KM.metal < SUM_TOL && Math.abs(KM.sil) < SUM_TOL), `metal ${KM.metal.toExponential(2)}, silicate ${KM.sil.toExponential(2)}, precipitate grew ${KM.grew.toFixed(2)}`);
check('7b. control: a reaction that takes twice the silicate it should fails 1',
  KS.grew > 0.1 && Number.isFinite(KS.sil) && !(KS.metal < SUM_TOL && Math.abs(KS.sil) < SUM_TOL), `metal ${KS.metal.toExponential(2)}, silicate ${KS.sil.toExponential(2)}, precipitate grew ${KS.grew.toFixed(2)}`);
check('8. control: a seal that hands the solve no drag fails 4',
  loose.nSlow > 100 && loose.nFast > 100 && loose.fast > 0 && loose.slow / loose.fast >= WALL_SLOW, `${(loose.slow / Math.max(1e-12, loose.fast)).toFixed(3)} of the salt's speed over ${loose.nSlow} and ${loose.nFast} cell reads`);

const kept9 = Math.abs((moved.after.m + moved.after.a) - (moved.before.m + moved.before.a)) / Math.max(1e-9, moved.before.m + moved.before.a);
check('9. across a governor\'s move (192 → 128) the garden comes along: metal + precipitate kept, the walls still sealed',
  moved.taken && moved.live && moved.before.a > 0.5 && kept9 < REGRID_TOL / 4 && Math.abs(moved.after.a - moved.before.a) / moved.before.a < REGRID_TOL && moved.after.sealed > 0,
  `metal + precipitate ${kept9.toExponential(2)} off; precipitate ${moved.before.a.toFixed(2)} → ${moved.after.a.toFixed(2)}; sealed columns ${moved.before.sealed} → ${moved.after.sealed}`);
check('10. control: without the hand-over the new solver holds no garden', unmoved.before.a > 0.5 && unmoved.after.a === 0 && !unmoved.live,
  `precipitate ${unmoved.before.a.toFixed(2)} → ${unmoved.after.a}`);

/*
  11. A slow pour lands all its salt (PLAN 48t-5). A held pour's dome of a
  whole column is √(2QΔt/πh) across, under a cell for any slow pour, and
  the first build laid it on the grid as it was: a steady 0.1 mL/s laid no
  salt at all (a dome of 0.47 cells, at a cell's corner, reaches no cell's
  middle). Now layGarden lays a dome at least a cell wide with a share of
  the column, so the salt in the dish after two seconds of it is the salt
  poured, within SLOW_LANDS (the carry and the in-place lay round it off),
  and the old lay (11b, its control) lands under a tenth of it.

  12. The membrane tears (PLAN 48t-2): a pump at Chemical Garden's flow
  into the middle of the dish for BREAK_S seconds breaks its walls where
  the pressure behind them passes GARDEN_TEAR_PA, so torn membrane is made
  and the garden runs out from its round flower: its farthest sealed cell
  from the needle is over BROKE_OUT times the radius of a disc of its
  sealed area. 12b, its control, the same pump with the membrane's strength
  handed as 0 (nothing tears), grows the round flower and fails it.

  13. The look's pump on node (sim/pump.ts): Chemical Garden's alone, the
  salt through the needle at 0.25 mL/s, pushing from the look's first
  second, at the dish's middle first, resting between runs, every fourth
  run Water Glass into the last salt's needle, every needle well inside
  the open rim, and each salt the next colour.
*/
const SLOW_LANDS = 0.5, BREAK_S = 10, BROKE_OUT = 1.35;
const slowTake = app.pourShare(1.5 / N, 0.1e-6 / app.HELD_POUR, 1 / 60);
const breakTake = app.pourShare(1.5 / N, app.Pump.LOOK_PUMPS['chemical-garden'].flow / app.HELD_POUR, 1 / 60);
const slowRun = (page) => page.evaluate(async ({ P, N, take }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  for (let k = 0; k < 120; k++) { lab.addSpecies(0.5, 0.5, 1.5 / N, take, 'metalsalt', true); await lab.step(1, P); }
  const g = await lab.solver().readField('garden');
  let laid = 0;
  for (let c = 0; c < N * N; c++) laid += g[c * 4 + 1] + g[c * 4 + 3] + g[c * 4];
  return laid;
}, { P, N, take: slowTake });
const slowWant = 120 * slowTake * Math.PI * 1.5 * 1.5 / 2 * G.METAL_MOLAR;
const breakRun = (page) => page.evaluate(async ({ P, N, take, steps, seal }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  for (let k = 0; k < steps; k++) { lab.addSpecies(0.5, 0.5, 1.5 / N, take, 'metalsalt', true); await lab.step(1, P); }
  const g = await lab.solver().readField('garden');
  let n = 0, far = 0, torn = 0;
  for (let c = 0; c < N * N; c++) {
    torn += g[c * 4];
    if (g[c * 4 + 3] < seal) continue;
    n++;
    far = Math.max(far, Math.hypot((c % N) + 0.5 - N / 2, Math.floor(c / N) + 0.5 - N / 2));
  }
  return { n, torn, out: n > 0 ? far / Math.sqrt(n / Math.PI) : 0 };
}, { P, N, take: breakTake, steps: BREAK_S * 60, seal: consts.seal });
let slow, slowOld, broke, held;
{
  const { page, close } = await openLab({ tag: 'garden-pump' });
  try { slow = await slowRun(page); broke = await breakRun(page); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [swap('old-lay', 'const wide = Math.max(dome, least), share = dome >= least ? 1 : (dome / least) ** 2;', 'const wide = dome, share = 1;', /src[\\/]gpu[\\/]fluid[\\/]inputs\.ts$/)], tag: 'garden-oldlay' });
  try { slowOld = await slowRun(page); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [swap('no-tear', 'pa, GARDEN_TEAR_PA, (', 'pa, 0, (', /src[\\/]gpu[\\/]fluid[\\/]passes\.ts$/)], tag: 'garden-notear' });
  try { held = await breakRun(page); } finally { await close(); }
}
check(`11. a slow pour (0.1 mL/s, a dome of ${(Math.sqrt(slowTake) * 1.5).toFixed(2)} cells) lands its salt: within ${SLOW_LANDS} of what it poured`,
  Math.abs(slow / slowWant - 1) < SLOW_LANDS, `${slow.toFixed(2)} of ${slowWant.toFixed(2)} mol·cells`);
check('11b. control: the old lay lands under a tenth of it', slowOld < 0.1 * slowWant, `${slowOld.toFixed(2)} of ${slowWant.toFixed(2)}`);
check(`12. the membrane tears: a ${BREAK_S} s pump breaks out past ${BROKE_OUT}× its sealed disc's radius`,
  broke.torn > 0.5 && broke.out > BROKE_OUT && broke.n > 100, `torn ${broke.torn.toFixed(2)}, farthest wall ${broke.out.toFixed(2)}× over ${broke.n} sealed columns`);
check('12b. control: with nothing torn, the same pump grows a round flower and fails it', held.torn === 0 && held.out <= BROKE_OUT && held.n > 100,
  `torn ${held.torn}, farthest wall ${held.out.toFixed(2)}× over ${held.n} sealed columns`);
{
  const Pm = app.Pump, p = Pm.LOOK_PUMPS['chemical-garden'];
  const at = { x: 0, y: 0, reverse: false, salt: 0 };
  const spots = [];
  for (let run = 0; run < 3 * Pm.PUMP_SPOTS; run++) { Pm.pumpSpot(p, run, at); spots.push({ ...at }); }
  const inside = spots.every((q) => Math.hypot(q.x - 0.5, q.y - 0.5) < 0.34);
  const reverseOk = spots.every((q, run) => (q.reverse === (run % Pm.PUMP_REVERSE === Pm.PUMP_REVERSE - 1)) && (!q.reverse || (q.x === spots[run - 1].x && q.y === spots[run - 1].y)));
  const salts = spots.filter((q) => !q.reverse);
  const walks = salts.every((q, i) => q.salt === i);
  const r0 = Pm.pumpRun(p, 0), rOff = Pm.pumpRun(p, p.on + 0.01), r1 = Pm.pumpRun(p, p.on + p.rest + 0.01);
  const alone = Object.keys(Pm.LOOK_PUMPS).join(',') === 'chemical-garden';
  check('13. the look\'s pump: Chemical Garden\'s alone, salt at 0.25 mL/s from the first second at the middle, resting between runs, every fourth Water Glass into the last needle, inside the rim, each salt the next colour',
    alone && p.liquid === 'metalsalt' && p.reverse === 'waterglass' && Math.abs(p.flow - 0.25e-6) < 1e-12 && r0.on && r0.run === 0 && !rOff.on && r1.on && r1.run === 1
      && spots[0].x === 0.5 && spots[0].y === 0.5 && inside && reverseOk && walks,
    `runs ${JSON.stringify([r0, rOff, r1])}; ${spots.length} needles, inside ${inside}, reverse ${reverseOk}, colours ${walks}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
