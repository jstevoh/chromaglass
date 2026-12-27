#!/usr/bin/env node
/**
 * `npm run rockbeat`: Plate Rock reaches a real hand tilt (tens of degrees)
 * and paces its Darcy flow by the bar (lib/plateRock.ts, PLAN 57-7).
 *
 * What was reported (PLAN 57-7): beat lock 0.06 at Plate Rock 3. On the 2 mm
 * thin gap under oil's viscosity, Darcy flow u = (h²/12μ) Δρ g sinθ follows
 * the plate's tilt with viscous relaxation τ = h²/12ν (~15 ms at default
 * Thickness 0.45), so the liquid's visible speed |u(t)| tracks |sinθ(t)|.
 * Before 57-7, Plate Rock's hand only leaned ~21° even at Plate Rock 3 and
 * executed a single slow 1.6-beat crossover on beats 1 and 3, holding full
 * tilt off-beat straight into the next strong beat and crossing zero near
 * beats 2 and 4. On four-on-the-floor electronic music (club 128 bpm), that
 * off-beat phase gave causal beat lock r_kick ≈ 0.07 (r_onset ≈ -0.07) — the
 * reported 0.06 — and moved the liquid only a few percent of the plate per
 * beat.
 *
 * How this checks it:
 *   1. Real hand tilt at Plate Rock 3: peak tilt reaches tens of degrees
 *      (≥ 45°, sinθ ≥ 0.70) while remaining strictly physical (|sinθ| < 1 even
 *      under peak bass, accent 1.5 and live sway).
 *   2. Beat lock at Plate Rock 3 (0.1 s bins, causal lags 0 and +0.1 s,
 *      Pearson r of thin-gap Darcy liquid speed vs song onsets and heard
 *      kicks, plus spectral beat SNR): clearly above main's 0.06 across
 *      club 128 bpm (four-on-the-floor electronic), the built-in band 122 bpm,
 *      and rock 110 bpm, both with beatPrediction = 0 and the app's default
 *      beatPrediction = 0.5 / beatLead = 80 ms.
 *   3. Darcy flow on the beat: moves the liquid at least 15%/s at Plate Rock 3
 *      with on-beat speed at least twice off-beat speed, and scales as 1/μ
 *      under Thickness 0.75 (7.9× thicker → 7.9× slower, Darcy).
 *   4. Paced by the bar across tempos: at 90 bpm (0.667 s) and 140 bpm
 *      (0.429 s), the peak-to-peak rock period tracks each tempo's beat within
 *      10%, returns near level on the off-beat, cancels net drift over each
 *      half-bar (back-and-forth), and settles level to 0 in silence.
 *   5. Monotone dial (0 === peak(0) < peak(0.45) < peak(1) < peak(2) < peak(3)
 *      < 1) and zero whole-frame motion at Frame Sway 0 even at Plate Rock 3
 *      (cover slide 0, lamp rock 0).
 *   6. App wiring: stepDish.ts drives the plate through kickRock, stepRock,
 *      rockSwing and rockPast on BarGrid's beat period, and tells the hand
 *      the passage first (hearRock, 57-30).
 *   7. The song (PLAN 57-30, lib/rockStyles.ts): two made club songs, one
 *      whose build takes the kick away and one whose build keeps it, through
 *      the real ear, clock, grid and SongShape. Each beat's largest lean is
 *      read twice, from a hand told the passage and from one that is not (the
 *      hand as it was), so every line prints what it did before. Small in the
 *      quiet, near level in the breakdown, climbing through the build on one
 *      axis with a side a beat, the highest of the song on the drop with
 *      nothing after it, and in a steady passage as it was.
 *   8. The styles: a sway leans one side a bar and the other the next, a swirl
 *      goes once round a bar at one height and is locked to the one, and both
 *      follow the passage and lie down in silence.
 *
 * Pure Node arithmetic, ~8 seconds: the `sound` shard.
 */
import { readFileSync } from 'node:fs';
import { createNoise2D } from 'simplex-noise';
import { renderBand } from './band.mjs';
import { arrange, SR as ARR_SR } from './arrangement.mjs';
import { SongEar } from '../src/lib/songTrack.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import { BarGrid, Accent } from '../src/lib/barGrid.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { beatAt } from '../src/lib/hitSource.ts';
import { SIZE_BREAKDOWN, SIZE_BUILD_TO, SIZE_DROP, SIZE_QUIET, SWIRL_LEAN, rockSize } from '../src/lib/rockStyles.ts';
import {
  restingHand, hearRock, kickRock, stepRock, rockSwing, swayAt, plateSin, rockPast,
  HOLD_TILT, stepCover, coverDrag, coverRoom, lampRock, FRAME_MOVING_LOOKS,
  ROCK_LEVEL_AFTER, ROCK_LEVEL_MOVE,
} from '../src/lib/plateRock.ts';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { viewerShare } from '../src/lib/viewers.ts';
import { DISH_GAP_METRES, DISH_METRES, thicknessViscosity } from '../src/lib/turntable.ts';

const FPS = 60;
const DT = 1 / FPS;
const BIN_S = 0.1;
const WARMUP_S = 5;

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

function pearson(a, b) {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    num += x * y; da += x * x; db += y * y;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

function beatSnr(series, bpm) {
  const N = series.length;
  let mean = 0;
  for (let i = 0; i < N; i++) mean += series[i];
  mean /= N;
  const fs = 1 / BIN_S;
  const pow = [], freqs = [];
  for (let k = 1; k <= Math.floor(N / 2); k++) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * k) / N;
    for (let n = 0; n < N; n++) {
      const v = (series[n] - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (N - 1)));
      re += v * Math.cos(w * n);
      im -= v * Math.sin(w * n);
    }
    pow.push(re * re + im * im);
    freqs.push((k * fs) / N);
  }
  const sorted = [...pow].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)] || 1e-12;
  const fBeat = bpm / 60;
  let peak = 0;
  for (let i = 0; i < freqs.length; i++) {
    if (Math.abs(freqs[i] - fBeat) <= 0.15) peak = Math.max(peak, pow[i]);
  }
  return peak / med;
}

/**
 * Drive the real audio ear + beat clock + bar grid + plateRock through the
 * thin-gap Darcy velocity ODE: du/dt = (u_Darcy - u) / τ, with τ = h² / 12ν
 * and u_Darcy = (h²/12μ) Δρ g sinθ (matching WebGPUFluid ROCK_FALL × rockGain
 * at unit heavy-dye contrast on the 2 mm gap).
 */
function runTrack(tr, { R = 3, pred = 0.5, lead = 80, thickness = 0.45, withSway = true } = {}) {
  const nuRef = thicknessViscosity(0.45);
  const nu = thicknessViscosity(thickness);
  const h = DISH_GAP_METRES;
  const tau = (h * h) / (12 * nu);
  const alpha = 1 - Math.exp(-DT / tau);
  // Thin-gap Darcy speed per unit sinθ (plate widths/s) at unit dye contrast, scaled by ν_ref / ν.
  const darcyPerSin = (12 * (h / 0.006) ** 2) * (0.003 * 0.45 * 60) * 0.5 * (nuRef / nu);

  const ear = new SongEar(tr.pcm, tr.sr, FPS);
  const clock = new BeatClock();
  const grid = new BarGrid();
  const acc = new Accent();
  const hand = restingHand();
  let seed = 11;
  const noise = createNoise2D(() => ((seed = (seed * 16807) % 2147483647) / 2147483647));

  let lastKickAt = null;
  let ux = 0, uy = 0;
  let peakSin = 0, totalTravel = 0;
  let onBeatSum = 0, onBeatN = 0, offBeatSum = 0, offBeatN = 0;
  let lastHeardS = -10;
  const nBins = Math.floor((ear.frames / FPS) / BIN_S);
  const motBins = new Float64Array(nBins);
  const onsetBins = new Float64Array(nBins);
  const kickBins = new Float64Array(nBins);
  let prevDb = null;

  for (let i = 0; i < ear.frames; i++) {
    const t = i * DT;
    const ad = ear.next();
    const reading = ad.features;
    const kickAt = beatAt(reading);
    let heardAt = null;
    if (kickAt !== null && kickAt !== lastKickAt) {
      lastKickAt = kickAt;
      heardAt = t * 1000;
      lastHeardS = t;
    }
    const tick = clock.update(t * 1000, heardAt, pred, lead);
    grid.update(reading, t);

    const bass01 = Math.min(1, ad.bass / 70);
    const meant = t + (tick.predicted ? lead / 1000 : 0);
    const accent = tick.kick ? acc.kick(grid, meant, 0) : 1;
    if (R > 0 && tick.kick) kickRock(hand, bass01, accent, grid.placeAt(meant), grid.now.period);
    stepRock(hand, DT);

    const [swX, swY] = withSway ? swayAt(noise, t) : [0, 0];
    const [sx, sy] = rockSwing(hand, R, swX, swY);
    const sinX = plateSin(sx * HOLD_TILT, sx);
    const sinY = plateSin(sy * HOLD_TILT, sy);
    const sinMag = Math.hypot(sinX, sinY);
    const gain = rockPast(R);

    ux += (darcyPerSin * gain * sinX - ux) * alpha;
    uy += (darcyPerSin * gain * sinY - uy) * alpha;
    const speed = Math.hypot(ux, uy);

    if (t >= WARMUP_S) {
      peakSin = Math.max(peakSin, sinMag);
      totalTravel += speed * DT;
      const sinceKick = t - lastHeardS;
      const beatS = 60 / tr.bpm;
      if (sinceKick >= 0.04 && sinceKick <= 0.45 * beatS) { onBeatSum += speed; onBeatN++; }
      else if (sinceKick >= 0.62 * beatS && sinceKick <= 0.94 * beatS) { offBeatSum += speed; offBeatN++; }
    }

    const b = Math.floor(t / BIN_S);
    if (b < nBins) {
      motBins[b] += speed / (FPS * BIN_S);
      let flux = 0;
      if (prevDb && reading?.db) {
        for (let k = 0; k < reading.db.length; k++) flux += Math.max(0, reading.db[k] - prevDb[k]);
      }
      prevDb = reading?.db ? reading.db.slice() : null;
      onsetBins[b] += flux;
      if (heardAt !== null) kickBins[b] += 1;
    }
  }

  const b0 = Math.round(WARMUP_S / BIN_S);
  const mv = Array.from(motBins.slice(b0));
  const ov = Array.from(onsetBins.slice(b0));
  const kv = Array.from(kickBins.slice(b0));
  const r0 = pearson(mv, ov);
  const r1 = pearson(mv.slice(1), ov.slice(0, -1));
  const rk0 = pearson(mv, kv);
  const rk1 = pearson(mv.slice(1), kv.slice(0, -1));
  const dur = ear.frames * DT - WARMUP_S;
  const meanOn = onBeatN ? onBeatSum / onBeatN : 0;
  const meanOff = offBeatN ? offBeatSum / offBeatN : 0;
  return {
    peakSin,
    peakDeg: Math.asin(Math.min(1, peakSin)) * (180 / Math.PI),
    travelPerS: totalTravel / dur,
    r0, r1, rOnset: Math.max(r0, r1),
    rk0, rk1, rKick: Math.max(rk0, rk1),
    snr: beatSnr(mv, tr.bpm),
    onOffRatio: meanOff > 1e-9 ? meanOn / meanOff : Infinity,
  };
}

const band = renderBand(40, 48000);
const club = arrange({ bpm: 128, style: 'club', sections: [{ kind: 'verse', bars: 8 }, { kind: 'chorus', bars: 12 }] });
const rock = arrange({ bpm: 110, style: 'band', sections: [{ kind: 'verse', bars: 8 }, { kind: 'chorus', bars: 12 }] });
const tracks = [
  { name: 'club 128bpm', pcm: club.pcm, sr: ARR_SR, bpm: 128, minOnset: 0.25, minKick: 0.40, minSnr: 150 },
  { name: 'band 122bpm', pcm: band.pcm, sr: 48000, bpm: 122, minOnset: 0.40, minKick: 0.35, minSnr: 300 },
  { name: 'rock 110bpm', pcm: rock.pcm, sr: ARR_SR, bpm: 110, minOnset: 0.20, minKick: 0.20, minSnr: 150 },
];

// ── 1 & 2. Tilt reach and beat lock at Plate Rock 3 ─────────────────────
const clubNoSway = runTrack(tracks[0], { R: 3, pred: 0, lead: 0, withSway: false });
const clubLive = runTrack(tracks[0], { R: 3, pred: 0.5, lead: 80, withSway: true });

// Stress-check physical |sinθ| < 1 at peak bass = 1, accent = 1.5, R = 3, max sway.
let stressSin = 0;
{
  const h = restingHand();
  kickRock(h, 1, 1.5, 0, 0.5);
  for (let k = 0; k < 60; k++) {
    stepRock(h, DT);
    const [sx, sy] = rockSwing(h, 3, 1, 1);
    stressSin = Math.max(stressSin, Math.hypot(plateSin(sx * HOLD_TILT, sx), plateSin(sy * HOLD_TILT, sy)));
  }
}

check(
  'Plate Rock 3 reaches a real hand tilt (≥ 45°, sinθ ≥ 0.70) and stays physical (|sinθ| < 1 even at accent 1.5)',
  clubNoSway.peakDeg >= 45 && clubNoSway.peakSin >= 0.70 && clubLive.peakSin < 1 && stressSin < 1,
  `no-sway ${clubNoSway.peakDeg.toFixed(1)}° (sinθ ${clubNoSway.peakSin.toFixed(3)}), live ${clubLive.peakDeg.toFixed(1)}° (sinθ ${clubLive.peakSin.toFixed(3)}), stress ${stressSin.toFixed(3)}`,
);

for (const tr of tracks) {
  const p0 = runTrack(tr, { R: 3, pred: 0, lead: 0 });
  const p5 = runTrack(tr, { R: 3, pred: 0.5, lead: 80 });
  console.log(
    `  ${tr.name}: pred=0 r_onset=${p0.rOnset.toFixed(3)} (${p0.r0.toFixed(3)},${p0.r1.toFixed(3)}) r_kick=${p0.rKick.toFixed(3)} snr=${p0.snr.toFixed(0)} travel=${(p0.travelPerS * 100).toFixed(1)}%/s | ` +
    `pred=0.5 r_onset=${p5.rOnset.toFixed(3)} (${p5.r0.toFixed(3)},${p5.r1.toFixed(3)}) r_kick=${p5.rKick.toFixed(3)} snr=${p5.snr.toFixed(0)}`,
  );
  check(
    `${tr.name} at Plate Rock 3: beat lock clearly above main's 0.06 (pred=0 and default pred=0.5)`,
    p0.rOnset >= tr.minOnset && p0.rKick >= tr.minKick && p0.snr >= tr.minSnr &&
    p5.rOnset >= tr.minOnset && p5.rKick >= tr.minKick && p5.snr >= tr.minSnr,
    `pred=0 r_on ${p0.rOnset.toFixed(3)} / r_k ${p0.rKick.toFixed(3)} / snr ${p0.snr.toFixed(0)}; pred=0.5 r_on ${p5.rOnset.toFixed(3)} / r_k ${p5.rKick.toFixed(3)} / snr ${p5.snr.toFixed(0)}`,
  );
}

// ── 3. Darcy travel rate, on-beat contrast, and 1/μ scaling ─────────────
const clubThick = runTrack(tracks[0], { R: 3, pred: 0, lead: 0, thickness: 0.75, withSway: false });
const viscRatio = clubNoSway.travelPerS / Math.max(clubThick.travelPerS, 1e-9);
const expectVisc = thicknessViscosity(0.75) / thicknessViscosity(0.45);
check(
  'Darcy flow at Plate Rock 3 moves ≥ 15%/s, peaks on the beat (≥ 2× off-beat), and slows as 1/μ with oil viscosity',
  clubNoSway.travelPerS >= 0.15 && clubNoSway.onOffRatio >= 2.0 && Math.abs(viscRatio / expectVisc - 1) < 0.10,
  `travel ${(clubNoSway.travelPerS * 100).toFixed(1)}%/s, on/off ${clubNoSway.onOffRatio.toFixed(2)}×, thick 0.75 is ${viscRatio.toFixed(2)}× slower (expected ${expectVisc.toFixed(2)}×)`,
);

// ── 4. Bar pacing across tempos (90 bpm vs 140 bpm), drift cancellation, silence ──
function tempoTrace(bpm) {
  const beatS = 60 / bpm;
  const hand = restingHand();
  const totalS = 16 * beatS;
  const steps = Math.round(totalS * FPS);
  let nextBeat = 0, beatIdx = 0;
  const sinMag = [], sinVec = [];
  for (let k = 0; k < steps; k++) {
    const t = k * DT;
    if (t + 1e-9 >= nextBeat) {
      kickRock(hand, 0.8, 1, beatIdx % 4, beatS);
      beatIdx++;
      nextBeat = beatIdx * beatS;
    }
    stepRock(hand, DT);
    const [sx, sy] = rockSwing(hand, 3, 0, 0);
    const tx = plateSin(sx * HOLD_TILT, sx);
    const ty = plateSin(sy * HOLD_TILT, sy);
    sinMag.push(Math.hypot(tx, ty));
    sinVec.push([tx, ty]);
  }
  // Find local maxima after the first bar (4 beats)
  const start = Math.round(4 * beatS * FPS);
  const peak = Math.max(...sinMag.slice(start));
  const peaks = [];
  for (let k = start + 1; k < sinMag.length - 1; k++) {
    if (sinMag[k] > 0.5 * peak && sinMag[k] >= sinMag[k - 1] && sinMag[k] > sinMag[k + 1]) {
      if (!peaks.length || k - peaks.at(-1) > Math.round(0.4 * beatS * FPS)) peaks.push(k);
    }
  }
  const intervals = peaks.slice(1).map((p, i) => (p - peaks[i]) * DT);
  const meanInterval = intervals.length ? intervals.reduce((a, b) => a + b, 0) / intervals.length : 0;
  // Minimum tilt on the off-beat (0.78..0.95 of a beat after each beat)
  let offPeak = 0;
  for (let b = 4; b < 14; b++) {
    const f0 = Math.round((b + 0.82) * beatS * FPS);
    const f1 = Math.round((b + 0.94) * beatS * FPS);
    for (let k = f0; k <= Math.min(f1, sinMag.length - 1); k++) offPeak = Math.max(offPeak, sinMag[k]);
  }
  // Half-bar drift cancellation: net vector integral over beats [4, 6) vs total |sin| integral
  const h0 = Math.round(4 * beatS * FPS), h1 = Math.round(6 * beatS * FPS);
  let netX = 0, netY = 0, tot = 0;
  for (let k = h0; k < h1; k++) {
    netX += sinVec[k][0]; netY += sinVec[k][1]; tot += sinMag[k];
  }
  const netShare = tot > 0 ? Math.hypot(netX, netY) / tot : 1;
  // Silence settle
  const quietSteps = Math.round((ROCK_LEVEL_AFTER + ROCK_LEVEL_MOVE + 0.2) * FPS);
  for (let k = 0; k < quietSteps; k++) stepRock(hand, DT);
  const endMag = Math.hypot(hand.x, hand.y);
  return { beatS, peak, meanInterval, offRatio: peak > 0 ? offPeak / peak : 1, netShare, endMag, nPeaks: peaks.length };
}

const t90 = tempoTrace(90);
const t140 = tempoTrace(140);
check(
  'bar-paced across tempos: 90 bpm and 140 bpm match their beat periods within 10% and rest level on off-beats',
  t90.nPeaks >= 8 && Math.abs(t90.meanInterval / t90.beatS - 1) < 0.10 && t90.offRatio < 0.10 &&
  t140.nPeaks >= 8 && Math.abs(t140.meanInterval / t140.beatS - 1) < 0.10 && t140.offRatio < 0.10,
  `90 bpm: interval ${t90.meanInterval.toFixed(3)}s (beat ${t90.beatS.toFixed(3)}s), off-beat ${(t90.offRatio * 100).toFixed(1)}%; ` +
  `140 bpm: interval ${t140.meanInterval.toFixed(3)}s (beat ${t140.beatS.toFixed(3)}s), off-beat ${(t140.offRatio * 100).toFixed(1)}%`,
);
check(
  'alternating rock cancels net drift over each half-bar (< 25%) and settles level in silence',
  t90.netShare < 0.25 && t140.netShare < 0.25 && t90.endMag < 1e-6 && t140.endMag < 1e-6,
  `net drift share 90 bpm ${(t90.netShare * 100).toFixed(1)}%, 140 bpm ${(t140.netShare * 100).toFixed(1)}%; silence end ${t90.endMag.toExponential(1)}`,
);

// ── 5. Monotone dial and zero whole-frame motion at Frame Sway 0 ────────
function peakAt(R) {
  const h = restingHand();
  const cover = { x: 0, y: 0, vx: 0, vy: 0 };
  const drag = coverDrag(0.45);
  let pSin = 0, pSlide = 0, pLamp = 0;
  for (let k = 0; k < 240; k++) {
    if (R > 0 && k % 30 === 0) kickRock(h, 0.8, 1, (k / 30) % 4, 0.5);
    stepRock(h, DT);
    const [sx, sy] = rockSwing(h, R, 0, 0);
    const tx = plateSin(sx * HOLD_TILT, sx), ty = plateSin(sy * HOLD_TILT, sy);
    pSin = Math.max(pSin, Math.hypot(tx, ty));
    stepCover(cover, tx, ty, drag, DT, coverRoom(0));
    pSlide = Math.max(pSlide, 0.5 * Math.hypot(cover.vx, cover.vy) * DT / DISH_METRES);
    const [lx, ly] = lampRock(h, R, 0);
    pLamp = Math.max(pLamp, Math.hypot(lx, ly));
  }
  return { pSin, pSlide, pLamp };
}
const d0 = peakAt(0), d45 = peakAt(0.45), d1 = peakAt(1), d2 = peakAt(2), d3 = peakAt(3);
check(
  'dial is strictly monotone from 0 to 3 (0 at 0, < 1 at 3) with zero whole-frame motion at Frame Sway 0',
  d0.pSin === 0 && d0.pSin < d45.pSin && d45.pSin < d1.pSin && d1.pSin < d2.pSin && d2.pSin < d3.pSin && d3.pSin < 1 &&
  d3.pSlide === 0 && d3.pLamp === 0,
  `sinθ 0=${d0.pSin.toFixed(3)} 0.45=${d45.pSin.toFixed(3)} 1=${d1.pSin.toFixed(3)} 2=${d2.pSin.toFixed(3)} 3=${d3.pSin.toFixed(3)}; Frame Sway 0 slide=${d3.pSlide} lamp=${d3.pLamp}`,
);

// ── 6. App wiring ───────────────────────────────────────────────────────
const stepDish = readFileSync('src/engine/frame/stepDish.ts', 'utf8');
check(
  'stepDish.ts drives Plate Rock through kickRock, stepRock, rockSwing and rockPast on BarGrid',
  /kickRock\(rock, bass01, accent, barGridRef\.current\.placeAt\(accentAt\), barGridRef\.current\.now\.period\)/.test(stepDish) &&
  /stepRock\(rock, simStepS\)/.test(stepDish) &&
  /rockSwing\(rock, R, \.\.\.swayAt\(noise2D, time\), viewerShare\(currentSettings\.closestViewers\)\)/.test(stepDish) &&
  /fluid\.rockGain = rockPast\(R\)/.test(stepDish),
);
check(
  'stepDish.ts tells the hand the passage and the look\'s style once a frame, before the frame\'s kick',
  /if \(R > 0 && simStep === 0\) hearRock\(rock, songShapeRef\.current\.now, barGridRef\.current\.now, currentSettings\.rockStyle\);\s*if \(R > 0 && kickStep\) kickRock\(/.test(stepDish),
);

// ── 7. The hand follows the song (PLAN 57-30) ───────────────────────────
const SONG = [
  { kind: 'intro', bars: 4 }, { kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 8 },
  { kind: 'breakdown', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'outro', bars: 4 },
];

/** One hand per name, all on the same song: 'before' is never told the passage. Every frame's lean, and what the song was heard to be. */
function songRock(opts) {
  const song = arrange(opts);
  const ear = new SongEar(song.pcm, ARR_SR, FPS);
  const clock = new BeatClock(), grid = new BarGrid(), acc = new Accent(), shape = new SongShape();
  const hands = { before: restingHand(), rock: restingHand(), sway: restingHand(), swirl: restingHand() };
  const frames = [], drops = [];
  let lastKickAt = null, lastDrop = null;
  for (let i = 0; i < ear.frames; i++) {
    const t = i * DT;
    const ad = ear.next();
    shape.update(ad.features, ad.features.time);
    const kickAt = beatAt(ad.features);
    let heardAt = null;
    if (kickAt !== null && kickAt !== lastKickAt) { lastKickAt = kickAt; heardAt = t * 1000; }
    const tick = clock.update(t * 1000, heardAt, 0.5, 80);
    grid.update(ad.features, t);
    const meant = t + (tick.predicted ? 0.08 : 0);
    const accent = tick.kick ? acc.kick(grid, meant, 0) : 1;
    if (shape.now.lastDrop !== lastDrop) { lastDrop = shape.now.lastDrop; drops.push(t / song.truth.bar); }
    const f = { bar: t / song.truth.bar, section: shape.now.section };
    for (const name in hands) {
      const hand = hands[name];
      if (name !== 'before') hearRock(hand, shape.now, grid.now, name);
      if (tick.kick) kickRock(hand, Math.min(1, ad.bass / 70), accent, grid.placeAt(meant), grid.now.period);
      stepRock(hand, DT);
      f[name] = [hand.x, hand.y];
    }
    frames.push(f);
  }
  return { frames, drops };
}
const size = (v) => Math.hypot(v[0], v[1]);
/** The largest lean in each beat of bars [from, to), and which way it went. */
function beatPeaks(run, name, from, to) {
  const out = [];
  for (let q = Math.round(from * 4); q < Math.round(to * 4); q++) {
    let best = [0, 0];
    for (const f of run.frames) if (f.bar >= q / 4 && f.bar < (q + 1) / 4 && size(f[name]) > size(best)) best = f[name];
    out.push(best);
  }
  return out;
}
const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
/** The mean of the strokes' heights over some bars: a beat the clock found no kick in is not a small stroke. */
const strokes = (run, name, from, to) => mean(beatPeaks(run, name, from, to).map(size).filter((v) => v > 0.02));
/** The first bar line from which the song is heard as `section` to the end of [from, to), or null. */
function heardFrom(run, section, from, to) {
  for (let b = Math.ceil(from); b < to; b++) {
    const fs = run.frames.filter((f) => f.bar >= b && f.bar < to - 0.05);
    if (fs.length && fs.every((f) => f.section === section)) return b;
  }
  return null;
}

const songs = [
  ['the kick gone in the build', songRock({ bpm: 128, sections: SONG, seed: 1 })],
  ['the kick kept in the build', songRock({ bpm: 124, sections: SONG, seed: 4, buildKick: true })],
];
for (const [name, run] of songs) {
  const f2 = (v) => v.toFixed(2);
  // A steady passage: the verse once the hand has got over the beat coming in, and the last four bars of the first drop.
  const steady = strokes(run, 'rock', 6, 12), steadyWas = strokes(run, 'before', 6, 12);
  const after = strokes(run, 'rock', 22, 26), afterWas = strokes(run, 'before', 22, 26);
  check(`${name}: a steady passage rocks as it did (within 2%), before the build and after the drop`,
    Math.abs(steady / steadyWas - 1) < 0.02 && Math.abs(after / afterWas - 1) < 0.02,
    `verse ${f2(steadyWas)} -> ${f2(steady)}, after the drop ${f2(afterWas)} -> ${f2(after)}`);

  const quiet = strokes(run, 'rock', 0.25, 2), quietWas = strokes(run, 'before', 0.25, 2);
  check(`${name}: the song's first quiet bars are rocked small (under half the verse)`,
    quiet < 0.5 * steady && quiet > 0.1 * steady && quietWas > 0.8 * steady, `${f2(quietWas)} -> ${f2(quiet)}`);

  const from = heardFrom(run, 'breakdown', 28, 36);
  const down = from === null ? NaN : strokes(run, 'rock', from + 1, 36), downWas = from === null ? NaN : strokes(run, 'before', from + 1, 36);
  check(`${name}: the breakdown is near level (under a fifth of the verse), and was as high as the verse`,
    down < 0.2 * steady && down > 0 && downWas > 0.85 * steady, `heard from bar ${from === null ? 'never' : from - 28 + 1} of 8: ${f2(downWas)} -> ${f2(down)}`);

  // The build, from the bar after it is heard to its last whole bar.
  const up = heardFrom(run, 'build', 12, 20);
  const bars = [];
  for (let b = up + 1; up !== null && b < 20; b++) bars.push(strokes(run, 'rock', b, b + 1));
  const barsWas = [];
  for (let b = up + 1; up !== null && b < 20; b++) barsWas.push(strokes(run, 'before', b, b + 1));
  check(`${name}: the build winds up, every bar higher than the last, from under three quarters of the verse to as high`,
    bars.length >= 2 && bars.every((v, i) => i === 0 || v > bars[i - 1] * 1.05) && bars[0] < 0.75 * steady && bars.at(-1) > 0.9 * steady,
    `bars ${barsWas.map(f2).join(' ')} -> ${bars.map(f2).join(' ')}`);
  const swings = (who) => {
    const p = up === null ? [] : beatPeaks(run, who, up + 1, 20).filter((v) => size(v) > 0.02);
    const cos = p.slice(1).map((v, i) => (v[0] * p[i][0] + v[1] * p[i][1]) / (size(v) * size(p[i])));
    return cos.filter((c) => c < -0.99).length / Math.max(1, cos.length);
  };
  check(`${name}: and tightens, every beat on the other side of one axis`,
    swings('rock') === 1 && swings('before') < 0.7, `beats straight across from the last ${(swings('before') * 100).toFixed(0)}% -> ${(swings('rock') * 100).toFixed(0)}%`);

  // The first drop after a build: heard within half a bar, thrown on a beat.
  const heard = run.drops.find((d) => d > 19.9 && d < 21);
  const near = heard === undefined ? [] : run.frames.filter((f) => f.bar >= heard && f.bar < heard + 0.35);
  const top = near.reduce((b, f) => (size(f.rock) > size(b.rock) ? f : b), near[0] ?? { rock: [0, 0], before: [0, 0], bar: NaN });
  const songTop = Math.max(...run.frames.filter((f) => f.bar >= 5 && f.bar < 28).map((f) => size(f.rock)));
  const gone = run.frames.filter((f) => f.bar >= top.bar + 0.19 && f.bar < top.bar + 0.27).map((f) => size(f.rock));
  const beat = (top.bar * 4) % 1;
  check(`${name}: the drop is one throw, the highest lean of the song, on a beat, and then let go`,
    heard !== undefined && size(top.rock) === songTop && size(top.rock) > 1.3 * steady && beat > 0.1 && beat < 0.7 && Math.min(...gone) < 0.02 * steady,
    `heard ${heard === undefined ? 'never' : ((heard - 20) * 4).toFixed(2)} beats after it lands, at the top ${((top.bar - 20) * 4).toFixed(2)} beats after: ${f2(size(top.rock))} against the verse's ${f2(steady)}, then ${f2(Math.min(...gone))}`);

  // ── 8. The styles, on the same songs ──
  const swirl = run.frames.filter((f) => f.bar >= 5.5 && f.bar < 8).map((f) => ({ bar: f.bar, r: size(f.swirl), a: Math.atan2(f.swirl[1], f.swirl[0]) }));
  let turned = 0;
  let back = 0;
  for (let i = 1; i < swirl.length; i++) {
    let d = swirl[i].a - swirl[i - 1].a;
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    turned += d; if (d < 0) back++;
  }
  const rs = swirl.map((f) => f.r);
  const rate = turned / (2 * Math.PI) / (swirl.at(-1).bar - swirl[0].bar);
  check(`${name}: a swirl goes once round a bar, never back, at one height`,
    Math.abs(rate - 1) < 0.1 && back === 0 && Math.min(...rs) > 0.9 * Math.max(...rs) && Math.max(...rs) > 0.5,
    `${rate.toFixed(2)} turns a bar, ${back} frames back, lean ${f2(Math.min(...rs))} to ${f2(Math.max(...rs))}`);

  // A sway: the lean's own direction at the top of each bar, against the bar before.
  const tops = [];
  for (let b = 5; b < 12; b++) tops.push(run.frames.filter((f) => f.bar >= b && f.bar < b + 1).map((f) => f.sway).reduce((p, q) => (size(q) > size(p) ? q : p)));
  const across = tops.slice(1).map((v, i) => (v[0] * tops[i][0] + v[1] * tops[i][1]) / (size(v) * size(tops[i])));
  const crossings = run.frames.filter((f, i, a) => i > 0 && f.bar >= 5 && f.bar < 12 && f.sway[0] * a[i - 1].sway[0] + f.sway[1] * a[i - 1].sway[1] < 0).length;
  check(`${name}: a sway leans to one side for a bar and to the other for the next`,
    across.every((c) => c < -0.8) && crossings >= 6 && crossings <= 8 && Math.min(...tops.map(size)) > 0.5, `cos between bars ${across.map((c) => c.toFixed(2)).join(' ')}, ${crossings} crossings in 7 bars, lean ${f2(Math.min(...tops.map(size)))}`);

  for (const who of ['sway', 'swirl']) {
    const verse = strokes(run, who, 6, 12), low = strokes(run, who, from + 1, 36), wound = strokes(run, who, 19, 20), end = size(run.frames.at(-1)[who]);
    // Every frame but a throw's own two beats, which is a stroke like the rock's: the rest is a slow hand, with no jump where the grid finds the one.
    const calm = run.frames.map((f, i, a) => (i && !run.drops.some((d) => f.bar >= d - 0.01 && f.bar < d + 0.5) ? size([f[who][0] - a[i - 1][who][0], f[who][1] - a[i - 1][who][1]]) : 0));
    const step = Math.max(...calm);
    const most = (1.02 * SWIRL_LEAN * SIZE_BUILD_TO * Math.PI * 1.35) / (FPS * 60 / 124);
    check(`${name}: a ${who} follows the passage too, never jumps, and lies down when the song ends`,
      low < 0.25 * verse && wound > 0.85 * verse && end === 0 && step > 0.005 && step < most,
      `verse ${f2(verse)}, breakdown ${f2(low)}, top of the build ${f2(wound)}, end ${end}, quickest frame outside a throw ${step.toFixed(3)} (a swirl's own in a build, drawn to the one: ${most.toFixed(3)})`);
  }
}

// The sizes themselves: a steady passage is the whole lean, whatever its own loudness above FULL_AT, and nothing past the drop's.
{
  const all = [];
  for (const s of ['quiet', 'steady', 'build', 'breakdown']) for (let i = 0; i <= 1.0001; i += 0.05) for (let q = 0; q <= 1.0001; q += 0.1) all.push(rockSize(s, i, q));
  check('the sizes: 1 in a steady passage, the drop\'s the largest, all above nought',
    rockSize('steady', 0.75, 0) === 1 && rockSize('steady', 0, 0) === SIZE_QUIET && rockSize('breakdown', 1, 0) === SIZE_BREAKDOWN &&
    rockSize('build', 0.8, 1) === SIZE_BUILD_TO && Math.max(...all) === SIZE_BUILD_TO && SIZE_DROP > SIZE_BUILD_TO && Math.min(...all) === SIZE_BREAKDOWN && SIZE_BREAKDOWN > 0,
    `quiet ${SIZE_QUIET}, breakdown ${SIZE_BREAKDOWN}, build to ${SIZE_BUILD_TO}, drop ${SIZE_DROP}`);
}
// The throw at the dial's end, under the hardest bass and the strongest accent, is still a tilt a dish can be held at.
{
  const h = restingHand();
  let most = 0;
  const now = { section: 'steady', intensity: 1, action: 0, tension: 0, lastDrop: null, time: 10 };
  const bar = { period: 0.5, beatAt: 10, place: 0, half: 0 };
  hearRock(h, now, bar, 'rock'); kickRock(h, 1, 1.5, 0, 0.5);
  hearRock(h, { ...now, lastDrop: 10 }, bar, 'rock');
  for (let k = 0; k < 60; k++) {
    stepRock(h, DT);
    const [sx, sy] = rockSwing(h, 3, 1, 1);
    most = Math.max(most, Math.hypot(plateSin(sx * HOLD_TILT, sx), plateSin(sy * HOLD_TILT, sy)));
  }
  check('a drop thrown at Plate Rock 3 under accent 1.5 stays a real tilt (|sin| < 1)', h.thrown === true && most < 1 && most > 0.9, `sin ${most.toFixed(3)}`);
}
// The room's front row (Closest Viewers): the passage and the style are inside the lean it scales, a drop's throw too.
{
  const run = songs[0][1];
  const worst = ['rock', 'sway', 'swirl'].map((who) => {
    const top = run.frames.reduce((b, f) => (size(f[who]) > size(b[who]) ? f : b))[who];
    const at = (share) => size(rockSwing({ ...restingHand(), x: top[0], y: top[1] }, 0.45, 0, 0, share));
    return at(viewerShare(2)) / at(viewerShare(0));
  });
  check('and Closest Viewers scales every style, a throw included: Close is a quarter of Far', worst.every((r) => Math.abs(r - 0.25) < 0.01), worst.map((r) => r.toFixed(3)).join(' '));
}

/*
  The looks where the picture itself may slide with the rock (FRAME_MOVING_LOOKS,
  lib/plateRock.ts), each on the whole song in its own style, and what the owner
  was made sick by for a yardstick (PLAN 57-30, `npm run framesway`: every look
  at Frame Sway 1, never told the passage). Bass Drop is the one the owner has
  lived with since 28f, so its slide is the bar for the three that joined it:
  none slides more than it on an ordinary beat (99 frames in 100) or on the
  whole. A drop's one throw is the hardest frame of the song on every one of
  them, and it stays under the hardest frame of what was turned off.
*/
{
  const slides = (who, S) => {
    const R = S.plateRock, drag = coverDrag(S.gapThickness), room = coverRoom(S.frameSway);
    const cover = { x: 0, y: 0, vx: 0, vy: 0 }, hand = restingHand(), all = [];
    for (const f of songs[0][1].frames) {
      hand.x = f[who][0]; hand.y = f[who][1];
      const [sx, sy] = rockSwing(hand, R, 0, 0);
      stepCover(cover, plateSin(sx * HOLD_TILT, sx), plateSin(sy * HOLD_TILT, sy), drag, DT, room);
      all.push((50 * Math.hypot(cover.vx, cover.vy) * DT) / DISH_METRES);
    }
    all.sort((a, b) => a - b);
    return { most: all.at(-1), beat: all[Math.floor(0.99 * all.length)], whole: mean(all) };
  };
  const say = (n, v) => `${n} ${v.beat.toFixed(2)} / ${v.whole.toFixed(2)} / ${v.most.toFixed(2)}`;
  const sick = slides('before', { ...DEFAULT_SETTINGS, frameSway: 1 });
  const rows = [...FRAME_MOVING_LOOKS].map((id) => {
    const S = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === id).settings };
    return { id, ...slides(S.rockStyle ?? 'rock', S) };
  });
  const bar = rows.find((r) => r.id === 'bass-drop');
  check('the looks that may slide the picture slide it no more than Bass Drop does, beat for beat and over the song, and a throw stays under what was turned off',
    rows.length > 1 && bar.beat > 0 && rows.every((r) => r.whole > 0 && r.beat <= bar.beat && r.whole <= bar.whole && r.most < sick.most),
    `% of the plate a frame, an ordinary beat / the song / the throw: ${rows.map((r) => say(r.id, r)).join('; ')}; ${say('turned off in 2026-10', sick)}`);
}

if (failed) { console.log(`\nrockbeat: ${failed} FAILED`); process.exit(1); }
console.log('\nrockbeat: all ok');
