/**
 * Whether the ear's onset detectors decide as they did, and stop making
 * garbage every frame (PLAN.md 14ab-7), with the other per-frame callers 46j
 * cleared (the bubbles, the bass press, the bar grid, the beat clock and the
 * plate's uniforms) and
 * the music's step, every solver step (PLAN 50c-7c-4 and 50c-7c-5).
 *
 *   npm run eargc
 *
 * `src/lib/audioFeatures.ts` keeps, for each of its seventeen sources, the last
 * second of spectral flux and asks on every frame for the median of it and the
 * median of how far it strays from that (the median absolute deviation); a hit
 * has to rise above median + 3 MADs. It did so by copying the history,
 * sorting it, mapping it to deviations and sorting those, and by `shift()`ing
 * its arrays as the second moved on: four arrays a source a frame, 68 a frame
 * for the ear, at every refresh the page draws. It became two rings and a
 * partial sort (`select`) that found the one element a sort would have put at
 * the middle, and then (PLAN 54i-3c, when the ear's hop made a second 190
 * frames) a ring and the same second kept in order (`slidingMedian.ts`), from
 * which the median is a read and the MAD a binary search over two sorted runs.
 * The bars below did not move: the definition is still `Sorted`.
 *
 * The feature has two halves, and neither names the new code:
 *
 *   1. It decides what the definition says. `Sorted` below is the old
 *      detector, verbatim, the definition written the obvious way; the new
 *      one is held to it over streams of flux with hits in them, at 60, 144
 *      and 400 refreshes a second (the rings double when a faster display
 *      fills them), a stall of two seconds, a reset, and a silent source
 *      (every flux the same, the case a naive partition handles worst). The
 *      control is the same reference taking the lower of the two middle
 *      elements of an even history instead: it must disagree somewhere, or
 *      the streams are too quiet to tell a median from its neighbour.
 *   2. It makes no garbage a frame. Seventeen detectors' calls are measured in
 *      bytes of heap, new against the old (the control: it must make more than
 *      the bar the new one is held under), and a whole `AudioFeatures.update`
 *      is measured, for what the reading itself costs, over a seeded second
 *      of kicks.
 *
 * Run with `--expose-gc` and a young generation large enough to hold a window
 * (`npm run eargc` does); a collection inside a window fails its line.
 */
import { AudioFeatures, AnalyserEmulator, OnsetDetector } from '../src/lib/audioFeatures.ts';
import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BassPress, squishDisc } from '../src/lib/squish.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import * as chroma from '../src/lib/chroma.ts';
import { chromaAgainstSort } from './eargcchroma.mjs';
import { busyBubbles, busyAlone, mergeHeavyAlone, plateSampler, BUSY_BUBBLES, BUSY_STEPS, MERGE_PAIRS, MERGE_STEPS } from './eargcbubbles.mjs';
import { SPOILT, rockedDish } from './eargcDish.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// The constants are audioFeatures.ts's own (ODF_WINDOW_S, ODF_K, REFRACTORY_S).
const WINDOW_S = 1, K = 3, REFRACTORY_S = 0.07;

/** The old detector, as it was, for `lower` the control that takes the other middle. */
class Sorted {
  constructor(lower = false) { this.lower = lower; this.reset(); }
  reset() { this.history = []; this.historyAt = []; this.lastHit = -Infinity; this.armed = true; }
  candidate(time, odf, first, minimum) {
    const n = this.history.length;
    const mid = this.lower ? (n - 1) >> 1 : n >> 1;
    let threshold = minimum;
    if (n > 0) {
      const sorted = this.history.slice().sort((a, b) => a - b);
      const median = sorted[mid];
      const dev = sorted.map(v => Math.abs(v - median)).sort((a, b) => a - b);
      threshold += median + K * dev[mid];
    }
    this.thr = threshold;
    this.history.push(odf); this.historyAt.push(time);
    while (time - this.historyAt[0] > WINDOW_S) { this.history.shift(); this.historyAt.shift(); }
    if (odf <= threshold) this.armed = true;
    const hit = !first && this.armed && odf > threshold && time - this.lastHit >= REFRACTORY_S;
    // The real detector's `fire` is what moves lastHit and disarms; the stream below calls it on a candidate.
    return hit;
  }
  fire(time) { this.armed = false; this.lastHit = time; }
}

/** A stream of flux: a noisy floor, hits every ~0.27 s of a few times the floor, a silent stretch. */
function stream(hz, seconds, seed, { flat = false, stallAt = -1, rates = null } = {}) {
  const r = rng(seed), out = [];
  let t = 0;
  // `rates`: [[fromSecond, hz], ...], the display changing under the ear (a window dragged to another screen).
  const rateAt = (time) => rates ? rates.reduce((h, [from, f]) => (time >= from ? f : h), rates[0][1]) : hz;
  for (let i = 0; t < seconds; i++) {
    t += 1 / rateAt(t);
    if (i === stallAt) t += 2;
    let odf = flat ? 1.5 : 0.4 + r() * 1.2;
    if (!flat && Math.floor(t / 0.27) !== Math.floor((t - 1 / rateAt(t)) / 0.27)) odf += 4 + r() * 6;
    out.push({ t, odf });
  }
  return out;
}

/** Runs a detector pair over a stream; true hits are fired on both so their refractory state agrees. */
function disagreements(make, ref, frames, { resetAt = -1 } = {}) {
  const d = make(), s = ref;
  let diff = 0, hits = 0;
  frames.forEach(({ t, odf }, i) => {
    if (i === resetAt) { d.reset(); s.reset(); }
    const minimum = 0.3, first = i === 0 || i === resetAt;
    const a = d.candidate(t, odf, first, minimum), b = s.candidate(t, odf, first, minimum);
    // The threshold itself, to the bit, every frame: a hit sits several times over it, so the booleans alone
    // let a median off by one place, a different K or a window of 0.9 s through.
    if (a !== b || d.threshold !== s.thr) diff++;
    if (b) { hits++; d.fire(t, odf); s.fire(t); }
  });
  return { diff, hits };
}

for (const hz of [60, 144, 400]) {
  const f = stream(hz, 12, hz);
  const r = disagreements(() => new OnsetDetector(), new Sorted(), f);
  check(`the ring and its kept order decide as the sort did, ${hz} refreshes a second`, r.diff === 0 && r.hits > 20, `${r.diff} disagreements over ${f.length} frames, ${r.hits} hits`);
}
{
  // 60 -> 144 -> 400 -> 60: the rings fill while the head is somewhere in the middle, then double.
  const f = stream(60, 14, 21, { rates: [[0, 60], [3, 144], [6, 400], [8, 60], [11, 400]] });
  const r = disagreements(() => new OnsetDetector(), new Sorted(), f);
  check('…while the display changes under it (60, 144, 400, 60, 400 Hz): the rings grow with the head mid-ring', r.diff === 0 && r.hits > 20, `${r.diff} disagreements over ${f.length} frames, ${r.hits} hits`);
}
{
  const f = stream(60, 12, 7, { stallAt: 300 });
  const r = disagreements(() => new OnsetDetector(), new Sorted(), f, { resetAt: 500 });
  check('…across a two-second stall and a reset', r.diff === 0, `${r.diff} disagreements, ${r.hits} hits`);
}
{
  const f = stream(60, 6, 3, { flat: true });
  const r = disagreements(() => new OnsetDetector(), new Sorted(), f);
  check('…on a source whose flux never changes', r.diff === 0, `${r.diff} disagreements over ${f.length} frames`);
}
{
  const f = stream(60, 12, 60);
  const r = disagreements(() => new OnsetDetector(), new Sorted(true), f);
  check('control: the lower middle element of an even history is told apart from the middle one', r.diff > 0, `${r.diff} disagreements`);
}

// ── Garbage ─────────────────────────────────────────────────────────────
/*
  Bytes of heap grown over a window, which is garbage made only if no
  collection fell inside it. A first version used --min-semi-space-size alone,
  which Node 22 clamps to its 16 MB default maximum: eight scavenges fell in
  the old way's window, and every line read the total modulo 16 MB (the old
  way 16 KB a frame, not 230). So the young generation is made large enough
  to hold a whole window (`npm run eargc` sets both ends), and a collection
  seen by a `gc` observer inside a window is a FAIL of that line, not a
  quieter number.
*/
const gc = globalThis.gc;
const heap = () => process.memoryUsage().heapUsed;
/*
  Collections are counted by v8's GCProfiler, started and stopped round the
  window itself. They were counted by a PerformanceObserver on 'gc' read one
  setImmediate later, and that observer delivers its entries later still: with
  a 1 MB young generation it saw 0 of the 12 to 18 scavenges in each window
  (the check-skeptic's control, 2026-11-29), so a window a collection had
  emptied read as a small number and passed. The profiler's statistics are
  filled synchronously by stop().
*/
const { GCProfiler } = await import('node:v8');
const tick = () => new Promise((r) => setImmediate(r));
async function kbPerFrame(frames, step) {
  gc(); await tick();
  const prof = new GCProfiler();
  prof.start();
  const before = heap();
  for (let i = 0; i < frames.length; i++) step(frames[i], i);
  const grew = heap() - before;
  const during = prof.stop().statistics.length;
  return { kb: grew / frames.length / 1024, during };
}
/*
  A busy machine (load 8 on four cores) sometimes reaches a line before V8 has
  finished optimizing the code it measures, and a cold window reads boxed
  doubles as garbage: over eleven runs the bar grid once read 174 KB a frame
  and the idle clock 75 B a tick on code that reads 289 B and 11 B warm, with
  no collection in the window. Each 46j line is measured over three windows,
  each from fresh state, and holds the least of them (the code's own cost; late
  optimization only ever adds), along with that window's collections and work.
*/
async function leastOf3(once) {
  let best = null;
  for (let k = 0; k < 3; k++) { const r = await once(); if (!best || r.kb < best.kb) best = r; }
  return best;
}
if (!gc) {
  check('run with node --expose-gc (npm run eargc does): the garbage lines cannot be measured without it', false);
} else {
  const f = stream(60, 20, 11);
  const make = (C) => Array.from({ length: 17 }, () => new C());
  const warm = (ds) => { for (let i = 0; i < 600; i++) for (const d of ds) d.candidate(f[i].t, f[i].odf, false, 0.3); };
  const fresh = make(OnsetDetector), old = make(Sorted);
  warm(fresh); warm(old);
  const rest = f.slice(600);
  const n = await kbPerFrame(rest, ({ t, odf }) => { for (const d of fresh) d.candidate(t, odf, false, 0.3); });
  const o = await kbPerFrame(rest, ({ t, odf }) => { for (const d of old) d.candidate(t, odf, false, 0.3); });
  check('seventeen detectors make next to no garbage in a frame (a boxed number or two a call, not four arrays)', n.during === 0 && n.kb < 2,
    `${n.kb.toFixed(2)} KB a frame, ${n.during} collections in the window; the old way ${o.kb.toFixed(1)} KB`);
  check('control: the old way is measured making garbage, with no collection in its window', o.during === 0 && o.kb > 50, `${o.kb.toFixed(1)} KB a frame, ${o.during} collections`);

  // A whole update: the reading is returned to its callers and is the garbage that is left.
  const sr = 48000, fps = 60, secs = 12, r = rng(5);
  const pcm = new Float32Array(sr * secs);
  for (let i = 0; i < pcm.length; i++) {
    const ph = (i / sr) % 0.5;
    pcm[i] = 0.02 * (r() - 0.5) + 0.6 * Math.sin(2 * Math.PI * 55 * ph) * Math.exp(-ph * 25);
  }
  const em = new AnalyserEmulator(sr), frames = [];
  for (let i = 0; i < secs * fps; i++) {
    const { bins, timeDomainData } = em.frame(pcm, Math.round(i * sr / fps), 1 / fps);
    frames.push({ bins: Float32Array.from(bins), timeDomainData: Uint8Array.from(timeDomainData), i });
  }
  const features = new AudioFeatures();
  const upd = (fr) => features.update({ bins: fr.bins, timeDomainData: fr.timeDomainData, scale: 'db', sampleRate: sr, fftSize: em.fftSize }, fr.i / fps);
  frames.slice(0, 300).forEach(upd);
  const u = await kbPerFrame(frames.slice(300), upd);
  check('a whole reading costs only its own object', u.during === 0 && u.kb < 8, `${u.kb.toFixed(2)} KB an update, ${u.during} collections in the window`);

  /*
    PLAN 54i-3f: the reading's chroma keeps each bin's quarter-second column
    sorted between pushes instead of sorting it afresh (11.6% of the ear's
    CPU in `npm run onsettime`'s profile to 2.5%). A median does not depend on
    the order its values came in, so every profile must be the old sort's bit
    for bit, on every way a window can move (`scripts/eargcchroma.mjs`). The
    same outputs would also come from an ear that sorted afresh on every push,
    so each stream counts its full sorts: none on a steady clock, some where a
    NaN or a clock stepping back owes one. The control, a lower-middle median,
    must disagree.
  */
  const cr = chromaAgainstSort(chroma);
  const crDiff = cr.rows.reduce((t, r) => t + r.diff, 0), crFrames = cr.rows.reduce((t, r) => t + r.frames, 0);
  const steady = ['worklet hop', '30 fps', 'jitter', 'ties', 'gap'], owed = ['clock back', 'NaN bins', 'NaN time'];
  const crRow = (name) => cr.rows.find((r) => r.name === name);
  check('54i-3f: the ear\'s chroma, kept in sorted columns, is the old sort\'s on every stream, all twelve outputs bit for bit, each stream sounding; the columns, not a full sort, serve a steady clock; a lower-middle median is told apart',
    crDiff === 0 && cr.rows.every((r) => r.frames > 100 && r.sounding > r.frames / 2) && cr.control > 100
      && steady.every((n) => crRow(n).rebuilds === 0) && owed.every((n) => crRow(n).rebuilds > 0),
    `${crDiff} of ${crFrames} pushes differ over ${cr.rows.map((r) => `${r.name} ${r.diff}/${r.frames} (${r.rebuilds} sorted afresh)`).join(', ')}; the control ${cr.control}`);

  /*
    PLAN 46j: three more of the show's per-frame callers stopped making garbage
    (#1045): the bubbles' step, the bass's press on the glass, and the bar and
    beat clocks the ear feeds. Each is measured the same way as the ear above,
    in bytes of heap a call over a window with no collection in it, and each has
    a control that the call did its work in that window (bubbles moved, cells
    were pressed, a tempo was found, kicks fired): a call that returned early
    would make no garbage too, and would pass a garbage bar while measuring
    nothing. Each bar sits between what this harness measures, warm, on 46j's
    code and on main's just before it (2026-11-29: 1382 against 1955 B a bubble
    a step, 32 against 224 B a press, 280 B against 23 KB a bar-grid frame, 11
    against 51 B an idle clock tick and 21 against 61 on the beats), so the old code, put back, fails all
    four. #1045's own figures (2388, 32, 621, 12 B) were read another way and
    are not these.
  */
  {
    // bubbles.ts declares parameter properties, which node's type stripping
    // refuses, so it is bundled first (as lift.mjs does squish.ts).
    // Bundled to the system's temp folder under this run's pid: node_modules
    // may be shared between checkouts, and two runs at once would import each
    // other's bubbles.
    const out = join(tmpdir(), `eargc-bubbles-${process.pid}.mjs`);
    // The busy line below seeds its field with `makeRng`, so the bundle exports
    // that beside the field (one bundle, one copy of the rng module).
    await build({ stdin: { contents: "export { BubbleField } from './src/lib/bubbles'; export { makeRng } from './src/lib/rng';", resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
    const { BubbleField, makeRng } = await import(pathToFileURL(out).href);
    rmSync(out, { force: true });
    const N = 192;
    // The plate's own sampler, as speciesPoll's samplePlateVelocity: the field
    // read into the caller's pair (main's step took a returned pair, so that
    // too), a slow swirl about the middle that keeps the bubbles on the plate.
    const vx = new Float32Array(N * N), vy = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { vx[x + y * N] = -(y - N / 2) * 0.002; vy[x + y * N] = (x - N / 2) * 0.002; }
    const sample = plateSampler(N, vx, vy);
    /*
      Garbage is measured on optimized code: in V8's interpreter every
      intermediate double is a boxed number on the heap, so a cold function
      "makes" kilobytes the running show never does (cold, this line read
      10 KB a step on either side of 46j). The ear's lines above warm their
      detectors for ten seconds for that reason; here the class is warmed on
      forty fields of its own, and a fresh field of twelve bubbles, far enough
      apart that none merges, is measured over a hundred steps.

      Measured 2026-11-29 warm: 46j's step 16.6 KB a step for twelve bubbles
      (1.38 KB a bubble), main's before it 23.9 KB (2.0 KB). Most of what was
      left was the rest of the step, and on 2026-12-17 a sampling heap profile
      placed it: ten `Math.hypot` calls a bubble, which V8 runs as a builtin
      that gathers its arguments into a heap array every call (80 B a call,
      optimized or not; `src/lib/hypot.ts`), and the strain's four taps, whose
      four call sites spent V8's inlining budget so three of them boxed every
      double they passed. With both gone this line reads 54 B a bubble a step,
      against 1622 just before (main 080c2fc) and 2.0 KB before 46j.

      46j-4 (#1713) then moved the drainage table and the sampled pair off the
      heap, and this line fell again: 3 B a bubble a step, against
      54 to 202 on the code just before it (6f07a97^, two runs). The bar was 400 B until
      2026-12-18 and is now 25 B, which sits between the two: the needs note
      asked for 50, but the code before #1713 reads 50 to 54 B here, so a bar
      of 50 would pass it on a good run. Most of #1713's gain is in parts this
      field never reaches (nothing touches), and the busy line after this one
      holds those.
    */
    const seed = (fl) => { for (let i = 0; i < 12; i++) fl.spawn(50 + (i % 4) * 30, 50 + Math.floor(i / 4) * 40, 4, 1, 0); };
    const go = (fl, n) => { for (let i = 0; i < n; i++) fl.step(1 / 60, sample, 0, 0); };
    for (let k = 0; k < 40; k++) { const w = new BubbleField(N); seed(w); go(w, 120); }
    let n0 = 0, moved = false, left = 0;
    const s = await leastOf3(async () => {
      const field = new BubbleField(N);
      seed(field); go(field, 5);
      const n = field.bubbles.length, x0 = field.bubbles.map((q) => q.x);
      const r = await kbPerFrame([0], () => go(field, 100));
      return { ...r, n, left: field.bubbles.length, moved: field.bubbles.length === n && field.bubbles.some((q, i) => Math.abs(q.x - x0[i]) > 0.5) };
    });
    ({ n: n0, moved, left } = s);
    const perBubble = (s.kb * 1024) / 100 / Math.max(1, n0);
    check('46j: the bubbles\' step makes under 25 B a bubble a step (about 50 before #1713, 1.6 KB with Math.hypot, 2.0 KB before 46j), and every bubble was there and moved', s.during === 0 && perBubble < 25 && moved,
      `${perBubble.toFixed(0)} B a bubble a step over ${n0} bubbles (${(s.kb * 1024 / 100 / 1024).toFixed(1)} KB a step), ${s.during} collections; ${left} left, moved ${moved}`);

    /*
      PLAN 46j-4: the same step on a busy field, twenty bubbles in clusters
      that touch, drain their films and merge in a sheared swirl
      (`scripts/eargcbubbles.mjs` says why, and how the field is made). This is
      where #1713's drainage table and sampled pair live, which the line above
      never reaches. Measured 2026-12-18: 0.3 B a bubble a step on
      #1713's code, 41.7 B on the code just before it (6f07a97^), with the
      same merges on both. The bar is 20 B. Its controls are what make it a
      busy field: twenty bubbles at the window's start, at least two merges in
      the window (four on this seed), every bubble still its own moved, and
      the flow stretched them (a field that never touched, or a step that
      returned early, makes no garbage too and would pass the bar alone).
    */
    const b = await busyBubbles({ BubbleField, makeRng, N, kbPerFrame, leastOf3 });
    const busyPer = (b.kb * 1024) / BUSY_STEPS / Math.max(1, b.n);
    check(`46j-4: a busy field of ${BUSY_BUBBLES} bubbles, touching, draining and merging in a sheared swirl, makes under 20 B a bubble a step (about 42 before #1713), with merges in the window, every bubble moved and stretched`,
      b.during === 0 && busyPer < 20 && b.n === BUSY_BUBBLES && b.merges >= 2 && b.moved && b.stretch > 0.005,
      `${busyPer.toFixed(1)} B a bubble a step over ${b.n} bubbles, ${b.during} collections; ${b.merges} merges, ${b.left} left, moved ${b.moved}, largest stretch ${b.stretch.toFixed(3)}`);

    /*
      PLAN 46j-4b: the busy field alone, with TurboFan's inlining budget cut
      from 920 to 800 bytes, so the step inlines its helpers with room to
      spare (`scripts/eargcbubbles.mjs` says why). Measured 2026-12-19: 27.2 or 105.6 B
      a bubble a step before 46j-4b (which helper is left out varies from run
      to run), 1.0 after, in every run. The control at 300 must still
      read garbage (167 B): it shows the flag reaches the step.
    */
    const t = busyAlone(800), c = busyAlone(300);
    check('46j-4b: the busy field alone, with V8\'s inlining budget cut to 800 bytes, makes under 20 B a bubble a step (27 to 106 before 46j-4b), with its merges; at 300 it still makes garbage',
      t.error === undefined && t.during === 0 && t.per < 20 && t.n === BUSY_BUBBLES && t.merges >= 2 && t.moved
        && c.error === undefined && c.per > 20 && c.n === BUSY_BUBBLES && c.merges >= 2,
      t.error ?? c.error ?? `${t.per.toFixed(1)} B a bubble a step at 800 (${t.merges} merges, ${t.during} collections), ${c.per.toFixed(1)} B at 300`);

    /*
      PLAN 46j-4c: a merge-every-step field alone (40 pairs = 80 bubbles, two
      merges on every step of a 20-step window), with TurboFan's inlining
      budget cut from 920 to 800 bytes (`scripts/eargcbubbles.mjs` says how
      it is laid). Before 46j-4c, `stepBubbleMerges` asked for 1,209 bytes of
      callees (929 even without `commit`), so `commit` stayed out-of-line at
      920 and the second `sampleRingLiquid` dropped out at 800, boxing its
      three floats on every touching pair. After 46j-4c its callees fit in 764
      bytes (499 when no species snapshot is set), so the cut budget no longer
      drops anything that allocates.

      Why the line compares the cut budget with a generous one rather than
      with a fixed number of bytes. The field still allocates a few hundred
      bytes a merge at any budget (the merge event and `splice`'s array,
      46j-4d), and that floor moves with the machine: on the owner's Mac the
      reading was 776 B a merge at 800 before 46j-4c, but a cloud Linux
      runner read 473, under the 600 bar the first version of this line used,
      so a fixed bar passed on the code it was written to catch. The floor is
      what the field makes when nothing is left out-of-line, so the line reads
      it at a budget of 3000 bytes, where every callee fits (361 B a merge in
      the cloud before and after 46j-4c, five runs each), and asks the cut
      budget for no more than 10% over it: before 46j-4c 800 read 1.31x the
      floor in the cloud (473 every run), after it 1.00x. V8's own 920 is not
      the reference because before 46j-4c it was itself on the edge, reading
      361 on most runs and 521 on some, depending on when the concurrent
      compiler finished. The control at 300 must read over 1.5x the floor
      (4.1x in the cloud), proving the flag reaches `stepBubbleMerges`.
    */
    const m = mergeHeavyAlone(800), m0 = mergeHeavyAlone(3000), mc = mergeHeavyAlone(300);
    const fair = (r) => r.error === undefined && r.n === MERGE_PAIRS * 2 && r.stepsWithMerge === MERGE_STEPS && r.merges === MERGE_PAIRS;
    check(`46j-4c: the merge-every-step field alone (${MERGE_PAIRS} pairs merging on every step of ${MERGE_STEPS}), with V8's inlining budget cut to 800 bytes, makes within 10% of its bytes a merge with every callee inlined (budget 3000; 1.31x before 46j-4c); at 300 it makes over 1.5x`,
      fair(m) && fair(m0) && fair(mc) && m.during === 0 && m.left === MERGE_PAIRS && m0.perMerge > 0
        && m.perMerge <= 1.1 * m0.perMerge && mc.perMerge > 1.5 * m0.perMerge,
      m.error ?? m0.error ?? mc.error ?? `${m.perMerge.toFixed(1)} B a merge at 800 against ${m0.perMerge.toFixed(1)} at 3000 (${(m.perMerge / m0.perMerge).toFixed(2)}x; ${m.merges} merges on ${m.stepsWithMerge}/${MERGE_STEPS} steps, ${m.during} collections), ${mc.perMerge.toFixed(1)} B at 300 (${(mc.perMerge / m0.perMerge).toFixed(2)}x)`);
  }
  {
    /*
      The plate's uniforms, every frame (PLAN 46j's fourth call site, 53-13;
      the line 53-13-2c owed). `fillPlateUniforms` writes some six hundred
      floats a frame through `UniformPack.set`, and before 53-13 it did so
      through rest arrays, `Array.from` and fresh scratch objects: 38 to 41 KB
      a call, read here on main's code just before (940e1a0~1). Measured
      2026-12-17 on main 080c2fc, warm: 2.0 KB a call (1.7 KB on 53-13-2's
      own tree, 9054cc5; the lens models since added the rest). What is left
      is the function's own boxed doubles (767 B of it in its body, 280 in
      `set`, 146 in `clamp01`, 120 in the lens's uniforms, by a sampling
      profile), cut by 46j-3 (#1821) to about half a kilobyte. The bar
      was 3 KB; since 46j-6 (2026-12-20) the bars are 512 B at rest and 1 KB
      on the fuller view below. Each view is warmed thirty passes of 600
      frames before its windows: on five, the reading was V8 still
      optimizing, not the fill (493 to 1,043 B at rest over five runs here,
      and on 46j-3's parent the fuller view read 1,359 one run and 2,770 the
      next). Warmed thirty, read here 2026-12-20 on this tree over three
      runs: 15 to 127 B a frame at rest and 343 to 375 on the fuller view,
      against 984 and 1,407 to 1,471 with this script on 46j-3's parent,
      447543e~1, every run. So each bar holds 46j-3's cut with room for a
      busier CI runner (four times the worst rest reading, near three times
      the fuller view's), and the next lens or grade that adds half a
      kilobyte a frame trips it.

      Bundled like the bubbles (`UniformPack`'s constructor declares a
      parameter property, which type stripping refuses), and the
      WebGPU flag objects some modules read as they load are stood in for
      while it loads and taken away after, so no line below sees a GPU that
      is not there. Two views. The plate at rest: its own shape at the
      defaults with a magnet moving on it, so the magnets' and lamps' paths
      run. The fuller view (46j-6) turns on what rest leaves off: the ear,
      the macro and its close-up window, bubbles, a second layer, the camera
      and the post chain (2.55 KB a frame on 2026-12-17, before 46j-3). The
      control: the frame's time reached
      the buffer, and every field the layout has was written in the window but
      exactly `screenTop` and `screenGamut`, which the draw writes itself
      (src/engine/frame/draw.ts), not this function. Named, not counted, so a
      fill that stopped part way (it makes no garbage) cannot pass by
      dropping two others while those two start. A return before the grain
      read 150 of 159 here and failed; one before the time, 0 of 159.
    */
    const root = fileURLToPath(new URL('..', import.meta.url));
    const out = join(tmpdir(), `eargc-plateuniforms-${process.pid}.mjs`);
    await build({
      stdin: { contents: "export { fillPlateUniforms } from './src/gpu/plateUniforms.ts'; export { UniformPack } from './src/gpu/uniforms.ts'; export { PLATE_LAYOUT } from './src/gpu/wgsl/plateFields.ts'; export { DEFAULT_SETTINGS } from './src/types.ts';", resolveDir: root, loader: 'ts' },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    });
    const flags = ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode'].filter((n) => !(n in globalThis));
    for (const n of flags) globalThis[n] = new Proxy({}, { get: () => 0 });
    const { fillPlateUniforms, UniformPack, PLATE_LAYOUT, DEFAULT_SETTINGS } = await import(pathToFileURL(out).href);
    for (const n of flags) delete globalThis[n];
    const timeAt = PLATE_LAYOUT.byName.get('time').offset / 4;
    const fields = PLATE_LAYOUT.byName.size;
    const ticks = Array.from({ length: 600 }, (_, i) => i);
    // One view, measured: `passes` warm passes, then the least of three windows
    // of 600 frames, each from a cleared `seen` and a time the frame must
    // overwrite. `move` is what changes between frames on that view.
    const measure = async (ctx, move, passes) => {
      const pack = new UniformPack(PLATE_LAYOUT), f32 = new Float32Array(pack.bytes);
      const frame = (i) => { move(i); fillPlateUniforms(pack, ctx); };
      for (let k = 0; k < passes; k++) ticks.forEach(frame);
      const u = await leastOf3(async () => {
        pack.clearSeen(); f32[timeAt] = -1;
        const r = await kbPerFrame(ticks, frame);
        return { ...r, time: f32[timeAt], unset: pack.unset().sort().join(',') };
      });
      const missed = u.unset ? u.unset.split(',').length : 0;
      return { ...u, timed: u.time === Math.fround(599 / 60), missed };
    };
    const baseView = (magnets) => ({
      settings: { ...DEFAULT_SETTINGS }, time: 0, shot: { cx: 0.5, cy: 0.5, zoom: 1 }, macroAmount: 0, isDarkBlend: false, flowRate: 1, cellClock: 0,
      rotations: [0, 0], harmony: [0, 1, 2, 3], lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 }, magnets, gelAngle: 0, kaleidoPhase: 0,
      layer1: { zoom: 1, dx: 0, dy: 0 }, bubbles: { count: 0, strength: 0 }, bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
      dimmerGain: 1, filmLevel: 0.05, filmGain: 3, mark: null, film: { kind: 'none', video: null },
    });

    // The plate at rest: the defaults with a magnet moving on it.
    const restMagnets = [{ x: 0.4, y: 0.5, height: 0.3, strength: 1, radius: 0.1 }];
    const rest = baseView(restMagnets);
    const u = await measure({ view: rest, fluids: [{ gpu: { N: 192, grainMix: 0 } }], width: 1024, height: 1024, derived: true, grid: 192, cameraOn: false },
      (i) => { rest.time = i / 60; rest.cellClock = i * 0.3; restMagnets[0].x = 0.4 + 0.1 * Math.sin(i / 30); }, 30);

    // The fuller view (46j-6): the paths the plate at rest leaves off. The
    // ear's readings move every frame, the macro is at 0.6 on a shot zoomed
    // to 4 so the close-up window is found and handed to the front layer
    // (whose stand-in keeps it, as the solver's `setCloseupWindow` does, and
    // the plate reads it back), twelve bubbles with packed values that move,
    // a back layer the window is cleared on, and the camera and post chain
    // on, so the camera lens's uniforms and the finish's camera branch run.
    const fullMagnets = [{ x: 0.4, y: 0.5, height: 0.3, strength: 1, radius: 0.1 }, { x: 0.6, y: 0.45, height: 0.25, strength: -0.8, radius: 0.12 }];
    const full = baseView(fullMagnets);
    full.settings = { ...DEFAULT_SETTINGS, macroFine: 1 };
    full.shot = { cx: 0.45, cy: 0.55, zoom: 4 };
    full.macroAmount = 0.6;
    full.audio = { pitchClass: 0, brightness: 0.5, beatPhase: 0, beatSway: 0 };
    full.bubbles = { count: 12, strength: 1 };
    for (let b = 0; b < 12; b++) { full.bubblePack.packed.set([0.3 + 0.03 * b, 0.5, 0.02, 1], 4 * b); full.bubblePack.shape.set([1, 0, 0, 1], 4 * b); }
    const layer = () => ({ N: 192, grainMix: 0.3, fineWindow: { x0: 0, y0: 0, x1: 1, y1: 1 }, fineStrength: 0, windows: 0, setCloseupWindow(w, amount) { this.fineWindow = w; this.fineStrength = amount; if (w) this.windows++; } });
    const fullFront = layer(), fullBack = layer();
    const v = await measure({ view: full, fluids: [{ gpu: fullFront }, { gpu: fullBack }], width: 1024, height: 1024, derived: true, grid: 192, cameraOn: true, cameraLens: 'standard', postChain: true },
      (i) => {
        full.time = i / 60; full.cellClock = i * 0.3; fullMagnets[0].x = 0.4 + 0.1 * Math.sin(i / 30); fullMagnets[1].y = 0.45 + 0.08 * Math.cos(i / 40);
        full.audio.pitchClass = i % 12; full.audio.brightness = 0.5 + 0.4 * Math.sin(i / 7); full.audio.beatPhase = (i % 30) / 30; full.audio.beatSway = Math.sin(i / 11);
        full.bubblePack.packed[0] = 0.3 + 0.05 * Math.sin(i / 20);
      }, 30);
    rmSync(out, { force: true });
    check('46j: the plate\'s uniforms at rest make under 512 B a frame (984 B before 46j-3, 38 KB before 53-13), and every field but the draw\'s two was written with the frame\'s time', u.during === 0 && u.kb * 1024 < 512 && u.timed && u.unset === 'screenGamut,screenTop' && fields > 100,
      `${(u.kb * 1024).toFixed(0)} B a frame, ${u.during} collections; ${fields - u.missed} of ${fields} fields written (not: ${u.unset || 'none'}), time ${u.time.toFixed(3)}`);
    /*
      The fuller view's control, beside the field count: the close-up window
      was found and reached the front layer on every measured frame, and the
      back layer's was cleared (it starts holding a window, so the fill must
      clear it, not merely leave it alone), so a view that lost its window (a zoom of 1,
      Fine Detail at 0) cannot pass by taking the cheaper path.
    */
    const windowed = fullFront.windows >= 30 * 600 + 3 * 600 && fullFront.fineWindow !== null && fullBack.fineWindow === null && fullBack.windows === 0;
    check('46j-6: the plate\'s uniforms with the ear, macro 0.6 at zoom 4 with its close-up window, twelve bubbles, two layers, the camera and the post chain make under 1 KB a frame (1.4 KB before 46j-3), every field but the draw\'s two written',
      v.during === 0 && v.kb * 1024 < 1024 && v.timed && v.unset === 'screenGamut,screenTop' && windowed,
      `${(v.kb * 1024).toFixed(0)} B a frame, ${v.during} collections; ${fields - v.missed} of ${fields} fields written (not: ${v.unset || 'none'}), time ${v.time.toFixed(3)}; the window reached the front layer ${fullFront.windows} times, the back's ${fullBack.windows}`);
  }
  {
    const S = 192, gaps = new Float32Array(S * S);
    // The bass's press and the fingered disc each count their own cells, so a
    // follow() that did nothing cannot pass on the disc's cells alone. One
    // callback with a switch, as the app hands one: two closures at the one
    // call site in squishDisc make it polymorphic, V8 stops inlining the
    // callback, and every double passed to it is boxed (21 KB a frame, read
    // once that way).
    let byFollow = 0, byDisc = 0, intoDisc = false;
    const cell = (idx, gap) => { gaps[idx] += gap; if (intoDisc) byDisc++; else byFollow++; };
    const press = new BassPress();
    const depths = Array.from({ length: 600 }, (_, i) => 0.3 + 0.25 * Math.sin(i / 7));
    const frame = (d) => { intoDisc = false; press.follow(S, 96, 96, 18, d, false, cell); intoDisc = true; squishDisc(S, 60, 70, 10, d, 0.5, 'press', 0, cell); };
    for (let k = 0; k < 10; k++) depths.forEach(frame);
    const p = await leastOf3(async () => {
      byFollow = 0; byDisc = 0;
      const r = await kbPerFrame(depths.slice(60), frame);
      return { ...r, byFollow, byDisc };
    });
    check('46j: the bass\'s press and a fingered disc make under 100 B a frame (232 B before 46j), and each pressed its cells', p.during === 0 && p.kb * 1024 < 100 && p.byFollow > 1000 && p.byDisc > 1000,
      `${(p.kb * 1024).toFixed(0)} B a frame, ${p.during} collections, ${p.byFollow} cells by the bass's press and ${p.byDisc} by the disc`);
  }
  {
    const fx = new AudioFeatures(), readings = frames.map((fr) => fx.update({ bins: fr.bins, timeDomainData: fr.timeDomainData, scale: 'db', sampleRate: sr, fftSize: em.fftSize }, fr.i / fps));
    /*
      Forty passes, not six (2026-12-17): after six the grid's `scoreBeats`
      and `estimate` were still in V8's baseline tier, which boxes every
      double it computes, and read 1.1 KB a frame; after forty they are
      optimized and read 114 B, which is what a show minutes in runs. The
      drop comes between ten passes (949 B) and fifteen (107 B), and a pass
      is twelve seconds of show, so the app pays the kilobyte for its first
      two or three minutes after a load; forty is well past the drop. The
      extra passes cost this harness about a tenth of a second. The bar
      follows: 400 B, against the 1.1 KB a half-warm grid makes and 23 KB
      before 46j.
    */
    for (let k = 0; k < 40; k++) { const w = new BarGrid(); readings.forEach((r) => w.update(r, r.time)); }
    const g = await leastOf3(async () => {
      const grid = new BarGrid();
      readings.slice(0, 300).forEach((r) => grid.update(r, r.time));
      const r = await kbPerFrame(readings.slice(300), (q) => grid.update(q, q.time));
      return { ...r, period: grid.now.period, estimates: grid.estimates };
    });
    // The kicks above are every half second: 120 bpm, a period of 0.5 s.
    const period = g.period;
    check('46j: the bar grid makes under 400 B a frame (23 KB before 46j), and it found the 120 bpm kick', g.during === 0 && g.kb * 1024 < 400 && Math.abs(period - 0.5) < 0.02,
      `${(g.kb * 1024).toFixed(0)} B a frame, ${g.during} collections, ${g.estimates} estimates, period ${period.toFixed(3)} s`);

    /*
      The clock is warmed and measured through one function, so what is
      measured is the clock's optimized code and not a cold arrow round it.
      Measured 2026-11-29: idle (nothing heard) 11 B a tick against main's
      51; on a kick every half second (the onset ring and the sorted intervals
      46j reused) 21 B against 61, barred at 40.
    */
    const ticks = Array.from({ length: 3600 }, (_, i) => i * 1000 / 60);
    const play = (c, from, to, beats) => {
      let k = 0;
      for (let i = from; i < to; i++) {
        const now = ticks[i];
        const heard = beats && now % 500 < 1000 / 60 ? now - (now % 500) : null;
        if (c.update(now, heard, 0.8, 0).kick) k++;
      }
      return k;
    };
    for (let k = 0; k < 8; k++) { play(new BeatClock(), 0, 3600, true); play(new BeatClock(), 0, 3600, false); }
    const ci = await leastOf3(async () => {
      const idle = new BeatClock();
      play(idle, 0, 600, false);
      return kbPerFrame([0], () => play(idle, 600, 3600, false));
    });
    const cb = await leastOf3(async () => {
      const beating = new BeatClock();
      play(beating, 0, 600, true);
      let kicks = 0;
      const r = await kbPerFrame([0], () => { kicks = play(beating, 600, 3600, true); });
      return { ...r, kicks };
    });
    const idleB = ci.kb * 1024 / 3000, beatB = cb.kb * 1024 / 3000;
    check('46j: the beat clock makes under 30 B a tick with nothing heard (51 B before 46j) and under 40 B on a 120 bpm kick (61 B before), firing on the beats', ci.during === 0 && cb.during === 0 && idleB < 30 && beatB < 40 && cb.kicks >= 90,
      `${idleB.toFixed(1)} B a tick idle, ${beatB.toFixed(1)} B on the beats, ${ci.during + cb.during} collections, ${cb.kicks} kicks in 50 s`);
  }
  /*
    The music's step (PLAN 50c-7c-4, 50c-7c-5): `makeStepMusic`
    (src/engine/frame/stepMusic.ts) runs on every solver step, up to 120 a
    second, and hands the area cords to `AreaHands` (lib/areaCords.ts), whose
    `step` reads each cord and whose `lay` puts what they ask on the plate.
    50c-7c-4 took the Map iterators and the twins' Map out of `AreaHands.step`;
    50c-7c-5 made the two closures the music's step still wrote in its body
    once (`layColour`, the bottles' colours `lay` pours) or a plain loop (the
    bass's press handed to every plate, which was a `forEach` over an arrow
    holding the press). The lines are the step itself, bundled as the app
    builds it, with every ref the component hands it a plain stand-in: two
    plates that count their presses, a sink that counts what is poured, and
    Poster's own cords and areas.

    What each line holds, measured here 2026-12-07 on eight runs each, warm
    (the measured step's own instance run ten windows first; the least of
    three), and what it read on the code before. Each reading moves in steps
    of 32 to 64 B between runs, by what V8 happened to inline, so a bar sits
    between the worst run of the new code and the best of the old:

      - the music's step with no cords: 168 to 264 B a step, against 360 to
        408 with main's `forEach` before 50c-7c-5 and 633 to 697 before
        50c-7c-4; barred at 310. What is left is the melody's walk handed
        its drop every step (the control that it ran) and the reads around
        it.
      - `AreaHands.step` with no cords: 32 to 64 B a step (the clock it adds
        `dt` to), against 256 to 496 before 50c-7c-4 (the twins' Map, the
        two iterators); barred at 90.
      - the music's step on Poster's five cords that follow (the bass's
        press and its dropper in the middle area, the mids' and the
        energy's droppers in the other, and the note's hue): 3,209 to 3,257
        B a step, against 3,393 to 3,409 before 50c-7c-5 and 4,226 before
        50c-7c-4. Most of that was `AreaHands.step` building each cord's key
        string and act every step (about 500 B a cord): 50c-7c-6 keys the
        list once and writes the acts in place, and it reads 633 to 649 B
        (2026-12-07, six runs). The rest was the cords' own numbers
        (50c-7c-8): each look writes its cords as literals with the keys each
        needs, so a read of `m.depth`, a pour's size, volume and wander, a
        gain, met a dozen shapes and came back through V8's generic path as a
        new boxed number every read (`dropperOf`'s volume four times a step
        on each dropper). The hands read them once a cord list into a
        Float64Array (areaCords.ts `CORD_NUMS`), the gate takes its reading
        and numbers as fields, the disc as one object, and the patch bay
        reads a gain once: 409 to 457 B (2026-12-08, five runs); barred at
        540, from 800. What is left is the reading handed
        back through `read` (a number or null, so a box) and the patch bay's
        own read of it, about 30 B a cord.
      - the music's step on all nine of Poster's hands, the heat cord and
        the three gated ones (the kick's pour, the snare's paddle and the
        kick's bloom) with the five above, a kick every half second and a
        snare between: 1,409 to 1,425 B a step, against 122,829 to 122,962
        before 50c-7c-6 and 50c-7c-7; 527 B after 50c-7c-8's cord numbers
        above (the gated hands read a threshold, attack and release besides,
        and the heat's disc four numbers a call), barred at 700 from 1,700.
        Before 50c-7c-7 `lay` handed the
        heat and the dye a closure that `disc` called for every cell, and
        with two at its one call site V8 inlined neither and boxed every
        weight passed (the heat's 204 cells and the gated pour's thousand a
        step), and `Math.hypot` boxed its two arguments besides. Before
        50c-7c-7 these hands were left out of the line above, which they
        would have drowned.

    A last line holds that the disc's `Math.sqrt` lays the cells and weights
    `Math.hypot` did.

    The controls: the step did its work in the window, counted exactly. With
    no cords, the melody's queue was laid every step and both plates were let
    up every step; on Poster's cords each of the three droppers picked its
    colour through `layColour` and poured on every step, the note's hue read
    the note every step (a sound with no `features` reads no hits, and the
    cord would sit dead: the skeptic's catch), the active plate was pressed
    every step and the other let up every step. A step that returned early would make no garbage and fail
    these, not pass.
  */
  {
    const out = join(tmpdir(), `eargc-music-${process.pid}.mjs`);
    const root = fileURLToPath(new URL('..', import.meta.url));
    await build({
      stdin: {
        contents: "export { makeStepMusic } from './src/engine/frame/stepMusic.ts'; export { SongShape } from './src/lib/songShape.ts'; export { BarGrid } from './src/lib/barGrid.ts'; export { AreaHands, CordGate, masterGain, isAreaCord, isPlateHand, gated, areaWeight, reachOf, AREA_POUR_SPREAD } from './src/lib/areaCords.ts'; export { PRESETS } from './src/presets.ts'; export { PRESET_AREAS, areaFamily } from './src/lib/plateAreas.ts'; export { routeOfHit } from './src/lib/musicCords.ts'; export { restingHand, hearRock, kickRock, stepRock } from './src/lib/plateRock.ts';",
        resolveDir: root, loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    });
    const app = await import(pathToFileURL(out).href);
    const { makeStepMusic, SongShape, BarGrid, AreaHands, CordGate, masterGain, isAreaCord, isPlateHand, gated, areaWeight, reachOf, AREA_POUR_SPREAD, PRESETS, PRESET_AREAS, areaFamily, routeOfHit } = app;
    const poster = PRESETS.find((p) => p.id === 'poster-1969');
    const areas = PRESET_AREAS['poster-1969'];
    // Poster's hands with its press and pulse following their route's level, as
    // every look laid them until PLAN 57-1 put them on the hit's gate. A
    // performer still sets a hand to follow on the desk, and the following
    // path is the one these bars were measured on: a gated press or pulse
    // goes through the gate's path, which the dose, the bloom and the paddle
    // already run in the second read below.
    const posterHands = poster.settings.sceneMappings.map((m) => (m.role === 'press' || m.role === 'pulse') && gated(m)
      ? { ...m, source: 'sound', feature: routeOfHit(m.feature), mode: 'follow', threshold: undefined, attack: undefined, release: undefined }
      : m);
    const following = posterHands.filter((m) => (isAreaCord(m) || isPlateHand(m)) && m.setting !== 'areaHeat' && m.mode !== 'gate' && m.threshold === undefined);
    const dyes = [0, 1, 2, 3];
    const counts = { colours: 0, pressed: 0, letUp: 0, poured: 0, melody: 0, notes: 0, heated: 0, slugs: 0, paddled: 0, leant: 0 };
    const zero = () => { for (const c in counts) counts[c] = 0; };
    const plates = [0, 1].map(() => ({ meanDensity: 0.25, seedMean: 0.3, seedBudget: 0.85, pressBass(_x, _y, _r, d) { if (d > 0) counts.pressed++; else counts.letUp++; } }));
    const sink = { heat() { counts.heated++; }, paddle() { counts.paddled++; }, liquid() {}, dose() {}, dye() { counts.poured++; }, drop(_x, _y, _a, _c, slug) { if (slug) counts.slugs++; else counts.poured++; } };
    // One melody drop, pushed back on the queue every step: the queue's array keeps its room, so the push makes nothing.
    const drop = { x: 0.5, y: 0.5, along: 0, pitch: 60, strength: 1, at: 0 };
    const { dish, ways, stages, swayed } = rockedDish(app);   // the hand that rocks it, and how a lean is known to have been read (57-32d)
    const make = (cords) => {
      const refs = {
        fluidsRef: { current: plates }, drainFrameRef: { current: 0 }, backDyesRef: { current: null },
        harmonyOf: () => dyes, areasOf: () => areas,
        areaDyeOf: (_l, _a, _s, k) => { counts.colours++; return (k ?? 0) % 6; },
        layMelodyDrop: () => { counts.melody++; },
        areaHandsRef: { current: new AreaHands() }, areaSinksRef: { current: new WeakMap(plates.map((p) => [p, sink])) },
        platesAreaRef: { current: [] }, cordMastersRef: { current: {} }, layOptsRef: { current: {} }, musicSink: (_f, b) => b,
        areaKicksRef: { current: 0 }, activeLayerRef: { current: 0 }, isActiveRef: { current: true },
        songShapeRef: { current: new SongShape() }, barGridRef: { current: new BarGrid() },   // where the straws go is the song's to say (airSong, 57-31)
        melodyQueueRef: { current: [] }, melodyLineRef: { current: null }, noteVoicesRef: { current: { slots: [] } },
        voiceDropsRef: { current: [] }, musicDropsRef: { current: [] }, musicAirRef: { current: { drive: 0, fired: false, x: 0, y: 0, r: 0 } },
        rockRef: { current: dish[0] },
      };
      return { step: makeStepMusic(refs), refs, settings: { ...poster.settings, melodyWalk: 1, sceneMappings: cords } };
    };
    // The sound, made before any window: a field written in one would be a number boxed there, the harness's garbage and not the step's.
    const N = 600;
    // Each with its `features`: a hits cord (the note's hue) reads nothing from a sound without them (sceneMap.ts), and would act on no step.
    const sounds = Array.from({ length: N + 200 }, (_, i) => ({ bass: 0.55 + 0.3 * Math.sin(i / 9), mid: 0.45 + 0.2 * Math.sin(i / 13), energy: 0.5 + 0.2 * Math.sin(i / 7), treble: 0.3, volume: 0.5, features: {} }));
    const feats = { noteClass: 0.25, kickHit: 0, snareHit: 0 };
    const ctx = { room: null, film: null, shape: null, sound: null, hits: { value: (f) => { counts.notes++; return feats[f] ?? 0; } }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0 };
    const play = (m, from, to) => {
      const q = m.refs.melodyQueueRef.current;
      for (let i = from; i < to; i++) {
        const s = sounds[i % sounds.length];
        ctx.sound = s;
        q.push(drop);
        // A kick every half second and a snare between (small integers, so the harness boxes nothing): the gated hands' hits.
        feats.kickHit = i % 60 === 0 ? 1 : 0;
        feats.snareHit = i % 60 === 30 ? 1 : 0;
        const lean = m.refs.areaHandsRef.current.song.lean, at = i % dish.length;
        m.refs.rockRef.current = dish[at];
        lean.rocking = false; lean.way = SPOILT;
        m.step(i & 1, 1 / 120, m.settings, s, ctx, 0, false);
        if (lean.rocking && lean.way === ways[at]) counts.leant++;
      }
    };
    const measure = (cords) => leastOf3(async () => {
      const m = make(cords);
      for (let k = 0; k < 10; k++) play(m, 0, N);
      zero();
      const r = await kbPerFrame([0], () => play(m, 0, N));
      return { ...r, ...counts };
    });
    for (let k = 0; k < 40; k++) { play(make([]), 0, 800); play(make(following), 0, 800); }
    const none = await measure([]);
    const noneB = none.kb * 1024 / N;
    check('50c-7c-5: the music\'s step makes under 310 B a step with no cords (360 before its plain loop), laying the melody and letting up both plates every step', none.during === 0 && noneB < 310 && none.melody === N && none.letUp === 2 * N && none.pressed === 0,
      `${noneB.toFixed(1)} B a step, ${none.during} collections; melody laid ${none.melody}, ${none.letUp} let up of ${2 * N}`);

    const hands = new AreaHands();
    const read = () => null;
    const handsStep = () => { for (let i = 0; i < N; i++) hands.step([], areas, read, 1 / 120, null, undefined); };
    for (let k = 0; k < 40; k++) handsStep();
    const t0 = hands.t;
    const h = await leastOf3(() => kbPerFrame([0], handsStep));
    const handsB = h.kb * 1024 / N;
    // Its clock moved by every step of the three windows: none returned before adding its dt.
    check('50c-7c-4: AreaHands.step makes under 90 B a step with no cords (496 before 50c-7c-4), and it stepped', h.during === 0 && handsB < 90 && Math.abs(hands.t - t0 - 3 * N / 120) < 1e-6,
      `${handsB.toFixed(1)} B a step, ${h.during} collections`);

    const BAR = 540;
    const live = await measure(following);
    const liveB = live.kb * 1024 / N;
    check(`50c-7c-6: on Poster's ${following.length} following cords the music's step makes under ${BAR} B a step (3,209 before 50c-7c-6, 649 before 50c-7c-8), reading the note every step, pouring, pressing the plate it plays every step and letting up the other, the dish's lean read every step`,
      live.during === 0 && liveB < BAR && following.length === 5 && live.poured === 3 * N && live.colours === 3 * N && live.notes === N && live.pressed === N && live.letUp === N && live.leant === N && stages === 8 && swayed > 100,
      `${liveB.toFixed(0)} B a step, ${live.during} collections; ${live.poured} pours, ${live.colours} colours, ${live.notes} notes read, ${live.pressed} presses, ${live.letUp} let up, ${live.leant} leans read (${stages} parts of a stroke, ${swayed} steps of a sway)`);

    const hand = posterHands.filter((m) => isAreaCord(m) || isPlateHand(m));
    const heats = hand.filter((m) => m.setting === 'areaHeat').length, gates = hand.filter((m) => gated(m)).length;
    const ALL_BAR = 700;
    const all = await measure(hand);
    const allB = all.kb * 1024 / N;
    // The heat cord heats its disc every step, the gated pour pours its disc while a kick holds its gate open, the bloom lets go a slug on every kick and the snare's paddle stirs: each lay path ran in the window.
    check(`50c-7c-6/7: on all ${hand.length} of Poster's hands (its heat cord and its ${gates} gated hands with the ${hand.length - gates - heats} that follow) the music's step makes under ${ALL_BAR.toLocaleString('en-US')} B a step (122,829 before 50c-7c-6/7, 1,425 before 50c-7c-8), heating every step, pouring through a kick's gate, letting go the bloom's drops and stirring on the snare, the dish's lean read every step`,
      all.during === 0 && allB < ALL_BAR && hand.length === 10 && heats === 1 && gates === 4 && all.heated >= 100 * N && all.heated % N === 0 && all.poured > 3 * N && all.slugs >= 5 * (N / 60) && all.paddled > 0 && all.pressed === N && all.letUp === N && all.leant === N,
      `${allB.toFixed(0)} B a step, ${all.during} collections; ${all.heated / N} cells heated a step, ${all.poured} pours, ${all.slugs} bloom drops on ${N / 60} kicks, ${all.paddled} paddle strokes, ${all.leant} leans read`);

    /*
      The disc's cells and weights as `Math.hypot` laid them (PLAN 50c-7c-7):
      Poster's heat cord and a pour with no dropper on its area, stepped once
      and laid into a sink that writes down every cell. Each cell laid must be
      one of the cells the old disc would have touched, every one of those
      must be laid, and each amount over the act's k (read off a cell of the
      area's core, weight exactly 1) its hypot weight to 1e-12, for the heat
      and the dye. Weight, not a share of it: near the rim the weight is the
      square of a difference of two near radii and goes to 0, so a last-bit
      change in the distance is a large share of a weight of 1e-9 and nothing
      on the plate.
    */
    {
      const S = 256;
      const heatCord = hand.find((m) => m.setting === 'areaHeat');
      const pourCord = { source: 'sound', feature: 'bass', setting: 'areaPour', area: heatCord.area, depth: 1 };
      const area = areas[heatCord.area];
      const laid = { heat: new Map(), dye: new Map() };
      const rec = { heat(x, y, v) { laid.heat.set(x + y * S, v); }, dye(x, y, v) { laid.dye.set(x + y * S, v); }, paddle() {}, drop() {}, liquid() {}, dose() {} };
      const h = new AreaHands();
      h.step([heatCord, pourCord], areas, () => 0.8, 1 / 120, null, undefined);
      h.lay(rec, S, 1 / 120, () => ({ r: 1, g: 0, b: 0 }), 0, {});
      const worst = (map, cord, spread) => {
        const cx = area.x * S, cy = area.y * S, R = area.r * S * reachOf(cord) * spread;
        const x0 = Math.max(1, Math.floor(cx - R)), x1 = Math.min(S - 2, Math.ceil(cx + R));
        const y0 = Math.max(1, Math.floor(cy - R)), y1 = Math.min(S - 2, Math.ceil(cy + R));
        const k = map.get(Math.floor(cx) + Math.floor(cy) * S);
        if (!(Math.abs(k) > 0)) return { want: 0, err: Infinity };
        let err = 0, want = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const w = areaWeight(Math.hypot(x + 0.5 - cx, y + 0.5 - cy), R);
          if (!(w > 0)) continue;
          want++;
          const v = map.get(x + y * S);
          if (v === undefined) return { want, err: Infinity };
          err = Math.max(err, Math.abs(v / k - w));
        }
        return { want, err: want === map.size ? err : Infinity };
      };
      const hw = worst(laid.heat, heatCord, 1), dw = worst(laid.dye, pourCord, AREA_POUR_SPREAD);
      check('50c-7c-7: the disc laid with Math.sqrt heats and dyes the cells Math.hypot did, each at its hypot weight to 1e-12', hw.want > 50 && dw.want > 50 && hw.err < 1e-12 && dw.err < 1e-12,
        `heat ${laid.heat.size} cells of ${hw.want}, worst ${hw.err.toExponential(1)}; dye ${laid.dye.size} of ${dw.want}, worst ${dw.err.toExponential(1)}`);
    }

    /*
      The cords' numbers as the hands read them since 50c-7c-8: once a cord
      list, into a Float64Array, and the gate handed its reading and numbers
      as fields (CordGate.stepIn), not read off the cord on every step. Each
      act's amount and hit must be what a gate stepped the old way gives
      (CordGate.step, which reads the cord's own threshold, attack and
      release) times the cord's depth and, gated, its masters, bit for bit on
      every step: on Poster's nine hands and on four made cords that stress
      the reads (a gate with no mode and only a release, a threshold past 1
      with an attack and a negative depth, a gate with all three and a master
      at 0.73, a follow cord that has a threshold it must not gate on),
      readings that are sometimes nothing. Then the list is handed again as a
      new array of new cord objects with other numbers, as an edit or a look
      fade hands it, and the acts must follow the new numbers, not the ones
      read for the old list.
    */
    {
      const made = [
        { source: 'sound', feature: 'mid', setting: 'areaPour', area: 1, depth: 0.37, release: 0.21 },
        { source: 'sound', feature: 'energy', setting: 'areaStir', area: 0, depth: -0.8, threshold: 1.3, attack: 0.05 },
        { source: 'sound', feature: 'bass', setting: 'areaPour', area: 2, depth: 0.61, mode: 'gate', threshold: 0.42, attack: 0.013, release: 0.33, masters: ['audioImpact'] },
        { source: 'sound', feature: 'treble', setting: 'areaHeat', area: 2, depth: 0.29, mode: 'follow', threshold: 0.5 },
      ];
      const gains = { audioImpact: 0.73 };
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const run = (cords, h, refs, steps) => {
        let bad = 0, acts = 0, opened = 0, moved = 0;
        const reads = new Map();
        const read = (m) => reads.get(m) ?? null;
        for (let t = 0; t < steps; t++) {
          reads.clear();
          for (const m of cords) { const u = rnd(); reads.set(m, u < 0.1 ? null : u < 0.55 ? u * 1.4 : u * 0.6); }
          for (const a of h.step(cords, areas, read, 1 / 120, null, gains)) {
            const m = a.cord;
            if (m.source === 'hits' && m.feature === 'noteClass') continue;
            const g = refs.get(m), r = reads.get(m) ?? null;
            const before = g.fires;
            const v = g.step(r ?? 0, 1 / 120, m);
            const k = gated(m) ? masterGain(m, gains) : 1;
            const hit = m.setting === 'areaPour' && g.fires > before ? Math.abs(m.depth) * Math.max(0, r ?? 0) * k : 0;
            acts++; if (g.fires > before) opened++; if (a.amount !== 0) moved++;
            if (a.amount !== v * m.depth * k || a.hit !== hit || a.drop !== Math.min(1, hit)) bad++;
          }
        }
        return { bad, acts, opened, moved };
      };
      const cords = [...hand, ...made];
      const h = new AreaHands();
      const refs = new Map(cords.map((m) => [m, new CordGate()]));
      const first = run(cords, h, refs, 600);
      // Handed again as new objects with new numbers: the old list's numbers must not be read for it.
      const edited = cords.map((m) => ({ ...m, depth: m.depth * 0.5, ...(m.release !== undefined ? { release: m.release * 2 } : {}), ...(m.threshold !== undefined ? { threshold: m.threshold * 0.8 } : {}) }));
      const refs2 = new Map(edited.map((m, i) => [m, refs.get(cords[i])]));
      const second = run(edited, h, refs2, 300);
      check('50c-7c-8: each hand\'s act, from its cord\'s numbers read once a list, is what the gate read off the cord gives, bit for bit on every step, and follows a list handed again with new numbers',
        first.bad === 0 && second.bad === 0 && first.acts >= 12 * 600 && first.opened > 50 && first.moved > first.acts / 2 && second.acts >= 12 * 300 && second.opened > 20,
        `${first.bad} of ${first.acts} acts differ (${first.opened} gates opened, ${first.moved} acts moved), then ${second.bad} of ${second.acts} on the edited list (${second.opened} opened)`);
    }

    /*
      And what `lay` reads from those numbers (50c-7c-8 moved its reads of a
      dropper's volume and drops, a hand's wander and its bottle offset into
      the array too, and the line above only reads `step`'s acts): two hands
      stepped on the same readings, one handed the same two droppers all
      along, the other handed them again after a hundred steps as new objects
      with other numbers, as an edit hands them. On the following dropper,
      twice the volume pours exactly twice the drop (a power of two scales
      every product exactly), Roam's wander moves it off the area's middle
      where the other lays it exactly at the middle, and a bottle offset of
      one moves the colour one along the area's family; the gated dropper's
      `drops` of 6 lets go four or more drops a hit where 1 lets go one. A
      hand that read any of these as 0, or kept the old list's, is red here.
    */
    {
      const size = 64, dt = 1 / 120;
      const F = { source: 'sound', feature: 'mid', setting: 'areaPour', area: 1, depth: 0.8, volume: 1 };
      const G = { source: 'sound', feature: 'bass', setting: 'areaPour', area: 2, depth: 0.9, mode: 'gate', threshold: 0.4, attack: 0.01, release: 0.2, volume: 1, drops: 1 };
      const before = [F, G];
      const after = [{ ...F, volume: 2, wander: 0.6, bottle: 1 }, { ...G, drops: 6 }];
      const fam = areaFamily(areas[1]).length;
      const vals = { mid: 0, bass: 0 };
      const read = (m) => vals[m.feature];
      const colour = (_area, k) => ({ r: k, g: 0, b: 0 });
      const rec = () => { const out = { follow: [], slugs: 0 }; return { out, sink: { heat() {}, paddle() {}, liquid() {}, dose() {}, dye() {}, drop(x, y, a, c, slug) { if (slug) out.slugs++; else out.follow.push({ x, y, a, k: c.r }); } } }; };
      const A = new AreaHands(), B = new AreaHands();
      let twice = 0, follows = 0, moved = 0, offMiddle = 0, shifted = 0, wrongColour = 0, hits = 0, few = 0, aSlugs = 0, bSlugs = 0;
      const mx = areas[1].x * size, my = areas[1].y * size;
      for (let t = 0; t < 400; t++) {
        vals.mid = 0.5 + 0.3 * Math.sin(t / 11);
        vals.bass = t % 40 === 0 ? 0.9 : 0.05;
        const listB = t < 100 ? before : after;
        A.step(before, areas, read, dt, null, undefined); B.step(listB, areas, read, dt, null, undefined);
        const ra = rec(), rb = rec();
        A.lay(ra.sink, size, dt, colour); B.lay(rb.sink, size, dt, colour);
        if (t < 100) continue;
        aSlugs += ra.out.slugs; bSlugs += rb.out.slugs;
        if (ra.out.slugs > 0) { hits++; if (ra.out.slugs !== 1 || rb.out.slugs < 4) few++; }
        const n = Math.min(ra.out.follow.length, rb.out.follow.length);
        for (let i = 0; i < n; i++) {
          const a = ra.out.follow[i], b = rb.out.follow[i];
          follows++;
          if (b.a === 2 * a.a) twice++;
          if (a.x !== mx || a.y !== my) offMiddle++;
          if (b.x !== a.x || b.y !== a.y) moved++;
          if (b.k !== a.k) shifted++;
          if (b.k !== (a.k + 1) % fam) wrongColour++;
        }
        if (ra.out.follow.length !== rb.out.follow.length) wrongColour++;
      }
      check('50c-7c-8: lay follows the numbers of a list handed again: twice the volume pours exactly twice, wander moves the dropper off its middle, a bottle offset moves its colour one along, and drops of 6 lets go four or more drops a hit where 1 lets go one',
        fam > 1 && follows >= 250 && twice === follows && offMiddle === 0 && moved > follows / 2 && shifted === follows && wrongColour === 0 && hits >= 5 && few === 0,
        `${twice} of ${follows} following drops twice the other's, ${offMiddle} of the other off the middle, ${moved} moved by wander, ${shifted} a bottle along (family of ${fam}, ${wrongColour} wrong); ${hits} hits, ${aSlugs} drops against ${bSlugs}, ${few} hits short`);
    }
  }
  /*
    The fold (PLAN 50c-7d-1): `makeFold` (src/engine/frame/fold.ts) runs
    once a frame, before anything is stepped, sixty to a hundred and twenty
    times a second. It built the patch bay's context, its `notes` and their
    arrow as literals in the frame's body, three objects a frame; they are
    made once and the context's fields written each frame. The line is the
    fold bundled as the app builds it, with the real patch bay on Poster's
    cords, a real sound learn, back look and LFOs, and plain stand-ins for
    the refs the component hands it, on the live show's path (`rendering`
    null: the ear asked, the faders' ride laid).

    What it holds, measured here 2026-12-09, warm, least of three windows,
    on Poster and Classic: 432 to 465 B a frame on main's fold before
    50c-7d-1 (four readings), 224 to 288 after (eight), moving in steps of
    32 B by what V8 inlined. What is left is the patch bay's own `fold` (a
    stub bay in its place reads 38 B): a plan item of its own (50c-7d-2).
    Barred at 320, between the worst run of the new and the best of the
    old; main's fold run under this line fails it on bytes and on its 600
    contexts.

    50c-7d-2 (2026-12-10): #1399 gave Classic five beat hands, and the bay
    read each cord's depth (a fraction, boxed on every read through V8's
    generic path) before turning a hand cord away, so Classic read 321 to
    326 B a frame on main and failed the bar. The bay now turns hand cords
    away first: Classic 193 to 198 B, Poster 64 to 70. What is left on
    Classic is its two live setting cords (about 65 B each: 50c-7d-3).

    The controls: the fold did its work in the window (the ear asked every
    frame and every reading new), the context handed out is one object
    across frames and carries the frame's own sound when it is handed out
    (a context written once and left would pass the first and fail this),
    and its one `notes` reads the voices as they are when it is called, not
    when it was made.
  */
  {
    const out = join(tmpdir(), `eargc-fold-${process.pid}.mjs`);
    const root = fileURLToPath(new URL('..', import.meta.url));
    await build({
      stdin: {
        contents: "export { makeFold } from './src/engine/frame/fold.ts'; export { makeBuild } from './src/engine/build.ts'; export { PatchBay, SETTING_TRAVEL } from './src/lib/sceneMap.ts'; export { SoundLearn } from './src/lib/soundLearn.ts'; export { BackLook } from './src/lib/backLook.ts'; export { Modulators } from './src/lib/modulators.ts'; export { PRESETS } from './src/presets.ts';",
        resolveDir: root, loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    });
    const { makeFold, makeBuild, PatchBay, SETTING_TRAVEL, SoundLearn, BackLook, Modulators, PRESETS } = await import(pathToFileURL(out).href);
    const N = 600;
    /*
      The sounds, made before any window, each a new object as the ear hands
      back. Each carries a reading (`features`) with every named source and
      the eight bands, as the app's analyser hands one (lib/audioFeatures.ts
      `AudioReading`): until 50c-7d-3 it was empty, so Classic's cord on the
      tonal mids read no number and rode Oil Tension to NaN, and the fold
      line measured a cord that did nothing. The tonal mids move frame to
      frame so the 50c-7d-3 line can see the setting follow them.
    */
    const sounds = Array.from({ length: N }, (_, i) => ({
      bass: 0.55 + 0.3 * Math.sin(i / 9), mid: 0.45, energy: 0.5, treble: 0.3, volume: 50, timbre: 0, complexity: 0,
      features: { level: 0.5, kick: 0.2, bass: 0.5, snare: 0.1, hats: 0.2, note: 0.3, tonalLow: 0.4, tonalMid: 0.35 + 0.25 * Math.sin(i / 7), tonalHigh: 0.3, bands: [0.5, 0.5, 0.4, 0.4, 0.3, 0.3, 0.2, 0.2] },
    }));
    const quiet = { slots: [], lastChannel: -1, lastVelocity: [] };
    // Classic's two live setting cords (Sound Drive's mid on Turbulence Scale, the tonal mids on Oil Tension).
    const SETTING_CORDS = ['turbulenceScale', 'oilTension'];
    const make = (id, without = false, aim = null) => {
      const settings = { ...PRESETS.find((p) => p.id === id).settings };
      if (without) settings.sceneMappings = settings.sceneMappings.filter((m) => !SETTING_CORDS.includes(m.setting));
      // `aim`: the two setting cords aimed at that one plate, on a picture of two plates (50c-7d-3a).
      if (aim !== null) {
        settings.layerCount = Math.max(2, aim + 1);
        settings.sceneMappings = settings.sceneMappings.map((m) => (SETTING_CORDS.includes(m.setting) ? { ...m, layer: aim } : m));
      }
      const at = { i: 0 };
      const refs = {
        sceneRef: { current: null }, filmSenseRef: { current: null }, backLookRef: { current: new BackLook() },
        platesScratchRef: { current: [null, null, null] }, modRef: { current: new Modulators() }, patchRef: { current: new PatchBay(settings) },
        cordMastersRef: { current: {} }, audioDataRef: { current: null }, liveHeard: () => sounds[at.i],
        hearingRef: { current: { frames: 0, fresh: 0, ownFrame: 0, last: null } }, ridingRef: { current: { frames: 0, laid: 0, drawn: settings } },
        plateTsRef: { current: null }, settingsPropRef: { current: settings }, settingsRef: { current: settings }, rideRef: { current: undefined },
        tempoMulRef: { current: 1 }, soundLearnRef: { current: new SoundLearn() }, hitSourceRef: { current: null }, noteVoicesRef: { current: quiet },
        soundBindingsRef: { current: undefined },
      };
      // 59-54: the fold asks, once a frame, whether a look's hand-picked parts
      // were turned on the live plate (`watchBuild`). This harness first went
      // red on that line ("watchBuild is not a function"), having no such ref.
      // It is given the engine's own watch, made by `makeBuild` over empty
      // boxes, and not an empty function, so that the bytes a frame counted
      // below include what the watch costs on a frame where nothing was turned.
      const none = () => ({ current: null });
      refs.watchBuild = makeBuild({
        presetContractRef: none(), injectStyleRef: none(), plateLiquidsRef: none(), areasRef: none(), areaBottlesRef: none(),
        melodyLineRef: none(), harmonyRef: none(), harmonyLockRef: none(), livePresetRef: { current: id },
      }, { settingsRef: refs.settingsRef }, () => null).watch;
      const fold = makeFold(refs);
      const play = () => { for (at.i = 0; at.i < N; at.i++) fold(null); };
      return { fold, play, refs, at };
    };
    const FOLD_BAR = 320;
    const perFrame = {};
    for (const id of ['poster-1969', 'classic', 'classic-without', 'classic-plate1', 'classic-plate1-without']) {
      const look = id.startsWith('classic') ? 'classic' : id, without = id.endsWith('-without');
      const aim = id.startsWith('classic-plate1') ? 1 : null;
      for (let k = 0; k < 60; k++) make(look, without, aim).play();
      let ran = 0, fresh = 0;
      const r = await leastOf3(async () => {
        const m = make(look, without, aim);
        for (let k = 0; k < 10; k++) m.play();
        const h = m.refs.hearingRef.current, f0 = h.frames, n0 = h.fresh;
        const w = await kbPerFrame([0], m.play);
        ran = h.frames - f0; fresh = h.fresh - n0;
        return w;
      });
      const b = r.kb * 1024 / N;
      perFrame[id] = b;
      if (without || aim !== null) continue;
      // One context across frames, holding each frame's own sound as it is handed out.
      const m = make(id);
      const ctxs = new Set(), notes = new Set();
      let own = 0;
      for (m.at.i = 0; m.at.i < N; m.at.i++) { const c = m.fold(null).patchCtx; ctxs.add(c); notes.add(c.notes); if (c.sound === sounds[m.at.i]) own++; }
      const c = m.fold(null).patchCtx;
      const before = c.notes.value('held');
      m.refs.noteVoicesRef.current = { slots: [{ active: true, off: -1, on: 1, velocity: 0.8 }], lastChannel: 0, lastVelocity: [0.8] };
      const after = c.notes.value('held');
      m.refs.noteVoicesRef.current = quiet;
      check(`50c-7d-1: the fold makes under ${FOLD_BAR} B a frame on ${id === 'classic' ? 'Classic' : 'Poster'} (432 to 465 before 50c-7d-1), one patch context across ${N} frames carrying each frame's sound, its notes reading the voices when asked`,
        r.during === 0 && b < FOLD_BAR && ran === N && fresh === N && ctxs.size === 1 && notes.size === 1 && own === N && before === 0 && after === 1,
        `${b.toFixed(0)} B a frame, ${r.during} collections; ear asked ${ran}, ${fresh} new; ${ctxs.size} context(s), ${notes.size} notes, ${own} of ${N} with their frame's sound; held ${before} → ${after}`);
    }
    /*
      50c-7d-3 (2026-12-11): what Classic's two live setting cords add to the
      fold, Classic against Classic with the two taken out (its hand cords
      stay: the bay turns them away before it reads them, 50c-7d-2). Each
      cord paid about four boxed numbers a frame: its depth read twice off
      its literal, and the setting read and written by key in `ride`, read
      again in `land`, and read once more from the look in the restore. The
      bay now holds a cord's numbers once (`BAY_NUMS`) and folds the picture
      on numbers, writing each setting once (`foldPicture`). Measured here,
      warm, least of three windows, with this reading in the sounds: 160 B a
      frame added on main (209 against 49), 48 after (97 against 49): the
      two writes, which a keyed store of a fraction cannot do without a box,
      and the tonal mids read by name off the reading. Barred at 96, twice
      what is left and well under the 160 before; main's bay fails it.

      The controls: every frame's Oil Tension is the look's, ridden by that
      frame's tonal mids at the cord's depth over the setting's travel,
      clamped, exactly (a fold held from an earlier frame, or one that wrote
      nothing, fails), and Turbulence Scale is the look's ridden by the mid.
    */
    {
      const added = perFrame.classic - perFrame['classic-without'];
      const m = make('classic');
      const s = m.refs.settingsRef.current;
      const cordOn = (key) => s.sceneMappings.find((c) => c.setting === key);
      const ride = (key, value, impact) => {
        const t = SETTING_TRAVEL[key], moved = s[key] + value * cordOn(key).depth * impact * (t.max - t.min);
        return Math.max(t.min, Math.min(t.max, moved));
      };
      let oil = 0, turb = 0, oilSeen = new Set();
      for (m.at.i = 0; m.at.i < N; m.at.i++) {
        const g = m.fold(null).patch.global;
        if (g.oilTension === ride('oilTension', sounds[m.at.i].features.tonalMid, s.soundImpact ?? 1)) oil++;
        if (g.turbulenceScale === ride('turbulenceScale', Math.min(1, sounds[m.at.i].mid / 100), s.soundImpact ?? 1)) turb++;
        oilSeen.add(g.oilTension);
      }
      check(`50c-7d-3: Classic's two live setting cords add under 96 B a frame to the fold (160 before), every frame's Oil Tension and Turbulence Scale the look's ridden by that frame's sound`,
        added < 96 && oil === N && turb === N && oilSeen.size > N / 2,
        `${added.toFixed(0)} B a frame added (${perFrame.classic.toFixed(0)} against ${perFrame['classic-without'].toFixed(0)} without them); Oil Tension right on ${oil} of ${N} frames (${oilSeen.size} values), Turbulence Scale on ${turb}`);
    }
    /*
      50c-7d-3a (2026-12-11): the same two cords aimed at one plate (layer 1
      of a picture of two), which the bay folded through its old keyed path
      after 50c-7d-3 moved the picture onto numbers: each cord's setting read
      and written by key in \`ride\`, read again in \`land\`, and a dirty key
      kept per plate. Measured here, warm, least of three windows, on a
      picture of two plates: 96 B a frame added on main (177 against 81),
      32 after (81 against 49): the plate's fold on numbers
      (\`PictureFold.rideLayer\`) holds both numbers in its own array and
      writes each setting once. Barred at 64, between the two; main's bay
      fails it.

      The controls, as the picture's: every frame plate 1's Oil Tension and
      Turbulence Scale are the look's ridden by that frame's sound, exactly,
      and the picture itself (the front plate, \`global\`) keeps the look's
      own values, so a cord aimed at one plate that leaked onto the whole
      picture, or a plate fold that wrote nothing, fails.
    */
    {
      const added = perFrame['classic-plate1'] - perFrame['classic-plate1-without'];
      const m = make('classic', false, 1);
      const s = m.refs.settingsRef.current;
      const cordOn = (key) => s.sceneMappings.find((c) => c.setting === key);
      const ride = (key, value, impact) => {
        const t = SETTING_TRAVEL[key], moved = s[key] + value * cordOn(key).depth * impact * (t.max - t.min);
        return Math.max(t.min, Math.min(t.max, moved));
      };
      let oil = 0, turb = 0, still = 0;
      const oilSeen = new Set();
      for (m.at.i = 0; m.at.i < N; m.at.i++) {
        const patch = m.fold(null).patch, p1 = patch.layer(1), g = patch.global;
        if (p1.oilTension === ride('oilTension', sounds[m.at.i].features.tonalMid, s.soundImpact ?? 1)) oil++;
        if (p1.turbulenceScale === ride('turbulenceScale', Math.min(1, sounds[m.at.i].mid / 100), s.soundImpact ?? 1)) turb++;
        if (g.oilTension === s.oilTension && g.turbulenceScale === s.turbulenceScale) still++;
        oilSeen.add(p1.oilTension);
      }
      check(`50c-7d-3a: the same two cords aimed at one plate add under 64 B a frame to the fold (96 before), that plate's Oil Tension and Turbulence Scale ridden by each frame's sound and the picture left as the look has it`,
        added < 64 && oil === N && turb === N && still === N && oilSeen.size > N / 2,
        `${added.toFixed(0)} B a frame added (${perFrame['classic-plate1'].toFixed(0)} against ${perFrame['classic-plate1-without'].toFixed(0)} without them); plate 1's Oil Tension right on ${oil} of ${N} frames (${oilSeen.size} values), Turbulence Scale on ${turb}; the picture as the look on ${still}`);
    }
  }
  /*
    Sound learn on the frame (PLAN 50c-7d-4a). With any learned trigger the
    clocks (`makeTick`, src/engine/frame/tick.ts) hand `SoundLearn.step` a
    view of the beat clock every frame, and the step hands back what fired.
    The plan item named two objects a frame there, the view's literal and a
    fresh `fired` list; this line, written first and run on main's step,
    measured 1,098 B a frame (two runs, warm, least of three windows),
    because the step also filtered the bindings to triggers, made a set of
    the sources they name, walked it with iterators, made its `fire` closure
    and a `{ t, level }` pair a frame, and pushed onto and shifted off a list
    of those that V8 copied to a new store every few frames. Now the view is
    made once in `makeTick`, the list and the triggers and their sources are
    kept by the step (the triggers worked out again when the bindings array
    changes, as its `patchesOf` already was), its loops are indexed, and the
    levels are a ring: 163 to 178 B a frame (seven runs), the window's fires
    the same in number as main's. Barred at 256, between the worst run of the new and the
    best of the old; main's step and clocks run under this line fail it on
    bytes and on their 600 views and 600 lists.

    The stream: ten seconds of a 120 bpm kick with hats between, analysed as
    the ear does at sixty readings a second, on a render's fixed clock (the
    readings moved onto it, as the live ear's are on the page's). The rig: a
    kick trigger and a beat trigger. The controls: the rig fired in the
    window, and through the clocks themselves (bundled as the app builds
    them, the real beat clock, song shape, bar grid, hit source, melody walk,
    LFOs, phrasing and sound learn, plain stand-ins for the other refs) it
    fired from the clock ahead of the sound and on the heard kick both, the
    step was handed one view across every frame and handed back one list,
    the two objects the item named. What the clocks cost a frame on their
    own, about 1.8 KB on this stream, is a plan item of its own (50c-7d-4b).
  */
  {
    globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
    globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
    globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
    const out = join(tmpdir(), `eargc-tick-${process.pid}.mjs`);
    const root = fileURLToPath(new URL('..', import.meta.url));
    await build({
      stdin: {
        contents: [
          "export { makeTick } from './src/engine/frame/tick.ts';",
          "export { SoundLearn } from './src/lib/soundLearn.ts';",
          "export { BeatClock } from './src/lib/beatClock.ts';",
          "export { SongShape } from './src/lib/songShape.ts';",
          "export { BarGrid } from './src/lib/barGrid.ts';",
          "export { HitSource } from './src/lib/hitSource.ts';",
          "export { MelodyWalk, melodyLine } from './src/lib/melodyWalk.ts';",
          "export { Modulators } from './src/lib/modulators.ts';",
          "export { Phrasing } from './src/lib/phrasing.ts';",
          "export { PACE_NEUTRAL } from './src/lib/scenePacing.ts';",
          "export { analysePcm } from './src/lib/audioFeatures.ts';",
          "export { beginFixedClock, tickFixedClock, endFixedClock, RENDER_ORIGIN_MS } from './src/lib/showClock.ts';",
          "export { DEFAULT_SETTINGS } from './src/types.ts';",
        ].join('\n'),
        resolveDir: root, loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    });
    const { makeTick, SoundLearn, BeatClock, SongShape, BarGrid, HitSource, MelodyWalk, melodyLine, Modulators, Phrasing,
      PACE_NEUTRAL, analysePcm, beginFixedClock, tickFixedClock, endFixedClock, RENDER_ORIGIN_MS, DEFAULT_SETTINGS } = await import(pathToFileURL(out).href);
    // Ten seconds of a 120 bpm kick with a tick of hats between, analysed sixty readings a second.
    const SR = 44100, FPS = 60, SECONDS = 10;
    const pcm = new Float32Array(SR * SECONDS);
    const r = rng(29);
    for (let b = 0; b * 0.5 < SECONDS; b++) {
      const k0 = Math.round(b * 0.5 * SR);
      for (let i = 0; i < 0.15 * SR && k0 + i < pcm.length; i++) pcm[k0 + i] += 0.9 * Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-i / 800)) * i / SR) * Math.exp(-i / (0.05 * SR));
      const h0 = Math.round((b * 0.5 + 0.25) * SR);
      for (let i = 0; i < 0.03 * SR && h0 + i < pcm.length; i++) pcm[h0 + i] += 0.25 * (r() * 2 - 1) * Math.exp(-i / (0.006 * SR));
    }
    for (let i = 0; i < pcm.length; i++) pcm[i] += 0.001 * (r() * 2 - 1);
    const O = RENDER_ORIGIN_MS / 1000;
    const onClock = (o) => (o && o.at != null ? { ...o, at: o.at + O } : o);
    const sounds = analysePcm(pcm, SR, FPS).map((f) => ({
      bass: 0.5, mid: 0.4, energy: 0.5, treble: 0.3, volume: 50, timbre: 0, complexity: 0,
      features: { ...f, time: f.time + O, onsets: Object.fromEntries(Object.entries(f.onsets).map(([k, o]) => [k, onClock(o)])), ...(f.beat ? { beat: onClock(f.beat) } : {}) },
    }));
    const N = sounds.length;
    const settings = { ...DEFAULT_SETTINGS };
    const T = (source, action) => ({ id: `${source}->${action}`, source, target: { kind: 'action', action } });
    const RIG = [T('kick', 'preset-next'), T('beat', 'seed')];
    const box = (v) => ({ current: v });
    const make = (bindings) => {
      const fires = { n: 0, kick: 0, beat: 0 };
      const refs = {
        c01: (v) => Math.max(0, Math.min(1, v)), fluidsRef: box([]), isAutomatedRef: box(false), isActiveRef: box(true),
        evolveLoudRef: box(0), kickRef: box({ kick: false, predicted: false }), beatClockRef: box(new BeatClock()),
        songShapeRef: box(new SongShape()), melodyQueueRef: box([]), melodyLineRef: box(melodyLine(null)), songClockRef: box(0),
        barGridRef: box(new BarGrid()), phraseRef: box({ drive: 1, gust: 0, drift: 0.5 }), paceNowRef: box({ ...PACE_NEUTRAL }),
        simMsRef: box(2), modRef: box(new Modulators(rng(3))), soundLearnRef: box(new SoundLearn()), hitSourceRef: box(new HitSource()),
        soundBindingsRef: box(bindings), tempoMulRef: box(1), tempoRef: undefined, drawGate: { lastDraw: 0 }, governorRef: box(null),
        stepClockRef: box(null), lastStampRef: box(0), lastTimeRef: box(0), stepsPerSecRef: box(60), catchUpRef: box(0),
        stepFramesRef: box([0, 0, 0, 0]), lateStepFramesRef: box(0), frameBubblesRef: box(0), paceTargetRef: box({ ...PACE_NEUTRAL }),
        simulationTimeRef: box(0), wanderClockRef: box(0), loudnessRef: box(0), kickCountRef: box(0),
        heardKicksRef: box({ n: 0, lastAt: null }), melodyWalkRef: box(new MelodyWalk()), songEventsRef: box([]), songSeqRef: box(0),
        // A trigger comes back as the engine's `soundTrigger` event, by its binding's id (50d-5b), as the page's host reads it.
        emit: (out) => { const b = out.type === 'event' && out.event.event === 'soundTrigger' ? bindings.find((x) => x.id === out.event.bindingId) : null; if (!b) return; fires.n++; if (b.source === 'kick') fires.kick++; else fires.beat++; }, phrasingRef: box(new Phrasing(rng(5))),
      };
      const tickFrame = makeTick(refs);
      const rendering = { fps: FPS, stepRate: FPS, frame: 0 };
      const play = () => {
        beginFixedClock(FPS);
        try { for (let i = 0; i < N; i++) { tickFixedClock(); rendering.frame = i; tickFrame(rendering, 1 / FPS, sounds[i], settings); } }
        finally { endFixedClock(); }
      };
      return { play, fires, refs };
    };
    /*
      The bytes are the step's own, called as the clocks call it: one view
      refilled each frame from what a real beat clock said on that frame
      (worked out in a pass before, so the clock's own cost is not counted),
      the frame's reading and the rig. Measured first as what the rig added
      to the whole clocks bundled, the line read the clocks' own 1.8 to 2.2 KB
      a frame on either side of the difference and swung from -199 to 851 B
      between runs; the step alone is steady. Each window is a fresh engine
      (a second pass of one would rewind the clock under it), least of three.
    */
    const clock = new BeatClock();
    const lockedOn = new Uint8Array(N), periodOn = new Float64Array(N), nextOn = new Float64Array(N);
    const trust = settings.beatPrediction ?? 0, lead = Math.max(0, settings.beatLead ?? 0);
    let lastKickAt = null, lockedFrames = 0;
    for (let i = 0; i < N; i++) {
      const now = RENDER_ORIGIN_MS + (i * 1000) / FPS;
      // The kick as the clocks hear it: the onset's time moving (`beatAt`), not `hit`.
      const at = sounds[i].features.onsets.kick?.at ?? null;
      clock.update(now, at !== null && at !== lastKickAt ? now : null, trust, lead);
      lastKickAt = at;
      periodOn[i] = clock.period; nextOn[i] = clock.nextBeat; lockedOn[i] = clock.isLocked(now, trust) ? 1 : 0;
      lockedFrames += lockedOn[i];
    }
    const view = { period: 0, nextBeat: 0, locked: false, leadMs: 0 };
    const stepAll = (engine, counted) => {
      for (let i = 0; i < N; i++) {
        view.period = periodOn[i]; view.nextBeat = nextOn[i]; view.locked = lockedOn[i] === 1; view.leadMs = lead;
        const list = engine.step(RENDER_ORIGIN_MS + (i * 1000) / FPS, sounds[i].features, view, RIG);
        counted.n += list.length;
        for (let j = 0; j < list.length; j++) if (list[j].predicted) counted.ahead++;
      }
    };
    for (let k = 0; k < 30; k++) stepAll(new SoundLearn(), { n: 0, ahead: 0 });
    let stepFired = 0, stepAhead = 0;
    const w = await leastOf3(async () => {
      const engine = new SoundLearn(), counted = { n: 0, ahead: 0 };
      const res = await kbPerFrame([0], () => stepAll(engine, counted));
      stepFired = counted.n; stepAhead = counted.ahead;
      return res;
    });
    const stepB = w.kb * 1024 / N;
    // Through the clocks bundled: the views the step was handed and the lists it handed back, across every frame.
    const m = make(RIG);
    const fires = m.fires;
    const step = m.refs.soundLearnRef.current.step;
    const views = new Set(), lists = new Set();
    let predicted = 0, heard = 0, calls = 0;
    m.refs.soundLearnRef.current.step = function (now, reading, view, ...rest) {
      calls++;
      const list = step.call(this, now, reading, view, ...rest);
      views.add(view); lists.add(list);
      for (const f of list) if (f.predicted) predicted++; else heard++;
      return list;
    };
    m.play();
    const LEARN_BAR = 256;
    check(`50c-7d-4a: sound learn's step with a learned kick and beat trigger makes under ${LEARN_BAR} B a frame (1,098 before 50c-7d-4a), on a locked clock firing ahead of the sound and on the heard kick; the clocks hand it one view and get one fired list back on every one of ${N} frames`,
      w.during === 0 && stepB < LEARN_BAR && lockedFrames > N / 4 && stepFired > 0 && stepAhead > 0 && calls === N && fires.kick > 0 && fires.beat > 0 && predicted > 0 && heard > 0 && views.size === 1 && lists.size === 1,
      `${stepB.toFixed(0)} B a frame, ${w.during} collections in the window, ${lockedFrames} of ${N} frames locked, ${stepFired} fires (${stepAhead} ahead); through the clocks ${calls} steps, ${fires.kick} kick and ${fires.beat} beat fires, ${predicted} ahead and ${heard} on the heard onset; ${views.size} view, ${lists.size} list`);

    /*
      The whole clocks, render and live (PLAN 50c-7d-4d). 50c-7d-4b cut
      `makeTick` from 1,803 to 487 B a frame on a render and from 1,918 to
      592 live, read in a scratch harness; this line keeps that cut. It is
      the frame function itself, called as `renderFrame` calls it, with every
      collaborator real and bundled as the app builds it: the beat clock, song
      shape, bar grid, hit source, melody walk, modulators, phrasing, sound
      learn with the 50c-7d-4a rig, and plain stand-ins for the refs it only
      writes. Ten seconds of the same kick and hats, 600 frames, a fresh
      engine in each window (a second pass of one would rewind its clocks) and
      the least of three windows, after twenty unmeasured passes so the code
      is optimized (the lines above say why).

      Three paths. Live has no fixed clock: `makeTick` reads `showNow()` and
      `Date.now()`, which in a tight loop would be microseconds apart and the
      beat clock would never lock, so the harness stands the page's two clocks
      in for the window with one that moves by a frame each call
      (`performance.now` and `Date.now` are put back after), and hands the
      draw gate's stamp the same time, which is what the live path takes its
      frame interval from. The readings are the render's, already on that
      clock. "Render branches" is the same page clock with `makeTick` handed a
      render (its counted steps, `1/fps` for the interval, the heard onset's
      time taken as the frame's): the code 50c-7d-4b measured as the render
      path. "Render" is the render as `npm run render` runs it, the fixed
      clock begun and ticked each frame (`showClock.ts`): there every
      `showNow()` and `showEpochS()` in the clocks and their collaborators
      returns the frame's time, cached once a tick. It was once read as about
      650 B a frame more than under the page's (1,290 against 610) and given
      its own bar of 1,600, but that was this harness reading its first mode
      cold, not the clock (50c-7d-4e): warmed with the others it reads about
      620, so all three paths hold the 800 B the item asked for.

      The bar is 800 B a frame: the measured 487 (render) and 592 (live) of
      the scratch harness, 610 and 640 here, plus what V8's inlining adds
      between runs (the lines above see 32 to 64 B of it), and under half the
      1.8 to 1.9 KB before 50c-7d-4b, so the old clocks fail it on both. The
      frames are the second half of the stream (the first half warms an engine
      to the beat clock's lock, where the work changes), after twenty
      unmeasured passes. The controls that the work was done, read in a
      separate unmeasured pass with the real objects' own readouts (a wrapper
      on `update` would make an arguments array a call and be the garbage
      measured): the hit source's features moved, the LFO and the melody walk
      moved, the clocks fired the rig, and the beat clock locked.
    */
    const TICK_BAR = 800, RENDER_BAR = 800;
    // `performance.now` is put back by deleting what the window set, so the object is the one it was (not holding a bound copy on itself).
    const realDate = Date.now;
    // `play(engine, from, to)` runs frames from..to of a stream already begun by `begin`.
    const live = {
      begin: () => {},
      play: (engine, from, to) => {
        let t = 0;
        performance.now = () => t;
        Date.now = () => t;
        try {
          for (let i = from; i < to; i++) {
            t = RENDER_ORIGIN_MS + (i * 1000) / FPS;
            engine.refs.drawGate.lastDraw = t;
            engine.tickFrame(null, 1 / FPS, sounds[i], settings);
          }
        } finally { delete performance.now; Date.now = realDate; }
      },
      end: () => {},
    };
    const render = {
      begin: () => beginFixedClock(FPS),
      play: (engine, from, to) => {
        const rendering = { fps: FPS, stepRate: FPS, frame: 0 };
        for (let i = from; i < to; i++) { tickFixedClock(); rendering.frame = i; engine.tickFrame(rendering, 1 / FPS, sounds[i], settings); }
      },
      end: () => endFixedClock(),
    };
    const build2 = () => { const e = make(RIG); e.tickFrame = makeTick(e.refs); return e; };

    const tickPath = {};
    const FROM = N / 2;
    const renderBranches = {
      begin: () => {},
      play: (engine, from, to) => {
        let t = 0;
        performance.now = () => t;
        Date.now = () => t;
        const rendering = { fps: FPS, stepRate: FPS, frame: 0 };
        try {
          for (let i = from; i < to; i++) {
            t = RENDER_ORIGIN_MS + (i * 1000) / FPS;
            engine.refs.drawGate.lastDraw = t; rendering.frame = i;
            engine.tickFrame(rendering, 1 / FPS, sounds[i], settings);
          }
        } finally { delete performance.now; Date.now = realDate; }
      },
      end: () => {},
    };
    const MODES = [['render', render], ['render branches', renderBranches], ['live', live]];
    /*
      Every mode is warmed before any is measured (50c-7d-4e). The three share
      `makeTick` and every collaborator, so twenty passes of one mode alone left
      whichever was measured first half-compiled: it read about 1,300 B a frame
      in whatever order the three ran (render 1,291 first, 624 last; live 1,307
      first, 625 last), and the render's "own fixed clock" bar was set at 1,600
      over that cold read, not over the clock.
    */
    for (const [, mode] of MODES) for (let k = 0; k < 20; k++) { const e = build2(); mode.begin(); try { mode.play(e, 0, N); } finally { mode.end(); } }
    for (const [name, mode] of MODES) {
      /*
        And each path warmed again right before its own window (19ak-56,
        2026-12-13). Going from one path to the next throws away optimised
        code the frame leans on (V8's --trace-deopt between the windows:
        "code dependencies" on the play functions and the frame), so the
        first window after a switch read the frame cold, its doubles boxed:
        render's branches 1,546 to 1,563 B a frame on its first try in every
        run, and in about half the runs on 7f15533 all three tries (1,352 B,
        the 50c-7d-4d line red where it reads about 615 warm); live read
        1,441 on its first try and was warm by its third. Eight passes of
        the path first read every try warm in 12 runs of 12 (render 594 to
        681, branches 600 to 668, live 624 to 699). A show runs one path for
        its whole length, so warm on its own path is what it costs.
      */
      for (let k = 0; k < 8; k++) { const e = build2(); mode.begin(); try { mode.play(e, 0, N); } finally { mode.end(); } }
      const win = await leastOf3(async () => {
        const e = build2();
        mode.begin();
        try {
          mode.play(e, 0, FROM);
          const res = await kbPerFrame([0], () => mode.play(e, FROM, N));
          return { ...res, kb: res.kb / (N - FROM) };
        } finally { mode.end(); }
      });
      /*
        The control pass: the same frames, reading the objects' own readouts as
        it goes, and counting only the frames the bytes were read over (the
        second half), so the work is shown where it was measured: what had
        happened by frame FROM is taken off the totals.
      */
      const e = build2();
      const hit = new Set(), lfo = new Set();
      let locked = 0, k = 0, fires0 = null, kicks0 = 0, melody0 = 0;
      const mwOf = () => { const m = e.refs.melodyWalkRef.current; return m.count + m.drummed + m.unpitched; };
      const base = e.tickFrame;
      e.tickFrame = (...a) => {
        const r = base(...a);
        if (k === FROM - 1) { fires0 = { ...e.fires }; kicks0 = e.refs.kickCountRef.current; melody0 = mwOf(); }
        if (k >= FROM) {
          const hs = e.refs.hitSourceRef.current, md = e.refs.modRef.current;
          hit.add(hs.value('kickHit') + hs.value('hatsHit') * 2 + hs.value('anyHit') * 4);
          lfo.add(md.value('lfo2'));
          // The frame's own time, which is the beat clock's on all three paths.
          if (e.refs.beatClockRef.current.isLocked(RENDER_ORIGIN_MS + (k * 1000) / FPS, settings.beatPrediction ?? 0)) locked++;
        }
        k++;
        return r;
      };
      mode.begin();
      try { mode.play(e, 0, N); } finally { mode.end(); }
      tickPath[name] = { B: win.kb * 1024, during: win.during, fires: { kick: e.fires.kick - fires0.kick, beat: e.fires.beat - fires0.beat }, hit: hit.size, lfo: lfo.size, melody: mwOf() - melody0, locked, kicks: e.refs.kickCountRef.current - kicks0 };
    }
    const tp = (n) => { const x = tickPath[n]; return `${n} ${x.B.toFixed(0)} B a frame, ${x.during} collections, ${x.fires.kick} kick and ${x.fires.beat} beat fires, ${x.kicks} kicks, ${x.hit} hit-source values, ${x.lfo} LFO values, ${x.melody} melody notes, ${x.locked} frames locked; the second half's frames only`; };
    const TICK_BARS = { live: TICK_BAR, 'render branches': TICK_BAR, render: RENDER_BAR };
    check(`50c-7d-4d: the frame's clocks (makeTick, every collaborator real) make under ${TICK_BAR} B a frame live (1,846 before 50c-7d-4b, about 640 after) and on a render's branches under the page's clock (1,789 before, about 610 after), and under ${RENDER_BAR} B on a render's own fixed clock (2,553 before, about 620 after, read warm: 50c-7d-4e), the sound moving the hit source, the LFO and the melody walk, the beat clock locked and the rig firing from it`,
      Object.keys(TICK_BARS).every((n) => {
        const x = tickPath[n];
        return x.during === 0 && x.B < TICK_BARS[n] && x.B > 0 && x.kicks > 3 && x.fires.kick > 0 && x.fires.beat > 0 && x.hit > 4 && x.lfo > N / 4 && x.melody > 0 && x.locked > (N - FROM) / 2;
      }),
      `${tp('render')}; ${tp('render branches')}; ${tp('live')}`);
  }
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
