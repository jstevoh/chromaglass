/*
 * The Mac app's plate helper takes the engine's messages (PLAN 13-native-6b-1).
 *
 *   npm run enginehelper                  the lane's logic, then the helper on Dawn with no screen (cloud: Mesa's Vulkan)
 *   npm run enginehelper -- --lane-only   the lane's logic alone (no GPU, a second)
 *
 * What it asks. 6a's helper drew one look and nothing reached it once it was
 * open; 6b-1 has it open with the page's settings and desk (`hello`, `open`)
 * and take `settings` and `desk` patches while it plays, which is a desk
 * driving the look on the Metal plate. Two halves.
 *
 * The lane's logic, with no GPU (scripts/dawnplate-engine.ts, bundled here as
 * the helper bundles it): a `hello` of another version is refused with a
 * `fault`; a stamped input's lag is read on the lane's clock through the
 * port's origin, and the control, an origin ten seconds off, reads ten
 * seconds off (a lane that ignored the origin would read the same both
 * ways); a liquid setting (Turbulence) changes the step the next frame takes
 * and a plate setting (Lamp Warmth) leaves it alone; a message the lane does
 * not serve yet is counted, not acted on; a `clock` ping is answered.
 *
 * The helper itself, on Dawn in Node (the npm `webgpu` dawn.node that
 * `npm run dawnplate` installs; on software Vulkan in the cloud): four runs
 * of the same plate, the same seed, the same frames, differing only in the
 * messages sent between frame 4 and frame 5. A bare run sends none. The
 * control sends a `settings` patch that sets Lamp Warmth to the value it
 * already has, a `desk` patch, and a `clock` ping: its last frame must match
 * the bare run's, which says the lane and the stamps leave the plate alone
 * and that the plate is the same frame to frame between runs, without which
 * the next two lines would measure noise. Then Lamp Warmth pulled to a
 * halogen (3.75, the plate's shader) and Turbulence turned to full (the
 * liquid's step): each last frame must differ from the bare run's by more
 * than the control's difference and a bar, and still be a look; the lamp's
 * must be redder over blue, which is what a halogen does. The 16×16
 * thumbnails the helper sends back are compared in 0-255 levels.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { EngineLane, stepOver, gridOf, ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';

const root = process.cwd();
const args = process.argv.slice(2);
let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const classic = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings };
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };

// ─── The lane's logic ──────────────────────────────────────────

{
  const origin = 1_700_000_000_000;
  const lane = new EngineLane(origin);
  const refused = lane.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION + 1, origin }, 0);
  line(refused.length === 1 && refused[0].type === 'fault' && /version/.test(refused[0].message) && lane.origins.page === undefined,
    `a hello of another version is refused with a fault and sets no clock (${refused[0]?.type ?? 'nothing'})`);
  const took = lane.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin }, 0);
  line(took.length === 0 && lane.origins.page === origin, 'a hello of this version is taken: the page\'s clock starts where it says');

  const early = lane.take({ type: 'settings', at: 990, source: 'desk', patch: { lampWarmth: 1 } }, 995);
  line(early[0]?.type === 'fault' && lane.lags.length === 0, `a settings patch before open is a fault, not a silent drop (${early[0]?.type ?? 'nothing'}), and no lag is kept for it`);
  const plate = { settings: classic, over: stepOver(classic) };
  lane.open({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: classic, desk }, plate);
  // The page's input happened at its 1000 ms; the lane takes it at its own 1007: 7 ms on the way.
  lane.take({ type: 'settings', at: 1000, source: 'desk', patch: { lampWarmth: 3.75 } }, 1007);
  const lampOver = plate.over;
  const plateOnly = JSON.stringify(lampOver) === JSON.stringify(stepOver(classic));
  line(plate.settings.lampWarmth === 3.75 && plateOnly, `a plate setting (Lamp Warmth 0 → 3.75) reaches the plate's settings and leaves the step alone`);
  lane.take({ type: 'settings', at: 1010, source: 'ride', patch: { turbulenceScale: 1 } }, 1012);
  line(plate.over.turbScale > lampOver.turbScale && plate.settings.lampWarmth === 3.75,
    `a liquid setting (Turbulence ${classic.turbulenceScale} → 1) changes the step: stir ${lampOver.turbScale.toFixed(3)} → ${plate.over.turbScale.toFixed(3)}, the earlier patch kept`);
  lane.take({ type: 'desk', at: 1020, patch: { activeLayer: 1, isActive: false } }, 1021);
  line(lane.desk.activeLayer === 1 && lane.desk.isActive === false && lane.desk.selectedLiquid === 'oil', 'a desk patch is merged into the desk the plate opened with');
  line(lane.lags.join() === '7,2,1', `each stamp's lag on the lane's clock: ${lane.lags.join(', ')} ms (bar: 7, 2, 1)`);

  // The control: the same input through an origin ten seconds later must read ten seconds sooner.
  const off = new EngineLane(origin);
  off.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: origin + 10_000 }, 0);
  off.open({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: classic, desk }, { settings: classic, over: {} });
  off.take({ type: 'settings', at: 1000, source: 'desk', patch: {} }, 1007);
  line(off.lags[0] === 7 - 10_000, `control, an origin 10 s later: the same input reads ${off.lags[0]} ms, not 7`);

  const unserved = lane.take({ type: 'hands', samples: [{ id: 1, phase: 'down', x: 0.5, y: 0.5, at: 1030 }] }, 1031);
  line(unserved.length === 0 && lane.unserved.hands === 1 && plate.settings.lampWarmth === 3.75, 'a message the lane does not serve yet (hands) is counted, not acted on');
  const reply = lane.take({ type: 'clock', port: 'page', sent: 1040 }, 1041.5);
  line(reply[0]?.type === 'clockReply' && reply[0].sent === 1040 && reply[0].engine === 1041.5, 'a clock ping is answered with the time echoed and the lane\'s own');
  line(gridOf({ simResolution: 256 }) === 256 && gridOf({ simResolution: 'auto' }) === 512, 'the grid is Simulation Resolution\'s when it names one, 512² on auto');
}

// ─── The helper on Dawn ────────────────────────────────────────

if (!args.includes('--lane-only')) {
  const cache = join(root, 'node_modules', '.cache', 'dawnplate');
  mkdirSync(cache, { recursive: true });
  await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(cache, 'plate.mjs'), logLevel: 'warning', absWorkingDir: root });
  // The npm dawn.node `npm run dawnplate` pins and installs (its DAWN_NPM).
  const dir = join(cache, 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
  if (!existsSync(index)) {
    const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('npm could not install webgpu');
  }
  const N = 256, size = 256, before = 4, after = 6;

  /** One helper, its engine lane opened on Classic, `before` frames, the messages, `after` frames, the last read back. */
  function session(between) {
    return new Promise((done) => {
      const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index }, stdio: ['pipe', 'pipe', 'pipe'] });
      const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
      const got = [];
      let buf = '', frame = 0;
      const t0 = performance.now();
      const at = () => performance.now();
      child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
      child.stdout.on('data', (d) => {
        buf += d;
        let k;
        while ((k = buf.indexOf('\n')) >= 0) {
          const m = JSON.parse(buf.slice(0, k)); buf = buf.slice(k + 1);
          got.push(m);
          if (m.type === 'ready' || m.drawn !== undefined) {
            if (frame === before) for (const msg of between(at)) send(msg);
            if (frame < before + after) send({ draw: frame++ % 2 });
            else send({ read: (frame - 1) % 2 });
          } else if (m.read !== undefined || m.error || m.type === 'fault') {
            send({ type: 'close' });
          }
        }
      });
      child.on('exit', (code) => done({ code, got, read: got.find((m) => m.read !== undefined), ready: got.find((m) => m.type === 'ready'), faults: got.filter((m) => m.type === 'fault' || m.error || m.gpuError) }));
      send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
      send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...classic, simResolution: N }, desk });
    });
  }
  // Mean and largest difference of two thumbnails in 0-255 levels; NaN (which fails every bar) when either read is missing.
  const diff = (a, b) => (a && b ? a.thumb.reduce((s, v, i) => s + Math.abs(v - b.thumb[i]), 0) / a.thumb.length : NaN);
  const most = (a, b) => (a && b ? Math.max(...a.thumb.map((v, i) => Math.abs(v - b.thumb[i]))) : NaN);
  // How much redder than blue a frame is, in levels: a warmer lamp raises it.
  const warmth = (a) => (a ? a.thumb.reduce((s, v, i) => s + (i % 3 === 0 ? v : i % 3 === 2 ? -v : 0), 0) / (a.thumb.length / 3) : NaN);
  const isLook = (a) => a?.lit > 0.5 && a?.colours >= 8;

  const runs = {};
  const t = performance.now();
  runs.bare = await session(() => []);
  runs.control = await session((at) => [
    { type: 'settings', at: at(), source: 'desk', patch: { lampWarmth: classic.lampWarmth } },
    { type: 'desk', at: at(), patch: { activeLayer: 1 } },
    { type: 'clock', port: 'page', sent: at() },
  ]);
  runs.lamp = await session((at) => [{ type: 'settings', at: at(), source: 'desk', patch: { lampWarmth: 3.75 } }]);
  runs.stir = await session((at) => [{ type: 'settings', at: at(), source: 'ride', patch: { turbulenceScale: 1 } }]);
  const r = runs.bare.ready;
  console.log(`Dawn in Node: ${r?.adapter ?? '?'}; ${N}² grid, ${size}² frame, ${before} frames, the messages, ${after} more; four runs in ${((performance.now() - t) / 1000).toFixed(0)} s`);

  const clean = Object.entries(runs).every(([, v]) => v.code === 0 && v.read && v.faults.length === 0);
  line(clean, `four helpers opened by \`hello\` + \`open\`, drew and read back with no fault or GPU error${clean ? '' : `: ${JSON.stringify(Object.values(runs).flatMap((v) => v.faults).slice(0, 2)) || 'no read'}`}`);
  line(r?.type === 'ready' && r.grid === N && runs.bare.read?.lit > 0.5 && runs.bare.read?.colours >= 8,
    `\`ready\` in the shape at the page's grid (${r?.grid ?? '?'}²), and the frame is a look: ${(100 * (runs.bare.read?.lit ?? 0)).toFixed(0)}% lit, ${runs.bare.read?.colours ?? 0} colours`);
  const dc = diff(runs.control.read, runs.bare.read), mc = most(runs.control.read, runs.bare.read);
  const dl = diff(runs.lamp.read, runs.bare.read), ds = diff(runs.stir.read, runs.bare.read);
  const ctl = runs.control.read?.lane;
  const reply = runs.control.got.find((m) => m.type === 'clockReply');
  const same = runs.control.read?.hash === runs.bare.read?.hash;
  line(mc <= 0.5 && ctl?.desk?.activeLayer === 1 && ctl?.lags?.length === 2 && !!reply,
    `control (Lamp Warmth set to its own value, a desk patch, a clock ping): the frame matches the bare run's, no block more than ${mc.toFixed(2)} levels apart (bar ≤ 0.5; every pixel the same: ${same ? 'yes' : 'no'}), desk taken, clock answered`);
  const wb = warmth(runs.bare.read), wl = warmth(runs.lamp.read);
  line(isLook(runs.lamp.read) && dl > Math.max(4, 4 * dc) && wl - wb > 4,
    `Lamp Warmth 0 → 3.75 between frames reaches the plate's shader: ${dl.toFixed(2)} levels from the bare run (bar > 4 and 4× the control), red over blue ${wb.toFixed(1)} → ${wl.toFixed(1)} (bar: up by 4), still a look (${runs.lamp.read?.colours ?? 0} colours)`);
  /* The plate's shader reads no Turbulence (src/gpu has no turbulenceScale): a frame it moves, it moved through the step. */
  line(isLook(runs.stir.read) && ds > Math.max(1, 4 * dc) && runs.stir.read?.lane?.over?.turbScale > runs.bare.read?.lane?.over?.turbScale,
    `Turbulence → 1 between frames reaches the liquid's step (stir ${runs.bare.read?.lane?.over?.turbScale?.toFixed(3)} → ${runs.stir.read?.lane?.over?.turbScale?.toFixed(3)}): ${ds.toFixed(2)} levels from the bare run after ${after} frames (bar > 1 and 4× the control), still a look`);
  /*
   * Both clocks count from their own process's start, which here differ by the
   * second or so the helper takes to start: a helper that ignored hello's
   * origin would read that gap, not a pipe's milliseconds. The origin's own
   * control is the lane half's, ten seconds off.
   */
  const lags = [...(ctl?.lags ?? []), ...(runs.lamp.read?.lane?.lags ?? []), ...(runs.stir.read?.lane?.lags ?? [])];
  line(lags.length === 4 && lags.every((x) => x >= 0 && x < 250),
    `each stamped patch's lag, page to helper over its pipe, read through hello's origin: ${lags.map((x) => x.toFixed(1)).join(', ')} ms (bar: 0 to 250 ms)`);
}

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
