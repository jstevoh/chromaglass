/*
 * The Dawn helper as one folder that needs no repository (PLAN 13-native-6b-14d).
 *
 * The Mac app's View → Plate Drawn by Metal runs the engine on Dawn in a
 * Node child, scripts/dawnplate-host.mjs, which imports one bundle of the
 * engine (plate.mjs, built from scripts/dawnplate-entry.ts) and loads Dawn
 * from a dawn.node. In a debug build all three come from the repository the
 * app was started in. A signed app has no repository beside it, only its
 * own Contents/Resources, so scripts/macpack.mjs packs the three into
 * Contents/Resources/dawnplate/ with the host's local imports beside it:
 *
 *   dawnplate/dawnplate-host.mjs   the helper (reads stdin, writes IOSurfaces)
 *   dawnplate/dawnplate-film.mjs   its film recorder, and any other ./ module the host imports
 *   dawnplate/plate.mjs            the engine, every import bundled in (about 3.8 MB)
 *   dawnplate/dawn.node            Dawn with the IOSurface import (mac/dawn/build.sh), added by macpack
 *
 * The host's local modules are found by reading its `from './…'` lines (and
 * theirs), not listed by hand: several threads add to the helper at once, and
 * a module added there and missed here would pass every check run from the
 * repository and fail only in the signed app. The staged run below would
 * catch it, but a list that cannot fall behind is better than a check that
 * catches it falling behind.
 *
 * This module only stages the helper's own files: `npm run dawnplate` stages them
 * into a folder outside the repository and runs that copy on Dawn with no
 * screen, so a cloud session proves the packed layout stands alone, and
 * macpack stages the same files into the app. One description of the
 * bundle, here, means the helper the checks draw with and the one the app
 * ships are built the same way.
 *
 * Little top-level work: importing this reads the host's imports and nothing more (dawnplate.mjs does all its
 * work at the top level, so it cannot be imported by macpack).
 */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The host and every module it reaches by a relative import, by file name. A
 * static `import … from './x.mjs'` or `import('./x.mjs')` with a literal; the
 * helper's modules all sit in scripts/ beside it, and one that reached
 * elsewhere (a `../`) is refused, because the packed folder is flat.
 */
export function plateHelperModules() {
  const seen = [];
  const visit = (name) => {
    if (seen.includes(name)) return;
    seen.push(name);
    const text = readFileSync(join(root, 'scripts', name), 'utf8');
    for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      if (!m[1].startsWith('./') || m[1].slice(2).includes('/')) throw new Error(`${name} imports ${m[1]}, outside the helper's own folder`);
      visit(m[1].slice(2));
    }
  };
  visit('dawnplate-host.mjs');
  return seen;
}

/** The files besides dawn.node that make the helper, as the app's folder names them. */
export const PLATE_HELPER_FILES = [...plateHelperModules(), 'plate.mjs'];

/** Build the engine's bundle for Node (every import inlined, so it reads nothing from the repository). */
export async function buildPlateBundle(outfile) {
  await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'warning', absWorkingDir: root });
  return outfile;
}

/** Stage the helper into `dir` as the app packs it: the host, its modules and the bundle. Returns dir. */
export async function stagePlateHelper(dir) {
  mkdirSync(dir, { recursive: true });
  await buildPlateBundle(join(dir, 'plate.mjs'));
  for (const f of plateHelperModules()) copyFileSync(join(root, 'scripts', f), join(dir, f));
  return dir;
}
