/**
 * What the browser was doing while the page's thread was held as the show
 * opened (`npm run holdtrace`, PLAN.md 19aa-7b).
 *
 * `npm run startup` opens the show in a fresh browser and, on the owner's
 * Macs, finds a stretch of about a second, starting about a second after the
 * page loads, in which the page runs nothing at all: its tenth-of-a-second
 * timer is silent, no frame is drawn, no long task is reported, and the long
 * animation frame across it names no script and no blocking time. The check
 * (4b, `pagehold.mjs`) rightly calls that "held from outside the page" and
 * does not charge it to the show, but it could never say by what, because
 * nothing a page can observe says so: Chromium's Long Tasks API reports a task
 * only when script, style or layout ran in it, and none does here. When the
 * WebGPU device happened to arrive before the stretch instead of after it, the
 * old rule 1b charged the stretch to the show ("3.74 s against 1.02 s"), and
 * four such reds stood on main as 19aa-7b: "what holds the page's thread just
 * after a fast device".
 *
 * This tool answers that from the browser's side. It opens the built app the
 * way the startup check does (the same address, window and fresh browser, a
 * blank page first and then the show), with Chromium's own trace recording,
 * and for each stretch the page's timer went silent it prints what the page's
 * thread, the compositor's thread and the GPU process were in.
 *
 * What it found, 2026-12-25, in a cloud session with the compositor put on
 * the (software) GPU so the browser is built as it is on a Mac:
 *
 *   as it ships        timer silent 0.89 s from 0.95 s (twice, the same)
 *   --delay=400        timer silent 0.42 s from 0.35 s
 *   --delay=1          no silence after 0.9 s
 *   --delay=3000       no silence near 1 s
 *   --reload           no silence; the teardown ran 0.18 s from 0.99 s
 *
 * The page's thread spends the stretch in one task with no script in it:
 * `LayerTreeHost::~LayerTreeHost`, the teardown of the compositor of the page
 * that was in the tab before the show (Playwright's blank page; in a person's
 * browser, whatever the tab showed last). Chromium does not tear that down as
 * it navigates. Since its feature `DelayLayerTreeViewDeletionOnLocalSwap` it
 * posts the teardown as a task delayed by one second (`deletion_task_delay`,
 * `WidgetBase::Shutdown` in third_party/blink/renderer/platform/widget/
 * widget_base.cc, read at the tag of the browser the checks run, 159.0.8154),
 * so that it lands after the new page's first paint. The teardown is
 * synchronous: the page's thread waits for the compositor's thread, which
 * waits in a GL `Finish` for the GPU process to catch up
 * (`WaitForGetOffsetInRange`), and the GPU process's one thread answers when
 * it is free. In the cloud session it was not: it was in the compositor's
 * own first swaps (`SkiaOutputSurfaceImplOnGpu::SwapBuffers`), slow on a
 * software GPU. What keeps it a second after a cold load on a Mac has not
 * been read there yet; making the WebGPU device and the first frames with
 * shaders nobody has compiled are the likely work, and this tool run on a Mac
 * names it. Either way the page's thread stands still for as long as that
 * takes, starting one second after the navigation whatever the show does.
 * That fits the whole of the signature: the start that never moves (0.92 to
 * 1.14 s on every Mac run read), the length that follows the GPU's own work,
 * no long task, no script.
 *
 * A person meets the same teardown: `--reload` reads the opening after a
 * reload of the show, and the show's own earlier compositor is torn down at
 * 0.99 s there too. In the cloud session it took 0.18 s, the GPU process
 * being warm by then, under what counts as a silence. How long it takes on a
 * Mac after a reload, and whether a first visit in a new tab has one at all,
 * are not known.
 *
 * `--delay` is the control that says it is this and not something that
 * merely happens at the same moment: it moves Chromium's delay, and the
 * silence moves with it, or goes when the teardown lands before the page has
 * asked the GPU for anything (1 ms) or after its opening is over (3000 ms).
 *
 * Numbers, no verdict: it changes no bar and fails nothing. The part that
 * reads the trace is held to known answers by `--selftest`, which CI runs.
 * What is still owed to a Mac is in docs/plan/needs/19aa-7b-holdtrace-mac.md.
 *
 *   npm run holdtrace                          as the show ships
 *   npm run holdtrace -- --delay=400           move Chromium's teardown
 *   npm run holdtrace -- --query='&prepare=0'  the startup check's control arm
 *   npm run holdtrace -- --reload              the opening after a reload of the show
 *   npm run holdtrace -- --composite           off a Mac: compositor on the GPU
 *   npm run holdtrace -- --keep                leave the trace file and say where
 *   STARTUP_COLD=1 npm run holdtrace           on a Mac: empty Metal's shader cache first
 *
 * Needs `npm run build` first, and off a Mac `PW_WEBGPU=1` and `--composite`.
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { port } from './ports.mjs';

/**
 * A silence is printed from three missed beats and a half of the page's
 * 100 ms timer. `pagehold.mjs` calls a stretch held only from half a second;
 * this is lower on purpose, so the stretches the page's own script fills
 * (about 0.4 s as the app mounts) are printed beside the held one and the
 * reader sees the difference: those have `v8` slices under them, the held one
 * has none.
 */
export const SILENT_MS = 350;
/** Only the opening is read: startup's rule looks at stretches starting within 3 s. */
export const EARLY_MS = 8000;
/** A slice of the trace shorter than this is not what holds a thread for most of a second. */
export const SLICE_US = 80_000;
/** `--reload`: how long the show plays before it is reloaded, long enough that its own opening is over. */
const RELOAD_AFTER_MS = 6000;
/** The slice Chromium records around the destructor of a page's compositor. */
export const TEARDOWN = 'LayerTreeHost::~LayerTreeHost';

/**
 * The stretches between two answers of the page's timer that are at least
 * `min` ms long and start before `before` ms, as `[from, to]` in page time.
 * The first stretch is measured from zero, the moment the page's first script
 * ran, so a page held from its very start is seen too.
 */
export function silences(ticks, { min = SILENT_MS, before = EARLY_MS } = {}) {
  const out = [];
  let last = 0;
  for (const t of ticks) {
    if (t - last >= min && last < before) out.push([last, t]);
    last = t;
  }
  return out;
}

/**
 * The trace's complete slices at least `min` µs long that overlap `[a, b]`
 * (µs, trace time), outermost first on each thread.
 */
export function slicesUnder(events, a, b, min = SLICE_US) {
  return events
    .filter((e) => e.ph === 'X' && e.dur >= min && e.ts < b && e.ts + e.dur > a)
    .sort((x, y) => x.ts - y.ts || y.dur - x.dur);
}

/**
 * The teardowns of a compositor that ran on one thread (`pid`, `tid`: the
 * page's) and overlap `[a, b]`, each with the task that ran it: which file and
 * function posted the task and with what delay. The task is the smallest
 * `ThreadControllerImpl::RunTask` slice on the same thread that contains the
 * teardown; Chromium writes where a task was posted from, and its delay, into
 * that slice's arguments. A teardown on any other thread (another tab's
 * renderer, the browser's own window) is not the page's and is left out.
 */
export function teardowns(events, pid, tid, a, b, min = SLICE_US) {
  const mine = events.filter((e) => e.ph === 'X' && e.pid === pid && e.tid === tid);
  return mine
    .filter((e) => e.name === TEARDOWN && e.dur >= min && e.ts < b && e.ts + e.dur > a)
    .map((e) => {
      const task = mine
        .filter((t) => t.name === 'ThreadControllerImpl::RunTask' && t.ts <= e.ts && t.ts + t.dur >= e.ts + e.dur)
        .sort((x, y) => x.dur - y.dur)[0];
      const note = task?.args?.chrome_task_annotator;
      return {
        from: e.ts,
        to: e.ts + e.dur,
        inside: Math.max(0, Math.min(b, e.ts + e.dur) - Math.max(a, e.ts)),
        file: task?.args?.src_file ?? null,
        func: task?.args?.src_func ?? null,
        delayMs: note?.task_delay_us != null ? note.task_delay_us / 1000 : null,
      };
    });
}

/**
 * The trace's time (µs) at the page's time zero. The page marks the trace once
 * (`mark`, a trace event) and says how many ms of its own clock had passed by
 * then; every window laid on the trace starts from this, so a slip between the
 * page's ms and the trace's µs here would move every reading by a factor of a
 * thousand and still print tidy numbers.
 */
export function pageZero(mark, zeroMs) {
  return mark.ts - zeroMs * 1000;
}

/** The flag that moves Chromium's delay, joined to the features the harness already asks for. */
export function delayFlag(baseArgs, ms) {
  const have = baseArgs.filter((a) => a.startsWith('--enable-features=')).flatMap((a) => a.slice(18).split(','));
  // A later --enable-features replaces an earlier one, so the harness's own
  // (Vulkan, for software WebGPU) are said again in the one this adds.
  return `--enable-features=${[...have, `DelayLayerTreeViewDeletionOnLocalSwap:deletion_task_delay/${ms}ms`].join(',')}`;
}

const argv = process.argv.slice(2);
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

if (argv.includes('--selftest')) selftest();
else await main();

/**
 * Known answers for the part that reads a trace: a made opening whose timer
 * is silent 950 to 1840 ms over a teardown that a one-second delayed task ran
 * on the page's thread 1040 to 1820 ms, with the things beside it that must
 * not be mistaken for it.
 */
function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); if (!ok) bad++; };
  const ms = (x) => x * 1000;
  const ticks = [];
  for (let t = 100; t <= 950; t += 100) ticks.push(t);
  ticks.push(950, 1840);
  for (let t = 1940; t <= 9000; t += 100) ticks.push(t);
  ticks.push(9600); // a late silence, after the opening
  const s = silences(ticks);
  say(s.length === 1 && s[0][0] === 950 && s[0][1] === 1840, `one silence in the opening, 950 to 1840 ms (found ${JSON.stringify(s)})`);
  say(silences([100, 200, 549]).length === 0, 'a gap of 349 ms is not a silence');
  say(silences([100, 450]).length === 1, 'and a gap of 350 ms is one');
  say(silences([400]).length === 1, 'a page silent from its first script is one');
  say(silences([100, 8100, 9000]).length === 1 && silences([8000, 9000]).length === 1 && silences([100, 8000, 8100, 9000]).length === 1,
    'a silence starting after the opening is left out, one starting inside it is kept');
  const late = [];
  for (let t = 100; t <= 7900; t += 100) late.push(t);
  late.push(8900);
  say(silences(late).length === 1, 'a silence starting at 7.9 s is still in the opening');
  say(pageZero({ ts: 5_000_000 }, 200) === 4_800_000, 'the page\'s zero on the trace: a mark at 5 s of the trace, 200 ms into the page, puts it at 4.8 s');
  const X = (pid, tid, name, from, to, args = {}) => ({ ph: 'X', pid, tid, name, ts: ms(from), dur: ms(to - from), args });
  const posted = { src_file: 'third_party/blink/renderer/platform/widget/widget_base.cc', src_func: 'Shutdown', chrome_task_annotator: { task_delay_us: 1_000_000 } };
  const events = [
    X(7, 7, 'ThreadController active', 0, 2000),
    X(7, 7, 'ThreadControllerImpl::RunTask', 0, 2000, { src_file: 'outer.cc', src_func: 'Outer' }),
    X(7, 7, 'ThreadControllerImpl::RunTask', 1040, 1820, posted),
    X(7, 7, TEARDOWN, 1040, 1820),
    X(7, 9, 'ProxyImpl::FinishGLOnImplThread', 1041, 1819),
    X(3, 3, 'SkiaOutputSurfaceImplOnGpu::SwapBuffers', 1160, 1810),
    X(7, 7, 'short', 1000, 1030),
    X(7, 7, 'before', 300, 900),
    X(8, 8, TEARDOWN, 1100, 1500), // another renderer's
    { ph: 'M', pid: 7, tid: 7, name: 'thread_name', args: { name: 'CrRendererMain' } },
  ];
  const u = slicesUnder(events, ms(950), ms(1840)).map((e) => e.name);
  say(u.length === 7 && !u.includes('short') && !u.includes('before') && u[0] === 'ThreadController active',
    `the slices under the silence are the long ones that overlap it, outermost first (${u.length} found)`);
  // Given out of order, with a slice that starts as the silence ends and two of
  // one start: the answer is by start, the longer first, and stops at the end.
  const order = slicesUnder([X(1, 1, 'after', 1900, 2000), X(1, 1, 'in', 1000, 1200), X(1, 1, 'out', 1000, 1300), X(1, 1, 'first', 900, 1100)], ms(950), ms(1840)).map((e) => e.name).join(',');
  say(order === 'first,out,in', `slices come by start, the longer first, and one that starts after the silence is not under it (${order})`);
  const edge = slicesUnder([X(1, 1, 'a', 1000, 1079), X(1, 1, 'b', 1000, 1080)], ms(950), ms(1840)).map((e) => e.name).join(',');
  say(edge === 'b', `a slice of 79 ms is left out and one of 80 ms kept (${edge})`);
  const t = teardowns(events, 7, 7, ms(950), ms(1840));
  say(t.length === 1 && t[0].from === ms(1040) && t[0].to === ms(1820) && t[0].inside === ms(780),
    `one teardown on the page's thread, 780 ms of it inside the silence (found ${t.length})`);
  say(t[0]?.func === 'Shutdown' && t[0]?.delayMs === 1000 && /widget_base\.cc$/.test(t[0]?.file ?? ''),
    'its task is the innermost one around it: posted by widget_base.cc Shutdown with a 1000 ms delay');
  say(teardowns(events.filter((e) => !(e.pid === 7 && e.name === TEARDOWN)), 7, 7, ms(950), ms(1840)).length === 0,
    'with the page\'s teardown taken out none is found: another renderer\'s is not the page\'s');
  say(teardowns([X(7, 9, TEARDOWN, 1100, 1500), X(8, 7, TEARDOWN, 1100, 1500)], 7, 7, ms(950), ms(1840)).length === 0,
    'nor is one on another thread of the page\'s process, or on a thread of the same number in another process');
  say(teardowns(events, 7, 7, ms(1900), ms(2400)).length === 0 && teardowns(events, 7, 7, ms(100), ms(900)).length === 0,
    'a silence the teardown does not overlap has none, whether it is after the teardown or before it');
  say(teardowns(events, 7, 7, ms(1100), ms(1500))[0]?.inside === ms(400), 'of a teardown longer than the silence only the 400 ms under it are counted');
  // Tasks that end before the teardown, start after it began, or wrap far more
  // than it are not the one that ran it: only the smallest that holds it whole.
  const near = teardowns([
    X(7, 7, 'ThreadControllerImpl::RunTask', 1000, 1030, posted),
    X(7, 7, 'ThreadControllerImpl::RunTask', 1821, 1835, posted),
    X(7, 7, 'ThreadControllerImpl::RunTask', 1100, 1900, posted),
    X(7, 7, 'ThreadControllerImpl::RunTask', 900, 1500, posted),
    X(7, 7, 'ThreadControllerImpl::RunTask', 1040, 1820, { src_file: 'x.cc', src_func: 'F', chrome_task_annotator: { task_delay_us: 400_000 } }),
    X(7, 7, TEARDOWN, 1040, 1820),
  ], 7, 7, ms(950), ms(1840));
  say(near[0]?.file === 'x.cc' && near[0]?.delayMs === 400, `tasks beside the teardown, or over only part of it, are not its task: the one that holds it whole is, with its own 400 ms (${near[0]?.file}, ${near[0]?.delayMs})`);
  const bare = teardowns([X(7, 7, TEARDOWN, 1040, 1820)], 7, 7, ms(950), ms(1840));
  say(bare.length === 1 && bare[0].file === null && bare[0].delayMs === null, 'a teardown with no task around it is still found, its task unnamed');
  const brief = [X(7, 7, TEARDOWN, 990, 1040)];
  say(teardowns(brief, 7, 7, 0, ms(8000)).length === 0 && teardowns(brief, 7, 7, 0, ms(8000), 0).length === 1,
    'a teardown of 50 ms is not what holds a silence, and is still listed when every one in the opening is asked for');
  const f = delayFlag(['--no-sandbox', '--enable-features=Vulkan'], 400);
  say(f === '--enable-features=Vulkan,DelayLayerTreeViewDeletionOnLocalSwap:deletion_task_delay/400ms', `the delay is asked beside the features already on (${f})`);
  say(delayFlag([], 1) === '--enable-features=DelayLayerTreeViewDeletionOnLocalSwap:deletion_task_delay/1ms', 'and alone when none is');
  console.log(bad ? `\n${bad} FAILED` : '\nholdtrace reads a trace as it should');
  process.exit(bad ? 1 : 0);
}

/**
 * Empty the Mac's compiled-shader cache when asked, as the startup check does
 * on CI (its `coldCache`, which that file keeps to itself): without it a Mac
 * that has opened the show before has nothing slow left to do, and no hold.
 */
function coldCache() {
  if (process.platform !== 'darwin' || !process.env.STARTUP_COLD) return 'left as it was (STARTUP_COLD=1 empties it on a Mac)';
  let root;
  try { root = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim(); } catch { return 'no DARWIN_USER_CACHE_DIR'; }
  const found = [];
  const walk = (dir, depth) => {
    let names = [];
    try { names = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of names) {
      if (!e.isDirectory()) continue;
      const p = join(dir, e.name);
      if (e.name === 'com.apple.metal') found.push(p);
      else if (depth < 3) walk(p, depth + 1);
    }
  };
  walk(root, 0);
  for (const p of found) rmSync(p, { recursive: true, force: true });
  return found.length ? `emptied ${found.length}` : `none found under the user's cache folder`;
}

async function main() {
  // Loaded here and not at the top, so the self-test needs neither a browser
  // nor the film lock the launcher takes on a Mac.
  const { chromium } = await import('playwright');
  const { BASE_ARGS, launchChromium } = await import('./chromium.mjs');
  const { engineQuery } = await import('./frame.mjs');

  // Asked of ports.mjs and not written as a bare number, so on a Mac with
  // two runners each run's preview moves with its runner's block and the two
  // never meet on one port (`npm run ports` is red on a fixed one, and was on
  // this file's first push). 4471 is clear of seed.mjs, which tries 4390-4395.
  const PORT = port(4471);
  const query = flag('query') ?? '';
  const delay = flag('delay');
  const reload = argv.includes('--reload');
  const args = [];
  // Off a Mac the headless browser composites in software and never waits on
  // a GPU at all; these put its compositor and raster on the (software) GPU
  // process, which is how it is built on a Mac, where the launcher's own
  // flags already ask for Metal.
  if (argv.includes('--composite') && process.platform !== 'darwin') {
    args.push('--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-accelerated-2d-canvas', '--use-gl=angle', '--use-angle=swiftshader');
  }
  if (delay != null) args.push(delayFlag(BASE_ARGS, Number(delay)));

  const server = spawn('./node_modules/.bin/vite', ['preview', '--port', `${PORT}`, '--strictPort'],
    { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
  let leaving = false;
  server.on('exit', (c) => { if (!leaving) { console.error(`preview server exited (${c}): port ${PORT} in use, or no build?`); process.exit(2); } });
  const stop = () => { leaving = true; try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
  process.on('exit', stop);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
  await new Promise((r) => setTimeout(r, 2500));

  console.log(`Metal's shader cache: ${coldCache()}`);
  console.log(`Chromium's teardown delay: ${delay != null ? `${delay} ms (asked)` : 'as it ships (1000 ms in 159)'}${args.length ? `\nextra flags: ${args.join(' ')}` : ''}`);
  console.log(`the opening read: ${reload ? `the show reloaded after ${RELOAD_AFTER_MS / 1000} s of itself` : 'the show opened over a blank page'}`);
  const tracePath = join(tmpdir(), `holdtrace-${process.pid}.json`);
  const browser = await launchChromium(chromium, { args });
  let read;
  try {
    // A blank page first and then the show, as Playwright gives every check:
    // it is that blank page's compositor whose teardown is being looked for.
    const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
    await page.addInitScript(() => {
      performance.mark('holdtrace-zero');
      window.__holdtrace = { zero: performance.now(), ticks: [], frames: [], long: [], loaf: [], gpu: [] };
      const h = window.__holdtrace;
      const beat = () => { h.ticks.push(performance.now()); if (h.ticks.length < 2000) setTimeout(beat, 100); };
      setTimeout(beat, 100);
      const frame = () => { h.frames.push(performance.now()); requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
      new PerformanceObserver((l) => { for (const e of l.getEntries()) h.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
      try {
        new PerformanceObserver((l) => { for (const e of l.getEntries()) h.loaf.push([e.startTime, e.duration, e.blockingDuration, (e.scripts ?? []).length]); })
          .observe({ type: 'long-animation-frame', buffered: true });
      } catch { /* a browser without it */ }
      const g = navigator.gpu;
      if (g) {
        const ask = g.requestAdapter.bind(g);
        g.requestAdapter = async (...a) => {
          const t = performance.now();
          const adapter = await ask(...a);
          h.gpu.push(['adapter', t, performance.now()]);
          if (adapter) {
            const make = adapter.requestDevice.bind(adapter);
            adapter.requestDevice = async (...b) => { const t2 = performance.now(); const d = await make(...b); h.gpu.push(['device', t2, performance.now()]); return d; };
          }
          return adapter;
        };
      }
    });
    const url = `http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${query}${engineQuery()}`;
    // `--reload`: the show first, left to settle, and the opening that is read
    // is the one after a reload, the way a person who refreshes the page meets
    // it. The compositor torn down a second in is then the show's own earlier
    // page's, with a WebGPU canvas on it, not a blank page's.
    if (reload) { await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(RELOAD_AFTER_MS); }
    await browser.startTracing(page, {
      path: tracePath,
      categories: ['toplevel', 'ipc', 'mojom', 'gpu', 'cc', 'viz', 'blink', 'blink.user_timing', 'v8', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'base'],
    });
    if (reload) await page.reload({ waitUntil: 'load' }); else await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(EARLY_MS + 1000);
    read = await page.evaluate(() => window.__holdtrace);
    await browser.stopTracing();
  } finally {
    await browser.close();
  }

  const s = (msv) => (msv / 1000).toFixed(2);
  const early = (rows) => rows.filter(([from]) => from < EARLY_MS);
  console.log(`\nWebGPU: ${read.gpu.map(([n, a, b]) => `${n} asked ${s(a)} s, given ${s(b)} s`).join('; ') || 'never asked'}`);
  console.log(`long tasks: ${early(read.long).map(([from, d]) => `${s(d)} s from ${s(from)}`).join(', ') || 'none'}`);
  console.log(`long animation frames: ${early(read.loaf).map(([from, d, blocking, n]) => `${s(d)} s from ${s(from)} (blocking ${s(blocking)}, ${n} scripts)`).join(', ') || 'none'}`);
  console.log(`frames apart by ${SILENT_MS} ms or more: ${silences(read.frames).map(([a, b]) => `${s(b - a)} s from ${s(a)}`).join(', ') || 'none'}`);
  const quiet = silences(read.ticks);
  console.log(`the page's timer silent: ${quiet.map(([a, b]) => `${s(b - a)} s from ${s(a)}`).join(', ') || 'never'}`);

  const trace = JSON.parse(readFileSync(tracePath, 'utf8'));
  const events = trace.traceEvents ?? trace;
  if (argv.includes('--keep')) console.log(`trace kept at ${tracePath}`); else rmSync(tracePath, { force: true });
  const mark = events.find((e) => e.name === 'holdtrace-zero');
  if (!mark) { console.log('\nthe trace holds no mark from the page, so its times cannot be laid on the page\'s'); process.exit(0); }
  const zero = pageZero(mark, read.zero);
  const thread = new Map(), proc = new Map();
  for (const e of events) {
    if (e.ph === 'M' && e.name === 'thread_name') thread.set(`${e.pid}:${e.tid}`, e.args.name);
    if (e.ph === 'M' && e.name === 'process_name') proc.set(e.pid, e.args.name);
  }
  const at = (us) => s((us - zero) / 1000);
  // Wrappers every task on a thread sits inside; they say nothing of their own.
  const WRAPPERS = new Set(['ThreadController active', 'RunTask', 'ThreadPool_RunTask']);
  // Every teardown in the opening, however short: after a warm reload it took
  // 0.18 s from 0.99 s in a cloud session, under the 350 ms a silence takes,
  // and a reading that printed nothing would have said there was none.
  const all = teardowns(events, mark.pid, mark.tid, zero, zero + EARLY_MS * 1000, 0);
  console.log(`a compositor torn down on the page's thread: ${all.map((t) => `${s((t.to - t.from) / 1000)} s from ${at(t.from)}${t.delayMs != null ? ` (its task delayed ${t.delayMs} ms)` : ''}`).join(', ') || 'never in the opening'}`);
  for (const [a, b] of quiet) {
    const A = zero + a * 1000, B = zero + b * 1000;
    console.log(`\n== timer silent ${s(a)} to ${s(b)} s ==`);
    const by = new Map();
    for (const e of slicesUnder(events, A, B)) {
      if (WRAPPERS.has(e.name)) continue;
      const who = `${proc.get(e.pid) ?? e.pid}/${thread.get(`${e.pid}:${e.tid}`) ?? e.tid}${e.pid === mark.pid && e.tid === mark.tid ? " (the page's thread)" : ''}`;
      if (!by.has(who)) by.set(who, []);
      by.get(who).push(e);
    }
    for (const [who, rows] of by) {
      console.log(`  ${who}`);
      for (const e of rows.slice(0, 8)) {
        const note = e.args?.chrome_task_annotator;
        const from = e.args?.src_file ? `  posted by ${e.args.src_file} ${e.args.src_func ?? ''}${note?.task_delay_us ? ` with a ${note.task_delay_us / 1000} ms delay` : ''}` : '';
        console.log(`    ${at(e.ts)} to ${at(e.ts + e.dur)}  ${e.name}${from}`);
      }
      if (rows.length > 8) console.log(`    and ${rows.length - 8} more`);
    }
    const torn = teardowns(events, mark.pid, mark.tid, A, B);
    if (!torn.length) console.log(`  no teardown of a compositor of ${SLICE_US / 1000} ms or more on the page's thread under it`);
    for (const t of torn) {
      console.log(`  the previous page's compositor torn down on the page's thread ${at(t.from)} to ${at(t.to)} s: ${s(t.inside / 1000)} s of this ${s(b - a)} s silence`
        + (t.file ? `, in a task posted by ${t.file} ${t.func ?? ''}${t.delayMs != null ? ` with a ${t.delayMs} ms delay` : ''}` : ''));
    }
  }
  process.exit(0);
}
