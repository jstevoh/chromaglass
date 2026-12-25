#!/usr/bin/env node
/**
 * What a solver step costs the main thread to *ask for*, as opposed to what
 * it costs the GPU to do (PLAN.md Wave 4.1, docs/webgpu-plan.md H2c-4).
 *
 *   npm run encode      (the lab: any adapter that computes, PW_WEBGPU=1 off a Mac)
 *
 * The owner reported the show "a little jittery sometimes". One of the ways a
 * WebGPU show stutters with the GPU idle is the page's own garbage: a step is
 * about five hundred dispatches a layer, and each dispatch was asking for
 * fresh memory it threw away at once. `kernel(name, format)` ran `replaceAll`
 * over a 4 to 10 KB shader source to make the key its pipeline is cached by
 * (a new string every time, hashed again by the cache's map), `arg()` made a
 * `Float32Array(8)` and a slice and called `writeBuffer` whether or not the
 * numbers had changed, and every bind group was looked up by a key string
 * built from the labels of everything it binds. Sixty steps a second and two
 * layers make that megabytes a second of short-lived strings. V8 collects
 * those in a scavenge, which is quick but stops the page, and a scavenge that
 * lands late in a frame is the frame that misses its refresh: a hitch now and
 * then, with nothing on the plate to say why.
 *
 * So this steps the real solver in the lab on a thin-gap plate (every look
 * opens on one) at the laptop's grid, and reads, per step:
 *
 *  - the bytes the page allocated, from Chromium's own sampling heap
 *    profiler (CDP `HeapProfiler.startSampling`, objects collected by minor
 *    and major collections included, so short-lived garbage counts);
 *  - the `writeBuffer` calls, counted by wrapping the queue;
 *  - the dispatches, counted the same way, so the two above can be read per
 *    dispatch and a change that halves the work cannot pass as a change that
 *    halves the waste;
 *  - the main thread's time inside `step()`: printed, not leaned on, since a
 *    cloud box shares its cores with SwiftShader doing the step itself.
 *
 * The bars are the feature, "a dispatch asks for nothing it throws away
 * that it could have kept", with room for what a dispatch is still written
 * with (the array literal of the textures it reads, about 100 bytes), not a
 * moment of one run. Measured on 2026-10-24 before and after, at 512²:
 * 506 KB a step (1,939 B a dispatch) and 249 writes for 267 dispatches,
 * then 31 KB (120 B) and 2, none of them a repeat.
 *   - a step allocates under 64 KB (a copy of one kernel's source a dispatch
 *     is 500 KB, the key strings alone were 100 KB);
 *   - a dispatch allocates under 192 bytes;
 *   - no args buffer is written with the bytes it already holds (it was one
 *     write a dispatch, nearly all of them the same numbers again), each
 *     write compared with the last one to that buffer;
 *   - no bind group is made on a step once the solver has seen it (the
 *     heap sampler cannot see one: Blink keeps GPU objects off V8's heap, so
 *     `createBindGroup` is counted instead);
 * and two controls that say the measure can see what it is looking for:
 *   - a step with a freshly allocated 64 KB array per dispatch (a plain array:
 *     a typed array this large keeps its bytes outside the heap the profiler
 *     samples, which is also why the readback rings do not count), wrapped in the
 *     same counting, reads at least 50 KB more a dispatch;
 *   - a writeBuffer made by hand inside the window is counted.
 *
 * Since PLAN 46v-2 it also holds `step` itself: its source makes no function
 * (it made fifty a step, forty-three of them the stages' arrows), the
 * solver's own function of that name allocates under a ceiling, and the
 * stages' passes, which roll from one to the next when they are timed one
 * by one, make the same dispatches as the show's single pass, a pass for
 * each stage asked, every pass ended and not one of them empty. Each has its control beside it, and the reasons are at
 * `stepMakes` and above each block of lines.
 */
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { solveLines, gridLines } from './encode-solve.mjs';
import { owedLines, installAirCounter } from './encode-owed.mjs';

const N = Number(process.env.ENCODE_GRID ?? 512);
const STEPS = Number(process.env.ENCODE_STEPS ?? 30);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  What `step` in src/gpu/fluid.ts makes of functions, read from its source
  (PLAN 46v-2). It was forty-three `stage('…', (pass) => …)` arrows and seven
  more besides (the `stage` helper, two `built`, the phase's `adv`, the
  grain's `crossed`, a `some` and a `forEach`): fifty function objects a
  step, each over a heap context for the locals it closed over. The sampler
  cannot hold that: over six hundred steps at 128² the solver's `step` read
  2.1 KB a step with the arrows and 1.6 without, and the whole step 12.3 KB
  and 11.1, but a check's thirty steps are about a hundred samples of it, a
  reading good to 0.2 KB either way, so no bar on the bytes tells main from
  the change every time. This line holds the cause instead, exactly, and says
  so the day somebody adds an arrow; the sampler's line below is a ceiling
  on what `step` allocates in all, set with room. What is counted is what the
  body of the one method writes down: arrows, function expressions and
  declarations, methods and accessors of an object literal, class
  expressions, and a `.bind(…)`, which makes a bound function as surely as an
  arrow does. Not counted, and said here so the line is not read as more: a
  function made by something `step` calls (`packView` maps over its
  textures, for one), which is that function's line to hold, and
  `new Function`. The stages (`this.stage(…)`) are counted beside them, so a
  `step` that was renamed or emptied reads no stages and fails; and `stage`
  itself, in the core, is held by the same count, since an arrow made there
  is made at every one of the forty-three sites.
*/
const stepMakes = (source, method = 'step') => {
  const file = ts.createSourceFile('fluid.ts', source, ts.ScriptTarget.Latest, true);
  const made = [ts.SyntaxKind.ArrowFunction, ts.SyntaxKind.FunctionExpression, ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.MethodDeclaration, ts.SyntaxKind.GetAccessor, ts.SyntaxKind.SetAccessor,
    ts.SyntaxKind.ClassExpression, ts.SyntaxKind.ClassDeclaration];
  const out = { functions: 0, stages: 0, found: 0 };
  const count = (n) => {
    if (made.includes(n.kind)) out.functions++;
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'bind') out.functions++;
    if (ts.isCallExpression(n) && n.expression.getText() === 'this.stage') out.stages++;
    ts.forEachChild(n, count);
  };
  const find = (n) => {
    if (ts.isMethodDeclaration(n) && n.name.getText() === method && n.body) { out.found++; count(n.body); } else ts.forEachChild(n, find);
  };
  find(file);
  return out;
};
/*
  The array literals `step` hands to the solver (PLAN 46v-3): every list of
  what a dispatch reads, of what it writes and of its args' numbers was an
  array made where it was passed, about 0.7 KB of the step's 1.6. They are
  made once now (`fluid/lists.ts`, `arg8`), and this counts any written back,
  from the source as above: an array literal as an argument of a call on
  `this`, on either side of a `?:`. A literal in a texture's `size` or a
  `new PingPong` is not counted: those are made when the thing is, not a step.
  `found` and `calls` are so a renamed or emptied `step` does not read as clean.
*/
const stepLists = (source) => {
  const file = ts.createSourceFile('fluid.ts', source, ts.ScriptTarget.Latest, true);
  const out = { literals: 0, calls: 0, found: 0 };
  const literal = (n) => ts.isArrayLiteralExpression(n) ? 1
    : ts.isConditionalExpression(n) ? literal(n.whenTrue) + literal(n.whenFalse)
      : ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) ? literal(n.expression) : 0;
  const count = (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword) {
      out.calls++;
      for (const a of n.arguments) out.literals += literal(a);
    }
    ts.forEachChild(n, count);
  };
  const find = (n) => {
    if (ts.isMethodDeclaration(n) && n.name.getText() === 'step' && n.body) { out.found++; count(n.body); } else ts.forEachChild(n, find);
  };
  find(file);
  return out;
};
// The sampler's bytes under a function of this name: the one that starts on `line` of the lab's bundle, or,
// with no line given, every function so named.
const bytesOf = (r, name, line) => [...r.at].reduce((sum, [k, b]) => sum + ((line === undefined ? k.startsWith(`${name}@`) : k === `${name}@${line}`) ? b : 0), 0);

// The ceiling on what the solver's `step` allocates itself, KB a step: 1.7 to 1.8 measured at 512² without the
// stage arrows (2026-12-25), and four of the sampler's standard deviations over that at thirty steps (about a
// hundred samples, 0.18 KB). The array literals went next (PLAN 46v-3: 1.58 KB to 0.89 at 128² over six hundred
// steps). It is not the line that tells one tree from another, the source's counts are; it is the one that says when `step` grows
// a new habit of any kind. The function is found by where it starts in the lab's bundle and not by its name
// alone: the lab's own `step`, which spreads its settings every step, reads another 0.5 KB under the same name.
const STEP_BAR = 2.5;
const SOLVER_STEP = /^\s*step\(p, deltasApplied\)\s*\{/;
// The control's arrows a step: ten times what `step` made, so that the ten steps it runs read them 20 KB over
// the run and not the 1.3 KB forty-three of them read, which ten steps of sampling cannot tell from nothing.
const CONTROL_ARROWS = 430;

const { page, close, js } = await openLab();
if (process.argv.includes('--grids')) {
  /*
    H2c-10's residual clause, on its own (encode-solve.mjs `gridLines`): five
    fresh solvers, one of them 1000², which is minutes under SwiftShader, so
    it is its own entry in scripts/checks.json, in a Measure part with room.
  */
  try {
    const flag = process.argv.find((a) => a.startsWith('--owed='));
    const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
    const unknown = [...owed].filter((id) => id !== 'grid32');
    if (unknown.length) check('every id in --owed is a line of encode --grids', false, `unknown: ${unknown.join(', ')} (known: grid32)`);
    const { worst, grids } = await gridLines(page, check);
    const name = 'H2c-10: a pinned grid (514, 1000, 777, 100) solves to within twice the 512² plate\'s residual';
    const detail = `worst ${worst.toFixed(2)}x, at ${grids.join(', ')}`;
    const ok = worst <= 2;
    if (!owed.has('grid32')) check(name, ok, detail);
    else if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "grid32" out of --owed`);
    else if (grids.every((g) => g % 32 === 0)) check(name, false, `${detail}; owed, but the grids are rounded and it misses`);
    else console.log(` owed  ${name} — ${detail}`);
  } finally { await close(); }
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}
try {
  // Before the solver is made: its air pair is made on its first step (encode-owed.mjs, H2c-8).
  await page.evaluate(installAirCounter);
  await page.evaluate(async (n) => {
    await lab.create(n);
    lab.dye(0.5, 0.5, 0.2, [1, 0.6, 0.3], 3);
    lab.flush();
    // Warm: the thin gap's pipelines, the bind groups and the args buffers are
    // made on a solver's first steps and kept; what is asked for is a step
    // after those, the one a show runs for hours.
    await lab.step(12, { thinGap: 1, holdApart: 0.5 });
    const s = lab.solver();
    const q = s.device.queue;
    const counts = { writes: 0, dispatches: 0, groups: 0, same: 0, on: false };
    const write = q.writeBuffer.bind(q);
    // What each args buffer was last written with, to count a write of what it already holds.
    const held = new Map();
    q.writeBuffer = (buffer, offset, data, ...rest) => {
      if (counts.on) {
        counts.writes++;
        if (buffer.label?.startsWith('args ') && offset === 0 && ArrayBuffer.isView(data)) {
          const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          const was = held.get(buffer);
          if (was && was.length === bytes.length && was.every((b, i) => b === bytes[i])) counts.same++;
          held.set(buffer, bytes.slice());
        }
      }
      return write(buffer, offset, data, ...rest);
    };
    const make = s.device.createBindGroup.bind(s.device);
    s.device.createBindGroup = (...a) => { if (counts.on) counts.groups++; return make(...a); };
    const dispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups;
    // Which kernel each dispatch ran, by its pipeline's label (kit.ts names a
    // pipeline after its kernel), for the multigrid's own lines below.
    const setPipeline = GPUComputePassEncoder.prototype.setPipeline;
    GPUComputePassEncoder.prototype.setPipeline = function (p) { this.__kernel = p?.label ?? '?'; return setPipeline.call(this, p); };
    counts.by = {};
    /*
      The wrappers take their arguments by name, not as `...a`: a rest array
      a call is the check's own garbage, and the sampler put it on the
      solver's account, about 1 KB a thin step at 512² over its 193
      dispatches (PLAN 46v, 2026-12-13). An argument the solver left out
      reaches the real call as undefined, which WebIDL reads as left out.
    */
    GPUComputePassEncoder.prototype.dispatchWorkgroups = function (x, y, z) {
      if (counts.on) { counts.dispatches++; counts.by[this.__kernel] = (counts.by[this.__kernel] ?? 0) + 1; }
      return dispatch.call(this, x, y, z);
    };
    const indirect = GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect;
    // Counted apart: the lines above are per direct dispatch, as they were
    // measured; the multigrid's lines (encode-solve.mjs) read both.
    counts.indirect = 0;
    GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect = function (buffer, offset) {
      if (counts.on) { counts.indirect++; counts.by[this.__kernel] = (counts.by[this.__kernel] ?? 0) + 1; }
      return indirect.call(this, buffer, offset);
    };
    /*
      The thin solve's level-0 restriction, counted by its args (PLAN
      53-12d-3b): it shares hsRestrict's pipeline with the coarse levels'
      restrictions since then, so its pipeline's label no longer tells it
      apart, and encode-solve.mjs counts V-cycles by it (one level-0
      restriction a cycle). The args buffer is the one hsCycle names for
      level 0 ('hs restrict 0'); a rename reads no cycles and fails that
      line, never passes it. Counted on the dispatch, not the call: hsRun
      returns before dispatching when the pipeline is not built, and the
      old count by pipeline label only ever saw dispatches that ran, so
      this one counts a level-0 call only when the dispatch count moved by
      one under it. Compared, not built: no garbage on the step.
    */
    counts.restrict0 = 0;
    const hsRun = s.hsRun;
    s.hsRun = function (pass, name, args, resources, count) {
      const before = counts.dispatches;
      const out = hsRun.call(this, pass, name, args, resources, count);
      if (counts.on && name === 'hsRestrict' && args?.label === 'args hs restrict 0' && counts.dispatches === before + 1) counts.restrict0++;
      return out;
    };
    window.__encode = { counts };
  }, N);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  const sampled = async (fn, arg) => {
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 512, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const r = await page.evaluate(fn, arg);
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const by = new Map();
    const at = new Map();
    let bytes = 0;
    const walk = (node) => {
      bytes += node.selfSize;
      if (node.selfSize) {
        const f = node.callFrame;
        const k = process.env.ENCODE_LINES ? `${f.functionName || "(anonymous)"}@${f.lineNumber}` : `${f.functionName || "(anonymous)"}`;
        by.set(k, (by.get(k) ?? 0) + node.selfSize);
        const where = `${f.functionName}@${f.lineNumber}`;
        at.set(where, (at.get(where) ?? 0) + node.selfSize);
      }
      for (const c of node.children) walk(c);
    };
    walk(profile.head);
    return { ...r, bytes, by, at, top: [...by].sort((a, b) => b[1] - a[1]).slice(0, process.env.ENCODE_LINES ? 14 : 6) };
  };

  // The show's step, as many times as asked, with the counters on.
  const run = await sampled(async ({ steps, waste }) => {
    const { counts } = window.__encode;
    const s = lab.solver();
    const sink = [];
    const dispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups;
    if (waste) GPUComputePassEncoder.prototype.dispatchWorkgroups = function (...a) { sink.push(new Array(8192).fill(sink.length + 0.5)); if (sink.length > 4) sink.shift(); return dispatch.apply(this, a); };
    const ms = [];
    const step = s.step.bind(s);
    s.step = (...a) => { const t = performance.now(); const r = step(...a); ms.push(performance.now() - t); return r; };
    counts.writes = 0; counts.dispatches = 0; counts.indirect = 0; counts.groups = 0; counts.same = 0; counts.by = {}; counts.restrict0 = 0; counts.on = true;
    await lab.step(steps, { thinGap: 1, holdApart: 0.5 });
    counts.on = false;
    s.step = step;
    GPUComputePassEncoder.prototype.dispatchWorkgroups = dispatch;
    ms.sort((a, b) => a - b);
    return { writes: counts.writes, same: counts.same, groups: counts.groups, dispatches: counts.dispatches, indirect: counts.indirect, by: { ...counts.by }, restrict0: counts.restrict0, msMedian: ms[ms.length >> 1], msMax: ms[ms.length - 1], steps: ms.length };
  }, { steps: STEPS, waste: false });
  const control = await sampled(async ({ steps, waste, arrows }) => {
    const { counts } = window.__encode;
    const s = lab.solver();
    const sink = [];
    const dispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups;
    if (waste) GPUComputePassEncoder.prototype.dispatchWorkgroups = function (...a) { sink.push(new Array(8192).fill(sink.length + 0.5)); if (sink.length > 4) sink.shift(); return dispatch.apply(this, a); };
    counts.writes = 0; counts.dispatches = 0; counts.on = true;
    s.device.queue.writeBuffer(s.sim, 0, new Float32Array(4));
    const hand = counts.writes;
    // What `step` made before PLAN 46v-2, put back on purpose in a function of its own and tenfold (CONTROL_ARROWS
    // says why), each arrow kept (one that escapes nowhere is one the optimiser may never make), for the line on
    // `step`'s own bytes below.
    const real = s.step;
    const kept = [];
    s.step = function stepArrows(p, applied) {
      for (let i = 0; i < arrows; i++) kept[i] = (pass) => pass + i + kept.length;
      return real.call(this, p, applied);
    };
    await lab.step(steps, { thinGap: 1, holdApart: 0.5 });
    counts.on = false;
    s.step = real;
    GPUComputePassEncoder.prototype.dispatchWorkgroups = dispatch;
    return { hand, writes: counts.writes, dispatches: counts.dispatches, steps };
  }, { steps: 10, waste: true, arrows: CONTROL_ARROWS });

  const perStep = (v, r = run) => v / r.steps;
  // Every dispatch the step encodes, direct and indirect, since PLAN.md 19ak-40d
  // (the owner's choice, 2026-12-07). The bytes are spent encoding each one,
  // whichever call launches it, and since the carries' substeps moved to
  // dispatchWorkgroupsIndirect (64 a thin step at 512²) dividing by the 128
  // direct ones alone read 212-237 B a dispatch for the same allocations that
  // read about 150 B over all 192: the line went red on H2c-1 (2026-11-29)
  // because the denominator lost a third of the step, not because a dispatch
  // grew. The control counts only direct dispatches (it wraps that call and
  // has no indirect ones), so its reading does not move.
  const perDispatch = (v, r = run) => v / Math.max(1, r.dispatches + (r.indirect ?? 0));
  console.log(`  ${N}², thin gap, ${run.steps} steps: ${perStep(run.dispatches).toFixed(0)} direct and ${perStep(run.indirect).toFixed(0)} indirect dispatches a step`);
  console.log(`  allocated ${(perStep(run.bytes) / 1024).toFixed(1)} KB a step (${perDispatch(run.bytes).toFixed(0)} B a dispatch); ${perStep(run.writes).toFixed(0)} writeBuffer a step`);
  console.log(`  main thread in step(): median ${run.msMedian.toFixed(2)} ms, longest ${run.msMax.toFixed(2)} ms (printed only)`);
  console.log(`  the most allocated by: ${run.top.map(([f, b]) => `${f} ${(perStep(b) / 1024).toFixed(1)} KB`).join(', ')}`);

  check('the window counted the steps it asked for', run.steps === STEPS && run.dispatches > 50 * STEPS, `${run.steps} steps, ${run.dispatches} dispatches`);
  check('control: 64 KB a dispatch made on purpose is seen', perDispatch(control.bytes, control) - perDispatch(run.bytes) > 50 * 1024,
    `${(perDispatch(control.bytes, control) / 1024).toFixed(1)} KB a dispatch with it`);
  check('control: a write made by hand is counted', control.hand === 1, `${control.hand} counted for one`);
  check('a step allocates under 64 KB', perStep(run.bytes) < 64 * 1024, `${(perStep(run.bytes) / 1024).toFixed(1)} KB`);
  check('a dispatch allocates under 192 bytes', perDispatch(run.bytes) < 192, `${perDispatch(run.bytes).toFixed(0)} B`);
  check('no args buffer is written with what it already holds', run.same === 0, `${run.same} of ${run.writes} writes (${perStep(run.writes).toFixed(1)} a step)`);
  check('no bind group is made on a step after the first ones', run.groups === 0, `${run.groups} made in ${run.steps} steps`);

  /*
    PLAN 46v-2: `step` makes no function. The source says how many it makes
    (above), of `step` and of the `stage` every stage of it calls; the
    sampler says what the solver's `step` allocates itself, 2.0 KB a step on
    main at 512² and 1.7 to 1.8 without the arrows: a ceiling, for the
    reason given at `stepMakes`, and one that a reading of nothing does not
    pass (the function has to be found in the bundle and to have allocated).
    The control makes arrows again in a function of its own, ten times as
    many as `step` did, and that function must read at least 4 KB a step
    (20 KB measured), which shows the sampler does file a closure's bytes
    under the function that made it; the run, which has no such function,
    must read none there.
  */
  const source = readFileSync(new URL('../src/gpu/fluid.ts', import.meta.url), 'utf8');
  const core = readFileSync(new URL('../src/gpu/fluid/core.ts', import.meta.url), 'utf8');
  const makes = stepMakes(source);
  const stageMakes = stepMakes(core, 'stage');
  const back = stepMakes(source.replace('this.stage(', '((label) => this.stage(label))('));
  const bound = stepMakes(source.replace('this.stage(', 'this.stage.bind(this)('));
  const starts = js.split('\n').flatMap((l, i) => (SOLVER_STEP.test(l) ? [i] : []));
  const stepBytes = starts.length === 1 ? perStep(bytesOf(run, 'step', starts[0])) : 0;
  const arrowBytes = perStep(bytesOf(control, 'stepArrows'), control);
  check('46v-2: step makes its stages without making a function, and neither does stage',
    makes.found === 1 && makes.functions === 0 && makes.stages >= 40 && stageMakes.found === 1 && stageMakes.functions === 0,
    `${makes.functions} functions made in step's source, ${makes.stages} stages (main: 50 and 43 arrows); ${stageMakes.functions} in stage's`);
  check('control: one arrow put back in step is counted, and one bind', back.functions === 1 && back.stages === makes.stages && bound.functions === 1,
    `${back.functions} and ${bound.functions} counted`);
  check(`46v-2: the solver's step allocates under ${STEP_BAR} KB a step itself`, starts.length === 1 && stepBytes > 0 && stepBytes < STEP_BAR * 1024,
    `${(stepBytes / 1024).toFixed(2)} KB (2.0 with the stage arrows), ${starts.length} such function in the bundle`);
  const lists = stepLists(source);
  const listBack = stepLists(source.replace(/list1\(([^()]*)\)/, '[$1]'));
  check('46v-3: step hands the solver no array literal', lists.found === 1 && lists.calls >= 100 && lists.literals === 0,
    `${lists.literals} literals in ${lists.calls} calls on this`);
  check('control: one literal put back in step is counted', listBack.literals === 1, `${listBack.literals} counted`);
  // PLAN 46v-4: timed stage by stage, the particles' step was passed an arrow written where it was passed.
  const passes = readFileSync(new URL('../src/gpu/fluid/passes.ts', import.meta.url), 'utf8');
  const particles = stepMakes(passes, 'stepParticles');
  const particlesBack = stepMakes(passes.replace('this.particleTiming', '(label) => this.profiler.pass(label)'), 'stepParticles');
  check('46v-4: the particles\' step makes no function when it is timed',
    particles.found === 1 && particles.functions === 0 && passes.includes('this.stageTimings ? this.particleTiming'),
    `${particles.functions} functions made in stepParticles' source`);
  check('control: the timing arrow put back in stepParticles is counted', particlesBack.functions === 1, `${particlesBack.functions} counted`);
  check(`control: ${CONTROL_ARROWS} arrows a step made on purpose in a function are filed under it`, arrowBytes > 4096 && bytesOf(run, 'stepArrows') === 0,
    `${(arrowBytes / 1024).toFixed(2)} KB a step under it, ${bytesOf(run, 'stepArrows')} B in the run`);

  // The residual bars were read on the plate as encode leaves it: the owed lines' steps (one with a bubble) come after.
  await solveLines(page, run, check);
  await owedLines(page, check);

  /*
    Timed stage by stage (`stageTimings`, what `?stages` and `npm run stages`
    turn on), each stage of `step` has its own pass, and since PLAN 46v-2
    the passes roll: asking for a stage's pass ends the one before, and the
    step ends the last. Nothing checked that mode, so this does, last, on a
    plate of its own (the lines above were read on the first), for the
    stages these two plates reach (thirteen a step of the forty-three; the
    magnet, the film, the reaction and the rest are not laid here): the
    same dispatches a step as the show's one pass makes, in the thin gap and
    on the open plate; exactly one pass begun for each stage asked for, and
    the show's one a step, with `stage` wrapped to count the asking, so two
    stages sharing a pass is a pass short; one pass open at a time and every
    one ended; not one pass that dispatched nothing (a pass with nothing in
    it leaves the profiler its last reading, fluid/core.ts `stage`); and no
    validation error, which is what a pass left open when the encoder
    finishes is. Two controls: the timed step again with the first stage it
    asks for asked twice, which must read one empty pass for each time that
    stage was asked and the dispatches unchanged; and a pass left open by
    hand, whose error the scope must catch.
  */
  const timed = await page.evaluate(async (n) => {
    const { counts } = window.__encode;
    await lab.create(n);
    lab.dye(0.5, 0.5, 0.2, [1, 0.6, 0.3], 3);
    lab.flush();
    const s = lab.solver();
    const begin = GPUCommandEncoder.prototype.beginComputePass;
    const end = GPUComputePassEncoder.prototype.end;
    const seen = { begun: 0, ended: 0, open: 0, most: 0, empty: 0, at: 0, on: false };
    const dispatched = () => counts.dispatches + counts.indirect;
    GPUCommandEncoder.prototype.beginComputePass = function (d) {
      if (seen.on) { seen.begun++; seen.most = Math.max(seen.most, ++seen.open); seen.at = dispatched(); }
      return begin.call(this, d);
    };
    GPUComputePassEncoder.prototype.end = function () {
      if (seen.on) { seen.ended++; seen.open--; if (dispatched() === seen.at) seen.empty++; }
      return end.call(this);
    };
    const stage = s.stage;
    const read = async (over, on, twice) => {
      s.stageTimings = on;
      Object.assign(seen, { begun: 0, ended: 0, open: 0, most: 0, empty: 0, on: true });
      const asked = [];
      s.stage = function (label) {
        asked.push(label);
        if (label === twice) stage.call(this, label);
        return stage.call(this, label);
      };
      counts.dispatches = 0; counts.indirect = 0; counts.on = true;
      s.device.pushErrorScope('validation');
      await lab.step(4, over);
      const error = await s.device.popErrorScope();
      counts.on = false; seen.on = false; s.stageTimings = false;
      delete s.stage;
      return { dispatches: dispatched(), begun: seen.begun, ended: seen.ended, most: seen.most, empty: seen.empty, error: error?.message ?? '',
        asked: asked.length, first: asked[0] ?? '', firsts: asked.filter((l) => l === asked[0]).length };
    };
    const plates = [];
    for (const [name, over] of [['thin gap', { thinGap: 1, holdApart: 0.5 }], ['open plate', {}]]) {
      await lab.step(12, over);
      const show = await read(over, false);
      const each = await read(over, true);
      plates.push({ name, show, timed: each, twice: await read(over, true, each.first) });
    }
    s.device.pushErrorScope('validation');
    const enc = s.device.createCommandEncoder();
    enc.beginComputePass();
    enc.finish();
    const left = await s.device.popErrorScope();
    GPUCommandEncoder.prototype.beginComputePass = begin;
    GPUComputePassEncoder.prototype.end = end;
    return { plates, left: left?.message ?? '' };
  }, 256);
  for (const { name, show, timed: each, twice } of timed.plates) {
    check(`46v-2: timed stage by stage, the ${name}'s step makes the show's dispatches, a pass for each stage asked, each ended and every one used`,
      each.dispatches === show.dispatches && show.dispatches > 200 && show.begun === 4 && each.asked === show.asked && each.asked > 4 * 8 && each.begun === each.asked
        && each.begun === each.ended && each.most === 1 && each.empty === 0 && !each.error && !show.error,
      `${each.dispatches / 4} dispatches a step against ${show.dispatches / 4}, ${each.begun / 4} passes a step for ${each.asked / 4} stages asked against ${show.begun / 4}, most open ${each.most}, ${each.empty} empty${each.error ? `, error: ${each.error.slice(0, 120)}` : ''}`);
    check(`control: the ${name}'s first stage asked twice is a pass with no dispatch in it each time`,
      each.firsts >= 4 && twice.empty === each.firsts && twice.begun === each.begun + each.firsts && twice.dispatches === each.dispatches,
      `${twice.empty} empty passes for ${each.firsts} askings of '${each.first}', ${twice.dispatches / 4} dispatches a step`);
  }
  check('control: a pass left open when its encoder finishes is a validation error the scope catches', timed.left !== '', timed.left.slice(0, 90) || 'no error caught');
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
