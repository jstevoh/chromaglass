/**
 * The verdict on the projector's wall through a display sleep (PLAN 54r-0e),
 * apart from the Mac script that takes the reading (scripts/sleepwake.mjs) so
 * `npm run rungs` can hold its known answers: bundled together, the script's own
 * "was I the one started" test answers yes and the bundle runs the Mac's part.
 */

/** Seconds of the wall read before the sleep, once it has settled. */
const BEFORE_S = 15;
/** Seconds the wall has to come back in, after the wake: the projector finds its signal again in 3 to 6. */
export const BACK_S = 15;

/**
 * The verdict, pure, so its known answers run in node (scripts/rungs-sleep.mjs).
 * `samples` are one a second, `at` in seconds on the script's clock; `sleep`
 * and `wake` the moments the displays were told. Rates are over the samples'
 * own spans, since a page asked once a second while the displays sleep may
 * answer less often.
 */
export function judgeSleep({ samples, sleep, wake, moves }) {
  const span = (from, to) => samples.filter((s) => s.at >= from && s.at < to);
  const rate = (list) => {
    const secs = list.reduce((n, s) => n + s.seconds, 0);
    return secs > 0 ? list.reduce((n, s) => n + s.presented, 0) / secs : 0;
  };
  const before = span(sleep - BEFORE_S, sleep), after = span(wake + BACK_S, Infinity);
  if (before.length < 5 || after.length < 5) return [['the reading covers the wall before the sleep and after the wake', false, `${before.length} samples before, ${after.length} after`]];
  const was = before.at(-1), is = after.at(-1);
  const asleep = span(sleep + 3, wake);
  const hz = [rate(before), rate(asleep), rate(after)];
  const late = moves.filter((m) => m.at >= sleep && m.at < wake + BACK_S);
  return [
    ['the reading covers the wall before the sleep and after the wake', true, `${before.length} samples before, ${after.length} after`],
    ['the displays really slept (the wall presented under half its rate)', hz[1] < hz[0] / 2, `${hz[1].toFixed(1)}/s asleep, ${hz[0].toFixed(1)}/s before`],
    ['the wall comes back at the size it had', is.size === was.size && !!was.size, `${was.size} before, ${is.size} after`],
    ['and at the rate it had', hz[2] >= hz[0] * 0.9, `${hz[0].toFixed(1)}/s before, ${hz[2].toFixed(1)}/s after`],
    ['the sleep cost no quality step', late.length === 0, late.length ? late.map((m) => `${(m.at - sleep).toFixed(1)} s ${m.why} → rung ${m.rung}, ${m.stepRate} steps`).join('; ') : 'none'],
  ];
}
