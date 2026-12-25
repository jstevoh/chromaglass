/**
 * 13-native-6b-14 for `npm run enginehelper`: the helper sized to the page's
 * canvas, and resized with it, on one engine.
 *
 * Until this the helper drew a square: the open's `width` was taken for both
 * sides, at a device pixel ratio of 1, because its frames went to a square
 * window of their own. To put the plate under the page's canvas (a Metal layer
 * exactly where the web view's canvas is, the web view transparent over it)
 * the helper's surfaces have to be the canvas's box in pixels, whatever its
 * shape, and follow it when the window or a desk changes it, without a new
 * engine: a new engine is a new solver, the picture starting over, and a
 * second or more of pipelines on the Mac (eighteen on software Vulkan).
 *
 * One helper, opened 320 × 200 points at a ratio of 1.5 (surfaces 480 × 300),
 * then told `{"resize":{"width":200,"height":320,"dpr":1.5}}`, the same box
 * turned on its side (surfaces 300 × 480): the case where a square or a
 * swapped width and height would show, and where a canvas left at the old
 * size would be the wrong shape rather than only the wrong size. A ratio that
 * is not a whole number is the Retina scale a Mac's scaled modes give and the
 * rounding the Swift side copies.
 *
 * What it returns, for the bars in enginehelper.mjs:
 *  - `reads[0]`, `reads[1]`: the wall's surface read back before and after
 *    the resize (its width and height, look, and the lane's counts);
 *  - `resized`: the helper's answer to the resize (surface pixels, points,
 *    the engine canvas's size as the engine's resizers left it);
 *  - `drewAfter`: frames drawn after the resize, before the second read;
 *  - `grab`: the engine's own picture after it (`grabFrame`), whose size is
 *    the engine canvas's, so its shape says the engine took the new box;
 *  - `faults`: every fault, error or GPU error up to that grab.
 *
 * Then a resize that fails (13-native-6b-27b): the same box with a surface
 * number nothing answers to, so the import throws after the engine has taken
 * the box; a draw into each of two surfaces (the helper has none of this size
 * until a resize works, however many frames are asked); the box again with no
 * numbers, which the helper answers with textures of its own; a draw. `bad`
 * holds the answers as they came (`failed`, `failedDraw`, `failedDraw2`,
 * `good`, `goodDraw`), `asked` the surface each draw named (the app frees its
 * frame in flight by that number), and `lateFaults` every fault or error after
 * the grab other than the failed resize's own answer.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';

export const OPEN = { width: 320, height: 200, dpr: 1.5 };
export const TURN = { width: 200, height: 320, dpr: 1.5 };
/** A surface number no process holds: the import of it throws, on a Mac and off one. */
const NO_SURFACE = 999999;

export function sizeRun({ root, cache, index, query, wire, open, again = 8, capSecs = 150 }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: query, CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const got = [], reads = [];
    let buf = '', frame = 0, phase = 'first', drewAfter = 0, resized = null, grab = null, mark = null, ended = false;
    // The failed resize and what follows it, one answer at a time: each step takes the helper's answer
    // or its bare `error` line, so a helper that answers wrongly is read to the end rather than waited for.
    const bad = {}, asked = {}, steps = ['failed', 'failedDraw', 'failedDraw2', 'good', 'goodDraw'];
    let step = -1;
    const badStep = (m) => {
      if (m.type === 'fault' && m.kind === 'crash') return end();
      const answers = steps[step].includes('Draw') ? m.drawn !== undefined : m.resized !== undefined;
      if (!answers && !m.error) return;
      bad[steps[step]] = m;
      step++;
      if (steps[step] === 'good') send({ resize: { ...TURN, surfaces: [] } });
      else if (step < steps.length) send({ draw: (asked[steps[step]] = frame++ % 2) });
      else end();
    };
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
        if (step >= 0) { badStep(m); continue; }
        if (m.type === 'ready' || m.drawn !== undefined) {
          if (phase === 'after' && m.drew) drewAfter++;
          if (phase === 'first' ? frame >= open.frames : drewAfter >= again) send({ read: (frame - 1) % 2 });
          // A frame not drawn after the resize (none should be: the engine and its pipelines are the same) asks the next one 50 ms later, as life() does.
          else setTimeout(() => send({ draw: frame++ % 2 }), phase === 'after' && !m.drew ? 50 : 0);
        } else if (m.read !== undefined) {
          reads.push(m);
          if (reads.length === 1) { phase = 'after'; send({ resize: TURN }); }
          else send({ grab: true });
        } else if (m.resized !== undefined) {
          resized = m.resized;
          if (!resized) end(); else send({ draw: frame++ % 2 });
        } else if (m.grab !== undefined) {
          grab = m.grab; mark = got.length; step = 0;
          send({ resize: { ...TURN, surfaces: [NO_SURFACE] } });
        }
        else if (m.error || (m.type === 'fault' && m.kind === 'crash')) end();
      }
    });
    child.on('exit', (code) => {
      clearTimeout(guard);
      const wrong = (m) => m.type === 'fault' || m.error || m.gpuError;
      const early = got.slice(0, mark ?? got.length), late = mark === null ? [] : got.slice(mark);
      done({ code, got, reads, resized, drewAfter, grab, bad, asked, frames: frame, faults: early.filter(wrong), lateFaults: late.filter((m) => wrong(m) && m !== bad.failed) });
    });
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'open', width: OPEN.width, height: OPEN.height, dpr: OPEN.dpr, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: open.settings, desk: open.desk });
  });
}

/** The pixels a box of points makes at a ratio: the host's and the Swift side's own rounding. */
export const pixelsOf = (b) => ({ width: Math.max(1, Math.round(b.width * b.dpr)), height: Math.max(1, Math.round(b.height * b.dpr)) });

/**
 * Same shape: the engine canvas may be smaller than the surfaces (the
 * governor's rung holds a ratio of 1 on a software GPU, and the wall scales
 * it up), never another shape, to within a pixel of rounding on the shorter
 * side.
 */
export const sameShape = (w, h, box) => Number.isFinite(w) && Number.isFinite(h) && h > 0 && Math.abs(w / h - box.width / box.height) <= 2 / Math.min(h, box.height);
