#!/usr/bin/env node
/**
 * Does the magnet pump on a 120 bpm kick (PLAN 57-10)?
 *
 *   npm run kickpump
 *
 * Reported from the "Ways the music moves the liquid" reel (docs/plan/57-ride-the-music.md):
 * the magnet pumps only a little on the kick. Three suspects were named:
 *
 *   1. `magnetPulse` capping at the dial (src/lib/magnetSize.ts);
 *   2. the spikes' growth time / lift curve in the standing film (src/gpu/standing.ts,
 *      src/gpu/wgsl/standing.ts) against a real ferrofluid's tens of milliseconds;
 *   3. `magnetWalk` drift walking the magnet off the visible frame (`uvToFluid` at 16:9).
 *
 * This harness prints all three static checks (using the live `src/` modules) and then
 * runs Magnet Garden's shipped physics and kick cord (`src/presets.ts`) on the real GPU
 * solver (`scripts/lab.mjs`) at 384², driven by a 120 bpm metronome kick (every 0.5 s,
 * strength 1.0, at 60 Hz) at unchanged dial values.
 *
 * Four arms, each warmed up 240 steps (4 s) at resting `magnetStrength = 0.9` on a pool
 * of radius 0.18, then run 4 beats (120 steps = 2 s, sampled every 3 steps = 50 ms):
 *   - `shipped`: Magnet Garden's real `HitSource` + `CordGate` kick cord, stationary
 *     at (0.5, 0.5) to isolate the field/film/gate response from walk drift;
 *   - `steady`: constant `magnetStrength = 0.9` (no kick control);
 *   - `walked`: shipped kick cord + shipped `magnetWalk = 0.7`, measuring both the
 *     magnet-following patch and the fixed plate-centre patch;
 *   - `stepReset`: no gate hold — `magnetStrength` stepping directly between 0.9 and
 *     the cord's peak on each beat (50 ms pulse, 450 ms rest) to isolate the film's
 *     field saturation & rise/fall time from the gate release.
 *
 * On each sample within r < 0.12 of the magnet:
 *   - `meanTop`: mean thickness of the tallest 5% of ferrofluid cells (c >= 0.5);
 *   - `peak`: tallest cell;
 *   - `cover`: share of cells with c >= 0.5;
 *   - `domes`: local peaks > 1.5;
 *   - `change`: mean |c(t) - c(t - 0.05 s)| across the patch (beat-locked motion).
 *
 * Primary metric: the beat-locked peak-to-trough swing of `meanTop` (and `cover`,
 * `peak`, `change`) averaged over beats 1..3 (skipping beat 0), on the shipped arm
 * minus the steady control.
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { openLab } from './lab.mjs';

const BPM = 120;
const BEAT_S = 60 / BPM; // 0.5 s
const STEP_HZ = 60;
const DT = 1 / STEP_HZ;
const N = 384;
const POOL_R = 0.18;
const NEAR_R = 0.12;
const WARM_STEPS = 240;
const BEATS = 4;
const BEAT_STEPS = Math.round(BEAT_S * STEP_HZ); // 30 steps
const SAMPLE_EVERY = 3; // 50 ms, 10 samples per beat
const MEASURE_STEPS = BEATS * BEAT_STEPS; // 120 steps

// Load live TS helpers (pure Node, no WebGPU globals needed).
mkdirSync('node_modules/.cache', { recursive: true });
const bundleOut = `node_modules/.cache/kickpump-${process.pid}.mjs`;
await build({
  stdin: {
    contents: `
      export { PRESETS } from './src/presets.ts';
      export { DEFAULT_SETTINGS } from './src/types.ts';
      export { SETTING_TRAVEL } from './src/lib/sceneMap.ts';
      export { magnetDepth, magnetRadiusAt } from './src/lib/magnetSize.ts';
      export { HitSource } from './src/lib/hitSource.ts';
      export { CordGate, GATE_HYSTERESIS } from './src/lib/areaCords.ts';
      export { musicHands } from './src/lib/soundLevels.ts';
      export { discOnAxis, discGap, discFieldVec } from './src/gpu/wgsl/magnetDisc.ts';
      export { SPIKE_ONSET, SPIKE_FULL, SPIKE_B_REF, MAGNET_BR, FERRO_LC_METRES, FERRO_DENSITY, WATER_DENSITY, fieldOnAxis, ferroOnsetTesla } from './src/gpu/wgsl/spikes.ts';
      export { LIFT_ONSET, FILM_H0, filmLiftOf } from './src/gpu/wgsl/standing.ts';
      export { layerMagnetisation, COIL_TESLA } from './src/gpu/fluid/mazeBond.ts';
      export { MAGNET_GAIN, MAGNET_CAP, SPIKE_PULL, MAZE_GAIN } from './src/gpu/fluid/constants.ts';
      export { magnetPeakGrad } from './src/gpu/fluid/phase.ts';
    `,
    resolveDir: '.',
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundleOut,
  logLevel: 'warning',
});
const H = await import(`../${bundleOut}`);
rmSync(bundleOut, { force: true });

// ── Static diagnosis of all three 57-10 suspects ────────────────────────────
function countMagnetPulseRefs(dir) {
  const hits = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(name)) {
        const text = readFileSync(p, 'utf8');
        text.split('\n').forEach((line, idx) => {
          if (line.includes('magnetPulse')) hits.push(`${p}:${idx + 1}`);
        });
      }
    }
  };
  walk(dir);
  return hits;
}

const mgPreset = H.PRESETS.find((p) => p.id === 'magnet-garden');
if (!mgPreset) throw new Error('missing magnet-garden preset');
const s = { ...H.DEFAULT_SETTINGS, ...mgPreset.settings };
const kickCord = s.sceneMappings.find((m) => m.setting === 'magnetStrength' && m.feature === 'kickHit');
if (!kickCord) throw new Error('missing magnetStrength kickHit cord on magnet-garden');

const travel = H.SETTING_TRAVEL.magnetStrength;
const drive = H.musicHands(s.audioImpact, undefined) * (s.soundImpact ?? 1);
const hMG = H.magnetDepth(s.magnetHeight, s.phaseScale);
const rMG = H.magnetRadiusAt(s.magnetSize);
const T_PER_SHARE = H.SPIKE_B_REF * H.MAGNET_BR;
const MU0 = 4e-7 * Math.PI;
const FILM_SECOND = (3 * 0.006) / (H.FERRO_LC_METRES * (H.FERRO_DENSITY - H.WATER_DENSITY) * 9.81);
const onsetT = H.ferroOnsetTesla();
const Mc = H.layerMagnetisation(onsetT);
const lang = (x) => (x < 1e-3 ? x / 3 : 1 / Math.tanh(Math.min(x, 20)) - 1 / x);
const GnowOf = (b) => H.filmLiftOf(b);
const GmainOf = (b) => {
  const sc = H.SPIKE_ONSET / H.LIFT_ONSET;
  const l0 = lang(H.LIFT_ONSET);
  const rn = lang(b / sc) / l0;
  return 2 * rn * rn;
};
const GrealOf = (b) => {
  const M = H.layerMagnetisation(b * T_PER_SHARE);
  return 2 * (M / Mc) ** 2;
};
const tauMsOf = (G) => {
  const disc = 9 * G * G - 32;
  if (disc <= 0) return Infinity;
  const kMax = (3 * G + Math.sqrt(disc)) / 8;
  const rate = H.FILM_H0 ** 3 * kMax * kMax * (G * kMax - kMax * kMax - 1);
  return rate > 0 ? (1000 * FILM_SECOND) / rate : Infinity;
};

// Simulate the shipped HitSource + CordGate at 120 bpm for 6 beats (3 s).
const hs = new H.HitSource();
const gate = new H.CordGate();
const shippedStrengths = [];
const shippedEnvs = [];
for (let i = 0; i < WARM_STEPS + MEASURE_STEPS; i++) {
  const t = i * DT;
  if (i < WARM_STEPS) {
    shippedEnvs.push(0);
    shippedStrengths.push(s.magnetStrength);
    continue;
  }
  const mt = (i - WARM_STEPS) * DT;
  const beatAt = Math.floor(mt / BEAT_S) * BEAT_S;
  hs.update({ onsets: { kick: { at: beatAt, last: 1.0, strength: 1.0 } }, silent: false }, mt);
  const kh = hs.value('kickHit');
  const env = gate.step(kh, DT, kickCord);
  const moved = s.magnetStrength + env * kickCord.depth * drive * (travel.max - travel.min);
  const str = Math.max(travel.min, Math.min(travel.max, moved));
  shippedEnvs.push(env);
  shippedStrengths.push(str);
}

// Steady beat 2..3 (after initial gate ramp) min/max:
const b2Start = WARM_STEPS + 2 * BEAT_STEPS;
const b2End = WARM_STEPS + 3 * BEAT_STEPS;
const envMin = Math.min(...shippedEnvs.slice(b2Start, b2End));
const envMax = Math.max(...shippedEnvs.slice(b2Start, b2End));
const strMin = Math.min(...shippedStrengths.slice(b2Start, b2End));
const strMax = Math.max(...shippedStrengths.slice(b2Start, b2End));
const strPeakRaw = Math.min(travel.max, s.magnetStrength + kickCord.depth * drive * (travel.max - travel.min));
const bRest = H.fieldOnAxis(s.magnetStrength, hMG, rMG);
const bMin = H.fieldOnAxis(strMin, hMG, rMG);
const bMax = H.fieldOnAxis(strMax, hMG, rMG);

// Walk range vs 16:9 uvToFluid visible box (resolution 1920x1080, camZoom 1, camCenter 0.5, 0.5).
const walk = s.magnetWalk;
const walkXLo = 0.5 - 0.34 * walk;
const walkXHi = 0.5 + 0.34 * walk;
const walkYLo = 0.5 - 0.28 * walk;
const walkYHi = 0.5 + 0.28 * walk;
const visXHalf = 0.5 / 1.5;
const visYHalf = (1080 / 1920) * 0.5 / 1.5;

const pulseRefs = countMagnetPulseRefs('src');
console.log('=== 57-10 static diagnosis (magnet-garden, unchanged dials) ===');
console.log(`  1. magnetPulse refs in src/: ${pulseRefs.length} (${pulseRefs.join(', ')})`);
console.log(`     SETTING_TRAVEL.magnetStrength: ${travel.min}..${travel.max} (not capped at 1)`);
console.log(`     audioImpact=${s.audioImpact}, soundImpact=${s.soundImpact}, master gain=${drive.toFixed(3)}, cord depth=${kickCord.depth}, threshold=${kickCord.threshold}, release=${kickCord.release}s`);
console.log(`     120 bpm steady beat env: ${envMin.toFixed(3)}..${envMax.toFixed(3)} (gate hysteresis ${H.GATE_HYSTERESIS}; rest 0 -> peak 1)`);
console.log(`     magnetStrength rest=${s.magnetStrength.toFixed(3)}, beat=${strMin.toFixed(3)}..${strMax.toFixed(3)}, un-held peak=${strPeakRaw.toFixed(3)}`);
console.log(`  2. field & standing film (h=${hMG.toFixed(3)}, onset=${(onsetT * 1000).toFixed(2)} mT, FILM_SECOND=${(FILM_SECOND * 1000).toFixed(2)} ms):`);
console.log(`     rest B=${(bRest * T_PER_SHARE * 1000).toFixed(2)} mT (${(bRest / H.SPIKE_ONSET).toFixed(2)}x onset): standing G=${GnowOf(bRest).toFixed(3)} (old ${GmainOf(bRest).toFixed(3)}), real EFH1 G=${GrealOf(bRest).toFixed(1)}, linear tau=${tauMsOf(GnowOf(bRest)).toFixed(1)} ms`);
console.log(`     beat min B=${(bMin * T_PER_SHARE * 1000).toFixed(2)} mT: standing G=${GnowOf(bMin).toFixed(3)} (old ${GmainOf(bMin).toFixed(3)}), real EFH1 G=${GrealOf(bMin).toFixed(1)}, linear tau=${tauMsOf(GnowOf(bMin)).toFixed(1)} ms`);
console.log(`     beat max B=${(bMax * T_PER_SHARE * 1000).toFixed(2)} mT: standing G=${GnowOf(bMax).toFixed(3)} (old ${GmainOf(bMax).toFixed(3)}), real EFH1 G=${GrealOf(bMax).toFixed(1)}, linear tau=${tauMsOf(GnowOf(bMax)).toFixed(1)} ms`);
console.log(`     standing G swing on beat: +${((GnowOf(bMax) / GnowOf(bMin) - 1) * 100).toFixed(2)}% (rest->peak +${((GnowOf(bMax) / GnowOf(bRest) - 1) * 100).toFixed(2)}%); real EFH1 G swing: +${((GrealOf(bMax) / GrealOf(bMin) - 1) * 100).toFixed(1)}% (rest->peak +${((GrealOf(bMax) / GrealOf(bRest) - 1) * 100).toFixed(1)}%)`);
console.log(`  3. magnetWalk=${walk}: x ${walkXLo.toFixed(3)}..${walkXHi.toFixed(3)} (16:9 vis ${(0.5 - visXHalf).toFixed(3)}..${(0.5 + visXHalf).toFixed(3)}), y ${walkYLo.toFixed(3)}..${walkYHi.toFixed(3)} (16:9 vis ${(0.5 - visYHalf).toFixed(3)}..${(0.5 + visYHalf).toFixed(3)}) ${walkYLo < 0.5 - visYHalf || walkYHi > 0.5 + visYHalf ? '-> EXITS 16:9 FRAME' : '-> inside 16:9 frame'}`);
console.log(`     walk starts at t=0: (0.500, ${(0.5 + 0.28 * walk * Math.sin(1.1)).toFixed(3)}) (jumps +${(0.28 * walk * Math.sin(1.1)).toFixed(3)} in y from 0.500)`);

// Precompute step-reset magnet strengths (50 ms on, 450 ms off) and walk trajectory.
const stepResetStrengths = [];
const walkXs = [];
const walkYs = [];
let walkClock = 0;
for (let i = 0; i < WARM_STEPS + MEASURE_STEPS; i++) {
  if (i >= WARM_STEPS) walkClock += DT * 0.35 * (0.6 + 0.6 * walk);
  walkXs.push(Math.max(0.05, Math.min(0.95, 0.5 + 0.34 * walk * Math.sin(walkClock * 0.9))));
  walkYs.push(Math.max(0.05, Math.min(0.95, 0.5 + 0.28 * walk * Math.sin(walkClock * 1.3 + 1.1))));
  if (i < WARM_STEPS) { stepResetStrengths.push(s.magnetStrength); continue; }
  const inBeat = (i - WARM_STEPS) % BEAT_STEPS;
  stepResetStrengths.push(inBeat < 6 ? strPeakRaw : s.magnetStrength); // 100 ms pulse, 400 ms rest
}

const baseOver = {
  thinGap: 1,
  gapThickness: 0.72, // 'thick' viscosity in thinGap
  platePressure: s.platePressure,
  ferroLabyrinth: s.ferroLabyrinth,
  phaseSharp: s.phaseSharp,
  phaseDisplace: s.phaseDisplace,
  phaseTension: s.phaseScale * 0.45,
  mazeDetail: s.mazeDetail,
  magnetHeight: hMG,
  magnetRadius: rMG,
  magnetSeconds: DT,
};

console.log('\n=== GPU solver run (384^2, thinGap, magnet-garden, 120 bpm) ===');
const { page, close } = await openLab();
try {
  const runArm = (label, strengths, xs, ys) => page.evaluate(async ({ label, strengths, xs, ys, baseOver, N, POOL_R, NEAR_R, WARM_STEPS, MEASURE_STEPS, SAMPLE_EVERY }) => {
    await lab.create(N);
    await lab.prepareFilm();
    // Same dyed ground Magnet Garden uses, pooled ferrofluid centred on the arm's starting magnet.
    lab.dye(0.5, 0.5, 0.5, [0.95, 0.72, 0.15], 0.9);
    lab.flush();
    await lab.step(2, { ...baseOver, magnetStrength: 0, magnetX: xs[0], magnetY: ys[0] });
    lab.addPhase(xs[0], ys[0], POOL_R, 0.9);
    // Warm up at resting magnet strength so domes are already standing before beat 0.
    for (let i = 0; i < WARM_STEPS; i += 4) {
      const k = Math.min(4, WARM_STEPS - i);
      await lab.step(k, { ...baseOver, magnetStrength: strengths[i], magnetX: xs[i], magnetY: ys[i] });
    }
    const measurePatch = (d, cx, cy, prev) => {
      const vals = [];
      let peak = 0, cover = 0, cells = 0, l1 = 0;
      const r2max = NEAR_R * NEAR_R;
      const i0 = Math.max(0, Math.floor((cx - NEAR_R) * N));
      const i1 = Math.min(N - 1, Math.ceil((cx + NEAR_R) * N));
      const j0 = Math.max(0, Math.floor((cy - NEAR_R) * N));
      const j1 = Math.min(N - 1, Math.ceil((cy + NEAR_R) * N));
      for (let y = j0; y <= j1; y++) {
        const dy = (y + 0.5) / N - cy;
        for (let x = i0; x <= i1; x++) {
          const dx = (x + 0.5) / N - cx;
          if (dx * dx + dy * dy > r2max) continue;
          const idx = x + y * N;
          const v = d[idx];
          cells++;
          if (v > peak) peak = v;
          if (v >= 0.5) { cover++; vals.push(v); }
          if (prev) l1 += Math.abs(v - prev[idx]);
        }
      }
      vals.sort((a, b) => b - a);
      const topN = Math.max(1, Math.floor(vals.length * 0.05));
      let topSum = 0;
      for (let k = 0; k < topN; k++) topSum += vals[k];
      let sum = 0;
      for (let k = 0; k < vals.length; k++) sum += vals[k];
      return {
        peak,
        meanTop: vals.length ? topSum / topN : 0,
        meanFerro: vals.length ? sum / vals.length : 0,
        cover: cells ? cover / cells : 0,
        change: prev && cells ? l1 / cells : 0,
      };
    };
    const samples = [];
    let prev = null;
    for (let i = 0; i < MEASURE_STEPS; i++) {
      const idx = WARM_STEPS + i;
      await lab.step(1, { ...baseOver, magnetStrength: strengths[idx], magnetX: xs[idx], magnetY: ys[idx] });
      if ((i + 1) % SAMPLE_EVERY === 0) {
        const f = await lab.phase();
        const atMag = measurePatch(f.data, xs[idx], ys[idx], prev);
        const atMid = measurePatch(f.data, 0.5, 0.5, prev);
        samples.push({ step: i + 1, t: (i + 1) / 60, str: strengths[idx], mx: xs[idx], my: ys[idx], atMag, atMid });
        prev = f.data;
      }
    }
    return { label, filmSteps: lab.filmSteps(), samples };
  }, { label, strengths, xs, ys, baseOver, N, POOL_R, NEAR_R, WARM_STEPS, MEASURE_STEPS, SAMPLE_EVERY });

  const midXs = new Array(WARM_STEPS + MEASURE_STEPS).fill(0.5);
  const midYs = new Array(WARM_STEPS + MEASURE_STEPS).fill(0.5);
  const steadyStrengths = new Array(WARM_STEPS + MEASURE_STEPS).fill(s.magnetStrength);

  const steady = await runArm('steady', steadyStrengths, midXs, midYs);
  const shipped = await runArm('shipped', shippedStrengths, midXs, midYs);
  const stepReset = await runArm('stepReset', stepResetStrengths, midXs, midYs);
  const walked = await runArm('walked', shippedStrengths, walkXs, walkYs);

  // Beat-locked swing: average per-beat (max - min) over beats 1..3 (skip beat 0 transient),
  // after removing the overall linear slope across beats 1..3 so steady coarsening does not count.
  const summarize = (arm, which = 'atMag') => {
    const startIdx = (BEAT_STEPS / SAMPLE_EVERY); // beat 1 start (sample 10)
    const perBeat = BEAT_STEPS / SAMPLE_EVERY; // 10 samples
    const detrendedSwing = (fn) => {
      const ys = arm.samples.slice(startIdx).map(fn);
      const n = ys.length;
      if (n < perBeat) return 0;
      const slope = (ys[n - 1] - ys[0]) / Math.max(1, n - 1);
      const det = ys.map((y, i) => y - slope * i);
      let total = 0, beats = 0;
      for (let b = 0; b + perBeat <= n; b += perBeat) {
        const seg = det.slice(b, b + perBeat);
        total += Math.max(...seg) - Math.min(...seg);
        beats++;
      }
      return total / Math.max(1, beats);
    };
    const meanVal = (fn) => {
      const ys = arm.samples.slice(startIdx).map(fn);
      return ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
    };
    return {
      meanTopBase: meanVal((x) => x[which].meanTop),
      meanTopSwing: detrendedSwing((x) => x[which].meanTop),
      peakBase: meanVal((x) => x[which].peak),
      peakSwing: detrendedSwing((x) => x[which].peak),
      coverBase: meanVal((x) => x[which].cover),
      coverSwing: detrendedSwing((x) => x[which].cover),
      changeMean: meanVal((x) => x[which].change),
      changeSwing: detrendedSwing((x) => x[which].change),
      // Signed beat-phase delta: max in [0..200ms] minus end of beat [400..500ms]
      changeOnBeat: (() => {
        let tot = 0, beats = 0;
        for (let b = startIdx; b + perBeat <= arm.samples.length; b += perBeat) {
          const seg = arm.samples.slice(b, b + perBeat).map((x) => x[which].change);
          const early = Math.max(seg[0], seg[1], seg[2], seg[3]);
          const late = (seg[perBeat - 2] + seg[perBeat - 1]) / 2;
          tot += early - late;
          beats++;
        }
        return tot / Math.max(1, beats);
      })(),
    };
  };

  for (const [name, arm, which] of [
    ['steady (no kick, fixed)', steady, 'atMag'],
    ['shipped (cord, fixed)', shipped, 'atMag'],
    ['stepReset (no gate, fixed)', stepReset, 'atMag'],
    ['walked (cord, walk=0.7, @mag)', walked, 'atMag'],
    ['walked (cord, walk=0.7, @mid)', walked, 'atMid'],
  ]) {
    const r = summarize(arm, which);
    console.log(
      `  ${name.padEnd(32)} film=${String(arm.filmSteps).padStart(3)} ` +
      `meanTop=${r.meanTopBase.toFixed(3)} Δ=${r.meanTopSwing.toFixed(4)} | ` +
      `peak=${r.peakBase.toFixed(3)} Δ=${r.peakSwing.toFixed(4)} | ` +
      `cover=${r.coverBase.toFixed(3)} Δ=${r.coverSwing.toFixed(4)} | ` +
      `change=${r.changeMean.toFixed(4)} Δ=${r.changeSwing.toFixed(4)} onBeat=${r.changeOnBeat.toFixed(4)}`
    );
  }

  const rs = summarize(steady, 'atMag');
  const rk = summarize(shipped, 'atMag');
  const rr = summarize(stepReset, 'atMag');
  const pumpShipped = Math.max(0, rk.meanTopSwing - rs.meanTopSwing);
  const pumpStep = Math.max(0, rr.meanTopSwing - rs.meanTopSwing);
  console.log(`\n  excess beat swing (over steady) — meanTop: shipped=${pumpShipped.toFixed(4)}, stepReset=${pumpStep.toFixed(4)}`);
  console.log(`  excess beat swing (over steady) — cover:   shipped=${(rk.coverSwing - rs.coverSwing).toFixed(4)}, stepReset=${(rr.coverSwing - rs.coverSwing).toFixed(4)}`);
  console.log(`  excess beat swing (over steady) — change:  shipped=${(rk.changeOnBeat - rs.changeOnBeat).toFixed(4)}, stepReset=${(rr.changeOnBeat - rs.changeOnBeat).toFixed(4)}`);

  // Baseline measured on origin/main (d5cd9f31f, Mac Metal, 2026-12-24):
  //   steady meanTopSwing=0.0234, peakSwing=0.0462, coverSwing=0.0134, changeOnBeat=0.0065
  //   shipped meanTopSwing=0.0773 (excess 0.0540), peakSwing=0.0966, coverSwing=0.0194, changeOnBeat=0.0098 (excess 0.0033)
  const MAIN_MEAN_TOP_SWING = Number(process.env.KICKPUMP_MAIN_TOP ?? '0.0773');
  const MAIN_EXCESS_TOP = Number(process.env.KICKPUMP_MAIN_EXCESS ?? '0.0540');
  const ok = rk.meanTopSwing >= 2 * MAIN_MEAN_TOP_SWING && pumpShipped >= 2 * MAIN_EXCESS_TOP && rk.changeOnBeat > rs.changeOnBeat;
  console.log(`\n ${ok ? 'ok  ' : 'FAIL'} kick pump >= 2x main — meanTopSwing ${rk.meanTopSwing.toFixed(4)} vs 2×${MAIN_MEAN_TOP_SWING.toFixed(4)}=${(2 * MAIN_MEAN_TOP_SWING).toFixed(4)}, excess ${pumpShipped.toFixed(4)} vs 2×${MAIN_EXCESS_TOP.toFixed(4)}=${(2 * MAIN_EXCESS_TOP).toFixed(4)}, changeOnBeat ${rk.changeOnBeat.toFixed(4)} vs steady ${rs.changeOnBeat.toFixed(4)}`);
  if (!ok) process.exitCode = 1;
} finally {
  await close();
}
