/**
 * Art-Net, both directions.
 *
 * The interesting one is out. Every lighting box on the market takes Art-Net
 * *in* — a desk drives the visuals. Nothing sends it the other way, and a
 * liquid light show is the one thing that obviously should: the plate already
 * knows what colour it is, layer by layer, so the par cans washing the room
 * can be the same blue the dye just went. The projection and the lighting rig
 * stop being two things somebody has to match by hand.
 *
 * The browser cannot open a UDP socket, so the display sends its colours over
 * the WebSocket it already has to the show server, and the show server — which
 * is on the same network as the rig and already speaks UDP for OSC — does the
 * patching. That also puts the fixture configuration on the machine that is
 * plugged into the lighting network rather than in a look that travels.
 *
 * ArtDmx is a fixed 18-byte header and up to 512 bytes of channel data.
 * Universe is split across two bytes: the low 8 bits (sub-net and universe)
 * and the high 7 (net).
 */

import {
  ENGINE_DEFAULT_ENERGY, createLightsEngine, normalizeRig, rigFromArtnetConfig, rigOverflow,
} from './lightsEngine.js';
import { releaseFrames, sendThenDone } from './lightsRelease.js';
import {
  SACN_PORT, encodeSacnDmx, sacnMulticastAddress, sacnShift, sacnUniverse,
} from './sacn.js';

export const ARTNET_PORT = 6454;
export const ARTNET_POLL_REPLY_SIZE = 239;
export const LIGHTS_PROTOCOLS = ['artnet', 'sacn'];
/** "Art-Net" and its terminator: the first eight bytes of every packet. */
const ID = Buffer.from('Art-Net\0', 'ascii');
const OP_POLL = 0x2000;
const OP_POLL_REPLY = 0x2100;
const OP_DMX = 0x5000;
/** ArtSync opcode (0x5200, Art-Net 4): latches all previously received ArtDmx universes together. */
const OP_SYNC = 0x5200;
/** Protocol 14, the current revision, high byte first — the one field that is not little-endian. */
const PROTOCOL = 14;
/** A universe is 512 channels and a packet must carry an even number of them. */
export const UNIVERSE_SIZE = 512;

/** Pack one ArtDmx packet. `data` is channel 1 upward; short frames are sent short. */
export function encodeArtDmx(universe, sequence, data) {
  const len = Math.min(UNIVERSE_SIZE, data.length) + (data.length % 2);
  const out = Buffer.alloc(18 + len);
  ID.copy(out, 0);
  out.writeUInt16LE(OP_DMX, 8);
  out.writeUInt8(PROTOCOL >> 8, 10);
  out.writeUInt8(PROTOCOL & 0xff, 11);
  // 0 means "do not track order"; otherwise it wraps 1..255 so a receiver can
  // drop a packet that overtook its predecessor on the way.
  out.writeUInt8(sequence & 0xff, 12);
  out.writeUInt8(0, 13);                        // physical input, informational only
  out.writeUInt8(universe & 0xff, 14);          // sub-net and universe
  out.writeUInt8((universe >> 8) & 0x7f, 15);   // net
  out.writeUInt16BE(len, 16);
  for (let i = 0; i < Math.min(len, data.length); i++) out.writeUInt8(data[i] & 0xff, 18 + i);
  return out;
}

/** Read an ArtDmx packet, or null for anything else on the port. */
export function decodeArtDmx(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 18) return null;
  if (!buf.subarray(0, 8).equals(ID)) return null;
  if (buf.readUInt16LE(8) !== OP_DMX) return null;
  const len = buf.readUInt16BE(16);
  if (len < 2 || len > UNIVERSE_SIZE || buf.length < 18 + len) return null;
  return {
    universe: (buf.readUInt8(14) & 0xff) | ((buf.readUInt8(15) & 0x7f) << 8),
    sequence: buf.readUInt8(12),
    data: buf.subarray(18, 18 + len),
  };
}

/** Pack a 14-byte ArtSync packet (OpSync 0x5200, Art-Net 4, PLAN 63-5) to latch multi-fixture frames without tearing. */
export function encodeArtSync() {
  const out = Buffer.alloc(14);
  ID.copy(out, 0);
  out.writeUInt16LE(OP_SYNC, 8);
  out.writeUInt8(PROTOCOL >> 8, 10);
  out.writeUInt8(PROTOCOL & 0xff, 11);
  // Aux1 (byte 12) and Aux2 (byte 13) are 0x00 per Art-Net 4 spec.
  return out;
}

/** Return true if `buf` is a valid 14-byte Art-Net ArtSync packet. */
export function decodeArtSync(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 14) return false;
  if (!buf.subarray(0, 8).equals(ID)) return false;
  return buf.readUInt16LE(8) === OP_SYNC;
}

/** Return true if `buf` is a valid Art-Net ArtPoll discovery request (OpPoll 0x2000). */
export function decodeArtPoll(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 14) return false;
  if (!buf.subarray(0, 8).equals(ID)) return false;
  return buf.readUInt16LE(8) === OP_POLL;
}

/**
 * Pack a 239-byte Art-Net 4 ArtPollReply packet (OpPollReply 0x2100) so
 * Capture 2026, lighting consoles, and Art-Net nodes discover ChromaGlass by name.
 */
export function encodeArtPollReply({
  ip = '127.0.0.1',
  port = ARTNET_PORT,
  shortName = 'ChromaGlass',
  longName = 'ChromaGlass Stage Lights',
  universes = [0],
} = {}) {
  const out = Buffer.alloc(ARTNET_POLL_REPLY_SIZE);
  ID.copy(out, 0);
  out.writeUInt16LE(OP_POLL_REPLY, 8);
  const octets = String(lightsHost(ip) ?? '127.0.0.1').split('.').map((n) => Number(n) & 0xff);
  for (let i = 0; i < 4; i++) out[10 + i] = octets[i];
  out.writeUInt16LE(port & 0xffff, 14);
  out[16] = 0; out[17] = PROTOCOL;
  const list = Array.isArray(universes) && universes.length ? universes.slice(0, 4) : [0];
  const primary = Math.max(0, Math.min(32767, Math.round(Number(list[0]) || 0)));
  out[18] = (primary >> 8) & 0x7f;      // NetSwitch
  out[19] = (primary >> 4) & 0x0f;      // SubSwitch
  out[20] = 0x00; out[21] = 0xff;       // Oem (unknown / generic)
  out[23] = 0xd0;                       // Status1: normal indicator + network programmed
  Buffer.from(String(shortName).slice(0, 17), 'ascii').copy(out, 26);
  Buffer.from(String(longName).slice(0, 63), 'ascii').copy(out, 44);
  Buffer.from('#0001 [0000] ChromaGlass Art-Net OK', 'ascii').copy(out, 108);
  out.writeUInt16BE(list.length, 172);  // NumPorts
  for (let i = 0; i < list.length; i++) {
    out[174 + i] = 0x40;                // PortTypes: originates Art-Net DMX
    out[186 + i] = Math.max(0, Math.min(32767, Math.round(Number(list[i]) || 0))) & 0x0f; // SwIn
  }
  out[200] = 0x01;                      // Style: StController
  // Bytes 201..206 are the MAC address (left zero: we do not report one).
  // Art-Net 4 puts BindIp at 207..210 and BindIndex at 211, before Status2
  // (212) and GoodOutputB (213..216); the old offsets landed BindIp in Status2
  // and GoodOutputB, leaving BindIp zero on the wire. Status2 stays 0 because
  // none of its capability bits are claimed here.
  for (let i = 0; i < 4; i++) out[207 + i] = octets[i]; // BindIp
  out[211] = 1;                         // BindIndex
  return out;
}

/** Decode an Art-Net ArtPollReply packet, or null if invalid. */
export function decodeArtPollReply(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < ARTNET_POLL_REPLY_SIZE) return null;
  if (!buf.subarray(0, 8).equals(ID)) return null;
  if (buf.readUInt16LE(8) !== OP_POLL_REPLY) return null;
  const readStr = (start, len) => {
    const slice = buf.subarray(start, start + len);
    const z = slice.indexOf(0);
    return (z >= 0 ? slice.subarray(0, z) : slice).toString('ascii');
  };
  return {
    ip: `${buf[10]}.${buf[11]}.${buf[12]}.${buf[13]}`,
    port: buf.readUInt16LE(14),
    netSwitch: buf[18],
    subSwitch: buf[19],
    shortName: readStr(26, 18),
    longName: readStr(44, 64),
    numPorts: buf.readUInt16BE(172),
    style: buf[200],
  };
}

/**
 * Where each colour goes on the wire.
 *
 * A fixture here is one contiguous run of channels in a named order, repeated
 * `count` times from `start`. That covers the LED pars and bars a small rig is
 * actually made of; anything with a personality file beyond this belongs in a
 * lighting desk, which can have the plate's colour over Art-Net in from here
 * and do its own patching.
 *
 * `d` is a dimmer that takes the brightest of the three channels, `w` a white
 * that takes the colour's own white content, so an RGBW fixture does not read
 * as a duller RGB one.
 */
export const ORDERS = {
  rgb: ['r', 'g', 'b'],
  grb: ['g', 'r', 'b'],
  brg: ['b', 'r', 'g'],
  rgbw: ['r', 'g', 'b', 'w'],
  drgb: ['d', 'r', 'g', 'b'],
  drgbw: ['d', 'r', 'g', 'b', 'w'],
};

/** Parse `#rrggbb` into 0..255 triples; anything unreadable is black. */
export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * Build one universe from what the plate reported.
 *
 * Fixtures are handed the layers round-robin, so two layers across six pars
 * alternate and the rig reads as the plate does rather than as one average.
 * `master` is the plate's own brightness: it scales everything, so the room
 * dims when the plate thins instead of sitting at full whatever is on the
 * glass.
 */
export function buildUniverse(layers, { count, start, order, master = 1 }) {
  const map = ORDERS[order] ?? ORDERS.rgb;
  const frame = new Uint8Array(UNIVERSE_SIZE);
  const colours = (Array.isArray(layers) && layers.length ? layers : [{ colour: '#000000', fill: 0 }]);
  const gain = Math.max(0, Math.min(1, master));
  for (let f = 0; f < count; f++) {
    const base = start - 1 + f * map.length;
    if (base < 0 || base + map.length > UNIVERSE_SIZE) break;
    const layer = colours[f % colours.length];
    const [r, g, b] = hexToRgb(layer?.colour).map(v => Math.round(v * gain));
    // White is what all three channels share; taking it out of the colour
    // channels keeps a wash the same brightness rather than adding a fourth
    // lamp's worth on top.
    const w = Math.min(r, g, b);
    const has = map.includes('w');
    const value = { r: has ? r - w : r, g: has ? g - w : g, b: has ? b - w : b, w, d: Math.max(r, g, b) };
    for (let c = 0; c < map.length; c++) frame[base + c] = Math.max(0, Math.min(255, value[map[c]] ?? 0));
  }
  return frame;
}

/**
 * Read the configuration off the environment.
 *
 * Off unless ARTNET_HOST is set, because a box that starts broadcasting to a
 * lighting network nobody asked it to talk to is a bad houseguest.
 */
export function artnetConfig(env = process.env) {
  const host = env.ARTNET_HOST ?? '';
  if (!host) return null;
  const order = String(env.ARTNET_ORDER ?? 'rgb').toLowerCase();
  return {
    host,
    port: within(env.ARTNET_PORT, ARTNET_PORT, 1, 65535),
    universe: within(env.ARTNET_UNIVERSE, 0, 0, 32767),
    count: within(env.ARTNET_FIXTURES, 4, 1, 170),
    start: within(env.ARTNET_START, 1, 1, UNIVERSE_SIZE),
    order: order in ORDERS ? order : 'rgb',
    /** Frames a second. The spec's ceiling is 44; fixtures smooth anything above about 20. */
    rate: within(env.ARTNET_RATE, 30, 1, 44),
  };
}

/**
 * A number off the environment, clamped, or `fallback` when it is not one.
 * Number('fast') is NaN and Math.min/max pass NaN through, so a word typed
 * where a number goes used to reach setInterval as NaN, which Node runs every
 * millisecond: a thousand packets a second onto the lighting network. An
 * empty value is unset, not zero.
 */
function within(value, fallback, lo, hi) {
  const n = value === undefined || String(value).trim() === '' ? NaN : Number(value);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback;
}

/**
 * The universe Art-Net in listens to, from ARTNET_IN_UNIVERSE, or null for
 * every universe. A lighting network carries every universe its desk drives,
 * and the dimmer rack's would otherwise be read as settings too.
 */
export function artnetInUniverse(env = process.env) {
  const n = env.ARTNET_IN_UNIVERSE === undefined || String(env.ARTNET_IN_UNIVERSE).trim() === '' ? NaN : Number(env.ARTNET_IN_UNIVERSE);
  return Number.isFinite(n) ? Math.max(0, Math.min(32767, Math.round(n))) : null;
}

/**
 * The port Art-Net in listens on, from ARTNET_IN_PORT: 6454, which every desk
 * and node sends to, unless it names another.
 *
 * It was fixed, and two show servers on one computer then both take 6454 and
 * the system hands each packet to one of them. Two copies of a pull request's
 * checks side by side on one of the owner's Macs lost the desk's packet that
 * way (PLAN.md 50h-30). Named apart from ARTNET_PORT, which is the port we
 * send to: a venue whose node listens elsewhere has not moved its desk.
 */
export function artnetInPort(env = process.env) {
  return within(env.ARTNET_IN_PORT, ARTNET_PORT, 1, 65535);
}

/**
 * Channels that drive settings, for Art-Net in: `ARTNET_IN=1:audioImpact,2:gooeyEffect`.
 *
 * A channel is 0..255 and a setting is its own range, so the map carries the
 * range too when it is not 0..1: `10:globalSpeed:0:0.1`.
 */
export function parseInMap(spec) {
  const map = new Map();
  for (const part of String(spec ?? '').split(',')) {
    const bits = part.trim().split(':');
    if (bits.length < 2) continue;
    const channel = Number(bits[0]);
    const key = bits[1];
    if (!Number.isInteger(channel) || channel < 1 || channel > UNIVERSE_SIZE) continue;
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key)) continue;
    const lo = bits.length >= 4 ? Number(bits[2]) : 0;
    const hi = bits.length >= 4 ? Number(bits[3]) : 1;
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue;
    map.set(channel, { key, lo, hi });
  }
  return map;
}

/** Turn a received universe into a settings patch, or null when nothing mapped moved. */
export function patchFromUniverse(data, map, last) {
  let patch = null;
  for (const [channel, { key, lo, hi }] of map) {
    const raw = data[channel - 1];
    if (raw === undefined || last.get(channel) === raw) continue;
    last.set(channel, raw);
    (patch ??= {})[key] = lo + (raw / 255) * (hi - lo);
  }
  return patch;
}

/** Local Capture / loopback default when Lights Out is switched on from Settings → Stage (PLAN 63-1). */
export const LIGHTS_DEFAULT_HOST = '127.0.0.1';
/** Default Rig Ceiling when switched on from Settings: protects the projection screen from wash-out. */
export const LIGHTS_DEFAULT_CEILING = 0.75;
/** How long a Locate flash holds the patched rig at soft 50% white so load-in patching can see which lights answer. */
export const LOCATE_MS = 2000;

/**
 * Validate an Art-Net destination host: IPv4 unicast/broadcast (e.g. 2.0.0.20,
 * 192.168.1.255) or `localhost` (normalised to 127.0.0.1). Names are refused
 * rather than looked up: a venue with no DNS would stall the UDP loop.
 */
export function lightsHost(text) {
  const m = /^\s*(localhost|\d{1,3}(?:\.\d{1,3}){3})\s*$/.exec(String(text ?? ''));
  if (!m) return null;
  const host = m[1] === 'localhost' ? '127.0.0.1' : m[1];
  return host.split('.').some((o) => Number(o) > 255) ? null : host;
}

const unit = (v, fallback) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
};

/**
 * Live Art-Net out controller for the show server (PLAN 63-1).
 *
 * Replaces the launch-only `ARTNET_HOST` socket so the performer can switch
 * stage lights on, change the node IP / universe / fixture patch, cap the
 * room's brightness (`ceiling`) and flash `locate` live from Settings → Stage
 * or the phone without restarting the show server. Legacy `ARTNET_*` env vars
 * still seed the initial state (with `ceiling: 1` so env-only launches behave
 * identically to before).
 */
export function createLightsOut({ initial = null, proLinks, getPlate, onState, createUdp }) {
  let cfg = {
    on: Boolean(initial),
    protocol: initial?.protocol === 'sacn' ? 'sacn' : 'artnet',
    artSync: initial ? Boolean(initial.artSync) : true,
    sacnMulticast: Boolean(initial?.sacnMulticast),
    host: initial?.host ?? LIGHTS_DEFAULT_HOST,
    port: initial?.port ?? (initial?.protocol === 'sacn' ? SACN_PORT : ARTNET_PORT),
    universe: initial?.universe ?? 0,
    count: initial?.count ?? 4,
    start: initial?.start ?? 1,
    order: initial?.order ?? 'rgbw',
    rate: initial?.rate ?? 30,
    ceiling: initial ? 1 : LIGHTS_DEFAULT_CEILING,
    energy: ENGINE_DEFAULT_ENERGY,
    flashLimit: true,
    fadeMs: 0,
    rig: null,
  };
  let stopped = false;
  let error = null;
  let locating = false;
  let locateGroupId = null;
  let locateTimer = null;
  let socket = null;
  let tick = null;
  /** What the rig was last sent and where, or null when nothing is lit by us: what a release lets go of. */
  let lit = null;
  const seqByUniverse = new Map();
  const engine = createLightsEngine();
  let lastTickMs = 0;

  const says = () => {
    if (error) return `off (${error})`;
    if (!cfg.on) return 'off';
    if (cfg.protocol === 'sacn') {
      // The universes as they go on the wire, which for a rig counted from 0 is one up from
      // what its groups say (`sacnShift`): the number to set on the node is this one.
      const named = rigUniverses();
      const shift = sacnShift(named);
      const wire = named.map((n) => sacnUniverse(n, shift));
      const dest = cfg.sacnMulticast ? sacnMulticastAddress(wire[0]) : cfg.host;
      return `sACN ${dest}:${cfg.port} universe${wire.length > 1 ? 's' : ''} ${wire.join(', ')}`;
    }
    return `${cfg.host}:${cfg.port} universe ${cfg.universe}`;
  };

  const state = () => ({
    type: 'lights-out',
    on: cfg.on,
    protocol: cfg.protocol,
    artSync: cfg.artSync,
    sacnMulticast: cfg.sacnMulticast,
    host: cfg.host,
    port: cfg.port,
    universe: cfg.universe,
    count: cfg.count,
    start: cfg.start,
    order: cfg.order,
    rate: cfg.rate,
    ceiling: cfg.ceiling,
    energy: cfg.energy,
    flashLimit: cfg.flashLimit,
    fadeMs: cfg.fadeMs,
    // Echo overflow beside the rig so the desk and phone patch editors report
    // groups past channel 512 using the engine's own bounds check (PLAN 63-rev-past512).
    rig: cfg.rig ? { ...cfg.rig, overflow: rigOverflow(cfg.rig) } : null,
    locating,
    locatingGroupId: locateGroupId,
    pro: Boolean(proLinks()),
    says: says(),
    stopped,
  });
  const message = () => JSON.stringify(state());
  const emit = () => onState?.(message());

  const clearLocate = () => {
    if (locateTimer) { clearTimeout(locateTimer); locateTimer = null; }
    locating = false;
    locateGroupId = null;
  };

  const activeRig = () => (cfg.rig
    ? normalizeRig({ ...cfg.rig, ceiling: cfg.ceiling, energy: cfg.energy, flashLimit: cfg.flashLimit, fadeMs: cfg.fadeMs })
    : rigFromArtnetConfig(cfg));

  /** The universes the patch names, in order, before any sACN renumbering. */
  const rigUniverses = () => {
    const named = cfg.rig ? [...new Set(cfg.rig.fixtures.map((g) => g.universe))].sort((a, b) => a - b) : [];
    return named.length ? named : [cfg.universe];
  };

  const nextSeq = (u) => {
    const s = ((seqByUniverse.get(u) ?? 0) % 255) + 1;
    seqByUniverse.set(u, s);
    return s;
  };

  /**
   * The packets that let go of what `lit` describes (`lightsRelease.js` says why
   * a dark frame and what is in it), for `only` those universes or all of them.
   * sACN: the dark frame once as data, then three times with Stream_Terminated.
   * Art-Net has no such packet, so the dark frame is the whole goodbye, latched
   * by an ArtSync where the frames before it were.
   */
  const releasePackets = (was, only = null) => {
    const packets = [];
    for (const [universe, frame] of releaseFrames(was.rig, was.frames)) {
      if (only && !only.has(universe)) continue;
      if (was.protocol === 'sacn') {
        const u = sacnUniverse(universe, was.shift);
        const dest = was.sacnMulticast ? sacnMulticastAddress(u) : was.host;
        packets.push([encodeSacnDmx({ universe: u, sequence: nextSeq(u), data: frame }), was.port, dest]);
        for (let i = 0; i < 3; i++) {
          packets.push([encodeSacnDmx({ universe: u, sequence: nextSeq(u), data: frame, terminated: true }), was.port, dest]);
        }
      } else {
        packets.push([encodeArtDmx(universe, nextSeq(universe), frame), was.port, was.host]);
      }
    }
    if (was.protocol !== 'sacn' && was.synced && packets.length) packets.push([encodeArtSync(), was.port, was.host]);
    return packets;
  };

  /**
   * Stop the tick and close the socket. `dark` sends the release first, on the
   * socket being closed, and closes it only when the last packet has gone
   * (`sendThenDone`). Without `dark` (a socket that failed, or one reopened at a
   * new rate) nothing is sent; a reopen keeps `lit`, so the next frame still
   * knows what the rig was left showing.
   */
  const closeSocket = ({ dark = false, forget = true, done = null } = {}) => {
    if (tick) { clearInterval(tick); tick = null; }
    lastTickMs = 0;
    const s = socket;
    socket = null;
    const was = lit;
    if (dark || forget) lit = null;
    const shut = () => { if (s) { try { s.close(); } catch { /* already */ } } done?.(); };
    if (s && dark && was) sendThenDone(s, releasePackets(was), shut); else shut();
  };

  const sendFrame = () => {
    if (!socket) return;
    // Pro gone mid-show (a licence that ran out, a sign-out): the sender stops, and a
    // sender that stops says so, or the room keeps the last colour with nothing driving it.
    if (!proLinks()) {
      if (lit) { const was = lit; lit = null; sendThenDone(socket, releasePackets(was), null); }
      return;
    }
    const now = Date.now();
    const dt = lastTickMs > 0 ? Math.max(0.001, Math.min(0.25, (now - lastTickMs) / 1000)) : 1 / cfg.rate;
    lastTickMs = now;
    const p = getPlate?.() ?? { layers: [], master: 0 };
    const rig = activeRig();
    const frames = engine.step(rig, { ...p, locating, locateGroupId }, dt);
    const shift = cfg.protocol === 'sacn' ? sacnShift(frames.keys()) : 0;
    const synced = cfg.protocol !== 'sacn' && cfg.artSync && frames.size > 0 && Boolean(cfg.rig || frames.size > 1);
    // What was lit a frame ago and is not being sent to any more is let go of here, whatever
    // changed it: a new host, port or protocol (everything that was lit), or a rig edit that
    // took a universe away (that universe). A frame on the same universe needs nothing, the
    // 512 channels of the new one overwrite the old.
    if (lit) {
      const moved = lit.protocol !== cfg.protocol || lit.host !== cfg.host || lit.port !== cfg.port
        || lit.sacnMulticast !== cfg.sacnMulticast || lit.shift !== shift;
      const dropped = moved ? null : new Set([...lit.frames.keys()].filter((u) => !frames.has(u)));
      if (moved || dropped.size > 0) sendThenDone(socket, releasePackets(lit, dropped), null);
    }
    lit = { protocol: cfg.protocol, host: cfg.host, port: cfg.port, sacnMulticast: cfg.sacnMulticast, shift, synced, rig, frames };
    if (cfg.protocol === 'sacn') {
      for (const [universe, frame] of frames) {
        const u = sacnUniverse(universe, shift);
        const packet = encodeSacnDmx({ universe: u, sequence: nextSeq(u), data: frame });
        const dest = cfg.sacnMulticast ? sacnMulticastAddress(u) : cfg.host;
        socket.send(packet, cfg.port, dest, () => { /* a rig that is not there is not an error */ });
      }
      return;
    }
    for (const [universe, frame] of frames) {
      const packet = encodeArtDmx(universe, nextSeq(universe), frame);
      socket.send(packet, cfg.port, cfg.host, () => { /* a rig that is not there is not an error */ });
    }
    // Emit ArtSync after multi-fixture / multi-universe frames so LED pixel bars latch simultaneously without tearing (PLAN 63-5).
    if (synced) {
      socket.send(encodeArtSync(), cfg.port, cfg.host, () => { /* ignore */ });
    }
  };

  const openSocket = () => {
    closeSocket({ forget: false });
    error = null;
    const s = createUdp();
    socket = s;
    s.on('error', (err) => {
      if (socket !== s) return;
      error = err.code ?? err.message ?? 'socket error';
      cfg = { ...cfg, on: false };
      clearLocate();
      closeSocket();
      emit();
    });
    s.on('message', (buf, rinfo) => {
      if (socket !== s || cfg.protocol !== 'artnet' || !proLinks()) return;
      if (!decodeArtPoll(buf)) return;
      const universes = rigUniverses();
      const reply = encodeArtPollReply({
        ip: s.address?.()?.address || '127.0.0.1',
        port: cfg.port,
        universes,
      });
      s.send(reply, rinfo?.port || ARTNET_PORT, rinfo?.address || cfg.host, () => { /* ignore */ });
    });
    // Broadcast needs asking for, and a lighting network is very often reached
    // that way — 2.255.255.255 and 10.255.255.255 are both conventional here.
    s.bind(() => {
      try { s.setBroadcast(true); } catch { /* unicast only, which is fine */ }
      try { s.setMulticastTTL?.(1); } catch { /* unicast / mock socket */ }
    });
    tick = setInterval(sendFrame, Math.round(1000 / cfg.rate));
    tick.unref?.();
  };

  if (cfg.on) openSocket();

  const configure = (patch = {}) => {
    const prevOn = cfg.on;
    const prevRate = cfg.rate;
    const next = { ...cfg };
    if (patch.protocol === 'artnet' || patch.protocol === 'sacn') {
      const changed = patch.protocol !== next.protocol;
      next.protocol = patch.protocol;
      if (changed && patch.port === undefined) {
        if (next.protocol === 'sacn' && next.port === ARTNET_PORT) next.port = SACN_PORT;
        if (next.protocol === 'artnet' && next.port === SACN_PORT) next.port = ARTNET_PORT;
      }
    }
    if (typeof patch.artSync === 'boolean') next.artSync = patch.artSync;
    if (typeof patch.sacnMulticast === 'boolean') next.sacnMulticast = patch.sacnMulticast;
    if (typeof patch.host === 'string') {
      const h = lightsHost(patch.host);
      if (h) next.host = h;
    }
    if (patch.port !== undefined) next.port = within(patch.port, next.port, 1, 65535);
    if (patch.universe !== undefined) next.universe = within(patch.universe, next.universe, 0, 32767);
    if (patch.count !== undefined) next.count = within(patch.count, next.count, 1, 170);
    if (patch.start !== undefined) next.start = within(patch.start, next.start, 1, UNIVERSE_SIZE);
    if (typeof patch.order === 'string') {
      const o = patch.order.toLowerCase();
      if (o in ORDERS) next.order = o;
    }
    if (patch.rate !== undefined) next.rate = within(patch.rate, next.rate, 1, 44);
    if (patch.ceiling !== undefined) next.ceiling = Math.round(unit(patch.ceiling, next.ceiling) * 100) / 100;
    if (patch.energy !== undefined) next.energy = Math.round(unit(patch.energy, next.energy) * 100) / 100;
    if (typeof patch.flashLimit === 'boolean') next.flashLimit = patch.flashLimit;
    if (patch.fadeMs !== undefined) next.fadeMs = within(patch.fadeMs, next.fadeMs, 0, 5000);
    if (patch.rig === null) {
      next.rig = null;
    } else if (patch.rig && typeof patch.rig === 'object' && Array.isArray(patch.rig.fixtures)) {
      next.rig = normalizeRig(patch.rig);
      // The rig's name is the editor's, not the engine's, and it comes back in the echo every
      // client takes as the rig now in force: dropped here, the title was gone from the
      // Stage panel and from the saved rig the moment the server answered.
      const name = typeof patch.rig.name === 'string' ? patch.rig.name.trim().slice(0, 80) : '';
      if (name) next.rig.name = name;
    }
    if (typeof patch.on === 'boolean') {
      next.on = patch.on;
      stopped = !patch.on;
    }
    cfg = next;
    if (!cfg.on) {
      error = null;
      clearLocate();
      closeSocket({ dark: true });
    } else if (!prevOn || !socket || cfg.rate !== prevRate) {
      openSocket();
    }
    emit();
    return state();
  };

  const locate = (want = true, ms = LOCATE_MS, groupId = null) => {
    if (!cfg.on || !proLinks() || want === false) {
      const was = locating;
      clearLocate();
      if (was) emit();
      return locating;
    }
    clearLocate();
    locating = true;
    locateGroupId = typeof groupId === 'string' && groupId.trim() ? groupId.trim() : null;
    sendFrame();
    emit();
    locateTimer = setTimeout(() => {
      locateTimer = null;
      locating = false;
      locateGroupId = null;
      emit();
    }, Math.max(200, Math.min(10000, Number(ms) || LOCATE_MS)));
    locateTimer.unref?.();
    return locating;
  };

  const beat = () => { engine.beat(); };

  /** Let go of the rig and close. `done` is called when the dark frame has left (or at once, with nothing lit). */
  const stop = (done = null) => { clearLocate(); closeSocket({ dark: true, done }); engine.reset(); };

  return {
    configure,
    locate,
    beat,
    state,
    message,
    status: () => says(),
    config: () => ({ ...cfg }),
    activeUniverse: () => (cfg.on ? cfg.universe : null),
    onTierChange: () => emit(),
    stop,
  };
}

