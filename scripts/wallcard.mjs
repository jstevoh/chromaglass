#!/usr/bin/env node
/**
 * The stand-by card on the wall and the projector's window (PLAN 54r-0c-2).
 *
 *   npm run wallcard
 *
 * Stand by (54r-0c) put its card on the live stream and nowhere else, so at a
 * show in a room, with no stream, the button changed nothing anyone could
 * see. This holds the card on every kind of wall, as far as a machine with no
 * Mac can:
 *
 *   web wall   `CastDisplay`, bundled from its own source, as a receiver (a
 *              TV, a cast tab) and as the mirror (the projector's window):
 *              no card before the message, the card on it, the plate back on
 *              the next one, twice over. What is on the glass is read from a
 *              photograph: the whole clip, 4:3, centred, on black, none of the
 *              show showing round it, and no notice over it ("the show window
 *              was closed", "gone quiet") once the show behind it goes.
 *   the press  the show's own sender (`useCastFeed` and `useCastSender`, as
 *              App() joins them) in a page that opens its projector window
 *              the way Send to wall does: `setStandby` there, the photograph
 *              here. A window opened while the card is up comes up with the
 *              card, a cast tab that joins then does too, and a network
 *              display is sent the same over the relay.
 *   silent     the wall's copy of the clip makes no sound in the room.
 *   no clip    a clip that cannot play leaves the plate up, not a black wall,
 *              and the next press, with the clip there again, puts the card up
 *              (54r-0c-2g: the wall keeps one video element as the desk does).
 *   Metal      `metalProjector.ts` over a stand-in for the Mac app's bridge:
 *              the app is asked on a press while its wall is open, and as a
 *              wall opens with the card already on; never with no wall open,
 *              and an app too old to know the card still opens its wall.
 *              Whether the app then shows it is `npm run macshell`'s, on a Mac.
 *   the phone  the Stand by pill is offered for a stream or a wall, not for
 *              neither, and always while the card is up.
 *
 * Control: the same web wall with `<StandbyLayer />` taken out, the window as
 * it was before this, read by the same probe, which must say no card.
 *
 * The clip in the browser part is not the real one. The card ships as H.264,
 * which the Chromium that Playwright brings cannot decode, so the browser
 * records a clip of its own, 4:3 and one flat colour a photograph can find,
 * and the page is served that at the card's address. That the real file is
 * there, and is H.264 at 4:3, is read from the file.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok   ' : 'FAIL '}${name}${detail ? `\n      ${detail}` : ''}`);
};
const bundled = async (contents, plugins = []) => (await build({
  stdin: { contents, resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx' },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent', jsx: 'automatic', plugins,
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty' },
})).outputFiles[0].text;

// ── the file every wall plays ──
{
  const clip = readFileSync('public/live/standby.mp4');
  // The sample entry, past the sample table's name: `avc1` is also a brand in the file's first bytes. 24 bytes after its name are its width and height.
  const at = clip.indexOf('avc1', clip.indexOf('stsd'));
  const size = at > 0 ? [clip.readUInt16BE(at + 28), clip.readUInt16BE(at + 30)] : null;
  check('the card is in the site, H.264 (what the Mac app and every browser that ships it plays) at 4:3', !!size && size[0] / size[1] === 4 / 3, size ? `${size.join('x')}, ${(clip.length / 1e6).toFixed(1)} MB` : 'no avc1 track');
}

// ── the bundles ──
const castFile = 'src/components/CastDisplay.tsx';
const castSrc = readFileSync(castFile, 'utf8');
const layers = castSrc.split('<StandbyLayer on={standby} />').length - 1;
// The plate needs WebGPU, and the card is a layer over it: here the receiver's is one flat green, and so is the
// show window's canvas, which hands its frames to the mirror by the door the visualizer uses.
const noPlate = { name: 'plate-stand-in', setup(b) {
  b.onResolve({ filter: /\/LiquidVisualizer$/ }, (a) => ({ path: a.path, namespace: 'plate-stand-in' }));
  b.onLoad({ filter: /.*/, namespace: 'plate-stand-in' }, () => ({ contents: "import { createElement, forwardRef } from 'react'; export const LiquidVisualizer = forwardRef(() => createElement('div', { style: { position: 'absolute', inset: 0, background: '#0a0' } }));", resolveDir: process.cwd(), loader: 'js' }));
} };
const before = { name: 'before-54r-0c-2', setup(b) {
  b.onLoad({ filter: /CastDisplay\.tsx$/ }, () => ({ contents: castSrc.split('<StandbyLayer on={standby} />').join(''), loader: 'tsx', resolveDir: 'src/components' }));
} };
const castEntry = "import { createElement } from 'react'; import { createRoot } from 'react-dom/client'; import CastDisplay from './src/components/CastDisplay'; createRoot(document.getElementById('root')).render(createElement(CastDisplay));";
// The show's side: the two hooks App() joins to feed a wall, joined the same way, with nothing else of the app.
const deskEntry = `
  import { createElement, useRef, useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { useCastFeed } from './src/app/useCastFeed';
  import { useCastSender } from './src/hooks/useCastSession';
  import { setStandby } from './src/lib/liveStandby';
  import { DEFAULT_SETTINGS } from './src/types';
  const same = (s) => s;
  const ride = { desk: same, wall: same, cast: same };
  const ear = { view: { get: () => null, subscribe: () => () => {} }, onReading: () => () => {}, debug: () => null };
  const nothing = () => null;
  const engines = () => [];
  const relayed = [];
  function Desk() {
    const ready = useRef(() => {}), nudge = useRef(() => {}), toast = useRef(() => {});
    const stage = useRef(null), mark = useRef(null), settings = useRef(DEFAULT_SETTINGS), render = useRef(null);
    const [mirrors, setMirrors] = useState(0);
    const cast = useCastSender(() => ready.current(), (size) => { stage.current = size; });
    const feed = useCastFeed({
      wallLook: null, wallSettings: DEFAULT_SETTINGS, effectiveSettings: DEFAULT_SETTINGS, isActive: true, isAutomated: false,
      activeLayer: 0, seedCount: 0, clearTrigger: 0, drainTrigger: 0, activePresetId: null, presetSeq: 0, paletteLock: null,
      shownOutput: undefined, castSend: cast.send, mirrorCount: mirrors, ridePlate: ride, markUrlRef: mark, bothEngines: engines,
      setToastRef: toast, castReadyRef: ready, castNudgeRef: nudge, isCasting: cast.isCasting, ear, hear: nothing, songChange: null,
      stageRef: stage, settingsRef: settings, renderAudioRef: render, renderAudio: null,
    });
    feed.relaySendRef.current = (m) => { relayed.push(m); };
    window.desk = { cast, setMirrors, setStandby, relayed };
    return null;
  }
  createRoot(document.getElementById('root')).render(createElement(Desk));`;
const metalEntry = "import * as metal from './src/lib/metalProjector'; import { setStandby, standbyOn } from './src/lib/liveStandby'; window.lib = { ...metal, setStandby, standbyOn };";
const offerEntry = "export { standbyOffer } from './src/components/StandbyPill'; export { CAST_CHANNEL } from './src/lib/castProtocol';";
const [castJs, oldJs, metalJs, offerJs, deskJs] = await Promise.all([
  bundled(castEntry, [noPlate]), bundled(castEntry, [noPlate, before]), bundled(metalEntry), bundled(offerEntry), bundled(deskEntry),
]);
const { standbyOffer, CAST_CHANNEL } = await import(`data:text/javascript;base64,${Buffer.from(offerJs).toString('base64')}`);

// ── the phone's pill ──
{
  const on = (casting, extra = {}) => ({ projector: { cast: { casting } }, ...extra });
  const rows = [
    ['a wall, no stream', on(true, { standby: false }), false],
    ['a stream, no wall', on(false, { standby: false, live: { standby: false } }), false],
    ['neither', on(false, { standby: false }), null],
    ['neither, but the card is up', on(false, { standby: true }), true],
    ['a wall with the card up', on(true, { standby: true }), true],
    ['a display from before this, on air', on(true, { live: { standby: true } }), true],
    ['a display from before this, a wall and no stream', on(true), null],
    ['no display yet', null, null],
  ];
  const wrong = rows.filter(([, s, want]) => (standbyOffer(s)?.on ?? null) !== want).map(([n, s]) => `${n}: ${JSON.stringify(standbyOffer(s))}`);
  check('the phone offers Stand by for a wall or a stream, not for neither, and always while the card is up', wrong.length === 0, wrong.join('; ') || `${rows.length} states`);
}

// ── the browser ──
let clip = null;
// The layer's classes, as Tailwind would write them; the probe also reads that the layer still has them. The
// notices' too, with the level and the box they have on the site, so one laid over the card is in the photograph.
const css = 'html,body{margin:0;height:100%}'
  + '.fixed{position:fixed}.inset-0{inset:0}.relative{position:relative}.overflow-hidden{overflow:hidden}.h-screen{height:100vh}.w-full{width:100%}.h-full{height:100%}.bg-black{background:#000}.z-40{z-index:40}.z-50{z-index:50}.absolute{position:absolute}.flex{display:flex}.items-center{align-items:center}.justify-center{justify-content:center}.px-6{padding-left:24px;padding-right:24px}.py-4{padding-top:16px;padding-bottom:16px}.text-center{text-align:center;color:#fff}.bg-black\\/70{background:rgba(0,0,0,.7)}.bg-black\\/80{background:rgba(0,0,0,.8)}.object-contain{object-fit:contain}[data-testid=wall-show-warning]{visibility:hidden}';
const html = (js, body = '') => `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${body}<div id="root"></div>${js ? `<script type="module" src="${js}"></script>` : ''}</body>`;
const canvas = `<canvas id="liquid-canvas" width="320" height="180"></canvas><script>
    window.__chromaglassFrame = () => {
      const c = document.getElementById('liquid-canvas'), g = c.getContext('2d');
      g.fillStyle = '#0a0'; g.fillRect(0, 0, c.width, c.height);
      window.__chromaglassMirror?.(c);
    };
  </script>`;
const text = {
  '/cast.js': castJs, '/old.js': oldJs, '/metal.js': metalJs,
  '/cast.html': html('/cast.js'), '/old.html': html('/old.js'), '/metal.html': html('/metal.js'), '/send.html': html(null),
  '/show.html': html(null, canvas), '/desk.js': deskJs, '/desk': html('/desk.js', canvas),
};
const server = createServer((req, res) => {
  // As on the site, the projector's window is the show's own address with ?cast=true.
  const p = req.url.includes('cast=true') ? '/cast.html' : req.url.split('?')[0];
  if (text[p]) { res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(text[p]); return; }
  if (p === '/live/standby.mp4' && clip) { res.writeHead(200, { 'content-type': 'video/webm', 'content-length': clip.length }); res.end(clip); return; }
  res.writeHead(404); res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
// The show's page has had its presses by the time a show is on; these pages have had none.
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const desk = await ctx.newPage();
  await desk.goto(`${origin}/send.html`);
  const made = Buffer.from(await desk.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
    const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8' });
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.start();
    // Redrawn on a clock: a canvas nothing draws on hands the recorder no frames.
    const paint = setInterval(() => { g.fillStyle = '#e0e'; g.fillRect(0, 0, 320, 240); }, 30);
    await new Promise((r) => setTimeout(r, 1500));
    clearInterval(paint);
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  }));

  const send = (message) => desk.evaluate(({ ch, message }) => { const bc = new BroadcastChannel(ch); bc.postMessage(message); bc.close(); }, { ch: CAST_CHANNEL, message });
  /** The glass: how much of the photograph is the clip, black and the show, and the clip's box. Read in the sender's page, which can decode a PNG. */
  const glass = async (page) => desk.evaluate(async (b64) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const { width: w, height: h } = bmp;
    const g2 = new OffscreenCanvas(w, h).getContext('2d');
    g2.drawImage(bmp, 0, 0);
    const d = g2.getImageData(0, 0, w, h).data;
    let card = 0, black = 0, show = 0, x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 150 && b > 150 && g < 90) { card++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      else if (r < 40 && g < 40 && b < 40) black++;
      else if (g > 110 && r < 60 && b < 60) show++;
    }
    return { card: card / (w * h), black: black / (w * h), show: show / (w * h), box: [x0, y0, x1 + 1, y1 + 1] };
  }, (await page.screenshot()).toString('base64'));
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  const upAt = (page) => page.waitForFunction(() => document.querySelector('[data-testid=wall-standby]')?.dataset.up === 'yes', null, { timeout: 5000 }).then(() => true, () => false);
  const ready = async (page) => { await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 5000 }); await page.waitForTimeout(200); };
  // On 1280 by 720 a 4:3 picture is 960 wide, so 160 to 1120, and three quarters of the glass.
  const whole = (g) => Math.abs(g.card - 0.75) < 0.01 && Math.abs(g.black - 0.25) < 0.01 && Math.abs(g.box[0] - 160) <= 2 && Math.abs(g.box[2] - 1120) <= 2 && g.box[1] <= 1 && g.box[3] >= 719;
  const plate = (g) => g.show > 0.99;

  // A receiver says it is waiting until it hears from the show, and again four seconds after it last did.
  const heard = () => send({ type: 'state', state: { presetSeq: 0, isActive: true } });

  const run = async (page) => {
    await ready(page);
    await heard();
    await page.waitForTimeout(150);
    const quiet = await glass(page);
    await send({ type: 'standby', on: true });
    const said = await upAt(page);
    await page.waitForTimeout(300);
    const up = await glass(page);
    const clipState = await page.evaluate(async () => {
      const v = document.querySelector('[data-testid=wall-standby] video');
      if (!v) return null;
      const a = v.currentTime; await new Promise((r) => setTimeout(r, 250));
      return { muted: v.muted, loop: v.loop, moved: v.currentTime !== a };
    });
    const layer = await page.evaluate(() => document.querySelector('[data-testid=wall-standby]')?.className.split(/\s+/) ?? []);
    await send({ type: 'standby', on: false });
    await page.waitForTimeout(300);
    const down = await glass(page);
    // Up again: the second press finds the clip already there.
    await send({ type: 'standby', on: true });
    await upAt(page);
    await page.waitForTimeout(300);
    const again = await glass(page);
    await send({ type: 'standby', on: false });
    await page.waitForTimeout(300);
    const last = await glass(page);
    const bad = [];
    if (!plate(quiet)) bad.push(`the show was ${pct(quiet.show)} of the glass before any press`);
    if (!said || !whole(up)) bad.push(`pressed, the card is ${pct(up.card)} of the glass in ${up.box}, black ${pct(up.black)}, the show ${pct(up.show)}`);
    if (!['fixed', 'inset-0', 'w-full', 'h-full', 'z-40', 'bg-black'].every((c) => layer.includes(c))) bad.push(`the layer's classes are ${layer.join(' ') || 'missing'}`);
    if (!clipState?.muted) bad.push('its clip is not muted');
    if (!clipState?.loop || !clipState?.moved) bad.push('its clip does not run on');
    if (!plate(down)) bad.push(`let go, the show is ${pct(down.show)} of the glass`);
    if (!whole(again)) bad.push(`pressed again, the card is ${pct(again.card)} of the glass`);
    if (!plate(last)) bad.push(`let go again, the show is ${pct(last.show)} of the glass`);
    return { bad, line: `card ${pct(up.card)} of the glass in ${up.box}, black ${pct(up.black)}, show ${pct(up.show)}; let go, show ${pct(down.show)}` };
  };
  const mirrorOf = async (path) => {
    const show = await ctx.newPage();
    await show.goto(`${origin}/show.html`);
    const [w] = await Promise.all([ctx.waitForEvent('page'), show.evaluate((p) => { window.open(p, '_blank'); }, path)]);
    return Object.assign(w, { show });
  };
  const receiverOf = async (path) => { const p = await ctx.newPage(); await p.goto(`${origin}${path}`); return p; };

  // A clip that cannot be had, first: once one has been served, the browser may keep it.
  {
    const page = await receiverOf('/cast.html');
    await ready(page);
    await heard();
    await send({ type: 'standby', on: true });
    await page.waitForTimeout(1500);
    const g = await glass(page);
    const asked = await page.locator('[data-testid=wall-standby] video').count();
    check('a clip that cannot play leaves the show on the wall, not black', asked === 1 && plate(g), `asked for the clip ${asked === 1}; the show is ${pct(g.show)} of the glass`);
    await send({ type: 'standby', on: false });
    await page.waitForTimeout(300);
    clip = made;
    await send({ type: 'standby', on: true });
    await upAt(page);
    await page.waitForTimeout(300);
    const next = await glass(page);
    check('the next press, with the clip there again, puts the card on the wall (54r-0c-2g)', whole(next), `the card is ${pct(next.card)} of the glass, the show ${pct(next.show)}`);
    await send({ type: 'standby', on: false });
    await page.close();
  }

  const walls = [['a receiver (a TV, a cast tab)', await receiverOf('/cast.html')], ['the projector\'s window', await mirrorOf('/cast.html')]];
  // One after the other: a message on the channel reaches every wall open, and a hidden tab's clip may be held.
  for (const [i, [name, page]] of walls.entries()) {
    await page.bringToFront();
    const r = await run(page);
    const stage = await page.locator('#stage-canvas').count();
    if (stage !== i) r.bad.push(`expected ${i ? 'the mirror' : 'the receiver'}, saw ${stage} stage canvases`);
    check(`${name}: the show, then on a press the whole card on black and silent, then the show again`, r.bad.length === 0, r.bad.join('; ') || r.line);
  }

  // The show goes while the card is up: its window closed under the mirror, its messages stopped to the receiver.
  {
    const [[, tv], [, wall]] = walls;
    const bad = [];
    for (const [name, page, go, says] of [
      ['the projector\'s window', wall, () => wall.show.close(), 'The show window was closed'],
      ['the receiver', tv, () => tv.waitForTimeout(4500), 'The show window has gone quiet'],
    ]) {
      await page.bringToFront();
      await send({ type: 'standby', on: true });
      await upAt(page);
      await go();
      const told = await page.getByText(says).waitFor({ state: 'attached', timeout: 5000 }).then(() => true, () => false);
      await page.waitForTimeout(300);
      const g = await glass(page);
      if (!told) bad.push(`${name} never said "${says}"`);
      if (!whole(g)) bad.push(`${name}: the card is ${pct(g.card)} of the glass, black ${pct(g.black)}`);
    }
    check('the show gone behind the card, the room still sees the whole card and no notice over it', bad.length === 0, bad.join('; ') || 'the mirror with its show window closed, the receiver with its link quiet');
  }
  for (const [, page] of walls) await page.close();

  // The show's own press, through the show's own hooks, to a window the show opened. A context to itself: a message
  // on the channel reaches every page of one.
  {
    const own = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const show = await own.newPage();
    await show.goto(`${origin}/desk`);
    await show.waitForFunction(() => !!window.desk);
    const press = (on) => show.evaluate((on) => window.desk.setStandby(on), on);
    const wallUp = async () => {
      const [w] = await Promise.all([own.waitForEvent('page'), show.evaluate(() => { void window.desk.cast.startCast('window'); })]);
      await w.setViewportSize({ width: 1280, height: 720 });
      await ready(w);
      return w;
    };
    const see = async (page, on) => { await page.bringToFront(); if (on) await upAt(page); await page.waitForTimeout(400); return glass(page); };
    const seen = [];
    const want = (name, g, ok) => { if (!ok) seen.push(`${name}: card ${pct(g.card)}, show ${pct(g.show)}`); };
    let wall = await wallUp();
    let g = await see(wall, false); want('opened, no press', g, plate(g));
    if (await wall.locator('#stage-canvas').count() !== 1) seen.push('the window it opened is not the mirror');
    await press(true); g = await see(wall, true); want('pressed', g, whole(g));
    await press(false); g = await see(wall, false); want('let go', g, plate(g));
    check('Stand by pressed in the show puts the card on the window it opened, and takes it off', seen.length === 0, seen.join('; ') || 'the plate, the card, the plate');

    seen.length = 0;
    await show.evaluate(() => window.desk.cast.stopCast());
    await show.waitForFunction(() => !window.desk.cast.isCasting);
    await press(true);
    wall = await wallUp();
    g = await see(wall, true); want('the projector\'s window opened with the card up', g, whole(g));
    const tab = await own.newPage();
    await tab.goto(`${origin}/cast.html`);
    await ready(tab);
    g = await see(tab, true); want('a cast tab that joined with the card up', g, whole(g));
    await press(false);
    g = await see(tab, false); want('the cast tab, let go', g, plate(g));
    await press(true);
    g = await see(wall, true); want('the window, pressed again', g, whole(g));
    // The show reloaded has no card up; the window that outlived it is told so when it is taken back.
    await show.reload();
    await show.waitForFunction(() => window.desk?.cast.isCasting, null, { timeout: 8000 }).catch(() => seen.push('the reloaded show never took its window back'));
    g = await see(wall, false); want('the window, its show reloaded', g, plate(g));
    check('a wall that joins with the card up shows it, and one whose show reloaded lets it go', seen.length === 0, seen.join('; ') || 'the window and a cast tab; the window after a reload');

    // A network display hears the relay and not the channel: what is handed to the relay, in order.
    const relay = await show.evaluate(async () => {
      const { desk } = window;
      const rest = () => new Promise((r) => setTimeout(r, 150));
      const cards = () => desk.relayed.splice(0).filter((m) => m.type === 'cast' && m.message.type === 'standby').map((m) => (m.message.on ? 'up' : 'down'));
      const out = {};
      await desk.setStandby(true); await rest(); out.none = cards();
      desk.setMirrors(1); await rest(); out.joined = cards();
      await desk.setStandby(false); await rest(); await desk.setStandby(true); await rest(); out.pressed = cards();
      return out;
    });
    check('a network display is sent the card as it joins and on each press, and nothing is sent with none there', relay.none.length === 0 && relay.joined.join() === 'up' && relay.pressed.join() === 'down,up', JSON.stringify(relay));
    await own.close();
  }

  for (const [name, page] of [['receiver', await receiverOf('/old.html')], ['mirror', await mirrorOf('/old.html')]]) {
    await page.bringToFront();
    const r = await run(page);
    check(`control: the ${name} without its layer (before this) reads red on the same probe`, layers === 2 && r.bad[0]?.startsWith('pressed, the card is 0.0%'), layers !== 2 ? `expected two <StandbyLayer /> in ${castFile}, found ${layers}` : r.bad[0]);
  }

  // ── the Metal wall's door ──
  const metal = async (o) => {
    const page = await ctx.newPage();
    await page.addInitScript((o) => {
      const calls = []; let told = () => {};
      const st = { available: true, chosen: true, open: false };
      const bridge = {
        state: async () => ({ ...st }),
        open: async () => { calls.push('open'); Object.assign(st, { open: true, width: 1920, height: 1080 }); return { ...st }; },
        close: async () => { calls.push('close'); st.open = false; told({ ...st }); return { ...st }; },
        choose: async () => ({ ...st }), stats: async () => ({}),
        onChange: (fn) => { told = fn; return () => {}; },
      };
      if (!o.old) bridge.standby = async (on) => { calls.push(`card ${on ? 'up' : 'down'}`); st.standby = { on, showing: on }; return { ...st }; };
      window.__CHROMAGLASS_NATIVE__ = { metalProjector: bridge };
      window.calls = calls;
    }, o);
    await page.goto(`${origin}/metal.html`);
    await page.waitForFunction(() => !!window.lib);
    const out = await page.evaluate(async () => {
      const { lib, calls } = window;
      const rest = () => new Promise((r) => setTimeout(r, 60));
      lib.subscribeMetalProjector(() => {});
      const stood = [];
      const press = async (on) => { stood.push(await lib.setStandby(on)); await rest(); };
      await rest();
      await press(true); await press(false);
      const shut = calls.splice(0);
      const w = await lib.openMetalProjector(() => {}); await rest();
      await press(true); await press(false);
      const pressed = calls.splice(0);
      w?.wall.close(); await rest();
      await press(true);
      const w2 = await lib.openMetalProjector(() => {}); await rest();
      const opened = calls.splice(0);
      return { shut, pressed, opened, wall: !!w && !!w2, state: lib.metalProjectorState().standby, stood };
    });
    await page.close();
    return out;
  };
  const now = await metal({ old: false });
  const stood = now.stood.join() === 'true,false,true,false,true';
  check('the Mac app\'s own wall is asked for the card on each press, and as it opens with the card already up, never with no wall open',
    stood && now.shut.length === 0 && now.pressed.join() === 'open,card up,card down' && now.opened.join() === 'close,open,card up' && now.state?.on === true,
    `presses took ${now.stood.join('/')}; no wall: ${now.shut.join(', ') || 'nothing'}; open: ${now.pressed.join(', ')}; opened on the card: ${now.opened.join(', ')}`);
  const old = await metal({ old: true });
  check('an app from before the card still opens its wall, and is asked for nothing it does not know', old.wall && old.pressed.join() === 'open' && old.opened.join() === 'close,open', `${old.pressed.join(', ')}; ${old.opened.join(', ')}`);
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
