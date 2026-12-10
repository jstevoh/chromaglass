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
 * targets for the new grid beside the old (`prepareLayers`), and lets
 * the attach skip its clear once, so the swap frame does none of it.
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
 *   7. no `clear()` in the solver's chain skips on `plateClean` (a Clear or a
 *      look's load must always empty it); only the one clear right after a
 *      regrid's last slice (`attachGpu`'s on the swap frame) may, by a flag
 *      set inside `clearSlice` and dropped by every submit (read from the
 *      source: there is no GPU here)
 */
import { readFileSync, readdirSync } from 'node:fs';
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
  /*
    The skip, read from the source (no GPU here): every clear() in the solver's
    chain wipes, except that the outermost (FluidWet's, the one callers reach)
    lets one clear go right after a regrid's last slice. That flag is set only
    where clearSlice finishes, consumed by that one clear, and dropped by every
    submit and direct write. The PR's own form, a clear() that returned while
    plateClean was set, is what this rules out.
  */
  const dir = new URL('../src/gpu/fluid/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]);
  const bodies = files.flatMap(([f, src]) => [...src.matchAll(/(?:override )?clear\(\): void \{\n([\s\S]*?)\n  \}\n/g)].map((m) => [f, m[1]]));
  // Any early way out of a clear (a return, a skip test on a flag or helper) outside FluidWet's one slicedFresh line.
  const SKIP_LINE = /^\s*if \(this\.slicedFresh\) \{ this\.slicedFresh = false; return; \}$/m;
  const exits = bodies.filter(([f, b]) => /\breturn\b/.test(f === 'wet.ts' ? b.replace(SKIP_LINE, '') : b) || /if \([^)]*(plateClean|[Cc]lean\()/.test(b)).map(([f]) => f);
  const wetClear = bodies.find(([f]) => f === 'wet.ts')?.[1] ?? '';
  const consumed = SKIP_LINE.test(wetClear);
  const named = bodies.filter(([, b]) => /slicedFresh/.test(b)).map(([f]) => f);
  const core = files.find(([f]) => f === 'core.ts')[1];
  const submitDrops = /protected submit\(enc: GPUCommandEncoder\): void \{[^}]*this\.slicedFresh = false;/.test(core);
  // Every place the clean flag is dropped drops the slice flag beside it (within the same statement or the next line).
  const unpaired = files.flatMap(([f, src]) => [...src.matchAll(/this\.plateClean = false;/g)]
    .filter((m) => !/slicedFresh = false;/.test(src.slice(m.index, m.index + 120))).map(() => f));
  const sets = files.flatMap(([f, src]) => [...src.matchAll(/slicedFresh = true/g)].map(() => f));
  const wet = files.find(([f]) => f === 'wet.ts')[1];
  const inSlice = ((wet.match(/clearSlice\(slice: number\)[\s\S]*?\n  \}\n/) ?? [''])[0].match(/slicedFresh = true/g) ?? []).length;
  check('clear() never skips on plateClean; only the one clear after the last slice does',
    bodies.length >= 4 && exits.length === 0 && consumed && named.join() === 'wet.ts' && submitDrops && unpaired.length === 0 && sets.length === 2 && inSlice === 2,
    `${bodies.length} clear() bodies, ${exits.length} with another way out${exits.length ? ` (${exits.join(', ')})` : ''}; FluidWet.clear consumes slicedFresh ${consumed}, named in ${named.join(', ') || 'none'}; submit drops it ${submitDrops}; ${unpaired.length} plateClean drops without it${unpaired.length ? ` (${unpaired.join(', ')})` : ''}; set ${sets.length}x, inside clearSlice ${inSlice}x`);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
