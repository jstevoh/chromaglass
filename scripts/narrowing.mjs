#!/usr/bin/env node
/**
 * With a song playing over 3 simulated minutes, the six looks fixed for colour
 * mixing (PLAN 34a-9i, 34a-9i-2, 34a-9i-6: Cyberpunk Neon, Acid Trip, Macro
 * Bead, Stardust Collapse, Fractal Dream, Aurora Borealis) keep at least 85%
 * of their early dye coverage across the dish.
 *
 *   npm run narrowing
 *   node scripts/narrowing.mjs --only acid-trip [--secs 180] [--sim 256] [--silent] [--patch '{...}']
 *
 * Reported in PLAN 34a-9i-6: after turning off the standing stirring stick,
 * centre pull and heat lift that mixed these looks to one hue, their dye
 * coverage shrank over minutes (Acid Trip 78% → 48% in a minute; Cyberpunk
 * Neon 92% → 72% over 3 minutes with a song).
 *
 * Drives the built app through `window.chromaglassRender` (as `floodprobe.mjs`
 * does) with a deterministic 184 s synthesised club song (`arrangement.mjs`)
 * at 30 fps (60 solver steps/s) and reads the solver's own dye readback
 * (`gpu.rbDyeView`, exact same dish mask r < 0.48 and DYED = 0.1 threshold as
 * `neonmix.mjs`) at 2, 10, 30, 60, 90, 120, 150 and 180 s.
 */
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { engineQuery, isGpuEngine } from './frame.mjs';
import { AUTOPLAY, untilRunning } from './recorder.mjs';
import { arrange, SR } from './arrangement.mjs';

const ALL_LOOKS = [
  'cyberpunk',
  'acid-trip',
  'macro-bead',
  'stardust-collapse',
  'fractal-dream',
  'aurora-borealis',
];

const arg = (k, d = null) => {
  const eq = process.argv.find((a) => a.startsWith(`--${k}=`));
  if (eq) return eq.slice(k.length + 3);
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};

const ONLY = arg('only');
const LOOKS = ONLY ? ONLY.split(',').map((s) => s.trim()).filter(Boolean) : ALL_LOOKS;
const SECS = Number(arg('secs', 180));
const EARLY_S = Math.min(10, Math.max(2, Math.floor(SECS / 6)));
const SIM = arg('sim');
const SEED = Number(arg('seed', 1));
const SILENT = process.argv.includes('--silent');
const SONG_FILE = arg('song');
const PATCH = JSON.parse(arg('patch', '{}'));

const W = 320, H = 180, FPS = 30;
const DYED = 0.1;
const KEEP_COVER = 0.85;
const MIN_EARLY_COVER = 0.15;
const MIN_MOVED = 0.05;
const PORT = port(4375, 'NARROWING_PORT');

const SONG_SECTIONS = [
  { kind: 'intro', bars: 2 },
  { kind: 'verse', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'breakdown', bars: 4 },
  { kind: 'verse', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'breakdown', bars: 4 },
  { kind: 'verse', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'breakdown', bars: 4 },
  { kind: 'verse', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 12 },
];

/** Encode mono Float32 PCM (at `sr` Hz) as a 16-bit stereo WAV buffer for `chromaglassRender`. */
function buildSongWav(secs, silent, songFile) {
  if (!silent && songFile) {
    return execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-stream_loop', '-1', '-i', songFile,
      '-t', String(secs + 4), '-ar', '48000', '-ac', '2', '-f', 'wav', '-c:a', 'pcm_s16le', '-',
    ], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20 });
  }
  const totalSamples = Math.ceil((secs + 4) * SR);
  let pcm;
  if (silent) {
    pcm = new Float32Array(totalSamples);
  } else {
    const base = arrange({ bpm: 128, sections: SONG_SECTIONS, style: 'club', seed: SEED }).pcm;
    pcm = new Float32Array(totalSamples);
    for (let i = 0; i < totalSamples; i++) pcm[i] = base[i % base.length];
  }
  const dataBytes = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);        // PCM
  buf.writeUInt16LE(2, 22);        // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < totalSamples; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]));
    const q = Math.round(v * 32767);
    const o = 44 + i * 4;
    buf.writeInt16LE(q, o);
    buf.writeInt16LE(q, o + 2);
  }
  return buf;
}

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const songWav = buildSongWav(SECS, SILENT, SONG_FILE);
const targets = [...new Set([2, EARLY_S, 30, 60, 90, 120, 150, SECS].filter((t) => t <= SECS))].sort((a, b) => a - b);

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await untilServing(PORT, { child: server });

const browser = await launchChromium(chromium, { args: [AUTOPLAY] });

async function probeLook(look) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const page = await context.newPage();
    page.on('pageerror', (e) => console.log(`  [${look} pageerror]`, e.message.slice(0, 200)));
    const url = `http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=${look}&seed=${SEED}${SIM ? `&sim=${SIM}` : ''}${engineQuery()}`;
    await page.goto(url, { waitUntil: 'load' });
    let engine = null;
    for (let i = 0; i < 60 && !isGpuEngine(engine); i++) {
      await page.waitForTimeout(500);
      engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null);
    }
    if (!isGpuEngine(engine)) {
      return { look, error: `no GPU solver (${engine ?? 'none'})` };
    }
    if (!(await untilRunning(page)).ok) {
      return { look, error: 'the loop never ran steadily' };
    }
    if (Object.keys(PATCH).length) {
      await page.evaluate((p) => window.chromaglassSettings(p), PATCH);
    }
    // Hand the WAV bytes to the page in 8 MB slices (floodprobe.mjs pattern).
    await page.evaluate((n) => { window.__narrowSong = new Uint8Array(n); }, songWav.length);
    for (let at = 0; at < songWav.length; at += 8 << 20) {
      await page.evaluate(({ at, b64 }) => {
        const s = atob(b64);
        for (let i = 0; i < s.length; i++) window.__narrowSong[at + i] = s.charCodeAt(i);
      }, { at, b64: songWav.subarray(at, at + (8 << 20)).toString('base64') });
    }

    const res = await page.evaluate(async ({ w, h, fps, seed, secs, earlyS, targets, DYED }) => {
      const dbg = () => window.chromaglassDebug();
      const readPlate = (keepCells) => {
        const d = dbg();
        const f = d.fluids?.[0];
        const g = f?.gpu;
        const dye = g?.rbDyeView;
        const S = dye ? Math.round(Math.sqrt(dye.length / 4)) : 0;
        let dyed = 0, inDish = 0, sumA = 0;
        let midDyed = 0, midN = 0, outDyed = 0, outN = 0;
        let leftDyed = 0, leftN = 0, rightDyed = 0, rightN = 0;
        let topDyed = 0, topN = 0, botDyed = 0, botN = 0;
        let hc = 0, hs = 0, hw = 0;
        const cells = keepCells ? [] : null;
        for (let j = 0; j < S; j++) {
          for (let i = 0; i < S; i++) {
            const dx = (i + 0.5) / S - 0.5;
            const dy = (j + 0.5) / S - 0.5;
            const rad = Math.hypot(dx, dy);
            if (rad >= 0.48) continue;
            const k = (i + j * S) * 4;
            const r = dye[k], gg = dye[k + 1], b = dye[k + 2], a = dye[k + 3];
            inDish++;
            sumA += a;
            if (cells) cells.push(a);
            const isDyed = a > DYED;
            if (rad < 0.25) { midN++; if (isDyed) midDyed++; }
            else { outN++; if (isDyed) outDyed++; }
            if (dx < 0) { leftN++; if (isDyed) leftDyed++; } else { rightN++; if (isDyed) rightDyed++; }
            if (dy < 0) { topN++; if (isDyed) topDyed++; } else { botN++; if (isDyed) botDyed++; }
            if (!isDyed) continue;
            dyed++;
            const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), ch = mx - mn;
            if (!(ch > 1e-4)) continue;
            let hue = mx === r ? ((gg - b) / ch) % 6 : mx === gg ? (b - r) / ch + 2 : (r - gg) / ch + 4;
            hue *= Math.PI / 3;
            const wt = ch / mx;
            hc += wt * Math.cos(hue);
            hs += wt * Math.sin(hue);
            hw += wt;
          }
        }
        const R = hw > 0 ? Math.hypot(hc, hs) / hw : 1;
        const hueDeg = Math.sqrt(-2 * Math.log(Math.max(1e-9, R))) * 180 / Math.PI;
        return {
          cover: dyed / Math.max(1, inDish),
          midCover: midDyed / Math.max(1, midN),
          outerCover: outDyed / Math.max(1, outN),
          leftCover: leftDyed / Math.max(1, leftN),
          rightCover: rightDyed / Math.max(1, rightN),
          topCover: topDyed / Math.max(1, topN),
          botCover: botDyed / Math.max(1, botN),
          meanDye: sumA / Math.max(1, inDish),
          hueDeg,
          size: S,
          gpu: !!g,
          steps: f?.stepCount ?? f?.stepIndex ?? 0,
          readbacks: f?.readbacks ?? 0,
          engine: d.engine,
          cells,
        };
      };

      const maxFrames = Math.round((secs + 2) * fps);
      const beforeSteps = dbg().fluids?.[0]?.stepCount ?? dbg().fluids?.[0]?.stepIndex ?? 0;
      const job = window.chromaglassRender({
        song: window.__narrowSong.buffer,
        width: w, height: h, fps, seed, maxFrames,
        hashFrames: false, raw: true,
      });
      window.__narrowSong = null;

      let done = false;
      job.then(() => { done = true; }, () => { done = true; });
      const samples = [];
      let ti = 0;
      let started = false;
      let earlyCells = null;
      let lateCells = null;
      while (!done) {
        const f = dbg().fluids?.[0];
        const sc = f?.stepCount ?? f?.stepIndex ?? 0;
        if (!started && (sc < beforeSteps || sc <= 4)) started = true;
        if (started) {
          const t = sc / 60;
          if (ti < targets.length && t >= targets[ti]) {
            const want = targets[ti];
            while (ti < targets.length && t >= targets[ti]) ti++;
            const needCells = want === earlyS || want === secs;
            const snap = readPlate(needCells);
            if (want === earlyS) earlyCells = snap.cells;
            if (want === secs) lateCells = snap.cells;
            delete snap.cells;
            samples.push({ want, t: +t.toFixed(1), ...snap });
          }
        }
        await new Promise((r) => setTimeout(r, 15));
      }
      const r = await job;
      window.chromaglassRenderBytes = null;

      let moved = 0;
      if (earlyCells && lateCells && earlyCells.length === lateCells.length) {
        let diff = 0, laid = 0;
        for (let i = 0; i < earlyCells.length; i++) {
          diff += Math.abs(lateCells[i] - earlyCells[i]);
          laid += earlyCells[i];
        }
        moved = diff / Math.max(1e-9, laid);
      }
      return { phase: r.phase, message: r.message, samples, moved };
    }, { w: W, h: H, fps: FPS, seed: SEED, secs: SECS, earlyS: EARLY_S, targets, DYED });

    const early = res.samples.find((s) => s.want === EARLY_S) ?? res.samples[0] ?? null;
    const late = res.samples[res.samples.length - 1] ?? null;
    const afterEarly = res.samples.filter((s) => s.want >= EARLY_S);
    const minCover = afterEarly.length ? Math.min(...afterEarly.map((s) => s.cover)) : 0;
    const keptCover = early && late ? late.cover / Math.max(1e-9, early.cover) : 0;
    const keptHue = early && late ? late.hueDeg / Math.max(1e-9, early.hueDeg) : 0;
    const gpuHeld = res.samples.length > 0 && res.samples.every((s) => s.gpu);
    const sizeHeld = res.samples.length > 0 && res.samples.every((s) => s.size > 0 && s.size === res.samples[0].size);
    const steps = early && late ? late.steps - early.steps : 0;
    const trace = res.samples.map((s) => `${s.want}s:${(s.cover * 100).toFixed(1)}%`).join(' ');
    console.log(`     ${look.padEnd(18)} cover ${(early?.cover * 100 || 0).toFixed(1)}% → ${(late?.cover * 100 || 0).toFixed(1)}% (kept ${(keptCover * 100).toFixed(1)}%, min ${(minCover * 100).toFixed(1)}%) | mid ${(early?.midCover * 100 || 0).toFixed(0)}%→${(late?.midCover * 100 || 0).toFixed(0)}% outer ${(early?.outerCover * 100 || 0).toFixed(0)}%→${(late?.outerCover * 100 || 0).toFixed(0)}% | L/R ${(late?.leftCover * 100 || 0).toFixed(0)}%/${(late?.rightCover * 100 || 0).toFixed(0)}% T/B ${(late?.topCover * 100 || 0).toFixed(0)}%/${(late?.botCover * 100 || 0).toFixed(0)}% | mean ${(early?.meanDye ?? 0).toFixed(2)}→${(late?.meanDye ?? 0).toFixed(2)} | hue ${(early?.hueDeg ?? 0).toFixed(1)}°→${(late?.hueDeg ?? 0).toFixed(1)}° (${(keptHue * 100).toFixed(0)}%) | moved ${(res.moved * 100).toFixed(1)}% | steps ${steps} | ${early?.engine ?? engine}`);
    console.log(`       trace: ${trace}`);
    return {
      look, phase: res.phase, message: res.message, samples: res.samples,
      early, late, minCover, keptCover, keptHue, moved: res.moved,
      gpuHeld, sizeHeld, steps, engine: early?.engine ?? engine,
    };
  } finally {
    await context.close();
  }
}

try {
  console.log(`narrowing: ${LOOKS.length} looks, ${SECS} s (${SILENT ? 'silent' : SONG_FILE || 'club song 128 bpm'}), seed ${SEED}${SIM ? `, sim ${SIM}` : ''}`);
  const runs = [];
  for (const look of LOOKS) runs.push(await probeLook(look));

  const minSteps = Math.round(0.8 * 60 * Math.max(10, SECS - EARLY_S));
  check('every look rendered on the GPU solver with one grid across the full 3-minute song',
    runs.every((r) => !r.error && r.phase === 'done' && r.gpuHeld && r.sizeHeld && r.late?.want === SECS),
    runs.map((r) => r.error ? `${r.look}: ${r.error}` : `${r.look} ${r.phase} ${r.early?.size}² t=${r.late?.t}s`).join('; '));
  check(`every look stepped at least ${minSteps} solver steps and moved its dye past ${(MIN_MOVED * 100).toFixed(0)}%`,
    runs.every((r) => !r.error && r.steps >= minSteps && r.moved > MIN_MOVED),
    runs.map((r) => `${r.look} ${r.steps ?? 0} steps moved ${((r.moved ?? 0) * 100).toFixed(1)}%`).join('; '));
  check(`every look started with meaningful early dye coverage at ${EARLY_S} s (past ${(MIN_EARLY_COVER * 100).toFixed(0)}%)`,
    runs.every((r) => !r.error && (r.early?.cover ?? 0) >= MIN_EARLY_COVER),
    runs.map((r) => `${r.look} ${((r.early?.cover ?? 0) * 100).toFixed(1)}%`).join('; '));
  for (const r of runs) {
    check(`${r.look}: keeps at least ${(KEEP_COVER * 100).toFixed(0)}% of early dye coverage over ${SECS} s with song`,
      !r.error && r.keptCover >= KEEP_COVER,
      r.error ?? `${(r.early.cover * 100).toFixed(1)}% → ${(r.late.cover * 100).toFixed(1)}% (kept ${(r.keptCover * 100).toFixed(1)}%, min ${(r.minCover * 100).toFixed(1)}%, hue ${r.early.hueDeg.toFixed(1)}°→${r.late.hueDeg.toFixed(1)}°)`);
  }
} finally {
  await browser.close();
  stop();
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\n${passed === checks.length ? 'ok' : 'FAIL'} ${passed}/${checks.length} narrowing checks passed`);
process.exit(passed === checks.length ? 0 : 1);
