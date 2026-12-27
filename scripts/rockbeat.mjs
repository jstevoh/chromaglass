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
 *      axis with a side a beat, the highest of the song on the drop and as far
 *      back on the next beat (57-30p; let go level, as it was, where the whole
 *      picture slides with the hand), and in a steady passage as it was.
 *   8. The styles: a sway leans one side a bar and the other the next, a swirl
 *      goes once round a bar at one height and is locked to the grid's one,
 *      a sway twice as fast in a build and a swirl no faster, and both throw a
 *      drop, follow the passage and lie down in silence.
 *
 *   9. How far the pool leans under it (Rock Depth, PLAN 57-30f,
 *      lib/coverLean.ts): every look that ships with it, over the whole song in
 *      its own style, thickness and Plate Rock. A quarter to six tenths at the rim
 *      in the song's strong moments, much less in the breakdown, never so far
 *      that the glass touches; and none on a look that slides, folds or feeds
 *      its picture back, where the deepening would be the whole wall's.
 *  10. The drop (PLAN 57-30p): on every one of those looks the pool goes further
 *      from side to side in the two bars from a drop than in any other two of
 *      the song.
 *
 * Pure Node arithmetic, ~15 seconds: the `sound` shard.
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
import { LEAN_FLOOR, rockDepth, stepLean } from '../src/lib/coverLean.ts';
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
    if (R > 0 && tick.kick) kickRock(hand, bass01, accent, grid.weighAt(meant), grid.now.period);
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
  /kickRock\(rock, bass01, accent, barGridRef\.current\.weighAt\(accentAt\), barGridRef\.current\.now\.period\)/.test(stepDish) &&
  /stepRock\(rock, simStepS\)/.test(stepDish) &&
  /rockSwing\(rock, R, \.\.\.swayAt\(noise2D, time\), viewerShare\(currentSettings\.closestViewers\)\)/.test(stepDish) &&
  /fluid\.rockGain = rockPast\(R\)/.test(stepDish),
);
check(
  'stepDish.ts tells the hand the passage and the look\'s style once a frame, before the frame\'s kick',
  /if \(R > 0 && simStep === 0\) hearRock\(rock, songShapeRef\.current\.now, barGridRef\.current\.now, currentSettings\.rockStyle, \(currentSettings\.frameSway \?\? 0\) > 0\);\s*if \(R > 0 && kickStep\) kickRock\(/.test(stepDish),
);

// ── 7. The hand follows the song (PLAN 57-30) ───────────────────────────
const SONG = [
  { kind: 'intro', bars: 4 }, { kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 8 },
  { kind: 'breakdown', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'outro', bars: 4 },
];

/**
 * One hand per name, all on the same song: 'before' is never told the passage,
 * and the two 'slid' are told that the whole picture goes with them (Frame Sway),
 * as Bass Drop's and Red Cabbage's are. Every frame's lean, and what the song was
 * heard to be.
 */
const HANDS = { rock: ['rock', false], sway: ['sway', false], swirl: ['swirl', false], 'slid rock': ['rock', true], 'slid swirl': ['swirl', true] };
function songRock(opts) {
  const song = arrange(opts);
  const ear = new SongEar(song.pcm, ARR_SR, FPS);
  const clock = new BeatClock(), grid = new BarGrid(), acc = new Accent(), shape = new SongShape();
  const hands = { before: restingHand() };
  for (const name in HANDS) hands[name] = restingHand();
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
    // Where in the bar the grid says this is, and how many beats that is good for: the bar's four, half a bar's two, or the beat alone.
    const g = grid.now;
    f.span = g.beatAt === null || !(g.period > 0) ? 0 : g.place !== null ? 4 : g.half !== null ? 2 : 1;
    f.at = f.span ? (ad.features.time - g.beatAt) / g.period + (g.place ?? g.half ?? 0) : 0;
    for (const name in hands) {
      const hand = hands[name];
      if (name !== 'before') hearRock(hand, shape.now, grid.now, ...HANDS[name]);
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
  // How many of the beats in some bars go straight across from the one before: all of them on one held axis, about half on one that turns.
  const swings = (who, from, to) => {
    const p = from === null ? [] : beatPeaks(run, who, from, to).filter((v) => size(v) > 0.02);
    const cos = p.slice(1).map((v, i) => (v[0] * p[i][0] + v[1] * p[i][1]) / (size(v) * size(p[i])));
    return cos.filter((c) => c < -0.99).length / Math.max(1, cos.length);
  };
  const pct = (v) => `${(v * 100).toFixed(0)}%`;
  // A steady passage: the verse once the hand has got over the beat coming in, and the last four bars of the first drop.
  const steady = strokes(run, 'rock', 6, 12), steadyWas = strokes(run, 'before', 6, 12);
  const after = strokes(run, 'rock', 22, 26), afterWas = strokes(run, 'before', 22, 26);
  check(`${name}: a steady passage rocks as it did (within 2%), its axis turning, before the build and after the drop`,
    Math.abs(steady / steadyWas - 1) < 0.02 && Math.abs(after / afterWas - 1) < 0.02 && swings('rock', 6, 12) < 0.7 && swings('rock', 22, 26) < 0.7,
    `verse ${f2(steadyWas)} -> ${f2(steady)}, after the drop ${f2(afterWas)} -> ${f2(after)}; beats straight across ${pct(swings('rock', 6, 12))} and ${pct(swings('rock', 22, 26))}`);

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
  const wasOn = up === null ? 1 : swings('before', up + 1, 20), nowOn = up === null ? 0 : swings('rock', up + 1, 20);
  check(`${name}: and tightens, every beat on the other side of one axis`,
    nowOn === 1 && wasOn < 0.7, `beats straight across from the last ${pct(wasOn)} -> ${pct(nowOn)}`);

  // Both drops, each after its build: heard within a bar, thrown on a beat, in every style (all three share the throw).
  const lands = [20, 40];
  const heardAt = lands.map((l) => run.drops.find((d) => d > l - 0.1 && d < l + 1));
  const thrown = (who) => lands.map((l, i) => {
    const heard = heardAt[i];
    if (heard === undefined) return null;
    const near = run.frames.filter((f) => f.bar >= heard && f.bar < heard + 0.35);
    const top = near.reduce((b, f) => (size(f[who]) > size(b[who]) ? f : b)), lean = size(top[who]);
    // The beat after its top: how far the hand leans at all in it, and how far back across the dish, against the throw.
    const next = run.frames.filter((f) => f.bar >= top.bar + 0.19 && f.bar < top.bar + 0.27);
    const gone = Math.max(...next.map((f) => size(f[who])));
    const back = Math.max(...next.map((f) => -(f[who][0] * top[who][0] + f[who][1] * top[who][1]) / lean));
    return { heard, at: top.bar, lean, gone, back, beat: (top.bar * 4) % 1, round: ['sway', 'swirl'].map((who) => Math.max(...near.map((f) => size(f[who])))) };
  });
  const topOf = (who) => Math.max(...run.frames.map((f) => size(f[who])));
  const highest = (who, ts) => ts.every((t) => t && t.lean > topOf(who) - 1e-9 && t.lean > 1.3 * steady && t.beat > 0.1 && t.beat < 0.7);
  const throws = thrown('rock'), slid = thrown('slid rock');
  /*
    There and back (PLAN 57-30p). The one throw used to be let go level on every
    look, which left thick liquid lying where it was thrown (section 10). It
    still is where the whole picture goes with the hand, and that line is as it
    was; on the rest the tip back has to be there and as good as the throw.
  */
  check(`${name}: each drop is a throw, the highest lean of the song, on a beat, and back as far the other way (over nine tenths) on the next`,
    highest('rock', throws) && throws.every((t) => t.back > 0.9 * t.lean),
    throws.map((t, i) => (t ? `bar ${lands[i]}: ${f2(t.lean)}, back ${f2(t.back)}` : `bar ${lands[i]}: never heard`)).join('; '));
  check(`${name}: where the whole picture slides with the hand each drop is one throw, the highest lean of the song, on a beat, and then let go`,
    highest('slid rock', slid) && slid.every((t) => t.gone < 0.02 * steady),
    slid.map((t, i) => (t ? `bar ${lands[i]}: heard ${((t.heard - lands[i]) * 4).toFixed(2)} beats after it lands, at the top ${((t.at - lands[i]) * 4).toFixed(2)} after, ${f2(t.lean)} against the verse's ${f2(steady)}, then ${f2(t.gone)}` : `bar ${lands[i]}: never heard`)).join('; '));
  check(`${name}: and a sway and a swirl throw it as far`,
    throws.every((t) => t && t.round.every((v) => v > 0.95 * t.lean)), throws.map((t) => (t ? t.round.map(f2).join(' and ') : 'never')).join('; '));
  /*
    Every throw of the song, by the bar it comes in. The band coming in is one,
    since the low end arrives there as it does on a drop. So is the kick coming
    back after the breakdown where the next build keeps it (bar 36 of the second
    song): the beat lands there, and a hand that has held the dish near level
    for eight bars answers it. Nothing else may throw: a throw on a fill or on
    a kick would be a rock with no reason in it.
  */
  const may = [4, 20, 36, 40];
  check(`${name}: nothing else in the song throws it: only where a beat lands after there was none, and the two drops`,
    run.drops.every((d) => may.some((m) => d >= m && d < m + 1)) && run.drops.length <= may.length, `thrown in bars ${run.drops.map((d) => d.toFixed(2)).join(', ')}`);

  // ── 8. The styles, on the same songs ──
  const turning = (from, to) => {
    const fs = run.frames.filter((f) => f.bar >= from && f.bar < to).map((f) => ({ bar: f.bar, r: size(f.swirl), a: Math.atan2(f.swirl[1], f.swirl[0]) }));
    let turned = 0, back = 0;
    for (let i = 1; i < fs.length; i++) {
      let d = fs[i].a - fs[i - 1].a;
      d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
      turned += d; if (d < 0) back++;
    }
    const rs = fs.map((f) => f.r);
    return { rate: turned / (2 * Math.PI) / (fs.at(-1).bar - fs[0].bar), back, low: Math.min(...rs), high: Math.max(...rs) };
  };
  // Read once the angle has been drawn to the bar, which takes up to four bars from the first beat (PULL, rockStyles.ts).
  const round = turning(8, 12), wound = turning(19, 20);
  check(`${name}: a swirl goes once round a bar, never back, at one height, and no faster in a build`,
    Math.abs(round.rate - 1) < 0.05 && round.back === 0 && round.low > 0.9 * round.high && round.high > 0.5 && Math.abs(wound.rate - 1) < 0.15 && wound.back === 0,
    `${round.rate.toFixed(2)} turns a bar, ${round.back} frames back, lean ${f2(round.low)} to ${f2(round.high)}; the last bar of the build ${wound.rate.toFixed(2)}`);
  /*
    Locked to the bar: a quarter turn a beat, and where the grid says the one is,
    the one is always on the same side of the dish. Read from the grid and not
    from the hand, so a swirl that ran on a clock of its own would be caught. On
    the first song the grid finds the one; on the second it never does, and the
    swirl is held to as much as it knows. It is the grid's one, and `npm run
    downbeat` is what holds the grid to the song's.
  */
  const held = run.frames.filter((f) => f.bar >= 23 && f.bar < 28 && f.span > 0);
  const off = held.map((f) => {
    const e = Math.atan2(f.swirl[1], f.swirl[0]) / (Math.PI / 2) - f.at;
    return Math.abs(e - f.span * Math.round(e / f.span)) / 4;
  });
  const known = Math.min(...held.map((f) => f.span));
  check(`${name}: and keeps its place in the bar, as far as the grid knows it`,
    held.length > 0.9 * 5 * 4 * (60 / 128) * FPS && mean(off) < 0.05 && Math.max(...off) < 0.12 && (run !== songs[0][1] || known === 4),
    `good for ${known} beat${known > 1 ? 's' : ''}: ${mean(off).toFixed(3)} of a turn off, ${Math.max(...off).toFixed(3)} at most`);

  // A sway: the lean's own direction at the top of each bar, against the bar before.
  const tops = [];
  for (let b = 5; b < 12; b++) tops.push(run.frames.filter((f) => f.bar >= b && f.bar < b + 1).map((f) => f.sway).reduce((p, q) => (size(q) > size(p) ? q : p)));
  const across = tops.slice(1).map((v, i) => (v[0] * tops[i][0] + v[1] * tops[i][1]) / (size(v) * size(tops[i])));
  const crossings = run.frames.filter((f, i, a) => i > 0 && f.bar >= 5 && f.bar < 12 && f.sway[0] * a[i - 1].sway[0] + f.sway[1] * a[i - 1].sway[1] < 0).length;
  check(`${name}: a sway leans to one side for a bar and to the other for the next`,
    across.every((c) => c < -0.8) && crossings >= 6 && crossings <= 8 && Math.min(...tops.map(size)) > 0.5, `cos between bars ${across.map((c) => c.toFixed(2)).join(' ')}, ${crossings} crossings in 7 bars, lean ${f2(Math.min(...tops.map(size)))}`);

  const over = (from, to) => run.frames.filter((f, i, a) => i > 0 && f.bar >= from && f.bar < to && f.sway[0] * a[i - 1].sway[0] + f.sway[1] * a[i - 1].sway[1] < 0).length / (to - from);
  check(`${name}: and to one side and the other within a bar in a build`, up !== null && Math.abs(over(18, 20) - 2) < 0.6 && over(5, 12) < 1.2,
    `${over(5, 12).toFixed(2)} crossings a bar in the verse, ${over(18, 20).toFixed(2)} at the top of the build`);

  for (const who of ['sway', 'swirl']) {
    const verse = strokes(run, who, 6, 12), low = strokes(run, who, from + 1, 36), peak = strokes(run, who, 19, 20), end = size(run.frames.at(-1)[who]);
    // Every frame but a throw's own two beats, which is a stroke like the rock's: the rest is a slow hand, with no jump where the grid finds the one.
    const calm = run.frames.map((f, i, a) => (i && !run.drops.some((d) => f.bar >= d - 0.01 && f.bar < d + 0.5) ? size([f[who][0] - a[i - 1][who][0], f[who][1] - a[i - 1][who][1]]) : 0));
    // For the rest of the two bars after a drop it is as much wider as the throw was than the build's top (57-30p), and no quicker than that.
    const wide = (f) => run.drops.some((d) => f.bar >= d + 0.5 && f.bar < d + 2);
    const step = Math.max(...calm.filter((_, i) => !wide(run.frames[i]))), after = Math.max(...calm.filter((_, i) => wide(run.frames[i])));
    const most = (1.02 * SWIRL_LEAN * SIZE_BUILD_TO * (Math.PI / 2) * 1.35) / (FPS * 60 / 124);
    check(`${name}: a ${who} follows the passage too, never jumps, and lies down when the song ends`,
      low < 0.25 * verse && peak > 0.85 * verse && end === 0 && step > 0.005 && step < most && after < most * (SIZE_DROP / SIZE_BUILD_TO),
      `verse ${f2(verse)}, breakdown ${f2(low)}, top of the build ${f2(peak)}, end ${end}, quickest frame outside a throw ${step.toFixed(3)} (a swirl's own in a build, drawn to the one: ${most.toFixed(3)}), ${after.toFixed(3)} in the two bars after one (${(most * (SIZE_DROP / SIZE_BUILD_TO)).toFixed(3)})`);
  }
}

/*
  A bar of three (PLAN 57-33). The songs above are all in four; the grid counts
  a waltz in three now, and a swirl still turning once in four beats would point
  somewhere else on every one. The bar is told here, not heard (`npm run
  barweight` holds the ear to it), and only after the first bar, which the hand
  begins without knowing where it is.
*/
for (const beats of [4, 3]) {
  // 150 a minute, so that a beat is a whole number of frames and each is one of them.
  const each = 24, b = each / FPS, bars = 24, frames = bars * beats * each;
  const now = { ...new BarGrid().now, period: b, beats, beatConfidence: 1, barConfidence: 1 };
  const shape = { ...new SongShape().now, section: 'verse', intensity: 1 };
  const read = (style) => {
    const rock = restingHand(), ones = [];
    let turned = 0, back = 0, last = null;
    for (let i = 0; i < frames; i++) {
      const t = i / FPS, beat = Math.floor(i / each), bar = Math.floor(beat / beats);
      now.beatAt = beat * b; now.place = bar >= 1 ? beat % beats : null; now.half = null; shape.time = t;
      hearRock(rock, shape, now, style);
      if (i % each === 0) kickRock(rock, 1, 1, null, b);
      stepRock(rock, 1 / FPS);
      if (bar < 12) continue;
      const a = Math.atan2(rock.y, rock.x);
      if (last !== null) { const d = a - last - 2 * Math.PI * Math.round((a - last) / (2 * Math.PI)); turned += d; if (d < 0) back++; }
      last = a;
      if (i % (each * beats) === 0) ones.push([rock.x, rock.y]);
    }
    const near = ones.slice(1).map((v, i) => (v[0] * ones[i][0] + v[1] * ones[i][1]) / (Math.hypot(...v) * Math.hypot(...ones[i])));
    return { rate: turned / (2 * Math.PI) / (bars - 12), back, near };
  };
  const swirl = read('swirl'), sway = read('sway');
  check(`in ${beats === 3 ? 'three' : 'four'}: a swirl goes once round a bar and is at the same side on every one, and a sway is at the other side on the next`,
    Math.abs(swirl.rate - 1) < 0.03 && swirl.back === 0 && swirl.near.length === 11 && Math.min(...swirl.near) > 0.98 && Math.max(...sway.near) < -0.8,
    `${swirl.rate.toFixed(2)} turns a bar, cos from one to one ${Math.min(...swirl.near).toFixed(2)} at least; the sway's ${Math.max(...sway.near).toFixed(2)} at most`);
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
/*
  A build on a real record. The made songs' riser climbs 24 dB, which the ear
  hears as tension 0.5 to 1; read off a produced track (its first build, 5.7 s
  long), the tension the ear gave each second was this, and a hand that wound up
  by tension alone sat at half its lean until the drop.
*/
for (const [what, tension, seconds] of [
  ['a real build whose top end climbs only a little', [0.20, 0.22, 0.22, 0.27, 0.29, 0.32], 5.7],
  ['a long one that wavers', [0.52, 0.46, 0.54, 0.51, 0.59, 0.55, 0.48, 0.57, 0.58, 0.63, 0.59, 0.55, 0.58, 0.62, 0.66, 0.65, 0.70, 0.66, 0.53, 0.62, 0.62], 21],
]) {
  const h = restingHand(), P = 60 / 128, sizes = [];
  const now = { section: 'steady', intensity: 0.9, action: 0, tension: 0, lastDrop: null, time: 0 };
  hearRock(h, { ...now, time: 10 - DT }, { period: P, beatAt: 10 - DT, place: null, half: null }, 'rock');
  for (let k = 0; k < seconds * 60; k++) {
    const t = 10 + k * DT;
    hearRock(h, { ...now, section: 'build', time: t, tension: tension[Math.min(tension.length - 1, Math.floor(k / 60))] }, { period: P, beatAt: 10 + P * Math.floor((t - 10) / P + 1e-9), place: null, half: null }, 'rock');
    if (k % 60 === 0) sizes.push(h.size);
  }
  sizes.push(h.size);
  const topAt = sizes.findIndex((v) => v >= SIZE_BUILD_TO - 1e-9);
  check(`${what} still winds the hand up: from half the lean, higher every second, to the top or its drop`,
    sizes[0] < 0.6 && sizes.every((v, i) => i === 0 || v > sizes[i - 1] || v >= SIZE_BUILD_TO - 1e-9) && sizes.at(-1) > 0.95 && (topAt < 0 || topAt >= 4),
    sizes.slice(0, 8).map((v) => v.toFixed(2)).join(' '));
}
/*
  When the throw comes. Both made songs' drops happen to be heard a quarter of
  the way into a beat, where the hand throws at once, so the wait is asked for
  here by hand: heard 0.6 into a beat it throws on the next beat and not before,
  and with no beat to throw on (no tempo, the music gone) it lets the drop by.
*/
{
  const P = 0.5;
  const thrownAt = (heardInto, beats) => {
    const h = restingHand();
    const now = { section: 'steady', intensity: 0.9, action: 0, tension: 0, lastDrop: null, time: 0 };
    let at = null;
    for (let k = 0; k < 4 * 60; k++) {
      const t = 10 + k * DT, into = 10 + heardInto * P;
      const heard = t >= into - 1e-9;
      hearRock(h, { ...now, time: t, lastDrop: heard ? into : null }, beats ? { period: P, beatAt: 10 + P * Math.floor((t - 10) / P + 1e-9), place: 0, half: 0 } : { period: 0, beatAt: null, place: null, half: null }, 'rock');
      if (h.thrown === true && at === null) at = (t - 10) / P;
      stepRock(h, DT);
    }
    return at;
  };
  const early = thrownAt(0.2, true), late = thrownAt(0.6, true), none = thrownAt(0.6, false);
  check('a drop heard early in a beat is thrown at once, one heard late waits for the next beat, and one with no beat to land on is let by',
    early !== null && Math.abs(early - 0.2) < 0.05 && late !== null && Math.abs(late - 1) < 0.05 && none === null,
    `heard at 0.20 thrown at ${early?.toFixed(2)}, heard at 0.60 thrown at ${late?.toFixed(2)} beats, with no beat ${none === null ? 'not thrown' : none.toFixed(2)}`);
}
// The room's front row (Closest Viewers): the share is taken of the lean at the end, whatever passage or style made it, so what is read here is `rockSwing` on each style's highest lean of the song.
{
  const run = songs[0][1];
  const worst = ['rock', 'sway', 'swirl'].map((who) => {
    const top = run.frames.reduce((b, f) => (size(f[who]) > size(b[who]) ? f : b))[who];
    const at = (share) => size(rockSwing({ ...restingHand(), x: top[0], y: top[1] }, 0.45, 0, 0, share));
    return at(viewerShare(2)) / at(viewerShare(0));
  });
  check('and Closest Viewers scales the highest lean of each style: Close is a quarter of Far', worst.every((r) => Math.abs(r - 0.25) < 0.01), worst.map((r) => r.toFixed(3)).join(' '));
}

/*
  The looks where the picture itself may slide with the rock (FRAME_MOVING_LOOKS,
  lib/plateRock.ts), each on the whole song in its own style, and what the owner
  was made sick by for a yardstick (PLAN 57-30, `npm run framesway`: every look
  at Frame Sway 1, never told the passage). Bass Drop is the one the owner has
  lived with since 28f, so its slide is the bar for any that joined it:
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
    return { id, ...slides(`slid ${S.rockStyle ?? 'rock'}`, S) };
  });
  const bar = rows.find((r) => r.id === 'bass-drop');
  check('the looks that may slide the picture slide it no more than Bass Drop does, beat for beat and over the song, and a throw stays under what was turned off',
    rows.length > 1 && bar.beat > 0 && rows.every((r) => r.whole > 0 && r.beat <= bar.beat && r.whole <= bar.whole && r.most < sick.most),
    `% of the plate a frame, an ordinary beat / the song / the throw: ${rows.map((r) => say(r.id, r)).join('; ')}; ${say('turned off in 2026-10', sick)}`);
}

/*
  How far the pool leans on each look that ships with Rock Depth. What is read
  is the lean at the rim, a share of the pool's own depth, 19 frames in 20
  below it: the song's strong moments, not its one hardest frame. Under 0.25 the
  sides of the picture change by less than a tenth, which is where the rock
  could not be seen in the first place; over 0.6 the high side goes thin and
  pale. The control is the same look at the dial's middle, nature's own free
  glass on that liquid: thick oil hardly leans in a beat there, and a thin dish
  leans until it touches, which is why the looks are not all one number.
*/
{
  const settings = (p) => ({ ...DEFAULT_SETTINGS, ...p.settings });
  const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
  /** The pool on every frame of the song: the lean at the rim each way, and how far in all. `who` is the hand that rocks it. */
  const pool = (S, run, dial, who = S.rockStyle ?? 'rock') => {
    const nu = thicknessViscosity(S.gapThickness ?? 0.45), hand = restingHand(), glass = { x: 0, y: 0, vx: 0, vy: 0 };
    return run.frames.map((f) => {
      hand.x = f[who][0]; hand.y = f[who][1];
      const [sx, sy] = rockSwing(hand, S.plateRock, 0, 0);
      stepLean(glass, plateSin(sx * HOLD_TILT, sx), plateSin(sy * HOLD_TILT, sy), rockDepth(dial), nu, DISH_GAP_METRES, DT);
      return { bar: f.bar, x: glass.leanX, y: glass.leanY, w: Math.hypot(glass.leanX, glass.leanY) };
    });
  };
  const leans = (S, run, dial = S.rockDepth) => {
    const all = pool(S, run, dial);
    const sorted = (a) => a.map((v) => v.w).sort((p, q) => p - q);
    const whole = sorted(all), still = heardFrom(run, 'breakdown', 28, 36);
    return {
      loud: at(whole, 0.95), most: whole.at(-1),
      verse: at(sorted(all.filter((v) => v.bar >= 6 && v.bar < 12)), 0.95),
      still: at(sorted(all.filter((v) => v.bar >= still + 2 && v.bar < 36)), 0.95),
    };
  };
  const worn = PRESETS.map((p) => ({ id: p.id, S: settings(p) })).filter(({ S }) => S.rockDepth > 0);
  const run = songs[0][1];
  const rows = worn.map(({ id, S }) => ({ id, ...leans(S, run), half: leans(S, run, 0.5).loud }));
  const by = (k) => { const r = [...rows].sort((a, b) => a[k] - b[k]); return `${r[0].id} ${r[0][k].toFixed(2)} to ${r.at(-1).id} ${r.at(-1)[k].toFixed(2)}`; };
  check(`every look with Rock Depth leans its pool 0.25 to 0.6 in the song's strong moments (${rows.length} looks)`,
    rows.length >= 30 && rows.every((r) => r.loud > 0.25 && r.loud < 0.6),
    `${by('loud')}; at the dial's middle, nature's glass, ${by('half')}${rows.filter((r) => !(r.loud > 0.25 && r.loud < 0.6)).map((r) => ` ! ${r.id} ${r.loud.toFixed(2)}`).join('')}`);
  check('and lies near level in the breakdown, under a third of the verse, and the glass never touches',
    rows.every((r) => r.still < r.verse / 3 && r.most < 1 - LEAN_FLOOR - 1e-6),
    `verse ${by('verse')}; breakdown ${by('still')}; the song's hardest frame ${by('most')}`);
  /*
    ── 10. The drop is where it swings most (PLAN 57-30p) ──

    The lines above read how far the pool leans, all the song's strong moments
    together, and passed while the film showed the pool hardly moving after a
    drop: a pool that has been thrown to one side and lies there leans far and
    does not swing. What is seen is the change from side to side, so that is what
    is read here: over two bars, how far the lean goes from one side to the other
    along whichever way across the dish it goes furthest. Two bars, because that
    is a sway's whole swing, and thick liquid needs it.

    The two bars from each drop, against the most of any two bars that have no
    drop's throw in them: the verse, the build, the steady passage after. The
    second control is the pool under a hand that throws once and lets go, which
    is what every look had.
  */
  const AXES = Array.from({ length: 18 }, (_, a) => [Math.cos((a * Math.PI) / 18), Math.sin((a * Math.PI) / 18)]);
  const swing = (all, from, to) => {
    const part = all.filter((v) => v.bar >= from && v.bar < to);
    return Math.max(...AXES.map(([c, s]) => { let lo = Infinity, hi = -Infinity; for (const v of part) { const q = v.x * c + v.y * s; if (q < lo) lo = q; if (q > hi) hi = q; } return hi - lo; }));
  };
  for (const [name, song] of songs) {
    const elsewhere = [6, 7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 24, 25, 26].filter((b) => !song.drops.some((d) => b + 2 > d && b < d + 2));
    const seen = worn.map(({ id, S }) => {
      const all = pool(S, song, S.rockDepth);
      const most = Math.max(...elsewhere.map((b) => swing(all, b, b + 2)));
      return { id, most, drops: [20, 40].map((l) => swing(all, l, l + 2) / most), top: Math.max(...all.map((v) => v.w)) };
    });
    const least = seen.map((r) => ({ id: r.id, v: Math.min(...r.drops), r })).sort((a, b) => a.v - b.v);
    const short = least.filter((r) => !(r.v > 1.1));
    check(`${name}: the two bars from each drop swing the pool further from side to side than any other two (over 1.1 ×), on every look with Rock Depth`,
      elsewhere.length >= 10 && seen.length >= 30 && short.length === 0,
      `${least[0].id} ${least[0].v.toFixed(2)} × to ${least.at(-1).id} ${least.at(-1).v.toFixed(2)} ×; ${['classic', 'aurora-borealis', 'jellyfish-bloom'].map((id) => { const r = seen.find((v) => v.id === id); return `${id} ${r.most.toFixed(2)}, drops ${r.drops.map((d) => (d * r.most).toFixed(2)).join(' and ')}`; }).join('; ')}${short.length ? ` ! ${short.length} short: ${short.slice(0, 6).map((r) => r.id).join(' ')}` : ''}`);
  }
  /*
    And not by the luck of two songs. A sway and a swirl run on round the bar, so
    where they are when the drop comes depends on how long the build was, and a
    throw laid down wherever they happened to be sent the pool back over itself
    on some builds (0.69 of the verse's swing) and against its stop on others.
    So each style is asked for its drop after builds of every length from two
    bars to eight, heard half a beat to two and a bit after it lands, on every
    beat of the bar the grid could take it for, on a grid and a passage given
    by hand. A sway is the hard one: a drop heard two beats late has half its
    window gone and a sway needs all of it, so what is asked of it is a floor.
  */
  const P = 0.5, VERSE = 40;
  const dropFrom = (style, T, build, late, place) => {
    const hand = restingHand(), S = { plateRock: DEFAULT_SETTINGS.plateRock, gapThickness: T, rockStyle: style }, lands = VERSE + build;
    const frames = []; let beat = -1, heard = null;
    for (let k = 0; k * DT < (lands + 8) * P; k++) {
      const t = k * DT, b = t / P, up = b >= VERSE && b < lands + late, now = Math.floor(b + 1e-9);
      if (heard === null && b >= lands + late) heard = t;
      const at = (now - lands + place + 4 * lands) % 4, wound = up ? Math.min(1, (b - VERSE) / build) : 0;
      hearRock(hand, { section: up ? 'build' : 'steady', intensity: up ? 0.5 + 0.4 * wound : 0.9, action: 0, tension: wound, lastDrop: heard, time: t }, { period: P, beatAt: now * P, place: at, half: at % 2, beats: 4 }, style);
      if (now !== beat) { beat = now; kickRock(hand, 0.9, 1, at, P); }
      stepRock(hand, DT);
      frames.push({ bar: b / 4, [style]: [hand.x, hand.y] });
    }
    const all = pool(S, { frames }, 0.5), bar = lands / 4;
    let most = 0;
    for (let q = 5; q + 2 <= bar; q += 0.5) most = Math.max(most, swing(all, q, q + 2));
    return { least: swing(all, bar, bar + 2) / most, top: Math.max(...all.map((v) => v.w)) };
  };
  const asked = Object.fromEntries(['rock', 'sway', 'swirl'].map((style) => {
    const got = [];
    for (const T of [0.3, 0.45]) for (let build = 8; build <= 32; build += 6) for (const late of [0.6, 1.1, 1.6, 2.2]) for (const place of [0, 1, 2, 3]) got.push(dropFrom(style, T, build, late, place));
    return [style, { n: got.length, least: Math.min(...got.map((g) => g.least)), top: Math.max(...got.map((g) => g.top)) }];
  }));
  check('however long the build was and wherever in the bar the drop is heard, thick liquid swings further after it (rock over 1.2 ×, swirl over 1.3 × and clear of the stop) or nearly as far (sway, over 0.85 ×)',
    asked.rock.n === 160 && asked.rock.least > 1.2 && asked.swirl.least > 1.3 && asked.swirl.top < 0.85 && asked.sway.least > 0.85,
    Object.entries(asked).map(([k, v]) => `${k} at least ${v.least.toFixed(2)} ×, deepest ${v.top.toFixed(2)}`).join('; '));
  const one = PRESETS.map((p) => ({ id: p.id, S: settings(p) })).filter(({ id, S }) => FRAME_MOVING_LOOKS.has(id) || S.kaleidoscope > 0 || S.feedback > 0 || S.frameSway > 0);
  check('no look that slides, folds or feeds back its picture has it: there the deepening is the whole wall\'s',
    one.length > 5 && one.every(({ S }) => S.rockDepth === 0), `${one.length} such looks${one.filter(({ S }) => S.rockDepth !== 0).map((r) => ` ! ${r.id}`).join('')}`);
}

if (failed) { console.log(`\nrockbeat: ${failed} FAILED`); process.exit(1); }
console.log('\nrockbeat: all ok');
