import { useSyncExternalStore } from 'react';
import type { GoOn } from '../types';
import type { GoHow } from './goOnMusic';

/**
 * A Go that is waiting for the music, and the last one the music placed, for
 * the Go button to draw (PLAN 10-go).
 *
 * `useLookFades` holds the look and asks the plate where the bar is about
 * thirty times a second while it waits; what the desk and the phone need of
 * that is the look's name, how far the wait has run and how many bars are
 * left. Kept here, outside React's props, for the reason the fade's own ring
 * is (`lookFadeRing.ts`): a value that ticks thirty times a second would
 * otherwise re-render the whole Cues panel and everything `App()` hands it,
 * and this way it re-renders the one button that shows it.
 *
 * `landed` is the mark PLAN 54 asks for when the clock helped: what the last
 * Go landed on, shown for a few seconds and then taken down, so an operator
 * learns when the ear had the one and when it only had the beat. A Go the
 * music did not place (Now, or no tempo) leaves no mark.
 */
export interface GoWaitState {
  lookId: string;
  itemId: string | null;
  name: string;
  mode: GoOn;
  /** 0..1 of the wait run, or null where its end is not known yet (a section, or no tempo heard so far). */
  progress: number | null;
  /** Bar lines still to come, the landing one counted; 0 for a section. */
  left: number;
  how: GoHow;
}

export interface GoLandedState {
  name: string;
  how: GoHow;
}

/** How long the mark stays up: long enough to read once, gone before the next Go. */
export const GO_LANDED_MS = 4000;

let waiting: GoWaitState | null = null;
let landed: GoLandedState | null = null;
let landedTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const notify = (): void => { for (const fn of listeners) fn(); };

export function setGoWait(next: GoWaitState | null): void {
  const a = waiting, b = next;
  if (a === b) return;
  // The same wait a thousandth further on is not worth a render.
  if (a && b && a.lookId === b.lookId && a.itemId === b.itemId && a.mode === b.mode && a.left === b.left && a.how === b.how
    && (a.progress === b.progress || (a.progress !== null && b.progress !== null && Math.abs(a.progress - b.progress) < 0.004))) return;
  waiting = next;
  notify();
}

export function setGoLanded(next: GoLandedState | null): void {
  if (landedTimer) { clearTimeout(landedTimer); landedTimer = null; }
  landed = next && next.how !== 'none' ? next : null;
  if (landed) landedTimer = setTimeout(() => { landedTimer = null; landed = null; notify(); }, GO_LANDED_MS);
  notify();
}

/** The state as it stands, for the checks' hook and for code outside React. */
export const goWaitNow = (): GoWaitState | null => waiting;
export const goLandedNow = (): GoLandedState | null => landed;

const subscribe = (fn: () => void): (() => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function useGoWait(): GoWaitState | null {
  return useSyncExternalStore(subscribe, goWaitNow, () => null);
}

export function useGoLanded(): GoLandedState | null {
  return useSyncExternalStore(subscribe, goLandedNow, () => null);
}

/** "in 3 bars", "on the next bar", "at the next section": what the wait is for, for the button. */
export function goWaitLine(w: GoWaitState): string {
  if (w.mode === 'section') return 'at the next section';
  if (w.left > 1) return `in ${w.left} bars`;
  return w.how === 'one' || w.how === 'none' ? 'on the next bar' : w.how === 'strong' ? 'on the next strong beat' : 'on the next beat';
}
