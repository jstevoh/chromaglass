/**
 * A look being faded in by hand, outside React (PLAN 10-go-t): where the bar
 * is, and the way in for whoever has a hand on it.
 *
 * A store for the reason `goWait.ts` gives for a waiting Go. The bar moves
 * thirty times a second and is drawn in three places (the desk, the phone and
 * a controller's light), and `App()` re-renders the whole tree. So
 * `app/useHandFade.ts`, which moves the looks, writes it here, and the bars
 * read it here and ask through `moveHand`.
 */
import { useSyncExternalStore } from 'react';

export interface HandFadeState {
  /** The look coming in, and its set-list row (null for a library look). */
  lookId: string;
  itemId: string | null;
  name: string;
  /** Where the plate is between the two looks, 0 the one playing and 1 this one, and where the hand is. */
  at: number;
  target: number;
  /** A Go or a Back is finishing it from where the hand left it. */
  auto: boolean;
}

let state: HandFadeState | null = null;
let armed: string | null = null;
let shut: string | null = null;
const listeners = new Set<() => void>();
const notify = (): void => { listeners.forEach(fn => fn()); };
const subscribe = (fn: () => void): (() => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** The look in the hand and where it is, or null when nothing is being faded by hand. */
export const handFadeNow = (): HandFadeState | null => state;
export function setHandFade(s: HandFadeState | null): void {
  if (s === state) return;
  state = s;
  notify();
}

/**
 * Nearer the bottom than this, the bar has been brushed and not pulled. One
 * step of a MIDI fader is 0.8% of it, and a sleeve or a thumb on the way past
 * is a few. That used to count as a look in the hand, so the next Go finished
 * the brushed look and not the one armed since, a Back was spent on it, and
 * Shuffle waited for a hand that had gone. Below here the dye has not moved
 * (`engine/handDye.ts` starts at 10%) and no setting is more than a twentieth
 * of the way, so Go, Back and Shuffle carry on as if the bar were at the
 * bottom, and from where the plate is, so nothing steps.
 */
export const BRUSHED = 0.05;
export const isPulled = (at: number, target: number): boolean => Math.max(at, target) >= BRUSHED;
/** Whether a hand, or a Go finishing for it, really has a look part way in: false for a bar at the bottom or only brushed. */
export const handHolds = (): boolean => state !== null && isPulled(state.at, state.target);

/** The look a hand on the bar would bring in: what is armed, and null for a sequence, which has no halfway. */
export const handArmedNow = (): string | null => armed;
/** Why the bar cannot be pulled though a look is armed, in the few words it shows, or null when it can. */
export const handShutNow = (): string | null => shut;
export function setHandArmed(name: string | null, why: string | null = null): void {
  if (name === armed && why === shut) return;
  armed = name;
  shut = why;
  notify();
}

/** `useHandFade`'s half: takes the bar to `target`; `took` when a fader has just picked it up. False when there is nothing to move. */
type HandDoor = (target: number, took: boolean) => boolean;
let door: HandDoor | null = null;
export const setHandDoor = (fn: HandDoor | null): void => { door = fn; };
const push = (target: number, took: boolean): boolean => door?.(Math.min(1, Math.max(0, target)), took) ?? false;
/** Move the bar to `target`, 0..1, from the screen or a key. False when it cannot be moved: nothing armed, or a Go already running. */
export const moveHand = (target: number): boolean => {
  // A fader standing at the top is this fade's start as much as one at the bottom: it is picked up from there.
  if (!state) flipped = atTop();
  return push(target, false);
};

/*
  A MIDI fader as the T-bar.

  The bar on the screen goes back to the bottom when a look has landed. A
  fader cannot: it is standing at the top, where the hand left it. A vision
  mixer has the same lever and the same problem, and its answer is that the
  lever works from either end: the next dissolve is the same lever coming
  back. So is this. With nothing in the hand the fader's place to be picked up
  from is the end it is nearest, and the fade that starts there runs away from
  that end (`flipped`, for one that starts at the top).

  Anywhere else it does nothing until it gets to an end or crosses where the
  plate is, by the same soft takeover as every other fader (lib/midi.ts). A
  fader left half way by the last song's ride must not bring a look half in
  the moment it is touched.
*/
interface Takeover { ride(id: string, incoming: number, current: number): number | null }
/** Nearer an end than this is the end: under one step of a 7-bit fader, so its first step away is a move. */
const AT_END = 0.005;
let flipped = false;
let lastIn: number | null = null;
const fromFader = (v: number): number => (flipped ? 1 - v : v);
/** Whether the fader was last seen in its top half: false for a desk with none. */
const atTop = (): boolean => lastIn !== null && lastIn >= 0.5;

/** A fader's move, `v` 0..1 of its own travel. False while it has not picked the bar up. */
export function handFromFader(id: string, v: number, takeover: Takeover): boolean {
  const s = state;
  const before = lastIn;
  lastIn = v;
  if (!s) {
    // The end it was last at, and not the one it is now nearest: a fader thrown from the bottom may first be heard past the middle.
    const end = (before ?? v) < 0.5 ? 0 : 1;
    const riding = takeover.ride(id, v, end) !== null;
    flipped = end === 1;
    const p = fromFader(v);
    // On its way to the end is not the start of a fade: only a move away from it is.
    if (!riding || p <= AT_END || (before !== null && p <= fromFader(before))) return riding;
    // A hand that starts a fade is not taking one over: thrown, it is meant to be quick.
    return push(p, false);
  }
  const was = fromFader(s.auto ? s.at : s.target);
  const got = takeover.ride(id, v, was);
  // It is taking over, and not carrying on, when it was not the fader that had the bar where it is.
  return got !== null && push(fromFader(got), before === null || Math.abs(before - was) > 0.02);
}

/** An endless encoder's turn, as a share of the travel: it has no place of its own, so it moves the bar from where that is. */
export const handByTurns = (delta: number): boolean => moveHand((state ? (state.auto ? state.at : state.target) : 0) + delta);

/** Where the controller's own fader or ring should show, 0..1. */
export const handForLed = (): number => (state ? fromFader(state.at) : atTop() ? 1 : 0);

export const useHandFade = (): HandFadeState | null => useSyncExternalStore(subscribe, handFadeNow, () => null);
export const useHandArmed = (): string | null => useSyncExternalStore(subscribe, handArmedNow, () => null);
export const useHandShut = (): string | null => useSyncExternalStore(subscribe, handShutNow, () => null);
/** Whether a look is part way in by hand, and nothing more, for the buttons that finish it: this changes twice a fade, and the bar thirty times a second. */
export const useHandFadeOn = (): boolean => useSyncExternalStore(subscribe, handHolds, () => false);
const nameOf = (): string | null => (handHolds() ? state?.name ?? null : null);
/** The name of the look in the hand, for the Go button's words. */
export const useHandFadeName = (): string | null => useSyncExternalStore(subscribe, nameOf, () => null);
