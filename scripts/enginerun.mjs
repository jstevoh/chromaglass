/**
 * Whether the engine's loop runs on a host's clock (PLAN 50c-7d-11).
 *
 *   npm run enginerun
 *
 * The loop's run (`src/engine/frame/run.ts`) asked the window's
 * `requestAnimationFrame` for every next frame. The page has one and so does
 * a worker, but the Mac app's Dawn helper has none: its frames come from the
 * display link the native app owns (13-native-6b). Now the run takes a
 * scheduler (`ask`, `cancel`) from its host and the page's default is the
 * animation frame. This check makes the run in plain Node, where there is no
 * `requestAnimationFrame` at all, drives it from a scheduler of its own that
 * answers on ticks it hands out, and counts what the loop does:
 *
 *   1. Driven. The loop's frame (a stand-in that counts and then asks for the
 *      next, as the real frame's last line, `rearm()`, does) is drawn once on
 *      every tick of a 60 Hz host for ten seconds, and only ever one frame is
 *      waiting with the host: the loop asks for its next and no more.
 *   2. The host's refresh time. Each tick is stamped with the time its refresh
 *      began, and the callback runs late by up to 3 ms, as a busy helper's
 *      would; the frame is handed the host's stamp, not the time it ran.
 *   3. The draw gate on the host's ticks. A 120 Hz host with the solver
 *      stepping sixty times a second draws each image once (47p-7c-2w): about
 *      half the ticks, turned-down ticks re-asked through the host's scheduler
 *      so the clock keeps ticking. At 120 steps a second, every tick.
 *   4. Stop and start. `stopLoop` cancels the frame waiting with the host, so
 *      no tick draws; `startLoop` brings it back.
 *   5. A frame that throws is re-asked through the host's scheduler, not the
 *      window's: the loop carries on, and frames that keep throwing call the
 *      self-heal once per `SELF_HEAL_FRAMES`.
 *   6. The projector's ask cancels the frame waiting with the host and draws.
 *   7. The page's default. Made with no scheduler, the run asks the global
 *      `requestAnimationFrame` (stood in here, then taken away again).
 *
 * The control is the run as it was before this change, rebuilt from today's
 * file by putting the global calls back where the scheduler's are
 * (`scheduler.ask(` -> `requestAnimationFrame(`, `scheduler.cancel(` ->
 * `cancelAnimationFrame(`), so it stays the before of whatever the run grows
 * into. Driven the same way in Node it must draw nothing (it throws asking a
 * clock this host does not have), or the check cannot tell a run on the host's
 * clock from one on the window's.
 *
 * Node only, no GPU, no browser; the bundle is required to hold nothing from
 * React or the page (the engine's contract, src/engine/README.md).
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// The npm script runs this bundled from node_modules/.cache, so the repository is the working folder, not this file's.
const ROOT = process.cwd();
const RUN = join(ROOT, 'src/engine/frame/run.ts');
const CACHE = join(ROOT, 'node_modules/.cache/enginerun');
mkdirSync(CACHE, { recursive: true });

const checks = [];
const check = (name, ok, detail) => { checks.push({ ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };

const esopts = {
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error', metafile: true,
  loader: { '.wgsl': 'text', '.css': 'empty' },
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.MODE': '"production"', 'process.env.NODE_ENV': '"production"' },
};

/** Bundles `run.ts` (or a text of it) to a module of its own and imports it fresh. */
async function load(name, contents) {
  const entry = contents === undefined
    ? { entryPoints: [RUN] }
    : { stdin: { contents, resolveDir: join(ROOT, 'src/engine/frame'), sourcefile: 'run.ts', loader: 'ts' } };
  const r = await build({ ...esopts, ...entry });
  const file = join(CACHE, `${name}.mjs`);
  writeFileSync(file, r.outputFiles[0].text);
  return { mod: await import(file), inputs: Object.keys(r.metafile.inputs) };
}

/*
  The engine's clock. The run reads `performance.now()` to stamp an ask and to
  fall back for a stamp it cannot use; the host's ticks are on that clock, so
  the check owns it. Restored with `delete`, which brings back the prototype's
  own (a bound copy would not be the same function).
*/
let clock = 1000;
performance.now = () => clock;
const restoreClock = () => { delete performance.now; };

/**
 * A host's scheduler, the way the Mac helper's display link would be one:
 * `ask` queues the frame under a new id, `cancel` drops it, `tick(ts, lagMs)`
 * answers everything queued with the refresh's stamp, the callback running
 * `lagMs` after it. Counts what the run asked of it.
 */
function hostScheduler() {
  const waiting = new Map();
  let nextId = 1;
  const s = {
    asks: 0, cancels: 0, mostWaiting: 0,
    ask(frame) { s.asks++; const id = nextId++; waiting.set(id, frame); s.mostWaiting = Math.max(s.mostWaiting, waiting.size); return id; },
    cancel(id) { s.cancels++; waiting.delete(id); },
    waiting: () => waiting.size,
    tick(ts, lagMs = 0) {
      const due = [...waiting.values()];
      waiting.clear();
      clock = ts + lagMs;
      for (const f of due) f(ts);
    },
  };
  return s;
}

/** A run on `scheduler` (or the default with none), its frame a counter that re-arms as the real frame's last line does. */
function makeHarness(mod, { scheduler, stepRate = 60, throws = () => false } = {}) {
  const h = { frames: 0, heals: 0, stamps: [], run: null };
  const plateTsRef = { current: null };
  const refs = {
    governorRef: { current: { stepRate } },
    renderingRef: { current: false },
    plateTsRef,
    gpu: { renderer: {}, ahead: null },
    healStage: () => { h.heals++; },
    renderFrame: () => {
      if (throws(h)) throw new Error('a planted frame fault');
      h.frames++;
      h.stamps.push(plateTsRef.current);
      h.run.rearm();
    },
  };
  if (scheduler) refs.scheduler = scheduler;
  h.run = mod.makeRun(refs);
  return h;
}

/** Ticks a host at `hz` for `seconds`, each callback up to `lagMs` late (a fixed pseudo-random draw, so every run is the same). */
function drive(sched, hz, seconds, lagMs = 0, from = clock) {
  const period = 1000 / hz;
  const ticks = [];
  let seed = 7;
  for (let i = 1; i <= Math.round(hz * seconds); i++) {
    seed = (seed * 16807) % 2147483647;
    const ts = from + i * period;
    ticks.push(ts);
    sched.tick(ts, lagMs * (seed / 2147483647));
  }
  return ticks;
}

// The run reads `SELF_HEAL_FRAMES` from sim/stepping.ts, whose imports name WebGPU's usage flags at load, as a
// worker's or the Dawn helper's global scope has them; plain Node does not, so the flags are stood in (the
// other Node harnesses that load the solver's modules do the same, scripts/eargc.mjs).
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUColorWrite ??= { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 };

const hadRaf = typeof globalThis.requestAnimationFrame !== 'undefined' || typeof globalThis.window !== 'undefined';
const errors = [];
const consoleError = console.error;
console.error = (...a) => { errors.push(a); };

try {
  // ── The run alone, on no window ──────────────────────────────────────────
  const { mod, inputs } = await load('run');
  const bad = inputs.filter((p) => /(^|\/)node_modules\/react(-dom)?\//.test(p) || /(^|\/)src\/(components|hooks|app)\//.test(p));
  check('src/engine/frame/run.ts bundles with nothing from react, src/components/, src/hooks/ or src/app/, and loads with no requestAnimationFrame',
    inputs.length > 1 && !bad.length && !hadRaf && typeof mod.makeRun === 'function',
    bad.length ? bad.slice(0, 4).join(', ') : `${inputs.length} files, requestAnimationFrame ${hadRaf ? 'present' : 'absent'}`);

  // 1 + 2. Driven at 60 Hz for ten seconds, each callback up to 3 ms late.
  {
    const sched = hostScheduler();
    const h = makeHarness(mod, { scheduler: sched });
    h.run.startLoop();
    const ticks = drive(sched, 60, 10, 3);
    check('a 60 Hz host draws the loop once a tick, one frame waiting at most', h.frames === ticks.length && sched.mostWaiting === 1,
      `${h.frames} frames on ${ticks.length} ticks, at most ${sched.mostWaiting} waiting, ${sched.asks} asks`);
    const stampsOk = h.stamps.length === ticks.length && h.stamps.every((s, i) => s === ticks[i]);
    const ran = clock - ticks[ticks.length - 1];
    check('the frame is handed the host\'s refresh time, not the time its callback ran', stampsOk && ran > 0,
      `${h.stamps.filter((s, i) => s === ticks[i]).length}/${ticks.length} stamps the host's, last callback ${ran.toFixed(2)} ms after its refresh`);

    // 4. Stop and start.
    h.run.stopLoop();
    const before = h.frames;
    const stopped = drive(sched, 60, 1);
    const afterStop = h.frames - before;
    const waitingStopped = sched.waiting();
    h.run.startLoop();
    const restarted = drive(sched, 60, 1);
    const afterStart = h.frames - before - afterStop;
    check('stopLoop cancels the frame waiting with the host; startLoop brings the loop back', afterStop === 0 && waitingStopped === 0 && afterStart === restarted.length,
      `${afterStop} frames on ${stopped.length} stopped ticks (${waitingStopped} waiting), ${afterStart} on ${restarted.length} after start`);

    // 6. The projector's ask cancels what waits with the host and draws. Asked three quarters of a refresh after
    // the host's last frame: within 0.6 of one the gate takes it for that refresh's, already drawn (lib/drawGate.ts).
    const cancels = sched.cancels;
    const framesBefore = h.frames;
    clock += (1000 / 60) * 0.75;
    h.run.askFrame(clock);
    check('the projector\'s ask cancels the frame waiting with the host and draws', h.frames === framesBefore + 1 && sched.cancels > cancels && sched.waiting() === 1,
      `${h.frames - framesBefore} drawn, ${sched.cancels - cancels} cancelled, ${sched.waiting()} waiting after (the frame's own re-arm)`);
    h.run.stopLoop();
  }

  // 3. The draw gate on the host's ticks: 120 Hz, sixty steps a second, then 120.
  for (const [rate, want] of [[60, 0.5], [120, 1]]) {
    const sched = hostScheduler();
    const h = makeHarness(mod, { scheduler: sched, stepRate: rate });
    clock += 1000;
    h.run.startLoop();
    const ticks = drive(sched, 120, 10, 2);
    const share = h.frames / ticks.length;
    // The gate learns the screen's refresh from eight gaps before it draws once an image: a handful of ticks over half.
    const ok = Math.abs(share - want) < 0.02 && sched.mostWaiting === 1;
    check(`a 120 Hz host at ${rate} steps a second draws ${want === 1 ? 'every tick' : 'each image once (about half the ticks)'}; a turned-down tick re-asks the host`, ok,
      `${h.frames} frames on ${ticks.length} ticks (${(share * 100).toFixed(1)} %), ${sched.asks} asks, at most ${sched.mostWaiting} waiting`);
    h.run.stopLoop();
  }

  // 5. A frame that throws: re-asked through the host, healed once per SELF_HEAL_FRAMES.
  {
    const sched = hostScheduler();
    let n = 0;
    const h = makeHarness(mod, { scheduler: sched, throws: () => (n++ % 400) < 200 });
    clock += 1000;
    h.run.startLoop();
    const ticks = drive(sched, 60, 20);
    // 1,200 ticks in runs of 200 throwing then 200 drawing: three runs of 200 throws, each healing once per
    // SELF_HEAL_FRAMES in a row (read from the file, so the line follows the constant) and logging its first
    // throw and one more per heal's restart of the count (the log's five-second spacing never passes here).
    const selfHeal = Number(readFileSync(join(ROOT, 'src/sim/stepping.ts'), 'utf8').match(/export const SELF_HEAL_FRAMES = (\d+);/)?.[1]);
    const healsWant = 3 * Math.floor(200 / selfHeal);
    const logsWant = 3 * (1 + Math.floor(200 / selfHeal) - (200 % selfHeal === 0 ? 1 : 0));
    const logged = errors.filter((a) => String(a[0]).includes('a frame threw')).length;
    check('a frame that throws is re-asked through the host and the loop carries on; frames that keep throwing heal',
      healsWant > 0 && h.frames === 600 && h.heals === healsWant && logged === logsWant && sched.mostWaiting === 1,
      `${h.frames} drawn of ${ticks.length} ticks with ${ticks.length - h.frames} throwing, ${h.heals} heals (${healsWant} at SELF_HEAL_FRAMES ${selfHeal}), ${logged} logged (${logsWant}), at most ${sched.mostWaiting} waiting`);
    h.run.stopLoop();
  }

  // 7. The page's default: the global animation frame, looked up when asked.
  {
    const raf = hostScheduler();
    globalThis.requestAnimationFrame = (f) => raf.ask(f);
    globalThis.cancelAnimationFrame = (id) => raf.cancel(id);
    try {
      const h = makeHarness(mod, {});
      clock += 1000;
      h.run.startLoop();
      const ticks = drive(raf, 60, 2);
      h.run.stopLoop();
      check('with no scheduler the run asks the page\'s requestAnimationFrame, as before', h.frames === ticks.length && raf.asks >= ticks.length && raf.waiting() === 0,
        `${h.frames} frames on ${ticks.length} animation frames, ${raf.asks} asks, ${raf.cancels} cancels`);
    } finally {
      delete globalThis.requestAnimationFrame;
      delete globalThis.cancelAnimationFrame;
    }
  }

  // ── The control: the run on the window's clock, rebuilt from today's file ──
  {
    const text = readFileSync(RUN, 'utf8');
    const asks = text.split('scheduler.ask(').length - 1;
    const cancels = text.split('scheduler.cancel(').length - 1;
    const before = text.replaceAll('scheduler.ask(', 'requestAnimationFrame(').replaceAll('scheduler.cancel(', 'cancelAnimationFrame(');
    const { mod: old } = await load('control', before);
    const sched = hostScheduler();
    const h = makeHarness(old, { scheduler: sched });
    let threw = '';
    try { h.run.startLoop(); drive(sched, 60, 1); } catch (err) { threw = String(err?.message ?? err); }
    check('control: the run with the window\'s calls put back draws nothing on a host without them', asks >= 3 && cancels >= 4 && h.frames === 0 && sched.asks === 0 && /(request|cancel)AnimationFrame is not defined/.test(threw),
      `${asks} asks and ${cancels} cancels put back; ${h.frames} frames, ${sched.asks} asks of the host${threw ? `, threw "${threw.slice(0, 60)}"` : ''}`);
  }
} finally {
  console.error = consoleError;
  restoreClock();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} ok`);
process.exit(failed ? 1 : 0);
