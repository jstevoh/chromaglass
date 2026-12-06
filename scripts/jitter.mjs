#!/usr/bin/env node
/**
 * The jitter run: the launch measure for "no jitter" (PLAN.md 47p-7c, launch
 * tier V1). Each look filmed through the app's own Record button and every
 * frame of the take read for repeated, skipped and missing frames with
 * reelreader's frame-cadence read (0.3.7, R-166).
 *
 *   npm run jitter                                 the six looks the soak covers, 60 s each, on the Mac
 *   npm run jitter -- --looks classic,lava-lamp --seconds 30
 *   npm run jitter -- --control                    the recorder's control alone: planted misses found (the check)
 *   npm run jitter -- --out ~/cg-scratch/jitter-1  where the table and the takes go
 *   npm run jitter -- --no-build                   the looks on the dist/ already built
 *
 * On the Air, under the film lock (it holds the GPU for about two minutes a look):
 *
 *   node ~/cg-scratch/bin/maclock.mjs run --label jitter -- npm run jitter
 *
 * Why a new run, when `npm run smooth` and `npm run stutter` exist. Those read
 * the page's own clock (requestAnimationFrame stamps, the solver's two-step
 * frames): what the app thinks it drew. Nothing read what was seen. The
 * reelreader reads at 4 to 10 pictures a second could not see a 16 ms hitch
 * (the 0.3.5 findings, 2026-12-05), so "no jitter", the first launch need
 * (PLAN "Launch focus", V1), had no measure on the picture itself. This reads
 * the picture: the Record button's take (the plate alone, as the owner
 * records it, `scripts/recorder.mjs`), every frame, as a viewer gets it.
 *
 * What each row says (the sums and the bar are `scripts/jittermarks.mjs`, with
 * the reasons for each, and its known answers are `npm run jittermarks`):
 *
 *   hitches/min   the take's repeated, skipped and missing frames a minute,
 *                 after the recorder's first instant, a skip closing a gap
 *                 folded into it (one miss, one hitch);
 *   worst         the longest, in ms past one refresh, and where;
 *   clock         how even the take's frame clock is (interval CV);
 *   page missed   refreshes the page's own requestAnimationFrame missed in
 *                 the same seconds: when the take's hitches match these, the
 *                 page (the app or the browser) missed its refresh; when the
 *                 page is on time and the take still hitches, the picture
 *                 stepped unevenly (the step clock) or the recorder dropped it;
 *   two-step      frames the step clock gave two or more steps, and of those
 *                 the late ones (after a long frame), as `npm run stutter`
 *                 counts them, over the take.
 *
 * And the control. Before the looks, in the same browser, a 2D canvas the size
 * of the take draws a moving gradient every refresh and is recorded the same
 * way (the app's codec, 60 fps): its hitches a minute are the browser's and
 * the recorder's floor, which a look is held to plus the bar. A second
 * control take leaves out three planted refreshes, at known times; the read
 * must find each, within three refreshes of where it was planted, or nothing
 * the table says can be trusted. `--control` runs only those two and is the
 * check (`tools` shard, on the Mac), since a cloud box's Chromium has a
 * recorder but no real GPU, and CI's Linux shards have Chromium or ffmpeg,
 * never both.
 *
 * It measures and does not gate: like `npm run smooth`, a look over the bar is
 * a row marked over, never a red CI. Writes `<out>/jitter.md` and
 * `<out>/jitter.json`; the takes are kept beside them (`--no-keep` drops them).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cadenceRead } from 'reelreader/scripts/watchcadence.mjs';
import { findFfmpeg } from 'reelreader/scripts/watch.mjs';
import { launchChromium, port } from './chromium.mjs';
import { engineQuery } from './frame.mjs';
import { AUTOPLAY, withBand, recordTake, untilRunning } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';
import { JITTER, dropsOf, rafMisses, verdict } from './jittermarks.mjs';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = name => argv.includes(`--${name}`);
const CONTROL_ONLY = has('control');
const SECONDS = Number(arg('seconds', 60));
const CONTROL_SECONDS = Number(arg('control-seconds', CONTROL_ONLY ? 12 : 30));
const LOOKS = arg('looks', 'classic,soap-film,oil-and-water,chemical-clock,lava-lamp,ferro-paint').split(',').map(s => s.trim()).filter(Boolean);
const VIEW = { width: 1440, height: 900 };
/*
  ffmpeg as reelreader finds it: $FFMPEG, the PATH, then the static build the
  imageio-ffmpeg wheel ships. GitHub's macOS image has no ffmpeg on the PATH,
  and the tools shard installs that wheel for this read and loopseam's
  (checks.yml, "ffmpeg, to watch a take"); a bare 'ffmpeg' here exited 2 on
  it in 0 s on every main deploy from #1279 on (PLAN 19ak-39a).
*/
const FF = findFfmpeg();
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'tree'; } })();
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'chromaglass-films', 'jitter', `${new Date().toISOString().slice(0, 10)}-${sha}`)));
// Headed on the Mac: a headless Chromium paces requestAnimationFrame by its
// own timer, not the display's refresh, and the display is what is judged.
const HEADED = process.platform === 'darwin' ? !has('headless') : has('headed');
fs.mkdirSync(OUT, { recursive: true });

if (!FF) { console.error('no ffmpeg ($FFMPEG, the PATH or imageio-ffmpeg): the read decodes every frame with it'); process.exit(2); }

const n1 = v => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(1));
const readTake = async file => {
  try { return await cadenceRead({ ff: FF, seek: ['-i', file] }); }
  catch (e) { return { error: String(e.message ?? e).split('\n')[0] }; }
};

/**
 * The control: a 2D canvas the take's size, a moving gradient drawn every
 * refresh (but at `plant` seconds, where one refresh is left undrawn), recorded
 * at 60 fps in the app's codec. Resolves to the take's file and where each
 * miss was planted, in seconds from the recorder's first frame.
 */
async function controlTake(browser, name, plant = []) {
  const page = await browser.newPage({ viewport: VIEW });
  try {
    await page.setContent('<body style="margin:0;background:#000"></body>');
    const got = await page.evaluate(async ({ seconds, plant, w, h }) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.appendChild(c);
      const g = c.getContext('2d');
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(c.captureStream(60), { mimeType: mime, videoBitsPerSecond: 12e6 });
      const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const band = Math.round(w / 4);
      const tile = document.createElement('canvas'); tile.width = band; tile.height = 1;
      const tg = tile.getContext('2d'), gr = tg.createLinearGradient(0, 0, band, 0);
      gr.addColorStop(0, '#f80'); gr.addColorStop(0.5, '#08f'); gr.addColorStop(1, '#f80');
      tg.fillStyle = gr; tg.fillRect(0, 0, band, 1);
      const paint = g.createPattern(tile, 'repeat');
      const planted = [], todo = [...plant];
      let first = null;
      const draw = now => {
        if (first === null) first = now;
        const t = (now - first) / 1000;
        if (todo.length && t >= todo[0]) { planted.push(t); todo.shift(); }
        else {
          // A band of colour a quarter of the width wide, repeating, slid
          // 2 px a refresh: the picture moves the same step every frame and
          // never jumps (the first version slid one bar across and wrapped it
          // back every 8 s, which read as a 140 ms skip in every control take
          // and was the whole of its "floor": the review of #1279).
          const x = (t * 120) % band;
          g.setTransform(1, 0, 0, 1, x - band, 0);
          g.fillStyle = paint; g.fillRect(0, 0, w + band, h);
          g.setTransform(1, 0, 0, 1, 0, 0);
        }
        if (t < seconds) requestAnimationFrame(draw); else rec.stop();
      };
      rec.start(1000); requestAnimationFrame(draw);
      await new Promise(r => { rec.onstop = r; });
      const buf = new Uint8Array(await new Blob(chunks).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), mime, planted };
    }, { seconds: CONTROL_SECONDS, plant, w: VIEW.width, h: VIEW.height });
    const file = path.join(OUT, `control-${name}.webm`);
    fs.writeFileSync(file, Buffer.from(got.b64, 'base64'));
    return { file, mime: got.mime, planted: got.planted };
  } finally { await page.close(); }
}

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
const browser = await launchChromium(chromium, { args: [AUTOPLAY], headless: !HEADED });
const report = { sha, at: new Date().toISOString(), headed: HEADED, platform: `${process.platform} ${os.arch()}`, bar: JITTER, seconds: SECONDS, control: null, planted: null, looks: [] };
let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

let stop = () => {};
try {
  // The control, clean: the floor.
  const clean = await controlTake(browser, 'clean');
  const cleanRead = await readTake(clean.file);
  const floor = dropsOf(cleanRead);
  report.control = { mime: clean.mime, read: cleanRead, drops: floor };
  console.log(`control, ${CONTROL_SECONDS} s of a ${VIEW.width}×${VIEW.height} canvas drawn every refresh (${clean.mime}): ${floor ? `${n1(floor.perMin)} hitches/min, worst ${n1(floor.worstMs)} ms, clock ${n1((floor.intervalCV ?? NaN) * 100)}%` : `not read: ${cleanRead?.error}`}`);

  // The control with three refreshes left undrawn: each must be found.
  const at = [0.25, 0.5, 0.75].map(f => +(CONTROL_SECONDS * f).toFixed(2));
  const planted = await controlTake(browser, 'planted', at);
  const plantedDrops = dropsOf(await readTake(planted.file));
  report.planted = { at: planted.planted, drops: plantedDrops };
  line(planted.planted.length === 3, 'three refreshes were left undrawn in the control', planted.planted.map(t => `${t.toFixed(3)} s`).join(', '));
  // Found means the miss as the recorder writes it: a gap in the clock of
  // about one refresh (8 to 34 ms), within three refreshes of where it was
  // planted. Any hitch near the time would let a jump in the control's own
  // picture stand in for the read (the review of #1279 made the old control
  // pass with nothing planted).
  const tol = 3 / 60;
  const isMiss = h => h.kind === 'gap' && h.ms >= 8 && h.ms <= JITTER.worstMs;
  for (const t of planted.planted) {
    const hit = plantedDrops?.hitches.find(h => Math.abs(h.t - t) <= tol && isMiss(h));
    line(!!hit, `the read finds the miss planted at ${t.toFixed(2)} s: a one-refresh gap within ${(tol * 1000).toFixed(0)} ms`, hit ? `${hit.kind} at ${hit.t.toFixed(3)} s, ${n1(hit.ms)} ms${hit.folded ? ', a skip folded in' : ''}` : `found ${plantedDrops?.hitches.map(h => `${h.kind} ${h.t.toFixed(3)}`).join(', ') || 'nothing'}`);
    const stray = floor?.hitches.find(h => Math.abs(h.t - t) <= tol);
    line(floor && !stray, `and the clean take has nothing at ${t.toFixed(2)} s`, stray ? `${stray.kind} at ${stray.t.toFixed(3)} s` : floor ? 'nothing' : 'not read');
  }
  // The clean control must be clean before it serves as a floor: the floor
  // is what a look's rate is excused by (verdict caps the excuse at
  // JITTER.floorMax too, so a recorder that drops frames cannot pass looks).
  // Counted, not rated: in a 12 s control one dropped frame is 5 a minute, so
  // the clean take may drop one, or floorMax a minute over a longer take.
  const allowed = floor ? Math.max(1, Math.floor(JITTER.floorMax * floor.seconds / 60)) : 0;
  line(!!floor && floor.count <= allowed && floor.worstMs <= JITTER.worstMs,
    `the clean control is clean: at most ${allowed} hitch${allowed > 1 ? 'es' : ''} in its ${CONTROL_SECONDS} s, none over ${JITTER.worstMs} ms (this machine's recorder can be trusted)`,
    floor ? `${floor.count} (${n1(floor.perMin)}/min), worst ${n1(floor.worstMs)} ms` : `not read: ${cleanRead?.error}`);
  if (CONTROL_ONLY) {
    if (!has('keep')) for (const f of [clean.file, planted.file]) fs.rmSync(f, { force: true });
  } else {
    // The looks play the built app, as `npm run smooth` does (its npm script builds first).
    if (!has('no-build')) execSync('npm run build', { stdio: 'inherit' });
    const PORT = port(4368, 'JITTER_PORT');
    ({ stop } = await startPreviewServer(PORT));
    for (const look of LOOKS) {
      const row = { look, problems: [] };
      report.looks.push(row);
      const take = path.join(OUT, `${look}.webm`);
      const context = await browser.newContext({ viewport: VIEW, acceptDownloads: true });
      try {
        const page = await context.newPage();
        page.on('pageerror', e => row.problems.push(`page error: ${e.message.slice(0, 120)}`));
        await withBand(page);
        await page.addInitScript(() => {
          window.__cgRafStamps = [];
          const raf = window.requestAnimationFrame.bind(window);
          const tick = t => { window.__cgRafStamps.push(t); raf(tick); };
          raf(tick);
        });
        await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${encodeURIComponent(look)}&seed=1${engineQuery()}`, { waitUntil: 'load' });
        await page.waitForTimeout(9000);
        const running = await untilRunning(page);
        const gpu = await page.evaluate(() => window.chromaglassDebug?.()?.webgpu ?? null);
        row.gpu = gpu?.label ?? null;
        if (!gpu || gpu.fallback || /swiftshader/i.test(gpu.label ?? '')) row.problems.push(`no hardware WebGPU (${gpu?.label ?? 'none'}): the numbers are a software plate's`);
        if (!running.ok) row.problems.push('the show never ran steadily');
        const counters = () => page.evaluate(() => { const s = window.chromaglassDebug?.()?.solver?.(); return s ? { frames: [...s.stepFrames], late: s.lateStepFrames } : null; });
        const before = await counters();
        const got = await recordTake(page, SECONDS, take);
        const after = await counters();
        if (!got.ok) row.problems.push(got.reason);
        const origin = await page.evaluate(() => performance.timeOrigin);
        const stamps = await page.evaluate(() => window.__cgRafStamps.splice(0));
        row.page = rafMisses(stamps, got.t0 - origin + JITTER.start * 1000, got.t0 - origin + SECONDS * 1000);
        if (before && after) {
          const d = after.frames.map((v, i) => v - (before.frames[i] ?? 0));
          row.steps = { frames: d, twoStep: (d[2] ?? 0) + (d[3] ?? 0), late: after.late - before.late };
        }
      } catch (e) {
        row.problems.push(`take failed: ${String(e.message).split('\n')[0]}`);
      } finally { await context.close(); }
      if (fs.existsSync(take)) {
        row.read = await readTake(take);
        row.drops = dropsOf(row.read);
        row.verdict = verdict(row.drops, floor);
        if (has('no-keep')) fs.rmSync(take, { force: true });
      }
      const d = row.drops;
      console.log(`${row.verdict?.pass ? 'ok  ' : 'over'} ${look}: ${d ? `${n1(d.perMin)} hitches/min${d.estimated ? ' (estimated)' : ''}, worst ${n1(d.worstMs)} ms${d.worst ? ` at ${d.worst.t.toFixed(2)} s (${d.worst.kind})` : ''}, clock ${n1((d.intervalCV ?? NaN) * 100)}%` : 'not read'}; page missed ${row.page ? `${row.page.missed} at ${n1(row.page.hz)} Hz` : '–'}; two-step ${row.steps ? `${row.steps.twoStep} (${row.steps.late} late)` : '–'}${row.problems.length ? ` — ${row.problems.join('; ')}` : ''}`);
      writeTable();
    }
  }
} finally {
  await browser.close();
  stop();
  writeTable();
}

function writeTable() {
  const f = report.control?.drops;
  const rows = report.looks.map(r => {
    const d = r.drops;
    return `| ${r.look} | ${r.verdict ? (r.verdict.pass ? 'under' : '**over**') : '–'} | ${d ? n1(d.perMin) : '–'} | ${d?.worst ? `${n1(d.worstMs)} ms at ${d.worst.t.toFixed(1)} s (${d.worst.kind})` : '–'} | ${d ? `${n1((d.intervalCV ?? NaN) * 100)}%` : '–'} | ${r.page ? `${r.page.missed} (${n1(r.page.hz)} Hz)` : '–'} | ${r.steps ? `${r.steps.twoStep} (${r.steps.late} late)` : '–'} | ${r.problems.join('; ')} |`;
  });
  const md = [
    `# Jitter, ${report.at.slice(0, 16).replace('T', ' ')} UTC, ${sha}`,
    '',
    `${report.platform}, Chromium ${report.headed ? 'headed' : 'headless'}, ${SECONDS} s a look through the Record button, read frame by frame with reelreader's frame cadence (\`scripts/jitter.mjs\`). Bar: at most ${JITTER.hitchesPerMin} hitch a minute above the control, none over ${JITTER.worstMs} ms, clock within ${JITTER.intervalCV * 100}% (\`scripts/jittermarks.mjs\`).`,
    '',
    `Control (a 2D canvas drawn every refresh, recorded the same way): ${f ? `${n1(f.perMin)} hitches/min, worst ${n1(f.worstMs)} ms` : 'not read'}. Planted misses found: ${report.planted ? `${report.planted.at.filter(t => report.planted.drops?.hitches.some(h => Math.abs(h.t - t) <= 0.05)).length} of ${report.planted.at.length}` : '–'}.`,
    '',
    '| look | bar | hitches/min | worst | clock | page missed | two-step (late) | problems |',
    '|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'jitter.md'), md);
  fs.writeFileSync(path.join(OUT, 'jitter.json'), JSON.stringify(report, null, 1) + '\n');
}

console.log(`\n${path.join(OUT, 'jitter.md')}`);
if (failed) console.log(`${failed} FAILED: the read cannot be trusted on this machine's takes`);
process.exit(failed ? 1 : 0);
