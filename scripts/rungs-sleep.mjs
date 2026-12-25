/**
 * The quality ladder through a display sleep (PLAN 54r-0e, the sleep half), run
 * by `npm run rungs` and written in a module beside it because rungs.mjs is past
 * 40 KB.
 *
 * What was reported (2026-12-24, the native app on a 4K projector): the displays
 * slept 20 s, and the wall came back by itself at 1440x810 where it had been
 * 1920x1080, with 34 to 43 new frames a second where it had had 59, and was
 * still so half a minute later. 1440x810 is exactly the ladder's fourth rung on
 * that stage, and half the steps is its other lever, so the suspect was the
 * governor: a sleeping display hands out frame ticks slowly, and a frame that
 * waited for a tick reads the same as a frame the machine could not draw in time.
 *
 * Replayed here with the real governor and the ladder that show had. Its verdict
 * on the reported case is the first line below. The lines after it are the ones a
 * cure must not break: a machine that truly cannot keep up still steps down,
 * whatever its frames are over, and one long gap (a link that stops outright)
 * goes on changing nothing.
 *
 * And the Mac's own reading of the same thing (scripts/sleepwake.mjs) is judged
 * by a function kept pure for this: its known answers are the last lines.
 */
import { judgeSleep } from './sleepjudge.mjs';

const STAGE = { width: 1920, height: 1080 };
/** A plate that keeps up: what the machine that showed the fault spends on a frame, of 16.7 ms. */
const EASY = { workMs: 3, gpuMs: 6, stepMs: 1.5 };

export function linesSleep({ check, ladderAt, QualityGovernor }) {
  const { rungs, start } = ladderAt('local', 'strong', 2, STAGE);

  // Forty seconds awake at 60 Hz, `asleep(t)` for the interval of each frame through 20 s of
  // sleep (null: no frame until the wake), then half a minute awake.
  const throughSleep = (asleep, cost = () => EASY) => {
    const g = new QualityGovernor(rungs, start, start);
    let now = 100, last = now;
    const frame = (dt) => {
      now += dt;
      const c = cost(dt);
      g.sample(now - last, c.workMs, now, false, c.gpuMs, c.stepMs, 1, false);
      last = now;
    };
    const awake = (s) => { for (const end = now + s; now < end;) frame(1 / 60); };
    awake(40);
    const before = { rung: g.rungIndex, steps: g.stepRate, moves: g.moveLog.length };
    for (const slept = now, end = now + 20; now < end;) {
      const dt = asleep(now - slept);
      if (dt === null) { now = end; break; }
      frame(dt);
    }
    awake(30);
    const after = { rung: g.rungIndex, steps: g.stepRate };
    const moves = g.moveLog.slice(before.moves).map((m) => `${m.why} to rung ${m.rung} at ${m.stepRate} steps`);
    return { same: after.rung === before.rung && after.steps === before.steps, before, after, moves };
  };
  const said = ({ before, after, moves }) => `rung ${before.rung} at ${before.steps} steps, then rung ${after.rung} at ${after.steps}${moves.length ? ` (${moves.join(', ')})` : ''}`;

  const ticks = throughSleep(() => 1);
  check('a display asleep for 20 s, its ticks a second apart, leaves the quality where it was (54r-0e)', ticks.same, said(ticks));
  const gap = throughSleep(() => null);
  check('and one long gap, the ticks stopped outright, changes nothing', gap.same && gap.moves.length === 0, said(gap));

  // The control: the same one-second frames, spent drawing. It must go on stepping down.
  const drowned = throughSleep(() => 1, (dt) => (dt > 0.5 ? { workMs: 3, gpuMs: 950, stepMs: 400 } : EASY));
  check('and a GPU that really needs a second a frame still steps down', !drowned.same && drowned.after.rung > drowned.before.rung, said(drowned));

  // The Mac reading's judge, on the case reported and on a clean one.
  const reading = (after) => {
    const samples = [];
    for (let at = -15; at <= 80; at++) {
      const s = at < 0 ? { size: '1920x1080', rate: 59 } : at < 20 ? { size: '1920x1080', rate: 0 } : after;
      samples.push({ at, seconds: 1, presented: s.rate, size: s.size });
    }
    return samples;
  };
  const clean = judgeSleep({ samples: reading({ size: '1920x1080', rate: 59 }), sleep: 0, wake: 20, moves: [] });
  const shrunk = judgeSleep({ samples: reading({ size: '1440x810', rate: 38 }), sleep: 0, wake: 20, moves: [{ at: 10, why: 'frames', rung: 3, stepRate: 30 }] });
  const red = (lines) => lines.filter(([, ok]) => !ok).map(([name]) => name);
  check('the Mac reading of a sleep passes a wall that came back whole', clean.length > 0 && red(clean).length === 0, red(clean).join('; ') || `${clean.length} lines green`);
  check('and fails the wall as it was reported, on its size, its rate and its quality step', red(shrunk).length === 3, red(shrunk).join('; '));
}
