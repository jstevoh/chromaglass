/**
 * The plate's frame on the page and in its worker, read on the real app
 * (PLAN.md 53-13-4): `npm run build`, then `npm run offthread -- --app`.
 *
 * What was asked. `scripts/offthread.mjs` answered whether a worker's frames
 * wait for the page, with a probe of its own: a made-up draw, and a page loaded
 * by a 14.3 ms task ten times a second. That task was the desk's render as the
 * 2026-11-13 audit found it, and the desk has been cut down since: on
 * 2026-12-06 the real page with a band playing rendered the App 0.6 times a
 * second, not ten, and what still made its frames late was a fader being ridden
 * and a look fading in. So whether the plate's own thread is worth its cost
 * (50d, 52-12) cannot be decided on the probe's load. This plays the app itself
 * under the loads a set has, twice: the engine where it ships, on the page, and
 * the engine in its worker (`?engine=worker`).
 *
 * The four loads, in the order a set meets them:
 *
 *   quiet         nothing plays and nobody touches the desk.
 *   band          the simulated band, which the ear, the meters and the plate hear.
 *   band + fader  a MIDI fader rides the Dimmer, a message each 1/60 s. It
 *                 comes in through the page's own MIDI door (a stubbed input),
 *                 so it takes the road a real one takes.
 *   band + Go     Go is pressed on an eight-second fade to another look, which
 *                 steps the settings some thirty times a second in React.
 *
 * Which frames are counted. The desk asks for animation frames of its own
 * (meters, knobs), so timing every callback in the page's global reads the
 * desk's as well as the plate's, and the page's arm would be compared on a
 * mixture the worker's arm does not have. A plate's frame is the one that hands
 * the GPU its work, so `GPUQueue.submit` is watched too and only the callbacks
 * that submitted are read. Each gives three times: how late it started after its
 * refresh's stamp, how long its own script ran, and how long since the last
 * plate frame began. A frame is `missed` when its lateness and its script
 * together pass the display's refresh, the same rule as the probe's: it cannot
 * be shown on the refresh it was for. The refresh is measured on an empty page
 * first, because a plate that drops every other frame would otherwise
 * be held to half the display's rate and miss nothing. A thread that is
 * blocked asks for one frame when it is let go, however many refreshes went by,
 * so its stall is one late frame and hides from a percentile of them: on made
 * data, a 100 ms block every forty frames at 120 Hz read 0.3 ms late at the
 * 95th with a quarter of the refreshes drawn by nobody. So the refreshes that
 * passed with no plate frame are counted too, from the stamps (`empty`), and a
 * reading is both numbers together.
 *
 * What it does not judge. There is no bar on worker against page here. The bar
 * the probe carries ("at most a quarter") is the owner's call
 * (docs/plan/needs/19ak-64h) and this reading is what the call is made from, so
 * the numbers are printed and the lines hold only the reading honest: the engine
 * was in the thread the arm names, each load really ran, and enough frames were
 * drawn to have a 95th percentile.
 *
 * Those frames are a load's over all its tries, and the 95th and the missed
 * share are taken over them together. The first real reading took a 95th in each
 * try and then the middle of the three, and asked every try for a hundred
 * frames: at 512² the owner's smaller Mac is held by its GPU to 9 to 24 plate
 * frames a second, so eight seconds gave as few as 73, and the 95th of 73 is
 * the third-worst frame and moves with one hiccup. A longer window is not open to
 * the Go load (a fade is eight seconds and then it is over), so the count is
 * made up by tries: three of them gave 265 at the fewest. The longest gap, the
 * frame rate and the step rate stay the middle try's, because a worst of three
 * windows is the machine's one bad moment and not the load's. On a software GPU the plate draws a frame in
 * seconds; there the lines still say whether the reading works, and the numbers
 * are owed to a Mac.
 *
 * Both arms are pinned to one solver grid and one step rate (`sim`, `steps`):
 * the governor would otherwise give a slow arm less to do and hide what
 * it lost. The arms take turns at going first, so a machine that warms up
 * does not favour one.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { BEAT_MS, BEAT_STALL_MS, gapSummary, gapWords, longGaps, madeGaps, threadWork, workTogether, workWords } from './offthread-gaps.mjs';

const PORT = port(4399);
const SETTLE_MS = 3000;
const FADE_SECONDS = 8;
/** Boot on a real GPU is a few seconds; on a software one the first frames take minutes. */
const BOOT_MS = 300_000;

const FADER_MAP = {
  format: 'chromaglass-midi', version: 1, name: 'offthread',
  bindings: [{ id: 'fader', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'setting', key: 'dimmer', min: 0, max: 1 }, mode: 'absolute' }],
};

/** Before the app's first script: the Perform desk, the audio source, and one MIDI input the harness plays. */
const SETUP = ({ source, map }) => {
  sessionStorage.setItem('chromaglass-audio-source', source);
  localStorage.setItem('chromaglass-desk-mode', 'perform');
  localStorage.setItem('chromaglass-midi-enabled', '1');
  localStorage.setItem('chromaglass-midi-map', JSON.stringify(map));
  const input = { id: 'fader', name: 'offthread fader', manufacturer: '', state: 'connected', connection: 'open', type: 'input', onmidimessage: null, addEventListener() {}, removeEventListener() {}, open: async () => input, close: async () => input };
  window.__fader = input;
  const access = { inputs: new Map([[input.id, input]]), outputs: new Map(), sysexEnabled: false, onstatechange: null, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access, configurable: true });
};

/**
 * In either global: record the animation frames that submit GPU work, until
 * READ takes them. With `gaps` (PLAN.md 53-13-4a, `offthread-gaps.mjs` says why)
 * it also keeps the callbacks that submitted nothing, runs a timer whose missed
 * ticks say when the thread was not free, and in a worker times the door's
 * message handler by message type. The handler is wrapped where it stands
 * (`self.onmessage`, set by `src/engine/worker.ts` before anything else), so
 * what is timed is the whole of what a message costs the thread: the engine's
 * own `take` and everything it calls.
 */
const WATCH = ({ gaps, beat, stall }) => {
  if (globalThis.__plate) return;
  const rec = globalThis.__plate = { on: false, frames: [], other: 0, seen: {}, calls: [], stalls: [], tasks: [], beats: 0 };
  // What the plate itself drew with, in whichever thread it is: the engine's own settings object, this frame's.
  const KEYS = ['dimmer', 'gapThickness', 'automateRate', 'plateRock', 'beatSqueeze'];
  const see = () => {
    const drawn = globalThis.__cgRiding?.drawn;
    if (drawn) for (const k of KEYS) (rec.seen[k] ??= new Set()).add(drawn[k]);
  };
  let submits = 0;
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (...a) { submits++; return submit.apply(this, a); };
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (cb) => raf((t) => {
    if (!rec.on) { cb(t); return; }
    const before = submits, began = performance.now();
    try { cb(t); } finally {
      if (submits > before) { rec.frames.push([t, began, performance.now()]); see(); }
      else { rec.other++; if (gaps) rec.calls.push([t, began, performance.now()]); }
    }
  });
  if (!gaps) return;
  let last = 0;
  setInterval(() => {
    const now = performance.now();
    if (rec.on) { rec.beats++; if (last && now - last > stall) rec.stalls.push([last, now]); }
    last = now;
  }, beat);
  if (typeof WorkerGlobalScope !== 'undefined' && typeof self.onmessage === 'function') {
    const take = self.onmessage;
    self.onmessage = function (e) {
      if (!rec.on) return take.call(this, e);
      const began = performance.now();
      try { return take.call(this, e); } finally { rec.tasks.push([began, performance.now(), String(e.data?.type)]); }
    };
  }
};
const START = () => { Object.assign(globalThis.__plate, { frames: [], other: 0, seen: {}, calls: [], stalls: [], tasks: [], beats: 0, on: true }); };
const READ = () => {
  const rec = globalThis.__plate;
  rec.on = false;
  return { frames: rec.frames, other: rec.other, calls: rec.calls, stalls: rec.stalls, tasks: rec.tasks, beats: rec.beats, seen: Object.fromEntries(Object.entries(rec.seen).map(([k, v]) => [k, v.size])) };
};

/** What the engine's own global says of itself; `chromaglassDebug` is where the engine is. */
const ENGINE = () => {
  const d = globalThis.chromaglassDebug?.();
  if (!d) return null;
  // The status and the solver's own size, never the governor's rung: `?sim=` pins the plate past the rung, which goes on saying what it would have picked.
  const s = d.solver?.(), status = d.status;
  return {
    label: String(status?.label ?? ''), software: status?.gpu === 'software', renderer: status?.renderer ?? '', grid: d.gpuN ?? 0, dpr: status?.dpr ?? 0, stepRate: s?.stepRate ?? 0, stepsPerSec: s?.stepsPerSec ?? 0,
    frames: d.frames, laid: d.riding?.laid ?? 0, fresh: d.hearing?.fresh ?? 0,
    // The draw gate's own answers (lib/drawGate.ts): offers it turned down by rule, and offers held because frames were still in flight.
    skipped: Object.values(d.drawGate?.skipped ?? {}).reduce((n, x) => n + x, 0), held: d.drawGate?.ahead?.held ?? 0,
  };
};
const APP = () => ({ renders: window.chromaglassCastState?.()?.appRenders ?? 0 });

const FADER_ON = () => {
  let v = 64, up = 1;
  window.__sweep = setInterval(() => {
    v += up * 2;
    if (v >= 127) { v = 127; up = -1; } else if (v <= 0) { v = 0; up = 1; }
    window.__fader.onmidimessage?.({ data: new Uint8Array([0xb0, 7, v]) });
  }, 1000 / 60);
};
/** Lets go at full light, so the fade that follows is drawn on a lit plate. */
const FADER_OFF = () => { clearInterval(window.__sweep); window.__fader.onmidimessage?.({ data: new Uint8Array([0xb0, 7, 127]) }); };

/** The display's refresh, on a page with nothing on it. */
const REFRESH = () => new Promise((resolve) => {
  const at = [];
  const f = (t) => { at.push(t); if (at.length < 61) requestAnimationFrame(f); else resolve(at.slice(1).map((x, i) => x - at[i]).sort((a, b) => a - b)[30]); };
  requestAnimationFrame(f);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (sorted, q) => sorted[Math.floor(q * (sorted.length - 1))] ?? NaN;
const median = (xs) => at([...xs].sort((a, b) => a - b), 0.5);

/** The most values any setting but the Dimmer took on the plate: what a look fading in moves. */
const moved = (seen) => Math.max(0, ...Object.entries(seen).filter(([k]) => k !== 'dimmer').map(([, n]) => n));

function stats(frames, refresh, seconds) {
  const up = (xs) => xs.sort((a, b) => a - b);
  const late = up(frames.map(([t, a]) => a - t));
  const work = up(frames.map(([, a, b]) => b - a));
  const gap = up(frames.slice(1).map((f, i) => f[1] - frames[i][1]));
  const passed = frames.length > 1 ? Math.round((frames.at(-1)[0] - frames[0][0]) / refresh) : 0;
  const empty = passed ? Math.max(0, passed - (frames.length - 1)) / passed : NaN;
  const missed = frames.filter(([t, , b]) => b - t > refresh).length;
  return {
    frames: frames.length, fps: frames.length / seconds,
    late50: at(late, 0.5), late95: at(late, 0.95), lateWorst: late.at(-1) ?? NaN, earliest: late[0] ?? NaN,
    work50: at(work, 0.5), work95: at(work, 0.95),
    gap95: at(gap, 0.95), gapWorst: gap.at(-1) ?? NaN,
    missed: frames.length ? missed / frames.length : NaN, empty,
    lates: late, over: missed, passed,
  };
}

/** One load in one arm over all its tries: its frames read together, so the 95th is of all of them. */
function pooled(cells) {
  const sum = (key) => cells.reduce((n, s) => n + s[key], 0);
  const late = cells.flatMap((s) => s.lates).sort((a, b) => a - b);
  const passed = sum('passed'), frames = sum('frames');
  return {
    frames, late50: at(late, 0.5), late95: at(late, 0.95), lateWorst: late.at(-1) ?? NaN,
    missed: frames ? sum('over') / frames : NaN,
    empty: passed ? cells.reduce((n, s) => n + (s.passed ? s.empty * s.passed : 0), 0) / passed : NaN,
  };
}

/** One load's window: what the plate drew, what the page did, and what the engine says it got. */
async function window_(page, where, inWorker, refresh, seconds) {
  const e0 = await where().evaluate(ENGINE), a0 = await page.evaluate(APP);
  await where().evaluate(START);
  if (inWorker) await page.evaluate(START);
  const t0 = performance.now();
  await sleep(seconds * 1000);
  const own = await where().evaluate(READ);
  const spent = (performance.now() - t0) / 1000;
  const pageFrames = inWorker ? (await page.evaluate(READ)).frames.length : own.frames.length;
  const a1 = await page.evaluate(APP), e1 = await where().evaluate(ENGINE);
  return {
    ...stats(own.frames, refresh, spent), others: own.other, pageFrames, faded: moved(own.seen), dimmed: own.seen.dimmer ?? 0,
    gaps: longGaps(own, refresh), work: threadWork(own), spent, beats: own.beats / spent, gate: { skipped: e1.skipped - e0.skipped, held: e1.held - e0.held },
    renders: (a1.renders - a0.renders) / spent, laid: e1.laid - e0.laid, fresh: e1.fresh - e0.fresh,
    grid: e1.grid, dpr: e1.dpr, stepRate: e1.stepRate, stepsPerSec: e1.stepsPerSec, engine: e1.label, software: e1.software, renderer: e1.renderer,
  };
}

async function openApp(browser, { source, inWorker, query, gaps }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  let worker = null;
  page.on('worker', (w) => { if (/\/assets\/worker-[^/]*\.js$/.test(w.url())) worker = w; });
  await page.addInitScript(SETUP, { source, map: FADER_MAP });
  await page.goto(`http://localhost:${PORT}/?${query}${inWorker ? '&engine=worker' : ''}`);
  const where = () => (inWorker ? worker : page);
  const until = performance.now() + BOOT_MS;
  for (;;) {
    const e = where() ? await where().evaluate(ENGINE).catch(() => null) : null;
    if (e && e.frames >= 2) break;
    if (performance.now() > until) throw new Error(`the plate did not draw in ${BOOT_MS / 1000} s (${inWorker ? (worker ? 'its worker started' : 'no worker started') : 'on the page'})`);
    await sleep(200);
  }
  const watch = { gaps: !!gaps, beat: BEAT_MS, stall: BEAT_STALL_MS };
  await page.evaluate(WATCH, watch);
  if (inWorker) await worker.evaluate(WATCH, watch);
  await sleep(SETTLE_MS);
  return { page, where };
}

/**
 * Cue a look that is not on and send it on the long fade; the desk's own
 * buttons. Pressed by `click()` in the page: Playwright's own press first waits
 * for the button to hold still over animation frames, which a page drawing a
 * frame in seconds never gives it (30 s ran out on a software GPU).
 */
async function pressGo(page) {
  const press = async (id) => {
    await page.waitForFunction((t) => { const b = document.querySelector(`[data-testid="${t}"]`); return b && !b.disabled; }, id, { timeout: 60_000, polling: 100 });
    await page.evaluate((t) => document.querySelector(`[data-testid="${t}"]`).click(), id);
  };
  await press(`fade-segmented-${FADE_SECONDS}`);
  await press('cue-oil-and-water');
  await press('go-button');
}

async function arm(browser, inWorker, opts) {
  const { seconds, refresh, query, said, gaps } = opts;
  const out = {};
  const keep = (id, s) => { out[id] = s; said(inWorker ? 'worker' : 'page', id, s); };
  const quiet = await openApp(browser, { source: 'none', inWorker, query, gaps });
  keep('quiet', await window_(quiet.page, quiet.where, inWorker, refresh, seconds));
  await quiet.page.close();
  const { page, where } = await openApp(browser, { source: 'simulated', inWorker, query, gaps });
  const read = () => window_(page, where, inWorker, refresh, seconds);
  keep('band', await read());
  await page.evaluate(FADER_ON);
  await sleep(2500);   // the fader has to cross the setting before it takes hold (soft takeover)
  keep('fader', await read());
  await page.evaluate(FADER_OFF);
  await sleep(1000);
  await pressGo(page);
  keep('go', await window_(page, where, inWorker, refresh, Math.min(seconds, FADE_SECONDS)));
  await page.close();
  return out;
}

const LOADS = [['quiet', 'quiet'], ['band', 'band'], ['fader', 'band + fader'], ['go', 'band + Go fade']];
const ms = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');

export async function readApp({ seconds, tries, json, hosted, sim, gaps }) {
  if (!existsSync('dist/index.html')) {
    console.log(' FAIL there is a build to read — no dist/; run `npm run build` first');
    return 1;
  }
  let failed = 0;
  const line = (ok, what, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${what} — ${detail}`); };
  const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
  let browser = null;
  try {
    await untilServing(PORT, { child: server });
    browser = await launchChromium(chromium, {
      present: true,
      args: ['--autoplay-policy=no-user-gesture-required', ...(process.platform === 'darwin' ? ['--enable-unsafe-webgpu'] : [])],
    });
    const blank = await browser.newPage();
    const refresh = await blank.evaluate(REFRESH);
    await blank.close();
    const query = `debug&tier=local&look=classic&play=0&sim=${sim}&steps=60`;
    const runs = [];
    // Said as it goes: a reading of minutes that stops half way still says how far it got.
    const said = (a, id, s) => console.log(`  read ${a}, ${id}: ${s.frames} plate frames, late ${ms(s.late95)} ms at the 95th`);
    for (let k = 0; k < tries; k++) {
      const pair = {};
      for (const inWorker of k % 2 ? [true, false] : [false, true]) pair[inWorker ? 'worker' : 'page'] = await arm(browser, inWorker, { seconds, refresh, query, said, gaps });
      runs.push(pair);
    }
    const engine = runs[0].page.band.engine;
    const software = hosted || runs.some((r) => r.page.band.software || r.worker.band.software);
    console.log(`\n  the real app, 1280×800, Perform desk, ${engine}, ${runs[0].page.band.renderer}; a display refresh is ${refresh.toFixed(1)} ms; ${tries} tr${tries === 1 ? 'y' : 'ies'} of ${seconds} s a load\n`);
    runs.forEach((r, k) => {
      for (const [id, name] of LOADS) for (const a of ['page', 'worker']) {
        const s = r[a][id];
        console.log(`  try ${k + 1}, ${name.padEnd(15)}${a.padEnd(7)} late ${ms(s.late50)} / ${ms(s.late95)} / ${ms(s.lateWorst)} ms (middle, 95th, worst); script ${ms(s.work50)} / ${ms(s.work95)}; ${s.fps.toFixed(1)} plate frames/s, longest gap ${ms(s.gapWorst)}, ${(s.missed * 100).toFixed(0)}% missed, ${(s.empty * 100).toFixed(0)}% of refreshes empty; other callbacks ${s.others}; App ${s.renders.toFixed(1)}/s; ${s.grid}² at ${s.dpr}×, ${s.stepsPerSec.toFixed(0)} of ${s.stepRate} steps/s`);
      }
    });
    console.log(`\n  the ${tries} tr${tries === 1 ? 'y' : 'ies'} together, page → worker${software ? ' (a software GPU: these numbers are owed to a Mac)' : ''}`);
    for (const [id, name] of LOADS) {
      const mid = (a, key) => median(runs.map((r) => r[a][id][key]));
      const whole = Object.fromEntries(['page', 'worker'].map((a) => [a, pooled(runs.map((r) => r[a][id]))]));
      const pair = (key, f = ms) => `${f(mid('page', key))} → ${f(mid('worker', key))}`;
      const both = (key, f = ms) => `${f(whole.page[key])} → ${f(whole.worker[key])}`;
      const share = (x) => `${(x * 100).toFixed(0)}%`;
      console.log(`  ${name.padEnd(15)} late in the middle ${both('late50')}, at the 95th ${both('late95')}, at worst ${both('lateWorst')} ms, of ${both('frames', String)} frames; missed ${both('missed', share)}; refreshes empty ${both('empty', share)}; the middle try: ${pair('fps')} frames/s, longest gap ${pair('gapWorst')} ms, ${pair('stepsPerSec', (x) => x.toFixed(0))} steps/s`);
    }
    if (gaps) {
      console.log(`\n  what the long gaps were made of (a timer of ${BEAT_MS} ms ticks in each thread; see scripts/offthread-gaps.mjs)`);
      runs.forEach((r, k) => {
        for (const [id, name] of LOADS) for (const a of ['page', 'worker']) {
          const s = r[a][id];
          console.log(`  try ${k + 1}, ${name.padEnd(15)}${a.padEnd(7)} ${gapWords(gapSummary(s.gaps), s.gate)}`);
        }
      });
      console.log(`\n  the ${tries} tr${tries === 1 ? 'y' : 'ies'} together, long gaps by cause, page → worker`);
      for (const [id, name] of LOADS) {
        const whole = Object.fromEntries(['page', 'worker'].map((a) => [a, gapSummary(runs.flatMap((r) => r[a][id].gaps))]));
        const both = (key) => `${whole.page[key]} → ${whole.worker[key]}`;
        console.log(`  ${name.padEnd(15)} ${both('n')} long gaps: busy ${both('busy')}, asked and not drawn ${both('undrawn')}, not asked ${both('unasked')}`);
      }
      console.log(`\n  what each thread carried, the ${tries} tr${tries === 1 ? 'y' : 'ies'} together (the page's messages are not timed; a message's handler is script, so its time reads on a software GPU too)`);
      for (const [id, name] of LOADS) for (const a of ['page', 'worker']) {
        const cells = runs.map((r) => r[a][id]);
        console.log(`  ${name.padEnd(15)}${a.padEnd(7)} ${workWords(workTogether(cells.map((s) => s.work)), cells.reduce((n, s) => n + s.spent, 0))}`);
      }
    }
    console.log('');

    const all = (f) => runs.every((r) => f(r));
    const each = (f) => runs.map(f).join('; ');
    const cells = (r) => ['page', 'worker'].flatMap((a) => LOADS.map(([id]) => r[a][id]));
    line(all((r) => LOADS.every(([id]) => r.page[id].frames > 0 && r.worker[id].frames > 0 && r.worker[id].pageFrames === 0)),
      'the plate is drawn on the page in one arm, and in its worker alone in the other',
      each((r) => `page arm ${LOADS.map(([id]) => r.page[id].frames).join('/')} plate frames; worker arm ${LOADS.map(([id]) => r.worker[id].frames).join('/')}, the page there drew ${LOADS.map(([id]) => r.worker[id].pageFrames).join('/')}`));
    line(all((r) => cells(r).every((s) => s.grid > 0 && s.dpr > 0 && s.stepRate > 0 && s.grid === cells(r)[0].grid && s.dpr === cells(r)[0].dpr && s.stepRate === cells(r)[0].stepRate)),
      'both arms solve one grid at one sharpness, asked for one step rate',
      each((r) => [...new Set(cells(r).map((s) => `${s.grid}² at ${s.dpr}×, ${s.stepRate} steps/s`))].join(' and ')));
    line(all((r) => ['page', 'worker'].every((a) => r[a].band.fresh > 0)), 'the band is heard by the plate in both arms',
      each((r) => `${r.page.band.fresh} and ${r.worker.band.fresh} fresh readings`));
    line(all((r) => ['page', 'worker'].every((a) => r[a].fader.dimmed >= 20 && r[a].band.dimmed === 1 && r[a].band.laid === 0)), "the fader's ride moves the plate's Dimmer, and nothing rides before it",
      each((r) => `${r.page.fader.dimmed} and ${r.worker.fader.dimmed} values of the Dimmer drawn, ${r.page.band.dimmed} and ${r.worker.band.dimmed} before; ${r.page.fader.laid} and ${r.worker.fader.laid} frames ridden, ${r.page.band.laid} and ${r.worker.band.laid} before`));
    line(all((r) => ['page', 'worker'].every((a) => r[a].go.renders >= 10 && r[a].go.renders > 2 * r[a].band.renders && r[a].go.faded >= 20 && r[a].band.faded === 1)), 'Go fades: the App steps the look at least ten times a second, and the plate draws the steps',
      each((r) => `${r.page.go.renders.toFixed(1)} and ${r.worker.go.renders.toFixed(1)} App renders/s, ${r.page.band.renders.toFixed(1)} and ${r.worker.band.renders.toFixed(1)} on the band alone; one setting drawn at ${r.page.go.faded} and ${r.worker.go.faded} values, ${r.page.band.faded} and ${r.worker.band.faded} on the band alone`));
    line(all((r) => cells(r).every((s) => s.earliest > -1 && s.earliest < refresh)), "every frame's lateness is on the clock its stamp is on",
      each((r) => `the earliest frame of a load ${ms(Math.min(...cells(r).map((s) => s.earliest)))} to ${ms(Math.max(...cells(r).map((s) => s.earliest)))} ms after its stamp`));
    if (gaps) {
      const made = madeGaps();
      line(made.ok, 'made gaps are told apart: a busy thread, refreshes asked and not drawn, refreshes never asked', made.detail);
      // A timer that never ran would call every gap "not asked" or "not drawn" and none "busy": the stretches without a tick are only stretches if there were ticks.
      const beats = cells(runs[0]).length ? Math.min(...runs.flatMap((r) => cells(r).map((s) => s.beats))) : 0;
      if (software) console.log(` owed the timer ticked through every load — a software GPU holds the thread for seconds (fewest ${beats.toFixed(0)} ticks/s); read it on a Mac`);
      else line(beats >= 0.4 * 1000 / BEAT_MS, "the timer ticked in the plate's thread through every load", `fewest ${beats.toFixed(0)} ticks a second of ${(1000 / BEAT_MS).toFixed(0)}`);
    }
    if (software) console.log(' owed enough frames for a 95th percentile — a software GPU; read it on a Mac');
    else {
      const drawn = ['page', 'worker'].flatMap((a) => LOADS.map(([id]) => pooled(runs.map((r) => r[a][id])).frames));
      line(drawn.every((n) => n >= 100), 'every load drew at least 100 plate frames in each arm, its tries together', `fewest ${Math.min(...drawn)}`);
    }
    if (json) console.log(JSON.stringify({ refresh, engine, software, runs }, (k, v) => (k === 'lates' ? undefined : v)));
  } catch (e) {
    line(false, 'the reading ran to its end', e?.message ?? String(e));
  } finally {
    await browser?.close().catch(() => {});
    try { process.kill(-server.pid, 'SIGKILL'); } catch { /* it had ended */ }
  }
  return failed;
}
