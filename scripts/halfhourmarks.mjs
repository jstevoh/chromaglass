/**
 * The half-hour picture read (PLAN 12-tv-loops-5e, 5f): what a long film of
 * one look does to its picture minute by minute, and the marks that hold every
 * minute to the look's own first minute after its warm-up.
 *
 * Why it exists (2026-12-14). The TV's six calm loops were made again at 768²
 * on the MacBook Pro, and four of six went wrong only after minutes 2 to 10 of
 * the half hour: Chemical Clock faded to a dim blue haze, Clock Glass turned
 * dark brown and broke into small holes, Jellyfish Bloom went flat, Lava Lamp
 * nearly froze into one bright patch. Every look check we had reads seconds to
 * a few minutes, and a show is an hour, so nothing caught them; and the loop
 * judge passed Chemical Clock because each of its bars was a share of the
 * film's own median minute, so a film dim for most of its length is dim at its
 * median too and holds itself to that. What the eye did instead was hold the
 * half hour to how the look began, and to the November film. So do the marks.
 *
 * What is read. A sample every two seconds (the loops' keyframes, which a
 * 2-second GOP puts exactly there, so a 30-minute film reads in a quarter of a
 * minute even over HTTP; a render read with ffmpeg's fps filter), shrunk to
 * 128x72 by area, and each sample read by reelreader's own design read
 * (`designFrame`, the same numbers `npm run watch` prints for any footage):
 *
 *   light   the mean luminance (0-1). What 5a lost: 31-55 grey against ~75.
 *   colour  Hasler and Süsstrunk's colourfulness. A dye that greys or browns
 *           toward one muddy colour loses it while its light can hold.
 *   pattern the spread of luminance across the picture (its rms). What 5c and
 *           5d lost: a picture gone to one flat patch has light and no spread.
 *   scale   the form scale, the lag at which the picture's autocorrelation
 *           falls to a half, as a share of the width, across and down. What
 *           5b lost: large oil cells broken into many small holes are the
 *           same light and colour at a fifth of the scale.
 *   motion  how much the picture changed between two samples, as a share of
 *           its own spread so a dimmer minute is not read as a slower one,
 *           per second. What 5d lost: a plate that nearly stops.
 *
 * A minute is the median of its samples, so one bright flash or one dark beat
 * moves no minute. The reference minute is the first whole minute after the
 * warm-up (`from`): in a render, after the warm-up the loop cuts away; in a
 * TV loop, after its crossfade, whose first seconds are the film's tail laid
 * over its head and so not the look as it began.
 *
 * The bar, read off the release's own films (the table is in
 * scripts/halfhour.mjs and PLAN 12-tv-loops-5f): every minute keeps at least
 * KEEP of the first minute's light, colour, pattern and motion. A look breathes
 * (Evolve glides its dials and turns its palette, a calm dish swells and
 * empties over minutes), so a bar near one would fail every look. The four
 * December films the eye failed fell to between 0.11 and 0.30 of their first
 * minute on their worst line; the two it held up as good all along kept at
 * least 0.74 on every line.
 *
 * The form scale is read and printed, never held. On the release's films it
 * could not tell 5b's break-up (6.1 to 4.4, 0.64 at its least) from Velvet
 * Underground's November loop filling in from a few big blobs to a full plate
 * (0.47), which the eye passed: a dish that mixes goes finer by itself. 5b
 * fails here on what the eye named first, the browning (colour 0.30 of its
 * first minute) and the dark (light 0.50); a read of the holes themselves is
 * PLAN 12-tv-loops-5h.
 *
 * Every function here is plain numbers in and out, so `npm run halfhour --
 * --controls` holds them to films made with known answers before any Mac
 * spends a half hour on a render.
 */
import { spawnSync } from 'node:child_process';
import { designFrame } from 'reelreader/scripts/watchdesign.mjs';

export const W = 128, H = 72;
export const KEEP = 0.6;
/** The lines held to the bar; `scale` and `forms` ride along in every minute, printed. */
export const LINES = ['light', 'colour', 'pattern', 'motion'];
const READ = [...LINES, 'scale', 'forms'];

/**
 * The samples of a film (a file or a URL), each { t, px, next? } with `px`
 * RGB24 at W×H and times from showinfo in the same pass.
 *
 * - `{ keys: true }`: every keyframe (a TV loop, keyframed every two seconds),
 *   motion then read between neighbours two seconds apart. Coarse: once a
 *   picture changes wholly within two seconds the difference stops growing
 *   with speed, so a fast plate slowed to a fifth can read as a halving. It is
 *   the read that fits a 30-minute film over HTTP in a quarter of a minute,
 *   and the release's loops are calm enough for it (5d reads 0.13).
 * - `{ every, gap, fps }`: a pair of frames every `every` seconds, `gap`
 *   apart, picked by frame number at the film's `fps`: the second frame is
 *   `next`, and motion is read inside the pair. A fifth of a second is short
 *   enough that the change still grows with the pace on a busy plate (the
 *   skeptic's slid texture, 2026-12-14) and long enough that a calm one moves
 *   more than the codec's grain at 128x72.
 */
export function readSamples(ffmpeg, src, { keys = false, every = 2, gap = 0.2, fps = 30 } = {}) {
  const P = Math.round(every * fps), G = Math.round(gap * fps);
  if (!keys && !(G >= 1 && G < P)) throw new Error(`a pair ${gap} s apart every ${every} s at ${fps} fps is not two frames`);
  const vf = `${keys ? '' : `select='not(mod(n\\,${P}))+not(mod(n-${G}\\,${P}))',`}scale=${W}:${H}:flags=area,format=rgb24,showinfo`;
  const r = spawnSync(ffmpeg, ['-v', 'info', ...(keys ? ['-skip_frame', 'nokey'] : []), '-i', src, '-an', '-vf', vf, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg could not read ${src}: ${r.stderr.toString().slice(-400)}`);
  const times = [...r.stderr.toString().matchAll(/pts_time:\s*([-\d.]+)/g)].map((m) => Number(m[1]));
  const n = W * H * 3, frames = [];
  for (let i = 0; i + n <= r.stdout.length; i += n) frames.push(r.stdout.subarray(i, i + n));
  // A time made up for a frame would put it in the wrong minute without a word.
  if (times.length !== frames.length) throw new Error(`${src}: ${frames.length} frames but ${times.length} times from showinfo`);
  if (keys) return frames.map((px, k) => ({ t: times[k], px }));
  const out = [];
  for (let k = 0; k + 1 < frames.length; k += 2) {
    if (Math.abs(times[k + 1] - times[k] - G / fps) > 0.5 / fps) throw new Error(`${src}: the pair at ${times[k]} s is ${(times[k + 1] - times[k]).toFixed(3)} s apart, not ${G / fps}: is the film ${fps} fps?`);
    out.push({ t: times[k], px: frames[k], next: frames[k + 1], gap: times[k + 1] - times[k] });
  }
  return out;
}

/** One sample's numbers, and its luminance for the motion to the next. */
export function readSample(px) {
  const d = designFrame(px, W, H);
  const scales = [d.scaleX, d.scaleY].filter((v) => v != null);
  return { light: d.lumMean, colour: d.colourfulness, pattern: d.rms, scale: scales.length ? scales.reduce((a, b) => a + b, 0) / scales.length : null, forms: d.forms, lum: luma(px) };
}

function luma(px) {
  const l = new Float32Array(W * H);
  for (let i = 0, p = 0; p < l.length; i += 3, p++) l[p] = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
  return l;
}

const median = (xs) => { const s = xs.filter((v) => v != null && Number.isFinite(v)).sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

/**
 * The film's minutes: each sample read, motion between neighbours, and every
 * line's median over the samples of each whole minute from `from` on. `span`
 * is a minute's length: sixty seconds, but a short film (the loop judge's
 * controls, 36 s) reads sixths of itself, as its own travel line does.
 */
export function minutesOf(samples, { from = 0, span = 60 } = {}) {
  const reads = [];
  let prev = null;
  for (const s of samples) {
    const r = readSample(s.px);
    if (s.next) {
      const l2 = luma(s.next);
      let d = 0;
      for (let p = 0; p < l2.length; p++) d += Math.abs(l2[p] - r.lum[p]);
      r.motion = r.pattern > 1e-4 ? d / l2.length / r.pattern / s.gap : 0;
    } else if (prev && s.t > prev.t) {
      let d = 0;
      for (let p = 0; p < r.lum.length; p++) d += Math.abs(r.lum[p] - prev.r.lum[p]);
      const spread = (r.pattern + prev.r.pattern) / 2;
      r.motion = spread > 1e-4 ? d / r.lum.length / spread / (s.t - prev.t) : 0;
    } else r.motion = null;
    prev = { t: s.t, r };
    reads.push({ t: s.t, ...r, lum: undefined });
  }
  // A minute is whole when the samples reach its end: the last sample of a
  // film sits one gap before the film's end, not on it.
  const gap = median(reads.slice(1).map((r, i) => r.t - reads[i].t)) ?? 0;
  const minutes = [];
  for (let m = 0; ; m++) {
    const a = from + span * m, b = a + span;
    if (!reads.length || b > reads[reads.length - 1].t + gap + 1e-6) break;
    const inside = reads.filter((r) => r.t >= a && r.t < b);
    if (!inside.length) break;
    const row = { minute: m, at: a, samples: inside.length };
    for (const k of READ) row[k] = median(inside.map((r) => r[k]));
    minutes.push(row);
  }
  return minutes;
}

/**
 * The least a reference must have of each line for a share of it to mean
 * anything: a black first minute has no light to keep, a grey one no colour,
 * a still one no motion, and a share of nothing passes everything. A look that
 * opens with less than this fails the line, with the reason (the skeptic's
 * black, grey and still films all passed before these, 2026-12-14). Each is
 * far under the first minute of every loop on the TV release (light 0.09,
 * colour 77, pattern 0.05 at their least, and Aurora Borealis, the calmest,
 * moving 0.04).
 */
export const FLOOR = { light: 0.02, colour: 5, pattern: 0.01, motion: 0.005 };

/**
 * Every line held to a reference: each minute's value over the reference's,
 * the least of those and the minute it fell in, and whether it keeps the bar.
 * `ref` is a row (the film's own first minute) or another film's minutes, whose
 * median minute is then the reference (a remake against the film it replaces),
 * and then at least five whole minutes of it, or the reference says nothing.
 */
export function holdTo(minutes, ref) {
  if (Array.isArray(ref) && ref.length < 5) throw new Error(`the reference has ${ref.length} whole minute(s); its median minute needs five`);
  const base = Array.isArray(ref) ? Object.fromEntries(LINES.map((k) => [k, median(ref.map((m) => m[k]))])) : ref;
  const out = {};
  for (const k of LINES) {
    if (!(base[k] >= FLOOR[k])) { out[k] = { base: base[k], least: null, at: null, bar: KEEP, ok: false, why: `the reference has no ${k} to hold (${base[k] == null ? 'none read' : base[k].toFixed(3)}, under ${FLOOR[k]})` }; continue; }
    let least = Infinity, at = null;
    for (const m of minutes) {
      if (m[k] == null) continue;
      const share = m[k] / base[k];
      if (share < least) { least = share; at = m.minute; }
    }
    out[k] = Number.isFinite(least) ? { base: base[k], least, at, bar: KEEP, ok: least >= KEEP } : { base: base[k], least: null, at: null, bar: KEEP, ok: false, why: `no minute read any ${k}` };
  }
  return out;
}

/**
 * The lines of a film held to its own first minute, and to a reference film
 * when given. `need` is how many whole minutes the film must have, each with
 * at least `samples`: a render that ended early, or a run of keyframes that
 * went missing, is judged on what it lacks, not passed on the minutes it has.
 */
export function marks(minutes, refMinutes = null, { need = 2, samples = 1 } = {}) {
  if (minutes.length < Math.max(2, need)) return { own: null, against: null, ok: false, why: `${minutes.length} whole minute(s) read where ${Math.max(2, need)} were due` };
  const thin = minutes.find((m) => m.samples < samples);
  if (thin) return { own: null, against: null, ok: false, why: `minute ${thin.minute} has ${thin.samples} samples where ${samples} were due` };
  const own = holdTo(minutes.slice(1), minutes[0]);
  const against = refMinutes ? holdTo(minutes, refMinutes) : null;
  const ok = LINES.every((k) => own[k].ok && (!against || against[k].ok));
  return { own, against, ok };
}

/** One line of text per line held: "light 0.52 of the first minute's 0.31 at minute 7 (bar 0.6)". */
export function describe(held, of) {
  return LINES.map((k) => {
    const h = held[k];
    if (h.why) return ` FAIL  ${k}: ${h.why}`;
    return `${h.ok ? ' ok ' : ' FAIL'}  ${k}: least ${h.least.toFixed(2)} of ${of}'s ${h.base.toFixed(3)}${h.at != null ? ` at minute ${h.at}` : ''} (bar ${h.bar})`;
  });
}
