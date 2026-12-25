/**
 * Where a look's missed refreshes come from (PLAN 47p-7c-2, V1 launch set).
 *
 *   npm run framecost                       classic, chemical-clock
 *   npm run framecost -- --looks classic --seconds 20
 *   npm run framecost -- --display native                the screen's own scale, fullscreen (Retina: 2 px, HDR)
 *   npm run framecost -- --screen external               fullscreen on the projector, at its own scale
 *   npm run framecost -- --looks classic,chemical-clock --query "set=globalSpeed=0.3"   the carries at Speed 0.3 (46e-7e-2)
 *
 * The jitter run (#1279) counts the refreshes a page's requestAnimationFrame
 * missed while a look plays: on the Air, Classic 70 a minute and Chemical
 * Clock 82, Lava Lamp and Ferro Paint none. A count says that a frame was
 * late and not why. A refresh is missed in one of two ways: the page's main
 * thread was still busy when the display wanted the next frame (a JavaScript
 * frame, a garbage collection, a task between frames), or the GPU was still
 * on the last frame and Chromium held the next one back. The fix is in a
 * different place for each, so this reads both, per look, with the band
 * playing as the jitter run plays it, and without the recorder (the jitter
 * run's take numbers are mostly the recorder's; its page column is not).
 *
 * Per look, in order, so one reading does not disturb another:
 *
 *   1. quiet   `--seconds` of nothing but two hooks: every refresh stamped,
 *              and each requestAnimationFrame callback the app asks for
 *              timed (its main-thread cost a frame). The misses, the frames
 *              before each, and what the callbacks cost on those frames
 *              against the rest. Long animation frames (Chromium's own
 *              report of a frame over 50 ms, with the scripts in it) beside.
 *   2. passes  the GPU's own timestamps per pass, once a second for ten
 *              seconds (the governor's profilers, `?debug`), and the grid,
 *              step rate and frame cost the governor is holding.
 *   3. stages  the same with the solver timed stage by stage (`?stages`'s
 *              split, `stageTimings(true)`): which of a step's dispatches
 *              is the cost.
 *   4. trace   a Chromium trace of a few seconds: the main thread's tasks
 *              and the garbage collector's, laid against the misses, so a
 *              frame lost to a task between frames (a buffer read back, a
 *              timer) shows as that task.
 *
 * It measures and does not gate. Mac only, headed (a headless Chromium paces
 * requestAnimationFrame by its own timer), under `maclock` on the Air.
 * Writes `<out>/framecost.json` and prints the summary.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchChromium, port } from './chromium.mjs';
import { contextOptions, displayOptions, fillScreen, launchOptions, openDisplayPage, placeWindow, readDisplay, readMacDisplays } from './display.mjs';
import { engineQuery } from './frame.mjs';
import { AUTOPLAY, withBand, untilRunning, recordTake } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = name => argv.includes(`--${name}`);
const SECONDS = Number(arg('seconds', 30));
const TRACE_SECONDS = Number(arg('trace-seconds', 6));
// Lava Lamp is on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n): a show cannot reach it, and the app opened on it plays its stand-in, so the default no longer names it.
const LOOKS = arg('looks', 'classic,chemical-clock').split(',').map(s => s.trim()).filter(Boolean);
const EXTRA = arg('query', '');
/*
  The page: the old 1440×900 at one pixel, or (`--display native`, `--screen
  internal|external|<label words>`) the screen's own scale, fullscreen on the
  screen asked for, every row naming its display (scripts/display.mjs, PLAN
  47p-7c-2q: the owner's Retina panel at two pixels, 120 Hz and HDR, and the
  4K60 projector, which the old page never measured).
*/
const DISPLAY = (() => { try { return displayOptions(argv); } catch (e) { console.error(e.message); process.exit(2); } })();
const HEADED = !has('headless');
/** Also play the look through the Record button, as the jitter run does (its page-missed column was read while recording). */
const RECORD = !has('no-record');
const ALLPASSES = Number(arg('allpasses', 8));
/** Seconds to let the governor settle after the show runs, before the quiet window (unpinned runs: it moves in the first ten or so). */
const SETTLE = Number(arg('settle', 0));
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'tree'; } })();
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'cg-scratch', 'framecost', `${new Date().toISOString().slice(0, 10)}-${sha}`)));
fs.mkdirSync(OUT, { recursive: true });

const n1 = x => (Number.isFinite(x) ? x.toFixed(1) : '–');
const n2 = x => (Number.isFinite(x) ? x.toFixed(2) : '–');
const pct = (a, q) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

/*
  The two hooks, installed before the app's own code runs. The stamp tick is
  registered on the original requestAnimationFrame so it is not counted as
  the app's; every other callback is wrapped and its run time added to the
  frame it ran in (keyed by the frame's timestamp, which all callbacks of one
  frame share).
*/
const HOOKS = () => {
  const raf = window.requestAnimationFrame.bind(window);
  const stamps = [];
  const cost = new Map();
  window.__fc = { stamps, cost, on: true };
  const tick = t => { if (window.__fc.on) stamps.push(t); raf(tick); };
  raf(tick);
  window.requestAnimationFrame = cb => raf(t => {
    const t0 = performance.now();
    window.__fc.cur = t;
    try { cb(t); } finally {
      if (window.__fc.on) cost.set(t, (cost.get(t) ?? 0) + (performance.now() - t0));
    }
  });
  /*
    When each frame's GPU work finished (PLAN 47p-7c-2f). A run of Classic
    misses about none or about 600 refreshes a minute, whatever is set, and
    in a missing run Chromium's GPU thread is busy waiting for commands to be
    scheduled while the page's own CPU is the lowest: the GPU, not the main
    thread, holds the frame. So every command buffer is tagged with its
    encoder's label ('step' is a solver step, fluid.ts; 'frame' the picture,
    stage.ts), and when a 'frame' is submitted the queue is asked when it
    has done everything so far. done - submit is how long the GPU took to
    clear this frame and whatever was queued before it; with the step flag
    it says whether a stepping frame overflows a refresh where a drawing
    one does not, and in which kind of run. A step sent after its frame's
    picture (`stepAfterDraw`, 47p-7c-2g-4) belongs to that frame and not to
    the next one: `after` is how long after the picture it went, and `all`
    how long from the picture's submit until the GPU had done both.
  */
  const label = new WeakMap();
  window.__fc.gpu = [];
  window.__fc.cur = 0;
  let stepAt = 0;
  if (typeof GPUQueue !== 'undefined') {
  const fin = GPUCommandEncoder.prototype.finish;
  GPUCommandEncoder.prototype.finish = function (d) { const cb = fin.call(this, d); label.set(cb, this.label); return cb; };
  const sub = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (cbs) {
    const r = sub.call(this, cbs);
    if (!window.__fc.on) return r;
    const t = performance.now();
    for (const cb of cbs) {
      const l = label.get(cb);
      if (l === 'step') {
        const last = window.__fc.gpu.at(-1);
        if (last && last.f === window.__fc.cur) {
          last.after = +(t - last.sub).toFixed(2);
          this.onSubmittedWorkDone().then(() => { last.all = +(performance.now() - last.sub).toFixed(2); });
        } else stepAt = t;
      }
      else if (l === 'frame') {
        const row = { f: window.__fc.cur, sub: t, step: stepAt ? +(t - stepAt).toFixed(2) : -1, done: 0 };
        stepAt = 0;
        window.__fc.gpu.push(row);
        this.onSubmittedWorkDone().then(() => { row.done = +(performance.now() - t).toFixed(2); });
      }
    }
    return r;
  };
  }
  window.__fc.loaf = [];
  try {
    new PerformanceObserver(list => {
      if (!window.__fc.on) return;
      for (const e of list.getEntries()) window.__fc.loaf.push({ t: e.startTime, ms: e.duration, blocking: e.blockingDuration, render: e.renderStart ? e.startTime + e.duration - e.renderStart : 0, scripts: (e.scripts ?? []).map(s => ({ ms: s.duration, fn: s.sourceFunctionName, src: (s.sourceURL ?? '').split('/').pop(), inv: s.invoker })) });
    }).observe({ type: 'long-animation-frame', buffered: false });
  } catch { /* not in this Chromium */ }
};


/*
  Every GPU pass timed, unsmoothed (phase 6, `allpasses`). The app's own
  profilers time the passes they label and smooth them over about ten frames,
  so a cost that lands on one step in two, or on the passes nobody labelled
  (the deltas a step lays before it, the splats, the reads), is either spread
  thin or not seen. This puts a timestamp pair on every compute and render
  pass that does not already carry one, resolves them in the pass's own
  command buffer, and reads them back once that buffer is submitted. Off
  until `window.__pp.on` is set, so the other phases run the app untouched.
*/
const PASSPROF = () => {
  const P = { on: false, rows: [], sets: new WeakMap(), byCb: new WeakMap(), lost: 0 };
  window.__pp = P;
  const origCE = GPUDevice.prototype.createCommandEncoder;
  GPUDevice.prototype.createCommandEncoder = function (desc) {
    const enc = origCE.call(this, desc);
    if (!P.on || !this.features.has('timestamp-query')) return enc;
    const dev = this;
    let st = P.sets.get(dev);
    if (!st) { st = { qs: dev.createQuerySet({ type: 'timestamp', count: 4096 }), next: 0 }; P.sets.set(dev, st); }
    const used = [];
    const elabel = desc?.label ?? '';
    const wrap = orig => function (d) {
      d = d ?? {};
      // With P.steal (a pinned rung: no governor to mislead) the app's own timed passes are timed here too, so the step is seen per step.
      if (!d.timestampWrites || P.steal) {
        if (st.next + 2 > 4096) st.next = 0;
        const i = st.next; st.next += 2;
        used.push({ i, label: `${d.timestampWrites ? '*' : ''}${d.label ?? ''} @ ${elabel}` });
        d = { ...d, timestampWrites: { querySet: st.qs, beginningOfPassWriteIndex: i, endOfPassWriteIndex: i + 1 } };
      }
      return orig.call(enc, d);
    };
    enc.beginComputePass = wrap(enc.beginComputePass);
    enc.beginRenderPass = wrap(enc.beginRenderPass);
    const fin = enc.finish;
    enc.finish = function (d) {
      let job = null;
      if (used.length) {
        try {
          const n = used.length * 2;
          const res = dev.createBuffer({ size: n * 8, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
          const rd = dev.createBuffer({ size: n * 8, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
          // The pairs may not be contiguous (the ring wraps): resolve each pair to its own slot.
          used.forEach((u, k) => enc.resolveQuerySet(st.qs, u.i, 2, res, k * 16));
          enc.copyBufferToBuffer(res, 0, rd, 0, n * 8);
          job = { res, rd, used: used.slice(), t: performance.now() };
        } catch { P.lost++; }
      }
      const cb = fin.call(enc, d);
      if (job) P.byCb.set(cb, job);
      return cb;
    };
    return enc;
  };
  const origSubmit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (cbs) {
    const r = origSubmit.call(this, cbs);
    for (const cb of cbs) {
      const job = P.byCb.get(cb);
      if (!job) continue;
      P.byCb.delete(cb);
      job.rd.mapAsync(GPUMapMode.READ).then(() => {
        const a = new BigInt64Array(job.rd.getMappedRange());
        job.used.forEach((u, k) => { const ms = Number(a[2 * k + 1] - a[2 * k]) / 1e6; if (ms >= 0 && ms < 1000) P.rows.push([job.t, u.label, ms]); });
        job.rd.unmap(); job.rd.destroy(); job.res.destroy();
      }).catch(() => { P.lost++; });
    }
    return r;
  };
};

/** The injected passes by label: ms a second of wall clock, how often, the worst single one. */
function passRead(rows, seconds) {
  const by = new Map();
  for (const [, label, ms] of rows) {
    const k = label.replace(/\d+/g, '#');
    const e = by.get(k) ?? { n: 0, ms: 0, max: 0 };
    e.n++; e.ms += ms; e.max = Math.max(e.max, ms);
    by.set(k, e);
  }
  return [...by.entries()].map(([label, e]) => ({ label, perSec: e.ms / seconds, n: e.n, max: e.max })).sort((a, b) => b.perSec - a.perSec);
}

/** The quiet window: misses from the stamps, and the app's callback cost on each frame. */
function quietRead(stamps, cost) {
  const d = [];
  for (let i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
  const period = pct(d, 0.5);
  const missAt = [];
  let missed = 0;
  for (let i = 1; i < stamps.length; i++) {
    const x = stamps[i] - stamps[i - 1];
    if (x >= 1.5 * period) { missed += Math.round(x / period) - 1; missAt.push({ i, t: stamps[i - 1], gap: x }); }
  }
  const costs = stamps.map(t => cost.get(t) ?? 0);
  // The frame that ran long is the one *before* the gap: its callbacks (or the GPU's work on it) held the next refresh.
  const before = missAt.map(m => costs[m.i - 1]);
  const missSet = new Set(missAt.map(m => m.i - 1));
  const rest = costs.filter((_, i) => !missSet.has(i));
  const seconds = (stamps[stamps.length - 1] - stamps[0]) / 1000;
  const spacing = [];
  for (let i = 1; i < missAt.length; i++) spacing.push((missAt[i].t - missAt[i - 1].t) / 1000);
  return {
    seconds, hz: 1000 / period, refreshes: stamps.length, missed, perMin: missed / seconds * 60,
    cbMs: { p50: pct(rest, 0.5), p90: pct(rest, 0.9), p99: pct(rest, 0.99), max: Math.max(...rest, 0) },
    cbBeforeMiss: { p50: pct(before, 0.5), p90: pct(before, 0.9), max: Math.max(...before, 0) },
    overBudget: costs.filter(c => c > period * 0.8).length,
    missGaps: missAt.map(m => +m.gap.toFixed(1)),
    missTimes: missAt.map(m => +((m.t - stamps[0]) / 1000).toFixed(3)),
    spacing: { p10: pct(spacing, 0.1), p50: pct(spacing, 0.5), p90: pct(spacing, 0.9) },
  };
}

/**
 * Each frame's GPU completion, split by whether a step was submitted before
 * it, and on the frames before a miss against the rest (PLAN 47p-7c-2f).
 * `done` is submit to onSubmittedWorkDone in ms; a frame whose promise had
 * not settled when the window closed is left out and counted.
 */
function gpuRead(rows, stamps) {
  const d = [];
  for (let i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
  const period = pct(d, 0.5);
  const beforeMiss = new Set();
  for (let i = 1; i < stamps.length; i++) if (stamps[i] - stamps[i - 1] >= 1.5 * period) beforeMiss.add(stamps[i - 1]);
  const ok = rows.filter(r => r.done > 0);
  const sum = a => ({ n: a.length, p50: pct(a, 0.5), p90: pct(a, 0.9), p99: pct(a, 0.99), max: Math.max(0, ...a), overRefresh: a.filter(x => x > period).length });
  const step = ok.filter(r => r.step >= 0).map(r => r.done);
  const split = ok.filter(r => r.after !== undefined);
  const draw = ok.filter(r => r.step < 0 && r.after === undefined).map(r => r.done);
  const miss = ok.filter(r => beforeMiss.has(r.f));
  return {
    period, unsettled: rows.length - ok.length, framesWithGpu: rows.length,
    stepFrames: sum(step), drawFrames: sum(draw),
    splitFrames: sum(split.map(r => r.done)), splitAll: sum(split.map(r => r.all).filter(x => x > 0)),
    beforeMiss: { ...sum(miss.map(r => r.done)), withStep: miss.filter(r => r.step >= 0).length },
    // A second frame submitted inside one refresh callback is the loop catching up; none are expected at 30 steps on 60 Hz.
    framesPerRaf: rows.length / Math.max(1, new Set(rows.map(r => r.f)).size),
  };
}

/*
  The machine around the page, sampled from node while the quiet window runs
  (macOS only): the whole GPU's utilisation from the accelerator's own
  statistics (`ioreg`, no root needed; counts every process's work, so a
  busy GPU with our frames unchanged is someone else's load or a lower
  clock), the processes using the most CPU, and power and thermal state.
*/
function sysSample() {
  if (process.platform !== 'darwin') return null;
  const run = c => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).toString(); } catch { return ''; } };
  const io = run('ioreg -r -d 1 -w 0 -c IOAccelerator');
  const num = k => { const m = io.match(new RegExp(`"${k}"=(\\d+)`)); return m ? Number(m[1]) : null; };
  return { t: Date.now(), device: num('Device Utilization %'), renderer: num('Renderer Utilization %'), tiler: num('Tiler Utilization %') };
}
function sysOnce() {
  if (process.platform !== 'darwin') return null;
  const run = c => { try { return execSync(c, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).toString(); } catch { return ''; } };
  return {
    batt: run('pmset -g batt').split('\n').slice(0, 2).join(' ').replace(/\s+/g, ' ').trim(),
    therm: run('pmset -g therm').replace(/\s+/g, ' ').trim().slice(0, 200),
    top: run('ps -Ao pcpu=,comm= -r').split('\n').slice(0, 10).map(l => l.trim().replace(/^(\S+)\s+.*\/([^/]+)$/, '$1 $2')).filter(Boolean),
  };
}

/** A trace's main-thread story: top-level tasks, GC, and what ran across each missed refresh. */
function traceRead(events, stamps) {
  const byName = new Map();
  for (const e of events) if (e.name === 'thread_name') byName.set(`${e.pid}:${e.tid}`, e.args?.name);
  const main = events.filter(e => byName.get(`${e.pid}:${e.tid}`) === 'CrRendererMain');
  const mainPid = main[0]?.pid;
  const mainTid = main[0]?.tid;
  const onMain = events.filter(e => e.pid === mainPid && e.tid === mainTid && e.ph === 'X' && e.dur);
  // Chromium names a top-level task one of two ways by version, and can nest one in the other: take the outermost.
  const taskName = onMain.some(e => e.name === 'ThreadControllerImpl::RunTask') ? 'ThreadControllerImpl::RunTask' : 'RunTask';
  const tasks = [];
  for (const e of onMain.filter(x => x.name === taskName).sort((a, b) => a.ts - b.ts || b.dur - a.dur)) {
    const p = tasks[tasks.length - 1];
    if (!p || e.ts >= p.ts + p.dur) tasks.push(e);
  }
  const gc = onMain.filter(e => /^(MajorGC|MinorGC|V8\.GC_|BlinkGC|V8\.GCScavenger|V8\.GCFinalizeMC|V8\.GCIncrementalMarking)/.test(e.name) || e.name === 'MajorGC' || e.name === 'MinorGC');
  // Children by name inside long tasks, to say what a long task was.
  const longTasks = tasks.filter(e => e.dur > 8000).map(t => {
    const inner = onMain.filter(e => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e.dur > 1000);
    const top = new Map();
    for (const e of inner) {
      const k = e.name === 'FunctionCall' ? `FunctionCall ${e.args?.data?.functionName || ''} ${(e.args?.data?.url || '').split('/').pop()}` : e.name;
      top.set(k, Math.max(top.get(k) ?? 0, e.dur / 1000));
    }
    return { ts: t.ts, ms: t.dur / 1000, inside: [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(1)}`) };
  });
  const gcMs = gc.reduce((s, e) => s + e.dur / 1000, 0);
  const gpuThreads = [...byName.entries()].filter(([, n]) => /CrGpuMain|VizCompositorThread|GpuMain/.test(n ?? ''));
  const gpuBusy = {};
  for (const [key, n] of gpuThreads) {
    const [pid, tid] = key.split(':').map(Number);
    const ev = events.filter(e => e.pid === pid && e.tid === tid && e.ph === 'X' && e.dur && e.name === taskName);
    const total = ev.reduce((s, e) => s + e.dur / 1000, 0);
    const span = ev.length ? (ev[ev.length - 1].ts - ev[0].ts) / 1000 : 0;
    // What the thread spent its time on, by event name (nested events count in each of their parents' names too: read the order).
    const named = new Map();
    for (const e of events) if (e.pid === pid && e.tid === tid && e.ph === 'X' && e.dur && e.name !== taskName) named.set(e.name, (named.get(e.name) ?? 0) + e.dur / 1000);
    gpuBusy[n] = { tasks: ev.length, busyShare: span ? +(total / span).toFixed(3) : 0, p99: n2(pct(ev.map(e => e.dur / 1000), 0.99)), max: n2(Math.max(0, ...ev.map(e => e.dur / 1000))), top: [...named.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${(v / (span || 1) * 1000).toFixed(1)}ms/s`) };
  }
  return {
    mainTasks: tasks.length, mainTaskP99: pct(tasks.map(e => e.dur / 1000), 0.99), mainTaskMax: Math.max(0, ...tasks.map(e => e.dur / 1000)),
    gcCount: gc.length, gcMs, gcMax: Math.max(0, ...gc.map(e => e.dur / 1000)),
    longTasks: longTasks.slice(0, 12), gpuBusy,
  };
}

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
if (!has('no-build')) execSync('npm run build', { stdio: 'inherit' });
const PORT = port(4372, 'FRAMECOST_PORT');
const { stop } = await startPreviewServer(PORT);
const launchOpts = { args: [AUTOPLAY], headless: !HEADED, ...launchOptions(DISPLAY) };
const browser = DISPLAY.display === 'native' && HEADED ? null : await launchChromium(chromium, launchOpts);
const report = { sha, at: new Date().toISOString(), platform: `${process.platform} ${os.arch()}`, headed: HEADED, query: EXTRA, display: DISPLAY, macDisplays: readMacDisplays(), looks: [] };
for (const d of report.macDisplays) console.log(`macOS display: ${d.name}${d.internal ? ' (built in)' : ''}${d.main ? ' (main)' : ''}: ${d.pixels ?? '?'} px, looks like ${d.looksLike ?? '?'}, ${d.hz ?? '?'} Hz${d.hdr ? `, HDR ${d.hdr}` : ''}${d.mirror ? ', mirrored' : ''}`);
try {
  for (const look of LOOKS) {
    const row = { look, problems: [] };
    report.looks.push(row);
    const session = await openDisplayPage(browser, chromium, launchOpts, { ...contextOptions(DISPLAY), acceptDownloads: true }, DISPLAY);
    const { context, page } = session;
    try {
      page.on('pageerror', e => row.problems.push(`page error: ${e.message.slice(0, 120)}`));
      await withBand(page);
      await page.addInitScript(HOOKS);
      await page.addInitScript(PASSPROF);
      row.placed = await placeWindow(context, page, `http://localhost:${PORT}`, DISPLAY);
      if (row.placed?.problem) row.problems.push(row.placed.problem);
      await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${encodeURIComponent(look)}&seed=1${engineQuery()}${EXTRA ? `&${EXTRA}` : ''}`, { waitUntil: 'load' });
      const unfilled = await fillScreen(context, page, DISPLAY);
      if (unfilled) row.problems.push(unfilled);
      await page.waitForTimeout(9000);
      const running = await untilRunning(page);
      // Kept, and printed with the look, because how long the engine took to
      // run steadily is itself a reading (PLAN 50c-2j): 50c-2f's Mac need
      // asked for it under `engine=worker`, and only pass or fail came out.
      // `waited` counts from this call, after the 9 s above, and stops at
      // untilRunning's 11 s settle unless it saw a 3 s gap first, so a healthy
      // start reads about 11 s. Compare two runs by it, not as a start time.
      row.running = running;
      if (!running.ok) row.problems.push('the show never ran steadily');
      if (SETTLE > 0) await page.waitForTimeout(SETTLE * 1000);
      const snap = () => page.evaluate(() => {
        const d = window.chromaglassDebug?.();
        if (!d) return null;
        const s = d.status ?? {};
        const g = d.webgpu ?? {};
        const sv = d.solver?.();
        return {
          label: s.label, grid: s.grid, dpr: s.dpr, stepRate: s.stepRate, stepsPerSec: s.stepsPerSec, frameMs: s.frameMs, simMs: s.simMs, otherMs: s.otherMs, layers: s.layers,
          gpuPasses: s.gpuPasses ?? null, cpuMs: g.cpuMs, gpu: g.label, timestamps: g.timestamps,
          stage: g.timings ?? null, solver: g.solver ?? null,
          stepFrames: sv?.stepFrames, late: sv?.lateStepFrames, drawGate: d.drawGate,
        };
      });
      row.start = await snap();

      // 1. quiet
      await page.evaluate(() => { window.__fc.stamps.length = 0; window.__fc.cost.clear(); window.__fc.loaf.length = 0; if (window.__fc.gpu) window.__fc.gpu.length = 0; });
      row.display = await readDisplay(page, row.placed);
      row.screen = await page.evaluate(() => ({ hdr: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches, dpr: devicePixelRatio, w: innerWidth, h: innerHeight, x: screenX, y: screenY, screenW: screen.width, screenH: screen.height, hidden: document.hidden, focus: document.hasFocus() }));
      row.sysBefore = sysOnce();
      row.sys = [];
      const sysTimer = process.platform === 'darwin' ? setInterval(() => { const x = sysSample(); if (x) row.sys.push(x); }, 1000) : null;
      row.timeline = [];
      const lite = () => page.evaluate(() => { const s = window.chromaglassDebug?.()?.status ?? {}; return { t: performance.now(), grid: s.grid, dpr: s.dpr, stepRate: s.stepRate, frameMs: +(s.frameMs ?? 0).toFixed(2), simMs: +(s.simMs ?? 0).toFixed(2), lagMs: +(s.gpuLagMs ?? 0).toFixed(1), workMs: +(s.workMs ?? 0).toFixed(1), moves: s.moves ?? [], carryCapped: s.carryCapped ?? null, carryPeak: s.carryPeak ?? null, carryAt: s.carryPeakAt ? { grid: s.carryPeakAt.grid, axis: s.carryPeakAt.axis, r: +s.carryPeakAt.r.toFixed(2), courant: +s.carryPeakAt.courant.toFixed(2), gap: +s.carryPeakAt.gap.toFixed(2), rate: +s.carryPeakAt.rate.toFixed(3), edge: s.carryPeakAt.edge } : null }; });
      for (let t = 0; t < SECONDS; t += 5) { await page.waitForTimeout(Math.min(5, SECONDS - t) * 1000); row.timeline.push(await lite()); }
      if (sysTimer) clearInterval(sysTimer);
      row.sysAfter = sysOnce();
      const q = await page.evaluate(async () => { window.__fc.on = false; await new Promise(r => setTimeout(r, 300)); return { stamps: [...window.__fc.stamps], cost: [...window.__fc.cost.entries()], loaf: window.__fc.loaf.slice(0, 40), gpu: (window.__fc.gpu ?? []).map(r => ({ ...r })) }; });
      row.quiet = quietRead(q.stamps, new Map(q.cost));
      row.gpuDone = q.gpu.length ? gpuRead(q.gpu, q.stamps) : null;
      if (has('keep-frames')) fs.writeFileSync(path.join(OUT, `${look}.frames.json`), JSON.stringify({ stamps: q.stamps, cost: q.cost, gpu: q.gpu }));
      row.loaf = q.loaf;
      const mid = await snap();
      row.steps = mid && row.start ? { frames: mid.stepFrames.map((v, i) => v - (row.start.stepFrames?.[i] ?? 0)), late: mid.late - row.start.late } : null;

      // 2. passes, once a second
      row.passes = [];
      for (let i = 0; i < 10; i++) { await page.waitForTimeout(1000); row.passes.push(await snap()); }

      // 3. stages
      await page.evaluate(() => window.chromaglassDebug?.()?.webgpu?.stageTimings?.(true));
      await page.waitForTimeout(2000);
      row.stages = [];
      for (let i = 0; i < 6; i++) { await page.waitForTimeout(1000); row.stages.push(await snap()); }
      await page.evaluate(() => window.chromaglassDebug?.()?.webgpu?.stageTimings?.(false));
      await page.waitForTimeout(1500);

      // 6. every pass, unsmoothed (the app's labelled passes keep their own timestamps and are read from its profiler above)
      if (ALLPASSES > 0) {
        await page.evaluate((steal) => { window.__pp.rows.length = 0; window.__pp.steal = steal; window.__pp.on = true; }, /(^|&)rung=/.test(EXTRA));
        await page.waitForTimeout(ALLPASSES * 1000);
        const pp = await page.evaluate(async () => { window.__pp.on = false; await new Promise(r => setTimeout(r, 500)); return { rows: window.__pp.rows.splice(0), lost: window.__pp.lost }; });
        row.allpasses = { seconds: ALLPASSES, lost: pp.lost, passes: passRead(pp.rows, ALLPASSES) };
      }

      // 4. trace
      const traced = async (seconds) => {
        const cdp = await context.newCDPSession(page);
        const events = [];
        cdp.on('Tracing.dataCollected', p => { for (const e of p.value) events.push(e); });
        const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
        await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'toplevel', 'gpu', 'blink.user_timing', '__metadata'], recordMode: 'recordContinuously' } });
        await page.waitForTimeout(seconds * 1000);
        await cdp.send('Tracing.end');
        await done;
        await cdp.detach().catch(() => {});
        return events;
      };
      if (TRACE_SECONDS > 0) {
        await page.evaluate(() => { window.__fc.stamps.length = 0; window.__fc.cost.clear(); window.__fc.on = true; });
        const events = await traced(TRACE_SECONDS);
        const t = await page.evaluate(() => { window.__fc.on = false; return [...window.__fc.stamps]; });
        row.traceQuiet = quietRead(t, new Map());
        row.trace = traceRead(events, t);
        if (has('keep-trace')) fs.writeFileSync(path.join(OUT, `${look}.trace.json`), JSON.stringify({ traceEvents: events }));
      }

      // 5. the same while the Record button records (the jitter run's condition), with a trace inside the take
      if (RECORD) {
        await page.evaluate(() => { window.__fc.stamps.length = 0; window.__fc.cost.clear(); window.__fc.loaf.length = 0; window.__fc.on = true; });
        const recTimeline = [];
        const take = path.join(OUT, `${look}.webm`);
        const sampler = (async () => {
          await page.waitForTimeout(3000);
          const events = TRACE_SECONDS > 0 ? await traced(TRACE_SECONDS) : [];
          for (let t = 3 + TRACE_SECONDS; t < SECONDS - 2; t += 5) { await page.waitForTimeout(5000); recTimeline.push(await lite()); }
          return events;
        })();
        const got = await recordTake(page, SECONDS, take);
        const events = await sampler;
        if (!got.ok) row.problems.push(`record: ${got.reason}`);
        const r = await page.evaluate(() => { window.__fc.on = false; return { stamps: [...window.__fc.stamps], cost: [...window.__fc.cost.entries()], loaf: window.__fc.loaf.slice(0, 40) }; });
        // Leave out the palette's open and close at either end of the take (2 s each).
        const s0 = r.stamps[0] ?? 0;
        const inner = r.stamps.filter(t => t > s0 + 2000 && t < s0 + (SECONDS - 0.5) * 1000);
        row.record = { ...quietRead(inner, new Map(r.cost)), timeline: recTimeline, loaf: r.loaf, trace: events.length ? traceRead(events, inner) : null, after: await snap() };
        if (!has('keep-takes')) fs.rmSync(take, { force: true });
      }
    } catch (e) {
      row.problems.push(`failed: ${String(e.message).split('\n')[0]}`);
    } finally { await session.close(); }

    // Summary
    const q = row.quiet;
    const last = row.passes?.at(-1);
    console.log(`\n== ${look} ==  ${last?.label ?? row.start?.label ?? '?'}  grid ${last?.grid} dpr ${last?.dpr} stepRate ${last?.stepRate} sps ${n1(last?.stepsPerSec)} frameMs ${n2(last?.frameMs)} simMs ${n2(last?.simMs)} otherMs ${n2(last?.otherMs)} cpuMs ${n2(last?.cpuMs)}`);
    const run = row.running;
    if (run) console.log(`start: ${run.ok ? 'steady' : 'NEVER steady'} after ${n1(run.waited)} s of waiting (from 9 s after the screen was filled), longest gap with no beat ${n2(run.gap)} s${run.why ? `; ${run.why}` : ''}`);
    if (q) {
      console.log(`quiet ${n1(q.seconds)} s at ${n1(q.hz)} Hz: missed ${q.missed} (${n1(q.perMin)}/min); gaps ${q.missGaps.slice(0, 16).join(' ')}`);
      console.log(`  app rAF ms/frame: p50 ${n2(q.cbMs.p50)} p90 ${n2(q.cbMs.p90)} p99 ${n2(q.cbMs.p99)} max ${n2(q.cbMs.max)}; on the frame before a miss p50 ${n2(q.cbBeforeMiss.p50)} p90 ${n2(q.cbBeforeMiss.p90)} max ${n2(q.cbBeforeMiss.max)}; frames over 80% of a refresh ${q.overBudget}`);
      console.log(`  miss spacing s: p10 ${n2(q.spacing.p10)} p50 ${n2(q.spacing.p50)} p90 ${n2(q.spacing.p90)}; at ${q.missTimes.slice(0, 20).join(' ')}`);
    }
    const gd = row.gpuDone;
    const gs = x => `n ${x.n} p50 ${n2(x.p50)} p90 ${n2(x.p90)} p99 ${n2(x.p99)} max ${n2(x.max)} over a refresh ${x.overRefresh}`;
    if (gd) console.log(`  GPU done after submit, ms: stepping frames ${gs(gd.stepFrames)} | drawing frames ${gs(gd.drawFrames)} | before a miss ${gs(gd.beforeMiss)} (with a step ${gd.beforeMiss.withStep}); frames/rAF ${n2(gd.framesPerRaf)} unsettled ${gd.unsettled}`);
    if (gd?.splitFrames.n) console.log(`  the step sent after the picture: picture done ${gs(gd.splitFrames)} | picture and step done ${gs(gd.splitAll)}`);
    if (row.sys?.length) {
      const ut = k => row.sys.map(x => x[k]).filter(Number.isFinite);
      console.log(`  whole GPU % (ioreg, 1/s): device p50 ${pct(ut('device'), 0.5)} max ${Math.max(0, ...ut('device'))}; renderer p50 ${pct(ut('renderer'), 0.5)}; tiler p50 ${pct(ut('tiler'), 0.5)}`);
    }
    console.log(`  display ${row.display?.name ?? 'not read'}`);
    if (row.screen) console.log(`  screen ${JSON.stringify(row.screen)}`);
    if (row.sysBefore) console.log(`  power ${row.sysBefore.batt}; top CPU before: ${row.sysBefore.top.slice(0, 6).join(', ')}; after: ${row.sysAfter?.top.slice(0, 6).join(', ')}`);
    if (row.steps) console.log(`  step frames [0,1,2,3+]: ${row.steps.frames.join(',')} late ${row.steps.late}`);
    if (row.loaf?.length) console.log(`  long animation frames: ${row.loaf.length}; ${row.loaf.slice(0, 5).map(l => `${n1(l.ms)} ms (render ${n1(l.render)}) [${l.scripts.slice(0, 3).map(s => `${s.fn || s.inv} ${n1(s.ms)}`).join(', ')}]`).join(' | ')}`);
    const lp = last?.gpuPasses;
    if (lp?.length) console.log(`  GPU passes ms/frame (total ${n2(lp.reduce((s, p) => s + p.ms, 0))}): ${lp.slice(0, 14).map(p => `${p.label} ${n2(p.ms)}`).join(', ')}`);
    else if (last) console.log(`  GPU timings: stage ${JSON.stringify(last.stage)} solver ${JSON.stringify(last.solver)}`);
    const ls = row.stages?.at(-1);
    if (ls?.solver) console.log(`  solver stages ms/step: ${ls.solver.map((m, i) => m ? `L${i + 1} ` + Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${n2(v)}`).join(', ') : '').join(' | ')}`);
    if (row.trace) {
      const t = row.trace;
      console.log(`  trace ${TRACE_SECONDS} s: missed ${row.traceQuiet?.missed}; main tasks p99 ${n2(t.mainTaskP99)} max ${n2(t.mainTaskMax)}; GC ${t.gcCount} events ${n1(t.gcMs)} ms max ${n2(t.gcMax)}; gpu threads ${JSON.stringify(t.gpuBusy)}`);
      for (const l of t.longTasks.slice(0, 6)) console.log(`    long task ${n1(l.ms)} ms: ${l.inside.join('; ')}`);
    }
    if (row.allpasses) console.log(`  every unlabelled pass, ${row.allpasses.seconds} s (ms a second, count, worst): ${row.allpasses.passes.slice(0, 16).map(p => `${p.label} ${n1(p.perSec)} ×${p.n} ≤${n1(p.max)}`).join(' | ')}${row.allpasses.lost ? ` (lost ${row.allpasses.lost})` : ''}`);
    if (row.timeline?.length) console.log(`  governor (quiet, every 5 s, grid/steps/frame ms/GPU lag ms/GPU work ms): ${row.timeline.map(t => `${t.grid}²/${t.stepRate}/${t.frameMs}/${t.lagMs ?? '–'}/${t.workMs ?? '–'}`).join(' ')}`);
    // Every move the governor made, from its own log: the five-second reads above miss a move and the move back.
    const moves = row.timeline?.at(-1)?.moves ?? [];
    if (moves.length) console.log(`  governor moves: ${moves.join(' | ')}`);
    // The carries at the substeps' cap (PLAN 46e-7e-2, 53-2). Speed 0.3 asks
    // the thin gap's carries for faster faces, and at a step rate of thirty
    // each step is twice as long, so a face crosses twice the cells a step:
    // the question owed on the Air at 384² thirty is whether that costs the
    // grid a rung, and how often. The watch's capped count is cumulative
    // (carryWatch.ts `capped`), so the quiet run's share is the last read
    // less the first; each five-second read where it rose and the grid or the
    // rate fell beside it is a move the cap may have cost, and the
    // governor's own log names the moves it made for the carries (`carry`).
    // Its peak is grids a second, fading; times the held grid over the held
    // rate it is the cells a step the carries were asked, to set against the
    // cap's 13.2 (`capAt` in src/lib/carryWatch.ts for the grids above it).
    const tl = row.timeline ?? [];
    const capped = tl.map(t => t.carryCapped).filter(Number.isFinite);
    if (capped.length) {
      const grew = capped.at(-1) - capped[0];
      const mins = tl.length > 1 ? (tl.at(-1).t - tl[0].t) / 60000 : 0;
      let costly = 0, drops = 0;
      for (let i = 1; i < tl.length; i++) {
        const fell = tl[i].grid < tl[i - 1].grid || tl[i].stepRate < tl[i - 1].stepRate;
        if (!fell) continue;
        drops++;
        if ((tl[i].carryCapped ?? 0) > (tl[i - 1].carryCapped ?? 0)) costly++;
      }
      const lt = tl.at(-1);
      const peak = Math.max(0, ...tl.map(t => t.carryPeak ?? 0));
      const cells = lt.grid && lt.stepRate ? peak * lt.grid / lt.stepRate : null;
      const forCarry = moves.filter(m => / carry /.test(m)).length;
      const at = lt.carryAt;
      console.log(`  carries (quiet): capped steps ${capped[0]} → ${capped.at(-1)} (+${grew}${mins > 0 ? `, ${n1(grew / mins)}/min` : ''}); peak ${n2(peak)} grids/s = ${cells === null ? '–' : n1(cells)} cells a step at ${lt.grid}²/${lt.stepRate}; grid or rate fell ${drops}× in the reads, ${costly} beside capped steps; governor moves for the carries ${forCarry}${at ? `; fastest face ${at.grid}² ${at.axis} r ${at.r} Courant ${at.courant} gap ${at.gap} rate ${at.rate} edge ${at.edge}` : ''}`);
    }
    const rc = row.record;
    if (rc) {
      console.log(`  RECORDING ${n1(rc.seconds)} s at ${n1(rc.hz)} Hz: missed ${rc.missed} (${n1(rc.perMin)}/min); gaps ${rc.missGaps.slice(0, 16).join(' ')}`);
      console.log(`    app rAF ms/frame: p50 ${n2(rc.cbMs.p50)} p90 ${n2(rc.cbMs.p90)} p99 ${n2(rc.cbMs.p99)} max ${n2(rc.cbMs.max)}; before a miss p50 ${n2(rc.cbBeforeMiss.p50)} p90 ${n2(rc.cbBeforeMiss.p90)} max ${n2(rc.cbBeforeMiss.max)}; over 80% ${rc.overBudget}`);
      console.log(`    miss spacing s: p10 ${n2(rc.spacing.p10)} p50 ${n2(rc.spacing.p50)} p90 ${n2(rc.spacing.p90)}; at ${rc.missTimes.slice(0, 20).join(' ')}`);
      console.log(`    governor: ${rc.timeline.map(t => `${t.grid}²/${t.stepRate}/${t.frameMs}`).join(' ')}; passes total ${n2(rc.after?.gpuPasses?.reduce((s, p) => s + p.ms, 0))}: ${(rc.after?.gpuPasses ?? []).slice(0, 8).map(p => `${p.label} ${n2(p.ms)}`).join(', ')}`);
      if (rc.loaf?.length) console.log(`    long animation frames: ${rc.loaf.length}; ${rc.loaf.slice(0, 4).map(l => `${n1(l.ms)} ms [${l.scripts.slice(0, 3).map(s => `${s.fn || s.inv} ${n1(s.ms)}`).join(', ')}]`).join(' | ')}`);
      if (rc.trace) {
        const t = rc.trace;
        console.log(`    trace: main tasks p99 ${n2(t.mainTaskP99)} max ${n2(t.mainTaskMax)}; GC ${t.gcCount} ${n1(t.gcMs)} ms; gpu ${JSON.stringify(t.gpuBusy)}`);
        for (const l of t.longTasks.slice(0, 4)) console.log(`      long task ${n1(l.ms)} ms: ${l.inside.join('; ')}`);
      }
    }
    if (row.problems.length) console.log(`  problems: ${row.problems.join('; ')}`);
  }
} finally {
  await browser?.close();
  stop();
  fs.writeFileSync(path.join(OUT, 'framecost.json'), JSON.stringify(report, null, 1));
  console.log(`\nwrote ${path.join(OUT, 'framecost.json')}`);
}
