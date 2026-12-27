#!/usr/bin/env node
/**
 * A phone's fader says when the finger moved it, not when it was sent (PLAN 54i-2d-touch).
 *
 *   npm run fadertouch
 *   npm run fadertouch -- --owed=first,drag     (while it is not built)
 *
 * The display lays a hand from a phone at the moment it was made plus Input
 * Delay, so the wobble of the Wi-Fi on the way is not in the lag (54i-2b), and
 * a fader's ride is laid the same way (54i-2d). The pads and the play surface
 * pass the touch's own time (54i-2g). The faders do not: a dragged fader's
 * changes are gathered for a twentieth of a second and sent together, and the
 * message is stamped as it leaves, so each arrives claiming to be up to 50 ms
 * younger than the finger that made it, by an amount that depends on where in
 * the gathering the finger moved. The ride is then late, and unevenly so.
 *
 * This is the phone's own remote page in Chromium, on a stand-in relay whose
 * clock is known exactly (an answer with no trip time, 5 s ahead of the
 * page's), with a real pointer on a real fader. A capture listener notes each
 * change of the fader and when the browser says it was made; what the page
 * sends is read off the socket.
 *
 *   `first`  a single press on the fader, the case the gathering delays most:
 *            the message's time is the press's, within 8 ms;
 *   `drag`   and through a drag, each message's time is that of the change
 *            whose value it carries. Not of the first change in the gathering:
 *            the value is the last one's, and a value laid at the first one's
 *            time runs the ride ahead of the finger.
 *
 * Either time the browser gives is taken: the fader's own change event's or
 * the pointer's that caused it. On a page keeping up they are the same.
 *
 * Round them, true today: the drag is still gathered (no more messages than one
 * every 40 ms) and its last value still sent; no message claims a time that has
 * not come; and a button, which has no touch to pass, is stamped as it is sent.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['first', 'drag'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the message stamped as it left. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const js = (await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx',
    contents: `
      import { createRoot } from 'react-dom/client';
      import { DEFAULT_SETTINGS } from './src/types';
      import RemoteRoot from './src/components/RemoteControl';
      (window as any).show = { settings: DEFAULT_SETTINGS, activePresetId: null, isActive: true, isAutomated: false, overlaysVisible: true, presets: [] };
      createRoot(document.getElementById('root')!).render(<RemoteRoot />);`,
  },
  bundle: true, write: false, format: 'esm', jsx: 'automatic', logLevel: 'error', outdir: 'out',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles.find((f) => f.path.endsWith('.js')).text;
const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/page.js"></script>');
}).listen(0);

const AHEAD = 5000;
/** The relay, in the page: it answers a ping the moment it is sent, its clock AHEAD of the page's, and has a show on it. */
const relay = (ahead) => {
  window.sent = [];
  window.moved = [];
  localStorage.setItem('chromaglass-remote-view', 'controls');
  let pointer = 0;
  for (const t of ['pointerdown', 'pointermove']) addEventListener(t, (e) => { pointer = e.timeStamp; }, true);
  // The page hears of a change `hold` ms after it was made, as a busy phone does, so the clock read in a handler is not the touch's time.
  window.hold = 0;
  addEventListener('input', (e) => {
    if (e.target.type !== 'range') return;
    window.moved.push({ value: parseFloat(e.target.value), id: e.target.id, at: e.timeStamp, pointer });
    for (const until = performance.now() + window.hold; performance.now() < until;);
  }, true);
  window.WebSocket = class {
    static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
    constructor(url) { this.url = url; this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen?.(); }, 0); }
    hear(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
    send(raw) {
      const m = JSON.parse(raw), now = performance.now();
      if (m.type === 'clock-ping') this.hear({ type: 'clock-pong', t0: m.t0, t1: now + ahead });
      else if (m.type === 'hello') setTimeout(() => { this.hear({ type: 'displays', count: 1 }); this.hear({ type: 'state', state: window.show, v: 1 }); }, 0);
      else window.sent.push({ ...m, left: now });
    }
    close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
    addEventListener() {} removeEventListener() {}
  };
};

const FIELD = 'bubbleGlow';
const browser = await launchChromium(chromium);
let first, drag, button;
const wrong = [];
try {
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.addInitScript(relay, AHEAD);
  await page.goto(`http://localhost:${server.address().port}/?key=test`);
  const fader = page.locator(`#remote-${FIELD}`);
  await fader.waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);                       // two pings answered
  await fader.scrollIntoViewIfNeeded();
  const box = await fader.boundingBox();
  const take = () => page.evaluate((f) => { const o = { sent: window.sent.filter((m) => m.type === 'patch'), moved: window.moved.filter((m) => m.id === `remote-${f}`) }; window.sent = []; window.moved = []; return o; }, FIELD);
  const y = box.y + box.height / 2, x = (u) => box.x + box.width * u;
  await take();
  await page.evaluate(() => { window.hold = 40; });
  await page.mouse.move(x(0.2), y);
  await page.mouse.down();
  await page.waitForTimeout(150);
  first = await take();
  await page.evaluate(() => { window.hold = 12; });
  // A machine too busy to move the mouse twice inside a twentieth of a second has shown nothing: drag again, back the way it came.
  for (let go = 0; go < 4; go++) {
    for (let i = 1; i <= 24; i++) { await page.mouse.move(x(go % 2 ? 0.92 - 0.03 * i : 0.2 + 0.03 * i), y); await page.waitForTimeout(4); }
    await page.waitForTimeout(150);
    drag = await take();
    if (drag.sent.length < drag.moved.length) break;
  }
  await page.mouse.up();
  // A button's patch: one of the page's own, with no touch to pass.
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /keep/i.test(e.dataset.testid ?? '') || /Keep Full/i.test(e.textContent)); b?.scrollIntoView(); b?.click(); });
  await page.waitForTimeout(100);
  button = await take();
} finally { await browser.close(); server.close(); }

/** Each message of a reading against the change whose value it carries: how long after it the message says it was, and how long after it left. */
const read = ({ sent, moved }) => sent.map((m) => {
  const e = moved.filter((c) => c.value === m.settings[FIELD] && c.at <= m.left).at(-1);
  if (!e || typeof m.at !== 'number') return { off: NaN, late: NaN, left: NaN };
  const at = m.at - AHEAD, offs = [at - e.at, at - e.pointer];
  return { off: offs.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)), late: m.left - e.at, left: m.left - at };
});
const NEAR = 8;
const a = read(first), d = read(drag), ms = (v) => `${v.toFixed(1)} ms`;
const said = (rows) => rows.map((r) => ms(r.off)).join(', ');
/** Stamped as it left. */
const asSent = (rows) => rows.length > 0 && rows.every((r) => Math.abs(r.left) < 2) && rows.some((r) => r.off > NEAR);

check('control: a press on the fader is sent, and a drag gathers its changes', !wrong.length && a.length > 0 && drag.moved.length >= 10 && d.length >= 4 && d.length < drag.moved.length,
  wrong[0] ?? `press sent ${a.map((r) => ms(r.late)).join(', ')} after it; drag: ${drag.moved.length} changes in ${d.length} messages, sent ${d.map((r) => ms(r.late)).join(', ')} after the change they carry`);
owing('first', `a press on a phone's fader is stamped when the finger landed, within ${NEAR} ms (54i-2d-touch)`, a.length > 0 && a.every((r) => Math.abs(r.off) < NEAR), `says ${said(a)} after it`, asSent(a));
owing('drag', `and through a drag each message says when the change it carries was made, within ${NEAR} ms (54i-2d-touch)`, d.length > 0 && d.every((r) => Math.abs(r.off) < NEAR), `say ${said(d)} after it`, asSent(d));

const gaps = drag.sent.slice(1).map((m, i) => m.left - drag.sent[i].left);
check('the drag is still gathered, a message every 40 ms at most, and its last value is sent', Math.min(...gaps) >= 40 && drag.sent.at(-1).settings[FIELD] === drag.moved.at(-1).value, `closest two ${ms(Math.min(...gaps))} apart; last ${drag.sent.at(-1).settings[FIELD]} of ${drag.moved.at(-1).value}`);
check('no message claims a time that has not come', [...first.sent, ...drag.sent, ...button.sent].every((m) => m.at - AHEAD <= m.left + 1));
const b = button.sent.find((m) => 'keepFull' in m.settings);
check('a button, with no touch to pass, is stamped as it is sent', !!b && Math.abs(b.at - AHEAD - b.left) < NEAR, b ? `${ms(b.left - (b.at - AHEAD))} before it left` : 'no message');

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
