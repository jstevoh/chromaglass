/**
 * Whether a slug's drop lets go of its air (stepDish.ts, the bubbles'
 * block): a chance of 0.45 × Bubbles × Sound Drive on each step a slug of
 * dye was dropped, rolled on the music's dice (PLAN 46e-7c).
 *
 * Air lives in the oil a slug carries down. Since the stalled-PR landing of
 * 2026-12-06 (#1258) kick air rises only at a slug's sites: the bloom cord,
 * a gated dropper on the kick's hit, lets go one slug a hit
 * (lib/areaCords.ts), its sites go on `musicDropsRef`, and `stepMusic.ts`
 * empties that list at every step's start, so the dish sees drops only on
 * the step a slug fell. 46e-7 read the roll as made every step and held it
 * to a chance a sixtieth (`chanceIn`): a slug is an event, one a hit at any
 * step rate, so that halved the air a second at 120 (0.225 a slug) and
 * doubled it at thirty (0.9). A chance an event is a chance an event: no
 * step's seconds in it. One draw a call, as before: a render's dice stay in
 * step. Its own function so `npm run toolrate` rolls the line the dish rolls.
 */
import type { Rng } from '../lib/rng';

export function musicAirRolls(dice: Rng, bubbleAmt: number, drive: number): boolean {
  return dice.float() < 0.45 * bubbleAmt * drive;
}
