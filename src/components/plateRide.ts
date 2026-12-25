/**
 * The fader's ride, sent across the seam where the fader moved (PLAN 50d-5b-1).
 *
 * A plate on the page's own thread asks the ride on every frame it draws
 * (`ride.lay(base)`, lib/ride.ts), so a fader that moved is on the plate at
 * the next frame. A plate in a worker, or in the Mac app's helper, cannot ask:
 * the ride is the page's object. So the page lays it here and sends what it
 * changes as a `settings` message with `source: 'ride'`, which the engine's
 * host lays over the settings it holds (engine/workerHost.ts).
 *
 * What was wrong. Until this module that message left on the page's next
 * animation frame, stamped with the frame's time. Three things followed:
 *
 *   - a fader's move waited for a page frame before it even left the page: a
 *     mean of about 8 ms and up to 17 ms at 60 Hz, on top of the worker's own
 *     wait for its frame, and the stamp it carried was the frame's, not the
 *     hand's;
 *   - a page whose frames have stopped (a covered window, a tab in the
 *     background, the Mac app's desk behind the wall) sent no ride at all, so
 *     a MIDI fader moved nothing on a wall that was still drawing;
 *   - with Input Delay above zero the desk's own `settings` patch (React's
 *     flush of the same write) could reach the engine before the overlay that
 *     holds the value back, so the plate drew the new value early, stepped
 *     back to the old one at the page's next frame, and landed it again when
 *     it came due.
 *
 * What this does. The ride tells this sender of every write as it is made
 * (`RideLay.news`), with when the hand moved and when the plate may draw it:
 *
 *   - a write is laid and posted inside the same call, stamped with the
 *     hand's time;
 *   - a write that is held (Input Delay) changes nothing yet, so a timer is
 *     armed for the moment it comes due and the overlay is posted then,
 *     stamped with that moment. One timer, for the earliest due time; the rest
 *     wait in a short list;
 *   - the desk's `settings` message is posted through `desk()`, which puts
 *     the held values on the engine before the patch and drops what the patch
 *     made redundant after it, so no frame between the three sees a value
 *     ahead of its time or behind the one it had;
 *   - `frame()` is still called on every page frame. It is the backstop for
 *     what changes the overlay without a write: the settings under the ride
 *     moving, a blackout's fade (useWallLook's cap), and a new ride function,
 *     which is listened to from then on. On a ride that tells of its writes
 *     it finds nothing to send on nearly every frame.
 *
 * A browser slows the timers of a tab it has hidden to about one a second, so
 * a held write there may land that late. It used to never land.
 *
 * No DOM and no worker in here: `scripts/ridewire.mjs` runs it in node against
 * the real ride and a model of the engine's host.
 */
import { settingsPatch } from '../engine/inbox';
import type { SettingsMsg } from '../engine/messages';
import type { RideLay } from '../lib/ride';
import type { VisualizerSettings } from '../types';

export interface RideSenderDeps {
  /** The ride as the plate's props hold it now, or none. Read again on every send: App may hand a new one. */
  ride: () => RideLay<VisualizerSettings> | undefined;
  /** The settings React last rendered: what the desk's next patch will have brought the engine to. */
  settings: () => VisualizerSettings;
  /** The settings the engine was opened with, when they are not the ones `settings` returns now. */
  had?: VisualizerSettings;
  /** Send one message to the engine, in order with the plate's other words. */
  post: (m: SettingsMsg) => void;
  /** The page's clock (`performance.now()`), the one the ride's stamps are on. */
  now: () => number;
  /** `setTimeout` and `clearTimeout`, named so a check can stand in for them. */
  later?: (fn: () => void, ms: number) => unknown;
  cancel?: (timer: unknown) => void;
}

export interface RideSender {
  /** Once a page frame: the backstop, and the place a new ride function is first listened to. */
  frame(): void;
  /** Post the desk's own `settings` message (`postIt`) with the overlay kept right on both sides of it. */
  desk(postIt: () => void): void;
  /** The overlay as last sent: what the engine is drawing over its settings (the pointer's view reads it). */
  ridden(): Partial<VisualizerSettings>;
  /** Stop listening and drop the timer. */
  close(): void;
}

/** How many due times are kept. A full list keeps its last place for the newest; the frame's backstop lands the rest. */
export const RIDE_DUES = 512;

type Over = Partial<VisualizerSettings>;
const same = (a: Over, b: Over): boolean => {
  for (const _ in settingsPatch(a as VisualizerSettings, b as VisualizerSettings)) return false;
  return true;
};

export function makeRideSender(deps: RideSenderDeps): RideSender {
  const later = deps.later ?? ((fn, ms) => setTimeout(fn, ms));
  const cancel = deps.cancel ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
  /** What the engine was last told. A new engine starts with nothing laid, and so does this. */
  let last: Over = {};
  let closed = false;

  /*
    The settings the engine holds: the ones it was opened with, then the ones
    each desk patch brought it to (`desk` below). The ride is laid over these
    and not over what React rendered last, because the two differ for a
    moment on every change: the component puts the new settings in its props
    during render and the patch leaves from an effect after it. A frame or
    another fader's write that falls in that gap, laid over the props, finds
    the ridden value already in them, calls the overlay empty and sends that;
    the engine, still on its old settings, then draws the value from before
    the ride until the patch lands (the plate steps back: 0.8, 0.2, 0.8 in
    the wire check's control). Laid over what the engine has, the overlay
    stays what it needs.
  */
  let base = deps.had ?? deps.settings();
  const overOn = (under: VisualizerSettings): Over => {
    const lay = deps.ride();
    if (!lay) return {};
    return settingsPatch(under, lay(under));
  };
  const over = (): Over => overOn(base);
  const tell = (at: number, patch: Over) => {
    last = patch;
    deps.post({ type: 'settings', at, source: 'ride', patch });
  };
  /** Lay the ride and send it if it is not what the engine has. */
  const send = (at: number) => {
    const next = over();
    if (!same(last, next)) tell(at, next);
  };

  // ── Held writes: one timer for the earliest moment one comes due ──
  const dues: number[] = [];
  let timer: unknown = null;
  let armedFor = Infinity;
  const arm = () => {
    if (closed || dues.length === 0) return;
    if (timer !== null) {
      if (armedFor <= dues[0]) return;
      cancel(timer);
    }
    armedFor = dues[0];
    timer = later(due, Math.max(0, dues[0] - deps.now()));
  };
  const due = () => {
    timer = null;
    armedFor = Infinity;
    if (closed) return;
    const t = deps.now();
    // A timer may fire a fraction early; the ride lets a value go only at its
    // time, so sending now would send nothing and the value would wait for a
    // page frame. Wait out the rest instead.
    let landed = -1;
    while (dues.length > 0 && dues[0] <= t) landed = dues.shift()!;
    if (landed >= 0) send(landed);
    arm();
  };
  const heard = (at: number, dueAt: number) => {
    if (closed) return;
    // At once, held or not: a write that is not held is in this overlay, and
    // one that is held has just let go whatever came due before it.
    send(at);
    if (dueAt <= deps.now()) return;
    if (dues.length >= RIDE_DUES) dues[dues.length - 1] = Math.max(dues[dues.length - 1], dueAt);
    else if (dues.length === 0 || dueAt >= dues[dues.length - 1]) dues.push(dueAt);
    else {
      // Out of order only when Input Delay was just turned down: rare, so a sort will do.
      dues.push(dueAt);
      dues.sort((a, b) => a - b);
    }
    arm();
  };

  // ── Whose writes are heard: the ride the props hold now ──
  let from: RideLay<VisualizerSettings> | undefined;
  let unhear: (() => void) | null = null;
  const listen = () => {
    const lay = deps.ride();
    if (lay === from) return;
    unhear?.();
    from = lay;
    unhear = lay?.news ? lay.news(heard) : null;
  };
  listen();

  return {
    frame() {
      if (closed) return;
      listen();
      send(deps.now());
    },
    desk(postIt) {
      if (closed) { postIt(); return; }
      listen();
      // The props hold the settings this patch brings the engine to (the
      // component sets them in its render, the patch is sent from an effect
      // after it), so `next` is the overlay as it must stand once it lands.
      const to = deps.settings();
      const next = overOn(to);
      // Before the patch: everything the engine has laid stays laid, and what
      // the new settings need held back is added. Taking a key away here
      // would show the old settings' value for it until the patch lands.
      const bridge = { ...last, ...next };
      const at = deps.now();
      if (!same(last, bridge)) tell(at, bridge);
      postIt();
      base = to;
      // After it: what the patch made redundant drops (a ride with no delay
      // ends here, its value now in the settings themselves).
      if (!same(last, next)) tell(at, next);
    },
    ridden: () => last,
    close() {
      closed = true;
      unhear?.();
      unhear = null;
      from = undefined;
      if (timer !== null) cancel(timer);
      timer = null;
      dues.length = 0;
    },
  };
}
