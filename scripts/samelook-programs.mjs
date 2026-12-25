/**
 * Did each of samelook's two trees run its own program? (PLAN.md 46-0c-c)
 *
 * `npm run samelook` draws the same plates with the lab of the commit it is
 * compared against and with this tree's. If the base's lab had quietly bundled
 * this tree's solver (esbuild once kept the first tree as its working
 * directory, PLAN.md 46-4), the comparison would be of one program with itself,
 * and every speed-up would pass it.
 *
 * What the control asked until now: the two bundles differ exactly when the
 * files that went into them differ. That is not true of an honest pair of
 * trees. esbuild drops the code nothing reaches and every comment, so a file
 * can change and its bundle not: 25h-5 taught `src/lib/plateAreas.ts` to carry
 * a saved copy's origin, which the lab's entry never reaches, and the two
 * bundles were the same 16 hex digits while the file's hash moved. The control
 * read FAIL with nothing wrong. Counting only the files that put bytes in the
 * output (`bytesInOutput`) does not mend it, and was already done: the rest of
 * plateAreas.ts is reached, 8211 bytes of it before and 8211 after.
 *
 * And letting "a file changed, the bundle did not" pass by itself would loosen
 * it, because that is also exactly what a lab that ran the other tree's program
 * looks like. So the guard now answers the question it was guessing at: it
 * bundles each tree itself, in this process, and asks each lab for that very
 * bundle. The base's lab running this tree's solver then fails by name, on any
 * change that reaches the program; a change that does not reach it leaves one
 * program in both trees, and either lab may run it.
 *
 * The guard's own builds could make the same mistake as the lab they judge, and
 * two builds of the wrong tree would agree with each other. So neither is taken
 * on trust: each build's source map carries the text esbuild read for every
 * file, and that text must be the tree's own file on disk, and the same as the
 * lab says it bundled. The changed files are thus known to have been read in
 * both versions before "none of it reaches the program" is believed.
 */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

const sha = (x) => createHash('sha256').update(x).digest('hex');
/** The bundle's name in samelook's lines, as samelook-scenes.mjs takes it from the lab's `js`. */
export const bundleHash = (js) => sha(js).slice(0, 16);

/**
 * The actual file bytes on disk of every input that contributed to the lab's
 * esbuild output (`bytesInOutput > 0`), hashed. Hashing bytes (rather than byte
 * lengths) catches same-length edits such as changing a constant, and throwing
 * on empty or missing outputs prevents passing on nothing.
 */
export function bundleInputHashes(metafile, root) {
  const outputs = Object.values(metafile?.outputs ?? {});
  if (outputs.length === 0) throw new Error('samelook: esbuild metafile has no outputs');
  const files = new Set();
  for (const o of outputs) {
    for (const [k, v] of Object.entries(o.inputs ?? {})) {
      if ((v?.bytesInOutput ?? 0) > 0) files.add(k);
    }
  }
  if (files.size === 0) throw new Error('samelook: esbuild metafile lists no inputs');
  const realRoot = realpathSync(root);
  const inputs = {};
  for (const f of [...files].sort()) inputs[inTree(f, realRoot)] = sha(readFileSync(isAbsolute(f) ? f : resolve(realRoot, f)));
  return inputs;
}

/** A path as the tree names it; one that leaves the tree is another tree's file, and an error. */
function inTree(f, realRoot) {
  const abs = isAbsolute(f) ? f : resolve(realRoot, f);
  const rel = relative(realRoot, realpathSync(abs)).replace(/\\/g, '/');
  if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`samelook: metafile input escapes tree: ${f}`);
  return rel;
}

/**
 * The lab's program as this process builds it from `tree`, with `openLab`'s own
 * options (scripts/lab.mjs): the bundle's hash, and for every file in it the
 * hash of the text esbuild read, from the source map. The map is asked for
 * `external`, which leaves the bundle's own bytes as they are. `plugins` is for
 * the check of this file, which hands a build the other tree's text.
 */
export async function ownProgram(tree, plugins = []) {
  // Imported here and not at the top: samelook-scenes.mjs takes `bundleInputHashes` from this file before it moves
  // into its tree, and esbuild keeps the directory it was first loaded in as its working directory, which an older
  // tree's lab leans on.
  const { build } = await import('esbuild');
  const root = realpathSync(tree);
  const outfile = join(root, 'node_modules/.cache/samelook-own.js'); // named, never written: a map's paths are told from it
  const result = await build({
    entryPoints: ['scripts/lab-entry.ts'], bundle: true, format: 'esm', outfile, write: false, sourcemap: 'external',
    metafile: true, logLevel: 'silent', absWorkingDir: root, plugins,
  });
  const text = (end) => result.outputFiles.find((f) => f.path.endsWith(end)).text;
  const map = JSON.parse(text('.js.map'));
  const read = {};
  map.sources.forEach((s, i) => { read[inTree(resolve(dirname(outfile), s), root)] = sha(map.sourcesContent[i]); });
  return { bundle: bundleHash(text('.js')), inputs: bundleInputHashes(result.metafile, root), read };
}

/**
 * The control's verdict on two trees. `then` and `now` are what the two labs
 * report ({ bundle, inputs }), `ownThen` and `ownNow` what `ownProgram` built.
 */
export function ranTheirOwn({ then, now, ownThen, ownNow }) {
  const wrong = [];
  const keys = (...o) => [...new Set(o.flatMap((x) => Object.keys(x)))].sort();
  const differ = (a, b) => keys(a, b).filter((f) => a[f] !== b[f]);
  const some = (list) => `${list.slice(0, 5).join(', ')}${list.length > 5 ? ', …' : ''}`;
  for (const [name, lab, own, other] of [['the base', then, ownThen, ownNow], ['this tree', now, ownNow, ownThen]]) {
    const inputs = lab.inputs ?? {};
    if (Object.keys(inputs).length === 0) wrong.push(`${name}'s lab names no inputs`);
    const misread = Object.keys(own.inputs).filter((f) => own.read[f] !== own.inputs[f]);
    if (misread.length) wrong.push(`the guard's build of ${name} did not read that tree's ${some(misread)}`);
    const others = differ(inputs, own.inputs);
    if (others.length) wrong.push(`${name}'s lab bundled other files than its tree's: ${some(others)}`);
    if (lab.bundle !== own.bundle) {
      wrong.push(`${name}'s lab ran ${lab.bundle}, its tree builds ${own.bundle}${lab.bundle === other.bundle ? ' (it ran the other tree\'s program)' : ''}`);
    }
  }
  const changed = differ(then.inputs ?? {}, now.inputs ?? {});
  const same = then.bundle === now.bundle;
  if (!same && changed.length === 0) wrong.push('the bundles differ and no input does');
  const count = (l) => Object.keys(l.inputs ?? {}).length;
  return {
    ok: wrong.length === 0,
    /** One program in both trees: the pictures cannot differ, whatever was changed. */
    oneProgram: same && wrong.length === 0,
    text: `base ${then.bundle} (${count(then)} inputs), this ${now.bundle} (${count(now)} inputs), ${changed.length} changed${changed.length ? ` (${some(changed)})` : ''}`
      + (same && changed.length && !wrong.length ? '; nothing changed there reaches the program, which both trees build alike' : '')
      + (wrong.length ? ` — ${wrong.join('; ')}` : ''),
  };
}
