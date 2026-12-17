/**
 * The ear on the audio clock (PLAN 54i-3): the show's onsets found in the
 * audio thread, every 5 ms, and stamped with the time of the samples they
 * were heard in, instead of with the time a display frame happened to read
 * the analyser.
 *
 * What was wrong. The ear read the AnalyserNode once an animation frame
 * (`useAudioAnalyzer`) and stamped each onset with the frame's own time. So a
 * hit's time was wherever the next frame fell after it: 0 to 17 ms late at
 * 60 frames a second, 0 to 33 at 30, and later again when the main thread
 * was busy with the plate. And at 30 frames a second the analyser's 21 ms
 * window does not cover the 33 ms between reads, so a 30 ms hat that fell in
 * the gap was never seen at all (PLAN 14d; `npm run onsettime` measured 15 of
 * 129 hats missed at 48 kHz, kicks 26 ms late at the median).
 *
 * What this does. An AudioWorkletProcessor beside the AnalyserNode is handed
 * every sample the analyser is, and hands each block to `EarHopReader`
 * (`earHopReader.ts`, where `npm run onsettime` runs the same loop in node).
 * That keeps the last 1024, and every hop (256
 * samples at 44.1 and 48 kHz, `earHop.ts`) runs the analyser's own
 * arithmetic on them (`AnalyserEmulator`: the same Blackman window, FFT and
 * smoothing, scaled to the hop so it smooths over the same time as the node
 * read at 60 Hz) and the ear's own `AudioFeatures`, with flux measured a 60th
 * of a second back so every threshold set on 60 Hz frames still holds
 * (`AudioFeaturesOptions.lag`). A reading is posted to the page whenever a
 * hit lands, at once, and otherwise every 60th of a second for the levels;
 * the page stamps it on its own clock (`earWorkletNode.ts`).
 *
 * Why the whole reading and not only the onsets: the onsets are not a
 * separable part of the ear. A kick is a flux that clears its threshold *and*
 * a level that has arrived somewhere in its own range *and* energy the kick
 * owns rather than the snare's, and the beat (`pulseEar.ts`) is decided from
 * the kick's hits. Running only a detector here would have meant a second
 * copy of those rules beside the first, and two ears that disagree.
 *
 * Why not read the AnalyserNode more often from the page: the page's clock is
 * the problem. A timer on the main thread is late by whatever the plate's
 * frame is doing, and the node itself only has a new block every 128 samples.
 *
 * The cost on the audio thread is one FFT and one `AudioFeatures.update` per
 * hop: about 0.17 ms on one core of the cloud's machines in node, about 3% of
 * the hop (`npm run onsettime` prints it); a phone's core is slower. It was
 * 0.21 ms until the seventeen detectors kept their second of flux in order
 * rather than partly sorting a copy of it every hop (PLAN 54i-3c,
 * `slidingMedian.ts`): they went from about 87 µs a hop to about 5. What is
 * left is mostly `AudioFeatures.update`'s own loops over the bins, then the
 * FFT. The module is bundled by Vite (`?worker&url`) into
 * one self-contained file, so it loads with no network, like the ear's tick.
 */

import { EarHopReader } from './earHopReader.ts';
import { EAR_WORKLET_NAME, type EarWorkletOrder } from './earHop.ts';

/* The AudioWorkletGlobalScope, which TypeScript's DOM library does not describe. */
declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

class EarProcessor extends AudioWorkletProcessor {
  private readonly reader = new EarHopReader(sampleRate);
  private stopped = false;
  /*
    A second port the page lent (PLAN 50d-5e-6): the other end is the
    engine's, in its worker, so each reading reaches the plate from this
    thread with no stop on the page's, whose queue holds it behind whatever
    the page is doing (a desk's render, a video frame's copy) and which until
    now passed the ear on ten times a second. The same message goes to both:
    the page still needs it (the meters, the patch bay's hits, the beat
    clock), and the engine's own reader stamps it on the same clock. One
    port at a time; a new lend closes the last.
  */
  private lent: MessagePort | null = null;
  private room = false;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<EarWorkletOrder>) => {
      const o = e.data;
      if (o === 'stop') { this.stopped = true; this.lent?.close(); this.lent = null; return; }
      if ('lend' in o) { this.lent?.close(); this.lent = o.lend; return; }
      if ('room' in o) this.room = o.room;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    if (this.stopped) return false;
    const msg = inputs[0] ? this.reader.push(inputs[0], currentFrame) : null;
    if (msg) {
      this.port.postMessage(msg);
      if (this.lent) { msg.room = this.room; this.lent.postMessage(msg); }
    }
    return true;
  }
}

registerProcessor(EAR_WORKLET_NAME, EarProcessor as unknown as new () => AudioWorkletProcessor);
