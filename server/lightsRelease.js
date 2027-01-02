/**
 * Letting go of the rig.
 *
 * What was reported (the review of the week of 2026-12-27, finding B1): Stage
 * Lights switched off, the show server quit, or the node's address changed, and
 * the room stayed lit in the last colour the plate had. Nothing was wrong with
 * the fixtures. DMX over a network has no "off": an Art-Net node that stops
 * hearing from a source holds the last frame it was given, by design, so that a
 * dropped cable does not black out a stage. The sender closed its socket and
 * the last frame it had sent became the room's look until someone found the
 * breaker. So stopping has to be said: one more frame, a dark one, and for sACN
 * the three "this stream has ended" packets the standard asks a source for
 * (`server/sacn.js`), so a receiver lets go of us at once and not after its
 * 2.5 second timeout.
 *
 * Dark is not all zeros, which is why this is a function and not
 * `new Uint8Array(512)`:
 *
 * - Pan, tilt and zoom stay where the last frame left them. A moving head sent
 *   0 on pan and tilt swings to one corner of its travel with its motors at
 *   full speed, in a dark room, over the audience; nothing about going dark
 *   asks for that.
 * - A colour-mixing head with no dimmer channel is dark with its cyan, magenta
 *   and yellow flags fully in (255), not out: 0 on all three is open white.
 * - A `fixed` slot keeps its value. It is a mode or control channel the patch
 *   pinned, and 0 there can mean something else on the fixture (a lamp strike,
 *   a reset), while every channel that carries light beside it is at 0.
 * - A `hold` group keeps holding. It is the haze machine or the house lights,
 *   patched so that a blackout does not take them (`lightsEngine.js`), and the
 *   show ending is no better a reason to put the stairs in the dark.
 *
 * A universe that was lit and that the rig no longer names (a group moved to
 * another universe, a rig swapped for a smaller one) gets a frame of zeros:
 * nothing is patched there any more to say what its channels were.
 */

import { ENGINE_UNIVERSE_SIZE, normalizeRig } from './lightsEngine.js';

const KEPT_SLOTS = new Set(['pan', 'panFine', 'tilt', 'tiltFine', 'zoom']);
const FLAG_SLOTS = new Set(['c', 'm', 'y']);

/**
 * The frames that leave a rig dark: one per universe in `lastFrames` (what was
 * last sent, `Map<universe, Uint8Array>`) and per universe `rawRig` patches.
 */
export function releaseFrames(rawRig, lastFrames = null) {
  const rig = normalizeRig(rawRig);
  const frames = new Map();
  const frameFor = (u) => {
    let f = frames.get(u);
    if (!f) { f = new Uint8Array(ENGINE_UNIVERSE_SIZE); frames.set(u, f); }
    return f;
  };
  if (lastFrames) for (const u of lastFrames.keys()) frameFor(u);
  for (const group of rig.fixtures) {
    const frame = frameFor(group.universe);
    const last = lastFrames?.get(group.universe) ?? null;
    const dimmed = group.slots.some((s) => s.kind === 'd');
    const holdByte = Math.round(group.hold * 255);
    const cells = group.role === 'bar' ? group.cells : 1;
    const len = group.slots.length;
    for (let f = 0; f < group.count; f++) {
      const fixtureBase = group.start - 1 + f * group.stride;
      if (fixtureBase < 0 || fixtureBase + len * cells > ENGINE_UNIVERSE_SIZE) break;
      for (let cell = 0; cell < cells; cell++) {
        const base = fixtureBase + cell * len;
        for (let c = 0; c < len; c++) {
          const { kind, value } = group.slots[c];
          if (kind === 'skip') continue;
          if (kind === 'fixed') frame[base + c] = value;
          else if (group.role === 'hold') frame[base + c] = last ? last[base + c] : (group.holdValues?.[c] ?? holdByte);
          else if (KEPT_SLOTS.has(kind)) frame[base + c] = last ? last[base + c] : 128;
          else if (FLAG_SLOTS.has(kind) && !dimmed) frame[base + c] = 255;
        }
      }
    }
  }
  return frames;
}

/**
 * How long a release may take before whoever asked for it stops waiting. The
 * packets are on the wire within a tick on a working socket; this is for the
 * one that never calls back, so a quit is never held up by a dead network.
 */
export const RELEASE_WAIT_MS = 250;

/**
 * Send `packets` (`[buffer, port, host]` each) on `socket` and call `done` once,
 * when the last one has been handed to the network or `RELEASE_WAIT_MS` has
 * passed. `done` is what closes the socket, and it has to wait: Node's
 * `socket.send()` does its work a tick later, and a `close()` in the same tick
 * drops the packet without a word (measured: 0 of 20 dark frames arrived with
 * the close beside the send, 20 of 20 with it in the callback).
 */
export function sendThenDone(socket, packets, done) {
  let left = packets.length;
  let over = false;
  const finish = () => { if (!over) { over = true; clearTimeout(timer); done?.(); } };
  const timer = setTimeout(finish, RELEASE_WAIT_MS);
  timer.unref?.();
  if (!left) { finish(); return; }
  const one = () => { if (--left <= 0) finish(); };
  for (const [buf, port, host] of packets) {
    try { socket.send(buf, port, host, one); } catch { one(); }
  }
}

/**
 * Let go of the rig when the process is told to end (Ctrl-C in a terminal, the
 * Mac app's `terminate()`, a closed terminal window), then end as that signal
 * would have ended it, so whoever started the server reads the same exit it
 * always did. `stop(done)` is `createLightsOut().stop`. The first signal is the
 * only one waited on: a second Ctrl-C finds no listener and kills at once.
 */
export function releaseOnSignals(stop, proc = process, signals = ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  let leaving = false;
  const listeners = new Map();
  const leave = (signal) => {
    if (leaving) return;
    leaving = true;
    for (const [s, fn] of listeners) proc.removeListener(s, fn);
    let gone = false;
    const die = () => { if (!gone) { gone = true; proc.kill(proc.pid, signal); } };
    const timer = setTimeout(die, RELEASE_WAIT_MS * 2);
    timer.unref?.();
    try { stop(() => { clearTimeout(timer); die(); }); } catch { clearTimeout(timer); die(); }
  };
  for (const s of signals) {
    const fn = () => leave(s);
    listeners.set(s, fn);
    proc.on(s, fn);
  }
  return () => { for (const [s, fn] of listeners) proc.removeListener(s, fn); };
}
