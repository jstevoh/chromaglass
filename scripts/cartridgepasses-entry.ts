/**
 * The page `npm run cartridgepasses` draws in (scripts/cartridgepasses.mjs): the app's own cartridge pass
 * on a bare device, taken through a list of steps by one pass object, with a count kept of everything it
 * asked the device for.
 *
 * A step is one cartridge at one size, drawn some number of times. The steps share the pass object because
 * half of what the check asks is about going from one to the next: a new cartridge starts from empty
 * buffers, a new size does too, and a cartridge with no passes gives the last one's textures back.
 *
 * The frame object is loose (`as unknown as CartridgeFrameInput`) so this page builds both before and after
 * the pass learns `passes` and `values`. What that hides, a field nobody reads, is what the numbers read back are for.
 *
 * The plate is a picture whose every pixel says where it is (red its column, green its row), so a picture
 * turned over or a texture read from the wrong place is seen and not only a wrong brightness.
 */
import { WebGPUCartridgePass, type CartridgeFrameInput, type PlateFluidFields } from '../src/gpu/cartridgePass';
import { CARTRIDGE_PREAMBLE_WGSL, wrapCartridgeWgsl } from '../src/gpu/wgsl/cartridge';
import {
  CARTRIDGE_AUDIO_BINS, askCartridge, carryCartridge, onCartridgeReport, readLiveCartridgeState,
  type CartridgeReport,
} from '../src/lib/cartridgeBridge';
import { addCartridgeFile, playCartridge, readCartridgeShelf, removeCartridge, stopCartridge } from '../src/app/cartridgeShelf';

export interface PassStep {
  revision: number;
  wgsl: string;
  passes?: Array<{ name: string; size: string }>;
  /** What a cartridge's script has set (34a-31, `npm run cartridgescript`, which draws on this page too). */
  values?: Array<{ name: string; value: number }>;
  /** Takes the shader, the passes and the values from the app's own live cartridge in place of `wgsl`, `passes` and `values`. */
  live?: boolean;
  width: number;
  height: number;
  /** How many times it is drawn once its shader has compiled. */
  draws: number;
  feedback?: boolean;
  /** Bind the solver's fields, each one known colour. */
  fields?: boolean;
  /** Overrides of the frame's numbers, by the pass's own names. */
  frame?: Record<string, number>;
  /** Draw on for this many more frames and count what those asked the device for. */
  settle?: number;
  /**
   * Its shader is asked for and not waited for, and its pipelines are held back until the next step's shader
   * is in: a compile that comes in last having been asked for first, which is the order that does the harm and
   * one that would otherwise depend on the machine.
   */
  hurried?: boolean;
  /** False where only what the pass asked for matters, and not the picture (a 4K one is 33 MB to carry back). */
  read?: boolean;
}

export interface Made { textures: number; views: number; groups: number; buffers: number; layouts: number; modules: number; pipelines: number }

export interface StepResult {
  compiled: CartridgeReport | null;
  drew: boolean;
  /** Frames drawn while its shader compiled and how many of them a picture came out of, and the same for three more after it would not. */
  during: { frames: number; drew: number };
  after: { frames: number; drew: number };
  /** The last picture, RGBA 8 bit, base64: this cartridge's, or after a shader that would not compile the one before it. */
  rgba: string;
  errors: string[];
  /** What the frames of `settle` asked the device for. */
  settled: Made;
  /**
   * Render passes begun in the last draw, and how many different names they were timed under. The profiler
   * keeps its milliseconds by name and averages a name it meets twice in a frame (kit.ts `GpuProfiler`), so
   * four passes under one name are read as one of middling length: 2.5 ms where 11 were spent. And a place
   * asked for and not put on the pass times nothing, so it is the pass's own descriptor that is looked at.
   */
  renderPasses: number;
  timed: number;
  /** Every texture the pass has made and not destroyed by the end of this step. */
  alive: Array<{ width: number; height: number; format: string }>;
  /** The shader text handed to the compiler in this step, and the bind group layouts each pipeline layout made so far holds. */
  shaders: string[];
  pipelineGroups: number[];
  groupEntries: number[];
}

const FORMAT: GPUTextureFormat = 'rgba8unorm';
/** What each solver field is filled with, so a lens can say which one it was given. */
export const FIELD_COLOURS = {
  vel: [0.25, -0.5, 0.75, 1.5], dye: [0.125, 0.375, 0.625, 0.875], derived: [-0.25, 0.5, -0.75, 2],
  surface: 0.0078125, mix: 0.8125, nematic: [0.1875, -0.3125, 0.4375, -0.5625], eta: 0.03125,
} as const;

export function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** Calls of these on the real device are counted, and the device the pass is given is otherwise the real one. */
export function watched(dev: GPUDevice) {
  const made: Made = { textures: 0, views: 0, groups: 0, buffers: 0, layouts: 0, modules: 0, pipelines: 0 };
  const alive = new Map<GPUTexture, { width: number; height: number; format: string }>();
  const shaders: string[] = []; const pipelineGroups: number[] = []; const groupEntries: number[] = [];
  const codeOf = new Map<GPUShaderModule, string>();
  const late = { code: '', gate: Promise.resolve(), open: () => {}, held: [] as Promise<unknown>[] };
  const own: Record<string, unknown> = {
    createTexture(d: GPUTextureDescriptor) {
      made.textures += 1;
      const t = dev.createTexture(d);
      alive.set(t, { width: t.width, height: t.height, format: t.format });
      const destroy = t.destroy.bind(t); const view = t.createView.bind(t);
      t.destroy = () => { alive.delete(t); destroy(); };
      t.createView = (v?: GPUTextureViewDescriptor) => { made.views += 1; return view(v); };
      return t;
    },
    createBindGroup(d: GPUBindGroupDescriptor) { made.groups += 1; return dev.createBindGroup(d); },
    createBuffer(d: GPUBufferDescriptor) { made.buffers += 1; return dev.createBuffer(d); },
    createBindGroupLayout(d: GPUBindGroupLayoutDescriptor) { made.layouts += 1; groupEntries.push([...d.entries].length); return dev.createBindGroupLayout(d); },
    createPipelineLayout(d: GPUPipelineLayoutDescriptor) { made.layouts += 1; pipelineGroups.push([...d.bindGroupLayouts].length); return dev.createPipelineLayout(d); },
    createShaderModule(d: GPUShaderModuleDescriptor) { made.modules += 1; shaders.push(d.code); const m = dev.createShaderModule(d); codeOf.set(m, d.code); return m; },
    createRenderPipeline(d: GPURenderPipelineDescriptor) { made.pipelines += 1; return dev.createRenderPipeline(d); },
    createRenderPipelineAsync(d: GPURenderPipelineDescriptor) {
      made.pipelines += 1;
      if (!late.code || !(codeOf.get(d.vertex.module) ?? '').includes(late.code)) return dev.createRenderPipelineAsync(d);
      const p = late.gate.then(() => dev.createRenderPipelineAsync(d));
      late.held.push(p);
      return p;
    },
  };
  const device = new Proxy(dev, {
    get(target, key) {
      if (typeof key === 'string' && key in own) return own[key];
      const v = Reflect.get(target, key, target) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
  /** Hold back the pipelines of this shader, and let them in: `letIn` comes back once the pass has had them. */
  const holdBack = (code: string) => { late.code = code; late.held = []; late.gate = new Promise((done) => { late.open = done; }); };
  const letIn = async () => {
    if (!late.code) return;
    late.open();
    await new Promise((r) => setTimeout(r, 0));
    await Promise.allSettled(late.held);
    await new Promise((r) => setTimeout(r, 20));
    late.code = '';
  };
  return { device, made, alive, holdBack, letIn, shaders, pipelineGroups, groupEntries };
}

let devicePromise: Promise<GPUDevice> | null = null;
export const realDevice = (): Promise<GPUDevice> => devicePromise ??= (async () => {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no WebGPU adapter available');
  const features: GPUFeatureName[] = adapter.features.has('float32-filterable') ? ['float32-filterable'] : [];
  return adapter.requestDevice({ requiredFeatures: features });
})();

/** The plate: pixel (x, y) is (x, y, 77) of 255, so 256 pixels a side is the most a step may be if it reads it back. */
export function plateBytes(w: number, h: number): Uint8Array<ArrayBuffer> {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([x & 255, y & 255, 77, 255], (y * w + x) * 4);
  return px;
}

function solverFields(dev: GPUDevice): { fields: PlateFluidFields; drop: () => void } {
  const N = 4;
  const flat = (label: string, colour: readonly number[] | number, format: GPUTextureFormat) => {
    const lanes = typeof colour === 'number' ? 1 : 4;
    const t = dev.createTexture({ label, size: [N, N], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const data = new Float32Array(N * N * lanes);
    for (let i = 0; i < data.length; i++) data[i] = typeof colour === 'number' ? colour : colour[i % 4];
    dev.queue.writeTexture({ texture: t }, data, { bytesPerRow: N * 4 * lanes, rowsPerImage: N }, [N, N]);
    return t;
  };
  // The solver's own three are half floats. They are cleared to their colour here, which writes any format exactly.
  const half = (label: string, c: readonly number[]) => {
    const t = dev.createTexture({ label, size: [N, N], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
    const enc = dev.createCommandEncoder();
    enc.beginRenderPass({ colorAttachments: [{ view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: c[0], g: c[1], b: c[2], a: c[3] } }] }).end();
    dev.queue.submit([enc.finish()]);
    return t;
  };
  const C = FIELD_COLOURS;
  const vel = half('vel', C.vel); const dye = half('dye', C.dye); const derived = half('derived', C.derived);
  const surfaceHeight = flat('surface', C.surface, 'r32float'); const mix = flat('mix', C.mix, 'r32float'); const nematicQ = flat('nematic', C.nematic, 'rgba32float');
  const faradayEta = dev.createBuffer({ size: N * N * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  dev.queue.writeBuffer(faradayEta, 0, new Float32Array(N * N).fill(C.eta));
  return {
    fields: { size: N, vel, dye, derived, faradayEta, faradayN: N, surfaceHeight, mix, nematicQ },
    drop: () => { for (const t of [vel, dye, derived, surfaceHeight, mix, nematicQ]) t.destroy(); faradayEta.destroy(); },
  };
}

/** The dials and the colours every step is drawn with: each a number of its own, held exactly by a float. */
export const DIAL = (i: number): number => i + 0.25;
export const COLOUR = (i: number): number => (i + 1) / 16;

const api = {
  /**
   * One pass object through every step. `afterDispose` is what it still held once it was disposed.
   *
   * One picture may outlive the pass: the 256 by 256 noise, which since 34a-rev-3 is made once for a graphics card and
   * shared by every pass on it. One and no more, so a second pass is made and taken down before the count: a noise of
   * each pass's own that nobody lets go is two by then, and the second is counted as left.
   */
  async steps(steps: PassStep[]): Promise<{ results: StepResult[]; afterDispose: number }> {
    const dev = await realDevice();
    const errors: string[] = [];
    const onErr = (e: GPUUncapturedErrorEvent) => { e.preventDefault(); errors.push(e.error.message); };
    dev.addEventListener('uncapturederror', onErr);
    const w = watched(dev);
    const pass = new WebGPUCartridgePass(w.device, FORMAT);
    const results: StepResult[] = [];
    const solver = solverFields(dev);
    const params = new Float32Array(64).map((_, i) => DIAL(i));
    const paletteRgb = new Float32Array(9).map((_, i) => COLOUR(i));
    const audioPixels = new Uint8Array(CARTRIDGE_AUDIO_BINS * 2 * 4);
    // The spectrum's row is 51 throughout and the waveform's 204: 0.2 and 0.8.
    audioPixels.fill(51, 0, CARTRIDGE_AUDIO_BINS * 4); audioPixels.fill(204, CARTRIDGE_AUDIO_BINS * 4);

    let seen = -1;
    for (const s of steps) {
      const from = { shaders: w.shaders.length, errors: errors.length };
      const pair = [0, 1].map((i) => dev.createTexture({
        label: `picture ${i}`, size: [s.width, s.height], format: FORMAT,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
      }));
      dev.queue.writeTexture({ texture: pair[0] }, plateBytes(s.width, s.height), { bytesPerRow: s.width * 4 }, [s.width, s.height]);
      const state = readLiveCartridgeState();
      const frame = {
        revision: s.revision, id: `step-${s.revision}`,
        wgsl: s.live ? state.wgsl : s.wgsl,
        passes: s.live ? (state as unknown as { passes?: unknown }).passes : s.passes,
        values: s.live ? (state as unknown as { values?: unknown }).values : s.values,
        usesFeedback: s.live ? state.usesFeedback : s.feedback === true,
        time: 0, frame: 0, bpm: 0, beatPhase: 0, barPhase: 0, onset: 0, energy: 0, bass: 0, mid: 0, treble: 0, level: 0, hit: 0,
        gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: false,
        ...s.frame,
        paletteRgb, params, audioPixels, audioRevision: 1,
      } as unknown as CartridgeFrameInput;
      let renderPasses = 0; let timed = 0;
      const during = { frames: 0, drew: 0 }; const after = { frames: 0, drew: 0 };
      const draw = (): number => {
        const enc = dev.createCommandEncoder();
        const begin = enc.beginRenderPass.bind(enc);
        renderPasses = 0; timed = 0;
        const names = new Set<string>();
        enc.beginRenderPass = (d) => {
          renderPasses += 1;
          const { timestampWrites: place, ...rest } = d;
          if (place) names.add((place as unknown as { name: string }).name);
          timed = names.size;
          return begin(rest);
        };
        const out = pass.draw(enc, pair, 0, s.fields ? solver.fields : null, frame, (name) => ({ name }) as unknown as GPURenderPassTimestampWrites);
        dev.queue.submit([enc.finish()]);
        return out;
      };

      let compiled: CartridgeReport | null = null;
      if (s.revision !== seen) {
        seen = s.revision;
        // Frames go on being drawn while it compiles, as the app goes on drawing: whatever was playing before is
        // still on, with its own buffers, and nothing it writes may be found in the new one's.
        const off = onCartridgeReport((r) => { if (r.id === frame.id) compiled = r; });
        if (s.hurried) w.holdBack(s.wgsl);
        const until = performance.now() + 20_000;
        do {
          during.frames += 1; during.drew += draw();
          if (s.hurried) break;
          await new Promise((r) => setTimeout(r, 0));
        } while (!compiled && performance.now() < until);
        off();
        if (!s.hurried && !compiled) throw new Error(`step ${s.revision}: no word of its shader in 20 seconds`);
        if (!s.hurried) await w.letIn();
      }
      if (s.hurried) { await dev.queue.onSubmittedWorkDone(); for (const t of pair) t.destroy(); continue; }
      let out = 0;
      // What was playing goes on playing when the new one will not compile.
      if (compiled && !(compiled as CartridgeReport).ok) for (let i = 0; i < 3; i++) { after.frames += 1; after.drew += draw(); }
      const settled: Made = { textures: 0, views: 0, groups: 0, buffers: 0, layouts: 0, modules: 0, pipelines: 0 };
      if (compiled === null || (compiled as CartridgeReport).ok) {
        for (let i = 0; i < s.draws; i++) out = draw();
        if (s.settle) {
          const was = { ...w.made };
          for (let i = 0; i < s.settle; i++) out = draw();
          for (const k of Object.keys(settled) as Array<keyof Made>) settled[k] = w.made[k] - was[k];
        }
      }
      let rgba = '';
      if ((out === 1 || after.drew === 3) && s.read !== false) {
        const row = Math.ceil((s.width * 4) / 256) * 256;
        const buf = dev.createBuffer({ size: row * s.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = dev.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: pair[1] }, { buffer: buf, bytesPerRow: row }, [s.width, s.height]);
        dev.queue.submit([enc.finish()]);
        await buf.mapAsync(GPUMapMode.READ);
        const src = new Uint8Array(buf.getMappedRange());
        const bytes = new Uint8Array(s.width * s.height * 4);
        for (let y = 0; y < s.height; y++) bytes.set(src.subarray(y * row, y * row + s.width * 4), y * s.width * 4);
        buf.unmap(); buf.destroy();
        rgba = base64(bytes);
      }
      await dev.queue.onSubmittedWorkDone();
      // One turn of the page, for an error the queue reported after the work was done.
      await new Promise((r) => setTimeout(r, 0));
      for (const t of pair) t.destroy();
      results.push({
        compiled, drew: out === 1, during, after, rgba, errors: errors.slice(from.errors), settled, renderPasses, timed,
        alive: [...w.alive.values()], shaders: w.shaders.slice(from.shaders), pipelineGroups: [...w.pipelineGroups], groupEntries: [...w.groupEntries],
      });
    }
    pass.dispose();
    solver.drop();
    dev.removeEventListener('uncapturederror', onErr);
    new WebGPUCartridgePass(w.device, 'rgba8unorm').dispose();
    const noise = [...w.alive.keys()].filter((t) => t.label === 'cartridge noise' && t.width === 256 && t.height === 256).length;
    return { results, afterDispose: w.alive.size - Math.min(1, noise) };
  },

  /** What today's wrapper makes of a shader, for the page's own shader text to be held against. */
  wrapped: (wgsl: string): string => wrapCartridgeWgsl(wgsl),
  preamble: (): string => CARTRIDGE_PREAMBLE_WGSL,

  /** A file opened on the shelf and played: what an engine in another thread is sent, and what this realm's frame would read. */
  shelf(text: string): { error: string | null; asks: unknown[]; passes: unknown; afterPlain: unknown } {
    const asks: unknown[] = [];
    const un = carryCartridge((ask) => asks.push(JSON.parse(JSON.stringify(ask))));
    addCartridgeFile(text);
    const snap = readCartridgeShelf();
    const row = snap.rows.find((r) => !r.builtIn);
    const passesNow = () => (readLiveCartridgeState() as unknown as { passes?: unknown }).passes ?? null;
    let passes: unknown = null;
    if (row) { playCartridge(row.id); passes = JSON.parse(JSON.stringify(passesNow())); }
    un();
    // Then another cartridge with none: the last one's may not stay behind.
    askCartridge({ play: { id: 'plain', wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }', params: [], mix: 1, usesFeedback: false } });
    const afterPlain = JSON.parse(JSON.stringify(passesNow()));
    if (row) playCartridge(row.id);
    return { error: snap.error, asks, passes, afterPlain };
  },
  unshelve(): void {
    stopCartridge();
    for (const r of readCartridgeShelf().rows) if (!r.builtIn) removeCartridge(r.id);
  },
};

export type CartridgePassesApi = typeof api;
Object.assign(window, { cartridgePasses: api, labReady: true });
