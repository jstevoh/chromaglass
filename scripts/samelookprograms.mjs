#!/usr/bin/env node
/**
 * samelook's first control, held to known answers (PLAN.md 46-0c-c).
 *
 *   npm run samelookprograms
 *
 * `npm run samelook` compares the look of two trees, and its first control
 * asks whether each lab ran its own tree's program (scripts/samelook-programs.mjs,
 * which tells the story). That guard draws for a quarter of an hour and runs
 * only on a pull request that promises to keep the look, so a control that
 * fails an honest tree, or passes a lab that ran the wrong one, is found late.
 * This lays the control on trees whose answer is known, in seconds, with no
 * browser: copies of the lab's real sources, one edited, each bundled as
 * `openLab` bundles it, and then the same reports crossed over.
 *
 * The edits are all to `src/lib/plateAreas.ts`, the file that was reported. The
 * lab reaches some of it, which is why the file counts among its inputs, and
 * not all of it.
 */
import { build } from 'esbuild';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundleHash, bundleInputHashes, ownProgram, ranTheirOwn } from './samelook-programs.mjs';

const ROOT = process.cwd();
const FILE = 'src/lib/plateAreas.ts';
let failed = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};

const dirs = [];
/** A copy of what the lab is built from, with `edit` made to FILE. node_modules is linked, as samelook links it. */
function tree(edit = (s) => s) {
  const dir = mkdtempSync(join(tmpdir(), 'samelook-programs-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'scripts'));
  cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
  for (const f of ['scripts/lab-entry.ts', 'package.json', 'tsconfig.json']) cpSync(join(ROOT, f), join(dir, f));
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  writeFileSync(join(dir, FILE), edit(readFileSync(join(dir, FILE), 'utf8')));
  return dir;
}

/** What a lab opened in `dir` reports of itself: openLab's build (a bundle written to disk, no source map) and samelook-scenes' two hashes. */
async function lab(dir) {
  const outfile = join(dir, 'lab-page.js');
  const { metafile } = await build({ entryPoints: ['scripts/lab-entry.ts'], bundle: true, format: 'esm', outfile, logLevel: 'warning', metafile: true, absWorkingDir: dir });
  return { bundle: bundleHash(readFileSync(outfile, 'utf8')), inputs: bundleInputHashes(metafile, dir) };
}

try {
  const laid = {
    base: tree(),
    twin: tree(),
    comment: tree((s) => `${s}\n// a comment, which no bundle carries\n`),
    // The reported case: something new that the app calls and the lab does not.
    unreached: tree((s) => `${s}\nexport const samelookNobodyCallsThis = (x: number) => x * 2;\n`),
    // The smallest edit that does reach the program.
    reached: tree((s) => `${s}\n(globalThis as Record<string, unknown>).samelookReached = 1;\n`),
  };
  const labs = {}, own = {};
  for (const [name, dir] of Object.entries(laid)) { labs[name] = await lab(dir); own[name] = await ownProgram(dir); }
  const verdict = (a, b, over = {}) => ranTheirOwn({ then: labs[a], now: labs[b], ownThen: own[a], ownNow: own[b], ...over });

  // Honest pairs pass, whichever way the edit falls.
  const n = Object.keys(labs.base.inputs).length;
  check('the lab is built from the file that was reported', n > 100 && FILE in labs.base.inputs, `${n} inputs`);
  const twins = verdict('base', 'twin');
  check('two trees with the same files pass', twins.ok && labs.base.bundle === labs.twin.bundle, twins.text);
  for (const [name, what] of [['unreached', 'an export the lab never reaches'], ['comment', 'a comment']]) {
    const v = verdict('base', name);
    const dropped = labs.base.inputs[FILE] !== labs[name].inputs[FILE] && labs.base.bundle === labs[name].bundle;
    check(`${what} changes the file and not the bundle, and passes`, dropped && v.ok, v.text);
  }
  const real = verdict('base', 'reached');
  check('a change that reaches the program changes the bundle, and passes', labs.base.bundle !== labs.reached.bundle && real.ok, real.text);

  // The faults the control is there for, each on the pair that just passed.
  const fails = (name, v, says) => check(`control: ${name} fails`, !v.ok && says.test(v.text), v.text);
  fails('the base\'s lab running this tree\'s program', verdict('base', 'reached', { then: labs.reached }), /the base's lab ran .*the other tree's program/);
  fails('the same with the base\'s own files named beside it', verdict('base', 'reached', { then: { ...labs.base, bundle: labs.reached.bundle } }), /the base's lab ran .*the other tree's program/);
  fails('this tree\'s lab running the base\'s program', verdict('base', 'reached', { now: { ...labs.reached, bundle: labs.base.bundle } }), /this tree's lab ran .*the other tree's program/);
  fails('a lab that bundled the other tree\'s files, even where the program is the same', verdict('base', 'unreached', { then: labs.unreached }), /the base's lab bundled other files/);
  fails('a bundle neither tree builds', verdict('base', 'twin', { now: { ...labs.twin, bundle: '0'.repeat(16) } }), /this tree's lab ran 0{16}/);
  fails('a lab that names no inputs', verdict('base', 'twin', { then: { bundle: labs.base.bundle, inputs: {} } }), /names no inputs/);
  // The guard's own build going wrong as the lab does: the base built from this tree's text while its files on disk are the base's.
  const swap = { name: 'other-text', setup: (b) => b.onLoad({ filter: /[\\/]plateAreas\.ts$/ }, () => ({ contents: readFileSync(join(laid.reached, FILE), 'utf8'), loader: 'ts' })) };
  const stuck = await ownProgram(laid.base, [swap]);
  check('the swapped build is this tree\'s program', stuck.bundle === own.reached.bundle, stuck.bundle);
  fails('a guard whose own build read the other tree, agreeing with a lab that did', verdict('base', 'reached', { then: { ...labs.base, bundle: labs.reached.bundle }, ownThen: stuck }), /did not read that tree's src\/lib\/plateAreas\.ts/);
  // And a tree whose file is a link into the other tree: it bundles, and it is not that tree's own.
  rmSync(join(laid.twin, FILE));
  symlinkSync(join(laid.reached, FILE), join(laid.twin, FILE));
  const linked = await ownProgram(laid.twin).then(() => 'built', (e) => e.message);
  check('control: a tree that reaches into another tree for a file is refused', /escapes tree/.test(linked), linked);
  fails('two bundles with no file between them', verdict('base', 'twin', { now: { ...labs.twin, bundle: labs.reached.bundle }, ownNow: { ...own.twin, bundle: own.reached.bundle } }), /no input does/);
} finally {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
