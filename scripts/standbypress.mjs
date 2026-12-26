#!/usr/bin/env node
/**
 * Does a quick second press of Stand by take the card down again, and does the card always play once it is up? (PLAN 54r-0c-2e, 2f, 2g)
 *
 *   npm run standbypress [-- --owed=pad,bar,panel,frozen,retry]     (Chromium, no WebGPU and no build; about ten seconds)
 *
 * What goes wrong. Every Stand by on the desk is one button for both ways: it
 * asks for the opposite of what is up now. "Up" is said once the clip is
 * playing (`setStandby` in src/lib/liveStandby.ts), and between the press and
 * that the file has to be fetched and the audio started. A press in that gap
 * reads "not up" and asks for the card again. So somebody who hits the pad by
 * mistake and hits it again at once, to take it back, puts the card on the
 * wall and leaves it there, over the show. It was found by reading; this is
 * the reproduction (`pad`, `bar`, `panel`: the three buttons ask separately).
 *
 * Reproducing it showed two more, in the same function:
 *
 *   `frozen` (2f). Two asks for "on" inside the gap leave the card up and its
 *   clip paused: a still, with no music on the stream. Both plays come good
 *   together, the older ask finds it is not the newest and that the card is
 *   not up yet, and pauses the clip the newer one is about to say is up. The
 *   phone and the engine's own recovery ask for "on" by name, so this does
 *   not need the button; and a fix of 2e that lets it be is still wrong,
 *   because on, off, on ends the same way.
 *
 *   `retry` (2g). A clip that failed to load once never plays again in that
 *   page, whatever is pressed, although by then the file is there. The one
 *   video element is kept, and a media element whose source has failed
 *   refuses every play until it is told to load again.
 *
 * What is held is the app's own code: the pad's door (`askMoment`), Load-in's
 * bar (`WallTestBar`) and the Live Show panel (`LiveShowPanel`), each pressed
 * as a person would, in a page each. The clip is served half a second late,
 * so the gap is there on any machine, and the second press comes 120 ms after
 * the first, a double press. The panel is only there in the Mac app, so its
 * page has a stand-in for the app's bridge; nothing is streamed.
 *
 * Round the faults stand the things a fix could break, which hold today: two
 * quick presses on a card that is up leave it up, "off" while it starts is
 * off, and a card that would not play says so and is not called up. "On"
 * asked twice must stay on: a phone that repeats itself over a bad connection
 * must not take the card down, so the answer is in the buttons' question and
 * not in making every second ask an "off".
 *
 * Controls: one press puts the card up and a second, once it is up, takes it
 * down; and each double press is made with the card asked for and not yet up.
 *
 * The phone's own pill (`StandbyPill`) is pressed too, by itself, with a
 * stand-in for the show's answer. It sends "on" or "off" by name, and the
 * desk cannot tell a second "on" from a repeat, so the pill has to remember
 * what it last asked for: a second tap before the answer is "off", a tap
 * after the answer goes by the answer, and a tap that was never answered (a
 * dropped message, a clip that failed) is asked again and not turned round.
 *
 * The clip is one this browser records, because the real one is H.264 and
 * Playwright's Chromium has no decoder for it (as in `scripts/wallcard.mjs`).
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const WAYS = ['pad', 'bar', 'panel'];
const IDS = [...WAYS, 'frozen', 'retry'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

const LATE = 500;    // ms the clip is served late
const GAP = 120;     // ms between quick presses
const SETTLE = 2500; // ms after the last press, five times what the clip waits

const WHERE = { pad: 'the controller pad', bar: 'Load-in\'s Stand by', panel: 'the Live Show panel\'s Stand by' };

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, as it was found. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const js = (await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx',
    contents: `
      import { createRoot } from 'react-dom/client';
      import { askMoment } from './src/lib/moments';
      import { installLiveConsole, setLiveStandby } from './src/lib/liveShow';
      import { readStandby } from './src/lib/liveStandby';
      import { WallTestBar } from './src/components/desk/WallTestBar';
      import { LiveShowPanel } from './src/components/LiveShowPanel';
      import { StandbyPill } from './src/components/StandbyPill';
      import { flushSync } from 'react-dom';
      const clips = new Set<HTMLMediaElement>();
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { clips.add(this); return play.call(this); };
      const way = new URLSearchParams(location.search).get('way');
      if (way === 'panel') {
        // The panel is the Mac app's: it says so and shows nothing else until the app's bridge is there. No stream is started here.
        (globalThis as any).__CHROMAGLASS_NATIVE__ = { live: { onEvent: () => () => {}, state: async () => null, stop: async () => null, keys: { list: async () => [], set: async () => true, remove: async () => true } } };
        installLiveConsole({ canvas: () => null, audio: () => null, allowed: () => true });
      }
      if (way === 'bar') createRoot(document.getElementById('root')!).render(<WallTestBar />);
      if (way === 'panel') createRoot(document.getElementById('root')!).render(<LiveShowPanel />);
      if (way === 'pill') {
        const root = createRoot(document.getElementById('root')!), sent: string[] = [];
        const answer = (on: boolean) => flushSync(() => root.render(<StandbyPill on={on} action={(a) => { sent.push(a); }} />));
        answer(false);
        Object.assign(window, { sent, answer, tap: () => document.querySelector<HTMLButtonElement>('[data-testid=remote-standby]')!.click() });
      }
      const button = () => document.querySelector<HTMLButtonElement>(way === 'bar' ? '[data-testid=plate-standby]' : '[data-testid=live-standby]');
      Object.assign(window, {
        ready: () => way === 'pad' || !!button(),
        press: () => { if (way === 'pad') { if (!askMoment('standby-toggle')) throw new Error('no such moment'); } else button()!.click(); },
        ask: (on: boolean) => { void setLiveStandby(on); },
        read: () => ({ on: readStandby().on, error: readStandby().error, playing: [...clips].some((v) => !v.paused && !v.error && v.readyState >= 2), asked: clips.size > 0 }),
      });
    `,
  },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'error', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles[0].text;

let clip = null;
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/app.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  if (pathname === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/app.js"></script>'); return; }
  if (pathname === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html>'); return; }
  if (pathname === '/live/standby.mp4' && clip) { setTimeout(() => { res.writeHead(200, { 'content-type': 'video/webm', 'content-length': clip.length }); res.end(clip); }, LATE); return; }
  res.writeHead(404); res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
// The show's page has had its presses by the time a show is on; these pages have had none.
const browser = await launchChromium(chromium, { args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });

const maker = await ctx.newPage();
await maker.goto(`${origin}/blank`);
clip = Buffer.from(await maker.evaluate(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 160, height: 120 });
  const g = c.getContext('2d');
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8' });
  const parts = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  rec.start();
  const paint = setInterval(() => { g.fillStyle = '#e0e'; g.fillRect(0, 0, 160, 120); }, 30);
  await new Promise((r) => setTimeout(r, 1500));
  clearInterval(paint);
  await new Promise((r) => { rec.onstop = r; rec.stop(); });
  return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
}));
await maker.close();

/**
 * One page, and what was done to it. `steps` is a list of: 'press', 'on',
 * 'off', 'gap' (the wait of a double press), 'settle'. Gives back what stood
 * just before each press and at each settle, so a line can say the second
 * press really fell in the gap.
 */
async function play(way, steps, { broken = false } = {}) {
  const page = await ctx.newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  let refuse = broken;
  await page.route('**/live/standby.mp4', (r) => (refuse ? r.fulfill({ status: 404, body: '' }) : r.continue()));
  await page.goto(`${origin}/?way=${way}`);
  await page.waitForFunction(() => window.ready?.(), null, { timeout: 10_000 }).catch(() => { throw new Error(`${WHERE[way]}: its page never showed the button${wrong.length ? `: ${wrong[0]}` : ''}`); });
  const before = [], settled = [];
  let part = [];
  // Presses with their gaps run in the page in one go: a trip from here takes a time of its own.
  const flush = async () => {
    if (part.length) before.push(...await page.evaluate(async ({ part, GAP }) => {
      const seen = [];
      for (const s of part) {
        if (s === 'gap') await new Promise((r) => setTimeout(r, GAP));
        else { seen.push(window.read()); if (s === 'press') window.press(); else window.ask(s === 'on'); }
      }
      return seen;
    }, { part, GAP }));
    part = [];
  };
  for (const s of steps) {
    if (s !== 'settle') { part.push(s); continue; }
    await flush();
    await page.waitForTimeout(SETTLE);
    settled.push(await page.evaluate(() => window.read()));
    refuse = false;
  }
  await page.close();
  return { before, settled, end: settled.at(-1), wrong };
}

/** The phone's pill: taps, answers from the show (`true`, `false`) and waits in ms, and what it sent. */
async function pill(steps) {
  const page = await ctx.newPage();
  await page.goto(`${origin}/?way=pill`);
  await page.waitForFunction(() => window.tap, null, { timeout: 10_000 });
  const sent = await page.evaluate(async (steps) => {
    for (const s of steps) {
      if (s === 'tap') window.tap();
      else if (typeof s === 'number') await new Promise((r) => setTimeout(r, s));
      else window.answer(s);
      await new Promise((r) => setTimeout(r, 20));
    }
    return window.sent.map((a) => a.replace('standby-', ''));
  }, steps);
  await page.close();
  return sent.join(', ');
}

const say = (s) => `${s.on ? 'the card is up' : 'the card is down'}${s.playing ? ', its clip playing' : s.on ? ', its clip paused' : ''}${s.error ? `, "${s.error.slice(0, 60)}"` : ''}`;
const up = (s) => s.on && s.playing, down = (s) => !s.on, frozen = (s) => s.on && !s.playing;
const two = ['press', 'gap', 'press', 'settle'];
const [reads, [thrice, onOn, onOff, retry], [quickTaps, answered, unanswered]] = await Promise.all([
  Promise.all(WAYS.map(async (way) => {
    const [slow, twice, onUp] = await Promise.all([play(way, ['press', 'settle', 'press', 'settle']), play(way, two), play(way, ['press', 'settle', ...two])]);
    return { way, slow, twice, onUp };
  })),
  Promise.all([
    play('pad', ['press', 'gap', 'press', 'gap', 'press', 'settle']), play('pad', ['on', 'gap', 'on', 'settle']),
    play('pad', ['on', 'gap', 'off', 'settle']), play('pad', ['press', 'settle', 'press', 'settle'], { broken: true }),
  ]),
  Promise.all([pill(['tap', GAP, 'tap', GAP, 'tap']), pill(['tap', GAP, true, 'tap', GAP, false, 'tap']), pill(['tap', SETTLE, 'tap'])]),
]);
await browser.close(); server.close();

for (const { way, slow, twice, onUp } of reads) {
  const how = WHERE[way], wrong = [slow, twice, onUp].flatMap((r) => r.wrong);
  check(`control: ${how}: one press puts the card up, and one more, once it is up, takes it down`, up(slow.settled[0]) && down(slow.end) && !slow.end.playing && !wrong.length, wrong[0] ?? `${say(slow.settled[0])}; then ${say(slow.end)}`);
  const second = twice.before[1];
  check(`control: ${how}: the second of two quick presses falls while the card is starting`, second.asked && !second.on, `${GAP} ms after the first: ${second.asked ? 'asked for' : 'not asked for'}, ${second.on ? 'up' : 'not up yet'}`);
  owing(way, `${how}: two quick presses end with the card down (54r-0c-2e)`, down(twice.end) && !twice.end.playing, say(twice.end), twice.end.on);
  check(`${how}: two quick presses on a card that is up leave it up`, up(onUp.settled[0]) && up(onUp.end), say(onUp.end));
}
check('"off" asked while the card is starting is off, and nothing is left playing', down(onOff.end) && !onOff.end.playing, say(onOff.end));
owing('frozen', '"on" asked twice while it starts, and three quick presses, end with the card up and its clip playing (54r-0c-2f)', up(onOn.end) && up(thrice.end), `on, on: ${say(onOn.end)}; three presses: ${say(thrice.end)}`, frozen(onOn.end) && frozen(thrice.end));
check('a clip that would not load leaves the card down and says why', down(retry.settled[0]) && !!retry.settled[0].error, say(retry.settled[0]));
owing('retry', 'the next press, with the clip there again, brings the card up (54r-0c-2g)', up(retry.end) && !retry.end.error, say(retry.end), down(retry.end) && !!retry.end.error);
check('the phone\'s pill: a second tap before the show has answered takes the first one back (54r-0c-2e)', quickTaps === 'on, off, on', `three quick taps sent ${quickTaps}`);
check('the phone\'s pill: once the show has answered, a tap asks for the opposite of what is up', answered === 'on, off, on', `tap, card up, tap, card down, tap sent ${answered}`);
check('the phone\'s pill: a tap the show never answered is asked again, not turned round', unanswered === 'on, on', `two taps ${SETTLE} ms apart sent ${unanswered}`);

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
