#!/usr/bin/env node
/**
 * Jellyfish Bloom flatness probe (PLAN 12-tv-loops-5c).
 *
 *   npm run jellyflat                      render 60 s warm-up + 10 min silent, Evolve on, and judge
 *   JELLYFLAT_SIM=512 npm run jellyflat    pin a finer solver grid
 *   npm run jellyflat -- --read=film.mp4   re-read an existing film without rendering
 *
 * What was reported (PLAN 12-tv-loops-5c, 5f, 5m, 5v):
 *   - 5c: Jellyfish Bloom went flat for a stretch (spread 6.2 against a median
 *     minute's 12.8: 0.48, bar 0.50).
 *   - 5f/5m: Over a silent half-hour render with Evolve on, colour fell to
 *     0.41-0.50 of minute 1 (bar 0.60).
 *   - 5v: Colour filled the dish wall to wall instead of dark water with
 *     translucent bells.
 *
 * This harness renders `jellyfish-bloom` with silence and Evolve on using the
 * app's own Song film clock (`chromaglassRender`), samples both layers' dye
 * fields, `autoEvents` and live Evolve dials during the run, then reads the
 * output film through `scripts/halfhourmarks.mjs` (`designFrame`) per minute:
 *   - `light` (mean luminance), `colour` (Hasler-Süsstrunk colourfulness),
 *     `pattern` (luminance RMS spread), and `motion` (normalised delta per s).
 *
 * Held lines (all must pass across the 10 simulated minutes after warm-up):
 *   - pattern >= 0.50 of the median minute (the 12-tv-loops-5c spread line)
 *   - light >= 0.60 of minute 1 (and minute 1 >= FLOOR.light)
 *   - colour >= 0.60 of minute 1 (and minute 1 >= FLOOR.colour)
 *   - pattern >= 0.60 of minute 1 (and minute 1 >= FLOOR.pattern)
 *   - motion >= 0.60 of minute 1 (and minute 1 >= FLOOR.motion)
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { port } from './ports.mjs';
import { readSamples, minutesOf, FLOOR, KEEP, W, H } from './halfhourmarks.mjs';

const argv = process.argv.slice(2);
const opt = (name) => {
  const a = argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
};

const LOOK = 'jellyfish-bloom';
const SEED = Number(process.env.JELLYFLAT_SEED) || 1104;
const WARM_S = Number(process.env.JELLYFLAT_WARM_S ?? 60);
const READ_S = Number(process.env.JELLYFLAT_SECONDS ?? 600);
const FPS = Number(process.env.JELLYFLAT_FPS) || 10;
const FW = Number(process.env.JELLYFLAT_W) || 320;
const FH = Number(process.env.JELLYFLAT_H) || 180;
const SIM = Number(process.env.JELLYFLAT_SIM) || 256;
const OUT = path.resolve(process.env.JELLYFLAT_OUT ?? 'scratch/jellyflat');
const MEDIAN_SPREAD_BAR = 0.5;
const PROBE_EVERY_MS = 8000;

let failed = 0;
let passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const ffmpeg = [process.env.FFMPEG, 'ffmpeg'].filter(Boolean).find(
  (t) => spawnSync(t, ['-version'], { stdio: 'ignore' }).status === 0,
);
if (!ffmpeg) {
  check('ffmpeg is available to generate silence and read frames', false, 'none on PATH and $FFMPEG unset');
  process.exit(1);
}

const ff = (args) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.slice(0, 6).join(' ')}: ${r.stderr.toString().slice(-400)}`);
  return r;
};

const median = (xs) => {
  const s = xs.filter((v) => v != null && Number.isFinite(v)).sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null;
};

function darkShares(samples, from, span = 60) {
  const perMin = [];
  const gap = 2;
  const rows = samples.map((s) => {
    const px = s.px;
    let dark = 0;
    const total = W * H;
    for (let i = 0; i < total * 3; i += 3) {
      const y = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
      if (y < 0.1) dark++;
    }
    return { t: s.t, dark: dark / total };
  });
  for (let m = 0; ; m++) {
    const a = from + span * m, b = a + span;
    if (!rows.length || b > rows[rows.length - 1].t + gap + 1e-6) break;
    const inside = rows.filter((r) => r.t >= a && r.t < b);
    if (!inside.length) break;
    perMin.push(median(inside.map((r) => r.dark)));
  }
  return perMin;
}

function judgeFilm(file, from, fps, keys = false) {
  const samples = readSamples(ffmpeg, file, keys ? { keys: true } : { every: 2, gap: 0.2, fps });
  const minutes = minutesOf(samples, { from, span: 60 });
  const dark = darkShares(samples, from, 60);
  const need = Math.max(2, Math.floor(READ_S / 60));
  if (minutes.length < need) {
    check(`film has ${need} whole minutes after warm-up`, false, `read ${minutes.length}`);
    return { ok: false, minutes, dark, medPattern: null, worstMedSpread: null, worstOwn: null };
  }
  const ref = minutes[0];
  const medPattern = median(minutes.map((m) => m.pattern));
  const medMotion = median(minutes.map((m) => m.motion));

  console.log(`\njellyflat: per minute after ${from} s warm-up (${minutes.length} minutes, ${keys ? 'keyframes' : `fps ${fps}`}${keys || typeof opt('read') === 'string' ? '' : `, sim ${SIM}`}):`);
  console.log('  min   light  (%m1)   colour  (%m1)   pattern  (%m1) (%med)   motion  (%m1) (%med)   dark<0.1');
  for (let i = 0; i < minutes.length; i++) {
    const m = minutes[i];
    const lp = ref.light > 0 ? (100 * m.light / ref.light).toFixed(1) : '  - ';
    const cp = ref.colour > 0 ? (100 * m.colour / ref.colour).toFixed(1) : '  - ';
    const pp = ref.pattern > 0 ? (100 * m.pattern / ref.pattern).toFixed(1) : '  - ';
    const pm = medPattern > 0 ? (100 * m.pattern / medPattern).toFixed(1) : '  - ';
    const mp = ref.motion > 0 ? (100 * m.motion / ref.motion).toFixed(1) : '  - ';
    const mm = medMotion > 0 ? (100 * m.motion / medMotion).toFixed(1) : '  - ';
    const dk = dark[i] != null ? `${(100 * dark[i]).toFixed(1)}%` : '-';
    console.log(
      `  ${String(i + 1).padStart(3)}  ${m.light.toFixed(4).padStart(6)} (${lp.padStart(5)}%)`
      + `  ${m.colour.toFixed(1).padStart(6)} (${cp.padStart(5)}%)`
      + `  ${m.pattern.toFixed(4).padStart(7)} (${pp.padStart(5)}%) (${pm.padStart(5)}%)`
      + `  ${m.motion.toFixed(4).padStart(6)} (${mp.padStart(5)}%) (${mm.padStart(5)}%)`
      + `   ${dk.padStart(6)}`,
    );
  }

  let worstMedSpread = { share: Infinity, at: 0, val: 0 };
  for (const m of minutes) {
    const share = medPattern > 0 ? m.pattern / medPattern : 0;
    if (share < worstMedSpread.share) worstMedSpread = { share, at: m.minute + 1, val: m.pattern };
  }
  const medOk = medPattern >= FLOOR.pattern && worstMedSpread.share >= MEDIAN_SPREAD_BAR;
  check(
    `pattern holds >= ${(MEDIAN_SPREAD_BAR * 100).toFixed(0)}% of median minute across all ${minutes.length} minutes`,
    medOk,
    `worst ${(worstMedSpread.share * 100).toFixed(1)}% at min ${worstMedSpread.at} (${worstMedSpread.val.toFixed(4)} vs median ${medPattern?.toFixed(4)})`,
  );

  const worstOwn = {};
  for (const k of ['light', 'colour', 'pattern', 'motion']) {
    if (!(ref[k] >= FLOOR[k])) {
      worstOwn[k] = { share: null, at: 1, val: ref[k], base: ref[k], ok: false, why: `minute 1 under floor ${FLOOR[k]} (${ref[k]?.toFixed(4)})` };
      check(`${k} holds >= ${(KEEP * 100).toFixed(0)}% of minute 1`, false, worstOwn[k].why);
      continue;
    }
    let least = Infinity, at = 1, val = ref[k];
    for (const m of minutes.slice(1)) {
      const s = m[k] / ref[k];
      if (s < least) { least = s; at = m.minute + 1; val = m[k]; }
    }
    const ok = least >= KEEP;
    worstOwn[k] = { share: least, at, val, base: ref[k], ok };
    check(
      `${k} holds >= ${(KEEP * 100).toFixed(0)}% of minute 1 across all ${minutes.length} minutes`,
      ok,
      `worst ${(least * 100).toFixed(1)}% at min ${at} (${val.toFixed(4)} vs min 1 ${ref[k].toFixed(4)})`,
    );
  }

  const ok = medOk && Object.values(worstOwn).every((v) => v.ok);
  return { ok, minutes, dark, medPattern, worstMedSpread, worstOwn };
}

async function run() {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const { AUTOPLAY, untilRunning } = await import('./recorder.mjs');
  const { isGpuEngine } = await import('./frame.mjs');
  const { workerQuery } = await import('./engineside.mjs');

  fs.mkdirSync(OUT, { recursive: true });
  const DIST = path.join(OUT, 'dist');
  const PORT = port(4379, 'JELLYFLAT_PORT');
  console.log(`jellyflat: building site into ${DIST}…`);
  execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_FIREBASE_HOSTED_SITE: '',
    },
  });

  const seconds = WARM_S + READ_S + 2;
  const soundDir = path.join(DIST, '__jellyflat');
  fs.mkdirSync(soundDir, { recursive: true });
  const wav = path.join(soundDir, 'silence.wav');
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=8000:cl=mono', '-t', String(seconds), '-c:a', 'pcm_s16le', wav]);

  const server = spawn('./node_modules/.bin/vite', ['preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], {
    detached: true,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* already stopped */ } };
  process.on('exit', stop);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
  await new Promise((r) => setTimeout(r, 2500));

  const film = path.join(OUT, `${LOOK}-seed${SEED}-sim${SIM}.mp4`);
  const browser = await launchChromium(chromium, { args: [AUTOPLAY] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));

  let fd = null, written = 0, closed = false;
  await page.exposeFunction('__jfOpen', () => { fd = fs.openSync(film, 'w'); written = 0; closed = false; });
  await page.exposeFunction('__jfWrite', (position, b64) => {
    const b = Buffer.from(b64, 'base64');
    fs.writeSync(fd, b, 0, b.length, position);
    written += b.length;
  });
  await page.exposeFunction('__jfClose', () => { if (fd !== null && !closed) { fs.closeSync(fd); closed = true; } });
  await page.exposeFunction('__jfAbort', () => { if (fd !== null && !closed) { fs.closeSync(fd); closed = true; } });
  await page.addInitScript(() => {
    const b64 = (u) => {
      let s = '';
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
      return btoa(s);
    };
    window.showSaveFilePicker = async (o) => {
      await window.__jfOpen();
      return {
        name: o?.suggestedName ?? 'film.mp4',
        remove: async () => window.__jfAbort(),
        createWritable: async () => ({
          write: async (p) => {
            const d = p.data instanceof Uint8Array
              ? p.data
              : new Uint8Array(p.data.buffer ?? p.data, p.data.byteOffset ?? 0, p.data.byteLength);
            await window.__jfWrite(p.position, b64(d));
          },
          close: async () => window.__jfClose(),
          abort: async () => window.__jfAbort(),
        }),
      };
    };
  });

  const url = `http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=${LOOK}&seed=${SEED}&sim=${SIM}${workerQuery()}`;
  await page.goto(url, { waitUntil: 'load' });
  let engine = null;
  for (let i = 0; i < 60 && !isGpuEngine(engine); i++) {
    await page.waitForTimeout(1000);
    engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null);
  }
  if (!isGpuEngine(engine)) throw new Error(`GPU solver never came up (${engine ?? 'no debug hook'})`);
  if (!(await untilRunning(page)).ok) throw new Error('the show loop never ran steadily');

  const evolving = await page.evaluate(async () => {
    const on = () => !!window.chromaglassCastState?.().isAutomated;
    if (!on()) window.chromaglassAction?.('automate-toggle');
    for (let i = 0; i < 20 && !on(); i++) await new Promise((r) => setTimeout(r, 100));
    return on();
  });
  if (!evolving) throw new Error('Evolve would not switch on');

  const solver = await page.evaluate(() => {
    const d = window.chromaglassDebug?.();
    return d ? `${d.engine}${d.rung ? ` · rung ${d.rung}` : ''}` : 'no debug hook';
  });
  console.log(`jellyflat: rendering ${seconds} s (${WARM_S} s warm-up + ${READ_S} s) at ${FW}x${FH}, ${FPS} fps, seed ${SEED}, sim ${SIM}, Evolve on, solver ${solver}…`);

  const probes = [];
  const t0 = Date.now();
  const sampleProbe = async () => {
    try {
      const p = await page.evaluate(() => {
        const d = window.chromaglassDebug?.();
        const s = window.chromaglassSettings?.();
        const layers = (d?.fluids ?? []).slice(0, 2).map((f, idx) => {
          if (!f) return null;
          const rd = f.readDensity;
          let mean = 0, sq = 0, dark = 0, max = 0, n = 0;
          if (rd && rd.length) {
            n = rd.length;
            for (let i = 0; i < n; i++) {
              const v = rd[i];
              mean += v;
              sq += v * v;
              if (v < 0.1) dark++;
              if (v > max) max = v;
            }
            mean /= n;
          }
          const std = n > 0 ? Math.sqrt(Math.max(0, sq / n - mean * mean)) : 0;
          return {
            idx,
            meanDensity: +(f.meanDensity ?? 0).toFixed(4),
            seedMean: f.seedMean != null ? +f.seedMean.toFixed(4) : null,
            seedBudget: f.seedBudget != null ? +f.seedBudget.toFixed(4) : null,
            rdMean: +mean.toFixed(4),
            rdStd: +std.toFixed(4),
            rdDark: n > 0 ? +(dark / n).toFixed(3) : null,
            rdMax: +max.toFixed(3),
            sparse: !!f.sparseDarkLook,
          };
        });
        return {
          simTime: +(d?.showTime ?? d?.time ?? 0),
          autoEvents: d?.autoEvents ?? null,
          layers,
          dials: s ? {
            dyeBudget: +(s.dyeBudget ?? 0).toFixed(3),
            evap: +(s.evaporationRate ?? 0).toFixed(5),
            diff: +(s.diffusionRate ?? 0).toFixed(6),
            turb: +(s.turbulenceScale ?? 0).toFixed(3),
            speed: +(s.globalSpeed ?? 0).toFixed(5),
            buoy: +(s.buoyancy ?? 0).toFixed(3),
            upright: +(s.plateUpright ?? 0).toFixed(3),
            adv: +(s.advection ?? 0).toFixed(3),
            gooey: +(s.gooeyEffect ?? 0).toFixed(3),
            damp: +(s.damping ?? 0).toFixed(4),
            heatDecay: +(s.heatDecay ?? 0).toFixed(4),
            exposure: +(s.exposure ?? 1).toFixed(3),
            auto: +(s.automateRate ?? 0).toFixed(3),
          } : null,
        };
      });
      const wallS = +((Date.now() - t0) / 1000).toFixed(1);
      const l0 = p.layers[0];
      const l1 = p.layers[1];
      console.log(
        `  [probe ${String(wallS).padStart(5)}s] L0 mean=${l0?.meanDensity} std=${l0?.rdStd} dark=${l0?.rdDark} max=${l0?.rdMax} seed=${l0?.seedMean}`
        + (l1 ? ` | L1 mean=${l1.meanDensity} std=${l1.rdStd} dark=${l1.rdDark}` : '')
        + ` | auto=${JSON.stringify(p.autoEvents)}`
        + ` | budget=${p.dials?.dyeBudget} evap=${p.dials?.evap} diff=${p.dials?.diff} turb=${p.dials?.turb} spd=${p.dials?.speed}`,
      );
      probes.push({ wallS, ...p });
    } catch (e) {
      console.log(`  [probe error] ${e.message?.slice(0, 120)}`);
    }
  };

  await sampleProbe();
  let polling = true;
  const pollLoop = (async () => {
    while (polling) {
      await new Promise((r) => setTimeout(r, PROBE_EVERY_MS));
      if (!polling) break;
      await sampleProbe();
    }
  })();

  const r = await page.evaluate(async ({ w, h, fps, seed }) => {
    const res = await fetch('/__jellyflat/silence.wav');
    if (!res.ok) return { phase: 'error', message: `silence.wav HTTP ${res.status}` };
    const song = await res.arrayBuffer();
    const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
    return { phase: x.phase, message: x.message };
  }, { w: FW, h: FH, fps: FPS, seed: SEED });
  polling = false;
  await pollLoop;
  await sampleProbe();

  const renderMin = (Date.now() - t0) / 60000;
  await page.close();
  await browser.close();
  if (r.phase !== 'done' || !closed) throw new Error(`render ended ${r.phase}: ${r.message}`);
  console.log(`jellyflat: rendered in ${renderMin.toFixed(1)} min (${(written / 1e6).toFixed(1)} MB)`);

  const judged = judgeFilm(film, WARM_S, FPS);
  const strip = path.join(OUT, `${LOOK}-seed${SEED}-sim${SIM}.jpg`);
  const nMins = judged.minutes.length;
  const stills = Array.from({ length: nMins }, (_, m) => WARM_S + 60 * m + 30);
  if (stills.length > 0) {
    ff([
      ...stills.flatMap((t) => ['-ss', String(t), '-i', film]),
      '-filter_complex',
      `${stills.map((_, i) => `[${i}:v]scale=320:180[s${i}]`).join(';')};${stills.map((_, i) => `[s${i}]`).join('')}hstack=${stills.length}`,
      '-frames:v', '1', '-q:v', '3', strip,
    ]);
    console.log(`jellyflat: contact strip at ${strip}`);
  }

  const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const reportPath = path.join(OUT, 'jellyflat.json');
  fs.writeFileSync(reportPath, JSON.stringify({
    sha, look: LOOK, seed: SEED, sim: SIM, fps: FPS, warmS: WARM_S, readS: READ_S,
    width: FW, height: FH, renderMinutes: +renderMin.toFixed(2), solver,
    ok: judged.ok, medPattern: judged.medPattern, worstMedSpread: judged.worstMedSpread,
    worstOwn: judged.worstOwn, minutes: judged.minutes, dark: judged.dark, probes,
  }, null, 2));
  console.log(`jellyflat: report at ${reportPath}`);
  if (judged.ok && !opt('keep') && !process.env.JELLYFLAT_KEEP) fs.rmSync(film, { force: true });
  else console.log(`jellyflat: film kept at ${film}`);
  fs.rmSync(DIST, { recursive: true, force: true });
}

if (typeof opt('read') === 'string') {
  judgeFilm(opt('read'), Number(opt('from') ?? WARM_S), Number(opt('fps') ?? FPS), Boolean(opt('keys')));
} else {
  await run();
}

const worstSpread = failed ? 'FAIL' : 'PASS';
console.log(`\njellyflat: ${passed} ok, ${failed} failed (${worstSpread})`);
process.exit(failed ? 1 : 0);
