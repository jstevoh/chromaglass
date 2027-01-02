import type { VisualizerSettings } from '../types';
import type { RemoteMessage } from '../lib/remoteProtocol';

/**
 * The performer's hand at this laptop, reported beside the state snapshot
 * (PLAN 61a-10, 44d-4, docs/link.md "A hand at the laptop").
 *
 * The show server cannot distinguish a hand that stops a dial inside a
 * glide's own path — or holds it exactly where it stands — from the glide's
 * own echo in `state`. So whenever a person moves a setting through
 * `updateSettings` or `rideSetting` (a desk slider, a phone-layout slider, a
 * key or a MIDI controller), the page sends `{ type: 'hand-moved', settings }`
 * straight to the relay while it is reporting its settings.
 *
 * Why a module door instead of threading props through `App.tsx`: `App.tsx` is
 * over the 100 KB size ceiling (`npm run sizes`), and `useRemote` owns both
 * the link and the waiting patch queues (`pendingPatchRef`, `heldPatchesRef`).
 * This mirrors `dawNow.ts`, `setNow.ts`, and `lightsNow.ts`.
 *
 * Three guards live here:
 * - `asLinkWrite` suppresses calls that originate from incoming link patches
 *   (`useRemote.ts`), so a phone's, gadget's or assistant's step is never
 *   mistaken for a hand. Looks going up and the sequencer write through
 *   `setSettings` directly and never enter these doors.
 * - A leading-plus-trailing coalescing throttle caps sends at one every
 *   `HAND_SEND_MS` (10/s), keeps every setting moved since the last send
 *   rather than only the newest, and always flushes the final position of a
 *   drag. Nothing is sent while `isReporting()` is false.
 * - Every moved key is stripped immediately from waiting patches in
 *   `useRemote.ts` (the 50 ms batch and the Input Delay ring), and incoming
 *   steps for that key are dropped for `HAND_STEP_DROP_MS` (a third of a
 *   second) so a step still on the wire when the hand moved cannot put the
 *   dial back.
 */

/** At most ten `hand-moved` messages a second (leading + trailing coalesce). */
export const HAND_SEND_MS = 100;
/** Incoming link steps for a setting moved by hand within this window are dropped. */
export const HAND_STEP_DROP_MS = 333;

export interface HandMovedDoor {
  isReporting: () => boolean;
  send: (message: RemoteMessage) => void;
  stripWaiting: (keys: string[]) => void;
}

export interface HandMovedTracker {
  move: (settings: Partial<VisualizerSettings>) => void;
  asLinkWrite: <T>(fn: () => T) => T;
  isHeld: (key: string) => boolean;
  withoutHeld: (patch: Partial<VisualizerSettings>) => Partial<VisualizerSettings>;
  cancelPending: () => void;
  setDoor: (next: HandMovedDoor | null) => void;
}

export function createHandMovedTracker(
  now: () => number = () => performance.now(),
  setTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout> = (fn, ms) => setTimeout(fn, ms),
  clearTimer: (id: ReturnType<typeof setTimeout>) => void = (id) => clearTimeout(id),
): HandMovedTracker {
  let door: HandMovedDoor | null = null;
  let linkDepth = 0;
  let lastSentAt = -Infinity;
  let pending: Partial<VisualizerSettings> = {};
  let pendingCount = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const movedAt = new Map<string, number>();

  const clearPending = () => {
    if (timer !== null) { clearTimer(timer); timer = null; }
    if (pendingCount > 0) { pending = {}; pendingCount = 0; }
  };

  const flush = () => {
    if (timer !== null) { clearTimer(timer); timer = null; }
    if (pendingCount === 0) return;
    if (!door || !door.isReporting()) {
      pending = {};
      pendingCount = 0;
      return;
    }
    const settings = pending;
    pending = {};
    pendingCount = 0;
    lastSentAt = now();
    door.send({ type: 'hand-moved', settings });
  };

  const isHeld = (key: string): boolean => {
    const at = movedAt.get(key);
    if (at === undefined) return false;
    if (now() - at < HAND_STEP_DROP_MS) return true;
    movedAt.delete(key);
    return false;
  };

  const withoutHeld = (patch: Partial<VisualizerSettings>): Partial<VisualizerSettings> => {
    if (movedAt.size === 0) return patch;
    let out: Record<string, unknown> | null = null;
    for (const k of Object.keys(patch)) {
      if (isHeld(k)) {
        out ??= { ...(patch as Record<string, unknown>) };
        delete out[k];
      }
    }
    return (out ?? patch) as Partial<VisualizerSettings>;
  };

  const move = (settings: Partial<VisualizerSettings>) => {
    if (linkDepth > 0) return;
    const keys = Object.keys(settings);
    if (keys.length === 0) return;
    const t = now();
    for (const k of keys) movedAt.set(k, t);
    door?.stripWaiting(keys);
    // Say nothing while nobody is listening (no phone, assistant, or gadget/linger).
    if (!door || !door.isReporting()) return;
    Object.assign(pending, settings);
    pendingCount += keys.length;
    const wait = HAND_SEND_MS - (t - lastSentAt);
    if (wait <= 0) flush();
    else if (timer === null) timer = setTimer(flush, wait);
  };

  const asLinkWrite = <T,>(fn: () => T): T => {
    linkDepth++;
    try { return fn(); } finally { linkDepth--; }
  };

  const setDoor = (next: HandMovedDoor | null) => {
    door = next;
    if (!next) {
      clearPending();
      movedAt.clear();
    }
  };

  return { move, asLinkWrite, isHeld, withoutHeld, cancelPending: clearPending, setDoor };
}

const tracker = createHandMovedTracker();

export const setHandMovedDoor = (door: HandMovedDoor | null): void => tracker.setDoor(door);
export const handMoved = (settings: Partial<VisualizerSettings>): void => tracker.move(settings);
export const handMovedKey = (key: string, value: number): void => tracker.move({ [key]: value } as Partial<VisualizerSettings>);
export const asLinkWrite = <T,>(fn: () => T): T => tracker.asLinkWrite(fn);
export const isHandHeld = (key: string): boolean => tracker.isHeld(key);
export const withoutHandHeld = (patch: Partial<VisualizerSettings>): Partial<VisualizerSettings> => tracker.withoutHeld(patch);
export const cancelPendingHandMoved = (): void => tracker.cancelPending();
