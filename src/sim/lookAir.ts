/**
 * The air a look lays by itself: how many bubbles, how many at a time and
 * how large, from its Bubbles setting. The kick (stepDish.ts), Evolve
 * (stepEvolve.ts) and the stills renderer (scripts/lookstills-entry.ts) all
 * lay by these rules, so a plate left to the music keeps one law. Air the
 * player puts down by hand (the straw, a drop that swallows some) is not
 * held to them: a big bubble is there when somebody blows one.
 *
 * What was reported (the owner, 2026-12-26, from films of the shipped looks):
 * the bubbles are too distracting; and the choice, "fewer and quieter bubbles":
 * a few tiny ones, no big white discs. Measured on those films, a bubble's
 * middle stood at 59 to 86 of 100 beside liquid at 20 to 29, and in five of
 * the films 71 to 100% of everything white on the plate was a bubble.
 *
 * The white disc is right for the bubble that has it. A pocket of air wider
 * than the gap is pressed against both glasses, a pancake: no liquid under or
 * over it, so the lamp comes through bare. One narrower than the gap is a
 * ball with dyed liquid above and below, a small lens that shows the colour
 * it sits in. So the cure is not to dim the disc, which would paint a bubble
 * no dish has, but for a look to lay balls. The sizes it asked for were
 * already ball sizes (bubbles.ts `spawn`, 2026-12-22), but spawn's heavy tail
 * multiplies them by up to 2.4, and bubbles that touch join and add their
 * areas, so a plate left playing worked its way to pancakes. `npm run
 * quietair` counts them (PLAN 33q-6).
 *
 * All four rules open with the setting from QUIET_AIR up, and at 1 they are
 * what they were before: Fizz (presetsKinds.ts) is a dish of loose bubbles
 * chosen by name, and somebody who turns Bubbles all the way up has asked
 * for them.
 */
import type { Rng } from '../lib/rng';
import type { BubbleField } from '../lib/bubbles';
import { DISH_GAP_FIELD_METRES, DISH_GAP_RANGE, DISH_REST_GAP } from '../lib/turntable';

/** Up to here a look's air is a few small balls. The looks sit at 0.2, the built-in shows' loudest part at 0.25, a designed song's at 0.2, and Feeling Lucky stops short of it. */
export const QUIET_AIR = 0.3;
/** Bubbles at 1 carries this many before a kick or Evolve stops adding (3 + 14, as it always was). */
const FULL_COUNT = 17;
/** The largest a spawn makes of the size it is asked for (bubbles.ts `spawn`: 0.3 + 2.1 at the end of its tail). */
const TAIL = 2.4;

/** 0 up to QUIET_AIR, 1 at 1, with no corner at either end: a hand on the dial, or a fade between looks, sees no step. */
export function airOpen(amount: number): number {
  const t = Math.min(1, Math.max(0, (amount - QUIET_AIR) / (1 - QUIET_AIR)));
  return t * t * (3 - 2 * t);
}

/**
 * How many bubbles the plate may carry before the music and Evolve stop
 * adding. In proportion to the setting: it was 3 + 14 × Bubbles, whose 3 let
 * a look at 0.05 carry four and a look at 0.2 carry six.
 */
export function airCount(amount: number): number {
  return Math.round(FULL_COUNT * Math.min(1, Math.max(0, amount)));
}

/** Half the live gap at (x, y), in cells: the radius of the largest ball that fits between the glasses there (the dish's rest gap and its curve, as `BubbleField.pack` reads them). */
export function halfGapCells(field: BubbleField, x: number, y: number): number {
  const n = field.grid;
  const fx = (2 * x) / n - 1;
  const fy = (2 * y) / n - 1;
  const r2 = Math.min(1, fx * fx + fy * fy);
  const units = field.gapMetres / DISH_GAP_FIELD_METRES - DISH_REST_GAP * field.gapCurve * 2 * (r2 - 0.5);
  const held = Math.min(DISH_GAP_RANGE[1], Math.max(DISH_GAP_RANGE[0], units));
  return (0.5 * held * DISH_GAP_FIELD_METRES * n) / field.dishMetres;
}

/** The largest ball that fits at the dish's own gap, in cells, which is the gap halfway out on a curved dish: half the plate is wider than this, half narrower. */
const restBall = (field: BubbleField): number => (0.5 * field.gapMetres * field.grid) / field.dishMetres;

/**
 * May a look add to the air on the plate? Not past its count, and while quiet
 * not past one ball's worth of air between all of them. Nothing else holds an
 * evening's: a pocket between the glasses stays (PLAN 38b), and a plate with
 * the count alone to hold it joins three into one, sees room for two more,
 * and joins those on, so an hour of music still ends in a white disc. Held to
 * the air of one ball at the dish's own gap, every bubble the look laid can
 * join in one and it is still no wider than the liquid is deep. A bubble
 * blown by hand counts: with a big one there, the look adds nothing. A bubble
 * the liquid let go does not, while Fizz is up: that air is asked for on its
 * own dial, and a fizzing dish must not leave a kick with nothing to do. Nor
 * does what an air stone let go (lib/airStone.ts), which is held to a count of
 * its own and goes back into the liquid: counted, twelve of them on a look that
 * allows three left the kick 1 bubble in two minutes where it had 13. One of
 * them that has joined the look's air counts for the air in it.
 *
 * The rim of a curved dish is narrower, and a ball that size is pressed a
 * little flat out there. Held to the rim's gap instead, the default dish
 * (half as deep at its rim) had room for one bubble and then never another.
 */
export function airRoom(field: BubbleField, amount: number, fizz: number): boolean {
  let laid = 0;
  for (const b of field.bubbles) if (!(fizz > 0 && b.born) && b.co2 !== 1) laid++;
  if (laid >= airCount(amount)) return false;
  const open = airOpen(amount);
  if (open >= 1) return true;
  let air = 0;
  for (const b of field.bubbles) if (!(fizz > 0 && b.born)) air += (b.r * b.r + b.inject) * (1 - (b.co2 ?? 0));
  const ball = restBall(field);
  return air < (ball * ball) / 2 / (1 - open);
}

/**
 * The largest radius, in cells, a look's air comes in at. While quiet, the
 * smaller of the ball that fits here and the one that fits at the dish's own
 * gap, over the root of two, because two bubbles that join add their areas:
 * a pair of the largest is then still a ball, and shows the dye under it.
 * Opening, it runs up to the end of spawn's own tail, which holds nothing.
 */
export function largestAir(field: BubbleField, x: number, y: number, asked: number, amount: number): number {
  const ball = Math.min(restBall(field), halfGapCells(field, x, y)) / Math.SQRT2;
  const open = airOpen(amount);
  return open >= 1 ? Infinity : ball + (Math.max(ball, asked * TAIL) - ball) * open;
}

/**
 * Lay one event's air at (x, y): one bubble while quiet, two to four at 1.
 * One draw of the caller's dice whatever the setting, as before, so a
 * render's dice stay in step.
 */
export function layLookAir(field: BubbleField, dice: Rng, x: number, y: number, asked: number, spread: number, amount: number): void {
  const full = 2 + dice.int(3);
  const count = 1 + Math.round((full - 1) * airOpen(amount));
  field.spawn(x, y, asked, count, spread, largestAir(field, x, y, asked, amount));
}
