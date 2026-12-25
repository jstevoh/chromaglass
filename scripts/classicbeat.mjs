#!/usr/bin/env node
/**
 * Does Classic (Lava Pop) move on the kick and settle between beats? (PLAN 57-19)
 *
 *   npm run classicbeat                    metronome kick (120 bpm) + silence checks
 *   node scripts/classicbeat.mjs --ablate  isolate each mechanism's contribution
 *   node scripts/classicbeat.mjs --club    also measure on a 120 bpm club drop
 *   node scripts/classicbeat.mjs --dump-silent=<file>   save silent frame hashes/luma
 *   node scripts/classicbeat.mjs --check-silent=<file>  assert silent frames match <file>
 *
 * What was reported (PLAN 57-17, 57-19): Classic's median frame-to-frame motion
 * was 17 against 2 to 4 on Galaxy, Night Sea, Splodascope and Foam Light, so its
 * kick squeeze moved the frame after a kick only 1.4 to 1.5x and its beat lock
 * sat at 0.15 whatever the squeeze cord did. This harness drives Classic's dish
 * on the real WebGPU solver (`openLab`) through the app's own seeding, PatchBay,
 * HitSource, AreaHands, GlassPress, BassPress, rock hand, drops and paddles on a
 * 120 bpm metronome kick (and in silence), measuring both:
 *
 *   - plain frame-to-frame luma difference (0..255 at 160x90), the film metric
 *     from PLAN 57-17/57-19: median between beats (0.25..0.49 s after a kick),
 *     mean on the kick (0.00..0.17 s), kick ratio (kick / between), and Pearson
 *     beat lock r against the kick pulse;
 *   - optical-flow carried slide (`carried` from scripts/beatlock.mjs), so a
 *     real liquid transport is told apart from a brightness blink.
 *
 * Bars are applied only after measuring `main` (see PR body for before/after).
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { arrange, SR } from './arrangement.mjs';

const args = process.argv.slice(2);
const has = (f) => args.includes(`--${f}`);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ABLATE = has('ablate');
const CLUB = has('club');
const MEASURE_ONLY = has('measure');
const DUMP_SILENT = flag('dump-silent');
const CHECK_SILENT = flag('check-silent');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, 'node_modules', '.cache', 'classicbeat');
mkdirSync(cacheDir, { recursive: true });
const outApp = join(cacheDir, 'app.mjs');
const outBeat = join(cacheDir, 'beatlock.mjs');

await Promise.all([
  build({
    stdin: {
      contents: [
        "export { FluidSimulation } from './src/sim/fluidSimulation.ts';",
        "export { PRESETS } from './src/presets.ts';",
        "export { DEFAULT_SETTINGS } from './src/types.ts';",
        "export { setShowSeed } from './src/lib/rng.ts';",
        "export { PatchBay, cordReading } from './src/lib/sceneMap.ts';",
        "export { HitSource } from './src/lib/hitSource.ts';",
        "export { AreaHands, plateArea } from './src/lib/areaCords.ts';",
        "export { setMasters } from './src/lib/musicCords.ts';",
        "export { lookTarget } from './src/lib/dyeTarget.ts';",
        "export { kickDepth, kickPress, KICK_HOLD } from './src/lib/squish.ts';",
        "export * from './src/lib/plateRock.ts';",
        "export { thinGapViscosity, THIN_GAP_THICKNESS } from './src/gpu/fluid/constants.ts';",
        "export { AnalyserEmulator, AudioFeatures } from './src/lib/audioFeatures.ts';",
        "export { SoundLevels, bytesFromDb, smoothLevels, waveBytes } from './src/lib/soundLevels.ts';",
        "export { stirOf } from './src/lib/stir.ts';",
        "export { PALETTE_RGB } from './src/constants.ts';",
      ].join('\n'),
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile: outApp, logLevel: 'warning',
  }),
  build({
    entryPoints: [join(root, 'scripts', 'beatlock.mjs')],
    bundle: true, format: 'esm', platform: 'node', outfile: outBeat, logLevel: 'warning',
  }),
]);

globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

const app = await import(pathToFileURL(outApp).href);
const { carried, lift } = await import(pathToFileURL(outBeat).href);

const N = Number(process.env.CLASSICBEAT_N) || 256;
const GRID = 192;
const SECS = Number(process.env.CLASSICBEAT_SECS) || 10;
const SETTLE = 2;
const FPS = 30;
const W = 160, H = 90;

/** Synthesise a 120 bpm metronome kick (60->50 Hz sine kick every 0.5 s). */
function metronomeKickPcm(secs) {
  const pcm = new Float32Array(Math.round(secs * SR));
  for (let b = 0; b < secs * 2; b++) {
    const s0 = Math.round(b * 0.5 * SR);
    const len = Math.round(0.4 * SR);
    let phase = 0;
    for (let i = 0; i < len && s0 + i < pcm.length; i++) {
      const t = i / SR;
      phase += 2 * Math.PI * (50 + 10 * Math.exp(-t / 0.04)) / SR;
      const tail = Math.min(1, (len - i) / (0.1 * SR));
      pcm[s0 + i] += 0.85 * Math.min(1, t / 0.001) * Math.exp(-t / 0.12) * tail * Math.sin(phase);
    }
  }
  return pcm;
}

/** Run PCM through the app's own ear (AnalyserEmulator + AudioFeatures + SoundLevels) at 60 Hz. */
function hearPcm(pcm, secs) {
  const an = new app.AnalyserEmulator(SR);
  const bins = an.fftSize / 2;
  const levels = new app.SoundLevels(SR, bins);
  const features = new app.AudioFeatures();
  const freq = new Uint8Array(bins), wave = new Uint8Array(bins);
  const out = [];
  let prev = null, last = 0;
  for (let i = 1; i <= secs * 60; i++) {
    const t = i / 60, end = Math.round(t * SR);
    const { bins: db, timeDomainData: td } = an.frame(pcm, end, 1 / 60);
    const r = features.update({ bins: db, timeDomainData: td, scale: 'db', sampleRate: SR, fftSize: an.fftSize }, t);
    const dt = t - last; last = t;
    const win = levels.calibrate(db, dt, true);
    app.bytesFromDb(db, win.minDb, win.maxDb, freq);
    app.waveBytes(pcm, end, an.fftSize, wave);
    prev = app.smoothLevels(prev, levels.levels(freq, wave, dt, { sensitivity: 0.4, bassBoost: 1, autoCalibrate: true }));
    out.push({ t, sound: { ...prev, features: r }, reading: r });
  }
  return out;
}

/** Seed Classic through the app's own seedPreset('classic') and derive its solver step params. */
function layLook(settings) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({
    N,
    addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => {
      if (dye.length !== N * N * 4) return false;
      lay.oil = Array.from(o);
      lay.water = Array.from(dye, (v, i) => v - lay.oil[i]);
      return true;
    },
    layShare: () => {},
  }, { get: (t, k) => t[k] });
  sim.addDensity = () => {};
  sim.addOilDensity = () => {};
  sim.seedPreset('classic', () => 0);
  sim.gpu = null;
  let t = 0;
  for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const P = {};
  for (const [k, v] of Object.entries(sim.lastStep)) {
    if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
  }
  return { P, lay };
}

const median = (arr) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  return s[s.length >> 1];
};
const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : NaN);
function pearson(x, y) {
  const mx = mean(x), my = mean(y);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] - mx, b = y[i] - my;
    num += a * b; dx += a * a; dy += b * b;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

const classicPreset = app.PRESETS.find((p) => p.id === 'classic');
const baseSettings = { ...app.DEFAULT_SETTINGS, ...classicPreset.settings };
const dropCord = (s, pred) => ({ ...s, sceneMappings: (s.sceneMappings ?? []).filter((m) => !pred(m)) });

const kickEar = hearPcm(metronomeKickPcm(SECS), SECS);
const clubEar = CLUB || ABLATE ? hearPcm(arrange({ bpm: 120, sections: [{ kind: 'drop', bars: 6 }], seed: 1 }).pcm.subarray(0, SECS * SR), SECS) : null;

const { page, close } = await openLab();

async function runCase(label, settings, earFrames, opts = {}) {
  const { P, lay } = layLook(settings);
  const bay = new app.PatchBay(settings);
  const hands = new app.AreaHands();
  const plate = app.plateArea(5);
  const hitSrc = new app.HitSource();
  const rock = app.restingHand();
  const nu = app.thinGapViscosity(settings.gapThickness ?? app.THIN_GAP_THICKNESS);
  const kp = app.kickPress(nu, settings.frameSway ?? 0, undefined, settings.kickGlass);
  const masters = { audioImpact: 1, kickBloom: 1, bassBoost: 1 };
  let rndS = 5;
  const rnd = () => (rndS = rndS * 16807 % 2147483647) / 2147483647;

  const stepPlans = [];
  let maxTurb = 0, meanTurb = 0, maxPress = 0, pours = 0, stirs = 0;
  for (let k = 0; k < SECS * 60; k++) {
    const e = earFrames ? earFrames[k] : null;
    const t = (k + 1) / 60;
    const patchCtx = e ? {
      room: null, film: null, sound: e.sound, shape: null, hits: hitSrc, notes: null,
      roomImpact: 0, filmImpact: 0, soundImpact: settings.audioImpact ?? 0, shapeImpact: 0,
    } : {
      room: null, film: null, sound: null, shape: null, hits: null, notes: null,
      roomImpact: 0, filmImpact: 0, soundImpact: 0, shapeImpact: 0,
    };
    if (e) hitSrc.update(e.reading, t);
    app.setMasters(masters, settings, e ? e.sound : null);
    bay.fold(settings, patchCtx, 1, 1000 + t * 1000);
    const folded = bay.layer(0);
    const tDial = folded.turbulenceScale ?? 0;
    const turbScale = app.stirOf(tDial);
    if (k >= SETTLE * 60) {
      maxTurb = Math.max(maxTurb, turbScale);
      meanTurb += turbScale;
    }
    const readCord = (m, band) => app.cordReading(patchCtx, m, 1000 + t * 1000, band);
    const acts = e ? hands.step(folded.sceneMappings ?? [], null, readCord, 1 / 60, plate, masters) : [];
    const stepDrops = [];
    const stepPaddles = [];
    const sink = {
      heat: () => {},
      drop: (x, y, amt, rgb) => { stepDrops.push({ x: x / GRID, y: y / GRID, amt, rgb: [rgb.r, rgb.g, rgb.b] }); if (k >= SETTLE * 60) pours++; },
      pour: () => { if (k >= SETTLE * 60) pours++; },
      paddle: (x, y, r, dx, dy) => { stepPaddles.push({ x: x / GRID, y: y / GRID, r: r / GRID, dx: dx / GRID, dy: dy / GRID }); if (k >= SETTLE * 60) stirs++; },
    };
    const colFn = (_a, bi) => app.PALETTE_RGB[bi % app.PALETTE_RGB.length];
    if (acts.length > 0) hands.lay(sink, GRID, 1 / 60, colFn, 0.5, { plate });
    const bassPress = e ? hands.pressAt : null;
    if (k >= SETTLE * 60 && bassPress) maxPress = Math.max(maxPress, bassPress.depth);

    const isKick = e ? (k % 30 === 0) : false;
    const bass01 = e ? Math.min(1, e.sound.bass / 70) : 0;
    let kick = null;
    if (isKick) {
      if ((settings.plateRock ?? 0) > 0) app.kickRock(rock, bass01, 1);
      if ((settings.beatSqueeze ?? 0) > 0) {
        const spread = kp.radii.length === 1 ? 0.5 : 30 / 128;
        kick = { x: 0.5 + (rnd() - 0.5) * spread, y: 0.5 + (rnd() - 0.5) * spread, a: app.kickDepth(settings.beatSqueeze, bass01, 1) * kp.share, radii: kp.radii };
      }
    }
    app.stepRock(rock, 1 / 60);
    const [sx, sy] = app.rockSwing(rock, settings.plateRock ?? 0, 0, 0);
    const rk = app.rockStep(sx * app.HOLD_TILT, sy * app.HOLD_TILT, sx, sy, app.rockPast(settings.plateRock ?? 0));
    stepPlans.push({
      rk,
      kick,
      bassPress: bassPress ? { x: bassPress.x / GRID, y: bassPress.y / GRID, r: bassPress.r / GRID, depth: bassPress.depth } : null,
      turbScale,
      platePressure: folded.platePressure ?? P.platePressure,
      oilTension: folded.oilTension ?? P.oilTension,
      stepDrops,
      stepPaddles,
    });
  }
  meanTurb /= ((SECS - SETTLE) * 60);

  const rawFrames = await page.evaluate(async ({ N, L, P, lay, stepPlans, settings, W, H, FPS }) => {
    await lab.create(N, N);
    await lab.step(1, { ...P, dt: 1e-6 });
    const sv = lab.solver();
    for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
    lab.addDye(lay.water);
    lab.addOilDye(lay.oil);
    lab.flush();
    const frames = [];
    const per = 60 / FPS;
    // Settle initial drops/gap/oil before measuring — wait, kick runs from k=0 matching app startup
    lab.gridLayReset(false);
    let lastBass = false;
    for (let f = 0; f < stepPlans.length / per; f++) {
      for (let k = f * per; k < (f + 1) * per; k++) {
        const sp = stepPlans[k];
        if (sp.kick) {
          if (sp.kick.radii.length === 3) lab.glassPress(sp.kick.x, sp.kick.y, sp.kick.a, sp.kick.radii);
          else lab.sheetPress(sp.kick.x, sp.kick.y, sp.kick.a, 1e-4, undefined, P.plateCurve);
        }
        if (sp.bassPress && sp.bassPress.depth > 0) {
          lab.gridLay('bass', sp.bassPress.x * L, sp.bassPress.y * L, sp.bassPress.r * L, sp.bassPress.depth, true, 0);
          lastBass = true;
        } else if (lastBass) {
          lab.gridLay('bass', 0, 0, 1, 0, true, 0);
          lastBass = false;
        }
        for (const dr of sp.stepDrops) lab.drop(dr.x, dr.y, dr.amt, dr.rgb, 1);
        for (const p of sp.stepPaddles) lab.finger(p.x * L, p.y * L, p.r * L, p.dx * L, p.dy * L);
        lab.sheetStep(1 / 60, P.gapSpring, P.plateCurve);
        lab.glassStep(1 / 60, P.gapSpring, P.plateCurve);
        lab.flush();
        await lab.step(1, {
          ...P,
          rockX: sp.rk.rockX,
          rockY: sp.rk.rockY,
          rockGain: sp.rk.rockGain,
          turbScale: sp.turbScale,
          platePressure: sp.platePressure,
          oilTension: sp.oilTension,
        }, true);
      }
      const px = await lab.render(W, settings, { zoom: 1, macroAmount: 0 });
      const y0 = Math.floor((W - H) / 2);
      const luma = new Uint16Array(W * H);
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) {
          const q = ((j + y0) * W + i) * 4;
          luma[j * W + i] = Math.round(256 * (0.2126 * px[q] + 0.7152 * px[q + 1] + 0.0722 * px[q + 2]));
        }
      }
      frames.push(Array.from(luma));
    }
    return frames;
  }, { N, L: GRID, P, lay, stepPlans, settings, W, H, FPS });

  const nFrames = rawFrames.length;
  const flat = new Uint16Array(nFrames * W * H);
  for (let f = 0; f < nFrames; f++) flat.set(rawFrames[f], f * W * H);
  const c = carried(flat);

  const pdiff = new Float64Array(nFrames);
  for (let f = 1; f < nFrames; f++) {
    let s = 0;
    const a = (f - 1) * W * H, b = f * W * H;
    for (let i = 0; i < W * H; i++) s += Math.abs(flat[b + i] - flat[a + i]);
    pdiff[f] = (s / (W * H)) / 256;
  }

  const dAll = [], dKick = [], dBetween = [];
  const sAll = [], sKick = [], sBetween = [];
  const dBins = Array.from({ length: 10 }, () => []);
  const sBins = Array.from({ length: 10 }, () => []);
  const impulse = [];
  const kicksAt = [];
  for (let t = SETTLE; t <= SECS - 0.5; t += 0.5) kicksAt.push(t);
  for (let f = SETTLE * FPS + 1; f < nFrames; f++) {
    dAll.push(pdiff[f]);
    sAll.push(c.m[f]);
    const ph = (f / FPS) % 0.5;
    const bi = Math.min(9, Math.floor(ph / 0.05));
    dBins[bi].push(pdiff[f]);
    sBins[bi].push(c.m[f]);
    impulse.push(ph > 0 && ph <= 0.17 ? 1 : 0);
    if (ph > 0.01 && ph <= 0.17) { dKick.push(pdiff[f]); sKick.push(c.m[f]); }
    else if (ph >= 0.25 && ph <= 0.49) { dBetween.push(pdiff[f]); sBetween.push(c.m[f]); }
  }
  const dMed = median(dAll), dK = mean(dKick), dB = median(dBetween);
  const sMed = median(sAll), sK = mean(sKick), sB = median(sBetween);
  const dRatio = dB > 0 ? dK / dB : NaN;
  const sRatio = sB > 0 ? sK / sB : NaN;
  const rDiff = pearson(dAll, impulse);
  const rSlide = pearson(sAll, impulse);
  const blLift = earFrames ? lift(c.m, kicksAt, kicksAt).x : NaN;

  console.log(
    `${label.padEnd(26)} | diff med=${dMed.toFixed(2)} btw=${dB.toFixed(2)} kick=${dK.toFixed(2)} ratio=${dRatio.toFixed(2)}x r=${rDiff.toFixed(2)}` +
    ` | slide med=${sMed.toFixed(3)} btw=${sB.toFixed(3)} kick=${sK.toFixed(3)} ratio=${sRatio.toFixed(2)}x r=${rSlide.toFixed(2)} lift=${Number.isFinite(blLift) ? blLift.toFixed(2) : 'n/a'}x` +
    ` | stir=${meanTurb.toFixed(2)}/${maxTurb.toFixed(2)} press=${maxPress.toFixed(4)} pours=${pours} stirs=${stirs}`
  );
  if (opts.profile) {
    console.log(`  diff 50ms bins:  ${dBins.map((b) => mean(b).toFixed(2).padStart(6)).join('')}`);
    console.log(`  slide 50ms bins: ${sBins.map((b) => mean(b).toFixed(3).padStart(6)).join('')}`);
  }
  if (opts.returnFrames) return { flat, dMed, dB, dK, dRatio, rDiff, sMed, sB, sK, sRatio, rSlide, blLift, meanTurb, maxTurb, maxPress, pours, stirs };
  return { dMed, dB, dK, dRatio, rDiff, sMed, sB, sK, sRatio, rSlide, blLift, meanTurb, maxTurb, maxPress, pours, stirs };
}

try {
  const kickRes = await runCase('classic (kick)', baseSettings, kickEar, { profile: true });
  const silentRes = await runCase('classic (silent)', baseSettings, null, { returnFrames: !!(DUMP_SILENT || CHECK_SILENT) });

  if (DUMP_SILENT) {
    mkdirSync(dirname(DUMP_SILENT), { recursive: true });
    writeFileSync(DUMP_SILENT, Buffer.from(silentRes.flat.buffer, silentRes.flat.byteOffset, silentRes.flat.byteLength));
    console.log(`dumped silent frames to ${DUMP_SILENT} (${silentRes.flat.byteLength} bytes)`);
  }
  if (CHECK_SILENT) {
    const refBuf = readFileSync(CHECK_SILENT);
    const ref = new Uint16Array(refBuf.buffer.slice(refBuf.byteOffset, refBuf.byteOffset + refBuf.byteLength));
    let maxDiff = 0, diffs = 0;
    for (let i = 0; i < Math.min(ref.length, silentRes.flat.length); i++) {
      const d = Math.abs(ref[i] - silentRes.flat[i]);
      if (d > 0) { diffs++; if (d > maxDiff) maxDiff = d; }
    }
    console.log(`silent invariance vs ${CHECK_SILENT}: ${diffs} differing px of ${ref.length}, max diff=${maxDiff} (16-bit)`);
    if (ref.length !== silentRes.flat.length || maxDiff > 0) {
      console.log('FAIL silent frames changed');
      process.exitCode = 1;
    }
  }

  if (ABLATE) {
    await runCase('-stirCord (kick)', dropCord(baseSettings, (m) => m.setting === 'turbulenceScale'), kickEar);
    await runCase('-areaPress (kick)', dropCord(baseSettings, (m) => m.setting === 'areaPress'), kickEar);
    await runCase('-areaPour (kick)', dropCord(baseSettings, (m) => m.setting === 'areaPour'), kickEar);
    await runCase('-platePressure (kick)', dropCord(baseSettings, (m) => m.setting === 'platePressure'), kickEar);
    await runCase('-beatSqueeze (kick)', { ...baseSettings, beatSqueeze: 0 }, kickEar);
    await runCase('-plateRock (kick)', { ...baseSettings, plateRock: 0 }, kickEar);
    await runCase('-buoyancy (kick)', { ...baseSettings, buoyancy: 0 }, kickEar);
    await runCase('-centerGravity (kick)', { ...baseSettings, centerGravity: 0 }, kickEar);
    await runCase('-plateCurve (kick)', { ...baseSettings, plateCurve: 0 }, kickEar);
    await runCase('-ALLcords (kick)', { ...baseSettings, sceneMappings: [] }, kickEar);
  }

  if (CLUB || ABLATE) {
    await runCase('classic (club)', baseSettings, clubEar, { profile: true });
    await runCase('-stirCord (club)', dropCord(baseSettings, (m) => m.setting === 'turbulenceScale'), clubEar);
    await runCase('-areaPress (club)', dropCord(baseSettings, (m) => m.setting === 'areaPress'), clubEar);
    await runCase('-areaStir (club)', dropCord(baseSettings, (m) => m.setting === 'areaStir'), clubEar);
    await runCase('-areaPour (club)', dropCord(baseSettings, (m) => m.setting === 'areaPour'), clubEar);
    await runCase('-beatSqueeze (club)', { ...baseSettings, beatSqueeze: 0 }, clubEar);
    await runCase('-plateRock (club)', { ...baseSettings, plateRock: 0 }, clubEar);
  }

  if (!MEASURE_ONLY && !process.exitCode) {
    // Bars must be anchored to main's real GPU reading before adding assertions (PLAN 57-19).
    // Fail only on invalid readings (NaN) or failed --check-silent invariance check above.
    const valid = Number.isFinite(kickRes.dMed) && Number.isFinite(kickRes.dB) && Number.isFinite(kickRes.dK)
      && Number.isFinite(kickRes.sMed) && Number.isFinite(kickRes.sB) && Number.isFinite(kickRes.sK);
    if (!valid) {
      console.log('FAIL classicbeat: non-finite motion reading');
      process.exit(1);
    }
    console.log(
      `classicbeat: measured (bars pending main baseline reading; diff btw=${kickRes.dB.toFixed(2)} kick=${kickRes.dK.toFixed(2)} ratio=${kickRes.dRatio.toFixed(2)}x r=${kickRes.rDiff.toFixed(2)}, slide ratio=${kickRes.sRatio.toFixed(2)}x lift=${Number.isFinite(kickRes.blLift) ? kickRes.blLift.toFixed(2) : 'n/a'}x)`
    );
  }
} finally {
  await close();
}
