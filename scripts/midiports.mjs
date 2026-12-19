#!/usr/bin/env node
/**
 * The MIDI ports a performer chose: still chosen in another app?
 *
 *   npm run midiports             # builds, then about half a minute
 *   npm run midiports -- --break  # the hand-over without the names: must go red
 *
 * `--break` changes what is handed over (the store an app saved before this
 * change, ids and no names), not the code: it shows the hand-over lines are
 * red for the store the fix was written for, and it is not a run of the old
 * code. The old code's answer to today's store is the same one, because it
 * read the ids and nothing else.
 *
 * PLAN.md 13-native-3d, row 31 of the Gate A list (54n-A). The choice of a
 * controller and of the port its lights go out on was saved as the port's id.
 * An id is the host's own: Chromium (the site, the Electron app) makes a hash
 * for each port, and the native Mac app's Web MIDI (mac's midi.js over
 * CoreMIDI) gives CoreMIDI's unique id. So the store a performer carries from
 * the Electron app to the native one named ports that app had never heard of:
 * the chosen controller was wired to nothing and the picker showed a value
 * that was not in its list.
 *
 * The fix keeps the port's name beside its id and, when the id is not among
 * this host's ports, finds the port by its name once (src/lib/midiPorts.ts,
 * run by src/hooks/useMidi.ts whenever the ports are listed).
 *
 * Part 1 holds the rule itself to known answers, in node, no browser.
 *
 * Part 2 is the hand-over, in the app. One browser context stands for the
 * performer's store. A made Web MIDI lists two controllers, first under
 * Chromium-style ids, then (after a reload, the store kept) under
 * CoreMIDI-style ids, the names the same as they are on real hardware:
 *
 *   - in the first host the store holds ids only, as every store saved
 *     before this change does. The app writes the names down beside them
 *   - in the second host the chosen controller is found by its name: the
 *     store holds this host's ids, the chosen input is the one wired and the
 *     other is not, a bound pad's light is sent to the chosen port and to no
 *     other, and the two pickers show values that are in their lists
 *   - loaded once more in the second host, nothing is written again ("once"),
 *     with the controller wired and lit on that same load, so "nothing
 *     written" is an app that was up and not one that had not got there yet
 *   - the controls. A store with ids and no names (what the hand-over was
 *     before this change, and what `--break` makes of the main run) is left
 *     naming the foreign port and the controller is deaf: so the pass above
 *     is the names' doing. Two controllers of the same name are not guessed
 *     between. A controller unplugged at the hand-over is found when it is
 *     plugged in, by the port list's own change event
 *
 * What this cannot say: that CoreMIDI's names in the native shim are the
 * names Chromium reports for the same hardware. That reading needs a real
 * controller on a Mac: docs/plan/needs/13-native-3d-mac.md.
 *
 * No GPU: it reads the store, the ports' handlers, what is sent to each port
 * and two pickers.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { DEFAULT_PORTS, readSavedPorts, settlePorts, withChosenPorts } from '../src/lib/midiPorts.ts';

const BREAK = process.argv.includes('--break');
const PORT = port(4932, 'MIDIPORTS_PORT');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const say = (v) => JSON.stringify(v);

/*
  The two hosts' ports. The names are the device's own and the same in both;
  the ids are each host's. Chromium's are long hex hashes, CoreMIDI's unique
  ids are signed 32-bit integers written as text (mac's midi.js). The input
  and the output of one controller have different ids in both hosts.
*/
const HOSTS = {
  chromium: {
    inputs: [{ id: '5F2C1A9E0B7D4C3A8E6F1D2B3C4A5E6F7A8B9C0D1E2F3A4B5C6D7E8F9A0B1C2D', name: 'APC40 mkII' },
      { id: 'C0FFEE11D2B3C4A5E6F7A8B9C0D1E2F3A4B5C6D7E8F9A0B1C2D5F2C1A9E0B7D4', name: 'Launchpad Mini MK3 MIDI' }],
    outputs: [{ id: '9A0B1C2D5F2C1A9E0B7D4C3A8E6F1D2B3C4A5E6F7A8B9C0D1E2F3A4B5C6D7E8F', name: 'APC40 mkII' },
      { id: '7E8F9A0B1C2D5F2C1A9E0B7D4C3A8E6F1D2B3C4A5E6F7A8B9C0D1E2F3A4B5C6D', name: 'Launchpad Mini MK3 MIDI' }],
  },
  coremidi: {
    inputs: [{ id: '-1532217948', name: 'Launchpad Mini MK3 MIDI' }, { id: '1094822761', name: 'APC40 mkII' }],
    outputs: [{ id: '-207411362', name: 'Launchpad Mini MK3 MIDI' }, { id: '881745530', name: 'APC40 mkII' }],
  },
};
const A = HOSTS.chromium, B = HOSTS.coremidi;
const APC = 'APC40 mkII';
const idOf = (list, name) => list.find((p) => p.name === name).id;
/** What an app saved before this change: the first host's ids, nothing else. */
const IDS_ONLY = { input: idOf(A.inputs, APC), output: idOf(A.outputs, APC) };
/** What the first host should have made of it. */
const NAMED = { ...IDS_ONLY, inputName: APC, outputName: APC };
/** And the second. */
const CARRIED = { input: idOf(B.inputs, APC), output: idOf(B.outputs, APC), inputName: APC, outputName: APC };

// ── Part 1: the rule, to known answers ───────────────────────────────────────
console.log('Part 1: the rule (src/lib/midiPorts.ts)');
{
  const kept = settlePorts(DEFAULT_PORTS, A.inputs, A.outputs);
  check('every input and the matching output are not ports: nothing to settle, the same object back',
    kept === DEFAULT_PORTS, say(kept));

  const named = settlePorts(IDS_ONLY, A.inputs, A.outputs);
  check('a saved id this host lists stays, and its name is written down beside it',
    same(named, NAMED), say(named));
  check('settled again in the same host, the same object comes back (nothing to save)',
    settlePorts(named, A.inputs, A.outputs) === named);

  const carried = settlePorts(named, B.inputs, B.outputs);
  check('in a host that lists other ids, the saved name finds the port: its id here is taken',
    same(carried, CARRIED), say(carried));
  check('once: settled again there, the same object comes back, nothing looked up by name twice',
    settlePorts(carried, B.inputs, B.outputs) === carried);

  const nameless = settlePorts(IDS_ONLY, B.inputs, B.outputs);
  check('the control: ids and no names in the other host is left as it was (nothing to find it by)',
    nameless === IDS_ONLY, say(nameless));

  const away = settlePorts(NAMED, B.inputs.filter((p) => p.name !== APC), B.outputs.filter((p) => p.name !== APC));
  check('the controller unplugged: the choice is left alone, not moved to what is plugged in', away === NAMED, say(away));
  check('and plugged in again, it is found', same(settlePorts(away, B.inputs, B.outputs), CARRIED));

  const twins = [...B.inputs, { id: '300200100', name: APC }];
  const unsure = settlePorts({ input: IDS_ONLY.input, output: 'auto', inputName: APC }, twins, B.outputs);
  check('two controllers of the same name: no guess between them', unsure.input === IDS_ONLY.input, say(unsure));

  // The id wins over the name: the second of two identical controllers, chosen in a host
  // that knows its id, stays the second.
  const second = settlePorts({ input: '300200100', output: 'auto', inputName: APC }, twins, B.outputs);
  check('the id wins over the name: the second of two twins, chosen by id, stays the second',
    second.input === '300200100', say(second));

  // One side at a time: an input found by name, an output that is not a port.
  const half = settlePorts({ input: IDS_ONLY.input, output: 'off', inputName: APC, outputName: APC }, B.inputs, B.outputs);
  check('each side is settled on its own, and a side that is not a port keeps no name',
    same(half, { input: CARRIED.input, output: 'off', inputName: APC }), say(half));

  // A port the host gives no name is listed under its id; that is not a name to carry.
  const bare = settlePorts({ input: 'x1', output: 'auto' }, [{ id: 'x1', name: 'x1' }], []);
  check('a port listed under its own id is not given that id as a name', bare.inputName === undefined, say(bare));

  check('a store that is not JSON reads as the defaults, and does not throw',
    same(readSavedPorts('{not json'), DEFAULT_PORTS) && same(readSavedPorts(null), DEFAULT_PORTS) && same(readSavedPorts('7'), DEFAULT_PORTS));
  check('an older store, ids only, reads as it was written', same(readSavedPorts(say(IDS_ONLY)), IDS_ONLY));
  check('a store with names reads with them', same(readSavedPorts(say(NAMED)), NAMED));
  const stale = readSavedPorts(say({ input: 'all', output: 'auto', inputName: APC, outputName: APC, other: 3 }));
  check('a name left beside a choice that is not a port is dropped on reading', same(stale, DEFAULT_PORTS), say(stale));
  const odd = readSavedPorts(say({ input: 7, output: '', inputName: 4 }));
  check('fields of the wrong kind fall back one by one', same(odd, DEFAULT_PORTS), say(odd));

  const picked = withChosenPorts(NAMED, { input: idOf(A.inputs, 'Launchpad Mini MK3 MIDI') });
  check('a choice made by hand drops that side\'s old name and leaves the other side',
    picked.inputName === undefined && picked.input === idOf(A.inputs, 'Launchpad Mini MK3 MIDI')
      && picked.output === NAMED.output && picked.outputName === APC, say(picked));
  check('choosing what is already chosen keeps its name', same(withChosenPorts(NAMED, { input: NAMED.input }), NAMED));
  const settledPick = settlePorts(picked, A.inputs, A.outputs);
  check('and the hand\'s choice takes its own name at the next settle',
    settledPick.inputName === 'Launchpad Mini MK3 MIDI', say(settledPick));
}

// ── Part 2: the hand-over, in the app ────────────────────────────────────────
console.log('\nPart 2: the hand-over, in the app');

// On CI an earlier step has built dist/; anywhere else build it, so a stale
// build is never what is measured.
if (!process.env.CI) {
  const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); process.exit(1); }
}

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});

const browser = await launchChromium(chromium);
const KEY = 'chromaglass-midi-ports';
/**
 * A map with one pad bound, so the app has a light to send: a pad that plays
 * a set-list item is lit at 1 from the first pass of the LED feedback
 * (`sendFeedback` in src/hooks/useMidi.ts). With no map the app sends no
 * light anywhere, and "sent to the right port" could not be read.
 */
const MAP = JSON.stringify({
  format: 'chromaglass-midi', version: 1, name: 'midiports',
  bindings: [{ id: 'pad', source: { kind: 'note', channel: 0, number: 60 }, target: { kind: 'setlist', index: 0 }, mode: 'absolute' }],
});

/**
 * A performer's store: one browser context, whose localStorage outlives a
 * reload as an app's does a restart. Which host's ports the page's made Web
 * MIDI lists is named in that same store (`midiports-host`), so each load
 * sees the host the harness last named.
 */
async function store(saved, also = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(({ hosts, saved, key, also, map }) => {
    // Seeded once: after it the store is the app's to write, as on a real machine.
    if (!localStorage.getItem('midiports-seeded')) {
      localStorage.setItem('midiports-seeded', '1');
      localStorage.setItem('midiports-host', 'chromium');
      localStorage.setItem('chromaglass-desk-mode', 'perform');
      localStorage.setItem('chromaglass-midi-enabled', '1');
      localStorage.setItem(key, JSON.stringify(saved));
      localStorage.setItem('chromaglass-midi-map', map);
      for (const [k, v] of Object.entries(also)) localStorage.setItem(k, v);
    }
    // Every write the app makes to the choice, counted, so "once" can be read.
    window.__writes = 0;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === key && this === localStorage) window.__writes++; return set.call(this, k, v); };
    // The host's Web MIDI: the ports of whichever host the store names, minus any
    // the harness holds back as unplugged (`midiports-away`, a name).
    const host = hosts[localStorage.getItem('midiports-host')];
    const away = localStorage.getItem('midiports-away');
    const twin = localStorage.getItem('midiports-twin');
    // Every message the app sends a port's lights, counted by the port's id, so
    // "the port its lights go out on" is read from what was sent and to where,
    // not only from what the store and the picker say.
    window.__sent = {};
    const port = (p) => ({ id: p.id, name: p.name, onmidimessage: null, send() { window.__sent[p.id] = (window.__sent[p.id] ?? 0) + 1; } });
    const all = { inputs: host.inputs.map(port), outputs: host.outputs.map(port) };
    if (twin) all.inputs.push(port({ id: '300200100', name: twin }));
    const access = {
      inputs: new Map(all.inputs.filter((p) => p.name !== away).map((p) => [p.id, p])),
      outputs: new Map(all.outputs.filter((p) => p.name !== away).map((p) => [p.id, p])),
      onstatechange: null,
    };
    window.__midi = { access, all, asked: 0 };
    navigator.requestMIDIAccess = async () => { window.__midi.asked++; return access; };
  }, { hosts: HOSTS, saved, key: KEY, also, map: MAP });
  return context;
}

/**
 * A page of that store, loaded in the host it now names, with MIDI up. `set`
 * changes the store first (the hand-over to another host), on a page that is
 * already loaded: a blank page has no store to write.
 */
async function load(context, set = {}) {
  const page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(30_000);
  if (!page.__heard) { page.__heard = true; page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200))); }
  if (Object.keys(set).length) {
    await page.evaluate((s) => { for (const [k, v] of Object.entries(s)) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } }, set);
  }
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`, { waitUntil: 'load' });
  // MIDI is up when the app has asked for it and wired (or declined to wire) the inputs:
  // every input's handler is then a function or still null, and the ask has been made.
  await page.waitForFunction(() => window.__midi?.asked > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(1200);
  return page;
}

/** The store's choice, which inputs are wired (by name), and how often the app wrote the choice. */
const read = (page) => page.evaluate((key) => ({
  saved: JSON.parse(localStorage.getItem(key) ?? 'null'),
  wired: [...window.__midi.access.inputs.values()].filter((p) => typeof p.onmidimessage === 'function').map((p) => p.name),
  listed: [...window.__midi.access.inputs.values()].map((p) => p.name),
  writes: window.__writes,
  sent: window.__sent,
}), KEY);
/** Where the lights went: the messages sent to `id`, and those sent to any other port. */
const lights = (r, id) => ({ here: r.sent[id] ?? 0, elsewhere: Object.entries(r.sent).filter(([k]) => k !== id).reduce((n, [, v]) => n + v, 0) });
const lit = (l) => `${l.here} messages to the chosen port, ${l.elsewhere} to any other`;

/** The two pickers as the performer sees them: the value shown, and whether it is one of the options. */
async function pickers(page) {
  await page.click('[data-testid="open-all-settings"]');
  await page.click('[data-testid="settings-nav-midi"]');
  await page.waitForSelector('[data-testid="settings-midi-input"]');
  return page.evaluate(() => {
    const of = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      const opt = el ? [...el.options].find((o) => o.value === el.value && o.selected) : null;
      return { value: el?.value ?? null, shown: opt?.textContent ?? null };
    };
    return { input: of('settings-midi-input'), output: of('settings-midi-output') };
  });
}

try {
  // The main run: an older store in the first host, then the same store in the second.
  {
    const context = await store(IDS_ONLY);
    let page = await load(context);
    let r = await read(page);
    check('the first host (Chromium\'s ids): a store with ids only gets the names written beside them',
      same(r.saved, NAMED), say(r.saved));
    check('the first host: the chosen controller is the one wired, the other is not (the control)',
      same(r.wired, [APC]), `wired: ${r.wired.join(', ') || 'none'} of ${r.listed.join(', ')}`);
    {
      const l = lights(r, NAMED.output);
      check('the first host: the lights are sent to the chosen controller\'s port and to no other (the control)',
        l.here > 0 && l.elsewhere === 0, lit(l));
    }

    // The hand-over. `--break` hands over what an app saved before this change.
    page = await load(context, { 'midiports-host': 'coremidi', ...(BREAK ? { [KEY]: say(IDS_ONLY) } : {}) });
    r = await read(page);
    check('the second host (CoreMIDI\'s ids): the store now holds this host\'s ids for the same controller',
      same(r.saved, CARRIED), say(r.saved));
    check('the second host: the chosen controller is the one wired, the other is not',
      same(r.wired, [APC]), `wired: ${r.wired.join(', ') || 'none'} of ${r.listed.join(', ')}`);
    let l = lights(r, CARRIED.output);
    check('the second host: the lights are sent to the chosen controller\'s port and to no other',
      l.here > 0 && l.elsewhere === 0, lit(l));
    const p = await pickers(page);
    check('the second host: the Controller picker shows the chosen controller, a value in its list',
      p.input.value === CARRIED.input && p.input.shown === APC, say(p.input));
    check('the second host: the LEDs picker shows the chosen port, a value in its list',
      p.output.value === CARRIED.output && p.output.shown === APC, say(p.output));

    page = await load(context);
    r = await read(page);
    // "Not written" alone cannot tell a load that settled and wrote nothing from
    // one read before the app had got to its ports, so the same load must also
    // show the controller wired and its lights sent: the app was up, and still
    // did not write.
    l = lights(r, CARRIED.output);
    check('once: loaded again in the second host, the choice is not written again and has not moved, with the controller wired and lit',
      r.writes === 0 && same(r.saved, CARRIED) && same(r.wired, [APC]) && l.here > 0 && l.elsewhere === 0,
      `${r.writes} writes; ${say(r.saved)}; wired: ${r.wired.join(', ') || 'none'}; ${lit(l)}`);
    await context.close();
  }

  // The control: the hand-over as it was, ids and no names. The app must leave it,
  // and the controller is deaf. With this red the pass above would mean nothing.
  {
    const context = await store(IDS_ONLY, { 'midiports-host': 'coremidi' });
    const page = await load(context);
    const r = await read(page);
    const l = lights(r, CARRIED.output);
    check('the control: ids and no names handed over leave the foreign id saved, no controller wired and no light sent',
      same(r.saved, IDS_ONLY) && r.wired.length === 0 && l.here === 0 && l.elsewhere === 0,
      `${say(r.saved)}; wired: ${r.wired.join(', ') || 'none'}; ${lit(l)}`);
    await context.close();
  }

  // Two of the same controller in the second host: no guess.
  {
    const context = await store(NAMED, { 'midiports-host': 'coremidi', 'midiports-twin': APC });
    const page = await load(context);
    const r = await read(page);
    check('two controllers of the same name in the second host: the input is not guessed, none is wired',
      r.saved?.input === NAMED.input && r.wired.length === 0, `${say(r.saved)}; wired: ${r.wired.join(', ') || 'none'} of ${r.listed.join(', ')}`);
    check('and the output, which has one port of its name, is still found', r.saved?.output === CARRIED.output, say(r.saved));
    await context.close();
  }

  // Unplugged at the hand-over, plugged in after: found by the port list's own change.
  {
    const context = await store(NAMED, { 'midiports-host': 'coremidi', 'midiports-away': APC });
    const page = await load(context);
    let r = await read(page);
    check('the controller unplugged at the hand-over: the choice waits, and the other controller is not taken',
      same(r.saved, NAMED) && r.wired.length === 0, `${say(r.saved)}; wired: ${r.wired.join(', ') || 'none'} of ${r.listed.join(', ')}`);
    await page.evaluate((name) => {
      const m = window.__midi;
      for (const p of m.all.inputs) if (p.name === name) m.access.inputs.set(p.id, p);
      for (const p of m.all.outputs) if (p.name === name) m.access.outputs.set(p.id, p);
      m.access.onstatechange?.();
    }, APC);
    await page.waitForTimeout(800);
    r = await read(page);
    check('plugged in: it is found by its name and wired, with no reload',
      same(r.saved, CARRIED) && same(r.wired, [APC]), `${say(r.saved)}; wired: ${r.wired.join(', ') || 'none'}`);
    await context.close();
  }
} catch (err) {
  check('the run completed', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} MIDI port checks passed${BREAK ? ' (--break: the hand-over lines must be red)' : ''}`);
process.exit(failed.length ? 1 : 0);
