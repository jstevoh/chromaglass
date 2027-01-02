/**
 * The page `npm run tunnelsteady` draws in (scripts/tunnelsteady.mjs): the
 * app's own lens pass (`WebGPUCartridgePass`) drawing one built-in lens over a
 * flat grey plate, with every sound input in the caller's hands.
 *
 * The lens is reached by its id (`findBuiltInPhysicsCartridge`), never by the
 * file its shader is written in, because that file is about to move: the check
 * has to read the same picture before and after the move. And the sound goes in
 * where the pass takes it, not through the app's ear: what the app feeds those
 * inputs today is partly a dial (the lens's `bass` is Frame Sway), so a check
 * through the ear would pass for as long as that stays unwired and no longer.
 *
 * The frame object is built loosely (`as unknown as CartridgeFrameInput`) on
 * purpose. The pass's inputs are growing this week (the dish's size for the
 * rebuilt lenses), and a lens that reads none of the new fields should not make
 * this page fail to build when they arrive.
 *
 * That looseness has a price: were the pass to rename `bass`, this page would
 * go on setting a field nobody reads and every picture would match. So the
 * caller can also hand in a lens of its own (`wgsl`), a few words that paint
 * the whole picture with one input, and ask whether the input arrived.
 */
import { WebGPUCartridgePass, type CartridgeFrameInput } from '../src/gpu/cartridgePass';
import { findBuiltInPhysicsCartridge } from '../src/gpu/wgsl/physicsCartridges';
import { CARTRIDGE_AUDIO_BINS, CARTRIDGE_MAX_PARAMS } from '../src/lib/cartridgeBridge';

export interface SteadyShot {
  id: string;
  width: number;
  height: number;
  seconds: number;
  /** The caller's own lens in place of the built-in one: the source of a `fn cartridge(uv: vec2f) -> vec4f`. */
  wgsl?: string;
  /** The sound inputs by the pass's own names (bass, mid, treble, level, hit, onset, energy, beatPhase, barPhase), each 0 to 1. */
  sound: Partial<Pick<CartridgeFrameInput, 'bass' | 'mid' | 'treble' | 'level' | 'hit' | 'onset' | 'energy' | 'beatPhase' | 'barPhase'>>;
  /** Every byte of the spectrum strip, 0 to 255. */
  spectrum: number;
}

export interface SteadyResult {
  /** Whether the pass drew (its shader compiled and it wrote the other texture of the pair). */
  drew: boolean;
  /** The drawn picture, RGBA 8 bit, row by row, base64. */
  rgba: string;
  errors: string[];
}

const FORMAT: GPUTextureFormat = 'rgba8unorm';
const hex = (h: string, o: number): number => parseInt(h.slice(o, o + 2), 16) / 255;

let devicePromise: Promise<GPUDevice> | null = null;
const device = (): Promise<GPUDevice> => devicePromise ??= (async () => {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no WebGPU adapter available');
  const features: GPUFeatureName[] = adapter.features.has('float32-filterable') ? ['float32-filterable'] : [];
  return adapter.requestDevice({ requiredFeatures: features });
})();

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

const api = {
  has: (id: string): boolean => !!findBuiltInPhysicsCartridge(id),

  async shot(spec: SteadyShot): Promise<SteadyResult> {
    const dev = await device();
    const errors: string[] = [];
    const onErr = (e: GPUUncapturedErrorEvent) => errors.push(e.error.message);
    dev.addEventListener('uncapturederror', onErr);
    const lens = spec.wgsl
      ? { id: spec.id, wgsl: spec.wgsl, palette: [] as string[], defaultParams: [] as number[] }
      : findBuiltInPhysicsCartridge(spec.id);
    if (!lens) { dev.removeEventListener('uncapturederror', onErr); return { drew: false, rgba: '', errors: [`no built-in lens is called ${spec.id}`] }; }

    const { width: w, height: h } = spec;
    const pair = [0, 1].map((i) => dev.createTexture({
      label: `tunnelsteady picture ${i}`,
      size: [w, h],
      format: FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    }));
    // The plate under the lens: one flat mid grey, the same in every shot, so nothing in the picture can
    // differ between two shots but what the lens itself drew.
    const grey = new Uint8Array(w * h * 4).fill(128);
    for (const t of pair) dev.queue.writeTexture({ texture: t }, grey, { bytesPerRow: w * 4 }, [w, h]);

    const palette = new Float32Array(9);
    lens.palette.forEach((c, i) => { palette[i * 3] = hex(c, 1); palette[i * 3 + 1] = hex(c, 3); palette[i * 3 + 2] = hex(c, 5); });
    const params = new Float32Array(CARTRIDGE_MAX_PARAMS);
    lens.defaultParams.forEach((v, i) => { params[i] = v; });
    const frame = {
      revision: spec.wgsl ? 434343 : 424242, id: lens.id, wgsl: lens.wgsl, usesFeedback: false,
      time: spec.seconds, frame: Math.round(spec.seconds * 60),
      bpm: 120, beatPhase: 0.25, barPhase: 0.0625,
      onset: 0, energy: 0, bass: 0, mid: 0, treble: 0, level: 0, hit: 0,
      ...spec.sound,
      gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: false,
      paletteRgb: palette, params,
      audioPixels: new Uint8Array(CARTRIDGE_AUDIO_BINS * 2 * 4).fill(spec.spectrum),
      audioRevision: 1,
    } as unknown as CartridgeFrameInput;

    // The pass compiles its shader when it first sees a revision and draws nothing until that is done, so
    // the page asks again until a draw lands. Each ask is its own encoder: one that drew nothing is dropped.
    const pass = new WebGPUCartridgePass(dev, FORMAT);
    let out = 0;
    for (let tries = 0; tries < 600 && out === 0; tries++) {
      const enc = dev.createCommandEncoder({ label: 'tunnelsteady draw' });
      out = pass.draw(enc, pair, 0, null, frame);
      dev.queue.submit([enc.finish()]);
      if (out === 0) await new Promise((r) => setTimeout(r, 50));
    }
    let rgba = '';
    if (out !== 0) {
      const row = Math.ceil((w * 4) / 256) * 256;
      const buf = dev.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = dev.createCommandEncoder({ label: 'tunnelsteady readback' });
      enc.copyTextureToBuffer({ texture: pair[out] }, { buffer: buf, bytesPerRow: row }, [w, h]);
      dev.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(buf.getMappedRange());
      const bytes = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) bytes.set(src.subarray(y * row, y * row + w * 4), y * w * 4);
      buf.unmap(); buf.destroy();
      rgba = toBase64(bytes);
    }
    await dev.queue.onSubmittedWorkDone();
    pass.dispose();
    for (const t of pair) t.destroy();
    dev.removeEventListener('uncapturederror', onErr);
    return { drew: out !== 0, rgba, errors };
  },
};

export type TunnelSteadyApi = typeof api;
Object.assign(window, { tunnelSteady: api, labReady: true });
