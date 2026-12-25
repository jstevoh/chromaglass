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
 * answer less often. The size judged is the one the engine drew at where the
 * wall says it (`drawn`): a surface keeps the wall's size when the picture in
 * it was drawn at half of that, so the surface's own size can never fall.
 * `governed` false is a reading that never heard the governor that decides,
 * where "no step" would be a line that cannot fail. A grid nobody read is red
 * for the same reason: the first reading under the helper had none on either
 * side of the sleep, and "null before, null after" passed as the same grid.
 */
export function judgeSleep({ samples, sleep, wake, moves, governed = true }) {
  const span = (from, to) => samples.filter((s) => s.at >= from && s.at < to);
  const rate = (list) => {
    const secs = list.reduce((n, s) => n + s.seconds, 0);
    return secs > 0 ? list.reduce((n, s) => n + s.presented, 0) / secs : 0;
  };
  const before = span(sleep - BEFORE_S, sleep), after = span(wake + BACK_S, Infinity);
  if (before.length < 5 || after.length < 5) return [['the reading covers the wall before the sleep and after the wake', false, `${before.length} samples before, ${after.length} after`]];
  const size = (s) => s.drawn || s.size || '', area = (s) => { const [w, h] = size(s).split('x').map(Number); return w * h || 0; };
  const was = before.at(-1), is = after.at(-1);
  const best = samples.filter((s) => s.at < sleep).reduce((a, b) => (area(b) > area(a) ? b : a));
  const asleep = span(sleep + 3, wake);
  const hz = [rate(before), rate(asleep), rate(after)];
  // The tap hands on packets whether or not anything plays, so a sound input that did not come back is a count that stopped.
  const heard = (list) => { const l = list.filter((s) => s.tapped); return l.length < 2 ? 0 : (l.at(-1).packets - l[0].packets) / (l.at(-1).at - l[0].at); };
  const listening = before.some((s) => s.tapped), ear = [heard(before), heard(after)];
  const late = moves.filter((m) => m.at >= sleep && m.at < wake + BACK_S);
  return [
    ['the reading covers the wall before the sleep and after the wake', true, `${before.length} samples before, ${after.length} after`],
    ['the displays really slept (the wall presented under half its rate)', hz[1] < hz[0] / 2, `${hz[1].toFixed(1)}/s asleep, ${hz[0].toFixed(1)}/s before`],
    ['the wall was whole when the sleep began', area(was) > 0 && area(was) === area(best), `${size(best)} at its largest, ${size(was)} at the sleep`],
    ['the wall comes back at the size it had', size(is) === size(was) && !!size(was), `${size(was)} before, ${size(is)} after`],
    ['and with the grid it had', was.grid > 0 && is.grid === was.grid, `${was.grid} before, ${is.grid} after`],
    ['and at the rate it had', hz[2] >= hz[0] * 0.9, `${hz[0].toFixed(1)}/s before, ${hz[2].toFixed(1)}/s after`],
    ['the sleep cost no quality step', governed && late.length === 0, !governed ? 'the governor was never heard' : late.length ? late.map((m) => `${(m.at - sleep).toFixed(1)} s ${m.why} → rung ${m.rung}, ${m.stepRate} steps`).join('; ') : 'none'],
    ...(listening ? [['and the Mac\'s sound is still heard', ear[0] > 0 && ear[1] >= ear[0] * 0.9, `${ear[0].toFixed(1)} packets/s before, ${ear[1].toFixed(1)}/s after`]] : []),
  ];
}

/** A hole this long (ms) in a script that wakes once a second is a Mac that slept, not a late timer. */
const HOLE_MS = 5000;

/**
 * What a person did to the Mac, from a script's own seconds: `t` when each came
 * and `shut` whether the lid was closed then. `sleep` and `wake` are the
 * moments it began and ended (`wake` 0 while it is still going on), `slept` the
 * milliseconds the Mac was really asleep. A closed lid and a sleep are kept
 * apart: on power with a projector plugged in, the lid may close and the Mac
 * stay awake, and a wall that stopped then is a fault, not a sleep. A Mac that
 * dozes and wakes behind a closed lid is still away until the lid opens.
 */
export function byHandRead(seconds) {
  let sleep = 0, wake = 0, slept = 0, lid = false;
  for (let i = 1; i < seconds.length && !wake; i++) {
    const { t, shut } = seconds[i], was = seconds[i - 1], hole = t - was.t > HOLE_MS;
    if ((hole || shut) && !sleep) sleep = was.t;
    if (hole) slept += t - was.t;
    if (shut) lid = true;
    if (sleep && !shut) wake = t;
  }
  return { sleep, wake, slept, lid };
}
