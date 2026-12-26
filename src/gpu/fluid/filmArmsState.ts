/**
 * The galaxy's clock and the music's strikes on it (PLAN 59-60, fluid/filmArms.ts): numbers only, so the core can hold it.
 *
 * Film Pulse and Film Stars are levels, as every setting a cord drives is, and what the arms need
 * is the moment one goes up. `Struck` finds it: a rise of 0.12 (a fifth of a full hit through the
 * look's cords, which are 0.6 deep) from the lowest it has been since the last strike let go, which
 * is once it has fallen to 0.6 of its height, so a run of kicks that never quite dies away still
 * fires on each. The rise is the point: asked only to be over a mark, one kick's own tail fired
 * three times on its way down (`npm run filmarms` 1).
 */
import { ARMS_FRONT } from '../wgsl/filmArms';

/** A level's strikes: `peak` is the height of the one under way, 0 while armed; `low` the lowest it has been while armed. */
export interface Struck { peak: number; low: number }
/** One step of a level: true on the step it is struck. */
export function strike(s: Struck, level: number): boolean {
  if (s.peak > 0) {
    if (level < 0.6 * s.peak) { s.peak = 0; s.low = level; }
    else if (level > s.peak) s.peak = level;
    return false;
  }
  s.low = Math.min(s.low, level);
  if (!(level > s.low + 0.12)) return false;
  s.peak = level;
  return true;
}

export interface FilmArmsState { t: number; near: number; far: number; height: number; seed: number; pulse: Struck; stars: Struck }
export const armsAtRest = (): FilmArmsState => ({ t: 0, near: -1, far: -1, height: 0, seed: 0, pulse: { peak: 0, low: 0 }, stars: { peak: 0, low: 0 } });
export const copyArms = (s: FilmArmsState): FilmArmsState => ({ ...s, pulse: { ...s.pulse }, stars: { ...s.stars } });

/** One step of the arms' clock and the music's two strikes on them. */
export function stepArms(s: FilmArmsState, seconds: number, pulse: number, stars: number): void {
  s.t += seconds;
  // A front past the rim is gone; one still on the plate goes on as the older of the two.
  if (s.near >= 0) s.near += ARMS_FRONT * seconds;
  if (s.far >= 0) s.far += ARMS_FRONT * seconds;
  if (strike(s.pulse, pulse)) { s.far = s.near; s.near = 0; s.height = 0; }
  s.height = Math.max(s.height, s.pulse.peak);
  if (strike(s.stars, stars)) s.seed = (s.seed + 1) % 64;
}
