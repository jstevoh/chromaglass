#!/usr/bin/env node
/**
 * Does the plate keep moving when the solver changes grid? (PLAN 47p-7c-2t)
 *
 *   npm run gridmove                               classic, two moves (up, back down)
 *   npm run gridmove -- --looks lava-lamp,chemical-clock --grids 512,768
 *   npm run gridmove -- --trace                    and a Chromium trace across each move
 *   npm run gridmove -- --query swap=0             the control: the move as it was
 *   npm run gridmove -- --headed                   in a window, paced by the display (PLAN 47p-7c-2t-e)
 *
 * What was reported: on the owner's new Mac the governor's climb from 512² to
 * 768² under Lava Lamp was a 724 ms gap, one 729 ms animation frame with the
 * GPU's work for it done 745 ms after its submit, 87 refreshes at 120 Hz in
 * one go (`npm run framecost`, PLAN 47p-7c-2r's first run). Every rung move
 * paid some of it, 0.1 to 0.7 s, and 47p-7c-2r lets the governor move more.
 *
 * What it was, read in the lab first (software WebGPU, every look on a thin
 * gap, as every look opens): the solver's own work at a move is small, its
 * textures made in a millisecond and the field carried across in one pass,
 * but that pass is new to a show. The carry (`takeOver`) resamples the field
 * with `carryArea` and then projects the carried flow, which a thin plate
 * never does in a step, so the old plate's projection (eleven pipelines,
 * `divergence` to `gradientSubtractBuf`) was first asked for there, on the
 * frame of the first move, and the GPU process compiled all of them before
 * it presented another frame: the stop `gpu/prepare.ts` was written to take
 * out of the opening, put back at the first move of every show.
 *
 * What this asks. First in the lab, on any adapter (labHalf below): with the
 * show's own lists built, a move up and back down builds nothing on the
 * frame, where the control (the move's list left off) builds the eleven.
 *
 * Then in the app, on a Mac only (software WebGPU's frames are seconds long
 * and say nothing about a stop), per look: opened on the first grid (`?sim=`,
 * the Grid setting pinned, so the governor is not choosing and the move below
 * is the show's first), once everything it builds behind the show is in the
 * cache (none timed out, the move's own among them):
 *
 *   1. the grid moves up, then back down, on the same device, and (as it
 *      ships) each move is made beside the show (`gridMoves`)
 *   2. no pipeline is built on the frame from a move until two seconds after
 *      the new grid is up (the cache's ledger, `gpu/kit.ts`)
 *   3. no gap between animation frames, from the move to MOVE_MS after the
 *      new grid is up, of more than MAX_REFRESHES of the screen's refresh
 *      (screenRefresh); and the Mac holds both grids (no such gap in the two
 *      seconds before the move nor once the new grid has settled), without
 *      which it cannot say
 *
 * The controls (`--query swap=0` and `--query swap=beside`, which
 * `scripts/checks.json` does not run): `swap=0` is the move as main made it
 * before this, the new solver built in the old one's place on the frame and
 * the move's pipelines left to that frame, and should fail 2 on the first
 * move and 3; `swap=beside` keeps the pipelines built behind and makes the
 * move in place, which is what the build beside is measured against.
 *
 * Writes `<out>/gridmove.json` (`--out`, default scratch/gridmove).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { engineQuery } from './frame.mjs';
import { engineSideOf, workerQuery } from './engineside.mjs';
import { withBand, untilRunning } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';
import { openLab } from './lab.mjs';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = (name) => argv.includes(`--${name}`);
const LOOKS = arg('looks', 'lava-lamp').split(',').map((s) => s.trim()).filter(Boolean);
const EXTRA = arg('query', '');
const OUT = arg('out', 'scratch/gridmove');
const TRACE = has('trace');
/** Software WebGPU (`PW_WEBGPU=1` off a Mac, scripts/chromium.mjs): the frames are not judged. */
const SOFTWARE = process.platform !== 'darwin' && !!process.env.PW_WEBGPU;
/*
  The app half's two grids: 256² and 384², by default, which every Mac that
  runs the checks holds at its refresh under Lava Lamp (the Air does not hold
  768², nor Classic at 512²: its first run, frames of 50 to 200 ms there).
  The owner's report was the new Mac's 512² to 768², `--grids 512,768`.
*/
const GRIDS_ARG = arg('grids', '');
/** A gap this many refreshes long is the most a move may make (one refresh missed, PLAN 47p-7c-2t's bar). */
export const MAX_REFRESHES = 2;
/** Slack on the bar for a frame that comes a little late, as a refresh's own jitter: 2.5 refreshes, and 3 is a miss. */
const BAR_SLACK = 0.5;
/** How long after the new grid is up the ledger and the frames are read. */
const AFTER_S = 3;
/*
  The move's own frames: from the move until this long after the new grid
  is up. The new solver is built on the move's frame, carried across a frame
  or two later (engine/solverSwap.ts), and `up` is read within 20 ms of that
  frame; its first steps follow. A gap later than this is not the move's but
  the new grid's own cost, which the Air's first run showed: every gap left
  after the fix came 0.5 to 1.9 s after the move, on grids the Air cannot
  hold (768², frames of 50 to 200 ms there), and is judged as that below.
*/
const MOVE_MS = 300;
/** The new grid's own frames, once it has settled: this stretch after it is up, in ms. */
const STEADY = [800, 2800];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  Every animation frame's timestamp, from load, and the moves' own marks.
  A passive loop of its own, as framecost's, so the app's callbacks are not
  wrapped and a frame the app skips is still seen as one the page had.
*/
const HOOKS = () => {
  window.__gm = { frames: [] };
  const tick = (t) => { if (window.__gm.frames.length < 200000) window.__gm.frames.push(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

/**
 * The screen's own refresh, from every gap between frames: the tenth
 * percentile, since a frame can be late and never early. The median the
 * first version took read 33 to 200 ms on the Air when the plate was already
 * behind before a move, and a late frame then counted as one refresh.
 */
export function screenRefresh(frames) {
  const d = [];
  for (let i = 1; i < frames.length; i++) d.push(frames[i] - frames[i - 1]);
  d.sort((x, y) => x - y);
  return d.length ? d[Math.floor(d.length * 0.1)] : NaN;
}

/** The longest gap between frames in [a, b] (ms from load), in the screen's refreshes. */
export function gapRead(frames, a, b, refresh = screenRefresh(frames)) {
  let gap = 0, at = NaN;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i] < a || frames[i - 1] > b) continue;
    const d = frames[i] - frames[i - 1];
    if (d > gap) { gap = d; at = frames[i - 1]; }
  }
  return { refresh, gap, at, refreshes: gap / refresh };
}

/** What the GPU process and the page's main thread were doing across a gap: the top tasks by name, ms. */
function traceTop(events, from, to) {
  const pidName = new Map(), tidName = new Map();
  for (const e of events) {
    if (e.ph !== 'M') continue;
    if (e.name === 'process_name') pidName.set(e.pid, e.args?.name);
    if (e.name === 'thread_name') tidName.set(`${e.pid}:${e.tid}`, e.args?.name);
  }
  const by = new Map();
  for (const e of events) {
    if (e.ph !== 'X' || !(e.dur > 2000)) continue;
    const t0 = e.ts / 1000, t1 = t0 + e.dur / 1000;
    if (t1 < from || t0 > to) continue;
    const where = `${pidName.get(e.pid) ?? e.pid}/${tidName.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
    const key = `${where} ${e.name}`;
    const r = by.get(key) ?? { ms: 0, n: 0, max: 0 };
    r.ms += e.dur / 1000; r.n++; r.max = Math.max(r.max, e.dur / 1000);
    by.set(key, r);
  }
  return [...by.entries()].sort((x, y) => y[1].ms - x[1].ms).slice(0, 25).map(([k, r]) => ({ task: k, ms: +r.ms.toFixed(1), n: r.n, max: +r.max.toFixed(1) }));
}

{
  // The gap reader on made-up frames: 60 Hz, then one 120 ms hole.
  const f = []; let t = 0;
  for (let i = 0; i < 120; i++) { f.push(t); t += 1000 / 60; }
  t += 100; for (let i = 0; i < 60; i++) { f.push(t); t += 1000 / 60; }
  const r = gapRead(f, 1500, 3000);
  // And the refresh read through a stretch already behind: a third of the gaps at 50 ms is still 60 Hz.
  const slow = []; let u = 0;
  for (let i = 0; i < 90; i++) { slow.push(u); u += i % 3 === 0 ? 50 : 1000 / 60; }
  check('screenRefresh reads 60 Hz through a stretch a third of whose frames are three refreshes late', Math.abs(screenRefresh(slow) - 16.67) < 0.1, `${screenRefresh(slow).toFixed(2)} ms`);
  check('gapRead finds a 120 ms hole at 60 Hz as about seven refreshes', Math.abs(r.refresh - 16.67) < 0.1 && Math.abs(r.gap - 116.7) < 0.5 && Math.round(r.refreshes) === 7, JSON.stringify(r));
  const q = gapRead(f.slice(0, 120), 1500, 1990);
  check('and a steady stretch as one', Math.round(q.refreshes) === 1, JSON.stringify(q));
  if (has('self')) process.exit(results.every((x) => x.ok) ? 0 : 1);
}

/*
  The lab half, on any adapter (a Linux box's software WebGPU too): the
  show's own lists built ahead and behind as `gpu/prepare.ts` builds them for
  a thin opening, a few thin steps, then the grid moved up and back down the
  way the app moves it (`lab.regrid`: handOver, a new solver, takeOver) with
  a thin step after each. Asked: nothing is built on the frame across either
  move. The control is the same with the move's own list left off
  (`moveWay.ahead` false, `?swap=0`'s list), and must build the carried
  flow's projection on the first move and nothing on the second, which is
  what says the ledger sees a move's compiles at all.
*/
async function labHalf() {
  const one = async (ahead) => {
    const { page, close } = await openLab({ entry: 'scripts/lab-gridmove.ts', tag: 'gridmove' });
    try {
      return await page.evaluate(async ({ ahead }) => {
        await lab.create(256);
        const prep = await moveLab.prepare(ahead);
        const P = { thinGap: 1 };
        await lab.step(3, P);
        const n0 = moveLab.onFrame().length;
        await lab.regrid(320);
        await lab.step(2, P);
        const n1 = moveLab.onFrame().length;
        await lab.regrid(256);
        await lab.step(2, P);
        const all = moveLab.onFrame();
        return { keys: moveLab.keys.map((k) => `fluid/${k}`), prep, thin: lab.thinLive(), up: all.slice(n0, n1), down: all.slice(n1) };
      }, { ahead });
    } finally { await close(); }
  };
  const ctl = await one(false);
  const show = await one(true);
  const want = show.keys;
  console.log(`lab: ${show.prep.asked} pipelines asked ahead and behind (${show.prep.built} built), thin ${show.thin}; the control ${ctl.prep.asked}`);
  console.log(`  the control's moves built on the frame: up ${ctl.up.join(' ') || 'none'}; down ${ctl.down.join(' ') || 'none'}`);
  console.log(`  the show's: up ${show.up.join(' ') || 'none'}; down ${show.down.join(' ') || 'none'}`);
  const ctlSaw = want.every((k) => ctl.up.includes(k));
  check('lab: the control (the move\'s list left off) builds the carried flow\'s projection on the first move\'s frame, and nothing on the second',
    ctl.prep.thin && ctlSaw && ctl.down.length === 0, `${ctl.up.length} on the first, ${ctl.down.length} on the second`);
  check('lab: with the show\'s lists built, a move up and a move back down build nothing on the frame, on a thin plate',
    show.prep.thin && show.thin && show.prep.built === show.prep.asked && show.up.length === 0 && show.down.length === 0 && show.prep.asked - ctl.prep.asked === want.length,
    `${show.up.length} up, ${show.down.length} down; ${show.prep.asked - ctl.prep.asked} more asked than the control (the move's ${want.length})`);
}

await labHalf();
if (process.platform !== 'darwin' && !has('app')) {
  // The app half judges frames, and software WebGPU's are seconds long: Mac only.
  console.log('\nthe app half (frames across a move) is the Mac\'s: not run here');
  const failedLab = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failedLab}/${results.length} ok`);
  process.exit(failedLab ? 1 : 0);
}

const chromium = await resolveChromium();
if (!chromium) { console.error('no playwright'); process.exit(2); }
if (!has('no-build')) execSync('npm run build', { stdio: 'inherit' });
const PORT = port(4381, 'GRIDMOVE_PORT');
const { stop } = await startPreviewServer(PORT);
fs.mkdirSync(OUT, { recursive: true });
/*
  Headless unless asked (PLAN 47p-7c-2t-e). On the 60 Hz Air a headless
  Chromium paced the plate by its own timer and starved it: Lava Lamp's
  256² ⇄ 384² moves read 6-8 refreshes before, across and after each move,
  at 14-16 steps a second, where the same moves in a window read 1.2 at
  sixty (Antigravity's audit, #1425, 2026-12-10). The MacBook Pro runner
  reads 1.01 headless, so CI keeps what it has; `--headed` is for a hand
  run on a Mac whose headless numbers are the browser's, not the move's
  (jitter.mjs and framecost.mjs are headed on the Mac for the same reason).
*/
const browser = await launchChromium(chromium, { headless: !has('headed'), args: ['--autoplay-policy=no-user-gesture-required'] });
const report = { query: EXTRA, looks: [] };
try {
  for (const look of LOOKS) {
    const grids = (GRIDS_ARG || '256,384').split(',').map(Number);
    const row = { look, moves: [], problems: [] };
    report.looks.push(row);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => row.problems.push(`page error: ${e.message.slice(0, 160)}`));
    // What the page says about its own GPU (a rebuilt stage, a lost device, a solver that would not start): printed with its time.
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning' || /ChromaGlass/.test(m.text())) console.log(`  [page ${m.type()}] ${m.text().slice(0, 240)}`);
      if (/device lost/i.test(m.text())) row.problems.push(`device lost: ${m.text().slice(0, 160)}`);
    });
    await withBand(page);
    await page.addInitScript(HOOKS);
    /*
      Opened on the first grid (`?sim=`, App.tsx), so the move measured below
      is the show's first: a move made while the show opened (the governor's
      climb, or a pin) would put the move's pipelines in the cache before
      anything judged it, and the old way would pass (the check-skeptic).
    */
    // `hold=0`: the default look, Lava Lamp, is on hold (src/lib/lavaHold.ts,
    // PLAN 54r-1n-n) and a held look asked by name opens its stand-in; the
    // move is measured on the look it always was, so the page lifts the hold.
    await page.goto(`http://localhost:${PORT}/?debug&tier=local&sim=${grids[0]}&look=${encodeURIComponent(look)}&seed=1&hold=0${engineQuery()}${/(^|&)engine=/.test(EXTRA) ? '' : workerQuery()}${EXTRA ? `&${EXTRA}` : ''}`, { waitUntil: 'load' });
    await page.waitForTimeout(6000);
    /*
      Running: on a GPU the loop's heartbeat steady for two seconds
      (untilRunning); on software WebGPU a frame is seconds long, so a grid
      reported and the heartbeat moving at all.

      Both read the engine where it is (PLAN 50c-2h). With `--query
      engine=worker` (or `--worker`) the loop's frames are counted in the
      worker, and the page's `chromaglassDebug()` carries only the worker's
      last report, handed over every 500 ms: this loop read that copy through
      the page, so its "moving at all" was the hand-over's own twice-a-second
      tick, and a plate that had stopped in the worker would still have
      passed. `engineSideOf(page)` is the worker's own global for a page whose
      address says `engine=worker`, and the page itself for any other, so the
      software branch is unchanged where the engine is on the page.
    */
    const eng = engineSideOf(page);
    const running = SOFTWARE ? await eng.evaluate(async () => {
      const t0 = performance.now();
      const beats = () => window.chromaglassDebug?.()?.crash?.beats?.() ?? null;
      let first = null;
      while (performance.now() - t0 < 180000) {
        const b = beats(), g = window.chromaglassDebug?.()?.status?.grid ?? 0;
        if (b !== null && g > 0) { if (first === null) first = b; else if (b >= first + 3) return { ok: true }; }
        await new Promise((r) => setTimeout(r, 500));
      }
      return { ok: false };
    }) : await untilRunning(eng, { limit: 90000 });
    // Everything the show builds behind it, in: a move before that could find a build still owed and make it on the frame, which is the opening's business.
    const behind = await page.evaluate(async () => {
      const t0 = performance.now();
      for (;;) {
        const p = window.chromaglassDebug?.()?.pipelines?.();
        const all = p?.progress ?? [];
        if (all.length && all.every((x) => x.done)) {
          // Done is "settled, built or not": every one in the cache and none timed out, and the move's own among them.
          const done = p.prepares ?? [];
          const keys = done.flatMap((x) => x.keys ?? []);
          return { ok: done.length > 0 && done.every((x) => x.ready === x.asked && !x.timedOut), keys, s: (performance.now() - t0) / 1000, builds: all.reduce((a, x) => a + x.settled, 0) };
        }
        if (performance.now() - t0 > 240000) return { ok: false, s: (performance.now() - t0) / 1000 };
        await new Promise((r) => setTimeout(r, 500));
      }
    });
    const info = await page.evaluate(() => { const d = window.chromaglassDebug?.(); return { grid: d?.status?.grid ?? 0, gpu: d?.webgpu?.label ?? d?.status?.renderer ?? '', gpuClass: d?.webgpu?.gpuClass ?? d?.status?.gpu ?? '', fallback: !!d?.webgpu?.fallback }; });
    const software = SOFTWARE || info.gpuClass === 'software' || info.fallback || /swiftshader/i.test(info.gpu);
    row.gpu = info.gpu; row.software = software;
    // A Mac whose page got a software adapter would judge no frames and say nothing about it.
    if (software && process.platform === 'darwin') { check(`${look}: a hardware adapter on the Mac`, false, info.gpu); await context.close(); continue; }
    const moveKeys = await page.evaluate(() => window.chromaglassDebug?.()?.gridMoveKeys ?? null);
    console.log(`\n${look}: ${info.gpu || 'no adapter'} (${software ? 'software, frames not judged' : 'hardware'}), opened at ${info.grid}²; running ${running.ok}, behind the show ${behind.ok ? `done after ${behind.s.toFixed(1)} s (${behind.builds} builds)` : 'not done'}`);
    const ownKeys = (moveKeys ?? []).map((k) => `fluid/${k}`);
    const swapOff = /(^|&)swap=0(&|$)/.test(EXTRA);
    if (!swapOff) check(`${look}: the move's ${ownKeys.length} pipelines were built behind the show`, ownKeys.length > 0 && ownKeys.every((k) => behind.keys?.includes(k)), ownKeys.filter((k) => !behind.keys?.includes(k)).join(', ') || 'all');
    check(`${look}: opened on ${grids[0]}²`, info.grid === grids[0], `${info.grid}²`);
    if (!running.ok || !behind.ok || !info.grid) { row.problems.push('the show never ran steadily, or its builds behind never finished'); check(`${look}: opened and finished building`, false); await context.close(); continue; }
    const cdp = TRACE ? await context.newCDPSession(page) : null;
    for (const to of [grids[1], grids[0]]) {
      const events = [];
      if (cdp) {
        cdp.on('Tracing.dataCollected', (d) => events.push(...d.value));
        await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'gpu', 'gpu.dawn', 'v8', '__metadata'], recordMode: 'recordContinuously' } });
        await page.waitForTimeout(500);
      }
      const m = await page.evaluate(async ({ to, after }) => {
        // By time and not by count: each entry is stamped with performance.now() as it is built (gpu/kit.ts).
        const ledger = () => {
          const l = window.chromaglassDebug?.()?.pipelines?.()?.ledger?.onFrame;
          if (!Array.isArray(l)) throw new Error('no pipeline ledger on chromaglassDebug().pipelines()');
          return l;
        };
        const devices = () => window.chromaglassDebug?.()?.pipelines?.()?.ledger?.devices;
        const moves = () => window.chromaglassDebug?.()?.gridMoves;
        const dev0 = devices(), moves0 = moves();
        const at = performance.now();
        const before = ledger().filter((e) => e.at >= at - 10000).map((e) => `${e.name}@${Math.round(e.at - at)}d${e.device}`);
        window.chromaglassSettings?.({ simResolution: to });
        while (window.chromaglassDebug?.()?.status?.grid !== to && performance.now() - at < 60000) await new Promise((r) => setTimeout(r, 20));
        const up = performance.now();
        await new Promise((r) => setTimeout(r, after * 1000));
        return { at, up, before, devices: [dev0, devices()], moves: [moves0, moves()], grid: window.chromaglassDebug?.()?.status?.grid, onFrame: ledger().filter((e) => e.at >= Math.floor(at)).map((e) => `${e.name}@${Math.round(e.at - at)}d${e.device}`), frames: window.__gm.frames.filter((t) => t > at - 2500) };
      }, { to, after: AFTER_S });
      let top = null;
      if (cdp) {
        const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
        await cdp.send('Tracing.end');
        await done;
        // The whole traced stretch (half a second before the move to two seconds after the new grid is up), by task: what the GPU process and the page spent it on.
        top = { all: traceTop(events, 0, Number.MAX_SAFE_INTEGER) };
        if (has('keep-trace')) fs.writeFileSync(path.join(OUT, `${look}-${to}.trace.json`), JSON.stringify({ traceEvents: events }));
      }
      const g = gapRead(m.frames, m.at, m.up + MOVE_MS);
      /*
        And the plate's own longest gaps in the two seconds before the move
        and once the new grid has settled. Not a bar for the move (a hitch
        before it would raise that past the stop it is there to catch, the
        skeptic: a 729 ms stop passed after one equal hitch), but each held
        to the same bar: a Mac that cannot hold a grid at its refresh cannot
        say whether a move to it stops the plate, and says so as a FAIL
        naming the grid, not as a pass.
      */
      const pre = gapRead(m.frames, m.at - 2000, m.at - 1, g.refresh);
      const steady = gapRead(m.frames, m.up + STEADY[0], m.up + STEADY[1], g.refresh);
      const bar = MAX_REFRESHES + BAR_SLACK;
      if (m.before.length) console.log(`  built on the frame in the ten seconds before the move (not the move's): ${m.before.join(' ')}`);
      const move = { to, grid: m.grid, before: m.before, preRefreshes: +(pre.gap / g.refresh).toFixed(2), steadyRefreshes: +(steady.gap / g.refresh).toFixed(2), bar: +bar.toFixed(2), upMs: +(m.up - m.at).toFixed(1), onFrame: m.onFrame, refreshMs: +g.refresh.toFixed(2), gapMs: +g.gap.toFixed(1), gapAtMs: +(g.at - m.at).toFixed(1), refreshes: +g.refreshes.toFixed(2), trace: top };
      row.moves.push(move);
      console.log(`  to ${to}²: up in ${move.upMs} ms; the move's longest frame gap ${move.gapMs} ms (${move.refreshes} refreshes of ${move.refreshMs} ms), ${move.gapAtMs} ms after the move; before it ${move.preRefreshes}, settled after ${move.steadyRefreshes}; built on the frame: ${m.onFrame.length ? m.onFrame.join(' ') : 'none'}`);
      if (has('keep-frames')) fs.writeFileSync(path.join(OUT, `${look}-${to}.frames.json`), JSON.stringify({ at: m.at, up: m.up, frames: m.frames }));
      if (top) for (const t of top.all.slice(0, 12)) console.log(`     ${t.ms} ms (${t.n}, max ${t.max}) ${t.task}`);
      check(`${look}: moved to ${to}² on the same device${swapOff || /swap=beside/.test(EXTRA) ? '' : ', beside the show'}`,
        m.grid === to && m.devices[0] === m.devices[1] && !row.problems.length && (swapOff || /swap=beside/.test(EXTRA) || m.moves[1] === m.moves[0] + 1),
        `reads ${m.grid}²; devices ${m.devices.join('→')}; moves beside ${m.moves.join('→')}${row.problems.length ? `; ${row.problems.join('; ')}` : ''}`);
      check(`${look} → ${to}²: nothing built on the frame`, m.onFrame.length === 0, m.onFrame.length ? `${m.onFrame.length}: ${m.onFrame.join(', ')}` : 'none');
      if (!software) {
        const from = to === grids[1] ? grids[0] : grids[1];
        check(`${look}: this Mac holds ${from}² before the move and ${to}² once settled (else it cannot judge the move: --grids it holds)`,
          move.preRefreshes <= bar && move.steadyRefreshes <= bar, `longest gaps ${move.preRefreshes} and ${move.steadyRefreshes} refreshes of ${move.refreshMs} ms; bar ${move.bar}`);
        check(`${look} → ${to}²: no frame gap over ${MAX_REFRESHES} refreshes at the move`, g.refreshes <= bar, `${move.gapMs} ms, ${move.refreshes} refreshes of ${move.refreshMs} ms, ${move.gapAtMs} ms after it; bar ${move.bar}`);
      }
      await page.waitForTimeout(3000);
    }
    await context.close();
  }
} finally {
  await browser.close().catch(() => {});
  stop();
}
report.results = results;
fs.writeFileSync(path.join(OUT, 'gridmove.json'), JSON.stringify(report, null, 1));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} ok${EXTRA ? ` (query ${EXTRA})` : ''}`);
process.exit(failed ? 1 : 0);
