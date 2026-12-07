#!/usr/bin/env node
/**
 * The remote's state as deltas (PLAN 46p): what the laptop sends a phone once
 * a phone is listening, and what the show server keeps of it for the next.
 *
 *   npm run remotedelta
 *
 * Before 46p the laptop built and stringified its whole remote snapshot every
 * 80 ms whether or not a phone was there, and sent the whole of it each time
 * (seven megabytes in a 30-second band sweep with no phone at all). 46p, built
 * by Antigravity as #1205 and carried onto main in the PR that lands it, sends
 * nothing with no peer, and to a listening phone only what changed since the
 * version it holds: `diffRemoteState` makes the delta, `applyRemoteState` lays
 * it on, and the relay (`server/remote-server.js`) keeps each display's whole
 * state laid up to the last version it passed on, so a phone that joins late
 * is served from that copy without the laptop being asked.
 *
 * The 12-06 review of #1205 found three ways a phone could end up holding
 * something the laptop does not. Two are the protocol's and are asked here;
 * the third (the phone folding its state inside a React updater, which
 * StrictMode runs twice) is the component's, and is written up where it was
 * fixed in `RemoteControl.tsx`:
 *
 *   chain     a delta laid on the state it was made from gives the new state,
 *             exactly, for a run of changes: a setting moved, a list replaced,
 *             nothing changed (no message at all)
 *   removed   a setting the laptop drops, or a part of the state that goes
 *             back to undefined, comes out as a whole snapshot, not a delta.
 *             A delta only adds (the phone and the relay both lay it over
 *             what they hold), so the first version's "send the whole
 *             settings object" left the dropped key on the phone and in the
 *             relay's copy. Red on that version: `ghost` survives.
 *   stale     a delta whose base is not the version held changes nothing
 *   relay     on the real show server, with a display and phones as
 *             sockets: a delta reaches a delta phone as it was sent and a
 *             phone that never said it reads deltas as the merged whole; a
 *             phone joining late gets one whole snapshot at the current
 *             version from the relay's copy, with the dropped key gone, and
 *             the laptop is not asked; a `resync` from a phone is answered
 *             the same way, and one from a display is ignored
 *
 * No browser and no build of the app: the protocol module is bundled by
 * esbuild (it imports without extensions) and the relay runs as itself.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { applyRemoteState, diffRemoteState } from '../src/lib/remoteProtocol.ts';

const PORT = Number(process.env.REMOTEDELTA_PORT ?? 4231);
/*
  The relay refuses to start without a built app to serve, and this check
  asks nothing of the app: an empty folder stands in for dist/ so it needs no
  build and runs in seconds.
*/
const EMPTY_DIST = mkdtempSync(join(tmpdir(), 'remotedelta-'));
const KEY = 'remotedelta-key';
/** How long a socket waits for a message the relay should send at once. */
const HEAR_MS = 3000;
/** How long to listen for a message that should not come. */
const QUIET_MS = 600;

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  A small state in the shape the phone reads. Only the fields' presence and
  identity matter to the diff, not their meaning, so the values are plain.
*/
const base = () => ({
  settings: { speed: 0.5, viscosity: 0.2, ghost: 0.7 },
  activePresetId: 'classic',
  presets: [{ id: 'classic', name: 'Classic' }],
  blackout: false,
  desk: { tab: 'perform' },
});

// ── chain, removed, stale: the protocol on its own ────────────────────
{
  const s0 = base();
  const s1 = { ...s0, settings: { ...s0.settings, speed: 0.9 } };
  const s2 = { ...s1, presets: [...s1.presets, { id: 'foam', name: 'Foam' }], activePresetId: 'foam' };
  const s3 = { ...s2 };
  const steps = [s0, s1, s2, s3];
  let held = s0;
  let heldV = 1;
  let chainOk = true;
  const sizes = [];
  for (let i = 1; i < steps.length; i++) {
    const d = diffRemoteState(steps[i - 1], steps[i]);
    if (d === null) { sizes.push('none'); continue; }
    if (d === 'full') { chainOk = false; sizes.push('full'); continue; }
    // Through JSON, as the socket carries it.
    const msg = JSON.parse(JSON.stringify({ type: 'state', state: d, v: heldV + 1, base: heldV }));
    const next = applyRemoteState(held, heldV, msg);
    held = next.state;
    heldV = next.v;
    sizes.push(Object.keys(d).join('+'));
    if (!isDeepStrictEqual(held, steps[i])) chainOk = false;
  }
  check('chain: deltas laid in order give each state exactly', chainOk, sizes.join(', '));
  const oneKey = diffRemoteState(s0, s1);
  check('chain: one setting moved sends that setting alone',
    oneKey !== 'full' && oneKey !== null && isDeepStrictEqual(oneKey, { settings: { speed: 0.9 } }),
    JSON.stringify(oneKey));
  check('chain: nothing changed sends nothing', diffRemoteState(s2, s3) === null);

  // removed: what the phone holds after the laptop drops `ghost`.
  const dropped = { ...s0, settings: { speed: 0.5, viscosity: 0.2 } };
  const layOn = (prev, next) => {
    const d = diffRemoteState(prev, next);
    if (d === null) return prev;
    const msg = JSON.parse(JSON.stringify(d === 'full'
      ? { type: 'state', state: next, v: 2 }
      : { type: 'state', state: d, v: 2, base: 1 }));
    return applyRemoteState(prev, 1, msg).state;
  };
  const afterDrop = layOn(s0, dropped);
  check('removed: a setting the laptop drops is gone on the phone',
    afterDrop && !('ghost' in afterDrop.settings) && isDeepStrictEqual(afterDrop, dropped),
    `phone's settings ${JSON.stringify(afterDrop?.settings)}`);
  check('removed: dropping a setting sends a whole snapshot', diffRemoteState(s0, dropped) === 'full');
  const noDesk = { ...s0, desk: undefined };
  const afterNoDesk = layOn(s0, noDesk);
  check('removed: a part going back to undefined is gone on the phone',
    afterNoDesk && afterNoDesk.desk === undefined, `desk ${JSON.stringify(afterNoDesk?.desk)}`);

  // stale: a delta from a version the phone is not at.
  const stale = applyRemoteState(s0, 5, { type: 'state', state: { blackout: true }, v: 8, base: 7 });
  check('stale: a delta on the wrong base changes nothing', stale.state === s0 && stale.v === 5);
  const none = applyRemoteState(null, null, { type: 'state', state: { blackout: true }, v: 8, base: 7 });
  check('stale: a delta before any whole snapshot changes nothing', none.state === null && none.v === null);
}

// ── relay: the real show server ───────────────────────────────────────
function startRelay() {
  const proc = spawn(process.execPath, ['server/remote-server.js'], {
    env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0', HTTPS_PORT: '0', REMOTE_DIST: EMPTY_DIST, SHOW_KEY_FILE: join(EMPTY_DIST, '.show-key') },
    stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
    let said = '';
    const seen = () => { if (said.includes('Show key')) { clearTimeout(bail); resolve(proc); } };
    proc.stdout.on('data', (d) => { said += String(d); seen(); });
    proc.stderr.on('data', (d) => { said += String(d); seen(); });
    proc.on('exit', (c) => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
  });
}
const stop = (proc) => { try { process.kill(-proc.pid, 'SIGTERM'); } catch { try { proc.kill('SIGTERM'); } catch { /* gone */ } } };

/** A socket that has said hello, with every message it hears queued for `next`. */
function client(hello) {
  const ws = new WebSocket(`ws://localhost:${PORT}/remote-ws`);
  const heard = [];
  const waiters = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    const i = waiters.findIndex((w) => w.want(m));
    if (i >= 0) { const [w] = waiters.splice(i, 1); clearTimeout(w.timer); w.resolve(m); } else heard.push(m);
  };
  /** The first message of `type` heard (now or within `ms`), or null. */
  const next = (type, ms = HEAR_MS) => {
    const want = (m) => m.type === type;
    const i = heard.findIndex(want);
    if (i >= 0) return Promise.resolve(heard.splice(i, 1)[0]);
    return new Promise((resolve) => {
      const w = { want, resolve, timer: setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); resolve(null); }, ms) };
      waiters.push(w);
    });
  };
  const send = (m) => ws.send(JSON.stringify(m));
  return new Promise((resolve, reject) => {
    ws.onopen = () => { send(hello); resolve({ ws, next, send, drop: (type) => { for (let i = heard.length - 1; i >= 0; i--) if (heard[i].type === type) heard.splice(i, 1); } }); };
    ws.onerror = () => reject(new Error('could not reach the show server'));
  });
}

let relay;
try {
  relay = await startRelay();
  const info = await (await fetch(`http://localhost:${PORT}/remote-info.json`)).json();
  const display = await client({ type: 'hello', role: 'display', key: info.displayKey });
  const s0 = base();
  const s1 = { ...s0, settings: { ...s0.settings, speed: 0.9 } };
  const s2 = { ...s1, settings: { speed: 0.9, viscosity: 0.2 } };   // ghost dropped

  /** What the display sends for the step from `prev` to `next`, as `buildMessage` does. */
  const stepMessage = (prev, next, v) => {
    const d = diffRemoteState(prev, next);
    return d === 'full' ? { type: 'state', state: next, v } : { type: 'state', state: d, v, base: v - 1 };
  };

  // A delta phone first: the relay has no copy yet, so it asks the laptop.
  const phoneA = await client({ type: 'hello', role: 'controller', key: KEY, deltas: true });
  const asked = await display.next('request-state');
  check('relay: the first phone makes the relay ask the laptop', asked !== null);
  display.send({ type: 'state', state: s0, v: 1 });
  const aFull = await phoneA.next('state');
  check('relay: the first phone gets the whole state', aFull && aFull.base === undefined && aFull.v === 1 && isDeepStrictEqual(aFull.state, s0));

  // A phone that never said it reads deltas.
  const phoneOld = await client({ type: 'hello', role: 'controller', key: KEY });
  const oldJoin = await phoneOld.next('state');
  check('relay: a late phone is served the relay\'s copy', oldJoin && oldJoin.v === 1 && isDeepStrictEqual(oldJoin.state, s0));
  check('relay: a late phone does not make the relay ask the laptop', (await display.next('request-state', QUIET_MS)) === null);

  display.send(stepMessage(s0, s1, 2));
  const aDelta = await phoneA.next('state');
  check('relay: a delta phone gets the delta as sent', aDelta && aDelta.base === 1 && aDelta.v === 2 && isDeepStrictEqual(aDelta.state, { settings: { speed: 0.9 } }), JSON.stringify(aDelta?.state));
  const oldWhole = await phoneOld.next('state');
  check('relay: a phone that never said it reads deltas gets the merged whole', oldWhole && oldWhole.base === undefined && isDeepStrictEqual(oldWhole.state, s1));

  // The laptop drops a setting: the step goes whole, and the relay's copy loses it.
  display.send(stepMessage(s1, s2, 3));
  await phoneA.next('state');
  await phoneOld.next('state');
  const phoneLate = await client({ type: 'hello', role: 'controller', key: KEY, deltas: true });
  const late = await phoneLate.next('state');
  check('relay: a phone joining after a dropped setting gets the state without it',
    late && late.v === 3 && isDeepStrictEqual(late.state, s2), `settings ${JSON.stringify(late?.state?.settings)}`);

  // resync: a phone asks, the relay answers from its copy, the laptop is not asked.
  display.drop('request-state');
  phoneA.send({ type: 'resync' });
  const re = await phoneA.next('state');
  check('relay: a phone\'s resync is answered with the whole state', re && re.base === undefined && re.v === 3 && isDeepStrictEqual(re.state, s2));
  check('relay: a resync answered from the copy does not ask the laptop', (await display.next('request-state', QUIET_MS)) === null);
  display.send({ type: 'resync' });
  check('relay: a resync from a display is not passed to phones', (await phoneLate.next('resync', QUIET_MS)) === null && (await phoneLate.next('state', QUIET_MS)) === null);

  for (const c of [display, phoneA, phoneOld, phoneLate]) c.ws.close();
} catch (e) {
  check('relay: the show server ran', false, String(e?.message ?? e));
} finally {
  if (relay) stop(relay);
  rmSync(EMPTY_DIST, { recursive: true, force: true });
}

console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
