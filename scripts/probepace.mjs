/**
 * The grid the dye probe reads on, and how fast the plate it read was really
 * moving (PLAN 50c-2q). Pure, so `npm run probepace` can hold both in node.
 *
 * What was reported: `npm run dyeprobe -- --worker --mode=live` read a plate
 * that stepped 1.13 to 1.51 times a second on the Air, where the same Mac's
 * worker draws sixty frames a second in `workertake`, so the worker or the
 * probe's hooks looked slow. Neither is. Measured there, the hooks not yet in
 * (Clock Glass, twenty seconds an arm, the solver step's own GPU time):
 *
 *   grid 768   worker 341 ms a step, 4.3 frames/s   page 403 ms, 2.6 frames/s
 *   grid 512   worker  68 ms, 20 frames/s
 *   grid 384   worker 6.3 ms, 58 frames/s           page 5.4 ms, 60 frames/s
 *   grid 256   worker 7.2 ms, 59 frames/s           page 6.6 ms, 60 frames/s
 *
 * The probe asked for 768 whatever it was doing. A render can: it steps the
 * plate once per film frame and waits for it, so a slow grid only makes a slow
 * film. A live plate cannot: it moves by the wall clock, so at 768 two minutes
 * of it are a few seconds of liquid, and every number read is of a plate that
 * has hardly started. Left alone, the app itself settles on 384 on that Mac.
 */

/** The grid of the film's renders (`npm run tvloops`), which the readings of 12-tv-loops-5 are all of. */
export const RENDER_GRID = 768;
/** The grid the governor picks on the slowest Mac these readings are taken on, and the largest that held its rate there. */
export const LIVE_GRID = 384;

/**
 * The grid to ask the plate for: `asked` (`--sim=`) when given, else the mode's
 * own. A word that is not a size stops the probe: `sim=NaN` in the address is
 * one the app drops, and the run would be of whatever grid it chose instead.
 */
export function probeGrid({ live, asked = null }) {
  if (asked == null || asked === '') return live ? LIVE_GRID : RENDER_GRID;
  const grid = Number(asked);
  if (!Number.isInteger(grid) || grid <= 0) throw new Error(`--sim=${asked} is not a grid size`);
  return grid;
}

/**
 * Below this share of the steps it was asked for, a live reading is of a plate
 * in slow motion. The stage's own word for "slow" is 0.95 (stageMode.ts); this
 * is looser because the probe slows its own plate: every reading stops it to
 * read whole fields back, which cost the page 2 of its 30 steps on the Air.
 * The plate this was written for ran at 0.05.
 */
export const SLOW_PACE = 0.8;

/** Steps made over steps asked for, 1 being real time; null when either was not read. Not rounded: 0.7996 is under the bar. */
export const paceOf = ({ stepsPerSec, stepRate } = {}) =>
  (Number.isFinite(stepsPerSec) && Number.isFinite(stepRate) && stepRate > 0 ? stepsPerSec / stepRate : null);

const unknown = (why) => ({ pace: null, slow: null, why: `${why}: do not take these readings for a plate in real time` });
const round = (v) => (v == null ? null : +v.toFixed(3));

/**
 * The run's own verdict on its speed, from every reading's pace: the median,
 * so one reading that landed on a stall does not speak for the run, and
 * without the first, which is taken while the plate is still starting.
 * `slow` is null when that is not known, which is not fine, and `why` says so:
 * when fewer than half the readings gave a pace, because the readings a very
 * slow plate loses are the slow ones, and the few it kept would speak for it.
 */
export function paceVerdict(paces, grid) {
  const after = paces.slice(1), read = after.filter((p) => p != null).sort((a, b) => a - b);
  if (!read.length) return unknown('how fast the plate moved was never read');
  if (read.length * 2 < after.length) return unknown(`how fast the plate moved was read ${read.length} times in ${after.length}`);
  const mid = read.length >> 1;
  const pace = read.length % 2 ? read[mid] : (read[mid - 1] + read[mid]) / 2;
  const slow = pace < SLOW_PACE;
  return { pace: round(pace), slow, why: slow
    ? `the plate ran at ${round(pace)} of real time on a grid of ${grid}: these readings are of liquid in slow motion, and a minute of them is ${Math.round(pace * 60)} s of it. Ask for a smaller --sim`
    : `the plate ran at ${round(pace)} of real time on a grid of ${grid}` };
}

/**
 * One run's pace, from its first reading to its last word. `take(read)` makes
 * a reading and gives it back with its `pace`; a reading that throws still
 * throws, and is counted as one whose pace is not known. `end()` is the last
 * word, null for a render, whose steps a second are how long the film takes to
 * make and say nothing of the liquid.
 *
 * Two runs cannot be judged however good their paces look. In lockstep (the
 * address `PW_WEBGPU=1` makes) the engine hands every frame one step's worth of
 * time whatever the wall clock did, so a plate a hundred times too slow reads
 * 1. And a plate on another grid than the one asked for (`n`, read from the
 * solver) is not the plate the last word names.
 */
export function paceRun({ live, grid, lockstep = false }) {
  const paces = [], grids = new Set();
  return {
    async take(read) {
      if (!live) return read();
      let x;
      try { x = await read(); } catch (e) { paces.push(null); throw e; }
      const pace = lockstep ? null : paceOf(x);
      paces.push(pace);
      grids.add(x?.n);
      return { ...x, pace: round(pace) };
    },
    end() {
      if (!live) return null;
      if (lockstep) return unknown('the engine ran in lockstep, which counts steps by its own clock and not the wall\'s');
      const other = [...grids].filter((n) => n !== grid);
      if (other.length) return unknown(`the plate was read on a grid of ${other.map((n) => n ?? 'no known size').join(' and ')}, not the ${grid} asked for`);
      return paceVerdict(paces, grid);
    },
  };
}
