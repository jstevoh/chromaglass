/**
 * A hand on a dial inside a glide's own way: the show server's half, for
 * `npm run devicelink` (PLAN 61a-10, and 44d-4 with it). The laptop's page is
 * the other half: `npm run handglide`.
 *
 * What is wrong. A glide goes out to the page as patches, and the page says
 * each back in its next report, so the guard (`echoOf`, server/assistant.js)
 * has to tell its own steps from the performer's hand. It goes by the value:
 * anything between where the glide started and where it is going is the glide.
 * So a hand that takes the dial and stops it somewhere on the way is taken for
 * the glide, the glide rides on over it, and the performer pulls a dial that
 * pulls back. No reading of the numbers can put that right, because a hand
 * that holds a dial still has the glide's own number under it. Who moved it
 * has to be said, and only the page knows.
 *
 * What is to be built. When a person moves a setting at the laptop, the page
 * says so at once, beside its report and not in it:
 *
 *   { "type": "hand-moved", "settings": { "spinRpm": 18 } }
 *
 * the settings that were moved and where the hand has them now. The server
 * takes it from the laptop's page alone, stops whatever glide was on those
 * settings within a tenth of a second (a gadget's, an add-on's and the
 * assistant's: they are one list), holds the setting for the performer's ten
 * seconds as it does already, and passes it to nobody. A glide's other
 * settings go on. It is a hand during a look change too, when every value the
 * page reports is taken for the look's (`quietUntil`). A page one build older
 * says no `hand-moved`, and is judged by the values as it is now; the lines of the
 * gadget role hold that.
 *
 * Whoever builds it adds a mutant for each rule to scripts/devicemutants.mjs
 * with `part: 'hand'` (the four to have: from the laptop alone, the glide is
 * stopped, the setting is held, nobody is sent it). They are not here because
 * a mutant is the exact text of a rule, and there is none yet.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gadget, sleep } from './linkscript.mjs';

/** How long after the hand a step may still arrive: PLAN 44d-4's own number. */
const STOPS_MS = 100;
const said = (m) => (m ? JSON.stringify(m).slice(0, 150) : 'nothing came');

/** `kit` is what scripts/devicelink.mjs starts a show with. `asBefore` says the miss is the one this is owed for: the glide ran on to its end, and the page's word went out to the phones as anything it says does. */
export async function handRows(at, { startServer, openPage, openPhone, pairOne, showKey }) {
  const rows = [];
  const row = (what, ok, detail) => rows.push([what, !!ok, String(detail)]);
  const dir = mkdtempSync(join(tmpdir(), 'devicelink-'));
  // The assistant switched on, so that its glides can be asked for too.
  const show = await startServer(at, dir, { CHROMAGLASS_ASSISTANT: 'play' });
  const page = await openPage(at, show.info.displayKey, { bloom: 0.2, chemistry: 0.2, bubbles: 0.2, beads: 0.2, cells: 0.2, aperture: 0.2 });
  const steps = (k, from = 0) => page.got.filter((r) => r.at >= from && r.m.type === 'patch' && r.m.settings?.[k] !== undefined).map((r) => ({ at: r.at, v: r.m.settings[k] }));
  /**
   * The performer's hand on the desk, as the page says it: the report it always sent, and who it was. The answer is
   * when the glide's steps have to be over: a tenth of a second on, or when the server has read as far as this if that
   * is later, since on a busy machine it can be (the clock's ping, sent behind it, is answered in turn). A step that was
   * on the wire is put right, as the real page is to do.
   */
  const hand = async (k, v, also = {}) => {
    const t0 = performance.now(), pong = () => page.got.find((r) => r.m.type === 'clock-pong' && r.m.t0 === t0);
    for (const [n, x] of Object.entries({ [k]: v, ...also })) page.moved(n, x);
    page.send({ type: 'hand-moved', settings: { [k]: v, ...also } });
    page.send({ type: 'clock-ping', t0 });
    await sleep(STOPS_MS);
    while (!pong() && performance.now() < t0 + 2000) await sleep(5);
    for (const [n, x] of Object.entries({ [k]: v, ...also })) if (page.settings[n] !== x) page.moved(n, x);
    return Math.max(t0 + STOPS_MS, pong()?.at ?? 0);
  };
  /** What the glide did to `k` once it should have been over: nothing. A server that says the hand's own number back does no harm. */
  const after = (k, v, from) => steps(k, from).filter((s) => Math.abs(s.v - v) > 1e-9);
  const rode = (k, v, t) => { const late = after(k, v, t); return late.length ? `${late.length} steps more, to ${late.at(-1).v.toFixed(2)}` : `it rests at ${page.settings[k]}`; };
  let ran = false, spread = false;
  try {
    page.send({ type: 'devices-on', on: true });
    await page.listed((l) => l.on === true);
    const phone = await openPhone(at, page);
    const { g, welcome } = await pairOne(at, page, 'play', { wants: 'play' });
    if (!welcome) return { rows: [['a gadget is let in to play', false, 'it was not']], asBefore: false };
    const other = gadget(at, { host: `127.0.0.1:${at}` });
    await other.open();
    other.send({ type: 'hello', role: 'assistant', key: showKey });
    const mode = await other.next('assistant-mode', 3000, 0);

    // One glide of four settings, and a hand on three of them: two put ahead of the glide in one message, and one taken hold of where it is.
    await sleep(300);
    const going = await g.ask({ type: 'dial', dials: { spinRpm: 26, oilTension: 0.9, bloom: 0.8, beads: 0.8 }, glide: 5 });
    await sleep(1500);
    const before = steps('spinRpm').length, where = steps('spinRpm').at(-1)?.v ?? NaN;
    const t = await hand('spinRpm', 18, { beads: 0.6 });
    await sleep(700);
    const held = steps('bloom').at(-1)?.v ?? NaN, t2 = await hand('bloom', held);
    const askAt = async (ms) => { await sleep(Math.max(0, t2 + ms - performance.now())); return g.ask({ type: 'dial', dials: { bloom: 0.8 }, glide: 0.1 }); };
    const nine = askAt(9000);
    await sleep(500);
    const again = await g.ask({ type: 'dial', dials: { spinRpm: 26 }, glide: 1 });
    const its = await g.ask({ type: 'dial', dials: { bloom: 0.8 }, glide: 1 });
    const read = await g.ask({ type: 'read', dials: ['spinRpm'] });
    await sleep(3000);
    ran = going.ok === true && before > 10 && Math.abs((steps('spinRpm').at(-1)?.v ?? 0) - 26) < 0.01;
    row('it was gliding, and had not got as far as the hand', going.ok === true && before > 10 && where > 7 && where < 17, `${before} steps, to ${where.toFixed(2)}`);
    row('a hand that puts the dial further along the way stops it within a tenth of a second', !after('spinRpm', 18, t).length && page.settings.spinRpm === 18, `put at 18; ${rode('spinRpm', 18, t)}`);
    row('so does one that takes hold of it where it is', !after('bloom', held, t2).length && page.settings.bloom === held, `held at ${held.toFixed(3)}; ${rode('bloom', held, t2)}`);
    row('and the other setting the same message names', !after('beads', 0.6, t).length && page.settings.beads === 0.6, `put at 0.6; ${rode('beads', 0.6, t)}`);
    // A dial held where it is never changes, so no report of the page's says it was touched: only the hand's own message can.
    row('and that one is the hand’s as well', its.ok === false && its.reason === 'hand', said(its));
    row('what the hand did not touch glides on to its end', Math.abs(page.settings.oilTension - 0.9) < 1e-9, `oilTension ${page.settings.oilTension} for 0.9`);
    row('and the gadget is told whose the dial is', again.ok === false && again.reason === 'hand' && read.dials?.spinRpm === 18, `${said(again)}, then ${said(read)}`);

    // The assistant's glides are in the same list, and miss a hand in the same way (44d-4).
    const asked = other.got.length;
    other.send({ type: 'patch', id: 5, settings: { chemistry: 0.8 }, glide: 4 });
    const reply = await other.next((m) => m.type === 'assistant-reply' && m.id === 5, 3000, asked);
    await sleep(1500);
    const t3 = await hand('chemistry', 0.7);
    await sleep(3200);
    row('it stops the assistant’s glide in the same way', reply?.ok === true && !after('chemistry', 0.7, t3).length && page.settings.chemistry === 0.7, mode ? `${said(reply)}; put at 0.7; ${rode('chemistry', 0.7, t3)}` : 'the assistant was not let in');

    // Whose word it is. The same message from a phone and from the gadget, and the performer's hand on another dial, during a glide nobody has touched.
    await g.ask({ type: 'dial', dials: { bubbles: 0.8 }, glide: 2 });
    await sleep(500);
    const heardAt = page.got.length;
    phone.send({ type: 'hand-moved', settings: { bubbles: 0.3 } });
    const from = await g.ask({ type: 'hand-moved', settings: { bubbles: 0.3 } });
    await hand('beads', 0.4);
    await sleep(2200);
    const passed = page.since(heardAt).filter((m) => m.type === 'hand-moved').length;
    row('only the laptop’s page can say it', Math.abs(page.settings.bubbles - 0.8) < 1e-9 && from.ok === false && from.reason === 'type' && !passed, `bubbles ${page.settings.bubbles} for 0.8, the gadget was told ${said(from)}, ${passed} passed on to the page`);
    const told = [['the phone', phone], ['the gadget', g], ['the assistant', other]].filter(([, s]) => s.of('hand-moved').length).map(([n]) => n);
    spread = told.includes('the phone');
    row('and nobody else is sent it', !told.length, told.join(' and ') || 'none of the three');

    // Asked before the look is armed: a dial that turns has the page report itself, and its report here says nothing is.
    const late = [await nine, await askAt(11_000)], when = ((performance.now() - t2) / 1000).toFixed(1);
    await sleep(800);
    row('a dial is the hand’s for ten seconds, and no longer', late[0].ok === false && late[0].reason === 'hand' && late[1].ok === true, `after nine ${said(late[0])}, after ${when} ${said(late[1])}`);

    // While a look goes up every value the page reports is taken for the look's. A hand is still a hand.
    page.send({ type: 'state', state: { settings: { ...page.settings }, activePresetId: 'calm', cuedPresetId: 'dawn', isActive: true, blackout: false, fadeSeconds: 2, sequencer: { running: false, stages: [], sequences: [] } } });
    await sleep(200);
    const go = await g.ask({ type: 'action', action: 'go' });
    await sleep(300);
    const dial = await g.ask({ type: 'dial', dials: { cells: 0.8 }, glide: 3 });
    await sleep(900);
    const t4 = await hand('cells', 0.7);
    await sleep(2600);
    row('a hand while a look goes up is a hand', go.ok === true && dial.ok === true && !after('cells', 0.7, t4).length && page.settings.cells === 0.7, `go ${said(go)}; put at 0.7; ${rode('cells', 0.7, t4)}`);

    // Nothing the page can say here takes the show down, or stops what it does not name.
    const glide = await g.ask({ type: 'dial', dials: { aperture: 0.8 }, glide: 1.5 });
    await sleep(300);
    for (const settings of [undefined, null, 5, 'aperture', ['aperture'], { constructor: 1 }, {}, { noSuchDial: 1 }]) page.send({ type: 'hand-moved', settings });
    await sleep(1800);
    row('one that names no setting does nothing', glide.ok === true && Math.abs(page.settings.aperture - 0.8) < 1e-9 && (await g.ask({ type: 'read', dials: ['aperture'] })).ok === true, `aperture ${page.settings.aperture} for 0.8`);
    phone.close(); g.close(); other.close();
  } finally {
    page.close();
    await show.stop();
  }
  return { rows, asBefore: ran && spread };
}
