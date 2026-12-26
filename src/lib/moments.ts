/**
 * The MIDI pad actions that are a moment and not a setting: a press fires
 * something once, at the next frame, and nothing is saved (Fire Rings,
 * lib/ringsFire.ts; Reveal Logo, lib/logoReveal.ts; Stand By, which is a press
 * of the same switch the desk, the phone and the remote press). App()'s action switch
 * hands them here from its default, rather than a case each, because
 * App.tsx is over its size budget and does not grow (`npm run sizes`);
 * a new moment is one line here.
 */
import { askRingsFire } from './ringsFire';
import { askLogoReveal } from './logoReveal';
import { setLiveStandby } from './liveShow';
import { standbyWanted } from './liveStandby';

/** The moments, by their MIDI action's name (lib/midi.ts). */
export type Moment = 'rings-fire' | 'logo-reveal' | 'standby-toggle';

const MOMENTS: Record<Moment, () => void> = {
  'rings-fire': askRingsFire,
  'logo-reveal': () => askLogoReveal(),
  // Asked at the press and not kept here: a card put up from the phone has to come down under the pad (PLAN 54r-0c-2a).
  // Reads what was last asked for (`standbyWanted`) rather than `standbyOn`, so a second press while the clip starts takes it back down (PLAN 54r-0c-2e).
  'standby-toggle': () => { void setLiveStandby(!standbyWanted()); },
};

/**
 * Fire `action` if it is a moment; false if it is not one. A type guard, so
 * App()'s switch still proves at compile time that every action is handled
 * (lib/unhandled.ts): what is left after the moments must be nothing.
 */
export function askMoment(action: string): action is Moment {
  const fire = (MOMENTS as Record<string, (() => void) | undefined>)[action];
  if (!fire) return false;
  fire();
  return true;
}
