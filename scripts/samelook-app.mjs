#!/usr/bin/env node
/**
 * The look did not change, measured in the app (PLAN.md 46-0c-d).
 *
 *   npm run samelookapp                      this tree's app against where it left origin/main
 *   npm run samelookapp -- --ref <commit>    against another commit
 *   npm run samelookapp -- --looks classic,roy
 *   npm run samelookapp -- --self            draw even when both trees build one app (the controls)
 *   npm run samelookapp -- --selftest        the three verdicts on made-up numbers, no browser
 *
 * What was missing. `npm run samelook` is the guard every speed-up is held to,
 * and it runs the lab: the solver and the plate shader, driven by the lab's
 * own loop. The app has another loop (`src/engine/frame`), which decides how
 * many steps a frame takes, how far the dish and the gel wheel turn, what the
 * lamp and the camera do, what the song asks, and hands the plate the settings
 * after its own mapping. A speed-up there leaves the lab's program as it was,
 * so samelook compares that program with itself and is green whatever was
 * changed (46-0c-c taught it to say so). This is the same question asked of the
 * two apps.
 *
 * How. Both trees are built as they ship (`vite build`), served side by side,
 * and each app renders the first frames of the same song through its own song
 * render (`window.chromaglassRender`, `?debug`): the real frame loop, driven
 * by the frame's number and not by the clock on the wall, so a box with no GPU
 * draws the frames a fast one would. The live loop could not be compared: its
 * steps depend on how long each frame took. Chromium's software WebGPU
 * computes the same bytes for the same program, and two browsers do too, once
 * three things have settled: the page is opened on the look it is to draw
 * (`open`), every pipeline built behind the show has landed (`built`), and one
 * short render has been thrown away (a page's very first parts from the later
 * ones at the second frame, in the readback, which the live loop had begun
 * before the render took the plate).
 *
 * Then three verdicts, because ten frames is all a software GPU can draw in
 * the time a person will wait:
 *
 *   - the pictures, all ten, with samelook's own bars (scripts/samelook-bars.mjs):
 *     its bar for five steps up to the third frame, six steps in, and its bar
 *     for twenty after. The pixels are read as the film's encoder is handed
 *     them, by a hook this check puts in the page, so neither tree's code is
 *     trusted to report its own picture.
 *
 *   - the numbers the frame is drawn from (`FrameDigest`, src/sim/frameTypes.ts):
 *     the clocks, the steps, the dish's angle, the gel wheel, the lamp, the
 *     rock, the phrase, the shot. A loop that turns the dish three percent
 *     slower draws the same ten frames to the eye and another show after a
 *     minute, so each number must follow its twin within one percent of how
 *     far it travels. What the plate answers (the readback) is left out: the
 *     pictures judge that, and an honest rounding moves it.
 *
 *   - the settings the plate is handed, each frame, after the song and the
 *     patches have had their say: a mapping that hands one setting on changed
 *     names it, before it has had the time to show.
 *
 * And the controls, every run, on this tree's app: a second browser, and the
 * same page again, must draw the same bytes; a setting a rounding apart must
 * reach the loop and pass all three verdicts; the flow half as fast must fail
 * on that setting alone and on the pictures, and the picture at half its
 * pixels on the pictures; the loop at half its pace and at 29 frames a second
 * for 30 (three percent more show in each frame) must fail on the numbers.
 * Each page must have been served its own tree's files. Two trees that build
 * one app leave nothing to compare, and the run says so and ends with its own
 * exit code, 3, neither green nor red.
 *
 * What it does not see. Anything only the live app does: the governor that
 * lowers the quality when frames are late, pacing by the wall clock, the desks,
 * the phone, hands on the plate, the room's camera, and a frame drawn while its
 * pipelines are still being built. A look it does not draw, and what no look it
 * draws uses: the close-up shot, the magnet, a second plate and its folds,
 * Evolve, the lamp's rock, the mirror, moiré and cut gels (`--looks` takes any
 * look that has them). A clock the digest does not carry (the moiré's, the
 * lumia's, the shutters', the flow rate) is judged by its pictures alone, and a
 * small error of pace there is too small for ten frames. And the whole display:
 * the pages draw with the one compiled for their look, because the other is
 * past what software WebGPU builds. Nor what builds up over minutes. A count
 * of dice thrown that changes fails even when the picture is the same: another
 * throw means another show later, so say why. It compares one build of each
 * tree, so it is a guard on the look and not a measure of the speed
 * (`npm run stages` and `npm run bench` are those).
 *
 * It is not `npm run sameapp`, which is the owner's Mac's nightly report: the
 * live app, on a real GPU, main against a branch, wide tolerances on readings
 * that never repeat, and never a gate. Nor does it draw in CI: it takes about
 * a quarter of an hour and is asked by whoever builds the speed-up. Its
 * `--selftest` runs with the node harnesses.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BAR, FIRST, MID, compare, px, stats } from './samelook-bars.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, fallback) => {
  const i = process.argv.lastIndexOf(`--${name}`);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
};
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
let failed = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};

/*
  Thirty frames a second is two solver steps a frame, so the third frame has
  six steps in it and the tenth twenty. A picture is square because the bars'
  picture statistics are, and 192 on a side because a software GPU takes 6.5
  seconds over a frame at 256 and 4.5 at 192.
*/
const FPS = 30, FRAMES = 10, GRID = 128, RENDER = 192;
/** The frame a short render ends on: six steps in, held to the bar for five. Every later one is held to the bar for twenty. */
const OPENS = 3;
const AT = Array.from({ length: FRAMES }, (_, i) => ({ frame: i + 1, steps: i < OPENS ? FIRST : MID }));

/*
  The numbers' bar: one percent of how far a number travels over the render,
  or of its size when it stands still. How far, and not how large, because a
  clock that starts at a thousand seconds and runs three percent slow is one
  part in a hundred thousand off its own size.
*/
const DRIFT = 0.01;
/** Two numbers closer than this are the same one: what is left of a sum that should be nought has no size to be a percent of. */
const NOUGHT = 1e-9;
/** What the plate answers, not what it was asked; and the settings' hash, which a new setting moves by existing (`handed` reads the settings themselves). */
const ANSWERS = /^(meanDensity|rb[A-Z]\w*|settings)$/;
/** Fewer numbers than this in common is a digest that was gutted, not a comparison. */
const ENOUGH = 20;

/** The names a frame's record holds, an object inside it (a map of settings) taken as more names. */
const named = (d, under = '') => Object.entries(d ?? {}).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
  ? named(v, `${under}${k}.`) : [[`${under}${k}`, v]]));
/** A value's parts, so each has its own bar: a list, or a list the digest wrote as text ("0.5,0.5,1"). */
const parts = (v) => {
  if (Array.isArray(v)) return v.flatMap((x) => parts(x && typeof x === 'object' && !Array.isArray(x) ? JSON.stringify(x) : x));
  if (typeof v !== 'string' || !v.includes(',') || v.startsWith('{')) return [v];
  return v.split(',').map((p) => (p !== '' && Number.isFinite(Number(p)) ? Number(p) : p));
};
/** Whether two values are written alike: as many parts, and a list in both or in neither. A magnet's place that became 'none' is not. */
const alike = (v, w) => parts(v).length === parts(w).length
  && (Array.isArray(v) || (typeof v === 'string' && v.includes(','))) === (Array.isArray(w) || (typeof w === 'string' && w.includes(',')));

/**
 * Every number of `b`'s frames against its twin in `a`'s, `a` the tree that is
 * the reference. A name `b` lost fails: nothing says any more what it did. A
 * name only `b` has is a new one, and is said but not judged.
 */
export function follow(a, b, { leave = ANSWERS, enough = ENOUGH, what = 'numbers' } = {}) {
  const [A, B] = [a, b].map((l) => (l ?? []).map((d) => new Map(named(d).filter(([k]) => !leave.test(k)))));
  if (!A.length || A.length !== B.length) return { ok: false, off: [], moving: [], still: [], text: `${A.length} frames of ${what} against ${B.length}` };
  const names = (l) => [...new Set(l.flatMap((d) => [...d.keys()]))];
  const na = names(A), nb = names(B), added = nb.filter((k) => !na.includes(k));
  const off = [], moving = [], still = [];
  let both = 0;
  for (const k of na) {
    if (!nb.includes(k)) { off.push({ k, at: 0, worst: Infinity, was: A[0].get(k), is: 'gone' }); continue; }
    both++;
    const reform = A.findIndex((d, i) => d.has(k) !== B[i].has(k) || !alike(d.get(k), B[i].get(k)));
    if (reform >= 0) { off.push({ k, at: reform, worst: Infinity, was: A[reform].get(k), is: B[reform].get(k) }); continue; }
    const pa = A.map((d) => parts(d.get(k))), pb = B.map((d) => parts(d.get(k)));
    // A list that grows and shrinks over the frames, alike in both trees, is compared as far as each frame has it.
    const wide = Math.max(...pa.map((l) => l.length));
    let moved = false;
    for (let c = 0; c < wide; c++) {
      const va = pa.map((l) => l[c]), vb = pb.map((l) => l[c]);
      let worst = 0, at = -1;
      if ([...va, ...vb].every((v) => typeof v === 'number' && Number.isFinite(v))) {
        const size = Math.max(...va.map(Math.abs), ...vb.map(Math.abs));
        const went = Math.max(Math.max(...va) - Math.min(...va), Math.max(...vb) - Math.min(...vb));
        // A number that moved by less than a millionth of itself stood still, and is held to its size.
        const scale = went > size * 1e-6 ? went : size;
        if (scale === went && went > NOUGHT) moved = true;
        va.forEach((v, i) => { const d = Math.abs(v - vb[i]), part = d > NOUGHT ? d / scale : 0; if (part > worst) worst = part; if (part > DRIFT && at < 0) at = i; });
      } else {
        at = va.findIndex((v, i) => !Object.is(v, vb[i]));
        if (at >= 0) worst = Infinity;
        if (va.some((v) => !Object.is(v, va[0]))) moved = true;
      }
      if (at >= 0) off.push({ k: wide > 1 ? `${k}.${c}` : k, at, worst, was: va[at], is: vb[at] });
    }
    (moved ? moving : still).push(k);
  }
  off.sort((x, y) => x.at - y.at || y.worst - x.worst);
  const ok = off.length === 0 && both >= enough;
  return { ok, off, moving, still, text: `${both} ${what} over ${A.length} frames, ${moving.length} of them moving${off.length
    ? `, ${off.length} apart: ${off.slice(0, 5).map((o) => `${o.k} at frame ${o.at + 1} ${o.was} / ${o.is}${Number.isFinite(o.worst) ? ` (${(o.worst * 100).toFixed(1)} % at worst)` : ''}`).join('; ')}${off.length > 5 ? '; …' : ''}`
    : `, all within ${DRIFT * 100} %`}${both < enough ? `, fewer than the ${enough} it takes` : ''}${added.length ? ` (new in this tree, not judged: ${added.slice(0, 5).join(', ')}${added.length > 5 ? ', …' : ''})` : ''}` };
}
/** The settings the loop had by the time it drew each frame, after its own mapping, the same way. A frame whose settings were not read is short of all of them. */
const handed = (a, b) => follow(a.settings, b.settings, { leave: /^$/, what: 'settings' });

/** The pictures of `b` against `a`'s, by samelook's bars; and as many different ones, so a frame drawn twice is seen however little a frame moves. */
export function pictures(a, b) {
  const rows = AT.map(({ frame, steps }) => {
    const [p, q] = [a, b].map((r) => r.shots.find((s) => s.frame === frame));
    if (!p || !q) return { frame, ok: false, share: NaN, far: NaN, text: `frame ${frame}: not drawn` };
    const c = compare({ ...p, steps }, { ...q, steps });
    return { ...c, frame, text: `frame ${frame}: ${c.text}` };
  });
  const [ka, kb] = [a, b].map((r) => new Set(r.shots.map((s) => s.rgba)).size);
  const said = rows.filter((r) => !r.ok).slice(0, 4), shown = said.length ? said : rows.filter((r) => r.frame === OPENS || r.frame === FRAMES);
  return { ok: rows.every((r) => r.ok) && ka === kb, measured: rows.every((r) => r.kind),
    text: `${shown.map((r) => `${r.text}${r.ok ? '' : ' ✗'}`).join('; ')}${rows.filter((r) => !r.ok).length > 4 ? '; …' : ''}; ${ka === kb ? ka : `${ka} against ${kb} ✗`} different of ${FRAMES}` };
}

/** Byte for byte the same, pictures and numbers and settings, over the first `n` frames. */
const identical = (a, b, n = FRAMES) => [a, b].every((r) => r.shots.length === n && r.digests.length === n && r.settings.length === n)
  && a.shots.every((s, i) => s.rgba === b.shots[i].rgba) && JSON.stringify([a.digests, a.settings]) === JSON.stringify([b.digests, b.settings]);
/** A render as far as a short one goes, to hold one against. */
const opening = (r) => ({ shots: r.shots.slice(0, OPENS), digests: r.digests.slice(0, OPENS), settings: r.settings.slice(0, OPENS) });

/** Both verdicts on answers that are known, in node: what a pull request's CI runs. */
function selftest() {
  const run = (edit = {}, extra = 24) => Array.from({ length: FRAMES }, (_, i) => ({
    ...Object.fromEntries(Array.from({ length: extra }, (_, k) => [`steady${k}`, k])),
    showNow: 5000 + i / 30, angle: i * 0.002, canvas: '256x256', shot: `0.5,0.5,${1 + i * 0.01}`, magnetHand: 'none', harmony: '0.1,0.2,0.3', residue: i * 1e-17,
    meanDensity: 0.4 + i * 0.01, rbA: 0.2, settings: 'abc', ...Object.fromEntries(Object.entries(edit).map(([k, f]) => [k, f(i)])),
  }));
  const base = run();
  const says = (name, edit, ok, names = []) => {
    const r = follow(base, run(edit));
    check(`the numbers: ${name} ${ok ? 'pass' : 'fail'}`, r.ok === ok && names.every((n) => r.off.some((o) => o.k === n)) && r.off.length === names.length, r.text);
  };
  says('the same ones', {}, true);
  says('a rounding apart', { angle: (i) => i * 0.002 * (1 + 1e-6) }, true);
  says('a plate that answered otherwise', { meanDensity: () => 0.9, rbA: () => 0, settings: () => 'def' }, true);
  says('a dish turning three percent slow', { angle: (i) => i * 0.00194 }, false, ['angle']);
  says('a clock three percent slow, five thousand seconds in', { showNow: (i) => 5000 + i * 0.97 / 30 }, false, ['showNow']);
  says('a dish that stopped', { angle: () => 0 }, false, ['angle']);
  says('a still number that moved two percent', { steady20: () => 20.4 }, false, ['steady20']);
  says('a camera on another zoom', { shot: (i) => `0.5,0.5,${1 + i * 0.012}` }, false, ['shot.2']);
  says('a magnet that appeared', { magnetHand: (i) => (i > 4 ? '0.5,0.5,2' : 'none') }, false, ['magnetHand']);
  says('a number that became nothing', { angle: () => null }, false, ['angle']);
  says('a magnet there all along', { magnetHand: () => '0.5,0.5,2' }, false, ['magnetHand']);
  says('a chord that emptied', { harmony: () => '' }, false, ['harmony']);
  says('a chord with a note more', { harmony: () => '0.1,0.2,0.3,0.4' }, false, ['harmony']);
  says('the last digit of a sum that should be nought', { residue: (i) => i * -3e-17 }, true);
  says('a nought that became a thousandth', { residue: () => 0.001 }, false, ['residue']);
  const back = follow(run({ magnetHand: () => '0.5,0.5,2' }), base);
  check('the numbers: a magnet that is gone fail', !back.ok && back.off.length === 1 && back.off[0].k === 'magnetHand', back.text);
  const without = (key) => run().map((d) => { const { [key]: _, ...rest } = d; return rest; });
  for (const key of ['steady3', 'angle']) {
    const lost = follow(base, without(key)), won = follow(without(key), base);
    check(`the numbers: ${key} lost by this tree fails`, !lost.ok && lost.off.length === 1 && lost.off[0].k === key, lost.text);
    check(`the numbers: ${key} new in this tree is named and passes`, won.ok && won.text.includes(`new in this tree, not judged: ${key}`), won.text);
  }
  const set = (edit = {}) => ({ settings: Array.from({ length: FRAMES }, (_, i) => ({ ...Object.fromEntries(Array.from({ length: 24 }, (_, k) => [`s${k}`, k])),
    advection: 0.45, zoom: 1 + i * 0.01, inks: ['#ff0000', '#00ff00'], drive: { bass: 0.5 }, on: true, ...edit })) });
  for (const [name, edit, ok, key] of [['the same ones', {}, true], ['a rounding apart', { advection: 0.45004 }, true], ['a new one', { fresh: 1 }, true],
    ['the flow three percent slower', { advection: 0.4365 }, false, 'advection'], ['one ink another', { inks: ['#ff0000', '#00ff01'] }, false, 'inks.1'],
    ['an ink more', { inks: ['#ff0000', '#00ff00', '#0000ff'] }, false, 'inks'], ['a switch thrown', { on: false }, false, 'on'], ['one inside another', { drive: { bass: 0.52 } }, false, 'drive.bass']]) {
    const r = handed(set(), set(edit));
    check(`the settings: ${name} ${ok ? 'pass' : 'fail'}`, r.ok === ok && (ok ? r.off.length === 0 : r.off.length === 1 && r.off[0].k === key), r.text);
  }
  check('the settings: never read fail', !handed(set(), { settings: Array(FRAMES).fill(null) }).ok && !handed({ settings: [] }, { settings: [] }).ok);
  const gutted = run().map(({ angle, showNow }) => ({ angle, showNow }));
  check('the numbers: a digest with almost none left fails', !follow(base, gutted).ok && !follow(gutted, gutted).ok, follow(base, gutted).text.slice(0, 120));
  check('the numbers: none at all, or a frame short, fail', !follow([], []).ok && !follow(base, base.slice(1)).ok && !follow(undefined, undefined).ok);

  const N = 64;
  const drawn = (f = (v) => v, size = N) => ({ shots: AT.map(({ frame }) => {
    const b = Buffer.alloc(size * size * 4, 255);
    // A corner that counts the frames, so no two are the same picture.
    for (let i = 0; i < size * size; i++) { const v = i === 0 ? 100 + frame : f(Math.round(127 + 90 * Math.sin((i % size) / size * 40) * Math.cos(Math.floor(i / size) / size * 28)), i); b[i * 4] = v; b[i * 4 + 1] = v; b[i * 4 + 2] = 255 - v; }
    return { frame, size, rgba: b.toString('base64') };
  }) });
  const one = drawn();
  const sees = (name, other, ok) => { const r = pictures(one, other); check(`the pictures: ${name} ${ok ? 'pass' : 'fail'}`, r.ok === ok, r.text); };
  sees('the same ones', drawn(), true);
  sees('two levels off everywhere', drawn((v) => v + 2), true);
  sees('three levels off everywhere', drawn((v) => v + 3), false);
  sees('one pixel in a thousand turned over', drawn((v, i) => (i % 1000 === 7 ? 255 - v : v)), false);
  sees('drawn at half the pixels', drawn(undefined, N / 2), false);
  sees('one never drawn', { shots: one.shots.slice(0, 1) }, false);
  sees('one between them turned over', { shots: one.shots.map((s) => (s.frame === 6 ? { ...s, rgba: drawn((v) => 255 - v).shots[5].rgba } : s)) }, false);
  sees('one drawn twice, too alike for the bars', { shots: one.shots.map((s) => (s.frame === 7 ? { ...s, rgba: one.shots[5].rgba } : s)) }, false);
}

if (process.argv.includes('--selftest')) {
  selftest();
  console.log(failed ? `\n${failed} checks failed` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
}

// Software WebGPU that presents, whatever the caller's shell says: the page is the app, not the lab. Set before the
// module that reads it is loaded.
process.env.PW_WEBGPU ??= '1';
process.env.PW_PRESENT ??= '1';
const { chromium } = await import('playwright');
const { build: esbuild } = await import('esbuild');
const { launchChromium, port, untilServing } = await import('./chromium.mjs');
const PORT_THEN = port(4957), PORT_NOW = port(4958);

/*
  Classic (dye on water, the opening look), Oil and Water (the second phase and
  its own film) and Roy (a print drawn at the pixel, where a difference shows
  first). Three and not samelook's six: what is asked here is the loop's work,
  which every look shares, and a look costs three minutes: most of it
  is waiting for the app to finish building behind the show (`built`).
*/
const LOOKS = arg('looks', 'classic,oil-and-water,roy').split(',').map((l) => l.trim()).filter(Boolean);
/** Numbers that must be seen to move somewhere in the three looks above: one that stands still in both trees is guarded by nothing. */
const MOVERS = ['simTime', 'solverSteps', 'angle', 'spin', 'rockX', 'lampX', 'gel', 'kaleido', 'lfo1', 'phraseDrive', 'kicks'];

/** The looks a tree has. The page lays an id it does not know by doing nothing, and would be compared on the look before it. */
async function looksOf(tree) {
  const { outputFiles } = await esbuild({ entryPoints: [join(tree, 'src/presets.ts')], bundle: true, format: 'esm', write: false, logLevel: 'error' });
  const { PRESETS } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  return PRESETS.map((p) => p.id);
}

const started = Date.now();
const at = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
const kids = [], browsers = [];

/** The tree's app as it ships, and what it is made of: each script's name and hash. */
function build(tree, out) {
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, [join(tree, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'],
      { cwd: tree, stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => {
      if (code !== 0) return no(new Error(`vite build of ${tree} exited ${code}`));
      const files = readdirSync(join(out, 'assets')).filter((f) => f.endsWith('.js'));
      ok(Object.fromEntries(files.sort().map((f) => [f, sha(readFileSync(join(out, 'assets', f)))])));
    });
  });
}
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

async function serve(tree, out, at) {
  const child = spawn(process.execPath, [join(tree, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', out, '--port', String(at), '--strictPort'], { cwd: tree, stdio: 'ignore' });
  kids.push(child);
  await untilServing(at, { child });
}

/**
 * One browser on one tree's app, opened on the look it is to draw.
 *
 * On the look, and a browser each, not one page laid with one look after
 * another. The app draws a look with a display compiled for the look it
 * opened on, and builds the whole one, every look's effects in it, behind the
 * show for whatever comes next (src/gpu/displayLean.ts). Opened on Classic
 * and laid with Roy, the page drew Roy's first frames without the effects
 * Classic's display leaves out, then swapped to the whole one wherever in the
 * render that landed (after two to eight frames, never the same twice), and
 * on software WebGPU the swap ended the run: the whole display is past what
 * SwiftShader builds, and its GPU process went down on the first draw with it
 * (exit 11, four runs in four, 2026-12-25; PLAN.md 19ak-49 is the same
 * crash in the lab).
 */
async function open(name, at, look) {
  const browser = await launchChromium(chromium, { present: true });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const served = {}, errors = [], reading = [];
  page.on('response', (r) => {
    const f = /\/assets\/([^/?]+\.js)$/.exec(new URL(r.url()).pathname)?.[1];
    if (f) reading.push(r.body().then((b) => { served[f] = sha(b); }, () => { served[f] = 'unread'; }));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((wanted) => {
    /*
      The film's encoder is handed each finished frame, and here is where it is
      copied, before anything is compressed. Only the frames that are compared
      are kept. `count` starts again with each render (below).
    */
    const encode = VideoEncoder.prototype.encode;
    window.__cgSameLook = { count: 0, kept: [] };
    VideoEncoder.prototype.encode = function (frame, ...rest) {
      const s = window.__cgSameLook, n = ++s.count;
      if (wanted.includes(n)) {
        const copy = frame.clone(), w = copy.displayWidth, h = copy.displayHeight, bytes = new Uint8Array(w * h * 4);
        s.kept.push(copy.copyTo(bytes, { format: 'RGBA' }).then(() => {
          copy.close();
          let text = '';
          for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return { frame: n, size: w, square: w === h, rgba: btoa(text) };
        }));
      }
      return encode.call(this, frame, ...rest);
    };
    /*
      A live plate waits for its GPU. A page that is not rendering goes on
      playing, and on software WebGPU it hands over frames twenty times faster
      than they are drawn: seventeen seconds between two renders left 628
      pieces of work in the queue, at four a second, and the next render stood
      behind them for minutes with nothing drawn (2026-12-25). So the page's
      own frames are called when the queue is empty, never before; and one a
      second while the page is still building (`built`), which has nothing to
      show and wants the processor. A render draws in its own loop and is not
      slowed.
    */
    window.__cgRest = 0;
    const queues = [], device = GPUAdapter.prototype.requestDevice, next = window.requestAnimationFrame, drop = window.cancelAnimationFrame, dropped = new Set();
    GPUAdapter.prototype.requestDevice = async function (...a) { const d = await device.apply(this, a); queues.push(d.queue); return d; };
    window.cancelAnimationFrame = (id) => { dropped.add(id); drop.call(window, id); };
    window.requestAnimationFrame = (call) => {
      const id = next.call(window, async () => {
        await Promise.all(queues.map((q) => q.onSubmittedWorkDone().catch(() => {})));
        if (window.__cgRest) await new Promise((go) => setTimeout(go, window.__cgRest));
        if (!dropped.delete(id)) call(performance.now());
      });
      return id;
    };
    /*
      The digest carries its settings as a hash: enough to say they differ, not
      which nor by how much, and a tree with one setting more has another hash.
      The loop writes them out to take it (src/engine/frame/present.ts), so the
      writing is overheard here and each frame's hash finds its own text again.
      Only a render's are kept.
    */
    const write = JSON.stringify;
    window.__cgSettings = null;
    JSON.stringify = function (what, ...rest) {
      const text = write.call(JSON, what, ...rest);
      if (window.__cgSettings && !rest.length && typeof what?.advection === 'number' && typeof what.simResolution === 'number') {
        let h = 0x811c9dc5;
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
        window.__cgSettings.set((h >>> 0).toString(16), text);
      }
      return text;
    };
  }, AT.map((a) => a.frame));
  // A step is a sixtieth of a second and a frame is exactly its steps (scripts/frame.mjs, `engineQuery`); the rung is
  // held, so the governor of a slow page never lowers the quality it is about to be compared at. The grid is asked for in
  // the address and not only with each look (`lay`): a page that opened on its own 512 took ten minutes over one look.
  await page.goto(`http://localhost:${at}/?debug&gpu=mid&tier=local&look=${look}&seed=7&dpr=0.25&steps=60&lockstep=1&rung=0&sim=${GRID}`);
  await page.waitForFunction(() => /WebGPU/.test(window.chromaglassDebug?.()?.engine ?? '') && window.chromaglassDebug().frames > 1 && window.chromaglassRender && window.chromaglassApplyPreset, null, { timeout: 300_000 });
  return { name, page, errors, close: () => browser.close(), served: async () => { await Promise.all(reading); return served; } };
}

/** A render that never ends says so, and how far it got, in place of a check that never answers. */
async function inTime(tab, frames, fps, render) {
  const given = 60 + frames * 40;
  let late;
  const alarm = new Promise((_, fail) => {
    late = setTimeout(async () => {
      const seen = await tab.page.evaluate(() => `${window.__cgSameLook.count} drawn, the page ${document.visibilityState}`).catch((e) => e.message);
      fail(new Error(`${tab.name}: ${frames} frames at ${fps} a second took over ${given} seconds (${seen})`));
    }, given * 1000);
  });
  try { return await Promise.race([render, alarm]); } finally { clearTimeout(late); }
}

/** Seconds between the song's kicks. The render draws a third of a second, and a kick at nought has no rise before it to be heard by: half a second apart, the loop would draw all ten frames without one. */
const KICK = 0.12;
/**
 * Until the plate has been handed the settings the page now has. They reach the
 * loop on a live frame (src/engine/frame/fold.ts), and a render keeps the ones
 * the last live frame left: asked in the same breath as a change, it drew all
 * its frames with the settings from before it, the flow halved or not
 * (2026-12-25). Three frames, since one may have begun already and the page
 * hears of a change a frame late.
 */
async function taken(tab) {
  const from = await tab.page.evaluate(() => window.chromaglassDebug().riding.frames);
  await tab.page.waitForFunction((from) => window.chromaglassDebug().riding.frames >= from + 3, from, { timeout: 120_000, polling: 50 });
}
/** The app's first `frames` frames of the check's song. */
async function render(tab, { frames = FRAMES, fps = FPS, size = RENDER } = {}) {
  await taken(tab);
  const r = await inTime(tab, frames, fps, tab.page.evaluate(async ({ frames, fps, size, KICK }) => {
    const rate = 48000, n = rate * 2, song = new ArrayBuffer(44 + n * 4), v = new DataView(song);
    const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      const b = (i / rate) % KICK, q = Math.round(26000 * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-b * 30)) * b) * Math.exp(-b * 9));
      v.setInt16(44 + i * 4, q, true); v.setInt16(46 + i * 4, q, true);
    }
    window.__cgSameLook.count = 0; window.__cgSameLook.kept = []; window.__cgSettings = new Map();
    const r = await window.chromaglassRender({ song, width: size, height: size, fps, seed: 7, maxFrames: frames });
    const digests = r.frameDigests ?? [], settings = digests.map((d) => JSON.parse(window.__cgSettings.get(d.settings) ?? 'null'));
    window.__cgSettings = null;
    return { phase: r.phase, message: r.message, digests, settings, drawn: window.__cgSameLook.count, shots: await Promise.all(window.__cgSameLook.kept) };
  }, { frames, fps, size, KICK }));
  if (r.drawn !== frames || !r.shots.every((x) => x.square && x.size === size)) {
    throw new Error(`${tab.name}: asked for ${frames} frames at ${size}², the encoder was handed ${r.drawn} (${r.phase} ${r.message ?? ''}) ${tab.errors.slice(0, 2).join('; ')}`);
  }
  return r;
}

/**
 * Until the app has every pipeline it builds behind the show. While one is
 * missing the plate draws without what needs it (the glints, the satellites,
 * the whole display), so the same ten frames change on the frame each lands:
 * two renders of one tree were 0.11 % of pixels apart, and the third and the
 * fourth were the same to the byte (2026-12-25).
 */
async function built(tab, look) {
  await tab.page.evaluate(() => { window.__cgRest = 1000; });
  await tab.page.waitForFunction(() => {
    const p = window.chromaglassDebug().pipelines().progress;
    return p.some((x) => x.stage === 'later') && p.every((x) => x.done);
  }, null, { timeout: 600_000, polling: 500 }).catch(async (e) => {
    const p = await tab.page.evaluate(() => JSON.stringify(window.chromaglassDebug().pipelines().progress)).catch((x) => x.message);
    throw new Error(`${tab.name}, ${look}: the pipelines behind the show never ended (${e.message.split('\n')[0]}; ${p.slice(0, 300)})`);
  });
  await tab.page.evaluate(() => { window.__cgRest = 0; });
}
/** A look put on the plate, at the check's grid, and its first render thrown away. */
async function lay(tab, look, change = {}) {
  await tab.page.evaluate(({ look, GRID }) => {
    window.chromaglassApplyPreset(look);
    window.chromaglassSettings({ simResolution: GRID });
  }, { look, GRID });
  await turn(tab, change);
  await built(tab, look);
  await render(tab, { frames: 2 }).catch((e) => { throw new Error(`${look}, warming: ${e.message}`); });
}
/** Settings multiplied, through the app's own hook; answers what they were, to be put back. */
const turn = (tab, change) => tab.page.evaluate((change) => {
  const now = window.chromaglassSettings(), was = {}, next = {};
  for (const [k, by] of Object.entries(change)) {
    if (!(now[k] > 0)) throw new Error(`the look has no ${k} to turn (${now[k]})`);
    was[k] = now[k]; next[k] = now[k] * by;
  }
  if (Object.keys(next).length) window.chromaglassSettings(next);
  return was;
}, change);
/** A render with one thing changed in the settings, and the settings put back. */
async function turned(tab, change) {
  const was = await turn(tab, change);
  const r = await render(tab);
  await tab.page.evaluate((was) => { window.chromaglassSettings(was); }, was);
  return r;
}

if (!LOOKS.length) throw new Error('--looks names no look');
const ref = git('rev-parse', arg('ref', null) ?? git('merge-base', 'HEAD', 'origin/main'));
console.log(`samelookapp: this tree's app (${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain', '--untracked-files=no') ? ', with changes' : ''}) against ${ref.slice(0, 9)}, ${LOOKS.join(', ')}, ${FRAMES} frames of a song at ${FPS} a second, ${GRID}² stepped, drawn at ${RENDER}`);
/** The servers and the other tree's checkout go however the run ends: a stopped one leaves neither behind. */
let tidied = false;
function tidy() {
  if (tidied) return;
  tidied = true;
  for (const k of kids) k.kill();
  try { git('worktree', 'remove', '--force', dir); } catch { /* removed with the folder below */ }
  rmSync(work, { recursive: true, force: true });
  git('worktree', 'prune');
}
process.on('exit', tidy);
for (const how of ['SIGINT', 'SIGTERM']) process.on(how, () => process.exit(1));

let oneProgram = false;
/** The exit of a run that had nothing to compare: neither green nor a look that changed. */
const NOTHING = 3;
const work = mkdtempSync(join(tmpdir(), 'samelook-app-')), dir = join(work, 'ref'), outThen = join(work, 'then'), outNow = join(work, 'now');
try {
  git('worktree', 'add', '--quiet', '--detach', dir, ref);
  if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  for (const [tree, ids] of [['the other tree', await looksOf(dir)], ['this tree', await looksOf(ROOT)]]) {
    const lost = LOOKS.filter((l) => !ids.includes(l));
    if (lost.length) throw new Error(`${tree} has no look called ${lost.join(', ')}; it has ${ids.join(', ')}`);
  }
  const [builtThen, builtNow] = await Promise.all([build(dir, outThen), build(ROOT, outNow)]);
  /*
    One program, and nothing to compare: said before the time is spent, and answered with its own exit, so it is never read as a look that
    held. (An edit under `src/gpu` never lands here, not even a comment's: the
    app carries a hash of that folder's text, vite.config.ts.) `--self` draws
    it anyway, for whoever wants the controls.
  */
  oneProgram = JSON.stringify(builtThen) === JSON.stringify(builtNow);
  if (oneProgram && !process.argv.includes('--self')) throw Object.assign(new Error('both trees build the same app: nothing that changed reaches it, and nothing was compared (`-- --self` runs the controls all the same)'), { nothing: true });
  await Promise.all([serve(dir, outThen, PORT_THEN), serve(ROOT, outNow, PORT_NOW)]);

  // The two trees side by side, a look at a time.
  const show = async (name, port) => {
    const got = {}, tabs = [];
    let tab;
    for (const look of LOOKS) {
      if (tab) await tab.close();
      tab = await open(name, port, look);
      await lay(tab, look);
      got[look] = await render(tab);
      tabs.push(tab);
      console.log(`  ${at()}: ${name} drew ${look}`);
    }
    return { got, tabs, tab };
  };
  const [shownThen, shownNow] = await Promise.all([show('the other tree', PORT_THEN), show('this tree', PORT_NOW)]);
  const then = shownThen.got, now = shownNow.got, tabNow = shownNow.tab;
  await shownThen.tab.close();

  /*
    The controls, all on this tree's app: a second browser that has seen
    nothing but the first look, and this tree's own page on its last one.
  */
  const first = LOOKS[0], last = LOOKS.at(-1);
  const roundOff = { advection: 1 + 1e-4 };
  /** One render after another, each named as it ends, so a slow run can be seen to move. */
  const inTurn = async (look, renders) => {
    const got = {};
    for (const [name, draw] of Object.entries(renders)) { got[name] = await draw(); console.log(`  ${at()}: control on ${look}, ${name}`); }
    return got;
  };
  /*
    One browser at a time. A page that is not rendering plays its live plate,
    and on a software GPU that is every core it can have, however it waits for
    its queue. (The two trees above are the exception: both are building or
    rendering, so neither waits long.)
  */
  const c2 = await inTurn(last, {
    again: () => render(tabNow),
    round: () => turned(tabNow, roundOff),
    slow: () => turned(tabNow, { advection: 0.5 }),
    // The clocks part on the second frame, and the page is back or not by the third: no need of ten.
    pace: () => render(tabNow, { frames: OPENS, fps: FPS * 2 }),
    three: () => render(tabNow, { frames: OPENS, fps: FPS - 1 }),
    back: () => render(tabNow, { frames: OPENS }),
  });
  await tabNow.close();
  const second = await open('a second browser', PORT_NOW, first);
  await lay(second, first);
  const c1 = await inTurn(first, {
    again: () => render(second),
    round: () => turned(second, roundOff),
    slow: () => turned(second, { advection: 0.5 }),
    half: () => render(second, { size: RENDER / 2 }),
  });

  // The controls first: a comparison is only as good as what it can tell apart.
  const servedBy = (tabs) => Promise.all(tabs.map((t) => t.served()));
  const servedThen = await servedBy(shownThen.tabs), servedNow = await servedBy([...shownNow.tabs, second]);
  /** A page's scripts that are not its tree's, or could not be read; and the page's own first script, if it was never served. */
  const strays = (whose, served, built, out) => [
    ...Object.keys(served).filter((f) => served[f] !== built[f]).map((f) => `${whose} ran ${f}${served[f] === 'unread' ? ', which could not be read' : ''}`),
    ...[...readFileSync(join(out, 'index.html'), 'utf8').matchAll(/<script[^>]+src="[^"]*\/assets\/([^"]+\.js)"/g)].map((m) => m[1]).concat([null])
      .filter((f, i, all) => (f ? !served[f] : all.length === 1)).map((f) => (f ? `${whose} never loaded ${f}` : `${whose} names no script of its own`)),
  ];
  const wrong = [...servedThen.flatMap((x) => strays('a page of the other tree', x, builtThen, outThen)), ...servedNow.flatMap((x) => strays('a page of this tree', x, builtNow, outNow))];
  const apart = Object.keys(servedNow[0]).filter((f) => builtThen[f] !== servedNow[0][f]);
  check('control: each page ran its own tree\'s app (every script it was served is the one that tree builds)',
    wrong.length === 0, wrong.join('; ') || `${servedThen.length} pages of the other tree and ${servedNow.length} of this one, ${Object.keys(servedNow[0]).length} scripts each, ${apart.length} of them not the other tree's`);
  const N = now[first], L = now[last];
  check(`control: ${first} in a second browser is the same, byte for byte, pictures and numbers`, identical(N, c1.again), `${pictures(N, c1.again).text}; ${follow(N.digests, c1.again.digests).text}`);
  check(`control: ${last} again in the same page is the same, byte for byte, and so are its first frames after the controls below`, identical(L, c2.again) && identical(opening(L), c2.back, OPENS), `${pictures(L, c2.again).text}; after, ${follow(opening(L).digests, c2.back.digests).text}`);
  for (const [look, was, r] of [[first, N, c1.round], [last, L, c2.round]]) {
    const p = pictures(was, r), n = follow(was.digests, r.digests), h = handed(was, r);
    // And it has to have been there: a turn that never reached the loop passes for a rounding too.
    const by = r.settings[0]?.advection / was.settings[0]?.advection - 1;
    check(`control: a change the size of a rounding (the advection one part in ten thousand off) reaches the loop and passes all three on ${look}`,
      Math.abs(by - 1e-4) < 1e-6 && p.ok && n.ok && h.ok, `advection ${was.settings[0]?.advection} to ${r.settings[0]?.advection}; ${p.text}; ${n.text}; ${h.text}`);
  }
  for (const [look, was, r] of [[first, N, c1.slow], [last, L, c2.slow]]) {
    const h = handed(was, r);
    check(`control: the flow half as fast fails on the settings, and on that one alone (${look})`, h.off.length === 1 && h.off[0].k === 'advection', h.text);
  }
  // A control is caught only by a verdict that was measured: a render that came back short fails its bars too.
  for (const [name, was, r] of [[`the flow half as fast (${first})`, N, c1.slow], [`the flow half as fast (${last})`, L, c2.slow], [`the picture at half its pixels, scaled up (${first})`, N, c1.half]]) {
    const p = pictures(was, r);
    check(`control: ${name} fails on the pictures`, p.measured && !p.ok, p.text);
  }
  for (const [name, r, must] of [['the loop at half its pace', c2.pace, 'simTime'], ['the loop three percent off its pace (29 frames a second for 30)', c2.three, 'simTime']]) {
    const n = follow(opening(L).digests, r.digests);
    check(`control: ${name} fails on the numbers (${last})`, n.off.some((o) => o.k === must), n.text);
  }

  // Then the change.
  const stirred = new Set(), stood = new Set();
  for (const look of LOOKS) {
    const p = pictures(then[look], now[look]), n = follow(then[look].digests, now[look].digests), h = handed(then[look], now[look]);
    n.moving.forEach((k) => stirred.add(k)); n.still.forEach((k) => stood.add(k));
    check(`${look}: the same ten pictures (past 2 of 255 at most ${BAR.share[FIRST] * 100} % and ${BAR.share[MID] * 100} % from the fourth, past 24 at most ${BAR.far * 100} %)`, p.ok, p.text);
    check(`${look}: and drawn from the same numbers (each within ${DRIFT * 100} % of how far it goes)`, n.ok, n.text);
    check(`${look}: and handed the same settings, frame by frame`, h.ok, h.text);
    /* A look drawn blank, or a loop that stands still, in both trees would pass the two above. */
    const detail = now[look].shots.map((s) => stats(px(s), s.size).detail), d = now[look].digests;
    const moved = compare({ ...now[look].shots[OPENS - 1], steps: FIRST }, { ...now[look].shots.at(-1), steps: FIRST });
    check(`${look}: and it is a picture that moves, on the grid that was asked, and hears the song (detail above 0.5, some pixels moved, a kick counted)`,
      detail.every((v) => v > 0.5) && moved.share > 0 && d.every((f) => f.grid === GRID) && d.at(-1).solverSteps - d[0].solverSteps === 2 * (FRAMES - 1) && d.at(-1).kicks > d[0].kicks,
      `detail ${Math.min(...detail).toFixed(2)} and up; ${(moved.share * 100).toFixed(1)} % of pixels moved from the third frame to the last; ${d.at(-1).kicks - d[0].kicks} kicks; grid ${d[0]?.grid}, ${d.at(-1).solverSteps - d[0].solverSteps} steps from the first frame to the last; the numbers that moved: ${n.moving.join(', ')}`);
  }
  const still = [...stood].filter((k) => !stirred.has(k)).sort();
  if (!process.argv.includes('--looks')) {
    const stuck = MOVERS.filter((k) => !stirred.has(k));
    check('the clock, the dish, the rock, the lamp, the gel, the mirror, the phrase and the kicks each move in one of these looks, so their pace is guarded', stuck.length === 0, stuck.length ? `still in every one: ${stuck.join(', ')}` : MOVERS.join(', '));
  }
  console.log(`  (still in every look here, so held to their size and not their pace: ${still.join(', ')})`);
  const errors = [...shownNow.tabs, second].flatMap((t) => t.errors);
  check('nothing was thrown in this tree\'s pages', errors.length === 0, errors.slice(0, 3).join('; '));
  console.log(`  (${at()} in all)`);
} catch (e) {
  if (!e.nothing) throw e;
  console.log(`\nnothing was compared: ${e.message}`);
  process.exitCode = NOTHING;
} finally {
  await Promise.allSettled(browsers.map((b) => b.close()));
  tidy();
}
if (process.exitCode === NOTHING) process.exit(NOTHING);
console.log(failed ? `\n${failed} checks failed` : `\nall checks passed${oneProgram ? ', on one app against itself: this says nothing about any change' : ''}`);
process.exit(failed ? 1 : 0);
