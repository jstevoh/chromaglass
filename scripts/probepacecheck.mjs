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
 *   4. A whole run, through the same `paceRun` the probe calls: a reading that
 *      throws is counted, a plate in lockstep or on another grid is not judged,
 *      and a render has no last word.
 *   5. That the probe hands its readings to it. A dry run stops before any
 *      reading, and node has no plate to read, so this is read in the probe's
 *      source, comments off: a review took the last word out, and left readings
 *      out of the tally, and every line above stayed green.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { paceOf, paceVerdict, paceRun, probeGrid } from './probepace.mjs';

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
  check(name, v.slow === slow && v.why.includes(`grid of ${grid}`) && /slow motion/.test(v.why) === slow, said(v));
}

const none = paceVerdict([null, null, null], 384);
check('3a a pace never read is not known, and is not called fine', none.slow === null && none.pace === null && /never read/.test(none.why), said(none));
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
check('3i the bar is 0.8, before any rounding', paceVerdict([1, 0.81], 384).slow === false && paceVerdict([1, 0.79], 384).slow === true && paceVerdict([1, 0.7996], 384).slow === true);
const odd = paceVerdict([1, 0.1, 0.2, 1], 384);
check('3j of three readings the middle one speaks', odd.slow === true && odd.pace === 0.2, said(odd));
const few = paceVerdict([1, null, null, null, null, 1], 384);
check('3k one good pace where four were lost is not known', few.slow === null, said(few));
const minute = paceVerdict([0.05, 0.05], 768);
check('3l the last word says how much liquid a minute is', /a minute of them is 3 s /.test(minute.why), minute.why);
const thrown = (asked) => { try { probeGrid({ live: true, asked }); return false; } catch { return true; } };
check('3m a --sim that is no size stops the probe', thrown('abc') && thrown('0') && thrown('-384') && thrown('38.4') && !thrown('384'));

/** A run of the probe's own keeper over made-up readings; an Error among them is a reading that threw. */
const runOf = async (how, readings) => {
  const run = paceRun(how), given = [];
  for (const x of readings) { try { given.push(await run.take(async () => { if (x instanceof Error) throw x; return x; })); } catch (e) { given.push(e); } }
  return { given, end: run.end() };
};
const at = (stepsPerSec, n = 384) => ({ n, stepsPerSec, stepRate: 30, dye: 'kept' });
const LIVE = { live: true, grid: 384 };
const good = await runOf(LIVE, [at(5), at(30), at(29), at(30)]);
check('4a a good run ends in real time, each reading with its pace and all it carried', good.end.slow === false && good.given.map((x) => x.pace).join() === '0.167,1,0.967,1' && good.given.every((x) => x.dye === 'kept'), said(good.end));
const crawl = await runOf({ live: true, grid: 768 }, [at(30, 768), at(1.8, 768), at(1.7, 768), at(1.2, 768)]);
check('4b a slow one says so', crawl.end.slow === true, said(crawl.end));
const lost = await runOf(LIVE, [at(30), new Error('gone'), new Error('gone'), new Error('gone'), at(30)]);
check('4c readings that threw are counted, and still throw', lost.end.slow === null && lost.given.filter((x) => x instanceof Error).length === 3, lost.end.why);
const lock = await runOf({ ...LIVE, lockstep: true }, [at(30), at(30), at(30)]);
check('4d in lockstep no pace is given and none judged, and the last word says why', lock.end.slow === null && /lockstep/.test(lock.end.why) && lock.given.every((x) => x.pace === null), lock.end.why);
const other = await runOf(LIVE, [at(30), at(30, 256), at(30)]);
check('4e a plate on another grid is not judged', other.end.slow === null && /256/.test(other.end.why), other.end.why);
const film = await runOf({ live: false, grid: 768 }, [at(1, 768), at(1, 768)]);
check('4f a render has no last word and its readings no pace', film.end === null && film.given.every((x) => !('pace' in x)));

const code = fs.readFileSync(PROBE, 'utf8').replace(/^\s*\/\/.*$/gm, '');
const count = (re) => (code.match(re) ?? []).length;
check('5a the page opens the address the dry run prints, and no other', count(/page\.goto\(/g) === 1 && count(/page\.goto\(ADDRESS,/g) === 1);
check('5b every reading goes through the keeper', count(/pace\.take\(read\)/g) === 2 && count(/\bread\(\)/g) === 0, `${count(/pace\.take\(read\)/g)} taken, ${count(/\bread\(\)/g)} past it`);
check('5c the keeper is told the mode, the grid and the lockstep of that address', count(/paceRun\(\{ live: !RENDER, grid: SIM, lockstep: new URL\(ADDRESS\)\.searchParams\.has\('lockstep'\) \}\)/g) === 1);
// Both readings, the one with a plate and the one that found no GPU: each name takes the field of its own name.
const fields = (name) => [...code.matchAll(new RegExp(`\\b${name}: ([^,\\s]+)`, 'g'))].map((m) => m[1].endsWith(`?.${name}`));
const made = fields('stepsPerSec'), asked = fields('stepRate');
check('5d a reading carries the steps made and the steps asked for, each its own', made.length === 2 && asked.length === 2 && [...made, ...asked].every(Boolean), `${made.length} and ${asked.length}`);
check('5e the last word is said, and aloud unless it is real time', /const last = pace\.end\(\);\s*if \(last\) \{ say\(last\); if \(last\.slow !== false\) console\.error\(/.test(code));

console.log(missed ? `probepace: ${missed} missed` : 'probepace: all lines hold');
process.exit(missed ? 1 : 0);
