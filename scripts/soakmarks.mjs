/**
 * The soak's pass marks (PLAN.md 54r-1, 54r-1a), as sums the three-hour run
 * (`npm run soak`, scripts/soak.mjs) hands its minutes to, and which
 * `npm run soakmarks` checks against series made by hand with known answers.
 *
 * They are apart from the run for one reason: the run takes three hours on
 * the Air, and a mark that is wrong (a slope in the wrong units, a warm-up
 * counted as a leak, a deaf second missed) would only show three hours
 * later, or never, as a green line over a show that was going wrong. So
 * every sum here is a plain function of plain numbers.
 *
 * The plan's marks, in its words: "99th-percentile frame time flat (under 1%
 * slope an hour), memory under 50 MB an hour, no reloads, no deaf seconds,
 * temperature logged". What each means here, and why:
 *
 * - Frame time. Each minute's frames give one 99th percentile (at 60 Hz that
 *   is the 36th-worst frame of 3,600, so one look change's compile stall
 *   does not move it, and a plate that slowly gets heavier does). The slope
 *   is fitted to those minutes **within each look and grid**: a show changes
 *   look every few minutes, and a ferrofluid's minute costs more than a
 *   classic one's, so a slope fitted straight through would measure the
 *   order of the set, not drift. Taking each look-and-grid's own mean out of
 *   both its times and its values first (the fixed-effects slope) leaves only
 *   what changed within one look across the hours. It is said as a share of
 *   the mean 99th percentile an hour, so "1%" reads as the plan wrote it.
 *
 * - Memory. The app's whole working set (every Electron process: main,
 *   renderer, GPU, utility) a minute, fitted straight, in MB an hour. The
 *   first minutes are not fitted: the pipelines, the song decode and the
 *   governor's own settling (it steps the grid in its first minutes) grow
 *   the set once, and a leak is what keeps growing after.
 *
 * - Reloads. Any load of the show window after the first, any renderer or
 *   GPU process gone, and any time the page or the app did not answer the
 *   run for twenty seconds (a frozen show): each is seconds of dark, or of
 *   a stopped plate, that the audience sees.
 *
 * - Deaf seconds. Two kinds, both counted: a second in which the app's own
 *   ear said it was not hearing (useAudioAnalyzer's `deaf`: the context not
 *   running, or the ear stale twice running) while a song played; and a
 *   second of a playing song, away from its first and last two seconds, in
 *   which the ear's spectrum read nothing but zeros. The second is 14s's way
 *   of going deaf (the second song in WebKit plays to an ear that hears
 *   nothing), which the app's own flag does not see, since that ear is fresh,
 *   just empty.
 *
 * - Temperature. macOS gives no degrees without root; what it gives is the
 *   thermal state (Electron's powerMonitor: nominal, fair, serious,
 *   critical) and `pmset -g therm`'s speed limit. "Logged" is a reading in
 *   nineteen of every twenty minutes; the worst state is printed beside it.
 *   The plan asks only for the log, so a hot Mac is said, not failed.
 *
 * And one the plan's soak implies, "with the stream on": the stream held. The
 * listener got frames for the whole run, with no gap over two seconds, at
 * least 95% of the frames the rate promises, the client never reconnected,
 * and the sound never drifted half a second off its picture (the Live Show
 * panel's own warning, LiveShowPanel.tsx). The audio encoder's queue is
 * printed, since 37x-4g says a queue that climbs is sound falling behind.
 *
 * A run shorter than half an hour past its warm-up cannot say anything about
 * an hour's slope, so the two slope marks are skipped there, said so, never
 * passed.
 */

/** The plan's bars (54r-1). */
export const P99_SLOPE_PER_HOUR = 0.01;
export const MEMORY_MB_PER_HOUR = 50;
/** Minutes at the start that no slope is fitted to: the set's one-time growth and the governor's settling. */
export const WARMUP_MINUTES = 10;
/** Below this many minutes past the warm-up, an hour's slope is not judged. */
export const SHORTEST_JUDGED_MINUTES = 30;
/** Seconds at each end of a song where a silent spectrum is the song's own silence. */
export const SONG_EDGE_SECONDS = 2;
/** Share of minutes that must carry a thermal reading. */
export const TEMPERATURE_SHARE = 0.95;
/** The stream: the longest gap between two frames at the listener, the share of frames promised, the skew the panel warns at. */
export const STREAM_GAP_SECONDS = 2;
export const STREAM_FRAME_SHARE = 0.95;
export const STREAM_SKEW_SECONDS = 0.5;
/** The first frame at the listener after Go live: the encoder's start and a keyframe, never seconds of dark. */
export const STREAM_FIRST_FRAME_SECONDS = 10;
/**
 * How much of a run each mark must have read before its answer counts: a
 * sampler that died, an ear never asked, memory read as nothing, are runs
 * that measured nothing, and a mark over them is failed, not passed
 * (check-skeptic, 2026-11-29: each of these passed before this bar).
 */
export const MEASURED_SHARE = 0.9;
/** Fewer frames than this in a minute (10 a second) is a sampler that stopped or a page frozen, not a minute measured. */
export const FEWEST_FRAMES_A_MINUTE = 600;

/** Nearest-rank percentile, q in 0..1. Null for no values. */
export function percentile(values, q) {
  if (!values.length) return null;
  const s = Float64Array.from(values).sort();
  const rank = Math.min(s.length, Math.max(1, Math.ceil(q * s.length)));
  return s[rank - 1];
}

/** Least-squares slope of v against t (t in seconds), per hour. Null for under two distinct times. */
export function slopePerHour(points) {
  const n = points.length;
  if (n < 2) return null;
  let mt = 0, mv = 0;
  for (const p of points) { mt += p.t; mv += p.v; }
  mt /= n; mv /= n;
  let sxy = 0, sxx = 0;
  for (const p of points) { sxy += (p.t - mt) * (p.v - mv); sxx += (p.t - mt) ** 2; }
  return sxx > 0 ? (sxy / sxx) * 3600 : null;
}

/**
 * The slope within groups (the fixed-effects slope), per hour: each group's
 * own mean taken out of its times and values, then one slope through what is
 * left. Groups of one point carry nothing and are dropped. Null when nothing
 * is left to fit.
 */
export function slopeWithinPerHour(points, keyOf) {
  const groups = new Map();
  for (const p of points) {
    const k = keyOf(p);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  let sxy = 0, sxx = 0;
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    let mt = 0, mv = 0;
    for (const p of g) { mt += p.t; mv += p.v; }
    mt /= g.length; mv /= g.length;
    for (const p of g) { sxy += (p.t - mt) * (p.v - mv); sxx += (p.t - mt) ** 2; }
  }
  return sxx > 0 ? (sxy / sxx) * 3600 : null;
}

/** One minute's frames (ms between frames) to what the marks read: count, median, 99th percentile, worst. */
export function minuteOfFrames(deltas) {
  return { frames: deltas.length, p50: percentile(deltas, 0.5), p99: percentile(deltas, 0.99), worst: deltas.length ? Math.max(...deltas) : null };
}

/**
 * Seconds of the ear, one record a second: `playing` (a song's sound was
 * advancing), `deaf` (the app's own flag said so at any read that second),
 * `silent` (every read that second was a spectrum of zeros), `pos` and
 * `dur` (the song's place and length, seconds), and `heard` (false when the
 * ear could not be read at all that second: no hook, no reading, no spectrum,
 * which is a second unmeasured, never a second heard). Returns the deaf
 * seconds of both kinds, the playing seconds that were heard and those that
 * were not, and where the first few deaf ones fell.
 */
export function deafSeconds(seconds) {
  let flagged = 0, silent = 0, playing = 0, unheard = 0;
  const at = [];
  for (const s of seconds) {
    if (!s.playing) continue;
    playing++;
    const edge = !(Number.isFinite(s.pos) && Number.isFinite(s.dur)) || s.pos < SONG_EDGE_SECONDS || s.dur - s.pos < SONG_EDGE_SECONDS;
    if (s.heard === false) { unheard++; continue; }
    const isFlagged = !!s.deaf;
    const isSilent = !!s.silent && !edge;
    if (isFlagged) flagged++;
    if (isSilent) silent++;
    if ((isFlagged || isSilent) && at.length < 8) at.push({ t: s.t, why: isFlagged ? 'not hearing' : 'hearing zeros', song: s.song ?? null });
  }
  return { flagged, silent, playing: playing - unheard, unheard, at };
}

/** The longest gap between successive times (ms), and how many gaps passed `overMs`. */
export function gaps(times, overMs) {
  let longest = 0, over = 0;
  for (let i = 1; i < times.length; i++) {
    const g = times[i] - times[i - 1];
    if (g > longest) longest = g;
    if (g > overMs) over++;
  }
  return { longest, over };
}

const fmt = (n, d = 1) => (n === null || n === undefined || !Number.isFinite(n) ? '?' : Number(n).toFixed(d));

/**
 * Every mark, from the run's minutes and its counts. Each is
 * `{ name, ok, skipped, detail }`; `ok` is false on a skipped mark, so a
 * caller that only counts `ok` never passes what was not judged.
 *
 *   minutes   [{ t (s from start), p99, p50, frames, worst, look, grid, memoryMB, thermal, video, audio, skew, audioQueue }]
 *   seconds   the ear's seconds (deafSeconds)
 *   runSeconds how long the run played (the ear must have heard nine in ten of them)
 *   reloads   [{ t, what }]
 *   stream    { fps, seconds, frames, firstFrameMs, longestGapMs, gapsOver, tailMs, reconnects, phase, error }
 */
export function judge({ minutes, seconds, reloads, stream, runSeconds = null, warmupMinutes = WARMUP_MINUTES }) {
  const out = [];
  const fitted = minutes.filter((m) => m.t >= warmupMinutes * 60);
  const span = (ms) => (ms.length ? (ms[ms.length - 1].t - ms[0].t) / 60 + 1 : 0);
  const shortWhy = (n) => `${fmt(n, 0)} minutes measured past a ${warmupMinutes}-minute warm-up; an hour's slope needs ${SHORTEST_JUDGED_MINUTES}`;
  const ran = runSeconds ?? (minutes.length ? minutes[minutes.length - 1].t : 0);

  // Frame time: only minutes with a 99th percentile of a real minute's frames count, and nine in ten of them must.
  const withP99 = fitted.filter((m) => Number.isFinite(m.p99) && (m.frames ?? 0) >= FEWEST_FRAMES_A_MINUTE);
  const unmeasured = fitted.length - withP99.length;
  const meanP99 = withP99.length ? withP99.reduce((a, m) => a + m.p99, 0) / withP99.length : null;
  const slope = slopeWithinPerHour(withP99.map((m) => ({ t: m.t, v: m.p99, key: `${m.look ?? '?'}@${m.grid ?? '?'}` })), (p) => p.key);
  const rel = slope !== null && meanP99 ? slope / meanP99 : null;
  const groups = new Set(withP99.map((m) => `${m.look ?? '?'}@${m.grid ?? '?'}`)).size;
  const fewFrames = withP99.length < MEASURED_SHARE * fitted.length;
  out.push(span(fitted) < SHORTEST_JUDGED_MINUTES
    ? { name: 'frame time: the 99th percentile flat', ok: false, skipped: true, detail: shortWhy(span(withP99)) }
    : {
      name: `frame time: the 99th percentile flat (under ${P99_SLOPE_PER_HOUR * 100}% an hour)`,
      ok: !fewFrames && span(withP99) >= SHORTEST_JUDGED_MINUTES && rel !== null && Math.abs(rel) < P99_SLOPE_PER_HOUR,
      detail: `${rel === null ? 'no slope' : `${rel >= 0 ? '+' : ''}${fmt(rel * 100, 2)}% an hour (${slope >= 0 ? '+' : ''}${fmt(slope, 3)} ms an hour on a mean of ${fmt(meanP99, 2)} ms)`}, fitted within ${groups} look-and-grid groups over ${withP99.length} minutes${unmeasured ? `; ${unmeasured} of ${fitted.length} minutes with no 99th percentile or under ${FEWEST_FRAMES_A_MINUTE} frames${fewFrames ? ', too many to judge' : ''}` : ''}`,
    });

  // Memory: a reading of nothing (0 MB) is no reading.
  const memOf = (m) => (Number.isFinite(m.memoryMB) && m.memoryMB > 0 ? m.memoryMB : null);
  const mem = fitted.filter((m) => memOf(m) !== null).map((m) => ({ t: m.t, v: m.memoryMB }));
  const mSlope = slopePerHour(mem);
  const first = minutes.map(memOf).find((v) => v !== null);
  const last = minutes.map(memOf).reverse().find((v) => v !== null);
  const fewMem = mem.length < MEASURED_SHARE * fitted.length;
  out.push(span(fitted) < SHORTEST_JUDGED_MINUTES
    ? { name: 'memory: under 50 MB an hour', ok: false, skipped: true, detail: `${shortWhy(span(mem))} (${fmt(first, 0)} MB at the start, ${fmt(last, 0)} MB at the end)` }
    : {
      name: `memory: under ${MEMORY_MB_PER_HOUR} MB an hour`,
      ok: !fewMem && mSlope !== null && mSlope < MEMORY_MB_PER_HOUR,
      detail: `${mSlope === null ? 'no slope' : `${mSlope >= 0 ? '+' : ''}${fmt(mSlope, 1)} MB an hour`} over ${mem.length} of ${fitted.length} minutes${fewMem ? ' (too few read to judge)' : ''}; ${fmt(first, 0)} MB at the start, ${fmt(last, 0)} MB at the end`,
    });

  // Reloads.
  // Only over a run that was watched: a minute read for nine in ten of its minutes.
  const watched = ran > 0 && minutes.length * 60 >= MEASURED_SHARE * ran;
  out.push({ name: 'no reloads', ok: watched && reloads.length === 0, detail: `${reloads.length ? `${reloads.length}: ${reloads.slice(0, 6).map((r) => `${r.what} at ${fmt(r.t / 60, 1)} min`).join('; ')}` : 'the show window loaded once, no renderer or GPU process lost, every question answered'}${watched ? '' : `; but only ${minutes.length} minutes read of ${fmt(ran / 60, 0)}, too few to say`}` });

  // Deaf seconds: and the ear heard for nine in ten of the run's seconds, or it measured too little to say.
  const d = deafSeconds(seconds);
  const heardEnough = d.playing >= MEASURED_SHARE * ran;
  out.push({
    name: 'no deaf seconds',
    ok: heardEnough && d.flagged === 0 && d.silent === 0,
    detail: `${d.flagged} not hearing, ${d.silent} hearing zeros, in ${d.playing} seconds of songs heard of ${Math.round(ran)} run${d.unheard ? `, ${d.unheard} playing with no ear to read` : ''}${heardEnough ? '' : ' (under nine in ten: too little heard to say)'}${d.at.length ? `; first at ${d.at.map((a) => `${fmt(a.t / 60, 1)} min (${a.why}${a.song ? `, ${a.song}` : ''})`).join(', ')}` : ''}`,
  });

  // Temperature.
  const read = minutes.filter((m) => m.thermal && m.thermal !== 'unknown');
  const order = ['nominal', 'fair', 'serious', 'critical'];
  const worst = read.reduce((w, m) => (order.indexOf(m.thermal) > order.indexOf(w) ? m.thermal : w), read[0]?.thermal ?? null);
  out.push({
    name: 'temperature logged',
    ok: minutes.length > 0 && read.length >= TEMPERATURE_SHARE * minutes.length,
    detail: `${read.length} of ${minutes.length} minutes carry a reading${worst ? `; the worst ${worst}` : ''}`,
  });

  // The stream: the dark before the first frame and after the last count, and every count must have been read.
  if (stream) {
    const promised = stream.fps * stream.seconds;
    const share = promised > 0 ? stream.frames / promised : 0;
    const withSkew = minutes.filter((m) => Number.isFinite(m.skew));
    const worstSkew = withSkew.length ? withSkew.reduce((w, m) => (Math.abs(m.skew) > Math.abs(w) ? m.skew : w), 0) : null;
    const fewSkew = withSkew.length < MEASURED_SHARE * minutes.length;
    const queues = minutes.map((m) => m.audioQueue).filter(Number.isFinite);
    const firstOk = Number.isFinite(stream.firstFrameMs) && stream.firstFrameMs <= STREAM_FIRST_FRAME_SECONDS * 1000;
    const tailOk = Number.isFinite(stream.tailMs) && stream.tailMs <= STREAM_GAP_SECONDS * 1000;
    out.push({
      name: 'the stream held',
      ok: stream.frames > 0 && share >= STREAM_FRAME_SHARE && stream.longestGapMs <= STREAM_GAP_SECONDS * 1000 && firstOk && tailOk
        && stream.reconnects === 0 && !fewSkew && Math.abs(worstSkew) < STREAM_SKEW_SECONDS && !stream.error,
      detail: `${stream.frames} frames at the listener of ${Math.round(promised)} promised (${fmt(share * 100, 1)}%), the first ${fmt(stream.firstFrameMs / 1000, 1)} s after Go live, the longest gap ${fmt(stream.longestGapMs / 1000, 2)} s (${stream.gapsOver} over ${STREAM_GAP_SECONDS} s), ${fmt(stream.tailMs / 1000, 1)} s from the last frame to the end, ${stream.reconnects ?? 'unread'} reconnects, sound ${worstSkew === null ? 'never measured against the picture' : `at worst ${fmt(Math.abs(worstSkew), 2)} s ${worstSkew < 0 ? 'late' : 'early'}`} (read in ${withSkew.length} of ${minutes.length} minutes), the audio queue at most ${queues.length ? Math.max(...queues) : '?'}${stream.error ? `; ${stream.error}` : ''}${stream.phase && stream.phase !== 'live' ? `; the stream ended ${stream.phase}` : ''}`,
    });
  }
  return out;
}
