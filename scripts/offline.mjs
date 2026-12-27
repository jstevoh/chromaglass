#!/usr/bin/env node
/**
 * Does the web site keep playing when the venue's connection drops?
 *
 *   npm run offline                                   (builds dist/ first)
 *   PW_WEBGPU=1 node scripts/offline.mjs --owed=chunks,font,keep
 *
 * PLAN.md 14h ("the site works offline", scoped to the web: the Mac app serves
 * its own files). A show runs on venue Wi-Fi, and venue Wi-Fi drops. What the
 * page needs after the drop is whatever the service worker (public/sw.js)
 * stored before it, so this harness visits the built site once, takes the
 * network away, and asks what still works.
 *
 * ── What was measured on main (2026-12-17) ──
 *
 * The worker stores only what the page happened to fetch: it precaches
 * nothing at install, and caches `/assets/` cache-first as they are asked
 * for. After a visit and a reload, 13 entries were stored: the page, its
 * stylesheet, the entry script, App and ten small chunks. The other lazy
 * chunks of the build (every panel, sheet and desk that was not opened in
 * that visit) were not, so the first time one is opened with the network
 * gone, its import fails. A reload with the network off does bring the desk
 * back, because everything it needed on the way up is stored: that is the
 * control below, and it must stay green.
 *
 * The Geist face that src/index.css asks for (`@import url(fonts.googleapis
 * …)`) is never loaded at all, online or off: an `@import` after other rules
 * is dropped, and the built stylesheet carries no reference to it (`grep -c
 * googleapis dist/assets/index-*.css` reads 0). The page falls back to the
 * system face. Moving the `@import` to the top would load it online, but the
 * face would then live only in the browser's HTTP cache (the Google stylesheet
 * for a day, the file for a year), which a phone evicts as it likes and which
 * this harness empties before it goes offline. The fix is to serve the face
 * from our own `/assets/`, where the worker stores it.
 *
 * And `startOver` in src/main.tsx, which a failed chunk import calls, removes
 * the worker and deletes every cache before it reloads. Online that is the
 * right cure for a stale deploy (scripts/sw.mjs, the black screen). Offline it
 * throws away the only copy of the site the browser has: the reload that
 * follows has no worker and no network, and the browser shows its own
 * "No internet" page. Measured here by taking App's chunk out of the store,
 * as a cache evicted under storage pressure would, and reloading offline.
 *
 * ── The lines ──
 *
 *   0.  control: one visit puts the worker in control and the desk up (the
 *       App chunk fetched, the "needs WebGPU" gate not showing).
 *   0b. control: the network switch reaches the page and the worker: a URL
 *       the worker never answers (`/remote-info.json`) fails, and so does an
 *       `/assets/` file that was never built, which the worker forwards to the
 *       network (online the host would answer it with index.html). So every
 *       line after it is measuring the store, not a server still answering.
 *   0c. control: with the network off, a reload brings the desk back.
 *   0d. control: the same missing chunk with the server answering, as after a
 *       deploy replaced the chunk (the host sends index.html for it), still
 *       empties the store and registers the worker again: that is the cure
 *       for a stale deploy (scripts/sw.mjs) and line 3 must not cost it. A
 *       fix that simply deleted the wipe would turn 3 green and this red. It runs
 *       before line 3, so that line 3 knows whether its controls held.
 *   1.  chunks (owed): with the network off, every script and stylesheet in
 *       the build's `/assets/` is in the worker's store (`caches.match`) and
 *       loads, byte for byte the size of the file on disk. That is every lazy
 *       panel, not only the ones this visit opened. But for two, which must be
 *       absent: what runs somebody else's add-on (PLAN 61c-1). An add-on starts
 *       only from the laptop's own show server, which then has the files to
 *       hand, internet or none, and every phone would carry them for nothing.
 *   2.  font (owed): with the network off, the Geist face is drawn from our
 *       own file: the built stylesheet has an `@font-face` for Geist (or
 *       fontsource's "Geist Variable") whose source is a `.woff2` in
 *       `/assets/`; that file is a real WOFF2, is in the store and was loaded
 *       by the offline page; a face of that family reads "loaded"; and text
 *       set in it measures differently from the fallback.
 *   3.  keep (owed): with the server gone, a chunk missing from the store
 *       leaves the stored site in place. The server is stopped (connections
 *       refused) rather than the browser switched offline, because the switch
 *       also sets `navigator.onLine` false, and venue Wi-Fi with a dead uplink
 *       leaves it true: a fix that asks `onLine` would pass the switch and
 *       still wipe the site at the show. So the line also requires `onLine`
 *       to read true while it measures. After the failure the page is still
 *       the site (not the browser's error page), says something readable, the
 *       worker is still registered, a marker put in the store before is still
 *       there, and the store holds at least as many entries less one. Then
 *       the server comes back, and a reload brings the desk up.
 *   4.  with the network off (in line 1's session), `/?cast=true` and
 *       `/?remote=1` each open in a fresh tab and render their own screen
 *       (PLAN 14h): the route's root element is in the page, its own chunk
 *       was answered from the store, App's chunk did not run, and the browser
 *       is on our origin, not its offline page. Line 1 shows the routes'
 *       files are stored; this shows the routes start from them: a display
 *       at a venue and the phone remote reload through a dropped uplink too.
 *   4b. control: the same two routes, with their chunks taken out of the
 *       store and the browser's cache emptied, do not render. Line 4 can
 *       fail, and its probe is not reading the desk or a live network.
 *   5.  with the network off and the desk reloaded from the store, ⌘K →
 *       Guide opens the performer's gig card (both pages, each with its
 *       numbered items) and the symptom-to-fix table, and neither says
 *       `npm run` (PLAN 54i-12; scripts/offlineGuide.mjs says why).
 *   5b. the same on the phone, by More › Guide.
 *   5c. control: line 5's reading, on the same page, flags `npm run`
 *       written into page 2 and flags page 2 taken out.
 *
 * Owed lines (PLAN.md 50r): an id in `--owed=` prints `owed` while its line
 * fails, and turns the run red once it passes, so the PR that makes it pass
 * also takes the id out of `--owed` in `scripts/checks.json`. Without
 * `--owed=` every line is held to its bar. Owed lines fail outright if a
 * control fails, since a run whose controls fail measured nothing.
 *
 * Needs `PW_WEBGPU=1` (SwiftShader's WebGPU): without an adapter the app
 * stops at its "needs WebGPU" gate and never asks for the desk's chunks, and
 * line 0 says so. The page is read, never the plate, so it stays headless.
 */

import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { guideOffline } from './offlineGuide.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

const IDS = ['chunks', 'font', 'keep'];
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const owed = new Set((arg('owed') ?? '').split(',').filter(Boolean));

const PORT = port(4398);
const DIST = new URL('../dist', import.meta.url).pathname;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  const line = `${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`;
  console.log(line);
  if (!process.stdout.isTTY) process.stderr.write(line + '\n');
};
let controlsOk = true;
const control = (name, ok, detail) => { if (!ok) controlsOk = false; check(name, ok, detail); };
const checkOwed = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!controlsOk) return check(name, false, `${detail}; owed, but a control failed, so the run measured nothing`);
  console.log(` owed  ${name} — ${detail}`);
};

const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) {
  check('every id in --owed is a line of offline.mjs', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
  process.exit(1);
}
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('no dist/index.html: run `npm run build` first (or `npm run offline`)'); process.exit(2); }

{
  const held = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, '127.0.0.1');
  });
  if (held) { console.error(`port ${PORT} is in use`); process.exit(2); }
}

/*
  A stand-in for Firebase Hosting, as in scripts/sw.mjs: static files, and
  everything missing rewritten to index.html with 200, which is the property
  of the host the worker has to survive. Fonts get their own type so a
  self-hosted face is served as one, and every answer carries Firebase's
  `X-Content-Type-Options: nosniff` (firebase.json), so a worker that makes up
  responses without a type fails here as it would live.

  `replaced` is the set of paths the host no longer has (line 3b: a deploy
  took them away), answered with index.html like any missing file. The server
  can be stopped and started again (line 3): stopped, connections are refused,
  which is what a venue's dead uplink looks like to the browser while
  `navigator.onLine` still reads true.
*/
const replaced = new Set();
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = path.join(DIST, decodeURIComponent(url.pathname));
  if (url.pathname !== '/' && !replaced.has(url.pathname) && file.startsWith(DIST) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache, no-store, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    });
    return res.end(fs.readFileSync(file));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache, no-store, must-revalidate', 'X-Content-Type-Options': 'nosniff' });
  res.end(fs.readFileSync(path.join(DIST, 'index.html')));
});
const startServer = () => new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const stopServer = () => new Promise((r) => { server.close(() => r()); server.closeAllConnections(); });
await startServer();

/** Every script and stylesheet the build wrote, with its size on disk. */
const BUILT = fs.readdirSync(path.join(DIST, 'assets'))
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => ({ url: `/assets/${f}`, bytes: fs.statSync(path.join(DIST, 'assets', f)).size }));
/** The two the store leaves out on purpose, by name. Were there ever a third of these names, line 1 fails and it is looked at. */
const LEFT_OUT = BUILT.map((a) => a.url).filter((u) => /^\/assets\/(addonWorker|wall)-[\w-]+\.js$/.test(u));
const appChunk = BUILT.find((a) => /^\/assets\/App-.*\.js$/.test(a.url))?.url;
if (!appChunk) { console.error('no App chunk in dist/assets: run the build first'); process.exit(2); }

/*
  Line 2's evidence from the build itself: each `@font-face` in the built
  stylesheets whose family is Geist (or fontsource's "Geist Variable"), and
  the same-origin `.woff2` files it names that exist in dist/assets and begin
  with WOFF2's signature "wOF2". A face whose source is `local()`, a data: URI
  or another site has no such file and does not count.
*/
const GEIST = /^Geist( Variable)?$/i;
const geistFiles = [];
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((f) => f.endsWith('.css'))) {
  const css = fs.readFileSync(path.join(DIST, 'assets', f), 'utf8');
  for (const block of css.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
    const fam = block.match(/font-family:\s*["']?([^;"'}]+)["']?/)?.[1]?.trim();
    if (!fam || !GEIST.test(fam)) continue;
    for (const m of block.matchAll(/url\(\s*["']?([^)"']+\.woff2)["']?\s*\)/g)) {
      const u = new URL(m[1], `${ORIGIN}/assets/${f}`);
      if (u.origin !== ORIGIN || !u.pathname.startsWith('/assets/')) continue;
      const file = path.join(DIST, u.pathname);
      if (!fs.existsSync(file)) continue;
      const head = Buffer.alloc(4); const fd = fs.openSync(file, 'r'); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
      if (head.toString('latin1') === 'wOF2' && !geistFiles.includes(u.pathname)) geistFiles.push(u.pathname);
    }
  }
}

/** A marker put in every store before line 3's failure: still there means the store was kept. */
const MARKER = '/__offline-check-marker';
const putMarker = (page) => page.evaluate(async (m) => {
  const keys = await caches.keys();
  for (const key of keys) await (await caches.open(key)).put(m, new Response('kept'));
  return keys.length;
}, MARKER);

/** What the page shows: the desk, the WebGPU gate, or the browser's own error page. */
const pageState = (page) => page.evaluate(async () => {
  const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
  let stored = [], regs = 0;
  try {
    regs = (await navigator.serviceWorker.getRegistrations()).length;
    for (const key of await caches.keys()) stored.push(...(await (await caches.open(key)).keys()).map((r) => new URL(r.url).pathname));
  } catch { /* the browser's error page has no origin to ask */ }
  return {
    href: location.href,
    text,
    gate: /needs WebGPU/i.test(text),
    buttons: document.querySelectorAll('button').length,
    app: performance.getEntriesByType('resource').some((e) => /\/assets\/App-[^/]*\.js$/.test(e.name)),
    controlled: !!navigator.serviceWorker?.controller,
    regs,
    stored,
    online: navigator.onLine,
  };
}).catch((e) => ({ href: page.url(), text: '', error: String(e.message).slice(0, 80), stored: [], regs: 0 }));

/** The desk is up: App's chunk ran and the page is not the gate. */
const deskUp = (s) => s.app && !s.gate && s.buttons >= 10;

/*
  Line 4's routes (PLAN 14h). The worker answers every navigation with the
  stored index.html whatever its query, and main.tsx then imports the route's
  own chunk instead of App's: a display on the venue network opens
  `/?cast=true`, the phone remote `/?remote=1`. Line 1 shows their files are
  in the store; only opening them shows the routes start from it. A route is
  up when its own chunk was fetched (from the worker, the network being off),
  its root element is in the page, App's chunk was not (the desk is not what
  rendered), and the browser is on our origin, not its own offline page.
*/
const ROUTES = [
  { path: '/?cast=true', chunk: /^\/assets\/CastDisplay-[^/]*\.js$/, root: '[data-testid="cast-display"]' },
  // The remote opens on its Draw pad or its controls (which view it starts
  // in is its own choice, RemoteControl.tsx's `view`): either is the remote.
  { path: '/?remote=1', chunk: /^\/assets\/RemoteControl-[^/]*\.js$/, root: '[data-testid="remote-pad"], [data-testid="remote-main"]' },
];
// A failed import leaves a resource entry too (measured: 4b's routes read
// "fetched" with their chunk gone), so only an answered one counts.
const routeState = (page, r) => page.evaluate(({ root, chunk }) => ({
  href: location.href,
  root: !!document.querySelector(root),
  own: performance.getEntriesByType('resource').some((e) => new RegExp(chunk).test(new URL(e.name).pathname) && e.responseStatus === 200),
  app: performance.getEntriesByType('resource').some((e) => /\/assets\/App-[^/]*\.js$/.test(e.name)),
  text: (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60),
}), { root: r.root, chunk: r.chunk.source }).catch((e) => ({ href: page.url(), root: false, own: false, app: false, text: '', error: String(e.message).slice(0, 60) }));
/** A fresh tab on the route, given time for the lazy chunk and a recovery reload. */
async function openRoute(ctx, r) {
  const p = await ctx.newPage();
  await p.goto(`${ORIGIN}${r.path}`, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(6000);
  const s = await routeState(p, r);
  await p.close();
  return s;
}
const routeUp = (r, s) => s.href.startsWith(ORIGIN) && s.root && s.own && !s.app;
const routeSays = (r, s) => s.error ? `the probe failed (${s.error})` : !s.href.startsWith(ORIGIN) ? `the browser shows ${s.href}`
  : `root ${s.root ? 'drawn' : 'missing'}, its chunk ${s.own ? 'loaded' : 'not loaded'}${s.app ? ', App ran' : ''}${s.root ? '' : `, page says "${s.text}"`}`;

/** One visit, then a reload so the worker is in control: what a returning browser has. */
async function visit(ctx) {
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(6000);
  return page;
}

const browser = await launchChromium(chromium);
try {
  // ── Lines 0 to 2: a visit, then the network goes ─────────────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await visit(ctx);
    const on = await pageState(page);
    control('0. one visit puts the worker in control and the desk up',
      on.controlled && deskUp(on),
      `controlled=${on.controlled}, App chunk ${on.app ? 'ran' : 'never fetched'}, ${on.gate ? 'the "needs WebGPU" gate shows (run with PW_WEBGPU=1)' : `${on.buttons} buttons`}; ${on.stored.length} entries stored`);

    // Chromium's HTTP cache holds every asset the visit fetched (a year,
    // `immutable`), and the worker's `fetch()` reads through it: left full, a
    // fix that only fetched every chunk, or put the Google @import first,
    // would turn lines 1 and 2 green with nothing in the worker's store.
    // Empty it, as a phone's own eviction would, before the network goes.
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.clearBrowserCache');
    await ctx.setOffline(true);
    const probe = await page.evaluate(async () => {
      const ask = async (u) => {
        try { const r = await fetch(u, { cache: 'no-store' }); return r.ok ? `answered ${r.status}` : `failed (${r.status})`; } catch (e) { return `failed (${e.name})`; }
      };
      return { info: await ask('/remote-info.json'), never: await ask(`/assets/never-built-${Date.now()}.js`) };
    });
    control('0b. with the network off, a URL the worker never answers fails, and so does one it forwards',
      /^failed/.test(probe.info) && /^failed/.test(probe.never),
      `/remote-info.json ${probe.info}; an /assets/ file never built ${probe.never}`);

    await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(8000);
    const off = await pageState(page);
    control('0c. with the network off, a reload brings the desk back',
      off.href.startsWith(ORIGIN) && deskUp(off),
      off.href.startsWith(ORIGIN) ? `${off.gate ? 'the gate' : `${off.buttons} buttons`}, App chunk ${off.app ? 'ran' : 'did not run'}` : `the browser shows ${off.href}`);

    const loads = await page.evaluate(async (built) => {
      const out = [];
      for (const a of built) {
        try {
          if (!(await caches.match(a.url))) { out.push({ url: a.url, ok: false, why: 'not stored' }); continue; }
          const r = await fetch(a.url);
          const html = (r.headers.get('content-type') || '').includes('text/html');
          const n = (await r.arrayBuffer()).byteLength;
          out.push({ url: a.url, ok: r.ok && !html && n === a.bytes, why: html ? 'html' : n === a.bytes ? '' : `${n} of ${a.bytes} bytes` });
        } catch (e) { out.push({ url: a.url, ok: false, why: 'failed' }); }
      }
      return out;
    }, BUILT).catch(() => BUILT.map((a) => ({ url: a.url, ok: false, why: 'page gone' })));
    const left = loads.filter((l) => LEFT_OUT.includes(l.url)), wanted = loads.filter((l) => !LEFT_OUT.includes(l.url));
    const missing = wanted.filter((l) => !l.ok), kept = left.filter((l) => l.why !== 'not stored');
    checkOwed('chunks', `1. with the network off, every script and stylesheet of the build loads (${wanted.length}), and the add-ons' two are left out`,
      missing.length === 0 && left.length === 2 && !kept.length,
      `${left.length} left out${kept.length ? `, ${kept.length} of them stored all the same` : ''}; ${wanted.length - missing.length} of ${wanted.length} load${missing.length ? `; missing ${missing.slice(0, 4).map((m) => `${m.url.replace('/assets/', '')} (${m.why})`).join(', ')}${missing.length > 4 ? ` and ${missing.length - 4} more` : ''}` : ''}`);

    const font = await page.evaluate(async (files) => {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]);
      const faces = [...document.fonts].map((f) => ({ family: f.family.replace(/["']/g, ''), status: f.status }));
      const fetched = performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname);
      const files2 = [];
      for (const u of files) files2.push({ url: u, stored: !!(await caches.match(u)), fetched: fetched.includes(u) });
      // Text set in the face against the same text in the fallback: equal
      // widths mean the browser drew the fallback whatever the face says.
      const ctx = document.createElement('canvas').getContext('2d');
      const width = (font) => { ctx.font = font; return ctx.measureText('Liquid light, 0123456789 WMiil').width; };
      const fams = [...new Set(faces.filter((f) => /^Geist( Variable)?$/i.test(f.family)).map((f) => f.family))];
      const differs = fams.some((f) => Math.abs(width(`16px "${f}", serif`) - width('16px serif')) > 0.5);
      return { faces, files: files2, differs };
    }, geistFiles).catch(() => ({ faces: [], files: [], differs: false }));
    const geist = font.faces.filter((f) => GEIST.test(f.family));
    const good = font.files.filter((f) => f.stored && f.fetched);
    checkOwed('font', '2. with the network off, the Geist face is drawn from our own stored file',
      geistFiles.length > 0 && good.length > 0 && geist.some((f) => f.status === 'loaded') && font.differs,
      !geistFiles.length ? `the built stylesheets have no @font-face for Geist with a same-origin .woff2 in /assets/ (${geist.length} Geist faces on the page: ${geist.map((f) => f.status).join(', ') || 'none'})`
        : `files ${font.files.map((f) => `${f.url.replace('/assets/', '')} (${f.stored ? 'stored' : 'not stored'}, ${f.fetched ? 'loaded' : 'not loaded'})`).join(', ')}; faces ${geist.map((f) => f.status).join(', ') || 'none'}; text ${font.differs ? 'differs from' : 'measures the same as'} the fallback`);

    // Line 4, then its control 4b: the network still off, each route opened
    // fresh in a new tab, then again with its chunk taken out of the store.
    const routes = [];
    for (const r of ROUTES) routes.push({ ...r, url: BUILT.find((a) => r.chunk.test(a.url))?.url, on: await openRoute(ctx, r) });
    check(`4. with the network off, ${ROUTES.map((r) => r.path).join(' and ')} each open and render their own screen`,
      routes.every((r) => r.url && routeUp(r, r.on)),
      routes.map((r) => `${r.path}: ${routeSays(r, r.on)}`).join('; '));

    const taken = await page.evaluate(async (urls) => {
      let n = 0;
      for (const key of await caches.keys()) for (const u of urls) if (await (await caches.open(key)).delete(u)) n++;
      return n;
    }, routes.map((r) => r.url).filter(Boolean)).catch(() => 0);
    await cdp.send('Network.clearBrowserCache').catch(() => {});
    for (const r of routes) r.gone = await openRoute(ctx, r);
    control(`4b. with its chunk taken out of the store, neither route renders (line 4 can fail)`,
      taken >= routes.length && routes.every((r) => !r.gone.error && !routeUp(r, r.gone)),
      `${taken} stored chunks taken out; ${routes.map((r) => `${r.path}: ${routeSays(r, r.gone)}`).join('; ')}`);
    await ctx.close();
  }

  // ── Control 0d: the same missing chunk with the server answering ─
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await visit(ctx);
    const dropped = await page.evaluate(async (u) => {
      let n = 0;
      for (const key of await caches.keys()) if (await (await caches.open(key)).delete(u)) n++;
      return n;
    }, appChunk);
    const marked = await putMarker(page);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.clearBrowserCache');
    replaced.add(appChunk);                               // a deploy took it away: the host sends index.html
    let s;
    try {
      await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(10000);
      s = await pageState(page);
    } finally {
      replaced.delete(appChunk);
    }
    const wiped = !s.stored.includes(MARKER);
    control('0d. online, a chunk the host has replaced still empties the store and brings the worker back',
      dropped > 0 && marked > 0 && s.href.startsWith(ORIGIN) && wiped && s.regs > 0,
      `marker ${wiped ? 'gone' : 'kept'}; workers ${s.regs}; page says "${s.text.slice(0, 60)}"`);
    await ctx.close();
  }

  // ── Line 3: a chunk missing from the store, the server gone ──────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await visit(ctx);
    // Take App's chunk out of every store, as a cache evicted under storage
    // pressure would leave it, so that its import fails with no network.
    const dropped = await page.evaluate(async (u) => {
      let n = 0;
      for (const key of await caches.keys()) if (await (await caches.open(key)).delete(u)) n++;
      return n;
    }, appChunk);
    const marked = await putMarker(page);
    const before = (await pageState(page)).stored.length;
    // Chromium's own HTTP cache would still hand the chunk back and hide the
    // fault (measured: the line passed on main before this), so empty it too:
    // an evicted store on a phone has no such second copy to lean on.
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.clearBrowserCache');
    await stopServer();
    let s, back;
    try {
      await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(10000);                  // the recovery reload it may take
      s = await pageState(page);
    } finally {
      await startServer();
    }
    const onSite = s.href.startsWith(ORIGIN);
    const kept = s.stored.includes(MARKER);
    if (onSite) {
      await page.reload({ waitUntil: 'load', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(8000);
      back = await pageState(page);
    }
    checkOwed('keep', '3. with the server gone, a chunk missing from the store leaves the stored site in place',
      dropped > 0 && marked > 0 && s.online === true && onSite && s.text.length > 0 && s.regs > 0 && kept
        && s.stored.length >= before - 1 && !!back && deskUp(back),
      dropped === 0 || marked === 0 ? 'App was never stored, so nothing was taken out (the line measured nothing)'
        : s.online !== true && onSite ? `navigator.onLine read ${s.online} with only the server gone: the line measured the wrong thing`
          : onSite ? `page says "${s.text.slice(0, 60)}"; workers ${s.regs}; marker ${kept ? 'kept' : 'gone'}; ${s.stored.length} of ${before} entries stored; with the server back the desk is ${back && deskUp(back) ? 'up' : 'not up'}`
            : `the browser shows ${s.href}, not the stored site; workers ${s.regs}, marker ${kept ? 'kept' : 'gone'}, ${s.stored.length} of ${before} entries stored`);
    await ctx.close();
  }

  // ── Lines 5 to 5c: the gig card and symptoms, offline ────────────
  // After line 3, whose server is back up, so the visits below are online.
  await guideOffline({ browser, ORIGIN, visit, check, control });
} finally {
  await browser.close();
  if (server.listening) await stopServer();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed${owed.size ? ` (${owed.size} owed)` : ''}`);
process.exit(failed.length ? 1 : 0);
