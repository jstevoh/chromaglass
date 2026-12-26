#!/usr/bin/env node
/**
 * The remote's Mixer, driven from a phone against a real display.
 *
 *   npm run remotemix   (builds, then about a minute; no GPU needed)
 *
 * The Mixer is one component in four places (lib/mixer.ts, MixerPanel): the
 * Perform desk, Settings, the phone layout and the remote. Three of those
 * are the same page as the show, and `npm run phone`, `panel` and `layout`
 * drive them. The remote is another page on another device, whose every
 * move goes over the show server's socket as a patch or an action, and
 * whose picture of the stack is only what the display last sent it. Nothing
 * drove it: a remote that drew the rows in the wrong order, or whose arrow
 * sent a patch the display ignored, would have passed everything (the gap
 * written into PLAN.md §11 while building step 1).
 *
 * So this starts the show server (server/remote-server.js, the one `npm run
 * show` starts on show night) and two browsers: the laptop's page, and a
 * phone opening the remote with the show key. Every question is asked of
 * the display's own settings (its `chromaglassSettings` debug hook), not of
 * what the remote draws, because what the remote draws is what the display
 * said, and a remote that only talked to itself would agree with itself:
 *
 * - it lists the display's rows in the display's order, top of the wall
 *   first, each control a thumb's size;
 * - an arrow on the phone moves that row in the display's stack, by the
 *   stack's own rule (`moveInMix`);
 * - a blend picked on the phone is the display's blend for that row;
 * - the level, stepped from the phone's slider, is the display's level;
 * - words typed in the remote's text box and poured (PLAN 37x-10c) reach
 *   the display as one pour-text message, laid out as a title card;
 * - the take button (PLAN.md §11 step 4) walks the display's level down
 *   over the fade time set on the display with no jump, lights on the phone
 *   while it runs and then says "Fade in", and a second press brings it
 *   back; another row's button takes that row and not the front plate.
 * - the back plate's own slider moves the back level and not the front's
 *   (PLAN 16e);
 * - a pad held on the remote (`pad-hold`) is a hold on the display, its
 *   press changes the squeeze, and its lift, not another pad's, lets go
 *   (PLAN 30c-1);
 * - the remote's Record button draws the tape reels (PLAN 35f-2).
 *
 * No GPU is needed: without one the display shows its "needs WebGPU"
 * screen, and its settings, its socket and its fades run all the same.
 * What it does not say is how any of it looks on the wall.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { mixStack, moveInMix } from '../src/lib/mixer.ts';

const PORT = port(4193, 'REMOTEMIX_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

function startServer() {
  const proc = spawn(process.execPath, ['server/remote-server.js'], {
    env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
    let said = '';
    proc.stdout.on('data', d => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(proc); } });
    proc.stderr.on('data', d => { said += String(d); });
    proc.on('exit', c => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
  });
}
const stop = (proc) => { try { process.kill(-proc.pid, 'SIGTERM'); } catch { proc.kill('SIGTERM'); } };

const server = await startServer();
const browser = await launchChromium(chromium, { headless: true });
const errors = [];
try {
  const display = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  display.on('pageerror', e => errors.push(`display: ${e.message}`));
  /*
    On Comet River, a look of two plates: the Mixer's back row below takes the
    back plate, and since 38w-1 (#917) Classic is one dish on one plate, so
    on Classic that row was never drawn and the run timed out waiting for it.
  */
  await display.goto(`${BASE}/?debug&look=comet&dpr=0.35&key=${KEY}`, { waitUntil: 'networkidle' });
  const shown = () => display.evaluate(() => window.chromaglassSettings?.());
  for (let i = 0; i < 40 && !(await shown()); i++) await display.waitForTimeout(250);

  const remote = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  remote.on('pageerror', e => errors.push(`remote: ${e.message}`));
  await remote.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  // The remote opens on Draw (PLAN §8-draw); the mixer is in its Controls.
  await remote.getByTestId('draw-controls').tap();
  const P = 'remote-mixer-panel';
  // The remote keeps Blackout and Go in a bar pinned to the bottom of the
  // screen; a control scrolled only just into view sits under it, and a tap
  // there is the bar's. So each press brings its control to the middle first.
  const press = async (loc) => {
    await loc.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await remote.waitForTimeout(120);
    // A finger at the control's middle, not Playwright's own tap, whose
    // hit test calls a <summary> covered by its own <details>: whatever is
    // really on top there gets the touch, and the check after it says so.
    const b = await loc.boundingBox();
    await remote.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await remote.waitForTimeout(150);
  };
  let up = false;
  for (let i = 0; i < 60 && !up; i++) { up = (await remote.getByTestId('remote-mixer').count()) > 0; if (!up) await remote.waitForTimeout(250); }
  check('the phone joins the show with its key and has a Mixer', up);
  if (!up) throw new Error('no remote Mixer to drive');
  await press(remote.getByTestId('remote-mixer').locator('summary'));
  await remote.waitForTimeout(400);

  // ── The display's rows, in the display's order ──────────────────
  // An order chosen here, not the default: a remote that never read the
  // display's order draws the default too, and agreed with a display on it.
  const CHOSEN = 'gel led front lumia film back mark';
  await display.evaluate((o) => window.chromaglassSettings({ mixOrder: o }), CHOSEN);
  const s0 = await shown();
  if (s0.mixOrder !== CHOSEN) throw new Error(`the display did not take ${CHOSEN}: ${s0.mixOrder}`);
  const want = [...mixStack(CHOSEN)].reverse().join(' ');
  const readRows = () => remote.$$eval(`[data-testid="${P}"] [data-row]`, els => els.map(e => e.getAttribute('data-row')).join(' '));
  let rows = await readRows();
  for (let i = 0; i < 20 && rows !== want; i++) { await remote.waitForTimeout(150); rows = await readRows(); }
  check('it lists the display\'s rows in the display\'s order, top of the wall first', rows === want, `${rows} (display: ${want})`);
  const sized = await remote.$$eval(`[data-testid="${P}"] button`, els => els
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
    .map(e => { const r = e.getBoundingClientRect(); return { id: e.getAttribute('data-testid') || e.textContent.trim(), w: r.width, h: r.height }; }));
  const small = sized.filter(b => Math.min(b.w, b.h) < 47.5).map(b => `${b.id} ${Math.round(b.w)}×${Math.round(b.h)} px`);
  const names = await remote.$$eval(`[data-testid="${P}"] [data-testid$="-name"]`, els => els.map(e => {
    const r = e.getBoundingClientRect(); let held = true;
    for (let a = e.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/hidden|clip|auto|scroll/.test(cs.overflowX)) { const q = a.getBoundingClientRect(); if (r.left < q.left - 0.5 || r.right > q.right + 0.5) held = false; }
    }
    return { t: e.textContent, whole: e.scrollWidth <= e.clientWidth && held };
  }));
  const cut = names.filter(n => !n.whole).map(n => n.t);
  if (sized.length < 14 || names.length !== 7) throw new Error(`measured ${sized.length} buttons and ${names.length} names: the panel is not open`);
  check('every button in it is a thumb\'s size, and every row\'s name is whole', small.length === 0 && cut.length === 0,
    [...small.slice(0, 4), ...cut.map(c => `${c} cut`)].join(', ') || 'all 48 px or more');

  // ── An arrow moves the display's stack ──────────────────────────
  const before = (await shown()).mixOrder;
  await press(remote.getByTestId(`${P}-film-down`).first());
  let after = before;
  for (let i = 0; i < 20 && after === before; i++) { await remote.waitForTimeout(150); after = (await shown()).mixOrder; }
  check('an arrow on the phone moves that row in the display\'s stack, by the stack\'s rule', after === moveInMix(before, 'film', -1) && after !== before,
    `${before} → ${after}`);
  await press(remote.getByTestId(`${P}-film-up`).first());
  for (let i = 0; i < 20 && (await shown()).mixOrder !== before; i++) await remote.waitForTimeout(150);
  check('and the other arrow puts it back', after !== before && (await shown()).mixOrder === before);

  // ── A blend picked on the phone ─────────────────────────────────
  await press(remote.getByTestId(`${P}-back-open`).first());
  await remote.waitForTimeout(300);
  await press(remote.getByTestId(`${P}-back-blend-add`).first());
  let blend = null;
  for (let i = 0; i < 20 && blend !== 'add'; i++) { await remote.waitForTimeout(150); blend = (await shown()).backBlend; }
  await press(remote.getByTestId(`${P}-back-blend-own`).first());
  let own = null;
  for (let i = 0; i < 20 && own !== 'own'; i++) { await remote.waitForTimeout(150); own = (await shown()).backBlend; }
  check('a blend picked on the phone is the display\'s blend for that row, and back', blend === 'add' && own === 'own', `${blend}, then ${own}`);
  await press(remote.getByTestId(`${P}-back-open`).first());

  // ── The level from the phone's slider ───────────────────────────
  const slider = remote.getByTestId(`${P}-frontLevel`).locator('input').first();
  await slider.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await slider.focus();
  await remote.keyboard.press('ArrowLeft');
  let lvl = 1;
  for (let i = 0; i < 20 && lvl === 1; i++) { await remote.waitForTimeout(150); lvl = (await shown()).frontLevel; }
  check('the front plate\'s level, stepped down on the phone, is the display\'s level', Math.abs(lvl - 0.99) < 1e-6, `${lvl}`);
  await remote.keyboard.press('ArrowRight');
  for (let i = 0; i < 20 && lvl !== 1; i++) { await remote.waitForTimeout(150); lvl = (await shown()).frontLevel; }

  /*
    The back plate's level from its own slider (PLAN 16e). With two plates
    on, each has its row; the take button below moves the back plate, but
    nothing moved it by its slider, so a back row whose slider sent the
    front's key (or none) passed. Stepped up from below 1 (a level at 1
    has nowhere up to go, and a slider that sent nothing left it at 1 too),
    and the front plate's level must not move with it.

    The press waits until the phone's own slider reads the 0.5, not only the
    display. The display sends its state to the phone 80 ms after a change,
    and this used to press as soon as the display had it: on a busy machine
    the phone's slider was still at 1, the top of its travel, where an arrow
    up is no change and rightly sends nothing. The sweep went red on that
    twice (2026-12-23 and 12-25) with the remote at no fault; eight copies
    side by side on four cores gave the same red in two, each with the
    slider at 1 as the key went down. A phone that never hears the level
    still fails: its slider stays at 1, and the line says so. How long the
    phone took to hear is printed, so a slow link shows here, not hidden by
    the wait; no bar is set on it.
  */
  await display.evaluate(() => window.chromaglassSettings({ backLevel: 0.5 }));
  for (let i = 0; i < 20 && (await shown()).backLevel !== 0.5; i++) await display.waitForTimeout(100);
  const frontBefore = (await shown()).frontLevel;
  const backSlider = remote.getByTestId(`${P}-backLevel`).locator('input').first();
  let backLvl = 0.5;
  let onPhone = null;
  let heardMs = 0;
  if (await backSlider.count()) {
    const waitFrom = Date.now();
    for (let i = 0; i < 20 && onPhone !== 0.5; i++) {
      if (i) await remote.waitForTimeout(100);
      onPhone = Number(await backSlider.inputValue());
    }
    heardMs = Date.now() - waitFrom;
    await backSlider.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await backSlider.focus();
    await remote.keyboard.press('ArrowRight');
    for (let i = 0; i < 20 && backLvl === 0.5; i++) { await remote.waitForTimeout(150); backLvl = (await shown()).backLevel; }
  }
  const frontAfter = (await shown()).frontLevel;
  check('the back plate\'s level, stepped up on the phone\'s own back slider, is the display\'s back level, and the front plate\'s stays where it was (PLAN 16e)',
    Math.abs(backLvl - 0.51) < 1e-6 && frontAfter === frontBefore,
    `back 0.5 → ${backLvl} (want 0.51), front ${frontBefore} → ${frontAfter}${onPhone === null ? ', no back slider on the phone' : `, the phone's slider at ${onPhone} before the press, ${heardMs} ms after the display`}`);
  await display.evaluate(() => window.chromaglassSettings({ backLevel: 1 }));
  for (let i = 0; i < 20 && (await shown()).backLevel !== 1; i++) await display.waitForTimeout(100);

  /*
    Record's reels on the remote (PLAN 35f-2): the desk's button, the
    phone's Play pill and its More tile draw the turning reels (`npm run
    panel` reads those in the source), and the remote's Record button was
    given them too, with no line asking. Asked of the drawn page, inside the
    button itself: reels drawn elsewhere on the remote passed a page-wide
    look. Not recording (a display with no GPU records nothing), so they
    stand at an empty take's angle, the supply reel full. (Their omega
    attributes are the speed a take would start at, not a sign of turning,
    so the drawn rotation is what is read.)
  */
  const rec = remote.getByTestId('remote-record');
  const reels = rec.locator('[data-testid="tape-reels"]');
  const reelsN = (await rec.count()) ? await reels.count() : 0;
  const reel = reelsN === 1 ? await reels.evaluate(el => ({
    w: el.getAttribute('width'), h: el.getAttribute('height'),
    supply: Number(el.dataset.supplyR), takeup: Number(el.dataset.takeupR),
    groups: el.querySelectorAll('.cg-reel').length,
    turned: [...el.querySelectorAll('.cg-reel')].some(g => !/rotate\(0(\.0)?deg\)/.test(g.style.transform)),
  })) : null;
  check('the remote\'s Record button draws the tape reels, 14 px high, standing still with a full supply reel while nothing records (PLAN 35f-2)',
    reelsN === 1 && reel.h === '14' && reel.w === '28' && reel.groups === 2 && reel.supply > reel.takeup && !reel.turned,
    `${await rec.count()} Record button(s), ${reelsN} reels in it${reel ? `: ${reel.w}×${reel.h}, supply r ${reel.supply}, take-up r ${reel.takeup}, ${reel.groups} spoked reels${reel.turned ? ', turned' : ''}` : ''}`);

  // ── The take button, from the phone ─────────────────────────────
  /*
    At a fade time set on the display, one bar (two seconds at the 120 a
    display with no tempo counts), not the default two: a fade that ignored
    the row's own fade time, or counted three bars, passed a window as wide
    as two bars' was.
  */
  await display.evaluate(() => window.chromaglassSettings({ frontFade: 1 }));
  for (let i = 0; i < 20 && (await shown()).frontFade !== 1; i++) await display.waitForTimeout(100);
  const take = remote.getByTestId(`${P}-front-take`).first();
  const said = (await take.innerText()).trim();
  await press(take);
  const seen = [lvl];
  let lit = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 6000) {
    await display.waitForTimeout(100);
    seen.push((await shown()).frontLevel);
    if ((await take.getAttribute('aria-pressed')) === 'true') lit = true;
    if (seen[seen.length - 1] === 0) break;
  }
  const took = Date.now() - t0;
  const steps = seen.slice(1).map((v, i) => Math.abs(v - seen[i]));
  const down = seen.every((v, i) => !i || v <= seen[i - 1]);
  const between = new Set(seen.filter(v => v > 0 && v < 1)).size;
  check('the phone\'s take button says Fade out, and walks the display\'s front plate to 0 over the one bar its fade time is set to, never back up and never in a jump, lit on the phone while it runs',
    said === 'Fade out' && seen[seen.length - 1] === 0 && down && between >= 6 && Math.max(...steps) <= 0.2 && took >= 1500 && took <= 2700 && lit,
    `"${said}", 0 in ${took} ms (one bar at 120 is 2000) over ${between} levels, largest step ${Math.max(...steps).toFixed(3)}${lit ? '' : ', never lit on the phone'}${down ? '' : ', went back up'}`);
  let saysIn = '';
  for (let i = 0; i < 20 && saysIn !== 'Fade in'; i++) { await remote.waitForTimeout(150); saysIn = (await take.innerText()).trim(); }
  check('and then says Fade in, no longer lit', saysIn === 'Fade in' && (await take.getAttribute('aria-pressed')) !== 'true', `"${saysIn}"`);
  await press(take);
  let back = 0;
  for (let i = 0; i < 60 && back !== 1; i++) { await display.waitForTimeout(100); back = (await shown()).frontLevel; }
  check('and a second press brings it back to where it was', back === 1, `${back}`);
  // Another row's button takes that row, and not the front plate: every
  // button sending the front's action passed the front's checks.
  const backTake = remote.getByTestId(`${P}-back-take`).first();
  const backWas = (await shown()).backLevel;
  await press(backTake);
  let backNow = backWas;
  let frontHeld = true;
  for (let i = 0; i < 60 && backNow !== 0; i++) {
    await display.waitForTimeout(100);
    const s = await shown();
    backNow = s.backLevel;
    if (s.frontLevel !== 1) frontHeld = false;
  }
  check('the back plate\'s button takes the back plate out, and leaves the front plate where it is',
    backWas > 0 && backNow === 0 && frontHeld, `back ${backWas} → ${backNow}${frontHeld ? '' : ', the front plate moved'}`);

  // ── A song's title from the phone (PLAN 37x-10c, 37x-10m) ──────
  // The remote's text box, typed into on the phone and pressed, reaches the
  // display as one song-title message, the corner caption's, with the song
  // and the artist as typed. It sent a pour-text of ink rows until the owner
  // shelved the poured ink (2026-11-12); a pour-text from this box now would
  // be the shelved path come back, so one heard here fails the line. Witnessed
  // by a second display socket on the relay, holding the display's key as the
  // laptop's page does: the display page itself draws the caption over a
  // plate this harness does not read (that is `npm run caption`'s), and
  // lib/pourText's `typedCaption` is checked in node by `npm run assistant`.
  {
    const info = await (await fetch(`${BASE}/remote-info.json`)).json();
    const witness = new WebSocket(`ws://localhost:${PORT}/remote-ws`);
    const heard = [];
    await new Promise((resolve, reject) => {
      witness.onopen = () => { witness.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey })); resolve(); };
      witness.onerror = reject;
    });
    witness.onmessage = (e) => { try { const m = JSON.parse(String(e.data)); if (m.type === 'song-title' || m.type === 'pour-text') heard.push(m); } catch { /* not ours */ } };
    await remote.waitForTimeout(300);
    const box = remote.getByTestId('remote-pour-text-input');
    await box.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await box.fill('Sunshine of Your Love - Cream');
    const label = await remote.getByTestId('remote-pour-text-go').innerText();
    await press(remote.getByTestId('remote-pour-text-go'));
    for (let i = 0; i < 20 && heard.length === 0; i++) await remote.waitForTimeout(100);
    await remote.waitForTimeout(300);   // a second pour from one press would land in this
    const got = heard.map(m => (m.type === 'song-title' ? `song-title "${m.title}" by "${m.artist}"` : m.type)).join(', ');
    check('a title typed in the phone\'s box and pressed reaches the display as one song-title, the song and the artist as typed, and no pour',
      heard.length === 1 && heard[0].type === 'song-title' && heard[0].title === 'Sunshine of Your Love' && heard[0].artist === 'Cream', `${heard.length} heard: ${got} (button "${label}")`);
    check('and the box is empty after, so the same title is never one tap from showing twice', (await box.inputValue()) === '' && await remote.getByTestId('remote-pour-text-go').isDisabled(), `"${await box.inputValue()}"`);
    witness.close();
  }

  // ── A held pad from the remote (PLAN 30c-1) ─────────────────────
  {
    /*
      Its own controller socket, and before the S14n block reads hexCache:
      a hold's paint goes through hexToRgb on the display, which grew the
      cache by one inside that block's window and turned its "not cached"
      line red on a colour that was never the long one.
    */
    const ws = new WebSocket(`ws://localhost:${PORT}/remote-ws`);
    await new Promise((resolve, reject) => {
      ws.onopen = () => { ws.send(JSON.stringify({ type: 'hello', role: 'controller', key: KEY })); resolve(); };
      ws.onerror = reject;
    });
    /*
      The remote's pad grid sends `pad-hold`: a hit that starts a hold, a press
      that changes how hard it is held, a lift that lets it go. What the plate
      lays from a hold needs a GPU, so the display's own holds are read
      (`chromaglassPadHolds`), on the phone's channel. Each step is asked of
      the display, and each has its control: a lift of another key must leave
      the hold alone (a lift that let go of every pad passed a lift check
      alone), and the press must change the squeeze from what the hit set.
    */
    const holds = () => display.evaluate(() => window.chromaglassPadHolds?.() ?? null);
    const holdOf = async (note) => (await holds())?.find(h => h.note === note) ?? null;
    const waitHold = async (ok) => { let h; for (let i = 0; i < 30; i++) { h = await holds(); if (h && ok(h)) return h; await display.waitForTimeout(100); } return h; };
    const PAD = 60;
    const hadHook = (await holds()) !== null;
    /*
      First the remote's own grid, by a finger on its first pad: the lines
      after this one write `pad-hold` on a socket of their own (so the press
      can be told apart from the hit, which a mouse cannot do), and a socket
      written by hand passes whatever RemoteControl's pads send or fail to.
      Here the pad is pressed with the mouse (a real pointer, so its pointer
      capture holds), the display is asked for a hold of pad 0 struck at
      full (a mouse has no pressure, so the grid strikes it at 1), and the
      lift of the finger must let it go.
    */
    const pad0 = remote.getByTestId('remote-pads-pad-0');
    await pad0.scrollIntoViewIfNeeded();
    const pb = await pad0.boundingBox();
    let gridHold = null, gridLifted = null;
    if (pb) {
      await remote.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
      await remote.mouse.down();
      gridHold = (await waitHold(h => h.some(x => x.note === 0)))?.find(x => x.note === 0) ?? null;
      await remote.mouse.up();
      gridLifted = await waitHold(h => !h.some(x => x.note === 0));
    }
    check('a finger held on the remote\'s first pad is a hold on the display, struck at full, and lifting it lets go',
      hadHook && !!gridHold && Math.abs(gridHold.squeeze - 1) < 1e-6 && Array.isArray(gridLifted) && !gridLifted.some(x => x.note === 0),
      !pb ? 'no remote-pads-pad-0 on the remote' : `held: ${JSON.stringify(gridHold)}; after the lift: ${JSON.stringify(gridLifted)}`);
    ws.send(JSON.stringify({ type: 'pad-hold', do: 'hit', key: PAD, target: { kind: 'pad', tool: 'press', lane: 2 }, squeeze: 0.4 }));
    const hit = await waitHold(h => h.some(x => x.note === PAD));
    const held = hit?.find(x => x.note === PAD);
    check('a pad hit on the remote is a hold on the display, of the pad\'s tool and as hard as it was struck',
      hadHook && held?.tool === 'press' && Math.abs(held.squeeze - 0.4) < 1e-6,
      hadHook ? JSON.stringify(hit) : 'no chromaglassPadHolds hook on the display');
    ws.send(JSON.stringify({ type: 'pad-hold', do: 'press', key: PAD, squeeze: 0.9 }));
    await waitHold(h => h.some(x => x.note === PAD && Math.abs(x.squeeze - 0.9) < 1e-6));
    const pressed = await holdOf(PAD);
    check('a press on the remote changes how hard the display holds it', pressed && Math.abs(pressed.squeeze - 0.9) < 1e-6, JSON.stringify(pressed));
    ws.send(JSON.stringify({ type: 'pad-hold', do: 'lift', key: PAD + 1 }));
    await display.waitForTimeout(500);
    const stillHeld = await holdOf(PAD);
    ws.send(JSON.stringify({ type: 'pad-hold', do: 'lift', key: PAD }));
    const lifted = await waitHold(h => !h.some(x => x.note === PAD));
    check('a lift of that pad lets the display\'s hold go, and a lift of another pad does not',
      !!stillHeld && Array.isArray(lifted) && !lifted.some(x => x.note === PAD),
      `after another pad's lift: ${stillHeld ? 'held' : 'gone'}; after its own: ${JSON.stringify(lifted)}`);
    ws.close();
  }

  // ── S14n: One malformed message cannot end the plate (PLAN.md §14n) ──
  const settingsBefore = await shown();
  const cacheBefore = await display.evaluate(() => {
    if (typeof window.chromaglassHexCacheSize !== 'function') throw new Error('chromaglassHexCacheSize hook missing');
    return window.chromaglassHexCacheSize();
  });
  const governorBefore = await display.evaluate(() => {
    const g = window.chromaglassGovernor?.();
    if (!g) return null;
    return { rungs: g.rungs?.length ?? 0, rungIndex: g.rungIndex, failed: g.failedCount ?? 0 };
  });

  // Send malformed patch and gesture over a controller socket
  const ws = new WebSocket(`ws://localhost:${PORT}/remote-ws`);
  await new Promise((resolve, reject) => {
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'hello', role: 'controller', key: KEY }));
      resolve();
    };
    ws.onerror = reject;
  });

  // 1. Send malformed patch: simResolution: "x", invalid types (null for numeric),
  // unknown key, and a valid key (globalSpeed: 0.25) as positive control
  ws.send(JSON.stringify({
    type: 'patch',
    settings: {
      simResolution: 'x',
      zoom: null,
      notARealSettingAtAll: 9999,
      globalSpeed: 0.25,
    },
  }));

  // 2. Send 1,000-character colour gesture and malformed gestures (non-finite x/y/dx/dy)
  const longColor = '#' + 'f'.repeat(1000);
  // Valid x/y with long colour to test socket's colour-length guard
  ws.send(JSON.stringify({
    type: 'drop',
    x: 0.5,
    y: 0.5,
    layer: 0,
    amount: 0.5,
    color: longColor,
  }));
  // Bad x drop sent separately to test coordinate validation
  ws.send(JSON.stringify({
    type: 'drop',
    x: 'notANumber',
    y: 0.5,
    layer: 0,
    amount: 0.5,
    color: '#ff0000',
  }));
  ws.send(JSON.stringify({
    type: 'dye',
    color: longColor,
  }));
  ws.send(JSON.stringify({
    type: 'blow',
    x: 0.5,
    y: 'notANumber',
    layer: 0,
    dx: 'notANumber',
    dy: 'alsoNotANumber',
  }));

  // Also call hexToRgb directly with 1,000-char colour to ensure it rejects caching
  await display.evaluate((c) => {
    if (typeof window.chromaglassHexToRgb !== 'function') throw new Error('chromaglassHexToRgb hook missing');
    return window.chromaglassHexToRgb(c);
  }, longColor);

  // Wait for batches to settle
  await display.waitForTimeout(400);

  const settingsAfter = await shown();
  const cacheAfter = await display.evaluate(() => {
    if (typeof window.chromaglassHexCacheSize !== 'function') throw new Error('chromaglassHexCacheSize hook missing');
    return window.chromaglassHexCacheSize();
  });
  const governorAfter = await display.evaluate(() => {
    const g = window.chromaglassGovernor?.();
    if (!g) return null;
    return { rungs: g.rungs?.length ?? 0, rungIndex: g.rungIndex, failed: g.failedCount ?? 0 };
  });
  const hasLongColor = await display.evaluate((c) => {
    if (typeof window.chromaglassHexCacheHas !== 'function') throw new Error('chromaglassHexCacheHas hook missing');
    return window.chromaglassHexCacheHas(c);
  }, longColor);

  // Directly verify sanitizePatch rejects NaN and Infinity in JS
  const nanDropped = await display.evaluate(() => {
    if (typeof window.chromaglassSanitizePatch !== 'function') throw new Error('chromaglassSanitizePatch hook missing');
    const res = window.chromaglassSanitizePatch({ globalSpeed: NaN, zoom: Infinity, boundaryContrast: -Infinity });
    return Object.keys(res).length === 0;
  });

  // Verify 512-entry eviction
  const cacheEviction = await display.evaluate(() => {
    if (typeof window.chromaglassHexToRgb !== 'function') throw new Error('chromaglassHexToRgb hook missing');
    if (typeof window.chromaglassHexCacheSize !== 'function') throw new Error('chromaglassHexCacheSize hook missing');
    if (typeof window.chromaglassHexCacheHas !== 'function') throw new Error('chromaglassHexCacheHas hook missing');
    const firstColor = '#000001';
    window.chromaglassHexToRgb(firstColor);
    for (let i = 2; i <= 600; i++) {
      window.chromaglassHexToRgb('#' + i.toString(16).padStart(6, '0'));
    }
    const size = window.chromaglassHexCacheSize();
    const hasFirst = window.chromaglassHexCacheHas(firstColor);
    const hasLast = window.chromaglassHexCacheHas('#' + (600).toString(16).padStart(6, '0'));
    return { size, hasFirst, hasLast };
  });

  check('valid setting in the same patch lands (positive control)', settingsAfter.globalSpeed === 0.25, `globalSpeed is ${settingsAfter.globalSpeed}`);
  check('malformed simResolution "x" is dropped', settingsAfter.simResolution === settingsBefore.simResolution, `simResolution is ${JSON.stringify(settingsAfter.simResolution)}`);
  check('null/invalid type in patch is dropped', settingsAfter.zoom === settingsBefore.zoom, `zoom is ${settingsAfter.zoom}`);
  check('unknown settings are dropped', !('notARealSettingAtAll' in settingsAfter), 'unknown key dropped');
  check('NaN and Infinity numbers are dropped by sanitizePatch', nanDropped, 'non-finite dropped');
  if (governorBefore) {
    check('governor ladder is untouched by malformed simResolution', governorBefore.rungs > 0 && JSON.stringify(governorAfter) === JSON.stringify(governorBefore), `${JSON.stringify(governorBefore)} → ${JSON.stringify(governorAfter)}`);
  } else {
    console.log('skip  governor ladder is untouched by malformed simResolution — no plate in this environment (needs WebGPU on Measure; measured on Mac / qa)');
  }
  check('1000-character colour is not cached in hexCache', cacheAfter === cacheBefore && !hasLongColor, `hexCache size ${cacheBefore} → ${cacheAfter}, in cache: ${hasLongColor}`);
  check('hexCache caps at 512 entries and evicts oldest', cacheEviction.size === 512 && !cacheEviction.hasFirst && cacheEviction.hasLast, `size: ${cacheEviction.size}, oldest evicted: ${!cacheEviction.hasFirst}, newest present: ${cacheEviction.hasLast}`);

  ws.close();
} catch (err) {
  check('the run completed', false, String(err).split('\n').slice(0, 12).join(' | '));
} finally {
  check('no page threw', errors.length === 0, errors.slice(0, 3).join('; '));
  await browser.close();
  stop(server);
}
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
