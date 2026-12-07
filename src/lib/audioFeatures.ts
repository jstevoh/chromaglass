/**
 * Named bands and onsets: what the music is doing, by name, once a frame.
 *
 * Until this file the show heard music as three smoothed numbers (bass, mid,
 * treble) and one onset, the bass level crossing 0.45 inside the beat clock.
 * That is enough to breathe with a song and not enough to *play* it: sound
 * learn (PLAN §5) wants to bind a control to "the kick" or "the hats" or "the
 * fourth band", and a trigger to "each snare", and a song render (PLAN §6)
 * wants the same readings computed from the file, so that a film of the song
 * reacts exactly where the live show would have.
 *
 * So this is one analyser with two front doors and no other dependencies:
 *
 *   - Live, `useAudioAnalyzer` hands `AudioFeatures.update` the spectrum its
 *     AnalyserNode already produces each frame.
 *   - Offline, `analysePcm` runs `AnalyserEmulator` (the Web Audio analyser's
 *     own arithmetic, on a song's samples) and feeds the same class.
 *
 * Nothing here touches the DOM, Web Audio, a clock or a random number, so the
 * same song gives the same readings on every run and in node, which is where
 * `npm run bands` measures it.
 *
 * What a reading holds, per source (`level`, `kick`, `bass`, `snare`, `hats`
 * and eight log-spaced bands):
 *
 *   - a value, 0..1, where the source sits between its own recent floor and
 *     ceiling. The same `AutoRange` that fits the microphone to the room does
 *     this, per source, so a quiet room and a loud one both use the full range
 *     and a band that is always quiet in this song still moves its control
 *     across the whole of its travel;
 *   - an onset: whether a hit landed this frame, how hard relative to the
 *     source's recent hits, and when the last one was (so a consumer running
 *     at a different rate from the analyser can see a hit it missed, rather
 *     than depending on catching the one frame with `hit` set).
 *
 * How the onsets work, and why each piece is there, is written next to each
 * piece below. The short version: spectral flux in decibels per region
 * (level-independent by construction), an adaptive threshold from the
 * region's own recent flux, a refractory period, a presence test against the
 * region's own range, and, for the three drums only, a look at *where in the
 * spectrum the new energy landed*, because every drum leaks into its
 * neighbours' bands and flux alone cannot tell a hat's low tail from a snare.
 */

// Imports carry their extension because `npm run bands` runs this file under
// node's strip-types loader, which does not guess one; vite and esbuild accept
// either.
import { AutoRange } from './audioCalibration.ts';
import { fft } from './fft.ts';
import { ChromaEar } from './chroma.ts';
import { timbreFromHz } from './harmony.ts';
import { PulseEar } from './pulseEar.ts';
import { finePitch, subBinPitch } from './pitchFine.ts';
import { AnalyserEmulator } from './analyserEmulator.ts';

export { ANALYSER_FFT_SIZE, ANALYSER_SMOOTHING, ANALYSER_RATE_HZ, AnalyserEmulator } from './analyserEmulator.ts';

/** The named sources, in the order a UI should list them. */
export const SOUND_SOURCES = ['level', 'kick', 'bass', 'snare', 'hats', 'note', 'tonalLow', 'tonalMid', 'tonalHigh'] as const;
export type SoundSource = typeof SOUND_SOURCES[number];

/**
 * Eight log-spaced bands, 40 Hz to 16 kHz, a little over an octave each.
 *
 * Why eight: the 1024-point analyser has ~45 Hz bins, so below 200 Hz there
 * are only four of them. Twelve or sixteen log bands would make the bottom
 * several bands one bin each, duplicating each other and the kick, while the
 * top ones got no narrower in any way a listener hears. Eight octave-ish bands
 * give every band at least one bin of its own at 44.1 and 48 kHz and a
 * distinct musical job (sub, bass, low mids, mids, upper mids, presence,
 * brilliance, air), and eight rows is what a sound-learn picker can show
 * without scrolling. It is also the graphic-EQ convention, so the names read.
 */
export const BAND_COUNT = 8;
export const BAND_SOURCES = ['band1', 'band2', 'band3', 'band4', 'band5', 'band6', 'band7', 'band8'] as const;
export type BandSource = typeof BAND_SOURCES[number];

/** Every name a binding can use: the named sources, then the bands. */
export const SOURCE_NAMES = [...SOUND_SOURCES, ...BAND_SOURCES] as const;
export type SourceName = typeof SOURCE_NAMES[number];

export const BAND_LOW_HZ = 40;
export const BAND_HIGH_HZ = 16000;
/** The nine edges of the eight bands, in Hz (40, 84.6, 179, 378, 800, 1692, 3578, 7566, 16000). */
export const BAND_EDGES_HZ: readonly number[] = Array.from({ length: BAND_COUNT + 1 },
  (_, i) => BAND_LOW_HZ * Math.pow(BAND_HIGH_HZ / BAND_LOW_HZ, i / BAND_COUNT));

/** Which of `band1`..`band8` holds `hz` (for writing `feature` as a fallback when a band is dragged; PLAN 30a). */
export function bandForHz(hz: number): BandSource {
  for (let i = 0; i < BAND_COUNT - 1; i++) {
    if (hz < BAND_EDGES_HZ[i + 1]) return BAND_SOURCES[i];
  }
  return BAND_SOURCES[BAND_COUNT - 1];
}

/** The `[loHz, hiHz]` edges of a named band (`band1`..`band8`), or `band5` if unknown. */
export function bandEdgesFor(feature: string): [number, number] {
  const idx = (BAND_SOURCES as readonly string[]).indexOf(feature);
  const i = idx >= 0 ? idx : 4;
  return [BAND_EDGES_HZ[i], BAND_EDGES_HZ[i + 1]];
}

type Range = readonly [number, number];

/**
 * Where each named source lives.
 *
 * `bass` is 30–250 Hz, the same range as the hook's own `bass`, and so it
 * holds the kick too: its onset is any new low-end event, a kick or a bass
 * note. `kick` is the narrow bottom of that (30–120 Hz), plus the spectral
 * test below that the new energy really is down there. `snare` is 1–5 kHz,
 * where the crack of a snare or a clap lives (and where voices live too: as a
 * *level* it is the upper mids). `hats` is 7–16 kHz.
 */
const SOURCE_RANGES: Record<SoundSource, Range> = {
  level: [30, 16000],
  kick: [30, 120],
  bass: [30, 250],
  snare: [1000, 5000],
  hats: [7000, 16000],
  note: [55, 1000],
  tonalLow: [40, 250],
  tonalMid: [250, 2000],
  tonalHigh: [2000, 16000],
};
/**
 * The low mids, which no source names but the kick test needs: where a
 * snare's body (150–250 Hz) and a tom's sit, and where a kick puts almost
 * nothing.
 */
const LOW_MIDS: Range = [150, 400];

/** One spectrum frame, in whichever form the analyser gave it. */
export interface SpectrumFrame {
  /** Bins 0..fftSize/2-1, as `getFloatFrequencyData` or `getByteFrequencyData` fill them. */
  bins: ArrayLike<number>;
  /** The waveform data (for zero-crossing rate). */
  timeDomainData?: ArrayLike<number>;
  /** `db`: float decibels. `byte`: 0..255 across [minDb, maxDb]. `magnitude`: linear. */
  scale: 'db' | 'byte' | 'magnitude';
  sampleRate: number;
  fftSize: number;
  /** For `byte`: the analyser's window. Defaults are the AnalyserNode's (-100, -30). */
  minDb?: number;
  maxDb?: number;
}

export interface OnsetState {
  /** A hit landed on this frame. */
  hit: boolean;
  /** How hard, 0..1, against this source's hardest hits of the last several seconds; 0 when no hit. */
  strength: number;
  /** When the latest hit landed (the frame's own time units), null before the first. */
  at: number | null;
  /**
   * How hard the latest hit was, held until the next (0 before the first).
   *
   * `strength` is on the one reading the hit landed on, like `hit`, and the
   * show's loop is handed the newest reading once a frame: a plate drawing at
   * twenty frames a second never sees two readings in three. Whatever reads a
   * hit's strength by seeing `at` move (the patch bay's Hits source,
   * `hitSource.ts`) reads it here.
   */
  last: number;
}

export interface AudioReading {
  /**
   * The beat, whatever plays it (`pulseEar.ts`): the kick's own hit where a
   * kick keeps time, and the band's attack (banjo, tuba, piano) where none
   * does. What the beat clock and the patch bay's Kick hit read. Optional so
   * a reading made by hand (a check's, the phone's mirror) can leave it out
   * and be read as the kick.
   */
  beat?: OnsetState;
  /** The time passed in with the frame. */
  time: number;
  /** Each 0..1 against its own recent range. */
  level: number;
  kick: number;
  bass: number;
  snare: number;
  hats: number;
  note: number;
  tonalLow: number;
  tonalMid: number;
  tonalHigh: number;
  pitch: number;
  pitchClass: number;
  /** Seconds a new note takes to win `pitch` (eight of the ear's intervals); melodyWalk.ts waits this long after an onset. 0 before two readings. */
  pitchSettleS?: number;
  /** The pitch between the bins, MIDI notes with a fraction; 0 with none (lib/pitchFine.ts). `pitch` is a bin's. */
  pitchFine?: number;
  /**
   * The twelve notes sounding, C first, summed to 1 (all zero in silence):
   * the harmony, whatever plays it (`chroma.ts`). The song follower matches
   * a known song by it (PLAN.md 28g).
   */
  chroma: number[];
  brightness: number;
  timbre: number;
  complexity: number;
  /** BAND_COUNT values, 0..1, low to high; `band1` is `bands[0]`. */
  bands: number[];
  /** One per name in SOURCE_NAMES. */
  onsets: Record<SourceName, OnsetState>;
  /**
   * Each source's own level in decibels, as the analyser gives them (dBFS,
   * digital silence parked at -140), one per name in SOURCE_NAMES.
   *
   * The 0..1 values above are fitted to each source's recent range, which is
   * what a control wants and exactly what the song's shape cannot use: a
   * ceiling that falls over twelve seconds reads a breakdown's pad, after a
   * while, as loud as the drop was. `songShape.ts` reads these instead and
   * keeps its own references, over the length of a song.
   */
  db: number[];
  /**
   * The frame's spectrum in dBFS (bins `0..top`), bin spacing (`hzPerBin`),
   * reference floor (`this.ref - FLOOR_BELOW_REF_DB`) and silence flag, so a
   * dragged band (`BandRange`, PLAN 30a) hears its `[loHz, hiHz]` bins through
   * the exact same floor and `AutoRange` arithmetic as `band1`..`band8`, and
   * the panel's spectrum strip can draw the live spectrum.
   */
  spectrum?: Float64Array;
  hzPerBin?: number;
  floor?: number;
  silent?: boolean;
}

/** A reading's value for a source name, so a binding can be stored as a string. */
export function sourceValue(reading: AudioReading, name: SourceName): number {
  const band = (BAND_SOURCES as readonly string[]).indexOf(name);
  return band >= 0 ? reading.bands[band] : reading[name as SoundSource];
}

// ── Levels ────────────────────────────────────────────────────────────────

/**
 * Everything more than 60 dB under the loudest bin heard recently is treated
 * as that floor. Not for tidiness: the analyser's Blackman window leaks every
 * loud bin into every other at about -58 dB, so below this line a "rise" can
 * be the window's own sidelobes moving with a kick, and in the decibel domain
 * a rise from -110 to -80 counts as much as one from -30 to 0.
 */
const FLOOR_BELOW_REF_DB = 60;
/**
 * How fast that reference comes down after the loudest moment, dB per second.
 * Slow, so the floor does not dive into the gap between two kicks, and fast
 * enough that a song 20 dB quieter than the last one has its detail back
 * inside a few seconds (and 20 dB down is still 40 dB above the floor
 * meanwhile).
 */
const REF_FALL_DB_PER_S = 4;
/** Digital silence arrives as -Infinity; it is parked here. */
const ABS_FLOOR_DB = -140;
/**
 * A frame whose loudest bin is under this is digital silence (a file's lead-in,
 * a muted input): no room, no preamp, no dither is this quiet. The first frame
 * of sound after it is compared against nothing, so every bin in it "rises" by
 * tens of dB, and a pad fading in over a second fired the snare, the bass and
 * every band on its first frame. Out of silence only `level` may fire (sound
 * began, which is true); the named sources and bands wait for a frame with a
 * real one before it. The cost is a song whose very first sound is a kick:
 * that one kick reads as `level` only.
 */
const SILENCE_DB = -130;
/**
 * A source's range has to span at least this before it reads above 0, in dB.
 * The same rule `AutoRange` applies to the mic: a band holding nothing but a
 * flat floor is 0, not a full-scale flicker of its own noise.
 */
const LEVEL_MIN_SPAN_DB = 6;
/**
 * And at most this. `AutoRange` was written for a microphone in a room, whose
 * floor is the room's hiss and never far under the music. A band of a mastered
 * song has no such floor: a fade, a break, a bar with no hats puts the band
 * 60 or 80 dB under its ceiling, the floor follows it down at once (a new quiet
 * moment is believed immediately) and only climbs back from levels near it. On
 * the shelf that left every source reading about 0.9 whenever anything played
 * at all, a light that never moved. Thirty decibels is the range a listener
 * hears as "from barely there to full": the floor is held no further than that
 * under the ceiling, and a level fed to the range is capped at that line too,
 * so a silent bar cannot drag the ceiling down faster than music would. With
 * the cap the shelf's mean values came down to about 0.5.
 *
 * The floor is clamped after each update as well as the input capped, because
 * the first value a range sees seeds it as-is: a hats region that was empty
 * (-140 dB) on the first frame of sound kept that floor for the whole track,
 * and the harness's hats then read 0.78 at full level and 0.70 at -20 dB, a
 * source that was supposed to read the same at any level (`npm run bands`,
 * "-20 dB: hats reads the same", mean difference 0.074 before, 0.008 after).
 */
const LEVEL_MAX_SPAN_DB = 30;

// ── Onsets ────────────────────────────────────────────────────────────────

/**
 * The detection function is spectral flux in decibels, per region: the mean,
 * over the region's bins, of how many dB each bin rose since the last frame
 * (falls count zero). In decibels because a rise of 20 dB is a rise of 20 dB
 * at any playback level, which is most of what makes a quiet room and a loud
 * one fire the same hits; per region because a hat and a kick in the same
 * frame are two events, not one bigger one.
 *
 * A frame is a candidate when its flux clears
 *
 *     ODF_MIN_DB + median(recent flux) + ODF_K · MAD(recent flux)
 *
 * over the last ODF_WINDOW_S seconds. The median is the region's usual
 * frame-to-frame churn (a sustained pad or a crowd makes a band's flux
 * nonzero all the time), and the median rather than the mean because the hits
 * themselves are in the window: at sixteenth-note hats, 120 bpm, a hit's two
 * or three frames of flux fill 24 of the 60 frames in a second, which moves a
 * mean a long way and a median not at all. ODF_K = 3 MADs is about two
 * standard deviations of that churn. ODF_MIN_DB = 3 is the floor under it, for
 * a region that is otherwise perfectly still: a hit has to at least double the
 * power across its whole band inside one frame.
 */
const ODF_MIN_DB = 3;
/**
 * Plus a noise allowance that shrinks with the region's size: ODF_NOISE_DB
 * over the square root of its bin count. A region's flux is a mean over its
 * bins, and noise in each bin wanders by several dB frame to frame, so a mean
 * over two bins wanders far more than a mean over two hundred. With a flat
 * threshold, 16 s of nothing but a 16-bit dither floor fired band1 (one or two
 * bins) 66 times and the kick 14 times, while the wide regions stayed silent;
 * with this term neither noise track fires anything. 6 is the smallest that
 * keeps both silent; 9 started costing real hits (the bass found 23 of its 30
 * notes, and hats at 30 fps fell under the recall line).
 */
const ODF_NOISE_DB = 6;
/**
 * And no region is narrower than two bins (see `binsFor`), because at 44.1 kHz
 * the lowest band holds exactly one, and a single bin's flux is noise that the
 * allowance above cannot divide down.
 */
const MIN_BINS = 2;
const ODF_WINDOW_S = 1;
const ODF_K = 3;
/**
 * After a hit a source cannot fire again for 70 ms, and not until its flux has
 * dropped back under the threshold. One hit's rise is spread across two or
 * three frames by the 21 ms window and the analyser's smoothing (about 50 ms),
 * and sixteenth notes at 140 bpm are 107 ms apart: 70 ms sits between the two.
 */
const REFRACTORY_S = 0.07;
/**
 * A hit has to lift its source at least this far up the source's own range.
 * Flux says something *rose*; this says it arrived somewhere. Without it a
 * band sitting on its floor fires on anything that nudges it off: on the
 * harness's snare-only track, the release of each snare read as a kick.
 */
const PRESENCE = 0.35;
/** How long a hard hit keeps setting the scale that `strength` is measured against, s. */
const STRENGTH_FALL_S = 8;

/**
 * The drums leak into each other's bands, and flux cannot see that: a hat's
 * low tail rising out of silence at 3 kHz is as large a rise in decibels as a
 * snare. What separates them is *where the new energy landed*, measured as
 * power (not dB), counting only bins that rose by more than FRESH_RISE_DB in
 * the frame (so a sustained pad's slow beating adds nothing):
 *
 *   - kick:  the new power per bin at 30–120 Hz must beat that at 150–400 Hz
 *            by KICK_TILT_DB. A kick is a sub event; a snare's body and a
 *            tom's are low-mid events. (A bass *note* in the kick's octave
 *            passes too: nothing in one spectrum frame tells an 808 from a
 *            synth bass, and the harness prints that rather than hiding it.)
 *            And the kick's region must be within LOW_UNDER_REF_DB of the
 *            loudest bin heard recently: under a pad, the smear of a snare's
 *            body into the sub bins cleared the tilt test and fired a kick
 *            52 dB under the loudest thing playing, a kick nobody could hear.
 *            The bass carries the same rule for the same reason (hats over a
 *            pad fired it through the window's leakage).
 *   - hats vs snare: the new power per bin above 7 kHz against that at
 *            1–5 kHz. A hat's spectrum climbs; a snare's or a clap's is flat
 *            or falls. At HAT_TILT_DB and above it is a hat, below a snare.
 *            The harness's synthetic snare (noise with an 8 kHz roll-off,
 *            brighter than most real ones) measures about -2 dB and its hat
 *            (three poles at 7 kHz, duller than most) about +10: the line is
 *            between them, with real instruments further out on each side.
 *
 * A hat that lands exactly on a snare is reported as the snare. The snare's
 * own top end covers it, spectrally and to the ear, and the harness counts
 * those hats apart, as masked, rather than pretending they were found.
 *
 * Why FRESH_RISE_DB is 6 and not the obvious 3 (a doubling): the frame a hit
 * first shows in is often a glimpse, a few milliseconds of it at the tapered
 * end of the window, and under a sustained pad the pad's own chords beat by
 * 3–4 dB from frame to frame. At 3 dB that beating counted as new energy in
 * the snare's band, and pad-backed hats read as the snare four times in 16 s.
 * At 6 only the hit's own bins count. (Deferring close verdicts a frame was
 * tried instead; it cost a frame of latency on every hat and fixed less.)
 */
const FRESH_RISE_DB = 6;
/*
  3 dB, not the 6 it was. The show's own band (`npm run kicks`) starts a
  sawtooth bass note on every kick, and on beat 12 a snare with it; the
  bass note's harmonics and the snare's body are new energy at 150–400 Hz in
  the same frame as the kick's, and measured the kick's lead over them at
  3.9 to 5.9 dB. At 6 the ear called 134 of the chorus's 160 kicks at 48 kHz
  and 124 at 44.1 kHz, where the bins fall differently, and the intro lost
  4 of 31: a kick with its bass note is the commonest thing in dance music,
  not a corner. At 3 it calls all 255 at both rates. The other side: the
  lone snare (`npm run bands`) first fires a kick at 1 dB (1 in 15), and at
  2 and 3 fires none, so 3 sits between the two with a dB either way.
  Nothing else `bands` or `learn` measures moved.
*/
const KICK_TILT_DB = 3;
const LOW_UNDER_REF_DB = 30;
const HAT_TILT_DB = 4;

const KICK = SOURCE_NAMES.indexOf('kick');
const BASS = SOURCE_NAMES.indexOf('bass');
const SNARE = SOURCE_NAMES.indexOf('snare');
const HATS = SOURCE_NAMES.indexOf('hats');
/** Region index of the low mids, which follow the named sources and bands. */
const LOW_MID = SOURCE_NAMES.length;

const toDb = (power: number): number => 10 * Math.log10(power + 1e-30);

/**
 * The k-th smallest of a[0..n), found by partitioning, and the array left
 * partly ordered. A detector asks for the median of its last second of flux
 * every frame, seventeen of them: sorting a copy for it (and sorting the
 * deviations again for their median) made four arrays a detector a frame.
 * The element is the same one the sorted array holds at k, so a threshold
 * is the same number to the bit.
 */
function select(a: Float64Array, n: number, k: number): number {
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    // Median of three keeps a sorted or flat history (a silent source's) from
    // partitioning one element at a time.
    const mid = (lo + hi) >> 1;
    if (a[mid] < a[lo]) { const t = a[mid]; a[mid] = a[lo]; a[lo] = t; }
    if (a[hi] < a[lo]) { const t = a[hi]; a[hi] = a[lo]; a[lo] = t; }
    if (a[hi] < a[mid]) { const t = a[hi]; a[hi] = a[mid]; a[mid] = t; }
    const pivot = a[mid];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return a[k];
  }
  return a[k];
}

/** One source's threshold, refractory period and strength scale. Exported for `npm run eargc`. */
export class OnsetDetector {
  /**
   * The last ODF_WINDOW_S seconds of flux and when each came, in rings that
   * double when full (a faster display keeps more frames in a second). They
   * were arrays pushed to and shifted from, copied and sorted every frame.
   */
  private history = new Float64Array(128);
  private historyAt = new Float64Array(128);
  private head = 0;
  private count = 0;
  /** The median's working copy, and the deviations' (one scratch for both, selected in place). */
  private scratch = new Float64Array(128);
  /** The threshold the last frame was held to; read by `npm run eargc`, which compares it to the sort's, to the bit, every frame. */
  threshold = 0;
  private lastHit = -Infinity;
  private armed = true;
  private peak = 0;
  private peakAt = 0;
  at: number | null = null;
  last = 0;

  reset(): void {
    this.head = 0; this.count = 0;
    this.lastHit = -Infinity; this.armed = true;
    this.peak = 0; this.peakAt = 0;
    this.at = null;
    this.last = 0;
  }

  private grow(): void {
    const cap = this.history.length;
    const h = new Float64Array(cap * 2), t = new Float64Array(cap * 2);
    for (let i = 0; i < this.count; i++) {
      const at = (this.head + i) % cap;
      h[i] = this.history[at]; t[i] = this.historyAt[at];
    }
    this.history = h; this.historyAt = t; this.scratch = new Float64Array(cap * 2);
    this.head = 0;
  }

  /** Is this frame a candidate hit? Also records its flux in the history. */
  candidate(time: number, odf: number, first: boolean, minimum: number): boolean {
    const n = this.count;
    const cap = this.history.length;
    let threshold = minimum;
    if (n > 0) {
      const w = this.scratch;
      for (let i = 0; i < n; i++) w[i] = this.history[(this.head + i) % cap];
      const median = select(w, n, n >> 1);
      for (let i = 0; i < n; i++) w[i] = Math.abs(this.history[(this.head + i) % cap] - median);
      threshold += median + ODF_K * select(w, n, n >> 1);
    }
    this.threshold = threshold;
    if (this.count === cap) this.grow();
    const size = this.history.length;
    const tail = (this.head + this.count) % size;
    this.history[tail] = odf; this.historyAt[tail] = time;
    this.count++;
    while (time - this.historyAt[this.head] > ODF_WINDOW_S) { this.head = (this.head + 1) % size; this.count--; }
    if (odf <= threshold) this.armed = true;
    return !first && this.armed && odf > threshold && time - this.lastHit >= REFRACTORY_S;
  }

  /**
   * A hit that is not the music's: the operator's own click (`handSounds.ts`).
   * Taken as a hit is taken, so the same sound's rise on the next frame is
   * not a fresh one, but nothing about it is kept: not its time, which is
   * what the plate and the beat clock read a kick from, and not its strength,
   * which would set the scale the music's next hit is measured against.
   */
  swallow(): void {
    this.armed = false;
  }

  /** A hit: returns its strength, 0..1, against the recent hardest. */
  fire(time: number, odf: number): number {
    this.armed = false;
    this.lastHit = time;
    this.at = time;
    this.peak = Math.max(this.peak * Math.exp(-(time - this.peakAt) / STRENGTH_FALL_S), odf);
    this.peakAt = time;
    this.last = this.peak > 0 ? odf / this.peak : 1;
    return this.last;
  }
}

/** Bins of one region; an empty range borrows the bin nearest its centre. */
function binsFor([lo, hi]: Range, hzPerBin: number, top: number): number[] {
  const out: number[] = [];
  for (let k = 1; k <= top; k++) {
    const f = k * hzPerBin;
    if (f >= lo && f < hi) out.push(k);
  }
  // Fewer than MIN_BINS (the lowest band at 44.1 and 48 kHz holds one bin; at
  // a small fftSize it can hold none): add the bins nearest the band's centre.
  const centre = Math.sqrt(lo * hi) / hzPerBin;
  while (out.length < Math.min(MIN_BINS, top)) {
    let best = -1;
    for (let k = 1; k <= top; k++) {
      if (!out.includes(k) && (best < 0 || Math.abs(k - centre) < Math.abs(best - centre))) best = k;
    }
    out.push(best);
  }
  return out.sort((a, b) => a - b);
}

// Raw-double accumulators so V8 never boxes loop doubles into HeapNumbers (`npm run eargc`, see pulseEar.ts).
const LN10_20 = Math.LN10 / 20;
const FACC = new Float64Array(8);

function spectralCentroid(db: Float64Array, top: number, hzPerBin: number, peak: number): number {
  const acc = FACC;
  acc[0] = 0;
  acc[1] = 0;
  acc[2] = peak - 50;
  for (let k = 1; k <= top; k++) {
    if (db[k] > acc[2]) {
      acc[3] = Math.exp((db[k] - peak) * LN10_20);
      acc[0] += k * hzPerBin * acc[3];
      acc[1] += acc[3];
    }
  }
  return acc[1] > 0 ? acc[0] / acc[1] : 0;
}

/** How an `AudioFeatures` is read (PLAN 54i-3). */
export interface AudioFeaturesOptions {
  /**
   * How many frames back a frame's flux is measured against, and how often
   * the slow parts run: 1 (the default) when the ear reads once a display
   * frame, as it always has; about a 60th of a second's worth of frames when
   * it reads on the audio clock, every 5 ms (`earWorklet.ts`: 3 frames of
   * 256 samples at 44.1 and 48 kHz).
   *
   * Why a lag and not the flux from one 5 ms frame to the next: every
   * threshold here (ODF_MIN_DB, ODF_NOISE_DB, PRESENCE, the tilts) was set on
   * frames a 60th of a second apart, and a hit's rise through the analyser's
   * 21 ms window and its smoothing is spread over about that long. A sharp
   * hit (a kick, a hat) clears them either way, but a slower one does not:
   * on the band once round, flux from one 5 ms frame to the next found 114
   * snares and no melody notes where 60 reads a second find 183 and 95.
   * Measured against the frame a 60th of a second back a hit rises as far as
   * it always did (177 and 89), and the ear sees it three times as often, so
   * it fires on the first 5 ms frame whose last 60th of a second holds it
   * (`npm run onsettime`).
   */
  lag?: number;
}

/**
 * The analyser: spectrum frames in, readings out.
 *
 * Stateful (ranges, thresholds, the previous frame), so one instance per
 * stream: the live hook keeps one per audio context, `analysePcm` makes a
 * fresh one per song. Times are in seconds on whatever clock the caller keeps
 * consistently: `performance.now() / 1000` live, the song's own offline.
 */
export class AudioFeatures {
  private layoutKey = '';
  private regions: number[][] = [];
  private top = 1;
  private hzPerBin = 1;
  private db = new Float64Array(0);
  /**
   * The last `lag` frames' spectra, dB, unfloored: flux is taken against the
   * oldest of them (see `AudioFeaturesOptions.lag`). One frame, the last,
   * unless the ear runs on the audio clock.
   */
  private prevRing: Float64Array[] = [];
  private prevPos = 0;
  private prevCount = 0;
  private hasPrev = false;
  /** How many frames back flux looks, and how often the slow parts run (`AudioFeaturesOptions.lag`). */
  readonly lag: number;
  private calls = 0;
  private maxHps = -Infinity;
  private chromaNow: number[] = [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private ref = ABS_FLOOR_DB;
  private prevPeak = ABS_FLOOR_DB;
  private lastTime: number | null = null;
  /** The ear's reading interval, smoothed (seconds), for `pitchSettleS`. */
  private intervalS = 0;
  private levelDb = new Float64Array(0);
  private odf = new Float64Array(0);
  /** New power per bin (linear) this frame, per region. */
  private fresh = new Float64Array(0);
  private readonly valsOut = new Float64Array(SOURCE_NAMES.length);
  /** Whether each range has had its first (seeding) value; its ceiling means nothing before. */
  private readonly heard = new Uint8Array(SOURCE_NAMES.length);
  private ranges: AutoRange[] = [];
  private readonly detectors = SOURCE_NAMES.map(() => new OnsetDetector());

  private specRing: Float64Array[] = [];
  private specRingPos = 0;
  /** The fifteen-frame median of each bin and the column it is taken from; the frame reuses them. */
  private hDb = new Float64Array(0);
  private readonly vals = new Float64Array(15);

  private readonly chromaEar = new ChromaEar();
  /** The beat where there is no kick drum to carry it (`pulseEar.ts`). */
  private readonly pulseEar: PulseEar;

  constructor(options: AudioFeaturesOptions = {}) {
    this.lag = Math.max(1, Math.round(options.lag ?? 1));
    this.pulseEar = new PulseEar(new OnsetDetector(), this.lag);
  }
  pitch = 0;
  pitchClass = 0;
  pitchFine = 0;
  brightness = 0;
  timbre = 0;
  complexity = 0;

  reset(): void {
    this.hasPrev = false;
    this.prevPos = 0;
    this.prevCount = 0;
    this.calls = 0;
    this.maxHps = -Infinity;
    this.chromaNow = [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this.ref = ABS_FLOOR_DB;
    this.prevPeak = ABS_FLOOR_DB;
    this.lastTime = null;
    this.intervalS = 0;
    this.fresh.fill(0);
    this.ranges.forEach(r => r.reset());
    this.heard.fill(0);
    this.detectors.forEach(d => d.reset());
    this.specRing.forEach(r => r.fill(ABS_FLOOR_DB));
    this.specRingPos = 0;
    this.chromaEar.reset();
    this.pulseEar.reset();
    this.pitch = 0;
    this.pitchClass = 0;
    this.pitchFine = 0;
    this.brightness = 0;
    this.timbre = 0;
    this.complexity = 0;
  }

  private layout(sampleRate: number, fftSize: number, count: number): void {
    const key = `${sampleRate}/${fftSize}/${count}`;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    const hz = sampleRate / fftSize;
    this.hzPerBin = hz;
    const top = count - 1;
    this.top = Math.max(1, Math.min(top, Math.floor(BAND_HIGH_HZ / hz)));
    this.regions = [
      ...SOUND_SOURCES.map(s => binsFor(SOURCE_RANGES[s], hz, top)),
      ...BAND_SOURCES.map((_, i) => binsFor([BAND_EDGES_HZ[i], BAND_EDGES_HZ[i + 1]], hz, top)),
      binsFor(LOW_MIDS, hz, top),
    ];
    const R = this.regions.length;
    this.ranges = SOURCE_NAMES.map(() => new AutoRange({ minSpan: LEVEL_MIN_SPAN_DB }));
    this.heard.fill(0);
    this.db = new Float64Array(count);
    this.prevRing = Array.from({ length: this.lag }, () => new Float64Array(count));
    this.prevPos = 0;
    this.prevCount = 0;
    this.levelDb = new Float64Array(R);
    this.odf = new Float64Array(R);
    this.fresh = new Float64Array(R);
    this.specRing = Array.from({ length: 15 }, () => new Float64Array(count).fill(ABS_FLOOR_DB));
    this.hDb = new Float64Array(this.top + 1);
    this.hasPrev = false;
  }

  /**
   * Is this frame's new energy the drum's own? Every other source says yes.
   */
  private owns(r: number): boolean {
    const f = (i: number) => toDb(this.fresh[i]);
    if (r === KICK) return f(KICK) - f(LOW_MID) >= KICK_TILT_DB && this.levelDb[KICK] >= this.ref - LOW_UNDER_REF_DB;
    if (r === BASS) return this.levelDb[BASS] >= this.ref - LOW_UNDER_REF_DB;
    if (r === SNARE) return f(HATS) - f(SNARE) < HAT_TILT_DB;
    if (r === HATS) return f(HATS) - f(SNARE) >= HAT_TILT_DB;
    return true;
  }

  /** Hits heard in the moment of the operator's own click and not taken as the music's (`handSounds.ts`), by source. */
  readonly swallowed = Object.fromEntries(SOURCE_NAMES.map(n => [n, 0])) as Record<SourceName, number>;

  /**
   * `hand` says this frame may hold a sound the operator's hand made on the
   * laptop the microphone is in (a click, a key, a tap on a phone's glass):
   * a hit it would call is swallowed rather than reported. The levels go on
   * as they were; it is only the onsets the show acts on as beats.
   */
  update(frame: SpectrumFrame, time: number, hand = false): AudioReading {
    const n = frame.bins.length;
    this.layout(frame.sampleRate, frame.fftSize, n);
    const db = this.db;
    const minDb = frame.minDb ?? -100, maxDb = frame.maxDb ?? -30;
    for (let k = 0; k < n; k++) {
      FACC[5] = frame.bins[k];
      // A byte of 0 means "at or under minDb", so it reads as minDb.
      FACC[6] = frame.scale === 'db' ? FACC[5]
        : frame.scale === 'byte' ? minDb + (FACC[5] / 255) * (maxDb - minDb)
        : FACC[5] > 0 ? 20 * Math.log10(FACC[5]) : -Infinity;
      db[k] = Number.isFinite(FACC[6]) ? (FACC[6] > ABS_FLOOR_DB ? FACC[6] : ABS_FLOOR_DB) : ABS_FLOOR_DB;
    }
    const dt = this.lastTime === null ? 0 : Math.max(0, time - this.lastTime);
    this.lastTime = time;
    // A stall or a restarted clock is not the ear's rate.
    if (dt > 0 && dt < 0.25) this.intervalS = this.intervalS === 0 ? dt : this.intervalS + (dt - this.intervalS) * 0.1;

    FACC[4] = ABS_FLOOR_DB;
    for (let k = 1; k <= this.top; k++) if (db[k] > FACC[4]) FACC[4] = db[k];
    const peak = FACC[4];
    const silent = peak < SILENCE_DB;

    this.brightness = silent ? 0 : spectralCentroid(db, this.top, this.hzPerBin, peak);
    this.timbre = timbreFromHz(this.brightness);

    /*
      The slow parts (the fifteen-frame median spectrum, the pitch and the
      harmony read from it, the waveform's complexity) on every `lag`th frame:
      every frame as the ear always ran them, and on the audio clock's 5 ms
      frames every third, so their fifteen frames are still a quarter second
      and their per-frame smoothing still per 60th of a second.
    */
    const slow = this.calls++ % this.lag === 0;
    const hDb = this.hDb;
    if (slow) {
      const ring = this.specRing[this.specRingPos];
      ring.set(db);
      this.specRingPos = (this.specRingPos + 1) % 15;

      const vals = this.vals;
      for (let k = 0; k <= this.top; k++) {
        for (let i = 0; i < 15; i++) {
          vals[i] = this.specRing[i][k];
        }
        // Insertion sort is much faster for 15 elements than V8's typed array sort overhead
        for (let i = 1; i < 15; i++) {
          FACC[5] = vals[i];
          let j = i - 1;
          while (j >= 0 && vals[j] > FACC[5]) {
            vals[j + 1] = vals[j];
            j--;
          }
          vals[j + 1] = FACC[5];
        }
        hDb[k] = vals[7];
      }

      if (frame.timeDomainData && frame.timeDomainData.length > 1) {
        const td = frame.timeDomainData;
        let zcr = 0;
        for (let i = 1; i < td.length; i++) {
          const prev = td[i - 1] - 128;
          const curr = td[i] - 128;
          if ((prev >= 0 && curr < 0) || (prev < 0 && curr >= 0)) zcr++;
        }
        const rawComplexity = zcr / (td.length - 1);
        this.complexity = this.hasPrev ? this.complexity + (rawComplexity - this.complexity) * 0.15 : rawComplexity;
      } else {
        this.complexity = 0;
      }

      const minHpsBin = Math.max(1, Math.floor(55 / this.hzPerBin));
      const maxHpsBin = Math.min(this.top, Math.ceil(1000 / this.hzPerBin));
      FACC[4] = -Infinity;
      let bestBin = -1;
      for (let b = minHpsBin; b <= maxHpsBin; b++) {
        FACC[5] = hDb[b];
        if (2 * b <= this.top) FACC[5] += hDb[2 * b];
        if (3 * b <= this.top) FACC[5] += hDb[3 * b];
        if (4 * b <= this.top) FACC[5] += hDb[4 * b];
        if (FACC[5] > FACC[4]) {
          FACC[4] = FACC[5];
          bestBin = b;
        }
      }
      this.maxHps = FACC[4];
      if (!silent && bestBin >= 1 && this.maxHps > -Infinity) {
        this.pitch = subBinPitch(hDb, this.top, this.hzPerBin, SILENCE_DB);
        // The melody's own pitch, between the bins and above a kick's body (lib/pitchFine.ts).
        this.pitchFine = finePitch(hDb, this.top, this.hzPerBin, maxHpsBin);
        this.pitchClass = this.pitch > 0 ? ((Math.round(this.pitch) % 12) + 12) % 12 : 0;
      } else {
        this.pitch = 0;
        this.pitchClass = 0;
        this.pitchFine = 0;
      }
    }
    const maxHps = this.maxHps;

    this.ref = Math.max(peak, this.ref - REF_FALL_DB_PER_S * dt);
    const floor = this.ref - FLOOR_BELOW_REF_DB;

    // Both frames are floored with *this* frame's floor. Keeping last frame's
    // floored values instead made a floor on its way down read as every bin
    // under it rising, and the first sound after silence rise from -140 dB,
    // a flux ten times any real hit's that then set the scale for `strength`.
    const first = !this.hasPrev;
    // The frame `lag` back, or the oldest kept while fewer have come: the last
    // frame when the ear reads once a frame.
    const was = this.prevRing[this.prevCount < this.lag ? 0 : this.prevPos];
    // Out of digital silence only `level` may fire: see SILENCE_DB.
    const waking = first || this.prevPeak < SILENCE_DB;
    this.prevPeak = peak;
    for (let r = 0; r < this.regions.length; r++) {
      const bins = this.regions[r];
      const name = r < SOURCE_NAMES.length ? SOURCE_NAMES[r] : null;
      const isTonal = name === 'tonalLow' || name === 'tonalMid' || name === 'tonalHigh';
      
      FACC[0] = 0; FACC[1] = 0; FACC[2] = 0;
      for (let bi = 0; bi < bins.length; bi++) {
        const k = bins[bi];
        const srcNow = isTonal ? hDb[k] : db[k];
        const srcWas = was[k]; // odf is technically mismatched for tonal sources but it doesn't matter much as they don't fire hits well
        FACC[5] = srcNow > floor ? srcNow : floor;
        FACC[6] = srcWas > floor ? srcWas : floor;
        FACC[7] = Math.pow(10, FACC[5] / 10);
        FACC[0] += FACC[7];
        if (!first && FACC[5] > FACC[6]) {
          FACC[1] += FACC[5] - FACC[6];
          if (FACC[5] - FACC[6] > FRESH_RISE_DB) FACC[2] += FACC[7] - Math.pow(10, FACC[6] / 10);
        }
      }
      this.levelDb[r] = toDb(FACC[0] / bins.length);
      if (name === 'note') {
        this.levelDb[r] = maxHps / 4;
      }
      this.odf[r] = FACC[1] / bins.length;
      this.fresh[r] = FACC[2] / bins.length;
    }
    this.prevRing[this.prevPos].set(db);
    this.prevPos = (this.prevPos + 1) % this.lag;
    if (this.prevCount < this.lag) this.prevCount++;
    this.hasPrev = true;

    const values = this.valsOut;
    const onsets = {} as Record<SourceName, OnsetState>;
    for (let r = 0; r < SOURCE_NAMES.length; r++) {
      const range = this.ranges[r];
      // Digital silence is not a floor. A file's lead-in, fed to the range,
      // pinned every source's floor at -200 dB for the rest of the song (it
      // only rises from levels near it), and the first 240 s of a shelf track
      // then read 0.95 on every source, all the time.
      if (!silent) {
        range.update(this.heard[r] ? Math.max(this.levelDb[r], range.ceiling - LEVEL_MAX_SPAN_DB) : this.levelDb[r], dt);
        if (range.floor < range.ceiling - LEVEL_MAX_SPAN_DB) range.floor = range.ceiling - LEVEL_MAX_SPAN_DB;
        this.heard[r] = 1;
      }
      const value = range.normalize(this.levelDb[r]);
      values[r] = value;

      const det = this.detectors[r];
      const odf = this.odf[r];
      let hit = false, strength = 0;
      if (det.candidate(time, odf, r === 0 ? first : waking, ODF_MIN_DB + ODF_NOISE_DB / Math.sqrt(this.regions[r].length)) && value >= PRESENCE && this.owns(r)) {
        if (hand) { det.swallow(); this.swallowed[SOURCE_NAMES[r]]++; } else {
          hit = true;
          strength = det.fire(time, odf);
        }
      }
      // A candidate the drum does not own leaves it armed: the next frame may
      // be the same hit seen properly (a kick landing with a snare can read as
      // the snare's body in its first sliver, and as a kick a frame later).
      onsets[SOURCE_NAMES[r]] = { hit, strength, at: det.at, last: det.last };
    }

    // Seeded with a non-Smi float so V8 allocates PACKED_DOUBLE_ELEMENTS once with no holey transition.
    let chroma = this.chromaNow;
    if (slow) {
      chroma = [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      this.chromaEar.push(db, this.hzPerBin, time, chroma);
      this.chromaNow = chroma;
    }
    const beat = this.pulseEar.update(db, this.hzPerBin, this.top, floor, time, onsets.kick, waking, hand);
    const l = this.levelDb;

    return {
      time,
      level: values[0], kick: values[1], bass: values[2], snare: values[3], hats: values[4],
      note: values[5], tonalLow: values[6], tonalMid: values[7], tonalHigh: values[8],
      bands: [values[9], values[10], values[11], values[12], values[13], values[14], values[15], values[16]],
      onsets,
      beat,
      db: [l[0], l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8], l[9], l[10], l[11], l[12], l[13], l[14], l[15], l[16]],
      pitch: this.pitch,
      pitchClass: this.pitchClass,
      pitchFine: this.pitchFine,
      pitchSettleS: 8 * this.intervalS * this.lag,
      chroma,
      brightness: this.brightness,
      timbre: this.timbre,
      complexity: this.complexity,
      spectrum: db.slice(0, this.top + 1),
      hzPerBin: this.hzPerBin,
      floor,
      silent,
    };
  }
}

/**
 * One dragged band's ear (PLAN 30a): hears `[loHz, hiHz]` against its own
 * recent range using the same `binsFor`, reference floor (`FLOOR_BELOW_REF_DB`),
 * silence gate (`SILENCE_DB`) and `AutoRange` (6 dB minimum span, 30 dB cap)
 * as the eight named bands in `AudioFeatures.update`, so a drag set to
 * `band5`'s edges reads identically to `band5`.
 */
export class BandRange {
  private readonly range = new AutoRange({ minSpan: LEVEL_MIN_SPAN_DB });
  private heard = false;
  private lastTime: number | null = null;
  // Scalar cache keys instead of a `${lo}|${hi}|${hzPerBin}|${top}` string so an active
  // dragged-band cord allocates nothing on steady-state frames (PLAN 53-13-1b).
  private hasBins = false;
  private lastLo = 0;
  private lastHi = 0;
  private lastHzPerBin = 0;
  private lastTop = 0;
  private bins: number[] = [];

  reset(): void {
    this.range.reset();
    this.heard = false;
    this.lastTime = null;
    this.hasBins = false;
    this.lastLo = 0;
    this.lastHi = 0;
    this.lastHzPerBin = 0;
    this.lastTop = 0;
    this.bins = [];
  }

  read(reading: AudioReading, band: readonly [number, number]): number {
    const lo = band[0];
    const hi = band[1];
    const spec = reading.spectrum;
    const hzPerBin = reading.hzPerBin;
    if (!spec || !hzPerBin || spec.length < 2) {
      return sourceValue(reading, bandForHz(Math.sqrt(Math.max(1, lo) * Math.max(1, hi))));
    }
    const top = spec.length - 1;
    if (!this.hasBins || lo !== this.lastLo || hi !== this.lastHi || hzPerBin !== this.lastHzPerBin || top !== this.lastTop) {
      this.hasBins = true;
      this.lastLo = lo;
      this.lastHi = hi;
      this.lastHzPerBin = hzPerBin;
      this.lastTop = top;
      this.bins = binsFor(band, hzPerBin, top);
    }
    const floor = reading.floor ?? (ABS_FLOOR_DB - FLOOR_BELOW_REF_DB);
    const bins = this.bins;
    let power = 0;
    for (let i = 0; i < bins.length; i++) {
      const s = spec[bins[i]];
      const now = s > floor ? s : floor;
      power += Math.pow(10, now / 10);
    }
    const levelDb = toDb(power / bins.length);
    const dt = this.lastTime === null ? 0 : Math.max(0, reading.time - this.lastTime);
    this.lastTime = reading.time;
    if (!reading.silent) {
      this.range.update(this.heard ? Math.max(levelDb, this.range.ceiling - LEVEL_MAX_SPAN_DB) : levelDb, dt);
      if (this.range.floor < this.range.ceiling - LEVEL_MAX_SPAN_DB) {
        this.range.floor = this.range.ceiling - LEVEL_MAX_SPAN_DB;
      }
      this.heard = true;
    }
    return this.range.normalize(levelDb);
  }
}

// ── Offline ───────────────────────────────────────────────────────────────

/**
 * A song's readings, one per video frame, from its mono samples.
 *
 * Frame i is at time i / fps and hears the analyser window that ends there,
 * exactly as the live show would at that moment: a hit at time t shows up on
 * the first frame after t, or the one after that when the first caught only a
 * sliver of it. As many frames as it takes to cover the audio,
 * ceil(duration · fps).
 *
 * Deterministic: the same samples, rate and fps give the same readings, to
 * the bit, on every run (`npm run bands` compares two).
 */
export function analysePcm(pcm: Float32Array, sampleRate: number, fps: number): AudioReading[] {
  const analyser = new AnalyserEmulator(sampleRate);
  const features = new AudioFeatures();
  const frames = Math.ceil((pcm.length * fps) / sampleRate);
  const readings: AudioReading[] = [];
  for (let i = 0; i < frames; i++) {
    const end = Math.round((i * sampleRate) / fps);
    const { bins, timeDomainData } = analyser.frame(pcm, end, 1 / fps);
    readings.push(features.update({ bins, timeDomainData, scale: 'db', sampleRate, fftSize: analyser.fftSize }, i / fps));
  }
  return readings;
}
