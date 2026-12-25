/**
 * The ear on the audio clock's own loop (PLAN 54i-3): samples in, a reading
 * every hop, and the message the worklet posts. Apart from the worklet's
 * global scope (`earWorklet.ts`, which only hands it each block) so that
 * `npm run onsettime` runs this very code in node on the click track, ring,
 * timestamps and posting rule included, rather than a copy of it.
 */

import { AnalyserEmulator, AudioFeatures, ANALYSER_FFT_SIZE, SOURCE_NAMES } from './audioFeatures.ts';
import { earHop, type EarWorkletMessage } from './earHop.ts';

export class EarHopReader {
  readonly hop: number;
  readonly lag: number;
  readonly hopS: number;
  private readonly analyser: AnalyserEmulator;
  readonly features: AudioFeatures;
  /** The last fftSize samples, written round from `ringPos`. */
  private readonly ring = new Float32Array(ANALYSER_FFT_SIZE);
  private readonly window = new Float32Array(ANALYSER_FFT_SIZE);
  private ringPos = 0;
  private sinceHop = 0;
  private sincePost = 0;
  hops = 0;

  constructor(private readonly sampleRate: number, lag?: number) {
    const h = earHop(sampleRate);
    this.hop = h.hop; this.hopS = h.hopS; this.lag = lag ?? h.lag;
    this.analyser = new AnalyserEmulator(sampleRate);
    this.features = new AudioFeatures({ lag: this.lag });
  }

  /**
   * One block of `channels` (the worklet's input, any number of channels of
   * the same length), whose first sample is frame `frame` of the context.
   * Returns the message to post, or null: a hit's reading at once, otherwise
   * one every `lag` hops for the levels.
   */
  push(channels: readonly Float32Array[], frame: number): EarWorkletMessage | null {
    const c = channels.length;
    const n = c ? channels[0].length : 0;
    if (n === 0) return null;
    // The app hands both ears one channel, already settled between the two
    // sides (earSides.ts, PLAN 14g-1a). Given more, this takes their mean, as
    // the analyser's own down-mix does.
    const ring = this.ring, size = ring.length;
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let ch = 0; ch < c; ch++) v += channels[ch][i];
      ring[this.ringPos] = v / c;
      this.ringPos = (this.ringPos + 1) % size;
    }
    this.sinceHop += n;
    if (this.sinceHop < this.hop) return null;
    this.sinceHop -= this.hop;
    // The window ends with this block's last sample.
    return this.read((frame + n) / this.sampleRate);
  }

  private read(t: number): EarWorkletMessage | null {
    const ring = this.ring, w = this.window, size = ring.length;
    for (let i = 0; i < size; i++) w[i] = ring[(this.ringPos + i) % size];
    const { bins, timeDomainData } = this.analyser.frame(w, size, this.hopS);
    const reading = this.features.update(
      { bins, timeDomainData, scale: 'db', sampleRate: this.sampleRate, fftSize: ANALYSER_FFT_SIZE }, t);
    this.hops++;
    this.sincePost++;
    let hit = !!reading.beat?.hit;
    if (!hit) for (const k of SOURCE_NAMES) if (reading.onsets[k].hit) { hit = true; break; }
    if (!hit && this.sincePost < this.lag) return null;
    this.sincePost = 0;
    return { reading, t, hops: this.hops };
  }
}
