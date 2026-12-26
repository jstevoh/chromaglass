/*
  The busy bubble field, for `npm run eargc` (PLAN 46j-4). eargc.mjs is past
  eighty kilobytes, so the field lives here, beside it, and the line itself (its
  bar and its controls) stays in eargc.mjs with the other 46j lines.

  Why a second field at all. eargc's first bubbles line steps twelve bubbles
  set far apart in a rigid swirl: no two touch, nothing drains, nothing merges,
  and a rigid rotation strains nothing, so the step's merge and crowding phases
  each run their pair loop and find no work. 46j-4 (#1713) cut the garbage in
  exactly the parts that line never reaches: the drainage table that times how
  long two touching bubbles have pressed their film (a Map of contact times
  that boxed every time as a heap number, and a Set of pair keys that boxed
  any key past 2^30, both now a flat typed-array table, `ContactDrain` in
  `src/lib/bubbleStep.ts`), and the liquid sampled under each ring of a pair in
  contact. A step on a show plate has bubbles touching and merging all the
  time, so a field that does is measured too.

  The field: twenty bubbles blown as four clusters of five at r 3 (the spawn
  scatters them up to three cells and gives each its own heavy-tailed size),
  in a swirl about the middle whose rate falls with distance from it (a
  sheared vortex, rather than eargc's rigid one, so the flow strains the
  bubbles as well as carrying them). The clusters press their bubbles together
  and the Stefan–Reynolds drainage runs on every pair in contact until its film
  gives, so pairs merge through the window rather than all at once. The field
  is made from a fixed seed (`makeRng`, not the plate's own stream): the sizes
  and scatter are the same in every window and on every machine, so the
  merges in the window are the same too, and the controls below cannot be
  passed one run and missed the next.

  Measured 2026-12-18 in `npm run eargc` on this seed, steps 240 to 480 (the
  window where the clusters' films first give): 20 bubbles at the start, 4
  merges in the window, 16 left; the step reads 0.3 B a bubble a step on
  #1713's code and 41.7 B on the code just before it (6f07a97^, bubbles.ts
  put back and bubbleStep.ts unused), on the same trajectory (the merges, the
  count and the largest stretch agree to the digit on both).

  38h-16b (2026-12-22) drew bubbles at their real size: a spawn's smallest
  bubble went from 2 cells to 0.4 and its seed from 0.5 of the bubble to
  0.7 of it, so the same call with radius 3 and scatter 3 made a different
  field on this seed, one where four pairs gave before step 240 and the
  window opened on 16 bubbles, not 20. The garbage it measures did not move
  (0.4 B a bubble a step against 0.3); the field the bars are written for
  did. Radius 5 with scatter 6 is the one field of sixteen tried (radius 3,
  3.5, 4 and 5 by scatter 3, 4, 5 and 6) that opens the window on 20
  touching bubbles with none merged before it: 2 merges in the window, 18
  left, every bubble moved, largest stretch 0.216, 0.3 B a bubble a step;
  alone at an 800-byte inlining budget 1.0 B with 2 merges, at 300 193 B.
  The bars are the ones above, unchanged.

  A trap found on the way, and fixed (PLAN 46j-4b, 2026-12-19): the reading
  depends on V8 inlining the step's helpers into `stepBubbleMotions`, and
  TurboFan inlines into one function only up to 920 bytes of callee bytecode
  in all. The motion phase asked for 902 (978 once a pocket nears tearing),
  so a change of trajectory or of V8 tipped it over, one callee was left out
  and boxed what it returned: run alone, this module's field read 40 B a
  bubble a step, and 27.2 or 105.6 B with the budget cut to 800 (which
  helper is left out varies from run to run). 46j-4b wrote the
  phase's six lengths out as `Math.sqrt` (an intrinsic, which costs the budget
  nothing) and worked out the tearing stretch once, so the phase asks for 722
  bytes, and the field reads 1.0 B at 800 as at 920. `busyAlone` below runs the
  field alone in a child node with the budget set, and eargc holds it at 800
  (and at 300, a control that must still read the garbage, proving the flag
  reaches the step).
*/

import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/*
  The plate's sampler, as speciesPoll's samplePlateVelocity: the field at a
  point read into the caller's pair (or a pair of its own). Both of eargc's
  bubble lines make theirs here, so the step sees one function: measured
  2026-12-18, two samplers written out twice, one per line, made the step's
  call to it polymorphic once both lines had run, and the busy line read
  525 B a bubble a step instead of 40 (the step stopped inlining the sampler
  and boxed what it returned). Two closures made at one place share their
  feedback, and the step inlines either.
*/
export function plateSampler(N, vx, vy) {
  const pair = [0, 0];
  return (bx, by, out) => {
    const idx = Math.max(0, Math.min(N - 1, Math.round(bx))) + Math.max(0, Math.min(N - 1, Math.round(by))) * N;
    const o = out ?? pair;
    o[0] = vx[idx]; o[1] = vy[idx];
    return o;
  };
}

export const BUSY_BUBBLES = 20, BUSY_FROM = 240, BUSY_STEPS = 240;
export const MERGE_PAIRS = 40, MERGE_FROM = 4, MERGE_STEPS = 20;

/**
 * Measures the busy field: returns kbPerFrame's reading over the window
 * (`kb` is for the whole window, as one frame), with the work that was done in
 * it, so the caller can hold the line to its controls.
 */
export async function busyBubbles({ BubbleField, makeRng, N, kbPerFrame, leastOf3 }) {
  // The sheared swirl: angular rate W at the middle falling linearly to zero
  // 200 cells out (past the plate's corners), so neighbouring rings turn at
  // different rates.
  const W = 0.002, FALL = 0.005;
  const vx = new Float32Array(N * N), vy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - N / 2, dy = y - N / 2, w = W * (1 - FALL * Math.sqrt(dx * dx + dy * dy));
    vx[x + y * N] = -w * dy; vy[x + y * N] = w * dx;
  }
  const sample = plateSampler(N, vx, vy);
  const make = () => {
    const fl = new BubbleField(N, makeRng(4, 'eargc'));
    for (let c = 0; c < 4; c++) fl.spawn(66 + (c % 2) * 60, 66 + Math.floor(c / 2) * 60, 5, 5, 6);
    return fl;
  };
  // Counted inside the loop, step by step: `events` is emptied at the start of
  // every step. Plain number reads and writes, so the counting itself makes no
  // garbage in the window it is measured in.
  let merges = 0, stretch2 = 0;
  const go = (fl, n) => {
    for (let i = 0; i < n; i++) {
      fl.step(1 / 60, sample, 0, 0);
      const ev = fl.events;
      for (let k = 0; k < ev.length; k++) if (ev[k].kind === 'merge') merges++;
      const bs = fl.bubbles;
      for (let k = 0; k < bs.length; k++) { const s2 = bs[k].sx * bs[k].sx + bs[k].sy * bs[k].sy; if (s2 > stretch2) stretch2 = s2; }
    }
  };
  // Warmed across merges: forty whole fields through the window and past it,
  // so the merge branch, the drainage table's growth and the crowding pushes
  // are all optimized before the window (cold code boxes its doubles; see the
  // first bubbles line).
  for (let k = 0; k < 40; k++) go(make(), BUSY_FROM + BUSY_STEPS + 60);
  return leastOf3(async () => {
    const field = make();
    go(field, BUSY_FROM);
    const n = field.bubbles.length, ids = field.bubbles.map((q) => q.id), x0 = field.bubbles.map((q) => q.x);
    merges = 0; stretch2 = 0;
    const r = await kbPerFrame([0], () => go(field, BUSY_STEPS));
    // Moved: every bubble that is still its own bubble at the end went more
    // than half a cell across (a merged one is kept as the larger id's partner).
    const kept = field.bubbles.filter((q) => ids.includes(q.id));
    const moved = kept.length > 0 && kept.every((q) => Math.abs(q.x - x0[ids.indexOf(q.id)]) > 0.5);
    return { ...r, n, left: field.bubbles.length, merges, stretch: Math.sqrt(stretch2), moved };
  });
}

/*
  The field alone, in a child node with TurboFan's cumulative inlining budget
  set (PLAN 46j-4b). Alone, so nothing eargc ran first has warmed or shaped the
  step's feedback (the trap above read 0.3 B inside eargc and 40 B alone on
  the same code). The child bundles the field itself and measures it with its
  own copy of eargc's `kbPerFrame` and `leastOf3` (the same few lines: a gc,
  the heap before and after one window, collections counted by v8's
  GCProfiler; eargc.mjs says why each is so), with eargc's young generation
  (512 MB, so a window never collects) and prints one line of JSON.
*/
export function busyAlone(budget) {
  const r = spawnSync(process.execPath, ['--expose-gc', '--min-semi-space-size=512', '--max-semi-space-size=512',
    `--max-inlined-bytecode-size-cumulative=${budget}`, fileURLToPath(import.meta.url), '--alone'], { encoding: 'utf8', timeout: 60000 });
  // A child that failed, hung or printed nothing is an error, never a
  // reading: a NaN `per` prints as null, and `null < 20` is true.
  const why = (r.stderr || r.stdout || '').slice(-400) || `exit ${r.status} ${r.signal ?? ''}`.trim();
  if (r.status !== 0) return { error: why };
  try {
    const o = JSON.parse((r.stdout || '').trim().split('\n').pop());
    return Number.isFinite(o.per) ? o : { error: `no reading: ${JSON.stringify(o)}` };
  } catch { return { error: why }; }
}

/**
 * A merge-every-step field for `stepBubbleMerges` (PLAN 46j-4c): 40 pairs
 * (80 bubbles, below ContactDrain's initial 64-pair table so it never grows
 * inside the window) placed tangentially on two rings around the dish centre
 * so each pair rides the same swirl speed and stays in contact until its film
 * drains. In thick oil at gapThickness 0, Stefan-Reynolds drainage scales as
 * `6.45 * r` steps; stepping `tDrain` by half a step puts two merges on every
 * step of the 20-step window (steps 4..24).
 */
export async function mergeHeavyBubbles({ BubbleField, makeRng, N, kbPerFrame, leastOf3 }) {
  const W = 0.002, FALL = 0.005;
  const vx = new Float32Array(N * N), vy = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - N / 2, dy = y - N / 2, w = W * (1 - FALL * Math.sqrt(dx * dx + dy * dy));
    vx[x + y * N] = -w * dy; vy[x + y * N] = w * dx;
  }
  const sample = plateSampler(N, vx, vy);
  const T_FACTOR = (7200 * (860 * 1e-6 / 0.030) * 0.5 * (0.2 / N)) * 60;
  const make = () => {
    const fl = new BubbleField(N, makeRng(4, 'mergeevery'));
    fl.liquid({ thinGap: 1, gapThickness: 0.0, viscosity: 'thick', bubbleMelt: 0 });
    let id = 1;
    for (let k = 0; k < MERGE_PAIRS; k++) {
      const ring = 44 + (k % 2) * 28;
      const theta = ((k >> 1) / (MERGE_PAIRS / 2)) * Math.PI * 2 + (k % 2) * 0.16;
      const r = (4.5 + k * 0.5) / T_FACTOR;
      const half = Math.asin(Math.min(0.4, (r - 0.01) / ring));
      fl.bubbles.push(
        { id: id++, x: N / 2 + Math.cos(theta - half) * ring, y: N / 2 + Math.sin(theta - half) * ring, r, age: 1, inject: 0, sx: 0, sy: 0, film: 0, fing: 0, lobes: 8, fph: 0, ringX: 0, ringY: 0, ringPull: 0, ringDrag: 0, ringVX: 0, ringVY: 0 },
        { id: id++, x: N / 2 + Math.cos(theta + half) * ring, y: N / 2 + Math.sin(theta + half) * ring, r, age: 1, inject: 0, sx: 0, sy: 0, film: 0, fing: 0, lobes: 8, fph: 0, ringX: 0, ringY: 0, ringPull: 0, ringDrag: 0, ringVX: 0, ringVY: 0 },
      );
    }
    return fl;
  };
  let merges = 0, stepsWithMerge = 0;
  const go = (fl, n) => {
    for (let i = 0; i < n; i++) {
      fl.step(1 / 60, sample, 0, 0);
      const ev = fl.events;
      let sm = 0;
      for (let k = 0; k < ev.length; k++) if (ev[k].kind === 'merge') sm++;
      if (sm > 0) stepsWithMerge++;
      merges += sm;
    }
  };
  for (let k = 0; k < 40; k++) go(make(), MERGE_FROM + MERGE_STEPS + 5);
  return leastOf3(async () => {
    const field = make();
    go(field, MERGE_FROM);
    const n = field.bubbles.length;
    merges = 0; stepsWithMerge = 0;
    const r = await kbPerFrame([0], () => go(field, MERGE_STEPS));
    return { ...r, n, left: field.bubbles.length, merges, stepsWithMerge };
  });
}

export function mergeHeavyAlone(budget) {
  const r = spawnSync(process.execPath, ['--expose-gc', '--min-semi-space-size=512', '--max-semi-space-size=512',
    `--max-inlined-bytecode-size-cumulative=${budget}`, fileURLToPath(import.meta.url), '--merge-alone'], { encoding: 'utf8', timeout: 60000 });
  const why = (r.stderr || r.stdout || '').slice(-400) || `exit ${r.status} ${r.signal ?? ''}`.trim();
  if (r.status !== 0) return { error: why };
  try {
    const o = JSON.parse((r.stdout || '').trim().split('\n').pop());
    return Number.isFinite(o.perMerge) ? o : { error: `no reading: ${JSON.stringify(o)}` };
  } catch { return { error: why }; }
}

if ((process.argv[2] === '--alone' || process.argv[2] === '--merge-alone') && process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(tmpdir(), `eargc-busy-${process.pid}.mjs`);
  await build({ stdin: { contents: "export { BubbleField } from './src/lib/bubbles'; export { makeRng } from './src/lib/rng';", resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
  const { BubbleField, makeRng } = await import(pathToFileURL(out).href);
  rmSync(out, { force: true });
  const { GCProfiler } = await import('node:v8');
  const heap = () => process.memoryUsage().heapUsed;
  const tick = () => new Promise((res) => setImmediate(res));
  const kbPerFrame = async (frames, step) => {
    globalThis.gc(); await tick();
    const prof = new GCProfiler(); prof.start();
    const before = heap();
    for (let i = 0; i < frames.length; i++) step(frames[i], i);
    const grew = heap() - before;
    return { kb: grew / frames.length / 1024, during: prof.stop().statistics.length };
  };
  const leastOf3 = async (once) => { let best = null; for (let k = 0; k < 3; k++) { const r = await once(); if (!best || r.kb < best.kb) best = r; } return best; };
  if (process.argv[2] === '--merge-alone') {
    const m = await mergeHeavyBubbles({ BubbleField, makeRng, N: 192, kbPerFrame, leastOf3 });
    console.log(JSON.stringify({ perMerge: (m.kb * 1024) / Math.max(1, m.merges), n: m.n, left: m.left, merges: m.merges, stepsWithMerge: m.stepsWithMerge, during: m.during }));
  } else {
    const b = await busyBubbles({ BubbleField, makeRng, N: 192, kbPerFrame, leastOf3 });
    console.log(JSON.stringify({ per: (b.kb * 1024) / BUSY_STEPS / Math.max(1, b.n), n: b.n, left: b.left, merges: b.merges, stretch: b.stretch, moved: b.moved, during: b.during }));
  }
}
