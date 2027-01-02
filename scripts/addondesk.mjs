/**
 * The add-on panel as a performer meets it, for `npm run addonpanel`
 * (PLAN 61c-2): the built app from the real show server in Chromium, with the
 * settings read back by a second machine on the link. What each group asks,
 * and the names it looks for on the screen, are at the top of
 * scripts/addonpanel.mjs.
 *
 * The show is read through a phone's own socket and never through the panel,
 * because a panel that draws a switch as on and runs nothing would agree with
 * itself perfectly.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASKS, DICE, mover, scripted, swirl, text } from './addonfiles.mjs';
import { LOOP } from './addonscripts.mjs';
import { SHOW_KEY, connect, startServer } from './addonshow.mjs';
import { sleep } from './linkscript.mjs';

const DESK = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
/**
 * How long anything may take to come true. A look going up or a page opening moves the dials, and
 * the guard takes that for the performer's hand and holds an add-on off them for ten seconds
 * (`HAND_MS`, server/assistant.js); then the dial glides. What is timed for itself is said where it is.
 */
const SOON = 25_000;
const near = (a, b, by = 0.03) => typeof a === 'number' && Math.abs(a - b) <= by;
const until = async (f, ms = SOON) => { for (const end = Date.now() + ms; ;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(60); } };

/** One show: its server, and a performer's browser whose storage outlives a reload. */
export async function openShow(browser, at, { phone = false, init = null, arg = null } = {}) {
  const show = await startServer('server/remote-server.js', at, mkdtempSync(join(tmpdir(), 'addonpanel-')), null);
  const context = await browser.newContext(phone ? PHONE : DESK);
  await context.addInitScript(() => { if (!localStorage.getItem('chromaglass-desk-mode')) localStorage.setItem('chromaglass-desk-mode', 'perform'); });
  if (init) await context.addInitScript(init, arg);
  const page = await context.newPage(), faults = [], frames = [];
  page.setDefaultTimeout(SOON);
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 160)));
  page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => { if (typeof payload === 'string') { try { frames.push(JSON.parse(payload).type); } catch { /* not ours */ } } }));
  const other = await connect(at, { type: 'hello', role: 'controller', key: SHOW_KEY });
  const s = {
    page, faults, frames, phone,
    /** The show as another machine has it. */
    state: () => other.of('state').at(-1)?.state,
    get: (k) => s.state()?.settings?.[k],
    /** The performer's own hand on a dial, from the phone in their pocket. */
    hand: (settings) => other.send({ type: 'patch', settings }),
    comes: async (k, want, by) => { await until(() => near(s.get(k), want, by)); return near(s.get(k), want, by); },
    async load() {
      frames.length = 0;
      await page.goto(`http://127.0.0.1:${at}/?debug&gpu=mid&tier=local&look=classic${phone ? '&play=0' : ''}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__cgAddons, null, { timeout: 60_000 });
      await until(() => frames.includes('lights'), 60_000);
      await sleep(500);
    },
    at: (id) => page.getByTestId(id),
    seen: (id) => page.getByTestId(id).first().isVisible().catch(() => false),
    /** The panel, wherever this layout keeps it. */
    async open() {
      if (await s.seen('addons-panel')) return true;
      if (phone) {
        await s.at('phone-open-more').tap();
        const card = s.at('phone-addons');
        await card.waitFor({ timeout: 5000 }).catch(() => {});
        if (!await card.count()) return false;
        await card.scrollIntoViewIfNeeded();
        // A card that folds is opened by its own heading; one that does not is open.
        if (!await s.seen('addons-panel')) await card.locator('button').first().tap().catch(() => {});
      } else {
        await s.at('panel-browser-button').click();
        await s.at('panel-browser-search').fill('add-ons');
        await s.at('panel-browser-row-addons').waitFor({ timeout: 5000 }).catch(() => {});
        if (!await s.at('panel-browser-row-addons').count()) { await page.keyboard.press('Escape'); return false; }
        await page.keyboard.press('Shift+Enter');
      }
      return !!await until(() => s.seen('addons-panel'), 5000);
    },
    /** Put away, as it is for most of a night. */
    async close() {
      if (!await s.seen('addons-panel')) return true;
      if (phone) await page.keyboard.press('Escape');
      else {
        // The way to shut a panel shows only while the pointer is over it.
        await s.at('floating-addons').hover({ position: { x: 24, y: 10 }, timeout: 5000 }).catch(() => {});
        await page.locator('[data-testid="floating-addons"] button[aria-label*="lose"]').first().click({ timeout: 5000 }).catch(() => {});
      }
      return !!await until(async () => !await s.seen('addons-panel'), 3000);
    },
    /** A file handed over as a person does, by the picker behind the button. */
    async add(v, name = 'an.chromaglass-addon.json') { await s.at('addon-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text(v)) }); await sleep(250); },
    row: (id) => page.locator(`[data-testid="addon-row"][data-addon="${id}"]`),
    rows: () => page.locator('[data-testid="addon-row"]').evaluateAll((l) => l.map((e) => e.dataset.addon)),
    inRow: (id, what) => s.row(id).getByTestId(what),
    isOn: async (id) => (await s.inRow(id, 'addon-switch').getAttribute('aria-checked').catch(() => null)) === 'true',
    async press(id) { const b = s.inRow(id, 'addon-switch'); await b.scrollIntoViewIfNeeded(); if (phone) await b.tap(); else await b.click(); },
    async turn(id, on = true) { if (await s.isOn(id) !== on) await s.press(id); return !!await until(async () => await s.isOn(id) === on, 5000); },
    /** Its dial put `t` of the way along, as a drag leaves it. */
    move: (id, key, t) => s.row(id).locator(`[data-dial="${key}"] input[type=range]`).evaluate((el, v) => {
      const lo = Number(el.min || 0), hi = Number(el.max || 100);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(lo + (hi - lo) * v));
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    }, t),
    /** How far along its dial is drawn, 0 to 1. */
    along: (id, key) => s.row(id).locator(`[data-dial="${key}"] input[type=range]`).evaluate((el) => (Number(el.value) - Number(el.min || 0)) / (Number(el.max || 100) - Number(el.min || 0))),
    /** What the app itself says is running, whatever is drawn. */
    running: () => page.evaluate(() => window.__cgAddons.now().filter((a) => a.state !== 'ended').length),
    workers: () => page.workers().filter((w) => /addonWorker/.test(w.url())).length,
    /** Nothing running for as long as `ms`, looked at all the way through. */
    async quiet(ms = 3000) { let most = 0; for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) most = Math.max(most, await s.running(), s.workers()); return most === 0 && !frames.includes('addon-on'); },
    async end() { other.close(); await context.close(); await show.stop(); },
  };
  return s;
}

const SWIRL = swirl().made.id;
/** The rows of a group, and the one that ends it. */
const list = (s) => { const rows = []; return { rows, row: (name, ok, detail) => rows.push([name, !!ok, String(detail)]), done: () => { rows.push(['nothing on the page threw', !s.faults.length, s.faults[0] ?? '0 errors']); return rows; } }; };

/**
 * A hand on a dial an add-on wants (61c-7). The guard keeps it for the performer for ten seconds and
 * tells only the add-on, so until this line was there an add-on turned on just after a look change did
 * nothing and looked broken. One hand, and three add-ons under it: one that goes on asking and is told
 * yes about everything else meanwhile, which must not take the line away; one that asks once and never
 * again, whose line has only a clock to end it; and one turned off while it waits.
 */
async function waitRows(s, row) {
  const ASK = 'studio.asks', ONCE = 'studio.dice';
  const line = (id) => s.inRow(id, 'addon-waiting').innerText({ timeout: 300 }).catch(() => '');
  const words = async () => (await Promise.all([ASK, ONCE, SWIRL].map((id) => s.inRow(id, 'addon-words').count()))).reduce((a, b) => a + b, 0);
  await s.add(scripted(ASK, 'Asks', ASKS));
  await s.add(scripted(ONCE, 'Dice', DICE));
  await s.turn(ASK);
  await s.comes('spinRpm', 8);
  row('one that nothing holds back says nothing of waiting', !await line(ASK), await line(ASK) || 'no line');
  s.hand({ spinRpm: -5 });
  const at = Date.now(), took = () => (Date.now() - at) / 1000;
  const said = await until(() => line(ASK), 5000), from = took();
  row('while the performer has a dial it wants, its row says it waits, and for which', /waiting for your hand/i.test(said || '') && /Spin Rate/.test(said || '') && await s.isOn(ASK) && !await words(), `"${said || 'nothing'}" after ${from.toFixed(1)} s, ${await words()} addon-words`);
  await s.turn(ONCE);
  const once = await until(() => line(ONCE), 4000), onceAt = took();
  await s.turn(SWIRL);
  const third = await until(() => line(SWIRL), 4000);
  await s.turn(SWIRL, false);
  const left = await until(async () => !await line(SWIRL), 2000);
  row('one turned off while it waits stops saying so', !!third && !!left, `"${third || 'nothing'}", then ${left ? 'no line' : 'still there'}`);
  let gaps = 0, looks = 0;
  for (; took() < 8; await sleep(60)) { looks++; if (!await line(ASK)) gaps++; }
  // The add-on's other dial goes through all this while, so a line that any yes takes away is caught here.
  row('the line stands for as long as the hand does, whatever else it is told yes to', looks > 10 && !gaps && near(s.get('spinRpm'), -5), `missing in ${gaps} of ${looks} looks to ${took().toFixed(1)} s, spinRpm ${s.get('spinRpm')} where the hand left it`);
  const [[gone, to], [over, onceTo]] = await Promise.all([ASK, ONCE].map(async (id) => [await until(async () => !await line(id), 20_000), took()]));
  // Each refusal starts the ten seconds again, so a line that waited for the clock and not for the yes would stand for about twenty.
  row('and goes when its dial is let through', !!gone && to < 15 && await s.comes('spinRpm', 8), `gone after ${to.toFixed(1)} s, spinRpm ${s.get('spinRpm')} for 8`);
  row('one that asks only once says so too, and not for ever', !!once && !!over && onceTo - onceAt < 14 && await s.isOn(ONCE), `"${once || 'nothing'}" from ${onceAt.toFixed(1)} s to ${onceTo.toFixed(1)} s`);
  for (const id of [ASK, ONCE]) { await s.turn(id, false); await s.inRow(id, 'addon-remove').click(); }
}

export async function deskRows(s) {
  const { row, done } = list(s);
  await s.load();
  row('the panel is found by its name in the panel browser', await s.open(), 'searched for "add-ons"');
  row('it starts with none, and nothing to stop', !(await s.rows()).length && !await s.seen('addons-stop-all'), `${(await s.rows()).length} rows`);

  await s.add(swirl({ name: 'Slow <img src=x onerror="window.__cgRan=1"> swirl', description: 'Turns <b>the</b> swirl.' }));
  const said = await s.row(SWIRL).innerText().catch(() => '');
  const live = await s.row(SWIRL).evaluate((e) => e.querySelectorAll('img').length || (window.__cgRan ?? 0)).catch(() => 'no row');
  row('a row says its name, what it does, who made it and its dials', ['Slow <img', 'Turns <b>the</b> swirl.', 'The Dye Works', 'How fast', 'How thick'].every((t) => said.toLowerCase().includes(t.toLowerCase())), JSON.stringify(said.slice(0, 200)));
  row('and a maker’s words are only words', live === 0, `${live} of its tags were taken for the page’s own`);
  await s.add(swirl());
  row('one with the same id takes the old one’s place', same(await s.rows(), [SWIRL]) && !(await s.row(SWIRL).innerText()).includes('<img'), (await s.rows()).join(', '));
  row('one that was added is not running', !await s.isOn(SWIRL) && await s.quiet(1500), `${await s.running()} running`);

  row('its switch turns it on, and its dials start where the file says', await s.turn(SWIRL) && await s.comes('spinRpm', 8) && await s.comes('oilTension', 0.3), `spinRpm ${s.get('spinRpm')} for 8, oilTension ${s.get('oilTension')} for 0.3`);
  // With the panel shut, because on the night it is: a stop that lives in the panel is a search away when it is wanted at once.
  const shut = await s.close(), stop = await s.seen('addons-stop-all'), on = await s.running();
  row('and what stops them all is on the desk while it runs, with the panel shut', shut && stop && on === 1, `the panel ${shut ? 'shut' : 'would not shut'}, ${stop ? 'there' : 'not there'}, ${on} running`);
  await s.open();
  const from = s.frames.length;
  await s.move(SWIRL, 'amount', 1);
  const top = await s.comes('spinRpm', 20), topAt = s.get('spinRpm');
  await s.move(SWIRL, 'amount', 0.25);
  const low = await s.comes('spinRpm', 6.5);
  row('a dial moved while it runs is heard by it', top && low, `spinRpm ${topAt} for 20, then ${s.get('spinRpm')} for 6.5`);
  row('without starting it again', !s.frames.slice(from).includes('addon-on') && await s.isOn(SWIRL), `${s.frames.slice(from).filter((t) => t === 'addon-on').length} starts`);
  await s.move(SWIRL, 'grip', 0.9);
  row('each dial is its own', await s.comes('oilTension', 0.9) && near(s.get('spinRpm'), 6.5, 0.1), `oilTension ${s.get('oilTension')} for 0.9, spinRpm still ${s.get('spinRpm')}`);
  await s.add(swirl({ description: 'The new one.' }));
  await sleep(600);
  row('one put in place of one that is running is not started by it', !await s.isOn(SWIRL) && await s.running() === 0, `${await s.running()} running`);
  await s.move(SWIRL, 'amount', 1);
  await s.turn(SWIRL);
  row('a dial moved while it is off is where it starts', await s.comes('spinRpm', 20), `spinRpm ${s.get('spinRpm')} for 20`);
  row('its switch turns it off', await s.turn(SWIRL, false) && await until(async () => await s.running() === 0 && s.workers() === 0) && !await s.seen('addons-stop-all'), `${await s.running()} running, ${s.workers()} workers`);
  row('and nothing is said of why, since the performer knows', !await s.inRow(SWIRL, 'addon-words').count(), `${await s.inRow(SWIRL, 'addon-words').count()} addon-words`);

  await s.add('function tick() {}');
  const words = await s.at('addon-error').innerText().catch(() => '');
  row('a broken file is said in words, and adds nothing', words.length > 10 && same(await s.rows(), [SWIRL]), words || 'nothing was said');
  await s.add({ ...swirl(), lock: 1 });
  row('so is a locked one', (await s.at('addon-error').innerText().catch(() => '')).includes('locked') && same(await s.rows(), [SWIRL]), await s.at('addon-error').innerText().catch(() => 'nothing was said'));
  // Four letters the server's own names for add-ons have no room for, so an app that hands the file's id straight on is refused by it, and one that only swaps the dot for a dash has two add-ons under one name.
  const long = `studio.${'long-'.repeat(14)}abc`;
  await s.add(mover('dye.works', 'Dot', 'advection', 0.7));
  row('and the words go when a good one is added', !await s.seen('addon-error'), await s.seen('addon-error') ? 'still there' : 'gone');
  await s.add(mover('dye-works', 'Dash', 'oilTension', 0.6));
  await s.add(mover(long, 'Long', 'spinRpm', 14, [2, 20]));
  for (const id of ['dye.works', 'dye-works', long]) await s.turn(id);
  const all = await s.comes('oilTension', 0.6) && await s.comes('spinRpm', 14);
  row('any id a file may have can run, and two that look alike are two', all && await s.running() === 3 && await s.isOn('dye.works') && await s.isOn('dye-works') && await s.isOn(long), `${await s.running()} of 3 running (dye.works, dye-works, and one of ${long.length} letters)`);
  await s.add(scripted('studio.loop', 'Loop', LOOP));
  await s.press('studio.loop');
  const why = await until(async () => (await s.inRow('studio.loop', 'addon-words').innerText().catch(() => '')) || null, SOON);
  row('one that is stopped for harm says why in its row, and its switch is off', /too long/.test(why ?? '') && !await s.isOn('studio.loop') && await s.running() === 3, `"${why}", ${await s.running()} still running`);
  await s.turn(SWIRL);
  await s.add(scripted('studio.fifth', 'Fifth', 'function tick() {}'));
  await s.press('studio.fifth');
  const full = await until(async () => (await s.inRow('studio.fifth', 'addon-words').innerText().catch(() => '')) || null, 5000);
  row('a fifth says there are four already', /four|4/i.test(full ?? '') && !await s.isOn('studio.fifth') && await s.running() === 4, `"${full}", ${await s.running()} running`);
  await s.at('addons-stop-all').click();
  row('one press stops them all', !!await until(async () => await s.running() === 0 && s.workers() === 0, 3000) && !await s.isOn(SWIRL), `${await s.running()} running, ${s.workers()} workers`);
  await s.turn('dye.works');
  await s.inRow('dye.works', 'addon-remove').click();
  await sleep(500);
  row('one taken out stops, and is gone', await s.running() === 0 && !(await s.rows()).includes('dye.works') && (await s.rows()).length === 5, `${(await s.rows()).length} rows, ${await s.running()} running`);
  await waitRows(s, row);
  return done();
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** `luck` is where the dice of `DICE` land for its own id, worked out from the sandbox in Node. */
export async function openingRows(s, luck) {
  const { row, done } = list(s);
  await s.load();
  await s.open();
  await s.add(swirl());
  await s.add(scripted('studio.dice', 'Dice', DICE));
  await s.turn('studio.dice');
  const first = await s.comes('spinRpm', luck), one = s.get('spinRpm');
  row('its luck starts from its own id, as it will in anyone’s app', first, `spinRpm ${one} for ${luck.toFixed(3)}`);
  await s.turn(SWIRL);
  await s.comes('spinRpm', 8);
  const were = await s.running();
  await s.load();
  const still = await s.quiet();
  row('a show opens with every one off, though two were on', were === 2 && still, `${were} on before; ${still ? 'none' : 'some'} on in the first 3 s after`);
  await s.open();
  const on = (await Promise.all([SWIRL, 'studio.dice'].map(s.isOn))).filter(Boolean).length;
  row('and with every one still there', same((await s.rows()).sort(), [SWIRL, 'studio.dice'].sort()) && !on, `${(await s.rows()).join(', ') || 'no rows'}; ${on} drawn as on`);
  await s.turn(SWIRL);
  row('ready to be turned on again', await s.comes('spinRpm', 8), `spinRpm ${s.get('spinRpm')} for 8`);
  await s.inRow('studio.dice', 'addon-remove').click();
  await sleep(300);
  await s.load();
  await s.open();
  row('one taken out stays out', same(await s.rows(), [SWIRL]), (await s.rows()).join(', '));
  return done();
}

export async function phoneRows(s) {
  const { row, done } = list(s);
  await s.load();
  row('the panel is under More', await s.open(), 'phone-open-more, then phone-addons');
  await s.add('not a file');
  row('a broken file is said in words', (await s.at('addon-error').innerText().catch(() => '')).length > 10, await s.at('addon-error').innerText().catch(() => 'nothing was said'));
  await s.add(swirl());
  const said = await s.row(SWIRL).innerText().catch(() => '');
  row('a row says what the desk’s does', ['Slow swirl', 'Turns the swirl', 'The Dye Works', 'How fast', 'How thick'].every((t) => said.toLowerCase().includes(t.toLowerCase())), JSON.stringify(said.slice(0, 160)));
  const box = await s.inRow(SWIRL, 'addon-switch').boundingBox(), dial = await s.row(SWIRL).locator('[data-dial="amount"] input').boundingBox(), panel = await s.row(SWIRL).boundingBox();
  row('its switch and its dials are big enough for a finger, and on the screen', box?.height >= 44 && box.width >= 44 && dial?.height >= 24 && dial.width >= 120 && panel.x >= 0 && panel.x + panel.width <= 390, `the switch ${box?.width.toFixed(0)} by ${box?.height.toFixed(0)}, the dial ${dial?.width.toFixed(0)} by ${dial?.height.toFixed(0)}, the row from ${panel?.x.toFixed(0)} to ${(panel.x + panel.width).toFixed(0)}`);
  row('a tap turns it on', await s.turn(SWIRL) && await s.comes('spinRpm', 8), `spinRpm ${s.get('spinRpm')} for 8`);
  await s.move(SWIRL, 'amount', 1);
  row('and its dial moves the show', await s.comes('spinRpm', 20), `spinRpm ${s.get('spinRpm')} for 20`);
  await s.turn(SWIRL, false);
  await waitRows(s, row);
  await s.turn(SWIRL);
  await s.close();
  const stop = await s.at('addons-stop-all').boundingBox().catch(() => null);
  row('with the sheet put away, what stops them is still at hand', !await s.seen('addons-panel') && stop?.height >= 44, stop ? `${stop.width.toFixed(0)} by ${stop.height.toFixed(0)}` : 'not there');
  await s.at('addons-stop-all').tap().catch(() => {});
  row('and one tap does', !!await until(async () => await s.running() === 0, 3000), `${await s.running()} running`);
  return done();
}

/** A controller with two knobs, plugged in before the page looks. */
export const KNOB = () => {
  localStorage.setItem('chromaglass-midi-enabled', '1');
  const input = { id: 'knob', name: 'Two Knobs', manufacturer: '', type: 'input', state: 'connected', onmidimessage: null };
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([['knob', input]]), outputs: new Map(), onstatechange: null });
  window.__knob = (v, n = 21) => input.onmidimessage?.({ data: new Uint8Array([0xb0, n, v]), timeStamp: performance.now() });
};

export async function midiRows(s) {
  const { row, done } = list(s);
  const { page } = s;
  /** All the way up, down and up again, so an app that waits for a knob to meet its dial and one that does not both end up on it. */
  const sweep = async (end, n = 21) => { for (const [a, b] of [[0, 127], [127, 0], [0, end]]) for (let i = 0; i <= 16; i++) { await page.evaluate(([v, k]) => window.__knob(v, k), [Math.round(a + (b - a) * i / 16), n]); await sleep(12); } };
  await s.load();
  await s.open();
  await s.add(swirl());
  await page.getByTestId('open-all-settings').click();
  await page.getByTestId('settings-nav-midi').click();
  await page.getByTestId('settings-midi-open').click();
  await s.at('midi-tab-addons').click({ timeout: 5000 }).catch(() => {});
  const learn = s.at(`midi-learn-addon:${SWIRL}:amount`), other = s.at(`midi-learn-addon:${SWIRL}:grip`);
  row('its dials are in the MIDI panel, to be learned', await learn.count() === 1 && await other.count() === 1, `${await learn.count() + await other.count()} of 2`);
  await learn.click({ timeout: 5000 }).catch(() => {});
  await page.evaluate(() => window.__knob(64));
  await sleep(300);
  row('a knob is learned for one', !await s.seen('midi-learning') && (await page.evaluate(() => localStorage.getItem('chromaglass-midi-map')) ?? '').includes(SWIRL), await s.seen('midi-learning') ? 'still waiting for a knob' : 'learned');
  await other.click({ timeout: 5000 }).catch(() => {});
  await page.evaluate(() => window.__knob(64, 22));
  await sleep(300);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await s.open();
  await sweep(100);
  row('a knob turned while it is off does not turn it on', await s.quiet(600) && !await s.isOn(SWIRL), `${await s.running()} running`);
  await s.turn(SWIRL);
  await sweep(127);
  const top = await s.comes('spinRpm', 20), at = s.get('spinRpm'), drawn = await s.along(SWIRL, 'amount');
  row('the knob moves the dial, in the show and on the screen', top && drawn > 0.98, `spinRpm ${at} for 20, and the dial drawn ${(100 * drawn).toFixed(0)}% along`);
  const shut = await s.close();
  await sweep(0);
  const low = await s.comes('spinRpm', 2), lowAt = s.get('spinRpm');
  await sweep(64);
  row('over the whole of its travel with the panel shut, and no other dial', shut && low && await s.comes('spinRpm', 11.07, 0.3) && near(s.get('oilTension'), 0.3), `spinRpm ${lowAt} for 2, ${s.get('spinRpm')} for 11.07; oilTension ${s.get('oilTension')} for 0.3`);
  await sweep(127, 22);
  row('a second knob has the second', await s.comes('oilTension', 1) && near(s.get('spinRpm'), 11.07, 0.3), `oilTension ${s.get('oilTension')} for 1, spinRpm still ${s.get('spinRpm')}`);
  await s.load();
  await s.open();
  await s.turn(SWIRL);
  await sweep(127);
  row('the next night it is still learned', await s.comes('spinRpm', 20), `spinRpm ${s.get('spinRpm')} for 20`);
  await s.inRow(SWIRL, 'addon-remove').click();
  await sweep(30);
  row('and a knob for one that is not there does nothing', await s.running() === 0 && !(await s.rows()).length, `${await s.running()} running`);
  return done();
}

export const THREE = () => { if (!localStorage.getItem('chromaglass-setlist')) localStorage.setItem('chromaglass-setlist', JSON.stringify({ name: 'Three', items: [{ id: 'set-a', kind: 'look', ref: 'classic' }, { id: 'set-b', kind: 'look', ref: 'microscopic-chaos', fade: 0 }, { id: 'set-c', kind: 'look', ref: 'classic', fade: 0 }] })); };

export async function setRows(s) {
  const { row, done } = list(s);
  // Said to the chip itself and not pressed with the mouse: the add-on panel floats, and where it lands is over the cues.
  const say = (id, event) => s.at(id).dispatchEvent(event, {}, { timeout: 5000 }).catch(() => {});
  const live = async (item) => { await say(`cue-${item}`, 'dblclick'); await sleep(400); };
  /** The other way an item goes up: pressed once to be next, and then Go. */
  const go = async (item) => { await say(`cue-${item}`, 'click'); await sleep(200); await say('go-button', 'click'); await sleep(400); };
  const keep = async (item) => { await say(`cue-${item}`, 'contextmenu'); await say('cue-menu-addons', 'click'); await sleep(200); if (await s.seen('cue-menu')) await say('cue-menu-close', 'click'); };
  // Which look is up is read off its chip: the show stops naming its look once any dial of it has been moved, and an add-on moves one.
  const up = (item) => until(async () => await s.at(`cue-${item}`).getAttribute('data-state').catch(() => null) === 'live', 8000);
  const HAND = 'studio.hand', [B, C] = ['set-b', 'set-c'];
  await s.load();
  await s.open();
  await s.add(swirl());
  await s.add(mover(HAND, 'Hand', 'advection', 0.7));
  await s.turn(SWIRL);
  await keep(B);
  await s.turn(SWIRL, false);
  await s.turn(HAND);
  await live(B);
  row('an item goes up with the add-on it was given', !!await until(() => s.isOn(SWIRL), 5000) && await s.comes('spinRpm', 8), `spinRpm ${s.get('spinRpm')} for 8`);
  row('its own look goes up as it did', await up(B), await s.at(`cue-${B}`).getAttribute('data-state').catch(() => 'no chip'));
  await live(C);
  const off = !!await until(async () => !await s.isOn(SWIRL), 5000);
  row('the next item, given none, turns it off, and leaves what the performer turned on', off && await s.isOn(HAND), `the set’s ${off ? 'off' : 'still on'}, the performer’s ${await s.isOn(HAND) ? 'still on' : 'off'}`);
  await s.turn(SWIRL);
  await live(B);
  await sleep(500);
  await live(C);
  await sleep(1000);
  row('one the performer had on already is left on, though the item had it too', await s.isOn(SWIRL), await s.isOn(SWIRL) ? 'still on' : 'turned off');
  await s.load();
  const still = await s.quiet();
  row('the show opens with none on, the set list’s too', still, still ? 'none in the first 3 s' : 'one was on');
  // A panel left open is open again after a reload, and this one is about a night when nobody opens it.
  await s.close();
  await go(B);
  const ran = !!await until(async () => await s.running() === 1, 5000), open = await s.seen('addons-panel'), wentUp = !!await up(B);
  row('until its item goes up, by Go and with the panel shut', ran && !open && wentUp, `${await s.running()} running, the panel ${open ? 'open' : 'shut'}, the item ${wentUp ? 'up' : 'not up'}`);
  await s.open();
  row('and it is that one', await s.isOn(SWIRL) && !await s.isOn(HAND), `the set’s ${await s.isOn(SWIRL) ? 'on' : 'off'}, the other ${await s.isOn(HAND) ? 'on' : 'off'}`);
  await live(C);
  await until(async () => !await s.isOn(SWIRL), 5000);
  await s.inRow(SWIRL, 'addon-remove').click();
  await live(B);
  row('an item whose add-on is not here still goes up', await up(B) && await s.running() === 0, `${await s.at(`cue-${B}`).getAttribute('data-state').catch(() => 'no chip')}, ${await s.running()} running`);
  await s.add(swirl());
  await keep(B);
  await live(C);
  await live(B);
  await sleep(1000);
  row('an item told to keep none keeps none', await s.running() === 0, `${await s.running()} running`);
  return done();
}
