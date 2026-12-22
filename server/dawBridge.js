/**
 * The DAW bridge on the show server (PLAN.md 13.7a, docs/dawbridge.md).
 *
 * Listens on loopback UDP (`127.0.0.1:9024`) for the ChromaGlass Bridge AU/VST3
 * plugin (`plugin/dawbridge/`) and forwards plugin state, slot automation,
 * transport and PCM audio to `display` sockets via `remote-server.js`.
 */

import { createSocket } from 'node:dgram';
import { encodeOsc } from './osc.js';

export const DAW_BRIDGE_PORT = 9024;
export const DAW_PROTOCOL = 1;
export const DAW_SLOTS = 32;
const DAW_QUIET_MS = 3000;
/** The fastest tempo the bridge passes on (Live's own ceiling is 999 BPM). */
const DAW_MAX_BPM = 999;
/** The longest slot name sent back to the plugin, in characters. */
const DAW_NAME_MAX = 64;
/** Upper bound on live bridge instances remembered at once (guards loopback spam). */
const DAW_MAX_INSTANCES = 16;

function readBridgeString(buf, offset) {
  const end = buf.indexOf(0, offset);
  if (end < 0) return null;
  return { value: buf.toString('utf8', offset, end), next: ((end + 4) & ~3) };
}

function readBridgeMessage(buf) {
  if (buf.length < 4 || buf[0] !== 0x2f) return null;
  const addr = readBridgeString(buf, 0);
  if (!addr) return null;
  const tags = readBridgeString(buf, addr.next);
  if (!tags || tags.value[0] !== ',') return null;
  let at = tags.next;
  const args = [];
  for (let i = 1; i < tags.value.length; i++) {
    const t = tags.value[i];
    if (t === 'i') {
      if (at + 4 > buf.length) return null;
      args.push(buf.readInt32BE(at));
      at += 4;
    } else if (t === 'f') {
      if (at + 4 > buf.length) return null;
      args.push(buf.readFloatBE(at));
      at += 4;
    } else if (t === 's') {
      const s = readBridgeString(buf, at);
      if (!s) return null;
      args.push(s.value);
      at = s.next;
    } else if (t === 'b') {
      if (at + 4 > buf.length) return null;
      const len = buf.readInt32BE(at);
      at += 4;
      if (len < 0 || at + len > buf.length) return null;
      args.push(buf.subarray(at, at + len));
      at += (len + 3) & ~3;
    } else {
      return null;
    }
  }
  return { address: addr.value, args };
}

function readBridgePacket(buf) {
  if (buf.length >= 16 && buf.toString('ascii', 0, 8) === '#bundle\0') {
    const out = [];
    let at = 16;
    while (at + 4 <= buf.length) {
      const size = buf.readInt32BE(at);
      at += 4;
      if (size <= 0 || at + size > buf.length) break;
      out.push(...readBridgePacket(buf.subarray(at, at + size)));
      at += size;
    }
    return out;
  }
  const msg = readBridgeMessage(buf);
  return msg ? [msg] : [];
}

export function encodeDawNames(names) {
  return encodeOsc('/chromaglass/bridge/names', Array.from({ length: DAW_SLOTS }, (_, i) => String(names?.[i] ?? '')));
}

export function startDawBridge({
  port = DAW_BRIDGE_PORT,
  homeLinks = () => true,
  onMessage = () => {},
  onBinary = () => {},
} = {}) {
  /*
    Every live instance that has said hello is kept in `instances`, keyed by
    its random instance id; `followed` names the one whose slots, transport and
    audio are forwarded. Tracking the others lets the operator see a second
    plugin (e.g. a second track or the self-test host while Live keeps saying
    hello every second) and switch to it from the desk or phone instead of
    dropping it silently (PLAN 13.7b-hostfirst).
  */
  const instances = new Map();
  let followed = null;
  let names = Array(DAW_SLOTS).fill('');
  let socket = null;
  let bridgeStatus = port > 0 ? 'starting' : 'off';
  let bindError = null;

  const followedEntry = () => (followed ? instances.get(followed) ?? null : null);

  const listInstances = () => [...instances.values()].map(({ instance, host, sampleRate, latency }) => ({
    instance,
    host,
    sampleRate,
    latency,
  }));

  const findByRinfo = (address, rinfoPort) => {
    for (const entry of instances.values()) {
      if (entry.address === address && entry.port === rinfoPort) return entry;
    }
    return null;
  };

  const sendNames = () => {
    const cur = followedEntry();
    if (!cur || !socket) return;
    const pkt = encodeDawNames(names);
    socket.send(pkt, cur.port, cur.address, () => {});
  };

  const state = () => {
    const cur = followedEntry();
    if (cur) {
      return {
        type: 'daw',
        on: true,
        instance: cur.instance,
        host: cur.host,
        sampleRate: cur.sampleRate,
        latency: cur.latency,
        instances: listInstances(),
      };
    }
    const allowed = homeLinks();
    return {
      type: 'daw',
      on: false,
      ...(allowed ? {} : { locked: true }),
      ...(bindError ? { error: bindError } : {}),
      ...(allowed && instances.size > 0 ? { instances: listInstances() } : {}),
    };
  };

  const follow = (instance) => {
    if (!homeLinks() || typeof instance !== 'string' || !instance) return false;
    if (!instances.has(instance)) return false;
    if (followed === instance) return true;
    followed = instance;
    onMessage(state());
    sendNames();
    return true;
  };

  const setNames = (next) => {
    if (!Array.isArray(next)) return;
    /*
      Each name is cut to DAW_NAME_MAX characters. The page sends what the slots are
      learned to, which is short, but nothing held it short: 32 long strings could
      outgrow one UDP datagram, the send failed without a word and the plugin never
      learned its names (review of #694).
    */
    names = Array.from({ length: DAW_SLOTS }, (_, i) => (typeof next[i] === 'string' ? next[i].slice(0, DAW_NAME_MAX) : ''));
    sendNames();
  };

  const onTierChange = () => {
    if (!homeLinks() && (followed || instances.size > 0)) {
      followed = null;
      instances.clear();
      onMessage({ type: 'daw', on: false, locked: true });
    }
  };

  if (!(port > 0)) {
    return { port: 0, status: () => bridgeStatus, ready: Promise.resolve(bridgeStatus), state, setNames, follow, onTierChange, close: () => {} };
  }

  // Loopback unicast socket: never share the port across two servers on the same host.
  socket = createSocket({ type: 'udp4', reuseAddr: false });
  let settleReady;
  const ready = new Promise((resolve) => {
    let settled = false;
    settleReady = (s) => {
      if (settled) return;
      settled = true;
      resolve(s);
    };
  });

  socket.on('error', (err) => {
    bindError = err?.code ?? err?.message ?? 'error';
    bridgeStatus = `off (${bindError})`;
    try { socket?.close(); } catch { /* already closed */ }
    socket = null;
    settleReady(bridgeStatus);
    if (followed || instances.size > 0) {
      followed = null;
      instances.clear();
    }
    onMessage(state());
  });

  socket.on('listening', () => {
    bindError = null;
    bridgeStatus = `udp 127.0.0.1:${port}`;
    settleReady(bridgeStatus);
  });

  socket.on('message', (buf, rinfo) => {
    if (rinfo.address !== '127.0.0.1') return;
    let msgs;
    try { msgs = readBridgePacket(buf); } catch { return; }
    for (const { address, args } of msgs) {
      if (!address.startsWith('/chromaglass/bridge/')) continue;
      if (!homeLinks()) {
        if (followed || instances.size > 0) {
          followed = null;
          instances.clear();
        }
        if (address === '/chromaglass/bridge/hello') {
          onMessage({ type: 'daw', on: false, locked: true });
        }
        continue;
      }

      if (address === '/chromaglass/bridge/hello') {
        const [version, instance, host, sampleRate, latency] = args;
        if (
          version !== DAW_PROTOCOL ||
          typeof instance !== 'string' || !instance ||
          typeof host !== 'string' ||
          typeof sampleRate !== 'number' || !Number.isFinite(sampleRate) || !(sampleRate > 0) ||
          typeof latency !== 'number' || !(latency >= 0)
        ) continue;

        const prev = instances.get(instance);
        // Do not let another socket hijack a live instance id.
        if (prev && (prev.address !== rinfo.address || prev.port !== rinfo.port)) continue;
        if (!prev && instances.size >= DAW_MAX_INSTANCES) continue;

        const metaChanged = !prev ||
          prev.host !== host ||
          prev.sampleRate !== sampleRate ||
          prev.latency !== latency;
        instances.set(instance, {
          address: rinfo.address,
          port: rinfo.port,
          instance,
          host,
          sampleRate,
          latency,
          lastSeen: Date.now(),
        });

        const cur = followedEntry();
        if (!cur) {
          followed = instance;
          onMessage(state());
          sendNames();
        } else if (cur.instance === instance) {
          if (metaChanged) onMessage(state());
          sendNames();
        } else if (metaChanged) {
          onMessage(state());
        }
        continue;
      }

      const cur = followedEntry();
      if (!cur || rinfo.address !== cur.address || rinfo.port !== cur.port) {
        const other = findByRinfo(rinfo.address, rinfo.port);
        if (other) {
          other.lastSeen = Date.now();
          if (address === '/chromaglass/bridge/bye') {
            const [instance] = args;
            if (typeof instance !== 'string' || instance === other.instance) {
              instances.delete(other.instance);
              onMessage(state());
            }
          }
        }
        continue;
      }
      cur.lastSeen = Date.now();

      if (address === '/chromaglass/bridge/bye') {
        const [instance] = args;
        if (typeof instance === 'string' && instance !== cur.instance) continue;
        instances.delete(cur.instance);
        followed = null;
        onMessage(state());
      } else if (address === '/chromaglass/bridge/slot') {
        const [slot, value] = args;
        if (!Number.isInteger(slot) || slot < 0 || slot >= DAW_SLOTS || typeof value !== 'number' || !Number.isFinite(value)) continue;
        onMessage({ type: 'daw-slot', slot, value: Math.max(0, Math.min(1, value)) });
      } else if (address === '/chromaglass/bridge/transport') {
        const [playing, bpm, whole, frac, barBeat, num, den, ahead] = args;
        if (
          typeof playing !== 'number' ||
          // Finite and under 1000: Infinity passed a bare bpm > 0, made the
          // page's beat period 0 and its beat position NaN (review of #694).
          typeof bpm !== 'number' || !Number.isFinite(bpm) || !(bpm > 0) || bpm > DAW_MAX_BPM ||
          typeof whole !== 'number' ||
          typeof frac !== 'number' ||
          typeof barBeat !== 'number' ||
          typeof num !== 'number' ||
          typeof den !== 'number' ||
          typeof ahead !== 'number'
        ) continue;
        onMessage({
          type: 'daw-transport',
          playing: playing !== 0,
          bpm,
          beat: whole + frac,
          barBeat,
          num,
          den,
          ahead,
        });
      } else if (address === '/chromaglass/bridge/pcm') {
        const [channels, sampleRate, seq, blob] = args;
        if (
          (channels !== 1 && channels !== 2) ||
          typeof sampleRate !== 'number' || !Number.isFinite(sampleRate) || !(sampleRate > 0) ||
          typeof seq !== 'number' ||
          !Buffer.isBuffer(blob) || blob.length === 0 || blob.length % (4 * channels) !== 0
        ) continue;
        const frame = Buffer.allocUnsafe(16 + blob.length);
        frame[0] = 0x43;
        frame[1] = 0x47;
        frame[2] = 0x50;
        frame[3] = 0x43;
        frame[4] = channels & 0xff;
        frame[5] = 0;
        frame[6] = 0;
        frame[7] = 0;
        frame.writeUInt32LE(sampleRate >>> 0, 8);
        frame.writeUInt32LE(seq >>> 0, 12);
        blob.copy(frame, 16);
        onBinary(frame);
      }
    }
  });

  socket.bind(port, '127.0.0.1');

  const timer = setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [id, entry] of instances) {
      if (now - entry.lastSeen >= DAW_QUIET_MS) {
        instances.delete(id);
        if (followed === id) followed = null;
        changed = true;
      }
    }
    if (changed) onMessage(state());
  }, 200);
  timer.unref?.();

  return {
    port,
    status: () => bridgeStatus,
    ready,
    state,
    setNames,
    follow,
    onTierChange,
    close: () => {
      clearInterval(timer);
      followed = null;
      instances.clear();
      try { socket?.close(); } catch { /* already closed */ }
      socket = null;
      settleReady(bridgeStatus);
    },
  };
}
