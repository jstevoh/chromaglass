/**
 * Guests on the plate (PLAN 14m-guest, 36f).
 *
 * What was asked: a key to hand to somebody who is not running the show. A
 * singer's tablet, a second projectionist, or at a party the audience's own
 * phones through a QR code on a card, each of them able to put a hand in the
 * liquid and nothing more. Until this the show had one key for everybody, and
 * whoever held it held the whole desk: `patch` moves any setting, `preset`
 * changes the look under the performer, `action` clears the plate. Lending a
 * phone for one song meant lending the show.
 *
 * Why the rules are here, in the relay, and not on the guest's page: the page
 * runs on a stranger's phone, so it can only be polite. What reaches the
 * display is decided on this side of the socket, where the guest cannot edit
 * it. And it is a list of what passes, not of what is stopped: every gesture is
 * built again from the few numbers it may hold, so a field nobody thought of (a
 * `color` of any hex, a `wall`, a `turned`) never travels, and a message added
 * to the protocol next year is refused to guests until someone adds it here.
 *
 * What a guest may do is three hands: `drop`, `blow` and `finger`. A drop's dye
 * is a number into the palette's own bottles, never a colour, so a party cannot
 * paint outside the palette. `press`, `pour` and `tilt` are left out on
 * purpose: they are held (they need a release that a dropped phone never
 * sends), and they move the whole plate, not a spot on it.
 *
 * Where it lands is the performer's choice. A guest does not name a plate; the
 * relay writes in the one it was given, so two people play one show without
 * their hands in the same liquid (36f: a plate per performer).
 *
 * How hard is the Guests level, 0 to 1, multiplied into every amount. At 0 the
 * guests stay in the room with their hands off the plate, which is what a quiet
 * song wants: nobody has to scan the card again after it. The kill is `open:
 * false`: every guest is put out at once and the key is forgotten, and opening
 * again makes a new one, so a photograph of last night's card opens nothing.
 * It is off at every launch for the same reason, and is kept in no file.
 */
import { randomInt } from 'node:crypto';

/** The hands a guest has. Anything else from a guest is dropped. */
export const GUEST_HANDS = ['drop', 'blow', 'finger'];
/** How many guests at once: a party's worth, and what the plate can take at the rates below. */
export const GUESTS_MAX = 40;
/** From one address: a venue's Wi-Fi is one address through the tunnel, and it must leave room for the show's own phones (the relay holds an address to sixteen sockets). */
export const GUESTS_PER_ADDRESS = 12;
/** The highest plate a guest can be given; the display brings it down to the plates it has. */
export const GUEST_PLATE_MAX = 7;
/** A gesture is under two hundred bytes. A guest's frame past this is counted, never parsed. */
export const GUEST_FRAME_MAX = 1024;
/*
  The rates. A guest page sends a moving finger about twenty times a second,
  which is what one guest alone gets. More guests share what the plate is given
  in all (`ALL_RATE`), so forty phones are no harder on the solver than six. The
  share is among the hands moving now, not the phones in the room: split by the
  phones, one person playing while thirty-nine watched had 32 of their 182
  strokes land, and a tap a second mostly did nothing. Drops
  are held lower than strokes because each one adds dye that stays: sixteen a
  second between everybody is a busy plate, and more is a brown one.
*/
/** Gestures a second for one guest alone, and drops among them. */
export const GUEST_RATE = { gestures: 20, drops: 4 };
/** The same for every guest together. */
export const ALL_RATE = { gestures: 120, drops: 16 };
/*
  Raw frames, of any kind. The page never sends more than about twenty a
  second, so a socket that empties this is a script, and it is put out
  (`busy`) instead of parsed for ever. The burst allows a phone whose radio
  slept to hand over what it had queued.
*/
export const FRAME_RATE = 60;
export const FRAME_BURST = 120;
/** A hand still counts as moving this long after its last gesture, ms. */
const PLAYING_MS = 2000;
/** Two strokes closer than this are one touch, ms: the page sends every 55 while a finger moves. */
const SAME_TOUCH_MS = 300;
/*
  Wrong guest codes, a minute: from one address, and from everybody. They are
  counted apart from the show key's own (three, then five minutes shut out;
  remote-server.js), and shut out guests only. A wrong guest code is mostly
  last night's card, scanned after a restart has forgotten that code was ever
  good, and through one router or one tunnel three of those would have kept
  the performer's own phone out of the show. What guessing is worth is small
  and what it takes is long: at sixty a minute, eight digits last over two
  years, and the key lives an evening and opens three gestures.
*/
export const WRONG_GUESTS = { address: 12, all: 60 };
const WRONG_MS = 60_000;

/** Tokens that fill at `rate` a second and hold one second's worth, at least one. */
const bucket = (now, first) => {
  let tokens = first;
  let at = now();
  return {
    fill(rate, cap = Math.max(1, rate)) {
      const t = now();
      tokens = Math.min(cap, tokens + ((t - at) / 1000) * rate);
      at = t;
      return tokens >= 1;
    },
    take() { tokens -= 1; },
  };
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Strictly a number: `Number(null)` is 0, a corner of the plate nobody touched. */
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const mintEight = () => String(randomInt(10_000_000, 100_000_000));

/**
 * @param now     the clock, for the checks
 * @param mint    makes an eight-digit key
 * @param same    compares a given key with a held one, in constant time (the relay's `keyIs`)
 * @param taken   a key that must not be minted: the show's own
 */
export function createGuests({ now = () => performance.now(), mint = mintEight, same = (a, b) => a === b, taken = '' } = {}) {
  let key = null;
  let level = 1;
  /** The plate new guests are given. */
  let plate = 0;
  let seq = 0;
  /** socket → { id, plate, own, address, laptop, frames, gestures, drops, at, owed } */
  const inside = new Map();
  /*
    Keys that were good once. A guest whose page tries again after the kill is
    not guessing, and through a tunnel their address may be the whole room's:
    counted as wrong keys, three such phones would lock the show's own phones
    out for five minutes. They are told the guests are closed instead.
  */
  const retired = [];
  const all = { gestures: bucket(now, ALL_RATE.gestures), drops: bucket(now, ALL_RATE.drops) };

  /** Wrong codes this minute, by address and in all. Emptied each minute, so it cannot grow past the sixty. */
  const wrong = { since: now(), all: 0, by: new Map() };
  const wrongNow = () => {
    if (now() - wrong.since > WRONG_MS) { wrong.since = now(); wrong.all = 0; wrong.by.clear(); }
    return wrong;
  };

  const freshKey = () => {
    let k;
    do k = mint(); while (k === taken || retired.includes(k));
    return k;
  };
  const isPlate = (v) => Number.isInteger(v) && v >= 0 && v <= GUEST_PLATE_MAX;

  return {
    /** What the desk and the show's phones are told: the key too, since they draw the card. */
    message: () => ({
      type: 'guests', open: key !== null, key, level, plate,
      list: [...inside.values()].map((g) => ({ id: g.id, plate: g.plate })),
    }),

    /**
     * Open, close, the level, the plate. Returns whether anything changed, and
     * the sockets to put out (every guest, when it closed). A field that is not
     * what it should be is ignored, never read as a 0 or a false.
     */
    set(message) {
      let changed = false;
      let out = [];
      if (message.open === true && key === null) { key = freshKey(); changed = true; }
      if (message.open === false && key !== null) {
        retired.push(key);
        if (retired.length > 64) retired.shift();
        key = null;
        out = [...inside.keys()];
        inside.clear();
        changed = true;
      }
      if (isNum(message.level)) {
        const next = clamp(message.level, 0, 1);
        if (next !== level) { level = next; changed = true; }
      }
      if (isPlate(message.plate) && message.plate !== plate) {
        // The guests on the common plate move with it; one given a plate of
        // their own keeps it, which is why they were given it. That is
        // remembered, not read off the plate they are on: the common plate
        // passing through theirs would otherwise pick them up and carry them.
        for (const g of inside.values()) if (!g.own) g.plate = message.plate;
        plate = message.plate;
        changed = true;
      }
      return { changed, out };
    },

    /** One guest's own plate. */
    setPlate(message) {
      if (!isPlate(message.plate)) return false;
      const g = [...inside.values()].find((x) => x.id === message.id);
      if (!g) return false;
      g.own = true;
      if (g.plate === message.plate) return false;
      g.plate = message.plate;
      return true;
    },

    /**
     * 'ok', 'closed' (no guests now, or a key from before the last kill: not a
     * guess), 'wrong' (a guess, counted here), or 'busy' (too many of those
     * this minute, answered before the key is looked at, or a script would
     * still be told when it had found the right one). The laptop is not counted.
     */
    checkKey(given, address, laptop = false) {
      if (key === null) return 'closed';
      const w = wrongNow();
      const mine = w.by.get(address) ?? 0;
      if (!laptop && (mine >= WRONG_GUESTS.address || w.all >= WRONG_GUESTS.all)) return 'busy';
      if (same(given, key)) return 'ok';
      if (retired.includes(String(given ?? ''))) return 'closed';
      if (!laptop) { w.by.set(address, mine + 1); w.all++; }
      return 'wrong';
    },

    /** Lets a guest in and says who they are, or null when there is no room. The laptop's own tabs are not counted by address. */
    admit(socket, address, laptop = false) {
      if (inside.size >= GUESTS_MAX) return null;
      if (!laptop && [...inside.values()].filter((g) => !g.laptop && g.address === address).length >= GUESTS_PER_ADDRESS) return null;
      // Nothing in hand: leaving and coming back is not a way round the rate.
      // With one drop each, a phone rejoining twenty times a second landed 175
      // in ten seconds against the 40 it may have. A quarter of a second fills
      // the first one, before a thumb has reached the pad.
      inside.set(socket, {
        id: ++seq, plate, own: false, address, laptop,
        frames: bucket(now, FRAME_BURST), gestures: bucket(now, 0), drops: bucket(now, 0),
        at: -Infinity, owed: null,
      });
      return this.you(socket);
    },
    drop: (socket) => inside.delete(socket),

    /** What a guest is told of itself, for its page: no key, and nobody else. */
    you(socket) {
      const g = inside.get(socket);
      return g ? { type: 'guest-you', n: g.id, plate: g.plate, level } : null;
    },
    sockets: () => [...inside.keys()],

    /** Counts a raw frame before anything reads it. False: this socket is flooding, put it out. */
    frame(socket) {
      const g = inside.get(socket);
      if (!g) return true;
      if (!g.frames.fill(FRAME_RATE, FRAME_BURST)) return false;
      g.frames.take();
      return true;
    },

    /** A guest's message as the display may have it, or null. */
    gesture(socket, message) {
      const g = inside.get(socket);
      if (!g || !GUEST_HANDS.includes(message.type)) return null;
      const { type, x, y, amount, dx, dy, dye } = message;
      if (!isNum(x) || !isNum(y)) return null;
      const hard = clamp(isNum(amount) ? amount : 0.5, 0, 1) * level;
      if (hard <= 0) return null;
      const t = now();
      /*
        A stroke the rate holds back gives its travel to the next one of the
        same touch, as the page does with the moves between its own sends.
        Thrown away instead, a stir in a busy room came out weak and broken:
        with forty playing, 18% of each hand's travel reached the liquid.
      */
      const owed = type !== 'drop' && g.owed && t - g.owed.at < SAME_TOUCH_MS ? g.owed : { dx: 0, dy: 0 };
      const travel = (v, held) => clamp((isNum(v) ? clamp(v, -1, 1) : 0) + held, -1, 1);
      const mx = type === 'drop' ? 0 : travel(dx, owed.dx);
      const my = type === 'drop' ? 0 : travel(dy, owed.dy);
      g.owed = type === 'drop' ? null : { dx: mx, dy: my, at: t };
      g.at = t;
      let n = 0;
      for (const other of inside.values()) if (t - other.at < PLAYING_MS) n++;
      // Every bucket is asked before any is spent, so a drop held back by the
      // drops' rate does not use up a stroke.
      const share = (kind) => Math.min(GUEST_RATE[kind], ALL_RATE[kind] / n);
      const spend = [];
      for (const kind of type === 'drop' ? ['gestures', 'drops'] : ['gestures']) {
        if (!g[kind].fill(share(kind)) || !all[kind].fill(ALL_RATE[kind])) return null;
        spend.push(g[kind], all[kind]);
      }
      for (const b of spend) b.take();
      const out = { type: 'guest', guest: g.id, do: type, x: clamp(x, 0, 1), y: clamp(y, 0, 1), layer: g.plate, amount: hard };
      if (type === 'drop') {
        if (Number.isInteger(dye) && dye >= 0 && dye < 256) out.dye = dye;
      } else {
        out.dx = mx;
        out.dy = my;
        g.owed = { dx: 0, dy: 0, at: t };
      }
      return out;
    },
  };
}
