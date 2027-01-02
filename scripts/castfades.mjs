/**
 * A Go on the desk fades on the audience's screens too (PLAN.md 53-13-4e).
 *
 * What was wrong. A cast window, a mirror and a network display are sent the
 * plate's settings by `useCastFeed`, at most fifteen times a second, and the
 * receiver hands them straight to its own plate: it shows a fade as the
 * steps it was sent. A send was asked for by a change of React's state or by
 * a fader's write. Then the fades left React (53-13-4b, 4c): a Go's ticks,
 * a row's take, a deck crossfade and a Send to wall became overlays laid on
 * the ride (lib/ride.ts), which is what took thirty renders a second off the
 * desk, and is neither of those two things. So the audience's screen was
 * sent the look the Go left, then nothing for the length of the fade, then
 * the look it reached: a cut, late by the fade. No check saw it, because
 * every check of a fade read the desk's own plate.
 *
 * What this measures, with nothing stood in for: the show server
 * (`server/remote-server.js`) serving the built app, the desk in one browser
 * page and a network display (`/?cast=true&key=…`) in another, joined
 * through the relay as in a room. The display page's own WebSocket is read
 * as it arrives (nothing of the app's is replaced: the listener is added
 * beside the app's), a Go of FADE_S seconds is pressed on the desk, and for
 * the setting that travels furthest between the two looks this counts the
 * states the display was sent with that setting strictly between where the
 * fade began and where it ended, and the largest single step as a share of
 * the whole way. A fade that arrives as a fade has many of the first and a
 * small one of the second; the fault has none, and one step of 100%.
 *
 * The floor is deliberately far under what a quiet machine gives (about
 * fifteen states a second): CI's runner draws the plate in software beside
 * this, and a floor set at what one run gave would be a check of how busy
 * the runner was. MIN_BETWEEN in FADE_S seconds is four a second, which no
 * staircase of a cut can make and which the fault (none) misses by all of it.
 *
 * It also holds the fade to one direction: no state may take the display
 * back toward the look the Go left by more than MAX_BACK of the way. A Go's
 * last tick used to drop the overlay before it laid the finished look
 * (`useLookFades`), and whoever was told of the ride heard of no overlay
 * first, which is the old look. Whether that reaches the wire depends on
 * where the cast's throttle stands at that tick (in three runs with that
 * order put back it did not), so the order itself is held by
 * `npm run fadeoverlay`, on the ride, where it shows every time; this line
 * is for any other way a fade might come to step back.
 *
 * `npm run castfades` builds first; CI's browser shard runs it on dist/ as
 * the phone step built it. No GPU is asked of either page: the wire is read.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4207, 'CASTFADES_PORT');
const KEY = '5128';
/** The Go's length. Long enough that a runner's slow second is a small part of it. */
const FADE_S = 4;
/**
 * The fewest in-between states a display must be sent over the fade: four a
 * second. The feed sends about fifteen (57 over four seconds here), so this
 * floor tells a fade from a cut and from a feed slowed to a state every
 * quarter second; it does not tell fifteen a second from five. It is set low
 * on purpose, for a runner's slow second, and the numbers are printed.
 */
const MIN_BETWEEN = FADE_S * 4;
/** The largest single step allowed, as a share of the whole way. A cut is 1. */
const MAX_STEP = 0.34;
/** The furthest a state may go back toward the old look, as a share of the whole way. A flash of the old look is 1. */
const MAX_BACK = 0.1;
/** The in-between states must take at least this share of the Go's seconds to arrive, and no more than MAX_TOOK of them. */
const MIN_TOOK = 0.75;
const MAX_TOOK = 1.25;
const FROM_LOOK = 'classic';
const TO_LOOK = 'galaxy';

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const settle = (ms) => new Promise(r => setTimeout(r, ms));

/** A child that prints `ready` on stdout, or dies. */
function startChild(args, env, ready, what) {
  const proc = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error(`${what} did not start`)), 30_000);
    let said = '';
    const seen = () => { if (said.includes(ready)) { clearTimeout(bail); resolve(proc); } };
    proc.stdout.on('data', d => { said += String(d); seen(); });
    proc.stderr.on('data', d => { said += String(d); seen(); });
    proc.on('exit', c => { clearTimeout(bail); reject(new Error(`${what} exited ${c}: ${said.slice(0, 300)}`)); });
  });
}
const stop = (proc) => { if (!proc) return; try { process.kill(-proc.pid, 'SIGTERM'); } catch { try { proc.kill('SIGTERM'); } catch { /* gone */ } } };

/**
 * In the display's page, before any of its own code: every socket it opens
 * also tells `window.__castHeard` of each cast state that arrives, with the
 * time and the numbers in its settings. The app's own listeners are left as
 * they are; this one is added beside them.
 */
const hearCast = () => {
  window.__castHeard = [];
  const Real = window.WebSocket;
  window.WebSocket = class extends Real {
    constructor(...a) {
      super(...a);
      this.addEventListener('message', (e) => {
        if (typeof e.data !== 'string' || e.data.length < 40 || !e.data.includes('"cast"')) return;
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        const s = m?.type === 'cast' && m.message?.type === 'state' ? m.message.state?.settings : null;
        if (!s) return;
        const nums = {};
        for (const k in s) if (typeof s[k] === 'number') nums[k] = s[k];
        window.__castHeard.push({ at: performance.now(), nums });
      });
    }
  };
};

let relay = null;
const browser = await launchChromium(chromium, { headless: true });
try {
  relay = await startChild(['server/remote-server.js'], { PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' }, 'Show key', 'the show server');
  const base = `http://localhost:${PORT}`;

  const deskContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const desk = await deskContext.newPage();
  await desk.goto(`${base}/?debug&look=${FROM_LOOK}&dpr=0.35`, { waitUntil: 'load' });
  await desk.waitForFunction(() => typeof window.chromaglassGo === 'function' && typeof window.chromaglassSettings === 'function' && typeof window.chromaglassCastState === 'function', null, { timeout: 60_000 });

  const displayContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await displayContext.addInitScript(hearCast);
  const display = await displayContext.newPage();
  await display.goto(`${base}/?cast=true&key=${KEY}`, { waitUntil: 'load' });

  // Joined: the display has been sent a state (the desk sends one, with the picture, to a newcomer).
  let joined = 0;
  for (let i = 0; i < 100 && joined === 0; i++) {
    joined = await display.evaluate(() => window.__castHeard?.length ?? 0);
    if (!joined) await settle(300);
  }
  check('a network display joined through the relay is sent the desk\'s state', joined > 0, `${joined} state${joined === 1 ? '' : 's'} on joining`);

  // Let the first seconds' own traffic (the look landing, the ear) go by, then start a clean count.
  await settle(1500);
  const before = await desk.evaluate(() => window.chromaglassSettings());
  await display.evaluate(() => { window.__castHeard.length = 0; });
  await desk.evaluate(([id, s]) => window.chromaglassGo(id, s), [TO_LOOK, FADE_S]);
  await settle(FADE_S * 1000 + 2500);
  const after = await desk.evaluate(() => window.chromaglassSettings());
  const heard = await display.evaluate(() => window.__castHeard);

  // The setting that travels furthest between the two looks, as a share of its own size.
  // The next furthest is counted too, so a fade that reached the display for one setting alone does not pass.
  const ranked = [];
  for (const k in after) {
    const a = before[k], b = after[k];
    if (typeof a !== 'number' || typeof b !== 'number' || a === b || k === 'layerCount') continue;
    ranked.push([Math.abs(b - a) / Math.max(Math.abs(a), Math.abs(b), 1e-9), k]);
  }
  ranked.sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : 1));
  const key = ranked[0]?.[1] ?? null, second = ranked[1]?.[1] ?? null;
  check(`the Go changed the look on the desk (${FROM_LOOK} to ${TO_LOOK})`, key !== null, key ? `furthest: ${key} ${before[key]} to ${after[key]}` : 'no number moved');

  if (key) {
    const a = before[key], b = after[key];
    const way = b - a;
    const seen = heard.map(h => h.nums[key]).filter(v => typeof v === 'number');
    const where = seen.map(v => (v - a) / way);
    const between = new Set(where.filter(x => x > 0.001 && x < 0.999).map(x => x.toFixed(5))).size;
    let step = 0, last = 0;
    for (const x of where) { step = Math.max(step, Math.abs(x - last)); last = x; }
    step = Math.max(step, Math.abs(1 - last));
    const arrived = where.findIndex(x => x >= 0.999);
    const ended = where.length > 0 && where[where.length - 1] >= 0.999;
    // How long the in-between states took to arrive, on the display's own clock: a fade sent in a burst is a cut too.
    const mid = heard.filter(h => typeof h.nums[key] === 'number').filter(h => { const x = (h.nums[key] - a) / way; return x > 0.001 && x < 0.999; });
    const took = mid.length > 1 ? (mid[mid.length - 1].at - mid[0].at) / 1000 : 0;
    const between2 = second === null ? 0 : new Set(heard.map(h => h.nums[second]).filter(v => typeof v === 'number')
      .map(v => (v - before[second]) / (after[second] - before[second])).filter(x => x > 0.001 && x < 0.999).map(x => x.toFixed(5))).size;
    let back = 0, high = 0;
    for (const x of where) { back = Math.max(back, high - x); high = Math.max(high, x); }
    const span = heard.length > 1 ? (heard[heard.length - 1].at - heard[0].at) / 1000 : 0;
    const detail = `${key}: ${seen.length} states in ${span.toFixed(1)} s, ${between} in between, largest step ${(step * 100).toFixed(0)}% of the way`;

    check(`the display is sent the fade as a fade: at least ${MIN_BETWEEN} states in between over a ${FADE_S} s Go`, between >= MIN_BETWEEN, detail);
    check(`no step the display is sent is more than ${(MAX_STEP * 100).toFixed(0)}% of the way (a cut is 100%)`, step <= MAX_STEP, detail);
    check(`those states arrive over the fade's own time, between ${(FADE_S * MIN_TOOK).toFixed(1)} and ${(FADE_S * MAX_TOOK).toFixed(1)} s, not in a burst`, took >= FADE_S * MIN_TOOK && took <= FADE_S * MAX_TOOK, `${mid.length} in-between states over ${took.toFixed(2)} s`);
    check(`and the next furthest setting fades with it, at least ${MIN_BETWEEN} states in between`, second !== null && between2 >= MIN_BETWEEN, second === null ? 'only one number moved' : `${second} ${before[second]} to ${after[second]}: ${between2} in between`);
    check('the last state the display is sent is the finished look', ended, ended ? `state ${seen.length} of ${seen.length}, first there at state ${arrived + 1}` : `last it heard: ${seen[seen.length - 1]} of ${b}`);
    // Only a fade that arrived as one can be said not to step back: with no states in between there is nothing to step.
    check(`and no state of that fade takes it back toward the old look by more than ${(MAX_BACK * 100).toFixed(0)}% of the way`, between >= MIN_BETWEEN && back <= MAX_BACK, between >= MIN_BETWEEN ? `furthest back ${(back * 100).toFixed(1)}% of the way` : `no fade arrived to judge (${between} in between)`);
  }
} catch (e) {
  check('the run finished', false, String(e?.message ?? e).split('\n')[0]);
} finally {
  await browser.close().catch(() => {});
  stop(relay);
}

console.log(failed ? `\ncastfades: ${failed} of ${total} failed` : `\ncastfades: all ${total} passed`);
process.exit(failed ? 1 : 0);
