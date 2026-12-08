/**
 * The owner's new Mac, replayed from what each grid measured there (PLAN
 * 47p-7c-2r), run by `npm run rungs` through `owedLines`, in a module of its
 * own because rungs.mjs and rungs-120.mjs are past 40 KB.
 *
 * What was reported (12-07, `npm run framecost` on the MacBook Pro, 120.5 Hz,
 * the harness's 1440×900 window at one pixel, ~/cg-scratch/lava-2n): Lava
 * Lamp and Chemical Clock, pinned at 768², drew every refresh, quiet and
 * recording (Lava's GPU work 4.2 to 4.8 ms a frame, its frames done about
 * 10 ms after their submit; the Clock's work about 3.0). Pinned at 1024² both
 * missed refreshes by the hundred (Lava 825 a minute, the Clock 854
 * recording). Unpinned, both stayed at the 512² they opened on, every frame
 * on time, because the governor priced 768² as 512²'s step times the cells
 * (2.25): 5.61 and 5.41 ms against a budget of 4.48. The steps the Mac
 * measured: Lava 4.28 ms at 512², about 7.6 at 768² (1.8 times), and 5.6
 * times that again at 1024²; the Clock 3.64 at 512², the same at 768², 2.7
 * times that at 1024². The drawing 0.71 and 1.22.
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
 * The lines are the feature: on these costs each plate ends at 768², the
 * best grid the machine holds; neither ever settles at 1024², which misses
 * refreshes by the hundred; neither gives up a step rate (half the motion)
 * on the way. And the memory of what a grid cost is the plate's: a plate
 * that changes (a lighter look on the same grid) is tried again on a grid
 * the old one could not hold.
 */

const MAC_HZ = 120.5;
const STEP_RATE = 60;

/**
 * The Mac's plates, by grid: a step's GPU ms, the GPU's lag (ms after the
 * submit), and missed refreshes a minute. 384² and 256² are not reached.
 * 1024²'s lag on Lava is the 47.5 ms 47p-7c-2n measured there; the Clock's
 * 9.5 ms quiet; recording, its 854 misses a minute.
 */
const lava = {
  name: 'Lava Lamp',
  draw: 0.71,
  grids: { 512: { step: 4.28, lag: 6, misses: 0 }, 768: { step: 7.6, lag: 10, misses: 0 }, 1024: { step: 42.6, lag: 47.5, misses: 825 } },
};
const clockQuiet = {
  name: 'Chemical Clock, quiet',
  draw: 1.22,
  grids: { 512: { step: 3.64, lag: 6, misses: 0 }, 768: { step: 3.64, lag: 8, misses: 0 }, 1024: { step: 9.8, lag: 9.5, misses: 2 } },
};
const clockRecording = { ...clockQuiet, name: 'Chemical Clock, recording', grids: { ...clockQuiet.grids, 1024: { step: 9.8, lag: 14, misses: 854 } } };

/**
 * Feed `seconds` of the plate `plate(t)` (seconds) to a governor opened at
 * `start` on `ladder`. Returns the governor, the rung it was on each second,
 * and its moves.
 */
function feed({ QualityGovernor, ladder, start, plate, seconds = 180, seed = 1 }) {
  const R = 1000 / MAC_HZ;
  let x = seed >>> 0;
  const rand = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
  const g = new QualityGovernor(ladder, start, 0);
  const moves = [];
  const at1024 = [];
  let t = 0, owed = 0, k = 0;
  while (t < seconds * 1000) {
    const p = plate(t / 1000);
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
    g.hearLag(m.lag);
    if (g.sample(dtS, 0.5, t / 1000, false, p.draw + m.step * steps, m.step, steps, steps >= 2)) {
      moves.push({ at: t / 1000, grid: g.rung.grid, stepRate: g.stepRate, why: g.moveLog[g.moveLog.length - 1]?.why });
    }
    if (g.rung.grid === 1024) at1024.push(t / 1000);
  }
  return { g, moves, at1024 };
}

export function linesMeasured({ check, ladderAt, QualityGovernor }) {
  const { rungs: ladder, start } = ladderAt('local', 'strong', 1, { width: 1440, height: 900 });
  const grids = ladder.map((r) => `${r.grid}²@${r.dpr}`).join(' ');
  const text = (r) => `${r.moves.map((m) => `${m.at.toFixed(1)}s ${m.why} ${m.grid}²/${m.stepRate}`).join(' → ') || 'no moves'}; ends ${r.g.rung.grid}²/${r.g.stepRate}`;
  // How long a plate spent on 1024², in seconds of visits, and how many visits.
  const visits = (r) => r.moves.filter((m) => m.grid === 1024).length;
  const run = (plate, seed) => feed({ QualityGovernor, ladder, start, plate: () => plate, seed });

  const opens512 = ladder[start]?.grid === 512 && ladder.some((r) => r.grid === 768) && ladder.some((r) => r.grid === 1024);
  const lavaRuns = [1, 2, 3].map((s) => run(lava, s));
  check('47p-7c-2r: on the owner\'s 120 Hz Mac Lava Lamp, opened at 512², climbs to the 768² it holds within 20 s, ends there at sixty steps, and never takes 1024²',
    opens512 && lavaRuns.every((r) => r.g.rung.grid === 768 && r.g.stepRate === STEP_RATE && visits(r) === 0
      && r.moves[0]?.grid === 768 && r.moves[0].at <= 20),
    `ladder ${grids}, opens ${ladder[start]?.grid}²; ${lavaRuns.map(text).join('; ')}`);

  const clockRuns = [clockQuiet, clockRecording].flatMap((p) => [1, 2, 3].map((s) => ({ name: p.name, ...run(p, s) })));
  check('47p-7c-2r: Chemical Clock, quiet or recording, ends at 768² at sixty steps; 1024² is tried at most once, for at most 5 s, and never settled on',
    opens512 && clockRuns.every((r) => r.g.rung.grid === 768 && r.g.stepRate === STEP_RATE && visits(r) <= 1
      && r.at1024.length * (1 / MAC_HZ) <= 5 && r.moves.every((m) => m.stepRate === STEP_RATE)),
    clockRuns.map((r) => `${r.name}: ${text(r)}, ${(r.at1024.length / MAC_HZ).toFixed(1)} s on 1024²`).join('; '));

  /*
    What a grid cost is the plate's (`MEMO_DRIFT`): Chemical Clock for a
    minute and a half (it tries 1024², measures it over, and comes back),
    then a look whose step is a third of the Clock's on every grid. Its 768²
    step is that far from the one kept, so every grid's measurement is let
    go, and its 1024² (3.3 ms a step, 2.9 a frame) is tried and kept. The
    control: the Clock for the whole three minutes never tries 1024² twice
    (the line above).
  */
  const light = { name: 'a lighter look', draw: 1.22, grids: { 512: { step: 1.2, lag: 4, misses: 0 }, 768: { step: 1.2, lag: 5, misses: 0 }, 1024: { step: 3.3, lag: 6, misses: 0 } } };
  const changed = feed({ QualityGovernor, ladder, start, plate: (s) => (s < 90 ? clockQuiet : light), seed: 1 });
  check('47p-7c-2r: a lighter look after Chemical Clock gets the 1024² the Clock measured over (the measured costs are the plate\'s)',
    changed.moves.some((m) => m.at < 90 && m.grid === 1024) && changed.moves.some((m) => m.at > 90 && m.grid === 1024) && changed.g.rung.grid === 1024,
    text(changed));
}
