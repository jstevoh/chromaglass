#!/usr/bin/env node
/**
 * Does the Latest build stay on Latest?
 *
 *   npm run latestpath                       (builds dist/ and a /latest/ build first)
 *   PW_WEBGPU=1 node scripts/latestpath.mjs  (dist/ already built; builds /latest/ if missing)
 *   PW_WEBGPU=1 node scripts/latestpath.mjs --dist=<dir> --latest-dir=<dir> --firebase=<file>
 *
 * PLAN.md 13-train-5. Since 2026-12-18 chromaglass.art carries two builds of
 * the app on one Firebase site: Stable at the root, the commit the release
 * train reviewed, and Latest under /latest/, every merge to main within
 * minutes (`scripts/channelbuild.sh` lays the two into one `dist`). The same
 * source is built twice, once with Vite's base at `/` and once at `/latest/`,
 * and the app writes its own addresses through `at()` (src/lib/basePath.ts).
 *
 * What can go wrong is quiet. One absolute path written without `at()` (an
 * intro SVG, a landing film, a `pushState` to /show) and a visitor on Latest
 * loads that file from Stable, or is walked back onto Stable's page, and
 * nothing looks broken until the two builds differ. A hosting rule that sends
 * /latest/show to the root's index.html boots Stable under a Latest address.
 * And the two service workers share one origin and its caches: a root worker
 * that answered /latest/ navigations with its own shell, or a Latest worker
 * that cleared the root's caches on activate, would hand a returning visitor
 * the wrong build or empty their offline copy. This harness serves the two
 * builds as Firebase does, with this repository's own firebase.json, and asks.
 *
 * ── The lines ──
 *
 *   0.  control: `/?debug` boots the desk from the root build (its App chunk
 *       from /assets/), and the root worker takes control with scope `/`.
 *       Without it the lines below could pass on a page that never ran. Its
 *       own requests must count as strays (20 or more): the positive control
 *       for the stray count the other lines need to be zero.
 *   1.  `/latest/?debug` in a fresh browser boots the desk from the Latest
 *       build (App chunk from /latest/assets/), and every same-origin request
 *       it makes is under /latest/, except the addresses that stay at the
 *       root on purpose (ROOT_ON_PURPOSE below). The list of strays is
 *       printed. Requests are counted for 8 s after load, so lazy chunks,
 *       stills and the worker's precache are in it.
 *   2.  the routes: /latest (no slash) answers 301 to /latest/, and
 *       /latest/show, /latest/tv and /latest/profile are each answered with
 *       the Latest build's index.html (its scripts under /latest/assets/),
 *       come up as their own view (the TV page at /tv, the desk at the
 *       others), open without a page error, stay at their address, and make
 *       no stray request either.
 *   3.  Play: on the /latest/ landing page (no ?debug), "Play free" moves the
 *       address to /latest/show, the `pushState` that `at(SHOW_PATH)` writes,
 *       and the landing page (served from a keyed build) makes no stray
 *       request.
 *   4.  two workers: in the browser of line 0 (a returning Stable visitor),
 *       /latest/ registers its own worker with scope /latest/ and is
 *       controlled by /latest/sw.js after a reload; the root worker is still
 *       registered; every cache the root had is still there with as many
 *       entries; and back at `/` the root worker still controls a page whose
 *       desk comes up. 4b: the other order, in a fresh browser: /latest/
 *       first, then `/`; when the root worker activates, the Latest worker's
 *       `chromaglass@latest-*` caches are still there, whole.
 *   5.  the phone: /latest/?debug at a phone's size and touch gets the phone
 *       layout (`phone-stage`), with no stray request and no page error.
 *
 * Needs `PW_WEBGPU=1`, as `offline.mjs` does: without an adapter the app
 * stops at its "needs WebGPU" gate and never asks for the desk's chunks, so
 * lines 0, 1 and 5 would measure a page that loaded almost nothing. Line 0
 * says so. Headless; the plate is never read.
 */

import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

// `--name=value` or `--name value`: a flag given the second way was once
// ignored, and the harness tested its own build instead of the one named.
const arg = (name) => {
  const argv = process.argv.slice(2);
  const i = argv.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (i < 0) return undefined;
  return argv[i].includes('=') ? argv[i].split('=').slice(1).join('=') : argv[i + 1];
};
const ROOT = new URL('..', import.meta.url).pathname;
const DIST = path.resolve(arg('dist') ?? path.join(ROOT, 'dist'));
const FIREBASE = path.resolve(arg('firebase') ?? path.join(ROOT, 'firebase.json'));
const PORT = port(4431);
const ORIGIN = `http://127.0.0.1:${PORT}`;

/*
  Addresses that stay at the site's root in both channels, on purpose (see
  the comment at the top of src/lib/basePath.ts): the films and loops that
  firebase.json redirects to the GitHub releases, the show server's (remote-*,
  license-*: the Mac app serves the app at its root, and on the web they fail
  quietly at either address), Firebase's own paths, and the legal and press pages, which are one copy.
  Anything else at the root, asked for by a page under /latest/, is a stray.
*/
const ROOT_ON_PURPOSE = /^\/(films\/|loops\/|__\/|remote-ws$|remote-info\.json$|license-[a-z-]+(\.json)?$|(pro|press|privacy|terms|refunds)(\.html)?$)/;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  const line = `${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`;
  console.log(line);
  if (!process.stdout.isTTY) process.stderr.write(line + '\n');
};

if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error(`no ${DIST}/index.html: run \`npm run build\` first (or \`npm run latestpath\`)`); process.exit(2); }

/*
  The Latest build, made here with the base the deploy uses, into a folder of
  its own (never into dist, which other checks in the same part read).
  `--latest-dir` takes one made elsewhere instead (how the mutations were run).

  Line 3 needs a second, keyed copy. A build without the Firebase keys never
  shows the landing page (main.tsx's landingFirst asks for the sign-in first),
  so Play is only there in one built with keys; but one built with keys puts
  the sign-in, not the desk, in front of every other line here. So the keyed
  copy, with the demo keys `landinghero` and `landingfilms` build with
  (nothing signs in), is served at /latest/ for line 3 alone.
*/
const DEMO_FIREBASE = { VITE_FIREBASE_API_KEY: 'demo-key', VITE_FIREBASE_AUTH_DOMAIN: 'demo-chromaglass.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'demo-chromaglass', VITE_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000' };
const made = [];
const buildLatest = (name, env) => {
  const out = path.join(os.tmpdir(), `cg-latestpath-${name}-${process.pid}`);
  const t0 = Date.now();
  execFileSync('npx', ['vite', 'build', '--base', '/latest/', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } });
  console.log(`  built /latest/ (${name}) into ${out} in ${Math.round((Date.now() - t0) / 1000)} s`);
  made.push(out);
  return out;
};
let LATEST = arg('latest-dir') ? path.resolve(arg('latest-dir')) : '';
if (LATEST && !fs.existsSync(path.join(LATEST, 'index.html'))) { console.error(`no ${LATEST}/index.html`); process.exit(2); }
if (!LATEST) LATEST = buildLatest('plain', { VITE_FIREBASE_API_KEY: '' });
// `--latest-keyed-dir` likewise for line 3's keyed copy, so a fault in what
// line 3 measures can be built in and seen to turn it red.
let LATEST_KEYED = arg('latest-keyed-dir') ? path.resolve(arg('latest-keyed-dir')) : '';
if (LATEST_KEYED && !fs.existsSync(path.join(LATEST_KEYED, 'index.html'))) { console.error(`no ${LATEST_KEYED}/index.html`); process.exit(2); }
if (!LATEST_KEYED) LATEST_KEYED = buildLatest('keyed', DEMO_FIREBASE);
// What the stand-in serves at /latest/: LATEST, but LATEST_KEYED during line 3.
let latestDir = LATEST;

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
  A stand-in for Firebase Hosting that reads the hosting rules from
  firebase.json rather than restating them, so a change there is measured
  here. Firebase's order: redirects first, then a file that exists (a folder
  answers with its index.html), then the first rewrite whose source matches.
  `source` globs are matched with `**` as anything and `*` as one segment;
  `:name` segments as one segment. A redirect to another host is answered
  302 with its Location and never followed (the films are not needed).
*/
const hosting = JSON.parse(fs.readFileSync(FIREBASE, 'utf8')).hosting;
const globRe = (src) => new RegExp('^' + src.split(/(\*\*|\*|:[A-Za-z]+)/).map((p) =>
  p === '**' ? '.*' : p === '*' || /^:[A-Za-z]+$/.test(p) ? '[^/]+' : p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('') + '$');
const rules = (list) => (list ?? []).map((r) => ({ ...r, re: r.regex ? new RegExp(r.regex) : globRe(r.source) }));
const REDIRECTS = rules(hosting.redirects);
const REWRITES = rules(hosting.rewrites);
const fileFor = (p) => {
  const [base, rest] = p === '/latest' || p.startsWith('/latest/') ? [latestDir, p.slice('/latest'.length)] : [DIST, p];
  let f = path.join(base, decodeURIComponent(rest || '/'));
  if (!f.startsWith(base)) return null;
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  return fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
};
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const red = REDIRECTS.find((r) => r.re.test(p));
  if (red) { res.writeHead(red.type ?? 301, { Location: red.destination }); return res.end(); }
  let f = fileFor(p);
  if (!f) {
    const rw = REWRITES.find((r) => r.re.test(p));
    if (rw) f = fileFor(rw.destination);
  }
  if (!f) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

/** Same-origin requests a context makes, by pathname, in order. */
const watchRequests = (ctx) => {
  const seen = [];
  ctx.on('request', (r) => { try { const u = new URL(r.url()); if (u.origin === ORIGIN) seen.push(u.pathname); } catch { /* data: and blob: */ } });
  return seen;
};
const inLatest = (p) => p === '/latest' || p.startsWith('/latest/');
const strays = (seen) => [...new Set(seen.filter((p) => !inLatest(p) && !ROOT_ON_PURPOSE.test(p)))];
// What ROOT_ON_PURPOSE let through, printed so a pattern grown too wide shows.
const excused = (seen) => [...new Set(seen.filter((p) => !inLatest(p) && ROOT_ON_PURPOSE.test(p)))];
const listed = (xs) => xs.length ? `${xs.length}: ${xs.slice(0, 6).join(', ')}${xs.length > 6 ? ', …' : ''}` : 'none';

const pageState = (page) => page.evaluate(async () => {
  const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
  const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
  const caches_ = {};
  try { for (const k of await caches.keys()) caches_[k] = (await (await caches.open(k)).keys()).length; } catch { /* no caches */ }
  return {
    path: location.pathname,
    gate: /needs WebGPU/i.test(text),
    buttons: document.querySelectorAll('button').length,
    phone: !!document.querySelector('[data-testid="phone-stage"]'),
    tv: !!document.querySelector('[data-testid="tv-page"]'),
    apps: performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((p) => /\/assets\/App-[^/]*\.js$/.test(p)),
    scripts: [...document.querySelectorAll('script[src]')].map((s) => new URL(s.src).pathname),
    controller: navigator.serviceWorker.controller ? new URL(navigator.serviceWorker.controller.scriptURL).pathname : null,
    scopes: regs.map((r) => new URL(r.scope).pathname).sort(),
    caches: caches_,
  };
});
/*
  The desk is up when its controls are: about three hundred buttons. The
  sign-in sheet or the landing page, in front of it, has a dozen or two (a
  keyed build's /latest/?debug showed 11), so a bar of ten took either.
*/
const deskUp = (s, prefix) => !s.gate && s.buttons >= 100 && s.apps.some((a) => a.startsWith(`${prefix}assets/`));
const deskNote = (s) => s.gate ? 'the "needs WebGPU" gate shows (run with PW_WEBGPU=1)' : `${s.buttons} buttons, App chunk ${s.apps.join(', ') || 'never fetched'}`;
const DEBUG = '?debug&look=classic&dpr=0.35&play=0';

const browser = await launchChromium(chromium);
/*
  Page errors are kept per page (page.errs). One shared list let line 0's
  page, left open, put its own errors ("Instance dropped in popErrorScope")
  on whichever line came next.
*/
const open = async (ctx, url, settle = 8000) => {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(`${url}: ${e.message.slice(0, 120)}`));
  await page.goto(`${ORIGIN}${url}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(settle);
  return page;
};

try {
  // ── 0. the root build, as a returning Stable visitor has it ──────
  /*
    Also the positive control for the stray count: the root build's own
    requests are all outside /latest/, so the same strays() that must find
    none from a Latest page has to find the root page's twenty-odd. A
    ROOT_ON_PURPOSE grown wide enough to excuse the app's assets fails here.
  */
  const stableCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const seen0 = watchRequests(stableCtx);
  const root = await open(stableCtx, `/${DEBUG}`, 4000);
  await root.reload({ waitUntil: 'load' });
  await root.waitForTimeout(6000);
  const r0 = await pageState(root);
  const own0 = strays(seen0);
  check('0. control: the root build boots the desk, its worker takes `/`, and its requests count as strays from /latest/',
    deskUp(r0, '/') && r0.controller === '/sw.js' && r0.scopes.includes('/') && own0.length >= 20,
    `${deskNote(r0)}; controller ${r0.controller}; scopes ${r0.scopes.join(' ') || 'none'}; ${own0.length} distinct root requests outside the excused list`);
  // Closed so nothing it does later lands on another line; the context keeps
  // its worker and caches for line 4.
  await root.close();

  // ── 1. /latest/ in a fresh browser ──────────────────────────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const seen = watchRequests(ctx);
    const page = await open(ctx, `/latest/${DEBUG}`);
    const s = await pageState(page);
    const out = strays(seen);
    check('1. /latest/ boots the desk from the Latest build and asks nothing of the root',
      deskUp(s, '/latest/') && s.path === '/latest/' && out.length === 0 && seen.length >= 20 && page.errs.length === 0,
      `${deskNote(s)}; at ${s.path}; ${seen.length} same-origin requests, strays ${listed(out)}, excused ${listed(excused(seen))}${page.errs.length ? `; page errors ${page.errs.join(' | ')}` : ''}`);
    await ctx.close();
  }

  // ── 2. the routes ───────────────────────────────────────────────
  {
    const bare = await fetch(`${ORIGIN}/latest`, { redirect: 'manual' });
    check('2a. /latest answers 301 to /latest/', bare.status === 301 && bare.headers.get('location') === '/latest/',
      `${bare.status} → ${bare.headers.get('location')}`);
    /*
      Each route must also come up as itself: the TV page at /latest/tv (its
      tv-page root and none of the desk's controls), the desk at the other
      two. Reading location.pathname instead of the base-relative path put
      the desk up at /latest/tv with every other line green.
    */
    for (const route of ['/latest/show', '/latest/tv', '/latest/profile']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const seen = watchRequests(ctx);
      const page = await open(ctx, route, 6000);
      const s = await pageState(page);
      const out = strays(seen);
      const ownScripts = s.scripts.length > 0 && s.scripts.every((p) => p.startsWith('/latest/'));
      const view = route.endsWith('/tv') ? s.tv && s.buttons < 100 : !s.tv && deskUp(s, '/latest/');
      check(`2b. ${route} is the Latest build, shows its own view and stays there`,
        ownScripts && view && s.path === route && seen.length > 0 && out.length === 0 && page.errs.length === 0,
        `scripts ${s.scripts.join(', ') || 'none'}; tv-page ${s.tv ? 'up' : 'absent'}, ${deskNote(s)}; at ${s.path}; ${seen.length} requests, strays ${listed(out)}${page.errs.length ? `; page errors ${page.errs.join(' | ')}` : ''}`);
      await ctx.close();
    }
  }

  // ── 3. Play writes /latest/show ─────────────────────────────────
  {
    latestDir = LATEST_KEYED;
    // The only line that loads the landing page, so it watches the landing
    // page's own requests (its pictures and films) for strays too.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const seen = watchRequests(ctx);
    const page = await open(ctx, '/latest/', 4000);
    const play = page.getByRole('button', { name: /^Play free$/ }).first();
    const found = await play.count();
    if (found) await play.click();
    await page.waitForTimeout(1500);
    const at = new URL(page.url()).pathname;
    const out = strays(seen);
    check('3. Play on the Latest landing page moves the address to /latest/show, and the landing page asks nothing of the root',
      found > 0 && at === '/latest/show' && seen.length > 0 && out.length === 0,
      `${found ? `address ${at}` : 'no "Play free" button on the landing page'}; ${seen.length} requests, strays ${listed(out)}, excused ${listed(excused(seen))}`);
    await ctx.close();
    latestDir = LATEST;
  }

  // ── 4. two workers on one origin ────────────────────────────────
  {
    const before = r0.caches;
    const latest = await open(stableCtx, `/latest/${DEBUG}`, 4000);
    await latest.reload({ waitUntil: 'load' });
    await latest.waitForTimeout(6000);
    const l = await pageState(latest);
    const lost = Object.entries(before).filter(([k, n]) => (l.caches[k] ?? -1) < n).map(([k, n]) => `${k} ${n}→${l.caches[k] ?? 'gone'}`);
    const back = await open(stableCtx, `/${DEBUG}`, 6000);
    const b = await pageState(back);
    check('4. /latest/ runs its own worker beside the root one, and the root keeps its worker and caches',
      l.controller === '/latest/sw.js' && l.scopes.includes('/') && l.scopes.includes('/latest/') &&
        Object.keys(before).length > 0 && lost.length === 0 && b.controller === '/sw.js' && deskUp(b, '/'),
      `on /latest/: controller ${l.controller}, scopes ${l.scopes.join(' ')}; root caches before ${Object.keys(before).length}, lost ${listed(lost)}; back at /: controller ${b.controller}, ${deskNote(b)}`);
  }

  /*
    4b. The other order: a visitor who found /latest/ first, then the root.
    Line 4 only lets the Latest worker activate beside the root's caches; a
    root worker whose activate step deletes every cache (ownCache always
    true) passed it, since the root activates first there. Here the root
    worker activates second, over the Latest worker's caches, which must
    still be there after.
  */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const latest = await open(ctx, `/latest/${DEBUG}`, 4000);
    await latest.reload({ waitUntil: 'load' });
    await latest.waitForTimeout(6000);
    const l = await pageState(latest);
    const mine = (c) => Object.entries(c).filter(([k]) => k.startsWith('chromaglass@latest-'));
    const before = mine(l.caches);
    const root2 = await open(ctx, `/${DEBUG}`, 4000);
    await root2.reload({ waitUntil: 'load' });
    await root2.waitForTimeout(6000);
    const r = await pageState(root2);
    const lost = before.filter(([k, n]) => (r.caches[k] ?? -1) < n).map(([k, n]) => `${k} ${n}→${r.caches[k] ?? 'gone'}`);
    check('4b. the root worker, activating after the Latest one, leaves the Latest caches alone',
      l.controller === '/latest/sw.js' && before.length > 0 && r.controller === '/sw.js' && r.scopes.includes('/latest/') && lost.length === 0,
      `on /latest/ first: controller ${l.controller}, its caches ${before.map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}; then /: controller ${r.controller}, scopes ${r.scopes.join(' ')}; lost ${listed(lost)}`);
    await ctx.close();
  }

  // ── 5. the phone ────────────────────────────────────────────────
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const seen = watchRequests(ctx);
    const page = await open(ctx, `/latest/${DEBUG}`);
    const s = await pageState(page);
    const out = strays(seen);
    check('5. a phone at /latest/ gets the phone layout from the Latest build',
      s.phone && s.apps.some((a) => a.startsWith('/latest/assets/')) && seen.length > 0 && out.length === 0 && page.errs.length === 0,
      `phone-stage ${s.phone ? 'up' : 'missing'}; App chunk ${s.apps.join(', ') || 'never fetched'}; ${seen.length} requests, strays ${listed(out)}${page.errs.length ? `; page errors ${page.errs.join(' | ')}` : ''}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
