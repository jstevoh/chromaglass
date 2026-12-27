import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

/**
 * The lab (`lab-entry.ts`: the real solver and the real plate shader) in Node,
 * on Dawn, with no browser.
 *
 *   import { labStack, openNodeLab } from './nodelab.mjs';
 *   labStack();                       // first, before anything slow
 *   const { lab, close } = await openNodeLab();
 *
 * Why, when lab.mjs has the same lab in a page: off a Mac that page draws on
 * Chromium's software WebGPU, whose GPU process falls over at the plate's draw
 * in a cloud session (PLAN 59-33), so a check of the picture could be written
 * there and never once run. Dawn is the same WebGPU, taken straight from npm
 * at the version `dawnplate` and `mirrors` pin, on Mesa's software Vulkan in
 * the cloud (`apt-get install mesa-vulkan-drivers`) and on Metal on a Mac. The
 * plate compiles in about fifteen seconds in the cloud.
 *
 * What it has not got is a page: no canvas, no film, no OffscreenCanvas. A
 * check that needs one stays with lab.mjs.
 */
const DAWN_NPM = '0.6.2';
/** Counted into each lab's bundle name: Node keeps a module by its address, so a second lab at the first's would be the first. */
let labSeq = 0;

/** Dawn's compiler and Mesa's both overflow Linux's 8 MB stack on the whole plate shader: run this script again, once, with the limit off. */
export function labStack() {
  if (process.platform !== 'linux' || process.env.CG_LAB_STACK) return;
  const r = spawnSync('sh', ['-c', 'ulimit -s unlimited 2>/dev/null; exec "$@"', '--', process.execPath, ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...process.env, CG_LAB_STACK: '1' } });
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}

/** `plugins` are esbuild's, for a control built on altered sources, as lab.mjs's are. */
export async function openNodeLab({ plugins = [] } = {}) {
  const root = process.cwd(), dir = join(root, 'node_modules', '.cache', 'dawnplate', `npm-${DAWN_NPM}`);
  const index = join(dir, 'node_modules', 'webgpu', 'index.js');
  if (!existsSync(index)) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', `webgpu@${DAWN_NPM}`], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`npm could not install webgpu@${DAWN_NPM}`);
  }
  const dawn = await import(pathToFileURL(index).href);
  Object.assign(globalThis, dawn.globals);
  // Held on the global: Dawn goes with this object, and one collected mid-run takes the process down.
  const gpu = globalThis.dawnHeld = dawn.create([]);
  Object.defineProperty(globalThis, 'navigator', { value: { gpu, userAgent: 'node', hardwareConcurrency: cpus().length, language: 'en' }, configurable: true });
  globalThis.window = globalThis;
  globalThis.location ??= new URL('http://localhost/');
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  if (!await gpu.requestAdapter()) throw new Error('no WebGPU adapter (a cloud session needs mesa-vulkan-drivers)');
  const out = join(root, 'node_modules', '.cache', `nodelab-${process.pid}-${++labSeq}.mjs`);
  await build({ entryPoints: [join(root, 'scripts', 'lab-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning', absWorkingDir: root, plugins, logOverride: { 'empty-import-meta': 'silent' } });
  try { await import(pathToFileURL(out).href); } finally { rmSync(out, { force: true }); }
  return { lab: globalThis.lab, close: () => { try { globalThis.lab.solver()?.destroy?.(); } catch { /* the process ends next */ } } };
}
