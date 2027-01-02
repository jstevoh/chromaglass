/**
 * Does the engine let go of a buffer while its map waits (PLAN 13-native-9e-5)?
 *
 *   npm run mapsheld                          the helper on the published Dawn (the cloud, Linux)
 *   CG_DAWN_NODE=<path> npm run mapsheld      on a dawn.node built by mac/dawn/build.sh (the Mac)
 *
 * The Mac app's plate helper ended with exit 11 in most launches on some days. The fault is in
 * Dawn's Node binding (13-native-9e): a buffer destroyed or unmapped before its `mapAsync` is
 * answered has its promise rejected at once, and when Dawn's answer comes the binding reads the
 * promise's record again, which a garbage collection may have freed by then. mac/dawn/apply.mjs
 * mends that and `npm run dawnmaps` holds it, but what in the engine let go of a buffer that
 * way stayed unnamed, and an engine that does it leans on the repair in every launch.
 *
 * It was the plate being carried off a solver at a grid move. `FluidSimulation.releaseGpu` asks
 * the solver for its readback and disposes of it in the same call, and `readback()` started a
 * new read of the dye and the flow before handing over the copy it already had. That read could
 * never land: its two buffers were destroyed a few lines on. It only happens when a step has
 * written since the last read was asked, which a helper drawing one frame at a time never has
 * at that moment: the earlier search drew that way and found nothing. With frames in flight, as
 * the app keeps them, it is there: this check's own run, with the old `readback()` written
 * back, let go of 14 buffers in 792 maps, `dye readback 0` and `vel readback 0` seven times
 * each at its nine grid moves. `readback()` now takes what has landed and asks for nothing,
 * and the count is 0.
 *
 * What is read: the helper (`scripts/dawnplate-host.mjs`, the engine as the Mac app runs it)
 * drawing frames in fours through nine grid moves, two looks asked for, a grab and a close and
 * reopen, with `scripts/mapsheld-trace.cjs` standing in for its Dawn and writing down every
 * buffer `destroy` and `unmap` that meets an unanswered map. None may. So that a silent trace
 * is not read as a clean one, the trace is first shown eight buffers destroyed mid-map on
 * purpose beside eight ordinary readbacks, and must count exactly the eight; and the helper
 * must have lived, said no fault, really drawn every frame, mapped buffers throughout, let at
 * least six solvers go, painted its grab and opened twice.
 *
 * What it does not show. That the run is still one in which the old fault appears: a helper
 * whose frames stop overlapping would read 0 with the old `readback()` too. The weekly mutation
 * run writes the old line back (`scripts/mutants.json`, `readback-asks-a-read-it-destroys`) and
 * this check must go red on it. And a close: the helper's close destroys its device, never the
 * solver's buffers, so it is counted (a device destroyed with a map out) and not judged.
 *
 * On software Vulkan a map is answered within the turn it is asked in, so a buffer whose map
 * was asked a frame earlier is never still waiting here. On Metal it can be, so the Mac's run
 * of this reads more than the cloud's does, and the 0 above is the cloud's.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';

const DAWN_NPM = '0.6.2';
/** Frames written to the helper at once, so that a frame's step has been taken when the next frame's work begins. */
const BURST = 4;
/**
 * A grid move every this many frames, for the first `GRID_FRAMES`. Sixteen is what shows the
 * fault in the cloud. On the show Mac at sixteen the solver from before the repair let go of
 * nothing either (0 in 2,236 maps over six runs, 2027-01-02), so a pass there said nothing of
 * the repair; `--every 64` gives a new solver the time to have its first read back before it is
 * let go of, which is when the old line asked for another. Rounded to a whole burst.
 */
const spaced = process.argv.indexOf('--every');
const EVERY = spaced > 0 ? Math.max(1, Math.round((Number(process.argv[spaced + 1]) || 16) / BURST)) * BURST : 16;
const GRID_FRAMES = 10 * EVERY;
const FRAMES = 15 * EVERY;
/** Nine moves are asked for. A move asked while the last is still building is folded into it, so fewer can land on a slow machine. */
const MOVES_FLOOR = 6;
const ON_PURPOSE = 8;
/** The solver's first readback slot: destroyed once for each solver let go. */
const MARK = 'dye readback 0';
/** About a minute and a half on software Vulkan. Under the manifest's six minutes, so that a helper that hangs is ended here, where the line can say how. */
const LIMIT_MS = 4 * 60_000 * Math.max(1, EVERY / 16);

const root = process.cwd();
const cache = join(root, 'node_modules', '.cache', 'dawnplate');
const tracer = join(root, 'scripts', 'mapsheld-trace.cjs');

/** The published package's own dawn.node for this machine, in the cache `scripts/dawnplate.mjs` fills. */
function stockDawn() {
  const dir = join(cache, `npm-${DAWN_NPM}`);
  const pkg = join(dir, 'node_modules', 'webgpu');
  if (!existsSync(join(pkg, 'index.js'))) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', `webgpu@${DAWN_NPM}`], { stdio: ['ignore', 2, 'inherit'] });
    if (r.status !== 0) throw new Error('npm could not install webgpu');
  }
  return join(pkg, 'dist', `${process.platform}-${process.platform === 'darwin' ? 'universal' : process.arch}`, 'dawn.node');
}

const readTrace = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const letGo = (lines) => lines.filter((l) => l.what === 'destroy' || l.what === 'unmap');

/** The trace's own control, in a Node of its own: ordinary readbacks first, then buffers destroyed with their map waiting. */
async function onPurpose() {
  const dawn = createRequire(import.meta.url)(tracer);
  Object.assign(globalThis, dawn.globals);
  const gpu = dawn.create([]);
  const adapter = await gpu.requestAdapter();
  if (!adapter) process.exit(9);
  const device = await adapter.requestDevice();
  const source = device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
  const asked = (label) => {
    const buffer = device.createBuffer({ label, size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = device.createCommandEncoder();
    encoder.copyBufferToBuffer(source, 0, buffer, 0, 256);
    device.queue.submit([encoder.finish()]);
    return { buffer, mapped: buffer.mapAsync(GPUMapMode.READ) };
  };
  for (let i = 0; i < ON_PURPOSE; i++) {
    const { buffer, mapped } = asked('waited for');
    await mapped;
    buffer.unmap();
    buffer.destroy();
  }
  for (let i = 0; i < ON_PURPOSE; i++) {
    const { buffer, mapped } = asked('let go of');
    mapped.catch(() => {});
    buffer.destroy();
  }
  // Left at once, with `gpu` and `device` still held: on a Dawn without the repair the answers to those eight are what kills.
  process.exit(0);
}

if (process.argv[2] === '--on-purpose') await onPurpose();

const look = (id) => ({ ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === id).settings });
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };
const hello = () => ({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
const open = () => ({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...look('classic'), simResolution: 256 }, desk });
const fromDesk = (more) => ({ at: performance.now(), source: 'desk', ...more });

/** What goes to the helper ahead of the burst that starts at frame `f`. */
function events(f) {
  if (f > 0 && f < GRID_FRAMES && f % EVERY === 0) return [fromDesk({ type: 'settings', patch: { simResolution: (f / EVERY) % 2 ? 384 : 256 } })];
  if (f === GRID_FRAMES) return [fromDesk({ type: 'command', command: { op: 'applyPreset', presetId: 'galaxy' } })];
  if (f === GRID_FRAMES + EVERY) return [fromDesk({ type: 'command', command: { op: 'applyPreset', presetId: 'classic' } })];
  if (f === GRID_FRAMES + 2 * EVERY) return [{ grab: true }];
  if (f === GRID_FRAMES + 3 * EVERY) return [{ type: 'close' }, hello(), open()];
  return [];
}

/** The helper through the whole list, its Dawn behind the trace: how it ended, what it drew and what it said went wrong. */
function play(real, trace) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts', 'dawnplate-host.mjs'), join(cache, 'plate.mjs')], {
      env: { ...process.env, CG_DAWN_NODE: tracer, CG_REAL_DAWN: real, CG_MAPTRACE: trace, CG_MAPTRACE_MARK: MARK, CG_HELPER_QUERY: '?debug&seed=5&draws=every' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const line = (o) => `${JSON.stringify(o)}\n`;
    const said = [];
    let text = '';
    let err = '';
    let frame = 0;
    let owed = 0;
    let drawn = 0;
    let drew = 0;
    let readies = 0;
    let painted = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), LIMIT_MS);
    const next = () => {
      if (frame >= FRAMES) { child.stdin.end(line({ type: 'close' })); return; }
      let out = '';
      for (const m of events(frame)) out += line(m);
      for (let i = 0; i < BURST; i++) { out += line({ draw: frame++ % 2 }); owed++; }
      child.stdin.write(out);
    };
    child.stderr.on('data', (d) => { err += d; });
    child.stdout.on('data', (d) => {
      text += d;
      for (let k = text.indexOf('\n'); k >= 0; k = text.indexOf('\n')) {
        let m = null;
        try { m = JSON.parse(text.slice(0, k)); } catch { /* not the helper's own line */ }
        text = text.slice(k + 1);
        if (!m) continue;
        if (m.error) said.push(String(m.error).split('\n')[0].slice(0, 160));
        // The engine's own faults (a GPU error, a lost device, a frame that threw, a message the host refused) carry no `error`.
        if (m.type === 'fault') said.push(`${m.kind}: ${String(m.message).split('\n')[0].slice(0, 160)}`);
        if (m.grab?.painted) painted++;
        if (m.type === 'ready') { if (readies++ === 0) next(); }
        // The host answers `drawn` for a frame it kept back too (no engine, a lost device), so the frames really drawn are counted apart.
        else if (m.drawn !== undefined) { drawn++; if (m.drew && !m.kept) drew++; if (--owed === 0) next(); }
      }
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      done({ code, signal, drawn, drew, readies, painted, said, err: err.trim().split('\n').filter((l) => !/artificially reduced/.test(l)).pop() ?? '' });
    });
    child.stdin.write(line(hello()) + line(open()));
  });
}

let failed = 0;
const say = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };

const real = process.env.CG_DAWN_NODE ? resolve(process.env.CG_DAWN_NODE) : stockDawn();
const out = mkdtempSync(join(tmpdir(), 'mapsheld-'));
mkdirSync(cache, { recursive: true });

const purpose = join(out, 'on-purpose.log');
const control = spawnSync(process.execPath, [process.argv[1], '--on-purpose'], { env: { ...process.env, CG_REAL_DAWN: real, CG_MAPTRACE: purpose }, stdio: ['ignore', 'ignore', 'pipe'] });
if (control.status === 9) {
  console.log('FAIL no WebGPU adapter here, so nothing was read. In the cloud: apt-get install mesa-vulkan-drivers libvulkan1');
  process.exit(1);
}
const seen = readTrace(purpose);
const caught = letGo(seen);
const end = seen.find((l) => l.what === 'end');
say(control.status === 0 && caught.length === ON_PURPOSE && caught.every((l) => l.what === 'destroy' && l.label === 'let go of') && end?.maps === 2 * ON_PURPOSE,
  `control: the trace counts a buffer destroyed with its map waiting, and only that: ${caught.length} of ${ON_PURPOSE} made on purpose, ${caught.filter((l) => l.label !== 'let go of').length} of ${ON_PURPOSE} ordinary readbacks (${end ? `${end.maps} maps` : `it ended ${control.signal ?? `exit ${control.status}`}: ${String(control.stderr).trim().split('\n').pop()}`})`);

await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(cache, 'plate.mjs'), logLevel: 'warning', absWorkingDir: root });
const trace = join(out, 'helper.log');
const run = await play(real, trace);
const lines = readTrace(trace);
const last = lines.find((l) => l.what === 'end');
const hits = letGo(lines);
const moves = Math.floor((GRID_FRAMES - 1) / EVERY);
say(run.code === 0 && !!last && run.drawn === FRAMES && run.drew === FRAMES && run.said.length === 0 && last.maps >= FRAMES && last.marks >= MOVES_FLOOR && run.readies === 2 && run.painted === 1,
  `the helper lived through ${moves} grid moves, two looks asked for, a grab and a close and reopen: ${run.drew} of ${FRAMES} frames drawn ${BURST} at a time, ${last?.maps ?? 0} maps asked, ${last?.marks ?? 0} solvers let go (at least ${MOVES_FLOOR}), ${run.painted} painted grab, ${run.readies} opens (2), ${last?.devices ?? 0} devices destroyed with a map out${run.code === 0 && last ? '' : `, ended ${run.signal ?? `exit ${run.code}`} ${run.err}`}${run.said.length ? `, said: ${run.said.slice(0, 3).join(' | ')}` : ''}`);
const by = new Map();
for (const h of hits) {
  const key = `${h.what} of ${h.label}, ${h.at.slice(0, 4).map((s) => s.replace(/^at /, '')).join(' < ')}`;
  by.set(key, (by.get(key) ?? 0) + 1);
}
say(!!last && hits.length === 0,
  `no buffer is let go of while its map waits: ${hits.length} in ${last?.maps ?? 0} maps${hits.length ? `. ${[...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${n} × ${k}`).join('; ')}` : ''}${last ? '' : ' (the helper died, so the trace is cut short)'}`);
if (failed) console.log(`the traces are in ${out}`);
process.exit(failed ? 1 : 0);
