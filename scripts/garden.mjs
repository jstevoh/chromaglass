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
 *     the same hundred cell reads on each side 4 asks for. The membrane is
 *     held whole in it too: the tear reads the push the drag would make, so
 *     with no drag every wall would tear and 8 would have none to time.
 *     And the same build with the drag kept passes 4, so 4 against 8 differ
 *     by the drag alone (the tear, which empties the fastest walls, could
 *     otherwise be what slows the sealed columns 4 reads).
 *
 *  9. Across a governor's move (`lab.regrid`, 192 → 128) the garden comes
 *     along as the species does: metal + precipitate + torn membrane kept,
 *     the precipitate itself within REGRID_TOL, the walls still sealed; 10
 *     is that line's control: without the hand-over the new solver holds no
 *     garden (a solver with none reads a blank field, so its !live is what
 *     carries the line).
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
  That 1.4% was the read's, not the carry's: read on a 64² grid, which
  parts both grids whole, the carry keeps every cell to float (line 9's
  comment), and the line now holds it to CELL_TOL cell for cell as well.
*/
const REGRID_TOL = 0.02;
/** A sealed column's liquid against the salt's inside the garden. */
const WALL_SLOW = 0.2;
/*
  8's second half, the build with the drag kept and the tear held off: its
  walls, never torn, take the whole push of the pour, and are carried faster
  than 4's. At the old thousandfold drag it read under WALL_SLOW; at five
  hundred (lib/garden.ts GARDEN_LN_DRAG, PLAN 48t-8) 0.238, and 0.207 at
  seven hundred, with 4 itself at 0.177; 0.254 at four hundred, the drag
  that shipped. The owner chose, 2026-12-05, to hold it at 0.3 of the salt's
  speed: still a wall, and still a tenth of the no-drag build's 2.98. With
  the thin solve's Krylov step (PLAN 48t-9, gpu/fluid/thinSolve.ts) the drag
  is back at a thousand and so is this bar, as 48t-9 said it would be: 0.192
  there (2026-12-17, 4 itself 0.138), the no-drag build 2.57.
*/
const WHOLE_SLOW = 0.2;
/** The ring's inner radius round the pour, its spread over its mean: four times a round ring's. */
const LOBED = 0.12;

/*
  The check in three parts (PLAN 19ak-57). Whole, it ran 23 minutes on main's
  runners on 2026-12-09 and was cut at the job's 25 from 12-11 on, alone in its
  part, so none of its lines reported. Five whole gardens grow in it (the
  look's, and the four control builds of 7, 7b and 8), each a fresh lab:
  `--part=grow` is the look's garden with the plain-water, no-garden and
  governor's-move runs (lines 0 to 6, 9 and 10), the four
  control builds in two parts below (7, 7b and 8, which read only their own runs against the
  same bars), and `--part=pour` the slow pour, the tear and the pump (11 to
  13). No line reads another part's run, so the lines are the same lines on
  the same bars; a run with no `--part` runs every line, as before.

  The four control builds are two parts since 2026-12-18 (PLAN 19ak-65c):
  `--part=sums` the two reactions that break the sums (7 and 7b) and
  `--part=drag` the two seals that test the walls' drag (8). The thin
  solve's Krylov step (48t-9, #1678) made every garden two to three times
  dearer on the software GPU, and the four builds together, 7 to 14 minutes
  before it, ran past 22 on main's runners on every deploy after it. Each
  pair reads only its own two runs, so the split moves no line and no bar.
*/
const PARTS = ['grow', 'sums', 'drag', 'pour'];
const partArg = process.argv.find((a) => a.startsWith('--part='));
const only = partArg ? partArg.slice('--part='.length).split(',').filter(Boolean) : PARTS;
const unknownPart = only.filter((p) => !PARTS.includes(p));
if (unknownPart.length || !only.length) { console.log(` FAIL --part names ${unknownPart.join(', ') || 'nothing'}: one or more of ${PARTS.join(', ')}`); process.exit(1); }
const asked = (part) => only.includes(part);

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
      "export { PRESET_LIQUIDS, LIQUIDS_BY_ID } from './src/presetPlate.ts';",
      "export { PALETTE_RGB } from './src/constants.ts';",
      "export { DEFAULT_LIQUID_TYPES } from './src/bottles.ts';",
      "export * as Pump from './src/sim/pump.ts';",
      "export { HELD_POUR, pourShare } from './src/lib/liquidProps.ts';",
      "export { DISH_METRES, DISH_GAP_METRES } from './src/lib/turntable.ts';",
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
if (asked('grow')) {
  const { page, close } = await openLab({ tag: 'garden' });
  try {
    main = await gardenRun(page);
    // 2. Plain water in the dish: a salt alone, then Water Glass over it.
    met = await page.evaluate(async ({ P, N }) => {
      const Q = { ...P, waterGlass: 0 };
      await lab.create(N, N);
      await lab.step(1, { ...Q, dt: 1e-6 });
      const sv = lab.solver();
      const sum = async () => { const g = await sv.readField('garden'); let m = 0, a = 0; for (let c = 0; c < N * N; c++) { m += g[c * 4 + 1]; a += g[c * 4 + 3] + g[c * 4]; } return { m, a }; };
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
      for (let c = 0; c < N * N; c++) { const x = (c % N + 0.5) / N; if (x < 0.5) west += g[c * 4 + 3] + g[c * 4]; else if (x > 0.58) east += g[c * 4 + 3] + g[c * 4]; }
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
    // Read on a 64² grid: a lab's reads are its fields averaged down to that grid, and 64 parts both 192 and 128 whole (3 and 2 cells a part), so before and after are read as the same exact area averages and a carry that keeps the garden reads the same field, cell for cell. On the 128² read the old 192² field was point-sampled (1.5 cells a part), and a garden of torn walls a cell wide read 5% more precipitate after than before from that alone (lab, 2026-11-29: 4.10 → 4.31 at 128, 1.07720 → 1.07720 at 64).
    const regridRun = (carry) => page.evaluate(async ({ P, carry, seal }) => {
      await lab.create(192, 64);
      await lab.step(1, { ...P, dt: 1e-6 });
      for (let k = 0; k < 120; k++) { if (k % 2 === 0) lab.addSpecies(0.5, 0.5, 0.02, 0.25, 'metalsalt', true); await lab.step(1, P); }
      // The torn membrane (r) is kept in the sum with the metal and the precipitate, but the walls' own carry is held on the precipitate alone, as before the tear: a tear empties one column into r, a spike a cell wide that the area carry spreads more than any wall.
      const sums = async () => { const g = await lab.solver().readField('garden'); let m = 0, a = 0, t = 0, top = 0; for (let c = 0; c < g.length / 4; c++) { m += g[c * 4 + 1]; a += g[c * 4 + 3]; t += g[c * 4]; top = Math.max(top, g[c * 4 + 3]); } return { m, a, t, top, g }; };
      const before = await sums();
      const { taken } = await lab.regrid(128, carry);
      const after = await sums();
      // The worst cell of the four channels, against the largest value in it.
      let worst = 0;
      for (let k = 0; k < before.g.length; k++) worst = Math.max(worst, Math.abs(after.g[k] - before.g[k]));
      let big = 0; for (const v of before.g) big = Math.max(big, Math.abs(v));
      delete before.g; delete after.g;
      return { before, after, worst: worst / Math.max(1e-9, big), taken, live: lab.solver().gardenLive === true };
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
let more, loose, thirsty, whole;
if (asked('sums')) {
  {
    const { page, close } = await openLab({ plugins: [swap('more-precipitate', 'was.a - tear + r)', 'was.a - tear + 1.02 * r)')], tag: 'garden-more' });
    try { more = await gardenRun(page); } finally { await close(); }
  }
  {
    const { page, close } = await openLab({ plugins: [swap('more-silicate', 'was.b - r,', 'was.b - 2.0 * r,')], tag: 'garden-thirsty' });
    try { thirsty = await gardenRun(page); } finally { await close(); }
  }
}
if (asked('drag')) {
  {
    // The tear reads the push the drag would make (GARDEN_TEAR_PA, PLAN 48t-2): with no drag handed the solve, every wall reads a thousand times its real push and tears, and 8 would find no sealed columns to time. So the control holds the membrane whole as well, and asks only whether the drag is what holds the walls.
    const { page, close } = await openLab({ plugins: [swap('no-drag', 'vec4f(0.0, ${GARDEN_LN_DRAG.toFixed(4)},', 'vec4f(0.0, 0.0,'), swap('no-tear', 'pa, GARDEN_TEAR_PA, (', 'pa, 0, (', /src[\\/]gpu[\\/]fluid[\\/]passes\.ts$/)], tag: 'garden-loose' });
    try { loose = await gardenRun(page); } finally { await close(); }
  }
  {
    // 8's other half: the membrane held whole with the drag kept, so 4 against 8 differ by the drag alone.
    const { page, close } = await openLab({ plugins: [swap('no-tear', 'pa, GARDEN_TEAR_PA, (', 'pa, 0, (', /src[\\/]gpu[\\/]fluid[\\/]passes\.ts$/)], tag: 'garden-whole' });
    try { whole = await gardenRun(page); } finally { await close(); }
  }
}

/** Part 1's two sums through the run on: metal + precipitate over the whole dish, silicate + precipitate inside the rim with the precipitate past it. */
const kept = (r) => {
  const metal = Math.abs((r.ran.m + r.ran.a) - (r.poured.m + r.poured.a)) / (r.poured.m + r.poured.a);
  // The silicate past the rim is emptied each step, so inside the rim silicate + precipitate may only fall, by what crossed; precipitate never crosses (metal never reaches the rim).
  const sil = ((r.ran.sIn + r.ran.aIn) - (r.poured.sIn + r.poured.aIn)) / (r.poured.sIn + r.poured.aIn);
  return { metal, sil, grew: r.ran.a - r.poured.a };
};
const K = main && kept(main), KM = more && kept(more), KS = thirsty && kept(thirsty);
/*
  An edge's radius in 32 directions, less its best circle off centre (a +
  b cos θ + c sin θ: an offset circle is exactly that to first order), as a
  share of its mean: what is left is the lobes, mode 2 and up. Only
  directions the ring reaches count, and fewer than 28 reads as none.
*/
/*
  The fit is taken over the directions the ring reaches, as the comment
  above says. It was taken over all 32 and read 0 when one was missing: at
  four hundred times the drag (PLAN 48t-8) the tear opened one direction of
  the ring (31 of 32), and a ring fingered all round read as round. With
  fewer than 32 the circle is fitted by least squares on the directions
  there are (the owner's choice, 2026-12-05); with all 32 it is the same
  fit as before.
*/
const spread = (e) => {
  const n = e.length;
  const q = e.map((r, k) => ({ r, t: ((k + 0.5) / n) * 2 * Math.PI - Math.PI })).filter((p) => p.r > 0 && p.r < 1);
  const m = q.length;
  if (m < 3) return { cv: 0, m: 0, n: m };
  // Least squares for r ≈ a + b cos θ + c sin θ: the 3×3 normal equations, by Cramer's rule.
  const S = (f) => q.reduce((s, p) => s + f(p), 0);
  const cs = (p) => Math.cos(p.t), sn = (p) => Math.sin(p.t);
  const M = [[m, S(cs), S(sn)], [S(cs), S((p) => cs(p) ** 2), S((p) => cs(p) * sn(p))], [S(sn), S((p) => cs(p) * sn(p)), S((p) => sn(p) ** 2)]];
  const v = [S((p) => p.r), S((p) => p.r * cs(p)), S((p) => p.r * sn(p))];
  const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  const D = det(M);
  const col = (j) => det(M.map((row, i) => row.map((x, k) => (k === j ? v[i] : x)))) / D;
  const a = col(0), b = col(1), c = col(2);
  const left = Math.sqrt(S((p) => (p.r - a - b * cs(p) - c * sn(p)) ** 2) / m);
  return { cv: left / Math.max(1e-9, a), m: a, n: m };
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
const E = main && spread(main.edge), I = main && spread(main.inner);
// Controls for 5 on node, through the same reading: a round ring of the garden's size, the same two cells off the dish's middle, and a filled disc.
const ROUND = drawn(0.5, 0.5, (r) => r > 0.09 && r < 0.128);
const OFF = drawn(0.5 + 2 / N, 0.5 - 1 / N, (r) => r > 0.09 && r < 0.128);
const DISC = drawn(0.5, 0.5, (r) => r < 0.128);
// The inner edge must sit at least RING_INNER of the way out to the outer edge, or the shape is a
// disc with a lumpy rim rather than a ring of walls. The bar was 0.4; the owner chose 0.3 on
// 2026-12-05, when the walls at four hundred times the drag (48t-8) grew a little thicker inward
// and the garden read 0.37. The filled-disc control reads 0.17. With the drag back at a thousand
// (48t-9's Krylov solve) the bar is back at 0.4: the garden reads 0.45 (0.054 against 0.121).
const RING_INNER = 0.4;
const fingered = (x) => x.I.n >= 28 && x.I.cv > LOBED && x.I.m > RING_INNER * x.E.m;

const grains = consts.grain.reduce((g, v) => ({ lo: Math.min(g.lo, v), hi: Math.max(g.hi, v), mean: g.mean + v / consts.grain.length }), { lo: Infinity, hi: 0, mean: 0 });
const salt = app.DEFAULT_LIQUID_TYPES.find((l) => l.id === 'metalsalt'), glass = app.DEFAULT_LIQUID_TYPES.find((l) => l.id === 'waterglass');
const dish = app.PRESET_LIQUIDS['chemical-garden'] ?? [];
const others = app.PRESETS.filter((p) => p.id !== 'chemical-garden' && ((p.settings.waterGlass ?? 0) > 0 || (app.PRESET_LIQUIDS[p.id] ?? []).some((b) => b === 'metalsalt' || b === 'waterglass'))).map((p) => p.id);
if (asked('grow')) {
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
}
if (asked('sums')) {
  check('7. control: a reaction that makes 2% more precipitate than it takes fails 1',
    KM.grew > 0.1 && Number.isFinite(KM.metal) && !(KM.metal < SUM_TOL && Math.abs(KM.sil) < SUM_TOL), `metal ${KM.metal.toExponential(2)}, silicate ${KM.sil.toExponential(2)}, precipitate grew ${KM.grew.toFixed(2)}`);
  check('7b. control: a reaction that takes twice the silicate it should fails 1',
    KS.grew > 0.1 && Number.isFinite(KS.sil) && !(KS.metal < SUM_TOL && Math.abs(KS.sil) < SUM_TOL), `metal ${KS.metal.toExponential(2)}, silicate ${KS.sil.toExponential(2)}, precipitate grew ${KS.grew.toFixed(2)}`);
}
if (asked('drag')) {
  check(`8. control: a seal that hands the solve no drag fails 4, and the same build with the drag kept moves its walls at under ${WHOLE_SLOW} of the salt's speed`,
    loose.nSlow > 100 && loose.nFast > 100 && loose.fast > 0 && loose.slow / loose.fast >= WALL_SLOW
      && whole.nSlow > 100 && whole.nFast > 100 && whole.slow < WHOLE_SLOW * whole.fast,
    `no drag ${(loose.slow / Math.max(1e-12, loose.fast)).toFixed(3)} of the salt's speed over ${loose.nSlow} and ${loose.nFast} cell reads; drag kept ${(whole.slow / Math.max(1e-12, whole.fast)).toFixed(3)} over ${whole.nSlow} and ${whole.nFast}`);

}
if (asked('grow')) {
  // A wall a cell wide at 192² sealed (GARDEN_SEAL at the grain's least) fills a third of a 64² part's width: the densest part must hold at least that.
  const seal64 = consts.seal * (1 - G.GARDEN_GRAIN) / 3;
  const kept9 = Math.abs((moved.after.m + moved.after.a + moved.after.t) - (moved.before.m + moved.before.a + moved.before.t)) / Math.max(1e-9, moved.before.m + moved.before.a + moved.before.t);
  check('9. across a governor\'s move (192 → 128) the garden comes along: metal + precipitate + torn membrane kept, the walls still sealed',
    moved.taken && moved.live && moved.before.a > 0.25 && moved.before.t > 0.25 && kept9 < REGRID_TOL / 4
      && Math.abs(moved.after.a - moved.before.a) / moved.before.a < REGRID_TOL && Math.abs(moved.after.t - moved.before.t) / moved.before.t < REGRID_TOL
      && moved.worst < CELL_TOL && moved.before.top >= seal64 && moved.after.top > (1 - REGRID_TOL) * moved.before.top,
    `metal + precipitate + torn ${kept9.toExponential(2)} off; precipitate ${moved.before.a.toFixed(4)} → ${moved.after.a.toFixed(4)}; torn ${moved.before.t.toFixed(4)} → ${moved.after.t.toFixed(4)}; worst cell ${moved.worst.toExponential(2)} of the field; densest wall ${moved.before.top.toFixed(3)} → ${moved.after.top.toFixed(3)} (sealed past ${seal64.toFixed(3)} averaged over a 64² part)`);
  check('10. control: without the hand-over the new solver holds no garden', unmoved.before.a > 0.5 && unmoved.after.a === 0 && !unmoved.live,
    `precipitate ${unmoved.before.a.toFixed(2)} → ${unmoved.after.a}`);
}

/*
  11. A slow pour lands all its salt (PLAN 48t-5). A held pour's dome of a
  whole column is √(2QΔt/πh) across, under a cell for any slow pour, and
  the first build laid it on the grid as it was: a steady 0.1 mL/s laid no
  salt at all (a dome of 0.47 cells, at a cell's corner, reaches no cell's
  middle). Now layGarden lays a dome at least GARDEN_DOME_CELLS wide with
  a share of the column, so the salt in the dish after two seconds of it is
  the salt poured, within SLOW_LANDS (the carry and the in-place lay round
  it off), and the same within SLOW_EVEN wherever in a cell it falls: at a
  corner, and at a middle, where the look's pump pours (a dome a cell wide
  landed 0.60 at the one and 0.27 at the other). The old lay (11b, its
  control) lands under a tenth of it at the corner.

  12. The membrane tears (PLAN 48t-2): a pump at Chemical Garden's flow
  into the middle of the dish for BREAK_S seconds breaks its walls where
  the pressure behind them passes GARDEN_TEAR_PA, so torn membrane is made
  and the salt runs out through the breaks: its farthest sealed cell from
  the needle is over BROKE_OUT times the radius the pumped salt would fill
  as a disc (A = Qt/h, Haudin et al. 2014; 12.8 cells at 10 s). 12b, its
  control, the same pump with the membrane's strength handed as 0 (nothing
  tears), stays inside it.

  Owed (check-skeptic, 2026-11-29): a sum that shows the tear keeps what it
  tears while it tears. Held against the whole build's sum it read 3.8%
  apart, because the in-place lay mixes a column toward the salt's strength
  and so lands what the cell can take, which differs between two gardens;
  a sum needs a step that tears with no pour, or the splat's own laid
  amount read out.

  Why the pumped disc and not the sealed area's. The first bar held the
  farthest wall to the radius of a disc of the sealed cells, and both builds
  read about 1.6 at every time (lab, 128², 5 to 20 s: torn 1.76, 1.72, 1.60,
  1.58; whole 1.51, 1.57, 1.56, 1.57): a torn garden reaches farther, but its
  thinner walls seal more cells too, and the ratio cancels the two. Against
  the salt's own disc, which neither build changes, they part: at 10 s the
  torn garden's farthest wall is 17.7 cells (1.38 of it), the whole one's
  14.7 (1.15). With the two-cell dome (GARDEN_DOME_CELLS) the pour lands
  more of its salt and both reach farther: 20.0 cells (1.57) torn, 16.1
  (1.26) whole. BROKE_OUT is between, about 11% from each.

  13. The look's pump on node (sim/pump.ts): Chemical Garden's alone, the
  salt through the needle at 0.25 mL/s, pushing from the look's first
  second, at the dish's middle first, resting between runs, every fourth
  run Water Glass into the last salt's needle, every needle well inside
  the open rim, and each salt the next colour.
*/
const SLOW_LANDS = 0.5, SLOW_EVEN = 0.2, BREAK_S = 10, BROKE_OUT = 1.41;
const slowTake = app.pourShare(1.5 / N, 0.1e-6 / app.HELD_POUR, 1 / 60);
const breakFlow = app.Pump.LOOK_PUMPS['chemical-garden'].flow;
const breakTake = app.pourShare(1.5 / N, breakFlow / app.HELD_POUR, 1 / 60);
/** The radius, in cells, of the disc BREAK_S seconds of the pump fills between the plates: A = Qt/h. */
const pumpedDisc = Math.sqrt(breakFlow * BREAK_S / app.DISH_GAP_METRES / Math.PI) / app.DISH_METRES * N;
// The look's pump pours at a cell's middle (sim/pump.ts rounds its needle to a cell): 64.5 of 128.
const MID = (Math.round(0.5 * N - 0.5) + 0.5) / N;
const slowRun = (page, x = 0.5, y = 0.5) => page.evaluate(async ({ P, N, take, x, y }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  for (let k = 0; k < 120; k++) { lab.addSpecies(x, y, 1.5 / N, take, 'metalsalt', true); await lab.step(1, P); }
  const g = await lab.solver().readField('garden');
  let laid = 0;
  for (let c = 0; c < N * N; c++) laid += g[c * 4 + 1] + g[c * 4 + 3] + g[c * 4];
  return laid;
}, { P, N, take: slowTake, x, y });
const slowWant = 120 * slowTake * Math.PI * 1.5 * 1.5 / 2 * G.METAL_MOLAR;
const breakRun = (page) => page.evaluate(async ({ P, N, take, steps, seal, mid }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  for (let k = 0; k < steps; k++) { lab.addSpecies(mid, mid, 1.5 / N, take, 'metalsalt', true); await lab.step(1, P); }
  const g = await lab.solver().readField('garden');
  let n = 0, far = 0, torn = 0, total = 0;
  for (let c = 0; c < N * N; c++) {
    torn += g[c * 4];
    total += g[c * 4] + g[c * 4 + 1] + g[c * 4 + 3];
    if (g[c * 4 + 3] < seal) continue;
    n++;
    far = Math.max(far, Math.hypot((c % N) + 0.5 - mid * N, Math.floor(c / N) + 0.5 - mid * N));
  }
  return { n, torn, far, total };
}, { P, N, take: breakTake, steps: BREAK_S * 60, seal: consts.seal, mid: MID });
if (asked('pour')) {
  let slow, slowMid, slowOld, broke, held;
  {
    const { page, close } = await openLab({ tag: 'garden-pump' });
    try { slow = await slowRun(page); slowMid = await slowRun(page, MID, MID); broke = await breakRun(page); } finally { await close(); }
  }
  {
    const { page, close } = await openLab({ plugins: [swap('old-lay', 'const wide = Math.max(dome, least), share = dome >= least ? 1 : (dome / least) ** 2;', 'const wide = dome, share = 1;', /src[\\/]gpu[\\/]fluid[\\/]inputs\.ts$/)], tag: 'garden-oldlay' });
    try { slowOld = await slowRun(page); } finally { await close(); }
  }
  {
    const { page, close } = await openLab({ plugins: [swap('no-tear', 'pa, GARDEN_TEAR_PA, (', 'pa, 0, (', /src[\\/]gpu[\\/]fluid[\\/]passes\.ts$/)], tag: 'garden-notear' });
    try { held = await breakRun(page); } finally { await close(); }
  }

  check(`11. a slow pour (0.1 mL/s, a dome of ${(Math.sqrt(slowTake) * 1.5).toFixed(2)} cells) lands its salt: within ${SLOW_LANDS} of what it poured, and the same within ${SLOW_EVEN} at a cell's corner and its middle`,
    Math.abs(slow / slowWant - 1) < SLOW_LANDS && Math.abs(slowMid / slowWant - 1) < SLOW_LANDS && Math.abs(slowMid / slow - 1) < SLOW_EVEN,
    `${(slow / slowWant).toFixed(3)} of it at a corner, ${(slowMid / slowWant).toFixed(3)} at a middle (${slowWant.toFixed(2)} mol·cells poured)`);
  check('11b. control: the old lay lands under a tenth of it at a corner', slowOld < 0.1 * slowWant, `${(slowOld / slowWant).toFixed(3)} of it`);
  check(`12. the membrane tears: a ${BREAK_S} s pump breaks out past ${BROKE_OUT}× the disc it pumped (${pumpedDisc.toFixed(1)} cells)`,
    broke.torn > 0.5 && broke.far > BROKE_OUT * pumpedDisc && broke.n > 100,
    `torn ${broke.torn.toFixed(2)}, farthest wall ${broke.far.toFixed(1)} cells (${(broke.far / pumpedDisc).toFixed(2)}×) over ${broke.n} sealed columns`);
  check('12b. control: with nothing torn, the same pump stays inside it and fails 12', held.torn === 0 && held.far <= BROKE_OUT * pumpedDisc && held.n > 100,
    `torn ${held.torn}, farthest wall ${held.far.toFixed(1)} cells (${(held.far / pumpedDisc).toFixed(2)}×) over ${held.n} sealed columns`);
}
if (asked('pour')) {
  /*
    13 drives the pump itself (stepPump, what the frame calls), not only its
    plan: a stub plate on node, thin and with a pour, records every pour and
    every cell of colour the pump hands it, step by step for four runs at
    sixty steps a second. The first plan-only line passed with the pump's
    pour switched off (the check-skeptic's run), and a pump that never pours
    is the fault the film showed.
  */
  const Pm = app.Pump, p = Pm.LOOK_PUMPS['chemical-garden'];
  const DT = 1 / 60, NP = 128;
  const plateOf = (thinGap) => {
    const log = { pours: [], dye: [] };
    let step = 0;
    const plate = {
      size: NP, thinGap, dtSeconds: DT,
      gpu: { pour: (x, y, r, take, sp, volume, what) => log.pours.push({ step, x, y, r, take, what }) },
      addDensity: (x, y, a, r, g, b) => log.dye.push({ step, a, r, g, b }),
      addTemp() {}, liquid: { deposit() {} },
    };
    return { plate, log, tick: (look, dyes, n) => { for (let k = 0; k < n; k++, step++) Pm.stepPump(plate, look, dyes, DT); } };
  };
  const period = Math.round((p.on + p.rest) / DT), onSteps = Math.round(p.on / DT);
  const dyes = [3, 5, 7, 2];
  const live = plateOf(true);
  live.tick('chemical-garden', dyes, 4 * period);
  const runOf = (q) => Math.floor(q.step / period), inRun = (q) => q.step % period;
  const byRun = [0, 1, 2, 3].map((run) => live.log.pours.filter((q) => runOf(q) === run));
  const resting = live.log.pours.filter((q) => inRun(q) > onSteps).length;
  const at = { x: 0, y: 0, reverse: false, salt: 0 };
  const cellOf = (v) => (Math.round(v * NP - 0.5) + 0.5) / NP;
  const wantTake = app.pourShare(Math.max(1.5, p.needle) / NP, p.flow / app.HELD_POUR, DT);
  const salt = app.LIQUIDS_BY_ID.get(p.liquid).behaviour, glass = app.LIQUIDS_BY_ID.get(p.reverse).behaviour;
  const runOk = byRun.map((qs, run) => {
    Pm.pumpSpot(p, run, at);
    const sameSpot = qs.every((q) => q.x === cellOf(at.x) && q.y === cellOf(at.y));
    const what = qs.every((q) => q.what === (at.reverse ? glass : salt));
    const take = qs.every((q) => Math.abs(q.take / wantTake - 1) < 1e-9);
    const dyeSteps = live.log.dye.filter((d) => Math.floor(d.step / period) === run);
    const c = app.PALETTE_RGB[dyes[at.salt % dyes.length]];
    const colour = at.reverse ? dyeSteps.every((d) => d.a === 0) : dyeSteps.length > 0 && dyeSteps.every((d) => d.r === c.r && d.g === c.g && d.b === c.b);
    return { n: qs.length, sameSpot, what, take, colour, reverse: at.reverse };
  });
  const counted = runOk.every((r) => Math.abs(r.n - onSteps) <= 1);
  const middle = byRun[0].length > 0 && byRun[0][0].x === cellOf(0.5) && byRun[0][0].y === cellOf(0.5) && byRun[0][0].step === 0;
  const moves = byRun[1].length > 0 && byRun[1][0].x !== byRun[0][0].x;
  const spots = [];
  for (let run = 0; run < 3 * Pm.PUMP_SPOTS; run++) { Pm.pumpSpot(p, run, at); spots.push({ ...at }); }
  const inside = spots.every((q) => Math.hypot(q.x - 0.5, q.y - 0.5) < 0.34);
  // A look laid again after another starts its pump again: the next step pours at the middle.
  live.tick('lava-lamp', dyes, 1);
  const before = live.log.pours.length;
  live.tick('chemical-garden', dyes, 1);
  const again = live.log.pours.length === before + 1 && live.log.pours[before].x === cellOf(0.5) && live.log.pours[before].y === cellOf(0.5);
  const thick = plateOf(false); thick.tick('chemical-garden', dyes, period);
  const other = plateOf(true); other.tick('lava-lamp', dyes, period); other.tick(null, dyes, period);
  const alone = Object.keys(Pm.LOOK_PUMPS).join(',') === 'chemical-garden';
  check('13. the look\'s pump pours: Chemical Garden\'s alone, Metal Salt at 0.25 mL/s from the first step at the middle for its run, nothing while it rests, the next needle elsewhere, again at the middle when the look is laid again, every fourth run Water Glass with no colour, each salt the next colour, inside the rim, and nothing off a thin gap or on another look',
    alone && Math.abs(p.flow - 0.25e-6) < 1e-12 && counted && resting === 0 && middle && moves
      && runOk.every((r) => r.sameSpot && r.what && r.take && r.colour) && runOk[3].reverse && !runOk[2].reverse
      && inside && again && thick.log.pours.length === 0 && other.log.pours.length === 0,
    `pours a run ${runOk.map((r) => r.n).join(', ')} of ${onSteps}; ${resting} resting; ${JSON.stringify(runOk.map((r) => [r.sameSpot, r.what, r.take, r.colour]))}; ${spots.length} needles inside ${inside}; laid again ${again}; off a thin gap ${thick.log.pours.length}, other looks ${other.log.pours.length}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
