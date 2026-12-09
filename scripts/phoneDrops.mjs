/*
  How many drops a finger held on Drop, with Drop Height up, lets go of, for
  `phone.mjs`'s held-Drop line (moved here so phone.mjs, over its size budget,
  does not grow).

  One as it lands, then six a second (DROP_EVERY sixtieths of a second, PLAN
  46e-7, #1352): the tools pour the same a second at any step rate, so a plate
  stepping at 30 lets one go every fifth step of the finger's clock and at 120
  every twentieth. The line asked for one every ten steps until 19ak-44, which
  is six a second only at 60: it went red the first time the show shard ran on
  the Air, whose plate steps at 30 (6 drops over 27 steps on main 29e0841, the
  app right and the line stale). The MacBook Pro had run the shard before.

  Written out here rather than by calling the app's `everyDue`, so the line
  does not grade the app's clock with the app's clock. The rate is the
  solver's own (`chromaglassDebug().solver().stepRate`), read at landing and
  at lift: if it moved under the hold neither rate's count can be asked, and
  the line fails and says so rather than guess. At 60 a second the old
  per-step clock and the per-second one give the same count, so a green run
  at 60 proves only the count; the rate itself is `npm run toolrate`'s (the
  held dropper at 60 against 120), and the line says so when it runs at 60.
*/
export function heldDrops(steps, rate) {
  // Steps between drops, kept to a millionth as the clock keeps it, so at a rate
  // that is no multiple of six (40: every 6.666667) the boundary falls where it does.
  const every = Math.round(rate / 6 * 1e6) / 1e6;
  return 1 + Math.floor((steps - 1) / every);
}

/** Whether the count is right, and the words the line prints for it. */
export function heldDropsRead(laid, rate0, rate1) {
  if (!laid) return { counted: false, words: 'no hand, or chromaglassDebug().hands()[0].laid is gone' };
  const wanted = heldDrops(laid.steps, rate0);
  return {
    counted: laid.steps >= 10 && rate0 === rate1 && laid.drops === wanted,
    words: `${laid.drops} drops over ${laid.steps} steps at ${rate0}${rate1 !== rate0 ? ` then ${rate1} (the rate moved under the hold)` : ''} a second (${wanted} wanted)`
      + (rate0 === 60 && rate1 === 60 ? '; at 60 six a second and one every ten steps agree, so this run cannot tell them apart (toolrate holds the rate)' : ''),
  };
}
