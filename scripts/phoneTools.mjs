/**
 * The phone dock's tools, for `npm run phone` (beside it because phone.mjs
 * holds at its size ceiling, `npm run sizes`).
 *
 * Rings (PLAN 56-1a) is in the dock only while Vortex Rings is not on hold
 * (src/lib/vortexHold.ts, PLAN 56-1k). The hold is read from that file, so
 * the list follows the app's own state rather than a copy of it, and
 * `heldRings` checks the held state itself: no Rings button at all, not
 * merely one left out of the list phone.mjs taps.
 */
import { readFileSync } from 'node:fs';

export const RINGS_HELD = /export const VORTEX_ON_HOLD = true;/.test(readFileSync('src/lib/vortexHold.ts', 'utf8'));
export const TOOLS = ['dropper', 'spray', 'splatter', 'pour', 'streak', 'blow', 'press', 'finger', 'magnet', 'spin', 'stirbar', ...(RINGS_HELD ? [] : ['rings'])];
/** While held, a line of phone.mjs's: the dock has no Rings button. */
export async function heldRings(check, label, page) {
  if (RINGS_HELD) check(`${label}: Rings on hold, not in the dock`, (await page.getByTestId('phone-tool-rings').count()) === 0);
}
