/**
 * The performer's hand on a dial a gadget is gliding, at the laptop
 * (`npm run handglide`, PLAN 61a-10 and 44d-4).
 *
 * scripts/handrows.mjs says what is wrong and what the page is to send, and
 * holds the show server to its half from a stand-in page. This is the other
 * half: the built app, from the real show server, in Chromium, with a gadget
 * paired and gliding dials while a slider, a knob on a MIDI controller and a
 * slider on the phone layout are moved. What is asked is what a performer
 * would say of it: the dial stays where I put it.
 *
 *   desk   a slider on the desk, and a knob
 *   phone  a slider in the app's own phone layout
 *
 * What the page has to do for it, beside sending `hand-moved`:
 *
 * - say it for a person at this laptop alone. A gadget's step, the
 *   assistant's and a phone's come in through the very same doors in
 *   src/App.tsx (`updateSettings`, `rideSetting`), and a page that called one
 *   of those a hand would stop every glide at its first step and keep the
 *   gadget off the dial for ten seconds. Nor is a look going up a hand on the
 *   dials it brings.
 * - let go of a step already on its way. A patch waits up to 50 ms in the
 *   page's own batch (src/app/useRemote.ts), so one that came in before the
 *   hand can land after it, with the glide stopped and nothing to put the dial
 *   right again. It is one hand in a few, so eight are tried here, at six
 *   points of the batch. One can also be on the wire still, sent before
 *   the server had read of the hand: rare on a quick machine, and seen on a
 *   busy one, as a laptop is that plays a show. So a step for a setting a hand
 *   moved less than about a third of a second ago is let go too, and no longer than
 *   that, or a phone's fader would be shut out.
 * - say it at once and then no more than about ten times a second, since a
 *   finger on a slider moves sixty times a second. The last place counts.
 * - say nothing while nobody is listening, as it says nothing of its settings
 *   then (`src/lib/gadgetsHeard.ts`).
 *
 * `--owed=…` in scripts/checks.json names what is not built. While all of it
 * is, and nothing in src/ says `hand-moved`, this opens no browser. Whoever
 * builds it takes the ids out, `hand` in `npm run devicelink` with them.
 * `--only=desk` asks for one. Needs `npm run build`; no GPU.
 */
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { KNOB } from './addondesk.mjs';
import { SHOW_KEY, connect, startServer } from './addonshow.mjs';
import { launchChromium } from './chromium.mjs';
import { hello, sleep } from './linkscript.mjs';
import { port } from './ports.mjs';

const PORTS = { desk: port(5791, 'HANDGLIDE_PORT'), phone: port(5792, 'HANDGLIDE_PORT_B') };
const WHAT = { desk: 'a hand at the desk', phone: 'a hand on the phone layout' };
const IDS = Object.keys(WHAT);
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
const sends = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).some((f) => /'hand-moved'/.test(readFileSync(join('src', f), 'utf8')));

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
function group(id, rows) {
  if (!rows) { waiting++; console.log(` owed  ${WHAT[id]} — nothing in src/ says 'hand-moved'`); return; }
  for (const [name, ok, detail] of rows) check(`${WHAT[id]}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${WHAT[id]} is owed`, false, rows.every((r) => r[1]) ? `all ${rows.length} pass, so nothing is: take "${id}" out of --owed` : 'but it has been started: finish it, and take it out of --owed');
}
const near = (a, b, by = 0.006) => typeof a === 'number' && Math.abs(a - b) <= by;
const until = async (f, ms) => { for (const end = Date.now() + ms; ;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(40); } };

/** One show, its page and one gadget that is allowed to play. */
async function openShow(browser, id, { init = null } = {}) {
  const at = PORTS[id], phone = id === 'phone';
  const show = await startServer('server/remote-server.js', at, mkdtempSync(join(tmpdir(), 'handglide-')), null, { CHROMAGLASS_ASSISTANT: 'play' });
  // Let in once by a stand-in for the page, so that nothing here waits on the panel's own buttons, and then the gadget comes back with its key.
  const desk = await connect(at, { type: 'hello', role: 'display', key: show.info.displayKey });
  desk.send({ type: 'devices-on', on: true });
  await sleep(200);
  const first = await hello(at, { pair: true, wants: 'play' });
  const ask = await until(() => desk.of('device-list').at(-1)?.asks?.[0], 3000);
  desk.send({ type: 'device-allow', id: ask?.id, mode: 'play' });
  await first.g.next('welcome', 3000, 0);
  const key = first.g.of('device-key')[0]?.m.key;
  if (!key) throw new Error('the gadget was not let in');
  first.g.close();
  desk.close();

  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => { localStorage.setItem('chromaglass-desk-mode', 'perform'); });
  if (init) await context.addInitScript(init);
  // On the page's own socket and by the page's own clock, so what is timed is not this process being busy.
  await context.addInitScript(() => {
    const wire = (window.__wire = []);
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (d) {
      if (typeof d === 'string') { try { const m = JSON.parse(d); wire.push({ at: performance.now(), out: true, m }); } catch { /* not ours */ } }
      if (!this.__heard) { this.__heard = true; window.__link = this; this.addEventListener('message', (e) => { if (typeof e.data === 'string') { try { wire.push({ at: performance.now(), out: false, m: JSON.parse(e.data) }); } catch { /* not ours */ } } }); }
      return send.call(this, d);
    };
    /** Put a slider somewhere, as a browser does under a finger. Every hand is timed in here. */
    window.__put = (label, v) => {
      const el = [...document.querySelectorAll('input[type=range]')].find((e) => e.getAttribute('aria-label') === label && e.offsetParent);
      if (!el) return null;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
      const at = performance.now();
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return at;
    };
  });
  const page = await context.newPage(), faults = [];
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 160)));
  await page.goto(`http://127.0.0.1:${at}/?debug&gpu=mid&tier=local&look=classic${phone ? '&play=0' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__cgAddons && window.__wire.some((r) => !r.out && r.m.type === 'device-list'), null, { timeout: 60_000 });
  await sleep(1000);
  const s = {
    page, faults, at,
    wire: () => page.evaluate(() => window.__wire.filter((r) => ['hand-moved', 'patch', 'state'].includes(r.m.type)).map((r) => ({ at: r.at, out: r.out, type: r.m.type, settings: r.m.type === 'state' ? r.m.state?.settings : r.m.settings }))),
    now: () => page.evaluate(() => performance.now()),
    /** The page's own settings as it has said them by `at`: a report after the first carries only what changed. */
    settings: async (at = Infinity) => Object.assign({}, ...(await s.wire()).filter((r) => r.type === 'state' && r.out && r.at < at).map((r) => r.settings)),
    get: async (k) => (await s.settings())[k],
    hands: async (from = 0) => (await s.wire()).filter((r) => r.out && r.type === 'hand-moved' && r.at >= from),
    /** The gadget back on the link, and its glides. */
    async plug() { const { g } = await hello(at, { key, wants: 'play' }); await g.next('welcome', 3000, 0); await sleep(700); s.g = g; return g; },
    dial: (dials, glide) => s.g.ask({ type: 'dial', dials, glide }),
    /** All of `keys` at the bottom, and then on their way to `top` over `seconds`. The time on the page when they set off. */
    async glide(tops, seconds) {
      const down = await s.dial(Object.fromEntries(Object.keys(tops).map((k) => [k, 0])), 0.5);
      await sleep(1100);
      const up = await s.dial(tops, seconds);
      if (!down.ok || !up.ok) throw new Error(`the gadget may not turn them: ${JSON.stringify(down.ok ? up : down).slice(0, 200)}`);
      return s.now();
    },
    async end() { s.g?.close(); await context.close(); await show.stop(); },
  };
  return s;
}
const list = (s) => { const rows = (s.rows = []); return [rows, (name, ok, detail) => rows.push([name, !!ok, String(detail)])]; };

/** The sliders the Perform desk has on it, the dial each one is and how far it goes. */
const SLIDERS = [
  ['Oil Tension', 'oilTension', 1], ['Bubbles', 'bubbles', 1], ['Iridescence', 'iridescence', 1], ['Saturation', 'saturationBoost', 3],
  ['Soap Bursts', 'surfactantFlow', 1], ['Turbulence', 'turbulenceScale', 1], ['Beat Squeeze', 'beatSqueeze', 1], ['Gravity', 'plateUpright', 1],
];
/**
 * A drag from `a` to 0.5 in a second, a place every 16 ms, and then three places to
 * `b` in one go, so that a page which only counts to a tenth of a second, and keeps
 * nothing for the end of it, can have said the first of the three and not the last.
 */
const drag = (s, label, a, b) => s.page.evaluate(async ([name, from, to]) => {
  const began = performance.now();
  for (let i = 0; i <= 60; i++) { window.__put(name, (from + (0.5 - from) * i / 60).toFixed(2)); await new Promise((r) => setTimeout(r, 16)); }
  for (const v of [(0.5 + to) / 2, to + 0.05, to]) window.__put(name, v.toFixed(2));
  return { began, ended: performance.now() };
}, [label, a, b]);

/** A slider dragged about on a glide's way: what it says, how often, and where it is left. */
async function dragRows(s, row, label, k) {
  await s.glide({ [k]: 1 }, 7);
  await sleep(1500);
  const { began, ended } = await drag(s, label, 0.3, 0.6);
  await sleep(600);
  const said = (await s.hands(began)).filter((r) => r.settings?.[k] !== undefined), rate = said.length / ((ended - began) / 1000 + 0.1);
  row('a finger that drags one is heard as soon as it moves', said.length > 0 && said[0].at - began < 250, said.length ? `${(said[0].at - began).toFixed(0)} ms after` : 'never');
  // No less than three either: a page that waited for the finger to stop would say only the first place and the last, and a drag longer than the ten seconds a hand is kept for would have its dial taken from under it.
  row('and then about ten times a second at most, its last place among them', rate >= 3 && rate <= 13 && near(said.at(-1).settings[k], 0.6), `${rate.toFixed(1)} a second, the last ${said.at(-1)?.settings[k]} for 0.6`);
  await sleep(4500);
  row('and the dial stays where it was let go', near(await s.get(k), 0.6), `${await s.get(k)} for 0.6`);
}

async function deskRows(s) {
  const [rows, row] = list(s), quiet = await s.now();
  const put0 = await s.page.evaluate(() => window.__put('Macro Chase', 1));
  await sleep(500);
  const early = (await s.hands(quiet)).length;
  await s.plug();
  row('nothing is said of a hand while nobody listens', put0 !== null && early === 0, put0 === null ? 'no slider was moved' : `${early} sent with no gadget there`);

  // Nobody's hand: the steps come in by the doors a hand uses, and are not one.
  let from = await s.glide({ vorticityConfinement: 1, layerDepth: 1 }, 1.5).catch((e) => e);
  if (from instanceof Error) { row('a glide nobody touches gets there, and is not called a hand', false, from.message); return rows; }
  await sleep(2300);
  const claimed = await s.hands(from), again = await s.dial({ vorticityConfinement: 0.5 }, 0.5);
  row('a glide nobody touches gets there, and is not called a hand', near(await s.get('layerDepth'), 1) && !claimed.length && again.ok === true, `at ${await s.get('layerDepth')} for 1, ${claimed.length} hands said, and the gadget may ${again.ok ? '' : 'not '}turn it again`);

  // Eight hands on one glide, one place each, at six points of the 50 ms a patch waits. The last three move in one go: the first can be said at once, and the other two wait together.
  from = await s.glide({ ...Object.fromEntries(SLIDERS.map(([, k, top]) => [k, top])), layerDepth: 0.9 }, 8);
  const put = await s.page.evaluate((l) => Promise.all(l.map(([label, k, top], i) => new Promise((r) => setTimeout(() => r([k, top * (i % 2 ? 0.75 : 0.1), window.__put(label, top * (i % 2 ? 0.75 : 0.1))]), 1800 + Math.min(i, 5) * 406)))), SLIDERS);
  await sleep(400);
  const refused = await s.dial({ [SLIDERS[7][1]]: 0.2 }, 0.5);
  await sleep(4000);
  const rest = await s.get('layerDepth'), ends = await Promise.all(put.map(async ([k, v]) => [k, v, await s.get(k)]));
  const off = ends.filter(([, v, is]) => !near(is, v, 0.012)), missed = put.filter(([, , at]) => at === null);
  row('every slider put somewhere on its glide’s way stays where it was put', !missed.length && !off.length, missed.length ? `no slider for ${missed.map(([k]) => k).join(', ')}` : off.length ? off.map(([k, v, is]) => `${k} ${is} for ${v}`).join(', ') : `all ${ends.length}`);
  const wire = await s.wire(), late = put.filter(([k, , at]) => wire.some((r) => !r.out && r.type === 'patch' && r.at > at + 400 && r.settings?.[k] !== undefined && !near(r.settings[k], put.find((p) => p[0] === k)[1], 0.012)));
  row('because the glide stops, and not because the page holds out against it', !late.length, late.length ? `${late.map(([k]) => k).join(', ')} still being sent` : 'no steps of theirs came in after');
  row('the gadget is told whose it is', refused.ok === false && refused.reason === 'hand', JSON.stringify(refused).slice(0, 140));
  row('and the one nobody touched gets to its end', near(rest, 0.9), `${rest} for 0.9`);
  const wrong = wire.filter((r) => r.out && r.type === 'hand-moved' && r.at >= from).flatMap((r) => Object.keys(r.settings ?? {})).filter((k) => !SLIDERS.some((x) => x[1] === k));
  row('each hand names what it moved and nothing else', !wrong.length && SLIDERS.every(([, k]) => wire.some((r) => r.out && r.type === 'hand-moved' && r.settings?.[k] !== undefined)), wrong.length ? `also ${[...new Set(wrong)].join(', ')}` : 'eight names');

  // A knob goes by another door (`rideSetting`), 200 messages a second. Swept up from the bottom, since a knob waits until it meets its dial.
  await s.glide({ bloom: 1 }, 6);
  await sleep(1500);
  await s.page.evaluate(async () => { for (let i = 0; i <= 80; i++) { window.__knob(i); await new Promise((r) => setTimeout(r, 6)); } });
  await sleep(5000);
  row('a knob turned to somewhere on the way holds it too', near(await s.get('bloom'), 80 / 127, 0.012), `${await s.get('bloom')} for ${(80 / 127).toFixed(3)}`);

  // A step that was on the wire: handed to the page's own socket behind the hand, since the wire here is too quick to lose the race by itself. The same step a second later is nobody's race, and is taken.
  // Then once more with Input Delay up, where a patch of plain numbers goes by the ride's door and not by the batch (`rideOfPatch`, src/lib/ride.ts).
  const [caught, taken, delayed] = await s.page.evaluate(async () => {
    const step = (settings) => window.__link.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'patch', settings }) }));
    const dial = () => Number([...document.querySelectorAll('input[type=range]')].find((e) => e.getAttribute('aria-label') === 'Soap Bursts' && e.offsetParent).value), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const race = async () => { window.__put('Soap Bursts', 0.4); await wait(120); step({ surfactantFlow: 0.9 }); await wait(900); return dial(); };
    const kept = await race();
    step({ surfactantFlow: 0.9 }); await wait(600);
    const took = dial();
    step({ inputDelay: 80 }); await wait(600);
    const late = await race();
    step({ inputDelay: 0 }); await wait(400);
    return [kept, took, late];
  });
  row('a step still on the wire when the hand moved does not put it back', near(caught, 0.4, 0.012), `${caught} for 0.4`);
  row('and a second later another’s step is taken as ever', near(taken, 0.9, 0.012), `${taken} for 0.9`);

  row('nor does it with Input Delay up', near(delayed, 0.4, 0.012), `${delayed} for 0.4`);

  // A look going up moves most of the dials there are, and is not a hand on any.
  const cue = await s.now();
  await s.page.getByTestId('cue-comet').dispatchEvent('dblclick');
  await sleep(2500);
  const by = await s.hands(cue), is = await s.settings(), was = await s.settings(cue);
  const n = Object.keys(is).filter((k) => JSON.stringify(is[k]) !== JSON.stringify(was[k])).length;
  row('a look put up at the desk is not a hand on its dials', n > 5 && !by.length, `${n} settings moved, ${by.length} hands said`);

  // And a hand on one of them while another look goes up is still a hand, on that one alone.
  const second = await s.now();
  await s.page.getByTestId('cue-spiral-galaxy').dispatchEvent('dblclick');
  await sleep(300);
  await s.page.evaluate(() => window.__put('Beat Squeeze', 0.35));
  await sleep(1500);
  const named = [...new Set((await s.hands(second)).flatMap((r) => Object.keys(r.settings ?? {})))];
  row('but a slider moved while one goes up is', named.join() === 'beatSqueeze', named.join(', ') || 'nothing said');

  await sleep(9000);
  await dragRows(s, row, 'Oil Tension', 'oilTension');
  row('nothing on the page threw', !s.faults.length, s.faults[0] ?? '0 errors');
  return rows;
}

async function phoneRows(s) {
  const [rows, row] = list(s);
  await s.page.getByTestId('phone-open-dye').tap();
  await s.page.getByLabel('Clear Film', { exact: true }).waitFor();
  // The assistant's glide with no gadget there, since the page is to speak to whoever is listening (44d-4).
  const helper = await connect(s.at, { type: 'hello', role: 'assistant', key: SHOW_KEY });
  await sleep(700);
  helper.send({ type: 'patch', id: 1, settings: { layerDepth: 1 }, glide: 4 });
  await sleep(1200);
  const mid = await s.get('layerDepth');
  await s.page.evaluate(() => window.__put('Pool Depth', 0.95));
  await sleep(4000);
  row('the assistant’s glide lets go of a slider too, with no gadget there', mid < 0.94 && near(await s.get('layerDepth'), 0.95), `at ${mid} when it was put at 0.95; it rests at ${await s.get('layerDepth')}`);
  helper.close();

  await s.plug();
  await sleep(5500);
  await s.glide({ clearFilm: 1, layerDepth: 1 }, 5);
  await sleep(1500);
  const at = await s.page.evaluate(() => window.__put('Clear Film', 0.7));
  await sleep(500);
  const refused = await s.dial({ clearFilm: 1 }, 1);
  await sleep(4000);
  row('a slider put somewhere on its glide’s way stays where it was put', at !== null && near(await s.get('clearFilm'), 0.7), `${await s.get('clearFilm')} for 0.7`);
  row('the one nobody touched gets to its end', near(await s.get('layerDepth'), 1), `${await s.get('layerDepth')} for 1`);
  row('and the gadget is told whose it is', refused.ok === false && refused.reason === 'hand', JSON.stringify(refused).slice(0, 140));
  await dragRows(s, row, 'Pool Depth', 'layerDepth');

  // A gadget that goes while its glide is under way leaves the glide running (src/lib/gadgetsHeard.ts), so the page has to go on saying it.
  await s.glide({ clearFilm: 1 }, 6);
  await sleep(1000);
  s.g.close();
  await sleep(500);
  await s.page.evaluate(() => window.__put('Clear Film', 0.7));
  await sleep(5000);
  row('a slider stays where it was put when the gadget has gone and its glide has not', near(await s.get('clearFilm'), 0.7), `${await s.get('clearFilm')} for 0.7`);
  row('nothing on the page threw', !s.faults.length, s.faults[0] ?? '0 errors');
  return rows;
}

const MAP = JSON.stringify({ format: 'chromaglass-midi', version: 1, name: 'one', bindings: [{ id: 'b', source: { kind: 'cc', channel: 0, number: 21 }, target: { kind: 'setting', key: 'bloom', min: 0, max: 1 }, mode: 'absolute' }] });
const SCREENS = { desk: [{ init: `(${KNOB})(); localStorage.setItem('chromaglass-midi-map', ${JSON.stringify(MAP)});` }, deskRows], phone: [{}, phoneRows] };
const asked = IDS.filter((id) => !only.size || only.has(id)), built = asked.filter((id) => !owed.has(id) || sends);
const browser = built.length ? await launchChromium(chromium) : null, results = {};
await Promise.all(built.map(async (id) => {
  const [how, rows] = SCREENS[id];
  let s;
  try { s = await openShow(browser, id, how); results[id] = await rows(s); } catch (e) { results[id] = [...(s?.rows ?? []), ['it can be gone through to the end', false, String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 300)]]; } finally { await s?.end(); }
}));
await browser?.close();
for (const id of asked) group(id, results[id] ?? null);
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
