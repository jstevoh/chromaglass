/*
 * Node harness for the tap's host-to-AudioContext clock mapper (PLAN 54i-16b).
 *
 *   npm run taptime
 *
 * Simulates 60 s of 1024-frame system-tap packets at 48 kHz (every 21.33 ms)
 * with realistic epoch `timeOrigin` and multi-day host uptime:
 *   - 50 ppm clock skew between the host clock (`mach_absolute_time` and
 *     `performance.now()`) and the AudioContext clock (`contextTime`)
 *   - uniform 0 to 40 ms packet arrival jitter (plus a 21.33 ms gather-delay
 *     subtest matching the real Mac's packet gather)
 *   - `getOutputTimestamp()` updated every 100 ms with 0 to 2 ms read noise
 *
 * Checks:
 *   1. After the first second, every packet maps within 1 ms of its true
 *      AudioContext time (max and p95 printed), while arrival time is off by
 *      up to the jitter (max and p95 printed as the control). Both -50 ppm and
 *      +50 ppm skew directions, plus a 21.33 ms constant gather delay.
 *   2. A step in the skew/offset recovers within 2 s:
 *      - a +5 ms jump in `stamp.wall` (SystemSound.swift's minute Date() refit)
 *        does not shift derived context times;
 *      - a +5 ms step in the AudioContext offset recovers within 2 s;
 *      - a step in the skew rate (+50 ppm to -250 ppm) recovers within 2 s.
 *   3. `stamp.wall === null` fallback strips arrival jitter cleanly.
 *   4. `bindTapTime` / `tapTimeOf` WeakMap lookup and invalid-input guards.
 */
import { makeTapTime, bindTapTime, tapTimeOf } from '../src/lib/tapTime.ts';

let failed = 0;
const line = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failed++;
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function statsMs(errorsMs) {
  if (errorsMs.length === 0) return { max: Infinity, p95: Infinity };
  const sorted = [...errorsMs].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return { max: sorted[sorted.length - 1], p95 };
}

function simulate({
  seed,
  durationS = 60,
  packetMs = (1024 / 48000) * 1000,
  outputEveryMs = 100,
  jitterMs = 40,
  gatherDelayMs = 0,
  outputNoiseMs = 2,
  skewPpm = 50,
  stepAtS = null,
  stepSkewPpm = null,
  stepCtxOffsetMs = 0,
  stepWallRefitMs = 0,
  nullWall = false,
}) {
  const rng = mulberry32(seed);
  const timeOrigin = 1_766_522_000_000;
  const hostOriginNs = 86_400_000_000_000; // 1 day uptime
  const baseHostToWallMs = timeOrigin - hostOriginNs * 1e-6;
  const mapper = makeTapTime({ timeOrigin });

  // True audio context time as a function of true host elapsed seconds.
  const trueCtxOfHostS = (hS) => {
    const rate0 = 1 - skewPpm * 1e-6;
    if (stepAtS === null || hS < stepAtS) return hS * rate0;
    const rate1 = stepSkewPpm !== null ? 1 - stepSkewPpm * 1e-6 : rate0;
    return stepAtS * rate0 + (hS - stepAtS) * rate1 + stepCtxOffsetMs / 1000;
  };

  let lastOutputIdx = -1;
  let cachedOutputTs = { contextTime: 0, performanceTime: 0 };
  const errorsAfter1s = [];
  const arrivalErrorsAfter1s = [];
  const errorsAfterStep = [];
  const errorsDuringStep = [];
  let wallRefitOffset = 0;

  // Approximate wall -> context for the arrival-time control (nominal rate).
  const count = Math.floor((durationS * 1000) / packetMs);
  for (let i = 0; i < count; i++) {
    const hMs = i * packetMs;
    const hS = hMs / 1000;
    const hostNs = hostOriginNs + hMs * 1e6;
    if (stepAtS !== null && stepWallRefitMs !== 0 && hS >= stepAtS) {
      wallRefitOffset = stepWallRefitMs;
    }
    const wallMs = nullWall ? null : hostNs * 1e-6 + baseHostToWallMs + wallRefitOffset;
    const jitter = rng() * jitterMs;
    const arrivalMs = timeOrigin + hMs + gatherDelayMs + jitter;

    // Sample output timestamp at every 100 ms boundary elapsed by arrival time.
    const outIdx = Math.floor((arrivalMs - timeOrigin) / outputEveryMs);
    if (outIdx > lastOutputIdx) {
      lastOutputIdx = outIdx;
      const outHS = (outIdx * outputEveryMs) / 1000;
      const noise = rng() * outputNoiseMs;
      cachedOutputTs = {
        contextTime: trueCtxOfHostS(outHS),
        performanceTime: outIdx * outputEveryMs + noise,
      };
    }

    mapper.feed({ host: hostNs, wall: wallMs }, arrivalMs, cachedOutputTs);

    const derivedCtx = mapper.contextTimeOf(hostNs);
    const trueCtx = trueCtxOfHostS(hS);
    if (hS >= 1.0) {
      const errMs = derivedCtx === null ? Infinity : Math.abs(derivedCtx - trueCtx) * 1000;
      const arrErrMs = Math.abs((arrivalMs - timeOrigin) / 1000 - trueCtx) * 1000;
      errorsAfter1s.push(errMs);
      arrivalErrorsAfter1s.push(arrErrMs);
      if (stepAtS !== null) {
        if (hS >= stepAtS && hS < stepAtS + 2.0) errorsDuringStep.push(errMs);
        if (hS >= stepAtS + 2.0) errorsAfterStep.push(errMs);
      }
    }
  }

  return {
    after1s: statsMs(errorsAfter1s),
    arrival: statsMs(arrivalErrorsAfter1s),
    duringStep: statsMs(errorsDuringStep),
    afterStep: statsMs(errorsAfterStep),
    n: errorsAfter1s.length,
    fit: mapper.fit(),
  };
}

// 1. 60 s steady stream, +50 ppm skew, 0..40 ms arrival jitter, 0..2 ms outputTs noise.
const r1 = simulate({ seed: 101, skewPpm: 50 });
line(
  r1.after1s.max <= 1.0 && r1.arrival.max >= 35,
  `60 s steady (+50 ppm, n=${r1.n}): derived max ${r1.after1s.max.toFixed(3)} ms, p95 ${r1.after1s.p95.toFixed(3)} ms (<= 1.000 ms); arrival control max ${r1.arrival.max.toFixed(3)} ms, p95 ${r1.arrival.p95.toFixed(3)} ms`,
);

// 1b. Opposite skew sign (-50 ppm) and 21.33 ms constant gather delay (real Mac packet gather).
const r1b = simulate({ seed: 202, skewPpm: -50, gatherDelayMs: (1024 / 48000) * 1000 });
line(
  r1b.after1s.max <= 1.0 && r1b.arrival.max >= 55,
  `60 s steady (-50 ppm, 21.33 ms gather): derived max ${r1b.after1s.max.toFixed(3)} ms, p95 ${r1b.after1s.p95.toFixed(3)} ms (<= 1.000 ms); arrival control max ${r1b.arrival.max.toFixed(3)} ms`,
);

// 2a. Mac minute refit: +5 ms jump in stamp.wall while host and context stay smooth.
const r2a = simulate({ seed: 303, skewPpm: 50, stepAtS: 30, stepWallRefitMs: 5.0 });
line(
  r2a.after1s.max <= 1.0,
  `minute wall refit (+5 ms step in stamp.wall at 30 s): max ${r2a.after1s.max.toFixed(3)} ms, p95 ${r2a.after1s.p95.toFixed(3)} ms (<= 1.000 ms)`,
);

// 2b. Step in context-clock skew rate (+50 ppm -> -250 ppm at 30 s), recovers within 2 s.
const r2b = simulate({ seed: 404, skewPpm: 50, stepAtS: 30, stepSkewPpm: -250 });
line(
  r2b.afterStep.max <= 1.0,
  `skew rate step (+50 -> -250 ppm at 30 s): post-recovery max ${r2b.afterStep.max.toFixed(3)} ms, p95 ${r2b.afterStep.p95.toFixed(3)} ms (<= 1.000 ms; 30-32 s max ${r2b.duringStep.max.toFixed(3)} ms)`,
);

// 2c. Step in AudioContext offset (+5 ms at 30 s), recovers within 2 s.
const r2c = simulate({ seed: 505, skewPpm: 50, stepAtS: 30, stepCtxOffsetMs: 5.0 });
line(
  r2c.afterStep.max <= 1.0,
  `context offset step (+5 ms at 30 s): post-recovery max ${r2c.afterStep.max.toFixed(3)} ms, p95 ${r2c.afterStep.p95.toFixed(3)} ms (<= 1.000 ms; 30-32 s max ${r2c.duringStep.max.toFixed(3)} ms)`,
);

// 3. Fallback when stamp.wall is null (strips arrival jitter via lower envelope).
const r3 = simulate({ seed: 606, skewPpm: 50, nullWall: true, durationS: 60 });
line(
  r3.after1s.p95 <= 1.0 && r3.after1s.max <= 3.0,
  `null stamp.wall fallback: p95 ${r3.after1s.p95.toFixed(3)} ms (<= 1.000 ms), max ${r3.after1s.max.toFixed(3)} ms (<= 3.000 ms)`,
);

// 4. Binding, null-before-fit, invalid input, and backward host-clock reset.
{
  const origin = 1_766_522_000_000;
  const m = makeTapTime({ timeOrigin: origin });
  const fakeCtx = {};
  const otherCtx = {};
  bindTapTime(fakeCtx, m);
  const boundOk = tapTimeOf(fakeCtx) === m && tapTimeOf(otherCtx) === undefined && tapTimeOf(null) === undefined;
  m.feed({ host: 1e12, wall: origin + 1000 }, origin + 1005, { contextTime: 0, performanceTime: 0 });
  const beforeOk = m.contextTimeOf(1e12) === null && m.fit() === null;
  m.feed({ host: 1e12, wall: origin + 1000 }, origin + 1005, { contextTime: 1.0, performanceTime: 1000 });
  m.feed({ host: 1.0001e12, wall: origin + 1100 }, origin + 1105, { contextTime: 1.1, performanceTime: 1100 });
  const nanOk = m.contextTimeOf(NaN) === null && m.contextTimeOf(Infinity) === null;
  const validT = m.contextTimeOf(1.0001e12);
  // Large backward jump triggers reset and drops the stale fit.
  m.feed({ host: 1e9, wall: origin + 2000 }, origin + 2005, { contextTime: 2.0, performanceTime: 2000 });
  const resetOk = m.contextTimeOf(1e9) === null;
  line(
    boundOk && beforeOk && nanOk && validT !== null && Math.abs(validT - 1.1) < 1e-3 && resetOk,
    `WeakMap bind, null before fit, invalid guards, backward reset (validT=${validT?.toFixed(4)} s)`,
  );
}

if (failed > 0) {
  console.error(`\nFAIL ${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall ok');
