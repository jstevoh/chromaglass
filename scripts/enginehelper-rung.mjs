/*
 * The helper under a lowered rung (PLAN 13-native-1h-2d).
 *
 * What was read: with a projector's wall up the plate is drawn at the wall's
 * pixels (13-native-1h-2), and when the quality governor lowers the stage's
 * share (src/lib/governor.ts, three quarters and then a half of the stage)
 * the engine sizes its canvas down and its last pass draws that smaller
 * picture across the whole surface it was handed, which is a bilinear
 * enlargement. The page-fed wall has better: its frames arrive small and the
 * wall's own scaler (MetalFX's spatial one) enlarges them. The wall already
 * runs that scaler on any whole frame smaller than its layer, so the plate
 * only has to hand it surfaces the size of the rung. The app does that now
 * (PlateRung in mac/Sources/ChromaGlassShellCore): it reads the `canvas` in
 * every frame's answer, and when the canvas has held smaller than the
 * surfaces for long enough it remakes the surfaces at the canvas's size.
 *
 * That gives the helper two things it never had to do, and this run is their
 * measure:
 *
 * (a) a frame whose canvas is larger than its surface. The governor climbs
 *     by itself, inside the engine's frame, with no word to the app, so for
 *     the few frames until the app's larger surfaces arrive the canvas is
 *     past the surface. Drawn as before, that frame would be the picture's
 *     top left corner (the last pass sets no viewport). It is now drawn into
 *     the helper's own texture and answered `kept` and `outgrew` with the
 *     canvas's size: the surface is as it was, the wall holds it, and the app
 *     knows what size to make next.
 * (b) a resize to a rung's size while the canvas is larger. The governor can
 *     climb between the frame the app counted and its resize line, and a
 *     canvas past the surfaces at a resize is otherwise a fault (it is how a
 *     stage command that went missing is caught: the stage run's control).
 *     A resize that says `rung` is answered without one.
 *
 * No command sets the governor's rung, and on the software GPU a cloud
 * session has the governor does not move a stage this small, so the lowered
 * rung is stood in for by what it does to the canvas: a stage command for a
 * smaller size of the same shape, sent with no resize. The canvas is then
 * smaller than the surfaces, the same shape, with nothing said to the host,
 * which is all the host or the app ever sees of a rung. What this run cannot
 * say is that the governor itself gets there; that is the governor's own
 * checks (`npm run rungsreturn`) and a reading on the wall.
 *
 * One helper, opened as the stage run's is (320 × 200 points at a ratio of
 * 1.5), then:
 *
 *   whole    the stage at 640 × 360 with surfaces that size, drawn and read.
 *   lowered  the stage command says 320 × 180 and no resize follows: frames
 *            are drawn with a canvas of 320 × 180 on the 640 × 360 surfaces,
 *            and one is read. This is the picture before: the engine's own
 *            enlargement, at the surface's size.
 *   rung     a resize to 320 × 180 that says `rung`, as the app sends when
 *            the canvas has held: frames drawn, one read at 320 × 180. This
 *            is the picture after, a quarter of the pixels, for the wall's
 *            scaler to enlarge.
 *   climbed  the stage command says 640 × 360 again and no resize follows:
 *            every frame must be answered `kept` and `outgrew` with a canvas
 *            of 640 × 360 and no fault. The surface the rung's read came
 *            from is read again: the same hash says no outgrown frame
 *            touched it. Then the rung's resize is sent once more, as it
 *            would arrive from an app that had not yet seen the climb: it
 *            must be answered, with no fault, and the frames after it are
 *            still held.
 *   regrown  a resize to 640 × 360, as the app sends on the first outgrown
 *            frame: frames are drawn again, one read at 640 × 360.
 *   control  last, because it leaves the helper faulted: the same resize to
 *            320 × 180 without `rung` must be said as a fault, a canvas past
 *            the surfaces (the helper answers the resize all the same, as it
 *            does for every misfit). Without it the flag could be read by
 *            nothing and the run above would still pass.
 *
 * Frames are counted by what they answer, not by where they fall: the stage
 * command is taken inside the engine's frame, so the first frame after one
 * may still answer the old canvas. Every canvas answered in each step is
 * kept (`canvases`), so a governor that did move the stage shows in the
 * bar's line as a size nobody asked for.
 *
 * What it returns, for the bar in enginehelper.mjs: `reads` (first, whole,
 * lowered, rung, the rung's surface again, regrown), `resized` (each answer
 * with its step), `counts` (frames that answered what the step waits for),
 * `canvases`, `stray` (frames in 'climbed' that were drawn into a surface),
 * `faults` (everything before the control) and `control`.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { BOX, STAGE } from './enginehelper-stage.mjs';

export const RUNG = { width: STAGE.width / 2, height: STAGE.height / 2 };

export function rungRun({ root, cache, index, query, wire, open, again = 6, capSecs = 480 }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: query, CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const stage = (size) => send({ type: 'command', at: performance.now(), source: 'desk', command: { op: 'stage', size } });
    const resize = (size, rung) => send({ resize: { ...BOX, pixels: [size.width, size.height], ...(rung ? { rung: true } : {}) } });
    const got = [], reads = [], resized = [], control = [];
    const counts = { whole: 0, lowered: 0, rung: 0, climbed: 0, held: 0, regrown: 0 }, canvases = {};
    // 'held' is 'climbed' after the rung's resize was sent again; `kept` is the surface the rung's read came from.
    let buf = '', frame = 0, phase = 'first', ended = false, before = 0, kept = 0, stray = 0;
    const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
    // The guard ends a helper that hangs; it measures nothing. Seven steps of six frames are a few seconds
    // on a GPU, but on a cloud machine's software Vulkan the same run took up to 240 s, and a guard of 240
    // cut one off at its sixth step with every bar before it met. Eight minutes leaves a slow machine room.
    const guard = setTimeout(() => child.kill(), capSecs * 1000);
    const is = (m, size) => m.canvas?.[0] === size.width && m.canvas?.[1] === size.height;
    // What a frame must answer to count in each step: drawn at the step's canvas, or (climbed, held) kept as outgrown at the whole stage's.
    const counted = (m) => (phase === 'climbed' || phase === 'held'
      ? m.kept === true && m.outgrew === true && m.drew === false && is(m, STAGE)
      : m.drew === true && m.kept !== true && is(m, phase === 'whole' || phase === 'regrown' ? STAGE : RUNG));
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        got.push(m);
        if (phase === 'control' && (m.type === 'fault' || m.error || m.gpuError)) control.push(m);
        if (ended) continue;
        if (m.type === 'ready' || m.drawn !== undefined) {
          if (m.drawn !== undefined && phase !== 'first') {
            const size = Array.isArray(m.canvas) ? `${m.canvas[0]}×${m.canvas[1]}` : 'none';
            (canvases[phase] ??= {})[size] = (canvases[phase][size] ?? 0) + 1;
            if (counted(m)) counts[phase]++;
            else if ((phase === 'climbed' || phase === 'held') && m.kept !== true && is(m, STAGE)) stray++;
          }
          const draw = () => setTimeout(() => send({ draw: frame++ % 2 }), phase !== 'first' && !m.drew ? 50 : 0);
          if (phase === 'first') { if (frame >= open.frames) send({ read: (frame - 1) % 2 }); else draw(); }
          else if (counts[phase] < again) draw();
          else if (phase === 'climbed') send({ read: kept });
          else if (phase === 'held') { phase = 'regrown'; resize(STAGE, false); }
          else { if (phase === 'rung') kept = (frame - 1) % 2; send({ read: (frame - 1) % 2 }); }
        } else if (m.read !== undefined) {
          reads.push({ step: phase, ...m });
          if (phase === 'first') { phase = 'whole'; stage(STAGE); resize(STAGE, false); }
          else if (phase === 'whole') { phase = 'lowered'; stage(RUNG); send({ draw: frame++ % 2 }); }
          else if (phase === 'lowered') { phase = 'rung'; resize(RUNG, true); }
          else if (phase === 'rung') { phase = 'climbed'; stage(STAGE); send({ draw: frame++ % 2 }); }
          else if (phase === 'climbed') { phase = 'held'; resize(RUNG, true); }
          else { before = got.length; phase = 'control'; resize(RUNG, false); }
        } else if (m.resized !== undefined) {
          resized.push({ step: phase, resized: m.resized, error: m.error });
          if (!m.resized || phase === 'control') end(); else send({ draw: frame++ % 2 });
        } else if (phase !== 'control' && (m.error || (m.type === 'fault' && m.kind === 'crash'))) end();
      }
    });
    child.on('exit', (code) => {
      clearTimeout(guard);
      const upTo = before || got.length;
      done({ code, got, reads, resized, counts, canvases, stray, frames: frame, control, faults: got.slice(0, upTo).filter((m) => m.type === 'fault' || m.error || m.gpuError) });
    });
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'open', width: BOX.width, height: BOX.height, dpr: BOX.dpr, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: open.settings, desk: open.desk });
  });
}
