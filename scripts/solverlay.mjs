#!/usr/bin/env node
/**
 * Splodascope and Clock Glass lay their dye at the solver's grid (PLAN 38w-12).
 *
 *   npm run solverlay      (node, seconds)
 *
 * What the item asked. Classic lays its oil and its coloured water through
 * SolverSeeds (src/sim/solverLay.ts) at the solver's own grid (38w-8, 38w-9),
 * so a colour edge at an oil body's rim is as sharp as the solver can carry
 * it. Splodascope and Clock Glass laid their dye on the CPU plate's 192 and
 * carried it up, so at 768 their colour edges were four solver cells soft
 * (768 / 192) under an oil rim the solver holds to one: a projected oil drop
 * is a sharp optical object (its edge is the oil-water interface, a step in
 * the refractive index and in the dye), and a soft colour edge under it reads
 * as a print that missed its register. #1378 (2026-12-09) moved both looks
 * onto buildCrowdSolverLay; no check said so, so the plan still listed it.
 *
 * What is held, of each of the two looks, laid by the app's own
 * seedPreset (FluidSimulation built on node, as classicdish.mjs builds it,
 * with a stand-in solver at N that writes down what it is handed):
 *
 *   1. the dye goes to the solver whole: layDye takes it at N² (nothing
 *      refused), the CPU's 192 grid gets none of it (addDensity and
 *      addOilDensity see nothing), and the oil bodies reach the solver as
 *      addMix discs inside the plate
 *   2. the oil's colour edge is the solver's: across the rims of bodies
 *      that stand alone (no other body within EDGE_REACH of the scan), the
 *      oil's own dye rises from a tenth to nine tenths of the body's level
 *      in at most EDGE_BAR solver cells (median over the rims scanned; one
 *      anti-aliased cell reads two)
 *      and the edge where the body's own rim is: its half crossing within
 *      PLACE_BAR of a solver cell of b.x ± b.r (a 192 step copied up cell
 *      for cell reads as narrow, but not there)
 *   3. the check can see the old path: the same look with layDye refused
 *      falls back to the CPU's 192, and that lay put up to N, bilinear (as
 *      the carry does) and cell for cell, misses line 2 either way. A check
 *      that passed both would be measuring nothing.
 *   4. the lay owed to the solver (38w-21's path): seeded before the solver
 *      exists, the look is laid on the CPU, and at attach the CPU's dye is
 *      taken back out and the oil laid on the solver
 *
 * Measured 2026-12-13 on node (see the numbers this prints): written after
 * #1378 merged, against main as it is; the old path's width in line 3 is the
 * number the item named (four solver cells), found by the check itself.
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const N = Number(process.env.SOLVERLAY_N) || 768;
const GRID = 192;
const LOOKS = ['splodascope', 'clock-glass'];
/*
  The rise is read as the cells from the last at nine tenths to the first at
  a tenth, so a hard step laid at a grid reads one of its cells and a step
  anti-aliased over one cell reads two (Clock Glass's bodies are, Splodascope's
  discs are not). Laid at N, either is at most two of the solver's cells; laid
  at 192 and carried up, the same step is N / 192 of them (four at 768).
*/
const EDGE_BAR = 2;
/*
  A width alone cannot tell a step laid at N from a 192 step copied up cell
  for cell (found in review: Splodascope's 192 lay, each cell made a 4×4
  block, read one cell wide). Where the step is can: laid at N, the half
  crossing sits within a tenth of a solver cell of the body's own rim
  (b.x ± b.r) at the median (0.09 Splodascope, 0.07 Clock Glass, 2026-12-13);
  laid at 192 it is wherever the 192 grid put it (copied up cell for cell,
  0.61 and 1.10 solver cells off).
*/
const PLACE_BAR = 0.3;
/** A scan whose line passes within this many body radii of another body's rim is not a lone rim. */
const EDGE_REACH = 0.02;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'solverlay', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { setShowSeed } from './src/lib/rng.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);

/*
  The look laid by the app, on a stand-in solver of grid N. `refuse` makes
  layDye answer false, as the real one does for a lay of the wrong size, so
  the look falls back to the CPU: that lay is caught at the CPU's grid
  (addDensity / addOilDensity, the oil's dye apart) to be measured too.
*/
const lay = (look, refuse) => {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const mixes = [];
  let oil = null, refused = 0;
  sim.gpu = new Proxy({
    N,
    addMix: (x, y, r, o) => { mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => {
      if (refuse || dye.length !== N * N * 4 || o.length !== N * N * 4) { refused++; return false; }
      oil = Float32Array.from(o);
      return true;
    },
    layShare: () => {},
  }, { get: (t, k) => t[k] });
  const cpuOil = new Float32Array(GRID * GRID);
  let onCpu = 0;
  sim.addDensity = (x, y, d) => { onCpu += d; };
  sim.addOilDensity = (x, y, d) => {
    onCpu += d;
    const i = Math.round(x) + Math.round(y) * GRID;
    if (i >= 0 && i < cpuOil.length) cpuOil[i] += d;
  };
  sim.seedPreset(look, () => 0);
  return { mixes, oil, refused, onCpu, cpuOil };
};

/*
  The rim's 10-90 rise, in the grid's own cells, of the oil's dye (`at(x, y)`
  on an n² grid) along the row through each body's centre, outward on both
  sides. A body counts only where the scan's stretch (from 0.6 of its radius
  to 1.4) passes no other body's disc within EDGE_REACH of the plate: there
  the rise is this rim's alone, not two rims' overlap.
*/
const rimWidths = (bodies, n, at) => {
  const widths = [], offs = [];
  for (const b of bodies) {
    for (const side of [1, -1]) {
      const lone = bodies.every((o) => o === b
        || Math.hypot(b.x + side * b.r - o.x, b.y - o.y) > o.r + Math.max(EDGE_REACH, 0.4 * b.r));
      if (!lone || b.r * n < 4) continue;
      const y = Math.floor(b.y * n);
      const x0 = Math.floor((b.x + side * 0.6 * b.r) * n), x1 = Math.floor((b.x + side * 1.4 * b.r) * n);
      if (Math.min(x0, x1) < 1 || Math.max(x0, x1) > n - 2 || y < 1 || y > n - 2) continue;
      const level = at(Math.floor(b.x * n), y);
      if (!(level > 0)) continue;
      let hi = null, lo = null, half = null, prev = null;
      for (let x = x0; side > 0 ? x <= x1 : x >= x1; x += side) {
        const v = at(x, y) / level;
        if (v >= 0.9) hi = x;
        if (lo === null && hi !== null && v <= 0.1) lo = x;
        // The half crossing, between cell centres, read where the level first falls through a half past the body.
        if (half === null && prev !== null && prev >= 0.5 && v < 0.5) half = (x - side + 0.5) + side * (prev - 0.5) / Math.max(prev - v, 1e-9);
        prev = v;
      }
      if (hi !== null && lo !== null && half !== null) {
        widths.push(Math.abs(lo - hi));
        offs.push(Math.abs(half - (b.x + side * b.r) * n));
      }
    }
  }
  widths.sort((a, b) => a - b);
  offs.sort((a, b) => a - b);
  return { n: widths.length, median: widths.length ? widths[widths.length >> 1] : NaN, off: offs.length ? offs[offs.length >> 1] : NaN };
};

for (const look of LOOKS) {
  const now = lay(look, false);
  const inside = now.mixes.every((m) => m.x > 0 && m.x < 1 && m.y > 0 && m.y < 1 && m.r > 0);
  check(`${look}: its dye goes to the solver whole, at ${N}² (layDye took it, the CPU's ${GRID}² got none, ${now.mixes.length} oil bodies laid on the solver)`,
    now.oil !== null && now.refused === 0 && now.onCpu === 0 && now.mixes.length > 0 && inside,
    `layDye ${now.oil ? 'took it' : 'never took it'}, refused ${now.refused}, ${now.onCpu.toFixed(1)} on the CPU's grid`);
  const solver = now.oil ? rimWidths(now.mixes, N, (x, y) => now.oil[(x + y * N) * 4 + 3]) : { n: 0, median: NaN };
  check(`${look}: the oil's colour edge is the solver's: a 10-90 rise of at most ${EDGE_BAR} solver cells, its half crossing within ${PLACE_BAR} of a cell of the body's own rim (medians of the lone rims)`,
    solver.n >= 3 && solver.median <= EDGE_BAR && solver.off <= PLACE_BAR,
    `${solver.median} cells wide, ${solver.off.toFixed(2)} cells off the rim, over ${solver.n} rims at ${N}²`);
  const old = lay(look, true);
  /*
    The old path as the solver would hold it: the CPU's 192 lay put up to N,
    bilinear (as the carry up does) and cell for cell (a copy that keeps the
    step one cell wide, which a width alone would pass). Each must miss the
    line above, or the line measures nothing.
  */
  const s = N / GRID, up = (kind) => (x, y) => {
    const u = (x + 0.5) / s - 0.5, v = (y + 0.5) / s - 0.5;
    if (kind === 'copy') return old.cpuOil[Math.min(GRID - 1, Math.floor(x / s)) + Math.min(GRID - 1, Math.floor(y / s)) * GRID];
    const i = Math.max(0, Math.min(GRID - 2, Math.floor(u))), j = Math.max(0, Math.min(GRID - 2, Math.floor(v)));
    const fx = Math.max(0, Math.min(1, u - i)), fy = Math.max(0, Math.min(1, v - j)), c = (a, b) => old.cpuOil[a + b * GRID];
    return (c(i, j) * (1 - fx) + c(i + 1, j) * fx) * (1 - fy) + (c(i, j + 1) * (1 - fx) + c(i + 1, j + 1) * fx) * fy;
  };
  const bodies = old.mixes.length ? old.mixes : now.mixes;
  const misses = ['bilinear', 'copy'].map((kind) => ({ kind, ...rimWidths(bodies, N, up(kind)) }));
  check(`${look}: the check sees the old path: the lay refused falls back to ${GRID}², and put up to ${N}² (bilinear, and cell for cell) it misses the line above`,
    old.onCpu > 0 && misses.every((m) => m.n >= 3 && (m.median > EDGE_BAR || m.off > PLACE_BAR)),
    misses.map((m) => `${m.kind}: ${m.median} cells wide, ${m.off.toFixed(2)} off, ${m.n} rims`).join('; '));
}

/*
  Seeded before the solver exists (the app's first look, laid before the
  device is up): the look goes on the CPU, and at attach the CPU's dye comes
  back out and the oil is laid on the solver, as classicdish asks of Classic.
*/
for (const look of LOOKS) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const mass = () => sim.dye().reduce((t, a) => { for (let i = 0; i < a.length; i++) t += a[i]; return t; }, 0);
  sim.seedPreset(look, () => 0);
  const laid = mass();
  let mixes = 0, took = false;
  const stub = { N, addMix: () => { mixes++; }, layDye: (dye, o) => (took = dye.length === N * N * 4 && o.length === N * N * 4), layShare: () => {}, clear: () => {} };
  sim.attachGpu(new Proxy(stub, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && k !== 'then' && k !== 'takeOver' ? () => undefined : undefined) }));
  const left = mass();
  check(`${look}: laid before the solver, it is laid on the solver at attach (the CPU's dye taken back out, the oil on the solver)`,
    laid > 0 && left < laid * 0.01 && mixes > 0 && took,
    `CPU dye ${laid.toFixed(0)} laid, ${left.toFixed(0)} left after attach, ${mixes} oil bodies, layDye ${took ? 'took it' : 'did not'}`);
}

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
