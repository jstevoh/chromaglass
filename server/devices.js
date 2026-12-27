/**
 * The gadgets at a show (PLAN 61a-2, docs/link.md): who is let in, and what
 * each may do. A LED strip, a floor of pads, a lamp someone's daughter built:
 * things other people make, on the show's own Wi-Fi, that ask to join.
 *
 * What a gadget may *say* once it is in is `deviceGuard.js`. This file is the
 * door: the switch, the four digits, the keys, and which socket is which
 * gadget. It never sends anything itself; each answer is handed back to
 * `remote-server.js`, which owns the sockets.
 *
 * How a gadget joins is how a TV does (`tv-pairing.js` says why the relay
 * picks the digits and why each gets a key of its own), with four differences
 * that come from a gadget being able to touch the plate and from there being
 * many of them, made by strangers:
 *
 *  - Off until the performer turns gadgets on. A TV only watches.
 *  - The performer gives it `listen` or `play`, and can change it. What the
 *    gadget said it wants is only shown beside its name: a hello never raises
 *    a mode, the second time no more than the first.
 *  - A gadget on the laptop itself pairs like any other. The show key is not
 *    asked of the laptop's own page, but a script somebody downloaded is not
 *    the performer.
 *  - One is forgotten at a time, by name, since a gadget sold on or lent out
 *    is no reason to pair the others again.
 *
 * An unknown key is told so and is not counted as a wrong guess, as a TV's is
 * not: it is 128 random bits, and a gadget that was forgotten but still
 * plugged in tries every few seconds for ever. Counting it would lock out the
 * whole venue, which is one address behind one router, and with it the
 * performer's own phone.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { chmodSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

/** The version of the link this show speaks. */
export const LINK_VERSION = 1;
/** Gadgets connected at once. */
export const DEVICES_MAX = 16;
/** Asks waiting for the performer at once, over every address. */
export const ASKS_MAX = 4;
/** How long an ask waits for the performer. */
export const ASK_MS = 2 * 60_000;
/** Asks one address may give up on in a minute. Each puts new digits on the performer's screen, and a script that asked and hung up in a loop made 1,700 a second of them. */
export const GIVEN_UP_MAX = 10;
/** A gadget's key: never mistaken for the show's eight digits or a TV's. */
export const DEVICE_KEY = /^device-[0-9a-f]{32}$/;
const MODES = new Set(['listen', 'play']);

/** What a gadget that is turned away is told (docs/link.md, "When it is turned away"). `retryMs` is when to ask again. */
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
export const deniedMessage = (reason, more = {}) => ({ type: 'denied', reason, ...DENIED[reason], ...more });

/*
  Letters a screen does not draw, or that turn the ones around them about:
  control characters, zero-width ones, and the marks that make text run
  backwards. The performer decides by reading a name beside four digits, so a
  name that reads as another one is the one thing it must not be able to do.
*/
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202f\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\uffff]/g;
const plain = (v) => (typeof v === 'string' ? v.slice(0, 20_000).replace(UNSEEN, ' ').trim() : '');
const letters = (s) => [...s];

/*
  Who made it, for the performer to read (docs/link.md, "Who made it"). Long
  prose is cut; an id, a version or a maker's code too long to be one is left
  out whole, because half an id is somebody else's.
*/
const MADE = { id: [80, false], version: [20, false], by: [80, true], about: [400, true], maker: [500, false], terms: [4000, true] };
const madeBy = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const made = {};
  for (const [field, [most, cut]] of Object.entries(MADE)) {
    if (!Object.prototype.hasOwnProperty.call(raw, field)) continue;
    const text = plain(raw[field]);
    if (!text || (field === 'id' && !/^[a-z0-9.-]+$/.test(text))) continue;
    if (letters(text).length <= most) made[field] = text;
    else if (cut) made[field] = letters(text).slice(0, most).join('');
  }
  return Object.keys(made).length ? made : undefined;
};

/** The parts of a hello a show keeps, or null when it is not one. Anything else in it is ignored. */
export function readHello(message) {
  const name = plain(message.name);
  const long = letters(name).length;
  if (long < 1 || long > 40 || !MODES.has(message.wants)) return null;
  return { name, wants: message.wants, made: madeBy(message.made) };
}

const digest = (s) => createHash('sha256').update(String(s)).digest();

/**
 * `file` keeps the switch and the paired gadgets between launches (null: this
 * launch only).
 */
export function createDevices({ file = null, now = Date.now } = {}) {
  const store = { on: false, devices: [] };
  try {
    const kept = JSON.parse(readFileSync(file, 'utf8'));
    store.on = kept?.on === true;
    const seen = new Set();
    for (const d of Array.isArray(kept?.devices) ? kept.devices : []) {
      const said = d && typeof d === 'object' ? readHello(d) : null;
      if (!said || !DEVICE_KEY.test(d.key) || typeof d.id !== 'string' || !/^[a-z0-9]{4,8}$/.test(d.id) || seen.has(d.id)) continue;
      seen.add(d.id);
      // A mode the file does not name plainly is the lesser one.
      store.devices.push({ id: d.id, key: d.key, mode: d.mode === 'play' ? 'play' : 'listen', at: d.at, ...said });
    }
  } catch { /* none yet */ }
  const save = () => {
    if (!file) return;
    try {
      // Beside, then over: a laptop that loses power half way through a write keeps the gadgets it had.
      writeFileSync(`${file}.new`, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
      chmodSync(`${file}.new`, 0o600);
      renameSync(`${file}.new`, file);
    } catch { /* read-only: this launch only */ }
  };

  /** ask id → { socket, code, address, at, name, wants, made } */
  const asks = new Map();
  /** device id → its socket. One each: a gadget back on a new socket takes the old one's place. */
  const sockets = new Map();
  let seq = 0;
  /** network address → when each ask it did not wait for was dropped, over the last minute. */
  const givenUp = new Map();
  const lately = (address) => (givenUp.get(address) ?? []).filter((t) => now() - t < 60_000);
  const gaveUp = ({ address }) => { if (address) givenUp.set(address, [...lately(address), now()]); };

  const freshCode = () => {
    const taken = new Set([...asks.values()].map((a) => a.code));
    for (;;) {
      const c = String(randomInt(0, 10_000)).padStart(4, '0');
      if (!taken.has(c)) return c;
    }
  };
  const freshId = () => {
    for (;;) {
      const id = Array.from({ length: 4 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[randomInt(0, 32)]).join('');
      if (!store.devices.some((d) => d.id === id)) return id;
    }
  };
  const byId = (id) => store.devices.find((d) => d.id === id) ?? null;
  const idOf = (socket) => { for (const [id, s] of sockets) if (s === socket) return id; return null; };

  return {
    on: () => store.on,
    /** The switch, remembered. False when it already stood there. */
    setOn(on) {
      if (store.on === on) return false;
      store.on = on;
      save();
      return true;
    },
    /** The gadget a key belongs to, or null. Compared by digest, as the show key is. */
    byKey(key) {
      if (typeof key !== 'string' || !DEVICE_KEY.test(key)) return null;
      const d = digest(key);
      return store.devices.find((k) => timingSafeEqual(digest(k.key), d)) ?? null;
    },
    byId,
    /** Whether a gadget has no place: `id` is one coming back, which takes its own. */
    full: (id) => (id === undefined ? sockets.size + asks.size : sockets.size - (sockets.has(id) ? 1 : 0)) >= DEVICES_MAX,
    /**
     * A gadget asks to be let in. `{ id, code }`, or `{ busy: true }`. A second
     * ask from one network address replaces its first, a board that was reset,
     * and `replaced` is the socket to close. Not from the laptop, where two
     * asks at once are two gadgets.
     */
    ask(socket, address, laptop, said) {
      let replaced = null;
      if (!laptop) for (const [id, a] of asks) if (a.address === address) { replaced = a.socket; asks.delete(id); gaveUp(a); }
      if (asks.size >= ASKS_MAX || (!laptop && lately(address).length >= GIVEN_UP_MAX)) return { busy: true, replaced };
      const id = `a${++seq}`;
      const code = freshCode();
      asks.set(id, { ...said, socket, code, address: laptop ? null : address, at: now() });
      return { id, code, replaced };
    },
    /** The asks older than ASK_MS, removed and handed back to be closed. */
    expire() {
      for (const address of givenUp.keys()) if (!lately(address).length) givenUp.delete(address);
      const old = [];
      for (const [id, a] of asks) if (now() - a.at > ASK_MS) { old.push(a.socket); asks.delete(id); }
      return old;
    },
    /** Every ask, removed: the switch went off. */
    endAsks() {
      const all = [...asks.values()].map((a) => a.socket);
      asks.clear();
      return all;
    },
    /** The performer let it in: its socket and the gadget, key and all, saved. Null when the ask is gone or the mode is not one. */
    allow(askId, mode) {
      const a = asks.get(askId);
      if (!a || !MODES.has(mode)) return null;
      asks.delete(askId);
      const device = { id: freshId(), key: `device-${randomBytes(16).toString('hex')}`, name: a.name, wants: a.wants, made: a.made, mode, at: new Date(now()).toISOString() };
      store.devices.push(device);
      save();
      return { socket: a.socket, device };
    },
    /** The performer said no: the socket, and the address it asked from (null for the laptop). */
    refuse(askId) {
      const a = asks.get(askId);
      if (!a) return null;
      asks.delete(askId);
      return { socket: a.socket, address: a.address };
    },
    /** What the gadget says of itself now, which a new sketch on the same board changes. Its mode is not among it. */
    describe(id, said) {
      const d = byId(id);
      if (!d || JSON.stringify([d.name, d.wants, d.made]) === JSON.stringify([said.name, said.wants, said.made])) return;
      Object.assign(d, said);
      save();
    },
    /** It is in, on this socket. The one it had before, still open, or null. */
    connect(id, socket) {
      const old = sockets.get(id) ?? null;
      sockets.set(id, socket);
      return old;
    },
    idOf,
    socketOf: (id) => sockets.get(id) ?? null,
    connected: () => [...sockets.keys()],
    /** A socket has gone: the id of the gadget it was, true if it was only asking, or null. */
    drop(socket) {
      for (const [id, a] of asks) if (a.socket === socket) { asks.delete(id); gaveUp(a); return true; }
      const id = idOf(socket);
      if (id) sockets.delete(id);
      return id;
    },
    /** Change what one may do. The gadget, or null when nothing changed. */
    setMode(id, mode) {
      const d = byId(id);
      if (!d || !MODES.has(mode) || d.mode === mode) return null;
      d.mode = mode;
      save();
      return d;
    },
    /** Its key stops working at once. False when there is no such gadget. */
    forget(id) {
      const i = store.devices.findIndex((d) => d.id === id);
      if (i < 0) return false;
      store.devices.splice(i, 1);
      save();
      return true;
    },
    /** What the laptop's page draws. Never a key. */
    list: () => ({
      type: 'device-list',
      on: store.on,
      asks: [...asks].map(([id, { code, name, wants, made }]) => ({ id, code, name, wants, made })),
      devices: store.devices.map(({ id, name, mode, wants, made }) => ({ id, name, mode, wants, made, connected: sockets.has(id) })),
    }),
  };
}
