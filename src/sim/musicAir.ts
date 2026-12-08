/**
 * Whether the dish lets go of a music drop's air this step (stepDish.ts,
 * the bubbles' block): a chance of 0.45 × Bubbles × Sound Drive a sixtieth
 * of a second, rolled on the music's dice (PLAN 46e-7).
 *
 * It was that chance a step, tuned at sixty, so on a 120 Hz screen the dish
 * released twice the air a second. `chanceIn` holds the events a second at
 * any step rate, and is the chance itself at sixty, so sixty draws the same
 * dice against the same odds. One draw a call, as before: a render's dice
 * stay in step. Its own function so `npm run toolrate` rolls the line the
 * dish rolls.
 */
import type { Rng } from '../lib/rng';
import { chanceIn } from './stepping';

export function musicAirRolls(dice: Rng, bubbleAmt: number, drive: number, stepSeconds: number): boolean {
  return dice.float() < chanceIn(0.45 * bubbleAmt * drive, stepSeconds);
}
