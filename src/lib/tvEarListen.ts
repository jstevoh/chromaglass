/**
 * Microphone → `Ear` (`tvEar.mjs`) → `Sender` (`tvMeasures.mjs`), following
 * `kit/phone/listen.mjs` with Vite's bundled AudioWorklet (`?worker&url`) so
 * it works offline inside both Capacitor shells with no network fetches.
 *
 * The raw audio never leaves this module: `send` receives only the 8-byte
 * packet from `Sender.packet()`, thirty times a second.
 */

import { Ear, type TvEarReading } from './tvEar.mjs';
import { PER_SECOND, Sender } from './tvMeasures.mjs';
import { applyRoomCalibration, type RoomCalibrationProfile } from './tvRoomCalib';
import tvEarWorkletUrl from './tvEarWorklet.ts?worker&url';

const MEASURE_MS = 1000 / (PER_SECOND * 2);
const WORKLET_NAME = 'tv-ear-tap';
const WAKE_TIMEOUT_MS = 2000;

function waitAtMost(promise: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    void promise.finally(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

// Echo cancellation, noise suppression and auto gain are built to erase music.
const MIC: MediaStreamConstraints = {
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  },
};

export type TvEarListenErrorCode =
  | 'not-https'
  | 'no-mic'
  | 'mic-refused'
  | 'mic-busy'
  | 'audio-blocked';

export class TvEarListenError extends Error {
  readonly code: TvEarListenErrorCode;

  constructor(code: TvEarListenErrorCode, cause?: unknown) {
    super(code, cause !== undefined ? { cause } : undefined);
    this.code = code;
  }
}

export interface TvEarListener {
  stop(): void;
}

export interface StartTvEarListeningOptions {
  send: (eightBytes: Uint8Array) => void;
  onMeasure?: (reading: TvEarReading) => void;
  onRawMeasure?: (reading: TvEarReading) => void;
  getCalibration?: () => RoomCalibrationProfile | null;
  onStateError?: (code: TvEarListenErrorCode) => void;
}

function classifyMicError(err: unknown): TvEarListenErrorCode {
  const name = (err as { name?: unknown } | null)?.name;
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'mic-refused';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'no-mic';
  return 'mic-busy';
}

export async function startTvEarListening({
  send,
  onMeasure,
  onRawMeasure,
  getCalibration,
  onStateError,
}: StartTvEarListeningOptions): Promise<TvEarListener> {
  if (!window.isSecureContext) throw new TvEarListenError('not-https');
  if (!navigator.mediaDevices?.getUserMedia) throw new TvEarListenError('no-mic');

  // Create and wake the AudioContext inside the button tap so iOS Safari unlocks it.
  // Keep creation inside a try so a thrown AudioContext never leaves Listen lit.
  let ctx: AudioContext;
  let wake: Promise<void>;
  try {
    ctx = new AudioContext();
    wake = ctx.resume().catch(() => {});
  } catch (err) {
    throw new TvEarListenError('mic-busy', err);
  }

  let stream: MediaStream;
  let source: MediaStreamAudioSourceNode | null = null;
  let worklet: AudioWorkletNode | null = null;
  let mute: GainNode | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia(MIC);
  } catch (err) {
    ctx.close().catch(() => {});
    throw new TvEarListenError(classifyMicError(err), err);
  }

  const cleanup = () => {
    if (worklet) {
      try { worklet.port.postMessage('stop'); } catch { /* already closed */ }
      worklet.port.onmessage = null;
      worklet.disconnect();
      worklet = null;
    }
    source?.disconnect();
    source = null;
    mute?.disconnect();
    mute = null;
    for (const track of stream.getAudioTracks()) track.stop();
    ctx.close().catch(() => {});
  };

  try {
    const tracks = stream.getAudioTracks();
    if (tracks.length === 0) throw new TvEarListenError('no-mic');

    await waitAtMost(wake, WAKE_TIMEOUT_MS);
    if (ctx.state !== 'running') await waitAtMost(ctx.resume().catch(() => {}), WAKE_TIMEOUT_MS);
    if (ctx.state !== 'running') throw new TvEarListenError('audio-blocked');

    if (!ctx.audioWorklet) throw new TvEarListenError('no-mic');
    await ctx.audioWorklet.addModule(tvEarWorkletUrl);

    const ear = new Ear(ctx.sampleRate);
    const sender = new Sender();

    source = ctx.createMediaStreamSource(stream);
    worklet = new AudioWorkletNode(ctx, WORKLET_NAME, { numberOfInputs: 1, numberOfOutputs: 1 });
    // Connect through silence so every browser keeps pulling frames without feedback.
    mute = ctx.createGain();
    mute.gain.value = 0;

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tick = 0;
    let nextAt = performance.now() + MEASURE_MS;

    const onContextState = () => {
      if (!stopped && ctx.state !== 'running') onStateError?.('audio-blocked');
    };
    const onTrackEnded = () => {
      if (!stopped) onStateError?.('no-mic');
    };

    ctx.addEventListener('statechange', onContextState);
    for (const track of tracks) track.addEventListener('ended', onTrackEnded);

    worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (!stopped && event.data) ear.push(event.data);
    };

    source.connect(worklet);
    worklet.connect(mute);
    mute.connect(ctx.destination);

    const pump = () => {
      if (stopped) return;
      const now = performance.now();
      const raw = ear.measure();
      onRawMeasure?.(raw);
      const cal = getCalibration?.() ?? null;
      const m = cal ? applyRoomCalibration(raw, cal) : raw;
      sender.hear(m);
      onMeasure?.(m);
      tick += 1;
      if (tick % 2 === 0) send(sender.packet());
      nextAt += MEASURE_MS;
      if (nextAt < now - MEASURE_MS * 2) nextAt = now + MEASURE_MS;
      timer = setTimeout(pump, Math.max(0, nextAt - performance.now()));
    };
    timer = setTimeout(pump, MEASURE_MS);

    return {
      stop() {
        if (stopped) return;
        stopped = true;
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        ctx.removeEventListener('statechange', onContextState);
        for (const track of tracks) track.removeEventListener('ended', onTrackEnded);
        cleanup();
      },
    };
  } catch (err) {
    cleanup();
    throw err instanceof TvEarListenError ? err : new TvEarListenError('mic-busy', err);
  }
}
