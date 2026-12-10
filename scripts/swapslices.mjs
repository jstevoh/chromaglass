#!/usr/bin/env node
/**
 * A grid move built beside the show clears its new solver in slices, frame by
 * frame, and swaps it in only once the GPU has done them (PLAN 47p-7c-2t-c).
 *
 *   npm run swapslices      (node only)
 *
 * What was reported: the governor's move from one grid to the next froze the
 * plate for a refresh or two on the 120 Hz Mac (47p-7c-2t). #1339 built the
 * new solver beside the playing one; three costs were left on the swap frame
 * (the closed Antigravity PR 1341 named them): `attachGpu` cleared again a
 * solver its constructor had just cleared, `clear()` filled the mix, the
 * liquids and the species twice, and the new grid's textures were first
 * touched on the frame they took over. #1389 clears the new solver in
 * slices (`clearSlice`) on the frames before the swap, builds the plate's
 * targets for the new grid beside the old (`prepareLayers`), and attaches
 * with `clearUnlessFresh`, so the swap frame does none of it.
 *
 * The timing is `npm run gridmove`'s, on the Mac. This asks the order of
 * things in `makeSolverSwap` (src/engine/solverSwap.ts), which no lab run
 * reaches (`lab.regrid` moves the plate the old way, in one call), with a
 * device and solvers that record what they are asked:
 *
 *   1. the first call builds, with `skipClear` and the playing solver to
 *      prewarm from and the layer count, and does not move
 *   2. each later call clears one slice and does not move, until the solver
 *      says the last slice is done
 *   3. with the slices done it still waits for the GPU's word that the work
 *      submitted is done (and no out-of-memory), then moves on the next call:
 *      detach, attach the new solver, and `made` counts it
 *   4. control: with the GPU's word never given, it never moves (so 3's move
 *      is the wait's doing, not the slices')
 *   5. an out-of-memory build is let go: disposed, the staged plate targets
 *      dropped, `failed` told the grid, and the fluid keeps its old solver
 *   6. `drop` while slicing lets the new solver and the staged targets go
 *   7. `attachGpu` asks a solver that offers it to clear only if it is not
 *      fresh (src/sim/fluidSimulation.ts), and `clear()` itself never skips
 *      (the source says so: a Clear or a look's load must always empty it)
 */
import { readFileSync } from 'node:fs';
import { makeSolverSwap } from '../src/engine/solverSwap.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const tick = () => new Promise((r) => setTimeout(r, 0));

const SLICES = 5;
const solver = (name) => {
  const s = { name, sliced: [], disposed: false };
  s.clearSlice = (i) => { s.sliced.push(i); return i >= SLICES - 1; };
  s.dispose = () => { s.disposed = true; };
  s.prewarmFrom = () => {};
  s.regridNeeds = { oilBodies: false };
  return s;
};
const fluidOn = (gpu) => {
  const f = { gpu, log: [] };
  f.detachGpu = () => { f.log.push('detach'); };
  f.attachGpu = (g) => { f.log.push(`attach ${g.name}`); f.gpu = g; };
  return f;
};
const rig = ({ oom = null, workDone = true } = {}) => {
  const r = { builds: [], failed: [], dropped: 0, release: null };
  const device = { queue: { onSubmittedWorkDone: () => new Promise((res) => { if (workDone) res(); else r.release = res; }) } };
  r.swap = makeSolverSwap(device, (grid, opts) => {
    const s = solver(`solver ${grid}`);
    r.builds.push({ grid, opts, s });
    return { solver: s, oom: Promise.resolve(oom) };
  }, (grid, why) => r.failed.push(`${grid}: ${why}`), () => { r.dropped++; });
  return r;
};

{
  const r = rig();
  const old = solver('solver 256');
  const f = fluidOn(old);
  const first = r.swap.move(f, 384, 2);
  const b = r.builds[0];
  check('the first call builds beside the show and does not move', !first && r.builds.length === 1 && b.opts.skipClear === true && b.opts.prewarmFrom === old && b.opts.layerCount === 2 && f.log.length === 0,
    `moved ${first}, built ${r.builds.length}, skipClear ${b?.opts.skipClear}, prewarm from the playing solver ${b?.opts.prewarmFrom === old}, layers ${b?.opts.layerCount}`);
  const calls = [];
  for (let k = 0; k < SLICES; k++) calls.push(r.swap.move(f, 384, 2));
  check('each later call clears one slice and does not move, until the last', calls.every((m) => !m) && b.s.sliced.join() === '0,1,2,3,4' && f.log.length === 0,
    `slices ${b.s.sliced.join(', ')} over ${calls.length} calls, moved on none: ${calls.every((m) => !m)}`);
  await tick(); await tick();
  const moved = r.swap.move(f, 384, 2);
  check('with the slices done and the GPU done, the next call moves', moved && f.log.join() === 'detach,attach solver 384' && r.swap.made === 1 && b.s.sliced.length === SLICES,
    `moved ${moved}, ${f.log.join(' then ')}, made ${r.swap.made}, no slice past the last ${b.s.sliced.length === SLICES}`);
}
{
  const r = rig({ workDone: false });
  const f = fluidOn(solver('solver 256'));
  r.swap.move(f, 384);
  for (let k = 0; k < SLICES; k++) r.swap.move(f, 384);
  await tick(); await tick();
  const early = [r.swap.move(f, 384), r.swap.move(f, 384), r.swap.move(f, 384)];
  r.release();
  await tick(); await tick();
  const later = r.swap.move(f, 384);
  check('control: until the GPU says its work is done, it never moves', early.every((m) => !m) && later && f.log.join() === 'detach,attach solver 384',
    `three calls before: ${early.join(', ')}; after: ${later}`);
}
{
  const r = rig({ oom: { message: 'out of memory' } });
  const old = solver('solver 256');
  const f = fluidOn(old);
  r.swap.move(f, 768);
  await tick(); await tick();
  const b = r.builds[0];
  const after = r.swap.building(f);
  check('an out-of-memory build is let go, its staged targets dropped, and the fluid keeps its solver',
    b.s.disposed && r.dropped >= 1 && r.failed.join() === '768: out of memory' && f.gpu === old && after === 0 && f.log.length === 0,
    `disposed ${b.s.disposed}, staged dropped ${r.dropped}, failed "${r.failed.join()}", still on ${f.gpu.name}, building ${after}`);
}
{
  const r = rig();
  const f = fluidOn(solver('solver 256'));
  r.swap.move(f, 384);
  r.swap.move(f, 384);
  r.swap.drop(f);
  const b = r.builds[0];
  check('drop while slicing lets the new solver and the staged targets go', b.s.disposed && r.dropped === 1 && r.swap.building(f) === 0 && f.log.length === 0,
    `disposed ${b.s.disposed}, staged dropped ${r.dropped}`);
}
{
  const sim = readFileSync(new URL('../src/sim/fluidSimulation.ts', import.meta.url), 'utf8');
  const core = readFileSync(new URL('../src/gpu/fluid/core.ts', import.meta.url), 'utf8');
  const attach = sim.slice(sim.indexOf('attachGpu(gpu'), sim.indexOf('attachGpu(gpu') + 600);
  const clearBody = core.slice(core.indexOf('  clear(): void {'), core.indexOf('  clear(): void {') + 400);
  check('attachGpu asks for clearUnlessFresh, and clear() itself never skips',
    /gpu\.clearUnlessFresh\)\s*gpu\.clearUnlessFresh\(\);\s*else gpu\.clear\(\)/.test(attach) && !/plateClean\)\s*return/.test(clearBody) && /clearUnlessFresh\(\): void \{\s*if \(this\.plateClean\) return;\s*this\.clear\(\);/.test(core),
    'attachGpu, FluidCore.clear and clearUnlessFresh read from the source');
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
