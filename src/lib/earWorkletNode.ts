/**
 * The page's half of the ear on the audio clock (PLAN 54i-3; the worklet's
 * half, and why, is `earWorklet.ts`).
 *
 * The worklet posts readings stamped with the audio context's clock. The show
 * keeps its times on the page's (`performance.now()` in seconds: the beat
 * clock, the patch bay's hits, the hand's marks), so each stamp is moved onto
 * it here. How: every message says what context time it was posted at, and
 * arrives on the page a little after; the least of (arrival − context time)
 * over the last second is the offset between the two clocks plus the
 * shortest delivery, which is the time the audio thread had the samples, and
 * the earliest the page could have known. A minimum and not a mean, because a
 * message is only ever delivered late (a busy frame holds it), never early.
 * Over a second, so the two clocks' drift (parts per million) never matters.
 *
 * The readings are then handed out on the ear's own clock, as before (the
 * frame, the wall's ask, the tick: `earClock.ts`), with `take`: the latest
 * reading, its onsets carrying every hit since the last take, so a hit that
 * landed between two reads is never lost and `at` says when it landed, not
 * when it was read.
 *
 * The operator's own clicks (`handSounds.ts`) are taken out here rather than
 * in the worklet: the gesture is marked on the page, and a hit is let through
 * or not as it arrives, by whether a gesture covers the time it was heard or
 * the moment it reached the page (the latter is what the frame-read ear asked,
 * so this is never less careful than it was). Such a hit leaves `at` and
 * `last` where they were, as the frame-read ear's swallow did.
 */

import { EAR_WORKLET_NAME, EAR_WORKLET_STALE_S, type EarWorkletMessage, type EarWorkletOrder } from './earHop.ts';
import type { HandSounds } from './handSounds.ts';
import { EarWorkletReadings } from './earWorkletReadings.ts';
// Vite bundles the worklet and everything it imports into one file and hands back its URL.
import earWorkletUrl from './earWorklet.ts?worker&url';

export { EAR_WORKLET_STALE_S };

/** The worklet in a context, hearing `source`. Null where the context has no worklets, or the module would not load. */
export class EarWorklet {
  readonly readings: EarWorkletReadings;
  private node: AudioWorkletNode | null = null;
  private stopped = false;

  private constructor(hands: HandSounds | null) { this.readings = new EarWorkletReadings(hands); }

  static async start(ctx: AudioContext, source: AudioNode, hands: HandSounds | null, room: () => boolean): Promise<EarWorklet | null> {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return null;
    const ear = new EarWorklet(hands);
    try {
      await loadModule(ctx);
      if (ctx.state === 'closed') return null;
      // No outputs: nothing is played, and Chrome pulls a node with none
      // every block whether or not it reaches the destination, as it does
      // the AnalyserNode beside it.
      const node = new AudioWorkletNode(ctx, EAR_WORKLET_NAME, { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'max' });
      node.port.onmessage = (e: MessageEvent<EarWorkletMessage>) => {
        if (ear.stopped) return;
        const r = room();
        ear.readings.receive(e.data, performance.now() / 1000, r);
        // The room as the worklet stamps it on a lent port's copy (`earHop.ts`), told when it changes.
        if (r !== ear.room) { ear.room = r; ear.order({ room: r }); }
      };
      source.connect(node);
      ear.node = node;
      return ear;
    } catch (err) {
      console.warn('ChromaGlass: the ear on the audio clock did not start; reading on frames', err);
      return null;
    }
  }

  /** The room as last told the worklet. */
  private room = false;

  private order(o: EarWorkletOrder, transfer: Transferable[] = []): void {
    try { this.node?.port.postMessage(o, transfer); } catch { /* gone with its context */ }
  }

  /**
   * Lend the worklet a port to post each reading to as well (PLAN 50d-5e-6:
   * the engine's worker holds the other end), or take it back with `null`.
   * The port is transferred: it is the worklet's from here on.
   */
  lend(port: MessagePort | null): void {
    if (!this.node) { port?.close(); return; }
    this.order({ lend: port }, port ? [port] : []);
    this.order({ room: this.room });
  }

  /** Whether the worklet is hearing: a message within EAR_WORKLET_STALE_S of `now` (page seconds). */
  live(now: number): boolean { return now - this.readings.arrivedAt <= EAR_WORKLET_STALE_S; }

  stop(): void {
    this.stopped = true;
    if (this.node) {
      try { this.node.port.postMessage('stop' satisfies EarWorkletOrder); this.node.disconnect(); } catch { /* gone with its context */ }
      this.node.port.onmessage = null;
      this.node = null;
    }
  }
}

/** One load per context: a second `addModule` of the same URL is harmless but not free. */
const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
function loadModule(ctx: BaseAudioContext): Promise<void> {
  let p = loaded.get(ctx);
  if (!p) { p = ctx.audioWorklet.addModule(earWorkletUrl); loaded.set(ctx, p); }
  return p;
}
