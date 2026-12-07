/**
 * Whether the ear's onset detectors decide as they did, and stop making
 * garbage every frame (PLAN.md 14ab-7), with the other per-frame callers 46j
 * cleared (the bubbles, the bass press, the bar grid and the beat clock) and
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
 * for the ear, at every refresh the page draws. It is now two rings and a
 * partial sort (`select`) that finds the one element a sort would have put at
 * the middle.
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
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BassPress, squishDisc } from '../src/lib/squish.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { BeatClock } from '../src/lib/beatClock.ts';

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
  check(`the ring and the partial sort decide as the sort did, ${hz} refreshes a second`, r.diff === 0 && r.hits > 20, `${r.diff} disagreements over ${f.length} frames, ${r.hits} hits`);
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
    await build({ entryPoints: [fileURLToPath(new URL('../src/lib/bubbles.ts', import.meta.url))], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
    const { BubbleField } = await import(pathToFileURL(out).href);
    const N = 192;
    // The plate's own sampler, as speciesPoll's samplePlateVelocity: the field
    // read into the caller's pair (main's step took a returned pair, so that
    // too), a slow swirl about the middle that keeps the bubbles on the plate.
    const vx = new Float32Array(N * N), vy = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { vx[x + y * N] = -(y - N / 2) * 0.002; vy[x + y * N] = (x - N / 2) * 0.002; }
    const pair = [0, 0];
    const sample = (bx, by, out) => {
      const idx = Math.max(0, Math.min(N - 1, Math.round(bx))) + Math.max(0, Math.min(N - 1, Math.round(by))) * N;
      const o = out ?? pair;
      o[0] = vx[idx]; o[1] = vy[idx];
      return o;
    };
    /*
      Garbage is measured on optimized code: in V8's interpreter every
      intermediate double is a boxed number on the heap, so a cold function
      "makes" kilobytes the running show never does (cold, this line read
      10 KB a step on either side of 46j). The ear's lines above warm their
      detectors for ten seconds for that reason; here the class is warmed on
      forty fields of its own, and a fresh field of twelve bubbles, far enough
      apart that none merges, is measured over a hundred steps.

      Measured 2026-11-29 warm: 46j's step 16.6 KB a step for twelve bubbles
      (1.38 KB a bubble), main's before it 23.9 KB (2.0 KB). Most of what is
      left is the rest of the step (the bubbles' shapes and the liquid's
      reads), not 46j's two call sites; the bar sits between the two so the
      old sampler put back fails it, and a later 46j that clears the rest can
      lower it.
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
    check('46j: the bubbles\' step makes under 1.7 KB a bubble a step (2.0 KB before 46j), and every bubble was there and moved', s.during === 0 && perBubble < 1700 && moved,
      `${perBubble.toFixed(0)} B a bubble a step over ${n0} bubbles (${(s.kb * 1024 / 100 / 1024).toFixed(1)} KB a step), ${s.during} collections; ${left} left, moved ${moved}`);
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
    for (let k = 0; k < 6; k++) { const w = new BarGrid(); readings.forEach((r) => w.update(r, r.time)); }
    const g = await leastOf3(async () => {
      const grid = new BarGrid();
      readings.slice(0, 300).forEach((r) => grid.update(r, r.time));
      const r = await kbPerFrame(readings.slice(300), (q) => grid.update(q, q.time));
      return { ...r, period: grid.now.period, estimates: grid.estimates };
    });
    // The kicks above are every half second: 120 bpm, a period of 0.5 s.
    const period = g.period;
    check('46j: the bar grid makes under 4 KB a frame (23 KB before 46j), and it found the 120 bpm kick', g.during === 0 && g.kb < 4 && Math.abs(period - 0.5) < 0.02,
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
        50c-7c-4; barred at 3,320. Most of that is `AreaHands.step` building
        each cord's key string and act every step (about 500 B a cord),
        which is PLAN 50c-7c-6 and can lower this bar.

    The gated cords (the kick's bloom) and the heat cord are left out of the
    third line on purpose: `lay` hands each of them a closure that `disc` and
    `scatterBloom` call for every cell they touch, and with two such closures
    at one call site V8 boxes every double passed (26 KB a step for Poster's
    bass heat alone). That is PLAN 50c-7c-7; held in this line, it would
    drown the 200 B this one is about.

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
        contents: "export { makeStepMusic } from './src/engine/frame/stepMusic.ts'; export { AreaHands, isAreaCord, isPlateHand } from './src/lib/areaCords.ts'; export { PRESETS } from './src/presets.ts'; export { PRESET_AREAS } from './src/lib/plateAreas.ts';",
        resolveDir: root, loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
    });
    const { makeStepMusic, AreaHands, isAreaCord, isPlateHand, PRESETS, PRESET_AREAS } = await import(pathToFileURL(out).href);
    const poster = PRESETS.find((p) => p.id === 'poster-1969');
    const areas = PRESET_AREAS['poster-1969'];
    const following = poster.settings.sceneMappings.filter((m) => (isAreaCord(m) || isPlateHand(m)) && m.setting !== 'areaHeat' && m.mode !== 'gate' && m.threshold === undefined);
    const dyes = [0, 1, 2, 3];
    const counts = { colours: 0, pressed: 0, letUp: 0, poured: 0, melody: 0, notes: 0 };
    const zero = () => { for (const c in counts) counts[c] = 0; };
    const plates = [0, 1].map(() => ({ meanDensity: 0.25, seedMean: 0.3, seedBudget: 0.85, pressBass(_x, _y, _r, d) { if (d > 0) counts.pressed++; else counts.letUp++; } }));
    const sink = { heat() {}, paddle() {}, liquid() {}, dose() {}, dye() { counts.poured++; }, drop() { counts.poured++; } };
    // One melody drop, pushed back on the queue every step: the queue's array keeps its room, so the push makes nothing.
    const drop = { x: 0.5, y: 0.5, along: 0, pitch: 60, strength: 1, at: 0 };
    const make = (cords) => {
      const refs = {
        fluidsRef: { current: plates }, drainFrameRef: { current: 0 }, backDyesRef: { current: null },
        harmonyOf: () => dyes, areasOf: () => areas,
        areaDyeOf: (_l, _a, _s, k) => { counts.colours++; return (k ?? 0) % 6; },
        layMelodyDrop: () => { counts.melody++; },
        areaHandsRef: { current: new AreaHands() }, areaSinksRef: { current: new WeakMap(plates.map((p) => [p, sink])) },
        platesAreaRef: { current: [] }, cordMastersRef: { current: {} }, layOptsRef: { current: {} }, musicSink: (_f, b) => b,
        areaKicksRef: { current: 0 }, activeLayerRef: { current: 0 }, isActiveRef: { current: true },
        melodyQueueRef: { current: [] }, melodyLineRef: { current: null }, noteVoicesRef: { current: { slots: [] } },
        voiceDropsRef: { current: [] }, musicDropsRef: { current: [] },
      };
      return { step: makeStepMusic(refs), refs, settings: { ...poster.settings, melodyWalk: 1, sceneMappings: cords } };
    };
    // The sound, made before any window: a field written in one would be a number boxed there, the harness's garbage and not the step's.
    const N = 600;
    // Each with its `features`: a hits cord (the note's hue) reads nothing from a sound without them (sceneMap.ts), and would act on no step.
    const sounds = Array.from({ length: N + 200 }, (_, i) => ({ bass: 0.55 + 0.3 * Math.sin(i / 9), mid: 0.45 + 0.2 * Math.sin(i / 13), energy: 0.5 + 0.2 * Math.sin(i / 7), treble: 0.3, volume: 0.5, features: {} }));
    const feats = { noteClass: 0.25 };
    const ctx = { room: null, film: null, shape: null, sound: null, hits: { value: (f) => { counts.notes++; return feats[f] ?? 0; } }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0 };
    const play = (m, from, to) => {
      const q = m.refs.melodyQueueRef.current;
      for (let i = from; i < to; i++) {
        const s = sounds[i % sounds.length];
        ctx.sound = s;
        q.push(drop);
        m.step(i & 1, 1 / 120, m.settings, s, ctx, 0, false);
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

    const BAR = 3320;
    const live = await measure(following);
    const liveB = live.kb * 1024 / N;
    check(`50c-7c-5: on Poster's ${following.length} following cords the music's step makes under 3,320 B a step (3,393 before 50c-7c-5), reading the note every step, pouring, pressing the plate it plays every step and letting up the other`,
      live.during === 0 && liveB < BAR && following.length === 5 && live.poured === 3 * N && live.colours === 3 * N && live.notes === N && live.pressed === N && live.letUp === N,
      `${liveB.toFixed(0)} B a step, ${live.during} collections; ${live.poured} pours, ${live.colours} colours, ${live.notes} notes read, ${live.pressed} presses, ${live.letUp} let up`);
  }
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
