#!/usr/bin/env node
/**
 * The look did not change, measured in the app (PLAN.md 46-0c-d).
 *
 *   npm run samelookapp                      this tree's app against where it left origin/main
 *   npm run samelookapp -- --ref <commit>    against another commit
 *   npm run samelookapp -- --looks classic,roy
 *   npm run samelookapp -- --selftest        the two verdicts on made-up numbers, no browser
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
 * computes the same bytes for the same program, and two browsers side by side
 * do too, once each has drawn a short render first: a page's very first render
 * parts from the later ones at the second frame (in the readback, which the
 * live loop had begun before the render took the plate), so every look is
 * warmed with two frames that are thrown away.
 *
 * Then two verdicts, because ten frames is all a software GPU can draw in the
 * time a person will wait:
 *
 *   - the pictures, with samelook's own bars (scripts/samelook-bars.mjs), after
 *     six solver steps (its bar for five) and after twenty. The pixels are
 *     read as the film's encoder is handed them, by a hook this check puts in
 *     the page, so neither tree's code is trusted to report its own picture.
 *
 *   - the numbers the frame is drawn from (`FrameDigest`, src/sim/frameTypes.ts):
 *     the clocks, the steps, the dish's angle, the gel wheel, the lamp, the
 *     rock, the phrase, the shot. A loop that turns the dish three percent
 *     slower draws the same ten frames to the eye and another show after a
 *     minute, so each number must follow its twin within one percent of how
 *     far it travels. What the plate answers (the readback) is left out: the
 *     pictures judge that, and an honest rounding moves it.
 *
 * And the controls, every run, on this tree's app: a second browser, and the
 * same page again, must draw the same bytes; the settings a rounding apart must
 * pass both verdicts; the flow half as fast and the picture at half its pixels
 * must fail on the pictures; the loop at half its pace and at 29 frames a
 * second for 30 (three percent more show in each frame) must fail on the
 * numbers. Each page must have been served its own tree's files.
 *
 * What it does not see: anything only the live app does (the governor that
 * lowers the quality when frames are late, pacing by the wall clock, the
 * desks, the phone), a look it does not draw, and what builds up over minutes.
 * And it compares one build of each tree, so it is a guard on the look, not a
 * measure of the speed (`npm run stages` and `npm run perf` are those).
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
const AT = [{ frame: 3, steps: FIRST }, { frame: 10, steps: MID }];

/*
  The numbers' bar: one percent of how far a number travels over the render,
  or of its size when it stands still. How far, and not how large, because a
  clock that starts at a thousand seconds and runs three percent slow is one
  part in a hundred thousand off its own size.
*/
const DRIFT = 0.01;
/** What the plate answers, not what it was asked; and the settings' hash, which a new setting moves by existing. */
const ANSWERS = /^(meanDensity|rb[A-Z]\w*|settings)$/;
/** Fewer numbers than this in common is a digest that was gutted, not a comparison. */
const ENOUGH = 20;

/** A digest's fields, with a list written as text ("0.5,0.5,1") taken apart, so each part has its own bar. */
const flat = (d) => Object.fromEntries(Object.entries(d ?? {}).filter(([k]) => !ANSWERS.test(k)).flatMap(([k, v]) => {
  if (typeof v !== 'string' || !v.includes(',')) return [[k, v]];
  return v.split(',').map((p, i) => [`${k}.${i}`, p !== '' && Number.isFinite(Number(p)) ? Number(p) : p]);
}));

/** Every number of `b`'s frames against its twin in `a`'s. */
export function follow(a, b) {
  const A = (a ?? []).map(flat), B = (b ?? []).map(flat);
  if (!A.length || A.length !== B.length) return { ok: false, off: [], text: `${A.length} frames of numbers against ${B.length}` };
  const names = (l) => new Set(l.flatMap((d) => Object.keys(d)));
  const na = names(A), nb = names(B), both = [...na].filter((k) => nb.has(k));
  const alone = [...[...na].filter((k) => !nb.has(k)), ...[...nb].filter((k) => !na.has(k))];
  const off = [], moving = [];
  for (const k of both) {
    const va = A.map((d) => d[k]), vb = B.map((d) => d[k]);
    let worst = 0, at = -1;
    if ([...va, ...vb].every((v) => typeof v === 'number' && Number.isFinite(v))) {
      const size = Math.max(...va.map(Math.abs), ...vb.map(Math.abs));
      const went = Math.max(Math.max(...va) - Math.min(...va), Math.max(...vb) - Math.min(...vb));
      // A number that moved by less than a millionth of itself stood still, and is held to its size.
      const scale = went > size * 1e-6 ? went : size;
      if (scale === went && went) moving.push(k);
      va.forEach((v, i) => { const d = scale ? Math.abs(v - vb[i]) / scale : 0; if (d > worst) worst = d; if (d > DRIFT && at < 0) at = i; });
    } else {
      at = va.findIndex((v, i) => !Object.is(v, vb[i]));
      if (at >= 0) worst = Infinity;
    }
    if (at >= 0) off.push({ k, at, worst, was: va[at], is: vb[at] });
  }
  off.sort((x, y) => x.at - y.at || y.worst - x.worst);
  const ok = off.length === 0 && both.length >= ENOUGH;
  return { ok, off, moving, text: `${both.length} numbers over ${A.length} frames, ${moving.length} of them moving${off.length
    ? `, ${off.length} apart: ${off.slice(0, 5).map((o) => `${o.k} at frame ${o.at + 1} ${o.was} / ${o.is}${Number.isFinite(o.worst) ? ` (${(o.worst * 100).toFixed(1)} % at worst)` : ''}`).join('; ')}${off.length > 5 ? '; …' : ''}`
    : `, all within ${DRIFT * 100} %`}${both.length < ENOUGH ? `, fewer than the ${ENOUGH} it takes` : ''}${alone.length ? ` (in one tree only: ${alone.slice(0, 5).join(', ')}${alone.length > 5 ? ', …' : ''})` : ''}` };
}

/** The pictures of `b` against `a`'s, by samelook's bars. */
export function pictures(a, b) {
  const rows = AT.map(({ frame, steps }) => {
    const [p, q] = [a, b].map((r) => r.shots.find((s) => s.frame === frame));
    if (!p || !q) return { ok: false, share: NaN, far: NaN, text: `frame ${frame}: not drawn` };
    const c = compare({ ...p, steps }, { ...q, steps });
    return { ...c, text: `frame ${frame}: ${c.text}` };
  });
  return { ok: rows.every((r) => r.ok), measured: rows.every((r) => r.kind), text: rows.map((r) => `${r.text}${r.ok ? '' : ' ✗'}`).join('; ') };
}

/** Byte for byte the same, pictures and numbers, over the first `n` of the frames that are judged. */
const identical = (a, b, n = AT.length) => a.shots.length === n && b.shots.length === n
  && a.shots.every((s, i) => s.rgba === b.shots[i].rgba) && a.digests.length === AT[n - 1].frame && JSON.stringify(a.digests) === JSON.stringify(b.digests);
/** A render as far as the first frame that is judged, to hold a short one against. */
const opening = (r) => ({ shots: r.shots.slice(0, 1), digests: r.digests.slice(0, AT[0].frame) });

/** Both verdicts on answers that are known, in node: what a pull request's CI runs. */
function selftest() {
  const run = (edit = {}, extra = 24) => Array.from({ length: FRAMES }, (_, i) => ({
    ...Object.fromEntries(Array.from({ length: extra }, (_, k) => [`steady${k}`, k])),
    showNow: 5000 + i / 30, angle: i * 0.002, canvas: '256x256', shot: `0.5,0.5,${1 + i * 0.01}`, magnetHand: 'none',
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
  const gone = follow(base, run().map(({ steady3: _, ...d }) => d));
  check('the numbers: one that only one tree keeps is named and does not fail', gone.ok && /in one tree only: steady3/.test(gone.text), gone.text);
  const gutted = run().map(({ angle, showNow }) => ({ angle, showNow }));
  check('the numbers: a digest with almost none left fails', !follow(base, gutted).ok && !follow(gutted, gutted).ok, follow(base, gutted).text.slice(0, 120));
  check('the numbers: none at all, or a frame short, fail', !follow([], []).ok && !follow(base, base.slice(1)).ok && !follow(undefined, undefined).ok);

  const N = 64;
  const drawn = (f = (v) => v, size = N) => ({ shots: AT.map(({ frame }) => {
    const b = Buffer.alloc(size * size * 4, 255);
    for (let i = 0; i < size * size; i++) { const v = f(Math.round(127 + 90 * Math.sin((i % size) / size * 40) * Math.cos(Math.floor(i / size) / size * 28)), i); b[i * 4] = v; b[i * 4 + 1] = v; b[i * 4 + 2] = 255 - v; }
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
const { launchChromium, port, untilServing } = await import('./chromium.mjs');
const PORT_THEN = port(4957), PORT_NOW = port(4958);

/*
  Classic (dye on water, the opening look), Oil and Water (the second phase and
  its own film) and Roy (a print drawn at the pixel, where a difference shows
  first). Three and not samelook's six: what is asked here is the loop's work,
  which every look shares, and a look costs two minutes.
*/
const LOOKS = arg('looks', 'classic,oil-and-water,roy').split(',');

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

/** One browser on one tree's app, with a song in it and its first render thrown away. */
async function open(name, at) {
  const browser = await launchChromium(chromium, { present: true });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const served = {}, errors = [], reading = [];
  page.on('response', (r) => {
    const f = /\/assets\/([^/?]+\.js)$/.exec(new URL(r.url()).pathname)?.[1];
    if (f) reading.push(r.body().then((b) => { served[f] = sha(b); }, () => {}));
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
  }, AT.map((a) => a.frame));
  // A step is a sixtieth of a second and a frame is exactly its steps (scripts/frame.mjs, `engineQuery`); the rung is
  // held, so the governor of a slow page never lowers the quality it is about to be compared at. The grid is asked for in
  // the address and not only with each look (`lay`): a page that opened on its own 512 took ten minutes over one look.
  await page.goto(`http://localhost:${at}/?debug&gpu=mid&tier=local&look=classic&seed=7&dpr=0.25&steps=60&lockstep=1&rung=0&sim=${GRID}`);
  await page.waitForFunction(() => /WebGPU/.test(window.chromaglassDebug?.()?.engine ?? '') && window.chromaglassDebug().frames > 1 && window.chromaglassRender && window.chromaglassApplyPreset, null, { timeout: 300_000 });
  return { name, page, errors, served: async () => { await Promise.all(reading); return served; } };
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

/** The app's first `frames` frames of the check's song, a kick every half second. */
async function render(tab, { frames = FRAMES, fps = FPS, size = RENDER } = {}) {
  const r = await inTime(tab, frames, fps, tab.page.evaluate(async ({ frames, fps, size }) => {
    const rate = 48000, n = rate * 2, song = new ArrayBuffer(44 + n * 4), v = new DataView(song);
    const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      const b = (i / rate) % 0.5, q = Math.round(26000 * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-b * 30)) * b) * Math.exp(-b * 9));
      v.setInt16(44 + i * 4, q, true); v.setInt16(46 + i * 4, q, true);
    }
    window.__cgSameLook.count = 0; window.__cgSameLook.kept = [];
    const r = await window.chromaglassRender({ song, width: size, height: size, fps, seed: 7, maxFrames: frames });
    return { phase: r.phase, message: r.message, digests: r.frameDigests ?? [], drawn: window.__cgSameLook.count, shots: await Promise.all(window.__cgSameLook.kept) };
  }, { frames, fps, size }));
  if (r.drawn !== frames || !r.shots.every((x) => x.square && x.size === size)) {
    throw new Error(`${tab.name}: asked for ${frames} frames at ${size}², the encoder was handed ${r.drawn} (${r.phase} ${r.message ?? ''}) ${tab.errors.slice(0, 2).join('; ')}`);
  }
  return r;
}

/** A look put on the plate, at the check's grid, and its first render thrown away. */
async function lay(tab, look, change = {}) {
  await tab.page.evaluate(({ look, GRID }) => {
    window.chromaglassApplyPreset(look);
    window.chromaglassSettings({ simResolution: GRID });
  }, { look, GRID });
  await turn(tab, change);
  await render(tab, { frames: 2 }).catch((e) => { throw new Error(`${look}, warming: ${e.message}`); });
}
/** Settings multiplied, through the app's own hook; answers what they were, to be put back. */
const turn = (tab, change) => tab.page.evaluate((change) => {
  const now = window.chromaglassSettings(), was = {};
  for (const [k, by] of Object.entries(change)) {
    if (!(now[k] > 0)) throw new Error(`the look has no ${k} to turn (${now[k]})`);
    was[k] = now[k]; now[k] *= by;
  }
  const next = Object.fromEntries(Object.keys(was).map((k) => [k, was[k] * change[k]]));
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

const work = mkdtempSync(join(tmpdir(), 'samelook-app-')), dir = join(work, 'ref'), outThen = join(work, 'then'), outNow = join(work, 'now');
try {
  git('worktree', 'add', '--quiet', '--detach', dir, ref);
  if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  const [builtThen, builtNow] = await Promise.all([build(dir, outThen), build(ROOT, outNow)]);
  const oneProgram = JSON.stringify(builtThen) === JSON.stringify(builtNow);
  await Promise.all([serve(dir, outThen, PORT_THEN), serve(ROOT, outNow, PORT_NOW)]);

  // The two apps side by side, the same looks in the same order: a look keeps a little of the one before it.
  const [tabThen, tabNow] = await Promise.all([open('the other tree', PORT_THEN), open('this tree', PORT_NOW)]);
  const show = async (tab) => {
    const got = {};
    for (const look of LOOKS) { await lay(tab, look); got[look] = await render(tab); console.log(`  ${at()}: ${tab.name} drew ${look}`); }
    return got;
  };
  const [then, now] = await Promise.all([show(tabThen), show(tabNow)]);
  await tabThen.page.context().browser().close();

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
    and on a software GPU that is every core it can have: ten frames took 40
    seconds alone and more than 150 beside a page that was only open. (The two
    trees above are the exception: both are rendering, so neither waits long.)
  */
  const c2 = await inTurn(last, {
    again: () => render(tabNow),
    round: () => turned(tabNow, roundOff),
    slow: () => turned(tabNow, { advection: 0.5 }),
    // The clocks part on the second frame, and the page is back or not by the third: no need of ten.
    pace: () => render(tabNow, { frames: AT[0].frame, fps: FPS * 2 }),
    three: () => render(tabNow, { frames: AT[0].frame, fps: FPS - 1 }),
    back: () => render(tabNow, { frames: AT[0].frame }),
  });
  const served = await Promise.all([tabThen.served(), tabNow.served()]);
  await tabNow.page.context().browser().close();
  const second = await open('a second browser', PORT_NOW);
  await lay(second, first);
  const c1 = await inTurn(first, {
    again: () => render(second),
    round: () => turned(second, roundOff),
    slow: () => turned(second, { advection: 0.5 }),
    half: () => render(second, { size: RENDER / 2 }),
  });

  // The controls first: a comparison is only as good as what it can tell apart.
  const [servedThen, servedNow] = served;
  const strays = (served, built) => Object.keys(served).filter((f) => served[f] !== built[f]);
  const wrong = [...strays(servedThen, builtThen).map((f) => `the other tree's page ran ${f}`), ...strays(servedNow, builtNow).map((f) => `this tree's page ran ${f}`)];
  const apart = Object.keys(servedNow).filter((f) => builtThen[f] !== servedNow[f]);
  check('control: each page ran its own tree\'s app (every script it was served is the one that tree builds)',
    wrong.length === 0 && Object.keys(servedThen).length > 0 && Object.keys(servedNow).length > 0,
    wrong.join('; ') || `${Object.keys(servedThen).length} and ${Object.keys(servedNow).length} scripts, ${apart.length} of them not the other tree's`);
  const N = now[first], L = now[last];
  check(`control: ${first} in a second browser is the same, byte for byte, pictures and numbers`, identical(N, c1.again), `${pictures(N, c1.again).text}; ${follow(N.digests, c1.again.digests).text}`);
  check(`control: ${last} again in the same page is the same, byte for byte, and so are its first frames after the controls below`, identical(L, c2.again) && identical(opening(L), c2.back, 1), `${pictures(L, c2.again).text}; after, ${follow(opening(L).digests, c2.back.digests).text}`);
  for (const [look, was, r] of [[first, N, c1.round], [last, L, c2.round]]) {
    const p = pictures(was, r), n = follow(was.digests, r.digests);
    check(`control: a change the size of a rounding (the advection one part in ten thousand off) passes both on ${look}`, p.ok && n.ok, `${p.text}; ${n.text}`);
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
  for (const look of LOOKS) {
    const p = pictures(then[look], now[look]), n = follow(then[look].digests, now[look].digests);
    check(`${look}: the same pictures after six and twenty steps (past 2 of 255 at most ${BAR.share[FIRST] * 100} % and ${BAR.share[MID] * 100} %, past 24 at most ${BAR.far * 100} %)`, p.ok, p.text);
    check(`${look}: and drawn from the same numbers (each within ${DRIFT * 100} % of how far it goes)`, n.ok, n.text);
    /* A look drawn blank, or a loop that stands still, in both trees would pass the two above. */
    const detail = now[look].shots.map((s) => stats(px(s), s.size).detail), d = now[look].digests;
    const moved = compare({ ...now[look].shots[0], steps: FIRST }, { ...now[look].shots[1], steps: FIRST });
    check(`${look}: and it is a picture that moves, on the grid that was asked (detail above 0.5, some pixels moved)`,
      detail.every((v) => v > 0.5) && moved.share > 0 && d.every((f) => f.grid === GRID) && d.at(-1).solverSteps - d[0].solverSteps === 2 * (FRAMES - 1),
      `detail ${detail.map((v) => v.toFixed(2)).join(', ')}; ${(moved.share * 100).toFixed(1)} % of pixels moved between them; grid ${d[0]?.grid}, ${d.at(-1).solverSteps - d[0].solverSteps} steps from the first frame to the last; the numbers that moved: ${n.moving.join(', ')}`);
  }
  const errors = [...tabNow.errors];
  check('nothing was thrown in this tree\'s page', errors.length === 0, errors.slice(0, 3).join('; '));
  if (oneProgram) console.log('  (both trees build the same app, so the looks above are one program against itself: nothing that changed reaches it)');
  console.log(`  (${at()} in all)`);
} finally {
  await Promise.allSettled(browsers.map((b) => b.close()));
  tidy();
}
console.log(failed ? `\n${failed} checks failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
