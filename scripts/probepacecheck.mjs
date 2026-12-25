/**
 * `npm run probepace`: the dye probe reads a plate in real time, or says it
 * did not (PLAN 50c-2q; what was measured is at the top of probepace.mjs).
 *
 *   1. The grid, asked of the probe itself: `dyeprobe.mjs --dry` prints the
 *      address it would open. Live is 384 and a render 768, with the engine on
 *      the page and in its worker, and `--sim=` wins over both. The grid is
 *      read out of the address, not out of the answer beside it, because the
 *      address is what the plate obeys.
 *   2. The verdict on the readings that started this: the four live readings
 *      at 768 on the Air, worker and page, are slow; the four at 384 are not.
 *   3. What must not pass for real time: a run whose pace was never read, a
 *      plate that stood still, and one with a single good reading among bad.
 *      What must not be called slow: one stall among good readings, and the
 *      first reading, taken while the plate starts.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { paceOf, paceVerdict, SLOW_PACE } from './probepace.mjs';

let missed = 0;
const check = (name, ok, extra = '') => { if (!ok) missed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); };

const PROBE = fileURLToPath(new URL('./dyeprobe.mjs', import.meta.url));
// The two variables that change the address are cleared, so a shell that has them set reads the same.
const dry = (...args) => {
  const { CG_ENGINE: _e, PW_WEBGPU: _w, ...env } = process.env;
  const run = spawnSync(process.execPath, [PROBE, '--dry', ...args], { env, encoding: 'utf8', timeout: 60000 });
  try { return new URL(JSON.parse(run.stdout).url).searchParams; } catch { return new URLSearchParams({ sim: `no answer: ${(run.stderr || run.stdout || String(run.error)).trim().slice(0, 160)}` }); }
};
for (const [name, args, sim, engine] of [
  ['1a live, on the page: a grid of 384', ['--mode=live'], '384', null],
  ['1b live, in the worker: the same 384', ['--mode=live', '--worker'], '384', 'worker'],
  ['1c a render, on the page: 768', ['--mode=render'], '768', null],
  ['1d a render, in the worker: 768', ['--mode=render', '--worker'], '768', 'worker'],
  ['1e no mode said is a render: 768', [], '768', null],
  ['1f --sim wins over live', ['--mode=live', '--sim=768'], '768', null],
  ['1g --sim wins over a render', ['--mode=render', '--sim=256'], '256', null],
]) {
  const q = dry(...args);
  check(name, q.get('sim') === sim && q.get('engine') === engine, `sim=${q.get('sim')} engine=${q.get('engine')}`);
}

const verdict = (steps, stepRate, grid) => paceVerdict(steps.map((stepsPerSec) => paceOf({ stepsPerSec, stepRate })), grid);
const said = (v) => `pace ${v.pace}, slow ${v.slow}`;
for (const [name, steps, grid, slow] of [
  ['2a the Air, worker, 768: slow', [1.87, 1.82, 1.66, 1.23], 768, true],
  ['2b the Air, page, 768: slow', [1.98, 1.78, 2.2, 1.39], 768, true],
  ['2c the Air, worker, 384: real time', [30.83, 29.85, 29.84, 30.16], 384, false],
  ['2d the Air, page, 384: real time', [33.76, 29.97, 29.26, 28.08], 384, false],
]) {
  const v = verdict(steps, 30, grid);
  check(name, v.slow === slow && v.word.includes(`grid of ${grid}`), said(v));
}

const none = paceVerdict([null, null, null], 384);
check('3a a pace never read is not known, and is not called fine', none.slow === null && none.pace === null && /never read/.test(none.word), said(none));
check('3b nor is a reading with no rate to hold it against', paceOf({ stepsPerSec: 30 }) === null && paceOf({ stepRate: 30 }) === null && paceOf({ stepsPerSec: 30, stepRate: 0 }) === null && paceOf() === null);
check('3c the first reading alone is not a verdict', paceVerdict([1], 384).slow === null);
const still = verdict([30, 0, 0, 0], 30, 384);
check('3d a plate that stood still is slow', still.slow === true && still.pace === 0, said(still));
const one = verdict([30, 2, 30, 2, 2], 30, 384);
check('3e one good reading does not carry a slow run', one.slow === true, said(one));
const stall = verdict([30, 30, 4, 30, 30], 30, 384);
check('3f one stall does not condemn a good one', stall.slow === false, said(stall));
const start = verdict([1, 30, 30], 30, 384);
check('3g nor does the first reading', start.slow === false, said(start));
const half = verdict([30, 30, 30], 60, 384);
check('3h thirty steps where sixty were asked for is slow', half.slow === true && half.pace === 0.5, said(half));
check('3i the bar itself is real time, one step under it is not', paceVerdict([1, SLOW_PACE], 384).slow === false && paceVerdict([1, SLOW_PACE - 0.001], 384).slow === true);

console.log(missed ? `probepace: ${missed} missed` : 'probepace: all lines hold');
process.exit(missed ? 1 : 0);
