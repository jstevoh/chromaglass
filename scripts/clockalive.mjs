#!/usr/bin/env node
/**
 * Chemical Clock stays alive over 10 silent minutes (PLAN 12-tv-loops-5a).
 *
 *   npm run clockalive
 *
 * What was reported: left with nothing heard and Evolve on, Chemical Clock is
 * vivid for about a minute after warm-up, then its coloured indicator pools
 * grey out into one uniform wash and only the BZ clock's blue rings show on
 * dark red (mean grey 31 to 55 against November's ~75; halfhour pattern 0.27
 * silent, 0.15 music).
 *
 * How this measures it: drives the built app on `chemical-clock` with Evolve
 * on and a silent track through `window.chromaglassRender` (the same path the
 * TV loops and `npm run halfhour` use, at seed 1101, `tvLoops.ts`'s seed) for
 * 30 s of warm-up plus 10 simulated minutes, sampling the rendered frames once
 * a second at 128x72 via ffmpeg and reading each minute's median contrast
 * (luminance RMS, `designFrame`'s `rms`), light (`lumMean`), colourfulness
 * (Hasler & Susstrunk) and motion, while also sampling the GPU solver's dye
 * and BZ reaction fields so the chemistry is verified real and active.
 *
 * Pass: every minute 2..10 keeps at least 80% of minute 1's contrast, keeps
 * its light and colourfulness, and keeps the BZ Oregonator waves alive.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { AUTOPLAY, untilRunning } from './recorder.mjs';
import { isGpuEngine } from './frame.mjs';
import { engineSide, workerQuery } from './engineside.mjs';
import { designFrame } from 'reelreader/scripts/watchdesign.mjs';

const PORT = port(4387, 'CLOCKALIVE_PORT');
const SEED = Number(process.env.CLOCKALIVE_SEED) || 1101;
const SIM = Number(process.env.CLOCKALIVE_SIM) || 256;
const WARM_S = Number(process.env.CLOCKALIVE_WARM) || 30;
const MINUTES = Number(process.env.CLOCKALIVE_MINUTES) || 10;
const W = 320, H = 180, FPS = 10;
const RW = 128, RH = 72;
const CONTRAST_KEEP = 0.80;
const LIGHT_KEEP = 0.70;
const COLOUR_KEEP = 0.65;
const FLOOR_CONTRAST = 0.06;
const FLOOR_LIGHT = 0.08;
const FLOOR_COLOUR = 15;

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const ffmpeg = [process.env.FFMPEG, 'ffmpeg'].filter(Boolean)
  .find((t) => spawnSync(t, ['-version'], { stdio: 'ignore' }).status === 0);
if (!ffmpeg) {
  check('ffmpeg is available to read rendered frames', false, 'ffmpeg not found on PATH');
  process.exit(1);
}

/** Build a silent 8 kHz mono 16-bit PCM WAV of `seconds` duration. */
function silentWav(seconds) {
  const rate = 8000, n = Math.round(rate * seconds);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  return b;
}

const median = (xs) => {
  const s = xs.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function readFilmMinutes(file, warmS, totalMin) {
  const r = spawnSync(ffmpeg, [
    '-v', 'error', '-i', file, '-an',
    '-vf', `fps=1,scale=${RW}:${RH}:flags=area,format=rgb24`,
    '-f', 'rawvideo', '-',
  ], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg decode failed: ${r.stderr.toString().slice(-300)}`);
  const frameBytes = RW * RH * 3;
  const count = Math.floor(r.stdout.length / frameBytes);
  const frames = [];
  let prevLum = null;
  for (let i = 0; i < count; i++) {
    const px = r.stdout.subarray(i * frameBytes, (i + 1) * frameBytes);
    const d = designFrame(px, RW, RH);
    const lum = new Float32Array(RW * RH);
    for (let p = 0, o = 0; p < lum.length; p++, o += 3) {
      lum[p] = (0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]) / 255;
    }
    let motion = null;
    if (prevLum && d.rms > 1e-4) {
      let diff = 0;
      for (let p = 0; p < lum.length; p++) diff += Math.abs(lum[p] - prevLum[p]);
      motion = diff / lum.length / d.rms;
    }
    prevLum = lum;
    frames.push({ t: i, contrast: d.rms, light: d.lumMean, colour: d.colourfulness, motion });
  }
  const minutes = [];
  for (let m = 0; m < totalMin; m++) {
    const a = warmS + m * 60, b = a + 60;
    const win = frames.filter((f) => f.t >= a && f.t < b);
    if (win.length < 30) break;
    minutes.push({
      minute: m + 1,
      samples: win.length,
      contrast: median(win.map((f) => f.contrast)),
      light: median(win.map((f) => f.light)),
      colour: median(win.map((f) => f.colour)),
      motion: median(win.map((f) => f.motion).filter((v) => v != null)),
    });
  }
  return { count, minutes };
}

const work = process.env.CLOCKALIVE_OUT
  ? path.resolve(process.env.CLOCKALIVE_OUT)
  : fs.mkdtempSync(path.join(os.tmpdir(), 'clockalive-'));
fs.mkdirSync(work, { recursive: true });
const filmPath = path.join(work, 'chemical-clock.mp4');

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], {
  detached: true, stdio: 'ignore',
});
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stopServer);
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
  process.on(sig, () => { stopServer(); process.exit(130); });
}

let browser = null;
try {
  await new Promise((r) => setTimeout(r, 2000));
  browser = await launchChromium(chromium, { args: [AUTOPLAY] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message.slice(0, 200)));

  let fd = null, closed = false;
  await page.exposeFunction('__caOpen', () => { fd = fs.openSync(filmPath, 'w'); closed = false; });
  await page.exposeFunction('__caWrite', (position, b64) => {
    const buf = Buffer.from(b64, 'base64');
    fs.writeSync(fd, buf, 0, buf.length, position);
  });
  await page.exposeFunction('__caClose', () => { if (fd !== null && !closed) { fs.closeSync(fd); closed = true; } });
  await page.addInitScript(() => {
    const b64 = (u) => {
      let s = '';
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
      return btoa(s);
    };
    window.showSaveFilePicker = async (o) => {
      await window.__caOpen();
      return {
        name: o?.suggestedName ?? 'clockalive.mp4',
        remove: async () => window.__caClose(),
        createWritable: async () => ({
          write: async (p) => {
            const d = p.data instanceof Uint8Array
              ? p.data
              : new Uint8Array(p.data.buffer ?? p.data, p.data.byteOffset ?? 0, p.data.byteLength);
            await window.__caWrite(p.position, b64(d));
          },
          close: async () => window.__caClose(),
          abort: async () => window.__caClose(),
        }),
      };
    };
  });

  const totalSeconds = WARM_S + MINUTES * 60 + 2;
  const wavBytes = silentWav(totalSeconds);
  await page.route('**/__clockalive/silence.wav', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: wavBytes }));

  const eng = engineSide(page);
  await page.goto(
    `http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=chemical-clock&seed=${SEED}&sim=${SIM}${workerQuery()}`,
    { waitUntil: 'load' },
  );

  let engine = null;
  for (let i = 0; i < 60 && !isGpuEngine(engine); i++) {
    await page.waitForTimeout(1000);
    engine = await eng.evaluate(() => window.chromaglassDebug?.().engine ?? null).catch(() => null);
  }
  if (!isGpuEngine(engine)) throw new Error(`GPU solver never came up (${engine ?? 'none'})`);
  const steady = await untilRunning(eng);
  if (!steady.ok) throw new Error(`engine never ran steadily (waited ${steady.waited.toFixed(0)} s)`);

  // Switch Evolve ON, as in the TV calm loops and halfhour check.
  const evolving = await page.evaluate(async () => {
    const on = () => !!window.chromaglassCastState?.().isAutomated;
    if (!on()) window.chromaglassAction?.('automate-toggle');
    for (let i = 0; i < 20 && !on(); i++) await new Promise((r) => setTimeout(r, 100));
    return on();
  });
  if (!evolving) throw new Error('Evolve would not switch on');

  const readSolver = () => eng.evaluate(async () => {
    const d = window.chromaglassDebug?.();
    const f = d?.fluids?.[0];
    const g = f?.gpu;
    if (!f || !g) return null;
    const dye = await g.readField('dye', 'logical').catch(() => null);
    const rxn = await g.readChemistry?.('rxn').catch(() => null);
    let meanD = 0, stdD = 0, chromaStd = 0, inside = 0;
    if (dye) {
      const L = Math.round(Math.sqrt(dye.length / 4));
      let sA = 0, sA2 = 0, sR = 0, sG = 0, sB = 0, sR2 = 0, sG2 = 0, sB2 = 0;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        if (Math.hypot((x + 0.5) / L - 0.5, (y + 0.5) / L - 0.5) > 0.45) continue;
        const k = (y * L + x) * 4;
        const r = Math.max(0, dye[k]), gr = Math.max(0, dye[k + 1]), b = Math.max(0, dye[k + 2]), a = Math.max(0, dye[k + 3]);
        sA += a; sA2 += a * a;
        sR += r; sG += gr; sB += b;
        sR2 += r * r; sG2 += gr * gr; sB2 += b * b;
        inside++;
      }
      if (inside > 0) {
        meanD = sA / inside;
        stdD = Math.sqrt(Math.max(0, sA2 / inside - meanD * meanD));
        const vr = Math.max(0, sR2 / inside - (sR / inside) ** 2);
        const vg = Math.max(0, sG2 / inside - (sG / inside) ** 2);
        const vb = Math.max(0, sB2 / inside - (sB / inside) ** 2);
        chromaStd = Math.sqrt((vr + vg + vb) / 3);
      }
    }
    let rxnExc = 0, rxnRest = 0, rxnStd = 0, rxnMean = 0;
    if (rxn && rxn.data) {
      const n2 = rxn.n * rxn.n;
      let sv = 0, sv2 = 0;
      for (let i = 0; i < n2; i++) {
        const v = rxn.data[i * 4 + 1];
        sv += v; sv2 += v * v;
        if (v > 0.25) rxnExc++;
        if (v < 0.05) rxnRest++;
      }
      rxnMean = sv / n2;
      rxnStd = Math.sqrt(Math.max(0, sv2 / n2 - rxnMean * rxnMean));
      rxnExc /= n2;
      rxnRest /= n2;
    }
    return {
      meanD, stdD, chromaStd,
      rxnLive: !!g.chemistryLive?.rxn,
      rxnMean, rxnStd, rxnExc, rxnRest,
      auto: d.autoEvents ? { ...d.autoEvents } : null,
    };
  }).catch(() => null);

  const probes = [];
  const t0 = Date.now();
  console.log(`clockalive: rendering chemical-clock silent for ${totalSeconds} s (${WARM_S} s warm + ${MINUTES} min) at ${W}x${H} ${FPS} fps, sim ${SIM}, seed ${SEED}, engine ${engine}…`);
  const probeTimer = setInterval(async () => {
    const s = await readSolver();
    if (s) probes.push({ wallS: +((Date.now() - t0) / 1000).toFixed(1), ...s });
  }, 10000);

  const renderRes = await page.evaluate(async ({ w, h, fps, seed }) => {
    const song = await (await fetch('/__clockalive/silence.wav')).arrayBuffer();
    const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
    return { phase: x.phase, message: x.message };
  }, { w: W, h: H, fps: FPS, seed: SEED });
  clearInterval(probeTimer);
  if (probes.length === 0) {
    const fallback = await readSolver();
    if (fallback) probes.push({ wallS: +((Date.now() - t0) / 1000).toFixed(1), ...fallback });
  }

  const wallMin = (Date.now() - t0) / 60000;
  if (renderRes.phase !== 'done' || !closed) {
    throw new Error(`render ended ${renderRes.phase}: ${renderRes.message}`);
  }
  console.log(`clockalive: rendered in ${wallMin.toFixed(1)} min (${renderRes.message})`);

  if (probes.length) {
    console.log('solver probes (dye mean / std / chromaStd, BZ rxnStd / exc / rest):');
    for (const p of probes) {
      console.log(`  t=${String(p.wallS).padStart(5)}s  dye mean=${p.meanD.toFixed(3)} std=${p.stdD.toFixed(3)} chStd=${p.chromaStd.toFixed(3)}  bz std=${p.rxnStd.toFixed(3)} exc=${(p.rxnExc * 100).toFixed(1)}% rest=${(p.rxnRest * 100).toFixed(1)}%  auto=${JSON.stringify(p.auto)}`);
    }
  }

  const { count, minutes } = readFilmMinutes(filmPath, WARM_S, MINUTES);
  if (minutes.length < MINUTES) {
    throw new Error(`expected ${MINUTES} minutes after ${WARM_S} s warm-up, decoded ${minutes.length} (${count} s total)`);
  }

  const m1 = minutes[0];
  console.log(`per-minute picture (after ${WARM_S} s warm-up, 128x72, median of 60 s):`);
  for (const m of minutes) {
    const cPct = (100 * m.contrast / Math.max(1e-6, m1.contrast)).toFixed(1);
    const lPct = (100 * m.light / Math.max(1e-6, m1.light)).toFixed(1);
    const kPct = (100 * m.colour / Math.max(1e-6, m1.colour)).toFixed(1);
    console.log(`  min ${String(m.minute).padStart(2)}: contrast ${m.contrast.toFixed(4)} (${cPct.padStart(5)}%)  light ${m.light.toFixed(3)} (${lPct.padStart(5)}%)  colour ${m.colour.toFixed(1).padStart(5)} (${kPct.padStart(5)}%)  motion ${m.motion.toFixed(3)}`);
  }

  let worstC = Infinity, worstCMin = 1;
  let worstL = Infinity, worstLMin = 1;
  let worstK = Infinity, worstKMin = 1;
  for (const m of minutes.slice(1)) {
    const rc = m.contrast / Math.max(1e-6, m1.contrast);
    const rl = m.light / Math.max(1e-6, m1.light);
    const rk = m.colour / Math.max(1e-6, m1.colour);
    if (rc < worstC) { worstC = rc; worstCMin = m.minute; }
    if (rl < worstL) { worstL = rl; worstLMin = m.minute; }
    if (rk < worstK) { worstK = rk; worstKMin = m.minute; }
  }

  check(
    'first minute has real contrast, light and colour',
    m1.contrast >= FLOOR_CONTRAST && m1.light >= FLOOR_LIGHT && m1.colour >= FLOOR_COLOUR,
    `contrast ${m1.contrast.toFixed(4)} (>= ${FLOOR_CONTRAST}), light ${m1.light.toFixed(3)} (>= ${FLOOR_LIGHT}), colour ${m1.colour.toFixed(1)} (>= ${FLOOR_COLOUR})`,
  );
  check(
    `contrast holds at least ${(CONTRAST_KEEP * 100).toFixed(0)}% of minute 1 across all ${MINUTES} minutes`,
    worstC >= CONTRAST_KEEP,
    `worst ${(worstC * 100).toFixed(1)}% at minute ${worstCMin} (${minutes[worstCMin - 1].contrast.toFixed(4)} vs ${m1.contrast.toFixed(4)})`,
  );
  check(
    `light holds at least ${(LIGHT_KEEP * 100).toFixed(0)}% and colour at least ${(COLOUR_KEEP * 100).toFixed(0)}% of minute 1`,
    worstL >= LIGHT_KEEP && worstK >= COLOUR_KEEP,
    `worst light ${(worstL * 100).toFixed(1)}% at min ${worstLMin}, worst colour ${(worstK * 100).toFixed(1)}% at min ${worstKMin}`,
  );
  const lastBz = probes.length ? probes[probes.length - 1] : null;
  check(
    'BZ reaction stays live and oscillating (real chemistry, not repainted)',
    !!lastBz && lastBz.rxnLive && lastBz.rxnStd >= 0.04 && lastBz.rxnExc >= 0.02 && lastBz.rxnRest >= 0.05,
    lastBz
      ? `rxnLive=${lastBz.rxnLive}, rxnStd=${lastBz.rxnStd.toFixed(3)}, exc=${(lastBz.rxnExc * 100).toFixed(1)}%, rest=${(lastBz.rxnRest * 100).toFixed(1)}%`
      : 'no solver probe captured',
  );
  check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

  if (process.env.CLOCKALIVE_OUT) {
    const strip = path.join(work, 'sheet.jpg');
    spawnSync(ffmpeg, [
      '-v', 'error', '-y', '-i', filmPath,
      '-vf', `select='not(mod(n\\,${FPS * 60}))',scale=320:180,tile=5x2`,
      '-frames:v', '1', '-q:v', '3', strip,
    ]);
    console.log(`clockalive: kept film and strip in ${work}`);
  }

  console.log(`\nclockalive: ${failed ? `${failed} FAIL` : `ok ${passed}/${passed}`} (worst contrast ${(worstC * 100).toFixed(1)}% at min ${worstCMin}, min 1 ${m1.contrast.toFixed(4)})`);
  process.exit(failed ? 1 : 0);
} finally {
  if (browser) await browser.close().catch(() => {});
  stopServer();
  if (!process.env.CLOCKALIVE_OUT) fs.rmSync(work, { recursive: true, force: true });
}
