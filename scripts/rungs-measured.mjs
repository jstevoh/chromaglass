/**
 * The owner's new Mac, replayed from what each grid measured there (PLAN
 * 47p-7c-2r), run by `npm run rungs` through `owedLines`, in a module of its
 * own because rungs.mjs and rungs-120.mjs are past 40 KB.
 *
 * What was reported (12-07, `npm run framecost` on the MacBook Pro, 120.5 Hz,
 * the harness's 1440×900 window at one pixel, ~/cg-scratch/lava-2n runs 3 to
 * 5, the governor's own readings): Lava Lamp and Chemical Clock, pinned at
 * 768², drew every refresh, quiet and recording (Lava's GPU work 4.6 ms a
 * frame both ways, its frames done 9.5 and 10.9 ms after their submit; the
 * Clock's 3.2 and 2.8, lag 5.9 and 7.3). Pinned at 1024², Lava's work was
 * 24.6 ms, lag 102, 824 refreshes missed a minute; the Clock's 6.8 ms, lag
 * 11.1 and 1 a minute quiet, and recording it collapsed after 33 s to 14.4
 * ms, lag 61, 854 a minute. Unpinned, both stayed at the 512² they opened
 * on, every frame on time, because the governor priced 768² as 512²'s step
 * times the cells (2.25): 5.0 to 6.7 ms against a budget of 4.48. Its own
 * step at 512²: Lava 3.6 to 5.0 ms (4.28 at the end of the quiet run, 4.37
 * recording), the Clock 3.3 to 4.0 (3.64, 3.68); the drawing 0.71 quiet and
 * 1.54 recording for Lava, 1.22 and 1.41 for the Clock.
 *
 * What the replay is. The governor fed, refresh by refresh, what the Mac
 * measured on the grid it is on: the frame's GPU time (the drawing, and the
 * step on the frames that take one, sixty a second on a 120.5 Hz screen),
 * how long after its submit the GPU finished it (`hearLag`), and refreshes
 * missed at the measured rate (each one a frame held a refresh longer, and
 * the step clock owing two). Not the frame loop of rungs-120.mjs, whose
 * machine holds the loop for every whole refresh a frame's GPU time takes:
 * Lava's stepping frame at 768² is 0.71 + 7.6 = 8.3 ms, one 120.5 Hz refresh
 * to the hundredth, and that model would call half its frames late where the
 * Mac, whose GPU works one frame while the next is recorded, missed none. The
 * misses here are the Mac's, per grid, not a model's.
 *
 * The steps the governor reads wobble (3.6 to 5.0 ms on one plate at one
 * grid over a minute), so the feed scatters each step ±10% and, every ten
 * seconds, reads two frames' steps 10 ms long (a hitch in the GPU's timing),
 * for ten minutes: a memory of what a grid cost that one hitch can wipe is
 * the check-skeptic's first finding, and a run with no scatter could not
 * show it.
 *
 * The lines are the feature: on these costs each plate ends at 768², the
 * best grid the machine holds; neither ever settles at 1024², which misses
 * refreshes by the hundred; neither gives up a step rate (half the motion)
 * on the way. And the memory of what a grid cost is the plate's: a plate
 * that changes (a lighter look on the same grid) is tried again on a grid
 * the old one could not hold.
 */

const MAC_HZ = 120.5;
const STEP_RATE = 60;
/** Ten minutes: long enough for every retry clock (90 s, doubling) to run out more than once. */
const SECONDS = 600;

/**
 * The Mac's plates, by grid: a step's GPU ms (from the work a frame, the
 * drawing and half a step at sixty steps on 120 Hz), the GPU's lag (ms after
 * the submit), and missed refreshes a minute, as measured. 384² and 256² are
 * not reached.
 */
export const lavaQuiet = {
  name: 'Lava Lamp, quiet',
  draw: 0.71,
  grids: { 512: { step: 4.28, lag: 8.1, misses: 0 }, 768: { step: 7.8, lag: 9.5, misses: 0 }, 1024: { step: 24, lag: 102, misses: 824 } },
};
/** Lava as the Mac's fifth run read it (12-08, d20f3e3): its 512² step 5.8 to 6.2 ms, so 768² prices 1.73 to 1.85 of the budget by its cells. */
export const lavaDear512 = { ...lavaQuiet, name: 'Lava Lamp, quiet, 512² read dear', draw: 0.94, grids: { ...lavaQuiet.grids, 512: { step: 6.0, lag: 8.4, misses: 0 } } };
export const lavaRecording = {
  name: 'Lava Lamp, recording',
  draw: 1.54,
  grids: { 512: { step: 4.37, lag: 5.6, misses: 0 }, 768: { step: 6.1, lag: 10.9, misses: 0 }, 1024: { step: 24, lag: 101, misses: 206 } },
};
export const clockQuiet = {
  name: 'Chemical Clock, quiet',
  draw: 1.22,
  grids: { 512: { step: 3.64, lag: 6.2, misses: 0 }, 768: { step: 4.0, lag: 5.9, misses: 0 }, 1024: { step: 11.2, lag: 11.1, misses: 1 } },
};
/**
 * And the Clock recording as the Mac's second run saw it (39b26ae, 12-08):
 * its 1024² try fell behind before its work read over `LEAVE_OVER` (8.9 ms
 * at the move, below it a moment before), and the rule that answers a GPU
 * behind its submits gave up sixty steps, holding 1024² at thirty for 33 s
 * with 143 refreshes a minute missed. Here 1024² costs 1.04 of the share
 * with the lag and misses the recording measured, so only that rule sees it.
 */
export const clockBehind = {
  name: 'Chemical Clock, recording, behind at 1024²',
  draw: 1.41,
  grids: { 512: { step: 3.68, lag: 7.1, misses: 1 }, 768: { step: 2.8, lag: 7.3, misses: 0 }, 1024: { step: 6.5, lag: 61, misses: 854 } },
};
export const clockRecording = {
  name: 'Chemical Clock, recording',
  draw: 1.41,
  grids: { 512: { step: 3.68, lag: 7.1, misses: 1 }, 768: { step: 2.8, lag: 7.3, misses: 0 }, 1024: { step: 13, lag: 61, misses: 854 } },
};

/**
 * Feed `seconds` of the plate `plate(t)` (seconds) to a governor opened at
 * `start` on `ladder`, or to `given`, one already built (the engine's feed,
 * for the 47p-7c-2s launches in rungs-held.mjs). Returns the governor, its
 * moves, the seconds it spent on 1024², and the grid it drew at half a
 * second.
 */
export function feed({ QualityGovernor, ladder, start, plate, seconds = SECONDS, seed = 1, given = null }) {
  const R = 1000 / MAC_HZ;
  let x = seed >>> 0;
  const rand = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
  const g = given ?? new QualityGovernor(ladder, start, 0);
  const moves = [];
  let on1024 = 0;
  let atHalf = null;
  let t = 0, owed = 0, k = 0, hitch = 0, nextHitch = 10_000, since = 0;
  while (t < seconds * 1000) {
    // The plate may depend on how long it has been on this rung (`since`, seconds): Chemical Clock's 1024² grows dearer over a visit.
    const p = plate(t / 1000, t / 1000 - since);
    const m = p.grids[g.rung.grid] ?? { step: p.grids[512].step * (g.rung.grid / 512) ** 2, lag: 6, misses: 0 };
    // A refresh missed: the frame comes a refresh late (Chrome's stamps rounded to a tenth of a ms).
    const held = rand() < m.misses / (60 * MAC_HZ) ? 2 : 1;
    const next = Math.round((k + held) * R * 10) / 10;
    const dtS = (next - Math.round(k * R * 10) / 10) / 1000;
    k += held;
    t = next;
    owed += dtS * g.stepRate;
    const steps = Math.floor(owed + 1e-9);
    owed -= steps;
    // The step as the GPU's timestamps read it: ±10%, and two frames 10 ms long every ten seconds.
    if (t >= nextHitch) { hitch = 2; nextHitch += 10_000; }
    const read = m.step * (1 + 0.2 * (rand() - 0.5)) + (hitch > 0 && steps > 0 ? 10 : 0);
    if (steps > 0 && hitch > 0) hitch -= 1;
    g.hearLag(m.lag);
    if (g.rung.grid === 1024) on1024 += dtS;
    if (atHalf === null && t >= 500) atHalf = g.rung.grid;
    if (g.sample(dtS, m.js ?? 0.5, t / 1000, false, p.draw + read * steps, read, steps, steps >= 2)) {
      moves.push({ at: t / 1000, grid: g.rung.grid, stepRate: g.stepRate, why: g.moveLog[g.moveLog.length - 1]?.why });
      since = t / 1000;
    }
  }
  return { g, moves, on1024, atHalf };
}

export function linesMeasured({ check, ladderAt, QualityGovernor }) {
  const { rungs: ladder, start } = ladderAt('local', 'strong', 1, { width: 1440, height: 900 });
  const grids = ladder.map((r) => `${r.grid}²@${r.dpr}`).join(' ');
  const text = (r) => `${r.name ? `${r.name}: ` : ''}${r.moves.map((m) => `${m.at.toFixed(1)}s ${m.why} ${m.grid}²/${m.stepRate}`).join(' → ') || 'no moves'}; ends ${r.g.rung.grid}²/${r.g.stepRate}, ${r.on1024.toFixed(1)} s on 1024²`;
  const visits = (r) => r.moves.filter((m) => m.grid === 1024).length;
  const runs = (plates) => plates.flatMap((p) => [1, 2, 3].map((seed) => ({ name: `${p.name} seed ${seed}`, ...feed({ QualityGovernor, ladder, start, plate: () => p, seed }) })));
  // Never below sixty steps (half the motion given up); 120, where a grid fits it, is the 46e-4 lines' business.
  const sixty = (r) => r.g.stepRate >= STEP_RATE && r.moves.every((m) => m.stepRate >= STEP_RATE);

  const opens512 = ladder[start]?.grid === 512 && ladder.some((r) => r.grid === 768) && ladder.some((r) => r.grid === 1024);
  const lavaRuns = runs([lavaQuiet, lavaRecording, lavaDear512]);
  check('47p-7c-2r: on the owner\'s 120 Hz Mac Lava Lamp, quiet or recording, opened at 512², climbs to the 768² it holds within 20 s, ends there, never goes under sixty steps and never takes 1024² (ten minutes, its steps read with scatter and hitches)',
    opens512 && lavaRuns.every((r) => r.g.rung.grid === 768 && sixty(r) && visits(r) === 0 && r.moves[0]?.grid === 768 && r.moves[0].at <= 20),
    `ladder ${grids}, opens ${ladder[start]?.grid}²; ${lavaRuns.map(text).join('; ')}`);

  const clockRuns = runs([clockQuiet, clockRecording, clockBehind]);
  check('47p-7c-2r: Chemical Clock, quiet or recording, ends at 768², never under sixty steps; 1024² is tried at most once in ten minutes, for at most 5 s, and never settled on',
    opens512 && clockRuns.every((r) => r.g.rung.grid === 768 && sixty(r) && visits(r) <= 1 && r.on1024 <= 5),
    clockRuns.map(text).join('; '));

  /*
    A transient read as the grid's cost (12-08 run2): the Clock climbs to
    768² just as the recorder starts, whose first seconds slow every pass
    (here 768²'s step reads 26 ms from 18 to 25 s, about what the Mac read),
    so it leaves 768² `over` with that reading kept. The one rung above the
    opening one is tried again on its cells' price when its retry clock runs
    out, and holds: it is back on 768² within 100 s of leaving and ends there.
    Kept as the measured price alone, it stayed at 512² for the session.
  */
  const startHitch = { ...clockRecording, grids: { ...clockRecording.grids, 768: { step: 26, lag: 30, misses: 0 } } };
  const hitched = { name: 'the Clock climbing into the recorder\'s start', ...feed({ QualityGovernor, ladder, start, plate: (s) => (s >= 18 && s < 25 ? startHitch : clockRecording), seconds: 300 }) };
  const left = hitched.moves.find((m) => m.grid === 512 && m.at < 40);
  check('47p-7c-2r: a 768² left on a transient (the recorder\'s start) is tried again when its retry clock runs out, and the Clock ends on it',
    left !== undefined && hitched.moves.some((m) => m.grid === 768 && m.at > left.at && m.at - left.at <= 100) && hitched.g.rung.grid === 768,
    text(hitched));

  /*
    A grid left over the budget whose measured step prices just under it
    (`RETAKE`, 12-08 run4): the Clock left 1024² at 5.6 ms of work while its
    step read about 7.7 (the frame's own work, long frames of 60 to 220 ms
    among them, was the rest), and with the drawing of a later moment (0.55
    ms) that step priced 4.41 of 4.48; it was taken again and left again,
    with 83 refreshes missed. Here the Clock draws 0.6 ms, its 768² step
    reads 3.0 so 1024² is taken by its cells, and on 1024² a step is 7.6 ms
    (4.4 a frame) with the frame's JavaScript at 6 ms after its first 8 s.
    Over ten minutes it is not taken again: each retake is a solver rebuilt,
    a freeze of up to 700 ms on the Mac (47p-7c-2t). Without `RETAKE` it is
    back at every retry clock (90 s, doubling).
  */
  const grows = { ...clockQuiet, name: 'Chemical Clock, 1024² left over, priced just under', draw: 0.6, grids: { ...clockQuiet.grids, 768: { step: 3.0, lag: 5.9, misses: 0 } } };
  const growing = { name: grows.name, ...feed({ QualityGovernor, ladder, start, plate: (s, since) => ({ ...grows, grids: { ...grows.grids, 1024: { step: 7.6, lag: 9, misses: since < 8 ? 0 : 60, js: since < 8 ? 0.5 : 6 } } }) }) };
  check('47p-7c-2r: a 1024² left over the budget, its step priced just under it, is tried once in ten minutes and not retaken',
    visits(growing) === 1 && growing.g.rung.grid === 768,
    text(growing));

  /*
    What a grid cost is the plate's (`MEMO_DRIFT`): Chemical Clock for two
    and a half minutes, its 768² step read low enough that 1024² prices
    under the budget by its cells (it takes it, measures it over, and comes
    back; with 1024² measured over, it takes 120 steps at 768² once its
    retry clock runs out at 122.5 s), then a look whose step is a third of the
    Clock's on every grid. Its 768² step stays that far from the one kept,
    so every grid's measurement is let go, and its 1024² (3.7 ms a step, 3.1
    a frame) is tried within 25 s of the change and kept. The control is the
    line above: the Clock alone never tries 1024² again in ten minutes.
  */
  const light = { name: 'a lighter look after the Clock', draw: 1.22, grids: { 512: { step: 1.2, lag: 4, misses: 0 }, 768: { step: 1.3, lag: 5, misses: 0 }, 1024: { step: 3.7, lag: 6, misses: 0 } } };
  // The Clock with its 768² step read at 3.0 ms (run1 read 768² at 3.6 to 4.3 a frame), where 1024² prices under the budget by its cells and is taken as before 2r.
  const clockCheap768 = { ...clockQuiet, name: 'Chemical Clock, 768² at 3.0', grids: { ...clockQuiet.grids, 768: { step: 3.0, lag: 5.9, misses: 0 } } };
  const changed = { name: light.name, ...feed({ QualityGovernor, ladder, start, plate: (s) => (s < 150 ? clockCheap768 : light), seconds: 270 }) };
  check('47p-7c-2r: a lighter look after Chemical Clock climbs within 25 s to the 1024² the Clock measured over, and stays (the measured costs are the plate\'s)',
    changed.moves.some((m) => m.at < 150 && m.grid === 1024) && changed.moves.some((m) => m.at > 150 && m.at <= 175 && m.grid === 1024) && changed.g.rung.grid === 1024,
    text(changed));
}
