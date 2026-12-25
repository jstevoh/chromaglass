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
 * something the laptop does not. The first two are asked here; the third (a
 * released slider the laptop never echoes, let go a second later in
 * `RemoteControl.tsx`) is a component timer and is not:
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
 *   fold      the phone's own fold (`foldRemoteState`, what RemoteControl
 *             calls once per message): run twice on one message, as
 *             StrictMode ran the old updater, it gives the same answer and
 *             moves the version on once; a delta that misses asks for a
 *             resync once and lays nothing until a whole snapshot
 *   builder   the laptop's real builder (`createRemoteSnapshotBuilder`): a
 *             moved setting goes as a delta of that key, a dropped one as a
 *             whole snapshot at the next version, and the delta after it is
 *             based on that version
 *   lost      the page's own "helper lost" word (13-native-6b-14j): null
 *             before, a one-key delta after the real take-back event on a
 *             page with the Mac door, nothing on a page without one
 *   ready     the Ready list (54r-6a): null until a phone listens, a one-key
 *             delta when a sentence changes, nothing when the same list is
 *             worked out again, null when the last phone has gone
 *   relay     on the real show server, with a display and phones as
 *             sockets: a delta reaches a delta phone as it was sent and a
 *             phone that never said it reads deltas as the merged whole; a
 *             phone joining late gets one whole snapshot at the current
 *             version from the relay's copy, with the dropped key gone, and
 *             the laptop is not asked; a `resync` from a phone is answered
 *             the same way (a second ask inside the second is answered
 *             when the second is up, not dropped), and one from a display
 *             is ignored
 *
 * No browser and no build of the app: the protocol and the builder are
 * bundled by esbuild (they import without extensions) and the relay runs as
 * itself. The relay's half is fed by the real builder, so a slip in its
 * whole-snapshot branch shows there too.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { applyRemoteState, diffRemoteState, foldRemoteState } from '../src/lib/remoteProtocol.ts';
import { createRemoteSnapshotBuilder, subscribeRemoteStores } from '../src/app/remoteSnapshot.ts';
import { publishReadyReport, readReadyReport, readReadyWanted, subscribeReadyWanted, wantReady } from '../src/app/readyReport.ts';
import { PLATE_TAKEN_BACK, onPlateTakenBack, readHelperLost } from '../src/components/plateMac.ts';
import { port } from './ports.mjs';

/** Moved with the runner, so two runners on one Mac never share it (`ports.mjs`). */
const PORT = port(4231, 'REMOTEDELTA_PORT');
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

// ── fold: the phone's own fold, run as StrictMode ran the old updater ──
{
  const s0 = base();
  const s1 = { ...s0, blackout: true };
  const empty = { state: null, v: null, awaitingFull: false };
  const whole = { type: 'state', state: s0, v: 1 };
  const once = foldRemoteState(empty, whole);
  check('fold: a whole snapshot is laid', once.applied && once.held.state === s0 && once.held.v === 1 && !once.resync);
  const delta = { type: 'state', state: { blackout: true }, v: 2, base: 1 };
  const a = foldRemoteState(once.held, delta);
  const b = foldRemoteState(once.held, delta);
  check('fold: run twice on one delta it gives the same answer, the version moved on once',
    a.applied && b.applied && a.held.v === 2 && b.held.v === 2 && isDeepStrictEqual(a.held.state, s1) && isDeepStrictEqual(b.held.state, s1)
      && once.held.v === 1,
    `first v ${a.held.v}, second v ${b.held.v}, held before still v ${once.held.v}`);
  const miss = foldRemoteState(a.held, { type: 'state', state: { blackout: false }, v: 9, base: 8 });
  check('fold: a delta that misses is not laid and asks for a resync', !miss.applied && miss.resync && miss.held.awaitingFull && miss.held.state === a.held.state);
  const miss2 = foldRemoteState(miss.held, { type: 'state', state: { blackout: false }, v: 3, base: 2 });
  check('fold: while it waits it asks no more and lays no delta, even one that fits', !miss2.applied && !miss2.resync);
  const back = foldRemoteState(miss2.held, { type: 'state', state: s0, v: 9 });
  check('fold: the next whole snapshot puts it back in step', back.applied && !back.held.awaitingFull && back.held.v === 9);
  const early = foldRemoteState(empty, delta);
  check('fold: a delta before any whole snapshot asks nothing', !early.applied && !early.resync && !early.held.awaitingFull);
}

// ── builder: the laptop's real snapshot builder ───────────────────────
/** What `useRemote` hands the builder, with nothing in the show. */
const deps = (settings) => ({
  settings, activePresetId: null, isActive: true, isAutomated: false, overlaysVisible: true, trackName: null,
  seqStatus: { name: null, running: false, stageIndex: 0, stageName: null, progress: 0, stages: [] },
  seqSequences: [], seqSelectedId: null, allPresets: [], blackout: false, recording: null, cuedPresetId: null,
  cuedName: null, fadeSeconds: 2, undo: null, filmLoaded: false, markLoaded: false, rowFading: {},
  liveShow: { phase: 'off' }, liquidTypes: [], selectedLiquidId: 'oil',
});
{
  const b = createRemoteSnapshotBuilder();
  const m1 = b.buildMessage(deps({ speed: 0.5, ghost: 0.7 }), false);
  const m2 = b.buildMessage(deps({ speed: 0.6, ghost: 0.7 }), false);
  const m3 = b.buildMessage(deps({ speed: 0.6 }), false);
  const m4 = b.buildMessage(deps({ speed: 0.8 }), false);
  const m5 = b.buildMessage(deps({ speed: 0.8 }), false);
  check('builder: the first message is whole', m1 && m1.base === undefined && m1.v === 1);
  check('builder: a moved setting goes as that setting alone', m2 && m2.base === 1 && m2.v === 2 && isDeepStrictEqual(m2.state, { settings: { speed: 0.6 } }), JSON.stringify(m2?.state));
  check('builder: a dropped setting goes whole, without it', m3 && m3.base === undefined && m3.v === 3 && isDeepStrictEqual(m3.state.settings, { speed: 0.6 }), JSON.stringify(m3?.state?.settings));
  check('builder: the delta after it is based on that version', m4 && m4.base === 3 && m4.v === 4, `base ${m4?.base}, v ${m4?.v}`);
  check('builder: nothing changed builds no message', m5 === null);
}

// ── lost: the page's own word that the Metal helper went (13-native-6b-14j) ──
/*
  Before 14j a take-back was told only by the app's own note, laid over the
  page for eight seconds; the phone never heard of it. The page now keeps a
  holder (`readHelperLost` in plateMac.ts) set at the take-back, and the
  remote state carries it as `plateLost`. Asked here through the real event
  on a stand-in window with the Mac door on it, because the holder is set only
  where the page actually took the plate back:

    - before the event the key is there and null (a key that came and went
      as undefined would make every message after it a whole snapshot)
    - the stores the remote subscribes to hear it, so a phone is told at once
      and not at the next unrelated change
    - the event is cancelled (the page's "taken in place") and the message
      after it is a one-key delta naming the Metal plate
    - a second take-back neither moves the holder nor sends anything
    - a window with no door leaves the event uncancelled and sets nothing
      (the red this would show on a holder set by any take-back at all)
*/
{
  const savedWindow = globalThis.window;
  const b = createRemoteSnapshotBuilder();
  const m1 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('lost: before a take-back the key is there and null', m1 && 'plateLost' in m1.state && m1.state.plateLost === null, JSON.stringify(m1?.state?.plateLost));

  // A page with no door first: nothing to take back, nothing to say.
  globalThis.window = new EventTarget();
  const offBare = onPlateTakenBack(false, () => {});
  const bare = new Event(PLATE_TAKEN_BACK, { cancelable: true });
  window.dispatchEvent(bare);
  offBare();
  check('lost: a page with no Metal door leaves the event alone and says nothing', !bare.defaultPrevented && readHelperLost() === null);

  // The same listener (installed once per page) now on a page with the door.
  window.__cgMacEngine = {};
  let heard = 0;
  let remounted = 0;
  const unsub = subscribeRemoteStores(() => { heard++; });
  const off = onPlateTakenBack(false, () => { remounted++; });
  const ev = new Event(PLATE_TAKEN_BACK, { cancelable: true });
  window.dispatchEvent(ev);
  const lost = readHelperLost();
  check('lost: the take-back is taken in place and the wall plate remounts', ev.defaultPrevented && remounted === 1, `prevented ${ev.defaultPrevented}, remounts ${remounted}`);
  check('lost: the remote\'s stores hear it at once', heard >= 1, `${heard} calls`);
  const m2 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('lost: the next message is that key alone, naming the Metal plate',
    m2 && m2.base === 1 && Object.keys(m2.state).join() === 'plateLost' && m2.state.plateLost?.plate === 'wall' && m2.state.plateLost?.item === 'Metal plate',
    JSON.stringify(m2?.state));
  const again = new Event(PLATE_TAKEN_BACK, { cancelable: true });
  window.dispatchEvent(again);
  const m3 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('lost: a second take-back moves nothing and sends nothing', again.defaultPrevented && readHelperLost() === lost && m3 === null);
  unsub();
  off();
  globalThis.window = savedWindow;
}

// ── ready: the Ready list reaches a phone ─────────────────────────────
/*
  The Ready list (PLAN 54r-6) was on the desk and on the show's own page, and
  the remote controller page, the one in the owner's hand at the back of the
  room, had none (54r-6a). The laptop works it out and sends it as `ready`.
  Asked through the store the snapshot reads (`readyReport.ts`):

    - with no report the key is there and null, for the reason `plateLost` is
    - a report nobody asked for is not kept: working the list out samples the
      sound and counts the kept files, so it runs only while a phone listens,
      and a late publish from the last phone's list must not go to the next
    - the remote's stores hear a new report at once, and the message after it
      is that key alone
    - the same report worked out again (a new object, equal in every word)
      moves nothing and sends nothing: the list is worked out again on every
      store it reads, most of which change none of its sentences
    - the last phone leaving puts it back to null
*/
{
  const report = (says) => ({ verdict: 'look', headline: 'One thing to look at', fails: 0, warns: 1, unknowns: 0,
    lines: [{ id: 'wall', label: 'Wall', state: 'warn', says, fix: 'Press Live.' }] });
  const b = createRemoteSnapshotBuilder();
  const m1 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('ready: before a report the key is there and null', m1 && 'ready' in m1.state && m1.state.ready === null, JSON.stringify(m1?.state?.ready));
  let heard = 0;
  const unsub = subscribeRemoteStores(() => { heard++; });
  // What mounts the list, and its timers, in the app (ReadyForRemote.tsx): one word when a phone comes and one when the last goes.
  const asked = [];
  const unask = subscribeReadyWanted(() => { asked.push(readReadyWanted()); });
  const idle = readReadyWanted();
  publishReadyReport(report('early'));
  check('ready: a report nobody asked for is not kept', readReadyReport() === null && heard === 0, `heard ${heard}`);
  wantReady(true);
  wantReady(true);
  publishReadyReport(report('The test card is up.'));
  check('ready: the remote\'s stores hear a report once', heard === 1, `${heard} calls`);
  const m2 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('ready: the next message is that key alone, with its lines',
    m2 && m2.base === 1 && Object.keys(m2.state).join() === 'ready' && m2.state.ready?.lines?.[0]?.says === 'The test card is up.', JSON.stringify(m2?.state));
  publishReadyReport(report('The test card is up.'));
  const m3 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('ready: the same report worked out again sends nothing', heard === 1 && m3 === null, `${heard} calls`);
  publishReadyReport(report('On Live.'));
  const m4 = b.buildMessage(deps({ speed: 0.5 }), false);
  check('ready: one sentence changed is sent', heard === 2 && m4?.state?.ready?.lines?.[0]?.says === 'On Live.', `${heard} calls`);
  wantReady(false);
  check('ready: nobody listening any more, the report is gone', readReadyReport() === null && heard === 3, `${heard} calls`);
  wantReady(false);
  check('ready: the list is worked out only while a phone is there, asked for once and let go once',
    idle === false && asked.join() === 'true,false', `idle ${idle}, then ${asked.join()}`);
  unask();
  unsub();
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
  // The display's messages come from the real builder, as `useRemote` makes them.
  const builder = createRemoteSnapshotBuilder();
  const say = (settings) => { const m = builder.buildMessage(deps(settings), false); display.send(m); return m; };

  // A delta phone first: the relay has no copy yet, so it asks the laptop.
  const phoneA = await client({ type: 'hello', role: 'controller', key: KEY, deltas: true });
  const asked = await display.next('request-state');
  check('relay: the first phone makes the relay ask the laptop', asked !== null);
  const m1 = say({ speed: 0.5, viscosity: 0.2, ghost: 0.7 });
  const s0 = JSON.parse(JSON.stringify(m1.state));
  const aFull = await phoneA.next('state');
  check('relay: the first phone gets the whole state', aFull && aFull.base === undefined && aFull.v === 1 && isDeepStrictEqual(aFull.state, s0));

  // A phone that never said it reads deltas.
  const phoneOld = await client({ type: 'hello', role: 'controller', key: KEY });
  const oldJoin = await phoneOld.next('state');
  check('relay: a late phone is served the relay\'s copy', oldJoin && oldJoin.v === 1 && isDeepStrictEqual(oldJoin.state, s0));
  check('relay: a late phone does not make the relay ask the laptop', (await display.next('request-state', QUIET_MS)) === null);

  const s1 = { ...s0, settings: { speed: 0.9, viscosity: 0.2, ghost: 0.7 } };
  say(s1.settings);
  const aDelta = await phoneA.next('state');
  check('relay: a delta phone gets the delta as sent', aDelta && aDelta.base === 1 && aDelta.v === 2 && isDeepStrictEqual(aDelta.state, { settings: { speed: 0.9 } }), JSON.stringify(aDelta?.state));
  const oldWhole = await phoneOld.next('state');
  check('relay: a phone that never said it reads deltas gets the merged whole', oldWhole && oldWhole.base === undefined && isDeepStrictEqual(oldWhole.state, s1));

  // The laptop drops a setting: the step goes whole, and the relay's copy loses it.
  const s2 = { ...s1, settings: { speed: 0.9, viscosity: 0.2 } };   // ghost dropped
  say(s2.settings);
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
  const askedAt = Date.now();
  phoneA.send({ type: 'resync' });
  phoneA.send({ type: 'resync' });
  const re2 = await phoneA.next('state', HEAR_MS);
  const waited = Date.now() - askedAt;
  const extra = await phoneA.next('state', 1500);
  check('relay: a resync inside the second is answered when it is up, once', re2 && re2.v === 3 && waited >= 250 && extra === null,
    `answered after ${waited} ms, ${extra ? 'and again' : 'once'}`);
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
