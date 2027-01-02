#!/usr/bin/env node
// The phone's page that listens for a TV (src/components/phone/PhoneTvEar.tsx, its rules
// in src/lib/tvNear.ts, the listening in src/lib/tvEarListen.ts).
//
// `npm run tvear` renders the real page in Chromium at a phone's size and presses it the
// way a person would, against a TV that is stood in for here. Two things are stood in,
// and nothing between them:
//
//  - The native plugin. A browser cannot open a socket or browse Bonjour, which is why
//    the app has a plugin at all, and why the page reads `window.__tvNear` before it
//    asks Capacitor. The stand-in here keeps the plugin's contract and decides as little
//    as the plugin does: `link` opens a real TCP connection from this process, `say`
//    writes the line and the line ending (the plugin adds it, the page does not),
//    `measure` sends the twelve bytes as one UDP datagram to the same port, and what
//    arrives is split into lines and handed to the page. `unlink` tells the page nothing,
//    as on the iPhone; only a line that closed by itself is told as `closed`.
//
//  - The TV. A small one written here from the link's rules in words, not a copy of the
//    TV app's own code: it answers the hello with a token and its whole state, answers
//    every ask with its whole state again, and writes down every line and every datagram
//    it was sent with the time. So what the check reads is bytes that crossed loopback,
//    as the TV would get them, not what the page believes it sent.
//
// The microphone is Chromium's own pretend one (a beep each second), which the harness's
// launch flags already turn on. Listening is therefore the real path: getUserMedia, the
// worklet, the ear, the sender, the plugin's `measure`. What the page asks of the
// microphone and whether each track it was given is ended after Stop are read through a
// wrapper around getUserMedia that changes nothing it passes on (it can hold the answer
// back, as a phone does while its permission question is open).
//
// The page is bundled here with esbuild rather than built with Vite, as `npm run tvlink`
// does and for its reason: the check is about this page, and reading the whole built site
// would make every change to the app reach it. The one thing that costs: the worklet is
// imported the way Vite spells it (`?worker&url`), so here it is bundled by itself and
// served beside the page by a small server on this machine. That the built site carries the worklet is `npm run build`'s
// to show (the file is in `dist/assets`), and a real phone's to prove.
//
// Since the phone apps listen with the screen off, the plugin on a phone has a listener of
// its own (`listen`, `stopListening`, `listeningState`, and what it tells as `level` and
// `listening`): it takes the microphone, runs the ear and sends the measures natively, and
// the web view's microphone is not used on any phone. So the check has two passes. The
// first is the one above, with a stand-in that has no listener: the page then listens
// through the web view as it did before, and every line about that path stays as it was
// (the screen is asked to stay awake there, because a web view's microphone ends when the
// screen sleeps). The second pass (`open({ native })`) gives the stand-in a listener that
// decides as little as it can: it writes down what it was asked and in what order, says
// `listening` when it starts and when it is stopped, and says `level` or an interruption
// only when the scenario tells it to. What those lines read is what the page asks of the
// listener and what it shows; that the listener hears, sends and stops by itself is the
// plugins' own, and stays in docs/plan/needs/ with the rest. The room's profile
// (src/lib/tvRoomCalib.ts) is read in this pass too, since on a phone the listener is the
// only ear there is: a saved profile goes to it with `listen`, is taken away for the ten
// seconds of a calibration run and the run's own given after (`setCalibration`), the run
// is made of the unshaped readings the listener tells beside each level (`raw`), and a
// run that heard nothing saves nothing. That the two apps then shape each measure as the
// page's rule does is not a browser's to show: their two ports of that rule are compiled
// by themselves and held against it, number for number, by the review's harness, and a
// real phone proves the rest. One more thing is unread
// here: the stand-in is put at `window.__tvNear`, the seam the page looks at first, so the
// few lines of src/lib/tvNear.ts that hand `listen` and `listeningState` to the real
// bridge of a phone app are never run by this check. A phone is what reads them.
//
// What no browser can show stays a hole and is written in docs/plan/needs/: the two
// native plugins themselves (Bonjour, the sockets, the home-address rule, the screen
// kept awake, the listening with the screen off), and a real phone beside a real TV on
// one Wi-Fi.

import { build } from 'esbuild';
import { chromium } from 'playwright';
import dgram from 'node:dgram';
import http from 'node:http';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChromium } from './chromium.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Ask until it is true or the time is up; the last answer either way. */
const until = async (ask, ms = 5000, step = 50) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await ask();
    if (v || Date.now() > end) return v;
    await sleep(step);
  }
};

// ---------------------------------------------------------------- the bundle

const WORKLET_AT = '/tv-ear-worklet.js';
const workletUrl = {
  name: 'worklet-url',
  setup(b) {
    b.onResolve({ filter: /\?worker&url$/ }, () => ({ path: 'worklet-url', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: `export default ${JSON.stringify(WORKLET_AT)};`, loader: 'js' }));
  },
};
const bundle = async (options) => (await build({ bundle: true, format: 'iife', write: false, logLevel: 'silent', ...options })).outputFiles[0].text;
// The page's own rule for what a run's readings make, so a line can say what profile the
// readings it told should have made without a second copy of the arithmetic here.
const { computeRoomCalibration } = await import(`data:text/javascript;base64,${Buffer.from(
  await bundle({ entryPoints: [resolve(root, 'src/lib/tvRoomCalib.ts')], format: 'esm' })).toString('base64')}`);
const ROOM_KEY = 'chromaglass:tv-ear-calib:v1';
const script = await bundle({
  stdin: {
    contents: `import React from 'react'; import { createRoot } from 'react-dom/client';
               import PhoneTvEar from './src/components/phone/PhoneTvEar';
               createRoot(document.getElementById('root')).render(React.createElement(PhoneTvEar));`,
    resolveDir: root,
    loader: 'tsx',
  },
  jsx: 'automatic',
  plugins: [workletUrl],
  define: { 'process.env.NODE_ENV': '"production"' },
});
const worklet = await bundle({ entryPoints: [resolve(root, 'src/lib/tvEarWorklet.ts')] });

// ---------------------------------------------------------------- the TV

const LOOKS = ['Ember', 'Fizz', 'Ballroom'];
const LAMPS = [40, 50, 60, 70, 80, 90, 100];

/**
 * A TV on loopback: one port number for the line (TCP) and the measures (UDP). `locked`
 * is a TV with one look open (it says so, leaves `songs` out and keeps its look whatever
 * is asked); `sorry` answers the hello as a TV of another version does; `mute` says
 * nothing after its hello, as a TV that froze or left the Wi-Fi without closing the line.
 * `tv.refuse = true` makes it answer a look asked with its state unchanged, and `tv.tell()`
 * says its state with nobody asking, as it does when the remote changes something. Every
 * hello is answered with a new token, as the TV's are, so measures sent with the token of
 * an earlier link can be told from the ones a real TV would hear.
 */
async function standInTv({ locked = false, sorry = false, mute = false } = {}) {
  const tv = {
    looks: LOOKS, look: 0, lamp: 70, facts: 1, songs: true, locked, sorry, mute, refuse: false,
    token: '', tokens: [],
    callers: 0, lines: [], grams: [], socket: null, port: 0,
  };
  const state = () => (tv.locked
    ? { looks: tv.looks, look: tv.look, lamp: tv.lamp, facts: tv.facts, locked: true }
    : { looks: tv.looks, look: tv.look, lamp: tv.lamp, facts: tv.facts, songs: tv.songs });
  let lastSaid = 0;
  tv.say = (obj) => {
    if (!tv.socket || tv.socket.destroyed) return;
    tv.socket.write(`${typeof obj === 'string' ? obj : JSON.stringify(obj)}\n`);
    lastSaid = Date.now();
  };
  const server = net.createServer((socket) => {
    tv.callers += 1;
    tv.socket = socket;
    socket.setNoDelay(true);
    socket.on('error', () => {});
    let buf = '';
    let greeted = false;
    socket.on('data', (d) => {
      buf += d.toString('utf8');
      for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
        const raw = buf.slice(0, i);
        buf = buf.slice(i + 1);
        let obj = null;
        try { obj = JSON.parse(raw); } catch { /* written down as it came */ }
        tv.lines.push({ t: Date.now(), raw, obj, caller: tv.callers });
        if (!greeted) {
          greeted = true;
          if (!obj || obj.hello !== 1) { socket.destroy(); return; }
          if (tv.sorry) { tv.say({ sorry: 'version', hello: 1 }); socket.end(); return; }
          tv.token = randomBytes(4).toString('hex');
          tv.tokens.push(tv.token);
          tv.say({ hello: 1, token: tv.token, ...state() });
          continue;
        }
        if (!obj || obj.still !== undefined) continue;
        if (Number.isInteger(obj.look) && obj.look >= 0 && obj.look < tv.looks.length && !tv.locked && !tv.refuse) tv.look = obj.look;
        if (LAMPS.includes(obj.lamp)) tv.lamp = obj.lamp;
        if (typeof obj.songs === 'boolean' && !tv.locked) tv.songs = obj.songs;
        if ([0, 1, 2].includes(obj.facts)) tv.facts = obj.facts;
        tv.say(state());
      }
    });
  });
  const udp = dgram.createSocket('udp4');
  udp.on('message', (bytes) => tv.grams.push({ t: Date.now(), bytes }));
  // One number for both, as the TV has: taken from the system for the line, then asked
  // of UDP too, and taken again if something else holds that one.
  for (let tries = 0; ; tries += 1) {
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    tv.port = server.address().port;
    const bound = await new Promise((ok) => {
      udp.once('error', () => ok(false));
      udp.bind(tv.port, '127.0.0.1', () => ok(true));
    });
    if (bound) break;
    await new Promise((ok) => server.close(ok));
    if (tries > 5) throw new Error('no port free for both the line and the measures');
  }
  // Each side says it is still there after five seconds of saying nothing.
  const still = setInterval(() => { if (!tv.mute && Date.now() - lastSaid > 5000) tv.say({ still: 1 }); }, 250);
  tv.asks = (key) => tv.lines.filter((l) => l.obj && l.obj[key] !== undefined);
  tv.tell = () => tv.say(state());
  tv.replace = () => { tv.say({ replaced: true }); tv.socket?.end(); };
  tv.vanish = () => tv.socket?.destroy();
  tv.close = async () => {
    clearInterval(still);
    tv.socket?.destroy();
    udp.close();
    await new Promise((ok) => server.close(ok));
  };
  return tv;
}

// ---------------------------------------------------------------- the page and the plugin

// The page, its script and the worklet come from a small server on this machine, not from
// answers put in the browser's way as `npm run tvlink` does: a worklet's module is fetched
// by the audio side of the browser, which a page's routes do not see (the first run of
// this check failed there with "Failed to load worklet module script"), and this machine's
// own address is a secure origin, which the microphone needs.
const pages = {
  '/': ['text/html', '<!doctype html><meta charset="utf-8"><div id="root"></div><script src="/page.js"></script>'],
  '/page.js': ['application/javascript', script],
  [WORKLET_AT]: ['application/javascript', worklet],
};
const server = http.createServer((req, res) => {
  const [type, body] = pages[new URL(req.url, 'http://127.0.0.1').pathname] || ['text/plain', ''];
  res.writeHead(body ? 200 : 404, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${server.address().port}`;

const browser = await launchChromium(chromium);
const opened = [];

/**
 * The page with a stand-in plugin that has found `found` (each `{ id, name, tv }`).
 * Connections are made one at a time, as Android's plugin makes them (one thread, so a
 * second `link` waits for the first to end), and `lateFail` makes the first one fail
 * that many milliseconds later whatever happens meanwhile, as it does there when the TV
 * does not answer: a connection is given eight seconds and nothing stops it sooner. The
 * iPhone's plugin ends a waiting connection at the next `link` or `unlink`, which is the
 * easier of the two for the page, so the harder one is what is stood in. `micDelay` holds the microphone's answer
 * back, as a phone does while its permission question is open.
 *
 * `native` ('android' or 'ios') gives the stand-in the listener the phone apps have, and
 * tells the page which phone it is on the way the apps do (`Capacitor.getPlatform()`).
 * The listener starts and stops at once, in the order it is asked, and says each change
 * as `listening`; `listenDelay` holds the answer to `listen` back that many milliseconds
 * on its way to the page, as the bridge between an app and its web view can, while the
 * listener itself has already started. `plugin.order` is every `listen`, and every
 * `stopListening` that stopped a running listener, as they were asked (`asks(plugin)`
 * reads it; a stop asked of a listener that is not running stops nothing and is not
 * written down), `plugin.listens` what each `listen` was given,
 * `plugin.active` whether the listener is running, and `plugin.interrupt()` ends it as a
 * phone call does (`{ silent: true }` without telling the page, as when the web view is
 * asleep behind a locked screen and only `listeningState` can say what happened).
 * `plugin.calibrations` is the profile of every `setCalibration`, in order ('not said'
 * where the call carried none, which is not the same as a null). `room` is a profile
 * that was saved on the phone before the page opened.
 */
async function open({ found = [], lateFail = 0, micDelay = 0, native = '', listenDelay = 0, room = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, permissions: ['microphone'] });
  opened.push(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  const plugin = {
    found, links: 0, awake: [], refused: 0, linkAt: [], failAt: 0, socket: null, port: 0, udp: dgram.createSocket('udp4'), errors,
    order: [], listens: [], answered: 0, active: false, why: '', calibrations: [],
  };
  const tell = (name, data) => page.evaluate(([n, d]) => window.__tvNearTell?.(n, d), [name, data]).catch(() => {});
  plugin.tell = tell;
  plugin.tellFound = () => tell('found', { tvs: plugin.found.map(({ id, name }) => ({ id, name })) });
  const drop = () => { const s = plugin.socket; plugin.socket = null; s?.destroy(); };
  let connecting = Promise.resolve();
  const connect = async (n, one) => {
    if (lateFail && n === 1) { await sleep(lateFail); plugin.failAt = Date.now(); throw new Error('The TV did not answer.'); }
    drop();
    await new Promise((ok, no) => {
      const s = net.connect({ host: '127.0.0.1', port: one.tv.port }, () => {
        s.setNoDelay(true);
        plugin.socket = s;
        plugin.port = one.tv.port;
        ok();
      });
      let buf = '';
      s.on('data', (d) => {
        buf += d.toString('utf8');
        for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (plugin.socket === s) tell('line', { line });
        }
      });
      s.on('error', no);
      s.on('close', () => { if (plugin.socket === s) { plugin.socket = null; tell('closed', { why: 'closed' }); } });
    });
  };
  const calls = {
    find: async () => { setTimeout(plugin.tellFound, 50); },
    stopFinding: async () => {},
    link: async ({ id }) => {
      plugin.links += 1;
      plugin.linkAt.push(Date.now());
      const one = plugin.found.find((f) => f.id === id);
      if (!one) throw new Error('That TV is not on the list.');
      const n = plugin.links;
      const mine = connecting.then(() => connect(n, one));
      connecting = mine.catch(() => {});
      await mine;
    },
    say: async ({ line }) => {
      if (!plugin.socket) throw new Error('Not linked.');
      plugin.socket.write(`${line}\n`);
    },
    measure: async ({ bytes }) => {
      const good = Array.isArray(bytes) && bytes.length === 12 && bytes.every((v) => Number.isInteger(v) && v >= 0 && v <= 255);
      if (!good || !plugin.socket) { plugin.refused += 1; throw new Error('Not twelve bytes, or not linked.'); }
      plugin.udp.send(Buffer.from(bytes), plugin.port, '127.0.0.1');
    },
    awake: async ({ on }) => { plugin.awake.push(on); },
    unlink: async () => { drop(); },
  };
  if (native) {
    calls.listen = async (asked) => {
      plugin.order.push('listen');
      plugin.listens.push(asked);
      plugin.active = true;
      plugin.why = '';
      await tell('listening', { active: true });
      if (listenDelay) await sleep(listenDelay);
      plugin.answered += 1;
    };
    calls.stopListening = async () => {
      // Only a stop that stops something is written down. A page may ask one when it
      // links, or again after an interruption it was already told of: both stop nothing
      // and are no fault, and a line that counted them would go red on a correct page.
      if (!plugin.active) return;
      plugin.order.push('stopListening');
      plugin.active = false;
      plugin.why = 'stopped';
      await tell('listening', { active: false, reason: 'stopped' });
    };
    calls.setCalibration = async (asked) => { plugin.calibrations.push('calibration' in asked ? asked.calibration : 'not said'); };
    calls.listeningState = async () => (plugin.why ? { active: plugin.active, reason: plugin.why } : { active: plugin.active });
    plugin.interrupt = async ({ silent = false } = {}) => {
      plugin.active = false;
      plugin.why = 'interrupted';
      if (!silent) await tell('listening', { active: false, reason: 'interrupted' });
    };
  }
  await ctx.exposeFunction('__tvNearCall', (name, arg) => calls[name](arg ?? {}));
  if (room) await ctx.addInitScript(([key, text]) => { localStorage.setItem(key, text); }, [ROOM_KEY, JSON.stringify(room)]);
  await ctx.addInitScript(([hold, phone]) => {
    const heard = { found: new Set(), line: new Set(), closed: new Set(), level: new Set(), listening: new Set() };
    window.__tvNearTell = (name, data) => { for (const f of [...heard[name]]) f(data); };
    // Times on the page's own clock (a call's way to this script and back can be slow on
    // a busy machine): when each of the plugin's calls was first made, and when the page
    // first said that it found no TV.
    window.__seen = {};
    const call = (name) => (arg) => { window.__seen[name] ??= performance.now(); return window.__tvNearCall(name, arg); };
    // Looked for fifty times a second. (An observer of the document set this early, before
    // the page has a body, was never told of the words: its time stayed empty.)
    const looking = setInterval(() => {
      if (!document.querySelector('[data-testid="tv-ear-none"]')) return;
      window.__seen.none = performance.now();
      clearInterval(looking);
    }, 20);
    window.__tvNear = {
      find: call('find'), stopFinding: call('stopFinding'), link: call('link'), say: call('say'),
      measure: call('measure'), awake: call('awake'), unlink: call('unlink'),
      addListener: (name, f) => { heard[name].add(f); return Promise.resolve({ remove: async () => { heard[name].delete(f); } }); },
    };
    if (phone) {
      Object.assign(window.__tvNear, { listen: call('listen'), stopListening: call('stopListening'), listeningState: call('listeningState'), setCalibration: call('setCalibration') });
      window.Capacitor = { getPlatform: () => phone };
    }
    window.__mic = { asked: [], tracks: [], hold };
    const devices = navigator.mediaDevices;
    if (devices?.getUserMedia) {
      const real = devices.getUserMedia.bind(devices);
      devices.getUserMedia = async (asked) => {
        window.__mic.asked.push(asked);
        if (window.__mic.hold) await new Promise((r) => setTimeout(r, window.__mic.hold));
        const stream = await real(asked);
        window.__mic.tracks.push(...stream.getTracks());
        return stream;
      };
    }
  }, [micDelay, native]);
  await page.goto(`${site}/?tvear=1`);
  return { page, plugin };
}

const at = (id) => `[data-testid="${id}"]`;
const texts = (page, id) => page.$$eval(at(id), (all) => all.map((e) => (e.textContent || '').trim()));
const says = async (page, words) => (await texts(page, 'tv-ear-message')).some((t) => t.includes(words));
const pressedLook = (page) => page.$$eval(at('tv-ear-look'), (all) => all.findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
const listening = (page) => page.$eval(at('tv-ear-listen'), (b) => b.getAttribute('aria-pressed') === 'true').catch(() => false);
const micOpen = (page) => page.evaluate(() => window.__mic.tracks.filter((t) => t.readyState !== 'ended').length);
const micCount = (page) => page.evaluate(() => window.__mic.tracks.length);
/** What was asked of the app's own listener, in order, from the first `listen` on. */
const asks = (plugin) => (plugin.order.includes('listen') ? plugin.order.slice(plugin.order.indexOf('listen')) : []).join();
const micAsked = (page) => page.evaluate(() => window.__mic.asked.length);
/** The meter's level as the page shows it, in hundredths. */
const meter = (page) => page.$eval(at('tv-ear-level'), (el) => el.getAttribute('aria-valuenow')).catch(() => null);
/** Whether the page says, anywhere on it, that it keeps listening with the screen off. */
const saysScreenOff = (page) => page.evaluate(() => /keeps? listening[^.]*screen (is )?off/i.test(document.body.innerText));
/** A profile's five numbers as one word, or what stood in its place (`null`, `not said`). */
const five = (c) => (c && typeof c === 'object' ? [c.noiseFloor, c.inputGain, c.bandEq?.bass, c.bandEq?.mid, c.bandEq?.treble].join('/') : String(c));
/** The profile the phone has saved, as its five numbers, and the sentence the page shows for it. */
const savedRoom = async (page) => {
  const text = await page.evaluate((key) => localStorage.getItem(key), ROOM_KEY);
  let profile = null;
  try { profile = JSON.parse(text); } catch { /* not a profile */ }
  return { text, profile, five: five(profile), shown: (await texts(page, 'tv-ear-calib-summary'))[0] ?? '' };
};
/** Whether a calibration run is on, and which of its two parts the page shows. */
const runPart = async (page) => ((await texts(page, 'tv-ear-calib-phase'))[0] ?? '').slice(0, 3);
/** The slider moved as a finger moves it: the value set, then the event React listens for. */
const slide = (page, v) => page.$eval(at('tv-ear-lamp'), (el, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(value));
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, v);
/** Tap the one TV on the list and wait for its looks. */
async function link(page) {
  await page.waitForSelector(at('tv-ear-tv'), { timeout: 10_000 });
  await page.click(at('tv-ear-tv'));
  return until(async () => (await page.$$(at('tv-ear-look'))).length > 0, 6000);
}
/** The most of anything the TV was sent in any one second. */
const mostInASecond = (times) => times.reduce((most, t, i) => Math.max(most, times.filter((u, j) => j >= i && u - t < 1000).length), 0);

// ---------------------------------------------------------------- the scenarios
//
// Each has its own TV and its own page and returns its lines; they run side by side
// (the longest waits fifteen seconds for a silence, which is the rule it reads) and
// are printed in this order.

/** Finding, linking, the asks, staying, listening and stopping: one evening, start to end. */
async function evening(out) {
  const tv = await standInTv();
  const odd = `Bed\u0007room ${'x'.repeat(300)}`;
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }, { id: 'tv-2', name: odd, tv }] });
  await page.waitForSelector(at('tv-ear-tv'), { timeout: 10_000 }).catch(() => {});
  const names = await texts(page, 'tv-ear-tv');
  out.push(['the page lists the TV the app found, by its name', names[0]?.includes('Living Room') === true, names[0]]);
  out.push(['a name with a control character and three hundred letters is shown cleaned and cut, or not at all',
    // eslint-disable-next-line no-control-regex
    names.length >= 1 && names.every((n) => n.length <= 80 && !/[\u0000-\u001f]/.test(n)), `${names.length} listed, longest ${Math.max(...names.map((n) => n.length))}`]);
  await sleep(1200);
  out.push(['finding a TV links to nothing: the TV hears from the phone only after a tap', tv.callers === 0 && plugin.links === 0, `${tv.callers} callers`]);

  const tapped = Date.now();
  await page.click(at('tv-ear-tv'), { timeout: 5000 });
  await until(() => tv.lines.length > 0, 6000);
  const hello = tv.lines[0];
  // The phone's name is its to give or not; given, it is one clean line of at most 32.
  const named = hello?.obj?.name;
  out.push(['the tap says hello first, version 1, within five seconds (a name for the phone, if it gives one, is short and clean)',
    // eslint-disable-next-line no-control-regex
    hello?.obj?.hello === 1 && hello.t - tapped < 5000 && (named === undefined || (typeof named === 'string' && named.length <= 32 && !/[\u0000-\u001f]/.test(named))),
    hello ? `${hello.raw.slice(0, 60)} after ${hello.t - tapped} ms` : 'nothing said']);
  await until(async () => (await page.$$(at('tv-ear-look'))).length > 0, 6000);
  const shownLooks = await texts(page, 'tv-ear-look');
  out.push(['the page then shows the TV\'s name and its looks, with the TV\'s own look pressed',
    (await texts(page, 'tv-ear-name'))[0] === 'Living Room' && shownLooks.join() === LOOKS.join() && (await pressedLook(page)) === 0, shownLooks.join(', ')]);

  await page.locator(at('tv-ear-look')).nth(2).click();
  await until(async () => (await pressedLook(page)) === 2, 3000);
  out.push(['a look tapped is asked of the TV, and is the one pressed after the TV answers',
    tv.asks('look').at(-1)?.obj.look === 2 && tv.look === 2 && (await pressedLook(page)) === 2, `asked ${tv.asks('look').at(-1)?.raw}`]);

  // What the TV says is what the phone draws, also when that is not what was tapped. A TV
  // may refuse an ask (it answers with its state as it was), and its remote may change the
  // look with nobody asking. The line above cannot tell a page that reads the TV's answers
  // from one that only believes its own taps; these two can.
  tv.refuse = true;
  await page.locator(at('tv-ear-look')).nth(1).click();
  await until(() => tv.asks('look').at(-1)?.obj.look === 1, 3000);
  const back = await until(async () => (await pressedLook(page)) === 2, 2000);
  tv.refuse = false;
  out.push(['a look the TV refuses is asked all the same, and the phone goes back to the look the TV says it shows',
    tv.asks('look').at(-1)?.obj.look === 1 && back === true, `asked ${tv.asks('look').at(-1)?.raw}, pressed ${await pressedLook(page)}`]);
  tv.look = 0;
  tv.tell();
  const followed = await until(async () => (await pressedLook(page)) === 0, 2000);
  out.push(['a look changed with the TV\'s remote, which the phone never asked for, is the one the phone then shows pressed',
    followed === true, `pressed ${await pressedLook(page)}`]);
  tv.look = 2;
  tv.tell();
  await until(async () => (await pressedLook(page)) === 2, 2000);

  // Twenty-five taps in one turn of the page, faster than any finger: the TV takes ten
  // asks a second and ignores the rest unanswered, so no more than ten may leave in the
  // first nine tenths of a second (the eleventh is due at about one second, so a whole
  // second would be read on the edge), and the last value tapped must be the last asked.
  // The lamp below is dragged slowly enough that the page's wait for a finger to rest
  // holds it to one ask by itself, which left the cap unread until this line.
  await sleep(1100);
  const burstFrom = tv.lines.length;
  await page.evaluate(() => { for (let i = 0; i < 25; i += 1) document.querySelector(`[data-testid="tv-ear-facts-${i % 2 ? 2 : 0}"]`).click(); });
  await sleep(2000);
  const burst = tv.lines.slice(burstFrom).filter((l) => l.obj && l.obj.facts !== undefined);
  const atOnce = burst.filter((l) => l.t - burst[0].t < 900).length;
  out.push(['twenty-five taps at once send at most ten asks in the next nine tenths of a second, and the last value tapped',
    burst.length >= 1 && atOnce <= 10 && burst.at(-1).obj.facts === 0 && tv.facts === 0,
    `${burst.length} asks, ${atOnce} in 0.9 s, last ${burst.at(-1)?.raw}`]);

  await page.click(at('tv-ear-songs'));
  await until(() => tv.songs === false, 3000);
  const songsOff = await page.$eval(at('tv-ear-songs'), (b) => b.getAttribute('aria-checked'));
  await page.click(at('tv-ear-facts-2'));
  await until(() => tv.facts === 2, 3000);
  out.push(['"a new look each song" and the song information are asked the same way',
    tv.asks('songs').at(-1)?.obj.songs === false && songsOff === 'false' && tv.asks('facts').at(-1)?.obj.facts === 2,
    `${tv.asks('songs').at(-1)?.raw} ${tv.asks('facts').at(-1)?.raw}`]);

  // A finger dragged along the lamp: twenty-four values in about six tenths of a second,
  // ending on 100. The TV takes ten asks a second and ignores the rest unanswered, so the
  // page must send fewer, and the last value must be among them.
  const path = [...LAMPS, ...LAMPS.slice().reverse(), ...LAMPS, 90, 80, 100];
  for (const v of path) { await slide(page, v); await sleep(25); }
  await until(() => tv.lamp === 100, 3000);
  await sleep(400);
  const lampAsks = tv.asks('lamp');
  const lampShown = await page.$eval(at('tv-ear-lamp'), (el) => el.value);
  out.push(['a finger dragged along the lamp sends at most ten asks a second, and the last value',
    lampAsks.length > 0 && mostInASecond(lampAsks.map((l) => l.t)) <= 10 && lampAsks.at(-1).obj.lamp === 100
      && lampAsks.every((l) => LAMPS.includes(l.obj.lamp)) && tv.lamp === 100 && lampShown === '100',
    `${lampAsks.length} asks for ${path.length} values, most in a second ${mostInASecond(lampAsks.map((l) => l.t))}, last ${lampAsks.at(-1)?.obj.lamp}`]);

  // A TV that says things the link's rules do not allow: the page keeps what it last
  // knew to be good rather than drawing forty looks or a lamp at 55.
  tv.say({ looks: Array.from({ length: 40 }, (_, i) => `Look ${i}`), look: 0, lamp: 70, facts: 1, songs: true });
  tv.say({ looks: LOOKS, look: 9, lamp: 70, facts: 1, songs: true });
  tv.say({ looks: LOOKS, look: 0, lamp: 55, facts: 1, songs: true });
  tv.say('{"looks":');
  await sleep(500);
  out.push(['a state the rules do not allow (forty looks, a look that is not there, a lamp at 55, half a line) changes nothing on the page',
    (await texts(page, 'tv-ear-look')).join() === LOOKS.join() && (await pressedLook(page)) === 2
      && (await page.$eval(at('tv-ear-lamp'), (el) => el.value)) === '100' && plugin.errors.length === 0, plugin.errors[0] || '']);

  out.push(['nothing was sent as a measure before Listen was pressed', tv.grams.length === 0 && plugin.refused === 0, `${tv.grams.length} datagrams`]);
  await page.click(at('tv-ear-listen'));
  await until(() => tv.grams.length > 0, 8000);
  const from = tv.grams.length;
  await sleep(3000);
  const heard = tv.grams.slice(from);
  const token = Buffer.from(tv.token, 'hex');
  const whole = tv.grams.every((g) => g.bytes.length === 12 && g.bytes.subarray(0, 4).equals(token) && g.bytes[4] === 1);
  const steps = heard.slice(1).filter((g, i) => ((g.bytes[5] - heard[i].bytes[5]) & 255) === 1).length;
  const levels = heard.map((g) => g.bytes[6]);
  out.push(['Listen sends measures: every datagram is the TV\'s four-byte token and the eight-byte measure, version 1',
    heard.length > 0 && whole && plugin.refused === 0 && (await listening(page)), `${tv.grams.length} datagrams, each ${tv.grams[0]?.bytes.length} bytes`]);
  out.push(['about thirty a second, never past the sixty the TV takes, each counted one after the last',
    heard.length / 3 >= 15 && mostInASecond(tv.grams.map((g) => g.t)) <= 60 && heard.length / 3 <= 36 && steps >= (heard.length - 1) * 0.95,
    `${(heard.length / 3).toFixed(1)} a second, ${steps} of ${heard.length - 1} steps of one`]);
  out.push(['the microphone\'s beeps are in them: the level rises and falls',
    Math.max(...levels) > 0 && Math.max(...levels) - Math.min(...levels) >= 8 && (await page.$(at('tv-ear-level'))) !== null,
    `level ${Math.min(...levels)} to ${Math.max(...levels)}, hits counted ${heard.length ? (heard.at(-1).bytes[11] - heard[0].bytes[11]) & 255 : 0}`]);
  const asked = await page.evaluate(() => window.__mic.asked[0]?.audio);
  out.push(['the microphone is asked for the room as it is: no echo cancelling, noise removal or levelling',
    asked?.echoCancellation === false && asked?.noiseSuppression === false && asked?.autoGainControl === false, JSON.stringify(asked)]);
  out.push(['the screen is kept awake while it listens', plugin.awake.at(-1) === true, `awake asked: ${plugin.awake.join(', ')}`]);
  // Listening through the web view ends when the screen sleeps, so the promise the phone
  // apps make with their own listener must not be made here.
  out.push(['listening through the web view, the page does not say that it keeps listening with the screen off',
    (await listening(page)) && !(await saysScreenOff(page)), (await saysScreenOff(page)) ? 'it says so' : 'not said']);

  await page.click(at('tv-ear-listen'));
  await sleep(400);
  const afterStop = tv.grams.length;
  await sleep(1500);
  out.push(['Stop ends it: no more measures, the microphone given back, the screen free to sleep',
    !(await listening(page)) && tv.grams.length === afterStop && (await micCount(page)) >= 1 && (await micOpen(page)) === 0 && plugin.awake.at(-1) === false,
    `${tv.grams.length - afterStop} datagrams after Stop, ${await micOpen(page)} of ${await micCount(page)} microphone tracks still open`]);

  // Six more seconds of touching nothing: the phone must say it is still there, and the
  // link must still be up (the TV says the same, so neither drops the other).
  const quietFrom = Date.now();
  await sleep(6500);
  const stills = tv.lines.filter((l) => l.obj?.still === 1 && l.t > quietFrom);
  out.push(['after five seconds of saying nothing the phone says it is still there, and the link stays',
    stills.length >= 1 && (await page.$$(at('tv-ear-look'))).length === LOOKS.length && !(await says(page, 'gone')), `${stills.length} said in 6.5 s`]);

  const allowed = new Set(['hello', 'name', 'look', 'lamp', 'songs', 'facts', 'still']);
  const strange = tv.lines.filter((l) => !l.obj || Object.keys(l.obj).some((k) => !allowed.has(k)) || Buffer.byteLength(l.raw) > 4096);
  out.push(['every line the phone said was the hello, one of the four asks or "still": nothing else leaves it',
    strange.length === 0 && tv.callers === 1, strange[0]?.raw.slice(0, 80) || `${tv.lines.length} lines, 1 caller`]);
  await tv.close();
}

/** No TV on the Wi-Fi. */
async function nobody(out) {
  const { page } = await open({ found: [] });
  const said = await until(async () => (await texts(page, 'tv-ear-none'))[0], 8000);
  // From the page's first call to find to the first moment the words were on it, both on
  // the page's clock: one look at a second and a half would pass a page that waits two.
  await sleep(60);
  const seen = await page.evaluate(() => window.__seen);
  const after = seen.none - seen.find;
  out.push(['with no TV on the Wi-Fi the page says so, after three seconds of looking and not before',
    typeof said === 'string' && said.includes('Open ChromaGlass on the TV') && after >= 2800 && after <= 6000,
    said ? `said ${(after / 1000).toFixed(1)} s after it began to look` : 'never said']);
}

/** A TV with one look open. */
async function oneLookOpen(out) {
  const tv = await standInTv({ locked: true });
  const { page } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }] });
  await link(page);
  const told = (await texts(page, 'tv-ear-locked'))[0] || '';
  // Every look that is ever drawn pressed from here on, also for one frame: the page's
  // words promise that a tap makes the TV show how to open the rest, so the ask must
  // reach the TV, and the look asked for must not light up on the way.
  await page.evaluate(() => {
    window.__everPressed = [];
    const note = () => document.querySelectorAll('[data-testid="tv-ear-look"]').forEach((b, i) => {
      if (b.getAttribute('aria-pressed') === 'true' && !window.__everPressed.includes(i)) window.__everPressed.push(i);
    });
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
    note();
  });
  await page.locator(at('tv-ear-look')).nth(1).click({ timeout: 5000 });
  await until(() => tv.asks('look').length > 0, 3000);
  await sleep(1200);
  const ever = await page.evaluate(() => window.__everPressed.join());
  out.push(['a TV with one look open says so on the phone; a tap on another look is asked of the TV, and that look is never drawn as pressed',
    told.includes('One look is open') && tv.asks('look').at(-1)?.obj.look === 1 && ever === '0' && (await pressedLook(page)) === 0 && (await page.$(at('tv-ear-songs'))) === null,
    `asked ${tv.asks('look').at(-1)?.raw || 'nothing'}, looks ever pressed: ${ever}`]);
  await tv.close();
}

/** Another phone takes the TV while this one listens. */
async function replaced(out) {
  const tv = await standInTv();
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }] });
  await link(page);
  await page.click(at('tv-ear-listen'));
  await until(() => tv.grams.length > 0, 8000);
  tv.replace();
  const told = await until(() => says(page, 'Another phone'), 3000);
  await sleep(500);
  const grams = tv.grams.length;
  // Eight seconds, past the five a page might wait before trying again by itself.
  await sleep(7500);
  out.push(['replaced by another phone, the page says so and never links again by itself',
    told && tv.callers === 1 && plugin.links === 1 && (await page.$(at('tv-ear-again'))) !== null, `${tv.callers} callers in 8 s`]);
  out.push(['and it stops listening: no measures, the microphone given back, the screen free to sleep',
    tv.grams.length === grams && (await micOpen(page)) === 0 && plugin.awake.at(-1) === false,
    `${tv.grams.length - grams} datagrams after, ${await micOpen(page)} tracks open, awake ${plugin.awake.at(-1)}`]);
  await page.click(at('tv-ear-again'), { timeout: 3000 }).catch(() => {});
  // The second hello itself, not the second caller: the line is open a moment before its
  // hello is said, and a wait that ended there read one hello and called the page wrong
  // (3 of 31 runs on a busy machine).
  await until(() => tv.asks('hello').length === 2, 4000);
  out.push(['"Take it back" is a tap, and links again with a new hello',
    tv.callers === 2 && tv.asks('hello').length === 2 && await until(async () => (await page.$$(at('tv-ear-look'))).length > 0, 3000), `${tv.callers} callers`]);
  // The TV gave a new token with that hello and hears only measures that carry it.
  const before = tv.grams.length;
  if (!(await listening(page))) await page.click(at('tv-ear-listen'), { timeout: 3000 }).catch(() => {});
  await until(() => tv.grams.length >= before + 10, 8000);
  const fresh = tv.grams.slice(before).map((g) => g.bytes.subarray(0, 4).toString('hex'));
  const [first, second] = tv.tokens;
  out.push(['measures sent after taking it back carry the token of the new hello, never the first one',
    fresh.length >= 10 && tv.tokens.length === 2 && first !== second && fresh.every((t) => t === second),
    `${fresh.length} datagrams, ${fresh.filter((t) => t === first).length} with the first token`]);
  await tv.close();
}

/** A TV of another version. */
async function otherVersion(out) {
  const tv = await standInTv({ sorry: true });
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }] });
  await page.waitForSelector(at('tv-ear-tv'), { timeout: 10_000 });
  await page.click(at('tv-ear-tv'));
  const told = await until(() => says(page, 'different versions'), 4000);
  await sleep(3000);
  out.push(['a TV of another version is named as that, and is not tried again by itself',
    told && tv.callers === 1 && plugin.links === 1 && (await page.$$(at('tv-ear-look'))).length === 0, `${tv.callers} callers in 3 s`]);
  await tv.close();
}

/** A TV that goes silent without closing the line. */
async function silence(out) {
  const tv = await standInTv({ mute: true });
  const { page } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }] });
  await link(page);
  const from = Date.now();
  let closedAt = 0;
  tv.socket.on('close', () => { closedAt = Date.now(); });
  await sleep(12_000);
  const early = (await says(page, 'gone')) || (await page.$$(at('tv-ear-look'))).length === 0;
  const told = await until(() => says(page, 'The TV has gone'), 7000);
  await until(() => closedAt > 0, 2000);
  out.push(['a TV silent for fifteen seconds is called gone and the line is closed, and not at twelve',
    !early && told && closedAt > 0 && closedAt - from >= 14_000 && closedAt - from <= 19_000, closedAt ? `closed after ${((closedAt - from) / 1000).toFixed(1)} s` : 'never closed']);
  await tv.close();
}

/** The TV is switched off: its line drops and the app no longer finds it. */
async function switchedOff(out) {
  const tv = await standInTv();
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }] });
  await link(page);
  plugin.found = [];
  await plugin.tellFound();
  tv.vanish();
  const told = await until(() => says(page, 'The TV has gone'), 3000);
  const none = await until(async () => (await page.$(at('tv-ear-none'))) !== null, 5000);
  out.push(['a TV switched off while linked: the page says it has gone and shows no looks to press',
    told === true && (await page.$$(at('tv-ear-look'))).length === 0, `gone said: ${Boolean(told)}`]);
  out.push(['and, the app no longer finding it, the page then says that no TV is on this Wi-Fi',
    none === true, `"no TV found" said: ${Boolean(none)}`]);
  await tv.close();
}

/** A first try that fails late, and a second that linked meanwhile. */
async function lateFailure(out) {
  const tv = await standInTv();
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], lateFail: 7500 });
  await page.waitForSelector(at('tv-ear-tv'), { timeout: 10_000 });
  const from = Date.now();
  await page.click(at('tv-ear-tv'));
  // The page gives a TV five seconds for its hello, then shows the list again.
  await until(async () => (await says(page, 'gone')) && (await page.$(at('tv-ear-tv'))) !== null, 6500);
  const gaveUp = Date.now() - from;
  await page.click(at('tv-ear-tv'), { timeout: 3000 }).catch(() => {});
  // The second try waits its turn behind the first, links when the first has failed
  // (inside its own five seconds), and must still be linked a while after.
  const second = await until(async () => (await page.$$(at('tv-ear-look'))).length > 0, 5500);
  await sleep(1500);
  const kept = (await page.$$(at('tv-ear-look'))).length > 0 && tv.socket && !tv.socket.destroyed;
  // The fault needs the second tap to land before the first try fails. A page that waited
  // longer than that for its hello (or a machine too slow to tap in time) would link with
  // nothing in its way and pass on nothing, so the order is part of the line.
  const inTime = plugin.linkAt.length === 2 && plugin.failAt > 0 && plugin.linkAt[1] < plugin.failAt;
  out.push(['a first try that fails late (Android gives a connection eight seconds) does not end the second try that linked',
    inTime && Boolean(second) && Boolean(kept),
    `gave up after ${(gaveUp / 1000).toFixed(1)} s, second tap ${inTime ? `${((plugin.failAt - plugin.linkAt[1]) / 1000).toFixed(1)} s before the first try failed` : 'NOT before the first try failed, so nothing was read'}, second try linked: ${Boolean(second)}, still linked after the first failed: ${Boolean(kept)}`]);
  await tv.close();
}

/** Listen, Stop, Listen while the phone still asks about the microphone. */
async function twoStarts(out) {
  const tv = await standInTv();
  const { page } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], micDelay: 3000 });
  await link(page);
  await page.click(at('tv-ear-listen'));
  await sleep(150);
  await page.click(at('tv-ear-listen'));
  await sleep(150);
  await page.click(at('tv-ear-listen'));
  // All three taps must land while the first answer about the microphone is still held
  // back (three seconds here), or the two starts never overlap and the line reads nothing.
  const inTime = (await micCount(page)) === 0;
  await sleep(4500);
  if (await listening(page)) await page.click(at('tv-ear-listen'));
  await sleep(600);
  const grams = tv.grams.length;
  await sleep(1200);
  const linked = (await page.$$(at('tv-ear-look'))).length > 0;
  out.push(['Listen, Stop, Listen while the phone still asks about the microphone: after Stop no microphone is left open',
    inTime && linked && (await micCount(page)) >= 1 && (await micOpen(page)) === 0 && tv.grams.length === grams && !(await listening(page)),
    `${await micOpen(page)} of ${await micCount(page)} microphone tracks still open, ${tv.grams.length - grams} datagrams after Stop${inTime ? '' : ', but the taps came too late to overlap, so nothing was read'}${linked ? '' : ', and the link was lost'}`]);
  await tv.close();
}

/** The phone app's own listener, start to end: Listen, the meter, a phone call, Stop, a call behind a locked screen. */
async function ownListener(out) {
  const tv = await standInTv();
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], native: 'android' });
  await link(page);
  await sleep(300);
  // The app keeps its screen awake for the plate and the remote (Android sets it for the
  // whole app when it opens). A page that lets go of that when it is only visited leaves
  // the plate free to sleep in the middle of a show: the first review found exactly that.
  out.push(['with the app\'s own listener, opening the page and linking asks nothing of the screen', plugin.awake.length === 0, `awake asked: ${plugin.awake.join(', ') || 'never'}`]);

  await page.click(at('tv-ear-listen'));
  await until(() => plugin.listens.length > 0, 3000);
  await sleep(500);
  const first = plugin.listens[0];
  out.push(['Listen asks the app\'s own listener, with the link\'s token and the TV\'s name; the web view\'s microphone is never asked and the page sends no measure itself',
    plugin.listens.length === 1 && first?.token === tv.token && first?.tvName === 'Living Room' && (await micAsked(page)) === 0 && tv.grams.length === 0 && plugin.refused === 0 && (await listening(page)),
    `asked ${plugin.listens.length} times, first ${JSON.stringify(first)}, the TV's token ${tv.token}, the web view's microphone asked ${await micAsked(page)} times, ${tv.grams.length} datagrams from the page, ${plugin.refused} asks refused, page shows Stop: ${await listening(page)}`]);

  const still = await meter(page);
  await plugin.tell('level', { level: 0.8, bass: 0.6, mid: 0.4, treble: 0.2, hit: 0 });
  const moved = await until(async () => (await meter(page)) === '80', 2000);
  out.push(['the level the listener tells moves the meter', still === '0' && moved === true, `meter ${still} before, ${await meter(page)} after a level of 0.8`]);

  out.push(['listening this way, the page says that it keeps listening with the screen off, and does not ask for the screen to stay awake',
    (await saysScreenOff(page)) && !plugin.awake.includes(true), `said: ${await saysScreenOff(page)}, awake asked: ${plugin.awake.join(', ') || 'never'}`]);

  await plugin.interrupt();
  const told = await until(() => says(page, 'call or another app'), 3000);
  // Two seconds of touching nothing: only a tap may take the microphone back.
  await sleep(2000);
  out.push(['a phone call or another app taking the microphone: the page says so, shows that it is not listening, and asks for nothing again by itself',
    told === true && !(await listening(page)) && (await meter(page)) === '0' && plugin.listens.length === 1 && asks(plugin) === 'listen',
    `said: ${Boolean(told)}, page shows Stop: ${await listening(page)}, meter ${await meter(page)}, asked of the listener: ${asks(plugin)} (${plugin.listens.length} listens)`]);

  await page.click(at('tv-ear-listen'));
  await until(() => plugin.listens.length === 2, 3000);
  await sleep(300);
  const again = (await listening(page)) && plugin.active && !(await says(page, 'call or another app'));
  await page.click(at('tv-ear-listen'));
  await until(() => plugin.order.at(-1) === 'stopListening', 3000);
  await sleep(300);
  // A level that was on its way when Stop was tapped must not light the meter again.
  await plugin.tell('level', { level: 0.5, bass: 0.5, mid: 0.5, treble: 0.5, hit: 0 });
  await sleep(300);
  out.push(['a new tap listens again, and Stop asks the listener to stop: not listening, the meter empty and left empty by a level that comes late',
    again && asks(plugin) === 'listen,listen,stopListening' && !plugin.active && !(await listening(page)) && (await meter(page)) === '0',
    `listening after the new tap: ${again}; then asked of the listener: ${asks(plugin)}, listener running: ${plugin.active}, page shows Stop: ${await listening(page)}, meter ${await meter(page)}`]);

  // The screen is off and the web view asleep when a call takes the microphone, so the
  // page is told nothing (what the listener says then is lost). Back on the screen it
  // must ask the listener how it is, not go on showing Stop on its own memory.
  await page.click(at('tv-ear-listen'));
  await until(() => plugin.listens.length === 3, 3000);
  await sleep(300);
  const was = (await listening(page)) && !(await says(page, 'call or another app'));
  await plugin.interrupt({ silent: true });
  await sleep(500);
  // A page that asks the listener every so often has learned already, and is right: what
  // it showed in between is printed, not judged.
  const unaware = await listening(page);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const learned = await until(async () => !(await listening(page)) && (await says(page, 'call or another app')), 3000);
  out.push(['a call that came while the screen was off, with nothing told to the sleeping page: back on the screen the page asks the listener, shows that it is not listening and says why',
    was && learned === true && plugin.listens.length === 3,
    `listening before: ${was}, still showing Stop before it was back on screen: ${unaware}, then not listening and told why: ${Boolean(learned)}`]);
  // The fault the first review found at opening can as well sit at Stop or at an
  // interruption: a page that tells the screen it may sleep after the listener has given
  // the screen back to the app. So, after three starts, a stop and two interruptions:
  // whatever the page asked of the screen, the last thing was to keep it awake. A page
  // that lets go while the listener runs and puts it back after passes, as it should.
  out.push(['with the app\'s own listener, the page never leaves the screen free to sleep: it asks nothing of the screen, or the last thing it asked was to keep it awake',
    plugin.awake.length === 0 || plugin.awake.at(-1) === true, `awake asked: ${plugin.awake.join(', ') || 'never'}`]);
  // A link that drops while the app's own listener runs has no line here: the listener
  // ends itself then (the plugins' own), and the page's part, to stop showing that it
  // listens, is the same code for both ways of listening and is read by `replaced` above
  // (a line written for it here passed with that code taken out, so it was not kept).
  await tv.close();
}

/** The app's own listener: Listen, Stop, Listen while the first answer is still on its way to the page. */
async function ownListenerTwoStarts(out) {
  const tv = await standInTv();
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], native: 'ios', listenDelay: 3000 });
  await link(page);
  await page.click(at('tv-ear-listen'));
  await sleep(150);
  await page.click(at('tv-ear-listen'));
  await sleep(150);
  await page.click(at('tv-ear-listen'));
  await until(() => asks(plugin).split(',').length >= 3, 1000);
  // All three taps must be with the listener before the first answer is back at the page,
  // or the late answer never meets a newer start and the line reads nothing.
  const inTime = plugin.answered === 0 && asks(plugin) === 'listen,stopListening,listen';
  await until(() => plugin.answered === 2, 8000);
  await sleep(800);
  // There is one listener. An answer that belongs to the first tap must not stop it when
  // the third tap is the one listening: the last tap was Listen, so the phone listens.
  out.push(['Listen, Stop, Listen while the first answer is still on its way: the late answer stops nothing, and the phone is listening',
    inTime && asks(plugin) === 'listen,stopListening,listen' && plugin.active && (await listening(page)),
    `asked of the listener: ${asks(plugin)}; listener running: ${plugin.active}, page shows Stop: ${await listening(page)}${inTime ? '' : ', but the three taps were not all with the listener before the first answer came back (too late, or the page held its calls back), so nothing was read'}`]);
  await tv.close();
}

/**
 * The room's profile with the app's own listener: given with Listen, taken away for a run,
 * and the run made of what the listener heard before any profile.
 */
async function ownListenerRoom(out) {
  const tv = await standInTv();
  const before = { calibratedAt: 1, noiseFloor: 0.11, inputGain: 1.4, bandEq: { bass: 0.8, mid: 1.1, treble: 1.3 }, summary: 'Saved before' };
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], native: 'ios', room: before });
  await link(page);
  await page.click(at('tv-ear-listen'));
  await until(() => plugin.listens.length > 0, 3000);
  await sleep(300);
  const given = five(plugin.listens[0]?.calibration ?? ('calibration' in (plugin.listens[0] ?? {}) ? null : 'not said'));

  await page.click(at('tv-ear-calibrate'));
  // The listener has to be without a profile before the run's first reading: the second
  // review found the run made of nothing at all, and a run made of readings the old
  // profile had gated would be the next wrong thing.
  const taken = await until(() => plugin.calibrations.at(-1) === null, 2000);
  // Ten readings of a quiet room, then, once the page asks for music, twenty of music.
  // Beside each is what the old profile would have made of it (the quiet room gated to
  // nothing, the music pushed up): a page that builds the run from those four numbers,
  // and not from `raw`, saves a profile these lines can tell from the right one.
  const quiet = Array.from({ length: 10 }, (_, i) => ({ level: 0.04 + 0.002 * i, bass: 0.05, mid: 0.03, treble: 0.02 }));
  const music = Array.from({ length: 20 }, (_, i) => ({ level: 0.5 + 0.01 * i, bass: 0.7 + 0.005 * i, mid: 0.45, treble: 0.2 + 0.004 * i }));
  for (const raw of quiet) await plugin.tell('level', { level: 0, bass: 0, mid: 0, treble: 0, hit: 0, raw });
  const quietInTime = (await runPart(page)) === '1/2';
  const second = await until(async () => (await runPart(page)) === '2/2', 8000);
  for (const raw of music) await plugin.tell('level', { level: 1, bass: 1, mid: 1, treble: 1, hit: 0.5, raw });
  const musicInTime = (await runPart(page)) === '2/2';
  const ended = await until(async () => (await runPart(page)) === '' && (await savedRoom(page)).five !== five(before), 12_000);
  await sleep(300);
  const after = await savedRoom(page);
  const right = computeRoomCalibration(quiet, music);
  const late = quietInTime && second && musicInTime ? '' : ', but the readings were not told within their part of the run (a slow machine), so nothing was read';

  out.push(['a saved room profile goes to the app\'s own listener with Listen, is taken away from it for a calibration run, and the run\'s own profile is given to it after',
    given === five(before) && taken === true && Boolean(ended) && plugin.calibrations.at(-1) !== null && five(plugin.calibrations.at(-1)) === after.five && after.five !== five(before),
    `saved before ${five(before)}; given with Listen: ${given}; then told the listener, in order: ${plugin.calibrations.map(five).join(', ') || 'nothing'}; saved after the run: ${after.five}`]);
  out.push(['a calibration run with the app\'s own listener is made of the unshaped readings the listener tells: the profile saved, and shown, is the one those readings make',
    !late && Boolean(ended) && after.five === five(right) && after.shown === right.summary,
    `saved ${after.five}, the readings make ${five(right)}; shown "${after.shown}"${late}`]);
  await tv.close();
}

/** A calibration run that hears nothing: the ten seconds pass with a listener that tells no level. */
async function ownListenerEmptyRun(out) {
  const tv = await standInTv();
  const before = { calibratedAt: 1, noiseFloor: 0.11, inputGain: 1.4, bandEq: { bass: 0.8, mid: 1.1, treble: 1.3 }, summary: 'Saved before' };
  const { page, plugin } = await open({ found: [{ id: 'tv-1', name: 'Living Room', tv }], native: 'android', room: before });
  await link(page);
  const was = await savedRoom(page);
  // Calibrate is tapped with nobody listening, so it starts the listener itself.
  await page.click(at('tv-ear-calibrate'));
  const began = await until(async () => (await runPart(page)) === '1/2' && plugin.listens.length === 1, 3000);
  const ended = await until(async () => (await runPart(page)) === '', 14_000);
  await sleep(400);
  const after = await savedRoom(page);
  const said = (await texts(page, 'tv-ear-calib-empty'))[0] ?? '';
  // What the second review found: the run gathered nothing and a floor of 2% with a
  // neutral EQ was saved over the profile the person had. Nothing may be saved, so the
  // stored words are the same to the letter, and the listener is given the old one back.
  out.push(['a calibration run that heard nothing saves nothing: the profile from before is still the saved one, letter for letter, is given back to the listener, and the page says that nothing was saved',
    began === true && Boolean(ended) && was.text === JSON.stringify(before) && after.text === was.text && after.shown === 'Saved before'
      && five(plugin.calibrations.at(-1)) === five(before) && /nothing was saved/i.test(said),
    `saved before ${was.five} "${was.shown}", after ${after.five} "${after.shown}"; the run began: ${Boolean(began)}, ended: ${Boolean(ended)}; the listener was started with ${five(plugin.listens[0]?.calibration ?? null)} and last given ${five(plugin.calibrations.at(-1) ?? 'nothing')}; said: "${said}"`]);
  await tv.close();
}

// ---------------------------------------------------------------- run

const scenarios = [evening, nobody, oneLookOpen, replaced, otherVersion, silence, switchedOff, lateFailure, twoStarts, ownListener, ownListenerTwoStarts, ownListenerRoom, ownListenerEmptyRun];
let failed = 0;
let total = 0;
try {
  // A scenario that throws keeps the lines it had finished and adds one that says where
  // it stopped: losing them hid which rule broke (a page that linked without a tap lost
  // all of the evening's lines and printed two).
  const results = await Promise.all(scenarios.map(async (run) => {
    const out = [];
    try { await run(out); } catch (e) { out.push([`${run.name} ran to its end`, false, String(e?.message || e).split('\n')[0].slice(0, 200)]); }
    return out;
  }));
  for (const lines of results) {
    for (const [name, ok, detail] of lines) {
      total += 1;
      if (!ok) failed += 1;
      console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
    }
  }
} finally {
  await Promise.all(opened.map((c) => c.close().catch(() => {})));
  await browser.close();
  server.close();
}
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
