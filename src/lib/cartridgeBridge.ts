/**
 * Live Cartridge runtime bridge (PLAN 34a-10).
 *
 * Pure typed-array / ref store (no React, no GPU imports) so `src/engine/frame/draw.ts`
 * can check `liveCartridgeActive()` at zero cost every frame and hand active WGSL
 * Cartridges straight to `WebGPUPostChain.cartridge(...)` with live solver fields.
 *
 * Also publishes `window.__cgCartridge` so Cartridge Studio, `?lamp` stage, LAN Lamp
 * daemons, and verification harnesses can hot-load WGSL Cartridges directly on top of
 * the live WebGPU fluid solver.
 */

export const CARTRIDGE_MAX_PARAMS = 64;
export const CARTRIDGE_AUDIO_BINS = 256;

export interface LiveCartridgeSpec {
  id: string;
  wgsl: string;
  params?: ArrayLike<number>;
  palette?: readonly [string, string, string];
  mix?: number;
  usesFeedback?: boolean;
}

export interface LiveCartridgeCompileStatus {
  revision: number;
  id: string;
  ok: boolean;
  error: string;
}

export interface LiveCartridgeState {
  active: boolean;
  revision: number;
  id: string;
  wgsl: string;
  mix: number;
  usesFeedback: boolean;
  params: Float32Array;
  paletteRgb: Float32Array;
  audioPixels: Uint8Array;
  audioRevision: number;
  compileStatus: LiveCartridgeCompileStatus;
}

function hexToRgbInto(hex: string, out: Float32Array, offset: number): void {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) {
    out[offset] = 0.96;
    out[offset + 1] = 0.62;
    out[offset + 2] = 0.04;
    return;
  }
  const n = parseInt(m[1], 16);
  out[offset] = ((n >> 16) & 255) / 255;
  out[offset + 1] = ((n >> 8) & 255) / 255;
  out[offset + 2] = (n & 255) / 255;
}

const state: LiveCartridgeState = {
  active: false,
  revision: 0,
  id: '',
  wgsl: '',
  mix: 1,
  usesFeedback: false,
  params: new Float32Array(CARTRIDGE_MAX_PARAMS),
  paletteRgb: new Float32Array([0.96, 0.62, 0.04, 0.93, 0.28, 0.6, 0.22, 0.74, 0.97]),
  audioPixels: new Uint8Array(CARTRIDGE_AUDIO_BINS * 2 * 4),
  audioRevision: 0,
  compileStatus: { revision: 0, id: '', ok: true, error: '' },
};

// Initialize waveform row (row 1) to neutral 128 so shaders reading audioTex before live FFT see silence.
for (let i = 0; i < CARTRIDGE_AUDIO_BINS; i++) {
  const o0 = i * 4;
  state.audioPixels[o0 + 3] = 255;
  const o1 = (CARTRIDGE_AUDIO_BINS + i) * 4;
  state.audioPixels[o1] = 128;
  state.audioPixels[o1 + 1] = 128;
  state.audioPixels[o1 + 2] = 128;
  state.audioPixels[o1 + 3] = 255;
}

/** Single-branch hot-path check read every frame by `draw.ts` (zero allocations). */
export function liveCartridgeActive(): boolean {
  return state.active;
}

/** Read the live Cartridge state singleton without allocating. */
export function readLiveCartridgeState(): LiveCartridgeState {
  return state;
}

/** Load or hot-swap a live WGSL Cartridge into the WebGPU post chain. */
export function loadLiveCartridge(spec: LiveCartridgeSpec): number {
  state.id = String(spec.id || 'cartridge').slice(0, 64);
  state.wgsl = String(spec.wgsl || '');
  state.mix = Number.isFinite(spec.mix) ? Math.max(0, Math.min(1, spec.mix as number)) : 1;
  state.usesFeedback = Boolean(spec.usesFeedback || /\bprevFrame\b/.test(state.wgsl));
  state.params.fill(0);
  if (spec.params) {
    const n = Math.min(CARTRIDGE_MAX_PARAMS, spec.params.length);
    for (let i = 0; i < n; i++) state.params[i] = Number(spec.params[i]) || 0;
  }
  if (spec.palette && spec.palette.length >= 3) {
    hexToRgbInto(spec.palette[0], state.paletteRgb, 0);
    hexToRgbInto(spec.palette[1], state.paletteRgb, 3);
    hexToRgbInto(spec.palette[2], state.paletteRgb, 6);
  }
  state.revision += 1;
  state.active = true;
  return state.revision;
}

/** Update live Cartridge control parameters (slots 0..63) in place without recompiling. */
export function setLiveCartridgeParams(params: ArrayLike<number>): void {
  const n = Math.min(CARTRIDGE_MAX_PARAMS, params.length);
  for (let i = 0; i < n; i++) state.params[i] = Number(params[i]) || 0;
}

/** Update wet/dry blend (0 = pure liquid plate, 1 = full Cartridge output). */
export function setLiveCartridgeMix(mix: number): void {
  state.mix = Number.isFinite(mix) ? Math.max(0, Math.min(1, mix)) : 1;
}

/** Copy live 256-bin FFT + 256-sample waveform into the Cartridge `audioTex` staging buffer. */
export function setLiveCartridgeAudio(fft: Uint8Array, wave?: Uint8Array): void {
  const px = state.audioPixels;
  const fLen = Math.min(CARTRIDGE_AUDIO_BINS, fft.length);
  for (let i = 0; i < fLen; i++) {
    const v = fft[i];
    const o = i * 4;
    px[o] = v; px[o + 1] = v; px[o + 2] = v; px[o + 3] = 255;
  }
  if (wave) {
    const wLen = Math.min(CARTRIDGE_AUDIO_BINS, wave.length);
    for (let i = 0; i < wLen; i++) {
      const v = wave[i];
      const o = (CARTRIDGE_AUDIO_BINS + i) * 4;
      px[o] = v; px[o + 1] = v; px[o + 2] = v; px[o + 3] = 255;
    }
  }
  state.audioRevision += 1;
}

/** Unload the active Cartridge so the WebGPU post chain releases its GPU resources. */
export function unloadLiveCartridge(): void {
  state.active = false;
  state.id = '';
  state.wgsl = '';
  state.revision += 1;
}

/** Recorded by `WebGPUCartridgePass` when async shader compilation settles. */
export function reportCartridgeCompile(revision: number, id: string, ok: boolean, error: string): void {
  state.compileStatus = { revision, id, ok, error };
}

export interface RegisteredBuiltInCartridge {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly usesFeedback: boolean;
  readonly defaultParams: readonly number[];
  readonly palette: readonly [string, string, string];
  readonly wgsl: string;
}

const builtInRegistry = new Map<string, RegisteredBuiltInCartridge>();

/** Register built-in WGSL cartridges (called once by engine/GPU modules). */
export function registerBuiltInCartridges(items: readonly RegisteredBuiltInCartridge[]): void {
  for (const item of items) builtInRegistry.set(item.id, item);
}

/** List registered built-in solver-driven Cartridge metadata. */
export function listBuiltInCartridges(): Array<{ id: string; name: string; description: string }> {
  return [...builtInRegistry.values()].map(({ id, name, description }) => ({ id, name, description }));
}

/** Load a registered built-in solver-driven Cartridge by id (e.g. 'rheoscopic-mica'). */
export function loadBuiltInCartridge(id: string, mix = 1): number {
  const item = builtInRegistry.get(id);
  if (!item) throw new Error(`Unknown built-in Cartridge "${id}". Available: ${[...builtInRegistry.keys()].join(', ')}`);
  return loadLiveCartridge({
    id: item.id,
    wgsl: item.wgsl,
    params: item.defaultParams,
    palette: item.palette,
    mix,
    usesFeedback: item.usesFeedback,
  });
}

if (typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>;
  w.__cgCartridge = {
    load: loadLiveCartridge,
    loadBuiltIn: loadBuiltInCartridge,
    listBuiltIns: listBuiltInCartridges,
    setParams: setLiveCartridgeParams,
    setMix: setLiveCartridgeMix,
    setAudio: setLiveCartridgeAudio,
    unload: unloadLiveCartridge,
    status: () => ({
      active: state.active,
      id: state.id,
      revision: state.revision,
      mix: state.mix,
      usesFeedback: state.usesFeedback,
      compile: state.compileStatus,
    }),
  };
}
