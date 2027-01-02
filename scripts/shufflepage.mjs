#!/usr/bin/env node
/**
 * Favorites and Shuffle on the real page (PLAN 14z-7, 14z-8; `npm run
 * shufflepage`, about four minutes; it builds first).
 *
 * `npm run shuffle` holds the rules in node: which looks are starred, when a
 * change is due, which look is picked. It cannot say whether any of it is
 * wired: that the star on a card is a star and not a second way to send the
 * look, that a phone's tap in the starring mode stars and does not change the
 * wall, or that the page with Shuffle on a Timer really does move to another
 * starred look by itself. Those are what this asks, of the built app, in a
 * browser.
 *
 * The desk (1440 wide):
 *
 *  1. Every card of the Looks grid wears a star, none lit on a fresh page.
 *  2. Pressing a card's star lights it, writes the look to the starred list
 *     and does NOT send the look: the look on the glass is the one it was and
 *     the grid is still open. (The star sits on the card, and a press that
 *     fell through to the card would change the wall in front of a room.)
 *  3. Pressing it again takes the star off.
 *  4. Three looks starred, the page opened again: the three stars are still
 *     lit. The list is the browser's, not the page's.
 *  5. The control: a page that never touched Shuffle has it Off, and with
 *     three looks starred the look on the glass is the same after STILL_S.
 *     Without this, 6 could pass on anything else that changes a look.
 *  6. Shuffle On a Timer, every ten seconds (the dial's shortest): the look
 *     changes within FIRST_S and changes again, every look it went to is one
 *     of the three starred, and neither change is early. The first comes no
 *     sooner than a stay after Shuffle was turned on; the second no sooner
 *     than a stay after the first had ARRIVED (its fade is four seconds at
 *     the least, so 13.5 s apart). A shuffle that changed the look on every
 *     tick, or counted a stay from the moment a look was sent, passes neither.
 *  7. A hand's Go is left alone. Six seconds into a stay the page is sent
 *     Spiral Galaxy (not starred) over eight seconds, as ⇧⏎ in the palette does.
 *     The check review (2027-01-02) found the first build replaced such a
 *     look four seconds into its own fade: the hook restarted the stay when
 *     React heard of the new look, which is when the fade ends. So: the look
 *     goes up, and nothing replaces it until 17.5 s after it was sent (its
 *     fade, then a whole stay); then Shuffle does carry on, to a starred look.
 *  8. A stopped show is held. Stopped (the play toggle) for 25 s, longer than
 *     a stay and a fade together, the look does not change; started again,
 *     it changes, and not before a whole stay has gone by.
 *  9. Back to Off, it stops: the look that was up stays up for HOLD_S, which
 *     is longer than any gap between two changes measured above, so a timer
 *     left running after Off could not hide in it.
 * 14. Go On set to Bar, Shuffle's own change goes through the wait a hand's Go
 *     goes through (PLAN 14z-9): the desk draws a look waiting, then the look
 *     lands, and it is a starred one. This page has no sound, so the ear has
 *     no tempo and the wait gives up after a third of a second; where a wait
 *     lands with a tempo is `npm run goland`'s. The control is every change in
 *     lines 6 to 9, made with Go On at Now: none of them drew a wait.
 * 15. Shuffle turned off while its look waits: that look never lands. The press
 *     is made by the page itself the moment the wait is drawn, since a third
 *     of a second is too short to answer from outside.
 *
 * The phone (390 x 844, touch), a browser of its own with no stars:
 *
 * 10. The Looks sheet has "Star looks", and no look can be starred by a tap
 *     until it is pressed.
 * 11. In the starring mode a tap on a look stars it, the sheet stays open and
 *     the look on the glass does not change; a second tap takes the star off.
 * 12. "Done" leaves the mode: the starred look wears its mark, the button
 *     says how many are starred, and a tap on that look sends it as a tap
 *     always did (the mark takes no taps).
 * 13. Closing the sheet in the mode ends the mode: the sheet never opens
 *     starring, with nobody remembering having turned it on.
 *
 * What the page lines leave to node: the Design desk, a running sequence and
 * a render hold Shuffle by the same one call as the stopped show (`step` in
 * src/lib/shuffle.ts, asked hold by hold in `npm run shuffle` 6c); only the
 * stopped show and the fade are pressed here.
 *
 * What it does not ask: a change on a drop needs a song with a drop in it, and
 * the page's own hearing of one is `npm run shape`'s; the rule that turns
 * a drop into a change is `npm run shuffle` lines 5a to 5i.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port, untilServing } from './chromium.mjs';

const STILL_S = Number(process.env.SHUFFLEPAGE_STILL_S ?? 14);
const FIRST_S = Number(process.env.SHUFFLEPAGE_FIRST_S ?? 30);
/** Ten seconds is the dial's shortest stay and the one every line here runs at; a change under this after the last is early. */
const STAY_S = 10;
const EARLY_S = STAY_S - 0.5;
const PORT = port(4354, 'SHUFFLEPAGE_PORT');
const STARRED = ['classic', 'roy', 'comet'];
/** The look a hand sends in line 7: not starred, so Shuffle itself never goes to it, and not on hold (a held look plays its stand-in and the glass would name that). */
const HAND = 'spiral-galaxy';
const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await untilServing(PORT, { child: server });

// The plate's resolution changes nothing asked here, so a small canvas spares the software renderer (as scripts/phone.mjs).
const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35&play=0`;
const browser = await launchChromium(chromium);
const errors = [];

/** The look on the glass, as the plate itself reports it, and the starred list as the browser holds it. */
const glass = (page) => page.evaluate(() => window.chromaglassDebug?.().plate ?? null);
const stored = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('chromaglass-favorites') ?? '[]'); } catch { return 'unreadable'; } });
const lit = (page, testId) => page.getByTestId(testId).first().getAttribute('aria-pressed', { timeout: 5_000 }).catch(() => null);
const shown = (page, testId) => page.getByTestId(testId).first().isVisible().catch(() => false);
/**
 * Every look the glass showed over `seconds`, in order, each with the wall
 * clock's time it was first seen, read four times a second; `until` ends it
 * early. A change is seen up to a quarter second late and never early, so a
 * gap measured from a moment before a press is never shorter than the real one.
 */
async function trace(page, seconds, until = () => false) {
  const seen = [{ id: await glass(page), at: Date.now() }];
  const t0 = Date.now();
  while (Date.now() - t0 < seconds * 1000 && !until(seen)) {
    await page.waitForTimeout(250);
    const now = await glass(page);
    if (now !== seen[seen.length - 1].id) seen.push({ id: now, at: Date.now() });
  }
  return seen;
}
const watch = async (page, seconds, until = () => false) => (await trace(page, seconds, (seen) => until(seen.map(e => e.id)))).map(e => e.id);
const secs = (a, b) => (a - b) / 1000;

try {
  // ── The desk ─────────────────────────────────────────────────────────
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const desk = async () => {
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
    await page.goto(URL, { waitUntil: 'load' });
    for (let i = 0; i < 240 && !(await page.getByTestId('perform-desk').count()); i++) await page.waitForTimeout(250);
    await page.waitForTimeout(800);
    return page;
  };
  /** The Looks grid is the first row of the look's own menu (scripts/looksgrid.mjs has why it is two presses). */
  const openGrid = async (page) => {
    for (let i = 0; i < 3 && !(await shown(page, 'looks-grid')); i++) {
      if (!(await page.getByTestId('doc-menu').count())) {
        await page.getByTestId('doc-menu-button').first().click({ timeout: 5_000 }).catch(() => {});
        await page.getByTestId('doc-menu').first().waitFor({ timeout: 3_000 }).catch(() => {});
      }
      await page.getByTestId('looks-grid-open').first().click({ timeout: 5_000 }).catch(() => {});
      await page.getByTestId('looks-grid').first().waitFor({ timeout: 4_000 }).catch(() => {});
    }
    return shown(page, 'looks-grid');
  };

  let page = await desk();
  const open = await openGrid(page);
  const cards = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="looks-grid"]');
    const stars = [...(root?.querySelectorAll('[data-testid^="fav-"]') ?? [])];
    // A card is a `looks-grid-<id>` button (the grid's own Close button aside); its star is the next thing in its wrapper.
    const bare = [...(root?.querySelectorAll('button[data-testid^="looks-grid-"]:not([data-testid="looks-grid-close"])') ?? [])]
      .filter(b => b.nextElementSibling?.getAttribute('data-testid') !== `fav-${(b.dataset.testid ?? '').slice('looks-grid-'.length)}`);
    const all = root?.querySelectorAll('button[data-testid^="looks-grid-"]:not([data-testid="looks-grid-close"])').length ?? 0;
    return { cards: all, stars: stars.length, on: stars.filter(s => s.getAttribute('aria-pressed') === 'true').length, bare: bare.length };
  });
  check('1. the Looks grid opens, every card wears a star and none is lit on a fresh page',
    open && cards.cards >= 20 && cards.stars === cards.cards && cards.on === 0 && cards.bare === 0, `grid ${open ? 'open' : 'not open'}, ${cards.cards} cards, ${cards.stars} stars, ${cards.on} lit, ${cards.bare} cards without one`);

  const before = await glass(page);
  await page.getByTestId('fav-roy').first().click({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const after = { lit: await lit(page, 'fav-roy'), list: await stored(page), glass: await glass(page), grid: await shown(page, 'looks-grid') };
  check('2. a press on a card\'s star lights it, writes the look to the list and does not send the look',
    after.lit === 'true' && JSON.stringify(after.list) === '["roy"]' && before === 'classic' && after.glass === before && after.grid,
    `star ${after.lit}, list ${JSON.stringify(after.list)}, glass ${before} -> ${after.glass}, grid ${after.grid ? 'open' : 'closed'}`);

  await page.getByTestId('fav-roy').first().click({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400);
  const off = { lit: await lit(page, 'fav-roy'), list: await stored(page) };
  check('3. a second press takes the star off', off.lit === 'false' && JSON.stringify(off.list) === '[]', `star ${off.lit}, list ${JSON.stringify(off.list)}`);

  for (const id of STARRED) await page.getByTestId(`fav-${id}`).first().click({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.close();
  page = await desk();
  const again = await openGrid(page);
  const kept = [];
  for (const id of STARRED) kept.push(await lit(page, `fav-${id}`));
  const others = await page.evaluate(() => [...document.querySelectorAll('[data-testid="looks-grid"] [data-testid^="fav-"][aria-pressed="true"]')].length);
  check('4. three looks starred and the page opened again: the three are still starred, and only they',
    again && kept.every(k => k === 'true') && others === STARRED.length, `${STARRED.map((id, i) => `${id} ${kept[i]}`).join(', ')}; ${others} lit in all`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // 5. The control: off by default, and nothing changes the look.
  const fresh = await page.evaluate(() => { const s = window.chromaglassSettings(); return { mode: s.lookShuffle, every: s.lookShuffleEvery }; });
  const still = await watch(page, STILL_S);
  check(`5. control: Shuffle is Off on a page that never touched it, and the look holds for ${STILL_S} s with three looks starred`,
    fresh.mode === 'off' && fresh.every === 60 && still.length === 1 && still[0] === 'classic', `Shuffle ${fresh.mode}, every ${fresh.every} s, glass ${still.join(' -> ')}`);

  // What the desk draws of a look waiting for the music (components/GoOnMusic.tsx), for 14 and 15 and their control.
  await page.evaluate(() => {
    window.__waits = 0;
    window.__onWait = null;
    let drawn = false;
    new MutationObserver(() => {
      const now = !!document.querySelector('[data-go="waiting"]');
      if (now && !drawn) { window.__waits++; window.__onWait?.(); }
      drawn = now;
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-go'] });
  });
  const waits = () => page.evaluate(() => window.__waits);

  // 6. On a Timer, at the dial's shortest. Every clock below is read BEFORE the press it times, so a gap can only read long.
  const on = Date.now();
  await page.evaluate(() => window.chromaglassSettings({ lookShuffle: 'timer', lookShuffleEvery: 10 }));
  const toured = await trace(page, FIRST_S * 2 + 10, (seen) => seen.length >= 3);
  const went = toured.slice(1);
  const firstAfter = went[0] ? secs(went[0].at, on) : NaN;
  const gap = went[1] ? secs(went[1].at, went[0].at) : NaN;
  check(`6. Shuffle On a Timer every ${STAY_S} s: the look changes by itself, twice, only to starred looks, the first no sooner than a stay after it was turned on and the second a stay after the first had faded in`,
    went.length >= 2 && went.every(e => STARRED.includes(e.id)) && went[0].id !== 'classic' && went[1].id !== went[0].id
      && firstAfter >= EARLY_S && firstAfter <= FIRST_S && gap >= EARLY_S + 4,
    `glass ${toured.map(e => e.id).join(' -> ')}; first change ${firstAfter.toFixed(1)} s after Shuffle was turned on, the second ${gap.toFixed(1)} s after it (starred: ${STARRED.join(', ')})`);

  // 7. A hand's slow Go, six seconds into the stay, is not replaced mid-fade.
  await page.waitForTimeout(6000);
  const sentAt = Date.now();
  await page.evaluate(() => window.chromaglassGo('spiral-galaxy', 8));
  const afterHand = (seen) => { const g = seen.findIndex(e => e.id === HAND); return g >= 0 ? seen[g + 1] : undefined; };
  const handed = await trace(page, 8 + STAY_S + 25, (seen) => !!afterHand(seen));
  const went7 = handed.some(e => e.id === HAND);
  const next7 = afterHand(handed);
  const stayed = next7 ? secs(next7.at, sentAt) : NaN;
  check(`7. a hand's Go to Spiral Galaxy over 8 s, six seconds into a stay, is left alone: nothing replaces it until its fade and a whole stay are over (${8 + EARLY_S} s), and then Shuffle carries on to a starred look`,
    went7 && !!next7 && STARRED.includes(next7.id) && stayed >= 8 + EARLY_S,
    `glass ${handed.map(e => e.id).join(' -> ')}; ${went7 ? (next7 ? `replaced ${stayed.toFixed(1)} s after it was sent` : 'never replaced: Shuffle did not carry on') : 'Spiral Galaxy never went up'}`);

  // 8. A stopped show is held; started again it gets a whole stay.
  await page.evaluate(() => window.chromaglassAction('play-toggle'));
  const stopped = await trace(page, 25);
  const startedAt = Date.now();
  await page.evaluate(() => window.chromaglassAction('play-toggle'));
  const resumed = await trace(page, FIRST_S + 10, (seen) => seen.length >= 2);
  const resumedAfter = resumed[1] ? secs(resumed[1].at, startedAt) : NaN;
  check('8. the show stopped for 25 s: the look does not change; started again, it changes, and not before a whole stay',
    stopped.length === 1 && resumed.length >= 2 && STARRED.includes(resumed[1].id) && resumedAfter >= EARLY_S,
    `stopped: glass ${stopped.map(e => e.id).join(' -> ')}; started again: ${resumed.map(e => e.id).join(' -> ')}${resumed[1] ? ` after ${resumedAfter.toFixed(1)} s` : ', no change'}`);

  // 9. And off again, for longer than any gap between two changes seen above.
  const up = resumed[resumed.length - 1].id;
  const HOLD_S = Math.max(25, Math.ceil(1.5 * Math.max(gap || 0, resumedAfter || 0)));
  await page.evaluate(() => window.chromaglassSettings({ lookShuffle: 'off' }));
  await page.waitForTimeout(500);
  const held = await watch(page, HOLD_S);
  check(`9. back to Off, the look that was up holds for ${HOLD_S} s`, held.length === 1 && held[0] === up && STARRED.includes(up), `glass ${held.join(' -> ')} (was ${up})`);

  // 14. Go On at Bar: the timer's change waits as a hand's Go does, then lands.
  const unasked = await waits();
  await page.evaluate(() => window.chromaglassSettings({ lookShuffle: 'timer', goOn: 'bar' }));
  const onBar = await trace(page, FIRST_S + 10, (seen) => seen.length >= 2);
  const asked = await waits() - unasked;
  check('14. with Go On at Bar, Shuffle\'s change is drawn waiting and then lands on a starred look; at Now, none of the changes above ever waited',
    unasked === 0 && asked === 1 && onBar.length === 2 && STARRED.includes(onBar[1].id), `${unasked} waits at Now, ${asked} at Bar, glass ${onBar.map(e => e.id).join(' -> ')}`);

  // 15. Turned off as its look waits, the look does not land.
  await page.evaluate(() => { window.__onWait = () => { window.__offAt = performance.now(); window.chromaglassSettings({ lookShuffle: 'off' }); }; });
  const calledOff = await trace(page, FIRST_S + 15);
  const end = await page.evaluate(() => ({ waits: window.__waits, mode: window.chromaglassSettings().lookShuffle }));
  check('15. Shuffle turned off while its look waits for the bar: that look never lands',
    end.waits === unasked + asked + 1 && end.mode === 'off' && calledOff.length === 1, `${end.waits - unasked - asked} wait, Shuffle ${end.mode}, glass ${calledOff.map(e => e.id).join(' -> ')}`);
  await ctx.close();

  // ── The phone ────────────────────────────────────────────────────────
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const phone = await pctx.newPage();
  phone.setDefaultTimeout(60_000);
  phone.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
  await phone.goto(URL, { waitUntil: 'load' });
  for (let i = 0; i < 240 && !(await phone.getByTestId('phone-open-looks').count()); i++) await phone.waitForTimeout(250);
  await phone.waitForTimeout(800);
  const tap = async (testId) => { await phone.getByTestId(testId).first().tap({ timeout: 10_000 }).catch(() => {}); await phone.waitForTimeout(300); };
  const text = (testId) => phone.getByTestId(testId).first().innerText({ timeout: 5_000 }).then(t => t.replace(/\s+/g, ' ').trim(), () => '');

  await tap('phone-open-looks');
  const sheet = await shown(phone, 'phone-sheet-looks');
  const says = await text('phone-fav-pick');
  const early = await phone.locator('[data-testid^="phone-fav-"]:not([data-testid="phone-fav-pick"]):not([data-testid="phone-fav-count"])').count();
  check('10. the phone\'s Looks sheet has "Star looks", and no look can be starred until it is pressed',
    sheet && /Star looks/.test(says) && /For Shuffle/.test(says) && early === 0, `sheet ${sheet ? 'open' : 'closed'}, button "${says}", ${early} star buttons before`);

  const pBefore = await glass(phone);
  await tap('phone-fav-pick');
  const mode = await lit(phone, 'phone-fav-pick');
  await tap('phone-fav-comet');
  await phone.waitForTimeout(1200);
  const starred = { lit: await lit(phone, 'phone-fav-comet'), list: await stored(phone), glass: await glass(phone), sheet: await shown(phone, 'phone-sheet-looks') };
  await tap('phone-fav-roy');
  const roy1 = await lit(phone, 'phone-fav-roy');
  await tap('phone-fav-roy');
  const roy2 = { lit: await lit(phone, 'phone-fav-roy'), list: await stored(phone) };
  check('11. in the starring mode a tap stars the look, the sheet stays open and the glass does not change; a second tap takes it off',
    mode === 'true' && starred.lit === 'true' && JSON.stringify(starred.list) === '["comet"]' && starred.glass === pBefore && starred.sheet
      && roy1 === 'true' && roy2.lit === 'false' && JSON.stringify(roy2.list) === '["comet"]',
    `mode ${mode}, comet ${starred.lit}, list ${JSON.stringify(starred.list)}, glass ${pBefore} -> ${starred.glass}, sheet ${starred.sheet ? 'open' : 'closed'}; roy ${roy1} then ${roy2.lit}`);

  await tap('phone-fav-pick');
  const done = { mode: await lit(phone, 'phone-fav-pick'), says: await text('phone-fav-pick'), mark: await phone.getByTestId('phone-fav-mark-comet').count(), buttons: await phone.getByTestId('phone-fav-comet').count() };
  await tap('phone-look-comet');
  // A look sent from the sheet closes it and is on the glass once its fade has begun.
  const sent = await watch(phone, 12, (seen) => seen[seen.length - 1] === 'comet');
  check('12. Done: the starred look wears its mark, the button counts it, and a tap on that look sends it as before',
    done.mode === 'false' && /1 starred/.test(done.says) && done.mark === 1 && done.buttons === 0 && sent[sent.length - 1] === 'comet',
    `mode ${done.mode}, button "${done.says}", ${done.mark} mark, ${done.buttons} star buttons, glass ${sent.join(' -> ')}`);

  if (await shown(phone, 'phone-sheet-looks')) await phone.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } }).catch(() => {});
  await phone.waitForTimeout(500);
  await tap('phone-open-looks');
  await tap('phone-fav-pick');
  const inMode = await lit(phone, 'phone-fav-pick');
  await phone.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } }).catch(() => {});
  await phone.waitForTimeout(600);
  const closed = !(await shown(phone, 'phone-sheet-looks'));
  await tap('phone-open-looks');
  const reopened = { mode: await lit(phone, 'phone-fav-pick'), buttons: await phone.getByTestId('phone-fav-comet').count(), mark: await phone.getByTestId('phone-fav-mark-comet').count() };
  check('13. closing the sheet in the mode ends the mode', inMode === 'true' && closed && reopened.mode === 'false' && reopened.buttons === 0 && reopened.mark === 1,
    `in the mode ${inMode}, sheet ${closed ? 'closed' : 'still open'}, reopened: mode ${reopened.mode}, ${reopened.buttons} star buttons, ${reopened.mark} mark`);
  await pctx.close();

  check('and no page error on the way', errors.length === 0, errors.slice(0, 2).join(' | ').slice(0, 200));
} finally { await browser.close(); stop(); }
const failed = checks.filter(c => !c).length;
console.log(`${checks.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
