#!/usr/bin/env node
/**
 * Ferrofluid smaller faults (PLAN 9d): sub-half brown ghost smears, Ferro
 * Maze's white table clipping (32% reported; bar < 5%), and the kick pulse.
 *
 *   npm run ferrofaults
 *
 * Each fault is measured on the real thin-gap Hele-Shaw GPU solver (`thinGap: 1`,
 * `384²`, `StandingFilm` prepared before step 0) and rendered through the real
 * plate shader (`scripts/lab.mjs`):
 *
 *   1. Sub-half brown ghost smears (Ferro Paint, Magnet Garden, Ferro Maze):
 *      in an immiscible Hele-Shaw cell, ferrofluid is either full (black) or
 *      absent (clear water/oil), not leaked into a broad `0.12..0.5` brown film.
 *      Measured after 240 steps (4 s at 60 Hz) as both the share of plate cells
 *      stuck in `0.12 < c < 0.5` (haze), the share reaching a solid core
 *      (`c >= 0.9`), and the rendered share of sub-half pixels darkened by more
 *      than 10% against the same dye with `phaseAmount: 0`. Mass conservation is
 *      checked across every run.
 *
 *   2. Ferro Maze white table clipping (< 5% blown):
 *      using the retired Ferro Maze preset's exact settings (`#f4f3ef` light
 *      table, `lampHotspot: 0`, `secondLamp: 0`, `lampGround: 0`, `phaseAmount: 1`)
 *      with its clear Pure White `[15]` liquid (`[0, 0, 0]` absorbance) over the
 *      grown maze, plus the bare `#f4f3ef` table control (no dye) and a dark
 *      ground control verifying Pure White is not erased when `ledPlatform` is
 *      off. On `origin/main`, `onGround` painted opaque `(1, 1, 1)` over the
 *      `#f4f3ef` table (~46% clipped to 255) and the meniscus `lens` multiplier
 *      clipped `#f4f3ef` to 255 (~1.6%).
 *
 *   3. Kick pulse (120 bpm):
 *      prints the steady-vs-kicked response for Ferro Maze (`0.45 -> 0.85`),
 *      Magnet Garden (shipped `kickHit` cord through `HitSource` + `CordGate`),
 *      and Ferro Paint (shipped `kickHit` cord). Ferro Maze's sub-onset pulse
 *      is asserted directly; Magnet Garden and Ferro Paint's standing-film lift
 *      and kick-gate pulse at 120 bpm are printed and tracked under open PR
 *      #2126 (PLAN 57-10) so this harness does not duplicate that PR's fix.
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 384;
const STEPS = 240;
const S = 420;

// Retired Ferro Maze preset settings (1cf565580^:src/presets.ts, retired into magnet-garden in #408).
const FERRO_MAZE = {
  ferroLabyrinth: 1,
  mazeDetail: 0.5,
  globalSpeed: 0.0095,
  surge: 0.3,
  layerCount: 1,
  blendMode: 'screen',
  gooeyEffect: 0.5,
  rotationSpeed: 0.018,
  centerGravity: 0.2,
  ledPlatform: true,
  ledMode: 'single',
  ledColor: '#f4f3ef',
  ledSpeed: 0.0,
  diffusionRate: 0,
  buoyancy: 0.2,
  advection: 0.35,
  damping: 0.985,
  heatDecay: 0.99,
  automateRate: 0.15,
  platePressure: 0.3,
  glassSmear: 0.1,
  rainDrip: 0.0,
  viscosity: 'thick',
  polarity: 0.8,
  evaporationRate: 0.003,
  airVelocity: 0.02,
  vibrationFrequency: 0.1,
  audioImpact: 0.5,
  blobSurfaceTension: 0.5,
  boundaryContrast: 0.2,
  saturationBoost: 1.0,
  dyeBudget: 0.6,
  glossiness: 0.15,
  postBlurRadius: 0.1,
  phaseAmount: 1,
  phaseScale: 0.4,
  phaseSharp: 0.75,
  magnetStrength: 0.45,
  magnetHeight: 0.4,
  magnetWalk: 0.3,
  beatSqueeze: 0.0,
  lampHotspot: 0.0,
  secondLamp: 0.0,
  lampGround: 0,
};

// Load live kick-cord modules in pure Node to report 120 bpm cord trajectories honestly.
mkdirSync('node_modules/.cache', { recursive: true });
const cordOut = `node_modules/.cache/ferrofaults-cord-${process.pid}.mjs`;
await build({
  stdin: {
    contents: `
      export { PRESETS } from './src/presets.ts';
      export { DEFAULT_SETTINGS } from './src/types.ts';
      export { HitSource } from './src/lib/hitSource.ts';
      export { CordGate } from './src/lib/areaCords.ts';
      export { SETTING_TRAVEL } from './src/lib/sceneMap.ts';
    `,
    resolveDir: '.',
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: cordOut,
  logLevel: 'warning',
});
const CORD = await import(`../${cordOut}`);
rmSync(cordOut, { force: true });

function kickTrajectory(presetId) {
  const preset = CORD.PRESETS.find((p) => p.id === presetId);
  const cord = preset.settings.sceneMappings.find((m) => m.feature === 'kickHit' && m.setting === 'magnetStrength');
  const base = preset.settings.magnetStrength ?? 0;
  const maxVal = CORD.SETTING_TRAVEL.magnetStrength.max ?? 3;
  const impact = preset.settings.audioImpact ?? 0.5;
  const hit = new CORD.HitSource();
  const gate = new CORD.CordGate();
  const seq = [];
  let minE = Infinity, maxE = -Infinity;
  // Two warm-up beats + one measured beat (30 steps at 60 Hz = 0.5 s at 120 bpm).
  for (let s = 0; s < 90; s++) {
    const t = s / 60;
    const beatIdx = Math.floor(t / 0.5);
    const beatT = beatIdx * 0.5;
    const reading = { silent: false, beat: { at: beatT, last: 1.0, strength: 1.0 }, onsets: { kick: { at: beatT, last: 1.0, strength: 1.0 } } };
    hit.update(reading, t);
    const env = gate.step(hit.value('kickHit'), 1 / 60, cord);
    const ms = Math.min(maxVal, base + env * cord.depth * impact * 4);
    if (s >= 60) {
      seq.push(ms);
      if (env < minE) minE = env;
      if (env > maxE) maxE = env;
    }
  }
  return { base, seq, minE, maxE, cord };
}

const mgCord = kickTrajectory('magnet-garden');
const fpCord = kickTrajectory('ferro-paint');

const { page, close } = await openLab();
try {
  const data = await page.evaluate(async ({ N, STEPS, S, FERRO_MAZE, mgSeq, fpSeq }) => {
    const phaseStats = (d, n) => {
      let tr = 0, hz = 0, hf = 0, fl = 0, sp = 0, mass = 0, area = 0, edge = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = d[x + y * n];
        mass += v;
        if (v > 0.01 && v <= 0.12) tr++;
        else if (v > 0.12 && v < 0.5) hz++;
        else if (v >= 0.5 && v < 0.9) hf++;
        else if (v >= 0.9 && v <= 1.05) fl++;
        else if (v > 1.05) sp++;
        const b = v > 0.5;
        if (b) area++;
        if (x + 1 < n && b !== (d[x + 1 + y * n] > 0.5)) edge++;
        if (y + 1 < n && b !== (d[x + (y + 1) * n] > 0.5)) edge++;
      }
      const tot = n * n;
      return {
        mass,
        tracePct: (100 * tr) / tot,
        hazePct: (100 * hz) / tot,
        halfPct: (100 * hf) / tot,
        fullPct: (100 * (fl + sp)) / tot,
        coverPct: (100 * area) / tot,
        width: edge ? (2 * area) / edge / n : 0,
      };
    };
    const smearStats = (px, px0, phase, n, S) => {
      let sub = 0, s10 = 0, s20 = 0, brown = 0, sub12 = 0, s12 = 0;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const fx = 0.5 + ((x + 0.5) / S - 0.5) / 1.5;
        const fy = 0.5 - ((y + 0.5) / S - 0.5) / 1.5;
        const ph = phase[Math.floor(fx * n) + Math.floor(fy * n) * n];
        if (ph >= 0.5) continue;
        const k = (x + y * S) * 4;
        const l = 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2];
        const l0 = 0.299 * px0[k] + 0.587 * px0[k + 1] + 0.114 * px0[k + 2];
        const drop = (l0 - l) / Math.max(l0, 1);
        sub++;
        if (drop > 0.10) s10++;
        if (drop > 0.20) s20++;
        if (drop > 0.10 && px[k] > px[k + 1] && px[k + 1] > px[k + 2]) brown++;
        if (ph > 0.12) { sub12++; if (drop > 0.10) s12++; }
      }
      return {
        smear10Pct: (100 * s10) / Math.max(1, sub),
        smear20Pct: (100 * s20) / Math.max(1, sub),
        brownPct: (100 * brown) / Math.max(1, sub),
        hazeSmear10Pct: (100 * s12) / Math.max(1, sub12),
      };
    };
    const clipStats = (px, S) => {
      let any255 = 0, any253 = 0, all253 = 0, lum250 = 0, meanL = 0;
      const tot = S * S;
      for (let i = 0; i < tot; i++) {
        const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        meanL += l;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx >= 255) any255++;
        if (mx >= 253) any253++;
        if (mn >= 253) all253++;
        if (l >= 250) lum250++;
      }
      return {
        meanL: meanL / tot,
        any255Pct: (100 * any255) / tot,
        any253Pct: (100 * any253) / tot,
        all253Pct: (100 * all253) / tot,
        lum250Pct: (100 * lum250) / tot,
      };
    };
    const frameDiff = (a, b) => {
      let sum = 0, gt10 = 0;
      const tot = a.length / 4;
      for (let i = 0; i < tot; i++) {
        const k = i * 4;
        const d = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
        sum += d;
        if (d > 10) gt10++;
      }
      return { mean: sum / tot, gt10Pct: (100 * gt10) / tot };
    };
    const phaseDiff = (a, b) => {
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
      return sum / a.length;
    };
    const meanTop = (d) => {
      let s = 0, c = 0;
      for (let i = 0; i < d.length; i++) if (d[i] > 1.05) { s += d[i]; c++; }
      return c ? s / c : 0;
    };

    const pourPaint = () => {
      const r = 0.02 + 0.3 * 0.066;
      const count = Math.round(0.4 / ((0.9 * Math.PI * r * r) / 2));
      for (let k = 0; k < count; k++) {
        lab.addPhase(0.03 + 0.94 * ((0.5 + k * 0.7548776662466927) % 1), 0.03 + 0.94 * ((0.5 + k * 0.5698402909980532) % 1), r, 0.9);
      }
    };
    const pourRing = (scale) => {
      const count = Math.round(3 + (1 - scale) * 22);
      const r = 0.04 + scale * 0.16;
      for (let k = 0; k < count; k++) {
        const a = k * 2.399963229728653;
        const rad = 0.16 + 0.3 * ((k * 0.6180339887) % 1);
        lab.addPhase(0.5 + Math.cos(a) * rad, 0.5 + Math.sin(a) * rad, r, 0.9);
      }
    };

    const runLook = async (pourFn, dyeFn, stepP, lookSettings, kickSeq) => {
      await lab.create(N);
      await lab.prepareFilm();
      dyeFn();
      lab.flush();
      await lab.step(1, { thinGap: 1 });
      pourFn();
      lab.flush();
      const mass0 = phaseStats((await lab.phase()).data, N).mass;
      const baseP = { ...stepP, thinGap: 1 };
      await lab.step(STEPS, baseP);
      const ph = await lab.phase();
      const pStats = phaseStats(ph.data, ph.n);
      const px = await lab.render(S, lookSettings, {});
      const px0 = await lab.render(S, { ...lookSettings, phaseAmount: 0 }, {});
      const smear = smearStats(px, px0, ph.data, ph.n, S);
      const clip = clipStats(px, S);

      // Measure one 120 bpm beat steady vs kicked sequentially from the settled plate.
      let prevPx = px, prevPh = ph.data;
      let steadyFrameD = 0, steadyPhaseD = 0, steadyTopMin = Infinity, steadyTopMax = -Infinity;
      for (let b = 0; b < 5; b++) {
        await lab.step(6, baseP);
        const curPh = (await lab.phase()).data;
        const curPx = await lab.render(S, lookSettings, {});
        steadyFrameD = Math.max(steadyFrameD, frameDiff(prevPx, curPx).mean);
        steadyPhaseD = Math.max(steadyPhaseD, phaseDiff(prevPh, curPh));
        const mt = meanTop(curPh);
        steadyTopMin = Math.min(steadyTopMin, mt);
        steadyTopMax = Math.max(steadyTopMax, mt);
        prevPx = curPx;
        prevPh = curPh;
      }
      let kickFrameD = 0, kickPhaseD = 0, kickTopMin = Infinity, kickTopMax = -Infinity;
      for (let b = 0; b < 5; b++) {
        for (let j = 0; j < 6; j++) {
          const str = kickSeq[b * 6 + j];
          await lab.step(1, { ...baseP, magnetStrength: str });
        }
        const curPh = (await lab.phase()).data;
        const curPx = await lab.render(S, lookSettings, {});
        kickFrameD = Math.max(kickFrameD, frameDiff(prevPx, curPx).mean);
        kickPhaseD = Math.max(kickPhaseD, phaseDiff(prevPh, curPh));
        const mt = meanTop(curPh);
        kickTopMin = Math.min(kickTopMin, mt);
        kickTopMax = Math.max(kickTopMax, mt);
        prevPx = curPx;
        prevPh = curPh;
      }
      return {
        thinLive: lab.thinLive(),
        massDriftPct: (100 * Math.abs(pStats.mass - mass0)) / Math.max(mass0, 1),
        phase: pStats,
        smear,
        clip,
        kick: {
          steadyFrameD,
          kickFrameD,
          steadyPhaseD,
          kickPhaseD,
          steadyTopSwing: steadyTopMax - steadyTopMin,
          kickTopSwing: kickTopMax - kickTopMin,
        },
      };
    };

    const paintLook = lab.look('ferro-paint');
    const gardenLook = lab.look('magnet-garden');

    const paint = await runLook(
      pourPaint,
      () => {
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
          const c = paintLook.dyes[(i + j * 2) % paintLook.dyes.length];
          lab.dye(0.14 + i * 0.24, 0.14 + j * 0.24, 0.09, [c.r, c.g, c.b], 1.3);
        }
      },
      { ferroLabyrinth: 1, phaseSharp: 0.75, mazeDetail: 0.5, phaseDisplace: 1, magnetStrength: 0.6, magnetHeight: 0.3 * 0.8 },
      paintLook.settings,
      fpSeq,
    );

    const garden = await runLook(
      () => pourRing(0.3),
      () => {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const d = i === 0 ? 0 : 0.26;
          const c = gardenLook.dyes[i % gardenLook.dyes.length];
          lab.dye(0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.2, [c.r, c.g, c.b], 1.5);
        }
      },
      { ferroLabyrinth: 1, phaseSharp: 0.75, mazeDetail: 0, phaseDisplace: 0, magnetStrength: 0.9, magnetHeight: 0.3 * 0.8 },
      gardenLook.settings,
      mgSeq,
    );

    // Ferro Maze with no dye vs with its Pure White [15] clear liquid over #f4f3ef.
    const fmSeq = Array.from({ length: 30 }, (_, s) => 0.45 + 0.40 * Math.exp((-s / 60) / 0.25));
    const mazeBare = await runLook(
      () => pourRing(0.4),
      () => {},
      { ferroLabyrinth: 1, phaseSharp: 0.75, mazeDetail: 0.5, magnetStrength: 0.45, magnetHeight: 0.4 * 0.9 },
      FERRO_MAZE,
      fmSeq,
    );

    await lab.create(N);
    await lab.prepareFilm();
    lab.dye(0.5, 0.5, 0.9, [0, 0, 0], 1.2); // Pure White [15] = zero absorbance clear liquid
    lab.flush();
    await lab.step(1, { thinGap: 1 });
    pourRing(0.4);
    lab.flush();
    await lab.step(STEPS, { ferroLabyrinth: 1, phaseSharp: 0.75, mazeDetail: 0.5, magnetStrength: 0.45, magnetHeight: 0.4 * 0.9, thinGap: 1 });
    const mazeWhitePx = await lab.render(S, FERRO_MAZE, {});
    const mazeWhiteClip = clipStats(mazeWhitePx, S);
    const mazeWhiteLamp1Clip = clipStats(await lab.render(S, { ...FERRO_MAZE, lampGround: 1 }, {}), S);

    // Dark-ground control: Pure White with ledPlatform off must still render bright white.
    await lab.create(N);
    lab.dye(0.5, 0.5, 0.5, [0, 0, 0], 1.2);
    lab.flush();
    await lab.step(1, { thinGap: 1 });
    const darkPx = await lab.render(256, { ledPlatform: false, lampGround: 0, phaseAmount: 0, saturationBoost: 1 }, {});
    const kMid = (128 + 128 * 256) * 4;
    const darkWhiteMid = (darkPx[kMid] + darkPx[kMid + 1] + darkPx[kMid + 2]) / 3;

    return { paint, garden, mazeBare, mazeWhiteClip, mazeWhiteLamp1Clip, darkWhiteMid };
  }, { N, STEPS, S, FERRO_MAZE, mgSeq: mgCord.seq, fpSeq: fpCord.seq });

  const fmtPhase = (r) => `haze ${r.phase.hazePct.toFixed(1)}%, >=0.9 ${r.phase.fullPct.toFixed(1)}%, >=0.5 ${r.phase.coverPct.toFixed(1)}%, sub<0.5 smear>10% ${r.smear.smear10Pct.toFixed(1)}% (brown ${r.smear.brownPct.toFixed(1)}%), mass drift ${r.massDriftPct.toFixed(3)}%`;

  console.log('\n── 1. Sub-half brown ghost smears (384², thinGap=1, 240 steps) ──');
  console.log(`  ferro-paint:   ${fmtPhase(data.paint)} (thinLive=${data.paint.thinLive})`);
  console.log(`  magnet-garden: ${fmtPhase(data.garden)} (thinLive=${data.garden.thinLive})`);
  console.log(`  ferro-maze:    ${fmtPhase(data.mazeBare)} (thinLive=${data.mazeBare.thinLive})`);

  check('ferro-paint holds sharp cores without leaking into sub-half haze',
    data.paint.phase.hazePct <= 22 && data.paint.phase.fullPct >= 12 && data.paint.massDriftPct < 0.5,
    fmtPhase(data.paint));
  check('magnet-garden holds sharp cores without leaking into sub-half haze',
    data.garden.phase.hazePct <= 15 && data.garden.phase.fullPct >= 6 && data.garden.massDriftPct < 0.5,
    fmtPhase(data.garden));
  check('ferro-maze holds sharp cores without leaking into sub-half haze',
    data.mazeBare.phase.hazePct <= 8 && data.mazeBare.phase.fullPct >= 10 && data.mazeBare.massDriftPct < 0.5,
    fmtPhase(data.mazeBare));

  console.log('\n── 2. Ferro Maze white table clip (< 5% blown) ──');
  console.log(`  ferro-maze + Pure White [15] (lampGround=0): any255 ${data.mazeWhiteClip.any255Pct.toFixed(2)}%, all253 ${data.mazeWhiteClip.all253Pct.toFixed(2)}%, lum>=250 ${data.mazeWhiteClip.lum250Pct.toFixed(2)}%, meanL ${data.mazeWhiteClip.meanL.toFixed(1)}`);
  console.log(`  ferro-maze + Pure White [15] (lampGround=1): any255 ${data.mazeWhiteLamp1Clip.any255Pct.toFixed(2)}%, all253 ${data.mazeWhiteLamp1Clip.all253Pct.toFixed(2)}%, lum>=250 ${data.mazeWhiteLamp1Clip.lum250Pct.toFixed(2)}%`);
  console.log(`  ferro-maze bare #f4f3ef (no dye):            any255 ${data.mazeBare.clip.any255Pct.toFixed(2)}%, all253 ${data.mazeBare.clip.all253Pct.toFixed(2)}%, lum>=250 ${data.mazeBare.clip.lum250Pct.toFixed(2)}%`);
  console.log(`  dark-ground Pure White control (led off):    mid rgb mean ${data.darkWhiteMid.toFixed(1)}/255`);

  check('ferro-maze white table with clear liquid clips under 5% of the frame',
    data.mazeWhiteClip.any255Pct < 5 && data.mazeWhiteClip.all253Pct < 5,
    `any255 ${data.mazeWhiteClip.any255Pct.toFixed(2)}%, all253 ${data.mazeWhiteClip.all253Pct.toFixed(2)}% (bar < 5.00%)`);
  check('ferro-maze bare #f4f3ef meniscus does not clip the white table to 255',
    data.mazeBare.clip.any255Pct < 1,
    `any255 ${data.mazeBare.clip.any255Pct.toFixed(2)}% (bar < 1.00%)`);
  check('dark-ground control: Pure White still renders white with ledPlatform off',
    data.darkWhiteMid > 200,
    `mid rgb mean ${data.darkWhiteMid.toFixed(1)}/255`);

  console.log('\n── 3. Kick pulse (120 bpm, steady vs kicked) ──');
  const fmtKick = (name, k, extra = '') => `  ${name}: frameD ${k.steadyFrameD.toFixed(2)} -> ${k.kickFrameD.toFixed(2)} (${(k.kickFrameD / Math.max(k.steadyFrameD, 1e-6)).toFixed(2)}x), phaseD ${k.steadyPhaseD.toFixed(5)} -> ${k.kickPhaseD.toFixed(5)} (${(k.kickPhaseD / Math.max(k.steadyPhaseD, 1e-9)).toFixed(2)}x), topSwing ${k.steadyTopSwing.toFixed(4)} -> ${k.kickTopSwing.toFixed(4)}${extra}`;
  console.log(fmtKick('ferro-maze (0.45->0.85)', data.mazeBare.kick));
  console.log(fmtKick('magnet-garden (120bpm cord)', data.garden.kick, ` | gate env ${mgCord.minE.toFixed(3)}..${mgCord.maxE.toFixed(3)} [tracked by PR #2126 / 57-10]`));
  console.log(fmtKick('ferro-paint (120bpm cord)  ', data.paint.kick, ` | gate env ${fpCord.minE.toFixed(3)}..${fpCord.maxE.toFixed(3)} [tracked by PR #2126 / 57-10]`));

  check('ferro-maze responds visibly to a bass kick pulse',
    data.mazeBare.kick.kickFrameD >= 1.3 * data.mazeBare.kick.steadyFrameD
      && data.mazeBare.kick.kickPhaseD >= 1.3 * data.mazeBare.kick.steadyPhaseD,
    `frameD ${data.mazeBare.kick.steadyFrameD.toFixed(2)} -> ${data.mazeBare.kick.kickFrameD.toFixed(2)} (${(data.mazeBare.kick.kickFrameD / Math.max(data.mazeBare.kick.steadyFrameD, 1e-6)).toFixed(2)}x), phaseD ${data.mazeBare.kick.steadyPhaseD.toFixed(5)} -> ${data.mazeBare.kick.kickPhaseD.toFixed(5)}`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
