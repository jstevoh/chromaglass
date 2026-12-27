/**
 * The show's live feed and beat, sent out to connected gadgets (PLAN 61a-3,
 * docs/link.md, "What the show sends").
 *
 * Built from `feedMessages` (`server/osc.js`), the same function OSC out calls
 * for the same `lights` report, so a VJ app and a gadget at one show always
 * read the exact same rounded numbers rather than a second reading of the
 * plate. `motion` is passed through when the report carries it and sent as
 * `null` when it does not (61a-4 owns measuring it).
 *
 * Each `beat` goes out on the moment it arrives with no wait for the next
 * `lights` report, on the same monotonic clock as `feed`, counting up by one
 * so a gadget that missed a beat can tell. A gadget that has not taken its
 * last frame (`socket.bufferedAmount > 0`) is skipped rather than queued, so a
 * slow reader always wakes back up at now and never holds up the other
 * gadgets, the phones or the wall.
 */
import { feedMessages } from './osc.js';

const OSC_PREFIX = '/chromaglass/out/';
const MOTION_MAX = 1e4;
const r4 = (v) => {
  const r = Math.round(v * 1e4) / 1e4;
  return r === 0 ? 0 : r;
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

function motionOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!finite(raw.speed) || !finite(raw.turning) || !finite(raw.driftX) || !finite(raw.driftY)) return null;
  return {
    speed: r4(clamp(raw.speed, 0, MOTION_MAX)),
    turning: r4(clamp(raw.turning, -MOTION_MAX, MOTION_MAX)),
    driftX: r4(clamp(raw.driftX, -MOTION_MAX, MOTION_MAX)),
    driftY: r4(clamp(raw.driftY, -MOTION_MAX, MOTION_MAX)),
  };
}

/** One `lights` report turned into the contract's `feed` message at clock `t` (whole ms). */
export function feedFromReport(report, t) {
  const osc = new Map();
  for (const [address, values] of feedMessages(report)) {
    osc.set(address.slice(OSC_PREFIX.length), r4(values[0]));
  }
  const layers = [];
  for (let n = 1; osc.has(`layer/${n}/red`); n++) {
    layers.push({
      red: osc.get(`layer/${n}/red`),
      green: osc.get(`layer/${n}/green`),
      blue: osc.get(`layer/${n}/blue`),
      fill: osc.get(`layer/${n}/fill`),
    });
  }
  const colour = osc.has('colour/red')
    ? {
        red: osc.get('colour/red'),
        green: osc.get('colour/green'),
        blue: osc.get('colour/blue'),
        hue: osc.get('colour/hue'),
        brightness: osc.get('colour/brightness'),
      }
    : { red: 0, green: 0, blue: 0, hue: 0, brightness: 0 };
  const sound = osc.has('sound/level')
    ? {
        level: osc.get('sound/level'),
        kick: osc.get('sound/kick'),
        bass: osc.get('sound/bass'),
        snare: osc.get('sound/snare'),
        hats: osc.get('sound/hats'),
        note: osc.get('sound/note'),
      }
    : null;
  const bands = [];
  for (let n = 1; osc.has(`band/${n}`); n++) bands.push(osc.get(`band/${n}`));
  return {
    type: 'feed',
    t,
    layers,
    colour,
    master: osc.get('master'),
    sound,
    bands,
    bpm: osc.get('bpm'),
    motion: motionOf(report?.motion),
  };
}

/**
 * `devices` is `createDevices()` (`on()`, `connected()` and `socketOf(id)`).
 * `now` is a monotonic clock in ms so `t` never steps backwards.
 */
export function createDeviceFeed({ devices, now = () => performance.now() }) {
  let beats = 0;
  const clock = () => Math.max(0, Math.round(now()));
  const broadcast = (build) => {
    if (!devices.on()) return;
    const ids = devices.connected();
    if (!ids.length) return;
    const raw = JSON.stringify(build());
    for (const id of ids) {
      const socket = devices.socketOf(id);
      if (!socket || socket.readyState !== 1) continue;
      // Skip rather than queue when the socket has not taken its last frame.
      if (socket.bufferedAmount > 0) continue;
      socket.send(raw);
    }
  };
  return {
    /** Send one `feed` for a `lights` report from the display, and none without a report. */
    feed(report) {
      broadcast(() => feedFromReport(report, clock()));
    },
    /** Send one `beat` at once, never waiting for the next `lights` report. */
    beat() {
      const n = ++beats;
      broadcast(() => ({ type: 'beat', t: clock(), n }));
    },
  };
}
