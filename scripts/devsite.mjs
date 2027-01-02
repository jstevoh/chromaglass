/**
 * `npm run devsite`: the developer pages look like the rest of the site, say only what is true
 * today, and work on a phone (PLAN 34a-9t).
 *
 * What was reported (the owner, 2027-01-02). The developer site that came with the cartridge
 * work was "super ugly" and did not follow the site's design. Measured on the page as it
 * stood on main: a brass accent beside the site's violet, a 1280 px column where the site's
 * is 1120, and at 390 px 32 of the 35 things a finger presses under the site's 44 px floor
 * (the smallest 26 px), with the stage 268 px off the top of the screen once the page was
 * scrolled 900 px to reach its controls. It was also the tool, the reference and a price list
 * on one screen: tiers, a store, payouts and a pass, with a Home price that is not the one on
 * `pro.html`, on a site where nothing is for sale yet.
 *
 * The two pages are now `public/developers.html` (what a cartridge is and how to write one)
 * and `public/cartridges.html` (the Studio). Both are static and copy `public/pro.html`'s
 * style, because a static page cannot import the app's tokens. A copy drifts, so this check
 * is what holds the copies to the original.
 *
 * What is measured, and how each line could fail.
 *
 * Design (plain Node, then the page). Every colour and font `pro.html` names in its `:root`
 * has the same value in both pages. The comparison is tried first on a copy with one colour
 * changed, so a reader that finds no tokens at all is red, not green. The Node part reads a
 * page's first `:root` only, and a later rule wins over it, so in the page part the same
 * sixteen are read off the body as the browser ends up with them, at 1280 and 390 px.
 *
 * Words (plain Node). Neither page names a price or offers a store, a payout, a pass or a
 * tier of ours, and `developers.html` names no AI and no assistant (the Studio's own files
 * are read for that by `npm run studiopage`, whose list this one copies: a page added later
 * is not in that check's folder). Both lists are tried first on lines the old page carried,
 * and on two of them broken over a line end, as a page's own sentences are.
 *
 * Addresses (plain Node). The site is served twice from one build: Stable at the root and
 * Latest under `/latest/` (PLAN 13-train-5). An address that starts with `/`, or that writes
 * the site's host out in full, leaves Latest for Stable, where the page may not exist yet.
 * So every address on both pages (links, scripts, pictures and their other sizes, what the
 * styles fetch) is relative, every file it names is a file in `public/`, and every `#place`
 * it names is on the page it points at. The reader is tried first on eight wrong addresses.
 * The ids the Studio's script looks up are all on its page (it binds by id and throws on a
 * missing one, which would stop the Studio before its first frame). And `/developers` is
 * rewritten to the page by a row that stands before the rows that catch everything.
 *
 * The example (plain Node, then the page). The developer page prints one small cartridge: a
 * shader and its manifest. A printed example that does not run is worse than none, so the
 * shader is put into the manifest and given to the format's own check, and in the page part
 * it goes in through the Studio's Open door and its picture is read back: violet rings on a
 * dark ground, which is violet over a part of the stage. A shader that paints black and one
 * that fills the stage with the tint are opened the same way, so a reader that calls every
 * stage lit, or every violet stage rings, is red.
 *
 * The page (Chromium, `public/` served with the site's headers, its rewrites, and a second
 * time under `/latest/`; the two font hosts refused, so the widths do not depend on the
 * network). At 1280, 390 and 360 px each page is laid out at that width and nothing on it
 * passes the right edge, drawers shut or open; at 390 px everything that is pressed is at
 * least 44 px each way with the drawers open and the track player out (tried first with the
 * buttons made 30 px, which must be red); on a phone the stage stays on screen while the page
 * under it scrolls (tried first with the rule that holds it taken out); every picture loads
 * and nothing this site serves answers 404; each page's link to the other arrives, at the
 * root, under `/latest/` and from the short address `/developers`.
 *
 * And the Studio offers no Push to Lamp, by its id or by what any button says, with its
 * hardware drawer open: nothing can receive a cartridge yet (PLAN 34a-9s-2), and the
 * drawer's dials being on show is the control.
 *
 * The first writing of this check was given to a reviewer who planted faults in the pages
 * and watched it stay green on twelve of them: a page with no viewport line (a phone lays
 * that out 980 px wide, which never scrolls sideways), a colour changed in a second `:root`,
 * a sentence about a pass wrapped over two lines, a dead link in single quotes, the site's
 * host written out in full, the rewrite moved under the catch-all row, a stage filled flat
 * with violet, a button 34 px wide in a shut drawer. Each of those is now a line above or
 * the control of one.
 *
 * `--node` runs the Node parts only (under a second, for every pull request).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const NODE_ONLY = process.argv.includes('--node');
const PAGES = ['public/developers.html', 'public/cartridges.html'];
const text = Object.fromEntries([...PAGES, 'public/pro.html'].map((f) => [f, fs.readFileSync(f, 'utf8')]));

// ---------------------------------------------------------------- design
// The first `:root { … }` of a page, as name → value. Spaces inside a value are folded, since
// `rgba(255,255,255,.08)` and `rgba(255, 255, 255, .08)` are one colour.
const tokens = (html) => {
  const root = /:root\s*\{([^}]*)\}/.exec(html);
  return Object.fromEntries([...(root ? root[1] : '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, '').toLowerCase()]));
};
const site = tokens(text['public/pro.html']);
const drift = (mine) => Object.keys(site).filter((k) => mine[k] !== site[k]);
check('the reader finds the site\'s tokens and sees one changed colour',
  Object.keys(site).length >= 12 && drift({ ...site, '--accent': '#b8860b' }).join() === '--accent' && drift({}).length === Object.keys(site).length,
  `${Object.keys(site).length} tokens in pro.html`);
for (const f of PAGES) {
  const d = drift(tokens(text[f]));
  check(`${f} uses the site's colours and fonts`, d.length === 0, d.length ? `differs: ${d.join(', ')}` : `${Object.keys(site).length} of ${Object.keys(site).length} equal`);
}

// ---------------------------------------------------------------- words
// A copy of `scripts/studiopage.mjs`'s list (case matters for two: `cursor` is a style
// property, `Cursor` a product; "ai" is inside a thousand words, "AI" is not).
const TRADE = [
  /\bAI\b/, /\bA\.I\./, /vibe[- ]?cod/i, /\bClaude\b/i, /ChatGPT/i, /\bGPT/, /\bCursor\b/, /\bCopilot\b/i,
  /\bGemini\b/i, /\bAntigravity\b/i, /\bOpenAI\b/i, /\bAnthropic\b/i, /\bLLMs?\b/, /\bMCP\b/, /language model/i,
  /\bprompts?\b/i, /\bchatbots?\b/i, /\bassistants?\b/i, /\bagents?\b/i, /\bvibe/i, /\bA[Ii][-_]/, /\bAi\b/,
  /artificial intelligence/i, /machine[- ](written|made|generated)/i, /\bneural\b/i, /\bGrok\b/, /\bCodex\b/i,
  /\bPerplexity\b/, /\bWindsurf\b/i,
];
// What is for sale, and for how much. "sell" and "price" stay out of the list: the rules for
// makers say a maker may sell their own work at any price, which is decided (kit/MAKERS.md).
const SALES = [
  /\$\s?\d/, /\d\s?(USD|dollars)\b/i, /\/\s?(yr|mo|year|month)\b/i, /\bper (year|month)\b/i, /\bCreator Pass\b/i,
  /\bpayouts?\b/i, /\bmarketplace\b/i, /\brevenue\b/i, /\bcheckout\b/i, /\bsubscri(be|ption)/i, /\bcartridge store\b/i,
  /\b(Home|Pro) (tier|plan|licen[cs]e)\b/i, /\bbuy now\b/i, /\bupgrade\b/i, /[€£]\s?\d/, /\d\s?an? (year|month)\b/i,
];
// Lines of the page this one replaces, each of which one list or the other must catch.
const OLD_TRADE = ['Copy the AI prompt and paste it into your assistant', 'Vibe-code a visual in minutes', 'Works with Claude, ChatGPT and Cursor'];
const OLD_SALES = ['Home $49/yr', 'Sell in the Cartridge Store and keep 80% in payouts', 'Creator Pass', 'Upgrade to Pro for 199 USD per year', 'Home is £29', '29 a year'];
// A line at a time, so a hit says where it is; then the whole text with its line ends folded
// to spaces, because a page wraps its sentences and "Creator" at the end of one line with
// "Pass" at the start of the next is the same two words to a visitor.
const hits = (list, s) => {
  const byLine = s.split('\n').flatMap((line, i) => list.filter((re) => re.test(line)).map((re) => `line ${i + 1} ${re}`));
  const folded = s.replace(/\s+/g, ' ');
  return [...byLine, ...list.filter((re) => re.test(folded) && !byLine.some((h) => h.endsWith(` ${re}`))).map((re) => `across a line end ${re}`)];
};
check('the word lists catch the old page\'s lines, wrapped over two lines too',
  OLD_TRADE.every((l) => hits(TRADE, l).length) && OLD_SALES.every((l) => hits(SALES, l).length) && hits(TRADE, 'a cursor moves over the plate').length === 0
  && hits(SALES, 'join the Creator\n    Pass today').length === 1 && hits(TRADE, 'written by a language\n  model').length === 1,
  `${TRADE.length} and ${SALES.length} patterns`);
// What a visitor reads: the comments say why the page has no prices, so they name them.
const visible = (html) => html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, '')).replace(/<(style|script)\b[\s\S]*?<\/\1>/g, (m) => m.replace(/[^\n]/g, ''));
{
  const f = 'public/developers.html';
  const h = hits(TRADE, text[f]);
  check(`${f} names no AI and no assistant, comments included`, h.length === 0, h.slice(0, 3).join('; '));
}
for (const f of PAGES) {
  const h = hits(SALES, visible(text[f]));
  check(`${f} names no price and offers no store, payout, pass or tier of ours`, h.length === 0 && visible(text[f]).replace(/\s+/g, '').length > 4000, h.slice(0, 3).join('; '));
}

// ---------------------------------------------------------------- addresses
// An attribute's values, in either kind of quote. The name must start the attribute, so that
// `data-id="x"` is not read as an `id` and does not stand in for a place that is missing.
const attr = (html, name) => [...html.matchAll(new RegExp(`(?<![\\w-])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'g'))].map((m) => m[1] ?? m[2]);
const ids = (html) => new Set(attr(html, 'id'));
// The app's own places, which are not files: the landing page and the plate.
const ROUTES = new Set(['./', 'show']);
// Every address a page can send a visitor or a request to: links, scripts and pictures, a
// picture's other sizes, a film's still, and what the styles fetch.
const addresses = (html) => [
  ...attr(html, 'href'), ...attr(html, 'src'), ...attr(html, 'poster'),
  ...attr(html, 'srcset').flatMap((v) => v.split(',').map((one) => one.trim().split(/\s+/)[0]).filter(Boolean)),
  ...[...html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]),
];
// Why an address does not arrive, or '' when it does. The site's own host written out in full
// is the same fault as a leading slash: from Latest it goes to Stable.
const fault = (r, from) => {
  if (/^https:\/\/(www\.)?chromaglass\.art(\/|$)/i.test(r)) return 'the site\'s own host, which leaves Latest';
  if (/^https:\/\//.test(r) || r.startsWith('data:')) return '';
  if (r.startsWith('/') || /^[a-z]+:/i.test(r) || r.includes('..')) return 'not relative';
  const [file, place] = r.split('#');
  if (ROUTES.has(file)) return place === undefined ? '' : 'a place on one of the app\'s pages, which this cannot read';
  const target = file ? path.join('public', file) : from;
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return 'no such file';
  if (place !== undefined && !ids(text[target] ?? fs.readFileSync(target, 'utf8')).has(place)) return 'no such place';
  return '';
};
{
  const from = 'public/developers.html';
  const wrong = ['/pro.html', 'https://chromaglass.art/pro.html', 'cartridges', 'show#desk', 'nothing.html', 'pro.html#no-such-place', '../x.html', 'http://example.com/'];
  const right = ['pro.html', 'cartridges.html#hardware', './', 'show', '#file', 'https://fonts.googleapis.com/css2'];
  check('the address reader refuses eight kinds of wrong address and lets six right ones by',
    wrong.every((r) => fault(r, from)) && right.every((r) => !fault(r, from))
    && addresses(`<a href='a.html'><img srcset="b.webp 1x, c.webp 2x"><video poster="d.png"><i data-href="e">`).join() === 'a.html,d.png,b.webp,c.webp',
    [...wrong.filter((r) => !fault(r, from)).map((r) => `let by: ${r}`), ...right.filter((r) => fault(r, from)).map((r) => `refused: ${r}`)].join('; '));
}
for (const f of PAGES) {
  const refs = addresses(text[f]);
  const bad = refs.map((r) => [r, fault(r, f)]).filter(([, why]) => why).map(([r, why]) => `${r} (${why})`);
  check(`${f}: every address is relative and arrives`, bad.length === 0 && refs.length > 10, bad.length ? bad.join('; ') : `${refs.length} addresses`);
}
check('each page links to the other',
  attr(text['public/developers.html'], 'href').includes('cartridges.html') && attr(text['public/cartridges.html'], 'href').includes('developers.html'));
{
  const studio = fs.readFileSync('public/cartridges/studio.js', 'utf8');
  const wanted = [...new Set([...studio.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map((m) => m[1]))];
  const have = ids(text['public/cartridges.html']);
  const missing = wanted.filter((i) => !have.has(i));
  check('every id the Studio\'s script looks up is on its page', missing.length === 0 && wanted.length >= 30, missing.length ? `missing: ${missing.join(', ')}` : `${wanted.length} ids`);
}
{
  const hosting = JSON.parse(fs.readFileSync('firebase.json', 'utf8')).hosting;
  // Hosting takes the first row that matches, so the short address has to stand before the
  // rows with a star in them (`/latest/**`, `**`), which would give it the app instead.
  const rows = hosting.rewrites || [];
  const at = rows.findIndex((r) => r.source === '/developers');
  const star = rows.findIndex((r) => r.source.includes('*'));
  check('/developers is the developer page\'s short address, ahead of the rows that catch everything',
    at >= 0 && rows[at].destination === '/developers.html' && (star < 0 || at < star), `row ${at + 1}, the first catch-all is row ${star + 1}`);
  const landing = fs.readFileSync('src/components/Landing.tsx', 'utf8');
  const line = landing.slice(landing.indexOf('data-cg-landing-cartridges'), landing.indexOf('data-cg-landing-cartridges') + 600);
  check('the landing page points builders at it, through the base path', /href=\{at\('\/developers\.html'\)\}/.test(line) && !/href="\//.test(line));
}

// ---------------------------------------------------------------- the example
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const example = (kind) => unescape((new RegExp(`<pre data-cg-dev-example="${kind}">([\\s\\S]*?)</pre>`).exec(text['public/developers.html']) || [])[1] || '');
const { validateCartridge } = await import(path.resolve('public/cartridges/schema.mjs'));
let printed = null;
try { printed = { ...JSON.parse(example('manifest')), code: example('shader') }; } catch (e) { printed = null; }
{
  const r = printed ? validateCartridge(printed) : { ok: false, errors: ['the printed manifest is not JSON'] };
  check('the cartridge printed on the developer page passes the format\'s check', r.ok === true && printed.code.includes('fragColor'), r.ok ? `${r.cartridge.panels.length} panel, ${r.cartridge.looks.length} looks` : r.errors.join('; '));
  // The format reads the renderer off the code's first lines, so a wrong `renderer` word is
  // forgiven; what it does refuse is a shader that is not in the one dialect the Studio runs.
  const broken = printed ? validateCartridge({ ...printed, code: printed.code.replace(/#version 300 es\n/, '') }) : { ok: true };
  check('the same cartridge with its shader\'s version line taken out is refused', broken.ok === false, (broken.errors || []).join('; ').slice(0, 90));
}

console.log(`\n${passed} passed, ${failed} failed${NODE_ONLY ? ' (Node parts only)' : ' so far'}`);
if (NODE_ONLY || !printed) process.exit(failed ? 1 : 0);

// ---------------------------------------------------------------- the page
// `public/` as Hosting serves it: the headers of firebase.json's `**` rows, its plain
// rewrites (`/developers`), and the same files again under `/latest/`, which is where a merge
// is seen first.
const hosting = JSON.parse(fs.readFileSync('firebase.json', 'utf8')).hosting;
const siteHeaders = Object.fromEntries((hosting.headers || []).filter((r) => r.source === '**').flatMap((r) => r.headers).map((h) => [h.key.toLowerCase(), h.value]));
const rewrites = Object.fromEntries((hosting.rewrites || []).filter((r) => !r.source.includes('*')).map((r) => [r.source, r.destination]));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u.startsWith('/latest/')) u = u.slice('/latest'.length);
  u = rewrites[u] || u;
  const file = path.join('public', path.normalize(u));
  if (!file.startsWith('public') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { ...siteHeaders, 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const { chromium } = await import('playwright');
const { launchChromium } = await import('./chromium.mjs');
const browser = await launchChromium(chromium);
// One page in its own context. The two font hosts are refused, every time: a run that reaches
// them and a run that does not would lay the text out in two different faces, and the widths
// below would then depend on the network. What is measured is the fallback face, which is
// the wider of the two cases a visitor can get. Anything this server itself cannot serve is
// kept, and is a failure of the line that loaded the page.
const newPage = async (options) => {
  const context = await browser.newContext(options);
  await context.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('response', (r) => { if (r.url().startsWith(origin) && r.status() >= 400) page.errors.push(`${r.status()} ${r.url().slice(origin.length)}`); });
  return page;
};
const studioReady = (page) => page.waitForFunction(() => document.querySelector('#status-pill')?.dataset.state === 'ok', null, { timeout: 30000 });
// How far the page is wider than the screen, two ways: the document's own scroll width, and
// the right edge of every element on show that is not inside a box that scrolls or clips by
// itself (a `body { overflow-x: hidden }` hides the first from the document and not the second).
const sideways = (page) => page.evaluate(() => {
  const wide = document.documentElement.clientWidth;
  const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible') return true; } return false; };
  let over = document.documentElement.scrollWidth - wide, what = '';
  for (const e of document.body.querySelectorAll('*')) {
    if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.right - wide <= Math.max(over, 0.5) || clipped(e)) continue;
    over = Math.round(r.right - wide); what = e.id ? `#${e.id}` : `${e.tagName.toLowerCase()}.${e.className}`;
  }
  return { over, what, wide };
});
// What a finger presses: buttons, selects, drawers' headings, the tabs, the chips, and the
// links drawn as buttons or set in a bar. A link inside a sentence is text, as on pro.html.
const PRESSED = 'button, select, summary, .btn, [role="tab"], header nav a, .brand, .jump a, .look-chip, a.card, .toggle-row, .xy-pad, input[type="range"]';
// Measured with everything a visitor can bring on show brought on show: the drawers open and
// the track player out (the Studio shows it once a track is loaded). Both ways across, since
// a finger misses a narrow button as surely as a short one.
const shortest = (page) => page.evaluate((sel) => {
  for (const d of document.querySelectorAll('details')) d.open = true;
  const deck = document.querySelector('#audio-deck');
  if (deck) deck.hidden = false;
  const seen = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && e.getClientRects().length);
  const round = (n) => Math.round(n * 10) / 10;
  const short = seen.map((e) => { const r = e.getBoundingClientRect(); return { w: round(r.width), h: round(r.height), what: (e.id ? `#${e.id}` : e.textContent.trim().slice(0, 24)) }; }).filter((x) => x.h < 44 || x.w < 44);
  return { count: seen.length, short };
}, PRESSED);
// The site's tokens as the page's body has them, whatever rule set them last: a second
// `:root`, a rule on `body` or a style written on the tag all win over the first `:root`,
// which is the only one the Node part reads.
const computedDrift = (page) => page.evaluate((want) => {
  const s = getComputedStyle(document.body);
  return Object.keys(want).filter((k) => s.getPropertyValue(k).replace(/\s+/g, '').toLowerCase() !== want[k]);
}, site);
// The mean colour of the WebGL stage. Its buffer is not kept between frames, so it is copied
// inside a frame callback, which runs after the Studio's own draw of that frame; the
// brightest of a few frames is the answer, so one frame caught mid-change does not decide.
const stageColour = (page) => page.evaluate(async () => {
  const gl = document.querySelector('#stage-gl');
  const c = document.createElement('canvas');
  c.width = 64; c.height = 36;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  let best = { r: 0, g: 0, b: 0, lit: 0 };
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    ctx.drawImage(gl, 0, 0, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    // The colour is the mean of the lit part only: rings on a dark ground are mostly ground,
    // and a mean over all of it would be a few counts above black whatever the tint.
    let r = 0, g = 0, b = 0, lit = 0;
    for (let p = 0; p < d.length; p += 4) { if (d[p] + d[p + 1] + d[p + 2] > 60) { r += d[p]; g += d[p + 1]; b += d[p + 2]; lit++; } }
    const n = Math.max(1, lit);
    const now = { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n), lit: Math.round(100 * lit / (d.length / 4)) };
    if (now.lit > best.lit) best = now;
  }
  return best;
});
const open = (page, cart) => page.setInputFiles('#import-file', { name: `${cart.id}.cgcart.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(cart)) });

try {
  for (const [name, file] of [['the developer page', 'developers.html'], ['the Studio', 'cartridges.html']]) {
    for (const width of [1280, 390, 360]) {
      const page = await newPage({ viewport: { width, height: width > 1000 ? 800 : 780 }, hasTouch: width < 1000, isMobile: width < 1000 });
      await page.goto(`${origin}/${file}`);
      if (file === 'cartridges.html') await studioReady(page);
      await page.evaluate(() => document.fonts.ready);
      // A phone lays a page out 980 px wide and shrinks it unless the page says otherwise, and
      // a page 980 px wide never scrolls sideways: so the width it was laid out at is part of
      // the line. Measured as the page arrives, and again with its drawers open and the track
      // player out, which is the widest the page gets.
      const shut = await sideways(page);
      await page.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; const deck = document.querySelector('#audio-deck'); if (deck) deck.hidden = false; });
      const side = await sideways(page);
      check(`${name} at ${width} px is laid out ${width} px wide and does not scroll sideways, drawers shut or open`, side.wide === width && shut.over <= 0 && side.over <= 0 && page.errors.length === 0,
        page.errors.length ? page.errors[0] : `laid out ${side.wide} px wide, ${shut.over} px over shut${shut.what ? ` at ${shut.what}` : ''}, ${side.over} px over open${side.what ? ` at ${side.what}` : ''}`);
      if (width !== 360) {
        const d = await computedDrift(page);
        check(`${name} at ${width} px: the colours and fonts the page ends up with are the site's`, d.length === 0, d.length ? `differs: ${d.join(', ')}` : `${Object.keys(site).length} of ${Object.keys(site).length} equal`);
      }
      if (width === 390) {
        const before = await shortest(page);
        await page.addStyleTag({ content: '.btn { height: 30px !important; min-height: 30px !important; } body { --accent: #b8860b; }' });
        const shrunk = await shortest(page);
        check(`${name} at 390 px: the measures see a button made 30 px tall and a colour changed on the body`, shrunk.short.length > 0 && (await computedDrift(page)).join() === '--accent');
        check(`${name} at 390 px: everything pressed is at least 44 px each way, drawers open`, before.short.length === 0 && before.count >= 8, before.short.length ? before.short.map((s) => `${s.what} ${s.w}×${s.h}`).join(', ') : `${before.count} measured`);
      }
      if (width === 1280) {
        const body = await page.evaluate(() => { const s = getComputedStyle(document.body); return { bg: s.backgroundColor, font: s.fontFamily }; });
        check(`${name} is drawn on the site's ground and asks for the site's type`, body.bg === 'rgb(10, 10, 11)' && /Geist/.test(body.font), `${body.bg}, ${body.font.slice(0, 30)}`);
        const pictures = await page.evaluate(() => [...document.images].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
        check(`${name}: every picture loads`, pictures.length > 0 && pictures.every((p) => p.ok), pictures.filter((p) => !p.ok).map((p) => p.src).join(', ') || `${pictures.length} pictures`);
      }
      await page.close();
    }
  }

  // The stage on a phone. Scrolled 900 px, its top is still at the top of the screen; with
  // the rule that holds it there taken out, it has gone up with the page.
  {
    const page = await newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await page.goto(`${origin}/cartridges.html`);
    await studioReady(page);
    const box = async () => { await page.evaluate(() => window.scrollTo(0, 900)); return page.evaluate(() => { const r = document.querySelector('#stage-frame').getBoundingClientRect(); return { top: Math.round(r.top), tall: Math.round(r.height), moved: Math.round(window.scrollY) }; }); };
    const held = await box();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addStyleTag({ content: '.studio .stage-frame { position: relative !important; }' });
    const loose = await box();
    // The page has to have scrolled (a page too short to scroll holds everything), and the
    // stage has to be a picture's height and leave room under it for the controls.
    check('on a phone the stage stays on screen while the controls scroll', held.moved >= 800 && held.top >= 0 && held.top <= 4 && held.tall >= 150 && held.tall <= 400 && loose.top < -200,
      `scrolled ${held.moved} px: top ${held.top} px and ${held.tall} px tall held, top ${loose.top} px without the rule`);
    await page.close();
  }

  // Nothing on the Studio offers to send a cartridge to a Lamp: nothing can receive one yet
  // (PLAN 34a-9s-2). Read with the hardware drawer open, since a button in a shut drawer is
  // not on show either; the drawer's own dials are, so the reader is seen to see.
  {
    const page = await newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${origin}/cartridges.html`);
    await studioReady(page);
    await page.click('#hardware > summary');
    const shown = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null && e.getBoundingClientRect().height > 0; }, sel);
    // By its id, and by what it says: a second button under another id that offers to push or
    // send to a Lamp is the same promise.
    const offers = await page.evaluate(() => [...document.querySelectorAll('button, .btn, input[type="button"], input[type="submit"]')]
      .filter((e) => e.offsetParent !== null && /\b(push|send)\b/i.test(`${e.textContent} ${e.value || ''} ${e.getAttribute('aria-label') || ''}`)).map((e) => e.id || e.textContent.trim()));
    const buttons = await page.evaluate(() => [...document.querySelectorAll('button')].filter((e) => e.offsetParent !== null).length);
    check('the Studio shows its hardware dials when asked, and no Push to Lamp', await shown('#hw-pulse-knob') && !(await shown('#push-lamp-btn')) && !(await shown('#lamp-host')) && offers.length === 0 && buttons >= 10,
      offers.length ? `offers: ${offers.join(', ')}` : `${buttons} buttons on show, none offers to push or send`);
    await page.close();
  }

  // The printed example, through the Open door, and the links between the two pages at each
  // of the three addresses a visitor can arrive by.
  {
    const page = await newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${origin}/latest/developers.html`);
    await page.click('[data-cg-dev-studio]');
    await studioReady(page);
    check('under /latest/ the developer page\'s button opens the Studio there, and it runs', new URL(page.url()).pathname === '/latest/cartridges.html', page.url().slice(origin.length));

    await open(page, printed);
    await page.waitForFunction(() => document.querySelector('#look-bar')?.textContent.includes('Violet'), null, { timeout: 15000 });
    const state = await page.evaluate(() => document.querySelector('#status-pill').dataset.state);
    // The tint the example sets is #8b5cf6: blue 2.7 times its green, red 1.5 times. The rings
    // are that tint dimmed, so the lit part keeps those ratios; the bars sit under them. Rings
    // on a dark ground light a part of the stage, measured at 16%: a stage lit all over is a
    // flat fill of the tint, which is not the picture the page prints.
    const lit = await stageColour(page);
    check('the printed cartridge opens in the Studio and draws violet rings', state === 'ok' && lit.lit >= 10 && lit.lit <= 60 && lit.b >= 2 * lit.g && lit.r >= 1.25 * lit.g && lit.g > 0,
      `status ${state}, ${lit.lit}% of the stage lit, its mean colour ${lit.r} ${lit.g} ${lit.b}`);
    await open(page, { ...printed, id: 'all-black', name: 'All Black', looks: [{ id: 'night', name: 'Night', values: {} }], code: printed.code.replace(/fragColor = [^;]+;/, 'fragColor = vec4(0.0, 0.0, 0.0, 1.0);') });
    await page.waitForFunction(() => document.querySelector('#look-bar')?.textContent.includes('Night'), null, { timeout: 15000 });
    const dark = await stageColour(page);
    check('a cartridge that paints black reads as black', dark.lit === 0, `${dark.lit}% lit`);
    await open(page, { ...printed, id: 'all-violet', name: 'All Violet', looks: [{ id: 'flat', name: 'Flat', values: {} }], code: printed.code.replace(/fragColor = [^;]+;/, 'fragColor = vec4(0.545, 0.361, 0.965, 1.0);') });
    await page.waitForFunction(() => document.querySelector('#look-bar')?.textContent.includes('Flat'), null, { timeout: 15000 });
    const flat = await stageColour(page);
    check('a cartridge that fills the stage with the tint reads as a fill, not as rings', flat.lit > 60, `${flat.lit}% lit`);

    await page.click('[data-cg-studio-dev]');
    await page.waitForURL('**/developers.html');
    check('the Studio\'s link back arrives at the developer page under /latest/', new URL(page.url()).pathname === '/latest/developers.html');
    await page.goto(`${origin}/developers`);
    const heading = await page.textContent('h1');
    await page.click('[data-cg-dev-studio]');
    await studioReady(page);
    check('the short address /developers serves the page, and its button opens the Studio', /Build a visual/.test(heading) && new URL(page.url()).pathname === '/cartridges.html' && page.errors.length === 0, page.errors[0] || page.url().slice(origin.length));
    await page.close();
  }
} catch (e) {
  check('the page part ran to its end', false, String(e).split('\n')[0]);
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
