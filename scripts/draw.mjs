#!/usr/bin/env node
/**
 * Draw: the remote's whole screen as the wall's pad (PLAN §8-draw, the Desk v2
 * design's #3c phone and #3d iPad; src/components/DrawScreen.tsx).
 *
 *   npm run draw                 # builds, then about half a minute
 *   npm run draw -- --head       # watch it
 *
 * A real show server (server/remote-server.js) and a stand-in laptop on its
 * relay, which answers with a state and writes down every message the remote
 * sends: so what is judged is what reaches the laptop, not what the remote
 * drew. No plate is needed, so this runs in the Measure job.
 *
 *   opens on Draw   the remote's first screen is Draw, linked, on a phone and
 *                   an iPad, and nothing spills past the screen's edge
 *   the wall        the dashed frame is 16:9 and inside the pad; a touch is
 *                   placed in that frame (its middle is 0.5, 0.5; y up), and
 *                   a touch outside it lands on its edge. The control: the
 *                   old full pad stretched the wall over the whole pad, which
 *                   puts a touch 40 px above the frame at y ≈ 0.6, not 1
 *   the rails       every dye, tile and button is the design's touch size, and
 *                   the dye rail, the tool rail and the bottom bar overlap
 *                   nothing (on the phone, in its portrait and on its side)
 *   the tools       the tiles are the phone layout's tools, named and in its
 *                   order (55-8, read from PhoneStage.tsx so the two cannot
 *                   drift apart); each tile sends its own pad message; a dye
 *                   picked is sent and rides the next drop; the bottle (iPad)
 *   Amount          2× doubles what a touch lays and 0.1× is the floor; the
 *                   value read against the same touch at 1×
 *   rings           a held finger draws a ring and two fingers two, counted in
 *                   the header; a lifted one leaves none
 *   buttons         Clear, Freeze (pause, then play once the laptop says it
 *                   stopped), Blackout the widest on the thumb row (55-8),
 *                   tapped once one toggle, held two (dark while held), and on
 *                   a dark wall a tap brings it up; Randomise is not on Draw
 *                   but in Controls' Motion, and still sends lucky
 *   the layer       with two plates on the laptop, the phone's L tile and the
 *                   iPad's segmented row move the next touch to plate 2
 *   Controls        one tap away, its sections named as the phone's dock
 *                   names its sheets (55-8), remembered across a reload (a Gig
 *                   remote stays one), and its Draw button comes back
 *   wrong key       Draw says so, in the frame, rather than a silent pad
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { launchChromium, port } from './chromium.mjs';
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { DEFAULT_LIQUID_TYPES } from '../src/bottles.ts';
import { PALETTE } from '../src/constants.ts';
import { VORTEX_ON_HOLD } from '../src/lib/vortexHold.ts';

const PORT = port(4197, 'DRAW_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;
const HEADED = process.argv.includes('--head');
/** `-- --shots <dir>`: a picture of each screen, for the PR. */
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const shoot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

let failed = 0, total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
/**
 * What the phone layout names (PLAN 55-8): the remote's tool tiles and its
 * Controls sections are to read as the phone's own, so a player who learned one
 * knows the other. They are read from `PhoneStage.tsx` itself rather than
 * written out here a second time: a fixed list in this file would pass while
 * the phone moved on without the remote, which is the drift 55-8 closed. Rings
 * is out while Vortex Rings is on hold, as both screens leave it out.
 */
const PHONE_SRC = readFileSync(new URL('../src/components/phone/PhoneStage.tsx', import.meta.url), 'utf8');
// A list it cannot find, or find the end of, throws: an empty list here would let the checks
// below compare the remote against nothing and pass.
const phoneList = (start) => {
  const from = PHONE_SRC.indexOf(start);
  // The list ends at the first line that opens with its closing bracket (`];` or `] as const;`).
  const to = from < 0 ? -1 : PHONE_SRC.indexOf('\n]', from);
  if (from < 0 || to < 0) throw new Error(`draw: ${start} not found in PhoneStage.tsx`);
  const got = [...PHONE_SRC.slice(from, to).matchAll(/(?:label: |\[\s*'[a-z]+',\s*)'([^']+)'/g)].map(m => m[1]);
  if (!got.length) throw new Error(`draw: no labels read from ${start} in PhoneStage.tsx`);
  return got;
};
const PHONE_TOOLS = phoneList('const ALL_TOOLS').filter(l => !(VORTEX_ON_HOLD && l === 'Rings'));
const PHONE_SHEETS = phoneList('const DOCK_SHEETS');

const near = (a, b, tol = 0.02) => typeof a === 'number' && Math.abs(a - b) <= tol;

const server = spawn(process.execPath, ['server/remote-server.js'], {
  env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
  let said = '';
  server.stdout.on('data', d => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', d => { said += String(d); });
  server.on('exit', c => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
});

// The stand-in laptop: the display end of the relay.
const heard = [];
// The display role takes the relay's own display key (PLAN 14m), which the
// relay gives only to the machine it runs on, as the laptop's page asks for it.
const DISPLAY_KEY = (await (await fetch(`http://127.0.0.1:${PORT}/remote-info.json`)).json()).displayKey;
const laptop = new WebSocket(`ws://127.0.0.1:${PORT}/remote-ws`);
let snapshot = { settings: { ...DEFAULT_SETTINGS, layerCount: 1 }, activePresetId: 'classic', isActive: true, isAutomated: false, overlaysVisible: true, blackout: false };
const sendState = () => laptop.send(JSON.stringify({ type: 'state', state: snapshot }));
await new Promise((resolve, reject) => { laptop.once('open', resolve); laptop.once('error', reject); });
laptop.send(JSON.stringify({ type: 'hello', role: 'display', key: DISPLAY_KEY }));
sendState();
laptop.on('message', (raw) => {
  const m = JSON.parse(String(raw));
  if (m.type === 'request-state') { sendState(); return; }
  heard.push(m);
});
const setState = (patch) => { snapshot = { ...snapshot, ...patch, settings: { ...snapshot.settings, ...(patch.settings ?? {}) } }; sendState(); };
const wait = (ms) => new Promise(r => setTimeout(r, ms));
/** What the remote sent while `fn` ran, after the relay has carried it. */
const during = async (fn, settle = 300) => {
  const n = heard.length;
  await fn();
  await wait(settle);
  return heard.slice(n);
};

const browser = await launchChromium(chromium, { headless: !HEADED });
const errors = [];

async function device(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', e => errors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  // Fingers by hand: Playwright's tap is down-and-up at once, and a ring, a
  // hold and a drag need a finger that stays.
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 0.5 })),
  });
  const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };
  const box = async (id) => page.getByTestId(id).first().boundingBox();
  const tap = async (id) => { const b = await box(id); await tapAt(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(60); };
  return { ctx, page, touch, tapAt, box, tap };
}
const linked = async (page) => {
  for (let t = 0; t < 10_000; t += 200) {
    if (await page.locator('[data-testid="remote-draw"][data-linked="true"]').count()) return true;
    await page.waitForTimeout(200);
  }
  return false;
};
/** Every box of these test ids, for overlap and size checks. */
const boxes = (page, sel) => page.$$eval(sel, els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, id: e.dataset.testid }; }));
const overlap = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
const spills = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/**
 * How much of the look's name the link banner really shows (47f-8). Reading the
 * banner's innerText cannot tell: a name cut to nothing by `truncate` is still
 * all there in the text, which is how "phone: it names the look" stayed green
 * while the upright phone showed nine pixels of it. So measure the box: how wide
 * the name is, how wide it wants to be, and what it cost in banner height.
 */
const lookName = (page) => page.evaluate(() => {
  const name = document.querySelector('[data-testid="remote-look-name"]');
  const address = document.querySelector('[data-testid="remote-desk-address"]');
  const banner = document.querySelector('[data-testid="remote-link-banner"]');
  return { shows: name?.clientWidth ?? 0, needs: name?.scrollWidth ?? 0, address: address?.clientWidth ?? 0, height: banner?.getBoundingClientRect().height ?? 0 };
});
const readName = (n) => `name ${n.shows} of ${n.needs} px, address ${n.address} px, banner ${n.height.toFixed(0)} px tall`;

/** The wall's frame, and a point in it in the plate's own terms (y up). */
const wallPoint = (w, fx, fy) => [w.x + fx * w.width, w.y + (1 - fy) * w.height];

async function wallChecks(d, label) {
  const w = await d.box('draw-wall');
  const pad = await d.box('remote-pad');
  check(`${label}: the wall's frame is 16:9`, near(w.width / w.height, 16 / 9, 0.02), `${w.width.toFixed(0)}×${w.height.toFixed(0)}`);
  check(`${label}: and inside the pad`, w.x >= pad.x - 0.5 && w.y >= pad.y - 0.5 && w.x + w.width <= pad.x + pad.width + 0.5 && w.y + w.height <= pad.y + pad.height + 0.5,
    `wall ${JSON.stringify(w)} pad ${JSON.stringify(pad)}`);
  const vw = await d.page.evaluate(() => window.innerWidth);
  check(`${label}: nothing spills past the screen's side`, (await spills(d.page)) <= 0 && w.x + w.width <= vw + 0.5);
  return w;
}

// ── The phone, #3c ──────────────────────────────────────────────────
{
  const d = await device(390, 844);
  const { page } = d;
  await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  check('phone: the remote opens on Draw', await page.getByTestId('remote-draw').isVisible().catch(() => false) && !(await page.getByTestId('remote-main').count()));
  check('phone: and is linked', await linked(page));
  check('phone: the phone layout', (await page.getByTestId('remote-draw').getAttribute('data-layout')) === 'phone');
  check('phone: it names the look', (await page.getByTestId('draw-linked').innerText()).includes('Lava Pop'), await page.getByTestId('draw-linked').innerText());
  // 54 is the banner as it was: Retry's 44 and the padding and border round it.
  const upright = await lookName(page);
  check('phone: the look\'s name shows whole in the banner, no taller, with the address still there',
    upright.needs > 0 && upright.shows >= upright.needs && upright.address >= 40 && upright.height <= 54.5, readName(upright));
  const w = await wallChecks(d, 'phone');

  // Sizes and rails.
  const dyes = await boxes(page, '[data-testid="draw-dye"]');
  check('phone: every dye is 44 square', dyes.length >= 8 && dyes.every(b => near(b.w, 44, 0.5) && near(b.h, 44, 0.5)), `${dyes.length} dyes`);
  // 55-8: every tool the phone has, 64 wide and 48 tall: 48 is the design system's floor for
  // anything pressed, and 64 square would not fit them down a phone's rail above the bottom bar
  // (the rail check below holds that). The Stir bar (47f) made the tools eleven; eleven and the
  // layer were 628 of rail where a 390 × 844 phone has 564, so the layer went to the header.
  check('the phone layout\'s tools and sheets were read from its source', PHONE_TOOLS.length === (VORTEX_ON_HOLD ? 11 : 12) && PHONE_SHEETS.length === 5, `${PHONE_TOOLS.join(' ')} · ${PHONE_SHEETS.join(' ')}`);
  const tiles = await boxes(page, '[data-testid^="draw-tool-"], [data-testid="draw-layer"]');
  check(`phone: the ${PHONE_TOOLS.length} tools and the layer are 64 × 48 tiles`, tiles.length === PHONE_TOOLS.length + 1 && tiles.every(b => near(b.w, 64, 0.5) && near(b.h, 48, 0.5)), tiles.map(b => `${b.w}×${b.h}`).join(' '));
  const names = await page.locator('[data-testid="draw-tools"] [data-testid^="draw-tool-"] span').allInnerTexts();
  check('phone: the tiles are named and ordered as the phone layout names its tools', names.map(n => n.trim()).join(' ') === PHONE_TOOLS.join(' '), names.join(' '));
  // 55-8: Randomise left the thumb row for Controls, so Blackout stands alone beside Freeze and
  // is the widest thing there: flex 2 to Freeze's 1 shares out the room left after each button's
  // padding, so at 390 wide it is 218 to Freeze's 130 (1.68×, measured), not a clean 2×. The bar
  // is 1.5×: well clear of two equal buttons (1×) and of Blackout only a little the wider.
  // The whole row is read, not the buttons by name, so a Randomise back under another id fails.
  const row = await boxes(page, '[data-testid="draw-footer"] button');
  const rowText = await page.getByTestId('draw-footer').innerText();
  check('phone: Randomise is not on Draw\'s thumb row: the row is Freeze and Blackout alone', row.map(b => b.id).join(' ') === 'draw-freeze draw-blackout' && !/Randomise|Lucky/i.test(rowText), row.map(b => b.id).join(' '));
  const fz = row.find(b => b.id === 'draw-freeze'), bk = row.find(b => b.id === 'draw-blackout');
  check('phone: Freeze and Blackout are 52 tall, Blackout the widest (over 1.5× Freeze)', !!fz && !!bk && near(fz.h, 52, 0.5) && near(bk.h, 52, 0.5) && bk.w >= 1.5 * fz.w && row.every(b => b === bk || b.w < bk.w), fz && bk ? `${fz.w.toFixed(0)} / ${bk.w.toFixed(0)}` : 'missing');
  const rails = await boxes(page, '[data-testid="draw-dyes"], [data-testid="draw-tools"], footer, header');
  const pairs = [];
  for (let i = 0; i < rails.length; i++) for (let j = i + 1; j < rails.length; j++) if (overlap(rails[i], rails[j])) pairs.push(`${i}/${j}`);
  check('phone: the dyes, the tools, the header and the bottom bar overlap nothing', rails.length === 4 && pairs.length === 0, pairs.join(' ') + ' ' + JSON.stringify(rails));
  // The last tool by the rail's own order, and the layer wherever it sits: each above the bar.
  const lastTile = (await boxes(page, '[data-testid="draw-tools"] [data-testid^="draw-tool-"]')).at(-1), foot = await d.box('draw-footer');
  const layerTile = tiles.find(b => b.id === 'draw-layer');
  check('phone: the last tool tile sits above the bottom bar', !!lastTile && lastTile.y + lastTile.h <= foot.y + 0.5, lastTile && `${(lastTile.y + lastTile.h).toFixed(0)} / ${foot.y.toFixed(0)}`);
  check('phone: the layer tile sits above the bottom bar', !!layerTile && layerTile.y + layerTile.h <= foot.y + 0.5, layerTile && `${(layerTile.y + layerTile.h).toFixed(0)} / ${foot.y.toFixed(0)}`);

  // The wall: where a touch lands.
  let got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
  const mid = got.find(m => m.type === 'drop');
  check('phone: a tap on the wall\'s middle drops at 0.5, 0.5', mid && near(mid.x, 0.5) && near(mid.y, 0.5) && mid.layer === 0, JSON.stringify(mid));
  const base = mid?.amount;
  got = await during(() => d.tapAt(...wallPoint(w, 0.25, 0.75)));
  const q = got.find(m => m.type === 'drop');
  check('phone: a quarter in and a quarter down lands there (y up)', q && near(q.x, 0.25) && near(q.y, 0.75), JSON.stringify(q));
  got = await during(() => d.tapAt(w.x + w.width / 2, w.y - 40));
  const above = got.find(m => m.type === 'drop');
  check('phone: a touch above the frame lands on its top edge, not inside', above && near(above.y, 1, 0.001), JSON.stringify(above));

  // Rings and the count.
  const [ax, ay] = wallPoint(w, 0.3, 0.5), [bx, by] = wallPoint(w, 0.7, 0.5);
  await d.touch('touchStart', [[ax, ay]]);
  await page.waitForTimeout(100);
  const one = await page.locator('[data-testid="draw-ring"]').count();
  await d.touch('touchStart', [[ax, ay], [bx, by]]);
  await page.waitForTimeout(150);
  const two = await page.locator('[data-testid="draw-ring"]').count();
  const said = await page.getByTestId('draw-touches').innerText();
  await shoot(page, 'draw-phone');
  await d.touch('touchEnd', []);
  await page.waitForTimeout(150);
  const none = await page.locator('[data-testid="draw-ring"]').count();
  check('phone: a finger draws a ring, two fingers two, lifted none', one === 1 && two === 2 && none === 0, `${one} ${two} ${none}`);
  check('phone: the header counts the touches', said.trim() === '2 touches', said);

  // The tools.
  const drag = async () => {
    const [x0, y0] = wallPoint(w, 0.3, 0.4), [x1, y1] = wallPoint(w, 0.7, 0.6);
    await d.touch('touchStart', [[x0, y0]]);
    for (let i = 1; i <= 8; i++) { await d.touch('touchMove', [[x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8]]); await page.waitForTimeout(40); }
    await d.touch('touchEnd', []);
  };
  // Every tile but Drop (the taps above are Drop's), each sending its own pad message and only
  // that one; Finger (Stir) last, for the direction check after the loop. The six 55-8 added are
  // here as well as the four Draw had: a tile that showed but sent another tool's message is the
  // fault this catches.
  const PAD = ['drop', 'spray', 'splatter', 'pour', 'streak', 'blow', 'press', 'finger', 'magnet', 'spin', 'stirbar', 'rings'];
  for (const tile of ['spray', 'splatter', 'pour', 'streak', 'blow', 'press', 'magnet', 'spin', 'stirbar', 'finger']) {
    await page.getByTestId(`draw-tool-${tile}`).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await d.tap(`draw-tool-${tile}`);
    got = await during(drag);
    const kinds = new Set(got.filter(m => PAD.includes(m.type)).map(m => m.type));
    check(`phone: ${tile === 'finger' ? 'Finger (Stir)' : tile} sends ${tile}`, kinds.size === 1 && kinds.has(tile) && (await page.getByTestId(`draw-tool-${tile}`).getAttribute('aria-pressed')) === 'true', [...kinds].join(','));
  }
  const stir = got.find(m => m.type === 'finger');
  check('phone: Stir carries the stroke\'s direction (right and up)', stir && stir.dx > 0 && stir.dy > 0, JSON.stringify(stir));

  // A dye picked rides the next drop, and puts Drop back.
  const dye = page.getByTestId('draw-dye').nth(2);
  got = await during(async () => { const b = await dye.boundingBox(); await d.tapAt(b.x + 22, b.y + 22); });
  const sent = got.find(m => m.type === 'dye');
  check('phone: a dye picked is sent to the laptop', !!sent, JSON.stringify(got).slice(0, 120));
  check('phone: and is shown picked, with Drop', (await dye.getAttribute('aria-pressed')) === 'true' && (await page.getByTestId('draw-tool-drop').getAttribute('aria-pressed')) === 'true');
  got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
  check('phone: the next drop carries it', got.find(m => m.type === 'drop')?.color === sent?.color, JSON.stringify(got.find(m => m.type === 'drop')));

  // Amount.
  const setAmount = (v) => page.getByTestId('draw-amount').locator('input').evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
  await setAmount(2);
  const twice = (await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)))).find(m => m.type === 'drop')?.amount;
  await setAmount(0.5);
  const half = (await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)))).find(m => m.type === 'drop')?.amount;
  await setAmount(0.1);
  const least = (await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)))).find(m => m.type === 'drop')?.amount;
  await setAmount(1);
  check('phone: Amount 2× doubles what a touch lays', typeof base === 'number' && near(twice, Math.min(1, base * 2), 0.001), `${base} → ${twice}`);
  check('phone: 0.5× halves it (the multiplier, not the clamp)', near(half, base * 0.5, 0.001), `${half}`);
  check('phone: and 0.1× is the floor the laptop reads', near(least, Math.max(0.05, base * 0.1), 0.001), `${least}`);
  check('phone: the value reads 1.0× again', (await page.getByTestId('draw-amount').innerText()).includes('1.0×'));

  // Buttons.
  got = await during(() => d.tap('draw-freeze'));
  check('phone: Freeze pauses the plate', got.some(m => m.type === 'action' && m.action === 'pause'));
  setState({ isActive: false });
  await page.waitForTimeout(300);
  check('phone: and reads Frozen once the laptop says so', (await page.getByTestId('draw-freeze').innerText()).trim() === 'Frozen');
  got = await during(() => d.tap('draw-freeze'));
  check('phone: then a tap plays it again', got.some(m => m.type === 'action' && m.action === 'play'));
  setState({ isActive: true });
  const toggles = (ms) => ms.filter(m => m.type === 'action' && m.action === 'blackout-toggle').length;
  got = await during(() => d.tap('draw-blackout'));
  check('phone: Blackout tapped is one toggle (a latched fade)', toggles(got) === 1, `${toggles(got)}`);
  setState({ blackout: true });
  await page.waitForTimeout(250);
  check('phone: and reads Dark', (await page.getByTestId('draw-blackout').innerText()).includes('Dark'));
  got = await during(() => d.tap('draw-blackout'));
  check('phone: a tap on a dark wall brings it up', toggles(got) === 1);
  setState({ blackout: false });
  await page.waitForTimeout(250);
  const bb = await d.box('draw-blackout');
  got = await during(async () => {
    const n = heard.length;
    await d.touch('touchStart', [[bb.x + bb.width / 2, bb.y + bb.height / 2]]);
    await wait(250);
    const mid = toggles(heard.slice(n));
    await wait(450);
    await d.touch('touchEnd', []);
    check('phone: held, the wall goes dark at once', mid >= 1);
  });
  check('phone: and comes back when the thumb lifts (two toggles)', toggles(got) === 2, `${toggles(got)}`);

  // The layer.
  setState({ settings: { layerCount: 2 } });
  await page.waitForTimeout(300);
  await d.tap('draw-layer');
  check('phone: the layer tile steps to L2', (await page.getByTestId('draw-layer').innerText()).includes('L2'));
  got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
  check('phone: and the next touch is plate 2\'s', got.find(m => m.type === 'drop')?.layer === 1, JSON.stringify(got.find(m => m.type === 'drop')));
  setState({ settings: { layerCount: 1 } });
  await page.waitForTimeout(300);
  got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
  check('phone: the laptop back to one plate, touches go back to plate 1', got.find(m => m.type === 'drop')?.layer === 0 && (await page.getByTestId('draw-layer').innerText()).includes('L1'), JSON.stringify(got.find(m => m.type === 'drop')));

  // Controls, remembered.
  await d.tap('draw-controls');
  check('phone: Controls is one tap away', await page.getByTestId('remote-main').isVisible().catch(() => false));
  const jumps = await page.locator('[data-testid^="remote-jump-"]').allInnerTexts();
  check('phone: Controls\' sections are named as the phone\'s dock names its sheets', jumps.map(t => t.trim()).join(' ') === PHONE_SHEETS.join(' '), jumps.join(' '));
  // 55-8: Randomise moved here from Draw's thumb row, into Motion, and still sends lucky.
  const lucky = page.locator('[data-testid="remote-sec-motion"] [data-testid="remote-lucky"]');
  check('phone: Randomise is in Controls\' Motion, named Randomise', (await lucky.count()) === 1 && ((await lucky.textContent()) ?? '').includes('Randomise'), await lucky.textContent().catch(() => 'missing'));
  await lucky.evaluate(el => el.scrollIntoView({ block: 'center' }));
  // Tap the one in Motion, not the first remote-lucky on the page.
  const lb = await lucky.boundingBox();
  got = await during(async () => { await d.tapAt(lb.x + lb.width / 2, lb.y + lb.height / 2); await page.waitForTimeout(60); });
  check('phone: and sends lucky', got.some(m => m.type === 'action' && m.action === 'lucky'));
  await page.reload({ waitUntil: 'networkidle' });
  check('phone: and is still Controls after a reload', await page.getByTestId('remote-main').isVisible().catch(() => false) && !(await page.getByTestId('remote-draw').count()));
  await page.getByTestId('remote-pad-fullscreen').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await d.tap('remote-pad-fullscreen');
  check('phone: its Draw button comes back', await page.getByTestId('remote-draw').isVisible().catch(() => false));
  await d.ctx.close();
}

// ── The phone on its side: the phone layout still, and still fits ───
{
  const d = await device(844, 390);
  await d.page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  await linked(d.page);
  await shoot(d.page, 'draw-phone-side');
  check('landscape: still the phone layout', (await d.page.getByTestId('remote-draw').getAttribute('data-layout')) === 'phone');
  const lw = await wallChecks(d, 'landscape');
  const sideways = await lookName(d.page);
  check('landscape: the look\'s name shows whole in the banner', sideways.needs > 0 && sideways.shows >= sideways.needs && sideways.height <= 54.5, readName(sideways));
  // 316 wide with the portrait bottom bar on a side-held phone, before the bar went to one row.
  check('landscape: the wall gets the height (frame at least 420 wide)', lw.width >= 420, `${lw.width.toFixed(0)}×${lw.height.toFixed(0)}`);
  const rails = await boxes(d.page, '[data-testid="draw-dyes"], [data-testid="draw-tools"], footer, header');
  const clash = [];
  for (let i = 0; i < rails.length; i++) for (let j = i + 1; j < rails.length; j++) if (overlap(rails[i], rails[j])) clash.push(`${i}/${j}`);
  check('landscape: the rails and the bars overlap nothing', clash.length === 0, clash.join(' '));
  await d.ctx.close();
}

// ── The iPad, #3d ───────────────────────────────────────────────────
for (const [vw, vh, label] of [[1180, 820, 'iPad'], [820, 1180, 'iPad upright']]) {
  const d = await device(vw, vh);
  const { page } = d;
  await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  check(`${label}: opens on Draw, linked`, await linked(page));
  check(`${label}: the iPad layout`, (await page.getByTestId('remote-draw').getAttribute('data-layout')) === 'tablet');
  const w = await wallChecks(d, label);
  const wide = await lookName(page);
  check(`${label}: the look's name shows whole in the banner`, wide.needs > 0 && wide.shows >= wide.needs, readName(wide));
  const tools = await d.box('draw-tools'), dyes = await d.box('draw-dyes');
  check(`${label}: tools on the left (104), dyes on the right (88)`, near(tools.x, 0, 1) && near(tools.width, 104, 1) && near(dyes.x + dyes.width, vw, 1) && near(dyes.width, 88, 1));
  const tiles = await boxes(page, '[data-testid^="draw-tool-"]');
  check(`${label}: the ${PHONE_TOOLS.length} tool tiles 72 tall`, tiles.length === PHONE_TOOLS.length && tiles.every(b => near(b.h, 72, 0.5)), `${tiles.length}`);
  // On the iPad each tile also says how it is used ("tap · drag") in a second span: the name is the first.
  const tnames = await page.locator('[data-testid="draw-tools"] [data-testid^="draw-tool-"]').evaluateAll(els => els.map(e => e.querySelector('span')?.textContent ?? ''));
  check(`${label}: the tiles are named and ordered as the phone layout names its tools`, tnames.map(n => n.trim()).join(' ') === PHONE_TOOLS.join(' '), tnames.join(' '));
  const sw = await boxes(page, '[data-testid="draw-dye"]');
  check(`${label}: dyes 56`, sw.length >= 8 && sw.every(b => near(b.w, 56, 0.5) && near(b.h, 56, 0.5)));
  // 55-8: Randomise went to Controls; Blackout is the widest on the bar (at least 176).
  // The whole bar is read, not four ids, so a button under any other id fails.
  const btns = await boxes(page, '[data-testid="draw-footer"] button');
  const black = btns.find(b => b.id === 'draw-blackout');
  check(`${label}: Clear, Freeze, Blackout at 56, no Randomise, Blackout the widest`, btns.map(b => b.id).join(' ') === 'draw-clear draw-freeze draw-blackout' && !/Randomise|Lucky/i.test(await page.getByTestId('draw-footer').innerText()) && btns.every(b => near(b.h, 56, 0.5)) && btns.every(b => b.x + b.w <= vw + 0.5)
    && black && black.w >= 176 - 0.5 && btns.every(b => b === black || b.w < black.w), btns.map(b => `${b.id} ${b.w.toFixed(0)}`).join(', '));

  // A dye picked, for the picture (after the sizes: a tile just tapped is mid-press).
  await page.getByTestId('draw-dye').nth(1).tap();
  await page.waitForTimeout(300);
  await shoot(page, `draw-${label.replace(' ', '-').toLowerCase()}`);
  let got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
  const mid = got.find(m => m.type === 'drop');
  check(`${label}: the wall's middle is 0.5, 0.5`, mid && near(mid.x, 0.5) && near(mid.y, 0.5), JSON.stringify(mid));
  if (label === 'iPad') {
    await page.getByTestId('draw-bottle-soap').scrollIntoViewIfNeeded();
    got = await during(() => d.tap('draw-bottle-soap'));
    check('iPad: a bottle picked pours on the laptop', got.some(m => m.type === 'liquid' && m.id === 'soap'));
    got = await during(() => d.tap('draw-clear'));
    check('iPad: Clear', got.some(m => m.type === 'action' && m.action === 'clear'));
    check('iPad: no layer row with one plate', (await page.getByTestId('draw-layers').count()) === 0);
    setState({ settings: { layerCount: 2 } });
    await page.waitForTimeout(300);
    await d.tap('draw-layer-1');
    got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
    check('iPad: Layer 2 picked, the next touch is plate 2\'s', got.find(m => m.type === 'drop')?.layer === 1);
    setState({ settings: { layerCount: 1 } });
    await page.waitForTimeout(300);
    got = await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)));
    check('iPad: back to one plate, back to plate 1', got.find(m => m.type === 'drop')?.layer === 0);
  }
  await d.ctx.close();
}

// ── The 13-inch iPad ────────────────────────────────────────────────
/*
  The owner runs a show from this one, and a control that has to be scrolled to
  is one that is not there in the dark. So the whole bench is counted, not
  sampled: every tool, bottle and dye must lie inside its own column AND be the
  thing a finger at its middle would touch (elementFromPoint), because a tile
  under the bottom bar still has a perfectly good box. The third and fourth
  sizes are the same iPad with Safari's status, address and tab bars taken off
  the height, which is how the web page is really used; the full sizes are the
  page on the home screen.
*/
for (const [vw, vh, label] of [[1366, 1024, 'big iPad'], [1024, 1366, 'big iPad upright'], [1366, 915, 'big iPad in Safari'], [1024, 1257, 'big iPad upright in Safari']]) {
  const d = await device(vw, vh);
  const { page } = d;
  await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  check(`${label}: opens on Draw, linked`, await linked(page));
  const w = await wallChecks(d, label);
  for (const [what, sel, want] of [['tools', '[data-testid="draw-tools"] [data-testid^="draw-tool-"]', PHONE_TOOLS.length], ['bottles', '[data-testid^="draw-bottle-"]', DEFAULT_LIQUID_TYPES.length], ['dyes', '[data-testid="draw-dye"]', PALETTE.length]]) {
    const seen = await page.$$eval(sel, els => els.map(e => {
      const r = e.getBoundingClientRect();
      const at = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
      // A name is cut when something clips it (an ellipsis) or when its letters leave the button: asked of the
      // text itself, so it does not depend on which class the page happens to cut names with.
      const clipped = [...e.querySelectorAll('*')].some(c => c.clientWidth > 0 && c.scrollWidth > c.clientWidth);
      const text = document.createRange();
      text.selectNodeContents(e);
      const outside = !!e.textContent.trim() && [...text.getClientRects()].some(t => t.left < r.left - 0.5 || t.right > r.right + 0.5 || t.top < r.top - 0.5 || t.bottom > r.bottom + 0.5);
      return {
        w: r.width, h: r.height,
        reach: at(r.x + r.width / 2, r.y + 3) && at(r.x + r.width / 2, r.y + r.height / 2) && at(r.x + r.width / 2, r.y + r.height - 3),
        cut: clipped || outside,
      };
    }));
    const least = Math.min(...seen.map(b => Math.min(b.w, b.h)));
    check(`${label}: all ${want} ${what} in reach with no scrolling, none under 44, no name cut`,
      seen.length === want && seen.every(b => b.reach && !b.cut) && least >= 43.5,
      `${seen.filter(b => b.reach).length}/${seen.length} in reach, ${seen.filter(b => b.cut).length} cut, least side ${least.toFixed(1)}`);
  }
  // The wall is what the page is for: it keeps most of the screen's width, whatever is put round it.
  check(`${label}: the wall is at least 72% of the screen's width`, w.width >= 0.72 * vw, `${w.width.toFixed(0)} of ${vw}`);
  await shoot(page, `draw-${label.replaceAll(' ', '-').toLowerCase()}`);
  const mid = (await during(() => d.tapAt(...wallPoint(w, 0.5, 0.5)))).find(m => m.type === 'drop');
  check(`${label}: the wall's middle is 0.5, 0.5`, mid && near(mid.x, 0.5) && near(mid.y, 0.5), JSON.stringify(mid));
  const last = DEFAULT_LIQUID_TYPES[DEFAULT_LIQUID_TYPES.length - 1].id;
  const box = (await boxes(page, `[data-testid="draw-bottle-${last}"]`))[0];
  // A plain tap at the box's middle: Playwright's own tap would scroll to it first and hide the fault.
  const got = box ? await during(() => d.tapAt(box.x + box.w / 2, box.y + box.h / 2)) : [];
  check(`${label}: the last bottle, tapped where it lies, pours on the laptop`, got.some(m => m.type === 'liquid' && m.id === last));
  await d.ctx.close();
}

// ── Controls on an iPad: the pinned column ───────────────────────────
/*
  The left column of Controls is pinned while the right one scrolls. It is
  taller than the screen, so pinned alone it kept its lower half behind the
  transport bar for the whole length of the page: the bottles and the dyes on
  every iPad, the tools too on an 11-inch one. A finger is dragged up the
  column itself, the way a person would look for more, with the page left
  where it is.
*/
for (const [vw, vh, label] of [[1366, 1024, 'big iPad'], [1024, 1257, 'big iPad upright in Safari'], [1180, 820, 'iPad'], [820, 1180, 'iPad upright']]) {
  const d = await device(vw, vh);
  const { page } = d;
  await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  await linked(page);
  await d.tap('draw-controls');
  await page.getByTestId('remote-pad-column').waitFor();
  const read = () => page.evaluate(() => {
    const col = document.querySelector('[data-testid="remote-pad-column"]');
    const buttons = [...col.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width > 0);
    return {
      bottom: col.getBoundingClientRect().bottom,
      bar: document.querySelector('[data-testid="remote-transport"]').getBoundingClientRect().top,
      y: window.scrollY,
      total: buttons.length,
      tools: buttons.filter(b => /^remote-tool-/.test(b.dataset.testid ?? '') && b.getBoundingClientRect().bottom <= col.getBoundingClientRect().bottom).length,
      seen: buttons.flatMap((b, i) => {
        const r = b.getBoundingClientRect();
        const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return t && (t === b || b.contains(t)) ? [i] : [];
      }),
    };
  });
  const before = await read();
  const seen = new Set(before.seen);
  let now = before;
  // A finger's drag from low in the column, over whatever is there: a pad that filled the column would take it as paint.
  for (let i = 0; i < 6; i += 1) {
    const y = now.bottom - 40;
    await d.touch('touchStart', [[100, y]]);
    for (let up = 20; up <= 260; up += 20) { await d.touch('touchMove', [[100, y - up]]); await page.waitForTimeout(16); }
    await d.touch('touchEnd', []);
    await page.waitForTimeout(350);
    now = await read();
    now.seen.forEach(b => seen.add(b));
  }
  check(`${label}, Controls: the pinned column ends above the transport bar`, before.bottom <= before.bar, `${before.bottom.toFixed(0)} against ${before.bar.toFixed(0)}`);
  check(`${label}, Controls: some of the tools are in sight under the pad before anything is scrolled`, before.tools > 0, `${before.tools} tools`);
  check(`${label}, Controls: a finger up the column brings every one of its buttons in reach, and the page stays put`,
    before.total > 40 && seen.size === before.total && now.y === before.y, `${before.seen.length} then ${seen.size} of ${before.total}, page at ${now.y}`);
  await shoot(page, `controls-${label.replaceAll(' ', '-').toLowerCase()}`);
  await d.ctx.close();
}

// ── Wrong key ───────────────────────────────────────────────────────
{
  const d = await device(390, 844);
  await d.page.goto(`${BASE}/?remote=1&key=0000`, { waitUntil: 'networkidle' });
  let said = '';
  for (let t = 0; t < 8000 && !said.includes('Wrong show key'); t += 200) { said = await d.page.getByTestId('draw-waiting').innerText().catch(() => ''); await d.page.waitForTimeout(200); }
  check('wrong key: Draw says so in the frame', said.includes('Wrong show key'), said);
  await d.ctx.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
laptop.close();
stop();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
