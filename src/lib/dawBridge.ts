/**
 * The DAW bridge in the page (PLAN.md 13.7a, docs/dawbridge.md).
 *
 * The show server (`server/dawBridge.js`) listens on 127.0.0.1:9024 for the
 * ChromaGlass Bridge VST3/AU plugin and forwards four things to `display`
 * sockets on `/remote-ws`:
 *   - `{ type: 'daw', on, instance, host, sampleRate, latency, locked }`
 *   - `{ type: 'daw-slot', slot, value }` (32 automation slots at float32)
 *   - `{ type: 'daw-transport', playing, bpm, beat, barBeat, num, den, ahead }`
 *   - binary `CGPC` frames carrying the plugin's 32-bit float PCM audio
 *
 * And the display sends `{ type: 'daw-names', names }` (32 strings) whenever
 * it connects or a slot binding changes in the MIDI map.
 */

import type { VisualizerSettings } from '../types.ts';
import { ANALYSER_FFT_SIZE, ANALYSER_SMOOTHING, AnalyserEmulator } from './analyserEmulator.ts';
import {
  curveOf,
  LEARNABLE_SETTINGS,
  liveBindings,
  targetLabel,
  valueAt,
  type MidiMap,
  type MidiSource,
} from './midi.ts';
import { bytesFromDb } from './soundLevels.ts';

export const DAW_SLOTS = 32;
export const DAW_PORT = 9024;
export const DAW_PROTOCOL = 1;

export interface DawPcmFrame {
  channels: 1 | 2;
  sampleRate: number;
  seq: number;
  samples: Float32Array;
}

/**
 * Decode a binary `CGPC` frame from `/remote-ws` (`docs/dawbridge.md`).
 * Returns null for anything that is not a valid `CGPC` frame.
 */
export function decodeDawPcm(raw: ArrayBuffer | Uint8Array): DawPcmFrame | null {
  const bytes = raw instanceof Uint8Array
    ? raw
    : raw instanceof ArrayBuffer
      ? new Uint8Array(raw)
      : null;
  if (!bytes || bytes.byteLength < 16) return null;
  if (bytes[0] !== 0x43 || bytes[1] !== 0x47 || bytes[2] !== 0x50 || bytes[3] !== 0x43) return null;
  const channels = bytes[4];
  if (channels !== 1 && channels !== 2) return null;
  const bodyBytes = bytes.byteLength - 16;
  if (bodyBytes <= 0 || bodyBytes % (4 * channels) !== 0) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sampleRate = view.getUint32(8, true);
  const seq = view.getUint32(12, true);
  if (!(sampleRate > 0)) return null;
  const count = bodyBytes / 4;
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    samples[i] = view.getFloat32(16 + i * 4, true);
  }
  return { channels, sampleRate, seq, samples };
}

/** A DAW bridge automation slot (0..31) as a source in the MIDI map. */
export const dawSlotSource = (slot: number): MidiSource => ({
  kind: 'slot',
  channel: 0,
  number: slot,
});

const STEPPED: Partial<Record<keyof VisualizerSettings, number>> = Object.fromEntries(
  LEARNABLE_SETTINGS.filter((s) => s.step).map((s) => [s.key, s.step!]),
);

const onStep = (key: keyof VisualizerSettings, v: number): number => {
  const step = STEPPED[key];
  return step ? Math.round(v / step) * step : v;
};

/**
 * The setting values a DAW slot (0..31) writes at `value` (0..1) through the
 * MIDI learn map, at full float resolution with no 128-step rounding and no
 * soft takeover (`docs/dawbridge.md`).
 */
export function dawSlotSettings(
  map: MidiMap | null | undefined,
  slot: number,
  value: number,
  bank = 0,
): Partial<VisualizerSettings> {
  const out: Partial<VisualizerSettings> = {};
  if (!map || !Array.isArray(map.bindings) || !Number.isInteger(slot) || slot < 0 || slot >= DAW_SLOTS) {
    return out;
  }
  const v = Math.max(0, Math.min(1, value));
  for (const b of liveBindings(map, dawSlotSource(slot), bank)) {
    if (b.target.kind !== 'setting') continue;
    const t = b.target;
    (out as Record<string, number>)[t.key as string] = onStep(
      t.key,
      valueAt(v, t.min, t.max, curveOf(t.key)),
    );
  }
  return out;
}

/**
 * The 32 slot labels for `/chromaglass/bridge/names`: what each slot is bound
 * to in the MIDI map, or `""` when unbound.
 */
export function dawSlotNames(
  map: MidiMap | null | undefined,
  presetName?: (id: string) => string | undefined,
  bank = 0,
): string[] {
  const out = Array<string>(DAW_SLOTS).fill('');
  if (!map || !Array.isArray(map.bindings)) return out;
  for (let slot = 0; slot < DAW_SLOTS; slot++) {
    const b = liveBindings(map, dawSlotSource(slot), bank)[0];
    if (b) out[slot] = targetLabel(b.target, presetName);
  }
  return out;
}

export interface DawBridgeInstance {
  instance: string;
  host: string;
  sampleRate: number;
  latency: number;
}

export interface DawBridgeStatus {
  on: boolean;
  locked?: boolean;
  instance?: string;
  host?: string;
  sampleRate?: number;
  latency?: number;
  error?: string;
  instances?: DawBridgeInstance[];
}

/** Short id suffix so two instances of the same host stay distinguishable. */
export function dawShortInstance(instance: string): string {
  return instance.length > 8 ? instance.slice(-6) : instance;
}

/** Shared label for a bridge instance on the desk, MIDI panel, and phone (PLAN 13.7b-hostfirst). */
export function dawInstanceLabel(
  inst: { instance?: string; host?: string; sampleRate?: number },
  { fallback = 'Plugin', withRate = true }: { fallback?: string; withRate?: boolean } = {},
): string {
  const host = inst.host || fallback;
  const id = inst.instance ? ` (${dawShortInstance(inst.instance)})` : '';
  const rate = withRate && inst.sampleRate ? ` · ${inst.sampleRate} Hz` : '';
  return `${host}${id}${rate}`;
}

// ── The DAW audio tap (CGPC frames -> AudioWorklet -> ear's AnalyserNode) ─


const WORKLET_CODE = `
class CgDawPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.cap = 32768;
    this.left = new Float32Array(this.cap);
    this.right = new Float32Array(this.cap);
    this.readAt = 0;
    this.writeAt = 0;
    this.port.onmessage = (e) => {
      const { samples, channels } = e.data || {};
      if (!samples || !samples.length) return;
      const frames = channels === 2 ? (samples.length >> 1) : samples.length;
      const mask = this.cap - 1;
      const maxStore = this.cap - 1;
      const dropIn = frames > maxStore ? frames - maxStore : 0;
      const keep = frames - dropIn;
      const used = (this.writeAt - this.readAt) & mask;
      if (used + keep > maxStore) {
        this.readAt = (this.writeAt + keep - maxStore) & mask;
      }
      for (let i = 0; i < keep; i++) {
        const s = dropIn + i;
        const w = (this.writeAt + i) & mask;
        if (channels === 2) {
          this.left[w] = samples[s * 2];
          this.right[w] = samples[s * 2 + 1];
        } else {
          this.left[w] = samples[s];
          this.right[w] = samples[s];
        }
      }
      this.writeAt = (this.writeAt + keep) & mask;
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0];
    if (!out || !out.length) return true;
    const l = out[0];
    const r = out[1] || l;
    for (let i = 0; i < l.length; i++) {
      if (this.readAt !== this.writeAt) {
        l[i] = this.left[this.readAt];
        if (r !== l) r[i] = this.right[this.readAt];
        this.readAt = (this.readAt + 1) & (this.cap - 1);
      } else {
        l[i] = 0;
        if (r !== l) r[i] = 0;
      }
    }
    return true;
  }
}
registerProcessor('cg-daw-pcm', CgDawPcmProcessor);
`;

/*
  Everything the tap remembers lives in the tap. The first cut kept the ring, the
  active tap and the resampler's seven numbers at module scope, and fed frames
  through that hidden tap rather than the one useSoundSource holds in its ref: two
  owners of one piece of state, against the rule in CLAUDE.md ("one owner per piece
  of state"). Now startDawTap makes one TapState, the returned tap's feed() writes
  only into it, and a stopped tap is simply dropped with everything it held, so a
  second tap can never inherit the first one's phase or half-filled ring.
*/
interface Resampler {
  srcRate: number;
  dstRate: number;
  channels: number;
  expectedSeq: number;
  phase: number;
  prevL: number;
  prevR: number;
}

interface TapState {
  context: AudioContext;
  dest: MediaStreamAudioDestinationNode;
  worklet: AudioWorkletNode | null;
  nextTime: number;
  stopped: boolean;
  ring: Float32Array;
  window: Float32Array;
  write: number;
  lastPcmAt: number;
  rs: Resampler;
}

function resampleToRate(
  rs: Resampler,
  samples: Float32Array,
  channels: 1 | 2,
  srcRate: number,
  dstRate: number,
  seq: number,
): Float32Array {
  const frames = channels === 2 ? (samples.length >> 1) : samples.length;
  if (frames === 0 || srcRate === dstRate) {
    rs.srcRate = srcRate;
    rs.dstRate = dstRate;
    rs.channels = channels;
    rs.expectedSeq = (seq + frames) >>> 0;
    rs.phase = 0;
    if (frames > 0) {
      rs.prevL = channels === 2 ? samples[(frames - 1) * 2] : samples[frames - 1];
      rs.prevR = channels === 2 ? samples[(frames - 1) * 2 + 1] : rs.prevL;
    }
    return samples;
  }
  const reset =
    rs.srcRate !== srcRate ||
    rs.dstRate !== dstRate ||
    rs.channels !== channels ||
    (rs.expectedSeq !== -1 && (seq >>> 0) !== rs.expectedSeq);
  if (reset) {
    rs.srcRate = srcRate;
    rs.dstRate = dstRate;
    rs.channels = channels;
    rs.phase = 0;
    rs.prevL = samples[0];
    rs.prevR = channels === 2 ? samples[1] : samples[0];
  }
  const step = srcRate / dstRate;
  const maxOut = Math.ceil((frames + 1) / step) + 2;
  const out = new Float32Array(maxOut * channels);
  let pos = rs.phase;
  let outFrames = 0;
  while (pos < frames - 1) {
    if (pos < 0) {
      const frac = pos + 1;
      const inv = 1 - frac;
      const s0L = samples[0];
      const s0R = channels === 2 ? samples[1] : s0L;
      if (channels === 2) {
        out[outFrames * 2] = rs.prevL * inv + s0L * frac;
        out[outFrames * 2 + 1] = rs.prevR * inv + s0R * frac;
      } else {
        out[outFrames] = rs.prevL * inv + s0L * frac;
      }
    } else {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const inv = 1 - frac;
      if (channels === 2) {
        const i0 = idx * 2;
        const i1 = i0 + 2;
        out[outFrames * 2] = samples[i0] * inv + samples[i1] * frac;
        out[outFrames * 2 + 1] = samples[i0 + 1] * inv + samples[i1 + 1] * frac;
      } else {
        out[outFrames] = samples[idx] * inv + samples[idx + 1] * frac;
      }
    }
    outFrames++;
    pos += step;
  }
  rs.phase = pos - frames;
  rs.expectedSeq = (seq + frames) >>> 0;
  rs.prevL = channels === 2 ? samples[(frames - 1) * 2] : samples[frames - 1];
  rs.prevR = channels === 2 ? samples[(frames - 1) * 2 + 1] : rs.prevL;
  return out.subarray(0, outFrames * channels);
}

/** Feed a binary `CGPC` WebSocket frame into one tap's ring and worklet. */
function feedTap(tap: TapState, raw: ArrayBuffer | Uint8Array): DawPcmFrame | null {
  if (tap.stopped) return null;
  const frame = decodeDawPcm(raw);
  if (!frame) return null;
  const targetRate = tap.context.sampleRate;
  const { channels, sampleRate, seq, samples: rawSamples } = frame;
  const samples = resampleToRate(tap.rs, rawSamples, channels, sampleRate, targetRate, seq);
  const frames = channels === 2 ? (samples.length >> 1) : samples.length;
  for (let i = 0; i < frames; i++) {
    const mono = channels === 2 ? 0.5 * (samples[2 * i] + samples[2 * i + 1]) : samples[i];
    tap.ring[tap.write] = mono;
    tap.write = (tap.write + 1) & (ANALYSER_FFT_SIZE - 1);
  }
  if (typeof performance !== 'undefined') {
    tap.lastPcmAt = performance.now();
  }
  if (tap.context.state === 'suspended') {
    void tap.context.resume().catch(() => {});
  }
  if (tap.worklet) {
    tap.worklet.port.postMessage({ samples, channels });
  } else if (tap.context.state === 'running' && frames > 0) {
    const buf = tap.context.createBuffer(channels, frames, targetRate);
    if (channels === 2) {
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      for (let i = 0; i < frames; i++) {
        l[i] = samples[2 * i];
        r[i] = samples[2 * i + 1];
      }
    } else {
      buf.getChannelData(0).set(samples);
    }
    const src = tap.context.createBufferSource();
    src.buffer = buf;
    src.connect(tap.dest);
    const startAt = Math.max(tap.context.currentTime, tap.nextTime);
    src.start(startAt);
    tap.nextTime = startAt + frames / targetRate;
  }
  return frame;
}

export interface DawAudioTap {
  stream: MediaStream;
  context: AudioContext;
  /** Feed one binary `CGPC` frame from the show server; null when it does not decode or the tap is stopped. */
  feed: (raw: ArrayBuffer | Uint8Array) => DawPcmFrame | null;
  stop: () => void;
}

/**
 * Open the silent Web Audio tap for `AudioSource === 'daw'`.
 *
 * Plays `CGPC` frames through an `AudioWorkletNode` into a `MediaStream` shared
 * with `useAudioAnalyzer` in the same `AudioContext` (never to `destination` at
 * audible gain, because the DAW itself is already playing to the room).
 */
export function startDawTap(): DawAudioTap {
  const AudioCtor: typeof AudioContext =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new AudioCtor();
  const dest = context.createMediaStreamDestination();
  const silent = context.createGain();
  silent.gain.value = 0;
  silent.connect(context.destination);

  const tap: TapState = {
    context, dest, worklet: null, nextTime: 0, stopped: false,
    ring: new Float32Array(ANALYSER_FFT_SIZE),
    window: new Float32Array(ANALYSER_FFT_SIZE),
    write: 0,
    lastPcmAt: -Infinity,
    rs: { srcRate: 0, dstRate: 0, channels: 0, expectedSeq: -1, phase: 0, prevL: 0, prevR: 0 },
  };

  const nativeCreateAnalyser = context.createAnalyser.bind(context);
  context.createAnalyser = () => {
    const analyser = nativeCreateAnalyser();
    if (tap.worklet) {
      try { tap.worklet.connect(analyser); } catch { /* ignore */ }
    }
    const emulator = new AnalyserEmulator(context.sampleRate, ANALYSER_FFT_SIZE, ANALYSER_SMOOTHING);
    let lastStepAt = typeof performance !== 'undefined' ? performance.now() : 0;
    let lastFrame: { bins: Float32Array; timeDomainData: Uint8Array } | null = null;
    const stepEmulator = () => {
      const now = typeof performance !== 'undefined' ? performance.now() : lastStepAt + 16;
      const dtSec = Math.max(0.001, Math.min(0.25, (now - lastStepAt) / 1000));
      lastStepAt = now;
      const fresh = now - tap.lastPcmAt < 180;
      if (fresh) {
        const mask = ANALYSER_FFT_SIZE - 1;
        for (let i = 0; i < ANALYSER_FFT_SIZE; i++) {
          tap.window[i] = tap.ring[(tap.write + i) & mask];
        }
      } else {
        tap.window.fill(0);
      }
      lastFrame = emulator.frame(tap.window, ANALYSER_FFT_SIZE, dtSec);
      return lastFrame;
    };
    analyser.getFloatFrequencyData = (array: Float32Array<ArrayBuffer>) => {
      const f = stepEmulator();
      const n = Math.min(array.length, f.bins.length);
      for (let i = 0; i < n; i++) array[i] = f.bins[i];
    };
    analyser.getByteTimeDomainData = (array: Uint8Array<ArrayBuffer>) => {
      const f = lastFrame ?? stepEmulator();
      const n = Math.min(array.length, f.timeDomainData.length);
      for (let i = 0; i < n; i++) array[i] = f.timeDomainData[i];
    };
    analyser.getByteFrequencyData = (array: Uint8Array<ArrayBuffer>) => {
      const f = lastFrame ?? stepEmulator();
      bytesFromDb(f.bins, analyser.minDecibels, analyser.maxDecibels, array);
    };
    return analyser;
  };

  if (context.audioWorklet && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }));
    void context.audioWorklet
      .addModule(url)
      .then(() => {
        URL.revokeObjectURL(url);
        if (tap.stopped) return;
        const node = new AudioWorkletNode(context, 'cg-daw-pcm', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
        });
        node.connect(dest);
        node.connect(silent);
        tap.worklet = node;
      })
      .catch(() => {
        URL.revokeObjectURL(url);
      });
  }

  void context.resume().catch(() => {});

  return {
    stream: dest.stream,
    context,
    feed: (raw) => feedTap(tap, raw),
    stop: () => {
      tap.stopped = true;
      try { tap.worklet?.disconnect(); } catch { /* ignore */ }
      dest.stream.getTracks().forEach((t) => t.stop());
      void context.close().catch(() => {});
    },
  };
}
