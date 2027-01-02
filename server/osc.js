/**
 * OSC, both ways: the reader and the address space the show takes in, and the
 * writer and the feed it sends out (PLAN.md 13.5-osc).
 *
 * The reader moved here whole from `remote-server.js` when OSC out arrived, so
 * that the two halves share one file and `npm run oscout` can read what the
 * writer wrote with the reader the show itself uses, as well as against bytes
 * written out by hand from the OSC 1.0 layout (a mistake made in both halves
 * of one codec would otherwise pass). Plain functions over buffers; the
 * sockets stay in the server.
 */

// ── In ─────────────────────────────────────────────────────────────────
// A small OSC 1.0 reader: address, type tags, int/float/string/blob/bool
// arguments, and bundles. Addresses (all under /chromaglass):
//   /setting/<key> <number>          a setting, e.g. /chromaglass/setting/audioImpact 0.8
//   /action/<name>                   seed clear drain lucky play pause automate-on|off
//                                    overlays-on|off seq-play|pause|next|prev|stop
//                                    preset-next|prev blackout-toggle record-toggle
//   /preset <id>  or  /preset/<id>   cue a preset by id
//   /blow x y [amount] [dx dy]       air at a point (0..1, y up)
//   /drop x y [amount]               dye at a point
//   /press x y [amount]              press the glass at a point
//   /wall/blow x y [amount] [dx dy]  same, in wall space (mapped by the display)
//   /wall/drop x y [amount]          same, in wall space
//   /wall/press x y [amount]         same, in wall space
//   /tilt x y                        rock the plate (-1..1)
//   /dye <#rrggbb>                   the dropper's colour
//
// A bundle's time tag is kept, as `time` in unix milliseconds on each message
// inside it (PLAN 54i-2b). A controller app that stamps its bundles (TouchOSC,
// Max's [udpsend] with timetags, a sequencer's OSC out) says when the hand
// moved, before the Wi-Fi and the OS queues added their jitter, so the display
// can lay the gesture on the same input-time line as MIDI and the phone remote
// (src/lib/inputStamp.ts) instead of on whenever the packet happened to land.
// The tag "immediately" (0 or 1 in the 64-bit field, OSC 1.0) adds no key, so
// a loose message and an immediate bundle read exactly as before. An inner
// bundle's own tag wins over the one it sits in; an immediate inner bundle
// inherits its parent's.
/** Seconds between the NTP epoch (1900-01-01) and the unix one (1970-01-01): RFC 5905 §6. */
export const NTP_UNIX_OFFSET_S = 2208988800;
/** An OSC/NTP time tag, seconds and 2^-32 fractions since 1900, in unix milliseconds; undefined for "immediately". */
export const oscTimeToUnixMs = (sec, frac) =>
  sec === 0 && frac <= 1 ? undefined : (sec - NTP_UNIX_OFFSET_S) * 1000 + (frac / 2 ** 32) * 1000;
/** Why a stamp older than this falls back to the receive time: the same bar as src/lib/inputStamp.ts's STAMP_TRUST_MS. */
export const OSC_STAMP_TRUST_MS = 1000;
/**
 * Where on the server's own clock (`performance.now()`) an OSC hand moved.
 * `time` is the bundle's tag in unix ms, `receivedAt` the server clock when
 * the datagram arrived and `unixNow` the wall clock then. The tag's age
 * (`unixNow - time`) is taken back from the receive time, so the two clocks
 * are compared only through a difference and the server's monotonic clock
 * stays the one the display maps from (src/lib/relayClock.ts). No tag, a tag
 * in the future (a sender asking for later, or a sender's clock ahead of
 * this Mac's: both are laid at once, as the reader always did) and a tag a
 * second or more old (a sender's clock behind, or a stale packet) give the
 * receive time: a wrong clock must never hold a hand back or drop it.
 */
export const oscHandAt = (time, receivedAt, unixNow) => {
  if (!Number.isFinite(time)) return receivedAt;
  const age = unixNow - time;
  return age >= 0 && age < OSC_STAMP_TRUST_MS ? receivedAt - age : receivedAt;
};
/**
 * How long to hold an OSC message before it is passed to the display, in ms
 * (PLAN 54i-2e). OSC 1.0 says a bundle whose time tag is ahead of now is
 * dispatched at that time, not on arrival: a sequencer or a Max patch that
 * schedules its bundles ahead sends them early on purpose, so the network's
 * wander lands inside the lead instead of on the beat. Until this the reader
 * laid such a bundle at once, a lead early, which for a patch scheduling
 * 100 ms ahead put every hit 100 ms before the music. So the server holds the
 * message for the tag's lead over the wall clock and then passes it on, and
 * the hand is stamped with the moment it was due (receive time + lead, on the
 * server's monotonic clock), which is the moment it is sent: to the display it
 * looks like a hand that just moved, and Input Delay adds its constant on top
 * exactly as for any other hand. Held here and not on the display because the
 * display's line (src/lib/inputStamp.ts) trusts no stamp in its future, and
 * holding there would make a scheduled hit wait for Input Delay's own bar.
 *
 * The same one-second bar as a tag's age: a lead of a second or more is a
 * sender whose clock is far ahead of this Mac's, not a schedule, and is laid at
 * once as before; so is no tag, an immediate one and a tag in the past. What a
 * bar cannot tell apart is a sender a little ahead (a phone whose clock runs
 * 40 ms fast): its hands are held 40 ms, the price of honouring the tag. The
 * owner's network's reading of that is in docs/plan/needs/54i-2e-osc-ahead-mbp.md.
 */
export const oscLeadOf = (time, unixNow) => {
  if (!Number.isFinite(time)) return 0;
  const lead = time - unixNow;
  return lead > 0 && lead < OSC_STAMP_TRUST_MS ? lead : 0;
};
/** Messages held for their time at once, at most: past it a new one is passed on at arrival, so a flood of scheduled packets cannot pile up here. */
export const OSC_HELD_MAX = 256;
/**
 * The line the held messages wait on, in the order they are due.
 *
 * Each held message used to have a `setTimeout` of its own, and they came out
 * shuffled. Node keeps a timer's length in whole milliseconds and lets timers
 * go by length, not by the moment they were asked for, and each message of a
 * bundle asked for a slightly shorter one than the message before it (the
 * clock had run on meanwhile), so a later message often fell into a shorter
 * list and went first. `npm run remotestamp` sends 256 in order: every one
 * arrived, none lost, and in every run some out of order, two of one bundle
 * among them. A bundle that sets a colour and then drops could so drop the
 * colour before it. So the messages wait in one array, one timer is armed for
 * its head, and what is due goes in the array's order.
 *
 * The order is the tag's, and among equal tags the order they came. Not the
 * order of `due`: that is the tag laid on this server's clock through a wall
 * clock read in whole milliseconds, so two datagrams with one tag come out up
 * to a millisecond apart either way. The timer is rounded up, so a message is
 * never sent before the moment it is stamped with (the display trusts no stamp
 * in its future, src/lib/inputStamp.ts).
 *
 * `hold(time, due, item)` takes a message due at `due` on `performance.now()`,
 * or answers false when `OSC_HELD_MAX` already wait and the caller must pass it
 * on itself. `holdAll(entries)` does the same for a whole bundle at once
 * (PLAN 54i-2e-straddle): it checks `line.length + entries.length > OSC_HELD_MAX`
 * before inserting any of them, so a bundle that straddles the cap is refused
 * whole and the caller sends all of it at arrival in written order, rather than
 * holding the first messages and letting the rest overtake them. Refusing the
 * bundle keeps `OSC_HELD_MAX` a hard ceiling even when one bundle is larger
 * than the space left (or larger than the cap itself).
 */
export const makeOscLine = (pass) => {
  const line = [];
  let timer = null;
  const arm = () => {
    clearTimeout(timer);
    timer = null;
    if (line.length === 0) return;
    timer = setTimeout(go, Math.max(1, Math.ceil(line[0].due - performance.now())));
    timer.unref?.();
  };
  const go = () => {
    const now = performance.now();
    try { while (line.length > 0 && line[0].due <= now) pass(line.shift().item); } finally { arm(); }
  };
  const holdAll = (entries) => {
    if (entries.length === 0) return true;
    if (line.length + entries.length > OSC_HELD_MAX) return false;
    let head = false;
    for (const { time, due, item } of entries) {
      let i = line.length;
      while (i > 0 && line[i - 1].time > time) i--;
      line.splice(i, 0, { time, due, item });
      if (i === 0) head = true;
    }
    if (head) arm();
    return true;
  };
  return {
    hold: (time, due, item) => holdAll([{ time, due, item }]),
    holdAll,
  };
};
export const readOsc = (buf, time) => {
  let off = 0;
  const str = () => {
    const end = buf.indexOf(0, off);
    const s = buf.toString('utf8', off, end < 0 ? buf.length : end);
    off = ((end < 0 ? buf.length : end) + 4) & ~3;
    return s;
  };
  if (buf.length >= 8 && buf.toString('utf8', 0, 7) === '#bundle') {
    const own = buf.length >= 16 ? oscTimeToUnixMs(buf.readUInt32BE(8), buf.readUInt32BE(12)) : undefined;
    const tag = own ?? time;
    off = 16;   // past "#bundle\0" and the time tag
    const out = [];
    while (off + 4 <= buf.length) {
      const size = buf.readInt32BE(off); off += 4;
      if (size <= 0 || off + size > buf.length) break;
      out.push(...readOsc(buf.subarray(off, off + size), tag)); off += size;
    }
    return out;
  }
  const address = str();
  if (!address.startsWith('/')) return [];
  const tags = off < buf.length && buf[off] === 44 ? str().slice(1) : '';
  const args = [];
  for (const t of tags) {
    if (t === 'f') { args.push(buf.readFloatBE(off)); off += 4; }
    else if (t === 'i') { args.push(buf.readInt32BE(off)); off += 4; }
    else if (t === 'd') { args.push(buf.readDoubleBE(off)); off += 8; }
    else if (t === 'h') { args.push(Number(buf.readBigInt64BE(off))); off += 8; }
    else if (t === 's' || t === 'S') args.push(str());
    else if (t === 'b') { const n = buf.readInt32BE(off); off += 4; args.push(buf.subarray(off, off + n)); off = (off + n + 3) & ~3; }
    else if (t === 'T') args.push(true);
    else if (t === 'F') args.push(false);
    else if (t === 'N') args.push(null);
    else if (t === 'I') args.push(Infinity);
    else if (t === 'c' || t === 'r' || t === 'm') { args.push(buf.readUInt32BE(off)); off += 4; }
    else if (t === 't') { off += 8; }
  }
  return [time === undefined ? { address, args } : { address, args, time }];
};

const finite = (s) => {
  const t = String(s ?? '').trim();
  if (!t) return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

const normalizeOscTarget = (raw) => {
  if (/^[a-zA-Z][a-zA-Z0-9_]*$/.test(raw)) {
    return { to: `/chromaglass/setting/${raw}`, settingKey: raw };
  }
  if (!raw.startsWith('/chromaglass/') || /\s/.test(raw)) return null;
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] !== 'chromaglass' || parts.length < 2) return null;
  const [, what, ...rest] = parts;
  if (what === 'setting' && rest.length === 1 && /^[a-zA-Z0-9_]+$/.test(rest[0])) {
    return { to: raw, settingKey: rest[0] };
  }
  if (what === 'action' && rest.length === 1 && /^[a-z-]+$/.test(rest[0])) {
    return { to: raw, settingKey: null };
  }
  if (what === 'preset' && (rest.length === 0 || (rest.length === 1 && /^[a-zA-Z0-9_-]+$/.test(rest[0])))) {
    return { to: raw, settingKey: null };
  }
  if (['blow', 'drop', 'press', 'tilt', 'dye'].includes(what) && rest.length === 0) {
    return { to: raw, settingKey: null };
  }
  if (what === 'wall' && rest.length === 1 && ['blow', 'drop', 'press'].includes(rest[0])) {
    return { to: raw, settingKey: null };
  }
  return null;
};

/**
 * Addresses and ranges mapped onto ChromaGlass's OSC space (`OSC_IN`, PLAN 34a-7i).
 *
 * Resolume, TouchOSC and other VJ apps send their own addresses (such as
 * `/composition/layers/1/video/opacity`) and usually 0..1 sliders, while
 * settings like `globalSpeed` (0..0.3) and `macroZoom` (1..16) do not run 0..1.
 * Like `ARTNET_IN` in `artnet.js`, each comma-separated entry maps an incoming
 * address onto a ChromaGlass target (a setting key shorthand or a
 * `/chromaglass/...` address) and optionally scales a numeric argument from
 * `inLo..inHi` (default `0..1`) onto `outLo..outHi`:
 *
 *   `/composition/layers/1/video/opacity:audioImpact`
 *   `/composition/layers/1/video/opacity:globalSpeed:0:0.3`
 *   `/composition/layers/1/video/opacity:/chromaglass/setting/globalSpeed:0:0.3`
 *   `/composition/deck1/col1/connect:/chromaglass/preset/galaxy`
 *   `/chromaglass/setting/globalSpeed:0:0.3`
 *   `/1/fader1:macroZoom:1:16:0:100`
 *
 * Entries from `/chromaglass/out/...`, unrecognised targets, non-setting targets
 * given a range, or degenerate input ranges (`inLo === inHi`) are dropped.
 */
export function parseOscInMap(spec) {
  const map = new Map();
  for (const part of String(spec ?? '').split(',')) {
    const bits = part.trim().split(':').map((b) => b.trim());
    if (bits.length < 2 || bits.length > 6) continue;
    const from = bits[0];
    if (!from.startsWith('/') || /\s/.test(from)) continue;
    if (from === '/chromaglass/out' || from.startsWith('/chromaglass/out/')) continue;
    // 3- and 5-field entries scale our own `/chromaglass/setting/<key>` address
    // directly (`<from>:<outLo>:<outHi>[:<inLo>:<inHi>]`).
    const selfScaled = bits.length === 3 || bits.length === 5;
    const target = normalizeOscTarget(selfScaled ? from : bits[1]);
    if (!target) continue;
    let range = null;
    if (bits.length >= 3) {
      if (!target.settingKey) continue;
      const offset = selfScaled ? 1 : 2;
      const outLo = finite(bits[offset]);
      const outHi = finite(bits[offset + 1]);
      const hasIn = bits.length === offset + 4;
      const inLo = hasIn ? finite(bits[offset + 2]) : 0;
      const inHi = hasIn ? finite(bits[offset + 3]) : 1;
      if (![outLo, outHi, inLo, inHi].every(Number.isFinite) || inLo === inHi) continue;
      range = { outLo, outHi, inLo, inHi };
    }
    map.set(from, { to: target.to, settingKey: target.settingKey, range });
  }
  return map;
}

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? (v ? 1 : 0) : d);
// Build one of the three plate/wall hand messages (PLAN 8-draw-a-3). Keeping
// `wall` absent on the plain addresses preserves the old plate-point contract
// bit for bit; setting `wall: true` lets the display's `onWall` map the point
// (and turn a blow's lean) through the camera and dish rotation.
const oscHandMessage = (kind, args, wall) => {
  const base = {
    type: kind,
    x: num(args[0], 0.5),
    y: num(args[1], 0.5),
    layer: 0,
    amount: num(args[2], 0.5),
    ...(kind === 'blow' && args.length >= 5 ? { dx: num(args[3]), dy: num(args[4]) } : {}),
  };
  return wall ? { ...base, wall: true } : base;
};
export const oscToMessage = ({ address, args = [] }, inMap = null) => {
  const mapped = inMap instanceof Map ? inMap.get(address) : undefined;
  if (mapped?.range) {
    if (args.length === 0) return null;
    const a = args[0];
    const raw = typeof a === 'string'
      ? (a === 'true' ? 1 : a === 'false' ? 0 : (a.trim() === '' ? NaN : Number(a)))
      : typeof a === 'boolean' ? (a ? 1 : 0) : a;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
    const { outLo, outHi, inLo, inHi } = mapped.range;
    const t = Math.max(0, Math.min(1, (raw - inLo) / (inHi - inLo)));
    return { type: 'patch', settings: { [mapped.settingKey]: outLo + t * (outHi - outLo) } };
  }
  const target = mapped ? mapped.to : address;
  const parts = target.split('/').filter(Boolean);
  if (parts[0] !== 'chromaglass' || parts.length < 2) return null;
  const [, what, ...rest] = parts;
  switch (what) {
    case 'setting': {
      const key = rest[0];
      if (!key || !/^[a-zA-Z0-9_]+$/.test(key) || args.length === 0) return null;
      const v = typeof args[0] === 'string' ? (args[0] === 'true' ? true : args[0] === 'false' ? false : Number(args[0])) : typeof args[0] === 'boolean' ? args[0] : num(args[0]);
      if (typeof v === 'number' && !Number.isFinite(v)) return null;
      return { type: 'patch', settings: { [key]: v } };
    }
    case 'action': {
      const name = rest[0] ?? (typeof args[0] === 'string' ? args[0] : null);
      return name && /^[a-z-]+$/.test(name) && num(args[0], 1) !== 0 ? { type: 'action', action: name } : null;
    }
    case 'preset': {
      // A button bound to /chromaglass/preset/<id> sends 1 on its press and 0
      // on its release (Resolume, TouchOSC), as it does to an action; the
      // release cued the preset a second time, clearing and reseeding a plate
      // that had just been seeded (found writing docs/osc.md, PLAN 13.4).
      const id = rest[0] ?? (typeof args[0] === 'string' ? args[0] : null);
      return id && /^[a-zA-Z0-9_-]+$/.test(id) && (rest[0] === undefined || num(args[0], 1) !== 0) ? { type: 'preset', presetId: id } : null;
    }
    case 'blow':
    case 'drop':
    case 'press': return oscHandMessage(what, args, false);
    case 'wall': {
      const hand = rest[0];
      return rest.length === 1 && (hand === 'blow' || hand === 'drop' || hand === 'press')
        ? oscHandMessage(hand, args, true)
        : null;
    }
    case 'tilt': return { type: 'tilt', x: Math.max(-1, Math.min(1, num(args[0]))), y: Math.max(-1, Math.min(1, num(args[1]))) };
    case 'dye': return typeof args[0] === 'string' && /^#?[0-9a-fA-F]{6}$/.test(args[0]) ? { type: 'dye', color: args[0].startsWith('#') ? args[0] : `#${args[0]}` } : null;
    default: return null;
  }
};

// ── Out ────────────────────────────────────────────────────────────────
//
// What a VJ app's effects can follow: the plate's colour, what the ear hears
// and the beat, so a Resolume layer's hue can sit on the dye and a strobe can
// land on the kick the plate itself pressed on. Every address is under
// /chromaglass/out/, which the reader above refuses (its switch has no "out"),
// so an app that echoes everything it is sent back to the show's own OSC port
// cannot drive the show with its own feed.
//
// One float per address, not a list: Resolume's shortcuts, VDMX's data sources
// and TouchOSC each map one address to one value, and a list of three reaches
// them as its first number only. TouchDesigner and Max take singles as well.
//
//   /chromaglass/out/colour/red|green|blue    0..1, the plate's mean colour, each layer weighted by how full it is
//   /chromaglass/out/colour/hue               0..1, the same colour's hue (0 red, 1/3 green, 2/3 blue)
//   /chromaglass/out/colour/brightness        0..1, its brightest channel
//   /chromaglass/out/layer/<n>/red|green|blue|fill   each layer, n from 1
//   /chromaglass/out/master                   0..1, the room's dimmer the rig gets (0 in a blackout)
//   /chromaglass/out/sound/<name>             0..1, level kick bass snare hats note: the ear's fast readings
//   /chromaglass/out/band/<n>                 0..1, the ear's bands low to high, n from 1
//   /chromaglass/out/bpm                      the beat clock's tempo, bpm (0 before it has one)
//   /chromaglass/out/motion/speed|turning|drift-x|drift-y   how the liquid moves (docs/link.md), sent while present
//   /chromaglass/out/beat                     1 on each beat the plate presses on, 0 the next feed: a button press and release

const pad4 = (n) => (n + 4) & ~3;   // a string's bytes plus its NUL, to a multiple of four

/**
 * One OSC message: an address and its arguments, each a float (`f`) unless it
 * is a whole number marked `{ i: n }` or a string. Floats are 32-bit, the type
 * every receiver reads; a double ('d') is one Resolume drops.
 */
export function encodeOsc(address, args = []) {
  const str = (t) => { const bytes = Buffer.from(t, 'utf8'); const b = Buffer.alloc(pad4(bytes.length)); bytes.copy(b); return b; };
  const int = (a) => typeof a === 'object' && a !== null && 'i' in a;
  const parts = [str(address), str(`,${args.map((a) => (typeof a === 'string' ? 's' : int(a) ? 'i' : 'f')).join('')}`)];
  for (const a of args) {
    if (typeof a === 'string') { parts.push(str(a)); continue; }
    const b = Buffer.alloc(4);
    if (int(a)) b.writeInt32BE(a.i | 0);
    else b.writeFloatBE(Number.isFinite(a) ? a : 0);
    parts.push(b);
  }
  return Buffer.concat(parts);
}

/**
 * Messages, `[address, args]` each, as one bundle with the time tag
 * "immediately" (1): a receiver acts on them as they arrive, as on loose
 * messages, but the network carries one datagram.
 */
export function encodeBundle(messages) {
  const parts = [Buffer.from('#bundle\0', 'latin1'), Buffer.from([0, 0, 0, 0, 0, 0, 0, 1])];
  for (const [address, args] of messages) {
    const m = encodeOsc(address, args);
    const size = Buffer.alloc(4);
    size.writeInt32BE(m.length);
    parts.push(size, m);
  }
  return Buffer.concat(parts);
}

/** Resolume's default OSC input port, and this Mac: where OSC out goes until the operator names somewhere else. */
export const OSC_OUT_DEFAULT = '127.0.0.1:7000';

/**
 * Where OSC out goes, from "host:port": an IPv4 address (a broadcast one too,
 * 192.168.1.255, for every VJ machine on the network) or `localhost`, and a
 * port from 1 to 65535. Anything else is null, so a typo in Settings is
 * refused and said, never a stream of packets to port NaN. Names other than
 * localhost are refused rather than looked up: a lookup that hangs at a venue
 * with no DNS would hold the feed, and VJ apps are found by address.
 */
export function oscOutTarget(text) {
  const m = /^\s*(localhost|\d{1,3}(?:\.\d{1,3}){3})\s*:\s*(\d{1,5})\s*$/.exec(String(text ?? ''));
  if (!m) return null;
  const host = m[1] === 'localhost' ? '127.0.0.1' : m[1];
  if (host.split('.').some((o) => Number(o) > 255)) return null;
  const port = Number(m[2]);
  return port >= 1 && port <= 65535 ? { host, port } : null;
}

const unit = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const rgbOf = (hex) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex ?? ''));
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : [0, 0, 0];
};
const hueOf = (r, g, b) => {
  const hi = Math.max(r, g, b);
  const d = hi - Math.min(r, g, b);
  if (d <= 0) return 0;
  const h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return ((h / 6) + 1) % 1;
};
export const SOUND_OUT = ['level', 'kick', 'bass', 'snare', 'hats', 'note'];

/**
 * The feed's messages for one report from the page: `{ layers, master, sound,
 * bands, bpm }` as the page's `lights` message carries them. Pure, so the
 * check reads exactly what the socket would send. The plate's colour is each
 * layer's mean weighted by its fill: an empty layer's colour is whatever it
 * last held, and the room should not take on a colour the glass no longer has.
 */
export function feedMessages(feed) {
  const out = [];
  const layers = Array.isArray(feed?.layers) ? feed.layers.slice(0, 8) : [];
  let r = 0, g = 0, b = 0, w = 0;
  layers.forEach((l, i) => {
    const [lr, lg, lb] = rgbOf(l?.colour);
    const fill = unit(l?.fill);
    const n = i + 1;
    out.push([`/chromaglass/out/layer/${n}/red`, [lr]], [`/chromaglass/out/layer/${n}/green`, [lg]],
      [`/chromaglass/out/layer/${n}/blue`, [lb]], [`/chromaglass/out/layer/${n}/fill`, [fill]]);
    r += lr * fill; g += lg * fill; b += lb * fill; w += fill;
  });
  if (layers.length) {
    if (w > 0) { r /= w; g /= w; b /= w; }
    out.push(['/chromaglass/out/colour/red', [r]], ['/chromaglass/out/colour/green', [g]], ['/chromaglass/out/colour/blue', [b]],
      ['/chromaglass/out/colour/hue', [hueOf(r, g, b)]], ['/chromaglass/out/colour/brightness', [Math.max(r, g, b)]]);
  }
  out.push(['/chromaglass/out/master', [unit(feed?.master)]]);
  const sound = feed?.sound && typeof feed.sound === 'object' ? feed.sound : null;
  if (sound) for (const name of SOUND_OUT) out.push([`/chromaglass/out/sound/${name}`, [unit(sound[name])]]);
  if (Array.isArray(feed?.bands)) feed.bands.slice(0, 32).forEach((v, i) => out.push([`/chromaglass/out/band/${i + 1}`, [unit(v)]]));
  const bpm = typeof feed?.bpm === 'number' && Number.isFinite(feed.bpm) ? Math.max(0, Math.min(400, feed.bpm)) : 0;
  out.push(['/chromaglass/out/bpm', [bpm]]);
  const motion = feed?.motion && typeof feed.motion === 'object' ? feed.motion : null;
  if (motion) {
    const finiteOr0 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    out.push(
      ['/chromaglass/out/motion/speed', [finiteOr0(motion.speed)]],
      ['/chromaglass/out/motion/turning', [finiteOr0(motion.turning)]],
      ['/chromaglass/out/motion/drift-x', [finiteOr0(motion.driftX)]],
      ['/chromaglass/out/motion/drift-y', [finiteOr0(motion.driftY)]],
    );
  }
  return out;
}
