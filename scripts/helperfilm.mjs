/*
 * The film's frames reach the Mac helper's plate as surfaces (PLAN 13-native-6b-3).
 *
 *   npm run helperfilm     one helper on Dawn with no screen (cloud: Mesa's Vulkan), about two minutes
 *
 * What it asks. The Mac app decodes a film into IOSurfaces and names each new
 * frame's surface on the engine lane (`picture`, `{kind:'surface', id, width,
 * height}`); the helper opens it on the engine's device and the plate lays it
 * as the film, with no CPU copy (scripts/dawnplate-film.mjs). The cloud's
 * dawn.node cannot open an IOSurface, so the film here is the helper's
 * stand-ins: a frame lane line `{"film":{"id","width","height","colour"}}`
 * makes surface `id` a texture of a known colour on the GPU, and from there
 * on the path is the Mac's: the same `picture` lines through the worker's
 * picture code, the same opener and cache of imports, the same blit into the
 * plate's film texture, the same counts.
 *
 * One helper, opened on Classic with the film laid as a key at full mix
 * (`filmBlend` key, `filmMix` 1, `filmKey` 0: the film covers the plate
 * wherever it is lit), read at each step by a `grab`, whose 16×16 thumbnail's
 * centre four by four cells are the patch read:
 *
 *  1. The control. Pictures named while the desk's film is off (`kind` none)
 *     are closed by the worker unseen: none drawn, and the patch is the
 *     liquid's, far from every colour the film is given (a plate that
 *     already read the film's colour would pass the next line with no film).
 *  2. The film on (`{type:'film', kind:'file'}`, the word that crosses to the
 *     helper since 6b-3) and a green frame named before each draw: the patch
 *     reads green within FILM_BAR levels of the stand-in's own colour.
 *  3. The same surface decoded into again, yellow (a new colour on the same
 *     id, as AVFoundation's pool hands a buffer round): the patch follows to
 *     yellow. A draw that keys its upload on the surface rather than on the
 *     frame (so the same id is never blitted again) reads green here.
 *  4. A film running: a frame named before every draw for STEADY frames. Every
 *     one is drawn and none skipped, the dropped-frame count on a plate that
 *     keeps up; each frame's age (named to drawn) printed. Drawn is counted
 *     when the blit lands (the draw's `drew`), not when the import opens, and
 *     a failed blit is its own count, bar 0. Then two frames named before one
 *     draw: the first is skipped, counted, which is what says the count can
 *     see a dropped frame at all.
 *  5. More surfaces than the cache keeps (CAP + 4 ids, one frame each, the
 *     last a colour of its own so a leftover frame cannot pass for it): the
 *     imports held are exactly the helper's cap, which is this script's, and
 *     exactly the five past it are dropped (S16's film-keep: a film's memory
 *     is flat however long it plays); the last draws cyan. Then which ones
 *     went: the newest held, named again, costs no import, and the oldest,
 *     named again, costs one (a cache that dropped the newest fails here).
 *  6. The device lost from outside (`{lose:true}`, 6b-11's pattern) while the
 *     film plays on: frames are drawn on the new device, the surface is
 *     imported again on it (`reimports`), and the patch reads green again.
 *
 * What this cannot say: that AVFoundation's buffers are IOSurface-backed,
 * that the helper can open them (by number, or by mach port when the app names
 * a service: `npm run surfaceports` holds which is asked), or how a real film's frame ages on
 * the MacBook Pro over sixty seconds. Those are the Mac's reading
 * (docs/plan/needs/13-native-6b-3-film-mbp.md), through the app's own
 * `--film` harness option in DawnPlate.swift.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { drawsLine, helperQuery } from './helperdraws.mjs';
import { ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';

const root = process.cwd();
let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const classic = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings };
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };

/*
 * How far the patch may stand from the stand-in's colour, in 0-255 levels per
 * channel. Keyed at full mix the film replaces the plate's colour where it is
 * lit, and the first run read every patch within 0.1 levels of its stand-in
 * (the blit, a unorm round trip, the thumbnail's mean). The bar leaves room
 * for a grade that later passes over the film, and is still far tighter than
 * the distance between any two of the colours, so a stale frame cannot pass.
 */
const FILM_BAR = 24;
// How far apart two patches must be to count as different frames (the colours stand 100+ levels apart; Classic 55 from pure red).
const APART = 80;
// Frames named one a draw for the dropped-frame read.
const STEADY = 30;
// The imports the helper keeps (dawnplate-film.mjs CAP, read back from its report and held equal), and how many surfaces past it the cache is walked.
const CAP = 12, PAST = 4;
/*
 * Seconds to wait for the new device after a loss before giving up. Software
 * Vulkan rebuilds the engine's pipelines in about 18 s, and the frames asked
 * meanwhile come back at once, not drawn (900 of them in the first run), so
 * the wait is counted in time, not frames.
 */
const LOSE_SECS = 150;
// The wait between asks while the device is rebuilt (frames come back undrawn).
const PACE_MS = 20;

const cache = join(root, 'node_modules', '.cache', 'dawnplate');
mkdirSync(cache, { recursive: true });
await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(cache, 'plate.mjs'), logLevel: 'warning', absWorkingDir: root });
// The npm dawn.node `npm run dawnplate` pins and installs (its DAWN_NPM).
const dir = join(cache, 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('npm could not install webgpu');
}

const N = 256, size = 256, W = 64, H = 36;
/*
 * The stand-in's colours. Classic's centre is a magenta-red (200, 21, 54 in
 * the first run), so the film's first colour is green, far from it, and its
 * second, on the same surface, yellow. Each is bright enough that the key
 * (filmKey 0, smoothstep to a luminance of 0.18) lays it whole.
 */
const GREEN = [0, 1, 0], YELLOW = [1, 0.85, 0], BLUE = [0.2, 0.4, 1], CYAN = [0, 1, 1];
const surface = (id) => ({ kind: 'surface', id, width: W, height: H });
const picture = (id) => ({ type: 'picture', at: performance.now(), use: 'film', picture: surface(id) });
const standIn = (id, colour) => ({ film: { id, width: W, height: H, colour } });

/*
 * The script the helper is driven through: each step is messages sent at
 * once, then a `draw` or a `grab` whose reply moves to the next step. A
 * `drawFor` step draws until its test holds (the frame after a loss on the
 * new device), naming a frame before each draw.
 */
const steps = [];
const draw = (n, pics = () => []) => { for (let i = 0; i < n; i++) steps.push({ send: pics(i), act: 'draw' }); };
const grab = (tag, send = []) => steps.push({ send, act: 'grab', tag });

draw(4);
// 1. The control: frames named with the film off.
steps.push({ send: [standIn(7, GREEN)], act: 'none' });
draw(3, () => [picture(7)]);
grab('control');
// 2. The film on, green.
steps.push({ send: [{ type: 'film', kind: 'file' }], act: 'none' });
draw(4, () => [picture(7)]);
grab('first');
// 3. The same surface decoded into again, yellow.
steps.push({ send: [standIn(7, YELLOW)], act: 'none' });
draw(4, () => [picture(7)]);
grab('again');
// 4. A film running, one frame a draw; then two frames before one draw.
grab('steady0');
draw(STEADY, () => [picture(7)]);
grab('steady1');
draw(1, () => [picture(7), picture(7)]);
grab('skip');
// 5. More surfaces than the cache keeps, one frame each.
const LAST = 100 + CAP + PAST - 1;
for (let id = 100; id <= LAST; id++) steps.push({ send: [standIn(id, id === LAST ? CYAN : BLUE), picture(id)], act: 'draw' });
grab('cap');
// Which went: the newest but one (held) named again, then the first (dropped).
draw(1, () => [picture(LAST - 1)]);
grab('newest');
draw(1, () => [picture(100)]);
grab('oldest');
// 6. The device lost while the film plays on.
steps.push({ send: [standIn(7, GREEN)], act: 'none' });
draw(2, () => [picture(7)]);
steps.push({ send: [{ lose: true }], act: 'none' });
steps.push({ act: 'drawFor', newDrawn: 6 });
grab('after');

function run(capSecs = 300) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: helperQuery() }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const grabs = {}, marks = {}, faults = [], got = [];
    let buf = '', at = 0, frame = 0, newDrawn = 0, waited = 0, lostAt = 0, ended = false;
    const guard = setTimeout(() => { faults.push({ timeout: capSecs }); child.kill(); }, capSecs * 1000);
    // The word is asked before the close, for what the draw gate made of the run's draws (19ak-77c, scripts/helperdraws.mjs).
    const end = () => { if (!ended) { ended = true; send({ lane: true }); send({ type: 'close' }); child.stdin.end(); } };
    // Send the steps that wait for nothing, then the one that does.
    const next = () => {
      while (at < steps.length) {
        const s = steps[at];
        if (s.act === 'drawFor') { lostAt ||= performance.now(); send(picture(7)); send({ draw: frame++ % 2 }); return; }
        for (const m of s.send ?? []) send(typeof m === 'function' ? m() : m.type === 'picture' ? { ...m, at: performance.now() } : m);
        at++;
        if (s.act === 'draw') { send({ draw: frame++ % 2 }); return; }
        if (s.act === 'grab') { send({ grab: true }); return; }
      }
      end();
    };
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        if (m.type === 'fault' || m.gpuError || m.error) faults.push(m);
        if (m.drawn !== undefined || m.lane !== undefined) got.push(m);
        if (ended) continue;
        const s = steps[at];
        if (m.type === 'ready') next();
        else if (m.drawn !== undefined) {
          if (s?.act === 'drawFor') {
            if (m.drew && m.dev > 1) newDrawn++;
            waited++;
            if (newDrawn >= s.newDrawn || performance.now() - lostAt > LOSE_SECS * 1000) { marks.lost = { newDrawn, waited, secs: (performance.now() - lostAt) / 1000 }; at++; next(); }
            // While the device is rebuilt a frame comes back at once, undrawn: wait
            // a little before the next ask so the counts at the end stay readable
            // (a film plays at its own rate, not as fast as an idle helper answers).
            else if (m.drew) { send(picture(7)); send({ draw: frame++ % 2 }); }
            else setTimeout(() => { if (!ended) { send(picture(7)); send({ draw: frame++ % 2 }); } }, PACE_MS);
          } else next();
        } else if (m.grab !== undefined) {
          const tag = steps[at - 1].tag;
          grabs[tag] = m;
          // The steady film is the stretch whose count is the bar, so its draws are
          // set apart from the run's: the place in the answers where it began and
          // ended, and the helper's word asked at its end, before the device is
          // lost and a fresh engine starts its counts again (19ak-77c).
          if (tag === 'steady0') marks.steadyFrom = got.length;
          if (tag === 'steady1') { marks.steadyTo = got.length; send({ lane: true }); }
          if (!m.grab) end(); else next();
        }
      }
    });
    child.on('exit', (code) => { clearTimeout(guard); done({ code, grabs, marks, faults, frames: frame, draws: drawsLine(got, got.findLast((m) => m.lane !== undefined)?.lane), steady: drawsLine(got.slice(marks.steadyFrom ?? 0, marks.steadyTo ?? 0), got.slice(marks.steadyTo ?? got.length).find((m) => m.lane !== undefined)?.lane) }); });
    send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
    send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...classic, simResolution: N, filmBlend: 'key', filmMix: 1, filmKey: 0 }, desk });
  });
}

const t0 = performance.now();
const r = await run();
const secs = ((performance.now() - t0) / 1000).toFixed(1);
// The centre patch's mean colour (cells 6..9 of 16 both ways), in 0-255 levels.
const patch = (g) => {
  const t = g?.grab?.thumb; if (!t) return null;
  const c = [0, 0, 0];
  for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) for (let j = 0; j < 3; j++) c[j] += t[(y * 16 + x) * 3 + j] / 16;
  return c.map((v) => +v.toFixed(1));
};
const off = (p, colour) => (p ? Math.max(...p.map((v, j) => Math.abs(v - 255 * colour[j]))) : NaN);
const apart = (a, b) => (a && b ? Math.max(...a.map((v, j) => Math.abs(v - b[j]))) : NaN);
const show = (p) => (p ? `(${p.join(', ')})` : 'nothing');
const fr = (tag) => r.grabs[tag]?.film;

const control = patch(r.grabs.control), first = patch(r.grabs.first), again = patch(r.grabs.again), blue = patch(r.grabs.cap), after = patch(r.grabs.after);
const farFromAll = control && [GREEN, YELLOW, BLUE].every((c) => off(control, c) > APART);
line(fr('control')?.drawn === 0 && fr('control')?.named === 3 && fr('control')?.skippedOff === 3 && farFromAll,
  `the control, frames named with the desk's film off: ${fr('control')?.named ?? '?'} named, ${fr('control')?.drawn ?? '?'} drawn (bar 0), ${fr('control')?.skippedOff ?? '?'} let go as film-off (bar 3, not counted as drops); the patch is the liquid's ${show(control)}, ${[GREEN, YELLOW, BLUE].map((c) => off(control, c).toFixed(0)).join(', ')} levels from the film's three colours (bar > ${APART} each)`);
line(off(first, GREEN) <= FILM_BAR && apart(first, control) > APART,
  `the film on, a green surface named each frame: the patch reads ${show(first)}, ${off(first, GREEN).toFixed(1)} levels from green (bar ≤ ${FILM_BAR}) and ${apart(first, control).toFixed(0)} from the control (bar > ${APART})`);
line(off(again, YELLOW) <= FILM_BAR && apart(again, first) > APART,
  `the same surface decoded into again, yellow: the patch follows to ${show(again)}, ${off(again, YELLOW).toFixed(1)} levels from yellow (bar ≤ ${FILM_BAR}), ${apart(again, first).toFixed(0)} from the green frame (bar > ${APART})`);
const s0 = fr('steady0'), s1 = fr('steady1'), sk = fr('skip');
const dDrawn = s1 && s0 ? s1.drawn - s0.drawn : NaN, dSkip = s1 && s0 ? s1.skipped - s0.skipped : NaN;
line(dDrawn === STEADY && dSkip === 0 && s1?.blitFailed === 0 && sk && sk.skipped - s1.skipped === 1,
  `a film running, a frame named each draw: ${dDrawn} of ${STEADY} drawn where the blit landed, ${dSkip} dropped (bar 0), ${s1?.blitFailed ?? '?'} blits failed (bar 0); two named before one draw drop ${sk && s1 ? sk.skipped - s1.skipped : '?'} (bar 1, the count sees a drop); frame age named to drawn: mean ${sk?.ageMean ?? '?'} ms, most ${sk?.ageMax ?? '?'} ms`);
const cp = fr('cap'), nw = fr('newest'), od = fr('oldest');
// Surface 7 was held before the walk, so the walk's CAP + PAST imports push out PAST + 1.
const made = cp && sk ? cp.imports - sk.imports : NaN, dropped = cp && sk ? cp.evicted - sk.evicted : NaN;
line(cp && cp.cap === CAP && cp.held === CAP && made === CAP + PAST && dropped === PAST + 1 && off(blue, CYAN) <= FILM_BAR && apart(blue, patch(r.grabs.skip)) > APART,
  `${CAP + PAST} surfaces past the cache: ${cp?.held ?? '?'} imports held (bar = the helper's cap ${cp?.cap ?? '?'} = ${CAP}), ${made} made, ${dropped} dropped (bar ${PAST + 1}); the last draws ${show(blue)}, ${off(blue, CYAN).toFixed(1)} levels from its cyan (bar ≤ ${FILM_BAR})`);
line(nw && od && nw.imports === cp.imports && od.imports === cp.imports + 1 && od.held === CAP,
  `the oldest went, not the newest: the newest but one named again made ${nw && cp ? nw.imports - cp.imports : '?'} imports (bar 0), the first named again made ${od && nw ? od.imports - nw.imports : '?'} (bar 1), ${od?.held ?? '?'} held after (bar ${CAP})`);
const fa = fr('after'), lost = r.marks.lost;
line(lost?.newDrawn >= 6 && fa?.reimports >= 1 && off(after, GREEN) <= FILM_BAR,
  `the device lost while the film plays: ${lost?.newDrawn ?? 0} frames drawn on the new device (bar ≥ 6) after ${lost?.waited ?? '?'} asked in ${lost?.secs?.toFixed(1) ?? '?'} s; the surface imported again ${fa?.reimports ?? '?'} time(s) (bar ≥ 1); the patch reads ${show(after)}, ${off(after, GREEN).toFixed(1)} levels from green (bar ≤ ${FILM_BAR})`);
const bad = r.faults.filter((m) => !(m.type === 'fault' && m.kind === 'deviceLost'));
line(r.code === 0 && fa && bad.length === 0 && !fa.lastError && fa.blitFailed === 0 && fa.refused === 0,
  `no fault but the loss asked for: ${bad.length}${bad.length ? `: ${JSON.stringify(bad.slice(0, 2))}` : ''}; the helper's exit ${r.code} (bar 0); the opener's last error: ${fa ? fa.lastError ?? 'none' : 'no report'}; ${fa?.blitFailed ?? '?'} blits failed, ${fa?.refused ?? '?'} refused (bar 0 each)`);
console.log(`\n${r.frames} frames in ${secs} s; the film's counts at the end: ${JSON.stringify(fa ?? null)}`);
// A film frame is dropped when its draw is not made, so a dropped count over the bar reads against this (not a bar itself).
console.log(`the steady film's draws: ${r.steady}`);
console.log(`the run's draws: ${r.draws}`);
console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
