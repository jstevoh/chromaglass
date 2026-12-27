/**
 * Minimal AudioWorkletProcessor that forwards mono microphone blocks from the
 * audio thread to `Ear.push()` on the TV-ear page (`src/lib/tvEarListen.ts`).
 *
 * Web Audio reuses each `process()` input buffer between callbacks, so each
 * block is copied into a fresh `Float32Array` and transferred across the port.
 * Nothing is stored or uploaded: the samples stay in memory on the phone and
 * feed `tvEar.mjs`, which outputs only five numbers per measure.
 */

export const TV_EAR_WORKLET_NAME = 'tv-ear-tap';

declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor();
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;

class TvEarTapProcessor extends AudioWorkletProcessor {
  private stopped = false;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<unknown>) => {
      if (e.data === 'stop') this.stopped = true;
    };
  }

  process(inputs: Float32Array[][]): boolean {
    if (this.stopped) return false;
    const ch = inputs[0]?.[0];
    if (ch && ch.length > 0) {
      const copy = new Float32Array(ch.length);
      copy.set(ch);
      this.port.postMessage(copy, [copy.buffer]);
    }
    return true;
  }
}

registerProcessor(TV_EAR_WORKLET_NAME, TvEarTapProcessor as unknown as new () => AudioWorkletProcessor);
