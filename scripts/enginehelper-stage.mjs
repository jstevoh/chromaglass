/**
 * 13-native-1h-2 for `npm run enginehelper`: the helper drawn at a stage's
 * pixels (a projector wall's), not at its box's, and back.
 *
 * What was read on the show Mac, 2026-12-24: the plate's surfaces went
 * straight to a 4K projector's wall and the wall was lit and soft, because
 * the surfaces were the size of the plate's box in the laptop's window,
 * 1326 × 684, enlarged 2.9 times. The helper has always sized its surfaces
 * from the box (points × ratio, `surfacePixels`), which is right when the box
 * is all that shows the plate and wrong when a wall of another size does.
 *
 * The engine has had the rule for this since the projector was a window: a
 * STAGE (`{type:'command', command:{op:'stage', size}}`), under which the
 * canvas is the stage's pixels whatever the window's box. What the helper
 * lacked was surfaces of that size: its resize knew only points and a ratio,
 * and its own guard (`misfit`, dawnplate-app.ts) refuses a canvas that is
 * larger than the surfaces or another shape. So the resize takes the
 * surfaces' pixels by name (`pixels:[w,h]`) when the app has a stage, and
 * the app sends the stage's line before it.
 *
 * One helper, opened 320 × 200 points at a ratio of 1.5 (surfaces 480 × 300,
 * the size harness's own open), then four steps:
 *
 *  1. the stage's line for 640 × 360 and a resize of the same box naming
 *     `pixels:[640,360]`: a stage of another shape than the box (16:9 against
 *     16:10) and larger than it on both sides, so a helper that kept the
 *     box's pixels, or took the stage's shape inside them, reads otherwise;
 *  2. frames, a read of the surface and the engine's own grab;
 *  3. the stage lifted (`size:null`) and a resize to the box turned on its
 *     side with no `pixels`: back to the box's own pixels (300 × 480), which
 *     says the named size does not outlive its resize;
 *  4. the control, last because it leaves the helper faulted: the stage's
 *     line again and a resize that names no pixels. The canvas is then the
 *     stage's shape on surfaces of the box's, and the helper must say so in
 *     a fault. This is the line the app would have got had it sent the stage
 *     and not the pixels, and the proof that step 1's quiet is the pixels'
 *     doing and not a guard that has stopped looking.
 *
 * What it returns, for the bar in enginehelper.mjs: `reads` (the surface
 * before, staged, and lifted), `resized` (the helper's answers to the three
 * resizes, the control's last), `drew` (frames drawn after the staged and the
 * lifted resize), `grab` (the engine's own picture under the stage),
 * `faults` (everything before the control) and `control` (the faults after
 * it began).
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';

export const BOX = { width: 320, height: 200, dpr: 1.5 };
export const TURNED = { width: 200, height: 320, dpr: 1.5 };
export const STAGE = { width: 640, height: 360 };

export function stageRun({ root, cache, index, query, wire, open, again = 8, capSecs = 180 }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: query, CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const stage = (size) => send({ type: 'command', at: performance.now(), source: 'desk', command: { op: 'stage', size } });
    const got = [], told = [], reads = [], resized = [], drew = [0, 0], control = [];
    // The steps in order: 'first' (the open's frames), 'staged', 'lifted', 'control'.
    let buf = '', frame = 0, phase = 'first', grab = null, ended = false, before = 0;
    const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
    const guard = setTimeout(() => child.kill(), capSecs * 1000);
    const count = () => (phase === 'staged' ? 0 : 1);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        got.push(m);
        // What the page is told of the picture and the camera, with the step it came in (13-native-1h-2c).
        if (m.type === 'drawn' || m.type === 'shot') told.push({ step: phase, ...m });
        if (phase === 'control' && (m.type === 'fault' || m.error || m.gpuError)) control.push(m);
        if (ended) continue;
        if (m.type === 'ready' || m.drawn !== undefined) {
          if (phase !== 'first' && m.drew) drew[count()]++;
          if (phase === 'first' ? frame >= open.frames : drew[count()] >= again) send({ read: (frame - 1) % 2 });
          else setTimeout(() => send({ draw: frame++ % 2 }), phase !== 'first' && !m.drew ? 50 : 0);
        } else if (m.read !== undefined) {
          reads.push(m);
          if (reads.length === 1) { phase = 'staged'; stage(STAGE); send({ resize: { ...BOX, pixels: [STAGE.width, STAGE.height] } }); }
          else if (reads.length === 2) send({ grab: true });
          else { before = got.length; phase = 'control'; stage(STAGE); send({ resize: TURNED }); }
        } else if (m.resized !== undefined) {
          resized.push(m.resized);
          if (!m.resized || phase === 'control') end(); else send({ draw: frame++ % 2 });
        } else if (m.grab !== undefined) {
          grab = m.grab; phase = 'lifted'; stage(null); send({ resize: TURNED });
        } else if (phase !== 'control' && (m.error || (m.type === 'fault' && m.kind === 'crash'))) end();
      }
    });
    child.on('exit', (code) => {
      clearTimeout(guard);
      const upTo = before || got.length;
      done({ code, got, told, reads, resized, drew, grab, frames: frame, control, faults: got.slice(0, upTo).filter((m) => m.type === 'fault' || m.error || m.gpuError) });
    });
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'open', width: BOX.width, height: BOX.height, dpr: BOX.dpr, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: open.settings, desk: open.desk });
  });
}
