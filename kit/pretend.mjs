/**
 * The pretend ChromaGlass (docs/link.md, PLAN 61a-7; also the stand-in 44l-2
 * asks for). One self-contained Node file with zero external packages: copy
 * `kit/` anywhere and run `node pretend.mjs`.
 *
 * It speaks protocol version 1 over WebSocket at `/remote-ws`, answers
 * `/remote-info.json` with `pretend: true`, plays a deterministic song driven
 * solely by its seed and clock (`songAt(seed, ms)`), keeps the dials it is
 * sent (read from `./dials.json`), enforces the contract's validation, paces,
 * and look gap, serves a plain zero-request page at `/` that draws the show
 * and lists every dial received, and serves `./examples/` at `/examples/`.
 *
 * CLI:
 *   node kit/pretend.mjs [--port 3000] [--host 127.0.0.1] [--seed 7] [--mode play|listen]
 *
 * Program API:
 *   startPretend({ port, host, seed, mode, now, say }) -> Promise<{ port, url, close }>
 *   songAt(seed, ms) -> feed object without `type`
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const EXAMPLES_DIR = resolve(join(HERE, 'examples'));
const DIAL_TABLE = JSON.parse(readFileSync(new URL('./dials.json', import.meta.url), 'utf8'));
const DIALS = new Map(Object.entries(DIAL_TABLE));

const LINK_VERSION = 1;
const DEVICES_MAX = 16;
const FEED_HZ = 20;
const FEED_MS = 1000 / FEED_HZ;
const PATCHES_PER_S = 4;
const GESTURES_PER_S = 10;
const LOOK_GAP_MS = 4_000;
const GLIDE_MIN_S = 0.5;
const GLIDE_DEFAULT_S = 1;
const GLIDE_MAX_S = 30;
const GLIDE_TICK_MS = 50;
const DIALS_AT_ONCE = 32;
const FRAMES_PER_S = 1000;
const MAX_FRAME = 512 * 1024;
const HELLO_MS = 5_000;
const PING_MS = 30_000;
/** What a gadget may leave unread of its own answers before it is put out, as the show does. */
const UNREAD_MAX = 1_000_000;
const DEVICE_KEY = /^device-[0-9a-f]{32}$/;
const MODES = new Set(['listen', 'play']);
const LOCAL_ORIGIN = /^(capacitor|ionic):\/\/localhost$|^https?:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/;
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202f\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\uffff]/g;

const DENIED = {
  version: { words: `this show speaks version ${LINK_VERSION} of the link`, versions: [LINK_VERSION] },
  off: { words: 'gadgets are switched off on the laptop', retryMs: 5000 },
  licence: { words: 'gadgets need a Home or Pro licence on the laptop' },
  key: { words: "this gadget's key does not open this show: pair it again" },
  refused: { words: 'the performer said no' },
  expired: { words: 'nobody answered on the laptop: ask again' },
  locked: { words: 'too many wrong tries: wait and try again' },
  busy: { words: 'another gadget is being paired: try again', retryMs: 5000 },
  full: { words: `${DEVICES_MAX} gadgets are connected, the most a show takes` },
  hello: { words: 'not a hello this show understands' },
};

const HANDS = new Map([
  ['drop', ['amount', 'color']],
  ['blow', ['amount', 'dx', 'dy']],
  ['press', ['amount']],
  ['finger', ['amount', 'dx', 'dy']],
  ['spin', ['amount', 'hand']],
  ['rings', ['amount', 'dx', 'dy']],
  ['tilt', []],
  ['dye', ['color']],
]);
const ACTIONS = new Set(['go', 'play', 'pause', 'next', 'previous', 'stop']);
const LOOKS = new Set(['go', 'next', 'previous']);

const MADE = {
  id: [80, false],
  version: [20, false],
  by: [80, true],
  about: [400, true],
  maker: [500, false],
  terms: [4000, true],
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.h': 'text/plain; charset=utf-8',
  '.cpp': 'text/plain; charset=utf-8',
  '.ino': 'text/plain; charset=utf-8',
};

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const within = (v, lo, hi) => isNumber(v) && v >= lo && v <= hi;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r4 = (v) => {
  const n = Math.round(v * 1e4) / 1e4;
  return n === 0 ? 0 : n;
};
const plain = (v) => (typeof v === 'string' ? v.slice(0, 20_000).replace(UNSEEN, ' ').trim() : '');
const word = (v) => (v !== null && typeof v === 'object' ? '?' : String(v));
const digest = (s) => createHash('sha256').update(String(s)).digest();
const deniedMessage = (reason) => ({ type: 'denied', reason, ...DENIED[reason] });

/** Same step and range clamp as `server/deviceGuard.js`. */
const settle = ({ min, max, step }, v) => {
  const inside = clamp(v, min, max);
  return step ? clamp(Number((min + Math.round((inside - min) / step) * step).toFixed(6)), min, max) : inside;
};

// ── Deterministic song ────────────────────────────────────────────────

/** Turn any seed value into a stable 32-bit unsigned integer. */
function hashSeed(seed) {
  const text = String(seed ?? 0);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Draw deterministic numbers in [0, 1) from a seed and a slot index. */
function seededUnit(seedInt, slot) {
  let x = (seedInt + Math.imul(slot + 1, 0x9e3779b9)) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  x = Math.imul(x, 0x297a2d39);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

function songParams(seed) {
  const h = hashSeed(seed);
  // Steady integer BPM per seed so every beat gap matches 60_000 / bpm to 1 ms.
  const bpm = 110 + Math.floor(seededUnit(h, 0) * 27);
  const hueOffset = seededUnit(h, 1);
  const huePeriodS = 32 + seededUnit(h, 2) * 18;
  const hueDir = seededUnit(h, 3) < 0.5 ? 1 : -1;
  const phraseOffsetS = seededUnit(h, 4) * 20;
  const turnP1 = seededUnit(h, 5) * Math.PI * 2;
  const turnP2 = seededUnit(h, 6) * Math.PI * 2;
  const driftP1 = seededUnit(h, 7) * Math.PI * 2;
  const driftP2 = seededUnit(h, 8) * Math.PI * 2;
  const noteBase = 0.25 + seededUnit(h, 9) * 0.5;
  return { bpm, hueOffset, huePeriodS, hueDir, phraseOffsetS, turnP1, turnP2, driftP1, driftP2, noteBase };
}

function hslToRgb(h, s, l) {
  const hue = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t) => {
    let x = ((t % 1) + 1) % 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [channel(hue + 1 / 3), channel(hue), channel(hue - 1 / 3)];
}

function rgbToHue(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d <= 0) return 0;
  let h = 0;
  if (max === r) h = ((g - b) / d + 6) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return h / 6;
}

/**
 * The made-up song at `ms` milliseconds for `seed`, returning a `feed` message
 * without `type`. Nothing outside `seed` and `ms` moves it.
 */
export function songAt(seed, ms) {
  const t = Math.max(0, Math.round(isNumber(ms) ? ms : 0));
  const s = t / 1000;
  const p = songParams(seed);
  const beatMs = 60_000 / p.bpm;
  const beatPos = t / beatMs;
  const beatPhase = beatPos - Math.floor(beatPos);
  const beatIndex = Math.floor(beatPos);

  // Smooth 64 s phrase: quiet breakdown (~0.07) to full chorus (~0.88).
  const phrase = ((s + p.phraseOffsetS) % 64) / 64;
  const energy =
    phrase < 0.16 ? 0.06 + 0.04 * Math.sin(phrase * Math.PI / 0.16)
      : phrase < 0.32 ? 0.1 + 0.55 * ((phrase - 0.16) / 0.16)
        : phrase < 0.62 ? 0.72 + 0.16 * Math.sin((phrase - 0.32) * Math.PI * 2 / 0.3)
          : phrase < 0.76 ? 0.8 - 0.73 * ((phrase - 0.62) / 0.14)
            : phrase < 0.88 ? 0.05 + 0.03 * Math.sin((phrase - 0.76) * Math.PI / 0.12)
              : 0.08 + 0.64 * ((phrase - 0.88) / 0.12);

  const kick = energy * Math.exp(-beatPhase * 5.2);
  const bass = energy * (0.65 + 0.35 * Math.exp(-beatPhase * 2.4));
  const snarePhase = beatIndex % 2 === 1 ? beatPhase : 1;
  const snare = energy * (beatIndex % 2 === 1 ? Math.exp(-snarePhase * 7.5) : 0.04);
  const halfPhase = (beatPos * 2) - Math.floor(beatPos * 2);
  const hats = energy * (0.12 + 0.65 * Math.exp(-halfPhase * 9.0));
  const note = clamp(0.15 + 0.7 * (0.5 + 0.5 * Math.sin(s * 0.45 + p.noteBase * Math.PI * 2)) * (0.45 + 0.55 * energy), 0, 1);
  const level = clamp(0.48 * energy + 0.24 * bass + 0.18 * kick + 0.06 * snare + 0.04 * hats, 0, 1);

  const sound = {
    level: r4(level),
    kick: r4(clamp(kick, 0, 1)),
    bass: r4(clamp(bass, 0, 1)),
    snare: r4(clamp(snare, 0, 1)),
    hats: r4(clamp(hats, 0, 1)),
    note: r4(note),
  };

  // 16 spectrum bands shaped from bass/kick (low), snare/note (mid), hats (high).
  const bands = [];
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const lowW = Math.exp(-u * 4.5);
    const midW = Math.exp(-((u - 0.48) ** 2) / 0.05);
    const highW = Math.exp(-((u - 0.88) ** 2) / 0.04);
    const ripple = 0.85 + 0.15 * Math.sin(s * (1.2 + i * 0.17) + p.turnP1);
    const raw = (lowW * (0.55 * bass + 0.45 * kick) + midW * (0.6 * snare + 0.4 * note) + highW * hats) * ripple;
    bands.push(r4(clamp(raw, 0, 1)));
  }

  // Three liquid layers whose hues travel steadily round the whole wheel.
  const baseHue = p.hueOffset + p.hueDir * (s / p.huePeriodS);
  const layerDefs = [
    { hOff: 0, sat: 0.84, lit: 0.46 + 0.1 * energy, fill: 0.52 + 0.12 * Math.sin(s * 0.31 + p.driftP1) },
    { hOff: 0.08, sat: 0.88, lit: 0.52 + 0.12 * kick, fill: 0.36 + 0.1 * Math.cos(s * 0.43 + p.driftP2) },
    { hOff: -0.07, sat: 0.78, lit: 0.44 + 0.16 * snare, fill: 0.24 + 0.08 * Math.sin(s * 0.57 + p.turnP2) },
  ];
  const layers = layerDefs.map((d) => {
    const [r, g, b] = hslToRgb(baseHue + d.hOff, d.sat, clamp(d.lit, 0.15, 0.85));
    return { red: r4(r), green: r4(g), blue: r4(b), fill: r4(clamp(d.fill, 0.05, 1)) };
  });

  // Composite colour matches docs/link.md: layers weighted by fill.
  let wr = 0, wg = 0, wb = 0, wsum = 0;
  for (const l of layers) {
    wr += l.red * l.fill;
    wg += l.green * l.fill;
    wb += l.blue * l.fill;
    wsum += l.fill;
  }
  const cr = r4(wsum > 0 ? wr / wsum : 0);
  const cg = r4(wsum > 0 ? wg / wsum : 0);
  const cb = r4(wsum > 0 ? wb / wsum : 0);
  const colour = { red: cr, green: cg, blue: cb, hue: r4(rgbToHue(cr, cg, cb)), brightness: r4(Math.max(cr, cg, cb)) };

  const master = r4(clamp(0.76 + 0.18 * energy + 0.06 * kick, 0, 1));

  // Smooth swirl reversing both ways (max step ~0.1 rpm per 50 ms report).
  const turning = 2.6 * Math.sin((s * Math.PI * 2) / 18 + p.turnP1) + 1.1 * Math.sin((s * Math.PI * 2) / 7 + p.turnP2);
  const speed = 0.012 + 0.022 * energy + 0.008 * Math.abs(turning) / 3.7 + 0.005 * kick;
  const driftX = 0.016 * Math.cos((s * Math.PI * 2) / 13 + p.driftP1) * (0.45 + 0.55 * energy);
  const driftY = 0.016 * Math.sin((s * Math.PI * 2) / 11 + p.driftP2) * (0.45 + 0.55 * energy);
  const motion = { speed: r4(clamp(speed, 0, 1)), turning: r4(turning), driftX: r4(driftX), driftY: r4(driftY) };

  return { t, layers, colour, master, sound, bands, bpm: p.bpm, motion };
}

// ── Hello & guard helpers ─────────────────────────────────────────────

function readMade(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const made = {};
  for (const [field, [most, cut]] of Object.entries(MADE)) {
    if (!Object.prototype.hasOwnProperty.call(raw, field)) continue;
    const text = plain(raw[field]);
    if (!text || (field === 'id' && !/^[a-z0-9.-]+$/.test(text))) continue;
    const chars = [...text];
    if (chars.length <= most) made[field] = text;
    else if (cut) made[field] = chars.slice(0, most).join('');
  }
  return Object.keys(made).length ? made : undefined;
}

function readHello(message) {
  const name = plain(message.name);
  const long = [...name].length;
  if (long < 1 || long > 40 || !MODES.has(message.wants)) return null;
  return { name, wants: message.wants, made: readMade(message.made) };
}

/**
 * The path a request asks for, or null when it asks for none. `new URL('//')`
 * throws, and a throw in here is the end of the process: one mistyped address
 * from somebody's first sketch stopped the show for every other gadget on it.
 */
function pathOf(req) {
  try { return new URL(req.url ?? '/', 'http://127.0.0.1').pathname; } catch { return null; }
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (LOCAL_ORIGIN.test(origin)) return true;
  try { return new URL(origin).host === String(req.headers.host ?? ''); } catch { return false; }
}

// ── Minimal RFC 6455 WebSocket wrapper (node:http + node:crypto only) ──

function makeFrame(opcode, payload) {
  const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const len = buf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, buf]);
}

function attachWebSocket(socket, head, { onMessage, onClose }) {
  let closed = false;
  let buf = Buffer.alloc(0);
  let fragOpcode = null;
  let fragParts = [];
  let fragBytes = 0;

  const client = {
    isAlive: true,
    get closed() { return closed; },
    get bufferedAmount() { return socket.writableLength; },
    sendText(text) {
      if (closed || socket.destroyed || !socket.writable) return false;
      try { socket.write(makeFrame(0x1, Buffer.from(text, 'utf8'))); return true; } catch { return false; }
    },
    sendPing() {
      if (closed || socket.destroyed || !socket.writable) return;
      try { socket.write(makeFrame(0x9, Buffer.alloc(0))); } catch { /* closing */ }
    },
    close(code = 1000) {
      if (closed) return;
      closed = true;
      if (!socket.destroyed && socket.writable) {
        const body = Buffer.allocUnsafe(2);
        body.writeUInt16BE(code, 0);
        try { socket.write(makeFrame(0x8, body)); } catch { /* closing */ }
        socket.end();
      }
      setTimeout(() => socket.destroy(), 1000).unref();
      onClose();
    },
    terminate() {
      if (closed) return;
      closed = true;
      socket.destroy();
      onClose();
    },
  };

  function fail(code) {
    client.close(code);
  }

  function handleData(chunk) {
    if (closed) return;
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (!closed && buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const rsv = b0 & 0x70;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (rsv !== 0 || !masked) return fail(1002);
      if (opcode >= 0x8 && (!fin || len > 125)) return fail(1002);

      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME)) return fail(1009);
        len = Number(big);
        offset = 10;
      }
      if (len > MAX_FRAME) return fail(1009);
      if (buf.length < offset + 4 + len) return;

      const mask = buf.subarray(offset, offset + 4);
      const raw = Buffer.from(buf.subarray(offset + 4, offset + 4 + len));
      buf = buf.subarray(offset + 4 + len);
      for (let i = 0; i < raw.length; i++) raw[i] ^= mask[i & 3];

      if (opcode === 0x8) {
        client.close(1000);
        return;
      }
      if (opcode === 0x9) {
        if (!closed && socket.writable) {
          try { socket.write(makeFrame(0xA, raw)); } catch { /* closing */ }
        }
        continue;
      }
      if (opcode === 0xA) {
        client.isAlive = true;
        continue;
      }
      if (opcode !== 0x0 && opcode !== 0x1 && opcode !== 0x2) return fail(1002);

      if (opcode === 0x0) {
        if (fragOpcode === null) return fail(1002);
        fragBytes += raw.length;
        if (fragBytes > MAX_FRAME) return fail(1009);
        fragParts.push(raw);
        if (fin) {
          const whole = Buffer.concat(fragParts);
          const kind = fragOpcode;
          fragOpcode = null;
          fragParts = [];
          fragBytes = 0;
          if (kind === 0x1) onMessage(whole.toString('utf8'));
        }
      } else {
        if (fragOpcode !== null) return fail(1002);
        if (fin) {
          if (opcode === 0x1) onMessage(raw.toString('utf8'));
        } else {
          fragOpcode = opcode;
          fragParts = [raw];
          fragBytes = raw.length;
        }
      }
    }
  }

  socket.setNoDelay(true);
  socket.on('data', handleData);
  socket.on('error', () => client.terminate());
  socket.on('close', () => {
    if (!closed) { closed = true; onClose(); }
  });
  if (head && head.length) handleData(head);
  return client;
}

// ── Plain self-contained page at `/` ──────────────────────────────────

const PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pretend ChromaGlass</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 system-ui, -apple-system, sans-serif; background: #0b0d12; color: #e8ecf4; padding: 18px; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
  h1 { margin: 0; font-size: 18px; font-weight: 600; letter-spacing: 0.01em; }
  .meta { color: #96a0b5; font-size: 12px; font-variant-numeric: tabular-nums; }
  main { display: grid; grid-template-columns: minmax(300px, 1.3fr) minmax(260px, 1fr); gap: 16px; align-items: start; }
  .card { background: #121620; border: 1px solid #242b3a; border-radius: 12px; padding: 14px; }
  canvas { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; border-radius: 8px; background: #05070a; }
  .meters { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; font-size: 12px; font-variant-numeric: tabular-nums; }
  .stat { background: #0c0f16; border: 1px solid #1d2330; border-radius: 8px; padding: 7px 9px; }
  .stat label { display: block; color: #8c96ad; font-size: 11px; }
  .stat span { font-size: 14px; font-weight: 600; }
  h2 { margin: 0 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #9aa6bf; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 5px 6px; border-bottom: 1px solid #1d2330; }
  th { color: #8c96ad; font-weight: 500; font-size: 11px; }
  td.key { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #d8e2ff; }
  td.val { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; text-align: right; }
  .empty { color: #7e889e; font-size: 12px; margin: 4px 0 0; }
  .beat-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: #2c3447; margin-right: 6px; vertical-align: middle; }
  .beat-dot.on { background: #ffffff; box-shadow: 0 0 12px #ffffff; }
  @media (max-width: 640px) { body { padding: 12px; } header { flex-wrap: wrap; } main { grid-template-columns: minmax(0, 1fr); } }
  .log { margin-top: 12px; font-size: 12px; color: #96a0b5; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>
</head>
<body>
<header>
  <h1><span class="beat-dot" id="beatDot"></span>Pretend ChromaGlass</h1>
  <div class="meta" id="meta">connecting…</div>
</header>
<main>
  <section class="card">
    <canvas id="plate" width="560" height="350"></canvas>
    <div class="meters">
      <div class="stat"><label>Clock / BPM</label><span id="clock">—</span></div>
      <div class="stat"><label>Motion (rpm)</label><span id="turn">—</span></div>
      <div class="stat"><label>Level / Master</label><span id="level">—</span></div>
    </div>
    <div class="log" id="activity">waiting for gadgets</div>
  </section>
  <section class="card">
    <h2>Dials sent</h2>
    <table id="dialsTable">
      <thead><tr><th>Key</th><th style="text-align:right">Value</th></tr></thead>
      <tbody id="dialsBody"></tbody>
    </table>
    <p class="empty" id="dialsEmpty">No dials sent yet.</p>
  </section>
</main>
<script>
(() => {
  const canvas = document.getElementById('plate');
  const ctx = canvas.getContext('2d');
  const beatDot = document.getElementById('beatDot');
  const metaEl = document.getElementById('meta');
  const clockEl = document.getElementById('clock');
  const turnEl = document.getElementById('turn');
  const levelEl = document.getElementById('level');
  const activityEl = document.getElementById('activity');
  const dialsBody = document.getElementById('dialsBody');
  const dialsEmpty = document.getElementById('dialsEmpty');

  let feed = null;
  let lastBeatAt = 0;
  let beatN = 0;
  let angle = 0;
  let lastFrame = performance.now();
  let tilt = { x: 0, y: 0 };
  let marks = [];
  let info = { seed: '?', mode: 'play', devices: 0 };
  let dials = [];

  const fmt = (v) => {
    const n = Math.round(v * 10000) / 10000;
    return String(Object.is(n, -0) ? 0 : n);
  };

  function renderDials() {
    dialsBody.textContent = '';
    dialsEmpty.style.display = dials.length ? 'none' : 'block';
    for (const d of dials) {
      const tr = document.createElement('tr');
      const k = document.createElement('td');
      k.className = 'key';
      k.textContent = d.key;
      const v = document.createElement('td');
      v.className = 'val';
      v.textContent = fmt(d.value);
      tr.append(k, v);
      dialsBody.append(tr);
    }
  }

  function applyState(s) {
    if (s.info) info = s.info;
    if (s.feed) feed = s.feed;
    if (s.tilt) tilt = s.tilt;
    if (Array.isArray(s.dials)) { dials = s.dials; renderDials(); }
    if (s.activity) activityEl.textContent = s.activity;
    metaEl.textContent = 'seed ' + info.seed + ' · mode ' + info.mode + ' · ' + info.devices + ' connected';
  }

  const es = new EventSource('/events');
  es.addEventListener('state', (e) => applyState(JSON.parse(e.data)));
  es.addEventListener('feed', (e) => { feed = JSON.parse(e.data); });
  es.addEventListener('beat', (e) => {
    const b = JSON.parse(e.data);
    beatN = b.n;
    lastBeatAt = performance.now();
  });
  es.addEventListener('dials', (e) => { dials = JSON.parse(e.data); renderDials(); });
  es.addEventListener('hand', (e) => {
    const h = JSON.parse(e.data);
    if (h.type === 'tilt') tilt = { x: h.x, y: h.y };
    else if (typeof h.x === 'number' && typeof h.y === 'number') marks.push({ ...h, at: performance.now() });
    activityEl.textContent = 'last hand: ' + h.type;
  });
  es.addEventListener('meta', (e) => {
    info = JSON.parse(e.data);
    metaEl.textContent = 'seed ' + info.seed + ' · mode ' + info.mode + ' · ' + info.devices + ' connected';
  });

  function draw(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, w, h);

    if (feed) {
      const m = feed.motion || { speed: 0, turning: 0, driftX: 0, driftY: 0 };
      angle -= (m.turning / 60) * Math.PI * 2 * dt;
      const pulse = Math.max(0, 1 - (now - lastBeatAt) / 220);
      beatDot.className = pulse > 0.35 ? 'beat-dot on' : 'beat-dot';

      const cx = w * 0.5 + m.driftX * 1400 + tilt.x * 40;
      const cy = h * 0.45 - m.driftY * 1400 - tilt.y * 30;
      const master = feed.master;
      const rBase = Math.min(w, h) * (0.28 + pulse * 0.045);

      ctx.save();
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.45, Math.min(w, h) * 0.41, 0, Math.PI * 2);
      ctx.clip();

      feed.layers.forEach((l, i) => {
        const a = angle + i * 2.1;
        const ox = cx + Math.cos(a) * (24 + i * 16);
        const oy = cy + Math.sin(a) * (18 + i * 14);
        const rad = rBase * (0.75 + l.fill * 0.8);
        const g = ctx.createRadialGradient(ox, oy, 4, ox, oy, rad);
        const rgb = Math.round(l.red * 255 * master) + ',' + Math.round(l.green * 255 * master) + ',' + Math.round(l.blue * 255 * master);
        g.addColorStop(0, 'rgba(' + rgb + ',0.92)');
        g.addColorStop(0.6, 'rgba(' + rgb + ',0.38)');
        g.addColorStop(1, 'rgba(' + rgb + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });

      const alive = [];
      for (const mk of marks) {
        const age = (now - mk.at) / 1400;
        if (age >= 1) continue;
        alive.push(mk);
        ctx.strokeStyle = mk.color || 'rgba(255,255,255,' + (1 - age).toFixed(2) + ')';
        ctx.globalAlpha = 1 - age;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mk.x * w, (1 - mk.y) * h, 6 + age * 46, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      marks = alive;
      ctx.restore();

      const rim = Math.min(w, h) * 0.41;
      ctx.strokeStyle = pulse > 0.2 ? 'rgba(255,255,255,' + (0.28 + pulse * 0.5).toFixed(2) + ')' : 'rgba(130,150,190,0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.45, rim, 0, Math.PI * 2);
      ctx.stroke();

      const bw = (w - 40) / Math.max(1, feed.bands.length);
      feed.bands.forEach((v, i) => {
        const bh = v * 68;
        ctx.fillStyle = 'rgba(' + Math.round(feed.colour.red * 255) + ',' + Math.round(feed.colour.green * 255) + ',' + Math.round(feed.colour.blue * 255) + ',0.85)';
        ctx.fillRect(20 + i * bw + 1, h - 10 - bh, Math.max(2, bw - 2), bh);
      });

      clockEl.textContent = (feed.t / 1000).toFixed(1) + 's · ' + feed.bpm + ' · #' + beatN;
      turnEl.textContent = m.turning.toFixed(2) + ' · ' + m.speed.toFixed(3);
      levelEl.textContent = (feed.sound ? feed.sound.level.toFixed(2) : '—') + ' · ' + master.toFixed(2);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
</script>
</body>
</html>
`;

// ── Server ────────────────────────────────────────────────────────────

/**
 * Start the pretend ChromaGlass server. Resolves to `{ port, url, close }`.
 */
export async function startPretend({ port = 3000, host = '127.0.0.1', seed = 7, mode = 'play', now = Date.now, say = () => {} } = {}) {
  const originsTold = new Set();
  const maxMode = mode === 'listen' ? 'listen' : 'play';
  const startedAt = now();
  const bpm = songParams(seed).bpm;
  const beatMs = 60_000 / bpm;

  const dialValues = new Map([...DIALS].map(([k, spec]) => [k, spec.default]));
  const sentDials = new Set();
  const glides = new Map();
  const devices = new Map(); // id -> { id, key, name, wants, made, mode }
  const socketsById = new Map(); // id -> ws client
  const paces = new Map(); // id -> { dial: [], hand: [], heard: { since, n } }
  const allClients = new Set();
  const sseClients = new Set();
  const rawSockets = new Set();

  let seq = 0;
  let lastLook = -Infinity;
  let tilt = { x: 0, y: 0 };
  let leaning = null;
  let lastActivity = 'waiting for gadgets';
  let beatN = 1;
  let nextBeatMs = Math.round(beatN * beatMs);
  let closed = false;
  let lastFeed = songAt(seed, 0);

  const dialSnapshot = () => {
    const t = Date.now();
    return [...sentDials].sort().map((key) => ({ key, value: currentValueOf(key, t) }));
  };

  function currentValueOf(key, t = Date.now()) {
    const g = glides.get(key);
    if (!g) return dialValues.get(key);
    const u = clamp((t - g.start) / g.ms, 0, 1);
    return g.from + (g.to - g.from) * u;
  }

  function advanceGlides(t = Date.now()) {
    let changed = false;
    for (const [k, g] of glides) {
      const u = clamp((t - g.start) / g.ms, 0, 1);
      const val = u >= 1 ? g.to : g.from + (g.to - g.from) * u;
      dialValues.set(k, val);
      changed = true;
      if (u >= 1) glides.delete(k);
    }
    if (changed && sentDials.size) broadcastSse('dials', dialSnapshot());
    if (glides.size === 0 && glideTimer) {
      clearInterval(glideTimer);
      glideTimer = null;
    }
  }

  let glideTimer = null;
  const ensureGlideTimer = () => {
    if (glideTimer) return;
    glideTimer = setInterval(() => advanceGlides(Date.now()), GLIDE_TICK_MS);
    glideTimer.unref?.();
  };

  function broadcastSse(event, data) {
    if (!sseClients.size) return;
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
      if (res.destroyed || !res.writable) { sseClients.delete(res); continue; }
      try { res.write(frame); } catch { sseClients.delete(res); }
    }
  }

  const infoPayload = () => ({ pretend: true, name: 'Pretend ChromaGlass', v: LINK_VERSION, mode: maxMode, seed });
  const metaPayload = () => ({ seed, mode: maxMode, devices: socketsById.size });

  function paceOf(id) {
    if (!paces.has(id)) paces.set(id, { dial: [], hand: [], heard: { since: -Infinity, n: 0 } });
    return paces.get(id);
  }

  function freePace(list, limit, t) {
    while (list.length && t - list[0] >= 1000) list.shift();
    return list.length < limit;
  }

  function sendJson(client, obj) {
    client.sendText(JSON.stringify(obj));
  }

  /*
    Anything of the last report still waiting here means the gadget has not
    taken it, and the next is not sent (docs/link.md: skipped, never queued).
    A megabyte let through first, as this once had it, is a minute of reports:
    a slow board would have read the past here and the present at the show.
  */
  function broadcastGadget(obj) {
    const raw = JSON.stringify(obj);
    for (const client of socketsById.values()) {
      if (!client.closed && client.bufferedAmount === 0) client.sendText(raw);
    }
  }

  function freshId() {
    for (;;) {
      const id = Array.from({ length: 4 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[randomInt(0, 32)]).join('');
      if (!devices.has(id)) return id;
    }
  }

  function byKey(key) {
    if (typeof key !== 'string' || !DEVICE_KEY.test(key)) return null;
    const d = digest(key);
    for (const dev of devices.values()) {
      if (timingSafeEqual(digest(dev.key), d)) return dev;
    }
    return null;
  }

  function no(reason, words) {
    return { ok: false, reason, words };
  }

  function badNames(names) {
    if (names.length > DIALS_AT_ONCE) return no('many', `at most ${DIALS_AT_ONCE} dials in one message`);
    const unknown = names.filter((k) => !DIALS.has(k));
    if (unknown.length) return no('dials', `not dials a gadget can turn: ${unknown.join(', ')}`);
    return names.length ? null : no('empty', 'no dials named');
  }

  function handleMessage(dev, raw) {
    let m = null;
    try { m = JSON.parse(raw); } catch { /* reported below */ }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.type !== 'string') m = null;
    const id = Number.isInteger(m?.id) ? m.id : null;
    const reply = (body) => ({ type: 'answer', id, ...body });

    if (!m) return reply(no('message', 'not a message: send JSON with a type'));
    const known = m.type === 'dial' || m.type === 'read' || m.type === 'action' || HANDS.has(m.type);
    if (!known) return reply(no('type', `not something a gadget can send: ${m.type}`));

    const tNow = Date.now();
    const pace = paceOf(dev.id);

    if (m.type === 'read') {
      const names = Array.isArray(m.dials) ? m.dials.map(word) : [];
      const bad = badNames(names);
      if (bad) return reply(bad);
      if (!freePace(pace.dial, PATCHES_PER_S, tNow)) return reply(no('pace', `too fast: at most ${PATCHES_PER_S} setting changes a second`));
      pace.dial.push(tNow);
      return reply({ ok: true, dials: Object.fromEntries(names.map((k) => [k, currentValueOf(k, tNow)])) });
    }

    if (dev.mode !== 'play') return reply(no('listen', 'this gadget only listens: the performer can let it play'));

    if (m.type === 'dial') {
      const asked = m.dials && typeof m.dials === 'object' && !Array.isArray(m.dials) ? m.dials : {};
      const names = Object.keys(asked);
      const wrong = names.filter((k) => !isNumber(asked[k]));
      const bad = badNames(names) ?? (wrong.length ? no('number', `a dial takes a number: ${wrong.join(', ')}`) : null);
      if (bad) return reply(bad);
      if (!freePace(pace.dial, PATCHES_PER_S, tNow)) return reply(no('pace', `too fast: at most ${PATCHES_PER_S} setting changes a second`));
      pace.dial.push(tNow);
      const ms = clamp(isNumber(m.glide) ? m.glide : GLIDE_DEFAULT_S, GLIDE_MIN_S, GLIDE_MAX_S) * 1000;
      const to = {};
      for (const k of names) {
        const target = settle(DIALS.get(k), asked[k]);
        to[k] = target;
        sentDials.add(k);
        glides.set(k, { from: currentValueOf(k, tNow), to: target, start: tNow, ms, by: dev.id });
      }
      ensureGlideTimer();
      broadcastSse('dials', dialSnapshot());
      return reply({ ok: true, dials: to });
    }

    if (m.type === 'action') {
      const asked = word(m.action ?? '');
      if (typeof m.action !== 'string' || !ACTIONS.has(asked)) return reply(no('action', `no such action: ${asked}`));
      if (!freePace(pace.dial, PATCHES_PER_S, tNow)) return reply(no('pace', `too fast: at most ${PATCHES_PER_S} setting changes a second`));
      if (LOOKS.has(asked) && tNow - lastLook < LOOK_GAP_MS) return reply(no('look', `a look change at most every ${LOOK_GAP_MS / 1000} s`));
      if (asked === 'go') return reply(no('armed', 'nothing is armed: arm a look first'));
      pace.dial.push(tNow);
      if (LOOKS.has(asked)) lastLook = tNow;
      lastActivity = `last action: ${asked}`;
      broadcastSse('hand', { type: `action ${asked}` });
      return reply({ ok: true });
    }

    // Hand gesture.
    const fields = HANDS.get(m.type);
    const span = m.type === 'tilt' ? -1 : 0;
    if (m.type !== 'dye' && !(within(m.x, span, 1) && within(m.y, span, 1))) {
      return reply(m.type === 'tilt' ? no('tilt', 'a tilt goes from -1 to 1') : no('place', 'x and y go from 0 to 1'));
    }
    const coloured = fields.includes('color') && (m.type === 'dye' || (m.color !== undefined && m.color !== null));
    if (coloured && !(typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color))) {
      return reply(no('colour', 'a colour is written #rrggbb'));
    }
    if (!freePace(pace.hand, GESTURES_PER_S, tNow)) return reply(no('pace', `too fast: at most ${GESTURES_PER_S} gestures a second`));
    pace.hand.push(tNow);
    const event = { type: m.type };
    if (m.type !== 'dye') { event.x = m.x; event.y = m.y; }
    if (coloured) event.color = m.color;
    if (m.type === 'tilt') {
      tilt = { x: m.x, y: m.y };
      leaning = m.x || m.y ? dev.id : null;
    }
    lastActivity = `last hand: ${m.type}`;
    broadcastSse('hand', event);
    return reply({ ok: true });
  }

  function letIn(client, dev) {
    const old = socketsById.get(dev.id);
    if (old && old !== client) old.terminate();
    socketsById.set(dev.id, client);
    sendJson(client, {
      type: 'welcome',
      v: LINK_VERSION,
      device: dev.id,
      name: dev.name,
      mode: dev.mode,
      feedHz: FEED_HZ,
      dialsPerSecond: PATCHES_PER_S,
      gesturesPerSecond: GESTURES_PER_S,
      lookEverySeconds: LOOK_GAP_MS / 1000,
    });
    broadcastSse('meta', metaPayload());
  }

  function turnAway(client, reason) {
    sendJson(client, deniedMessage(reason));
    client.close(1000);
  }

  function serveStatic(req, res, pathname) {
    if (!pathname.startsWith('/examples/')) return false;
    let rel;
    try { rel = decodeURIComponent(pathname.slice('/examples/'.length)); } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return true;
    }
    const candidate = resolve(EXAMPLES_DIR, normalize(rel));
    if (candidate !== EXAMPLES_DIR && !candidate.startsWith(EXAMPLES_DIR + sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return true;
    }
    let filePath = candidate;
    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { Location: `${pathname}/` });
        res.end();
        return true;
      }
      filePath = join(filePath, 'index.html');
    }
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return true;
    }
    const body = readFileSync(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }

  const server = createServer((req, res) => {
    const pathname = pathOf(req);
    if (pathname === null) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }
    if (pathname === '/remote-info.json') {
      const body = JSON.stringify(infoPayload());
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (pathname === '/' || pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : PAGE_HTML);
      return;
    }
    if (pathname === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.flushHeaders?.();
      sseClients.add(res);
      res.write(`event: state\ndata: ${JSON.stringify({ info: metaPayload(), feed: lastFeed, tilt, dials: dialSnapshot(), activity: lastActivity })}\n\n`);
      req.on('close', () => sseClients.delete(res));
      return;
    }
    if (pathname === '/examples') {
      res.writeHead(301, { Location: '/examples/' });
      res.end();
      return;
    }
    if (serveStatic(req, res, pathname)) return;
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  });

  server.on('connection', (socket) => {
    rawSockets.add(socket);
    socket.on('close', () => rawSockets.delete(socket));
  });

  server.on('upgrade', (req, socket, head) => {
    // Node takes its own listener off an upgraded socket. Without one here a
    // board that reset while it was being turned away ended the process.
    socket.on('error', () => socket.destroy());
    if (pathOf(req) !== '/remote-ws') {
      socket.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }
    if (!originAllowed(req)) {
      // A board sees only a link that never opens, so its maker is told here.
      // The most used Arduino WebSocket library sends `Origin: file://` by
      // itself, and nothing at the board's end says that this was the reason
      // (61a-9's cold build). Once for each origin, since a board keeps asking.
      const origin = JSON.stringify(String(req.headers.origin).slice(0, 80));
      if (!originsTold.has(origin) && originsTold.size < 8) {
        originsTold.add(origin);
        say(`turned away a link that said Origin: ${origin}. A gadget that is not a browser must send no Origin. With the Arduino WebSockets library, call setExtraHeaders("X-Gadget: my-gadget") after begin(...)`);
      }
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Type: text/plain\r\nContent-Length: 18\r\nConnection: close\r\n\r\nNot from this show');
      return;
    }
    const upgrade = String(req.headers.upgrade ?? '').toLowerCase();
    const key = req.headers['sec-websocket-key'];
    const version = String(req.headers['sec-websocket-version'] ?? '');
    if (upgrade !== 'websocket' || typeof key !== 'string' || !key.trim() || version !== '13') {
      socket.end('HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      return;
    }

    const accept = createHash('sha1').update(`${key.trim()}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );

    let dev = null;
    let client;
    const deadline = setTimeout(() => {
      if (!dev) client.close(1000);
    }, HELLO_MS);
    deadline.unref?.();

    const onClose = () => {
      clearTimeout(deadline);
      allClients.delete(client);
      if (dev && socketsById.get(dev.id) === client) {
        socketsById.delete(dev.id);
        if (leaning === dev.id) {
          leaning = null;
          tilt = { x: 0, y: 0 };
          broadcastSse('hand', { type: 'tilt', x: 0, y: 0 });
        }
        broadcastSse('meta', metaPayload());
      }
    };

    const onMessage = (raw) => {
      if (!dev) {
        clearTimeout(deadline);
        let msg = null;
        try { msg = JSON.parse(raw); } catch { /* denied below */ }
        if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.type !== 'hello' || msg.role !== 'device') {
          return turnAway(client, 'hello');
        }
        if (!Number.isInteger(msg.v)) return turnAway(client, 'hello');
        if (msg.v !== LINK_VERSION) return turnAway(client, 'version');
        const said = readHello(msg);
        if (!said) return turnAway(client, 'hello');
        if (msg.pair === true && !msg.key) {
          if (socketsById.size >= DEVICES_MAX) return turnAway(client, 'full');
          const code = String(randomInt(0, 10_000)).padStart(4, '0');
          const id = freshId();
          const deviceKey = `device-${randomBytes(16).toString('hex')}`;
          const granted = maxMode === 'listen' ? 'listen' : said.wants;
          dev = { id, key: deviceKey, mode: granted, ...said };
          devices.set(id, dev);
          seq++;
          sendJson(client, { type: 'device-code', code });
          sendJson(client, { type: 'device-key', key: deviceKey });
          letIn(client, dev);
          lastActivity = `paired ${said.name} (${granted}, #${seq})`;
          return;
        }
        const found = byKey(msg.key);
        if (!found) return turnAway(client, 'key');
        const taken = socketsById.size - (socketsById.has(found.id) ? 1 : 0);
        if (taken >= DEVICES_MAX) return turnAway(client, 'full');
        found.name = said.name;
        found.wants = said.wants;
        found.made = said.made;
        dev = found;
        letIn(client, dev);
        return;
      }

      const pace = paceOf(dev.id);
      const tNow = Date.now();
      if (tNow - pace.heard.since >= 1000) {
        pace.heard.since = tNow;
        pace.heard.n = 0;
      }
      if (++pace.heard.n > FRAMES_PER_S) {
        client.terminate();
        return;
      }
      if (client.bufferedAmount > UNREAD_MAX) {
        client.terminate();
        return;
      }
      sendJson(client, handleMessage(dev, raw));
    };

    client = attachWebSocket(socket, head, { onMessage, onClose });
    allClients.add(client);
  });

  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(port, host, () => {
      server.removeListener('error', rejectListen);
      resolveListen();
    });
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const shownHost = host === '0.0.0.0' || host === '::' || host === '127.0.0.1' ? '127.0.0.1' : (host.includes(':') ? `[${host}]` : host);
  const url = `http://${shownHost}:${actualPort}/`;

  // Drift-compensated 20 Hz feed timer reading `now()` for the song clock.
  let feedTimer = null;
  let nextFeedWall = Date.now() + FEED_MS;
  const runFeed = () => {
    if (closed) return;
    const t = Math.max(0, Math.round(now() - startedAt));
    lastFeed = songAt(seed, t);
    const frame = { type: 'feed', ...lastFeed };
    broadcastGadget(frame);
    broadcastSse('feed', lastFeed);
    nextFeedWall += FEED_MS;
    const delay = Math.max(1, nextFeedWall - Date.now());
    if (Date.now() - nextFeedWall > 250) nextFeedWall = Date.now() + FEED_MS;
    feedTimer = setTimeout(runFeed, delay);
    feedTimer.unref?.();
  };
  feedTimer = setTimeout(runFeed, FEED_MS);
  feedTimer.unref?.();

  // Dedicated beat timer so beats fire right on the tempo without waiting for the next feed tick.
  let beatTimer = null;
  const runBeat = () => {
    if (closed) return;
    const elapsed = Math.max(0, now() - startedAt);
    if (elapsed >= nextBeatMs) {
      if (elapsed - nextBeatMs > 200) {
        beatN = Math.floor(elapsed / beatMs) + 1;
        nextBeatMs = Math.round(beatN * beatMs);
      } else {
        const beat = { type: 'beat', t: nextBeatMs, n: beatN };
        broadcastGadget(beat);
        broadcastSse('beat', beat);
        beatN++;
        nextBeatMs = Math.round(beatN * beatMs);
      }
    }
    const wait = Math.max(1, Math.min(nextBeatMs - Math.max(0, now() - startedAt), 250));
    beatTimer = setTimeout(runBeat, wait);
    beatTimer.unref?.();
  };
  beatTimer = setTimeout(runBeat, Math.max(1, Math.min(nextBeatMs, 250)));
  beatTimer.unref?.();

  const pingTimer = setInterval(() => {
    for (const client of allClients) {
      if (!client.isAlive) { client.terminate(); continue; }
      client.isAlive = false;
      client.sendPing();
    }
  }, PING_MS);
  pingTimer.unref?.();

  const close = () => new Promise((resolveClose) => {
    if (closed) return resolveClose();
    closed = true;
    clearTimeout(feedTimer);
    clearTimeout(beatTimer);
    clearInterval(pingTimer);
    if (glideTimer) { clearInterval(glideTimer); glideTimer = null; }
    for (const res of sseClients) {
      try { res.end(); } catch { /* closing */ }
    }
    sseClients.clear();
    for (const client of [...allClients]) client.terminate();
    for (const sock of [...rawSockets]) sock.destroy();
    server.close(() => resolveClose());
  });

  return { port: actualPort, url, close };
}

// ── CLI ───────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = { port: 3000, host: '127.0.0.1', seed: 7, mode: 'play' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`);
      return argv[++i];
    };
    if (a === '--port') opts.port = Number(next());
    else if (a === '--host') opts.host = next();
    else if (a === '--seed') {
      const raw = next();
      opts.seed = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
    } else if (a === '--mode') opts.mode = next();
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node kit/pretend.mjs [--port 3000] [--host 127.0.0.1] [--seed 7] [--mode play|listen]');
      process.exit(0);
    } else throw new Error(`unknown option: ${a}`);
  }
  if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) throw new Error(`invalid --port: ${opts.port}`);
  if (!MODES.has(opts.mode)) throw new Error(`invalid --mode: ${opts.mode} (use play or listen)`);
  return opts;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const running = await startPretend({ ...opts, say: (words) => console.log(words) });
  console.log(`pretend ChromaGlass listening on ${running.url} (host ${opts.host}, seed ${opts.seed}, mode ${opts.mode})`);
  const stop = () => {
    running.close().then(() => process.exit(0));
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
