/**
 * Reading the show's sound for the live stream where the browser has no
 * `MediaStreamTrackProcessor` (PLAN.md 13-native-9c-sound).
 *
 * What was found (2026-12-23): the stream from the native Mac app went out
 * with an audio track of zeros however loud the show played. The encoder
 * (lib/liveStream.ts) read its sound track with `MediaStreamTrackProcessor`,
 * which Chromium has on the main thread for audio and video both, and which
 * WebKit, the native app's page, offers for video only and only in a worker
 * (MDN's compatibility table; WebKit bug 241124; the W3C WebRTC group's July
 * 2025 discussion of splitting the audio half out of the specification).
 * Given a track at Go the encoder threw "cannot read the audio track"; given
 * one later, by a source changed on air, it fell back to the silent track
 * (lib/liveSilence.ts) without a word, so the stream looked healthy, about
 * forty-seven AAC packets a second, every one of them silence. Electron is
 * Chromium, which is why the Mac app streamed sound until the plate moved.
 *
 * So where there is no processor, the track is read the way every page did
 * before there was one: a `MediaStreamAudioSourceNode` feeding an
 * `AudioWorkletNode` whose processor copies each render quantum into a chunk
 * and posts it to the page, which wraps it as `AudioData` and hands it on
 * through a `ReadableStream`, so the encoder reads it exactly as it reads a
 * processor's (`reader.read()`, `reader.cancel()`) and nothing after the
 * reader changes. A `ScriptProcessorNode` would do the same on the main
 * thread, but it is deprecated, and its buffer sizes add up to a tenth of a
 * second of latency the worklet does not have.
 *
 * Time. A processor's chunks carry timestamps on `performance.now()`'s clock,
 * which the encoder relies on to place the sound against the picture. The
 * worklet's chunks are counted in the context's sample frames instead
 * (`currentFrame` at the chunk's first sample), so a chunk's time is that
 * frame mapped through `getOutputTimestamp()`, which pairs a moment of the
 * context's clock with the `performance.now()` it was played at. Played is
 * not made: the output mapping is the output latency behind the rendering
 * (69 ms late in the lab, `npm run live -- --no-processor`, against the
 * ±30 ms the stream's sync line allows), and a sample from the track is
 * rendered as it arrives, so the mapping's context time is moved up to the
 * context's `currentTime` read beside it (20 ms in the lab, where the
 * processor's own stamps read the same flash-and-click pairs). Mapping
 * every chunk afresh would make the stamps jitter by the mapping's own
 * steps (it moves once per device callback, several milliseconds); counting
 * frames from one mapping would drift, since the sound card's clock and the
 * system's differ by tens of parts per million, a few tenths of a second
 * over a two-hour show. So the stamps are counted from the first mapping,
 * and walked back toward the mapping by at most a tenth of a millisecond a
 * chunk whenever the two part by more than five: the deadband swallows the
 * jitter, and the walk follows a drift of up to about five milliseconds a
 * second, far past any real clock's (a hundred parts per million is a tenth
 * of a millisecond a second). Where there is no mapping yet (a context whose
 * `getOutputTimestamp` reads zero before its first callback), the first
 * chunk is anchored on its arrival less its own length, the encoder's own
 * fallback, and the walk brings it in once the mapping comes.
 *
 * Silence that is not sound. A context made here, not by a click, can start
 * suspended under an autoplay policy, and a suspended context renders
 * nothing: the reader would wait for ever and the stream would wait with it.
 * The native app's web view asks no gesture for media
 * (`mediaTypesRequiringUserActionForPlayback = []` in ShowWindow.swift), and
 * the reader asks the context to resume, but should no chunk come within
 * `FIRST_CHUNK_MS` the read fails with words saying so, which the encoder
 * shows as its error, instead of a stream that looks live and is mute.
 */

/** How the stream's sound is read: the browser's track processor, this module's worklet, or nothing (the silent track). */
export type LiveAudioReader = 'processor' | 'worklet' | 'silence';

/** Frames per posted chunk: 1024, one AAC frame, about 21 ms at 48 kHz (a processor's chunks are 10 ms in Chromium). */
export const TAP_FRAMES = 1024;
/** How long the first chunk may take before the reader says the context makes no sound. */
export const FIRST_CHUNK_MS = 3000;
/** The stamps are walked toward the context's clock mapping only when the two part by more than this, in ms. */
const SLEW_DEADBAND_MS = 5;
/** The most one chunk's stamp is moved toward the mapping, in ms. */
const SLEW_STEP_MS = 0.1;

type ProcessorCtor = new (init: { track: MediaStreamTrack }) => { readable: ReadableStream<AudioData> };

/** The browser's `MediaStreamTrackProcessor`, where it has one that reads sound on the main thread. */
export function trackProcessor(): ProcessorCtor | null {
  const P = (globalThis as unknown as { MediaStreamTrackProcessor?: ProcessorCtor }).MediaStreamTrackProcessor;
  return typeof P === 'function' ? P : null;
}

/** Whether this page can read a sound track at all, by either road. */
export function canReadAudioTrack(): boolean {
  const g = globalThis as unknown as { AudioContext?: unknown; AudioWorkletNode?: unknown; AudioData?: unknown };
  return trackProcessor() !== null || (typeof g.AudioContext === 'function' && typeof g.AudioWorkletNode === 'function' && typeof g.AudioData === 'function');
}

/**
 * The worklet's processor, as source: posted chunks of `size` frames, planar,
 * one Float32Array per chunk holding every channel one after another, with the
 * context frame of the chunk's first sample. An input with no channels (a
 * source with nothing playing yet, or one that dropped out) is written as
 * zeros once the chunk's channel count is known, so the counted clock never
 * skips a frame; before the first real sample nothing is posted.
 */
export const TAP_SOURCE = `
class CgLiveTap extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.size = (o && o.processorOptions && o.processorOptions.size) || ${TAP_FRAMES};
    this.ch = 0; this.n = 0; this.first = 0; this.buf = null; this.done = false;
    this.port.onmessage = (e) => { if (e.data === 'stop') this.done = true; };
  }
  flush() {
    if (!this.buf || this.n === 0) return;
    const out = this.buf;
    this.port.postMessage({ frame: this.first, frames: this.n, channels: this.ch, size: this.size, data: out }, [out.buffer]);
    this.buf = null; this.n = 0;
  }
  process(inputs) {
    if (this.done) return false;
    const inp = inputs[0] || [];
    const len = inp.length ? inp[0].length : 128;
    if (inp.length === 0 && this.ch === 0) return true;
    if (inp.length && inp.length !== this.ch) { this.flush(); this.ch = Math.min(inp.length, 8); }
    if (!this.buf) { this.buf = new Float32Array(this.ch * this.size); this.n = 0; this.first = currentFrame; }
    const room = Math.min(len, this.size - this.n);
    for (let c = 0; c < this.ch; c++) {
      const src = inp[c];
      if (src) this.buf.set(src.subarray(0, room), c * this.size + this.n);
    }
    this.n += room;
    if (this.n >= this.size) this.flush();
    return true;
  }
}
registerProcessor('cg-live-tap', CgLiveTap);
`;

/** A posted chunk's planar samples, re-laid for `AudioData` (channel c at c * frames). */
function planar(data: Float32Array, size: number, frames: number, channels: number): Float32Array {
  if (frames === size) return data;
  const out = new Float32Array(frames * channels);
  for (let c = 0; c < channels; c++) out.set(data.subarray(c * size, c * size + frames), c * frames);
  return out;
}

/**
 * The stamp keeper: context frames in, `performance.now()` microseconds out.
 * Pure, so the check drives it with a made clock (scripts/liveaudioread.mjs).
 * Anchored once, on the first chunk, by the mapping or (none yet) by its
 * arrival; from then on counted, and walked toward the mapping as the module's
 * note says. The walk is never re-anchored in one jump: an arrival anchor tens
 * of milliseconds off is walked in over a few seconds, since a jump back would
 * stamp a chunk before the one already sent.
 */
export class TapClock {
  readonly sampleRate: number;
  private originFrame = 0;
  private originMs = 0;
  private anchored: 'mapped' | 'arrival' | null = null;
  private lastStartUs = -Infinity;
  constructor(sampleRate: number) { this.sampleRate = sampleRate; }
  /**
   * The timestamp, in µs, of a chunk whose first frame is `frame` and that is
   * `frames` long; `map` is the context's mapping now (contextTime s and its
   * performanceTime ms), or null where it reads nothing yet; `now` is
   * `performance.now()` at the chunk's arrival.
   */
  stamp(frame: number, frames: number, map: { contextTime: number; performanceTime: number } | null, now: number): number {
    const sr = this.sampleRate;
    const mapped = map && map.performanceTime > 0 ? map.performanceTime + (frame / sr - map.contextTime) * 1000 : null;
    if (this.anchored === null) {
      if (mapped !== null) { this.originMs = mapped; this.anchored = 'mapped'; }
      else { this.originMs = now - (frames / sr) * 1000; this.anchored = 'arrival'; }
      this.originFrame = frame;
    }
    if (mapped !== null) {
      const off = mapped - (this.originMs + ((frame - this.originFrame) / sr) * 1000);
      if (Math.abs(off) > SLEW_DEADBAND_MS) this.originMs += Math.sign(off) * Math.min(Math.abs(off), SLEW_STEP_MS);
    }
    let us = Math.round((this.originMs + ((frame - this.originFrame) / sr) * 1000) * 1000);
    // Each chunk after the one before: a walk of a tenth of a millisecond against a 21 ms chunk never meets this; a broken mapping would.
    if (us <= this.lastStartUs) us = this.lastStartUs + 1;
    this.lastStartUs = us;
    return us;
  }
  /** How the stamps were anchored: on the context's mapping, or on the first chunk's arrival. */
  get clock(): 'mapped' | 'arrival' | null { return this.anchored; }
}

/**
 * A reader of `track`'s sound as `AudioData`, by the processor where the
 * browser has one, by the worklet otherwise. Throws where it can read by
 * neither (no AudioWorklet), with words the encoder shows.
 */
export async function openAudioReader(track: MediaStreamTrack): Promise<{ reader: ReadableStreamDefaultReader<AudioData>; kind: LiveAudioReader }> {
  const P = trackProcessor();
  if (P) return { reader: new P({ track }).readable.getReader(), kind: 'processor' };
  if (!canReadAudioTrack()) throw new Error('this browser cannot read the audio track (no MediaStreamTrackProcessor and no AudioWorklet)');
  return { reader: await workletReader(track), kind: 'worklet' };
}

async function workletReader(track: MediaStreamTrack): Promise<ReadableStreamDefaultReader<AudioData>> {
  // The context's own rate: the browser resamples the source to it, and the encoder is configured from the first chunk's rate.
  const ctx = new AudioContext();
  const url = URL.createObjectURL(new Blob([TAP_SOURCE], { type: 'application/javascript' }));
  try { await ctx.audioWorklet.addModule(url); } catch (e) { void ctx.close(); throw new Error(`the audio track's reader would not load (${e instanceof Error ? e.message : String(e)})`); } finally { URL.revokeObjectURL(url); }
  const source = ctx.createMediaStreamSource(new MediaStream([track]));
  const tap = new AudioWorkletNode(ctx, 'cg-live-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { size: TAP_FRAMES } });
  // Wired on to the speakers through a gain of zero: a node no output pulls is not rendered in every browser.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(tap); tap.connect(mute); mute.connect(ctx.destination);
  void ctx.resume().catch(() => { /* a suspended context is caught by the first-chunk wait */ });
  const clock = new TapClock(ctx.sampleRate);
  let closed = false;
  let firstTimer: ReturnType<typeof setTimeout> | null = null;
  const teardown = () => {
    if (closed) return;
    closed = true;
    if (firstTimer) clearTimeout(firstTimer);
    track.removeEventListener('ended', onEnded);
    try { tap.port.postMessage('stop'); } catch { /* gone */ }
    tap.port.onmessage = null;
    try { source.disconnect(); tap.disconnect(); mute.disconnect(); } catch { /* already apart */ }
    void ctx.close().catch(() => { /* closed */ });
  };
  let ctl: ReadableStreamDefaultController<AudioData> | null = null;
  const onEnded = () => { const c = ctl; teardown(); try { c?.close(); } catch { /* closed */ } };
  const stream = new ReadableStream<AudioData>({
    start(c) {
      ctl = c;
      track.addEventListener('ended', onEnded);
      firstTimer = setTimeout(() => {
        firstTimer = null;
        teardown();
        c.error(new Error(`the sound source made no samples in ${FIRST_CHUNK_MS / 1000} s (its audio context is ${ctx.state})`));
      }, FIRST_CHUNK_MS);
      tap.port.onmessage = (e: MessageEvent<{ frame: number; frames: number; channels: number; size: number; data: Float32Array }>) => {
        if (closed) return;
        if (firstTimer) { clearTimeout(firstTimer); firstTimer = null; }
        const m = e.data;
        const now = performance.now();
        const ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
        // The output mapping says when a frame is heard, which is the output latency after it was
        // rendered; a sample from the track is rendered as it arrives, so it is stamped at its
        // rendering, the context's `currentTime` read beside the mapping (see "Time" above).
        const map = ts && typeof ts.contextTime === 'number' && typeof ts.performanceTime === 'number' ? { contextTime: Math.max(ts.contextTime, ctx.currentTime), performanceTime: ts.performanceTime } : null;
        const timestamp = clock.stamp(m.frame, m.frames, map, now);
        const data = planar(m.data, m.size, m.frames, m.channels);
        c.enqueue(new AudioData({ format: 'f32-planar', sampleRate: ctx.sampleRate, numberOfFrames: m.frames, numberOfChannels: m.channels, timestamp, data }));
      };
      if (track.readyState === 'ended') onEnded();
    },
    cancel() { teardown(); },
  });
  return stream.getReader();
}
