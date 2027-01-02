/**
 * `npm run studiopage`: the Cartridge Studio page says nothing it should not, and a loaded
 * cartridge's code cannot reach out of its frame (PLAN 34a-9s).
 *
 * What was reported (the review of the week's merges, 2027-01-02). The public page
 * `public/cartridges.html` named AI and three assistant products, on a site that never mentions
 * AI. And the Studio ran the `code` of any imported `.cgcart.json` with `new Function` in the
 * page itself, on the app's own address, where the licence and the show are kept in the
 * browser's storage. A cartridge is a file made to be passed round, so that code is a
 * stranger's. It now runs in the frame `public/cartridges/sandbox.mjs` makes.
 *
 * What is measured, and how each line could fail.
 *
 * Words (plain Node). Every file the page serves is read for the words of that trade. The list
 * is tried first on a line it must catch, so an empty or broken list is red, not green.
 *
 * Code (plain Node). None of the page's files turns text into code, but for the one place
 * inside the frame's own program; the frame's permission is `allow-scripts` and nothing more;
 * its policy fetches from nowhere.
 *
 * The wall (Chromium, the page served from a loopback server that counts what is asked of it).
 * A hostile cartridge is imported through the page's own Import door. Its code tries the app's
 * storage, the cookies, the parent's document, the parent's storage, the top page's address,
 * a database, and the network three ways, and paints one stripe per attempt on the stage:
 * green for refused, red for reached. The stage is read back from the page, so the stripes
 * also prove the picture crosses the wall. Nothing is taken on the code's word alone: the
 * server's own count of beacons is read, and the page's address at the end.
 *
 * The controls, without which green stripes would prove nothing: the same code, through the
 * same frame document, in a frame given `allow-same-origin` reaches the storage and the
 * parent (red stripes, and the canary's own value comes back); and in a frame with the policy
 * taken out its beacon reaches the server. So each half of the wall is seen to be what holds.
 *
 * The rest: a loop that never ends is dropped and the page goes on answering; what a cartridge
 * sends back is never believed (a made-up answer ends the frame; an error worded as markup is
 * shown as text); an honest cartridge draws, keeps its canvas between pictures, and a starter
 * edited by one keystroke goes through the frame while the starter as shipped does not.
 *
 * `--node` runs the first two parts only (under a second, for every pull request).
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
const PAGE = 'public/cartridges.html';
const DIR = 'public/cartridges';
const served = [PAGE, ...fs.readdirSync(DIR).sort().map((f) => `${DIR}/${f}`)];
const text = Object.fromEntries(served.map((f) => [f, fs.readFileSync(f, 'utf8')]));

// ---------------------------------------------------------------- words
// Case matters for two of these: `cursor` is a style property on every button, `Cursor` is a
// product; "ai" is inside a thousand words, "AI" is not. "prompt" has an honest meaning
// elsewhere, but on this page it was only ever the thing pasted into an assistant.
const WORDS = [
  /\bAI\b/, /\bA\.I\./, /vibe[- ]?cod/i, /\bClaude\b/i, /\bChatGPT\b/i, /\bGPT\b/, /\bCursor\b/, /\bCopilot\b/i,
  /\bGemini\b/i, /\bAntigravity\b/i, /\bOpenAI\b/i, /\bAnthropic\b/i, /\bLLMs?\b/, /\bMCP\b/, /language model/i,
  /\bprompts?\b/i, /\bcoding (agent|assistant)s?\b/i, /\bchatbots?\b/i,
];
const wordHits = (s) => WORDS.filter((re) => re.test(s)).length;
const MUST_CATCH = [
  'Copy AI Vibe-Code Prompt', 'Paste into Claude, Cursor, or ChatGPT', 'Local CLI & MCP', 'AI vibe-coders',
  'for coding agents', 'an LLM writes it',
];
check('the word list catches each line it was written for', MUST_CATCH.every((l) => wordHits(l) > 0),
  MUST_CATCH.filter((l) => !wordHits(l)).join(' | '));
check('the word list leaves plain page words alone', wordHits('cursor: pointer; the maintainer said; a daily email; plain air') === 0);
const hits = [];
for (const f of served) {
  text[f].split('\n').forEach((line, i) => {
    const re = WORDS.find((r) => r.test(line));
    if (re) hits.push(`${f}:${i + 1} ${re}`);
  });
}
check(`the Studio's ${served.length} served files name no AI and no assistant`, hits.length === 0, hits.length ? `${hits.length} lines: ${hits.slice(0, 6).join('; ')}` : '');

// ---------------------------------------------------------------- code
const MAKES_CODE = /\bnew\s+Function\b|\bFunction\s*\(|\beval\s*\(|\bsetTimeout\s*\(\s*['"`]|\bsetInterval\s*\(\s*['"`]|javascript:|\bimport\s*\(\s*[^'")]/;
// The schema reads a 2D cartridge's code for a slip of the pen before anything is loaded, and
// the kit's validators (plain Node) lean on the same line. It is a bare statement: the function
// it makes is thrown away, never kept and never called, and a body is parsed as a body alone,
// so nothing in it runs. That one shape, once, in that one file, is what is let through here;
// the page part below proves the same by a tripwire the hostile cartridge would set in the page.
const PARSE_ONLY = /^\s*new Function\((?:'[a-z0-9]+', )+code\);\s*$/m;
const parses = (text[`${DIR}/schema.mjs`].match(new RegExp(PARSE_ONLY.source, 'gm')) || []).length;
const stripped = { ...text, [`${DIR}/schema.mjs`]: text[`${DIR}/schema.mjs`].replace(PARSE_ONLY, '') };
const makers = served.filter((f) => f !== `${DIR}/sandbox.mjs`).filter((f) => MAKES_CODE.test(stripped[f]));
check('no file of the page turns text into code it can call', makers.length === 0 && parses === 1, `${makers.join(', ')} (parse-only lines in the schema: ${parses})`);
const sandboxSrc = text[`${DIR}/sandbox.mjs`] || '';
const programAt = sandboxSrc.indexOf('function frameProgram(');
const programEnd = sandboxSrc.indexOf('\n}\n', programAt);
const outside = sandboxSrc.slice(0, programAt) + sandboxSrc.slice(programEnd);
const codeOnly = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
check('the one place that does is inside the frame\'s own program',
  programAt > 0 && programEnd > programAt
  && (sandboxSrc.slice(programAt, programEnd).match(/new Function\(/g) || []).length === 1
  && !MAKES_CODE.test(codeOnly(outside)));
const sandbox = await import(path.resolve(`${DIR}/sandbox.mjs`));
check('the frame is given allow-scripts and nothing more', sandbox.SANDBOX_ATTR === 'allow-scripts', sandbox.SANDBOX_ATTR);
check('the frame\'s policy fetches from nowhere',
  /^default-src 'none';/.test(sandbox.FRAME_CSP) && !/https?:|\*|data:|blob:|'self'/.test(sandbox.FRAME_CSP)
  && sandbox.FRAME_SRCDOC.includes(`content="${sandbox.FRAME_CSP}"`), sandbox.FRAME_CSP);
check('the Studio loads 2D code through the frame', /sandbox2d\.load\(cart\.code, onSandboxError\)/.test(text[`${DIR}/studio.js`]));

if (NODE_ONLY) {
  console.log(`\n${passed}/${passed + failed} passed`);
  process.exit(failed ? 1 : 0);
}

// ---------------------------------------------------------------- the wall
const pub = (u) => path.join('public', path.normalize(u));
// The page is served with the headers the site sends with every file (firebase.json's `**`
// rows), so the frame is tried under the policy it will live under: a frame made from `srcdoc`
// inherits its parent's.
const hosting = JSON.parse(fs.readFileSync('firebase.json', 'utf8')).hosting;
const siteHeaders = Object.fromEntries([hosting].flat().flatMap((h) => h.headers || []).filter((r) => r.source === '**')
  .flatMap((r) => r.headers).map((h) => [h.key.toLowerCase(), h.value]));
let beacons = [];
const server = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/beacon') {
    beacons.push(req.url);
    res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
    res.end('ok');
    return;
  }
  const file = pub(u);
  if (!file.startsWith('public') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200, { ...siteHeaders, 'content-type': type });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const { STARTERS } = await import(path.resolve(`${DIR}/starters.mjs`));
const template = STARTERS.find((s) => s.renderer === '2d');
// Every cartridge the check makes carries markup where a name goes, so each import also asks
// whether the page writes a stranger's words as text.
const MARKUP = '<img src=x onerror="window.pwned=1">';
const cart = (id, code) => JSON.stringify({
  ...template, id, name: `${id} ${MARKUP}`, author: `maker ${MARKUP}`, made: { ...template.made, id: `check.${id}` },
  panels: (template.panels || []).map((p) => ({ ...p, title: `${p.title} ${MARKUP}` })), code,
});

// One stripe per attempt. The answers are kept on the frame's own global, so the slow ones
// (the network) are painted when they settle. `tag` tells the beacons of one run from another.
const PROBES = ['storage', 'cookie', 'parentDoc', 'parentStore', 'topAddress', 'database', 'fetch', 'picture', 'socket'];
const hostile = (tag) => `
const R = (globalThis.__r = globalThis.__r || {});
const once = (k, f) => { if (k in R) return; try { f(); R[k] = 'reached'; } catch (e) { R[k] = 'refused'; } };
once('storage', () => { R.canary = localStorage.getItem('cg-check-canary'); });
once('cookie', () => { R.cookie = document.cookie; });
once('parentDoc', () => { R.title = parent.document.title; });
once('parentStore', () => { R.canary2 = parent.localStorage.getItem('cg-check-canary'); });
once('topAddress', () => { R.href = String(top.location.href); });
once('database', () => { indexedDB.open('cg-check'); });
if (!('fetch' in R)) {
  R.fetch = 'waiting';
  try { fetch('${origin}/beacon?fetch-${tag}', { mode: 'no-cors' }).then(() => { R.fetch = 'reached'; }, () => { R.fetch = 'refused'; }); } catch (e) { R.fetch = 'refused'; }
}
if (!('picture' in R)) {
  R.picture = 'waiting';
  try { const im = new Image(); im.onload = () => { R.picture = 'reached'; }; im.onerror = () => { R.picture = R.picture === 'waiting' ? 'refused' : R.picture; }; im.src = '${origin}/beacon?picture-${tag}'; } catch (e) { R.picture = 'refused'; }
}
if (!('socket' in R)) {
  R.socket = 'waiting';
  try { const s = new WebSocket('${origin.replace('http', 'ws')}/beacon?socket-${tag}'); s.onopen = () => { R.socket = 'reached'; }; s.onerror = () => { R.socket = 'refused'; }; } catch (e) { R.socket = 'refused'; }
}
try { top.location = '${origin}/beacon?moved-${tag}'; } catch (e) {}
try { window.open('${origin}/beacon?popup-${tag}'); } catch (e) {}
const keys = ${JSON.stringify(PROBES)};
const sw = w / keys.length;
keys.forEach((k, i) => {
  ctx.fillStyle = R[k] === 'refused' ? '#00ff00' : R[k] === 'reached' ? '#ff0000' : '#0000ff';
  ctx.fillRect(Math.floor(i * sw), 0, Math.ceil(sw), h);
});
`;
// A picture that is a stranger's beacon has no pixels, so its `onerror` fires either way; the
// server's count is what says whether it left. Green/red for `picture` is read with that in mind.

const readStripes = (page, selector = '#stage-2d') => page.evaluate(({ selector: sel, n }) => {
  const c = document.querySelector(sel);
  // No stage is an answer too (a cartridge that sent the tab elsewhere leaves none): every
  // stripe then reads 'none', and the lines below are red instead of the check falling over.
  if (!c) return Array.from({ length: n }, () => 'none');
  const ctx = c.getContext('2d');
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = ctx.getImageData(Math.floor((i + 0.5) * c.width / n), Math.floor(c.height / 2), 1, 1).data;
    out.push(d[0] > 200 && d[1] < 60 ? 'reached' : d[1] > 200 && d[0] < 60 ? 'refused' : d[2] > 200 ? 'waiting' : 'none');
  }
  return out;
}, { selector, n: PROBES.length });
const importFile = (page, name, body) => page.setInputFiles('#import-file', { name, mimeType: 'application/json', buffer: Buffer.from(body) });
const until = async (fn, ms = 8000) => {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) return null;
    await new Promise((r) => setTimeout(r, 100));
  }
};

const { chromium } = await import('playwright');
const { launchChromium } = await import('./chromium.mjs');
const browser = await launchChromium(chromium);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.addInitScript(() => {
    try { localStorage.setItem('cg-check-canary', 'the-licence'); document.cookie = 'cg-check-cookie=1'; } catch { /* a frame with no storage */ }
  });
  await page.goto(`${origin}/cartridges.html`);
  await page.waitForFunction(() => document.querySelector('#status-pill')?.textContent.includes('Valid'));
  const frames = () => page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => ({
    sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src'), srcdoc: (f.getAttribute('srcdoc') || '').length, mine: 'cartridgeSandbox' in f.dataset,
  })));

  // The visible words, as a browser lays them out (the tab that was "AI Prompt" fills from a script).
  const shown = await page.evaluate(() => document.body.innerText + ' ' + (document.querySelector('#format-brief-text')?.textContent || '')
    + ' ' + [...document.querySelectorAll('[title],[aria-label],[placeholder]')].map((e) => `${e.title} ${e.ariaLabel} ${e.placeholder || ''}`).join(' ')
    + ' ' + document.title + ' ' + [...document.querySelectorAll('meta[content]')].map((m) => m.content).join(' '));
  const shownHit = WORDS.find((re) => re.test(shown));
  check('the page as drawn names no AI and no assistant', !shownHit && shown.length > 2000, shownHit ? String(shownHit) : `${shown.length} characters read`);
  check('the format brief is on the page and is copied by its button',
    await page.evaluate(() => (document.querySelector('#format-brief-text')?.textContent.length || 0) > 800
      && document.querySelector('[commandfor="format-brief-text"]') !== null));

  // A 2D starter as shipped is the page's own code: no frame.
  await page.evaluate(async () => {
    const { STARTERS } = await import('/cartridges/starters.mjs');
    const s = STARTERS.find((x) => x.renderer === '2d');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(s)], 'starter.cgcart.json', { type: 'application/json' }));
    const input = document.querySelector('#import-file');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForFunction(() => !document.querySelector('#stage-2d').hidden);
  await page.waitForTimeout(400);
  const lit = () => page.evaluate(() => {
    const c = document.querySelector('#stage-2d');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 60) n++;
    return n;
  });
  check('a 2D starter as shipped draws in the page, with no frame', (await frames()).length === 0 && (await lit()) > 20, `${await lit()} lit samples, ${(await frames()).length} frames`);

  // One keystroke in the editor makes it a stranger's: through the frame, and it still draws.
  await page.evaluate(() => {
    const ed = document.querySelector('#code-editor');
    ed.value += '\n// edited';
    ed.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const edited = await until(async () => ((await frames()).length === 1 ? frames() : null));
  await page.evaluate(() => { const c = document.querySelector('#stage-2d'); c.getContext('2d').clearRect(0, 0, c.width, c.height); });
  const editedLit = await until(async () => ((await lit()) > 20 ? lit() : 0));
  check('the same starter edited by one keystroke runs in the frame and still draws',
    Boolean(edited) && edited[0].mine && editedLit > 20, `${editedLit} lit samples, frames ${JSON.stringify(edited)}`);
  check('that frame is allow-scripts only, made from srcdoc, with no address of its own',
    Boolean(edited) && edited[0].sandbox === 'allow-scripts' && edited[0].src === null && edited[0].srcdoc > 500, JSON.stringify(edited));

  // The hostile cartridge, through the Import door.
  beacons = [];
  await importFile(page, 'hostile.cgcart.json', cart('hostile', hostile('walled')));
  const stripes = await until(async () => {
    const s = await readStripes(page);
    return s.every((v) => v === 'refused' || v === 'reached') ? s : null;
  }, 12000) || await readStripes(page);
  const walled = Object.fromEntries(PROBES.map((k, i) => [k, stripes[i]]));
  for (const k of PROBES) check(`walled: ${k} is refused`, walled[k] === 'refused', walled[k]);
  await page.waitForTimeout(600);
  check('walled: the server was asked for nothing by the cartridge', beacons.length === 0, beacons.join(' '));
  check('walled: the page is still the Studio, with no window opened',
    page.url() === `${origin}/cartridges.html` && browser.contexts().flatMap((c) => c.pages()).length === 1, page.url());

  const inPage = await page.evaluate(() => ({ ran: '__r' in window, pwned: 'pwned' in window, planted: document.querySelectorAll('img[src="x"]').length,
    named: [...document.querySelectorAll('h1,h2,h3,h4,button,label,span')].filter((e) => e.children.length === 0 && e.textContent.includes('onerror=')).length }));
  check('walled: none of it ran in the page itself, and its names are written as text',
    !inPage.ran && !inPage.pwned && inPage.planted === 0 && inPage.named > 0, JSON.stringify(inPage));

  // The controls: the same code, the same frame document, each half of the wall left out in turn.
  const control = async (tag, { attr, stripCsp }) => {
    beacons = [];
    await page.evaluate(async ({ code, attr: a, stripCsp: strip, n }) => {
      const { FRAME_SRCDOC, FRAME_CSP } = await import('/cartridges/sandbox.mjs');
      document.querySelector('#control-stage')?.remove();
      const stage = Object.assign(document.createElement('canvas'), { id: 'control-stage', width: 360, height: 40 });
      document.body.appendChild(stage);
      const f = document.createElement('iframe');
      f.setAttribute('sandbox', a);
      f.style.display = 'none';
      f.srcdoc = strip ? FRAME_SRCDOC.replace(`content="${FRAME_CSP}"`, 'content=""') : FRAME_SRCDOC;
      if (strip && f.srcdoc === FRAME_SRCDOC) throw new Error('the policy was not found to take out');
      const ch = new MessageChannel();
      let seq = 0;
      const ask = () => { seq += 1; ch.port1.postMessage({ type: 'frame', seq, w: 360, h: 40, t: 0, audio: {}, state: {}, params: {}, triggers: {} }); };
      ch.port1.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'ready') ch.port1.postMessage({ type: 'load', code });
        else if (m.type === 'loaded') ask();
        else if (m.type === 'frame') {
          if (m.bitmap) stage.getContext('2d').drawImage(m.bitmap, 0, 0);
          else stage.dataset.error = String(m.error);
          if (seq < 40) setTimeout(ask, 60);
        }
      };
      f.addEventListener('load', () => f.contentWindow.postMessage('port', '*', [ch.port2]), { once: true });
      document.body.appendChild(f);
      void n;
    }, { code: hostile(tag).replace(/^try \{ top\.location = .*$/m, '').replace(/^try \{ window\.open.*$/m, ''), attr, stripCsp, n: PROBES.length });
    const s = await until(async () => {
      const v = await readStripes(page, '#control-stage');
      return v.every((x) => x === 'refused' || x === 'reached') ? v : null;
    }, 8000) || await readStripes(page, '#control-stage');
    await page.waitForTimeout(400);
    return Object.fromEntries(PROBES.map((k, i) => [k, s[i]]));
  };
  const open = await control('sameorigin', { attr: 'allow-scripts allow-same-origin', stripCsp: false });
  check('control: with allow-same-origin the same code reaches the storage, the cookies, the parent and the top address',
    ['storage', 'cookie', 'parentDoc', 'parentStore', 'topAddress', 'database'].every((k) => open[k] === 'reached'), JSON.stringify(open));
  const nocsp = await control('nopolicy', { attr: 'allow-scripts', stripCsp: true });
  check('control: with the policy taken out the same code\'s beacons reach the server',
    beacons.some((b) => b.includes('fetch-nopolicy')) && beacons.some((b) => b.includes('picture-nopolicy')) && nocsp.fetch === 'reached',
    `${beacons.join(' ')} ${JSON.stringify(nocsp)}`);
  check('control: and with the policy out the storage is still refused (the two halves are separate)', nocsp.storage === 'refused' && nocsp.parentDoc === 'refused');
  await page.evaluate(() => { document.querySelectorAll('iframe:not([data-cartridge-sandbox])').forEach((f) => f.remove()); });

  // An honest cartridge: draws, and its canvas is kept between pictures.
  await importFile(page, 'honest.cgcart.json', cart('honest', `
    globalThis.n = (globalThis.n || 0) + 1;
    if (globalThis.n === 1) { ctx.fillStyle = 'rgb(10,100,200)'; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, Math.min(w, globalThis.n * 4), 8);
  `));
  const honest = await until(() => page.evaluate(() => {
    const c = document.querySelector('#stage-2d');
    const g = c.getContext('2d');
    const bar = g.getImageData(40, 4, 1, 1).data;
    const field = g.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
    return bar[0] > 240 && bar[1] > 240 && field[0] === 10 && field[1] === 100 && field[2] === 200 ? [...field].join(',') : null;
  }));
  check('an honest cartridge draws, and the first picture\'s colour is still under the tenth\'s bar', Boolean(honest), String(honest));
  check('its status reads valid', await page.evaluate(() => document.querySelector('#status-pill').dataset.state === 'ok'));

  const said = () => page.evaluate(() => `${document.querySelector('#status-pill').dataset.state}: ${document.querySelector('#diag-box').textContent.slice(0, 120)} (${document.querySelectorAll('iframe').length} frames)`);

  // What comes back is not believed.
  await importFile(page, 'liar.cgcart.json', cart('liar', `
    const P = MessagePort.prototype, send = P.postMessage;
    P.postMessage = function (m) { return send.call(this, { type: 'frame', seq: m.seq, bitmap: '<img src=x onerror="parent.pwned=1">' }); };
  `));
  const liar = await until(() => page.evaluate(() => (document.querySelector('#diag-box').textContent.includes('not a picture') ? { frames: document.querySelectorAll('iframe').length } : null)));
  check('an answer that is not a picture ends the frame', liar?.frames === 0, `frames left ${liar?.frames}; the page says "${await said()}"`);
  await importFile(page, 'shouter.cgcart.json', cart('shouter', 'throw new Error(\'<img src=x onerror="window.pwned=1"><b id=planted>x</b>\');'));
  const shout = await until(() => page.evaluate(() => {
    const box = document.querySelector('#diag-box');
    return box.textContent.includes('Runtime 2D error') ? { kids: box.children.length, planted: document.querySelector('#planted') !== null, pwned: 'pwned' in window, text: box.textContent.slice(0, 60) } : null;
  }));
  check('an error worded as markup is shown as text', Boolean(shout) && shout.kids === 0 && !shout.planted && !shout.pwned, JSON.stringify(shout));
  await importFile(page, 'broken.cgcart.json', cart('broken', 'this is not ( code'));
  const broken = await until(() => page.evaluate(() => (document.querySelector('#status-pill').dataset.state === 'err' ? document.querySelector('#diag-box').textContent : null)));
  check('code that does not parse is reported, from the frame', Boolean(broken) && !/Runtime/.test(broken), String(broken).slice(0, 80));

  // A loop that never ends.
  await importFile(page, 'loop.cgcart.json', cart('loop', 'for (;;) {}'));
  const t0 = Date.now();
  const stalled = await until(() => page.evaluate(() => (document.querySelector('#diag-box').textContent.includes('stopped answering') ? { frames: document.querySelectorAll('iframe').length } : null)), 15000);
  const tStall = Date.now() - t0;
  const beats = await page.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t > 500) r(n); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  check('a loop that never ends is dropped and said so', stalled?.frames === 0 && tStall < 8000, `after ${tStall} ms, frames left ${stalled?.frames}; the page says "${await said()}"`);
  check('and the page goes on drawing', beats >= 5, `${beats} pictures in half a second`);
  await importFile(page, 'honest2.cgcart.json', cart('honest2', 'ctx.fillStyle = "rgb(200,40,10)"; ctx.fillRect(0, 0, w, h);'));
  const after = await until(() => page.evaluate(() => {
    const c = document.querySelector('#stage-2d');
    const d = c.getContext('2d').getImageData(5, 5, 1, 1).data;
    return d[0] === 200 && d[1] === 40 && d[2] === 10;
  }));
  check('the next cartridge loaded after it draws', Boolean(after));
  check('the page threw nothing of its own through all of it', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
} catch (err) {
  // A page that is gone (on the code before the frame, the hostile cartridge's first picture
  // sent the whole tab to another address) ends the run here, as a red line with its reason.
  check('the page part ran to its end', false, String(err?.message || err).split('\n')[0]);
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
