import { useSyncExternalStore } from 'react';

/**
 * Live fade progress for the look chip currently fading in (PLAN 55-11).
 *
 * Double-clicking a cue chip sends its look immediately over the fade; while
 * the plate is still travelling, that chip's ring fills from 0 to 1 so a
 * mis-send is seen at once and Back undoes it. Held here outside React props so
 * ticking at ~30 Hz re-renders only the one target chip rather than all 48
 * chips in the Cues panel or growing `App.tsx`.
 */
interface LookFadeRingState {
  itemId: string | null;
  lookId: string | null;
  progress: number;
}

let state: LookFadeRingState | null = null;
const listeners = new Set<() => void>();
const clearHooks = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

export function onClearLookFade(fn: () => void): () => void {
  clearHooks.add(fn);
  return () => { clearHooks.delete(fn); };
}

export function setLookFadeRing(itemId: string | null, lookId: string | null, progress = 0): void {
  state = { itemId, lookId, progress: Math.max(0, Math.min(1, progress)) };
  notify();
}

export function updateLookFadeRing(progress: number): void {
  if (!state) return;
  const clamped = Math.max(0, Math.min(1, progress));
  if (state.progress === clamped) return;
  state = { ...state, progress: clamped };
  notify();
}

export function clearLookFadeRing(): void {
  for (const fn of clearHooks) fn();
  if (!state) return;
  state = null;
  notify();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function matchProgress(
  s: LookFadeRingState | null,
  itemId: string | null | undefined,
  lookId: string | null | undefined,
): number | null {
  if (!s) return null;
  if (itemId && s.itemId === itemId) return s.progress;
  if (!s.itemId && lookId && s.lookId === lookId) return s.progress;
  return null;
}

/**
 * Progress in [0, 1) while this chip is fading in, else null. Non-target
 * chips keep receiving `null` across ticks (`Object.is(null, null)`) and never
 * re-render.
 */
export function useLookFadeRing(
  itemId: string | null | undefined,
  lookId: string | null | undefined,
): number | null {
  return useSyncExternalStore(
    subscribe,
    () => matchProgress(state, itemId, lookId),
    () => null,
  );
}
