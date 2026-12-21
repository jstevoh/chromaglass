/**
 * The steps owed after a governor move, a first frame and a plate laid
 * (19ak-66i), run by `npm run rungs` and written in a module beside it
 * because rungs.mjs is past 40 KB.
 *
 * What was reported: reloads in the cloud's recording check took 50 to 59 s.
 * A reload waits for the GPU's queue to drain, and on the cloud's software
 * GPU a step costs about 4.5 s, so a frame that queues four steps at once
 * holds the page for 18 s. Three frames did: the first (owed the whole page
 * load), the one after a plate was laid (owed the lay), and the one after
 * each governor move, because a move restarts the governor's frame average
 * at 16.7 ms and the frame's catch-up cap read that average as a GPU keeping
 * up. These lines hold the real functions the frame calls
 * (src/engine/frame/stepsOwed.ts) and the real governor, so each would have
 * been red on main: the cap read `frameMs`, the first interval was `now - 0`,
 * and a fresh lay was owed its interval.
 */

import { wallInterval, laidFresh, catchUpCap } from '../src/engine/frame/stepsOwed';

export function linesPace({ check, ladderAt, QualityGovernor }) {
  const { rungs } = ladderAt('local', 'strong', 2);

  // A GPU drawing slow frames until the governor moves; returns the
  // governor right after its first move, with the frame interval it heard.
  const slowUntilMove = (frameMs) => {
    const g = new QualityGovernor(rungs, 0, 0);
    let now = 0;
    for (let i = 0; i < 20000; i++) {
      now += frameMs / 1000;
      if (g.sample(frameMs / 1000, 1, now, false, frameMs * 0.9)) return { g, moved: true };
    }
    return { g, moved: false };
  };

  for (const ms of [100, 5550]) {
    const { g, moved } = slowUntilMove(ms);
    // That a move restarts `frameMs` is what made the old cap wrong; if it
    // ever stops doing so, this line says the scenario no longer holds.
    check(`at ${ms} ms frames the governor moves, and the move restarts its frame average`,
      moved && g.frameMs < 24, moved ? `frameMs ${g.frameMs.toFixed(1)} after the move` : 'it never moved');
    check(`and the frame after that move may still catch up only one step (${ms} ms frames)`,
      moved && catchUpCap(g.paceMs, 0, 4) === 1,
      `paceMs ${g.paceMs.toFixed(1)} → cap ${catchUpCap(g.paceMs, 0, 4)}; frameMs would give ${catchUpCap(g.frameMs, 0, 4)}`);
    const next = QualityGovernor.carry(g, rungs, 0, 0);
    check(`a governor carried to a new ladder keeps the pace it heard (${ms} ms frames)`,
      Math.abs(next.paceMs - g.paceMs) < 1e-9, `${g.paceMs.toFixed(1)} → ${next.paceMs.toFixed(1)}`);
  }

  {
    // A GPU that keeps up still gets its four, and ?warp keeps its own cap.
    const g = new QualityGovernor(rungs, 0, 0);
    let now = 0;
    for (let i = 0; i < 600; i++) { now += 1 / 60; g.sample(1 / 60, 1, now, false, 4); }
    check('a GPU keeping up at 60 fps may still catch up four steps',
      catchUpCap(g.paceMs, 0, 4) === 4, `paceMs ${g.paceMs.toFixed(1)}`);
    check('and ?warp is not capped by the frame interval', catchUpCap(200, 0, 16) === 16, `cap ${catchUpCap(200, 0, 16)}`);
    check('a solver past 10 ms a step on the CPU catches up one', catchUpCap(16.7, 12, 4) === 1, `cap ${catchUpCap(16.7, 12, 4)}`);
  }

  // The first frame: no frame before it, so no interval and nothing owed.
  check('the first frame is owed no time (it used to be owed the whole page load)',
    wallInterval(15.2, Number.NaN) === 0 && Math.abs(wallInterval(15.2, 15.1) - 0.1) < 1e-9,
    `first ${wallInterval(15.2, Number.NaN)} s, next ${wallInterval(15.2, 15.1).toFixed(3)} s`);

  // The frame after a lay: a new solver from nothing owes no steps; one
  // opened on a carry (moving liquid handed across) does; the same solver
  // seen again is not a lay.
  const a = {}, b = {};
  check('a plate laid from nothing owes no steps on the frame after',
    laidFresh(b, a, false) && laidFresh(a, null, false), 'a new lead solver, and the first one');
  check('but a plate opened on a carry, or the same plate again, is owed its frames',
    !laidFresh(b, a, true) && !laidFresh(a, a, false) && !laidFresh(null, a, false), 'carry, same, none');
}
