/**
 * The quality ladder through a display sleep (PLAN 54r-0e, the sleep half), run
 * by `npm run rungs` and written in a module beside it because rungs.mjs is past
 * 40 KB.
 *
 * What was reported (2026-12-24, the native app on a 4K projector): the displays
 * slept 20 s, and the wall came back by itself at 1440x810 where it had been
 * 1920x1080, with 34 to 43 new frames a second where it had had 59, and was
 * still so half a minute later. 1440x810 is exactly the ladder's fourth rung on
 * that stage, and half the steps is its other lever, so what shrank the wall was
 * the governor. What is asked here is whether the sleep itself can make it.
 *
 * Frames that stop cannot. Frames that keep coming at the pace they had cannot.
 * Frames that come faster than the wall ever asked for them can. The control is the
 * line a cure must not break: a machine that truly cannot keep up still steps down.
 *
 * And the Mac's own reading of the same thing (scripts/sleepwake.mjs) is judged
 * by a function kept pure for this: its known answers are the last lines.
 */
import { byHandRead, judgeSleep } from './sleepjudge.mjs';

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

  const gap = throughSleep(() => null);
  check('a display asleep for 20 s, its frames stopped outright, leaves the quality where it was (54r-0e)', gap.same && gap.moves.length === 0, said(gap));

  // The same plate as the helper draws it on a 4K wall, read on that Mac at 9 ms of GPU a
  // frame. Asked by the wall 60 times a second it holds; asked by the laptop's 120, which is
  // what a sleeping wall's silence hands it to, it gives up pixels, and here half a minute awake
  // again has not brought them back. So the pace is what a sleep must not change: PlateClock.
  const WALL = { workMs: 3, gpuMs: 9, stepMs: 1.5 };
  const paced = throughSleep(() => 1 / 60, () => WALL);
  check('a 4K plate still asked 60 times a second through the sleep keeps its quality', paced.same && paced.moves.length === 0, said(paced));
  const raced = throughSleep(() => 1 / 120, () => WALL);
  check('the control: the same plate asked 120 times a second through it does step down, so the pace is what must hold', raced.moves.length > 0, said(raced));

  // The control: a second a frame, spent drawing. It must go on stepping down.
  const drowned = throughSleep(() => 1, (dt) => (dt > 0.5 ? { workMs: 3, gpuMs: 950, stepMs: 400 } : EASY));
  check('and a GPU that really needs a second a frame still steps down', !drowned.same && drowned.after.rung > drowned.before.rung, said(drowned));

  // The Mac reading's judge, on the case reported and on a clean one.
  const WHOLE = { size: '1920x1080', grid: 512, rate: 59 };
  const reading = (after) => {
    const samples = [];
    for (let at = -15; at <= 80; at++) {
      const s = at < 0 ? { ...WHOLE } : at < 20 ? { ...WHOLE, rate: 0 } : { ...WHOLE, ...after };
      samples.push({ at, seconds: 1, presented: s.rate, size: s.size, drawn: s.drawn, grid: s.grid });
    }
    return samples;
  };
  const clean = judgeSleep({ samples: reading({}), sleep: 0, wake: 20, moves: [] });
  const shrunk = judgeSleep({ samples: reading({ size: '1440x810', rate: 38 }), sleep: 0, wake: 20, moves: [{ at: 10, why: 'frames', rung: 3, stepRate: 30 }] });
  const red = (lines) => lines.filter(([, ok]) => !ok).map(([name]) => name);
  check('the Mac reading of a sleep passes a wall that came back whole', clean.length > 0 && red(clean).length === 0, red(clean).join('; ') || `${clean.length} lines green`);
  // Under the helper the surface keeps the wall's size whatever was drawn into it.
  const soft = judgeSleep({ samples: reading({ drawn: '960x540', grid: 384 }), sleep: 0, wake: 20, moves: [{ at: 25, why: 'dropping', rung: 5, stepRate: 60 }] });
  const early = judgeSleep({ samples: reading({}).map((s) => (s.at < -10 ? { ...s, size: '3840x2160' } : s)), sleep: 0, wake: 20, moves: [] });
  const deaf = judgeSleep({ samples: reading({}), sleep: 0, wake: 20, moves: [], governed: false });
  const blind = judgeSleep({ samples: reading({}).map((s) => ({ ...s, grid: null })), sleep: 0, wake: 20, moves: [] });
  check('and fails a reading that never saw the solver\'s grid', red(blind).length === 1 && /grid/.test(red(blind)[0]), red(blind).join('; ') || 'passed');
  check('and fails the wall as it was reported, on its size, its rate and its quality step', red(shrunk).length === 3, red(shrunk).join('; '));
  check('and fails a full-size surface with half a picture drawn into it, and a coarser grid', red(soft).length === 3, red(soft).join('; '));
  check('and fails a wall that had shrunk before the sleep began, and a governor nobody heard', red(early).length === 1 && red(deaf).length === 1, [...red(early), ...red(deaf)].join('; '));
  // The Mac's sound, tapped: packets every second, or none after the wake.
  const listened = (after) => { let n = 0; return reading({}).map((s) => ({ ...s, tapped: true, packets: (n += s.at < 0 ? 40 : s.at < 20 ? 0 : after) })); };
  const [kept, lost] = [40, 0].map((after) => red(judgeSleep({ samples: listened(after), sleep: 0, wake: 20, moves: [] })));
  check('and fails a wall that came back whole to a sound input that did not', kept.length === 0 && lost.length === 1 && /sound/.test(lost[0]), lost.join('; '));

  // What a person did, from the script's own seconds: a sleep is a hole in them, a lid is read.
  const secs = (...parts) => parts.reduce((out, [t, shut]) => [...out, { t: t * 1000, shut: !!shut }], []);
  const nap = byHandRead(secs([0], [1], [2], [40], [41])), clam = byHandRead(secs([0], [1], [2, 1], [3, 1], [4])), doze = byHandRead(secs([1], [2, 1], [30, 1], [31, 1], [60], [61]));
  const none = byHandRead(secs([0], [1], [2.4], [6])), still = byHandRead(secs([0], [1], [2, 1], [3, 1]));
  const read = (r) => [r.sleep / 1000, r.wake / 1000, r.slept / 1000, r.lid ? 'lid' : 'no lid'].join(' ');
  check('a sleep by hand is the hole in the seconds, a lid closed on a Mac that stays awake is not a sleep, and a doze behind the lid ends when it opens',
    read(nap) === '2 40 38 no lid' && read(clam) === '1 4 0 lid' && read(doze) === '1 60 57 lid', [nap, clam, doze].map(read).join('; '));
  check('and nobody touching it, or a lid still closed, is no wake', !none.sleep && !none.wake && still.sleep > 0 && !still.wake, `${read(none)}; ${read(still)}`);
}
