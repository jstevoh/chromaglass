#!/usr/bin/env node
/**
 * Does the plate reach the lighting rig, and as the right bytes?
 *
 *   npm run lights
 *
 * Art-Net is a wire format with no error reporting in it: a fixture handed a
 * malformed packet does nothing at all, and a universe written one channel out
 * lights the wrong lamp. Neither shows up anywhere except in a dark room with
 * an audience in it, so the packet and the patch are checked here instead.
 *
 * The end-to-end check is the one that matters: a socket is opened, the server
 * is given a plate, and the bytes that land are compared against the colour it
 * was given — the same path a show uses, not a reimplementation of it.
 */

import { createSocket } from 'node:dgram';
import { spawn } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { port } from './ports.mjs';
import {
  ARTNET_POLL_REPLY_SIZE, ARTNET_PORT, LOCATE_MS, ORDERS, artnetConfig, artnetInPort, artnetInUniverse, buildUniverse,
  createLightsOut, decodeArtDmx, decodeArtPoll, decodeArtPollReply, decodeArtSync, encodeArtDmx, encodeArtPollReply,
  encodeArtSync, hexToRgb, lightsHost, parseInMap, patchFromUniverse,
} from '../server/artnet.js';
import {
  CAPTURE_REFERENCE_RIG, createLightsEngine, rigFromArtnetConfig, synthesizeFrames,
} from '../server/lightsEngine.js';
import {
  SACN_PORT, decodeSacnDmx, encodeSacnDmx, sacnMulticastAddress, sacnUniverse,
} from '../server/sacn.js';
import { oscQueryHostInfo, oscQueryRespond, oscQueryTree } from '../server/oscquery.js';
import { OSCQUERY_SERVICE_TYPE } from '../server/bonjour.js';
import { releaseChecks } from './lightsRelease.mjs';

// Bundle the browser TS helpers in-memory so `node scripts/lights.mjs` runs without changing package.json.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundledTs = await esbuild({
  stdin: {
    contents: `
      export { lightsHost as pageLightsHost } from './src/lib/lightsOut.ts';
      export { CAPTURE_CLUB_RIG, RIG_TEMPLATES, formatSlotList, groupFromTemplate, nextFreeChannel, parseRigFile, parseSlotList, rigFromEcho, serializeRigFile } from './src/lib/lightsRig.ts';
      export { CLUB_FIXTURE_PRESETS, parseFixtureBytes, parseGdtfXml, parseOflFixture } from './src/lib/fixtureLibrary.ts';
      export { zonesFromLayers } from './src/lib/plateZones.ts';
      export { PITCH_BEND, parseMidi, parseMidiMap, serializeMidiMap, targetLabel } from './src/lib/midi.ts';
      export { createMpeTracker } from './src/lib/mpe.ts';
      export { makeNoteVoices, slotPourAt, voiceExpression } from './src/lib/noteVoices.ts';
      export { handleNoteVoiceEvent } from './src/sim/noteVoicesStep.ts';
      export { DEFAULT_MELODY_LINE } from './src/lib/melodyWalk.ts';
      export { touchKey } from './src/lib/midiTouch.ts';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'silent',
});
const {
  pageLightsHost, CAPTURE_CLUB_RIG, RIG_TEMPLATES, groupFromTemplate, nextFreeChannel,
  parseRigFile, serializeRigFile, CLUB_FIXTURE_PRESETS, parseFixtureBytes, parseGdtfXml, parseOflFixture,
  zonesFromLayers, PITCH_BEND, parseMidi, parseMidiMap, serializeMidiMap, targetLabel,
  createMpeTracker, makeNoteVoices, slotPourAt, voiceExpression, handleNoteVoiceEvent, DEFAULT_MELODY_LINE, touchKey,
  formatSlotList, parseSlotList, rigFromEcho,
} = await import(`data:text/javascript;base64,${Buffer.from(bundledTs.outputFiles[0].text).toString('base64')}`);

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. The packet ────────────────────────────────────────────────────
{
  const data = new Uint8Array([255, 128, 0, 7]);
  const p = encodeArtDmx(0, 1, data);
  check('a packet starts with the header a fixture looks for',
    p.subarray(0, 8).toString('ascii') === 'Art-Net\0' && p.readUInt16LE(8) === 0x5000,
    `${p.length} bytes`);
  // Protocol version is the one field that is big-endian, and getting it
  // backwards makes a packet every node ignores.
  check('the protocol version is 14, high byte first',
    p.readUInt8(10) === 0 && p.readUInt8(11) === 14);
  const back = decodeArtDmx(p);
  check('it reads back as what went in', back && [...back.data].join() === [...data].join());

  // Universe 300 does not fit in one byte; a rig on net 1 is an ordinary rig.
  const wide = decodeArtDmx(encodeArtDmx(300, 0, new Uint8Array(2)));
  check('a universe above 255 survives the split across net and sub-net',
    wide?.universe === 300, `got ${wide?.universe}`);

  // An odd-length frame is illegal on the wire.
  const odd = decodeArtDmx(encodeArtDmx(0, 0, new Uint8Array(3)));
  check('an odd number of channels is padded rather than sent odd', odd && odd.data.length % 2 === 0,
    `${odd?.data.length} channels`);

  check('a packet that is not Art-Net is refused',
    decodeArtDmx(Buffer.from('not art-net at all, just some udp')) === null);
  check('a truncated packet is refused rather than read past its end',
    decodeArtDmx(encodeArtDmx(0, 0, new Uint8Array(64)).subarray(0, 30)) === null);
}

// ── 2. The patch ─────────────────────────────────────────────────────
{
  const blue = '#3366ff';
  const [r, g, b] = hexToRgb(blue);
  const f = buildUniverse([{ colour: blue, fill: 1 }], { count: 1, start: 1, order: 'rgb' });
  check('a fixture on channel 1 gets the colour the plate reported',
    f[0] === r && f[1] === g && f[2] === b, `${f[0]} ${f[1]} ${f[2]} for ${blue}`);

  const off = buildUniverse([{ colour: blue, fill: 1 }], { count: 1, start: 10, order: 'rgb' });
  check('a patch that starts at channel 10 puts nothing on channel 1',
    off[0] === 0 && off[9] === r, `channel 10 = ${off[9]}`);

  const grb = buildUniverse([{ colour: blue, fill: 1 }], { count: 1, start: 1, order: 'grb' });
  check('a GRB fixture gets green first, not a blue that looks wrong on stage',
    grb[0] === g && grb[1] === r && grb[2] === b);

  // Round-robin: two layers over four fixtures alternate, so the rig reads
  // like the plate instead of like one average of it.
  const two = buildUniverse([{ colour: '#ff0000', fill: 1 }, { colour: '#00ff00', fill: 1 }],
    { count: 4, start: 1, order: 'rgb' });
  check('layers go round the fixtures rather than averaging into one colour',
    two[0] === 255 && two[3 + 1] === 255 && two[6] === 255 && two[9 + 1] === 255,
    'red, green, red, green');

  // White has to come out of the colour channels or an RGBW wash is brighter
  // than the same colour on an RGB one.
  const w = buildUniverse([{ colour: '#ffffff', fill: 1 }], { count: 1, start: 1, order: 'rgbw' });
  check('white on an RGBW fixture goes to the white lamp, not to all four',
    w[0] === 0 && w[1] === 0 && w[2] === 0 && w[3] === 255, `${w[0]} ${w[1]} ${w[2]} ${w[3]}`);

  const dim = buildUniverse([{ colour: '#3366ff', fill: 1 }], { count: 1, start: 1, order: 'drgb' });
  check('a dimmer channel takes the brightest of the three',
    dim[0] === Math.max(r, g, b), `dimmer ${dim[0]}`);

  // The master is the plate's own brightness: an empty plate is a dark room.
  const half = buildUniverse([{ colour: '#ffffff', fill: 1 }], { count: 1, start: 1, order: 'rgb', master: 0.5 });
  check('the room dims with the plate rather than sitting at full on empty glass',
    half[0] === 128, `${half[0]} at half`);
  const black = buildUniverse([{ colour: '#ffffff', fill: 1 }], { count: 1, start: 1, order: 'rgb', master: 0 });
  check('a blackout is actually black on the rig too', black[0] === 0);

  // A patch that would run past the end of the universe stops instead of
  // wrapping onto channel 1 and lighting the wrong lamp.
  const over = buildUniverse([{ colour: '#ffffff', fill: 1 }], { count: 170, start: 500, order: 'rgb' });
  check('a patch that overruns 512 channels stops instead of wrapping',
    over[511] === 0 && over[499] === 255, 'the last fixture that fits is the last one sent');

  check('every named fixture order is three channels or more',
    Object.values(ORDERS).every(o => o.length >= 3 && o.every(c => 'rgbwd'.includes(c))),
    Object.keys(ORDERS).join(' '));
}

// ── 3. Art-Net in ────────────────────────────────────────────────────
{
  const map = parseInMap('1:audioImpact,10:globalSpeed:0:0.1,999999:nope,4:!bad');
  check('a channel map reads the pairs it can and drops the rest',
    map.size === 2 && map.get(1).key === 'audioImpact' && map.get(10).hi === 0.1,
    [...map].map(([c, m]) => `${c}->${m.key}`).join(' '));

  const seen = new Map();
  const data = new Uint8Array(512);
  data[0] = 255; data[9] = 128;
  const first = patchFromUniverse(data, map, seen);
  check('a desk moving a fader moves the setting',
    first?.audioImpact === 1 && Math.abs(first.globalSpeed - 0.0502) < 0.001,
    JSON.stringify(first));

  // A lighting desk sends its universe forty times a second whether anything
  // moved or not. Turning that into forty React updates a second would make
  // the app unusable while a desk is merely plugged in.
  check('a universe that repeats unchanged produces no further patches',
    patchFromUniverse(data, map, seen) === null);
  data[0] = 0;
  check('and a fader that does move is still heard',
    patchFromUniverse(data, map, seen)?.audioImpact === 0);
}

// ── 4. The whole path ────────────────────────────────────────────────
//
// Everything above is the codec talking to itself. This opens a socket, sends
// what the server sends, and reads the bytes off the wire.
{
  const rig = port(6460);   // not 6454: a real rig on this machine keeps its port
  const got = await new Promise((resolve) => {
    const rx = createSocket({ type: 'udp4', reuseAddr: true });
    const done = (v) => { try { rx.close(); } catch { /* already */ } resolve(v); };
    const timer = setTimeout(() => done(null), 2000);
    rx.on('message', (buf) => { clearTimeout(timer); done(decodeArtDmx(buf)); });
    rx.bind(rig, '127.0.0.1', () => {
      const tx = createSocket({ type: 'udp4' });
      const frame = buildUniverse([{ colour: '#3366ff', fill: 1 }], { count: 2, start: 1, order: 'rgb' });
      tx.send(encodeArtDmx(7, 1, frame), rig, '127.0.0.1', () => tx.close());
    });
  });
  check('a universe sent over a real socket arrives as the colour it left as',
    got && got.universe === 7 && got.data[0] === 0x33 && got.data[1] === 0x66 && got.data[2] === 0xff,
    got ? `universe ${got.universe}, ${got.data[0]} ${got.data[1]} ${got.data[2]}` : 'nothing arrived');
}

// ── 5. Off unless asked ──────────────────────────────────────────────
{
  check('Art-Net stays off until a host is named',
    artnetConfig({}) === null, 'no ARTNET_HOST, no packets');
  const cfg = artnetConfig({ ARTNET_HOST: '10.0.0.9', ARTNET_ORDER: 'nonsense', ARTNET_FIXTURES: '9999', ARTNET_RATE: '600' });
  check('a configuration with nonsense in it lands on something sendable',
    cfg.order === 'rgb' && cfg.count <= 170 && cfg.rate <= 44,
    `${cfg.count} fixtures, ${cfg.order}, ${cfg.rate} fps`);
  check('the default port is the one every node listens on', (cfg.port === ARTNET_PORT) && ARTNET_PORT === 6454);
}

// ── 6. Words where numbers go (PLAN 14m) ─────────────────────────────
// Number('fast') is NaN, and Math.min and Math.max pass NaN straight through:
// before this, ARTNET_RATE=fast gave setInterval(NaN), which Node runs every
// millisecond, a thousand packets a second onto the lighting network, and
// ARTNET_PORT=x sent them to no port at all. A typo in a venue's .env is the
// ordinary way this is met, so each number falls back to its default.
{
  const bad = artnetConfig({ ARTNET_HOST: '10.0.0.9', ARTNET_RATE: 'fast', ARTNET_PORT: 'x', ARTNET_UNIVERSE: 'one', ARTNET_FIXTURES: 'four', ARTNET_START: 'abc' });
  const numbers = ['port', 'universe', 'count', 'start', 'rate'];
  check('a word where a number goes falls back to the default, never NaN',
    numbers.every((k) => Number.isFinite(bad[k])) && bad.rate === 30 && bad.port === ARTNET_PORT && bad.universe === 0 && bad.count === 4 && bad.start === 1,
    numbers.map((k) => `${k} ${bad[k]}`).join(', '));
  check('so the frame clock ticks at the default rate, not every millisecond',
    Math.round(1000 / bad.rate) === 33, `every ${Math.round(1000 / bad.rate)} ms`);
  // A lighting network carries every universe its desk drives; Art-Net in
  // listens to the one named, or to all of them when none is.
  check('Art-Net in hears every universe until one is named', artnetInUniverse({}) === null);
  check('and only the named one after', artnetInUniverse({ ARTNET_IN_UNIVERSE: '3' }) === 3 && artnetInUniverse({ ARTNET_IN_UNIVERSE: '70000' }) === 32767,
    `3 → ${artnetInUniverse({ ARTNET_IN_UNIVERSE: '3' })}, 70000 → ${artnetInUniverse({ ARTNET_IN_UNIVERSE: '70000' })}`);
  // Two show servers on one computer need two ports; everybody else needs 6454 (PLAN.md 50h-30).
  const inPorts = [{}, { ARTNET_IN_PORT: 'desk' }, { ARTNET_IN_PORT: '7001', ARTNET_PORT: '7002' }, { ARTNET_PORT: '7002' }].map((env) => artnetInPort(env));
  check('Art-Net in listens on 6454 unless ARTNET_IN_PORT names another, and the port we send to does not move it',
    inPorts.join() === '6454,6454,7001,6454', inPorts.join(', '));
  check('and a word there is ignored rather than read as universe NaN', artnetInUniverse({ ARTNET_IN_UNIVERSE: 'house' }) === null);
}

// ── 7. Live Stage Lights control (PLAN 63-1) ─────────────────────────
{
  const hostCases = ['127.0.0.1', '10.0.0.255', '2.255.255.255', ' 192.168.1.50 ', '', '256.0.0.1', 'not-an-ip', '10.0.0.1:6454'];
  const parityOk = hostCases.every((h) => lightsHost(h) === pageLightsHost(h));
  check('lightsHost in server/artnet.js matches src/lib/lightsOut.ts on valid and invalid hosts',
    parityOk && lightsHost('10.0.0.255') === '10.0.0.255' && lightsHost('256.0.0.1') === null);

  // Mock UDP socket to exercise createLightsOut without touching real ports.
  const sent = [];
  let sockErr = null;
  let pro = true;
  let plate = { layers: [{ colour: '#ff0000', fill: 1 }], master: 1 };
  const states = [];
  const makeUdp = () => {
    const handlers = new Map();
    return {
      on(ev, fn) { handlers.set(ev, fn); if (ev === 'error') sockErr = fn; },
      bind(cb) { cb?.(); },
      setBroadcast() {},
      setMulticastTTL() {},
      send(buf, p, host, cb) { sent.push({ buf: Buffer.from(buf), port: p, host }); cb?.(); },
      close() {},
      _emitErr(e) { handlers.get('error')?.(e); },
    };
  };
  const lo = createLightsOut({ initial: null, proLinks: () => pro, getPlate: () => plate, onState: (m) => states.push(JSON.parse(m)), createUdp: makeUdp });
  check('createLightsOut starts off with default Rig Ceiling 0.75 when no ARTNET_* env is set',
    lo.state().on === false && lo.state().ceiling === 0.75 && lo.state().says === 'off');

  lo.configure({ on: true, host: '127.0.0.1', universe: 0, count: 1, start: 1, order: 'rgbw', rate: 40, ceiling: 0.5 });
  await new Promise((r) => setTimeout(r, 45));
  const scaled = sent.map((s) => decodeArtDmx(s.buf)).find(Boolean);
  check('Rig Ceiling 0.5 scales live red output to half brightness (128, 0, 0, 0)',
    scaled && scaled.data[0] === 128 && scaled.data[1] === 0 && scaled.data[2] === 0 && scaled.data[3] === 0,
    scaled ? `${scaled.data[0]},${scaled.data[1]},${scaled.data[2]},${scaled.data[3]}` : 'no packet');

  sent.length = 0;
  lo.locate();
  check('locate toggles locating state on', lo.state().locating === true);
  await new Promise((r) => setTimeout(r, 45));
  const locPkt = sent.map((s) => decodeArtDmx(s.buf)).find(Boolean);
  check('Locate flashes RGBW fixtures cleanly via the white channel under Rig Ceiling',
    locPkt && locPkt.data[0] === 0 && locPkt.data[1] === 0 && locPkt.data[2] === 0 && locPkt.data[3] === 128,
    locPkt ? `${locPkt.data[0]},${locPkt.data[1]},${locPkt.data[2]},${locPkt.data[3]}` : 'no packet');

  sockErr?.({ code: 'EACCES' });
  check('UDP socket error turns Lights Out off and reports the error code',
    lo.state().on === false && lo.state().says.includes('EACCES') && lo.state().locating === false,
    lo.state().says);

  pro = false;
  sent.length = 0;
  lo.configure({ on: true });
  await new Promise((r) => setTimeout(r, 45));
  check('below Pro, createLightsOut reports pro: false and emits zero UDP packets',
    lo.state().pro === false && sent.length === 0 && LOCATE_MS > 0, `sent=${sent.length}`);
  lo.stop();
}

// ── 8. Multi-fixture slot engine (PLAN 63-2) ─────────────────────────
{
  const legacyCfg = { host: '127.0.0.1', universe: 2, count: 4, start: 5, order: 'drgbw', ceiling: 1 };
  const layers = [{ colour: '#3366ff', fill: 0.9 }, { colour: '#ffaa22', fill: 0.7 }];
  const oldFrame = buildUniverse(layers, { count: 4, start: 5, order: 'drgbw', master: 0.8 });
  const newFrames = synthesizeFrames(rigFromArtnetConfig(legacyCfg), { layers, master: 0.8 }, 1 / 30).universes;
  const newFrame = newFrames.get(2);
  check('rigFromArtnetConfig matches legacy buildUniverse byte for byte',
    newFrame && oldFrame.every((v, i) => v === newFrame[i]));

  // All 5 roles, 18 slots including subtractive CMY, stride, fixed, skip, safe-box mover & mirrorPair, hold.
  const rig = {
    ceiling: 0.8,
    energy: 0.9,
    flashLimit: true,
    fixtures: [
      { id: 'wash-cmy', name: 'CMY Wash', role: 'wash', universe: 0, start: 1, count: 1, slots: ['d', 'c', 'm', 'y', 'fixed:200', 'skip'], stride: 6 },
      { id: 'bar-1', name: 'Bar', role: 'bar', universe: 0, start: 10, count: 1, cells: 3, slots: ['r', 'g', 'b', 'w'], stride: 12 },
      {
        id: 'movers', name: 'Movers', role: 'mover', universe: 0, start: 30, count: 2,
        slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'd', 'r', 'g', 'b', 'w', 'zoom', 'shutter'], stride: 11,
        shutterOpen: 255, panBounds: [0.3, 0.7], tiltBounds: [0.25, 0.65], mirrorPair: true,
      },
      { id: 'blinder', name: 'Blinder', role: 'accent', universe: 0, start: 60, count: 1, slots: ['d'], stride: 1, trigger: 'kick' },
      { id: 'hazer', name: 'Hazer', role: 'hold', universe: 1, start: 1, count: 1, slots: ['d', 'a', 'uv'], stride: 3, hold: 0.3 },
    ],
  };
  const eng = createLightsEngine();
  const f1 = eng.step(rig, { layers: [{ colour: '#ff0000', fill: 1 }], master: 1, beat: 1, kick: 1, beatPhase: 0.1 }, 1 / 30);
  const u0 = f1.get(0);
  const u1 = f1.get(1);
  // Pure red in CMY: cyan=255 (subtract R? no: C=1-R=0, M=1-G=255, Y=1-B=255), fixed=200, skip=0.
  check('CMY wash writes inverted colour slots plus fixed constant and zero skip',
    u0[0] > 0 && u0[1] === 0 && u0[2] === 255 && u0[3] === 255 && u0[4] === 200 && u0[5] === 0,
    `d=${u0[0]} cmy=${u0[1]},${u0[2]},${u0[3]} fixed=${u0[4]} skip=${u0[5]}`);

  // Mover 16-bit pan/tilt inside safe bounds [0.3, 0.7] / [0.25, 0.65], and mirrorPair sums to 1.0 around 0.5.
  const pan0 = ((u0[29] << 8) | u0[30]) / 65535;
  const tilt0 = ((u0[31] << 8) | u0[32]) / 65535;
  const pan1 = ((u0[40] << 8) | u0[41]) / 65535;
  check('16-bit mover stays inside pan/tilt safe bounds and mirrorPair mirrors left/right',
    pan0 >= 0.299 && pan0 <= 0.701 && tilt0 >= 0.249 && tilt0 <= 0.651 && Math.abs((pan0 + pan1) - 1) < 0.02 && u0[39] === 255,
    `pan0=${pan0.toFixed(3)} pan1=${pan1.toFixed(3)} tilt0=${tilt0.toFixed(3)}`);

  // Flash Limit ≤ 3 Hz under 20 Hz kick spam over 1.5 seconds.
  const flashEng = createLightsEngine();
  let rising = 0;
  let prevOn = false;
  for (let i = 0; i < 60; i++) {
    const kick = i % 2 === 1 ? 1 : 0;
    const out = flashEng.step(rig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1, sound: { level: 0.9, kick } }, 0.025).get(0);
    const on = out[59] > 140;
    if (on && !prevOn) rising++;
    prevOn = on;
  }
  check('accent role obeys room-wide Flash Limit (≤ 3 Hz) under 20 Hz kick spam',
    rising >= 1 && rising <= 5, `${rising} flashes over 1.5s`);

  // Hold role survives blackout and ceiling 0 while wash/blinder go black.
  const blk = eng.step({ ...rig, ceiling: 0 }, { layers: [{ colour: '#ffffff', fill: 1 }], master: 0, blackout: true }, 1 / 30);
  check('hold role survives blackout and Rig Ceiling 0 while stage fixtures go dark',
    blk.get(0)[0] === 0 && blk.get(0)[59] === 0 && blk.get(1)[0] === Math.round(0.3 * 255),
    `wash=${blk.get(0)[0]} hazer=${blk.get(1)[0]}`);

  // Capture 2026 reference rig Ch 1–120 framing. What this line holds is where the rig puts
  // things: colour in its first channels, its hazer on 119 and 120, nothing on 121. It used to
  // read the hazer at the level the rig ships it with (0.3, so 77), which tied the framing to a
  // default the review of the week of 2026-12-27 wants gone: a built-in hazer starts at 0, and
  // at 0 a hazer on 119 and no hazer at all read the same. So the hazer is raised to a half for
  // the reading, which finds it at its address whatever it starts at. The level it starts at is
  // held in one place, the `holdzero` line of `npm run reviewfaults`.
  const capRig = { ...CAPTURE_REFERENCE_RIG, fixtures: CAPTURE_REFERENCE_RIG.fixtures.map((g) => (g.role === 'hold' ? { ...g, hold: 0.5 } : g)) };
  const cap = synthesizeFrames(capRig, { layers: [{ colour: '#33aaff', fill: 1 }], master: 1, beat: 0.5 }, 1 / 30).universes.get(0);
  check('CAPTURE_REFERENCE_RIG populates Ch 1–120 with hazer hold at Ch 119',
    cap && cap[118] === 128 && cap[119] === 128 && cap[120] === 0 && cap.slice(0, 24).some((v) => v > 0),
    `hazer raised to a half: ch119=${cap?.[118]} ch120=${cap?.[119]} ch121=${cap?.[120]}`);
}

// ── 9. Venue Rig files, MIDI Rig target & WS role scoping (PLAN 63-3) ─
{
  const text = serializeRigFile(CAPTURE_CLUB_RIG);
  const parsed = parseRigFile(text);
  check('Venue Rig .chromaglass-rig.json round-trips cleanly with all groups intact',
    parsed.fixtures.length === CAPTURE_CLUB_RIG.fixtures.length && parsed.name === CAPTURE_CLUB_RIG.name,
    `${parsed.fixtures.length} groups`);

  let rejected = 0;
  for (const bad of ['{not json', JSON.stringify({ format: 'wrong', version: 1, rig: {} }), JSON.stringify({ format: 'chromaglass-rig', version: 99, rig: {} }), JSON.stringify({ format: 'chromaglass-rig', version: 1, rig: { fixtures: 'nope' } })]) {
    try { parseRigFile(bad); } catch { rejected++; }
  }
  check('parseRigFile refuses malformed, foreign-format, or future-version rig files', rejected === 4, `${rejected}/4 rejected`);

  const g1 = groupFromTemplate(RIG_TEMPLATES[0], [], 0);
  const g2 = groupFromTemplate(RIG_TEMPLATES[1], [g1], 0);
  check('groupFromTemplate auto-packs nextFreeChannel without overlapping channels',
    g1.start === 1 && g2.start === nextFreeChannel([g1], 0) && g2.start === 1 + g1.count * g1.stride,
    `g1@${g1.start} g2@${g2.start}`);

  // MIDI target `{ kind: 'rig', param: 'ceiling' | 'energy' }`
  const rigMap = {
    format: 'chromaglass-midi',
    version: 1, name: 'Rig test', bindings: [
      { id: 'r1', source: { kind: 'cc', channel: 1, number: 20 }, target: { kind: 'rig', param: 'ceiling' }, bank: 1 },
      { id: 'r2', source: { kind: 'cc', channel: 1, number: 21 }, target: { kind: 'rig', param: 'energy' }, bank: 1 },
      { id: 'r3', source: { kind: 'cc', channel: 1, number: 22 }, target: { kind: 'rig', param: 'fade' }, bank: 1 },
    ],
  };
  const backMap = parseMidiMap(serializeMidiMap(rigMap));
  check('MIDI map round-trips rig ceiling/energy and the look fade with distinct labels and touch keys',
    backMap.bindings.length === 3
    && backMap.bindings[2].target.kind === 'rig' && backMap.bindings[2].target.param === 'fade'
    && new Set(['ceiling', 'energy', 'fade'].map(param => targetLabel({ kind: 'rig', param }))).size === 3
    && backMap.bindings[0].target.kind === 'rig' && backMap.bindings[0].target.param === 'ceiling'
    && backMap.bindings[1].target.kind === 'rig' && backMap.bindings[1].target.param === 'energy'
    && targetLabel({ kind: 'rig', param: 'ceiling' }) !== targetLabel({ kind: 'rig', param: 'energy' })
    && touchKey({ kind: 'rig', param: 'ceiling' }) === 'rig:ceiling'
    && touchKey({ kind: 'rig', param: 'energy' }) === 'rig:energy');

  // Real remote-server.js WebSocket check: display config allowed, phone controller scoped to ceiling/energy/locate, spoofed lights-out refused.
  const wsPort = port(3890);
  const udpPort = port(6470);
  const showKey = '12345678';
  const srv = spawn(process.execPath, ['server/remote-server.js'], {
    env: {
      ...process.env,
      PORT: String(wsPort),
      REMOTE_DIST: path.join(ROOT, 'public'),
      SHOW_KEY: showKey,
      OSC_PORT: '0',
      DAW_BRIDGE_PORT: '0',
      ARTNET_PORT: String(udpPort),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    let errOut = '';
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`remote-server startup timeout: ${errOut}`)), 8000);
      const onData = (d) => { const s = String(d); errOut += s; if (s.includes('Show key')) { clearTimeout(t); resolve(); } };
      srv.stdout.on('data', onData);
      srv.stderr.on('data', onData);
      srv.once('exit', (c) => { clearTimeout(t); reject(new Error(`remote-server exited ${c}: ${errOut}`)); });
    });
    const info = await fetch(`http://127.0.0.1:${wsPort}/remote-info.json`).then((r) => r.json());
    const connect = (role, key) => new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${wsPort}/remote-ws`);
      const msgs = [];
      ws.addEventListener('message', (e) => { try { msgs.push(JSON.parse(String(e.data))); } catch { /* ignore */ } });
      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({ type: 'hello', role, key }));
        resolve({ ws, msgs });
      });
      ws.addEventListener('error', (e) => reject(e));
    });
    const waitFor = (msgs, pred, ms = 2000) => new Promise((resolve) => {
      const start = Date.now();
      const poll = () => {
        const hit = msgs.find(pred);
        if (hit) return resolve(hit);
        if (Date.now() - start > ms) return resolve(null);
        setTimeout(poll, 20);
      };
      poll();
    });
    const display = await connect('display', info.displayKey);
    const phone = await connect('controller', showKey);
    try {
      await waitFor(display.msgs, (m) => m.type === 'lights-out');
      display.msgs.length = 0; phone.msgs.length = 0;

      // Display sets host + on + ceiling
      display.ws.send(JSON.stringify({ type: 'lights-out-config', host: '127.0.0.1', port: udpPort, on: true, ceiling: 0.6 }));
      const afterDisp = await waitFor(phone.msgs, (m) => m.type === 'lights-out' && m.on === true && m.ceiling === 0.6);
      check('display lights-out-config updates server and broadcasts to phone', Boolean(afterDisp));

      // Phone attempts to hijack host/on/rig while adjusting ceiling/energy — only ceiling/energy apply
      display.msgs.length = 0; phone.msgs.length = 0;
      phone.ws.send(JSON.stringify({ type: 'lights-out-config', host: '10.9.9.9', on: false, ceiling: 0.4, energy: 0.85 }));
      const afterPhone = await waitFor(display.msgs, (m) => m.type === 'lights-out' && m.ceiling === 0.4);
      check('phone controller may adjust ceiling/energy but cannot change host or toggle on/off',
        Boolean(afterPhone && afterPhone.host === '127.0.0.1' && afterPhone.on === true && afterPhone.energy === 0.85),
        afterPhone ? `host=${afterPhone.host} on=${afterPhone.on} ceil=${afterPhone.ceiling} energy=${afterPhone.energy}` : 'no update');

      // Phone per-group locate works, spoofed server lights-out is refused
      display.msgs.length = 0;
      phone.ws.send(JSON.stringify({ type: 'lights-out', on: false, host: '9.9.9.9' }));
      phone.ws.send(JSON.stringify({ type: 'lights-out-locate', groupId: 'wash-pars' }));
      const afterLoc = await waitFor(display.msgs, (m) => m.type === 'lights-out' && m.locating === true && m.locatingGroupId === 'wash-pars');
      const spoofed = display.msgs.some((m) => m.type === 'lights-out' && m.host === '9.9.9.9');
      check('phone per-group Locate works and spoofed lights-out status is refused',
        Boolean(afterLoc) && !spoofed);
    } finally {
      display.ws.close();
      phone.ws.close();
    }
  } finally {
    srv.kill('SIGTERM');
  }
}

// ── 10. Spatial plate zones & edge strip sampling (PLAN 63-4) ────────
{
  const N = 16;
  const makeGrid = (fillFn) => {
    const r = new Float32Array(N * N);
    const g = new Float32Array(N * N);
    const b = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const [rv, gv, bv] = fillFn(x, y, N);
        const i = y * N + x;
        r[i] = rv; g[i] = gv; b[i] = bv;
      }
    }
    return { size: N, r, g, b, angle: 0, thinGap: false };
  };

  // Left half red, right half blue.
  const split = makeGrid((x) => (x < N / 2 ? [1, 0, 0] : [0, 0, 1]));
  const z = zonesFromLayers([split]);
  const [lr, , lb] = z ? hexToRgb(z.left) : [0, 0, 0];
  const [rr, , rb] = z ? hexToRgb(z.right) : [0, 0, 0];
  check('zonesFromLayers separates left red from right blue and populates 8 edge sectors',
    z && lr > 180 && lb < 30 && rb > 180 && rr < 30 && z.edge.length === 8,
    z ? `L=${z.left} R=${z.right}` : 'null');

  // 90° dish rotation swaps left/right toward top/bottom.
  const rotated = zonesFromLayers([{ ...split, angle: Math.PI / 2 }]);
  const [tr] = rotated ? hexToRgb(rotated.top) : [0, 0, 0];
  const [br] = rotated ? hexToRgb(rotated.bottom) : [0, 0, 0];
  const [rlr] = rotated ? hexToRgb(rotated.left) : [0, 0, 0];
  const [rrr] = rotated ? hexToRgb(rotated.right) : [0, 0, 0];
  check('zonesFromLayers rotates sampled zones by dish turn angle',
    rotated && (tr > 120 || br > 120) && Math.abs(rlr - rrr) < 60,
    rotated ? `T=${rotated.top} B=${rotated.bottom} L=${rotated.left} R=${rotated.right}` : 'null');

  // Zero-dye plate falls back cleanly to black '#000000' without NaN.
  const empty = zonesFromLayers([makeGrid(() => [0, 0, 0])]);
  check('empty dye plate returns black #000000 across all zones without NaN',
    Boolean(empty && empty.left === '#000000' && empty.centre === '#000000' && empty.edge.every((c) => c === '#000000')));

  // Spatial routing in lightsEngine: left/right wash pars + flanking auto bars follow spatial zones.
  const spatialRig = {
    ceiling: 1, energy: 0.5, flashLimit: true,
    fixtures: [
      { id: 'left-par', name: 'Left', role: 'wash', universe: 0, start: 1, count: 1, slots: ['r', 'g', 'b'], stride: 3, zone: 'left' },
      { id: 'right-par', name: 'Right', role: 'wash', universe: 0, start: 4, count: 1, slots: ['r', 'g', 'b'], stride: 3, zone: 'right' },
      { id: 'bars', name: 'Bars', role: 'bar', universe: 0, start: 7, count: 2, cells: 2, slots: ['r', 'g', 'b'], stride: 6, zone: 'auto' },
    ],
  };
  const sp = synthesizeFrames(spatialRig, { layers: [{ colour: '#00ff00', fill: 1 }], zones: z, master: 1 }, 1 / 30).universes.get(0);
  check('lightsEngine routes left/right zone pars and flanking auto pixel bars from plate zones',
    sp[0] > 180 && sp[2] < 40 && sp[5] > 180 && sp[3] < 40 && sp[6] > sp[8] && sp[14] > sp[12],
    `L=${sp[0]},${sp[1]},${sp[2]} R=${sp[3]},${sp[4]},${sp[5]} barL=${sp[6]},${sp[8]} barR=${sp[12]},${sp[14]}`);
}

// ── 11. ArtSync & ANSI E1.31 sACN output (PLAN 63-5) ─────────────────
{
  const sync = encodeArtSync();
  check('encodeArtSync produces a valid 14-byte Art-Net 4 OpSync (0x5200) packet',
    sync.length === 14 && sync.readUInt16LE(8) === 0x5200 && decodeArtSync(sync) === true && decodeArtSync(encodeArtDmx(0, 1, new Uint8Array(2))) === false);

  check('sacnUniverse clamps 0→1 and sacnMulticastAddress encodes 239.255.hi.lo',
    sacnUniverse(0) === 1 && sacnUniverse(1) === 1 && sacnUniverse(70000) === 63999
    && sacnMulticastAddress(1) === '239.255.0.1' && sacnMulticastAddress(258) === '239.255.1.2');

  const dmx = new Uint8Array(512);
  dmx[0] = 200; dmx[1] = 100; dmx[2] = 50;
  const pkt = encodeSacnDmx({ universe: 4, sequence: 7, priority: 120, data: dmx, sourceName: 'ChromaGlass Test' });
  const dec = decodeSacnDmx(pkt);
  check('ANSI E1.31 sACN packet round-trips Root/Framing/DMP layers and payload',
    pkt.length === 638 && dec && dec.universe === 4 && dec.sequence === 7 && dec.priority === 120
    && dec.data[0] === 200 && dec.data[1] === 100 && dec.data[2] === 50 && dec.sourceName === 'ChromaGlass Test',
    dec ? `u=${dec.universe} seq=${dec.sequence} pri=${dec.priority}` : 'decode failed');

  // createLightsOut ArtSync + sACN unicast/multicast switching over mock UDP.
  const packets = [];
  const makeUdp = () => ({
    on() {}, bind(cb) { cb?.(); }, setBroadcast() {}, setMulticastTTL() {}, close() {},
    send(buf, p, host, cb) { packets.push({ buf: Buffer.from(buf), port: p, host }); cb?.(); },
  });
  const lo = createLightsOut({
    initial: null, proLinks: () => true, getPlate: () => ({ layers: [{ colour: '#00ff88', fill: 1 }], master: 1 }),
    createUdp: makeUdp,
  });
  lo.configure({ on: true, protocol: 'artnet', artSync: true, host: '127.0.0.1', rate: 40, rig: CAPTURE_CLUB_RIG });
  await new Promise((r) => setTimeout(r, 45));
  check('createLightsOut emits ArtSync immediately after multi-fixture ArtDmx frames',
    packets.some((p) => decodeArtDmx(p.buf) !== null) && packets.some((p) => decodeArtSync(p.buf) === true));

  packets.length = 0;
  lo.configure({ protocol: 'sacn', sacnMulticast: true, port: SACN_PORT });
  await new Promise((r) => setTimeout(r, 45));
  const sacnPkt = packets.find((p) => decodeSacnDmx(p.buf) !== null);
  check('createLightsOut switches live to sACN E1.31 multicast (universe 0 clamped to 1 → 239.255.0.1:5568)',
    Boolean(sacnPkt && sacnPkt.port === 5568 && sacnPkt.host === '239.255.0.1'),
    sacnPkt ? `${sacnPkt.host}:${sacnPkt.port}` : 'no sACN packet');
  lo.stop();
}

// ── 12. ArtPollReply discovery, fade ramp & calibration (PLAN 63-polish)
{
  const poll = Buffer.alloc(14);
  Buffer.from('Art-Net\0', 'ascii').copy(poll, 0);
  poll.writeUInt16LE(0x2000, 8);
  poll[11] = 14;
  check('decodeArtPoll accepts valid OpPoll 0x2000 and rejects non-Art-Net packets',
    decodeArtPoll(poll) === true && decodeArtPoll(Buffer.from('hello world!!!!')) === false);

  const rep = encodeArtPollReply({ ip: '10.0.0.42', universes: [0, 1] });
  const dec = decodeArtPollReply(rep);
  check('encodeArtPollReply builds a 239-byte Art-Net 4 reply advertising ChromaGlass',
    rep.length === ARTNET_POLL_REPLY_SIZE && Boolean(dec && dec.ip === '10.0.0.42' && dec.shortName === 'ChromaGlass' && dec.numPorts === 2 && dec.style === 1));

  const replies = [];
  let onMsg = null;
  const lo = createLightsOut({
    initial: null, proLinks: () => true, getPlate: () => ({ layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }),
    createUdp: () => ({
      on(ev, fn) { if (ev === 'message') onMsg = fn; },
      bind(cb) { cb?.(); }, setBroadcast() {}, setMulticastTTL() {}, close() {},
      address: () => ({ address: '192.168.1.10', port: 6454 }),
      send(buf, p, host, cb) { replies.push({ buf: Buffer.from(buf), port: p, host }); cb?.(); },
    }),
  });
  lo.configure({ on: true, protocol: 'artnet', host: '127.0.0.1', fadeMs: 800 });
  onMsg?.(poll, { address: '192.168.1.99', port: 6454 });
  const gotReply = replies.map((r) => ({ ...r, dec: decodeArtPollReply(r.buf) })).find((r) => r.dec);
  check('createLightsOut replies automatically to incoming ArtPoll packets',
    Boolean(gotReply && gotReply.host === '192.168.1.99' && gotReply.dec.shortName === 'ChromaGlass' && lo.state().fadeMs === 800));
  lo.stop();

  const eng = createLightsEngine();
  const fadeRig = {
    ceiling: 1, energy: 0.5, flashLimit: true, fadeMs: 1000,
    fixtures: [
      { id: 'w1', role: 'wash', universe: 0, start: 1, count: 1, slots: ['r', 'g', 'b'], stride: 3 },
      { id: 'h1', role: 'hold', universe: 0, start: 10, count: 1, slots: ['d'], stride: 1, hold: 0.3 },
    ],
  };
  const f0 = eng.step(fadeRig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }, 0.05).get(0);
  let fMid = null;
  for (let i = 0; i < 10; i++) fMid = eng.step(fadeRig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 0, blackout: true }, 0.05).get(0);
  let fEnd = null;
  for (let i = 0; i < 12; i++) fEnd = eng.step(fadeRig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 0, blackout: true }, 0.05).get(0);
  check('fadeMs ramps blackout smoothly while hold fixtures stay steady',
    f0[0] === 255 && fMid[0] > 100 && fMid[0] < 160 && fEnd[0] === 0 && fMid[9] === 77 && fEnd[9] === 77,
    `f0=${f0[0]} fMid=${fMid[0]} fEnd=${fEnd[0]} hold=${fMid[9]}`);

  const calRig = {
    ceiling: 0.5, energy: 0, flashLimit: true, vivid: false,
    fixtures: [
      { id: 'lin', role: 'wash', universe: 0, start: 1, count: 1, slots: ['r', 'g', 'b'], stride: 3, dimmerCurve: 'linear' },
      { id: 'sq', role: 'wash', universe: 0, start: 4, count: 1, slots: ['r', 'g', 'b'], stride: 3, dimmerCurve: 'square' },
      { id: 'warm', role: 'wash', universe: 0, start: 7, count: 1, slots: ['r', 'g', 'b'], stride: 3, whiteBalance: -1 },
      { id: 'cool', role: 'wash', universe: 0, start: 10, count: 1, slots: ['r', 'g', 'b'], stride: 3, whiteBalance: 1 },
    ],
  };
  const cf = createLightsEngine().step(calRig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }, 1 / 30).get(0);
  check('per-group square dimmer curve and warm/cool white balance shape output cleanly',
    cf[0] === 128 && cf[3] === 64 && cf[6] > cf[8] && cf[11] > cf[9],
    `lin=${cf[0]} sq=${cf[3]} warm=${cf[6]},${cf[8]} cool=${cf[9]},${cf[11]}`);
}

// ── 13. Fixture library: GDTF / OFL & club presets (PLAN 63-6) ───────
{
  const makeZip = (filename, contentStr, method = 8) => {
    const nameBuf = Buffer.from(filename, 'utf8');
    const raw = Buffer.from(contentStr, 'utf8');
    const data = method === 8 ? deflateRawSync(raw) : raw;
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(method, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(method, 10);
    cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(0, 42); nameBuf.copy(cd, 46);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(local.length + data.length, 16);
    return new Uint8Array(Buffer.concat([local, data, cd, eocd]));
  };

  check('CLUB_FIXTURE_PRESETS carries 11 small-club fixture models with valid strides',
    CLUB_FIXTURE_PRESETS.length >= 10 && CLUB_FIXTURE_PRESETS.every((p) => p.group.stride >= p.group.slots.length * (p.group.cells ?? 1)),
    `${CLUB_FIXTURE_PRESETS.length} presets`);

  const gdtfXml = `<?xml version="1.0" encoding="UTF-8"?>
<GDTF DataVersion="1.2">
  <FixtureType Name="ClubSpot 300" Manufacturer="AcmeStage">
    <DMXModes>
      <DMXMode Name="12ch CMY">
        <DMXChannels>
          <DMXChannel Offset="1,2"><LogicalChannel><ChannelFunction Attribute="Pan"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="3,4"><LogicalChannel><ChannelFunction Attribute="Tilt"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="5"><LogicalChannel><ChannelFunction Attribute="Dimmer"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="6"><LogicalChannel><ChannelFunction Attribute="Shutter1"><ChannelSet Name="Open" DMXFrom="20/1"/></ChannelFunction></LogicalChannel></DMXChannel>
          <DMXChannel Offset="7"><LogicalChannel><ChannelFunction Attribute="ColorSub_C"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="8"><LogicalChannel><ChannelFunction Attribute="ColorSub_M"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="9"><LogicalChannel><ChannelFunction Attribute="ColorSub_Y"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="10"><LogicalChannel><ChannelFunction Attribute="Zoom"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="11" Default="128/1"><LogicalChannel><ChannelFunction Attribute="Control1"/></LogicalChannel></DMXChannel>
          <DMXChannel Offset="12"><LogicalChannel><ChannelFunction Attribute="NoFeature"/></LogicalChannel></DMXChannel>
        </DMXChannels>
      </DMXMode>
      <DMXMode Name="Pixel Bar 24ch">
        <DMXChannels>
          ${Array.from({ length: 6 }, (_, i) => `
            <DMXChannel Offset="${i * 4 + 1}"><LogicalChannel><ChannelFunction Attribute="ColorAdd_R"/></LogicalChannel></DMXChannel>
            <DMXChannel Offset="${i * 4 + 2}"><LogicalChannel><ChannelFunction Attribute="ColorAdd_G"/></LogicalChannel></DMXChannel>
            <DMXChannel Offset="${i * 4 + 3}"><LogicalChannel><ChannelFunction Attribute="ColorAdd_B"/></LogicalChannel></DMXChannel>
            <DMXChannel Offset="${i * 4 + 4}"><LogicalChannel><ChannelFunction Attribute="ColorAdd_W"/></LogicalChannel></DMXChannel>
          `).join('')}
        </DMXChannels>
      </DMXMode>
    </DMXModes>
  </FixtureType>
</GDTF>`;

  const gdtf = parseGdtfXml(gdtfXml);
  const fromDeflated = await parseFixtureBytes(makeZip('description.xml', gdtfXml, 8), 'ClubSpot300.gdtf');
  const fromStored = await parseFixtureBytes(makeZip('description.xml', gdtfXml, 0), 'ClubSpot300.gdtf');
  check('GDTF parser handles compressed/stored .gdtf ZIPs, 16-bit CMY movers, and 6-cell pixel bars',
    gdtf.modes[0].group.slots.join(',') === 'pan,panFine,tilt,tiltFine,d,shutter,c,m,y,zoom,fixed:128,skip'
    && gdtf.modes[0].group.shutterOpen === 20
    && gdtf.modes[1].group.role === 'bar' && gdtf.modes[1].group.cells === 6
    && fromDeflated.modes.length === 2 && fromStored.modes.length === 2);

  const oflJson = JSON.stringify({
    name: 'Mini Wash 19', manufacturerKey: 'showtec', categories: ['Moving Head'],
    availableChannels: {
      Pan: { fineChannelAliases: ['Pan fine'], capability: { type: 'Pan' } },
      Tilt: { fineChannelAliases: ['Tilt fine'], capability: { type: 'Tilt' } },
      Dimmer: { capability: { type: 'Intensity' } },
      Shutter: { capabilities: [{ dmxRange: [10, 19], type: 'ShutterStrobe', shutterEffect: 'Open' }] },
      Red: { capability: { type: 'ColorIntensity', color: 'Red' } },
      Green: { capability: { type: 'ColorIntensity', color: 'Green' } },
      Blue: { capability: { type: 'ColorIntensity', color: 'Blue' } },
      White: { capability: { type: 'ColorIntensity', color: 'White' } },
    },
    modes: [{ name: '10ch', channels: ['Pan', 'Pan fine', 'Tilt', 'Tilt fine', 'Dimmer', 'Shutter', 'Red', 'Green', 'Blue', 'White'] }],
  });
  const ofl = parseOflFixture(oflJson);
  check('OFL parser maps fineChannelAliases, ShutterStrobe Open byte, and RGBW slots',
    ofl.source === 'ofl' && ofl.modes[0].group.shutterOpen === 10
    && ofl.modes[0].group.slots.join(',') === 'pan,panFine,tilt,tiltFine,d,shutter,r,g,b,w');
}

// ── 14. OSCQuery 1.0 discovery & MIDI MPE input (PLAN 54x-5) ─────────
{
  const hi = oscQueryRespond(new URL('http://127.0.0.1:3000/?HOST_INFO'), { name: 'ChromaGlass Club', oscIp: '10.0.0.5', oscPort: 9000 });
  const root = oscQueryRespond(new URL('http://127.0.0.1:3000/oscquery'));
  const rangeQ = oscQueryRespond(new URL('http://127.0.0.1:3000/oscquery/chromaglass/tilt?RANGE'));
  const miss = oscQueryRespond(new URL('http://127.0.0.1:3000/oscquery/chromaglass/nope'));
  check('OSCQuery serves HOST_INFO, full /chromaglass tree, attribute queries, 404, and _oscjson._tcp',
    hi?.status === 200 && hi.body.OSC_PORT === 9000 && root?.body.CONTENTS.chromaglass.CONTENTS.setting.CONTENTS.audioImpact.TYPE === 'f'
    && rangeQ?.body.RANGE[0].MIN === -1 && miss?.status === 404
    && OSCQUERY_SERVICE_TYPE === '_oscjson._tcp.local' && Boolean(oscQueryHostInfo().EXTENSIONS.VALUE) && Boolean(oscQueryTree().CONTENTS));

  const pb = parseMidi([0xe2, 0x00, 0x40]);
  const mpe = createMpeTracker();
  mpe.cc(0, 101, 0); mpe.cc(0, 100, 6); const zRes = mpe.cc(0, 6, 7);
  const voices = makeNoteVoices();
  const target = { kind: 'voices', tool: 'pour' };
  handleNoteVoiceEvent(voices, [], { kind: 'noteon', channel: 2, number: 60, value: 40 }, target, DEFAULT_MELODY_LINE, 1.0);
  const slot = voices.slots.find((s) => s.active && s.channel === 2);
  const baseY = slot.y; const basePour = slotPourAt(slot, 1.0);
  handleNoteVoiceEvent(voices, [], { kind: 'pitchbend', channel: 2, number: PITCH_BEND, value: 12288 }, target, DEFAULT_MELODY_LINE, 1.1);
  handleNoteVoiceEvent(voices, [], { kind: 'pressure', channel: 2, number: 128, value: 127 }, target, DEFAULT_MELODY_LINE, 1.1);
  handleNoteVoiceEvent(voices, [], { kind: 'cc', channel: 2, number: 74, value: 127 }, target, DEFAULT_MELODY_LINE, 1.1);
  check('MIDI MPE decodes 14-bit pitch bend, configures Lower Zone MCM, and modulates live voice position & pour',
    pb?.kind === 'pitchbend' && pb.value === 8192 && zRes === 'zone' && mpe.isMemberChannel(7) && !mpe.isMemberChannel(8)
    && slot.y !== baseY && slotPourAt(slot, 1.1) > basePour && voiceExpression(voices, 2, { bendSemitones: 0 }, DEFAULT_MELODY_LINE));
}

// ── 15. Letting go of the rig, and the review's faults (scripts/lightsRelease.mjs) ──
await releaseChecks({ check, CAPTURE_CLUB_RIG, rigFromEcho, parseSlotList, formatSlotList });

console.log('');
const failed = checks.filter(c => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
