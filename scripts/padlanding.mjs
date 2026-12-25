/**
 * A pad hit lands on the frame its own time says, through the app's own path.
 *
 *     npm run padlanding                 # builds, then drives the app
 *     npm run padlanding -- --break      # the MIDI reader drops the note's time: must go red
 *     npm run padlanding -- --break hop  # the hop to the engine's worker drops it: must go red
 *     npm run padlanding -- --engine page    # one half alone (page or worker), to run the two side by side
 *     PW_WEBGPU=1 npm run padlanding     # the same run on a machine with no GPU (about 80 s)
 *
 * Input Delay (PLAN 54i-2) lays every hand at the time it was made plus a
 * fixed delay, so a busy page cannot make a pad's lag wander. That time is a
 * number handed along: the MIDI driver's `timeStamp` into `useMidi`'s
 * `ev.at`, through `usePadHits` and the wall's handle, over the hop to the
 * engine's worker, and into the plate's held line, whose `releaseHeld` lets
 * it go at the head of a frame. Each hand on it is one optional argument, and
 * dropping one is silent: the plate takes the moment the hit arrived instead,
 * everything still sounds and pours, and the lag is back. `npm run
 * inputstamp` proves the line at both ends in node and cannot see the middle;
 * nothing did (54i-2c).
 *
 * So this drives the built app, once with its engine on the page and once in
 * its worker, served by the real show server, at an Input Delay of 80 ms.
 * The engine's own animation frames are held, and the frames are asked for
 * (`window.__chromaglassFrame`, the projector's own ask) at moments this
 * picks, so "which frame should it land on" has one answer on a fast machine
 * and a slow one: the first whose head is at or past the hit's due. Two hits go
 * in together:
 *
 *   - one stamped 60 ms before it arrived, as a note is that waited out a
 *     long task. It is due at its stamp + 80, which is 20 ms after arrival;
 *   - one with no stamp, the control. It is due 80 ms after arrival.
 *
 * and a frame is asked just before and just after each due (`ASKS`). The
 * stamped one must pass over the frame before its due and land on the one
 * after, which is well before the control's, and the control the same at its
 * own. So a plate that lays everything on arrival, holds everything, holds for
 * the wrong time or loses the stamp anywhere on the way each fails a line.
 * What landed is the plate's own record (`chromaglassDebug().landed()`,
 * `src/engine/heldGestures.ts`): the start time the line held each hit from,
 * the head of the frame that laid it, and the heads of the frames around it,
 * which say how closely this run could tell a delay of 80 ms from another.
 *
 * Through two doors, since two hands use the path:
 *
 *   1. a controller's note, by the browser's MIDI port (a port of this
 *      check's own behind `navigator.requestMIDIAccess`). Its start must be
 *      the driver's stamp to the microsecond, and both things a note does,
 *      the pad's gesture and the envelope's strike, must land on that frame;
 *   2. a pad on the phone, as the message the phone sends (`pad-hold`, `at`
 *      on the show server's clock), over a real socket through the real
 *      server. Its start is mapped between three clocks, so it is held to
 *      `CLOCK_TOL` of the time this process says it was made, and the pads
 *      wait until both ends have had a round trip short enough for that.
 *
 * A pair whose frames came too late to tell the two apart (a machine that
 * stopped for a moment) judges nothing and is sent again, up to `TRIES` times;
 * if none was timely the line fails, saying so. That is read from the frames'
 * heads alone, never from where the hits went: a frame that came in time and
 * laid nothing is a fault and fails at once.
 *
 * `--break` is the fault itself, not a stand-in: the served bundle has
 * `useMidi`'s `ev.at = trustStamp(...)` rewritten to nothing, and the run
 * stops if that line cannot be found to rewrite. `--break hop` takes `at` off
 * what the page posts to the worker, so only the worker's lines may go red.
 *
 * Needs a display to present into (headed, `scripts/chromium.mjs`), like
 * `engineworker`, whose way of holding the frames this is.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { WebSocket } from 'ws';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4414, 'PADLANDING_PORT');
const KEY = '24681357';
const breakAt = process.argv.indexOf('--break');
const BREAK = breakAt < 0 ? null : process.argv[breakAt + 1] ?? 'midi';
if (BREAK !== null && BREAK !== 'midi' && BREAK !== 'hop') throw new Error(`--break takes midi or hop, not ${BREAK}`);
const engineAt = process.argv.indexOf('--engine');
const ENGINES = engineAt < 0 ? ['page', 'worker'] : [process.argv[engineAt + 1]];
if (!ENGINES.every((e) => e === 'page' || e === 'worker')) throw new Error('--engine takes page or worker');

const DELAY = 80;
/** How long before it arrived the stamped hit says it was made. */
const AGE = 60;
/**
 * When frames are asked, ms after arrival: one to pass over and one to land on
 * at the stamped hit's due (DELAY - AGE = 20) and again at the control's
 * (DELAY = 80), and two more in case the machine was slow.
 */
const ASKS = [10, 30, 70, 90, 150, 400];
const TRIES = 8;
/** The phone's stamp crosses three clocks, each read to within half a round trip; `RTT` is the longest round trip that counts as having read one. */
const RTT = 8;
const CLOCK_TOL = RTT + 2;
/** Software WebGPU needs most of a minute for its first frames; a Mac a second or two. */
const BOOT_MS = 240_000;

const results = [];
const line = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, every) => {
  for (const by = Date.now() + ms; ;) {
    const v = await fn();
    if (v || Date.now() > by) return v;
    await sleep(every);
  }
};
const ms = (v) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(1)} ms`;

const MAP = JSON.stringify({
  format: 'chromaglass-midi', version: 1, name: 'padlanding', bindings: [0, 1].map((n) => ({
    id: `pad${n}`, source: { kind: 'note', channel: 0, number: 60 + n }, target: { kind: 'pad', tool: 'dropper', lane: 2 + 3 * n }, mode: 'momentary',
  })),
});

/*
  The page's half, before the app starts: a MIDI port the check can play, and
  a note of when each phone hit reached the page and how long the page's own
  clock pings took. `__ask` asks the frames from inside the page, because a
  call from this process takes a few milliseconds of its own, and never the
  same few.
*/
const SETUP = ({ map, asks, hop }) => {
  const input = { id: 'pads-in', name: 'Pads', onmidimessage: null };
  window.__midiIn = input;
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([[input.id, input]]), outputs: new Map(), onstatechange: null });
  localStorage.setItem('chromaglass-midi-enabled', '1');
  localStorage.setItem('chromaglass-midi-map', map);
  window.__ask = () => { for (const t of asks) setTimeout(() => window.__chromaglassFrame?.(), t); };
  window.__phoneHits = [];
  window.__rtt = Infinity;
  window.WebSocket = class extends window.WebSocket {
    constructor(...a) {
      super(...a);
      // First on the socket, so this is read before the app's own reader runs.
      this.addEventListener('message', (e) => {
        if (typeof e.data === 'string' && e.data.includes('"clock-pong"')) window.__rtt = Math.min(window.__rtt, performance.now() - JSON.parse(e.data).t0);
        if (typeof e.data !== 'string' || !e.data.includes('"pad-hold"') || !e.data.includes('"hit"')) return;
        if (window.__phoneHits.push(performance.now()) === 1) window.__ask();
      });
    }
  };
  if (hop) {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...rest) {
      if (m && (m.type === 'gesture' || m.type === 'command')) { const { at: _at, ...bare } = m; return post.call(this, bare, ...rest); }
      return post.call(this, m, ...rest);
    };
  }
};

/** Two notes in one task, the first stamped `age` before now and the second not at all, each let go at once so no held pour follows. */
const PLAY = (age) => {
  const arrived = performance.now(), stamp = arrived - age;
  window.__ask();
  for (const [note, timeStamp] of [[60, stamp], [61, 0]]) {
    window.__midiIn.onmidimessage({ data: new Uint8Array([0x90, note, 110]), timeStamp });
    window.__midiIn.onmidimessage({ data: new Uint8Array([0x80, note, 0]), timeStamp });
  }
  return { arrived, stamp };
};

async function startServer(dir) {
  const env = { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, SHOW_KEY_FILE: join(dir, 'key'), OSC_PORT: '0' };
  const proc = spawn(process.execPath, ['server/remote-server.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  const up = await until(() => fetch(`http://localhost:${PORT}/remote-info.json`).then((r) => r.ok, () => false), 20_000, 100);
  if (!up || proc.exitCode !== null) { proc.kill(); throw new Error(`the show server did not start on ${PORT}:\n${log.slice(-600)}`); }
  return proc;
}

/** The phone: a controller's socket, and the show server's clock read as the phone reads it (the ping with the shortest round trip). */
async function joinPhone() {
  const ws = new WebSocket(`ws://localhost:${PORT}/remote-ws`);
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  const send = (m) => ws.send(JSON.stringify(m));
  let best = { rtt: Infinity, offset: 0 };
  ws.on('message', (d) => {
    const now = performance.now(), m = JSON.parse(String(d));
    if (m.type !== 'clock-pong') return;
    const rtt = now - m.t0;
    if (rtt < best.rtt) best = { rtt, offset: m.t1 - (m.t0 + rtt / 2) };
  });
  send({ type: 'hello', role: 'controller', key: KEY });
  const read = await until(() => { send({ type: 'clock-ping', t0: performance.now() }); return best.rtt < RTT; }, 20_000, 40);
  if (!read) throw new Error(`the phone never read the show server's clock: shortest round trip ${best.rtt.toFixed(1)} ms, ${RTT} needed`);
  return { ws, send, toServer: (t) => t + best.offset };
}

async function phase(browser, phone, worker) {
  const name = worker ? 'worker' : 'page';
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [], engines = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('worker', (w) => { if (/\/assets\/worker-[^/]*\.js$/.test(w.url())) engines.push(w); });
  let rewritten = 0;
  if (BREAK === 'midi') {
    await page.route(/\/assets\/App-[^/]*\.js$/, async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replace(/([\w$]+)\.at=[\w$]+\([\w$]+\.timeStamp,performance\.now\(\)\)/g, (_, ev) => { rewritten++; return `${ev}.at=void 0`; });
      await route.fulfill({ response: res, body });
    });
  }
  await page.addInitScript(SETUP, { map: MAP, asks: ASKS, hop: BREAK === 'hop' });
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&sim=128&key=${KEY}${worker ? '&engine=worker' : ''}`, { waitUntil: 'load' });
  if (BREAK === 'midi' && rewritten !== 1) throw new Error(`--break found useMidi's stamp ${rewritten} times in the bundle, not once: it would break nothing, or too much`);

  const engine = (fn) => (worker ? engines[0] : page)?.evaluate(fn).catch(() => null) ?? Promise.resolve(null);
  const frames = () => engine(() => globalThis.chromaglassDebug?.()?.frames ?? 0);
  const landed = async () => (await engine(() => globalThis.chromaglassDebug?.()?.landed?.() ?? null)) ?? { lays: [], heads: [] };
  const booted = await until(async () => (await frames()) >= 2, BOOT_MS, 500);
  if (!booted) { line(`${name}: the plate draws`, false, `no two frames in ${BOOT_MS / 1000} s`); await page.close(); return; }

  // The frames held, then asked until one answers inside a second: the one in flight done, and the pipelines warm.
  await engine(() => { globalThis.requestAnimationFrame = () => 0; });
  await page.evaluate((inputDelay) => window.chromaglassSettings?.({ inputDelay }), DELAY);
  const answers = await until(async () => {
    const was = await frames(), t = Date.now();
    await page.evaluate(() => window.__chromaglassFrame?.());
    return (await until(async () => (await frames()) > was, 60_000, 50)) && Date.now() - t < 1000;
  }, 120_000, 100);
  const set = await page.evaluate(() => window.chromaglassSettings?.()?.inputDelay);
  const ready = await until(() => page.evaluate(() => typeof window.__midiIn.onmidimessage === 'function'), 20_000, 200);
  line(`${name}: the plate answers an asked frame, at an Input Delay of ${DELAY} ms, with the controller's port open`,
    !!answers && set === DELAY && !!ready, `answers ${!!answers}, Input Delay ${set}, port ${ready}`);

  /**
   * One door, the pair sent until a frame falls between their two dues.
   * `send` gives when the pair reached the page and when the first says it
   * was made, both on the page's clock; `tol` is how near the plate's start
   * must be to that; `kinds` is how many lays one hit makes.
   */
  const door = async (what, send, tol, kinds) => {
    let late = 0;
    for (let i = 0; i < TRIES; i++) {
      const { arrived, stamp } = await send();
      // The page's own asks are let run out before this asks any: a frame asked early holds up the ones that tell.
      await sleep(Math.max(...ASKS) + 50);
      // Only this pair's: the pair before it all started long before this one was made.
      const mine = async () => { const { lays, heads } = await landed(); return { lays: lays.filter((x) => x.started >= stamp - tol), heads: heads.filter((t) => t > arrived) }; };
      // Both hits' lays, or ten seconds: a software plate is slow to come back.
      const { lays: got, heads } = await until(async () => {
        const l = await mine();
        if (l.lays.length >= 2 * kinds) return l;
        await page.evaluate(() => window.__chromaglassFrame?.());
        return null;
      }, 10_000, 250) ?? await mine();
      const said = got.map((x) => `${x.act ? 'act' : 'gesture'} from ${ms(x.started - arrived)}, laid ${ms(x.at - arrived)}`).join('; ') || 'nothing landed';
      const first = got.filter((x) => Math.abs(x.started - stamp) <= tol), control = got.filter((x) => !first.includes(x));
      // Timely: a frame to pass over before the stamped hit's due, and one to land on between it and the control's.
      const due = (first[0]?.started ?? stamp) + DELAY, between = (a, b) => heads.some((t) => t >= a && t < b);
      if (!between(arrived, due) || !between(due, arrived + DELAY)) { late++; continue; }
      // The frame a hit belongs to, and what the frames either side of its due say about the delay: longer than the first, no longer than the second.
      const belongs = (x) => heads.find((t) => t >= x.started + DELAY);
      const told = (x) => `a delay between ${(Math.max(...heads.filter((t) => t < x.started + DELAY)) - x.started).toFixed(0)} and ${(x.at - x.started).toFixed(0)} ms`;
      const again = late ? `; ${late} pair${late > 1 ? 's' : ''} sent again, the frames late` : '';
      line(`${name}: ${what}, made ${AGE} ms before it arrived, is held from the time it was made`, first.length === kinds, `after arrival: ${said}`);
      line(`${name}: ${what} lands on the first frame at or past its time + ${DELAY}, before the control is due`,
        first.length === kinds && first.every((x) => x.at === belongs(x) && x.at < arrived + DELAY),
        first.length ? `laid ${ms(first[0].at - arrived)} after arrival, ${told(first[0])}${again}` : 'none held from its time');
      line(`${name}: one with no time of its own lands on the first frame at or past its arrival + ${DELAY}`,
        control.length === kinds && control.every((x) => x.started >= arrived - 0.01 && x.at === belongs(x)),
        control.map((x) => `${ms(x.at - arrived)} (${told(x)})`).join(', ') || 'it never landed');
      return;
    }
    line(`${name}: ${what} lands on the frame its time says`, false, `the frames came too late to tell in ${TRIES} pairs`);
  };

  // A note is a strike of the envelopes (an act) and the pad's drop (a gesture); a phone's pad only the drop.
  await door('a controller\'s note', () => page.evaluate(PLAY, AGE), 0.001, 2);

  /*
    The phone's stamp means nothing to the page until one of its own clock
    pings has come back quickly, and the ones at the boot waited behind it. It
    pings every 2 s, so the pads wait for a quick one on the page as it is
    now, quiet.
  */
  const read = await until(() => page.evaluate((most) => window.__rtt < most, RTT), 30_000, 200);
  if (!read) { line(`${name}: the page reads the show server's clock`, false, `no round trip under ${RTT} ms in 30 s`); await page.close(); return; }
  const pageZero = await page.evaluate(() => performance.timeOrigin);
  await door('a pad on the phone', async () => {
    await page.evaluate(() => { window.__phoneHits.length = 0; });
    const made = performance.now() - AGE;
    const hit = (key, extra) => { phone.send({ type: 'pad-hold', do: 'hit', key, target: { kind: 'pad', tool: 'dropper', lane: 3 }, squeeze: 0.8, ...extra }); phone.send({ type: 'pad-hold', do: 'lift', key }); };
    hit(70, { at: phone.toServer(made) });
    hit(71, {});
    const arrived = await until(() => page.evaluate(() => (window.__phoneHits.length === 2 ? window.__phoneHits[0] : 0)), 5000, 50);
    if (!arrived) throw new Error('the phone\'s two pads never reached the display');
    return { arrived, stamp: performance.timeOrigin + made - pageZero };
  }, CLOCK_TOL, 1);

  line(`${name}: no page error`, errors.length === 0, errors.join('; '));
  await page.close();
}

const dir = mkdtempSync(join(tmpdir(), 'padlanding-'));
let server, browser, phone;
try {
  server = await startServer(dir);
  phone = await joinPhone();
  browser = await launchChromium(chromium, { present: true });
  for (const e of ENGINES) await phase(browser, phone, e === 'worker');
} finally {
  phone?.ws.close();
  await browser?.close();
  server?.kill();
  rmSync(dir, { recursive: true, force: true });
}
const bad = results.filter((ok) => !ok).length;
console.log(bad ? `\n${bad} of ${results.length} FAILED` : `\nall ${results.length} ok`);
process.exit(bad ? 1 : 0);
