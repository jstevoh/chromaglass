/**
 * Fading a look in by hand: the arithmetic (PLAN 10-go-t).
 *
 * A vision mixer has a T-bar: a lever that is the dissolve. Pushed half way,
 * the picture is half way, and it stays there for as long as the hand does.
 * Ours is a fader between the look playing (0) and the look armed (1), on the
 * desk, the phone and a MIDI fader. This file holds the numbers it runs on and
 * nothing else: no React, no clock and no plate, because both halves of the
 * change read it. The settings half is `app/useHandFade.ts` in the page, and
 * the dye half is `engine/frame/stepHandFade.ts`, which may be in a worker.
 *
 * Three things a fade on a timer never had to think about:
 *
 * **Where the hand is, and where the plate is.** A MIDI fader reports 128
 * places and a finger reports whenever the screen redraws, so the raw place
 * moves in steps. `follow` walks the plate after the hand with a tenth of a
 * second's lag, which the eye reads as the same movement, and it is also what
 * keeps a takeover inside the plan's two percent of travel: a fader picks a
 * value up from as far as 3% away (lib/midi.ts, `SoftTakeover`), and written
 * straight that is a 3% step.
 *
 * **Resting on the middle.** Some of a look has no halfway (how many plates,
 * the kaleidoscope's folds) and switches at the middle. A timer passes the
 * middle once. A hand can stop there, and a tremble of one MIDI step would
 * build a second solver and throw it away, over and over. So the two sides
 * overlap (`sideOf`): past 53% it is the new look's, and it stays so until the
 * hand is back under 47%.
 *
 * **Coming back.** A timed look change only goes forward. How much of the dye
 * on the glass is the new look's at each place of the bar, and what is thinned
 * and added to go from one share to another in either direction, is the plate's
 * own arithmetic and sits with it, in `engine/handDye.ts`. It was in this file
 * at first, and that brought the solver's GPU constants into the page's look
 * fades: `npm run luckyfades`, which runs those in node, could not start.
 */
import type { LookPhase } from '../sim/frameTypes';
import type { PresetExtras } from '../engine/messages';

/** How far behind the hand the plate runs, ms: the time constant of `follow`. */
export const FOLLOW_MS = 100;
/** Nearer than this to where the hand is, the plate is there. */
const ARRIVED = 0.0015;
/**
 * The most the bar may move in one tick while a hand is taking over, as a
 * share of the travel. The plan allows 0.02, and the settings are eased, so at
 * the middle they go half as fast again as the bar: 1.3% of it is 1.95% of them.
 */
export const TAKEOVER_STEP = 0.013;
/**
 * How near the hand the plate must have come for that limit to lift. A fader
 * that takes over by passing the plate can be far past it by the time it is
 * heard, so the limit holds until the plate has caught up and not for a set
 * time (at 300 ms a fader thrown across it still jumped 3.2%). Inside this,
 * `follow` alone steps less than the limit.
 */
export const CAUGHT_UP = 0.04;

const c01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The plate's next place, `dtMs` on, walking after the hand at `target`, moving no more than `most` of the travel. */
export function follow(at: number, target: number, dtMs: number, most = 1): number {
  const gap = target - at;
  if (Math.abs(gap) <= ARRIVED) return target;
  const step = gap * (1 - Math.exp(-Math.max(0, dtMs) / FOLLOW_MS));
  return c01(at + Math.max(-most, Math.min(most, step)));
}

/** Where the new look takes over what has no halfway, and where it gives it back. */
export const SIDE_UP = 0.53;
export const SIDE_DOWN = 0.47;
/** Which look what cannot be halfway belongs to now (0 the one playing, 1 the one coming in), having been on `side`. */
export const sideOf = (side: 0 | 1, at: number): 0 | 1 => (side === 0 ? (at >= SIDE_UP ? 1 : 0) : at <= SIDE_DOWN ? 0 : 1);

/** One of the two looks the bar runs between, as the plate needs it. */
export interface HandSide { id: string; extras?: PresetExtras; phase?: LookPhase }

/**
 * What the page tells the plate (the handle's `handBlend`): where the bar is
 * and whose side what has no halfway is on; `start`, once, when a hand first
 * moves it, with the two looks; and `done` when it has reached an end, so the
 * plate finishes the last of the dye and lets go.
 */
export interface HandBlend {
  at: number;
  side: 0 | 1;
  start?: { from: LookPhase; to: HandSide };
  done?: boolean;
}
