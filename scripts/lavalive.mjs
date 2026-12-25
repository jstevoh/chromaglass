#!/usr/bin/env node
/**
 * Lava Lamp stays alive and keeps its contrast over 10 silent minutes (PLAN 12-tv-loops-5d).
 *
 *   npm run lavalive
 *
 * What was reported: left with nothing heard and Evolve on, Lava Lamp's
 * December TV loop nearly froze into a flat bright patch — its quietest minute
 * moved 1.21 (2.3 keyframe steps over 2 s, bar 3; median 9.16), and its
 * luminance spread fell to 9.0 against 26.9, while brightness held (146 of
 * 153). In the half-hour check (PLAN 12-tv-loops-5f, 2026-12-14/15), silent
 * Lava Lamp fell to pattern 0.23 and motion 0.15 of its first minute.
 *
 * How this measures it: drives the built app on `lava-lamp` (`&hold=0`, since
 * `src/lib/lavaHold.ts` holds Lava Lamp behind `LAVA_ON_HOLD`) with Evolve on
 * and a silent track through `window.chromaglassRender` (the same path the TV
 * loops and `npm run halfhour` use, at seed 1106, `src/lib/tvLoops.ts`'s seed)
 * for 30 s of warm-up plus 10 simulated minutes, sampling the rendered frames
 * once a second at 128x72 via ffmpeg. For every minute it prints:
 *   - diff1s: median 1 s frame-to-frame mean |ΔY| (0..255 scale)
 *   - diff2s: median 2 s frame-to-frame mean |ΔY| (0..255 scale, matching the
 *             TV loops' 2 s keyframe step)
 *   - motion: normalized motion (diff1s / 255 / rms, matching halfhourmarks.mjs)
 *   - spread: luminance RMS (0..255 scale, matching 5d's 9.0 vs 26.9)
 *   - light:  mean luminance (0..255 scale)
 *   - colour: Hasler & Susstrunk colourfulness
 * while also probing the GPU solver's oil (`mix`), dye, velocity, temperature
 * and key settings so any freeze can be traced to its physical cause.
 *
 * Pass: minute 1 is alive, every minute 2..N keeps 2 s frame-to-frame change
 * at or above the floor (3.0 / 255), keeps spread at or above 60% of minute 1
 * (and >= 12.0 / 255), keeps light at or above 60% of minute 1, conserves oil
 * inside the disc (<= 1% drift), and logs no page errors.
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

const PORT = port(4391, 'LAVALIVE_PORT');
const SEED = Number(process.env.LAVALIVE_SEED) || 1106;
const SIM = Number(process.env.LAVALIVE_SIM) || 256;
const WARM_S = Number(process.env.LAVALIVE_WARM) || 30;
const MINUTES = Number(process.env.LAVALIVE_MINUTES) || 10;
const EVOLVE = process.env.LAVALIVE_EVOLVE !== '0';
const W = 320, H = 180, FPS = 10;
const RW = 128, RH = 72;

// Floors matching 12-tv-loops-5d (bar 3.0 on 2 s keyframe steps; spread fell to 9.0 vs 26.9)
// and halfhourmarks.mjs (0.6 keep relative to minute 1).
const DIFF2S_FLOOR = Number(process.env.LAVALIVE_DIFF_FLOOR) || 3.0;
const DIFF1S_FLOOR = Number(process.env.LAVALIVE_DIFF1S_FLOOR) || 1.5;
const SPREAD_KEEP = 0.60;
const SPREAD_FLOOR = 12.0;
const LIGHT_KEEP = 0.60;
const LIGHT_FLOOR = 15.0;
const OIL_KEEP_TOL = 0.01;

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
  const s = xs.filter((v) => v != null && Number.isFinite(v)).sort((a, b) => a - b);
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
  const lums = [];
  for (let i = 0; i < count; i++) {
    const px = r.stdout.subarray(i * frameBytes, (i + 1) * frameBytes);
    const d = designFrame(px, RW, RH);
    const lum = new Float32Array(RW * RH);
    for (let p = 0, o = 0; p < lum.length; p++, o += 3) {
      lum[p] = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
    }
    let diff1s = null;
    if (i >= 1) {
      const prev = lums[i - 1];
      let sum = 0;
      for (let p = 0; p < lum.length; p++) sum += Math.abs(lum[p] - prev[p]);
      diff1s = sum / lum.length;
    }
    let diff2s = null;
    if (i >= 2) {
      const prev2 = lums[i - 2];
      let sum = 0;
      for (let p = 0; p < lum.length; p++) sum += Math.abs(lum[p] - prev2[p]);
      diff2s = sum / lum.length;
    }
    const motion = diff1s != null && d.rms > 1e-4 ? (diff1s / 255) / d.rms : 0;
    lums.push(lum);
    if (lums.length > 2) lums[i - 2] = null;
    frames.push({
      t: i,
      diff1s,
      diff2s,
      motion,
      spread: d.rms * 255,
      light: d.lumMean * 255,
      colour: d.colourfulness,
    });
  }
  const minutes = [];
  for (let m = 0; m < totalMin; m++) {
    const a = warmS + m * 60, b = a + 60;
    const win = frames.filter((f) => f.t >= a && f.t < b);
    if (win.length < 30) break;
    minutes.push({
      minute: m + 1,
      samples: win.length,
      diff1s: median(win.map((f) => f.diff1s)),
      diff2s: median(win.map((f) => f.diff2s)),
      motion: median(win.map((f) => f.motion)),
      spread: median(win.map((f) => f.spread)),
      light: median(win.map((f) => f.light)),
      colour: median(win.map((f) => f.colour)),
    });
  }
  return { count, minutes };
}

const work = process.env.LAVALIVE_OUT
  ? path.resolve(process.env.LAVALIVE_OUT)
  : fs.mkdtempSync(path.join(os.tmpdir(), 'lavalive-'));
fs.mkdirSync(work, { recursive: true });
const filmPath = path.join(work, 'lava-lamp.mp4');

if (!fs.existsSync('dist/index.html')) {
  console.error('lavalive: dist/index.html missing; run npm run build first');
  process.exit(1);
}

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
  await page.exposeFunction('__llOpen', () => { fd = fs.openSync(filmPath, 'w'); closed = false; });
  await page.exposeFunction('__llWrite', (position, b64) => {
    const buf = Buffer.from(b64, 'base64');
    fs.writeSync(fd, buf, 0, buf.length, position);
  });
  await page.exposeFunction('__llClose', () => { if (fd !== null && !closed) { fs.closeSync(fd); closed = true; } });
  await page.addInitScript(() => {
    const b64 = (u) => {
      let s = '';
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
      return btoa(s);
    };
    window.showSaveFilePicker = async (o) => {
      await window.__llOpen();
      return {
        name: o?.suggestedName ?? 'lavalive.mp4',
        remove: async () => window.__llClose(),
        createWritable: async () => ({
          write: async (p) => {
            const d = p.data instanceof Uint8Array
              ? p.data
              : new Uint8Array(p.data.buffer ?? p.data, p.data.byteOffset ?? 0, p.data.byteLength);
            await window.__llWrite(p.position, b64(d));
          },
          close: async () => window.__llClose(),
          abort: async () => window.__llClose(),
        }),
      };
    };
  });

  const totalSeconds = WARM_S + MINUTES * 60 + 2;
  const wavBytes = silentWav(totalSeconds);
  await page.route('**/__lavalive/silence.wav', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: wavBytes }));

  const eng = engineSide(page);
  // `hold=0` is required because src/lib/lavaHold.ts holds Lava Lamp behind LAVA_ON_HOLD (PLAN 54r-1n-n).
  await page.goto(
    `http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=lava-lamp&seed=${SEED}&sim=${SIM}&hold=0${workerQuery()}`,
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

  if (EVOLVE) {
    const evolving = await page.evaluate(async () => {
      const on = () => !!window.chromaglassCastState?.().isAutomated;
      if (!on()) window.chromaglassAction?.('automate-toggle');
      for (let i = 0; i < 20 && !on(); i++) await new Promise((r) => setTimeout(r, 100));
      return on();
    });
    if (!evolving) throw new Error('Evolve would not switch on');
  }

  const readSolver = () => eng.evaluate(async () => {
    const d = window.chromaglassDebug?.();
    const f = d?.fluids?.[0];
    const g = f?.gpu;
    if (!f || !g) return null;
    const mix = await g.readChemistry?.('mix').catch(() => null);
    const dye = await g.readField?.('dye', 'logical').catch(() => null);
    const vel = await g.readField?.('vel', 'logical').catch(() => null);
    let oilDisc = 0, oilArea = 0, oilY = 0, oilStd = 0, oilCells = 0;
    if (mix) {
      const m = mix.n, data = mix.data;
      let sumC = 0, sumC2 = 0, sumCY = 0;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        if (Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5) > 0.5) continue;
        const c = Math.max(0, data[(j * m + i) * 4]);
        sumC += c; sumC2 += c * c; sumCY += c * (j + 0.5) / m; oilCells++;
        if (c > 0.5) oilArea++;
      }
      oilDisc = sumC;
      oilY = sumC > 1e-6 ? sumCY / sumC : 0;
      const meanC = oilCells ? sumC / oilCells : 0;
      oilStd = oilCells ? Math.sqrt(Math.max(0, sumC2 / oilCells - meanC * meanC)) : 0;
    }
    let meanD = 0, stdD = 0;
    if (dye) {
      const L = Math.round(Math.sqrt(dye.length / 4));
      let sA = 0, sA2 = 0, n = 0;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        if (Math.hypot((x + 0.5) / L - 0.5, (y + 0.5) / L - 0.5) > 0.45) continue;
        const a = Math.max(0, dye[(y * L + x) * 4 + 3]);
        sA += a; sA2 += a * a; n++;
      }
      meanD = n ? sA / n : 0;
      stdD = n ? Math.sqrt(Math.max(0, sA2 / n - meanD * meanD)) : 0;
    }
    let velMean = 0, velMax = 0, tempMin = 0, tempMean = 0, tempMax = 0;
    if (vel) {
      const L = Math.round(Math.sqrt(vel.length / 4));
      let sV = 0, sT = 0, n = 0;
      tempMin = Infinity; tempMax = -Infinity;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        if (Math.hypot((x + 0.5) / L - 0.5, (y + 0.5) / L - 0.5) > 0.45) continue;
        const k = (y * L + x) * 4;
        const vx = vel[k], vy = vel[k + 1], temp = vel[k + 2];
        const sp = Math.hypot(vx, vy);
        sV += sp; if (sp > velMax) velMax = sp;
        sT += temp; if (temp < tempMin) tempMin = temp; if (temp > tempMax) tempMax = temp;
        n++;
      }
      velMean = n ? sV / n : 0;
      tempMean = n ? sT / n : 0;
      if (!n) { tempMin = 0; tempMax = 0; }
    }
    const s = d?.settings ?? {};
    return {
      oilDisc, oilArea, oilY, oilStd, meanD, stdD, velMean, velMax, tempMin, tempMean, tempMax,
      auto: d?.autoEvents ?? {},
      cfg: {
        tension: s.oilTension, glow: s.waxGlow, speed: s.globalSpeed, evolve: s.automateRate,
        budget: s.dyeBudget, heatDecay: s.heatDecay, weight: s.oilWeight, thick: s.oilThickness,
      },
    };
  }).catch(() => null);

  console.log(`lavalive: look=lava-lamp seed=${SEED} sim=${SIM} evolve=${EVOLVE ? 'on' : 'off'} warm=${WARM_S}s minutes=${MINUTES} (${W}x${H} @ ${FPS} fps)`);
  console.log(`lavalive: engine=${engine} floors: diff2s>=${DIFF2S_FLOOR} diff1s>=${DIFF1S_FLOOR} spread>=${SPREAD_FLOOR} (${(SPREAD_KEEP * 100).toFixed(0)}% of min1) light>=${LIGHT_FLOOR} (${(LIGHT_KEEP * 100).toFixed(0)}% of min1)`);

  const t0 = Date.now();
  const probes = [];
  const p0 = await readSolver();
  if (p0) probes.push({ wallS: 0, ...p0 });
  const probeTimer = setInterval(async () => {
    const p = await readSolver();
    if (p) probes.push({ wallS: +((Date.now() - t0) / 1000).toFixed(1), ...p });
  }, 20000);

  const renderRes = await page.evaluate(async ({ w, h, fps, seed }) => {
    const song = await (await fetch('/__lavalive/silence.wav')).arrayBuffer();
    const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
    return { phase: x.phase, message: x.message };
  }, { w: W, h: H, fps: FPS, seed: SEED });
  clearInterval(probeTimer);
  const pEnd = await readSolver();
  if (pEnd) probes.push({ wallS: +((Date.now() - t0) / 1000).toFixed(1), ...pEnd });

  const wallMin = (Date.now() - t0) / 60000;
  if (renderRes.phase !== 'done' || !closed) {
    throw new Error(`render ended ${renderRes.phase}: ${renderRes.message}`);
  }
  console.log(`lavalive: rendered in ${wallMin.toFixed(1)} min (${renderRes.message})`);

  if (probes.length) {
    console.log('solver probes:');
    for (const p of probes) {
      console.log(`  t=${String(p.wallS).padStart(5)}s  oil disc=${p.oilDisc.toFixed(0)} area=${p.oilArea} cy=${p.oilY.toFixed(3)} std=${p.oilStd.toFixed(3)}  dye=${p.meanD.toFixed(3)}/${p.stdD.toFixed(3)}  vel=${p.velMean.toFixed(4)}/${p.velMax.toFixed(4)}  T=${p.tempMin.toFixed(2)}/${p.tempMean.toFixed(2)}/${p.tempMax.toFixed(2)}  auto=${JSON.stringify(p.auto)}`);
    }
    const c = probes[0].cfg;
    console.log(`settings: ${JSON.stringify(c)}`);
  }

  const { count, minutes } = readFilmMinutes(filmPath, WARM_S, MINUTES);
  if (minutes.length < MINUTES) {
    throw new Error(`expected ${MINUTES} minutes after ${WARM_S} s warm-up, decoded ${minutes.length} (${count} s total)`);
  }

  const m1 = minutes[0];
  console.log(`per-minute picture (after ${WARM_S} s warm-up, ${RW}x${RH}, median of 60 s):`);
  for (const m of minutes) {
    const sPct = (100 * m.spread / Math.max(1e-6, m1.spread)).toFixed(1);
    const lPct = (100 * m.light / Math.max(1e-6, m1.light)).toFixed(1);
    console.log(`  min ${String(m.minute).padStart(2)}: diff1s ${m.diff1s.toFixed(2).padStart(5)}  diff2s ${m.diff2s.toFixed(2).padStart(5)}  motion ${m.motion.toFixed(3)}  spread ${m.spread.toFixed(1).padStart(5)} (${sPct.padStart(5)}%)  light ${m.light.toFixed(1).padStart(5)} (${lPct.padStart(5)}%)  colour ${m.colour.toFixed(1).padStart(5)}`);
  }

  const quietDiff2s = Math.min(...minutes.map((m) => m.diff2s));
  const quietDiff2sMin = minutes.find((m) => m.diff2s === quietDiff2s).minute;
  const medDiff2s = median(minutes.map((m) => m.diff2s));
  const quietDiff1s = Math.min(...minutes.map((m) => m.diff1s));
  const quietDiff1sMin = minutes.find((m) => m.diff1s === quietDiff1s).minute;
  const medDiff1s = median(minutes.map((m) => m.diff1s));
  const minSpread = Math.min(...minutes.map((m) => m.spread));
  const minSpreadMin = minutes.find((m) => m.spread === minSpread).minute;
  const minLight = Math.min(...minutes.map((m) => m.light));
  const minLightMin = minutes.find((m) => m.light === minLight).minute;

  check(
    'first minute is alive (spread, light and motion)',
    m1.spread >= SPREAD_FLOOR && m1.light >= LIGHT_FLOOR && m1.diff2s >= DIFF2S_FLOOR,
    `diff2s ${m1.diff2s.toFixed(2)} (>= ${DIFF2S_FLOOR}), spread ${m1.spread.toFixed(1)} (>= ${SPREAD_FLOOR}), light ${m1.light.toFixed(1)} (>= ${LIGHT_FLOOR})`,
  );
  check(
    `2 s frame-to-frame change never falls below ${DIFF2S_FLOOR.toFixed(2)} across ${MINUTES} minutes`,
    quietDiff2s >= DIFF2S_FLOOR,
    `quietest ${quietDiff2s.toFixed(2)} at min ${quietDiff2sMin}, median ${medDiff2s.toFixed(2)}, floor ${DIFF2S_FLOOR.toFixed(2)}`,
  );
  check(
    `1 s frame-to-frame change never falls below ${DIFF1S_FLOOR.toFixed(2)} across ${MINUTES} minutes`,
    quietDiff1s >= DIFF1S_FLOOR,
    `quietest ${quietDiff1s.toFixed(2)} at min ${quietDiff1sMin}, median ${medDiff1s.toFixed(2)}, floor ${DIFF1S_FLOOR.toFixed(2)}`,
  );
  check(
    `spread holds >= ${SPREAD_FLOOR.toFixed(1)} and >= ${(SPREAD_KEEP * 100).toFixed(0)}% of min 1 across ${MINUTES} minutes`,
    minSpread >= SPREAD_FLOOR && minSpread >= m1.spread * SPREAD_KEEP,
    `lowest ${minSpread.toFixed(1)} at min ${minSpreadMin} (${(100 * minSpread / Math.max(1e-6, m1.spread)).toFixed(1)}% of min 1's ${m1.spread.toFixed(1)})`,
  );
  check(
    `light holds >= ${LIGHT_FLOOR.toFixed(1)} and >= ${(LIGHT_KEEP * 100).toFixed(0)}% of min 1 across ${MINUTES} minutes`,
    minLight >= LIGHT_FLOOR && minLight >= m1.light * LIGHT_KEEP,
    `lowest ${minLight.toFixed(1)} at min ${minLightMin} (${(100 * minLight / Math.max(1e-6, m1.light)).toFixed(1)}% of min 1's ${m1.light.toFixed(1)})`,
  );
  if (probes.length >= 2 && probes[0].oilDisc > 10) {
    const laid = probes[0].oilDisc;
    const worstDrift = Math.max(...probes.map((p) => Math.abs(p.oilDisc / laid - 1)));
    check(
      `oil conserved inside the disc within ${(OIL_KEEP_TOL * 100).toFixed(1)}%`,
      worstDrift <= OIL_KEEP_TOL,
      `start ${laid.toFixed(0)}, end ${probes[probes.length - 1].oilDisc.toFixed(0)}, worst drift ${(worstDrift * 100).toFixed(3)}%`,
    );
  }
  check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

  if (process.env.LAVALIVE_OUT) {
    const strip = path.join(work, 'sheet.jpg');
    spawnSync(ffmpeg, [
      '-v', 'error', '-y', '-i', filmPath,
      '-vf', `select='not(mod(n\\,${FPS * 60}))',scale=320:180,tile=5x2`,
      '-frames:v', '1', '-q:v', '3', strip,
    ]);
    console.log(`lavalive: kept film and strip in ${work}`);
  }

  console.log(`\nlavalive: ${failed ? `${failed} FAIL` : `ok ${passed}/${passed}`} (quietest diff2s ${quietDiff2s.toFixed(2)} at min ${quietDiff2sMin}, median ${medDiff2s.toFixed(2)}, min spread ${minSpread.toFixed(1)} at min ${minSpreadMin})`);
  process.exit(failed ? 1 : 0);
} finally {
  if (browser) await browser.close().catch(() => {});
  stopServer();
  if (!process.env.LAVALIVE_OUT) fs.rmSync(work, { recursive: true, force: true });
}
