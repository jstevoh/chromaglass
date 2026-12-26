// Which dawn.node part 3's helper-plate lines run with (PLAN 13-native-1h-12).
//
// The projector wall under the helper's plate (13-native-1h) and the covered
// show's plate launch (13-native-1u) both need dawn.node, and both read it from
// CG_DAWN_NODE only. A Mac that had built one with mac/dawn/build.sh, but ran a
// plain `npm run macshell`, had it sitting in ~/cg-scratch/dawn and left every
// one of those lines out, saying it had none. `scripts/macpack.mjs` already looks
// there (`dawnNodeToPack`), so the app that ships is packed with the dawn.node
// the check would not read. This looks in the same place.
//
// The version is read from build.sh and not written here a second time: when the
// pin moves, a number copied into this file would go on naming the old build's
// folder, and the lines would be left out again with nothing to say why.
//
// What it does not do: a Mac that never ran build.sh still has no dawn.node,
// and still leaves the lines out. Building one takes about twenty minutes, so a
// check does not start that on its own.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** The version build.sh builds when nothing names another, or null if the script no longer says it this way. */
export const builtVersion = (script) => /^VERSION="\$\{CG_DAWN_VERSION:-([^}"]+)\}"$/m.exec(script)?.[1] ?? null;

/**
 * `{ path, from }`: the dawn.node the helper-plate lines should use.
 * A named CG_DAWN_NODE wins even when nothing is there, so the lines that
 * fail on a wrong path still fail on it.
 */
export function dawnNodeHere({ env, home, script, exists }) {
  if (env.CG_DAWN_NODE) return { path: env.CG_DAWN_NODE, from: 'CG_DAWN_NODE' };
  const version = env.CG_DAWN_VERSION || builtVersion(script);
  const built = version && join(env.CG_DAWN_DIR || join(home, 'cg-scratch', 'dawn'), `node-webgpu-${version}`, 'dist', 'darwin-universal', 'dawn.node');
  return built && exists(built) ? { path: built, from: 'build.sh' } : { path: null, from: null };
}

/**
 * Run `lines` with CG_DAWN_NODE naming build.sh's dawn.node, when the caller
 * named none and there is one. Set for those lines only and taken back after:
 * the other launches of part 3 are read without a helper and stay that way.
 */
export async function withBuiltDawnNode({ root, note, env = process.env }, lines) {
  const found = dawnNodeHere({ env, home: homedir(), script: readFileSync(join(root, 'mac', 'dawn', 'build.sh'), 'utf8'), exists: existsSync });
  if (found.from !== 'build.sh') return lines();
  // The date is said because the folder can hold a build older than the edits
  // mac/dawn/apply.mjs makes now, and a red line under it is read differently.
  note(`helper plate: CG_DAWN_NODE names none, so these lines use the dawn.node mac/dawn/build.sh left, built ${statSync(found.path).mtime.toISOString().slice(0, 10)}`);
  env.CG_DAWN_NODE = found.path;
  try {
    return await lines();
  } finally {
    delete env.CG_DAWN_NODE;
  }
}

/** Known answers for the rule above, and build.sh read as it is. Node only: no dawn.node, no Mac. */
export async function dawnNodeCore({ check, root }) {
  const script = readFileSync(join(root, 'mac', 'dawn', 'build.sh'), 'utf8');
  const version = builtVersion(script);
  // The two lines of build.sh the default path is made from: were either to
  // change shape, the path here would name a folder nothing is built into.
  // Each set once: a second OUT= further down would move the build and leave the first line standing.
  const set = (name, line) => script.split('\n').filter((l) => l.startsWith(`${name}=`)).join('\n') === line;
  check('dawn.node, build.sh\'s own folder: the script still builds into the folder this looks in', !!version
    && set('DIR', 'DIR="${CG_DAWN_DIR:-$HOME/cg-scratch/dawn}"')
    && set('SRC', 'SRC="$DIR/node-webgpu-$VERSION"')
    && set('OUT', 'OUT="$SRC/dist/darwin-universal/dawn.node"'), `version ${version}`);
  const at = (dir, v = version) => join(dir, `node-webgpu-${v}`, 'dist', 'darwin-universal', 'dawn.node');
  const usual = at(join('/h', 'cg-scratch', 'dawn'));
  const here = (env, ...there) => JSON.stringify(dawnNodeHere({ env, home: '/h', script, exists: (p) => there.includes(p) }));
  const want = (path, from) => JSON.stringify({ path, from });
  const rows = [
    ['nothing named, one built', here({}, usual), want(usual, 'build.sh')],
    ['nothing named, none built', here({}), want(null, null)],
    ['CG_DAWN_DIR moves the folder', here({ CG_DAWN_DIR: '/d' }, usual, at('/d')), want(at('/d'), 'build.sh')],
    ['CG_DAWN_VERSION moves the folder', here({ CG_DAWN_VERSION: '9.9.9' }, usual), want(null, null)],
    ['a named one wins over a built one', here({ CG_DAWN_NODE: '/x/dawn.node' }, usual), want('/x/dawn.node', 'CG_DAWN_NODE')],
  ];
  const wrong = rows.filter(([, got, wanted]) => got !== wanted);
  check('dawn.node, which one the helper-plate lines use: named, built, moved or none', wrong.length === 0, wrong.map(([name, got, wanted]) => `${name}: ${got}, wanted ${wanted}`).join('; '));

  // The choice is no use unless the lines see it: a made folder, a made env, and the variable read from inside.
  const dir = mkdtempSync(join(tmpdir(), 'cg-dawnnode-'));
  try {
    const made = at(dir);
    mkdirSync(dirname(made), { recursive: true });
    writeFileSync(made, '');
    const env = { CG_DAWN_DIR: dir, CG_DAWN_VERSION: version };
    const seen = [];
    await withBuiltDawnNode({ root, note: () => {}, env }, async () => seen.push(env.CG_DAWN_NODE));
    seen.push('CG_DAWN_NODE' in env);
    await withBuiltDawnNode({ root, note: () => {}, env }, async () => { throw new Error('thrown'); }).catch((err) => seen.push(err.message));
    seen.push('CG_DAWN_NODE' in env);
    const wanted = [made, false, 'thrown', false];
    check('dawn.node, the helper-plate lines see the built one, and it is taken back after them, thrown or not', JSON.stringify(seen) === JSON.stringify(wanted), `${JSON.stringify(seen)}, wanted ${JSON.stringify(wanted)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
