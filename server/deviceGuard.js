/**
 * What a gadget may say to the show, and what it is told back (PLAN 61a-2,
 * docs/link.md, "What it can send"). The door is `devices.js`; this is the
 * hand on the other side of it.
 *
 * Four things hold here, whatever the gadget is:
 *
 *  - It is answered every time, in order, with why when the answer is no. A
 *    gadget is somebody's first program as often as not, and one that is
 *    ignored in silence cannot be put right.
 *  - It names what it may touch from a list, and the list is the app's own
 *    dials with the room's taken out (`device-dials.json`). The room's (the
 *    level of the lights, the projector's corners, blackout) are refused in
 *    the words an unknown name is, so a gadget is not told that they exist.
 *  - A message is rebuilt from the fields the contract has and never passed
 *    on, so what else was in it reaches nothing.
 *  - The performer's hand wins. That, the glides and the look gap are the
 *    assistant's guard (`assistant.js`, `dials`), because there is one plate
 *    and one hand on it whoever else is asking.
 *
 * A refusal does nothing and costs nothing: it is not counted against the
 * pace. So the order things are looked at in is part of the contract, what is
 * wrong with the message before whether it is the time for it.
 */
import { readFileSync } from 'node:fs';
import { GESTURES_PER_S, GLIDE_DEFAULT_S, HAND_MS, LOOK_GAP_MS, PATCHES_PER_S } from './assistant.js';

/** Every dial a gadget may turn: `{ min, max, step? }`. Made by the build from the app's table (scripts/assistantSettingsTable.mjs). */
const DIALS = new Map(Object.entries(JSON.parse(readFileSync(new URL('./device-dials.json', import.meta.url), 'utf8'))));
const DIALS_AT_ONCE = 32;
/** Messages a second of any kind, far above the paces: past it the link is ended. */
const FRAMES_PER_S = 1000;
/** How long after the last gadget has gone the page still says how it is: the longest glide, and the time a hand is held (src/lib/gadgetsHeard.ts). */
export const GADGET_LINGER_MS = 40_000;

/** What a gadget is told of the show's pace when it is let in. */
export const DEVICE_PACE = { feedHz: 20, dialsPerSecond: PATCHES_PER_S, gesturesPerSecond: GESTURES_PER_S, lookEverySeconds: LOOK_GAP_MS / 1000 };

/** Each hand's fields besides its place. `tilt` and `dye` have no place on the picture. */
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
const ACTIONS = new Map([['go', 'go'], ['play', 'seq-play'], ['pause', 'seq-pause'], ['next', 'seq-next'], ['previous', 'seq-prev'], ['stop', 'seq-stop']]);
const LOOKS = new Set(['go', 'next', 'previous']);

const number = (v) => typeof v === 'number' && Number.isFinite(v);
const within = (v, lo, hi) => number(v) && v >= lo && v <= hi;
const hold = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Where a dial really stops: inside its travel and on one of its steps, as the desk's own fader does (`onStep`, src/lib/deskPins.ts). */
const settle = ({ min, max, step }, v) => {
  const inside = hold(v, min, max);
  return step ? hold(Number((min + Math.round((inside - min) / step) * step).toFixed(6)), min, max) : inside;
};

/**
 * `dials` is the assistant's guard's (`createAssistantGuard().dials`), `send`
 * puts a message on the display's page, and `showing` says whether there is
 * one.
 */
export function createDeviceGuard({ dials, send, showing, now = Date.now }) {
  /*
    device id → when it was last let turn a dial, or lay a hand. By gadget and
    not by socket, so hanging up and calling again does not start a new second.
  */
  const paces = new Map();
  const paceOf = (id) => {
    if (!paces.has(id)) paces.set(id, { dial: [], hand: [], heard: { since: -Infinity, n: 0 } });
    return paces.get(id);
  };
  const free = (list, most) => {
    const t = now();
    while (list.length && t - list[0] >= 1000) list.shift();
    return list.length < most;
  };
  /** The gadget whose tilt the plate stands at, if it is one's: the last to tilt it, not every one that ever did. */
  let leaning = null;

  /** A value from the wire, to be said back in a refusal. `String()` of an object calls what is inside it, and one with a `toString` of its own, or nested a hundred thousand deep, throws: a gadget that only listened could take the show server down with it. */
  const word = (v) => (v !== null && typeof v === 'object' ? '?' : String(v));

  const no = (reason, words) => ({ ok: false, reason, words });
  const tooFast = (kind) => no('pace', kind === 'dial' ? `too fast: at most ${PATCHES_PER_S} setting changes a second` : `too fast: at most ${GESTURES_PER_S} gestures a second`);
  const noPlate = () => (showing() && dials.known() ? null : no('plate', 'no plate is open on the laptop'));

  /** What is wrong with the names, before the values: shared by `dial` and `read`. */
  const badNames = (names) => {
    if (names.length > DIALS_AT_ONCE) return no('many', `at most ${DIALS_AT_ONCE} dials in one message`);
    const unknown = names.filter((k) => !DIALS.has(k));
    if (unknown.length) return no('dials', `not dials a gadget can turn: ${unknown.join(', ')}`);
    return names.length ? null : no('empty', 'no dials named');
  };
  /** A dial in the table the page on the laptop does not have: an older page, still open after an update. */
  const notHere = (names) => {
    const unknown = names.filter((k) => !dials.has(k));
    return unknown.length ? no('dials', `not dials a gadget can turn: ${unknown.join(', ')}`) : null;
  };

  function dial(id, m) {
    const asked = m.dials && typeof m.dials === 'object' && !Array.isArray(m.dials) ? m.dials : {};
    const names = Object.keys(asked);
    const wrong = names.filter((k) => !number(asked[k]));
    const bad = badNames(names) ?? (wrong.length ? no('number', `a dial takes a number: ${wrong.join(', ')}`) : null);
    if (bad) return bad;
    const { dial: recent } = paceOf(id);
    if (!free(recent, PATCHES_PER_S)) return tooFast('dial');
    const held = dials.held(names);
    if (held.length) return no('hand', `the performer moved ${held.join(', ')} in the last ${HAND_MS / 1000} s; their hand wins`);
    const away = noPlate() ?? notHere(names);
    if (away) return away;
    recent.push(now());
    const to = Object.fromEntries(names.map((k) => [k, settle(DIALS.get(k), asked[k])]));
    dials.glide(to, number(m.glide) ? m.glide : GLIDE_DEFAULT_S, id);
    return { ok: true, dials: to };
  }

  function read(id, m) {
    const names = Array.isArray(m.dials) ? m.dials.map(word) : [];
    const bad = badNames(names);
    if (bad) return bad;
    const { dial: recent } = paceOf(id);
    if (!free(recent, PATCHES_PER_S)) return tooFast('dial');
    const away = noPlate() ?? notHere(names);
    if (away) return away;
    recent.push(now());
    return { ok: true, dials: Object.fromEntries(names.map((k) => [k, dials.where(k)])) };
  }

  function hand(id, m) {
    const { type } = m;
    const fields = HANDS.get(type);
    const span = type === 'tilt' ? -1 : 0;
    if (type !== 'dye' && !(within(m.x, span, 1) && within(m.y, span, 1))) {
      return type === 'tilt' ? no('tilt', 'a tilt goes from -1 to 1') : no('place', 'x and y go from 0 to 1');
    }
    const coloured = fields.includes('color') && (type === 'dye' || (m.color !== undefined && m.color !== null));
    if (coloured && !(typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color))) return no('colour', 'a colour is written #rrggbb');
    const { hand: recent } = paceOf(id);
    if (!free(recent, GESTURES_PER_S)) return tooFast('hand');
    // Not `noPlate`: a drop needs the page and not its dials.
    if (!showing()) return no('plate', 'no plate is open on the laptop');
    recent.push(now());
    // `wall`: aimed at the picture the audience sees, not at the desk's own drawing of it.
    const out = { type, wall: true };
    if (type !== 'dye') { out.x = m.x; out.y = m.y; }
    if (coloured) out.color = m.color;
    if (fields.includes('amount') && number(m.amount)) out.amount = hold(m.amount, 0, 1);
    if (fields.includes('dx')) for (const k of ['dx', 'dy']) if (number(m[k])) out[k] = hold(m[k], -1, 1);
    // The page tells a dish's fingers apart by `id`, which in a gadget's message is its question's number.
    if (type === 'spin') out.id = m.hand === 1 ? 1 : 0;
    if (type === 'tilt') leaning = m.x || m.y ? id : null;
    send(out);
    return { ok: true };
  }

  function action(id, m) {
    const asked = word(m.action ?? '');
    const page = typeof m.action === 'string' ? ACTIONS.get(asked) : undefined;
    if (!page) return no('action', `no such action: ${asked}`);
    const { dial: recent } = paceOf(id);
    if (!free(recent, PATCHES_PER_S)) return tooFast('dial');
    // Shared by every gadget and the assistant: two that may each change the look every four seconds are one every two.
    if (LOOKS.has(asked) && dials.lookTooSoon()) return no('look', `a look change at most every ${LOOK_GAP_MS / 1000} s`);
    if (asked === 'go' && !dials.armed()) return no('armed', 'nothing is armed: arm a look first');
    if (!showing()) return no('plate', 'no plate is open on the laptop');
    recent.push(now());
    if (LOOKS.has(asked)) dials.lookChanged(asked === 'go');
    send({ type: 'action', action: page });
    return { ok: true };
  }

  const judge = (device, m) => {
    if (!m) return no('message', 'not a message: send JSON with a type');
    const known = m.type === 'dial' || m.type === 'read' || m.type === 'action' || HANDS.has(m.type);
    if (!known) return no('type', `not something a gadget can send: ${m.type}`);
    if (m.type === 'read') return read(device.id, m);
    if (device.mode !== 'play') return no('listen', 'this gadget only listens: the performer can let it play');
    return m.type === 'dial' ? dial(device.id, m) : m.type === 'action' ? action(device.id, m) : hand(device.id, m);
  };

  return {
    /** One frame from a gadget that is in, as it came, and the answer to send back. */
    hear(device, raw) {
      let m = null;
      try { m = JSON.parse(raw); } catch { /* not JSON: said so */ }
      if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.type !== 'string') m = null;
      const id = Number.isInteger(m?.id) ? m.id : null;
      // Nothing a stranger's gadget sends may end the show, so what was not foreseen is refused and written down.
      let said;
      try { said = judge(device, m); } catch (err) { console.log(`  gadget ${device.id} sent what could not be read: ${err.message}`); said = judge(device, null); }
      return { type: 'answer', id, ...said };
    },
    /*
      A gadget let go of the plate: it went away, or may only listen now. A
      finger or a spin is held by its messages alone and runs down when they
      stop. A tilt stays where it was put, so a board whose battery died
      would leave the dish leaning for the rest of the night.
    */
    letGo(id) { if (leaning === id) { leaning = null; send({ type: 'tilt', x: 0, y: 0, wall: true }); } },
    /** Taken off it by the performer: its glides stop too, each where it is. On a dropped link they finish. */
    stop(id) { dials.stop(id); this.letGo(id); },
    /** Somebody else tilted the plate, so a gadget that leaves has no lean of its own to level. */
    tilted() { leaning = null; },
    /** One more message from it, whatever it says: false past the most a second, when it is to be put out. Refusing costs the server as much as doing, and 200,000 a second made a phone wait a second for its answer. */
    counted(id) {
      const { heard } = paceOf(id), t = now();
      if (t - heard.since >= 1000) { heard.since = t; heard.n = 0; }
      return ++heard.n <= FRAMES_PER_S;
    },
    forget(id) { paces.delete(id); },
  };
}
