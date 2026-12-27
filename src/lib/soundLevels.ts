/**
 * The show's first ear, as arithmetic: volume, bass, mid, treble, energy,
 * brightness and complexity, from one analyser frame.
 *
 * These are the numbers the plate has always been played by (sound drive, the
 * beat clock's kick, the sound mappings, the tempo pace), and until a song
 * could be rendered they only existed inside `useAudioAnalyzer`'s animation
 * frame, reading a live AnalyserNode. A render (PLAN.md §6) has to hand the
 * plate the *same* numbers from the song file, or the film reacts to a
 * different song from the one the show hears: a bass that reads 60 live and
 * 45 offline is a beat clock that locks live and never locks in the render.
 *
 * So the arithmetic moved here, unchanged, and both paths call it:
 *
 *   - live, the hook reads the node's float spectrum, its byte spectrum and
 *     its byte waveform, exactly as before, and hands them over;
 *   - offline, `songAudioTrack` (lib/songTrack.ts) builds the same three
 *     arrays from the song's samples with the analyser's own conversions
 *     (the Web Audio spec's, written out below) and hands them over.
 *
 * Nothing in here reads a clock, the DOM or a random number, so it runs in
 * node, where `npm run render` checks that the offline track is the same
 * bytes twice and that 30 and 60 fps agree about when things happen.
 *
 * The order matters and is the hook's: the float spectrum is read first and
 * fits the room (which moves the byte window), and only then are the bytes
 * read, through the window the room just set. The class keeps that order by
 * having two steps, `calibrate` and `levels`, and the room's gate from the
 * first is what the second multiplies by.
 */
import { AutoRange, RoomTracker, type RoomCalibration } from './audioCalibration.ts';

/** The trims a person sets on the Sound panel; read every frame, never baked in. */
export interface LevelParams {
  sensitivity: number;
  bassBoost: number;
  autoCalibrate: boolean;
}

/** One frame's readings before the per-feature smoothing. */
export interface RawLevels {
  volume: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  spectralCentroid: number;
  timbre: number;
  complexity: number;
  /** How loud this passage of the music is against its loud passages, as an amplitude, 0 to 1 (`Passage`). */
  passage: number;
  calibration: RoomCalibration | null;
}

/**
 * Per-feature smoothing factors, per analyser frame at the live rate.
 * Lower = smoother / more latent.  Higher = snappier / more jittery.
 * Bass needs to be snappy for kick detection; treble can be smoother.
 */
export const LEVEL_SMOOTHING = {
  volume:     0.25,
  bass:       0.35,   // the fall only: the bass rises at once (smoothLevels)
  mid:        0.20,
  treble:     0.15,
  energy:     0.30,
  centroid:   0.12,
  timbre:     0.12,
  complexity: 0.10,
} as const;

/**
 * Trim applied on top of auto-calibrated levels. The sensitivity slider runs
 * 0.1..3.0 and defaults to 0.4, so this maps that default onto unity gain:
 * calibration does the work of finding the room, and the slider stays a trim
 * either side of it rather than a control the listener has to get right.
 */
export const calibratedTrim = (sensitivity: number) => 0.5 + sensitivity * 1.25;

/**
 * The room tracker and the per-feature ranges for one audio stream: the live
 * hook keeps one per audio context, a render makes a fresh one per song.
 */
export class SoundLevels {
  private readonly room = new RoomTracker();
  private readonly ranges = {
    volume: new AutoRange({ minSpan: 3 }),
    bass:   new AutoRange({ minSpan: 4, ceilFall: 8 }),   // fast, for kicks
    mid:    new AutoRange({ minSpan: 3 }),
    treble: new AutoRange({ minSpan: 2.5 }),
    energy: new AutoRange({ minSpan: 0.02 }),
    timbre: new AutoRange({ minSpan: 4, floorRise: 40, ceilFall: 25 }),
  };
  private readonly passage = new Passage();
  private calibration: RoomCalibration | null = null;
  private readonly bassEnd: number;
  private readonly midEnd: number;

  readonly binCount: number;

  constructor(sampleRate: number, binCount: number) {
    this.binCount = binCount;
    // Pre-compute frequency-bin boundaries based on actual Hz thresholds.
    // sampleRate is typically 44100 or 48000.
    const nyquist = sampleRate / 2;
    const hzPerBin = nyquist / binCount;
    // Perceptually meaningful ranges:
    //   Sub-bass + bass : 20–250 Hz
    //   Mid             : 250–4 000 Hz
    //   Treble          : 4 000–nyquist
    this.bassEnd = Math.min(binCount, Math.ceil(250 / hzPerBin));
    this.midEnd = Math.min(binCount, Math.ceil(4000 / hzPerBin));
  }

  /**
   * Fit the analyser's window to the room, from this frame's float spectrum
   * (dB). Returns the window the byte spectrum is to be read through: the
   * room's when calibrating, the AnalyserNode's defaults when not. Do this
   * before reading the byte data so the spectrum this frame is already
   * scaled to the space the app is listening in.
   */
  calibrate(floatDb: ArrayLike<number>, dt: number, autoCalibrate: boolean): { minDb: number; maxDb: number } {
    if (!autoCalibrate) {
      this.calibration = null;
      return { minDb: -100, maxDb: -30 };
    }
    let peakDb = -Infinity;
    for (let i = 0; i < this.binCount; i++) if (floatDb[i] > peakDb) peakDb = floatDb[i];
    this.calibration = this.room.update(peakDb, dt);
    return { minDb: this.room.minDb, maxDb: this.room.maxDb };
  }

  /** This frame's levels, from the byte spectrum and byte waveform read through `calibrate`'s window. */
  levels(frequencyData: ArrayLike<number>, timeDomainData: ArrayLike<number>, dt: number, p: LevelParams): RawLevels {
    const { binCount, bassEnd, midEnd, ranges } = this;
    const sens = p.sensitivity, bBoost = p.bassBoost, autoCal = p.autoCalibrate;
    const calibration = this.calibration;

    // ── Raw band levels ───────────────────────────────────────
    let sum = 0;
    for (let i = 0; i < binCount; i++) sum += frequencyData[i];
    const rawVolume = (sum / binCount / 255) * 100;

    let bassSum = 0;
    for (let i = 0; i < bassEnd; i++) bassSum += frequencyData[i];
    const rawBass = (bassSum / bassEnd / 255) * 100;

    let midSum = 0;
    const midBins = midEnd - bassEnd;
    for (let i = bassEnd; i < midEnd; i++) midSum += frequencyData[i];
    const rawMid = (midSum / midBins / 255) * 100;

    let trebleSum = 0;
    const trebleBins = binCount - midEnd;
    for (let i = midEnd; i < binCount; i++) trebleSum += frequencyData[i];
    const rawTreble = (trebleSum / trebleBins / 255) * 100;

    // ── Energy (RMS of waveform) ──────────────────────────────
    let energySum = 0;
    for (let i = 0; i < binCount; i++) {
      const n = (timeDomainData[i] - 128) / 128;
      energySum += n * n;
    }
    const rawEnergy = Math.sqrt(energySum / binCount);
    // Before any range or trim: the passage is the sound's own amplitude.
    const passage = this.passage.update(rawEnergy, dt);

    // ── Map each band onto its own learned range ──────────────
    // A band is reported as where it sits between its quietest and its
    // loudest in *this* room, so a distant mic and a mic on the speaker
    // both drive the visuals across their whole travel. The ceiling maps
    // to 85 rather than 100, leaving headroom for a genuine peak.
    let volume: number, bass: number, mid: number, treble: number, energy: number;
    if (autoCal) {
      const trim = calibratedTrim(sens);
      const gate = calibration?.gate ?? 0;
      ranges.volume.update(rawVolume, dt);
      ranges.bass.update(rawBass, dt);
      ranges.mid.update(rawMid, dt);
      ranges.treble.update(rawTreble, dt);
      ranges.energy.update(rawEnergy, dt);
      volume = ranges.volume.normalize(rawVolume) * 85 * trim * gate;
      bass   = ranges.bass.normalize(rawBass) * 85 * trim * bBoost * gate;
      mid    = ranges.mid.normalize(rawMid) * 85 * trim * gate;
      treble = ranges.treble.normalize(rawTreble) * 85 * trim * gate;
      energy = ranges.energy.normalize(rawEnergy) * 0.85 * trim * gate;
    } else {
      volume = rawVolume * sens;
      bass   = rawBass * sens * bBoost;
      mid    = rawMid * sens;
      treble = rawTreble * sens;
      energy = rawEnergy;
    }

    // ── Spectral centroid (brightness) ────────────────────────
    // Weight by magnitude² for better perceptual accuracy.
    let specNum = 0;
    let specDen = 0;
    for (let i = 0; i < binCount; i++) {
      const mag2 = frequencyData[i] * frequencyData[i];
      specNum += mag2 * i;
      specDen += mag2;
    }
    const spectralCentroid = specDen === 0 ? 0 : specNum / specDen;
    const rawTimbre = (spectralCentroid / binCount) * 100;
    let timbre: number;
    if (autoCal) {
      // Brightness lives in a narrow band for any given source; stretching
      // it over its own observed range is what makes timbre mappings read.
      ranges.timbre.update(rawTimbre, dt);
      timbre = ranges.timbre.normalize(rawTimbre) * 85 * calibratedTrim(sens);
    } else {
      timbre = rawTimbre * sens;
    }

    // ── Complexity (zero-crossing rate) ───────────────────────
    let zeroCrossings = 0;
    for (let i = 1; i < binCount; i++) {
      const prev = timeDomainData[i - 1] - 128;
      const curr = timeDomainData[i] - 128;
      if ((prev >= 0 && curr < 0) || (prev < 0 && curr >= 0)) zeroCrossings++;
    }
    // Read on a scale of a hundred like every other feature, but the rate
    // itself is a few percent: twice the dominant frequency over the sample
    // rate, 2% for a 500 Hz line and about 10% for hi-hats, snares and
    // distortion. Taken raw, every mapping to it moved about two percent of
    // its travel, and eight of the looks' sound mappings (Boiling Point's
    // pour and Acid Trip's colour among them) did nothing at all. So about
    // seven percent is the top, where the band's median reads a quarter of
    // the travel, near the other features. It is not ranged against the
    // room like the levels: it is a property of the sound rather than of
    // how loud it is here, and a range learned from it rides its transients
    // and reads nearly zero between them.
    const zcr = (zeroCrossings / (binCount - 1)) * 100;
    const complexity = Math.min(100, zcr * 15) * (autoCal ? calibratedTrim(sens) : sens);

    return { volume, bass, mid, treble, energy, spectralCentroid, timbre, complexity, passage, calibration };
  }
}

/*
  How loud this passage is, against the song's loud passages, as a sound's
  amplitude: near 1 in the groove (0.88 to 0.97 measured: the reference rides
  the groove's louder bars, so its quieter ones read a little under), about
  0.4 in a breakdown 8 dB down.

  What was reported (the showreel, PLAN 28d): on 28 of 41 looks the plate
  moved more in a song's quiet breakdown than in the groove around it. A real
  show goes quiet with the band. The cause was not one place but the shape
  of the whole ear. Every level above is a decibel reading ranged against its
  own floor and ceiling, which is right for a microphone in an unknown room
  and wrong across a song's sections: a bass 8 dB down still swings between
  kick and gap over as many decibels as it did, so it reads as wide a swing
  as the groove did. And the ceiling falls back in 8 to 18 seconds, so a
  sixteen-second breakdown is turned back up before it ends. Measured on the
  showreel's minute (Funkorama from 78 s, `npm run breakdown` holds the
  same shape on a synthetic song), the band levels fell only to 0.6 to 0.76
  of the groove's in the breakdown while the song's amplitude fell to 0.4.

  A hand on a dish answers the sound's pressure, which is an amplitude, not
  its decibels: a band playing at 0.4 of its pressure is a hand pushing at
  0.4. So this is the one reading the music's hands are scaled by
  (LiquidVisualizer: the pours, the bursts and the bass's press). It is the
  waveform's RMS, which is an amplitude already, over about a bar (`HEARD_S`),
  against the loud level the song has held (`REF_RISE_S`, `REF_FALL_S`). It
  is left out of the levels themselves, which the beat clock, the sound
  mappings and the meters read and which should keep fitting the room.

  Why a minute-scale reference and not the ceilings' own seconds. A section
  of a song lasts 8 to 32 bars, 15 to 60 seconds; a reference that forgot
  the groove in ten would make every breakdown the new normal halfway
  through, which is what the ceilings above did. Forty-five seconds keeps a
  sixteen-second breakdown at 0.45 of the groove at its end. The price is a
  listener turning the music down 10 dB: the plate calms with it and takes
  a minute or two to learn the new level (measured, `npm run breakdown`:
  0.54 a minute on, 0.78 two, 0.91 three). That is the show following the
  volume knob, which is fair. The same holds live between songs: a render
  starts fresh with each song, but the live ear keeps one reference for its
  audio context, so a track mastered 10 dB quieter than the one before plays
  its first minute or two with gentler hands (PLAN 28e-2: forget the
  reference when a song ends, from the song-change clock).
*/
/** Seconds of sound the passage's loudness is heard over: about a bar at 120 bpm. */
export const HEARD_S = 2;
/** Seconds for the reference to rise to a louder passage: a few bars, so one loud bar is not the song's level. */
export const REF_RISE_S = 3;
/** Seconds for the reference to fall to a quieter one: a section and more, so a breakdown stays quiet. */
export const REF_FALL_S = 45;
/** A power under this (the waveform's RMS 0.003, -50 dBFS, under the bytes' rounding) is nothing heard yet. */
const HEARD_FLOOR = 1e-5;

export class Passage {
  /** The mean power over `HEARD_S`, and the loud level the song has held, as the waveform's mean square. */
  private power = 0;
  private reference = 0;

  /** Feed the waveform's RMS (0 to 1) every frame; returns this passage's amplitude against the reference, 0 to 1. */
  update(rms: number, dt: number): number {
    const p = Number.isFinite(rms) ? rms * rms : 0;
    const step = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
    this.power += (p - this.power) * (1 - Math.exp(-step / HEARD_S));
    const tau = this.power > this.reference ? REF_RISE_S : REF_FALL_S;
    this.reference += (this.power - this.reference) * (1 - Math.exp(-step / tau));
    return this.read();
  }

  /**
   * 1 until something has been heard, so a stream's first frames and a
   * silent room pass the music's hands as they were (the volume gate and the
   * room's gate close them in silence, as before); then the amplitude ratio.
   * The reference rises slower than the passage, so a song's first bars read
   * 1, not more, and a louder bar than the song has held is 1 too: the hands
   * are never pushed past what the look set.
   */
  read(): number {
    if (!(this.reference > HEARD_FLOOR)) return 1;
    return Math.min(1, Math.sqrt(Math.max(0, this.power) / this.reference));
  }

}

/**
 * How hard the music's hands push this frame: Sound Drive over its 0.45 "1×",
 * times the passage (an absent one is 1, the plate as it was). One function
 * so the plate and `npm run breakdown` scale the same hands.
 */
export function musicHands(audioImpact: number | undefined, passage: number | undefined): number {
  const impact = Number.isFinite(audioImpact) ? (audioImpact as number) : 0.45;
  const g = Number.isFinite(passage) ? Math.max(0, Math.min(1, passage as number)) : 1;
  return (impact / 0.45) * g;
}

/*
  Why the bass rises at once and only falls smoothed (PLAN 57-16, 2026-12-11).

  What was asked: the owner, watching the looks ride a dance track, wanted the
  liquid to lock tighter to the kicks and answer them harder. What was
  measured: the music films of 57-12 (MacBook Pro, Raving Energy at 122 bpm,
  768², the plate's motion at 30 frames a second folded on the song's kicks)
  put the plate's answer one frame after the kick on every look, the soonest a
  30 fps film can show it, but weak: on the shipped looks the frame after a
  kick moved 1.4 times the plate's median motion on Classic and Splodascope,
  2.0 on Night Sea, 3.4 on Galaxy. The timing was not the gap; the size and
  the sharpness of the stroke were.

  Every look that rides the beat does it with the press (lib/squish.ts
  BassPress, the area press of lib/areaCords.ts): a palm on the glass that
  follows this level. The flow a pressed glass makes is the squeeze film's,
  Reynolds' and Stefan's, at r/(2h) times dh/dt: the rate the glass comes
  down, not how far. And this level rose through the same one-pole smoothing
  it falls through, 0.35 a frame (a 39 ms time constant at 60), on top of the
  AnalyserNode's own 0.6 (33 ms). Through both, a kick that arrives in a few
  milliseconds brought the glass down over five frames: on the simulated band
  (`npm run beatstroke`, the render's ear at 60 fps) 0.61 of the down-stroke
  fell in the 50 ms after the kick, and its fastest frame was 0.18 of the
  stroke. Spread over 100 ms, the squeeze film's push was spread with it,
  and a palm that slides down reads to the eye as a drift, not a hit: the
  transient channels that give a motion its moment answer its onset, its
  acceleration, and a ramp has none.

  So the level takes a louder reading at once and only falls at the old pace.
  The kick's attack is real and short (the beater's few milliseconds, then
  the analyser's 21 ms window and its 0.6); the fall is where the smoothing
  earns its keep, holding the frame-to-frame scatter of a held bass note off
  the glass and letting it up as the kick's tail dies. With it 0.95 of the
  down-stroke falls in those 50 ms, its fastest frame 2.6 times as fast at
  60 fps and 1.45 times at 30 (a render's frame already spans two), the
  stroke's size and the let-up the same. A level falling twice as slowly as
  it rises is a peak follower, the envelope a compressor's side chain reads
  for the same reason: an attack that does not lag, a release that does not
  pump on every cycle of a bass note.

  It changes the rise of everything that reads the bass level (the press,
  the heat on the density route, the drone, the camera), each of which
  wanted the kick's moment; the beat clock and the hits read the onsets
  (audioFeatures.ts), not this, and are as they were. Rising is taken whole
  at any frame rate, so a render at 30 and the show at 60 rise on the same
  reading, as `npm run render` asks of the kicks.
*/
/** The smoothed fields, as `AudioData` carries them. */
export type SmoothedLevels = Omit<RawLevels, 'calibration' | 'passage'> & { passage?: number };

/**
 * The per-feature exponential smoothing, one frame's worth.
 *
 * `frames` is how many live frames this one stands for: 1 live (the hook
 * smooths once per animation frame, and has since the start), and 60/fps in
 * a render, so a render at 30 fps smooths over the same stretch of *time* as
 * the show does at 60 rather than over the same number of frames, which
 * would make its bass twice as slow to rise. At `frames = 1` the factor is
 * exactly the constant above, so the live path is the arithmetic it was.
 */
export function smoothLevels(prev: SmoothedLevels | null, next: SmoothedLevels, frames = 1): SmoothedLevels {
  if (!prev) {
    const { volume, bass, mid, treble, energy, spectralCentroid, timbre, complexity, passage } = next;
    return { volume, bass, mid, treble, energy, spectralCentroid, timbre, complexity, passage };
  }
  const k = (c: number) => (frames === 1 ? c : 1 - Math.pow(1 - c, frames));
  const S = LEVEL_SMOOTHING;
  return {
    volume:          prev.volume          + (next.volume          - prev.volume)          * k(S.volume),
    // Up at once, down at the old pace (BASS_RISE below): the kick's own attack, not a ramp.
    bass:            next.bass > prev.bass ? next.bass : prev.bass + (next.bass - prev.bass) * k(S.bass),
    mid:             prev.mid             + (next.mid             - prev.mid)             * k(S.mid),
    treble:          prev.treble          + (next.treble          - prev.treble)          * k(S.treble),
    energy:          prev.energy          + (next.energy          - prev.energy)          * k(S.energy),
    spectralCentroid:prev.spectralCentroid+ (next.spectralCentroid- prev.spectralCentroid)* k(S.centroid),
    timbre:          prev.timbre          + (next.timbre          - prev.timbre)          * k(S.timbre),
    complexity:      prev.complexity      + (next.complexity      - prev.complexity)      * k(S.complexity),
    // Already heard over a bar and against a minute: smoothing it again would only delay it.
    passage:         next.passage,
  };
}

/**
 * The AnalyserNode's `getByteFrequencyData`, from its float spectrum: the Web
 * Audio spec's `floor(255 / (max - min) * (dB - min))`, clamped to a byte. A
 * bin at -Infinity (true silence) is 0, as the node gives it.
 */
export function bytesFromDb(db: ArrayLike<number>, minDb: number, maxDb: number, out: Uint8Array): Uint8Array {
  const k = 255 / (maxDb - minDb);
  for (let i = 0; i < out.length; i++) {
    const v = db[i];
    const b = Number.isFinite(v) ? Math.floor(k * (v - minDb)) : (v > 0 ? 255 : 0);
    out[i] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  return out;
}

/**
 * The AnalyserNode's `getByteTimeDomainData` into an array of `out.length`,
 * for the fftSize samples ending just before `end`: the spec's
 * `floor(128 · (1 + x))` clamped to a byte. The node copies the most recent
 * fftSize samples from the front and drops what does not fit, so an array of
 * half the fftSize (which is what the hook passes, `frequencyBinCount`) gets
 * the *older* half of the window. Kept that way, rather than tidied into the
 * newest samples, because it is what the show has always measured energy and
 * complexity from.
 */
export function waveBytes(pcm: Float32Array, end: number, fftSize: number, out: Uint8Array): Uint8Array {
  const start = end - fftSize;
  for (let i = 0; i < out.length; i++) {
    const s = start + i;
    const x = s >= 0 && s < pcm.length ? pcm[s] : 0;
    const b = Math.floor(128 * (1 + x));
    out[i] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  return out;
}

/*
  The bands as the plate's music routes read them, each 0 to 1 (PLAN 27e).

  Bass, mid and treble come from the analyser on a 0–85 scale (a calibrated
  band's ceiling, above) and the routes have always taken them over 70, so a
  loud band is full a little before its ceiling. Energy is not on that
  scale: it is the waveform's RMS, 0 to 1, and calibrated it is held under
  0.85 (`energy` above). The music's swell (LiquidVisualizer, "Energy:
  roaming swell") divided it by 70 as well, so the loudest music read 0.012
  and the swell, gated at 0.15, never once poured on any look since it was
  written. `npm run musicforce` holds the scale.
*/
export function levels01(
  a: { bass: number; mid: number; treble: number; energy: number },
  /** Filled in and handed back, for a caller that asks every frame. */
  out: { bass: number; mid: number; treble: number; energy: number } = { bass: 0, mid: 0, treble: 0, energy: 0 },
): { bass: number; mid: number; treble: number; energy: number } {
  const clip = (x: number) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
  out.bass = clip(a.bass / 70); out.mid = clip(a.mid / 70); out.treble = clip(a.treble / 70); out.energy = clip(a.energy);
  return out;
}
