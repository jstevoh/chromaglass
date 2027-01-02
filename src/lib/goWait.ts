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

/*
  Calling the wait off from where a look is laid some other way. A Go comes
  through `useLookFades`' `sendLook`, which drops a waiting look itself; a
  Lucky roll, an undone reset and a sequence started by hand do not, and the
  waiting look would land on top of them up to sixteen bars later, long after
  the operator had moved on. Each of those says so here (a look picked from
  the library is laid through `useLookFades`' own `stackOnLay`, which drops
  it there). The changes the app makes by itself (a new song's look) do not:
  a Go is the operator's own ask and outlasts them, and a new song is the
  section a Section Go was waiting for.
*/
let callOff: (() => void) | null = null;
/** `useLookFades`' half: what drops the look it holds. */
export const onGoCallOff = (fn: (() => void) | null): void => { callOff = fn; };
/** A look was laid by hand some other way: a Go still waiting for the music is called off. */
export const callOffGo = (): void => { callOff?.(); };

/*
  Where the bar is, asked of the plate that hears the show. In Preview the
  desk's plate is a draft nobody is playing music to (`useWallLook`), and a Go
  that asked it heard no tempo and went at once, on the one evening the desk
  is most likely to be in Preview: a show. `useSongLine` already reads the
  wall's plate for the status line, so it hands its reader over here, and the
  landing asks this before it falls back on the desk's own plate. A function
  rather than a prop because the wall's plate is reached from `App()`, whose
  file is at its size ceiling and takes no new wiring.
*/
let ear: (() => unknown) | null = null;
/** `useSongLine`'s half: how to read the wall plate's song shape, or null when it goes. */
export const setGoEar = (fn: (() => unknown) | null): void => { ear = fn; };
/** The wall plate's reading now (a `GoHeard`), or null where there is no wall to ask. */
export const goHeardNow = (): unknown => { try { return ear?.() ?? null; } catch { return null; } };

/** The state as it stands, for the checks' hook and for code outside React. */
export const goWaitNow = (): GoWaitState | null => waiting;
export const goLandedNow = (): GoLandedState | null => landed;

const subscribe = (fn: () => void): (() => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function useGoWait(): GoWaitState | null {
  return useSyncExternalStore(subscribe, goWaitNow, () => null);
}

const isWaiting = (): boolean => waiting !== null;
/**
 * Whether a Go is waiting, and nothing more, for the buttons that must stay
 * live while one is: Back calls the wait off and Go sends the look now, and
 * both were greyed exactly when they were needed (Back on the first Go of a
 * session, when there is nothing yet to go back to; Go when the cue was
 * cleared while its look waited). A yes or no changes twice a Go, where
 * `useGoWait`'s ring changes thirty times a second, so a whole panel can
 * read this one.
 */
export function useGoWaiting(): boolean {
  return useSyncExternalStore(subscribe, isWaiting, () => false);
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
