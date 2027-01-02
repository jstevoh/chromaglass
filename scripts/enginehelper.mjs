/*
 * The Mac app's plate helper takes the engine's messages (PLAN 13-native-6b-1).
 *
 *   npm run enginehelper                  the lane's logic, then the helper on Dawn with no screen (cloud: Mesa's Vulkan)
 *   npm run enginehelper -- --lane-only   the lane's logic alone (no GPU, a second)
 *   npm run enginehelper -- --grab-only   the lane's logic, then only the three grab/HDR/P3 helpers (6b-10, 6b-9, 6b-19; about a minute and a half)
 *   npm run enginehelper -- --size-only   the lane's logic, then only the page-sized helper, its resize (6b-14), its stage (1h-2) and its lowered rung (1h-2d; about three minutes)
 *   npm run enginehelper -- --lose-only   the lane's logic, then only the lost-device helper and its control (6b-11, 6b-17b; about a minute)
 *   npm run enginehelper -- --reveal-only the lane's logic, then only the Reveal logo helpers and their controls (37x-12e)
 *   npm run enginehelper -- --report-only the lane's logic, then only the whole debug report's size on the pipe (13-native-11; about a minute)
 *   npm run enginehelper -- --intro-only  the lane's logic, then only the two-engine helper's first-frame word (1h-13; about a minute)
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
 *
 * 6b-5: the helper steps the look as the app does (FluidSimulation's own
 * step, which derives every step from the whole look), reads the desk and
 * lays a look sent from it. The lane half adds that `command`'s applyPreset
 * is queued and handed over once, refused before open, and that another act
 * is counted. The Dawn half adds three runs: Speed raised five times (a
 * setting the lab's eleven never read, so a frame it moves was stepped by the
 * app's derivation), the show held from the desk (the clock stops where the
 * patch came, the frame still drawn) and a look laid from the desk (galaxy:
 * its dish replaces Classic's between frames). Turbulence is read over forty
 * frames against a bare run of forty, the solver time six of the lab's
 * frames were (see stirAfter).
 *
 * 6b-6: the helper no longer plays a look of its own. It mounts the app's
 * engine (runEngine, the worker's entry) on a canvas facade over the
 * surface it draws into (scripts/dawnplate-app.ts), so the frame loop runs
 * as the page's does: the cords, the hands, the bubbles, the music, the
 * dish's turning, the rings, evolve, the back layer, the phrase, the pace.
 * What the lines read moves from the lane's own step to the engine's debug
 * report (`lane.app`), which the helper's page address asks for: `debug`,
 * `lockstep=1` (one step a frame, so two runs take the same steps) and
 * `seed=5` (the show's dice, without which the dish's first angle is drawn
 * fresh each run and two bare runs stood 38 levels apart). The held show is
 * read on the solver's own clock, which now counts the step's dt rather
 * than sixtieths; the look laid from the desk by the dyes the app's lay
 * chose. One run is added that only the loop can pass: the dish set turning
 * from the desk (Rotation Speed), a motor the frame loop turns and 6b-5's
 * step never read.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drawsLine, helperQuery } from './helperdraws.mjs';
import { EngineLane, stepOver, gridOf, ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { sizeRun, pixelsOf, sameShape, OPEN as SIZE_OPEN, TURN as SIZE_TURN } from './enginehelper-size.mjs';
import { pictureRuns, pictureLines } from './enginehelper-pictures.mjs';
import { openFailRun, openFailBars, openThrowRun, openThrowBars, QUIET_SECS } from './enginehelper-open.mjs';
import { stageRun, BOX as STAGE_BOX, TURNED as STAGE_TURNED, STAGE } from './enginehelper-stage.mjs';
import { rungRun, RUNG } from './enginehelper-rung.mjs';
import { reportWire, reportRun, reportOk, REPORT_BAR } from './enginehelper-report.mjs';
import { cellsApart, SHOT_CELLS } from './dawnplate-shot.ts';
import { settingsAfter } from '../src/engine/inbox';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';
import { P3_FROM_SRGB } from '../src/lib/screenRange';
import { bytesToB64 } from '../src/engine/messages';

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

  // 50d-5b-2: a setting the look no longer has. The lane's own clock and plate, a line as it comes off the pipe (JSON).
  {
    const warm = { ...classic, heat: 0.8, clearFilm: 0.4 };
    const drop = new EngineLane(origin);
    drop.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin }, 0);
    const dropPlate = { settings: warm, over: stepOver(warm) };
    drop.open({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: warm, desk }, dropPlate);
    const off = (m) => drop.take(JSON.parse(JSON.stringify(m)), 1001);
    // The control first: the form before (the key `undefined` in the patch) is an empty patch once it is a line, and the lane keeps the value.
    off({ type: 'settings', at: 1000, source: 'desk', patch: { heat: undefined } });
    const keptBefore = dropPlate.settings.heat;
    off({ type: 'settings', at: 1000, source: 'desk', patch: { lampWarmth: 2 }, gone: ['heat'] });
    line(keptBefore === 0.8 && !('heat' in dropPlate.settings) && dropPlate.settings.clearFilm === 0.4 && dropPlate.settings.lampWarmth === 2
      && Object.keys(dropPlate.settings).length === Object.keys(warm).length - 1,
      `a setting taken away by name (gone: heat) leaves the lane's plate without it, the rest kept and the patch laid (control: said as undefined, the line kept heat ${keptBefore})`);
  }
  // 50d-5b-1a: a ride (a fader, a cord, the sound) lies over the desk's settings, and let go gives the desk's back.
  {
    const base = { ...classic, dimmer: 0.4, turbulenceScale: 0.2 };
    const under = new EngineLane(origin);
    under.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin }, 0);
    const p = { settings: base, over: stepOver(base) };
    under.open({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: base, desk }, p);
    const say = (m) => under.take(JSON.parse(JSON.stringify({ type: 'settings', at: 1000, ...m })), 1001);
    const step0 = JSON.stringify(p.over);
    say({ source: 'ride', patch: { dimmer: 0.9, turbulenceScale: 1 } });
    const up = p.settings.dimmer === 0.9 && p.settings.turbulenceScale === 1 && JSON.stringify(p.over) !== step0;
    // The desk moves something else, and then the ridden setting itself, while the fader is held.
    say({ source: 'desk', patch: { lampWarmth: 2, dimmer: 0.5 } });
    const held = p.settings.dimmer === 0.9 && p.settings.lampWarmth === 2;
    // One of the two let go: the overlay comes whole each time, so what it leaves out is let go.
    say({ source: 'ride', patch: { dimmer: 0.9 } });
    const one = p.settings.dimmer === 0.9 && p.settings.turbulenceScale === 0.2 && JSON.stringify(p.over) === JSON.stringify(stepOver(p.settings));
    say({ source: 'ride', patch: {} });
    const back = p.settings.dimmer === 0.5 && p.settings.turbulenceScale === 0.2 && p.settings.lampWarmth === 2 && JSON.stringify(p.over) === step0;
    // The control, the lane as it was: each ride merged into the settings, so the empty one changes nothing.
    let merged = base;
    for (const patch of [{ dimmer: 0.9, turbulenceScale: 1 }, { dimmer: 0.9 }, {}]) merged = settingsAfter(merged, patch);
    line(up && held && one && back && merged.dimmer === 0.9 && merged.turbulenceScale === 1,
      `a ride lies over the desk's settings (dimmer 0.4 → 0.9: ${up}), stays over a desk patch (${held}), lets go of what it leaves out (${one}) and, empty, gives the desk's back, the step too (dimmer ${p.settings.dimmer}, Turbulence ${p.settings.turbulenceScale}; control, merged as before: ${merged.dimmer} and ${merged.turbulenceScale} for good)`);
    say({ source: 'ride', patch: { dimmer: 0.9 } });
    under.open({ type: 'open', width: 256, height: 256, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: base, desk }, p);
    say({ source: 'desk', patch: { lampWarmth: 1 } });
    line(p.settings.dimmer === 0.4, `a plate opened again starts with no ride of the last one's (dimmer ${p.settings.dimmer})`);
  }
  const unserved = lane.take({ type: 'hands', samples: [{ id: 1, phase: 'down', x: 0.5, y: 0.5, at: 1030 }] }, 1031);
  line(unserved.length === 0 && lane.unserved.hands === 1 && plate.settings.lampWarmth === 3.75, 'a message the lane does not serve yet (hands) is counted, not acted on');
  const reply = lane.take({ type: 'clock', port: 'page', sent: 1040 }, 1041.5);
  line(reply[0]?.type === 'clockReply' && reply[0].sent === 1040 && reply[0].engine === 1041.5, 'a clock ping is answered with the time echoed and the lane\'s own');
  // A look laid from the desk (6b-5): queued for the host to lay between frames, handed over once.
  const look = (presetId, op = 'applyPreset') => ({ type: 'command', at: 1050, source: 'desk', command: op === 'applyPreset' ? { op, presetId } : { op } });
  const fresh = new EngineLane(origin);
  fresh.take({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin }, 0);
  const lateLook = fresh.take(look('galaxy'), 1051);
  line(lateLook[0]?.type === 'fault' && /look/.test(lateLook[0].message) && fresh.looksTaken === 0, `a look laid before open is a fault (${lateLook[0]?.type ?? 'nothing'}), not queued for a dish that is not there`);
  const lags = lane.lags.length;
  lane.take(look('galaxy'), 1052);
  lane.take(look('handoff', 'handoff'), 1053);
  const laid = lane.takeLooks(), again = lane.takeLooks();
  line(laid.length === 1 && laid[0].presetId === 'galaxy' && again.length === 0 && lane.looksTaken === 1 && lane.lags.length === lags + 1,
    `applyPreset is queued for the host and handed over once (${laid.map((l) => l.presetId).join() || 'none'}, then ${again.length}), its stamp's lag kept`);
  line(lane.unserved['command:handoff'] === 1 && laid.every((l) => l.presetId !== undefined), 'another act (handoff) is counted under its op, not laid');
  line(gridOf({ simResolution: 256 }) === 256 && gridOf({ simResolution: 'auto' }) === 512, 'the grid is Simulation Resolution\'s when it names one, 512² on auto');
}

reportWire(line);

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
  /*
   * Turbulence's frames after the patch. The stir is a force: what it moves
   * in a frame is its strength times the step's dt. 6b-1 stepped the lab's
   * solver at the lab's dt (0.004 a step), and six frames were 0.024 of
   * solver time; the app's own step on Classic (Speed 0.01215, squared under
   * 0.05 by deriveStep) takes 0.00059 a step, so six frames are a seventh of
   * that and moved the bare run's frame by 0.72 levels. Forty frames are the
   * 0.024 the bar was set on, at the app's own pace (6b-5).
   */
  const stirAfter = 40;
  /*
   * The page address the helper's engine reads its flags from (see the
   * header): the debug report, a step a frame, the show's dice fixed, and the
   * solver's step rate pinned at sixty (`steps=60`, PLAN 13-native-6b-16/18).
   *
   * Without the pin, the step's seconds came from the governor's rate
   * (src/engine/frame/loop.ts: `rendering?.stepRate ?? PINNED_STEP_RATE ??
   * governorRef.current?.stepRate ?? 60`), and the governor drops that rate
   * when frames are slow, which on Mesa's software Vulkan they always are. Two
   * runs of the same page then stepped at different paces by luck of their
   * timing: the Speed ×5 line read the bare run at 0.00118 once (the governor
   * had halved to thirty steps a second) and at 0.00059 the next, against a
   * speed run that had also moved, so the ratio read 10.29× and 41.15× against
   * the 20.58× deriveStep gives; and the control, which must match the bare
   * run's frame, read 2.01 levels apart once because its steps were longer
   * than the bare run's. The Mac's own pace is sixty at its screen's rate, so
   * a pin at sixty is the pace the bars were set on, not a slower one, and it
   * makes two runs share one dt without loosening any bar.
   */
  const QUERY = helperQuery('&steps=60');
  // What the app's engine holds at the read (scripts/dawnplate-app.ts, AppReport).
  const app = (k) => runs[k].read?.lane?.app;

  /*
   * Frames a session may draw while it waits for the whole display, before
   * it gives up and reads what it has (which then fails the line that
   * waited). On software Vulkan the whole display took about 60 s behind the
   * show, some 400 frames of this plate; three times that.
   */
  const wholeCap = 1200;
  /**
   * One helper, its engine lane opened on Classic, `before` frames, the
   * messages, `after` frames, the last read back. With `whole`, the `after`
   * frames count from the first frame the plate drew with its whole display
   * once the messages are sent (see the lamp run below), not from the
   * messages; the read says at which frame that was (`wholeAt`).
   */
  function session(between, more = after, { whole = false } = {}) {
    return new Promise((done) => {
      const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: QUERY }, stdio: ['pipe', 'pipe', 'pipe'] });
      const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
      const got = [];
      let buf = '', frame = 0, wholeAt = null, lastDisplay = null;
      const stray = [];
      const t0 = performance.now();
      const at = () => performance.now();
      child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
      child.stdout.on('data', (d) => {
        buf += d;
        let k;
        while ((k = buf.indexOf('\n')) >= 0) {
          const text = buf.slice(0, k); buf = buf.slice(k + 1);
          /*
           * The helper writes only JSON lines, but Dawn's software Vulkan
           * (Mesa's llvmpipe) prints a shader it cannot take straight to the
           * process's standard output, under the helper's JavaScript, where
           * no console redirect reaches it ("error:", "SPIRV line 108: …").
           * Those lines are the GPU's own words, not the protocol: passed on
           * to standard error and counted, so a reader sees them and a line
           * of this check is not lost to a parse error.
           */
          let m;
          try { m = JSON.parse(text); } catch { stray.push(text); process.stderr.write(`helper stdout: ${text}\n`); continue; }
          got.push(m);
          if (m.type === 'ready' || m.drawn !== undefined) {
            if (frame === before) for (const msg of between(at)) send(msg);
            if (typeof m.display === 'string') lastDisplay = m.display;
            if (whole && wholeAt === null && frame > before && typeof m.display === 'string' && !/ lean /.test(m.display)) wholeAt = frame;
            const end = !whole ? before + more : wholeAt === null ? wholeCap : wholeAt + more;
            if (frame < end) send({ draw: frame++ % 2 });
            else send({ read: (frame - 1) % 2 });
          } else if (m.read !== undefined || m.error || m.type === 'fault') {
            /*
             * The engine closed, and then the helper: since 6b-13 a `close`
             * ends the engine and keeps the process for the page's next open
             * (the two runs below), so the end of its input ends it.
             */
            send({ type: 'close' });
            child.stdin.end();
          }
        }
      });
      child.on('exit', (code) => done({ code, got, stray, wholeAt, lastDisplay, frames: frame, secs: (performance.now() - t0) / 1000, read: got.find((m) => m.read !== undefined), ready: got.find((m) => m.type === 'ready'), faults: got.filter((m) => m.type === 'fault' || m.error || m.gpuError) }));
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

  /**
   * One helper that outlives an engine (13-native-6b-13, 6b-11): `before` +
   * `after` frames on its first engine and a read, then the event, then frames
   * until `again` of them were drawn after it, and a second read.
   *  - `reopen`: a `close`, two frames asked with no engine (answered `kept`:
   *    the surface not touched, the wall keeps its frame), then the page's
   *    `hello` and `open` again, as a page that rebuilt its plate sends them.
   *  - `lose`: `{"lose":true}`, the engine's device destroyed from outside as
   *    a GPU reset takes one; the engine's loss handler mounts it on a fresh
   *    device, and the helper must import the surfaces again on that one.
   * A frame not drawn after the event (no device yet, or the new device's
   * pipelines still building: some 18 s on software Vulkan) asks the next one
   * 50 ms later, so the wait is in time, not in thousands of empty frames;
   * `capSecs` ends the wait, and the bars then fail on what it has: ninety
   * seconds, five times the build, so a stall still prints its line inside
   * the check's eight minutes rather than being killed by them (six until
   * 6b-17b's control added a second `lose` life: two stalls are 300 s).
   *
   * After a loss a frame counts as drawn only when it was drawn on a device
   * after the first (`dev`, the engine's count of devices when the frame
   * ran): the `lose` and the next `draw` come back to back, and a frame begun
   * before the loss handler ran would otherwise count, drawn on the dead one.
   *
   * `env` is added to the helper's environment: the lost-device control sets
   * CG_HELPER_CANVAS=null in it (13-native-6b-17b, see loseLines).
   */
  function life(kind, again = 8, capSecs = 90, env = {}) {
    return new Promise((done) => {
      const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: QUERY, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
      const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
      const opening = () => {
        send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
        send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...classic, simResolution: N }, desk });
      };
      const got = [], reads = [], idle = [];
      const since = { drew: 0, kept: 0, undrawn: 0, stale: 0 };
      let buf = '', frame = 0, phase = 'first', eventAt = 0, ended = false;
      const t0 = performance.now();
      const end = () => { if (!ended) { ended = true; child.stdin.end(); } };
      const guard = setTimeout(() => child.kill(), (capSecs + 60) * 1000);
      // The engine's frame loop logs "a frame threw" when a frame throws and carries on (13-native-6b-17). It logs the first
      // throw of a run and then once every five seconds, so this counts logged episodes, not frames: nonzero means a frame
      // threw, and zero means none did. On today's helper the canvas stand-in never answers null after its first configure
      // (it hands back its own grab texture, #1769), so the old stage's createView-of-null is not reached by the plain `lose`
      // life; the control life (CG_HELPER_CANVAS=null, 6b-17b) restores the null answer so that it is, and this count then
      // reads 1 on the old stage and 0 on this one. In the plain life it is the guard that nothing else throws in a loss.
      // Counted on whole lines: a chunk boundary can fall inside the phrase, and a match split across two chunks would be
      // missed, erring toward a pass (the check-skeptic pass on 6b-17b).
      let threw = 0, errBuf = '';
      child.stderr.on('data', (d) => {
        const s = String(d);
        errBuf += s;
        const cut = errBuf.lastIndexOf('\n');
        if (cut >= 0) { threw += (errBuf.slice(0, cut).match(/a frame threw/g) ?? []).length; errBuf = errBuf.slice(cut + 1); }
        if (!/artificially reduced/.test(s)) process.stderr.write(s);
      });
      child.stdout.on('data', (d) => {
        buf += d;
        let k;
        while ((k = buf.indexOf('\n')) >= 0) {
          const text = buf.slice(0, k); buf = buf.slice(k + 1);
          let m;
          try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
          got.push(m);
          if (ended) continue;
          if (phase === 'idle' && m.drawn !== undefined) {
            idle.push(m);
            if (idle.length === 2) { phase = 'after'; eventAt = performance.now(); opening(); }
          } else if (m.type === 'ready' || m.drawn !== undefined) {
            if (phase === 'after' && m.drawn !== undefined) since[m.kept ? 'kept' : !m.drew ? 'undrawn' : kind === 'lose' && !(m.dev > 1) ? 'stale' : 'drew']++;
            const waited = (performance.now() - eventAt) / 1000;
            if (phase === 'first' ? frame >= before + after : since.drew >= again || waited > capSecs) send({ read: (frame - 1) % 2 });
            else setTimeout(() => send({ draw: frame++ % 2 }), phase === 'after' && !m.drew ? 50 : 0);
          } else if (m.read !== undefined) {
            reads.push(m);
            if (reads.length > 1) end();
            else if (kind === 'reopen') { phase = 'idle'; send({ type: 'close' }); send({ draw: frame++ % 2 }); send({ draw: frame++ % 2 }); }
            else { phase = 'after'; eventAt = performance.now(); send({ lose: true }); send({ draw: frame++ % 2 }); }
          } else if (m.error || (m.type === 'fault' && m.kind === 'crash')) end();
        }
      });
      // On `close`, not `exit`: the child's pipes may still hold its last stderr when it exits, and `threw` reads them.
      child.on('close', (code) => {
        clearTimeout(guard);
        threw += (errBuf.match(/a frame threw/g) ?? []).length;
        done({ code, got, reads, idle, threw, after: since, frames: frame, secsAfter: eventAt ? (performance.now() - eventAt) / 1000 : 0, secs: (performance.now() - t0) / 1000, faults: got.filter((m) => m.type === 'fault' || m.error || m.gpuError) });
      });
      opening();
    });
  }
  
  /*
   * 13-native-6b-11: a device lost mid-run. The engine's loss handler mounts
   * on a fresh device (src/engine/start.ts); the surfaces belonged to the old
   * one, so the helper imports them again on the new one. Bars: the engine
   * configured a second device; the surfaces were imported again on it; it
   * drew `again` frames after the loss and the last read (a texture made on
   * the new device) is a look; the only faults are the loss itself.
   *
   * 13-native-6b-17b: the same loss with the canvas stand-in answering null
   * outside a helper frame (CG_HELPER_CANVAS=null in dawnplate-app.ts), as it
   * did before #1769. That null reaches the new engine's first frame, drawn at
   * once when its stage resolves, outside any helper frame; the stage before
   * 6b-17 called createView on it and the frame threw. Measured 2026-12-20 on
   * the cloud's software Vulkan with the stage's guard taken out: 1 episode
   * logged; with it: 0, and the stage counted 1 frame skipped. So the control
   * bars that the switch answered null at least once (`nulls`, or the control
   * measured nothing), that the stage skipped at least one frame for it
   * (`skipped`, the guard is what took it), and 0 episodes, on top of the
   * recovery the plain line asks for. The plain line bars `nulls` 0 in turn,
   * so a CG_HELPER_CANVAS left set in the shell (every helper inherits the
   * environment) cannot turn it into a second control unseen.
   */
  function loseLines(lose, control) {
    const l2 = lose.reads[1], ll = l2?.lane?.lives;
    const lostFaults = lose.faults.filter((m) => m.type === 'fault' && m.kind === 'deviceLost'), otherFaults = lose.faults.filter((m) => !lostFaults.includes(m));
    line(l2?.lane?.app?.devices >= 2 && ll?.reimports >= 1 && lose.after.drew >= 8 && isLook(lose.reads[0]) && isLook(l2) && lostFaults.length >= 1 && otherFaults.length === 0 && lose.threw === 0 && l2?.lane?.app?.nulls === 0,
      `a device lost mid-run comes back on a fresh one: ${lose.after.drew} frames drawn after the loss (bar ≥ 8, on the new device; ${lose.after.stale} drawn on the dead one, ${lose.after.kept} kept while no device, ${lose.after.undrawn} not drawn while the new one built) in ${lose.secsAfter.toFixed(1)} s; devices ${l2?.lane?.app?.devices ?? '?'}, surfaces imported again ${ll?.reimports ?? '?'} time(s); the frame after is a look (${l2?.colours ?? 0} colours, ${(100 * (l2?.lit ?? 0)).toFixed(0)}% lit); faults: ${lostFaults.length} device lost, ${otherFaults.length} other${otherFaults.length ? `: ${JSON.stringify(otherFaults.slice(0, 2))}` : ''}; ${lose.threw} frame-threw episodes logged (bar 0: nothing throws while the device is lost and the engine remounts; 13-native-6b-17); the canvas answered null ${l2?.lane?.app?.nulls ?? '?'} time(s) (bar 0: the control's switch is off here)`);
    const c2 = control.reads[1]?.lane?.app, cl = control.reads[1]?.lane?.lives;
    const cLost = control.faults.filter((m) => m.type === 'fault' && m.kind === 'deviceLost'), cOther = control.faults.filter((m) => !cLost.includes(m));
    line(c2?.devices >= 2 && cl?.reimports >= 1 && control.after.drew >= 8 && isLook(control.reads[0]) && isLook(control.reads[1]) && cLost.length >= 1 && cOther.length === 0 && c2?.nulls >= 1 && c2?.skipped >= 1 && control.threw === 0,
      `the same loss with the canvas answering null outside a frame, as before #1769 (the control, 6b-17b): the stand-in answered null ${c2?.nulls ?? '?'} time(s) (bar ≥ 1, else this measured nothing), the stage skipped ${c2?.skipped ?? '?'} frame(s) for it (bar ≥ 1), ${control.threw} frame-threw episodes logged (bar 0; the stage without its 6b-17 guard logged 1 here); ${control.after.drew} frames drawn after the loss (bar ≥ 8) on device ${c2?.devices ?? '?'}, surfaces imported again ${cl?.reimports ?? '?'} time(s), a look before and after (${control.reads[0]?.colours ?? 0} and ${control.reads[1]?.colours ?? 0} colours); faults: ${cLost.length} device lost, ${cOther.length} other${cOther.length ? `: ${JSON.stringify(cOther.slice(0, 2))}` : ''}`);
  }
  if (args.includes('--lose-only')) {
    loseLines(await life('lose'), await life('lose', 8, 90, { CG_HELPER_CANVAS: 'null' }));
    console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0);
  }

  /*
   * Reveal logo on the helper (PLAN 37x-12e). In the Mac app the button did
   * nothing, for three reasons one after the other: the press was a note in
   * the page's own memory that the helper's engine never read, the logo's
   * picture was a bitmap and no bitmap crosses the pipe, and the helper has
   * no 2D canvas to split the logo's inks on. The parts are each checked
   * where they are cheap (`npm run enginewire` for the line and the split
   * with no canvas, `npm run logoreveal` for the split against the canvas's
   * own); this asks the whole of it of the helper itself, with the two lines
   * the page now sends: the logo as its pixels, then the press as a command.
   *
   * The logo is a made one with a known answer: twice as wide as tall, its
   * top half the red of a stage gel and its bottom half white, every pixel
   * solid. The reveal pours it in the middle of the dish at 0.56 of the
   * dish's width (LOGO_REVEAL_WIDTH) in the frame after the press and then
   * holds it for beats before anything stirs, so the six frames a session
   * draws after its messages end on the poured logo. The session's frame is
   * the dish's middle, so the logo is most of the picture: read on software
   * Vulkan, of the helper's 16×16 thumbnail it fills rows 5 to 10 and
   * columns 2 to 13, with rows 4 and 11 and columns 1 and 14 its edge, and
   * rows 3 and 12 are the bare run's to the level. The first line asks that
   * the frame moved well inside that (rows 6 to 9, columns 4 to 11: 49.37
   * levels when it was written, against 0.00 for the controls, so the bar
   * is 20), and moved there far more than in the frame's top and bottom
   * rows (0 to 2 and 13 to 15: 0.41), which the pour does not reach. A
   * change that only reached the whole frame (a setting, a display) would
   * move both and fail the second half.
   *
   * That much any blot in the middle would pass, so the second line asks
   * for the logo's own two halves, the right way up. Classic's liquid is
   * red with a little green and blue in it. The red ink takes all of that
   * green and blue out (the upper three rows read 96/0/0 or so), the white
   * ink dims the plate evenly and leaves some (the lower three read about
   * 75/10/14). So the measure is the green and blue left under each half,
   * and its control is the same logo sent upside down, where the two must
   * change places: a split that lost the logo's shape, or one that poured
   * one ink for both, shows the same number under both halves.
   *
   * Two more controls, because either half of the path alone is what was
   * broken: the press with no logo sent must pour nothing (the engine has
   * no logo to pour), and the logo with no press must pour nothing. Its
   * watermark is turned down in all of these (`markMix` 0), so that what they
   * read is the pour; enginehelper-pictures.mjs reads the watermark. Both must match the bare run's frame as the six-frame control
   * does.
   */
  const LOGO_W = 128, LOGO_H = 64, REVEAL_BAR = 20, HALVES_BAR = 4;
  const logoOf = (redOnTop) => {
    const bytes = new Uint8Array(LOGO_W * LOGO_H * 4);
    for (let y = 0; y < LOGO_H; y++) for (let x = 0; x < LOGO_W; x++) bytes.set((y < LOGO_H / 2) === redOnTop ? [216, 30, 40, 255] : [255, 255, 255, 255], (y * LOGO_W + x) * 4);
    return bytesToB64(bytes);
  };
  const noMark = (at) => ({ type: 'settings', at: at(), source: 'desk', patch: { markMix: 0 } });
  const logoMark = (at, redOnTop = true) => ({ type: 'picture', at: at(), use: 'mark', picture: { kind: 'pixels', width: LOGO_W, height: LOGO_H, rgba: logoOf(redOnTop) } });
  const logoPress = (at) => ({ type: 'command', at: at(), source: 'desk', command: { op: 'logoReveal' } });
  const revealRuns = async () => ({
    logo: await session((at) => [noMark(at), logoMark(at), logoPress(at)]),
    logoFlipped: await session((at) => [noMark(at), logoMark(at, false), logoPress(at)]),
    logoPress: await session((at) => [logoPress(at)]),
    logoMark: await session((at) => [noMark(at), logoMark(at)]),
    ...await pictureRuns(session),
  });
  // Mean difference of two thumbnails over the blocks `inside` picks, in levels.
  const diffIn = (a, b, inside) => {
    if (!a || !b) return NaN;
    let s = 0, n = 0;
    for (let k = 0; k < a.thumb.length; k++) { const blk = Math.floor(k / 3); if (inside(Math.floor(blk / 16), blk % 16)) { s += Math.abs(a.thumb[k] - b.thumb[k]); n++; } }
    return s / n;
  };
  const inLogo = (row, col) => row >= 6 && row <= 9 && col >= 4 && col <= 11;
  const atRim = (row) => row <= 2 || row >= 13;
  // The green and blue left on the plate, in levels, over three of the thumbnail's rows well inside the logo.
  const greenBlue = (read, from) => {
    if (!read) return NaN;
    let s = 0, n = 0;
    for (let row = from; row < from + 3; row++) for (let col = 3; col <= 12; col++) { s += read.thumb[(row * 16 + col) * 3 + 1] + read.thumb[(row * 16 + col) * 3 + 2]; n += 2; }
    return s / n;
  };
  function revealLines(bare, r) {
    const mid = diffIn(r.logo.read, bare.read, inLogo), rim = diffIn(r.logo.read, bare.read, atRim);
    const mp = most(r.logoPress.read, bare.read), mm = most(r.logoMark.read, bare.read);
    line(isLook(r.logo.read) && mid > REVEAL_BAR && mid > 4 * rim && r.logo.faults.length === 0,
      `37x-12e: the logo sent as its pixels and then a Reveal logo press pour the logo on the helper's plate: where the logo lies the frame is ${mid.toFixed(2)} levels from the bare run's (bar > ${REVEAL_BAR}), at the rim ${rim.toFixed(2)} (bar: under a quarter of that)`);
    const up = [greenBlue(r.logo.read, 5), greenBlue(r.logo.read, 8)], down = [greenBlue(r.logoFlipped.read, 5), greenBlue(r.logoFlipped.read, 8)];
    line(up[1] - up[0] > HALVES_BAR && down[0] - down[1] > HALVES_BAR && r.logoFlipped.faults.length === 0,
      `the poured logo is the one sent, the right way up: the green and blue left under its red upper half is ${up[0].toFixed(2)} levels and under its white lower half ${up[1].toFixed(2)} (bar: the white leaves more than ${HALVES_BAR} more); control, the same logo sent upside down: ${down[0].toFixed(2)} above and ${down[1].toFixed(2)} below, the two changed places (bar: the same, the other way)`);
    // A bare run that drew nothing would make both controls read 0 too, so the bare frame must be a look.
    line(isLook(bare.read) && mp <= 0.5 && mm <= 0.5 && r.logoPress.faults.length === 0 && r.logoMark.faults.length === 0,
      `control: the press with no logo sent, and the logo with no press, pour nothing: no block more than ${mp.toFixed(2)} and ${mm.toFixed(2)} levels from the bare run's (bar ≤ 0.5 each)`);
    pictureLines({ line, isLook }, bare, r);
  }
  if (args.includes('--reveal-only')) {
    revealLines(await session(() => []), await revealRuns());
    console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0);
  }

  /*
   * 13-native-1h-13: the engine says its first frame. The page's opening
   * picture (`#cg-intro`, a black sheet over everything) leaves when the
   * plate has a frame to show, and the frame loop is what knows that
   * (`introPlateFrame` in present.ts). Here the frame loop runs in this
   * helper, with no document, so until 2026-12-25 its word went nowhere and
   * the sheet stood over the Mac app's plate for its whole sixty-second cap:
   * a screenshot of a lit plate taken in that minute is black, which is what
   * the release check of native 1.3.3397 saw while the owner saw the plate.
   * The engine now says it as an event (`plateFrame`, workerHost's
   * `introCarry`), and the page's half is `npm run metalpage`'s line 8b.
   *
   * Read on the helper's two engines (`life('reopen')`), because one process
   * holding two is where a once-per-process latch goes wrong: said on
   * `introOut`'s own latch the second engine is silent, which is a page that
   * reloaded and kept its sheet (read with the latch never reset: "the first
   * engine 1 time(s) at line 4 ...; the second 0 at -"). The bars: one saying per engine
   * and no more; each after its engine's `ready` and before the answer of
   * that engine's first drawn frame; and none between the close and the
   * second engine's `ready`, where two frames are asked of no engine (the
   * control: the word is an engine's about a frame it drew, not the helper's
   * about a frame asked).
   *
   * After `ready` is the bar that bit. The engine's first frames are the
   * helper's warm ones, on a texture nobody sees, before any surface is
   * imported, and the engine says its word there: the first run of this line
   * read the first engine's word at line 2 with its `ready` at 4, and the
   * second's ahead of its `ready` too, about eighteen seconds ahead of a
   * picture on software Vulkan. scripts/dawnplate-app.ts now holds the word
   * until a frame has drawn into a surface the app shows and says it inside
   * that frame, so no drawn frame is answered ahead of it either: a saying
   * that came late would leave the plate covered for those frames.
   */
  function introLine(r) {
    const at = (test, from = -1) => r.got.findIndex((m, i) => i > from && test(m));
    const isSaid = (m) => m.type === 'event' && m.event?.event === 'plateFrame';
    const said = r.got.flatMap((m, i) => (isSaid(m) ? [i] : []));
    const shut = r.got.indexOf(r.reads[0]);
    const ready1 = at((m) => m.type === 'ready'), ready2 = at((m) => m.type === 'ready', shut);
    const drew1 = at((m) => m.drew === true, ready1), drew2 = at((m) => m.drew === true, ready2);
    const one = said.filter((i) => i < shut), idle = said.filter((i) => i > shut && i < ready2), two = said.filter((i) => i > ready2);
    const inFrame = (s, ready, drew) => s.length === 1 && ready >= 0 && drew >= 0 && s[0] > ready && s[0] < drew;
    line(shut >= 0 && ready2 > shut && inFrame(one, ready1, drew1) && inFrame(two, ready2, drew2) && idle.length === 0 && r.idle.length === 2,
      `each engine says its first frame to the page once, inside that frame (13-native-1h-13): the first engine ${one.length} time(s) at line ${one[0] ?? '-'} (bar 1, between its \`ready\` at ${ready1} and its first drawn frame's answer at ${drew1}); the second ${two.length} at ${two[0] ?? '-'} (bar 1, between ${ready2} and ${drew2}); with no engine ${idle.length} over the ${r.idle.length} frames asked (the control, bar 0 of 2)`);
  }
  if (args.includes('--intro-only')) {
    introLine(await life('reopen'));
    console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0);
  }

  /*
   * 13-native-6b-29: an open the helper cannot finish says `opened: null`,
   * once, straight after its fault, and nothing else says it
   * (scripts/enginehelper-open.mjs says why a word and not a rule about
   * faults, and what the one helper is sent). Bars: the fault that costs
   * nothing (an unknown message) came first and the failed open's fault after
   * it, or the run measured nothing; exactly one answer in the whole life
   * carries `opened`, it is null with the import's error, and it is the very
   * next answer after that fault; the open after it answered `ready`, once
   * (the helper outlived the failed one, which is the case the app could not
   * see); the device lost after that said its own fault and two frames drew
   * on the new device, with no second word; the helper ended by itself, 0.
   * Before the word the same life ran whole and read 0 words.
   */
  async function openLine() {
    const to = performance.now();
    const o = openFailBars(await openFailRun({ root, cache, index, query: QUERY, wire: ENGINE_WIRE_VERSION, open: { settings: { ...classic, simResolution: N }, desk } }));
    line(o.ok, `an open the helper cannot finish says so, and only that does (${((performance.now() - to) / 1000).toFixed(0)} s): answers carrying \`opened\` ${o.words} (bar exactly 1), at answer ${o.wordAt} straight after the failed open's fault at ${o.failed} (bar the next answer), saying ${JSON.stringify(o.wordError)} (bar null with the import's error); a resize straight after it answered ${o.resizeSaid} (bar once, null, no engine to resize: the engine the failed open mounted is closed with it); the unknown message's fault before it at ${o.unknown} (bar said, and no word for it); \`ready\` ${o.readies} time(s) at ${o.ready} (bar once, after the word: the helper outlived the open); the device lost after it said its fault at ${o.lost} (bar after the ready) and ${o.drewAfter} frames drew on the new device (bar ≥ 2); the helper ended ${o.code} (bar 0)`);
    const tt = performance.now();
    const t = openThrowBars(await openThrowRun({ root, cache, index, query: QUERY, wire: ENGINE_WIRE_VERSION, open: { settings: { ...classic, simResolution: N }, desk } }));
    line(t.ok, `an open the engine itself refuses after it started leaves no engine running (${((performance.now() - tt) / 1000).toFixed(0)} s): refused for its canvas format ${t.refused} (bar true), then ${t.after.length} messages from it in ${QUIET_SECS} s (bar 0)${t.after.length ? `: ${JSON.stringify(t.after)}` : ''}; the closed engine then tried to post ${JSON.stringify(t.late)} (bar {}), its close threw ${t.threw} (bar false); the helper still answered ${t.outlived} (bar true), ended ${t.code} (bar 0)`);
  }
  /** 13-native-11: the whole debug report on the pipe (enginehelper-report.mjs). At 512, the size the soak's plate runs. */
  async function reportLine() {
    const r = await reportRun({ root, cache, index, wire: ENGINE_WIRE_VERSION, open: { settings: { ...classic, simResolution: 512 }, desk } });
    line(reportOk(r), `the whole debug report crosses the pipe as ${r.bytes} characters (bar under ${REPORT_BAR}; 103339219 before its long arrays were cut), ${r.keys} keys, the ear's ${r.heard} and the frame count ${r.frames} in it, the solver named ${r.solver}; ${r.drewAfter} frames drew after it (bar 4); faults ${JSON.stringify(r.faults)}; ended ${r.code} (bar 0)`);
  }
  if (args.includes('--report-only')) {
    await reportLine();
    console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0);
  }
  if (args.includes('--open-only')) {
    await openLine();
    console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0);
  }

  /**
   * The engine's own picture of the plate (13-native-6b-10) and the app's HDR
   * surfaces (6b-9), on one helper each. `before` + `after` frames, a `grab`
   * (the engine's `grabFrame`, as the crash report's frame and the snapshot
   * take it), four more frames, a second grab, and a read of the last
   * surface drawn, sent before the second grab where the surfaces are
   * readable. A grab comes from a promise, outside the helper's frame, so it
   * always draws into the facade's own texture and never into a surface
   * (`grabs` counts those frames); the read then holds the wall's frame and
   * the grab its own redraw of the same state, two textures, which is what
   * makes their agreement a measure. A review once took a grab on readable
   * surfaces to draw into the surface itself (the check comparing a frame
   * with itself); the first run with a bar of 0 on `grabs` read 2, so the
   * bar says what the facade does.
   *  - `import`: 8-bit surfaces made as an imported IOSurface is, without
   *    COPY_SRC (`CG_HELPER_SURFACES=import`), so this host with no Mac asks
   *    what the Mac's does: a grab reads the plate anyway, through the
   *    facade's own texture, and the wall's frames still go to the surfaces.
   *    The read is refused, as it is for an IOSurface.
   *  - `hdr`: the open names half-float surfaces, as the app does on a screen
   *    with headroom; the engine must configure that format by itself, from
   *    the media query the helper answers, and its frames, read back from a
   *    surface, must be a look. Once readable (the wall's frame against the
   *    grab's), and once as an import, the Mac's own path: half floats read
   *    through the facade's half-float texture.
   *  - `gamut` (13-native-6b-19): the import runs say `p3`, as the app does
   *    when it tags its layer Display P3. On half floats the engine must then
   *    configure `display-p3` (its finish writes P3 primaries); on 8-bit it
   *    must stay `srgb` (the engine takes P3 only with HDR, and the app's
   *    8-bit layer is sRGB). The readable half-float run says nothing and
   *    must stay `srgb`, as an app older than the field.
   */
  /*
   * Each grab names a file, as a page's still does (13-native-9): the P3 line
   * then reads the PNG's own colour chunks, so a still from a P3 wall carries
   * P3's tag and one from an sRGB wall carries none (6b-19).
   */
  const grabDir = mkdtempSync(join(tmpdir(), 'cg-grab-'));
  process.on('exit', () => rmSync(grabDir, { recursive: true, force: true }));
  const pngChunks = (file) => {
    if (!existsSync(file)) return null;
    const b = readFileSync(file), names = [];
    for (let at = 8; at + 8 <= b.length; at += 12 + b.readUInt32BE(at)) names.push(b.toString('latin1', at + 4, at + 8));
    const at = b.indexOf('cHRM');
    return { names, redX: at > 0 ? b.readUInt32BE(at + 12) : 0 };
  };
  function grabRun(format, likeImport, gamut = undefined, capSecs = 150) {
    let grabNo = 0;
    const grabTo = () => join(grabDir, `${format}-${likeImport ? 'import' : 'own'}-${gamut ?? 'none'}-${grabNo++}.png`);
    return new Promise((done) => {
      const env = { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: QUERY };
      if (likeImport) env.CG_HELPER_SURFACES = 'import'; else delete env.CG_HELPER_SURFACES;
      const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env, stdio: ['pipe', 'pipe', 'pipe'] });
      const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
      const got = [], grabs = [];
      let buf = '', frame = 0, drewAfter = 0, ended = false, readSent = false;
      const readFirst = !likeImport;
      const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
      const guard = setTimeout(() => child.kill(), capSecs * 1000);
      child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
      child.stdout.on('data', (d) => {
        buf += d;
        let k;
        while ((k = buf.indexOf('\n')) >= 0) {
          const text = buf.slice(0, k); buf = buf.slice(k + 1);
          let m;
          try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
          got.push(m);
          if (ended) continue;
          if (m.type === 'ready' || m.drawn !== undefined) {
            if (grabs.length && m.drew) drewAfter++;
            const upTo = before + after + (grabs.length ? 4 : 0);
            if (frame < upTo) send({ draw: frame++ % 2 });
            else if (readFirst && grabs.length === 1 && !readSent) { readSent = true; send({ read: (frame - 1) % 2 }); }
            else send({ grab: grabTo() });
          } else if (m.grab !== undefined) {
            grabs.push(m);
            if (!m.grab || grabs.length === 2) { send({ lane: true }); if (readFirst) end(); else send({ read: (frame - 1) % 2 }); }
            else send({ draw: frame++ % 2 });
          } else if (m.read !== undefined && readFirst && grabs.length === 1) send({ grab: grabTo() });
          else if (m.read !== undefined || m.error || (m.type === 'fault' && m.kind === 'crash')) end();
        }
      });
      child.on('exit', (code) => {
        clearTimeout(guard);
        done({ code, got, grabs, files: Array.from({ length: grabNo }, (_, n) => pngChunks(join(grabDir, `${format}-${likeImport ? 'import' : 'own'}-${gamut ?? 'none'}-${n}.png`))), drewAfter, frames: frame, ready: got.find((m) => m.type === 'ready'), read: got.find((m) => m.read !== undefined), faults: got.filter((m) => m.type === 'fault' || m.gpuError || (m.error && !/not the helper's own/.test(m.error))), refused: got.filter((m) => m.error && /not the helper's own/.test(m.error)) });
      });
      send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
      send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [], format, ...(gamut ? { gamut } : {}) }, role: 'show', settings: { ...classic, simResolution: N }, desk });
    });
  }
  {
    /*
     * 13-native-6b-14: the helper at the page canvas's box, any shape, at the
     * Retina ratio, and resized with it on the same engine
     * (scripts/enginehelper-size.mjs says why and what it runs). Bars: the
     * first read is the open's box in pixels (480 × 300) and a look; the
     * resize answered with the turned box's pixels (300 × 480) and an engine
     * canvas of that shape at once (the engine's resizers run as it takes the
     * line, so a canvas left at the old size shows here, not a frame later);
     * `again` frames drawn after it with none refused; the second read is
     * 300 × 480 and a look, from one open, one resize and one device (a new
     * engine or a new device would be the picture starting over); the
     * engine's own grab after it is the new shape; no fault, error or GPU
     * error at all.
     */
    const ts = performance.now();
    const sz = await sizeRun({ root, cache, index, query: QUERY, wire: ENGINE_WIRE_VERSION, open: { frames: before + after, settings: { ...classic, simResolution: N }, desk } });
    const a = sz.reads[0], b = sz.reads[1], lv = b?.lane?.lives, p0 = pixelsOf(SIZE_OPEN), p1 = pixelsOf(SIZE_TURN), cv = sz.resized?.canvas;
    const ok = a?.width === p0.width && a?.height === p0.height && isLook(a)
      && sz.resized?.width === p1.width && sz.resized?.height === p1.height && sameShape(cv?.width, cv?.height, p1) && cv?.width <= p1.width
      && sz.drewAfter >= 8 && b?.width === p1.width && b?.height === p1.height && isLook(b)
      && lv?.opens === 1 && lv?.resizes === 1 && b?.lane?.app?.devices === 1
      && sameShape(sz.grab?.width, sz.grab?.height, p1) && isLook(sz.grab) && sz.faults.length === 0;
    line(ok, `the helper opened at the page canvas's box and resized on the same engine (${((performance.now() - ts) / 1000).toFixed(0)} s): ${SIZE_OPEN.width} × ${SIZE_OPEN.height} points at ${SIZE_OPEN.dpr} read ${a?.width ?? '?'} × ${a?.height ?? '?'} (bar ${p0.width} × ${p0.height}), a look ${isLook(a)}; turned to ${SIZE_TURN.width} × ${SIZE_TURN.height}: surfaces ${sz.resized?.width ?? '?'} × ${sz.resized?.height ?? '?'} (bar ${p1.width} × ${p1.height}), engine canvas ${cv?.width ?? '?'} × ${cv?.height ?? '?'} (bar: that shape, no larger), ${sz.drewAfter} frames drawn after (bar ≥ 8), read ${b?.width ?? '?'} × ${b?.height ?? '?'}, a look ${isLook(b)} (${b?.colours ?? 0} colours); opens ${lv?.opens ?? '?'}, resizes ${lv?.resizes ?? '?'}, devices ${b?.lane?.app?.devices ?? '?'} (bars 1, 1, 1); the engine's grab ${sz.grab?.width ?? '?'} × ${sz.grab?.height ?? '?'}, a look ${isLook(sz.grab)}; ${sz.faults.length} faults${sz.faults.length ? `: ${JSON.stringify(sz.faults.slice(0, 2))}` : ''}`);
    /*
     * 13-native-6b-27b: a resize whose import throws. The helper said only a
     * bare `error` line, and the app lifts its "a resize is on its way" mark at
     * `resized` alone, so it asked for no frame again until a later resize
     * worked. Bars: the failed resize is answered `resized: null` with the
     * reason; a draw asked for while the helper has no surfaces of this size
     * is answered as not drawn and kept, for the surface it named, and the one
     * after it too (never an error, never silence, or the app's frame stays in
     * flight); the next resize works and its draw draws;
     * no other fault.
     */
    const { failed: f, failedDraw: fd, failedDraw2: fd2, good: g, goodDraw: gd } = sz.bad;
    const passed = (m, name) => m?.drawn !== undefined && m.drawn === sz.asked[name] && m.drew === false && m.kept === true;
    const why = String(f?.error ?? '').split('\n')[0].slice(0, 120);
    line(f?.resized === null && !!why && passed(fd, 'failedDraw') && passed(fd2, 'failedDraw2') && !!g?.resized && gd?.drew === true && sz.lateFaults.length === 0,
      `a resize whose import throws is answered, and the next one draws again: answered ${f ? (f.resized === null ? 'resized: null' : f.resized ? 'resized' : 'a bare error') : 'nothing'} ("${why}"); the two draws after it not drawn and kept, each for its own surface: ${passed(fd, 'failedDraw')}, ${passed(fd2, 'failedDraw2')}; the next resize ${g?.resized ? 'resized' : 'not'}, its draw drew ${gd?.drew === true}; ${sz.lateFaults.length} other faults (bar 0)`);
    // Three orders the run above cannot reach without a second engine or a lost device, read from
    // the helper's code with its comments out: an open clears the mark with its new surfaces; the
    // undrawn answer stands ahead of the lost device's re-import, which would import the numbers
    // that just failed; and the engine's own resize is inside the answered `try`.
    const host = readFileSync(join(root, 'scripts/dawnplate-host.mjs'), 'utf8').replace(/^\s*\/\*[\s\S]*?\*\//gm, '').replace(/(^|\s)\/\/.*$/gm, '$1').replace(/\s+/g, '');
    const clears = host.includes('surfacesLost=false;surfacesFormat=format;unsized=false;');
    const ahead = host.indexOf('if(app&&unsized){'), reimport = host.indexOf('if(app&&surfacesOn!==app.device){');
    const inside = host.includes('try{({width,height}=named??surfacePixels(r.width,r.height,r.dpr));canvas=app.resize(');
    line(clears && ahead >= 0 && reimport > ahead && inside,
      `the helper's mark of a failed resize is cleared by an open ${clears}, read before a lost device's surfaces are imported again ${ahead >= 0 && reimport > ahead}, and set by a throw of the engine's own resize too ${inside}`);
  }
  {
    /*
     * 13-native-1h-2: the helper drawn at a stage's pixels while a projector
     * wall is up, and back at its box's when the wall ends
     * (scripts/enginehelper-stage.mjs says why and what it runs). Bars: the
     * first read is the box's pixels (480 × 300); the staged resize answered
     * with the stage's pixels (640 × 360, not the box's) and an engine canvas
     * of exactly those pixels at once (a stage this small opens whole; the
     * share a 4K stage opens at is the Mac's reading, 13-native-1h-2g), held
     * to the number and not to the shape, since a canvas of half the stage
     * has its shape too; `again` frames drawn under it; the read is 640 × 360
     * and the engine's own grab is 640 × 360 and a look; the stage
     * lifted and the box turned, the resize answered 300 × 480 with a canvas
     * of that shape, frames drawn and a read of 300 × 480 and a look; one
     * open and one device through all of it, and no fault. Then the control:
     * the same stage with a resize that names no pixels must be said as a
     * fault naming the canvas and the surface, or the quiet above proves
     * nothing.
     */
    const ts = performance.now();
    const st = await stageRun({ root, cache, index, query: QUERY, wire: ENGINE_WIRE_VERSION, open: { frames: before + after, settings: { ...classic, simResolution: N }, desk } });
    const [a, b, c] = st.reads, [ra, rb] = st.resized, p0 = pixelsOf(STAGE_BOX), p1 = pixelsOf(STAGE_TURNED), lv = c?.lane?.lives;
    const said = st.control.map((m) => String(m.message ?? m.error ?? '')).find((t) => /the engine sized its canvas/.test(t));
    const ok = a?.width === p0.width && a?.height === p0.height && isLook(a)
      && ra?.width === STAGE.width && ra?.height === STAGE.height && ra?.canvas?.width === STAGE.width && ra?.canvas?.height === STAGE.height
      && st.drew[0] >= 8 && b?.width === STAGE.width && b?.height === STAGE.height && isLook(b)
      && st.grab?.width === STAGE.width && st.grab?.height === STAGE.height && isLook(st.grab)
      && rb?.width === p1.width && rb?.height === p1.height && sameShape(rb?.canvas?.width, rb?.canvas?.height, p1) && rb?.canvas?.width <= p1.width
      && st.drew[1] >= 8 && c?.width === p1.width && c?.height === p1.height && isLook(c)
      && lv?.opens === 1 && lv?.resizes === 2 && c?.lane?.app?.devices === 1 && st.faults.length === 0
      && !!said;
    line(ok, `the helper drawn at a stage's pixels and back on the same engine (${((performance.now() - ts) / 1000).toFixed(0)} s): the box ${STAGE_BOX.width} × ${STAGE_BOX.height} points at ${STAGE_BOX.dpr} read ${a?.width ?? '?'} × ${a?.height ?? '?'} (bar ${p0.width} × ${p0.height}); under a stage of ${STAGE.width} × ${STAGE.height}: surfaces ${ra?.width ?? '?'} × ${ra?.height ?? '?'} (bar the stage's), engine canvas ${ra?.canvas?.width ?? '?'} × ${ra?.canvas?.height ?? '?'} (bar the stage's own pixels), ${st.drew[0]} frames drawn (bar 8), read ${b?.width ?? '?'} × ${b?.height ?? '?'}, a look ${isLook(b)}, the engine's grab ${st.grab?.width ?? '?'} × ${st.grab?.height ?? '?'} (bar the stage's own pixels) a look ${isLook(st.grab)}; lifted and turned: surfaces ${rb?.width ?? '?'} × ${rb?.height ?? '?'} (bar ${p1.width} × ${p1.height}), engine canvas ${rb?.canvas?.width ?? '?'} × ${rb?.canvas?.height ?? '?'}, ${st.drew[1]} frames drawn (bar 8), read ${c?.width ?? '?'} × ${c?.height ?? '?'}, a look ${isLook(c)}; opens ${lv?.opens ?? '?'} (bar 1), resizes ${lv?.resizes ?? '?'} (bar 2), devices ${c?.lane?.app?.devices ?? '?'} (bar 1), faults ${st.faults.length} (bar 0)${st.faults.length ? ` ${JSON.stringify(st.faults).slice(0, 300)}` : ''}; control, the stage with a resize that names no pixels: ${said ? `said "${said}"` : `NOT said (${JSON.stringify(st.control).slice(0, 300)})`}`);
    /*
     * The page is told the picture and the camera (13-native-1h-2c). A page
     * lands every touch by what it was last told is drawn, and the helper
     * used to count both lines and drop them, so a staged plate took a
     * finger as if it still filled its box. The bar: under the stage the
     * last `drawn` names the stage's pixels and says it is boxed; with the
     * stage lifted, the box's own and not boxed; and the camera is told at
     * least once, as the engine has it at the end (within the quarter cell
     * the rule allows).
     */
    const last = (step, type) => st.told.filter((m) => m.step === step && m.type === type).at(-1);
    const ds = last('staged', 'drawn'), dl = last('lifted', 'drawn'), cams = st.told.filter((m) => m.type === 'shot');
    const engineShot = c?.lane?.app?.shot, lag = cams.length && engineShot ? cellsApart(cams.at(-1), { layer1View: cams.at(-1).layer1View, ...engineShot }) : NaN; // the report's shot leaves the back layer's view out, and nothing here moves it
    line(ds?.width === STAGE.width && ds?.height === STAGE.height && ds?.boxed === true
      && dl?.width === rb?.canvas?.width && dl?.height === rb?.canvas?.height && dl?.boxed === false && lag <= SHOT_CELLS,
      `the page is told the picture its touches land on: under the stage ${ds ? `${ds.width} × ${ds.height}, boxed ${ds.boxed}` : 'nothing'} (bar ${STAGE.width} × ${STAGE.height}, boxed); lifted ${dl ? `${dl.width} × ${dl.height}, boxed ${dl.boxed}` : 'nothing'} (bar ${rb?.canvas?.width ?? '?'} × ${rb?.canvas?.height ?? '?'}, not boxed); the camera told ${cams.length} times in ${st.frames} frames, ${lag.toFixed(2)} cells from the engine's own (bar ${SHOT_CELLS})`);
  }
  {
    /* The lowered rung under a stage (13-native-1h-2d). Reported: on a wall the plate feeds, a rung the
     * governor has lowered reaches the wall as a full-size surface the engine's last pass drew up from a
     * smaller canvas (bilinear), where the wall's own scaler (MetalFX, in native/metal/CGMetalWall.mm,
     * which already enlarges any uncropped frame smaller than its layer) would do it better. The app now
     * makes the plate's surfaces at the lowered rung's size (the rule is PlateRung in the shell's core,
     * barred in `npm run macshell`); this bar is the helper's half of that, on the real engine:
     *
     *   lowered   the before. The surfaces are the stage's and the canvas is half of it each way: the
     *             engine fills the whole surface from the smaller canvas, so the read is still the
     *             stage's pixels.
     *   rung      the after. A resize that names the rung's pixels and says `rung`: the surfaces are the
     *             canvas's own size, a quarter of the pixels, and the picture is still a look. That
     *             surface is what the wall is handed to enlarge.
     *   climbed   the governor climbing before the app has made larger surfaces: the canvas is past the
     *             surface, which was a fault that ended the plate. Now every such frame is answered
     *             kept and outgrew with the canvas's size, none is drawn into the surface (the same
     *             surface read again has the same hash), and no fault is said.
     *   held      the rung's resize sent again while the canvas is still past it (the app's line crossing
     *             the governor's climb on the pipe): answered, not refused.
     *   regrown   the stage's pixels again, on the same engine and device.
     *   control   the same smaller pixels WITHOUT `rung` while the canvas is the stage's: the helper says
     *             its fault in the words the stage bar reads (the resize itself is still answered, as
     *             every misfit is: the fault is the helper's whole word on it), so the flag is what
     *             lets the larger canvas stand, and a stage the engine outgrows is still a fault.
     *
     * No command sets the governor's rung (src/engine/messages.ts has none, and the software GPU here
     * does not move it by itself in a run this short), so a smaller stage command sent with no resize
     * stands in for the lowered rung: the same thing to the helper, a canvas of the stage's shape and
     * smaller than the surfaces. What the governor itself does to the canvas under a wall is the Mac's
     * reading (docs/plan/needs/13-native-1h-2d-mbp.md). */
    const ts = performance.now();
    const rg = await rungRun({ root, cache, index, query: QUERY, wire: ENGINE_WIRE_VERSION, open: { frames: before + after, settings: { ...classic, simResolution: N }, desk } });
    const AGAIN = 6, read = (step) => rg.reads.find((r) => r.step === step), ans = (step) => rg.resized.find((r) => r.step === step);
    const whole = read('whole'), lowered = read('lowered'), rung = read('rung'), again = read('climbed'), regrown = read('regrown');
    const aw = ans('whole'), ar = ans('rung'), ah = ans('held'), ag = ans('regrown'), ac = ans('control'), lv = regrown?.lane?.lives;
    const at = (r, size) => r?.width === size.width && r?.height === size.height;
    const said = rg.control.map((m) => String(m.message ?? m.error ?? '')).find((t) => /the engine sized its canvas/.test(t));
    const px = (r) => (r ? `${r.width} × ${r.height}` : 'nothing'), cv = (a) => (a?.resized?.canvas ? `${a.resized.canvas.width} × ${a.resized.canvas.height}` : `none (${a?.error ?? 'no answer'})`);
    const sizes = Object.entries(rg.canvases).map(([step, by]) => `${step} ${Object.entries(by).map(([size, n]) => `${size} ${n}`).join(', ')}`).join('; ');
    const c = rg.counts;
    const ok = at(whole, STAGE) && isLook(whole) && aw?.resized?.canvas?.width === STAGE.width && aw?.resized?.canvas?.height === STAGE.height
      && at(lowered, STAGE) && isLook(lowered) && c.lowered >= AGAIN
      && at(ar?.resized, RUNG) && ar?.resized?.canvas?.width === RUNG.width && ar?.resized?.canvas?.height === RUNG.height && at(rung, RUNG) && isLook(rung) && c.rung >= AGAIN
      && c.climbed >= AGAIN && rg.stray === 0 && at(again, RUNG) && !!rung?.hash && again?.hash === rung?.hash
      && at(ah?.resized, RUNG) && ah?.resized?.canvas?.width === STAGE.width && ah?.resized?.canvas?.height === STAGE.height && c.held >= AGAIN
      && at(ag?.resized, STAGE) && at(regrown, STAGE) && isLook(regrown) && c.regrown >= AGAIN
      && lv?.opens === 1 && lv?.resizes === 4 && regrown?.lane?.app?.devices === 1 && rg.faults.length === 0
      && !!ac && !!said;
    line(ok, `a lowered rung on surfaces of its own size (${((performance.now() - ts) / 1000).toFixed(0)} s): the stage ${px(whole)}, canvas ${cv(aw)}, lit ${whole?.lit?.toFixed(2)}, ${whole?.colours} colours (bar ${STAGE.width} × ${STAGE.height}, a look); lowered, before: ${c.lowered} frames drawn at a canvas of ${RUNG.width} × ${RUNG.height} (bar ≥ ${AGAIN}) into a surface read ${px(lowered)}, lit ${lowered?.lit?.toFixed(2)}, ${lowered?.colours} colours (bar the stage's ${STAGE.width} × ${STAGE.height}: the engine's own enlargement); after the rung's resize: surfaces ${px(ar?.resized)}, canvas ${cv(ar)}, ${c.rung} frames drawn, read ${px(rung)}, lit ${rung?.lit?.toFixed(2)}, ${rung?.colours} colours (bar ${RUNG.width} × ${RUNG.height}, ≥ ${AGAIN} frames, a look: ${rung && lowered ? ((rung.width * rung.height) / (lowered.width * lowered.height)).toFixed(2) : '?'} of the pixels, bar 0.25, left for the wall's scaler to enlarge); the canvas climbed past them: ${c.climbed} frames kept as outgrown at ${STAGE.width} × ${STAGE.height}, ${rg.stray} drawn past the surface (bar ≥ ${AGAIN} and 0), the rung's surface read again ${px(again)} ${again?.hash === rung?.hash ? 'the same' : `CHANGED (${rung?.hash} → ${again?.hash})`} (bar the same); the rung's resize crossing the climb: ${ah?.resized ? `answered, surfaces ${px(ah.resized)}, canvas ${cv(ah)}` : `REFUSED (${ah?.error ?? 'no answer'})`}, then ${c.held} more kept (bar answered, canvas ${STAGE.width} × ${STAGE.height}, ≥ ${AGAIN}); regrown: surfaces ${px(ag?.resized)}, ${c.regrown} frames drawn, read ${px(regrown)}, lit ${regrown?.lit?.toFixed(2)}, ${regrown?.colours} colours (bar ${STAGE.width} × ${STAGE.height}, ≥ ${AGAIN}, a look); ${lv?.opens} open, ${lv?.resizes} resizes, ${regrown?.lane?.app?.devices} device, ${rg.faults.length} faults before the control${rg.faults.length ? ` (${JSON.stringify(rg.faults).slice(0, 300)})` : ''} (bar 1, 4, 1, 0); control, the same pixels with no rung flag: ${ac && said ? `a fault, "${said}"` : `NO fault said (${JSON.stringify(ac ?? rg.control).slice(0, 300)})`} (bar that fault); every canvas the frames answered, by step: ${sizes || 'none'}`);
  }
  if (args.includes('--size-only')) { console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0); }
  await openLine();
  await reportLine();
  const tg = performance.now();
  const grabImport = await grabRun('bgra8unorm', true, 'p3');
  const grabHdr = await grabRun('rgba16float', false);
  const grabHdrImport = await grabRun('rgba16float', true, 'p3');
  console.log(`grabs and HDR surfaces: three helpers in ${((performance.now() - tg) / 1000).toFixed(0)} s`);
  // What the draw gate made of each run's draws (19ak-77c, scripts/helperdraws.mjs): the word is asked after the second grab, so
  // a run that drew 1 of its 4 wall frames says here whether the gate held the other three. Numbers beside the bars, not a bar.
  for (const [k, r] of Object.entries({ 'bgra8, an import\'s way': grabImport, 'half floats, its own': grabHdr, 'half floats, an import\'s way': grabHdrImport }))
    console.log(`     ${k}: ${drawsLine(r.got, r.got.findLast((m) => m.lane !== undefined && m.read === undefined)?.lane)}`);
  {
    /*
     * 13-native-6b-10. Bars: both grabs answered with a picture that is a
     * look (over half lit, eight colours or more), its non-black share and
     * format printed; the facade drew exactly one frame a grab into its own
     * texture (more would mean the wall's frames went there, and the window
     * would freeze while the grab read on); the wall's surfaces kept drawing
     * between the grabs (four frames, all drawn); the read of a surface
     * without COPY_SRC refused by name; no fault or GPU error, which is
     * where a copy from the import, before this, would have shown.
     */
    const [g1, g2] = grabImport.grabs.map((m) => m.grab);
    const gl = (g) => (g ? `${g.width}×${g.height} ${g.format} ${g.space}, ${(100 * g.nonzero).toFixed(1)}% non-zero, ${(100 * g.lit).toFixed(1)}% lit, ${g.colours} colours, ${g.ms} ms` : 'none');
    line(isLook(g1) && isLook(g2) && g1.format === 'bgra8unorm' && g2.grabs === 2 && grabImport.drewAfter === 4 && grabImport.refused.length === 1 && grabImport.faults.length === 0,
      `a grab reads the plate from surfaces an import's way (no COPY_SRC): ${gl(g1)}; again after ${grabImport.drewAfter} wall frames (bar 4): ${gl(g2)}; frames drawn for grabs ${g2?.grabs ?? '?'} (bar 2); the read refused ${grabImport.refused.length} (bar 1); ${grabImport.faults.length} faults${grabImport.faults.length ? `: ${JSON.stringify(grabImport.faults.slice(0, 2))}` : ''}`);
    /*
     * 13-native-6b-9. Bars: the engine configured half floats from the open's
     * `format` alone (the grab's format is the engine's canvas format; the
     * helper refuses to draw when the two differ); the surface read back
     * (half floats clamped at white) and the grab are looks; the grab is the
     * wall's last frame on the surface, read before the grab drew, to
     * GRAB_BAR levels in the mean of a 16×16 thumbnail (the grab redraws the
     * plate's state without a step), and it drew into the facade's own
     * texture, one frame a grab (`grabs` 2), so the surface it is compared
     * with is the wall's draw and not the grab's; no fault or GPU error. Then the Mac's path, half-float surfaces without
     * COPY_SRC: both grabs looks in rgba16float through the facade's texture
     * (one frame a grab), four wall frames drawn between, the read refused.
     */
    const GRAB_BAR = 6;
    const h2 = grabHdr.grabs[1]?.grab, hr = grabHdr.read;
    const hd = diff(h2, hr);
    line(grabHdr.ready && h2?.format === 'rgba16float' && h2?.surfaces === 'rgba16float' && h2?.grabs === 2 && isLook(h2) && isLook(hr) && hd < GRAB_BAR && grabHdr.faults.length === 0,
      `half-float surfaces asked by the open: the engine drew ${h2?.format ?? 'nothing'} into ${h2?.surfaces ?? '?'}; grab ${gl(h2)}, drawn into its own texture (frames ${h2?.grabs ?? '?'}, bar 2); the wall's frame read ${(100 * (hr?.nonzero ?? 0)).toFixed(1)}% non-zero, ${(100 * (hr?.lit ?? 0)).toFixed(1)}% lit, ${hr?.colours ?? 0} colours; grab to surface ${hd.toFixed(2)} levels (bar < ${GRAB_BAR}); ${grabHdr.faults.length} faults${grabHdr.faults.length ? `: ${JSON.stringify(grabHdr.faults.slice(0, 2))}` : ''}`);
    const [i1, i2] = grabHdrImport.grabs.map((m) => m.grab);
    line(isLook(i1) && isLook(i2) && i1.format === 'rgba16float' && i2.surfaces === 'rgba16float' && i2.grabs === 2 && grabHdrImport.drewAfter === 4 && grabHdrImport.refused.length === 1 && grabHdrImport.faults.length === 0,
      `half-float surfaces an import's way (the Mac's): ${gl(i1)}; again after ${grabHdrImport.drewAfter} wall frames (bar 4): ${gl(i2)}; frames drawn for grabs ${i2?.grabs ?? '?'} (bar 2); the read refused ${grabHdrImport.refused.length} (bar 1); ${grabHdrImport.faults.length} faults${grabHdrImport.faults.length ? `: ${JSON.stringify(grabHdrImport.faults.slice(0, 2))}` : ''}`);
    /*
     * 13-native-6b-19. The import runs said `gamut: 'p3'`. Bars: on 8-bit
     * surfaces the engine stayed `srgb` (P3 only with HDR, and the app's 8-bit
     * layer is sRGB) and drew sRGB numbers there too, not only the name: the
     * 8-bit import grab lands on the sRGB half-float grab within P3_SAME levels
     * (0.08 in the first run; a P3 conversion there moves it near 20); on half
     * floats with no gamut (an app older than the field) it stayed `srgb`; on
     * half floats with `p3` it configured `display-p3` for both grabs. And that
     * its finish wrote P3 numbers, not only named them: the plate is the same
     * step for step across runs (a no-gamut half-float import grab agreed with
     * the readable one to 0.09 levels when this was written, so the import
     * path alone moves nothing), so the sRGB grab carried through the engine's
     * own matrix (P3_FROM_SRGB, decoded and encoded with the pure 2.2 power
     * that p3Display's physLight/physDisplay use) must land on the P3 grab
     * within P3_BAR levels and at most a third as far as the untouched sRGB
     * grab, which must itself be P3_MOVE levels or more away (both grabs
     * looks), so two black or identical grabs fail instead of passing at 0 ≤ 0.
     * First run: the P3 grab 19.57 levels from the sRGB one, 5.09 from the
     * prediction (0.26 of it), the rest being block means taken before the
     * curve on a very saturated plate, with white clipped by the grab. Checked
     * against simulated wrong engines on the same thumbnails: no conversion
     * (a P3 tag on sRGB numbers) reads carried 14.90 and fails; the matrix
     * transposed 18.16, inverted 27.81, applied to encoded values 12.02, all
     * fail on P3_BAR; applied twice lands at 0.40 of raw, which the third
     * catches (it passed the earlier half).
     */
    const P3_BAR = 8, P3_MOVE = 10, P3_SAME = 1;
    const dec = (v) => (v / 255) ** 2.2;
    const enc = (x) => 255 * x ** (1 / 2.2);
    const toP3 = (g) => {
      if (!g) return null;
      const thumb = [];
      for (let k = 0; k < g.thumb.length; k += 3) {
        const l = [dec(g.thumb[k]), dec(g.thumb[k + 1]), dec(g.thumb[k + 2])];
        for (const r of P3_FROM_SRGB) thumb.push(enc(Math.min(1, Math.max(0, r[0] * l[0] + r[1] * l[1] + r[2] * l[2]))));
      }
      return { thumb };
    };
    const raw = diff(h2, i2), carried = diff(toP3(h2), i2), same = diff(g2, h2);
    line([g1, g2].every((g) => g?.space === 'srgb') && same < P3_SAME && h2?.space === 'srgb' && [i1, i2].every((g) => g?.space === 'display-p3')
      && isLook(h2) && isLook(i2) && raw >= P3_MOVE && carried < P3_BAR && carried <= raw / 3,
      `P3 wall: 8-bit surfaces said p3 and the engine configured ${g1?.space ?? '?'}/${g2?.space ?? '?'} (bar srgb), drawing ${same.toFixed(2)} levels from the sRGB half-float grab (bar < ${P3_SAME}); half floats with no gamut ${h2?.space ?? '?'} (bar srgb); half floats said p3 ${i1?.space ?? '?'}/${i2?.space ?? '?'} (bar display-p3); the P3 grab is ${raw.toFixed(2)} levels from the sRGB grab (bar ≥ ${P3_MOVE}) and ${carried.toFixed(2)} from it carried through P3_FROM_SRGB (bar < ${P3_BAR}, and at most a third of the first)`);
    /*
     * The still's tag (13-native-9 with 6b-19): every grab above wrote its
     * PNG, as a page's still does. A P3 wall's still carries cHRM with P3's
     * red (x 0.680) and gAMA, so a viewer reads its numbers as P3; an sRGB
     * wall's carries neither (untagged is sRGB). Two of each, so one grab
     * that skipped its file fails the count, and every file must hold its
     * picture (IDAT), so a header with no pixels fails too.
     */
    const tagged = (r) => r.files.length === 2 && r.files.every((f) => f && f.names.includes('IDAT') && f.names.includes('gAMA') && f.redX === 68000);
    const plain = (r) => r.files.length === 2 && r.files.every((f) => f && f.names.includes('IDAT') && !f.names.includes('cHRM') && !f.names.includes('gAMA'));
    const tagsOf = (r) => r.files.map((f) => (f ? f.names.filter((n) => n !== 'IDAT').join('+') : 'none')).join(', ');
    line(tagged(grabHdrImport) && plain(grabHdr) && plain(grabImport),
      `P3 still: the P3 wall's PNGs carry ${tagsOf(grabHdrImport)} (bar gAMA and cHRM with P3's red); the sRGB walls' carry ${tagsOf(grabHdr)} and ${tagsOf(grabImport)} (bar no tag)`);
  }
  if (args.includes('--grab-only')) { console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0); }

  const runs = {};
  const t = performance.now();
  runs.bare = await session(() => []);
  runs.control = await session((at) => [
    { type: 'settings', at: at(), source: 'desk', patch: { lampWarmth: classic.lampWarmth } },
    { type: 'desk', at: at(), patch: { activeLayer: 1 } },
    { type: 'clock', port: 'page', sent: at() },
  ]);
  // The Reveal logo sessions (37x-12e), among the runs so that the clean line below covers them.
  Object.assign(runs, await revealRuns());
  /*
   * Lamp Warmth is past the opening's lean display (displayLean.ts: the lean
   * display Classic opens on has the lamp's test written false), and the app
   * keeps that lean display drawing until the whole one, built behind the
   * show, is in (plate.ts displayNameFor, 'behind'): in the app a lamp moved
   * in the first seconds shows a few seconds late. 6b-6's helper runs that
   * same opening, so the lamp run sends its patch and then draws until the
   * plate draws with its whole display, and `after` frames past that (on
   * software Vulkan about frame 16, ten seconds; on Metal sooner). Its bare
   * twin draws as many frames with no patch: the seeded show steps one step
   * a frame (`lockstep`), so the two differ only by the lamp and the
   * display each drew with. The twin stays on the lean display, and must:
   * the app draws lean for as long as every test it wrote false is false in
   * that frame's uniforms (displayNeeds), and in a show with no lamp they
   * are, however long the whole display has been built (measured: a twin
   * waited on for the whole display never left the lean one in eight minutes).
   * That is no unfairness: the lean display is the whole text with only
   * those false tests written `false`, the same value, so it draws the same
   * bytes by construction (src/gpu/displayLean.ts; `npm run leandisplay`
   * checks the gates are found). So the line asks that the lamp run ended on
   * the whole display and the twin on the lean one of the same format, and
   * nothing else between them. Before any wait, the lamp's frame matched the
   * bare run's to 0.00 levels, the lean display drawing it without the lamp.
   */
  runs.lamp = await session((at) => [{ type: 'settings', at: at(), source: 'desk', patch: { lampWarmth: 3.75 } }], after, { whole: true });
  runs.lampBare = await session(() => [], runs.lamp.frames - before);
  runs.still = await session(() => [], stirAfter);
  runs.still2 = await session(() => [], stirAfter);
  runs.stir = await session((at) => [{ type: 'settings', at: at(), source: 'ride', patch: { turbulenceScale: 1 } }], stirAfter);
  // 6b-5: what only the app's own step reads (Speed, the show held) and a look laid from the desk.
  runs.speed = await session((at) => [{ type: 'settings', at: at(), source: 'desk', patch: { globalSpeed: 5 * classic.globalSpeed } }]);
  runs.hold = await session((at) => [{ type: 'desk', at: at(), patch: { isActive: false } }], stirAfter);
  runs.look = await session((at) => [{ type: 'command', at: at(), source: 'desk', command: { op: 'applyPreset', presetId: 'galaxy' } }]);
  runs.relay = await session((at) => [{ type: 'command', at: at(), source: 'desk', command: { op: 'applyPreset', presetId: 'classic' } }]);
  // 6b-6: what only the app's frame loop reads, the dish's motor.
  runs.turn = await session((at) => [{ type: 'settings', at: at(), source: 'desk', patch: { rotationSpeed: 0.3, spinDirection: 1 } }], stirAfter);
  // Not in `runs`: those are one engine each, read for the plate's response; these are a helper's two engines, and a lost device's fault is expected.
  const reopen = await life('reopen');
  const lose = await life('lose');
  const loseControl = await life('lose', 8, 90, { CG_HELPER_CANVAS: 'null' });
  const r = runs.bare.ready;
  console.log(`Dawn in Node: ${r?.adapter ?? '?'}; ${N}² grid, ${size}² frame, ${before} frames, the messages, ${after} more; ${Object.keys(runs).length} runs in ${((performance.now() - t) / 1000).toFixed(0)} s`);

  /*
   * A line Dawn printed to standard output in place of the protocol is the
   * GPU refusing a shader (see session()): a pipeline that did not compile
   * draws nothing of its own and the frame can still look like a look, so
   * an error there fails this line as a fault would, with its first words.
   */
  const strayErrors = Object.values(runs).flatMap((v) => v.stray.filter((t) => /error/i.test(t)));
  /*
   * Except on Mesa's software Vulkan (llvmpipe), where one run in two or
   * three prints "SPIRV line 98: Operand … cannot be a type" for a shader
   * on a varying line, the same build, the same seed, and every line of the
   * frame still passes: a fault of the software driver with a pipeline built
   * behind the show, not of the lane, open as PLAN 13-native-6b-12 until it
   * is found. There it is printed as a note above and here; on a real GPU
   * (this check's CI run is on the Mac's Metal) it fails the line.
   */
  const software = /llvmpipe|swiftshader/i.test(runs.bare.ready?.adapter ?? '');
  const clean = Object.entries(runs).every(([, v]) => v.code === 0 && v.read && v.faults.length === 0) && (software || strayErrors.length === 0);
  line(clean, `${Object.keys(runs).length} helpers opened by \`hello\` + \`open\`, drew and read back with no fault, GPU error or shader error on standard output${software && strayErrors.length ? ` (software Vulkan printed ${strayErrors.length} shader error line(s), not failed here: 13-native-6b-12)` : ''}${clean ? '' : `: ${JSON.stringify(Object.values(runs).flatMap((v) => v.faults).slice(0, 2))} ${strayErrors.slice(0, 2).join(' | ')}`}`);
  line(r?.type === 'ready' && r.grid === N && runs.bare.read?.lit > 0.5 && runs.bare.read?.colours >= 8,
    `\`ready\` in the shape at the page's grid (${r?.grid ?? '?'}²), and the frame is a look: ${(100 * (runs.bare.read?.lit ?? 0)).toFixed(0)}% lit, ${runs.bare.read?.colours ?? 0} colours`);
  const dc = diff(runs.control.read, runs.bare.read), mc = most(runs.control.read, runs.bare.read);
  const dl = diff(runs.lamp.read, runs.lampBare.read), ds = diff(runs.stir.read, runs.still.read);
  const ctl = runs.control.read?.lane;
  const reply = runs.control.got.find((m) => m.type === 'clockReply');
  const same = runs.control.read?.hash === runs.bare.read?.hash;
  line(mc <= 0.5 && ctl?.desk?.activeLayer === 1 && ctl?.lags?.length === 2 && !!reply,
    `control (Lamp Warmth set to its own value, a desk patch, a clock ping): the frame matches the bare run's, no block more than ${mc.toFixed(2)} levels apart (bar ≤ 0.5; every pixel the same: ${same ? 'yes' : 'no'}), desk taken, clock answered`);
  revealLines(runs.bare, runs);
  /*
   * What each run last drew with (see the lamp run above): the lamp run the
   * whole display, the twin the same display with only a lean mask added,
   * on the same frame.
   */
  const ld = runs.lamp.lastDisplay, lbd = runs.lampBare.lastDisplay;
  const sameWhole = typeof ld === 'string' && !/ lean /.test(ld) && typeof lbd === 'string' && lbd.replace(/ lean \S+/, '') === ld && runs.lamp.frames === runs.lampBare.frames;
  const wb = warmth(runs.lampBare.read), wl = warmth(runs.lamp.read), wa = runs.lamp.wholeAt;
  line(isLook(runs.lamp.read) && wa !== null && sameWhole && dl > Math.max(4, 4 * dc) && wl - wb > 4,
    `Lamp Warmth 0 → 3.75 between frames reaches the plate's shader once the whole display is in (frame ${wa ?? `none in ${wholeCap}`}, ${runs.lamp.secs.toFixed(0)} s; last drew \`${ld}\`, the bare twin \`${lbd}\`, both at frame ${runs.lamp.frames}${runs.lamp.frames === runs.lampBare.frames ? '' : ` and ${runs.lampBare.frames}`}): ${dl.toFixed(2)} levels from that bare run (bar > 4 and 4× the control), red over blue ${wb.toFixed(1)} → ${wl.toFixed(1)} (bar: up by 4), still a look (${runs.lamp.read?.colours ?? 0} colours)`);
  /* The plate's shader reads no Turbulence (src/gpu has no turbulenceScale): a frame it moves, it moved through the step. */
  const stirOf = (k) => app(k)?.step?.turbScale;
  /*
   * Its control is a second bare run of the same length, not the six-frame
   * control above: forty frames give the two runs' timing (the CPU copy the
   * step reads back lands when the GPU hands it over) longer to drift apart,
   * and a bar set by a shorter run's drift would not see that.
   */
  const ds2 = diff(runs.still2.read, runs.still.read);
  line(isLook(runs.stir.read) && ds > Math.max(1, 4 * dc, 4 * ds2) && stirOf('stir') > stirOf('still'),
    `Turbulence → 1 between frames reaches the app's step (stir ${stirOf('still')?.toFixed(3)} → ${stirOf('stir')?.toFixed(3)}): ${ds.toFixed(2)} levels from a bare run of the same ${stirAfter} frames (bar > 1 and 4× a second bare run's ${ds2.toFixed(2)}), still a look`);
  /*
   * The app's step (6b-5). Speed is read by FluidSimulation.deriveStep alone:
   * stepOver, the lab's eleven settings, never reads it, so a frame it moves
   * and a timestep it lengthens were stepped by the app's own derivation.
   */
  const dt = (k) => app(k)?.step?.dt;
  const dv = diff(runs.speed.read, runs.bare.read);
  /*
   * And by how much: deriveStep scales Classic's 0.01215 by itself over 0.05,
   * squared below 1 (0.243² = 0.059), and five times it by 1.215 unsquared, so
   * the step lengthens 1.215/0.059 = 20.6 times (the ceiling, 0.05 at sixty,
   * is far above both). A patch that reached the step some other way, or a
   * speed read once and not twice, lands off that ratio.
   */
  const ratio = dt('speed') / dt('bare'), want = (5 * 0.243) / (0.243 * 0.243);
  line(isLook(runs.speed.read) && dv > Math.max(1, 4 * dc) && Math.abs(ratio / want - 1) < 0.1,
    `Speed ×5 between frames reaches the app's step (dt ${dt('bare')?.toFixed(5)} → ${dt('speed')?.toFixed(5)}, ${ratio.toFixed(2)}× against deriveStep's ${want.toFixed(2)}×, bar within 10%): ${dv.toFixed(2)} levels from the bare run (bar > 1 and 4× the control), still a look`);
  /*
   * The show held (the desk's isActive off): the step stage does not run, so
   * the solver's clock stops where the patch came. 6b-5's lane counted
   * sixtieths and the bar was exact; the app's clock is the sum of the
   * steps' dt, which the look's pace ramps, so the bar is a race instead.
   * The held run plays forty frames after the patch, the bare run six: a
   * clock that ran on at any pace above a seventh of the bare one's would
   * pass the bare run's six-frame reading, and one that stopped stays below
   * it. It must have stepped before the patch (above zero), and the bare
   * run of forty (`still`) shows how far a running clock gets.
   *
   * How far is read from the steps, not a fixed multiple. 6b-5 set the bar
   * at four times the six-frame reading from software Vulkan, where the slow
   * frames ramp the pace's dt (46 steps reached 0.0797 s against 12 steps'
   * 0.0157 s, 5.1×). On Metal (13-native-6b-8) the frames are fast, the pace
   * sits at its floor, and the clock goes with the steps: 40 steps reached
   * 0.0394 s against 12 steps' 0.0118 s, 3.3×, the hold itself right (6
   * steps, 0.0059 s) and the line red only on that multiple. So the forty-
   * frame clock must reach at least 0.8 of the six-frame run's own time a
   * step carried over the forty-frame run's steps (a running clock never
   * slows below its early pace), over at least twice the six-frame run's
   * steps: a clock that ran on through the hold would then stand far above
   * the reading the held clock must stay under, on any machine's pace.
   */
  const th = app('hold')?.step?.time, tb = app('bare')?.step?.time, tf = app('still')?.step?.time;
  /*
   * The clock is the time the step was handed, not proof the solver did not
   * run: a hold that froze the show's clock and let the solver step on would
   * pass the clock alone. So the solver's own count of steps taken (the GPU
   * plate's, WebGPUFluid.swirlCount.steps, bumped once per step whatever the
   * look) must agree: the held run's count stays below the bare run's (six
   * frames after the patch to its forty), and the forty-frame bare run's
   * stands at least the thirty-four frames between them above it, one step a
   * frame under lockstep.
   */
  const nh = app('hold')?.steps, nb = app('bare')?.steps, nf = app('still')?.steps;
  const stoppedSteps = nh > 0 && nh < nb && nf - nh >= stirAfter - after;
  const ranOn = nf >= 2 * nb && tf >= 0.8 * (tb / nb) * nf;
  line(app('hold')?.active === false && th > 0 && th < tb && ranOn && stoppedSteps && isLook(runs.hold.read),
    `the show held from the desk stops the step: ${stirAfter} frames on, its clock reads ${th?.toFixed(4)} s and the solver has taken ${nh} steps, below the bare run's ${tb?.toFixed(4)} s and ${nb} steps after ${after} (a bare run's reached ${tf?.toFixed(4)} s and ${nf} steps in ${stirAfter}, bar ≥ ${(0.8 * (tb / nb) * nf).toFixed(4)} s over ≥ ${2 * nb} steps), still drawn`);
  /*
   * Where it landed, not only that the frame moved: a look's dish laid again
   * under new streams moves the frame too (Classic laid again by command, the
   * `relay` run, is that control). The dyes the app's lay chose (its
   * harmony) must be galaxy's own (its contract in src/presetPlate.ts,
   * 7 17 18 21 20 8: an ice-blue arm and a gold one), Classic's relaid must
   * be Classic's, and galaxy's frame must stand further from the relaid
   * Classic than four times the control. Read for what it is: the harmony
   * is written from the contract when the act arrives (src/engine/acts.ts)
   * and the lay keeps it (src/engine/lay.ts writes the same contract's list
   * back, or seedPreset's own when no palette window is set), so the dyes
   * show the act reached the engine with the right look. That the dish was
   * then laid is the frame: `dk` and `dr` move only if a new dish went down,
   * and the relaid Classic is the control for "any new dish moves it".
   */
  const laid = (k) => (Array.isArray(app(k)?.harmony) ? app(k).harmony : []);
  const GALAXY = [7, 17, 18, 21, 20, 8];
  const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const dk = diff(runs.look.read, runs.bare.read), dr = diff(runs.look.read, runs.relay.read);
  const isGalaxy = laid('look').length >= 2 && laid('look').every((x) => GALAXY.includes(x)) && GALAXY.slice(0, 2).every((x) => laid('look').includes(x));
  line(app('look')?.look === 'galaxy' && runs.look.read?.lane?.looks === 1 && isLook(runs.look.read) && dk > Math.max(4, 4 * dc) && dr > Math.max(4, 4 * dc) && isGalaxy,
    `a look laid from the desk (Classic → galaxy) lays its dish between frames: dyes ${laid('look').join(' ')} (galaxy's ${GALAXY.join(' ')}), ${dk.toFixed(2)} levels from the bare run and ${dr.toFixed(2)} from Classic laid again by command (bars > 4 and 4× the control), still a look (${runs.look.read?.colours ?? 0} colours)`);
  line(app('relay')?.look === 'classic' && sameList(laid('relay'), laid('bare')) && laid('bare').length >= 2 && !laid('relay').every((x) => GALAXY.includes(x)),
    `control: Classic laid again by command lays Classic's dyes (${laid('relay').join(' ')}, as open laid ${laid('bare').join(' ')}), not galaxy's`);
  /*
   * The dish's motor (6b-6). Rotation Speed turns the dish in the frame loop's
   * house stage (src/engine/frame/house.ts, the plate's own motor), which
   * eases the dish toward the speed asked; the solver's step reads it no
   * more (22j took its stir out), and 6b-5's step never turned the dish, so
   * a dish that moved was moved by the loop. Classic's own speed is zero, so a bare run's angle stays
   * where the lay put it (the seed fixes that angle). Over forty frames the
   * motor, ramping from rest, turned it 0.053 rad when measured; the bar is
   * a fifth of that. The shot (the camera the plate draws with) must have
   * turned with it, at least half as far, which says the plate drew the
   * turned dish and not only the angle moved; and the frame must stand
   * further from the bare run of forty than four times a second bare run's.
   */
  const ang = (k, of = (a) => a?.rotation?.current?.[0]) => of(app(k));
  const shotTurn = (a) => a?.shot?.turns?.[0];
  const turned = ang('turn') - ang('still'), shotTurned = ang('turn', shotTurn) - ang('still', shotTurn);
  const dturn = diff(runs.turn.read, runs.still.read);
  line(ang('still') === ang('bare') && turned > 0.01 && shotTurned > turned / 2 && dturn > Math.max(1, 4 * ds2) && isLook(runs.turn.read),
    `the dish set turning from the desk (Rotation Speed 0.3) turns in the frame loop: ${turned.toFixed(4)} rad in ${stirAfter} frames (bar > 0.01; a bare run's stays at ${ang('bare')?.toFixed(4)}), the plate's shot ${shotTurned.toFixed(4)} (bar: half of it), ${dturn.toFixed(2)} levels from a bare run (bar > 1 and 4× ${ds2.toFixed(2)})`);
  /*
   * Both clocks count from their own process's start, which here differ by the
   * second or so the helper takes to start: a helper that ignored hello's
   * origin would read that gap, not a pipe's milliseconds. The origin's own
   * control is the lane half's, ten seconds off.
   */
  const lagsOf = (k) => runs[k].read?.lane?.lags ?? [];
  const lags = [...(ctl?.lags ?? []), ...['lamp', 'stir', 'speed', 'hold', 'look', 'relay', 'turn'].flatMap(lagsOf)];
  line(lags.length === 9 && lags.every((x) => x >= 0 && x < 250),
    `each stamped patch's lag, page to helper over its pipe, read through hello's origin: ${lags.map((x) => x.toFixed(1)).join(', ')} ms (bar: 0 to 250 ms)`);

  /*
   * 13-native-6b-13: a second open after a close. The page rebuilds its plate
   * (a reload, its own remount after a GPU loss) and opens again; until this
   * the helper refused it and the window froze on the old engine. Bars: the
   * frames asked with no engine come back `kept` (the wall keeps its frame,
   * the app's count of frames on their way empties); the new engine draws
   * `again` frames on the same surfaces and its frame is a look; it is a new
   * engine: its own frame count (the debug report's, which must be there)
   * covers only the frames asked since its open, and a couple of the open's
   * warm, where the old engine carrying on would count its first run's ten
   * on top; nothing reached the closed engine's host after its close (`late`:
   * a message, a GPU error, an ask: an old engine still running); no fault,
   * error or GPU error at all.
   */
  const r1 = reopen.reads[0], r2 = reopen.reads[1], rl = r2?.lane?.lives;
  const newBar = reopen.after.drew + reopen.after.undrawn + reopen.after.kept + 4;
  line(rl?.opens === 2 && rl?.closes === 1 && rl?.idleFrames === 2 && reopen.idle.length === 2 && reopen.idle.every((m) => m.kept === true)
    && reopen.after.drew >= 8 && isLook(r1) && isLook(r2) && r2.lane.app.debug === true && r2.lane.app.frames <= newBar && rl && Object.keys(rl.late).length === 0 && r2.lane.app.devices === 1 && reopen.faults.length === 0,
    `a second open after a close mounts a new engine on the same surfaces: ${reopen.after.drew} frames drawn after it (bar ≥ 8; ${reopen.after.undrawn} not drawn while it built, ${reopen.after.kept} kept) in ${reopen.secsAfter.toFixed(1)} s; the ${reopen.idle.length} asked with no engine came back ${reopen.idle.map((m) => (m.kept ? 'kept' : 'drawn')).join(', ')}; opens ${rl?.opens}, closes ${rl?.closes}; the new engine counted ${r2?.lane?.app?.frames ?? '?'} frames of the helper's ${reopen.frames} (bar ≤ ${newBar}), late to the closed one: ${rl ? JSON.stringify(rl.late) : '?'}; a look before and after (${r1?.colours ?? 0} and ${r2?.colours ?? 0} colours); ${reopen.faults.length} faults${reopen.faults.length ? `: ${JSON.stringify(reopen.faults.slice(0, 2))}` : ''}`);
  // 13-native-1h-13: see introLine, beside life().
  introLine(reopen);
  // 13-native-6b-11 and its control 6b-17b: see loseLines, beside life().
  loseLines(lose, loseControl);
}

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
