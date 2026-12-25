/*
 * The plate drawn by Dawn outside the page, and the page's own beside it (PLAN 13-native-6a).
 *
 *   npm run dawnplate                         the helper on Dawn with no screen: Classic laid, stepped and drawn, read back once
 *   npm run dawnplate -- --app                a Mac: the app's own CAMetalLayer showing the helper's IOSurfaces (builds mac/dawn first)
 *   npm run dawnplate -- --web                the same frames on Chromium's WebGPU, into a canvas (headed on a Mac)
 *   npm run dawnplate -- --webview            the same frames in the Mac app's web view (the app opened with no engine of its own)
 *   npm run dawnplate -- --app --web --webview --grid 512 --size 1024 --seconds 20 --out <dir>
 *   npm run dawnplate -- --app --in-flight 1  the app asking for one frame at a time, as before 13-native-6a-2 (the control)
 *   npm run dawnplate -- --app --clock view   the app asking from a view display link, unstamped, as before 13-native-7 (the control)
 *
 * One file of frames (scripts/dawnplate-entry.ts) runs on every host, so the
 * rows differ only in where the WGSL runs and how the frame reaches the
 * screen: the lab's solver and the plate's shader, Classic laid by the app's
 * own seedPreset and stepped with the look's own liquid.
 *
 * The plain run (no flag) is the one a cloud session and Linux can make, on
 * Mesa's software Vulkan (`apt-get install mesa-vulkan-drivers`): the npm
 * `webgpu` package's dawn.node, pinned below and installed into the cache on
 * first use, not a dependency of the site. It asks what this road rests on:
 * the engine's WGSL, written for the page, builds every pipeline the look
 * needs on Dawn in Node with no GPU error; and what it draws is a look, lit
 * across most of the frame in many colours, not a blank or one flat colour.
 * The control the same line must fail: the helper's own texture read back
 * without a frame ever drawn into it, through the same readback and the
 * same count. Without it, a readback that answered anything but black, or a
 * count that called any picture a look, would pass for the engine drawing.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlateBundle, stagePlateHelper } from './dawnplate-pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, 'node_modules', '.cache', 'dawnplate');
mkdirSync(cache, { recursive: true });
const args = process.argv.slice(2);
const flag = (f) => args.includes(`--${f}`);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
/** The npm package's version: mac/dawn/build.sh builds the same one with the IOSurface import. */
const DAWN_NPM = '0.6.2';
const grid = Number(opt('grid', 512)), size = Number(opt('size', 1024)), seconds = Number(opt('seconds', 20)), steps = Number(opt('steps', 1));
/** Frames the app asks of its helper at once (PLAN 13-native-6a-2): 2 by default, 1 the first version's. */
const inFlight = Number(opt('in-flight', 2));
// Whose clock the app asks for frames on (PLAN 13-native-7): the wall's display link, each ask stamped with its refresh, or `view`, the old control.
const clockOf = opt('clock', 'wall') === 'view' ? 'view' : 'wall';
const out = opt('out', mkdtempSync(join(tmpdir(), 'dawnplate-')));
mkdirSync(out, { recursive: true });
let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };

async function bundles() {
  await buildPlateBundle(join(cache, 'plate.mjs'));
  await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'iife', platform: 'browser', outfile: join(cache, 'plate-page.js'), logLevel: 'warning', absWorkingDir: root,
    // The crash log's optional address read from Vite's import.meta.env: empty here, as no crash is sent from this page.
    logOverride: { 'empty-import-meta': 'silent' } });
}

/** The npm dawn.node, for the run with no screen. */
function npmDawn() {
  const dir = join(cache, `npm-${DAWN_NPM}`);
  const index = join(dir, 'node_modules', 'webgpu', 'index.js');
  if (!existsSync(index)) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', `webgpu@${DAWN_NPM}`], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('npm could not install webgpu');
  }
  return index;
}

function runHost(env, extra, { host = join(root, 'scripts/dawnplate-host.mjs'), bundle = join(cache, 'plate.mjs'), cwd } = {}) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [host, bundle, ...extra], { env: { ...process.env, ...env }, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.on('exit', (code) => {
      const last = text.trim().split('\n').pop() ?? '';
      try { done({ code, ...JSON.parse(last) }); } catch { done({ code, error: text.slice(-600) }); }
    });
  });
}

const rows = {};
await bundles();

if (!flag('app') && !flag('web') && !flag('webview')) {
  const N = Number(opt('grid', 256)), px = Number(opt('size', 256));
  const env = { CG_DAWN_NPM: npmDawn() };
  const drawn = await runHost(env, ['--offscreen', '--N', String(N), '--size', String(px), '--frames', '8', '--png', join(out, 'dawn.png')]);
  const blank = await runHost(env, ['--offscreen', '--N', String(N), '--size', String(px), '--frames', '0', '--blank']);
  console.log(`Dawn in Node: ${drawn.adapter ?? '?'}; ${N}² grid, ${px}² frame; step ${drawn.stepMs?.toFixed(1)} ms, draw ${drawn.drawMs?.toFixed(1)} ms${/metal/i.test(drawn.adapter ?? '') ? '' : ' (software here: times are not the Mac\'s)'}`);
  line(drawn.code === 0 && !drawn.error, `the helper laid Classic, stepped and drew on Dawn outside a page${drawn.error ? `: ${drawn.error}` : ''}`);
  line(Array.isArray(drawn.errors) && drawn.errors.length === 0, `no GPU error building or running the engine's pipelines (${drawn.errors?.length ?? '?'}${drawn.errors?.length ? `: ${drawn.errors[0]}` : ''})`);
  line(drawn.lit > 0.5 && drawn.colours >= 8, `frames drawn one at a time and then two in flight, and the last is a look: ${(100 * (drawn.lit ?? 0)).toFixed(0)}% lit, ${drawn.colours} colours (bar: half lit, 8 colours; picture ${join(out, 'dawn.png')})`);
  line(blank.code === 0 && !(blank.lit > 0.5 && blank.colours >= 8), `control, a frame never drawn, fails that line: ${(100 * (blank.lit ?? 0)).toFixed(0)}% lit, ${blank.colours} colours`);
  /*
   * The helper as the signed Mac app packs it (PLAN 13-native-6b-14d):
   * scripts/dawnplate-pack.mjs stages the host, its film module and the
   * bundle into one folder, and macpack copies that folder into
   * Contents/Resources/dawnplate/ beside dawn.node. Staged here into a
   * temporary folder outside the repository and run from there, with the
   * working directory there too, so an import or a file read that reached
   * back into the repository (a script the host forgot to pack, a path
   * from the repository's root) fails this line in the cloud, before a
   * signed app on a Mac is the first to find it. The same bars as the
   * repository's run above; macpack --check runs the same folder again on
   * the packed Node and the packed dawn.node on a Mac.
   */
  const staged = await stagePlateHelper(mkdtempSync(join(tmpdir(), 'dawnplate-packed-')));
  // A temporary folder inside the repository (TMPDIR pointed at scratch/) would let
  // Node's package lookup walk up to the repository's node_modules, and an import the
  // pack forgot would pass here; and CG_DAWN_NODE from the shell would swap the pinned
  // Dawn for another build. Neither is the run this line describes.
  if (resolve(staged).startsWith(resolve(root) + sep)) throw new Error(`the staged helper must be outside the repository (TMPDIR is inside it: ${staged})`);
  const packed = await runHost({ ...env, CG_DAWN_NODE: '' }, ['--offscreen', '--N', String(N), '--size', String(px), '--frames', '8'], { host: join(staged, 'dawnplate-host.mjs'), bundle: join(staged, 'plate.mjs'), cwd: staged });
  line(packed.code === 0 && !packed.error && packed.errors?.length === 0 && packed.lit > 0.5 && packed.colours >= 8, `the helper as the Mac app packs it (its own folder, no repository: ${staged}) draws a look too: ${(100 * (packed.lit ?? 0)).toFixed(0)}% lit, ${packed.colours} colours${packed.error ? `; ${packed.error}` : ''}${packed.errors?.length ? `; ${packed.errors[0]}` : ''}`);
  rows.offscreen = drawn;
}

if (flag('app')) {
  /*
   * The app's own surface. CG_DAWN_NODE names a dawn.node with the import
   * (mac/dawn/build.sh, twenty minutes the first time); without it the build
   * runs here first.
   */
  let dawnNode = process.env.CG_DAWN_NODE;
  if (!dawnNode) {
    const r = spawnSync('bash', [join(root, 'mac/dawn/build.sh')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (r.status !== 0) throw new Error('mac/dawn/build.sh failed');
    dawnNode = r.stdout.trim().split('\n').pop();
  }
  const pkg = join(root, 'mac');
  const b = spawnSync('swift', ['build', '--package-path', pkg, '--product', 'ChromaGlassNative'], { stdio: 'inherit' });
  if (b.status !== 0) throw new Error('swift build failed');
  const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
  const file = join(out, 'app.json');
  const env = { ...process.env, CHROMAGLASS_REPO: root, CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: join(cache, 'plate.mjs'), CHROMAGLASS_USER_DATA: mkdtempSync(join(tmpdir(), 'cg-dawnplate-')) };
  const r = spawnSync(join(binDir, 'ChromaGlassNative'), ['--dawn-plate', file, '--seconds', String(seconds), '--grid', String(grid), '--size', String(size), '--steps', String(steps), '--in-flight', String(inFlight), '--clock', clockOf, '--png', join(out, 'app.png')], { env, stdio: 'inherit', timeout: (seconds + 180) * 1000 });
  const app = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { error: `no results (exit ${r.status})` };
  rows.app = app;
  line(r.status === 0 && app.frames > 0 && (app.errors ?? []).length === 0, `the app showed Dawn's frames on its own CAMetalLayer, ${app.inFlight ?? '?'} in flight: ${app.frames ?? 0} frames, ${(app.framesPerSecond ?? 0).toFixed(1)}/s on a ${(app.refreshHz ?? 0).toFixed(0)} Hz screen, ${(app.missedPerMinute ?? 0).toFixed(0)} missed refreshes a minute${app.errors?.length ? `; ${app.errors[0]}` : ''}`);
  console.log(`  the helper's CPU a frame ${(app.encodeMs ?? 0).toFixed(2)} ms, the GPU's ${(app.gpuFrameMs ?? 0).toFixed(2)} ms (a refresh is ${app.refreshHz ? (1000 / app.refreshHz).toFixed(2) : '?'})`);
  console.log(`the last frame the wall presented, read from its IOSurface: ${join(out, 'app.png')}`);
  /*
   * The frame clock (13-native-7). With the wall's clock each frame's time is
   * its refresh's, so the gaps between the times the helper handed its engine
   * (`ts` in each `drawn`) are whole refreshes of the link's own target times
   * (within 0.5 ms), and none is under half of one. This grades the helper's
   * clock end to end, on the real pipe and the real link; it is not yet the
   * engine's own reading of those times (its draw gate's refresh and counts,
   * 13-native-7b). Frames a refresh is printed, never a bar: the app asks at
   * most once a refresh, so it cannot pass one by construction (a skeptic's
   * finding). The view clock is the control and must fail the grid bar: its
   * times are each ask's arrival, off the grid by the pipe's jitter.
   */
  const fc = app.frameClock ?? {};
  const fcText = `${fc.clock ?? '?'} clock, ${(fc.displayHz ?? 0).toFixed(1)} Hz: ${(100 * (fc.onGrid ?? 0)).toFixed(1)}% of ${fc.frameGaps ?? 0} frame gaps whole refreshes, ${fc.short ?? '?'} under half of one, ${(fc.framesPerRefresh ?? 0).toFixed(3)} frames a refresh; paint-to-light ${((app.askedToDrawnMs ?? 0) + (app.wall?.latencyMsMean ?? 0)).toFixed(1)} ms`;
  if (clockOf === 'wall') line((fc.frameGaps ?? 0) > 0 && fc.onGrid >= 0.95 && fc.short === 0, `the frames are timed by the display link: ${fcText} (bar: 95% whole, none short)`);
  else line((fc.frameGaps ?? 0) > 0 && (fc.onGrid < 0.9 || fc.short > 0), `control, frames asked by the view's link and timed on arrival, off the grid: ${fcText} (bar: under 90% whole, or some short)`);
  line((app.wall?.presented ?? 0) > 0 && (app.wall?.gpuErrors ?? 1) === 0, `the wall presented them from the IOSurfaces, no copy: ${app.wall?.presented ?? 0} presented, ${app.wall?.gpuErrors ?? '?'} GPU errors, ${app.wall?.poolFull ?? 0} refused`);
  /*
   * The helper's lane, in the app's own results (54i-13f). What the helper
   * holds (the ear's hops and the tap's age among it, when a page drives it)
   * left it only on a `read` reply, and the app never sends `read`: its
   * surfaces are IOSurfaces, which `read` refuses. So a reading on the Mac
   * needed a print added to the helper by hand. The app now asks the lane's
   * own word every five seconds and writes the latest answer, how old it is
   * and how many it heard. This run has no page, so the lane here holds no
   * fingers and no ear (those, and what one ask costs the helper, are
   * `npm run enginehop`); what only a built app can show is that the Swift
   * asks, on its period, and writes what it heard:
   *   - the answer is the helper's lane, not an empty one: it has the clock
   *     and the count of settings every lane holds;
   *   - it is the latest, not the first: under 6 s old, which is the period
   *     of five, the tenth of a delay that a main-queue timer may run late
   *     by, and the answer's own trip. Asked once at the start it would be
   *     as old as the run;
   *   - it was asked on the period, by one chain: the count of answers lies
   *     between the fewest and the most that a period of 5 to 5.5 s fits in
   *     a run of `seconds` to a tenth more (4 or 5 in the default 20 s). One
   *     ask reads 1; a chain started again by each `ready` reads double.
   * The frame bars above are measured with these asks in the helper's line
   * of work, as a show has them.
   */
  const laneKeys = Object.keys(app.lane ?? {});
  const laneLeast = Math.ceil(seconds / 5.5), laneMost = 1 + Math.floor(seconds * 1.1 / 5);
  line(typeof app.lane?.clock === 'object' && app.lane.clock !== null && Number.isFinite(app.lane?.settings)
    && typeof app.laneAge === 'number' && app.laneAge >= 0 && app.laneAge < 6
    && app.laneAnswers >= laneLeast && app.laneAnswers <= laneMost,
    `the app's results carry the helper's lane, asked every five seconds: ${laneKeys.length ? laneKeys.join(', ') : 'no lane'}; the latest answer ${typeof app.laneAge === 'number' ? app.laneAge.toFixed(2) + ' s' : '?'} old (bar: under 6), ${app.laneAnswers ?? '?'} answers in ${seconds} s (bar: ${laneLeast} to ${laneMost})`);
}

const pageArgs = `${grid}, ${size}, ${seconds}, ${steps}`;
if (flag('web')) {
  const { launchChromium } = await import('./chromium.mjs');
  const { chromium } = await import('playwright');
  const browser = await launchChromium(chromium, { headless: process.platform !== 'darwin' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  // A localhost address, answered here: WebGPU is only in a secure context, which about:blank is not.
  await page.route('http://localhost/dawnplate', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000"></body>' }));
  await page.goto('http://localhost/dawnplate');
  await page.addScriptTag({ content: readFileSync(join(cache, 'plate-page.js'), 'utf8') });
  rows.web = await page.evaluate(`dawnplate.runPage(${pageArgs})`).catch((e) => ({ error: String(e).slice(0, 400) }));
  await browser.close();
  line(!rows.web.error && rows.web.frames > 0, `Chromium drew the same frames into a canvas: ${(rows.web.framesPerSecond ?? 0).toFixed(1)}/s${rows.web.error ? `; ${rows.web.error}` : ''}`);
}

if (flag('webview')) {
  /*
   * The app's own web view, opened as `npm run macshell` opens it but on
   * `?tvlink`, a page that runs no engine, so the frames drawn are only these.
   */
  const pkg = join(root, 'mac');
  // The app's show server serves the built site, ?tvlink included: built here when this tree has none.
  if (!existsSync(join(root, 'dist', 'index.html'))) spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
  spawnSync('swift', ['build', '--package-path', pkg, '--product', 'ChromaGlassNative'], { stdio: 'inherit' });
  const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
  const data = mkdtempSync(join(tmpdir(), 'cg-dawnplate-web-'));
  const file = join(data, 'question.js');
  writeFileSync(file, `${readFileSync(join(cache, 'plate-page.js'), 'utf8')}\nreturn JSON.stringify(await dawnplate.runPage(${pageArgs}));`);
  // On top of other windows (ShowWindow.swift): an occluded web view's canvas waits on its drawables.
  const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: 'tvlink', CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_CHECK_ON_TOP: '1' };
  // As macshell opens it: the server picks its own port and key.
  delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_OFFLINE;
  const r = spawnSync(join(binDir, 'ChromaGlassNative'), ['--check-eval', file], { env, encoding: 'utf8', timeout: (seconds + 180) * 1000 });
  const said = (r.stdout ?? '').split('\n').find((l) => l.startsWith('RESULT '));
  try { rows.webview = said ? JSON.parse(said.slice(7)) : { error: `no answer (exit ${r.status})` }; } catch { rows.webview = { error: said.slice(0, 400) }; }
  line(!rows.webview.error && rows.webview.frames > 0, `the app's web view drew the same frames into a canvas: ${(rows.webview.framesPerSecond ?? 0).toFixed(1)}/s${rows.webview.error ? `; ${rows.webview.error}` : ''}`);
}

const shown = Object.entries(rows).filter(([k]) => k !== 'offscreen');
if (shown.length) {
  console.log(`\n${grid}² grid, ${size}² frame, ${steps} step a frame, ${seconds} s:`);
  /*
   * The app's row has no step and draw split since 13-native-6a-2: its helper
   * no longer waits between them (that wait was the cap). Its GPU column is
   * the GPU's own time a frame, step and draw together; the pages' is their
   * step plus draw, each half waited for.
   */
  console.log('host        frames/s  step ms  draw ms  GPU ms a frame  frame gap / asked-to-drawn ms  wall paint-to-light ms');
  for (const [k, v] of shown) {
    const gap = v.frameGapMs ?? v.askedToDrawnMs;
    const gpu = v.gpuFrameMs ?? (v.stepMs ?? 0) + (v.drawMs ?? 0);
    const dash = (x) => (x === undefined ? '—' : x.toFixed(2));
    console.log(`${k.padEnd(10)}  ${(v.framesPerSecond ?? 0).toFixed(1).padStart(8)}  ${dash(v.stepMs).padStart(7)}  ${dash(v.drawMs).padStart(7)}  ${gpu.toFixed(2).padStart(14)}  ${(gap ?? 0).toFixed(2).padStart(29)}  ${v.wall ? ((v.askedToDrawnMs ?? 0) + (v.wall.latencyMsMean ?? 0)).toFixed(1).padStart(22) : '—'.padStart(22)}`);
  }
}
writeFileSync(join(out, 'dawnplate.json'), JSON.stringify(rows, null, 2));
console.log(`\n${failed ? `${failed} FAIL` : 'all ok'}; numbers in ${join(out, 'dawnplate.json')}`);
process.exit(failed ? 1 : 0);
