/*
  The dish the hand rocks, for `npm run eargc`'s music step (PLAN 57-32d), whose
  straws are blown along its lean (airLean.ts, PLAN 57-32). Poster rocks at 0.5,
  so the step reads the hand on every step it has cords, and the check's host
  gave it none: from the day the two were joined the step threw there and no bar
  below it was read. Not a level hand, which reads as no lean: the app's own,
  taken through its frame as `stepDish.ts` takes it (the song heard, the kick, a
  step), rocking for the first 400 steps and swaying after, since the lean is
  read down one path in a stroke and another in a sway. It is the dish's step
  that moves the hand, so the poses are made here, before any window, and the
  bytes measured stay the music's own. Two seconds first, so that every pose has
  every field.

  That the lean was read is told by its answer, not by a flag: `rocking` stays
  true from one step to the next, and with the step reading the dish once and
  never again it still said 600 of 600. So the last answer is spoilt before each
  step, and the step must put back this pose's own direction, or leave it spoilt
  where the dish is level. Poster has no straw of its own, so what a breath
  makes of the lean is not measured (57-32e).
*/
export const SPOILT = -9;

/** The poses, one a step at 120 a second, and the direction each leans, SPOILT where it is level; how many parts of a stroke they go through, and the steps of a sway in a window of 600. */
export function rockedDish({ SongShape, BarGrid, restingHand, hearRock, kickRock, stepRock }) {
  const dish = [], ways = new Float64Array(800), hand = restingHand();
  const steady = { ...new SongShape().now, section: 'steady', intensity: 0.6 }, noBar = new BarGrid().now;
  for (let i = -240; i < 800; i++) {
    hearRock(hand, steady, noBar, i < 400 ? 'rock' : 'sway');
    if (i % 60 === 0) kickRock(hand, 0.7, 1, (((i / 60) % 4) + 4) % 4, 0.5);
    stepRock(hand, 1 / 120);
    if (i < 0) continue;
    dish.push({ ...hand });
    ways[i] = Math.sqrt(hand.x * hand.x + hand.y * hand.y) > 1e-3 ? Math.atan2(hand.y, hand.x) : SPOILT;
  }
  const stages = new Set(dish.slice(0, 400).map((d) => d.stage)).size, swayed = dish.slice(400, 600).filter((d) => d.high > 0.1).length;
  return { dish, ways, stages, swayed };
}
