/**
 * Does the Mac app's plate helper live through a show, launch after launch (PLAN 13-native-9e)?
 *
 *   CG_DAWN_NODE=<path> npm run helperlives -- --control <path>    8 launches of 75 s, each paired with one of an unrepaired build, which must die
 *   CG_DAWN_NODE=<path> npm run helperlives -- --no-control        that build alone: it says the helper lived, not that the repair is why
 *   ... -- --runs 8 --seconds 75 --look classic --out <dir>        `--no-build` keeps dist/ and the Swift build as they are
 *
 * A Mac only. The helper ended with exit 11, in most launches on some days and one of eleven
 * on another, five to seventy-three seconds in, and only when the page drives it (`--from-page`): with no page it drew for a
 * minute and lived. `npm run dawnmaps` holds the fault's cause on any machine; this asks the
 * question the show asks, of the real app, its real page and its real helper.
 *
 * One launch says nothing about a fault that spares some launches, so it is counted over
 * several, and the count is only worth reading beside a build that still has the fault: eight
 * launches that live on a day the old build would have lived too prove nothing. So `--control`
 * names a dawn.node without the repair, its launches are taken turn about with the others (the
 * same Mac, the same heat, the same hour) and at least one of them must die of it. One death is a weak control all the same: at one in eight, eight
 * launches in a row live a third of the time with no repair at all. So the control's rate is turned
 * into that chance and printed under it, and a chance over a twentieth is said to prove little.
 *
 * What is read is the app's own report (`chromaglass-plate.json`'s twin, at the path given to
 * `--dawn-plate`), written every five seconds and once more when the helper goes: whether it
 * went, with what status, the frames it had drawn, and what it said went wrong. A launch counts
 * as lived only if it was still drawing at the end, had drawn at least `FLOOR` frames for every
 * second of the count, and reported no error. A helper that never started, one that stopped or
 * crawled without going, and a plate the app gave up on with its helper still running are all a
 * dark wall in a show, so they are failures here and not passes.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlateBundle } from './dawnplate-pack.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
// Read strictly: `--control=<path>` or a misspelt word used to be passed over in silence, and the
// run then went ahead without its control and still ended green.
const TAKES_A_VALUE = ['control', 'runs', 'seconds', 'look', 'out'];
const STANDS_ALONE = ['no-control', 'no-build'];
for (let i = 0; i < args.length; i++) {
  const name = args[i].replace(/^--/, '');
  if (args[i].startsWith('--') && STANDS_ALONE.includes(name)) continue;
  if (!args[i].startsWith('--') || !TAKES_A_VALUE.includes(name)) throw new Error(`helperlives does not know "${args[i]}": it takes ${[...TAKES_A_VALUE.map((n) => `--${n} <value>`), ...STANDS_ALONE.map((n) => `--${n}`)].join(', ')}`);
  if (args[i + 1] === undefined || args[i + 1].startsWith('--')) throw new Error(`--${name} needs a value after it`);
  i++;
}
const flag = (name) => args.includes(`--${name}`);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(opt('runs', 8));
const SECONDS = Number(opt('seconds', 75));
/** The app rewrites its report this often. */
const PERIOD = 5;
/** Frames a second, over the whole count, under which a launch did not play a show: film's own rate, about a fifth of what this plate draws on a 120 Hz screen. */
const FLOOR = 24;
/** The show has this long to open and draw its first frame; the count of seconds starts there. */
const OPENS_IN = 60;

if (process.platform !== 'darwin') { console.log('helperlives needs a Mac: it launches the native app. `npm run dawnmaps` is the part any machine can run.'); process.exit(2); }
if (!(Number.isInteger(RUNS) && RUNS > 0 && SECONDS >= PERIOD * 2)) throw new Error('--runs takes a whole number over 0, --seconds at least 10');
if (flag('control') === flag('no-control')) throw new Error('name a build without the repair with --control <path>, or say --no-control: a count of launches that lived means little without one that must die');
const node = (path, name) => {
  if (!path || !existsSync(path)) throw new Error(`${name} must name a dawn.node with the IOSurface import (mac/dawn/build.sh prints its path), not "${path ?? ''}"`);
  return resolve(path);
};
const built = node(process.env.CG_DAWN_NODE, 'CG_DAWN_NODE');
const control = flag('control') ? node(opt('control'), '--control') : null;

const out = opt('out', mkdtempSync(join(tmpdir(), 'helperlives-')));
mkdirSync(out, { recursive: true });
const cache = join(root, 'node_modules', '.cache', 'dawnplate');
mkdirSync(cache, { recursive: true });
const bundle = join(cache, 'plate.mjs');
await buildPlateBundle(bundle);
const pkg = join(root, 'mac');
if (!flag('no-build')) {
  for (const [cmd, ...rest] of [['npm', 'run', 'build'], ['swift', 'build', '--package-path', pkg, '--product', 'ChromaGlassNative']]) {
    if (spawnSync(cmd, rest, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }).status !== 0) throw new Error(`${cmd} ${rest.join(' ')} failed`);
  }
}
const app = join(spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim(), 'ChromaGlassNative');

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** One launch: the report as it stood when the helper went, the app went, or the time was up. */
async function launch(dawn, name) {
  const file = join(out, `${name}.json`);
  rmSync(file, { force: true });
  const log = openSync(join(out, `${name}.log`), 'w');
  const env = {
    ...process.env, CHROMAGLASS_REPO: root, CG_DAWN_NODE: dawn, CG_DAWNPLATE_BUNDLE: bundle, CG_HELPER_QUERY: '?debug',
    CHROMAGLASS_USER_DATA: mkdtempSync(join(tmpdir(), 'cg-helperlives-')), CHROMAGLASS_QUERY: `?look=${encodeURIComponent(opt('look', 'classic'))}&seed=5`,
    CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_CHECK_ON_TOP: '1',
  };
  delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_OFFLINE;
  const child = spawn(app, ['--dawn-plate', file, '--from-page', '--seconds', String(PERIOD)], { env, stdio: ['ignore', log, log] });
  let gone = null;
  child.on('error', (e) => { gone = e.message; });
  child.on('exit', (code, signal) => { gone = code ?? signal; });
  const began = Date.now();
  let drewAt = null, page = {}, frames = 0, movedAt = began;
  while (gone === null) {
    await pause(250);
    // The file is read while the app may be writing it: a half-written one is not JSON, and the next look reads it whole.
    try { page = JSON.parse(readFileSync(file, 'utf8')); } catch { /* not written yet */ }
    const now = Date.now();
    if ((page.frames ?? 0) > frames) { frames = page.frames; movedAt = now; drewAt ??= now; }
    if (page.helperEnded) break;
    if (drewAt === null ? now - began > OPENS_IN * 1000 : now - drewAt > SECONDS * 1000) break;
  }
  const early = gone;
  const stalled = Date.now() - movedAt > PERIOD * 3 * 1000;
  // Only the app this launch started, by its own handle; asked to quit first, ended if it has not in ten seconds.
  if (gone === null) {
    child.kill('SIGTERM');
    for (let i = 0; i < 100 && gone === null; i++) await pause(100);
    if (gone === null) { child.kill('SIGKILL'); await pause(500); }
  }
  const status = page.helperEnded ? Number(/the helper ended \((-?\d+)\)/.exec((page.errors ?? []).join('\n'))?.[1] ?? NaN) : null;
  const errors = page.errors ?? [];
  const slow = frames < FLOOR * SECONDS;
  const lived = !page.helperEnded && early === null && drewAt !== null && !stalled && !slow && errors.length === 0;
  const why = page.helperEnded ? `the helper ended (${status}) after ${frames} frames, ${((movedAt - began) / 1000).toFixed(0)} s in`
    : early !== null ? `the app ended by itself (${early})`
      : drewAt === null ? `nothing drawn in ${OPENS_IN} s`
        : stalled ? `it stopped drawing at ${frames} frames`
          : slow ? `it drew only ${frames} frames, under ${FLOOR} a second`
            : errors.length ? `it drew ${frames} frames and reported an error`
              : `lived, ${frames} frames`;
  console.log(`  ${name}: ${why}${errors.length && !page.helperEnded ? `; ${errors[0]}` : ''}`);
  return { name, lived, status, frames, why, errors };
}

const rows = { built: [], control: [] };
for (let run = 1; run <= RUNS; run++) {
  if (control) rows.control.push(await launch(control, `control-${run}`));
  rows.built.push(await launch(built, `built-${run}`));
}
writeFileSync(join(out, 'rows.json'), JSON.stringify(rows, null, 1));

let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const lived = rows.built.filter((r) => r.lived).length;
line(lived === RUNS, `the plate's helper lived through every launch: ${lived} of ${RUNS}, ${SECONDS} s each, ${rows.built.reduce((n, r) => n + r.frames, 0)} frames in all (${built})`);
if (control) {
  // Read as signals: 11 is the freed promise read as one, and 1 of 20 crash reports of the same fault jumped to it and read 10.
  // Only a helper that had drawn counts: one that dies before its first frame has some other fault, and would pass this for it.
  const died = rows.control.filter((r) => (r.status === 11 || r.status === 10) && r.frames > 0).length;
  const luck = (1 - died / RUNS) ** RUNS;
  line(died > 0, `control, a build without the repair, dies of it on the same Mac in the same hour: ${died} of ${RUNS} launches ended with exit 11 or 10 after drawing (${control})`);
  if (died) console.log(`     at that rate ${RUNS} launches in a row would all live ${Math.round(luck * 100)}% of the time without the repair${luck > 0.05 ? ': too often for this count to prove it. Ask for more --runs, and take the proof from npm run dawnmaps' : ''}`);
} else console.log('     --no-control: this says the helper lived, not that it would have died without the repair');
console.log(`each launch's report and output: ${out}`);
process.exit(failed ? 1 : 0);
