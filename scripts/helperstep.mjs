/**
 * `npm run helperstep`: the native Mac app's stepped film (PLAN
 * 13-native-film-1), proven in the cloud on the helper it drives.
 *
 * The native app films its own plate by drawing one frame per step of a
 * fixed show clock and handing each to the encoder as it is drawn, however
 * long the GPU and the encoder take (mac/Sources/ChromaGlassNative/DawnPlate.swift,
 * `--film-step`). The film is only worth having if every frame moves the
 * liquid by exactly one frame's time: a frame that took the solver twice as
 * far because the encoder made it wait is a jerk in the film that the show
 * never had, and the whole reason for filming from the native app is that
 * its films are smooth and its colour is the display's (docs/filming.md).
 * The Swift side cannot run here; the helper it sends `{"stepped": fps}` to
 * can (scripts/dawnplate-host.mjs, on software WebGPU), and that is where
 * the stepping is decided, so that is what this measures.
 *
 * Four runs of the same helper, each drawing frames paced 40 ms apart on
 * the wall, slower than any film rate, the way a slow encoder would pace
 * them:
 *
 * - stepped at 60: every frame the engine draws is stamped by the engine on
 *   the fixed clock, from its origin and exactly 1000/60 ms apart, and the
 *   solver takes exactly one step in every frame (the helper's step rate is 60).
 * - stepped at 30: two steps in every frame, from the same pacing: the step
 *   count follows the film's rate, not the wall's or a constant.
 * - the control, the same pacing on the wall's clock: the engine stamps its
 *   frames the wall's 40 ms and more apart, so the stamps tell the clocks
 *   apart. A control stamped 16.667 apart would mean the measure saw nothing.
 * - stepped at 30 begun after live frames, as a film started mid-show: the
 *   live pace before it must not cap its steps.
 *
 * Before the engine's loop believed a fixed-clock stamp (src/engine/frame/run.ts,
 * the same commit) the stepped runs read the control's numbers: `refreshStamp`
 * turned the million-millisecond stamp down as stale and stamped the frame
 * with the wall's time, so the frame's interval was the wall's.
 *
 * The steps are read from the solver's own count (`swirl().steps`, every
 * step the lead plate's solver took since the page opened), and the frame's
 * time from the engine's own stamp (`drawGate.lastDraw`, what its step clock
 * took the frame's interval from), both read after every counted frame. The
 * times the host hands the engine (`ts` in its answer) are its input: they
 * are checked too, but a check of them alone would pass with the engine
 * turning every stamp down (a first pass of this check did, a review found).
 * On this slow GPU the step count alone cannot tell a 60 fps film from the
 * wall's clock (both take one a frame, see the control), so the engine's
 * stamps are what make the 60 fps run a measure.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';
import { RENDER_ORIGIN_MS } from '../src/lib/showClock';

const root = process.cwd();
let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const classic = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings };
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };

/** Frames drawn before the count starts: the plate is laid and the first frame takes no step. */
const WARM = 6;
/** Frames counted. */
const K = 20;
/** The wall's gap between frames (ms): slower than 30 fps, as a slow encoder paces them. */
const PACE_MS = 40;
/** The late run's stepped frames before its first counted one. */
const LATE = 2;
const N = 128, size = 128;

const cache = join(root, 'node_modules', '.cache', 'dawnplate');
mkdirSync(cache, { recursive: true });
await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(cache, 'plate.mjs'), logLevel: 'warning', absWorkingDir: root });
const dir = join(cache, 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('npm could not install webgpu');
}

/**
 * One helper: `fps` 0 is the wall's clock. `late` starts the stepped clock after the show has
 * run live on the wall's for a while (LATE frames before the first counted one), as a film begun
 * mid-show does. Resolves with the frames' times and the solver's counts.
 */
function run(fps, { late = false, capSecs = 240 } = {}) {
  return new Promise((done) => {
    // No `lockstep`: lockstep steps once a frame whatever the clock says, which would pass the control.
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: '?debug&seed=5' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const ts = [], reads = [], faults = [];
    let buf = '', frame = 0, drawn = 0, ended = false, answered = null;
    const guard = setTimeout(() => { faults.push({ timeout: capSecs }); child.kill(); }, capSecs * 1000);
    const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
    const draw = () => setTimeout(() => { if (!ended) send({ draw: frame++ % 2 }); }, PACE_MS);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { continue; }
        // A fault ends the run at once: a helper whose engine crashed (no adapter, a lost device)
        // answers nothing more, so waiting for the next draw would sit until the guard and read
        // as a hang instead of the fault it is.
        if (m.type === 'fault' || m.gpuError || m.error) { faults.push(m); end(); continue; }
        if (ended) continue;
        if (m.stepped !== undefined && typeof m.stepped === 'number' && m.drawn === undefined) answered = m.stepped;
        else if (m.type === 'ready') draw();
        else if (m.drawn !== undefined) {
          if (!m.drew) { draw(); continue; }
          drawn++;
          if (late && drawn === WARM - LATE) send({ stepped: fps });
          if (drawn > WARM) ts.push(m.ts);
          // From WARM on, every frame is read before the next is drawn: the engine's own stamp and
          // step count for each counted frame, not only the run's ends.
          if (drawn >= WARM) send({ read: 0 });
          else draw();
        } else if (m.read !== undefined) {
          const a = m.lane?.app;
          reads.push({ steps: a?.steps ?? null, stamp: a?.stamp ?? null, fallbacks: a?.stampFallbacks ?? null });
          if (reads.length === K + 1) end(); else draw();
        }
      }
    });
    child.on('exit', (code) => { clearTimeout(guard); done({ code, ts, reads, faults, answered }); });
    if (fps > 0 && !late) send({ stepped: fps });
    send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
    send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...classic, simResolution: N }, desk });
  });
}

const t0 = performance.now();
const runs = { 60: await run(60), 30: await run(30), 0: await run(0), late: await run(30, { late: true }) };
const secs = ((performance.now() - t0) / 1000).toFixed(1);
const whole = (r) => r.reads.length === K + 1 && r.reads.every((x) => x.steps != null && x.stamp != null && x.fallbacks != null);
const stepsOf = (r) => (whole(r) ? r.reads[K].steps - r.reads[0].steps : NaN);
/** Each counted frame's own steps: every one must be the film's, not a run whose total happens to come out right. */
const perFrame = (r) => (whole(r) ? r.reads.slice(1).map((x, i) => x.steps - r.reads[i].steps) : []);
const gapsOf = (r) => r.ts.slice(1).map((t, i) => t - r.ts[i]);
/** The engine's own stamps for the counted frames, and the gaps between them. */
const stampsOf = (r) => (whole(r) ? r.reads.slice(1).map((x) => x.stamp) : []);
const stampGaps = (r) => { const s = stampsOf(r); return s.slice(1).map((t, i) => t - s[i]); };
const fallbacksOf = (r) => (whole(r) ? r.reads[K].fallbacks - r.reads[0].fallbacks : NaN);
const off = (gaps, want) => (gaps.length ? Math.max(...gaps.map((g) => Math.abs(g - want))) : NaN);

for (const fps of [60, 30]) {
  const r = runs[fps], gaps = gapsOf(r), want = 1000 / fps;
  const worst = gaps.length ? Math.max(...gaps.map((g) => Math.abs(g - want))) : NaN;
  // The first counted frame is the WARM+1th drawn; the clock was ticked once for each drawn after the first.
  const first = RENDER_ORIGIN_MS + WARM * want;
  line(r.answered === fps && r.ts.length === K && Math.abs(r.ts[0] - first) < 1e-6 && worst < 1e-6,
    `stepped at ${fps}: the helper took the clock (answered ${r.answered ?? 'nothing'}), ${r.ts.length} of ${K} frames drawn on it; the first at ${r.ts[0]?.toFixed(3) ?? '?'} ms (bar ${first.toFixed(3)}, the clock's origin plus ${WARM} frames), the gaps ${want.toFixed(3)} ms to within ${worst.toExponential(1)} (bar 1e-6) with the wall pacing them ${PACE_MS} ms and more`);
  const es = stampsOf(r), eworst = off(stampGaps(r), want), fb = fallbacksOf(r);
  line(es.length === K && Math.abs(es[0] - first) < 1e-6 && eworst < 1e-6 && fb === 0,
    `stepped at ${fps}: the engine stamped ${es.length} of ${K} frames itself on the film's clock, the first at ${es[0]?.toFixed(3) ?? '?'} ms (bar ${first.toFixed(3)}), its gaps ${want.toFixed(3)} ms to within ${eworst.toExponential(1)} (bar 1e-6), ${fb} turned down as stale (bar 0)`);
  const steps = stepsOf(r), per = 60 / fps, each = perFrame(r);
  line(steps === K * per && each.length === K && each.every((n) => n === per),
    `stepped at ${fps}: the solver took ${steps} steps over ${K} frames (bar exactly ${K * per}), ${per} in every frame (${each.filter((n) => n === per).length} of ${K} frames did; bar ${K}), from its own count`);
}
/*
  The control is the same pacing on the wall's clock. Its frames are stamped by the wall, at
  the pacing's 40 ms and more apart, and the helper never answered a clock; that is what tells
  the two clocks apart here. Its step count is not the measure: a live frame that slow caps the
  catch-up at one step a frame (stepsOwed.ts catchUpCap), so on a slow GPU the wall's run takes
  one a frame, the same number the 60 fps film does. The 30 fps film is the step count's own
  control: it takes two a frame at that same pacing, which no live frame there could.
*/
const c = runs[0], cs = stepsOf(c), cg = stampGaps(c);
const cmin = cg.length ? Math.min(...cg) : NaN;
line(c.answered === null && stampsOf(c).length === K && cmin >= PACE_MS - 1,
  `the control, the same pacing on the wall's clock: no clock answered (${c.answered ?? 'none'}), the engine stamped ${stampsOf(c).length} of ${K} frames at least ${cmin.toFixed(1)} ms apart (bar ${PACE_MS - 1} ms, the pacing, not the film's 16.667); ${cs} steps, shown and not judged (see above)`);
/*
  A film begun mid-show. The governor stops reading frames when the clock is fixed, so the
  catch-up cap it set from the live frames before the film stays where they left it: on this
  slow GPU, live frames 147 ms and more apart, that is one step a frame. A stepped film owes its
  clock's steps whatever the live pace was (tick.ts, the catch-up under a fixed clock), so the
  30 fps film here takes two a frame, as the one begun before the show did.
*/
{
  const r = runs.late, gaps = gapsOf(r), want = 1000 / 30;
  const worst = gaps.length ? Math.max(...gaps.map((g) => Math.abs(g - want))) : NaN;
  const first = RENDER_ORIGIN_MS + LATE * want, steps = stepsOf(r), each = perFrame(r);
  const es = stampsOf(r), eworst = off(stampGaps(r), want);
  line(r.answered === 30 && r.ts.length === K && Math.abs(r.ts[0] - first) < 1e-6 && worst < 1e-6 && es.length === K && Math.abs(es[0] - first) < 1e-6 && eworst < 1e-6,
    `stepped at 30, begun after ${WARM - LATE} live frames: answered ${r.answered ?? 'nothing'}, ${r.ts.length} of ${K} frames handed on the clock (first ${r.ts[0]?.toFixed(3) ?? '?'} ms, bar ${first.toFixed(3)}, gaps within ${worst.toExponential(1)}), the engine's own stamps ${es.length} of ${K} (first ${es[0]?.toFixed(3) ?? '?'} ms, gaps within ${eworst.toExponential(1)}, bar 1e-6)`);
  line(steps === 2 * K && each.length === K && each.every((n) => n === 2),
    `stepped at 30, begun mid-show: ${steps} steps (bar exactly ${2 * K}: the live pace before the film must not cap it), 2 in ${each.filter((n) => n === 2).length} of ${K} frames (bar ${K})`);
}
const faults = [runs[60], runs[30], runs[0], runs.late].flatMap((r) => r.faults);
line(faults.length === 0 && [runs[60], runs[30], runs[0], runs.late].every((r) => r.code === 0),
  `the four helpers ran clean: ${faults.length} faults (bar 0)${faults.length ? `: ${JSON.stringify(faults[0]).slice(0, 300)}` : ''}, exit codes ${[runs[60], runs[30], runs[0], runs.late].map((r) => r.code).join(', ')} (bar 0)`);
console.log(`${failed ? 'FAIL' : 'ok  '} helperstep: ${failed} failed, ${secs} s`);
process.exit(failed ? 1 : 0);
