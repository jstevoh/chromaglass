// The rig, played against the native Mac app (PLAN 54n-9; Gate A rows 15 to 17).
//
// Part of `npm run macshell`, part 3 (a Mac only, under the film lock). `npm run rig`
// stands in for a buyer's rig (an OSC sender, an Art-Net fixture and a lighting desk,
// a MIDI controller and a DAW's clock) against the show server and the page in
// Chromium; `npm run link` plays a stand-in Live against the server's Link peer; and
// `npm run desktop` sends its OSC to the Electron app. None of them had ever been
// pointed at the native app, whose show server is a helper process of its own
// (ShowServer.swift) and whose Web MIDI is CoreMIDI behind a shim (Resources/midi.js).
// The Gate A list says so row by row: the native check proved the OSC menu and
// show.json, never a message reaching the plate; Art-Net and Link had no native line.
//
// So the same programs, played the same way, at the app. The app is opened with a Pro
// key minted on a throwaway signing pair (as `npm run rig` and `npm run tiers` mint
// theirs: OSC, Art-Net and Link are Pro, and a gate must not turn this into a check of
// the gate), OSC forced open on the network as Show > OSC input > Network opens it, an
// Art-Net fixture of this script's to send to, and a desk's two faders mapped in. The
// page is told before its first line (CHROMAGLASS_CHECK_STORAGE, a debug build's check
// door in ShowWindow.swift) that MIDI is on, which map is learned and which ports are
// chosen: the app's own check ports, whose ids MidiHost.swift fixes for that.
//
// The page drives the order. It cannot send a UDP packet itself, so it asks this
// script for each one over a small HTTP door on 127.0.0.1 (`ctl` below) and then
// watches its own settings move, which is how each line ends at the setting or the
// wire and not at a log line. The bars are `npm run rig`'s and `npm run link`'s, with
// one exception said where it is (the clock's period).
//
// Sent to the Mac's own network address where it has one, not 127.0.0.1: OSC, Art-Net
// and Link are the sockets macOS's Local Network question is about (54n-8), and a
// packet to the Mac's own address is the nearest a single Mac comes to one from
// another machine. What this cannot say is what macOS does for a packed app that has
// never been asked: a debug build run from a terminal is asked about as the terminal.
// That one is the packed app's (13-native-4) with a second machine, PLAN 54n-8b.

import { createSocket } from 'node:dgram';
import { createServer } from 'node:http';
import { ARTNET_PORT, decodeArtDmx, encodeArtDmx } from '../server/artnet.js';
import { signLicenseKey } from '../server/license-key.js';
import { makeLive } from './linklive.mjs';

/** The check ports' ids, as MidiHost.swift fixes them (`checkKeysId`, `checkLampsId`). */
const KEYS_ID = '1667000001';
const LAMPS_ID = '1667000002';
const OUT_UNIVERSE = 3;
const IN_UNIVERSE = 5;
const LIVE_BPM = 123;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// OSC 1.0, float arguments only, written here from the spec (as rig.mjs writes its
// own) rather than borrowed from the server's reader, so the two cannot agree on a mistake.
const pad4 = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const oscString = (s) => pad4(Buffer.concat([Buffer.from(s, 'utf8'), Buffer.alloc(1)]));
const osc = (address, value) => { const f = Buffer.alloc(4); f.writeFloatBE(value); return Buffer.concat([oscString(address), oscString(',f'), f]); };

const freeUdp = () => new Promise((done) => { const s = createSocket('udp4'); s.bind(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

/** What the page runs: each step asks the harness for its packet, then reads its own settings. */
const question = (ctlPort) => `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ctl = (path) => fetch('http://127.0.0.1:${ctlPort}/' + path, { cache: 'no-store' }).then((r) => r.json(), (e) => ({ error: String(e) }));
  const app = (name, body = null) => window.webkit.messageHandlers.chromaglass.postMessage({ name, body });
  const out = {};
  try {
    const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
    for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) {
      const frames = (dbg() && dbg().webgpu && dbg().webgpu.frames) || 0;
      if (frames > 120 && typeof window.chromaglassCastState === 'function' && typeof window.chromaglassTempo === 'function' && typeof window.chromaglassAction === 'function') break;
    }
    // The gate first: OSC, Art-Net and Link are Pro, and a refused key would turn every line below red without a word.
    out.licence = await fetch('/license-info.json', { cache: 'no-store' }).then((r) => r.json(), () => null);
    const setting = (k) => window.chromaglassCastState().settings[k];
    const settles = async (k, want, tol = 0.01, ms = 5000) => {
      let v;
      for (let end = performance.now() + ms; performance.now() < end; await sleep(100)) { v = setting(k); if (typeof v === 'number' && Math.abs(v - want) <= tol) return { ok: true, v }; }
      return { ok: false, v };
    };

    // Art-Net out: the plate's colours, once a lit frame is drawn.
    window.chromaglassAction('seed');
    out.lit = await ctl('fixture?want=lit&ms=60000');

    // OSC in, over the network, to the helper's socket.
    out.oscBefore = setting('audioImpact');
    await ctl('osc?a=/chromaglass/setting/audioImpact&v=0.37');
    out.osc = await settles('audioImpact', 0.37, 0.001);

    // Art-Net in: a desk's first fader at 51 of 255 is Sound Impact 0.2.
    await ctl('dmx?ch1=51');
    out.desk = await settles('audioImpact', 0.2);

    // MIDI: the check's own ports, chosen before the page mounted.
    out.loop = await app('check-midi-loop');
    const access = await navigator.requestMIDIAccess({ sysex: false });
    for (let end = performance.now() + 3000; performance.now() < end && !(access.inputs.get('${KEYS_ID}') && access.outputs.get('${LAMPS_ID}')); ) await sleep(100);
    out.ports = { inputs: [...access.inputs.keys()], outputs: [...access.outputs.keys()] };
    await sleep(500);
    // Moved as a hand moves it, bottom to top: soft takeover holds a fader that jumps in.
    for (let v = 0; v <= 127; v += 3) { await app('check-midi-play', [0xb0, 7, Math.min(127, v)]); await sleep(8); }
    await app('check-midi-play', [0xb0, 7, 127]);
    out.fader = await settles('audioImpact', 1);

    // The knob's ring follows a setting OSC moved: TouchDesigner turns the Dimmer, the ring follows.
    const sunkBefore = ((await app('check-midi-sunk')) || []).length;
    await ctl('osc?a=/chromaglass/setting/dimmer&v=0.5');
    out.dimmer = await settles('dimmer', 0.5);
    out.ring = null;
    // Polled until a ring message at the Dimmer's half arrives, not stopped at the first: the page lights
    // every ring when the output appears, and that CC 21 at the old value can land after sunkBefore was read.
    for (let end = performance.now() + 3000; performance.now() < end && !(out.ring && Math.abs(out.ring[2] - 64) <= 2); await sleep(100)) {
      const sunk = ((await app('check-midi-sunk')) || []).slice(sunkBefore);
      out.ring = sunk.filter((m) => m[0] === 0xb0 && m[1] === 21).pop() || null;
    }

    // A DAW's clock: Start, then 24 pulses a beat at 120 BPM for three seconds.
    // Each pulse's moment met by a short busy wait after a sleep that stops 8 ms short:
    // WebKit clamps a nested timer to 4 ms, so a timer alone put the beats at 83.77 BPM
    // for 120 (the Air's first run). The page is never held long: it must take the pulses
    // coming back as they come, because useMidi trusts a pulse's stamp only while it is
    // under a second old, and a page held for the whole three seconds (the second run)
    // had every stamp go stale and read the delivery times instead (200 BPM, the clamp).
    await app('check-midi-play', [0xfa]);
    await sleep(50);
    const t0 = performance.now();
    const beats = [];
    for (let n = 0; n < 24 * 6; n++) {
      const due = t0 + n * (500 / 24);
      if (due - performance.now() > 8) await sleep(due - performance.now() - 8);
      while (performance.now() < due) { /* the pulse's moment */ }
      app('check-midi-play', [0xf8]);
      if ((n + 1) % 24 === 0) beats.push(performance.now());
    }
    await sleep(100);
    out.clock = { reading: window.chromaglassTempo(), beats };

    // An OSC blackout blacks out the rig, and a second press brings it back.
    if (out.lit && out.lit.frame) {
      await ctl('osc?a=/chromaglass/action/blackout-toggle&v=1&once=1');
      await ctl('osc?a=/chromaglass/action/blackout-toggle&v=0&once=1');
      out.dark = await ctl('fixture?want=dark&ms=3000');
      await ctl('osc?a=/chromaglass/action/blackout-toggle&v=1&once=1');
      out.back = await ctl('fixture?want=lit&ms=3000');
    }

    // Ableton Link: a session already playing on this Mac's network, Link switched on
    // from the Show menu as a performer does, and the page's tempo read from it.
    await ctl('live?op=start');
    await app('check-menu-pick', 'link');
    let r = null;
    for (let end = performance.now() + 10000; performance.now() < end; await sleep(100)) { r = window.chromaglassTempo(); if (r && r.source === 'link') break; }
    await sleep(1000);
    // The beat, not only the tempo (as link.mjs part 5 holds it): the session's beat read
    // by the script between t1 and t2, the page's reading taken at once after.
    const t1 = performance.now();
    const session = await ctl('live?op=state');
    const t2 = performance.now();
    out.link = { reading: window.chromaglassTempo(), session, mid: (t1 + t2) / 2, trip: t2 - t1 };
  } catch (e) { out.error = String(e && e.stack || e); }
  return JSON.stringify(out);
`;

/** Open the app on its rig, run the page's half, and judge it. `ask`, `check`, `note` are macshell.mjs's. */
export async function rigInTheApp({ ask, check, note, lan }) {
  const target = lan ?? '127.0.0.1';
  const oscPort = await freeUdp();
  const udp = createSocket('udp4');
  await new Promise((r) => udp.bind(0, r));
  const send = (buf, port) => new Promise((r) => udp.send(buf, port, target, () => r()));

  // The fixture: every ArtDmx packet that reaches it.
  const fixture = createSocket({ type: 'udp4', reuseAddr: true });
  const frames = [];
  fixture.on('message', (buf) => { const p = decodeArtDmx(buf); if (p && p.universe === OUT_UNIVERSE) frames.push({ at: Date.now(), data: [...p.data] }); });
  await new Promise((r) => fixture.bind(0, target, r));
  const fixturePort = fixture.address().port;
  const frameWhere = async (test, ms) => {
    const from = frames.length;
    for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) {
      for (let i = from; i < frames.length; i++) if (test(frames[i])) return frames[i];
    }
    return null;
  };

  // A stand-in Live on this Mac's network, announcing until the run ends.
  const clock = () => Number(process.hrtime.bigint() / 1000n);
  const linkSock = createSocket({ type: 'udp4', reuseAddr: true });
  await new Promise((r) => linkSock.bind(0, target, r));
  try { linkSock.setMulticastInterface(target); linkSock.setMulticastLoopback(true); } catch { /* loopback alone */ }
  let pings = 0;
  const live = makeLive({ clock, ghostOffset: -clock() + 42e6, bpm: LIVE_BPM, send: (buf, port, address) => linkSock.send(buf, port, address), address: target, port: linkSock.address().port });
  linkSock.on('message', (buf, from) => { if (buf.subarray(0, 8).toString('latin1') === '_link_v\u0001') pings++; live.receive(buf, from); });
  let liveTimer = null;

  const door = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let body = { ok: true };
    if (url.pathname === '/osc') {
      const packet = osc(url.searchParams.get('a'), Number(url.searchParams.get('v')));
      // UDP promises nothing: a setting is sent three times (it lands once), an action once (a toggle twice is no toggle).
      const times = url.searchParams.get('once') ? 1 : 3;
      for (let i = 0; i < times; i++) { await send(packet, oscPort); if (i < times - 1) await sleep(100); }
    } else if (url.pathname === '/dmx') {
      const desk = new Uint8Array(8);
      desk[0] = Number(url.searchParams.get('ch1'));
      await send(encodeArtDmx(IN_UNIVERSE, 2, desk), ARTNET_PORT);
      await sleep(50);
      await send(encodeArtDmx(IN_UNIVERSE, 3, desk), ARTNET_PORT);
    } else if (url.pathname === '/fixture') {
      const lit = url.searchParams.get('want') === 'lit';
      const dark = (x) => x.data.every((v) => v === 0);
      const f = await frameWhere((x) => (lit ? x.data.some((v) => v > 0) : dark(x)), Number(url.searchParams.get('ms')) || 3000);
      body = { frame: f ? f.data.slice(0, 6) : null, frames: frames.length };
      // A blackout stays black: one black frame is also what a lit plate with sparse dye
      // can send four fixtures for a frame. So every frame for the next second must be black.
      if (!lit && f) {
        const from = frames.length;
        await sleep(1000);
        const after = frames.slice(from);
        body.held = after.length >= 20 && after.every(dark);
        body.heldFrames = after.length;
      }
    } else if (url.pathname === '/live') {
      if (url.searchParams.get('op') === 'start' && !liveTimer) { live.alive(); liveTimer = setInterval(() => live.alive(), 250); }
      body = { pings, bpm: live.bpm(), beat: live.beat() };
    }
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify(body));
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));

  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const proKey = await signLicenseKey({ tier: 'pro', email: 'rig@example.com', id: 'lic-macshell-rig' }, await crypto.subtle.exportKey('jwk', pair.privateKey));
  const map = JSON.stringify({
    format: 'chromaglass-midi', version: 1, name: 'rig', bindings: [
      { id: 'fader', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'setting', key: 'audioImpact', min: 0, max: 1 }, mode: 'absolute' },
      { id: 'knob', source: { kind: 'cc', channel: 0, number: 21 }, target: { kind: 'setting', key: 'dimmer', min: 0, max: 1 }, mode: 'absolute' },
    ],
  });
  const storage = JSON.stringify({ 'chromaglass-midi-enabled': '1', 'chromaglass-midi-map': map, 'chromaglass-midi-ports': JSON.stringify({ input: KEYS_ID, output: LAMPS_ID }) });

  let got = null;
  try {
    got = await ask(question(door.address().port), {
      offline: false,
      timeoutMs: 240_000,
      extra: {
        CHROMAGLASS_QUERY: '?debug&look=classic&play=0',
        CHROMAGLASS_CHECK_STORAGE: storage,
        CHROMAGLASS_LICENSE_KEY: proKey,
        LICENSE_PUBLIC_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
        OSC_PORT: String(oscPort),
        ARTNET_HOST: target,
        ARTNET_PORT: String(fixturePort),
        ARTNET_UNIVERSE: String(OUT_UNIVERSE),
        ARTNET_FIXTURES: '4',
        ARTNET_RATE: '30',
        // One fader. rig.mjs maps a second to Speed and sends it at 0, which would freeze the
        // plate for every line after the desk's; the blackout lines need a plate still moving.
        ARTNET_IN: '1:audioImpact',
        ARTNET_IN_UNIVERSE: String(IN_UNIVERSE),
      },
    });
  } finally {
    clearInterval(liveTimer);
    try { live.bye(); } catch { /* closed */ }
    await sleep(100);
    for (const s of [udp, fixture, linkSock]) try { s.close(); } catch { /* closed */ }
    door.close();
  }

  const a = got?.answer;
  check('rig: the app opens on its rig and answers', got?.code === 0 && !!a && !a.error, a?.error ?? (a ? '' : `exit ${got?.code}; the app said: ${got?.said}`));
  if (!a || a.error) return;
  note(`rig: sent to ${lan ? 'this Mac\'s network address' : '127.0.0.1 (no network address)'}; OSC on udp ${oscPort}, the fixture on ${fixturePort}`);
  const near = (v, w, tol) => typeof v === 'number' && Math.abs(v - w) <= tol;
  check('rig: the app\'s show server runs on the minted Pro key (OSC, Art-Net and Link are Pro)', a.licence?.tier === 'pro', `tier ${a.licence?.tier ?? 'unread'}`);
  check('rig: OSC over the network changes the plate (/chromaglass/setting/audioImpact)', typeof a.oscBefore === 'number' && !near(a.oscBefore, 0.37, 0.001) && a.osc?.ok, `${a.oscBefore} → ${a.osc?.v} (sent 0.37)`);
  check('rig: the plate\'s colours reach an Art-Net fixture on the universe set', !!a.lit?.frame, a.lit?.frame ? `channels 1-6: ${a.lit.frame.join(' ')}` : `no lit frame in 60 s (${a.lit?.frames ?? 0} frames heard)`);
  check('rig: a lighting desk\'s fader (Art-Net in) moves the setting mapped to it', a.desk?.ok, `audioImpact ${a.desk?.v}`);
  check('rig: the check\'s MIDI ports are in the page under the ids it chose', a.loop === true && a.ports?.inputs.includes(KEYS_ID) && a.ports?.outputs.includes(LAMPS_ID), JSON.stringify(a.ports ?? null));
  check('rig: a MIDI fader through CoreMIDI moves the setting it is learned to, past soft takeover', a.fader?.ok, `audioImpact ${a.fader?.v}`);
  check('rig: a setting moved over OSC lights the controller\'s ring to match (MIDI out through CoreMIDI)', a.dimmer?.ok && Array.isArray(a.ring) && Math.abs(a.ring[2] - 64) <= 2, `dimmer ${a.dimmer?.v}, ring ${a.ring ? a.ring.join(' ') : 'never written'}`);
  /*
    The clock's bar is a millisecond a beat, where rig.mjs's is half of one. There the
    pulses are handed to the page's own listener inside one process; here each crosses
    to the app (a message to the web view's host), into CoreMIDI and back into the page
    with CoreMIDI's time stamp, so each pulse carries the jitter of two process hops
    that the page's stamp on its send does not see. A millisecond a beat is 0.24 BPM at
    120: still far inside what a performer could hear, and a clock read wrong (a pulse
    lost, the period counted from the wrong stamp) misses it by ten times that.
  */
  const beats = a.clock?.beats?.slice(-5) ?? [];
  const given = beats.length > 1 ? (beats[beats.length - 1] - beats[0]) / (beats.length - 1) : NaN;
  const reading = a.clock?.reading;
  check('rig: a DAW\'s MIDI clock through CoreMIDI becomes the tempo, at the period its beats came', reading?.source === 'clock' && near(reading.period, given, 1),
    reading ? `${(60000 / reading.period).toFixed(2)} BPM from ${reading.source}; the beats given ${(60000 / given).toFixed(2)}` : 'no reading');
  // The harness's own health, apart and loosely (as rig.mjs): the Air's first run, timed by
  // setTimeout, gave its beats at 83.77 BPM for 120 (WebKit's clamp on nested timers).
  check('rig: the harness sent its clock near 120 BPM', Math.abs(given - 500) < 25, `${given.toFixed(1)} ms a beat`);
  if (a.lit?.frame) {
    check('rig: an OSC blackout blacks out the lighting rig, and a second press brings it back', !!a.dark?.frame && a.dark?.held === true && !!a.back?.frame, `dark ${a.dark?.frame ? `yes, ${a.dark.heldFrames} frames after it ${a.dark.held ? 'all black' : 'NOT all black'}` : 'no'}, back ${a.back?.frame ? 'yes' : 'no'}`);
  }
  const lr = a.link?.reading;
  /*
    The beat: where the page puts the session's beat at the moment the script read it.
    The script's read fell somewhere in the fetch's round trip, so the page's instant is
    the trip's middle and the bar is 5 ms plus half the trip. link.mjs part 5 holds 2 ms
    with the peer and the stand-in in one process; here the reading also crosses the
    helper's 20-a-second relay and the page's own smoothing (TempoSource), which
    link.mjs part 3 holds to 1.5 ms. A wrong beat origin misses by a large share of 488 ms.
  */
  const s = a.link?.session;
  let apart = Infinity;
  if (lr?.source === 'link' && typeof lr.beatAt === 'number' && typeof s?.beat === 'number') {
    const pagePhase = (((a.link.mid - lr.beatAt) / lr.period) % 1 + 1) % 1;
    const livePhase = ((s.beat % 1) + 1) % 1;
    let d = pagePhase - livePhase;
    d -= Math.round(d);
    apart = Math.abs(d) * lr.period;
  }
  const bar = 5 + (a.link?.trip ?? 0) / 2;
  check('rig: Link\'s peer in the app\'s helper answers a session on this Mac\'s network (pinged it), and the page has its tempo and its beat',
    (s?.pings ?? 0) > 0 && lr?.source === 'link' && near(60000 / lr.period, LIVE_BPM, 0.01) && apart <= bar,
    `${s?.pings ?? 0} pings heard; ${lr ? `${(60000 / lr.period).toFixed(3)} BPM from ${lr.source}` : 'no reading'} (the session ${LIVE_BPM}); the beat ${Number.isFinite(apart) ? apart.toFixed(1) : '—'} ms apart (bar ${bar.toFixed(1)})`);
}
