/**
 * Fading a look in by hand: how the dye follows the bar (PLAN 10-go-t). Only
 * arithmetic; `frame/stepHandFade.ts` is the step that lays and thins with it,
 * and `lib/handFade.ts` holds what the page needs of the same bar.
 *
 * A timed look change only goes forward. `newShare` is how much of the dye on
 * the glass is the new look's at each place of the bar, and `thinFor` what has
 * to be thinned and added to go from one share to another in either direction.
 */
import { HANDOFF_KEEP } from '../sim/stepping';

const c01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/*
  The dye moves over the middle four fifths of the bar. The ends are for the
  settings alone, so a bar that is nudged and put back leaves the old look's
  dye as it was: the same picture, and not the old look laid again.
*/
const DYE_FROM = 0.1;
const DYE_OVER = 0.8;
/** How much of the dye on the glass is the new look's at place `at`, from HANDOFF_KEEP to all but HANDOFF_KEEP. */
export function newShare(at: number): number {
  const u = c01((at - DYE_FROM) / DYE_OVER);
  return HANDOFF_KEEP + (1 - 2 * HANDOFF_KEEP) * u;
}
/** Whether the bar has come far enough in for the dye to move at all. */
export const dyeMoves = (at: number): boolean => at > DYE_FROM;
/** Where the second plate's old dye starts to go: not before the middle (`stepHandFade.ts` says why), and all of it by the top. */
export const rearShare = (at: number): number => newShare(DYE_FROM + DYE_OVER * c01((at - 0.5) / 0.4));

/**
 * From a plate that is `was` parts new look to one that is `now`: what to thin
 * everything on it by, and how much of a seed to add in its place (the new
 * look's going up, the old one's coming back).
 *
 * Thinning by k and adding (1 - k) of the new look's seed to a plate of
 * (1 - was) old and `was` new leaves k(1 - was) old, so k is the ratio of the
 * old look's shares; coming back it is the ratio of the new one's. Both end
 * with a whole plate's worth of dye, so a bar resting anywhere neither drains
 * the glass nor fills it.
 */
export function thinFor(was: number, now: number): { thin: number; add: number; up: boolean } {
  const up = now >= was;
  const thin = up ? (1 - now) / Math.max(1e-6, 1 - was) : now / Math.max(1e-6, was);
  return { thin: c01(thin), add: c01(1 - thin), up };
}
