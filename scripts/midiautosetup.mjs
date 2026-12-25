#!/usr/bin/env node
/**
 * An APC40 mkII plugged into the native Mac app: on and laid out by itself?
 *
 *   npm run midiautosetup   # builds, then about half a minute
 *
 * The owner asked whether MIDI comes on when the controller is connected. It
 * did not: MIDI starts off and the APC40's layout is a second press. The native
 * app now makes both (src/lib/midiAutoSetup.ts, src/app/useMidiAutoSetup.ts).
 *
 * Part 1 holds the rule to known answers. Part 2 is the built app with the
 * native app's own Web MIDI (mac's midi.js, injected as the app injects it)
 * over a stand-in for the Mac's side of the wire, so what runs in the page is
 * what runs in the app, down to the message that asks CoreMIDI for its ports.
 * What it cannot see is CoreMIDI and a real controller: that is the Mac's
 * `macshell` checks and a press on the hardware.
 *
 * The plain browser is the other half: Chrome prompts for Web MIDI, so the app
 * must not ask there unless MIDI is already on.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port } from './chromium.mjs';
import { heldBindings, midiAutoSetup } from '../src/lib/midiAutoSetup.ts';

const PORT = port(4944, 'MIDIAUTOSETUP_PORT');
const SHIM = readFileSync('mac/Sources/ChromaGlassShellCore/Resources/midi.js', 'utf8');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
// A result's line carries the start of the stored map, not all of it.
const say = (v) => JSON.stringify(v, (k, x) => (k === 'stored' && typeof x === 'string' ? x.slice(0, 40) : x));

// ── Part 1: the rule, to known answers ───────────────────────────────────────
console.log('Part 1: the rule (src/lib/midiAutoSetup.ts)');
{
  const apc = { factories: ['apc40-mk2'], stored: null, bindings: 0, done: false };
  const is = (name, given, want) => {
    const got = midiAutoSetup(given);
    check(name, got.enable === want[0] && got.load === want[1] && got.seen === want[2], say(got));
  };
  is('a new machine with an APC40: MIDI on, its layout loaded', apc, [true, 'apc40-mk2', true]);
  is('MIDI switched off by hand stays off, and no layout', { ...apc, stored: '0' }, [false, null, false]);
  is('a mapping that holds anything is left alone', { ...apc, bindings: 1 }, [true, null, true]);
  is('a map cleared after the first time stays cleared', { ...apc, stored: '1', done: true }, [false, null, true]);
  is('MIDI on by hand and never set up: the layout is loaded', { ...apc, stored: '1' }, [false, 'apc40-mk2', true]);
  is('nothing plugged in: nothing', { ...apc, factories: [] }, [false, null, false]);
  is('another controller: nothing', { ...apc, factories: ['launchpad', null] }, [false, null, false]);
  check('the lights are aimed at the APC40 the first time only',
    midiAutoSetup(apc).aim && !midiAutoSetup({ ...apc, stored: '1', done: true }).aim);
  const held = [heldBindings(null, 0), heldBindings('{"bindings":[]}', 0), heldBindings('{"bindings":[{}]}', 0),
    heldBindings('half a map {', 0), heldBindings(null, 3)];
  check('a stored mapping counts as held even when it cannot be read', say(held) === '[0,0,1,1,3]', say(held));
}

// ── Part 2: the app ──────────────────────────────────────────────────────────
console.log('\nPart 2: the built app');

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
const APC = { id: '1094822761', name: 'APC40 mkII', manufacturer: 'Akai Professional' };
const PAD = { id: '-1532217948', name: 'Launchpad Mini MK3 MIDI', manufacturer: 'Focusrite' };
/** A map somebody learned: one pad. */
const LEARNED = JSON.stringify({
  format: 'chromaglass-midi', version: 1, name: 'mine',
  bindings: [{ id: 'pad', source: { kind: 'note', channel: 0, number: 60 }, target: { kind: 'setlist', index: 0 }, mode: 'absolute' }],
});

/** The Mac's side of the wire: what CoreMIDI lists, and what the page asked and sent. */
const macWire = ({ plugged }) => {
  // The Mac's web engine has no Web MIDI, which is why midi.js installs.
  delete Navigator.prototype.requestMIDIAccess;
  const mac = { ports: plugged, opened: 0, sent: {} };
  window.__mac = mac;
  window.webkit = { messageHandlers: { chromaglass: { postMessage: ({ name, body }) => {
    if (name === 'midi-open') { mac.opened++; return Promise.resolve({ inputs: mac.ports, outputs: mac.ports }); }
    if (name === 'midi-clock') return Promise.resolve(performance.now());
    if (name === 'midi-send') { mac.sent[body.id] = (mac.sent[body.id] ?? 0) + 1; }
    return Promise.resolve(null);
  } } } };
};

/** A browser with its own Web MIDI, counting who asks. */
const browserMidi = () => {
  window.__asked = 0;
  navigator.requestMIDIAccess = async () => {
    window.__asked++;
    return { inputs: new Map(), outputs: new Map(), onstatechange: null, addEventListener() {}, removeEventListener() {} };
  };
};

async function open({ plugged = [], store = {}, native = true }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((store) => {
    // Seeded once: after it the store is the app's to write, as on a real machine.
    if (localStorage.getItem('midiautosetup-seeded')) return;
    localStorage.setItem('midiautosetup-seeded', '1');
    localStorage.setItem('chromaglass-desk-mode', 'perform');
    for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v);
  }, store);
  if (native) {
    await context.addInitScript(macWire, { plugged });
    await context.addInitScript(SHIM);
  } else {
    await context.addInitScript(browserMidi);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await load(page);
  return { context, page };
}

async function load(page) {
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="open-all-settings"]');
  // Long enough for the ports to be answered and the app to redraw: the cases
  // that expect nothing to happen wait the same as the ones that expect it to.
  await page.waitForTimeout(2500);
}

/** What the app holds, and whether it is listening to the APC40 and lighting it. */
const read = (page) => page.evaluate(async ([apcId, padId]) => {
  const stored = localStorage.getItem('chromaglass-midi-map');
  let map = null;
  try { map = JSON.parse(stored ?? 'null'); } catch { /* the unreadable case: `stored` is what it asserts */ }
  const opened = window.__mac?.opened ?? 0;
  // The shim hands every asker one object, so this reads the app's own inputs.
  // Asked only if the app already has, or the reading would itself open MIDI.
  const access = opened ? await navigator.requestMIDIAccess() : null;
  return {
    on: localStorage.getItem('chromaglass-midi-enabled'),
    map: map ? { name: map.name, bindings: map.bindings.length } : null,
    heard: typeof access?.inputs.get(apcId)?.onmidimessage === 'function',
    lights: window.__mac?.sent[apcId] ?? 0,
    opened,
    stored,
    padSent: window.__mac?.sent[padId] ?? 0,
  };
}, [APC.id, PAD.id]);

const laidOut = (r) => r.on === '1' && /APC40/.test(r.map?.name ?? '') && r.map.bindings > 20;

try {
  {
    const { context, page } = await open({ plugged: [APC] });
    const r = await read(page);
    check('plugged in at launch: MIDI is on and the APC40\'s layout is loaded', laidOut(r), say(r));
    check('plugged in at launch: the app is listening to it and lighting its pads', r.heard && r.lights > 0, say(r));
    await load(page);
    const again = await read(page);
    check('after a restart it is still on, listening, with the same layout',
      laidOut(again) && again.heard && again.map.bindings === r.map?.bindings, say(again));
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [] });
    const before = await read(page);
    check('nothing plugged in: MIDI stays off and no map is made (the control)',
      before.on === null && !before.map?.bindings && before.opened === 1, say(before));
    await page.evaluate((apc) => {
      window.__mac.ports = [apc];
      window.__cgNativeMidi('ports', { inputs: [apc], outputs: [apc] });
    }, APC);
    await page.waitForTimeout(1500);
    const r = await read(page);
    check('plugged in while the app runs: on, laid out, listening and lit, with no reload',
      laidOut(r) && r.heard && r.lights > 0, say(r));
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [APC], store: { 'chromaglass-midi-enabled': '0' } });
    const r = await read(page);
    check('MIDI switched off by hand: it stays off, no layout, and the ports are not asked for',
      r.on === '0' && !r.map?.bindings && r.opened === 0, say(r));
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [APC], store: { 'chromaglass-midi-map': LEARNED } });
    const r = await read(page);
    check('a mapping of one\'s own: MIDI comes on and the mapping is kept',
      r.on === '1' && r.heard && r.map?.name === 'mine' && r.map.bindings === 1, say(r));
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [APC], store: { 'chromaglass-midi-enabled': '1', 'chromaglass-midi-auto-setup': '1' } });
    const r = await read(page);
    check('set up once before and since cleared: the layout is not put back',
      r.on === '1' && r.heard && !r.map?.bindings, say(r));
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [PAD] });
    const r = await read(page);
    check('another controller alone: left as it was', r.on === null && !r.map?.bindings && r.opened === 1, say(r));
    await context.close();
  }
  {
    // Listed first, so it is what Auto would light.
    const { context, page } = await open({ plugged: [PAD, APC] });
    const r = await read(page);
    check('with another device listed first, the pad lights go to the APC40 and none to the other',
      laidOut(r) && r.lights > 0 && r.padSent === 0, `${say(r)} ${r.padSent} to the other`);
    await context.close();
  }
  {
    const HALF = 'half a map {';
    const { context, page } = await open({ plugged: [APC], store: { 'chromaglass-midi-map': HALF } });
    const r = await read(page);
    check('a saved mapping that cannot be read is not written over', r.on === '1' && r.stored === HALF,
      `on ${r.on}, stored ${String(r.stored).slice(0, 40)}`);
    await context.close();
  }
  {
    const { context, page } = await open({ plugged: [APC], store: { 'chromaglass-midi-enabled': '0' } });
    await page.getByTestId('open-all-settings').first().click();
    await page.getByTestId('settings-nav-midi').first().click();
    await page.getByTestId('settings-midi-enable').first().click();
    await page.waitForTimeout(1500);
    const r = await read(page);
    check('switched on by hand later in the same run: the layout is loaded then', laidOut(r) && r.lights > 0, say(r));
    await context.close();
  }
  {
    const { context, page } = await open({ native: false });
    const asked = await page.evaluate(() => window.__asked);
    check('in a browser, MIDI off: the app does not ask for Web MIDI (no prompt)', asked === 0, `asked ${asked} times`);
    await context.close();
  }
  {
    const { context, page } = await open({ native: false, store: { 'chromaglass-midi-enabled': '1' } });
    const asked = await page.evaluate(() => window.__asked);
    check('the control: in a browser with MIDI on, the stand-in is asked', asked > 0, `asked ${asked} times`);
    await context.close();
  }
} catch (err) {
  check('the run completed', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} MIDI auto-setup checks passed`);
process.exit(failed.length ? 1 : 0);
