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
import { PulseEar } from './pulseEar.ts';
import { finePitchInto, subBinPitchInto } from './pitchFine.ts';
import { AnalyserEmulator } from './analyserEmulator.ts';
import { SortedWindow } from './slidingMedian.ts';
import { binsFor as binsForRange, fillDbAndPeak, LN10_10, maxHarmonicSum, MedianSpectrum15, RangeBank, RegionBinLayout } from './audioFeaturesBins.ts';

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
  /**
   * It came from a microphone or an audio interface, where what is heard
   * between songs is a stage and not silence (`bandStopped.ts`). Said by
   * whoever holds the stream: this class hears samples and cannot know.
   */
  live?: boolean;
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
const NOTE = SOURCE_NAMES.indexOf('note');
const TONAL_LOW = SOURCE_NAMES.indexOf('tonalLow');
const TONAL_HIGH = SOURCE_NAMES.indexOf('tonalHigh');
/** Region index of the low mids, which follow the named sources and bands. */
const LOW_MID = SOURCE_NAMES.length;

const BAND_START = SOUND_SOURCES.length;

// Pre-generalize OnsetState and packOnsets V8 field types before JIT compilation so hits never invalidate `update` or `PulseEar`.
const seedOnsetShape = (o: OnsetState): number => (o.hit ? o.strength + (o.at ?? 0) + o.last : 0);
const seedIdle: OnsetState = { hit: false, strength: 0, at: null, last: 0 };
const seedHit: OnsetState = { hit: true, strength: 0.5, at: 0.5, last: 0.5 };
if (seedOnsetShape(seedIdle) < 0 || seedOnsetShape(seedHit) < 0) throw new Error();
const seedPackedA = packOnsets(SOURCE_NAMES.map((_, i) => (i % 2 === 0 ? seedIdle : seedHit)));
const seedPackedB = packOnsets(SOURCE_NAMES.map((_, i) => (i % 2 === 0 ? seedHit : seedIdle)));
if (seedPackedA.kick.last < 0 || seedPackedB.level.last < 0) throw new Error();

// Raw-double scratch slots for `OnsetDetector` so V8 never boxes loop/method doubles (`npm run eargc`).
const DACC = new Float64Array(8);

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
  /**
   * The same second of flux kept in order, so the median and the MAD are
   * reads (PLAN 54i-3c). They were a copy of the ring and two partial sorts
   * of it a frame, and at the audio clock's 190 frames a second that was
   * about 40% of a hop's cost; see `slidingMedian.ts`.
   */
  private window = new SortedWindow();
  /** Raw-double state (0 threshold, 1 lastHit, 2 peak, 3 peakAt, 4 at, 5 last) so updates never box MutableHeapNumbers. */
  private readonly detF64 = new Float64Array([0, -Infinity, 0, 0, NaN, 0]);
  /** The threshold the last frame was held to; read by `npm run eargc`, which compares it to the sort's, to the bit, every frame. */
  get threshold(): number { return this.detF64[0]; }
  private armed = true;
  get at(): number | null { return Number.isNaN(this.detF64[4]) ? null : this.detF64[4]; }
  get last(): number { return this.detF64[5]; }
  /** Cached immutable non-hit state (`npm run eargc`); replaced only on `fire`/`reset`. */
  private idleState: OnsetState = { hit: false, strength: 0, at: null, last: 0 };

  idle(): OnsetState { return this.idleState; }

  reset(): void {
    this.head = 0; this.count = 0; this.window.clear();
    this.detF64[0] = 0;
    this.detF64[1] = -Infinity;
    this.detF64[2] = 0;
    this.detF64[3] = 0;
    this.detF64[4] = NaN;
    this.detF64[5] = 0;
    this.armed = true;
    this.idleState = { hit: false, strength: 0, at: null, last: 0 };
  }

  private grow(): void {
    const cap = this.history.length;
    const h = new Float64Array(cap * 2), t = new Float64Array(cap * 2);
    for (let i = 0; i < this.count; i++) {
      const at = (this.head + i) % cap;
      h[i] = this.history[at]; t[i] = this.historyAt[at];
    }
    this.history = h; this.historyAt = t;
    this.head = 0;
  }

  /** Is this frame a candidate hit? Also records its flux in the history. */
  candidate(time: number, odf: number, first: boolean, minimum: number): boolean {
    DACC[0] = time;
    DACC[1] = odf;
    DACC[2] = minimum;
    return this.candidateFrom(DACC, 0, DACC, 1, DACC, 2, first);
  }

  /** Same as `candidate`, reading `time`, `odf` and `minimum` from typed arrays to avoid boxing floats across calls. */
  candidateFrom(
    timeArr: Float64Array,
    timeIdx: number,
    odfArr: Float64Array,
    odfIdx: number,
    minArr: Float64Array,
    minIdx: number,
    first: boolean,
  ): boolean {
    const acc = DACC;
    acc[0] = timeArr[timeIdx];
    acc[1] = odfArr[odfIdx];
    acc[3] = minArr[minIdx]; // threshold
    if (this.count > 0) {
      this.window.medianAndMadInto(acc, 4, 5);
      acc[3] += acc[4] + ODF_K * acc[5];
    }
    this.detF64[0] = acc[3];
    if (this.count === this.history.length) this.grow();
    const size = this.history.length;
    const tail = (this.head + this.count) % size;
    this.history[tail] = acc[1]; this.historyAt[tail] = acc[0];
    this.count++;
    this.window.insertFrom(acc, 1);
    while (acc[0] - this.historyAt[this.head] > ODF_WINDOW_S) {
      this.window.removeFrom(this.history, this.head);
      this.head = (this.head + 1) % size; this.count--;
    }
    if (acc[1] <= acc[3]) this.armed = true;
    return !first && this.armed && acc[1] > acc[3] && acc[0] - this.detF64[1] >= REFRACTORY_S;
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
    return this.fireVal(time, odf, true);
  }

  /** Same as `fire`, reading `time` and `odf` from typed arrays and writing strength into `out[outIdx]`. */
  fireTo(timeArr: Float64Array, timeIdx: number, odfArr: Float64Array, odfIdx: number, out: Float64Array, outIdx: number, keepIdle = true): void {
    out[outIdx] = this.fireVal(timeArr[timeIdx], odfArr[odfIdx], keepIdle);
  }

  /** Same as `fire`, reading `time` and `odf` from typed arrays and returning the hit `OnsetState`. */
  fireFrom(timeArr: Float64Array, timeIdx: number, odfArr: Float64Array, odfIdx: number): OnsetState {
    const t = timeArr[timeIdx];
    const last = this.fireVal(t, odfArr[odfIdx], true);
    return { hit: true, strength: last, at: t, last };
  }

  private fireVal(time: number, odf: number, keepIdle: boolean): number {
    const df = this.detF64;
    this.armed = false;
    df[1] = time;
    df[4] = time;
    const dec = df[2] * Math.exp(-(time - df[3]) / STRENGTH_FALL_S);
    const pk = odf > dec ? odf : dec;
    df[2] = pk;
    df[3] = time;
    const last = pk > 0 ? odf / pk : 1;
    df[5] = last;
    if (keepIdle) this.idleState = { hit: false, strength: 0, at: time, last };
    return last;
  }
}

// Raw-double accumulators so V8 never boxes loop doubles into HeapNumbers (`npm run eargc`, see pulseEar.ts).
// Slots: 0 time, 1 peak, 2 scratch, 3 powFloor, 4 acc, 5 acc, 6 acc, 7 brightness, 8 dt, 9 floor, 10 maxHps, 11 lowUnderRef, 12 timbre, 13 hzPerBin, 14 silenceDb
const FACC = new Float64Array(15);
const HPS_OUT = new Float64Array(2);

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
  private lastSampleRate = 0;
  private lastFftSize = 0;
  private lastCount = -1;
  private binLayout: RegionBinLayout | null = null;
  private medianSpec: MedianSpectrum15 | null = null;
  private top = 1;
  private db = new Float64Array(0);
  private specOut = new Float64Array(0);
  /** Whether a previous frame has been stored in `binLayout.prevRing`. */
  private hasPrev = false;
  /** How many frames back flux looks, and how often the slow parts run (`AudioFeaturesOptions.lag`). */
  readonly lag: number;
  private calls = 0;
  // Raw-double scalars (0 ref, 1 prevPeak, 2 lastTime, 3 intervalS, 4 maxHps, 5 pitch, 6 pitchFine, 7 brightness, 8 timbre, 9 complexity, 10 pitchSettleS, 11 hzPerBin)
  private readonly stateF64 = new Float64Array([ABS_FLOOR_DB, ABS_FLOOR_DB, NaN, 0, -Infinity, 0, 0, 0, 0, 0, 0, 1]);
  private chromaNow: number[] = [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private levelDb = new Float64Array(0);
  private odf = new Float64Array(0);
  /** New power per bin (linear) this frame, per region. */
  private fresh = new Float64Array(0);
  private readonly valsOut = new Float64Array(SOURCE_NAMES.length);
  private readonly bandsBuf: number[] = new Array(BAND_COUNT).fill(0);
  private readonly dbBuf: number[] = new Array(SOURCE_NAMES.length).fill(ABS_FLOOR_DB);
  private readonly onsetOut: OnsetState[] = new Array(SOURCE_NAMES.length);
  private idleOnsets: Record<SourceName, OnsetState>;
  private lastHadHit = false;
  private hzPerBinBoxed = 1;
  private pitchSettleSBoxed = 0;
  /** Whether each range has had its first (seeding) value; its ceiling means nothing before. */
  private readonly heard = new Uint8Array(SOURCE_NAMES.length);
  private readonly rangeBank = new RangeBank(SOURCE_NAMES.length, LEVEL_MIN_SPAN_DB, LEVEL_MAX_SPAN_DB);
  private readonly detectors = SOURCE_NAMES.map(() => new OnsetDetector());

  /** The fifteen-frame median of each bin (`MedianSpectrum15`); the frame reuses it. */
  private hDb = new Float64Array(0);

  private readonly chromaEar = new ChromaEar();
  /** The beat where there is no kick drum to carry it (`pulseEar.ts`). */
  private readonly pulseEar: PulseEar;

  constructor(options: AudioFeaturesOptions = {}) {
    this.lag = Math.max(1, Math.round(options.lag ?? 1));
    this.pulseEar = new PulseEar(new OnsetDetector(), this.lag);
    for (let r = 0; r < SOURCE_NAMES.length; r++) this.onsetOut[r] = this.detectors[r].idle();
    this.idleOnsets = packOnsets(this.onsetOut);
  }
  get pitch(): number { return this.stateF64[5]; }
  pitchClass = 0;
  get pitchFine(): number { return this.stateF64[6]; }
  get brightness(): number { return this.stateF64[7]; }
  get timbre(): number { return this.stateF64[8]; }
  get complexity(): number { return this.stateF64[9]; }

  reset(): void {
    this.hasPrev = false;
    this.binLayout?.resetPrev();
    this.calls = 0;
    this.stateF64[0] = ABS_FLOOR_DB;
    this.stateF64[1] = ABS_FLOOR_DB;
    this.stateF64[2] = NaN;
    this.stateF64[3] = 0;
    this.stateF64[4] = -Infinity;
    this.stateF64[5] = 0;
    this.stateF64[6] = 0;
    this.stateF64[7] = 0;
    this.stateF64[8] = 0;
    this.stateF64[9] = 0;
    this.stateF64[10] = 0;
    this.pitchSettleSBoxed = 0;
    this.chromaNow = [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this.fresh.fill(0);
    this.rangeBank.reset();
    this.heard.fill(0);
    this.detectors.forEach(d => d.reset());
    for (let r = 0; r < SOURCE_NAMES.length; r++) this.onsetOut[r] = this.detectors[r].idle();
    this.idleOnsets = packOnsets(this.onsetOut);
    this.lastHadHit = false;
    this.medianSpec?.reset(this.hDb);
    this.chromaEar.reset();
    this.pulseEar.reset();
    this.pitchClass = 0;
  }

  private layout(sampleRate: number, fftSize: number, count: number): void {
    if (sampleRate === this.lastSampleRate && fftSize === this.lastFftSize && count === this.lastCount) return;
    this.lastSampleRate = sampleRate;
    this.lastFftSize = fftSize;
    this.lastCount = count;
    const hz = sampleRate / fftSize;
    this.stateF64[11] = hz;
    this.hzPerBinBoxed = hz;
    const top = count - 1;
    this.top = Math.max(1, Math.min(top, Math.floor(BAND_HIGH_HZ / hz)));
    const regions = [
      ...SOUND_SOURCES.map(s => { const [lo, hi] = SOURCE_RANGES[s]; return binsForRange(lo, hi, hz, top, MIN_BINS); }),
      ...BAND_SOURCES.map((_, i) => binsForRange(BAND_EDGES_HZ[i], BAND_EDGES_HZ[i + 1], hz, top, MIN_BINS)),
      binsForRange(LOW_MIDS[0], LOW_MIDS[1], hz, top, MIN_BINS),
    ];
    this.binLayout = new RegionBinLayout(
      regions,
      SOURCE_NAMES.length,
      TONAL_LOW,
      TONAL_HIGH,
      NOTE,
      LOW_MID,
      ODF_MIN_DB,
      ODF_NOISE_DB,
      KICK,
      SNARE,
      HATS,
      REF_FALL_DB_PER_S,
      FLOOR_BELOW_REF_DB,
      LOW_UNDER_REF_DB,
      FRESH_RISE_DB,
      this.lag,
      count,
    );
    const R = regions.length;
    this.rangeBank.reset();
    this.heard.fill(0);
    this.db = new Float64Array(count);
    this.specOut = new Float64Array(this.top + 1);
    this.levelDb = new Float64Array(R);
    this.odf = new Float64Array(R);
    this.fresh = new Float64Array(R);
    this.binLayout.bindRange(
      this.rangeBank,
      this.heard,
      this.valsOut,
      this.bandsBuf,
      this.dbBuf,
      this.levelDb,
      this.odf,
      this.fresh,
      LOW_MID,
      BAND_START,
    );
    const hLen = Math.max(this.top, this.binLayout.maxBin) + 1;
    this.hDb = new Float64Array(hLen).fill(ABS_FLOOR_DB);
    this.medianSpec = new MedianSpectrum15(hLen, ABS_FLOOR_DB);
    this.hasPrev = false;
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
    const acc = FACC;
    const st = this.stateF64;
    acc[0] = time;

    const db = this.db;
    const specOut = this.specOut;
    const top = this.top;
    if (frame.scale === 'db') {
      const bins = frame.bins;
      acc[4] = ABS_FLOOR_DB;
      for (let k = 0; k < n; k++) {
        acc[5] = bins[k];
        if (acc[5] > ABS_FLOOR_DB && acc[5] < Infinity) acc[6] = acc[5];
        else acc[6] = ABS_FLOOR_DB;
        db[k] = acc[6];
        if (k <= top) {
          specOut[k] = acc[6];
          if (k >= 1 && acc[6] > acc[4]) acc[4] = acc[6];
        }
      }
    } else {
      acc[4] = this.fillScaledDb(frame, n, top, db, specOut);
    }
    acc[1] = acc[4]; // peak
    const silent = acc[1] < SILENCE_DB;

    this.updateSlow(frame.timeDomainData, silent);

    const first = !this.hasPrev;
    const waking = first || st[1] < SILENCE_DB;
    const binLayout = this.binLayout!;
    binLayout.stepRegions(db, this.hDb, this.medianSpec!.hPowRaw, st, acc, top, silent, first);
    this.hasPrev = true;

    const onsets = this.stepOnsets(binLayout.minOdf, first, waking, hand);
    const beat = this.pulseEar.updateFrom(db, top, acc, 13, 9, 0, onsets.kick, waking, hand);
    if (st[10] !== this.pitchSettleSBoxed) this.pitchSettleSBoxed = st[10];
    const values = this.valsOut;

    return {
      time,
      level: values[0], kick: values[1], bass: values[2], snare: values[3], hats: values[4],
      note: values[5], tonalLow: values[6], tonalMid: values[7], tonalHigh: values[8],
      bands: this.bandsBuf,
      onsets,
      beat,
      db: this.dbBuf.slice(),
      pitch: st[5],
      pitchClass: this.pitchClass,
      pitchFine: st[6],
      pitchSettleS: this.pitchSettleSBoxed,
      chroma: this.chromaNow,
      brightness: st[7],
      timbre: st[8],
      complexity: st[9],
      spectrum: specOut,
      hzPerBin: this.hzPerBinBoxed,
      floor: acc[9],
      silent,
    };
  }

  private fillScaledDb(frame: SpectrumFrame, n: number, top: number, db: Float64Array, specOut: Float64Array): number {
    return fillDbAndPeak(frame.bins, frame.scale, frame.minDb ?? -100, frame.maxDb ?? -30, n, top, ABS_FLOOR_DB, db, specOut);
  }

  private updateSlow(
    td: ArrayLike<number> | undefined,
    silent: boolean,
  ): void {
    if (this.calls++ % this.lag !== 0) return;
    const acc = FACC;
    const st = this.stateF64;
    const db = this.db;
    const top = this.top;
    const hDb = this.hDb;
    this.medianSpec!.update(db, hDb);

    if (td && td.length > 1) {
      let zcr = 0, prevPos = td[0] >= 128;
      for (let i = 1; i < td.length; i++) {
        const currPos = td[i] >= 128;
        if (currPos !== prevPos) { zcr++; prevPos = currPos; }
      }
      acc[2] = zcr / (td.length - 1);
      if (this.hasPrev) st[9] = st[9] + (acc[2] - st[9]) * 0.15;
      else st[9] = acc[2];
    } else {
      st[9] = 0;
    }

    this.stepSlowPitch(silent);
    this.chromaEar.pushFrom(db, st, 11, acc, 0, this.chromaNow);
  }

  private stepSlowPitch(silent: boolean): void {
    const acc = FACC;
    const st = this.stateF64;
    const top = this.top;
    const hDb = this.hDb;
    const minHpsBin = Math.max(1, Math.floor(55 / st[11]));
    const maxHpsBin = Math.min(top, Math.ceil(1000 / st[11]));
    maxHarmonicSum(hDb, top, minHpsBin, maxHpsBin, HPS_OUT);
    st[4] = HPS_OUT[0];
    const bestBin = HPS_OUT[1];
    if (!silent && bestBin >= 1 && st[4] > -Infinity) {
      acc[13] = st[11];
      acc[14] = SILENCE_DB;
      subBinPitchInto(hDb, top, acc, 13, 14, st, 5);
      this.pitchClass = st[5] > 0 ? ((Math.round(st[5]) % 12) + 12) % 12 : 0;
      finePitchInto(hDb, top, st, 11, maxHpsBin, st, 6);
    } else {
      st[5] = 0;
      this.pitchClass = 0;
      st[6] = 0;
    }
  }

  private stepOnsets(minOdf: Float64Array, first: boolean, waking: boolean, hand: boolean): Record<SourceName, OnsetState> {
    const acc = FACC;
    const values = this.valsOut;
    const levelDb = this.levelDb;
    const odf = this.odf;
    const fresh = this.fresh;
    const onsetOut = this.onsetOut;
    const detectors = this.detectors;
    let anyHit = false;
    for (let r = 0; r < SOURCE_NAMES.length; r++) {
      const det = detectors[r];
      if (det.candidateFrom(acc, 0, odf, r, minOdf, r, r === 0 ? first : waking)
        && values[r] >= PRESENCE
        && ownsSource(r, fresh, levelDb, acc, 11)) {
        if (hand) {
          det.swallow();
          this.swallowed[SOURCE_NAMES[r]]++;
          onsetOut[r] = det.idle();
        } else {
          onsetOut[r] = det.fireFrom(acc, 0, odf, r);
          anyHit = true;
        }
      } else {
        onsetOut[r] = det.idle();
      }
    }

    if (anyHit) {
      this.lastHadHit = true;
      return packOnsets(onsetOut);
    }
    if (this.lastHadHit) {
      this.lastHadHit = false;
      this.idleOnsets = packOnsets(onsetOut);
    }
    return this.idleOnsets;
  }
}

function ownsSource(r: number, fresh: Float64Array, levelDb: Float64Array, acc: Float64Array, lowIdx: number): boolean {
  if (r === KICK) return 10 * Math.log10(fresh[KICK] + 1e-30) - 10 * Math.log10(fresh[LOW_MID] + 1e-30) >= KICK_TILT_DB && levelDb[KICK] >= acc[lowIdx];
  if (r === BASS) return levelDb[BASS] >= acc[lowIdx];
  if (r === SNARE) return 10 * Math.log10(fresh[HATS] + 1e-30) - 10 * Math.log10(fresh[SNARE] + 1e-30) < HAT_TILT_DB;
  if (r === HATS) return 10 * Math.log10(fresh[HATS] + 1e-30) - 10 * Math.log10(fresh[SNARE] + 1e-30) >= HAT_TILT_DB;
  return true;
}

function packOnsets(onsetOut: OnsetState[]): Record<SourceName, OnsetState> {
  return {
    level: onsetOut[0], kick: onsetOut[1], bass: onsetOut[2], snare: onsetOut[3], hats: onsetOut[4],
    note: onsetOut[5], tonalLow: onsetOut[6], tonalMid: onsetOut[7], tonalHigh: onsetOut[8],
    band1: onsetOut[9], band2: onsetOut[10], band3: onsetOut[11], band4: onsetOut[12],
    band5: onsetOut[13], band6: onsetOut[14], band7: onsetOut[15], band8: onsetOut[16],
  };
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
      this.bins = binsForRange(lo, hi, hzPerBin, top, MIN_BINS);
    }
    const floor = reading.floor ?? (ABS_FLOOR_DB - FLOOR_BELOW_REF_DB);
    const powFloor = Math.exp(floor * LN10_10);
    const bins = this.bins;
    let power = 0;
    for (let i = 0; i < bins.length; i++) {
      const s = spec[bins[i]];
      power += s > floor ? Math.exp(s * LN10_10) : powFloor;
    }
    const levelDb = 10 * Math.log10(power / bins.length + 1e-30);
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
    const reading = features.update({ bins, timeDomainData, scale: 'db', sampleRate, fftSize: analyser.fftSize }, i / fps);
    reading.bands = reading.bands.slice();
    reading.chroma = reading.chroma.slice();
    if (reading.spectrum) reading.spectrum = reading.spectrum.slice();
    readings.push(reading);
  }
  return readings;
}
