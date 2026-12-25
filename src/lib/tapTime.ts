import type { PcmStamp } from './systemTap';

/*
  Map the Mac tap's host clock to the page's AudioContext clock (PLAN 54i-16b).

  The native app's Core Audio tap stamps each 1024-frame packet with the host
  time of its first frame (`PcmStamp.host`, nanoseconds on the mach clock) and
  that instant on the wall clock (`PcmStamp.wall`, epoch milliseconds, refit
  against `Date()` once a minute in `SystemSound.swift`). The packet itself
  arrives in the page later, delayed by the 21.33 ms packet gather, the main
  thread hop, and variable IPC jitter.

  `tapClock.ts` answers the reverse question for the ear's lines: given a
  context time the worklet already played, what wall time was it heard at?
  That works because the ear only reads buffers `systemTap` already scheduled.
  Song following and cue triggers need the forward mapping from a packet's
  host stamp to the AudioContext clock without arrival jitter.

  How the fit works:
  1. Host ns -> page wall ms:
     When `stamp.wall` is finite, anchor `hostToWallMs = stamp.wall - stamp.host / 1e6`
     once and hold it steady. Between minute refits the Mac's offset is exact,
     and holding the anchor prevents a `Date()` NTP jump during `SystemSound.swift`'s
     minute refit from stepping derived context times, since `performance.now()`
     and `mach_absolute_time()` share the monotonic host rate.
     If `stamp.wall` is null (before the Mac has paired host and wall clocks),
     fall back to the lower envelope of `arrivalMs - host / 1e6` so arrival
     jitter (non-negative delay) is stripped out.
  2. Page wall ms -> AudioContext s:
     Deduplicate valid `ctx.getOutputTimestamp()` pairs `(performanceTime + timeOrigin, contextTime)`.
     Read delay makes `performanceTime` jitter non-negatively above the true line
     (typically 0 to 2 ms), while crystal skew separates the host clock and the
     audio device clock (for example 50 ppm). Refit every second on a sliding
     window: ordinary least squares gives the unbiased slope (clamped to ±1% and
     held at 1:1 while the span is under 2 s so early noise cannot tilt it), and
     the lower envelope `min(wall - slope * ctx)` anchors the offset at the true
     edge without the positive mean bias OLS would have.
  3. Step recovery:
     If a sudden jump in offset or a large step in skew pushes the last second
     of output timestamps consistently off the fitted line (both the median and
     the extreme move together past the noise band), drop the pre-step history
     and refit immediately from the recent samples so derived times recover
     within 2 seconds.

  All regressions subtract local origins (`cRef`, `wRef`, `hostOriginNs`) before
  summing so IEEE 754 float64 keeps sub-microsecond precision even with epoch
  milliseconds (~1.77e12) and multi-day mach uptimes.
*/

export const TAP_TIME_REFIT_MS = 1000;
export const TAP_TIME_WINDOW_MS = 10_000;
const DEFAULT_MIN_OUTPUT_SAMPLES = 2;
const MAX_OUTPUT_SAMPLES = 256;
const MAX_FALLBACK_SAMPLES = 512;
const FALLBACK_WINDOW_MS = 15_000;
const NOMINAL_MS_PER_S = 1000;
const MIN_SLOPE_SPAN_S = 4.0;
const MAX_SKEW_FRACTION = 0.01;
const CLOCK_RESET_BACK_NS = 1e9;
const STEP_RECENT_COUNT = 8;
const WARMUP_OUTPUT_SAMPLES = 10;
const STEP_JUMP_MS = 2.5;

interface OutputSample {
  /** Context clock time in seconds. */
  c: number;
  /** Wall clock time in epoch ms (`timeOrigin + performanceTime`). */
  w: number;
}

interface FallbackSample {
  /** Host clock time in ns. */
  h: number;
  /** Packet arrival time in epoch ms. */
  a: number;
}

export interface TapTimeFit {
  /** Anchor host time (ns) the linear mapping was fitted around. */
  hostOriginNs: number;
  /** Anchor AudioContext time (s). */
  ctxOriginS: number;
  /** Fitted context-seconds per host-second (around 1 ± skew). */
  slopeSPerS: number;
  /** Host-to-wall offset (ms) currently used (`stamp.wall - host / 1e6` or min-filter fallback). */
  hostToWallMs: number;
  /** Wall-clock ms (epoch) of the last refit. */
  fittedAtMs: number;
  /** Number of output-timestamp samples in the active fit. */
  samples: number;
}

export interface TapTimeOptions {
  /** How often the mapper refits in steady state (ms). Default 1000. */
  refitMs?: number;
  /** Sliding window length for output-timestamp samples (ms). Default 10000. */
  windowMs?: number;
  /** Minimum unique output-timestamp samples before producing a fit. Default 2. */
  minOutputSamples?: number;
  /** Offset added to `outputTs.performanceTime` to reach epoch ms (default `performance.timeOrigin`). */
  timeOrigin?: number;
}

export interface TapTime {
  /** Feed one packet's stamp, its arrival time (epoch ms), and `ctx.getOutputTimestamp()`. */
  feed(stamp: PcmStamp | null | undefined, arrivalMs: number, outputTs?: AudioTimestamp | null): void;
  /** Derived AudioContext time (s) for `hostNs`, or null before a fit is ready. */
  contextTimeOf(hostNs: number): number | null;
  /** Current fit parameters, or null before the first fit. */
  fit(): TapTimeFit | null;
  /** Clear all buffered samples and the current fit. */
  reset(): void;
}

function defaultTimeOrigin(): number {
  return typeof performance === 'object' && Number.isFinite(performance.timeOrigin) ? performance.timeOrigin : 0;
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return (sorted.length & 1) === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function makeTapTime(options: TapTimeOptions = {}): TapTime {
  const refitMs = options.refitMs ?? TAP_TIME_REFIT_MS;
  const windowMs = options.windowMs ?? TAP_TIME_WINDOW_MS;
  const minOutputSamples = Math.max(2, options.minOutputSamples ?? DEFAULT_MIN_OUTPUT_SAMPLES);
  const timeOrigin = options.timeOrigin ?? defaultTimeOrigin();

  let outputSamples: OutputSample[] = [];
  let fallbackSamples: FallbackSample[] = [];
  let lastOutputC = NaN;
  let lastOutputW = NaN;
  let lastHostNs = NaN;
  let hostOriginNs: number | null = null;
  let anchoredHostToWallMs: number | null = null;
  let fallbackHostToWallMs: number | null = null;
  let lastRefitMs = -Infinity;

  // Fitted wall = wRef + msPerS * (ctx - cRef), inverted as ctx = cRef + (wall - wRef) / msPerS.
  let cRef = 0;
  let wRef = 0;
  let msPerS = NOMINAL_MS_PER_S;
  let currentFit: TapTimeFit | null = null;

  function reset(): void {
    outputSamples = [];
    fallbackSamples = [];
    lastOutputC = NaN;
    lastOutputW = NaN;
    lastHostNs = NaN;
    hostOriginNs = null;
    anchoredHostToWallMs = null;
    fallbackHostToWallMs = null;
    lastRefitMs = -Infinity;
    cRef = 0;
    wRef = 0;
    msPerS = NOMINAL_MS_PER_S;
    currentFit = null;
  }

  function activeHostToWallMs(): number | null {
    return anchoredHostToWallMs !== null ? anchoredHostToWallMs : fallbackHostToWallMs;
  }

  function pruneOutput(nowWallMs: number): void {
    const cutoff = nowWallMs - windowMs;
    let drop = 0;
    while (drop < outputSamples.length && outputSamples[drop].w < cutoff) drop++;
    if (drop > 0) outputSamples = outputSamples.slice(drop);
    if (outputSamples.length > MAX_OUTPUT_SAMPLES) {
      outputSamples = outputSamples.slice(outputSamples.length - MAX_OUTPUT_SAMPLES);
    }
  }

  function pruneFallback(nowArrivalMs: number): void {
    const cutoff = nowArrivalMs - FALLBACK_WINDOW_MS;
    let drop = 0;
    while (drop < fallbackSamples.length && fallbackSamples[drop].a < cutoff) drop++;
    if (drop > 0) fallbackSamples = fallbackSamples.slice(drop);
    if (fallbackSamples.length > MAX_FALLBACK_SAMPLES) {
      fallbackSamples = fallbackSamples.slice(fallbackSamples.length - MAX_FALLBACK_SAMPLES);
    }
  }

  function fitFallback(): void {
    if (fallbackSamples.length === 0) return;
    // Strip non-negative arrival jitter by taking the lower edge of arrival - host/1e6.
    let best = Infinity;
    for (const s of fallbackSamples) {
      const d = s.a - s.h * 1e-6;
      if (d < best) best = d;
    }
    if (Number.isFinite(best)) fallbackHostToWallMs = best;
  }

  /**
   * Detect a step in offset (adjacent residual jump past the 0..2 ms noise band)
   * or a sharp skew change in the latest output timestamps against the earlier
   * window. Returns the index where the post-step suffix starts, or -1 if steady.
   */
  function findStepIndex(): number {
    const n = outputSamples.length;
    if (n < 2) return -1;

    // 1. Scan backwards for a sharp step between consecutive output timestamps.
    //    With 0..2 ms uniform read noise, adjacent residuals cannot exceed ~2.0 ms
    //    in steady state, so a jump past STEP_JUMP_MS cleanly marks the step edge
    //    before the mixed window can pull the lower-envelope anchor.
    for (let i = n - 1; i >= 1; i--) {
      const curr = outputSamples[i];
      const prev = outputSamples[i - 1];
      const dc = curr.c - prev.c;
      if (dc > 0 && dc < 1.0) {
        const jump = Math.abs((curr.w - prev.w) - msPerS * dc);
        if (jump > STEP_JUMP_MS) return i;
      }
    }

    // 2. Smooth skew step: compare the newest STEP_RECENT_COUNT samples against
    //    the earlier samples in the window. Wait until the slope itself is free
    //    to fit (span >= MIN_SLOPE_SPAN_S), otherwise a real steady skew trips
    //    against the temporary nominal 1:1 slope before it can adapt.
    if (!currentFit || n < STEP_RECENT_COUNT + 4) return -1;
    const spanS = outputSamples[n - 1].c - outputSamples[0].c;
    if (spanS < MIN_SLOPE_SPAN_S) return -1;
    const recentStart = n - STEP_RECENT_COUNT;
    let prevMin = Infinity;
    for (let i = 0; i < recentStart; i++) {
      const s = outputSamples[i];
      const r = s.w - (wRef + msPerS * (s.c - cRef));
      if (r < prevMin) prevMin = r;
    }
    const residuals: number[] = [];
    let minRes = Infinity;
    let maxRes = -Infinity;
    for (let i = recentStart; i < n; i++) {
      const s = outputSamples[i];
      const r = s.w - (wRef + msPerS * (s.c - cRef)) - prevMin;
      residuals.push(r);
      if (r < minRes) minRes = r;
      if (r > maxRes) maxRes = r;
    }
    const med = medianOf(residuals);
    const stepped = (med > 1.85 && minRes > 0.75) || (med < 0.15 && maxRes < 1.25);
    return stepped ? recentStart : -1;
  }

  function refit(nowMs: number): void {
    if (anchoredHostToWallMs === null) fitFallback();
    if (outputSamples.length < minOutputSamples) return;

    const stepIdx = findStepIndex();
    if (stepIdx > 0) {
      outputSamples = outputSamples.slice(stepIdx);
    }

    const n = outputSamples.length;
    if (n < 2) return;

    const anchor = outputSamples[n - 1];
    let sumDc = 0;
    let sumDw = 0;
    let cMin = Infinity;
    let cMax = -Infinity;
    for (const s of outputSamples) {
      const dc = s.c - anchor.c;
      const dw = s.w - anchor.w;
      sumDc += dc;
      sumDw += dw;
      if (s.c < cMin) cMin = s.c;
      if (s.c > cMax) cMax = s.c;
    }
    const meanDc = sumDc / n;
    const meanDw = sumDw / n;
    const spanS = cMax - cMin;

    let fittedMsPerS = NOMINAL_MS_PER_S;
    if (spanS >= MIN_SLOPE_SPAN_S) {
      let sxx = 0;
      let sxy = 0;
      for (const s of outputSamples) {
        const dc = s.c - anchor.c - meanDc;
        const dw = s.w - anchor.w - meanDw;
        sxx += dc * dc;
        sxy += dc * dw;
      }
      if (sxx > 1e-9) {
        const minSlope = NOMINAL_MS_PER_S * (1 - MAX_SKEW_FRACTION);
        const maxSlope = NOMINAL_MS_PER_S * (1 + MAX_SKEW_FRACTION);
        fittedMsPerS = clamp(sxy / sxx, minSlope, maxSlope);
      }
    }

    // Anchor the intercept on the lower edge of the residuals so positive output
    // timestamp noise (0 to 2 ms) does not bias derived context times late.
    let minRes = Infinity;
    for (const s of outputSamples) {
      const r = s.w - (anchor.w + fittedMsPerS * (s.c - anchor.c));
      if (r < minRes) minRes = r;
    }

    cRef = anchor.c;
    wRef = anchor.w + minRes;
    msPerS = fittedMsPerS;
    lastRefitMs = nowMs;

    const htw = activeHostToWallMs();
    if (htw !== null && hostOriginNs !== null) {
      const wallAtOrigin = hostOriginNs * 1e-6 + htw;
      currentFit = {
        hostOriginNs,
        ctxOriginS: cRef + (wallAtOrigin - wRef) / msPerS,
        slopeSPerS: 1000 / msPerS,
        hostToWallMs: htw,
        fittedAtMs: nowMs,
        samples: n,
      };
    }
  }

  return {
    feed(stamp, arrivalMs, outputTs) {
      if (stamp && Number.isFinite(stamp.host)) {
        // A large backward step in the host clock means a new clock epoch (restart/reset).
        if (Number.isFinite(lastHostNs) && stamp.host < lastHostNs - CLOCK_RESET_BACK_NS) {
          reset();
        }
        lastHostNs = stamp.host;
        if (hostOriginNs === null) hostOriginNs = stamp.host;

        if (typeof stamp.wall === 'number' && Number.isFinite(stamp.wall)) {
          // Hold the initial host-to-wall anchor so minute Date() refits on the Mac
          // do not step derived context times against the monotonic host clock.
          if (anchoredHostToWallMs === null) {
            anchoredHostToWallMs = stamp.wall - stamp.host * 1e-6;
          }
        } else if (Number.isFinite(arrivalMs)) {
          fallbackSamples.push({ h: stamp.host, a: arrivalMs });
          pruneFallback(arrivalMs);
        }
      }

      let nowMs = Number.isFinite(arrivalMs) ? arrivalMs : -Infinity;
      if (
        outputTs &&
        typeof outputTs.contextTime === 'number' &&
        typeof outputTs.performanceTime === 'number' &&
        Number.isFinite(outputTs.contextTime) &&
        Number.isFinite(outputTs.performanceTime) &&
        outputTs.contextTime >= 0 &&
        outputTs.performanceTime > 0
      ) {
        const w = timeOrigin + outputTs.performanceTime;
        const c = outputTs.contextTime;
        nowMs = Math.max(nowMs, w);
        if (c !== lastOutputC || w !== lastOutputW) {
          lastOutputC = c;
          lastOutputW = w;
          outputSamples.push({ c, w });
          pruneOutput(w);
        }
      }

      if (!Number.isFinite(nowMs)) return;

      const needsFirstFit = currentFit === null && outputSamples.length >= minOutputSamples && activeHostToWallMs() !== null;
      const warmingUp = outputSamples.length < WARMUP_OUTPUT_SAMPLES && activeHostToWallMs() !== null && (currentFit === null || outputSamples.length > currentFit.samples);
      const dueForRefit = nowMs - lastRefitMs >= refitMs;
      if (needsFirstFit || warmingUp || dueForRefit) {
        refit(nowMs);
      }
    },

    contextTimeOf(hostNs) {
      if (!currentFit || !Number.isFinite(hostNs)) return null;
      const wallMs = hostNs * 1e-6 + currentFit.hostToWallMs;
      return cRef + (wallMs - wRef) / msPerS;
    },

    fit() {
      return currentFit ? { ...currentFit } : null;
    },

    reset,
  };
}

const mappers = new WeakMap<BaseAudioContext, TapTime>();

/** Bind `mapper` as the host-to-context time mapper for the tap playing into `ctx`. */
export function bindTapTime(ctx: BaseAudioContext, mapper: TapTime): void {
  mappers.set(ctx, mapper);
}

/** The host-to-context time mapper of the System audio tap playing into `ctx`, if one is. */
export function tapTimeOf(ctx: BaseAudioContext | null | undefined): TapTime | undefined {
  return ctx ? mappers.get(ctx) : undefined;
}
