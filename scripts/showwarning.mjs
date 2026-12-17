#!/usr/bin/env node
/**
 * The Flash Limit off by default, and the photosensitivity warning at the
 * start of a show in its place (PLAN 14r-7).
 *
 *   npm run showwarning
 *
 * What was decided: the flash guard shipped on by default on 2026-11-29 and
 * the owner turned it off by default that morning, with a warning at the
 * start of shows instead. Two things can go wrong with that and this holds
 * both:
 *
 *   default     the Flash Limit is off in a fresh config and in one read
 *               from a URL, a cast message or a patch that does not say;
 *   migrate     a config stored before the change (no version, or version 1)
 *               reads with the guard off whatever it says, because every one
 *               of them says `true`: it was the default when it was saved.
 *               A version-2 config keeps the switch where it was put, either
 *               way, and saving writes version 2. A show kit's config goes
 *               through the same two doors. Without this line the new
 *               default reaches only machines that never set up a wall.
 *   setting     `showWarning` is on by default and is the show's, not a
 *               look's (in RIG_KEYS, so a Go never switches it);
 *   cue         the card goes up once as the stream goes on air or a take
 *               starts, never with the switch off, never on a reconnect;
 *   timing      it is up and fully shown for its hold, gone after;
 *   drawn       in Chromium, on 1280×720 and a 1080×1920 portrait, over a
 *               bright cream plate and over pure white: the card is centred
 *               in the top third, inside the width, the plate outside its
 *               band untouched, the letters really drawn, and white on the
 *               band at 4.5 : 1 or better (WCAG's body-text contrast) even
 *               over white; nothing at all at alpha 0;
 *   projector   the projector window itself (`CastDisplay`, PLAN 14r-8),
 *               bundled from its source with the plate stood in, in both
 *               its modes (a network or Chromecast receiver, and the HDMI
 *               mirror the show window opens): no card before the show's
 *               message, the card in the top third once it comes on the
 *               cast channel, gone on a clear, and a card already over by
 *               the time a window joins never shown;
 *   control     the same window from a copy of its source without the
 *               warning layer, as it was before 14r-8, reads red on that
 *               same probe;
 *   warn        the phone's and the desk's Warn buttons, rendered with the
 *               Show warning switch off, each put the card up;
 *   wired       the app's hook on the Live Show's phase and the recorder,
 *               the screen's layer and the stream's stage both draw it, the
 *               cast feed sends it to the projector (and again to one that
 *               opens while it is up) and to the network displays, the
 *               remote phone's Warn reaches the show, and the desk and the
 *               phone each have the switch.
 *
 * About seven seconds; no GPU.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
// Comments out, so a sentence about a call is never taken for the call.
const src = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

const out = await bundle('src/lib/outputConfig.ts');
const warn = await bundle('src/lib/showWarning.ts');
const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
const { RIG_KEYS } = await bundle('src/lib/lookFade.ts');

// ── default ──
check('the Flash Limit is off in a fresh config and in one that does not say',
  out.DEFAULT_OUTPUT.flashGuard === false && out.normalizeOutput({}).flashGuard === false && out.normalizeOutput(null).flashGuard === false
    && out.normalizeOutput({ flashGuard: true }).flashGuard === true && out.normalizeOutput({ flashGuard: 'yes' }).flashGuard === false,
  `default ${out.DEFAULT_OUTPUT.flashGuard}, {} ${out.normalizeOutput({}).flashGuard}, {true} ${out.normalizeOutput({ flashGuard: true }).flashGuard}`);

// ── migrate ──
{
  const old = { ...out.DEFAULT_OUTPUT, flashGuard: true, gain: 1.4 };
  const cases = [
    ['a config saved before versions, guard on', out.outputFromStore(old).flashGuard, false],
    ['and its other settings kept', out.outputFromStore(old).gain, 1.4],
    ['version 1, guard on', out.outputFromStore({ ...old, v: 1 }).flashGuard, false],
    ['version 2, guard on (chosen since)', out.outputFromStore({ ...old, v: 2 }).flashGuard, true],
    ['version 2, guard off', out.outputFromStore({ ...old, flashGuard: false, v: 2 }).flashGuard, false],
    ['saving stamps version 2', out.outputForStore(old).v, out.OUTPUT_STORE_VERSION],
    ['and a saved yes reads back as yes', out.outputFromStore(JSON.parse(JSON.stringify(out.outputForStore(old)))).flashGuard, true],
    ['saving never keeps the wall test', 'test' in out.outputForStore({ ...old, test: { pattern: true, identifyUntil: 0 } }), false],
    ['nothing stored at all', out.outputFromStore(null).flashGuard, false],
  ];
  const bad = cases.filter(([, got, want]) => got !== want).map(([n, got, want]) => `${n}: ${got}, want ${want}`);
  check('a stored config from before 2026-11-29 reads with the guard off once; one saved since keeps its switch', bad.length === 0 && out.OUTPUT_STORE_VERSION === 2,
    bad.join('; ') || `${cases.length} cases`);
  // The first show kit (#1114) asked outputConfig for its value and saved it
  // back through saveOutput, so this line read the kit's source for those two
  // calls. The kit of 54n-2 (#1175) copies the store's own string byte for byte
  // and leaves every upgrade to the store's own loader after the reload: no
  // outputForStore or outputFromStore appears in it any more, by design, and
  // the two regexes went red without anything wrong. So the kit's half is now
  // run rather than read: a config saved here goes out in the file with its
  // version and reads back with its switch, and a first kit's unversioned
  // config (written before 2026-11-29, guard `true` because that was the
  // default) reads back with the guard off, the same as any stored config.
  const load = src('src/lib/outputConfig.ts');
  const wired = [];
  if (!/return raw \? outputFromStore\(JSON\.parse\(raw\)\)/.test(load)) wired.push('loadOutput does not read through outputFromStore');
  if (!/localStorage\.setItem\(OUTPUT_KEY, JSON\.stringify\(outputForStore\(o\)\)\)/.test(load)) wired.push('saveOutput does not write through outputForStore');
  const kit = await bundle('src/lib/showKit.ts');
  const memStore = () => {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  };
  const was = globalThis.localStorage;
  try {
    const a = memStore();
    globalThis.localStorage = a;
    out.saveOutput(old);
    const file = JSON.stringify(kit.backupOf(a, null, new Date(0), 'check'));
    const sent = JSON.parse(kit.readBackup(file).keys['chromaglass-output'] ?? 'null');
    if (sent?.v !== out.OUTPUT_STORE_VERSION) wired.push(`a show kit is not exported with its version (v ${sent?.v})`);
    const b = memStore();
    kit.restoreInto(kit.readBackup(file), b);
    globalThis.localStorage = b;
    const back = out.loadOutput();
    if (back.flashGuard !== true || back.gain !== 1.4) wired.push(`a kit made since reads back guard ${back.flashGuard}, gain ${back.gain}`);
    const c = memStore();
    kit.restoreInto(kit.readBackup(JSON.stringify({ format: kit.SHOW_KIT_FORMAT, version: 1, outputConfig: old })), c);
    globalThis.localStorage = c;
    const first = out.loadOutput();
    if (first.flashGuard !== false || first.gain !== 1.4) wired.push(`a first kit's old config reads back guard ${first.flashGuard}, gain ${first.gain}`);
  } finally {
    globalThis.localStorage = was;
  }
  check('storage and show kits both go through the migration', wired.length === 0, wired.join('; ') || 'loadOutput, saveOutput, a kit made since and a first kit, round trip');
}

// ── setting ──
check('`showWarning` is on by default and is the show\'s, not a look\'s', DEFAULT_SETTINGS.showWarning === true && RIG_KEYS.has('showWarning'),
  `default ${JSON.stringify(DEFAULT_SETTINGS.showWarning)}, in RIG_KEYS ${RIG_KEYS.has('showWarning')}`);

// ── cue ──
{
  const cue = warn.showWarningCue, off = { live: false, recording: false };
  const cases = [
    ['switch off, going live', cue(off, { live: true, recording: false }, false), false],
    ['going live', cue(off, { live: true, recording: false }, true), true],
    ['staying live (a reconnect)', cue({ live: true, recording: false }, { live: true, recording: false }, true), false],
    ['a take starting', cue(off, { live: false, recording: true }, true), true],
    ['a take starting while live', cue({ live: true, recording: false }, { live: true, recording: true }, true), true],
    ['the stream stopping', cue({ live: true, recording: false }, off, true), false],
  ];
  const bad = cases.filter(([, got, want]) => got !== want).map(([n, got]) => `${n}: ${got}`);
  check('the card goes up once as the stream goes live or a take starts, never with the switch off', bad.length === 0, bad.join('; ') || `${cases.length} cases`);
}

// ── timing ──
{
  const a = warn.showWarningAlpha, MS = warn.SHOW_WARNING_MS;
  const holdStart = warn.SHOW_WARNING_IN_MS, holdEnd = warn.SHOW_WARNING_IN_MS + warn.SHOW_WARNING_HOLD_MS;
  const ok = a(-1) === 0 && a(0) === 0 && a(holdStart) === 1 && a(holdEnd) === 1 && a(holdEnd + 1) < 1 && a(MS) === 0 && a(NaN) === 0
    && warn.SHOW_WARNING_HOLD_MS >= 8000;
  warn.showShowWarning(1000);
  const up = warn.showWarningNow(1000 + 5000);
  const gone = warn.showWarningNow(1000 + MS + 1);
  const after = warn.showWarningNow(1000 + 5000);
  check('it is fully up through a hold of eight seconds or more, and gone after', ok && up?.alpha === 1 && up.lines.length === 3 && gone === null && after === null,
    `hold ${warn.SHOW_WARNING_HOLD_MS} ms, at 5 s ${up?.alpha}, after ${gone}, then ${after}`);
}

// ── drawn ──
{
  const lib = await build({ entryPoints: ['src/lib/showWarning.ts'], bundle: true, format: 'iife', globalName: 'warnLib', platform: 'browser', write: false, logLevel: 'silent' });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
    await page.addScriptTag({ content: lib.outputFiles[0].text });
    const read = (w, h, fill, alpha) => page.evaluate(({ w, h, fill, alpha }) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = fill; g.fillRect(0, 0, w, h);
      const base = g.getImageData(0, 0, 1, 1).data;
      const lib = window.warnLib;
      lib.drawShowWarning(g, w, h, lib.SHOW_WARNING_LINES, alpha);
      const px = g.getImageData(0, 0, w, h).data;
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const lum = (i) => 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (px[i] !== base[0] || px[i + 1] !== base[1] || px[i + 2] !== base[2]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return { drawn: false };
      // Inside the card: the band is what most of it is; the letters are its brightest.
      const ls = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ls.push(lum((y * w + x) * 4));
      ls.sort((a, b) => a - b);
      const band = ls[Math.floor(ls.length * 0.5)];
      const top = ls[Math.floor(ls.length * 0.999)];
      const letters = ls.filter((v) => v > (band + top) / 2).length / ls.length;
      // The band is one rectangle: every pixel of the plate outside it is the plate's.
      return { drawn: true, box: [x0, y0, x1, y1], band, top, letters };
    }, { w, h, fill, alpha });
    const rows = [];
    let bad = [];
    for (const [w, h] of [[1280, 720], [1080, 1920]]) {
      for (const fill of ['#f4ead2', '#ffffff']) {
        const r = await read(w, h, fill, 1);
        if (!r.drawn) { bad.push(`${w}×${h} ${fill}: nothing drawn`); continue; }
        const [x0, y0, x1, y1] = r.box;
        const cx = (x0 + x1 + 1) / 2;
        const contrast = (r.top + 0.05) / (r.band + 0.05);
        rows.push(`${w}×${h} ${fill}: box ${x0},${y0}–${x1},${y1}, contrast ${contrast.toFixed(2)}, letters ${(r.letters * 100).toFixed(1)}%`);
        if (Math.abs(cx - w / 2) > 2) bad.push(`${w}×${h}: not centred (${cx} of ${w})`);
        if (y1 > h / 3) bad.push(`${w}×${h}: reaches below the top third (${y1} of ${h})`);
        if (x0 < w * 0.05 || x1 > w * 0.95) bad.push(`${w}×${h}: wider than the frame's title-safe width (${x0}–${x1})`);
        if (contrast < 4.5) bad.push(`${w}×${h} ${fill}: contrast ${contrast.toFixed(2)} under 4.5`);
        if (!(r.letters > 0.03)) bad.push(`${w}×${h} ${fill}: hardly any letters (${(r.letters * 100).toFixed(1)}%)`);
      }
    }
    const none = await read(1280, 720, '#f4ead2', 0);
    if (none.drawn) bad.push('drawn at alpha 0');
    rows.forEach((r) => console.log(`      ${r}`));
    check('the card is centred in the top third, inside the frame, readable at 4.5 : 1 over cream and white, absent at alpha 0', bad.length === 0, bad.join('; ') || `${rows.length} pictures`);
  } finally {
    await browser.close();
  }
}

// ── projector and Warn, in the real components ──
//
// 14r-8 put the card on the projector window (`CastDisplay`, its own
// document with its own copy of lib/showWarning.ts) and added a Warn button
// on the desk and the phone that puts it up whatever the switch says. The
// lines above hold the card's library; these hold the components that use it,
// rendered for real in Chromium from their own source, because the failure
// that matters is in the wiring: a projector that never subscribes, never
// draws, or never hears the message shows the audience a bare plate while the
// desk shows the warning, and nothing on the laptop says so.
//
// The cast window is bundled from `src/components/CastDisplay.tsx` with one
// stand-in: `LiquidVisualizer` renders nothing, because the plate needs WebGPU
// and the card is a sibling layer over it, not part of it. Everything else
// (the receiver, the mirror, `applyShowWarning`, `ShowWarningLayer`) is the
// shipped code. Tailwind is not built here, so the page gives the layer the
// properties its classes give it (fixed, full window); without them it runs
// at the canvas's own 300×150 in the page's flow. Because that CSS is the
// page's and not the source's, the probe also reads the layer's own classes:
// `fixed inset-0 w-full h-full z-40` is what puts it over the stage in the
// shipped window, and a layer that lost them would sit under the stage canvas
// while this page still drew it full window.
//
// The message goes in the way the show sends it, on the BroadcastChannel,
// from a second page of the same origin. Both of the window's modes are
// tried: the network or Chromecast receiver (no opener) and the HDMI mirror
// (opened by a page holding `#liquid-canvas`, as the show window does).
//
// Control: the same window bundled from a copy of the source with
// `<ShowWarningLayer />` taken out, which is the window as it was before
// 14r-8, must read red on the same probe. If it read green the probe would
// be seeing something other than the card.
{
  const { createServer } = await import('node:http');
  const { CAST_CHANNEL } = await bundle('src/lib/castProtocol.ts');
  const stub = { name: 'plate-stand-in', setup(b) {
    b.onResolve({ filter: /\/LiquidVisualizer$/ }, (a) => ({ path: a.path, namespace: 'plate-stand-in' }));
    b.onLoad({ filter: /.*/, namespace: 'plate-stand-in' }, () => ({ contents: "import { forwardRef } from 'react'; export const LiquidVisualizer = forwardRef(() => null);", resolveDir: process.cwd(), loader: 'js' }));
  } };
  const castFile = 'src/components/CastDisplay.tsx';
  const castSrc = readFileSync(castFile, 'utf8');
  const layers = castSrc.split('<ShowWarningLayer />').length - 1;
  // The window as it was before 14r-8: no layer in either mode.
  const oldPath = { name: 'old-path', setup(b) {
    b.onLoad({ filter: /CastDisplay\.tsx$/ }, () => ({ contents: castSrc.split('<ShowWarningLayer />').join(''), loader: 'tsx', resolveDir: 'src/components' }));
  } };
  const web = async (contents, plugins) => (await build({
    stdin: { contents, resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx' },
    bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent', jsx: 'automatic', plugins,
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty' },
  })).outputFiles[0].text;
  const castEntry = "import { createElement } from 'react'; import { createRoot } from 'react-dom/client'; import CastDisplay from './src/components/CastDisplay'; createRoot(document.getElementById('root')).render(createElement(CastDisplay));";
  // Both Warn buttons with the switch off, and the library from the same
  // bundle, so `showWarningNow` reads the module state the buttons write.
  const warnEntry = `import { createElement as h } from 'react'; import { createRoot } from 'react-dom/client';
    import { PhoneInkTitle } from './src/components/phone/PhoneInkTitle'; import { MarkSection } from './src/components/settings/StageSections';
    import * as lib from './src/lib/showWarning'; window.warnLib = lib;
    const settings = { showWarning: false };
    const c = { settings, onUpdate() {}, markLoaded: false, onMarkFile() {}, onMarkClear() {}, focusSection: null, markInputRef: { current: null }, keep: () => true, shown: () => true, CARD: '', GRID: '', TITLE: '' };
    createRoot(document.getElementById('root')).render(h('div', null, h(PhoneInkTitle, { settings, onSetting() {} }), h(MarkSection, { c })));`;
  const files = {
    '/cast.js': await web(castEntry, [stub]),
    '/old.js': await web(castEntry, [stub, oldPath]),
    '/warn.js': await web(warnEntry, []),
  };
  const html = (js, body = '') => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}[data-testid=wall-show-warning]{position:fixed;inset:0;width:100%;height:100%}</style><body>${body}<div id="root"></div><script type="module" src="${js}"></script></body>`;
  const pages = {
    '/cast.html': html('/cast.js'), '/old.html': html('/old.js'), '/warn.html': html('/warn.js'),
    '/send.html': '<!doctype html><meta charset="utf-8"><body></body>',
    '/show.html': '<!doctype html><meta charset="utf-8"><body><canvas id="liquid-canvas" width="320" height="180"></canvas></body>',
  };
  const server = createServer((req, res) => {
    const p = req.url.split('?')[0];
    if (files[p]) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(files[p]); return; }
    if (pages[p]) { res.writeHead(200, { 'content-type': 'text/html' }); res.end(pages[p]); return; }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const sender = await ctx.newPage();
    await sender.goto(`${origin}/send.html`);
    const send = (elapsedMs) => sender.evaluate(({ ch, elapsedMs }) => {
      const bc = new BroadcastChannel(ch); bc.postMessage({ type: 'show-warning', elapsedMs }); bc.close();
    }, { ch: CAST_CHANNEL, elapsedMs });
    // What the layer shows: whether it is there and visible, and where its
    // pixels are (the card is drawn on a cleared, transparent canvas, so any
    // pixel with alpha is the card's).
    const probe = (page) => page.evaluate(() => {
      const c = document.querySelector('[data-testid=wall-show-warning]');
      if (!c) return { layer: false, visible: false, n: 0 };
      const { width: w, height: h } = c;
      const px = c.getContext('2d').getImageData(0, 0, w, h).data;
      let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (px[(y * w + x) * 4 + 3] > 0) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      const cls = c.className.split(/\s+/);
      const over = ['fixed', 'inset-0', 'w-full', 'h-full', 'z-40'].every((t) => cls.includes(t));
      return { layer: true, over, visible: c.style.visibility === 'visible', w, h, n, box: [x0, y0, x1, y1] };
    });
    const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50)))));
    const up = (page) => page.waitForFunction(() => document.querySelector('[data-testid=wall-show-warning]')?.style.visibility === 'visible', null, { timeout: 3000 }).then(() => true, () => false);
    const shows = (r) => r.visible && r.n > 0;
    const placed = (r) => Math.abs((r.box[0] + r.box[2] + 1) / 2 - r.w / 2) <= 2 && r.box[3] <= r.h / 3;
    // One run of the window: quiet before, card up on the message (centred in
    // the top third), down on a clear, and a card already over by the time a
    // window joins (its elapsed time past the end) never shown.
    const run = async (page) => {
      await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 5000 });
      await settle(page);
      const before = await probe(page);
      await send(1000);
      await up(page); await settle(page);
      const during = await probe(page);
      await send(null);
      await settle(page);
      const cleared = await probe(page);
      await send(warn.SHOW_WARNING_MS + 500);
      await settle(page);
      const late = await probe(page);
      return { before, during, cleared, late };
    };
    const verdict = (name, r) => {
      const bad = [];
      if (!r.before.layer) bad.push('no warning layer');
      else if (!r.before.over) bad.push('the layer lost the classes that put it over the stage (fixed inset-0 w-full h-full z-40)');
      if (shows(r.before)) bad.push('card up before any message');
      if (!shows(r.during)) bad.push('no card after the message');
      else if (!placed(r.during)) bad.push(`card not centred in the top third (${r.during.box} of ${r.during.w}×${r.during.h})`);
      if (shows(r.cleared)) bad.push('card still up after the clear');
      if (shows(r.late)) bad.push('a card already over was shown');
      return { ok: bad.length === 0, line: bad.length ? `${name}: ${bad.join(', ')}` : `${name}: ${r.during.n} card pixels, box ${r.during.box} of ${r.during.w}×${r.during.h}` };
    };

    // The receiver: a network display or Chromecast tab, no opener.
    const receiver = await ctx.newPage();
    await receiver.goto(`${origin}/cast.html`);
    const rx = verdict('receiver', await run(receiver));
    // The mirror: opened by the show window, which holds #liquid-canvas.
    const show = await ctx.newPage();
    await show.goto(`${origin}/show.html`);
    const [mirror] = await Promise.all([ctx.waitForEvent('page'), show.evaluate(() => { window.open('/cast.html', 'cast'); })]);
    const mx = verdict('mirror', await run(mirror));
    // Which mode each page really ran: only the mirror draws `#stage-canvas`.
    const modes = [await receiver.locator('#stage-canvas').count(), await mirror.locator('#stage-canvas').count()];
    const modeBad = modes[0] !== 0 || modes[1] !== 1;
    check('the projector window draws the card on the show\'s message, in both its modes, and takes it down', rx.ok && mx.ok && !modeBad,
      [rx.line, mx.line, modeBad ? `expected the receiver and then the mirror, saw stage canvases ${modes.join('/')}` : ''].filter(Boolean).join('; '));

    // The control: the window as it was before 14r-8.
    const old = await ctx.newPage();
    await old.goto(`${origin}/old.html`);
    const ox = verdict('old', await run(old));
    check('control: the window without its warning layer (before 14r-8) reads red on the same probe', layers === 2 && !ox.ok,
      layers !== 2 ? `expected two <ShowWarningLayer /> in ${castFile}, found ${layers}` : ox.line);

    // Warn with the switch off, on the phone and on the desk.
    const desk = await ctx.newPage();
    await desk.goto(`${origin}/warn.html`);
    await desk.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 5000 });
    const now = () => desk.evaluate(() => { const r = window.warnLib.showWarningNow(); return r && { alpha: r.alpha, lines: r.lines.length }; });
    const bad = [];
    const switchOff = await desk.evaluate(() => [document.querySelector('[data-testid=phone-ink-title-warning]')?.getAttribute('aria-checked'), document.querySelector('[data-testid=show-warning-switch]')?.getAttribute('aria-checked') ?? document.querySelector('[data-testid=show-warning-switch] [aria-checked]')?.getAttribute('aria-checked')]);
    if (switchOff[0] !== 'false') bad.push(`the phone's switch reads ${switchOff[0]}, not off`);
    const rows = [];
    for (const [who, id] of [['phone', 'phone-ink-title-warn'], ['desk', 'show-warning-now']]) {
      await desk.evaluate(() => window.warnLib.clearShowWarning());
      const was = await now();
      const button = desk.locator(`[data-testid=${id}]`);
      if (await button.count() !== 1) { bad.push(`no ${who} Warn button`); continue; }
      await button.click();
      await desk.waitForTimeout(400);
      const is = await now();
      rows.push(`${who}: ${was ? 'up' : 'down'} → ${is ? `alpha ${is.alpha.toFixed(2)}, ${is.lines} lines` : 'down'}`);
      if (was) bad.push(`${who}: card up before the press`);
      if (!(is?.alpha > 0 && is.lines === warn.SHOW_WARNING_LINES.length)) bad.push(`${who}: Warn did not put the card up with the switch off`);
    }
    // Nothing else in this page can put the card up: no cue is rendered, and
    // the card is cleared before each press, so what is up after it is Warn's.
    check('Warn puts the card up with the switch off, on the phone and the desk', bad.length === 0,
      bad.join('; ') || `${rows.join('; ')}; switch ${switchOff.join('/')}`);
  } finally {
    await browser.close();
    server.close();
  }
}

// ── wired ──
{
  const bad = [];
  if (!/useShowWarning\(\{ live: liveShow\.phase === 'live', recording: recorder\.recording \}, settings\.showWarning !== false\)/.test(src('src/app/useRemote.ts'))) bad.push('useRemote does not feed useShowWarning the Live Show\'s phase, the recorder and the switch');
  if (!/if \(cue\) showShowWarning\(\)/.test(src('src/app/useShowWarning.ts'))) bad.push('useShowWarning does not put the card up on its cue');
  if (!/if \(warn\) drawShowWarning\(ctx, w, h, warn\.lines, warn\.alpha\)/.test(src('src/components/songCaptionLayer.ts'))) bad.push('the screen\'s layer does not draw the card');
  if (!/onShowWarning\(kick\)/.test(src('src/components/songCaptionLayer.ts'))) bad.push('the screen\'s layer is not woken by the card');
  const live = src('src/lib/liveStream.ts');
  if (!/if \(warn\) drawShowWarning\(ctx, width, height, warn\.lines, warn\.alpha\)/.test(live)) bad.push('the stream\'s stage does not draw the card');
  if (!/!songCaptionNow\(\) && !showWarningNow\(\)\) return canvas/.test(live)) bad.push('the stream hands over the bare canvas while the card is up');
  if (!/onUpdate\(\{ showWarning: v \}\)/.test(src('src/components/settings/StageSections.tsx'))) bad.push('no desk switch binds showWarning');
  if (!/onSetting\(\{ showWarning: !warn \}\)/.test(src('src/components/phone/PhoneInkTitle.tsx'))) bad.push('no phone switch binds showWarning');
  // The projector line above posts the message by hand; these are the two
  // places the show posts it: every time the card goes up (Warn or the cue),
  // and again to a projector window that opens or reloads while it is up.
  const feed = src('src/app/useCastFeed.ts');
  // The whole body, written out: a looser pattern let a bare `return;` in the
  // guard, or a missing relay send (network displays), through.
  if (!/onShowWarning\(\(\) => \{\s*if \(!castingRef\.current && mirrorCountRef\.current === 0\) return;\s*const message: CastMessage = \{ type: 'show-warning', elapsedMs: showWarningElapsed\(\) \};\s*if \(castingRef\.current\) castSendRef\.current\(message\);\s*if \(mirrorCountRef\.current > 0\) relaySendRef\.current\?\.\(\{ type: 'cast', message \}\);\s*\}\)/.test(feed)) bad.push('the cast feed does not send the card to the projector and the network displays when it goes up');
  // The phone's Warn line above renders the button with its own default; the
  // remote phone routes the press over the link, and the show puts it up.
  if (!/onWarn=\{\(\) => action\('show-warning'\)\}/.test(src('src/components/RemoteControl.tsx'))) bad.push('the remote phone\'s Warn does not send show-warning');
  if (!/case 'show-warning':\s*showShowWarning\(\); break;/.test(src('src/app/useRemote.ts'))) bad.push('the show does not put the card up on the remote\'s show-warning');
  if (!/elapsedMs = showWarningElapsed\(\);\s*if \(elapsedMs !== null\) bc\.postMessage\(\{ type: 'show-warning', elapsedMs \}/.test(src('src/hooks/useCastSession.ts'))) bad.push('a projector window that opens while the card is up is not told');
  check('the app puts the card up at a show\'s start, the screen and the stream draw it, the projector is sent it, the remote phone\'s Warn reaches it, the desk and the phone have the switch', bad.length === 0,
    bad.join('; ') || 'useRemote, useShowWarning, the layer, the stream, the cast feed, the cast session, the remote Warn, desk, phone');
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall ok');
