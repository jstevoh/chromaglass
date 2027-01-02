/**
 * Live Cartridge runtime bridge (PLAN 34a-10, 34a-10b).
 *
 * Pure typed-array / ref store (no React, no GPU imports) so `src/engine/frame/draw.ts`
 * can check `liveCartridgeActive()` at zero cost every frame and hand active WGSL
 * Cartridges straight to `WebGPUPostChain.cartridge(...)` with live solver fields.
 *
 * When the plate is not in this realm. The state below belongs to whichever realm
 * draws the frame. The week this was written it had no caller at all (read in the
 * review of 2027-01-02, item A14), and a caller on the page would have reached
 * nothing on two of the app's three hosts: with the engine in a worker, or in the
 * Mac app's helper, the page's copy of this module is a different copy from the one
 * the frame reads, exactly as the Logo Reveal's press was (lib/logoReveal.ts, 37x-12e).
 * So the page never writes the state itself. It says what it wants as a
 * `CartridgeAsk` (`askCartridge`), which is applied here and carried to every engine
 * thread that is open (`carryCartridge`, registered by components/plateWorker.ts as
 * the command `cartridge`), and applied again there (`applyCartridgeAsk`,
 * engine/workerHost.ts). The ask is plain JSON, with no typed array and no undefined
 * in it, because the Mac's wire is JSON. What is playing is remembered, so an engine
 * thread that opens later (a plate reopened, a lost device's replacement) is told at
 * once and does not come up bare. The shader's compile result goes the other way as
 * the engine event `cartridge` (`carryCartridgeReport`, `hearCartridgeReport`).
 *
 * There was a `window.__cgCartridge` here that loaded any text handed to it. Nothing
 * called it, it was not among the hooks declared in lib/checkHooks.ts, and it went
 * round the one door a stranger's file comes through (lib/cartridgeFile.ts), so it is
 * gone.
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
  lookColours?: boolean;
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
  /**
   * The cartridge is drawn in the colours of the look under it, as the tunnel is when a
   * look uses it as a lens, and `palette` is only what it falls back to. Said by a
   * built-in played from the shelf; a file keeps the colours its maker wrote.
   */
  lookColours: boolean;
  palette: readonly [string, string, string];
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
  lookColours: false,
  palette: ['#f59e0b', '#ec4899', '#38bdf8'],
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
  state.lookColours = spec.lookColours === true;
  if (spec.palette && spec.palette.length >= 3) {
    state.palette = [spec.palette[0], spec.palette[1], spec.palette[2]];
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

/**
 * How much of a compile error is kept and sent. The text is the GPU's, about a
 * stranger's shader, and one error per line of a half megabyte of code would be a
 * message as long as the code.
 */
export const CARTRIDGE_ERROR_MOST = 600;

/** What a shader's compile came to, as the page is told it: which cartridge, and the error's first lines when it failed. */
export interface CartridgeReport { id: string; ok: boolean; error: string }

let reportCarry: ((report: CartridgeReport) => void) | null = null;
const reportListeners = new Set<(report: CartridgeReport) => void>();

/** The engine's realm, when it is not the page's, gives the report its way home here (engine/workerHost.ts). */
export function carryCartridgeReport(to: ((report: CartridgeReport) => void) | null): void {
  reportCarry = to;
}

/** The page listens for what a compile came to (app/cartridgeShelf.ts). Returns the way to stop. */
export function onCartridgeReport(listener: (report: CartridgeReport) => void): () => void {
  reportListeners.add(listener);
  return () => { reportListeners.delete(listener); };
}

/** The page's end of a carried report (components/plateInbox.ts, the engine event `cartridge`). */
export function hearCartridgeReport(report: CartridgeReport): void {
  for (const listener of reportListeners) listener(report);
}

/** Recorded by `WebGPUCartridgePass` when async shader compilation settles, and told to whoever is listening, here or on the page. */
export function reportCartridgeCompile(revision: number, id: string, ok: boolean, error: string): void {
  const cut = error.length > CARTRIDGE_ERROR_MOST ? `${error.slice(0, CARTRIDGE_ERROR_MOST)}…` : error;
  state.compileStatus = { revision, id, ok, error: cut };
  const report: CartridgeReport = { id, ok, error: cut };
  hearCartridgeReport(report);
  reportCarry?.(report);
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

/**
 * What the page asks of the cartridge slot. `play` carries a file's own shader; `builtIn`
 * names one the engine already holds (the page never imports shader text: it lives in
 * `src/gpu/wgsl/`, registered by the frame). `set` moves the dials and the mix of what
 * is playing without a recompile. `stop` takes it off. Every field is JSON.
 */
export type CartridgeAsk =
  | { play: { id: string; wgsl: string; params: number[]; palette?: [string, string, string]; mix: number; usesFeedback: boolean } }
  | { builtIn: { id: string; params: number[]; mix: number } }
  | { set: { params?: number[]; mix?: number } }
  | { stop: true };

const carriers = new Set<(ask: CartridgeAsk) => void>();
/** What is playing, as it was asked for, and the last dials sent after it: what a newly opened engine thread is told. */
let playing: CartridgeAsk | null = null;
let lastSet: CartridgeAsk | null = null;

/**
 * Do an ask in this realm. The engine's realm calls this for a carried ask; the page's
 * `askCartridge` calls it for its own. `quiet` is the page's while another thread draws
 * the plate: that thread's word on a built-in it does not hold is the one to believe,
 * and the page's own copy of the list saying so first would be a second, wrong, answer.
 */
export function applyCartridgeAsk(ask: CartridgeAsk, quiet = false): void {
  if ('play' in ask) {
    loadLiveCartridge(ask.play);
  } else if ('builtIn' in ask) {
    const item = builtInRegistry.get(ask.builtIn.id);
    // Not a throw: an engine one build behind the page would take the frame loop down over a name it has not got.
    if (!item) { if (!quiet) reportCartridgeCompile(state.revision, ask.builtIn.id, false, 'This ChromaGlass does not have that cartridge built in.'); return; }
    loadLiveCartridge({ id: item.id, wgsl: item.wgsl, params: ask.builtIn.params, palette: item.palette, mix: ask.builtIn.mix, usesFeedback: item.usesFeedback, lookColours: true });
  } else if ('set' in ask) {
    if (!state.active) return;
    if (ask.set.params) setLiveCartridgeParams(ask.set.params);
    if (ask.set.mix !== undefined) setLiveCartridgeMix(ask.set.mix);
  } else {
    unloadLiveCartridge();
  }
}

/** The page's one way to the cartridge slot: done here, remembered, and carried to every engine thread that is open. */
export function askCartridge(ask: CartridgeAsk): void {
  if ('stop' in ask) { playing = null; lastSet = null; }
  else if ('set' in ask) { if (playing) lastSet = lastSet && 'set' in lastSet ? { set: { ...lastSet.set, ...ask.set } } : ask; }
  else { playing = ask; lastSet = null; }
  applyCartridgeAsk(ask, carriers.size > 0);
  for (const carry of carriers) carry(ask);
}

/**
 * An engine thread that is not in this realm registers how to reach it. It is told
 * what is playing at once, then every ask after. Returns the way to stop.
 */
export function carryCartridge(carry: (ask: CartridgeAsk) => void): () => void {
  carriers.add(carry);
  if (playing) { carry(playing); if (lastSet) carry(lastSet); }
  return () => { carriers.delete(carry); };
}
