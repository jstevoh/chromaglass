/**
 * What a step costs at each step rate (53-2b, 14aa-4), run by `npm run rungs`
 * and written in a module beside it because rungs.mjs is past 40 KB.
 *
 * What was reported: the governor "still believes 30 steps a second halves
 * the work" (53-2b). A step at thirty covers twice the time, so the solver
 * runs more pressure passes and a second levelling pass in it, and on the
 * owner's laptop a step at thirty was measured near twice sixty's. The
 * governor kept one cost per grid and did not say which rate it was read
 * at, so three things went wrong on a plate whose step grows with its
 * length, each replayed here on the real governor:
 *
 *  - the drop to thirty read the dearer step as a different plate, and
 *    after five seconds threw away every kept cost, every rung it had
 *    left and the rung it had held (the one the next launch opens on);
 *    the return to sixty threw them away again;
 *  - sixty was priced with thirty's step, so it never came back on a plate
 *    whose step at sixty fits the frame and whose step at thirty does not;
 *  - a rung left for cost was tried again after a rate change, because the
 *    record that it had been left went with the rest.
 *
 * The machine here is a stand-in with one honest property: a step at
 * thirty costs `k` times a step at sixty, whatever the grid. `k` 1 is the
 * plate the old model was right about and is the control: its lines pass
 * before and after. The frames are a 60 Hz display's, the steps owed are
 * counted the way the frame counts them, and the costs reach the governor
 * the way the GPU's timestamps do (the draw, the step, how many steps).
 * The busy spell is five seconds of frames that each took two refreshes,
 * which is what another tab or a compositor does to the plate, and what
 * sends the governor to thirty in the first place.
 */

import { StepRates } from '../src/lib/stepRates';

const REFRESH_MS = 1000 / 60;

export function linesRates({ check, ladderAt, QualityGovernor }) {
  // A Retina laptop's ladder: 768²@2, 512²@2, 512²@1, 384²@1, 256²@1, opening on the third.
  const { rungs, start } = ladderAt('local', 'strong', 2);

  // Play `seconds` of frames on `machine` (what the draw and one step cost on
  // this rung at this rate, and the share of frames that miss a refresh for
  // real); `busy` is a list of [from, for] seconds in which every frame takes
  // two refreshes. Returns the moves, and once a second what the governor
  // keeps: the rate, the rung, the kept step cost at this grid, the rung it
  // has held and the grids it has left.
  const replay = (machine, { seconds = 240, busy = [] } = {}) => {
    const g = new QualityGovernor(rungs, start, 0);
    let x = 1;
    const next = () => {
      x = (x * 1664525 + 1013904223) >>> 0;
      return x / 2 ** 32;
    };
    let t = 0;
    let last = 0;
    let owed = 0;
    let second = 0;
    const moves = [];
    const trail = [];
    while (t < seconds * 1000) {
      const cost = machine(g.rung, g.stepRate, t / 1000);
      const held = busy.some(([from, len]) => t >= from * 1000 && t < (from + len) * 1000);
      t += held || next() < (cost.miss ?? 0) ? 2 * REFRESH_MS : REFRESH_MS;
      const dt = (t - last) / 1000;
      last = t;
      // The frame's own count of steps owed: whole steps of the time passed,
      // with the catch-up cap the frame reads from the governor's average.
      const stepS = 1 / g.stepRate;
      const catchUp = g.frameMs > 40 ? 1 : g.frameMs > 24 ? 2 : 4;
      owed = Math.min(owed + dt, stepS * catchUp + 1e-9);
      const steps = Math.floor(owed / stepS + 1e-9);
      owed -= steps * stepS;
      if (g.sample(dt, 1, t / 1000, false, cost.draw + cost.step * steps, cost.step, steps)) {
        const m = g.moveLog.at(-1);
        moves.push({ at: t / 1000, why: m.why, grid: g.rung.grid, dpr: g.rung.dpr, rate: g.stepRate });
      }
      if (t / 1000 >= second + 1) {
        second = Math.floor(t / 1000);
        const memo = g.memo();
        trail.push({
          at: second,
          rate: g.stepRate,
          grid: g.rung.grid,
          dpr: g.rung.dpr,
          step: memo.stepAt[g.rung.grid],
          held: memo.held ? `${memo.held.grid}²@${memo.held.dpr}` : null,
          left: Object.keys(memo.leftAt).map(Number),
        });
      }
    }
    return { g, moves, trail };
  };

  // A plate: the draw costs `draw` ms at one device pixel and grows with the
  // pixels; a step costs `step60` ms on 512² at sixty, grows with the cells
  // (`big` times on 768², 2.25 by cells), and costs `k` times that at thirty.
  const plate = (step60, k, { draw = 1.5, big = 2.25, miss = () => 0 } = {}) => (rung, rate, at) => ({
    draw: draw * rung.dpr ** 2,
    step: step60 * (rung.grid === 768 ? big : (rung.grid / 512) ** 2) * (rate === 30 ? k : 1),
    miss: miss(rung, rate, at),
  });

  const say = (moves) => moves.map((m) => `${m.at.toFixed(1)}s ${m.why} ${m.grid}²@${m.dpr}/${m.rate}`).join(', ') || 'no move';
  const lost = (trail) => {
    const first = trail.findIndex((s) => s.held);
    return first < 0 ? [-1] : trail.slice(first).filter((s) => !s.held).map((s) => s.at);
  };
  const near = (a, b, within = 0.1) => Math.abs(a / b - 1) <= within;
  const BUSY = { busy: [[60, 5]] };

  // 1. The control. A plate whose step costs the same at both rates is the
  // one the old model was right about: the busy spell sends it to thirty,
  // sixty comes back after the wait, and nothing kept is lost on the way.
  {
    const r = replay(plate(2.5, 1), BUSY);
    const down = r.moves.find((m) => m.rate === 30);
    const up = down && r.moves.find((m) => m.at > down.at && m.rate === 60);
    const gone = lost(r.trail);
    check(
      'a step that costs the same at thirty (the control): a busy spell drops the rate, sixty returns, and the held rung is kept throughout',
      !!down && !!up && gone.length === 0 && r.g.stepRate === 60,
      `${say(r.moves)}; held rung missing at ${gone.length ? gone.slice(0, 4).join(', ') + ' s' : 'no second'}`,
    );
  }

  // 2. The same plate with a step at thirty 1.6 times sixty's. The moves are
  // the same; what must also hold is the memory. Read once a second: the rung
  // held is never forgotten once kept, the kept cost while at thirty is
  // thirty's (2.5 × 1.6 = 4.0 ms) and after the return it is sixty's again
  // (2.5 ms), rescaled at the change and not relearnt from an empty table.
  // The cost is read four seconds after each change, on purpose: a governor
  // that wipes its table measures the step again within half a minute and
  // reads the right figure by then, so a later reading passes with the fault
  // in (a skeptic's control, 2026-12-25: with the rescale off this read 4.0
  // and 2.5 ms at thirty seconds, and 2.5 and 4.0 ms, the other rate's, at four).
  {
    const r = replay(plate(2.5, 1.6), BUSY);
    const down = r.moves.find((m) => m.rate === 30);
    const up = down && r.moves.find((m) => m.at > down.at && m.rate === 60);
    const gone = lost(r.trail);
    const atThirty = down && r.trail.find((s) => s.at >= down.at + 4 && s.rate === 30);
    const atSixty = up && r.trail.find((s) => s.at >= up.at + 4 && s.rate === 60);
    check(
      'a step 1.6 times dearer at thirty: the rung held survives the drop to thirty and the return to sixty',
      !!down && !!up && gone.length === 0,
      `${say(r.moves)}; held rung missing at ${gone.length ? gone.slice(0, 4).join(', ') + (gone.length > 4 ? ` and ${gone.length - 4} more` : '') + ' s' : 'no second'}`,
    );
    check(
      'a step 1.6 times dearer at thirty: four seconds after each change the kept cost is already the new rate\'s (4.0 ms at thirty, 2.5 ms back at sixty)',
      !!atThirty && near(atThirty.step, 4.0) && !!atSixty && near(atSixty.step, 2.5),
      `kept ${atThirty ? atThirty.step?.toFixed(2) : '?'} ms four seconds into thirty, ${atSixty ? atSixty.step?.toFixed(2) : '?'} ms four seconds after the return to sixty`,
    );
  }

  // 3. A heavier plate: 6 ms of draw and a 3.2 ms step fit sixty (9.2 of 11 ms),
  // and at thirty the step is 5.12 ms (11.12 ms a frame that holds one). Priced
  // with thirty's step, sixty never fits and the plate stays at thirty for
  // good; priced with its own, it comes back when the wait is over.
  for (const [step60, k] of [[3.2, 1.6], [2.5, 2]]) {
    const r = replay(plate(step60, k), BUSY);
    const down = r.moves.find((m) => m.rate === 30);
    const up = down && r.moves.find((m) => m.at > down.at && m.rate === 60);
    check(
      `a ${step60} ms step that costs ${k} times as much at thirty: sixty steps a second comes back after the busy spell and holds`,
      !!down && !!up && up.at - down.at <= 100 && r.g.stepRate === 60 && r.g.rung.grid === 512 && r.g.rung.dpr === 2,
      `${say(r.moves)}; ends ${r.g.rung.grid}²@${r.g.rung.dpr} at ${r.g.stepRate}`,
    );
  }

  // 4. A rung left for cost stays left across a rate change. 768² costs five
  // times 512² here (7.5 ms a step: 13.5 ms a frame, past the 13.2 the governor
  // leaves at), so it is climbed to once and left. The busy spell then drops
  // the rate and the wait to retry passes while at thirty. With the record
  // wiped the governor prices 768² by its cells and climbs to it again, a
  // drop in the picture and a second leave; with it kept, it is not retried.
  {
    const r = replay(plate(1.0, 1.45, { big: 7.5 }), { busy: [[100, 5]], seconds: 400 });
    const climbs = r.moves.filter((m) => m.grid === 768);
    const down = r.moves.find((m) => m.rate === 30);
    const after = down ? climbs.filter((m) => m.at > down.at) : [];
    check(
      'a rung left for cost is not climbed to again because the step rate changed',
      climbs.length >= 1 && !!down && after.length === 0,
      `${say(r.moves)}; climbs to 768² after the drop: ${after.length}`,
    );
  }

  // 5. The guard on the other side. A plate that settles at 512² and two
  // device pixels and then, from the first minute on, misses refreshes at
  // sixty for real (a third of its frames) and never at thirty. At thirty its
  // frame is 11.12 ms, over the budget, so sixty's own price (9.2 ms) is the
  // only reason it is tried again: the return must happen (it is the same
  // return line 3 asks for), and it must not happen more often than on the
  // control's plate, whose step costs the same at both rates. What bounds it
  // is the wait that doubles after each failed return: ninety seconds, then
  // three minutes, then six, which leaves room for two returns in these ten
  // minutes and no third. Only moves from thirty to sixty are counted, so the
  // opening climbs do not pad the figure. (The first form of this line missed
  // from the start; the plate then never left 512² at one device pixel, where
  // thirty fits as well, and it read two against two whatever the governor
  // did: the skeptic's control, 2026-12-25. On this form the same controls
  // read two against none with the rate's own price off, and five against
  // five with the doubling off.)
  {
    const miss = (rung, rate, at) => (rate === 60 && at > 60 ? 0.34 : 0);
    const count = (k) => {
      const r = replay(plate(3.2, k, { miss }), { seconds: 600 });
      let was = 60;
      let ups = 0;
      for (const m of r.moves) {
        if (m.rate === 60 && was === 30) ups += 1;
        was = m.rate;
      }
      return { ups, r };
    };
    const control = count(1);
    const dear = count(1.6);
    check(
      'a plate that misses at sixty for real is sent back to sixty as often when its step is dearer at thirty as when it is not, and no more than the doubling wait allows',
      control.ups >= 1 && dear.ups >= 1 && dear.ups <= control.ups && control.ups <= 2,
      `returns from thirty to sixty in ten minutes: ${control.ups} with the same step at both rates, ${dear.ups} with a step 1.6 times dearer at thirty (two is what the doubling wait leaves room for); ${say(dear.r.moves)}`,
    );
  }

  // 6. The table itself (src/lib/stepRates.ts), on made numbers. A step that
  // covers twice the time costs between one and two of the shorter step's
  // work, never less and never more: a reading outside that is the plate
  // changing at the same moment, and must not be learnt as the rate's doing.
  {
    const table = () => new Map([[512, 2.5], [384, 1.4]]);
    const fresh = () => {
      const rates = new StepRates();
      const kept = table();
      rates.settle(kept, 60, 512, 2.5);
      return { rates, kept };
    };
    {
      const { rates, kept } = fresh();
      rates.settle(kept, 30, 512, 4.0);
      const there = [kept.get(512), kept.get(384)];
      rates.settle(kept, 60, 512, 2.5);
      check(
        'the rate table: a drop to thirty rescales every kept grid by the ratio read (1.6), and the return brings them back',
        near(there[0], 4.0, 1e-9) && near(there[1], 2.24, 1e-9) && near(kept.get(512), 2.5, 1e-9) && near(kept.get(384), 1.4, 1e-9) && near(rates.over(30, 60), 1 / 1.6, 1e-9) && near(rates.over(60, 30), 1.6, 1e-9),
        `at thirty ${there.map((v) => v.toFixed(2)).join(' and ')} ms, back at sixty ${kept.get(512).toFixed(2)} and ${kept.get(384).toFixed(2)} ms, sixty priced at ${rates.over(30, 60).toFixed(3)} of thirty's step`,
      );
    }
    {
      const { rates, kept } = fresh();
      rates.settle(kept, 30, 512, 2.1);
      check(
        'the rate table: a step read cheaper at thirty than at sixty is not learnt as a ratio under one',
        rates.over(60, 30) === 1 && rates.over(30, 60) === 1 && kept.get(384) === 1.4,
        `thirty priced at ${rates.over(60, 30)} of sixty's step, 384² kept at ${kept.get(384)} ms`,
      );
    }
    {
      const { rates, kept } = fresh();
      rates.settle(kept, 30, 512, 9.0);
      check(
        'the rate table: a step read 3.6 times dearer at thirty is the plate changing, not the rate, and nothing is rescaled',
        rates.over(60, 30) === 1 && kept.get(512) === 2.5 && kept.get(384) === 1.4,
        `thirty priced at ${rates.over(60, 30)} of sixty's step, kept ${kept.get(512)} and ${kept.get(384)} ms`,
      );
    }
    {
      // The second drop lands on a grid with no kept cost: the ratio learnt before prices it.
      const other = new Map([[384, 1.4]]);
      const again = new StepRates();
      again.settle(other, 60, 384, 1.4);
      again.settle(other, 30, 384, 2.24);
      again.settle(other, 60, 384, 1.4);
      other.delete(384);
      other.set(256, 0.6);
      again.settle(other, 30, 384, 2.3);
      check(
        'the rate table: with no kept cost at this grid, the ratio learnt on an earlier drop rescales the others',
        near(other.get(256), 0.96, 1e-9),
        `256² kept at ${other.get(256).toFixed(3)} ms after a drop read on a grid with no kept cost`,
      );
    }
  }
}
