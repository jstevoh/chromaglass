/**
 * The `feed` message of docs/link.md, made from one of the page's `lights`
 * reports (PLAN 61c-1, for add-ons; 61a-3 sends the same one to gadgets), and
 * the sender that delivers `feed` and `beat` to connected gadgets.
 *
 * Made out of `feedMessages`, which is what OSC out sends, and not beside it:
 * the contract says a gadget and a VJ app at the same show read the same
 * plate, one number for one, and two sums of the plate's colour would sooner
 * or later be two colours. Pure, so a check reads what a socket would.
 *
 * `t` is the show server's own monotonic clock (whole ms). `motion` is passed
 * through when all four fields are finite numbers (clamped to the contract's
 * ranges and rounded to four decimals) and `null` otherwise (61a-4 owns
 * measuring it). Each `beat` goes out immediately with no wait for the next
 * `lights` report, counting up by one so a gadget that missed one can tell. A
 * gadget that has not taken its last frame (`socket.bufferedAmount > 0`) is
 * skipped rather than queued, so a slow reader always wakes back up at now and
 * never holds up other gadgets, phones or the wall.
 */
import { SOUND_OUT, feedMessages } from './osc.js';

const MOTION_MAX = 1e4;
const PRE = '/chromaglass/out/';
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r4 = (v) => {
  if (!finite(v)) return 0;
  const r = Math.round(v * 1e4) / 1e4;
  return r === 0 ? 0 : r;
};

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
export function feedOf(report, t = performance.now()) {
  const at = new Map(feedMessages(report).map(([address, [value]]) => [address.slice(PRE.length), r4(value)]));
  const some = (head, names) => Object.fromEntries(names.map((k) => [k, at.get(`${head}/${k}`) ?? 0]));
  const layers = [], bands = [];
  for (let n = 1; at.has(`layer/${n}/red`); n++) layers.push(some(`layer/${n}`, ['red', 'green', 'blue', 'fill']));
  for (let n = 1; at.has(`band/${n}`); n++) bands.push(at.get(`band/${n}`));
  return {
    type: 'feed', t: Math.max(0, Math.round(t)), layers,
    colour: some('colour', ['red', 'green', 'blue', 'hue', 'brightness']), master: at.get('master') ?? 0,
    sound: at.has('sound/level') ? some('sound', SOUND_OUT) : null, bands, bpm: at.get('bpm') ?? 0,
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
      broadcast(() => feedOf(report, clock()));
    },
    /** Send one `beat` at once, never waiting for the next `lights` report. */
    beat() {
      const n = ++beats;
      broadcast(() => ({ type: 'beat', t: clock(), n }));
    },
  };
}
