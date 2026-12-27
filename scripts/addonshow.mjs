/**
 * An add-on at a real show, for `npm run addons` (PLAN 61c-1): first the show
 * server with a stand-in for the laptop's page, then the built app itself in a
 * browser. What each half is for is said at the top of scripts/addons.mjs.
 */
import { spawn } from 'node:child_process';
import { cpSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import WebSocket from 'ws';
import { FLOOD, GRAB, HANG, LOOP } from './addonscripts.mjs';
import { feedFaults, feedOf, sleep } from './linkscript.mjs';
import { port } from './ports.mjs';

const PORTS = [port(5771, 'ADDONS_PORT'), port(5772, 'ADDONS_PORT_B'), port(5773, 'ADDONS_PORT_C')];
export const SHOW_KEY = '24681357';
const said = (m) => (m ? JSON.stringify(m).slice(0, 170) : 'nothing came');

// A run that throws takes its servers with it.
const running = new Set();
process.on('exit', () => { for (const p of running) p.kill('SIGKILL'); });

/** The real show server on `at`, with every file it keeps in `dir` and not in this repository. `dist` is the built app, or a folder of the check's own. */
export async function startServer(server, at, dir, dist, extra = {}) {
  const env = {
    ...process.env, ...(dist ? { REMOTE_DIST: dist } : {}), PORT: String(at), SHOW_KEY, SHOW_KEY_FILE: join(dir, 'key'), OSC_PORT: '0', CHROMAGLASS_OSC_PORT: '0', OSC_OUT: '',
    CHROMAGLASS_ASSISTANT_FILE: join(dir, 'assistant'), CHROMAGLASS_MUSIC_DIR: join(dir, 'music'), CHROMAGLASS_MEDIA_DIR: join(dir, 'media'),
    CHROMAGLASS_DEVICES_FILE: join(dir, 'devices.json'), ...extra,
  };
  const proc = spawn(process.execPath, [server], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '', info = null;
  running.add(proc);
  proc.once('exit', () => running.delete(proc));
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 100 && !info && proc.exitCode === null; i++) { await sleep(100); try { info = await (await fetch(`http://127.0.0.1:${at}/remote-info.json`)).json(); } catch { /* not yet */ } }
  await sleep(100);
  if (!info?.displayKey || proc.exitCode !== null) { proc.kill(); throw new Error(`the show server did not start on ${at}:\n${log.slice(-600)}`); }
  return { info, stop: () => new Promise((r) => { if (proc.exitCode !== null || proc.signalCode) return r(); proc.once('exit', r); proc.kill(); }) };
}

/** A socket of either kind, holding everything it was sent. */
export async function connect(at, hello) {
  const got = [], ws = new WebSocket(`ws://127.0.0.1:${at}/remote-ws`, { headers: { Host: `127.0.0.1:${at}` } });
  const c = {
    got, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close(),
    of: (type) => got.filter((m) => m.type === type),
    addons: () => got.filter((m) => String(m.type).startsWith('addon-')),
  };
  ws.on('message', (d, binary) => { if (binary) return; const m = JSON.parse(String(d)); got.push(m); c.heard?.(m); });
  await new Promise((r, x) => { ws.once('open', r); ws.once('error', x); });
  c.send(hello);
  await sleep(200);
  return c;
}

/** The stand-in for the laptop's page: it keeps its dials, and says where they are when asked, as the app does. */
async function openPage(at, key) {
  const settings = { spinRpm: 6, oilTension: 0.5, dimmer: 1, sensitivity: 0.4 };
  const page = await connect(at, { type: 'hello', role: 'display', key });
  page.settings = settings;
  page.tell = () => page.send({ type: 'state', state: { settings: { ...settings }, activePresetId: 'calm', cuedPresetId: null, isActive: true, blackout: false, fadeSeconds: 2, sequencer: { running: false, stages: [], sequences: [] } } });
  page.heard = (m) => { if (m.type === 'patch' && m.settings) { Object.assign(settings, m.settings); setTimeout(page.tell, 100); } if (m.type === 'request-state') page.tell(); };
  page.tell();
  page.on = async (addon) => { page.send({ type: 'addon-on', addon }); await sleep(120); return page.of('addon-in').at(-1); };
  /** One message from an add-on, and what the guard said to it. */
  page.say = async (addon, m) => { const n = page.of('addon-answer').length; page.send({ type: 'addon-say', addon, say: typeof m === 'string' ? m : JSON.stringify(m) }); await sleep(60); return page.of('addon-answer')[n]?.answer; };
  return page;
}

const REPORT = { type: 'lights', layers: [{ colour: '#e63319', fill: 0.6 }, { colour: '#1a4dcc', fill: 0.2 }], sound: { level: 0.5, kick: 0.7, bass: 0.4, snare: 0.1, hats: 0.2, note: 0.3 }, bands: [0.1, 0.5, 0.9], bpm: 124, master: 0.8 };

export async function serverRows(row, server) {
  const dir = mkdtempSync(join(tmpdir(), 'addons-')), dist = join(dir, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  for (const f of ['addonWorker-Ab_c-1.js', 'wall-Ab_c-1.js', 'index-addonWorker.js']) writeFileSync(join(dist, 'assets', f), '//');
  const [show, unpaid] = await Promise.all([startServer(server, PORTS[0], dir, dist), startServer(server, PORTS[1], join(dir, 'free'), dist, { CHROMAGLASS_ENFORCE_TIERS: '1' })]);
  const at = PORTS[0], page = await openPage(at, show.info.displayKey);
  // Everybody the show's own key lets in that is not the laptop's page. A guest and a gadget have keys of their own and are answered before any of this is reached.
  const [phone, ...others] = await Promise.all(['controller', 'mirror', 'tv', 'assistant'].map((role) => connect(at, { type: 'hello', role, key: SHOW_KEY })));
  const report = () => page.send(REPORT);
  try {
    // With none on.
    let from = page.got.length;
    for (let i = 0; i < 20; i++) { report(); page.send({ type: 'beat' }); await sleep(10); }
    await sleep(150);
    row('with no add-on on, twenty reports and twenty beats bring nothing back', page.got.length === from, page.got.slice(from).map((m) => m.type).join(', ') || '0 messages');
    const cold = await page.say('sparks', { type: 'dial', dials: { spinRpm: 20 } });
    row('one that is not on is not heard', !cold && !page.of('patch').length, said(cold));

    // A phone is lent to a guest, so it may not do any of it.
    for (const m of [{ type: 'addon-on', addon: 'sparks' }, { type: 'addon-say', addon: 'sparks', say: '{"type":"drop","x":0.5,"y":0.5}' }, { type: 'addon-in', addon: 'sparks', ok: true }, { type: 'addon-feed', feed: {} }, { type: 'addon-answer', addon: 'sparks', answer: {} }, { type: 'addon-out', addon: 'sparks', reason: 'off' }, { type: 'addon-beat', beat: {} }]) for (const who of [phone, ...others]) who.send(m);
    await sleep(200);
    report();
    await sleep(100);
    row('a phone cannot turn one on, speak for one, or speak as the server, nor a mirror, a TV or the assistant', !page.addons().length && !page.of('drop').length, `the page was sent ${page.addons().length} of 28`);
    for (const o of others) o.close();

    // On.
    const inn = await page.on('sparks');
    row('the laptop’s page turns one on', inn?.ok === true && inn.addon === 'sparks', said(inn));
    from = page.of('addon-feed').length;
    report(); page.send({ type: 'beat' }); page.send({ type: 'beat' });
    await sleep(150);
    const feeds = page.of('addon-feed').slice(from).map((m) => m.feed), want = feedOf(REPORT);
    const faults = feeds.flatMap(feedFaults), same = feeds[0] && Object.keys(want).every((k) => JSON.stringify(feeds[0][k]) === JSON.stringify(want[k]));
    row('it hears each report once, as the contract’s feed', feeds.length === 1 && !faults.length && same, faults[0] ?? said(feeds[0]));
    const beats = page.of('addon-beat').map((m) => m.beat);
    row('and each beat, counted', beats.length === 2 && beats[1].n === beats[0].n + 1 && beats.every((b) => b.type === 'beat' && Number.isInteger(b.t)), said(beats));

    // The guard. The same answers a gadget gets, which `npm run devicelink` reads word by word.
    const moved = await page.say('sparks', { type: 'dial', dials: { spinRpm: 20 }, glide: 0.5, id: 7 });
    await sleep(900);
    row('it moves a dial, and is told', moved?.ok === true && moved.id === 7 && Math.abs(page.settings.spinRpm - 20) < 0.02, `${said(moved)}; the dial is at ${page.settings.spinRpm}`);
    const drop = await page.say('sparks', { type: 'drop', x: 0.25, y: 0.5 });
    row('it plays a hand on the picture', drop?.ok === true && page.of('drop').at(-1)?.x === 0.25, said(page.of('drop').at(-1)));
    await sleep(1000);
    const no = [];
    for (const [what, m, why] of [
      ['the room’s light', { type: 'dial', dials: { dimmer: 0 } }, 'dials'], ['how hard it hears', { type: 'dial', dials: { sensitivity: 1 } }, 'dials'],
      ['blackout', { type: 'action', action: 'blackout' }, 'action'], ['full screen', { type: 'action', action: 'fullscreen' }, 'action'],
      ['the page’s own patch', { type: 'patch', settings: { dimmer: 0 } }, 'type'], ['the switches', { type: 'devices-on', on: true }, 'type'], ['another add-on', { type: 'addon-off', addon: 'rain' }, 'type'],
      ['words that are not a message', 'dimmer', 'message'],
    ]) { from = page.got.length; const a = await page.say('sparks', m); const through = page.got.slice(from).filter((g) => g.type !== 'addon-answer'); if (a?.ok !== false || a.reason !== why || through.length) no.push(`${what}: ${said(a)}${through.length ? `, and the page was sent ${through[0].type}` : ''}`); }
    row('the room, blackout, the screen and the switches are refused', !no.length && page.settings.dimmer === 1, no[0] ?? '8 of 8 refused, with why');
    await sleep(1100);
    const burst = await (async () => { const n = page.of('addon-answer').length; for (let i = 0; i < 5; i++) page.send({ type: 'addon-say', addon: 'sparks', say: '{"type":"dial","dials":{"oilTension":0.6}}' }); await sleep(200); return page.of('addon-answer').slice(n).map((m) => m.answer); })();
    row('four dials a second and no more', burst.filter((a) => a.ok).length === 4 && burst.at(-1)?.reason === 'pace', burst.map((a) => (a.ok ? 'ok' : a.reason)).join(', '));
    await sleep(900);
    page.settings.spinRpm = 30; page.tell();
    await sleep(150);
    const held = await page.say('sparks', { type: 'dial', dials: { spinRpm: 5 } });
    row('the performer’s own hand wins', held?.ok === false && held.reason === 'hand', said(held));

    // Off stops it where it is.
    await sleep(1100);
    await page.say('sparks', { type: 'dial', dials: { oilTension: 1 }, glide: 8 });
    await sleep(500);
    page.send({ type: 'addon-off', addon: 'sparks' });
    await sleep(100);
    from = page.of('patch').length;
    const stood = page.settings.oilTension, late = await page.say('sparks', { type: 'drop', x: 0.5, y: 0.5 });
    await sleep(700);
    row('off, its glides stop where they are and it is heard no more', page.of('patch').length === from && !late && stood < 0.95 && stood > 0.6, `stopped at ${stood.toFixed(2)} on its way to 1, ${page.of('patch').length - from} moves after`);

    // How many.
    const ins = [];
    for (const n of ['a', 'b', 'c', 'd', 'e']) ins.push(await page.on(n));
    row('four at once, and the fifth is told no', ins.slice(0, 4).every((m) => m.ok) && ins[4].ok === false && ins[4].reason === 'many', said(ins[4]));
    from = page.addons().length;
    for (const addon of ['', 'A', '../x', 'x'.repeat(41), '__proto__', { a: 1 }, null, 7]) page.send({ type: 'addon-on', addon });
    await sleep(150);
    row('a name that is not one is not answered', page.addons().length === from, `${page.addons().length - from} answers to 8`);
    const other = await openPage(at, show.info.displayKey), twice = await other.on('a');
    row('the same one cannot run in two windows', twice?.ok === false && twice.reason === 'twice', said(twice));

    // A flood that got past the page.
    from = page.of('addon-answer').length;
    for (let i = 0; i < 2000; i++) page.send({ type: 'addon-say', addon: 'a', say: '{"type":"read","dials":["spinRpm"]}' });
    await sleep(500);
    const answers = page.of('addon-answer').length - from, out = page.of('addon-out').at(-1);
    row('a flood that got past the page is put out here', out?.addon === 'a' && out.reason === 'flood' && answers <= 1000 && page.of('addon-out').length === 1, `${answers} answers to 2,000, then ${said(out)}`);

    // The one switch, and a page that goes.
    const mine = await other.on('rain');
    page.send({ type: 'devices-on', on: false });
    await sleep(200);
    const outs = [...page.of('addon-out'), ...other.of('addon-out')].filter((m) => m.reason === 'off').map((m) => m.addon).sort().join();
    row('one switch turns every one of them off', mine?.ok && outs === 'b,c,d,rain', outs || 'none');
    await other.on('snow');
    other.close();
    await sleep(200);
    const again = await page.on('snow');
    row('a page that goes takes its add-ons with it', again?.ok === true, said(again));
    row('no phone is told any of it', !phone.addons().length, [...new Set(phone.got.map((m) => m.type))].join(', '));

    // The licence.
    await sleep(1500);
    const free = await openPage(PORTS[1], unpaid.info.displayKey), refused = await free.on('sparks');
    row('with no Home or Pro licence it is told so', refused?.ok === false && refused.reason === 'licence' && /Home or Pro/.test(refused.words), said(refused));
    free.close();

    // The rule on the worker's file, and on no other: on the page's own it would be the end of the show.
    const rule = async (f) => (await fetch(`http://127.0.0.1:${at}/assets/${f}`)).headers.get('content-security-policy');
    const [w, a, i] = await Promise.all(['addonWorker-Ab_c-1.js', 'wall-Ab_c-1.js', 'index-addonWorker.js'].map(rule));
    row('the worker’s file is sent with leave to load nothing, and only that file', w === "default-src 'none'; script-src 'wasm-unsafe-eval'" && a === null && i === null, `${w}; the others ${a}, ${i}`);
  } finally { page.close(); phone.close(); await Promise.all([show.stop(), unpaid.stop()]); rmSync(dir, { recursive: true, force: true }); }
}

// ── The app ───────────────────────────────────────────────────────────

/** Drops, a dial and the time, over and over: an add-on that behaves. */
const GOOD = 'let n = 0; function tick(f) { if (++n === 5) send({ type: "dial", dials: { spinRpm: 12 }, glide: 0.5 }); if (n % 20 === 0) send({ type: "drop", x: Math.random(), y: 0.5 }); }';
/** Kept going for this long, by turning each on again as it ends. */
const FOR_MS = 3000;
/** Of the frames the page draws left alone. A tenth is what two quiet readings on a busy CI machine can differ by. */
const KEPT = 0.9;

export async function pageRows(row, server) {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'addons-page-')), at = PORTS[2];
  const show = await startServer(server, at, dir, null);
  let browser;
  try {
    browser = await launchChromium(chromium);
    const page = await browser.newPage();
    const asked = [], frames = [];
    page.on('request', (r) => asked.push(r.url()));
    page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => { if (typeof payload === 'string') { try { frames.push(JSON.parse(payload).type); } catch { /* not ours */ } } }));
    await page.goto(`http://127.0.0.1:${at}/?debug&look=classic`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__cgAddons, null, { timeout: 60_000 });
    for (const end = Date.now() + 60_000; !frames.includes('lights') && Date.now() < end;) await sleep(100);
    await sleep(3000);
    const now = (id) => page.evaluate((i) => window.__cgAddons.now().find((a) => a.id === i) ?? null, id);
    const turnOn = (id, source) => page.evaluate(([i, s]) => window.__cgAddons.on({ id: i, name: i, source: s }), [id, source]);
    const until = async (id, state, ms = 8000) => { for (const end = Date.now() + ms; ;) { const a = await now(id); if (a?.state === state || Date.now() > end) return a; await sleep(30); } };
    const OURS = /addonWorker|\/wall-|emscripten|\.wasm/, ours = () => asked.filter((u) => OURS.test(u));
    // What the app's service worker keeps for a night with no internet is fetched by it and not by the page, so the page's own requests do not show it.
    const kept = await page.evaluate(async () => (await (await fetch('/precache-manifest.json')).json()).files);
    row('none of it is put by for a night with no internet', kept.length > 20 && !kept.some((u) => OURS.test(u)), `${kept.filter((u) => OURS.test(u)).join(', ') || 'none'} of ${kept.length} files`);

    row('with no add-on on, the page fetches none of this and says nothing of it', !ours().length && frames.includes('lights') && !frames.some((t) => /^addon/.test(t)), `${ours().length} of ${asked.length} files, 0 of ${frames.length} messages`);
    const none = await page.evaluate(() => window.__cgAddons.now().length);
    row('none is on until it is turned on', none === 0, `${none} on`);

    // The pictures a second, in a run of `ms`. `work` is kept going meanwhile.
    const read = (ms, work = null) => page.evaluate(async ([span, w]) => {
      const at = [], ends = [];
      let on = true;
      const each = (t) => { at.push(t); if (on) requestAnimationFrame(each); };
      const a = window.__cgAddons;
      let k = 0;
      const again = () => {
        if (!w || w.stall) return;
        const it = a.now().find((x) => x.id === w.id);
        if (it && it.state !== 'ended') return;
        if (it && k) ends.push(it.words);
        k++;
        a.on({ id: w.id, name: w.id, source: w.source });
      };
      // The control: the page itself held up, a tenth of a second in every fifth.
      const stall = w?.stall ? setInterval(() => { for (const u = performance.now() + 100; performance.now() < u;); }, 200) : 0;
      requestAnimationFrame(each);
      const t = setInterval(again, 20);
      again();
      await new Promise((r) => setTimeout(r, span));
      on = false; clearInterval(t); clearInterval(stall);
      if (w && !w.stall) a.off(w.id);
      const gaps = at.slice(1).map((x, i) => x - at[i]);
      return { fps: 1000 * gaps.length / (at.at(-1) - at[0]), longest: Math.max(...gaps), times: k, ends: [...new Set(ends)] };
    }, [ms, work]);
    const tell = (r) => `${r.fps.toFixed(1)} a second, the longest wait ${r.longest.toFixed(0)} ms`;

    // It has been fetched once before anything is timed: the first add-on of a night brings the engine with it.
    const phone = await connect(at, { type: 'hello', role: 'controller', key: SHOW_KEY });
    await turnOn('good', GOOD);
    const good = await until('good', 'on');
    await sleep(2500);
    const spin = phone.of('state').map((m) => m.state?.settings?.spinRpm).filter((v) => v !== undefined).at(-1);
    row('one that behaves is on, and its dial moves in the app', good?.state === 'on' && Math.abs(spin - 12) < 0.05 && (await now('good')).state === 'on', `${said(good)}; the phone reads spinRpm ${spin}`);

    // From inside its worker, as something that had got out of QuickJS would find it.
    const inside = (p) => p.workers().find((w) => /addonWorker/.test(w.url()))?.evaluate(async (names) => {
      const has = names.filter((k) => typeof self[k] !== 'undefined');
      const tries = {};
      const go = async (k, f) => { if (typeof self[k.split(' ')[0]] === 'undefined') return; try { await f(); tries[k] = 'let through'; } catch { tries[k] = 'refused'; } };
      await go('fetch', () => fetch('/remote-info.json'));
      await go('WebSocket', () => new Promise((r, x) => { const s = new WebSocket(`ws://${location.host}/remote-ws`); s.onopen = r; s.onerror = x; }));
      await go('Worker', () => new Promise((r, x) => { const w = new Worker(URL.createObjectURL(new Blob(['postMessage(1)']))); w.onmessage = r; w.onerror = x; }));
      await go('XMLHttpRequest', () => new Promise((r, x) => { const q = new XMLHttpRequest(); q.onload = r; q.onerror = x; q.open('GET', '/remote-info.json'); q.send(); }));
      return { has, tries };
    }, ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts', 'Worker', 'indexedDB', 'caches', 'BroadcastChannel', 'navigator', 'location', 'postMessage', 'setTimeout', 'crypto', 'OffscreenCanvas', 'FontFace', 'Notification', 'console', 'close', 'URL', 'Blob']);
    const stripped = await inside(page);
    row('its worker holds nothing but the language', stripped && !stripped.has.length, stripped ? `${stripped.has.join(', ') || 'none'} of 22` : 'no worker was found');
    await page.evaluate(() => window.__cgAddons.off('good'));
    await sleep(200);
    row('off, its worker is gone', (await now('good')).state === 'ended' && !page.workers().some((w) => /addonWorker/.test(w.url())), (await now('good')).words);

    // The show, left alone, then under each.
    const quiet = [await read(FOR_MS)];
    const under = {};
    for (const [id, source] of [['loop', LOOP], ['grab', GRAB], ['flood', FLOOD], ['hang', HANG]]) under[id] = await read(FOR_MS, { id, source });
    quiet.push(await read(FOR_MS));
    const base = Math.min(...quiet.map((q) => q.fps)), wait = Math.max(...quiet.map((q) => q.longest));
    row('the page left alone', base > 5, `${tell(quiet[0])}, and after it all ${tell(quiet[1])}`);
    const WORDS = {
      loop: ['an endless loop', 'It kept taking too long, so it was stopped.'], grab: ['a memory grab', 'It asked for more memory than an add-on may have, so it was stopped.'],
      flood: ['a flood', 'It sent far too many messages, so it was stopped.'], hang: ['a hang nothing inside can stop', 'It stopped answering, so it was stopped.'],
    };
    for (const [id, [what, words]] of Object.entries(WORDS)) {
      const r = under[id];
      row(`${what} ends, and says why`, r.ends.length === 1 && r.ends[0] === words, `${r.times} times in ${FOR_MS / 1000} s: "${r.ends.join('", "')}"`);
      row(`and the show goes on through ${what}`, r.fps >= base * KEPT && r.longest <= wait + 50, `${tell(r)}, against ${base.toFixed(1)}`);
    }
    const stalled = await read(FOR_MS, { stall: true });
    row('the same reading sees a page that is held up', stalled.fps < base * KEPT && stalled.longest > wait + 50, tell(stalled));

    /*
      The seal. The same worker with its stripping taken out, to see what the server's rule holds by
      itself, and the same again from a server that does not send the rule, to see that each of those
      ways out was there to be refused. Files on a disk and two real servers, and not an answer made
      up in the browser: a worker from one of those is refused a WebSocket whatever its rule says.
    */
    const own = resolve('scratch/addon-seal'), bareServer = join(own, 'server', 'remote-server.js');
    rmSync(own, { recursive: true, force: true });
    cpSync(dirname(resolve(server)), dirname(bareServer), { recursive: true, filter: (p) => !/[\\/]\.[^\\/]+$/.test(p) });
    const door = join(own, 'server', 'addons.js'), ruled = readFileSync(door, 'utf8'), unruled = ruled.replace("'Content-Security-Policy': ADDON_CSP", '');
    writeFileSync(door, unruled);
    // The built app by hard links, which are free, but for the one file that is changed.
    let changed = 0;
    const copy = (from, to) => {
      mkdirSync(to, { recursive: true });
      for (const e of readdirSync(from, { withFileTypes: true })) {
        const a = join(from, e.name), b = join(to, e.name);
        if (e.isDirectory()) copy(a, b);
        else if (/^addonWorker-.*\.js$/.test(e.name)) {
          const was = readFileSync(a, 'utf8'), whole = was.replaceAll('Reflect.deleteProperty(', 'void ('), open = whole.replace(/fetch\((["'`])data:,\1\)/, 'Promise.reject()');
          changed += (whole !== was) + (open !== whole);
          writeFileSync(b, open);
        } else linkSync(a, b);
      }
    };
    copy(resolve('dist'), join(own, 'dist'));
    /** The app from one of these servers with an add-on turned on: what came of it, and what its worker finds. */
    const sealAt = async (which, where, dist) => {
      const s = await startServer(which, where, join(dir, String(where)), dist);
      // The app's own service worker would keep the page from one server for the next.
      const p = await browser.newPage({ serviceWorkers: 'block' });
      try {
        await p.goto(`http://127.0.0.1:${where}/?debug&look=classic`, { waitUntil: 'load' });
        await p.waitForFunction(() => !!window.__cgAddons, null, { timeout: 60_000 });
        await sleep(1500);
        await p.evaluate((g) => window.__cgAddons.on({ id: 'seal', name: 'seal', source: g }), GOOD);
        let a = null;
        for (const end = Date.now() + 8000; Date.now() < end; await sleep(50)) { a = await p.evaluate(() => window.__cgAddons.now().find((x) => x.id === 'seal') ?? null); if (a && a.state !== 'starting') break; }
        return { a, saw: await inside(p) };
      } finally { await p.close(); await s.stop(); }
    };
    const ruledRun = await sealAt(server, PORTS[0], join(own, 'dist')), openRun = await sealAt(bareServer, PORTS[1], join(own, 'dist')), bare = await sealAt(bareServer, PORTS[1], resolve('dist'));
    const tries = (r) => Object.entries(r.saw?.tries ?? {}), tellTries = (r) => tries(r).map(([k, v]) => `${k} ${v}`).join(', ') || said(r.a);
    row('with its world left whole, the browser refuses it every way out', changed === 2 && ruledRun.saw?.has.length > 15 && tries(ruledRun).length === 4 && tries(ruledRun).every(([, v]) => v === 'refused'), `${ruledRun.saw?.has.length} of 22 things there; ${tellTries(ruledRun)}`);
    row('and with no rule sent, each of those lets it through', unruled !== ruled && tries(openRun).length === 4 && tries(openRun).every(([, v]) => v === 'let through'), tellTries(openRun));
    row('sent without the rule, it will not start', bare.a?.state === 'ended' && bare.a.reason === 'unsealed', said(bare.a));
    rmSync(own, { recursive: true, force: true });

    // The server goes, and their guard with it.
    await turnOn('good', GOOD);
    const back = await until('good', 'on');
    phone.close();
    await show.stop();
    const gone = await until('good', 'ended', 10_000);
    row('the show server gone, so are they', back?.state === 'on' && gone?.state === 'ended' && gone.reason === 'link', `${back?.state}, then ${said(gone)}`);
  } finally { await browser?.close(); if (running.size) for (const p of running) p.kill(); rmSync(dir, { recursive: true, force: true }); }
}
