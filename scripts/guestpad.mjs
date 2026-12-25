/**
 * The guest key where people meet it (PLAN.md 14m-guest): the desk's Guests
 * rows, the page their code opens, the phone's kill, and the glass itself.
 *
 * `npm run showkey` asks the relay, with sockets, what a guest's key is worth.
 * It cannot see the other half: a card whose address opens the wrong page, a
 * pad drawn upside down, a kill that closes the door with nobody told. The
 * first run of this one found the second of those. The pad sent its height
 * from the top and the wall counts it from the bottom, so a singer's top left
 * was the audience's bottom left, and every socket check passed on it.
 *
 * The real show server, the desk, the phone remote and a guest's phone, each
 * in a browser of its own:
 *
 *   1. Shut at the start: the desk's Phone panel offers guests, shows no code
 *      and no kill. The guest's address with no key is told so in words.
 *   2. Opened from the desk, the code is of a guest's own address on the LAN,
 *      module for module the encoder's for it, and its key is not the show's.
 *   3. That address opens the pad and nothing else: no remote, no desk, no
 *      show drawn behind it.
 *   4. A drop reaches the display at the point touched and in the dye picked,
 *      and the glass changes there: the wall's own frame before and after,
 *      against what the same wait changes with no hand on it. Touched high on
 *      one side and low on the other, so a pad mirrored either way fails.
 *   5. Stir carries which way the hand went, and the whole of it. Blow held
 *      still goes on blowing.
 *   6. The level at the bottom takes the hands off and says so on the pad.
 *   7. The phone remote's Guests card and its kill: one press, and the guest's
 *      page says it is out, touches from it reach nobody, and the old code no
 *      longer opens. Opened again, the code is a new one.
 *
 * What the display hears is read off its own socket, by the browser.
 *
 * Usage: `npm run guestpad` (add `-- --shots <folder>` for pictures), which
 * builds first. `PW_WEBGPU=1` where there is no GPU: step 4's glass needs one.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { launchChromium, port } from './chromium.mjs';
import { installFrameReader } from './frame.mjs';
import { clickAt } from './layoutProbe.mjs';

const PORT = port(4263, 'GUESTPAD_PORT');
const KEY = '7391';
const BASE = `http://localhost:${PORT}`;
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Asks until it is so or the time is up; the last answer either way. */
const until = async (ask, ms = 8000) => {
  const t0 = Date.now();
  let got = await ask();
  while (!got && Date.now() - t0 < ms) { await wait(100); got = await ask(); }
  return got;
};
const near = (a, b, tol = 0.03) => typeof a === 'number' && Math.abs(a - b) <= tol;

const { encodeQr, qrPath } = await import('../src/lib/qr.ts');

const server = spawn(process.execPath, ['server/remote-server.js'], {
  env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
  let said = '';
  server.stdout.on('data', (d) => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { said += String(d); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
});

const browser = await launchChromium(chromium, { headless: true });
const errors = [];
const open = async (who, options) => {
  const ctx = await browser.newContext(options);
  if (who === 'desk') await installFrameReader(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  return { ctx, page };
};
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

try {
  // ── The desk ────────────────────────────────────────────────────────
  const { page: desk } = await open('desk', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  /** Every guest's gesture the display was handed, in order. */
  const heard = [];
  desk.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    if (typeof payload !== 'string' || !payload.includes('"guest"')) return;
    try { const m = JSON.parse(payload); if (m.type === 'guest') heard.push(m); } catch { /* not ours */ }
  }));
  await desk.goto(`${BASE}/?debug&look=milk-marble&dpr=0.35`, { waitUntil: 'networkidle' });
  await until(() => desk.getByTestId('mode-segmented-setup').count(), 20_000);
  await clickAt(desk, 'mode-segmented-setup');
  await until(() => desk.getByTestId('guests').count());
  const rows = desk.getByTestId('guests');
  check('the desk\'s Phone panel offers guests, shut, with no code and no kill',
    (await rows.getAttribute('data-open')) === 'false' && (await desk.getByTestId('guests-qr').count()) === 0 && (await desk.getByTestId('guests-kill').count()) === 0);

  const { page: early } = await open('a guest too early', PHONE);
  await early.goto(`${BASE}/?guest=1&key=${KEY}`, { waitUntil: 'networkidle' });
  const shutNote = await until(async () => { const t = await early.getByTestId('guest-note').textContent().catch(() => ''); return /put its guests out|ended/.test(t) && t; });
  check('with guests shut, a guest\'s page opened with the show\'s own key says it is not let in, and gets no hands', !!shutNote, shutNote || 'said nothing');
  await early.close();

  await desk.getByTestId('guests-open').click();
  const url = await until(() => desk.getByTestId('guests-url').textContent({ timeout: 300 }).catch(() => null));
  const info = await (await fetch(`${BASE}/remote-info.json`)).json();
  const guestKey = url ? new URL(url).searchParams.get('key') : null;
  check('opened, it shows a guest\'s address on the LAN with a key that is not the show\'s',
    info.hosts.some((h) => url === `http://${h}:${PORT}/?guest=1&key=${guestKey}`) && !!guestKey && guestKey !== KEY, (url ?? 'none').replace(guestKey ?? '-', '…'));
  const drawn = await desk.getByTestId('guests-qr').locator('path').getAttribute('d');
  const code = encodeQr(`http://${info.hosts[0]}:${PORT}/?guest=1&key=${guestKey}`);
  check('and the code is that address, module for module', !!code && drawn === qrPath(code), `${drawn?.length ?? 0} chars of path`);
  check('and a kill is in the desk\'s top bar', (await desk.getByTestId('guests-kill').count()) === 1);

  // ── The guest's page ────────────────────────────────────────────────
  const { ctx: guestCtx, page: guest } = await open('guest', PHONE);
  const link = `${BASE}/?guest=1&key=${guestKey}`;
  await guest.goto(link, { waitUntil: 'networkidle' });
  const badge = await until(() => guest.getByTestId('guest-you').textContent({ timeout: 300 }).catch(() => ''));
  check('the code opens the pad, which says who they are', badge === 'Guest 1 · Plate 1', badge || 'nothing');
  const other = await guest.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, remote: document.querySelectorAll('[data-testid^="remote-"],[data-testid^="mode-"]').length, ranges: document.querySelectorAll('input').length }));
  check('and nothing else: no show behind it, no remote, no slider', other.canvas === 0 && other.remote === 0 && other.ranges === 0, JSON.stringify(other));
  const small = await guest.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length);
  const scroll = await guest.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
  check('every button is a thumb\'s size and the page does not scroll', small === 0 && scroll.every((v) => v <= 0), `${small} small, over by ${scroll}`);
  await until(async () => (await desk.getByTestId('guests-says').textContent()) === 'Open: 1 guest playing');
  check('the desk counts them', (await desk.getByTestId('guests-says').textContent()) === 'Open: 1 guest playing');

  const cdp = await guestCtx.newCDPSession(guest);
  const box = await guest.getByTestId('guest-surface').boundingBox();
  /** A finger on the pad: `path` in the pad's own 0..1, counted from its top left. */
  const finger = async (path, { hold = 0, step = 30 } = {}) => {
    const pt = ([x, y]) => [{ x: box.x + x * box.width, y: box.y + y * box.height, id: 0, radiusX: 4, radiusY: 4, force: 0.5 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(path[0]) });
    for (const p of path.slice(1)) { await wait(step); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(p) }); }
    if (hold) await wait(hold);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(400);
  };

  // ── A drop, at its point, in its dye, on the glass ──────────────────
  /*
    The dish is held still and the sound's hand off, so what moves between two
    frames is the wait and the drop. The frame is the wall's own at 64×36; the
    change is averaged over the ninth of it around the touch and over the ninth
    mirrored top to bottom, which is where the first build put it.
  */
  await desk.evaluate((calm) => window.chromaglassSettings?.(calm), {
    turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0, rainDrip: 0, glassSmear: 0,
    vibrationFrequency: 0, centerGravity: 0, rotationSpeed: 0, spinImpulse: 0, bubbles: 0,
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  });
  const frames = () => desk.evaluate(() => window.chromaglassDebug?.()?.frames ?? 0);
  const ready = await until(async () => (await frames()) > 20, 30_000);
  const wall = () => desk.evaluate(async () => { const f = await window.__cgFrame(64, 36); return f ? Array.from(f) : null; });
  const changeAt = (a, b, u, v) => {
    let sum = 0, n = 0;
    for (let y = Math.max(0, Math.round(v * 36) - 6); y < Math.min(36, Math.round(v * 36) + 6); y++)
      for (let x = Math.max(0, Math.round(u * 64) - 8); x < Math.min(64, Math.round(u * 64) + 8); x++)
        for (let c = 0; c < 3; c++) { sum += Math.abs(a[(y * 64 + x) * 4 + c] - b[(y * 64 + x) * 4 + c]); n++; }
    return sum / n;
  };
  const picked = await guest.evaluate(() => [...document.querySelectorAll('[data-testid^="guest-dye-"]')].findIndex((b) => /blue|cobalt|cyan/i.test(b.getAttribute('aria-label') ?? '')));
  await guest.getByTestId(`guest-dye-${picked}`).scrollIntoViewIfNeeded();
  await guest.getByTestId(`guest-dye-${picked}`).click();
  for (const [where, u, v] of [['high on the left', 0.36, 0.28], ['low on the right', 0.64, 0.72]]) {
    const n = heard.length;
    const idle0 = await wall();
    await wait(2200);
    const before = await wall();
    for (let i = 0; i < 4; i++) await finger([[u, v]]);
    await shot(guest, `guest-${n}`);
    await wait(600);
    const after = await wall();
    const drops = heard.slice(n);
    check(`a drop ${where} reaches the display at that point, in the dye picked`,
      drops.length === 4 && drops.every((m) => m.do === 'drop' && m.dye === picked && near(m.x, u) && near(m.y, 1 - v)), JSON.stringify(drops[0] ?? 'none'));
    if (!ready || !before || !after) { check(`and the glass changes there, ${where}`, false, 'no frame to read: run with PW_WEBGPU=1 where there is no GPU'); continue; }
    const here = changeAt(before, after, u, v), mirrored = changeAt(before, after, u, 1 - v), idle = changeAt(idle0, before, u, v);
    check(`and the glass changes there, ${where}`, here > 3 * Math.max(idle, 1) && here > 2 * mirrored,
      `${here.toFixed(1)} of 255 there, ${mirrored.toFixed(1)} at its mirror, ${idle.toFixed(1)} with no hand`);
  }

  // ── Stir and blow ───────────────────────────────────────────────────
  let n = heard.length;
  await guest.getByTestId('guest-hand-finger').click();
  await finger(Array.from({ length: 21 }, (_, i) => [0.3 + i * 0.02, 0.6 - i * 0.01]));
  const stir = heard.slice(n);
  const sum = (k) => stir.reduce((s, m) => s + (m[k] ?? 0), 0);
  check('a stir carries its whole travel, right and up', stir.length >= 5 && stir.every((m) => m.do === 'finger') && near(sum('dx'), 0.4) && near(sum('dy'), 0.2),
    `${stir.length} strokes, ${sum('dx').toFixed(3)} across, ${sum('dy').toFixed(3)} up`);
  n = heard.length;
  await guest.getByTestId('guest-hand-blow').click();
  await finger([[0.5, 0.5]], { hold: 1000 });
  const blown = heard.slice(n);
  check('a breath held still goes on blowing, inside the relay\'s pace', blown.length >= 8 && blown.length <= 21 && blown.every((m) => m.do === 'blow'), `${blown.length} in a second`);

  // ── The level, from the desk ────────────────────────────────────────
  await desk.getByTestId('guests-level').focus();
  await desk.keyboard.press('Home');
  const offNote = await until(async () => /off the plate/.test(await guest.getByTestId('guest-note').textContent({ timeout: 300 }).catch(() => '')));
  n = heard.length;
  await finger([[0.5, 0.5]], { hold: 300 });
  check('the level at the bottom takes their hands off, and their page says so', offNote && heard.length === n, `${heard.length - n} reached the display`);
  await shot(desk, 'desk-open');
  await desk.keyboard.press('End');
  await until(async () => !(await guest.getByTestId('guest-note').count()));
  await finger([[0.5, 0.5]], { hold: 300 });
  check('and back up gives them back', heard.length > n, `${heard.length - n} reached the display`);

  // ── The phone's card and its kill ───────────────────────────────────
  const { page: remote } = await open('remote', PHONE);
  await remote.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  const onDraw = await until(() => remote.getByTestId('guests-kill').count());
  check('the phone\'s Draw screen has the kill while guests are in', onDraw === 1);
  await shot(remote, 'remote-draw');
  await remote.getByTestId('remote-nav-controls').click().catch(() => {});
  const card = remote.getByTestId('remote-guests');
  await until(() => card.count());
  await card.scrollIntoViewIfNeeded().catch(() => {});
  await shot(remote, 'remote-card');
  check('its Controls have the Guests card, with the same key in its code', new URL(await card.getByTestId('guests-url').textContent()).searchParams.get('key') === guestKey);
  await remote.getByTestId('guests-kill').first().click();
  const out = await until(async () => { const t = await guest.getByTestId('guest-note').textContent({ timeout: 300 }).catch(() => ''); return /put its guests out/.test(t) && t; });
  await shot(guest, 'guest-out');
  n = heard.length;
  await finger([[0.5, 0.3]], { hold: 300 });
  check('one press of it puts the guest out: their page says so, and their hands reach nobody', !!out && heard.length === n, `"${out || 'said nothing'}", ${heard.length - n} reached the display`);
  check('the desk says it is shut too', await until(async () => (await rows.getAttribute('data-open')) === 'false') && (await desk.getByTestId('guests-kill').count()) === 0);
  await desk.getByTestId('guests-open').click();
  const url2 = await until(() => desk.getByTestId('guests-url').textContent({ timeout: 300 }).catch(() => null));
  await guest.goto(link, { waitUntil: 'networkidle' });
  const ended = await until(async () => { const t = await guest.getByTestId('guest-note').textContent({ timeout: 300 }).catch(() => ''); return /has ended/.test(t) && t; });
  check('opened again, the code is a new one and the old one is told it has ended', !!url2 && url2 !== url && !!ended, ended || 'said nothing');
} catch (e) {
  check('ran to the end', false, String(e?.stack ?? e).slice(0, 500));
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stop();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
