/**
 * How often the ear reads on the audio clock (PLAN 54i-3), shared by the
 * worklet that does it (`earWorklet.ts`) and the check that measures it
 * (`npm run onsettime`), so the two cannot drift apart.
 *
 * The hop is whole render quanta (128 frames, the block an AudioWorklet is
 * handed) adding up to about 5 ms: 256 frames at 44.1 and 48 kHz (5.8 and
 * 5.3 ms), 512 at 88.2 and 96. Five milliseconds because that is what the
 * ear's timing is then good to, well inside the 20 to 30 ms at which people
 * start to see a flash as off its sound, and the ear every 5 ms is a small load
 * on the audio thread (about 4% of a core, measured in `npm run onsettime`). Shorter buys nothing the 21 ms window can resolve.
 *
 * The lag is how many hops make about a 60th of a second, the span every one
 * of the ear's thresholds was set on (`AudioFeaturesOptions.lag`): 3 at 44.1
 * and 48 kHz.
 */
import type { AudioReading } from './audioFeatures.ts';

/** The processor's name, the page's and the worklet's (`earWorkletNode.ts`, `earWorklet.ts`). */
// 'cg-', as the DAW bridge's processor: a 'chromaglass-' string reads to `npm run showkit` as a store's key.
export const EAR_WORKLET_NAME = 'cg-ear';

/** What the worklet posts: a reading on the context's clock. */
export interface EarWorkletMessage {
  reading: AudioReading;
  /** The context time the reading's window ends at, seconds. */
  t: number;
  /** Hops run so far. */
  hops: number;
}

export const EAR_RENDER_QUANTUM = 128;
export const EAR_HOP_S = 0.005;

export function earHop(sampleRate: number): { hop: number; lag: number; hopS: number } {
  const quanta = Math.max(1, Math.round((sampleRate * EAR_HOP_S) / EAR_RENDER_QUANTUM));
  const hop = quanta * EAR_RENDER_QUANTUM;
  const hopS = hop / sampleRate;
  const lag = Math.max(1, Math.round(1 / 60 / hopS));
  return { hop, lag, hopS };
}
