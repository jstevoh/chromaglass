#!/usr/bin/env node
/**
 * The Mac app's System audio: does the page say so when it has heard nothing?
 *
 *   npm run systemheard             # builds, then about three minutes
 *   npm run systemheard -- --break  # an app that cannot be asked: the notice lines must go red
 *
 * PLAN.md 13-native-3a, row 11 of the Gate A list (54n-A). macOS guards the
 * system's sound behind its own permission and never tells an app it said no:
 * a refused tap is made, started and run, and delivers silence. In the native
 * Mac app a performer who had refused (or was never asked) chose System audio,
 * played a song and watched a still plate, with nothing on the page to say why.
 *
 * The fix asks the app for the tap's own count (`SystemSound.stats`, through
 * the bridge's `systemAudioStats`) while System audio is chosen, and the Sound
 * panel and the phone's sound sheet say so when the tap gave a reason for not
 * running, or has run five seconds and its loudest sample is exactly zero
 * (src/lib/systemHeard.ts the rule, src/app/systemHeardNow.ts the watcher,
 * src/components/SystemSoundNote.tsx the words on the page).
 *
 * Part 1 holds the rule to known answers, in node, and reads the three places
 * the question crosses on its way to the tap (the page's bridge, the app's
 * message, the tap's dictionary) for the names the rule reads. That reading is
 * of the source, not of a running app: the keys are matched across a language
 * boundary no compiler checks, so a renamed key on either side is caught here.
 *
 * Part 2 is the page, on a laptop and on a phone-sized touch screen, with a
 * made native bridge whose tap counts frames while the page is subscribed to
 * it, as the real one does while it runs, and whose loudest sample and problem
 * the harness sets:
 *
 *   - System audio chosen, the tap silent: the app is asked, nothing is said
 *     in the first seconds, and the notice is there by the fifth to ninth
 *     second, in view, naming the list in System Settings
 *   - the tap gives a reason: the notice is the reason, not the permission
 *   - the source let go: the notice is down at once and the asking stops
 *   - chosen again: the notice is back at the first ask, not five seconds on
 *     (the tap's frames are kept for the app's run, so the evidence is too)
 *   - one ask the app fails to answer: the notice stays as it was and the
 *     asking goes on, held past the slow interval (a bridge call that fails
 *     once must neither take a true notice down nor end the watching)
 *   - one sample above zero: the notice goes, stays gone past the slow
 *     interval, and the app is still asked over that time, at the slow rate
 *   - a reason given after sound was heard (headphones pulled mid-show): the
 *     notice is the reason within one slow interval. Without this case the
 *     watcher could stop for good at its first heard sample and every line
 *     above would still pass
 *   - the controls, on the laptop. A bridge with no such member (a native app
 *     from before this change, and what `--break` makes of the main run) and a
 *     member that answers null (the Electron app, which has no tap to count)
 *     say nothing after eight seconds, and the second is asked once
 *
 * What this cannot say: what a refused tap really delivers on a Mac (callbacks
 * of exact zeros, or no callbacks at all: the rule covers both, but neither
 * was read), nor whether the app must be reopened after the permission is
 * given. Those need a Mac: docs/plan/needs/13-native-3a-mac.md.
 *
 * No GPU: it reads two paragraphs and a counter.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port } from './chromium.mjs';
import { SILENT_AFTER_SEC, readSystemHeard, systemHeardNotice, systemHeardWords } from '../src/lib/systemHeard.ts';

const BREAK = process.argv.includes('--break');
const PORT = port(4933, 'SYSTEMHEARD_PORT');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const say = (v) => JSON.stringify(v);

// ── Part 1: the rule, to known answers ───────────────────────────────────────
console.log('Part 1: the rule (src/lib/systemHeard.ts)');
{
  /** The tap's dictionary as the app answers it, `sec` seconds of frames in. */
  const tap = (sec, over = {}) => ({
    running: true, problem: '', callbacks: Math.round(sec * 93.75), frames: Math.round(sec * 48000), peak: 0,
    sampleRate: 48000, channels: 2, ...over,
  });
  const notice = (answer, asked = 0) => systemHeardNotice(readSystemHeard(answer), asked);

  check('no answer (the Electron app\'s null) is no count, and no notice however long it was asked',
    readSystemHeard(null) === null && notice(null, 600) === null);
  check('an answer of the wrong shape is no count: a string, a number, a list, a dictionary without `running`',
    [undefined, 'running', 7, [], {}, { frames: 480000, peak: 0 }, { running: 'yes' }].every((a) => notice(a, 600) === null));

  const short = notice(tap(SILENT_AFTER_SEC - 0.1));
  check(`a silent tap ${SILENT_AFTER_SEC - 0.1} s in says nothing yet`, short === null, say(short));
  const due = notice(tap(SILENT_AFTER_SEC));
  check(`at ${SILENT_AFTER_SEC} s of frames, all zero, it is the silence notice`,
    due?.kind === 'silent' && due.seconds === SILENT_AFTER_SEC, say(due));

  const starved = notice(tap(0, { callbacks: 0 }), SILENT_AFTER_SEC);
  check('a running tap that was handed no frames at all is silent by the asking time alone',
    starved?.kind === 'silent' && starved.seconds === SILENT_AFTER_SEC, say(starved));
  check('and before that time it says nothing', notice(tap(0), SILENT_AFTER_SEC - 0.1) === null);
  const noRate = notice(tap(60, { sampleRate: 0 }), 1);
  check('frames with no rate to divide them by are not seconds: only the asking time counts', noRate === null, say(noRate));

  const faint = notice(tap(3600, { peak: 1e-7 }), 3600);
  check('one sample above zero, however faint, however long ago: the door is open, no notice', faint === null, say(faint));
  check('a loud tap says nothing', notice(tap(30, { peak: 0.8 }), 30) === null);

  const why = 'this Mac has no sound output';
  const failed = notice(tap(0, { running: false, problem: why }));
  check('a tap that gave a reason is the problem notice at once, with the reason',
    same(failed, { kind: 'problem', problem: why }), say(failed));
  check('the reason wins over what was heard earlier in the run (the output device went away)',
    notice(tap(900, { running: false, problem: why, peak: 0.5 }))?.kind === 'problem');
  check('a reason of blanks is no reason', notice(tap(1, { problem: '   ' })) === null);
  check('a tap that is not running and gave no reason (the source was let go) says nothing',
    notice(tap(900, { running: false }), 900) === null);

  const odd = readSystemHeard({ running: true, problem: 4, frames: NaN, peak: -1, sampleRate: Infinity });
  check('numbers that are not numbers, or below zero, read as zero and never throw',
    same(odd, { running: true, problem: '', frames: 0, peak: 0, sampleRate: 0 }), say(odd));
  check('a negative peak is not "heard something"', notice({ ...tap(10), peak: -0.5 })?.kind === 'silent');

  const silentWords = systemHeardWords({ kind: 'silent', seconds: 6 });
  check('the silence words say what was measured, where to allow it and what to do after',
    /heard nothing so far/.test(silentWords) && /System Settings/.test(silentWords) && /Privacy & Security/.test(silentWords)
      && /System Audio Recording Only/.test(silentWords) && /choose System audio again/.test(silentWords), silentWords.slice(0, 60));
  check('and do not claim a refusal the count cannot prove', /If something is playing/.test(silentWords) && !/refused|denied/i.test(silentWords));
  const problemWords = systemHeardWords({ kind: 'problem', problem: why });
  check('the problem words carry the reason and not the permission steps',
    problemWords.includes(why) && !/System Settings/.test(problemWords), problemWords);

  // The names the rule reads, where they are written on the way to the tap.
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const swift = read('mac/Sources/ChromaGlassNative/SystemSound.swift');
  const stats = swift.slice(swift.indexOf('var stats: [String: Any]')).split('\n').slice(0, 14).join('\n');
  const missing = ['running', 'problem', 'frames', 'peak', 'sampleRate'].filter((k) => !new RegExp(`"${k}":`).test(stats));
  check('the tap\'s own dictionary (SystemSound.stats) carries every key the rule reads',
    swift.includes('var stats: [String: Any]') && missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : 'running, problem, frames, peak, sampleRate');
  check('the app answers the message with that dictionary (ShowHost)',
    /case "system-audio-stats":[\s\S]{0,400}?reply\(sound\.stats, nil\)/.test(read('mac/Sources/ChromaGlassNative/ShowHost.swift')));
  check('the native bridge asks by that message',
    /systemAudioStats:\s*\(\)\s*=>\s*invoke\('system-audio-stats'\)/.test(read('mac/Sources/ChromaGlassShellCore/Resources/bridge.js')));
  check('the Electron bridge has the member too, answering null (one contract, `npm run macshell`)',
    /systemAudioStats\(\)\s*\{\s*return Promise\.resolve\(null\);\s*\}/.test(read('desktop/preload.cjs')));
  // The button under the silence notice (PLAN.md 13-native-3a-3): the app opens the pane the
  // notice names, by the anchor known to land on macOS 15 and 26 (ShowHost.swift says why not
  // Privacy_AudioCapture), and answers whether macOS took the address.
  check('the app opens the Screen & System Audio Recording pane by its message, and answers whether it opened',
    /case "open-system-audio-settings":[\s\S]{0,1600}?URL\(string: "x-apple\.systempreferences:com\.apple\.preference\.security\?Privacy_ScreenCapture"\)\s*\n\s*reply\(pane\.map \{ NSWorkspace\.shared\.open\(\$0\) \} \?\? false, nil\)/.test(read('mac/Sources/ChromaGlassNative/ShowHost.swift')));
  check('the native bridge asks by that message',
    /openSystemAudioSettings:\s*\(\)\s*=>\s*invoke\('open-system-audio-settings'\)/.test(read('mac/Sources/ChromaGlassShellCore/Resources/bridge.js')));
  check('the Electron bridge has the member too, answering that it opened nothing',
    /openSystemAudioSettings\(\)\s*\{\s*return Promise\.resolve\(false\);\s*\}/.test(read('desktop/preload.cjs')));
}

// ── Part 2: the page ─────────────────────────────────────────────────────────
console.log('\nPart 2: the page, with a made native bridge');

// On CI an earlier step has built dist/; anywhere else build it, so a stale
// build is never what is measured.
if (!process.env.CI) {
  const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); process.exit(1); }
}

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});

const URL_APP = `http://localhost:${PORT}/?debug&gpu=mid&tier=local&play=0&look=classic`;
const LAPTOP = { name: 'laptop', viewport: { width: 1440, height: 900 }, touch: false, note: 'sound-system-unheard' };
const PHONE = { name: 'phone', viewport: { width: 390, height: 844 }, touch: true, note: 'phone-sound-system-unheard' };

/*
  The made bridge. `member` is which app it stands for: 'count' the native app
  with this change, 'none' a native app from before it, 'null' the Electron app,
  'count-old' a native app that counts but has no button behind it (before
  PLAN 13-native-3a-3). 'count' alone has `openSystemAudioSettings`, which
  counts its presses and answers true, as the app does when macOS took the
  address.
  The tap's frames rise only while the page is subscribed to its samples, and
  are kept when it lets go, as SystemSound's are kept for the app's run; no
  samples are ever delivered, which is what the page gets of a refused tap.
*/
const bridge = (member) => {
  const t = { subscribed: 0, since: 0, heldMs: 0, peak: 0, problem: '', asked: 0, reject: 0, opened: 0 };
  window.__tap = t;
  const api = {
    shell: 'desktop', platform: 'darwin',
    onSystemAudioPcm: () => {
      t.subscribed++; t.since = performance.now();
      return () => { t.subscribed--; t.heldMs += performance.now() - t.since; };
    },
  };
  if (member === 'count') api.openSystemAudioSettings = () => { t.opened++; return Promise.resolve(true); };
  if (member !== 'none') {
    api.systemAudioStats = () => {
      t.asked++;
      if (member === 'null') return Promise.resolve(null);
      // An ask the app fails to answer, as many times as the harness set.
      if (t.reject > 0) { t.reject--; return Promise.reject(new Error('made: the app did not answer')); }
      const ms = t.heldMs + (t.subscribed > 0 ? performance.now() - t.since : 0);
      return Promise.resolve({
        running: t.subscribed > 0 && !t.problem, problem: t.problem, callbacks: Math.round(ms / 10.67),
        frames: Math.round(ms * 48), peak: t.peak, sampleRate: 48000, channels: 2,
      });
    };
  }
  window.__CHROMAGLASS_NATIVE__ = api;
};

const browser = await launchChromium(chromium);

async function open(screen, member) {
  const context = await browser.newContext({
    viewport: screen.viewport, isMobile: screen.touch, hasTouch: screen.touch, deviceScaleFactor: screen.touch ? 2 : 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.addInitScript(bridge, member);
  await page.goto(URL_APP, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.chromaglassCastState === 'function', null, { timeout: 60_000 });
  // The sound controls, left open for the whole run: the notice is read where a person reads it.
  if (screen.touch) await page.getByTestId('phone-open-sound').first().tap();
  else await page.getByTestId('dot-sound').click();
  await page.waitForTimeout(400);
  return { context, page };
}

/** Choose a source by its tile, as a person does. */
async function choose(screen, page, which) {
  if (screen.touch) await page.getByTestId(`phone-sound-${which}`).first().tap();
  else await page.getByTestId(`sound-source-${which}`).first().click();
}
const chosen = (screen, page, which) => (screen.touch
  ? page.getByTestId(`phone-sound-${which}`).first().getAttribute('aria-pressed')
  : page.getByTestId(`sound-source-${which}`).first().getAttribute('aria-checked')).then((v) => v === 'true');

/** The notice as the page shows it now: null when it is not there. */
const notice = (screen, page) => page.evaluate((id) => {
  const el = document.querySelector(`[data-testid="${id}"]`);
  if (!el) return null;
  el.scrollIntoView({ block: 'nearest' });
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 12));
  return {
    kind: el.getAttribute('data-kind'), text: el.textContent ?? '',
    inView: r.width > 40 && r.height > 10 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
    onTop: !!top && (top === el || el.contains(top)),
  };
}, screen.note);
/** Wait until the notice is of this kind (or gone, for null); how long it took, or -1. */
async function until(screen, page, kind, ms) {
  const from = Date.now();
  while (Date.now() - from < ms) {
    const n = await notice(screen, page);
    if ((n?.kind ?? null) === kind) return Date.now() - from;
    await page.waitForTimeout(100);
  }
  return -1;
}
/** Watch for `ms`: when the notice first stopped being of this kind (null for gone), or -1 if it never did. */
async function strays(screen, page, kind, ms) {
  const from = Date.now();
  while (Date.now() - from < ms) {
    const n = await notice(screen, page);
    if ((n?.kind ?? null) !== kind) return Date.now() - from;
    await page.waitForTimeout(100);
  }
  return -1;
}
const tap = (page) => page.evaluate(() => ({ asked: window.__tap.asked, subscribed: window.__tap.subscribed, reject: window.__tap.reject, opened: window.__tap.opened }));
/** The notice's button as the page shows it now: null when it is not there. */
const button = (screen, page) => page.evaluate((id) => {
  const el = document.querySelector(`[data-testid="${id}-open"]`);
  if (!el) return null;
  el.scrollIntoView({ block: 'nearest' });
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return {
    text: el.textContent ?? '', height: r.height,
    inView: r.width > 40 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
    onTop: !!top && (top === el || el.contains(top)),
  };
}, screen.note);
/** Press the notice's button as a person does. */
const press = (screen, page) => (screen.touch
  ? page.getByTestId(`${screen.note}-open`).first().tap()
  : page.getByTestId(`${screen.note}-open`).first().click());
const set = (page, over) => page.evaluate((o) => Object.assign(window.__tap, o), over);
const secs = (ms) => (ms < 0 ? 'never' : `${(ms / 1000).toFixed(1)} s`);

/*
  The watcher's slow interval, read from its source (the module imports React,
  which node cannot load here). Every hold below is that plus two and a half
  seconds, so a line that waits for the slow asking waits long enough to see
  one ask and never long enough to see three.
*/
const SLOW_MS = Number(/SYSTEM_HEARD_SLOW_MS = (\d+)/.exec(readFileSync(new URL('../src/app/systemHeardNow.ts', import.meta.url), 'utf8'))?.[1]);
const HOLD_MS = SLOW_MS + 2500;
check('the watcher\'s slow interval is read from its source', SLOW_MS >= 5000 && SLOW_MS <= 30000, `${SLOW_MS} ms`);

try {
  for (const screen of [LAPTOP, PHONE]) {
    const at = `${screen.name}: `;
    const { context, page } = await open(screen, BREAK ? 'none' : 'count');

    check(`${at}before System audio is chosen there is no notice and the app is not asked`,
      (await notice(screen, page)) === null && (await tap(page)).asked === 0);

    await choose(screen, page, 'system');
    const t0 = Date.now();
    await page.waitForTimeout(3500);
    const early = await notice(screen, page);
    const first = await tap(page);
    check(`${at}System audio is chosen and the page is subscribed to the tap (the harness's own footing)`,
      (await chosen(screen, page, 'system')) && first.subscribed === 1, `subscribed ${first.subscribed}`);
    check(`${at}the app is asked for the tap's count while System audio is chosen`, first.asked >= 1, `asked ${first.asked} times in 3.5 s`);
    check(`${at}a silent tap says nothing in its first seconds (a song not yet started is not a refusal)`, early === null, say(early));

    const shownAfter = await until(screen, page, 'silent', 9000);
    const total = shownAfter < 0 ? -1 : Date.now() - t0;
    const n = await notice(screen, page);
    check(`${at}by the fifth to ninth second the page says the tap has heard nothing`,
      total >= SILENT_AFTER_SEC * 1000 && total <= 9500, `notice at ${secs(total)}`);
    check(`${at}the notice is in view, on top, and names the list to allow ChromaGlass under`,
      !!n && n.inView && n.onTop && /System Audio Recording Only/.test(n.text), n ? `in view ${n.inView}, on top ${n.onTop}` : 'no notice');

    // The button that opens the pane the words name (PLAN.md 13-native-3a-3): in view, on
    // top, big enough for a finger on the phone, named for where it goes, and one press is
    // one ask of the app, never two (a tap is also a click on a touch screen).
    const b = await button(screen, page);
    check(`${at}the silence notice carries a button named for the pane it opens, in view and on top`,
      !!b && b.inView && b.onTop && /Screen & System Audio Recording/.test(b.text) && b.height >= 28,
      b ? `"${b.text}", ${Math.round(b.height)} px, in view ${b.inView}, on top ${b.onTop}` : 'no button');
    const openedBefore = (await tap(page)).opened;
    if (b) await press(screen, page);
    await page.waitForTimeout(300);
    const pressed = await tap(page);
    check(`${at}one press of it asks the app to open the pane once`, pressed.opened === openedBefore + 1,
      `asked ${pressed.opened - openedBefore} times`);
    check(`${at}and the notice stays up after the press (the tap is still silent until it is allowed)`,
      (await notice(screen, page))?.kind === 'silent');

    await set(page, { problem: 'this Mac has no sound output' });
    const toProblem = await until(screen, page, 'problem', 4000);
    const p = await notice(screen, page);
    check(`${at}a tap that gives a reason: the notice becomes the reason, without the permission steps`,
      toProblem >= 0 && !!p && p.text.includes('this Mac has no sound output') && !/System Settings/.test(p.text),
      `${secs(toProblem)}: ${p?.text.slice(0, 70) ?? 'no notice'}`);
    check(`${at}and without the button: a reason is not a permission, Privacy is the wrong place`,
      (await button(screen, page)) === null);
    await set(page, { problem: '' });
    const back = await until(screen, page, 'silent', 4000);
    check(`${at}the reason gone, the tap silent still: the silence notice again`, back >= 0, secs(back));

    await choose(screen, page, 'none');
    const down = await until(screen, page, null, 1500);
    const askedAtOff = (await tap(page)).asked;
    await page.waitForTimeout(4500);
    const after = await tap(page);
    check(`${at}the source let go: the notice is down at once`, down >= 0 && down <= 1000, secs(down));
    check(`${at}and the asking stops with it`, after.asked === askedAtOff && after.subscribed === 0,
      `asked ${askedAtOff} then ${after.asked} over 4.5 s, subscribed ${after.subscribed}`);

    await choose(screen, page, 'system');
    const again = await until(screen, page, 'silent', 4500);
    check(`${at}chosen again: the notice is back at the first ask, since the tap's count is the app's, not the page's`,
      again >= 0 && again <= 4000, secs(again));

    // One ask the app fails to answer. The notice on the page is true and
    // must stay; the watcher must ask again. Held past the slow interval,
    // which is how long a failed ask waits before the next.
    const askedAtFail = (await tap(page)).asked;
    await set(page, { reject: 1 });
    const strayed = await strays(screen, page, 'silent', HOLD_MS);
    const failedOnce = await tap(page);
    check(`${at}one ask the app fails to answer: the notice stays as it was`,
      failedOnce.reject === 0 && strayed < 0, failedOnce.reject ? 'the failing ask was never made' : strayed < 0 ? `held ${secs(HOLD_MS)}` : `gone after ${secs(strayed)}`);
    check(`${at}and the app is asked again after it`, failedOnce.asked >= askedAtFail + 2,
      `asked ${askedAtFail} then ${failedOnce.asked} over ${secs(HOLD_MS)}`);

    await set(page, { peak: 0.0003 });
    const gone = await until(screen, page, null, HOLD_MS);
    const askedAtHeard = (await tap(page)).asked;
    const cameBack = await strays(screen, page, null, HOLD_MS);
    const heard = await tap(page);
    const slowAsks = heard.asked - askedAtHeard;
    check(`${at}one sample above zero: the notice goes`, gone >= 0, secs(gone));
    check(`${at}and stays gone past the slow interval while the source is chosen`,
      cameBack < 0 && (await chosen(screen, page, 'system')), cameBack < 0 ? `held ${secs(HOLD_MS)}` : `back after ${secs(cameBack)}`);
    check(`${at}and the app is still asked, at the slow rate (a tap that has heard can still lose its output)`,
      slowAsks >= 1 && slowAsks <= 2, `asked ${slowAsks} times in ${secs(HOLD_MS)}, a slow interval is ${secs(SLOW_MS)}`);

    await set(page, { problem: 'this Mac has no sound output' });
    const late = await until(screen, page, 'problem', HOLD_MS);
    check(`${at}a reason given after sound was heard: the notice is the reason within one slow interval`,
      late >= 0, secs(late));

    await context.close();
  }

  // A native app that counts but has no opener (before PLAN 13-native-3a-3): the words, no button.
  {
    const { context, page } = await open(LAPTOP, 'count-old');
    await choose(LAPTOP, page, 'system');
    const shown = await until(LAPTOP, page, 'silent', 9500);
    const extra = await button(LAPTOP, page);
    check('control, a native app with the count and no opener: the silence words, and no button',
      shown >= 0 && extra === null, shown < 0 ? 'no notice' : extra ? `a button: "${extra.text}"` : `notice at ${secs(shown)}, no button`);
    await context.close();
  }

  // The controls: two apps that have nothing to say.
  for (const [member, name, wantAsked] of [['none', 'a native app from before the member', 0], ['null', 'the Electron app, whose member answers null', 1]]) {
    const { context, page } = await open(LAPTOP, member);
    await choose(LAPTOP, page, 'system');
    await page.waitForTimeout(8000);
    const n = await notice(LAPTOP, page);
    const t = await tap(page);
    check(`control, ${name}: System audio chosen for eight seconds, no notice, asked ${wantAsked === 0 ? 'never' : 'once'}`,
      n === null && t.subscribed === 1 && t.asked === wantAsked && (await chosen(LAPTOP, page, 'system')),
      `notice ${say(n)}, asked ${t.asked}, subscribed ${t.subscribed}`);
    await context.close();
  }
} catch (err) {
  check('the run completed', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} system-sound notice checks passed${BREAK ? ' (--break: the notice lines must be red)' : ''}`);
process.exit(failed.length ? 1 : 0);
