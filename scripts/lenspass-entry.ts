// Bundled into a page by scripts/lab.mjs for `npm run lenspass` (PLAN
// 34a-rev-3, -5 and -6): the lab's real solver and a real plate, drawn by the
// app's own painter (`makeDraw`, src/engine/frame/draw.ts) through the real
// post chain and lens pass, with a watch on the device that says what each
// frame made, compiled and drew. Its own entry, as lab-lens.ts is: that one
// calls the lens pass by hand, and all three faults this check is about live
// in what the painter does around the pass (when it is dropped, what size it
// is given, and what was drawn under it), so nothing short of the painter
// shows them.
import './lab-entry.ts';
import { makeDraw } from '../src/engine/frame/draw';
import { makeGpuState } from '../src/engine/gpuState';
import type { WebGPUFluid } from '../src/gpu/fluid';
import { displayMayMask } from '../src/gpu/displayLean';
import { WebGPUPlate, setLeanDisplay } from '../src/gpu/plate';
import * as cartridgePass from '../src/gpu/cartridgePass';
import { WebGPUPostChain } from '../src/gpu/post';
import { openingOf } from '../src/gpu/opening';
import { BubbleField } from '../src/lib/bubbles';
import { loadLiveCartridge, readLiveCartridgeState, unloadLiveCartridge } from '../src/lib/cartridgeBridge';
import { DEFAULT_OUTPUT, normalizeOutput } from '../src/lib/outputConfig';
import { PHYSICS_LOOKS } from '../src/presetsPhysics';
import type { FrameView } from '../src/sim/frameTypes';
import type { FluidSimulation } from '../src/sim/fluidSimulation';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';

const lab = (window as unknown as { lab: { solver(): WebGPUFluid & { device: GPUDevice } } }).lab;

/** The switch the half-size lens brings with it (brief 6640): `export const lensSizeTest = { whole: false }`. By a name held in a variable, so the bundler does not warn that today's file has none. */
const SIZE_TEST = ['lens', 'SizeTest'].join('');
type SizeTest = Record<string, { whole: boolean } | undefined>;

/** What one frame asked the device for. */
interface Seen {
  /** Every render pass in the frame, in order: its label and the width and height of what it drew into. */
  passes: { label: string; w: number; h: number }[];
  /** Compute passes by label: the plate's surface and the liquid's derived fields are among them. */
  compute: string[];
  modules: string[];
  pipelines: string[];
  /** Textures made, as `label WxH`. */
  textures: string[];
  /** Pictures sent over from the page's own memory, as `label WxH`: a picture worked out again in JavaScript has to be sent again, whatever texture it goes into. */
  uploads: string[];
  errors: string[];
}
const fresh = (): Seen => ({ passes: [], compute: [], modules: [], pipelines: [], textures: [], uploads: [], errors: [] });
let seen = fresh();
/** Every GPU error since the page opened, whichever frame it was told of in. A refused submit leaves the last picture standing, and two readings of one picture agree. */
const errors: string[] = [];
/** Every place in the profiler the painter has asked for since the page opened, and those whose pass then never began, by label. See `places`. */
let places = 0;
const unbegun = new Map<string, number>();
let asked: string[] = [];
/** A pass's place in the profiler, as the painter is handed it: a name, and nothing for the GPU. */
const place = (label: string) => { places++; asked.push(label); return { label } as unknown as GPURenderPassTimestampWrites & GPUComputePassTimestampWrites; };
/** A pass has begun: its place is taken, and comes out of what the GPU is told. */
const begins = <T extends { timestampWrites?: unknown }>(p: T | undefined): T | undefined => {
  if (!p?.timestampWrites) return p;
  const { timestampWrites, ...rest } = p;
  const i = asked.indexOf((timestampWrites as { label: string }).label);
  if (i >= 0) asked.splice(i, 1);
  return rest as T;
};
/** Textures alive now, for "what does a lens that is off still hold". */
const alive = new Set<GPUTexture>();
const texOf = new WeakMap<GPUTextureView, GPUTexture>();
/** The middle share of every picture-shaped pass that is really shaded (1: all of it). See `crop` in `Ask`. */
let share = 1;
let shape = 1;

const cropOf = (w: number, h: number) => {
  // Even, and a whole number of the half-size picture's texels too, so the two sizes shade the same piece of the picture.
  const cw = Math.max(8, Math.round((w * share) / 8) * 8), ch = Math.max(8, Math.round((h * share) / 8) * 8);
  return { x: Math.floor((w - cw) / 16) * 8, y: Math.floor((h - ch) / 16) * 8, w: cw, h: ch };
};

/*
  The watch. It sits on the device and its encoders rather than on the pass's
  own methods: a fix is free to rename or move anything inside
  cartridgePass.ts and the count still means the same thing.
*/
const watched = new WeakSet<GPUDevice>();
function watch(device: GPUDevice): void {
  if (watched.has(device)) return;
  watched.add(device);
  device.addEventListener('uncapturederror', (e) => { const m = (e as GPUUncapturedErrorEvent).error.message.slice(0, 300); seen.errors.push(m); errors.push(m); });
  const wrap = <K extends keyof GPUDevice>(name: K, note: (desc: { label?: string }) => void) => {
    const was = (device[name] as unknown as (d: unknown) => unknown).bind(device);
    (device as unknown as Record<string, unknown>)[name] = (d: { label?: string }) => { note(d); return was(d); };
  };
  wrap('createShaderModule', (d) => seen.modules.push(d.label ?? '?'));
  for (const k of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync'] as const) wrap(k, (d) => seen.pipelines.push(d.label ?? '?'));
  const tex = device.createTexture.bind(device);
  device.createTexture = (d) => {
    const t = tex(d);
    seen.textures.push(`${d.label ?? '?'} ${t.width}x${t.height}`);
    alive.add(t);
    const view = t.createView.bind(t), end = t.destroy.bind(t);
    t.createView = (v) => { const made = view(v); texOf.set(made, t); return made; };
    t.destroy = () => { alive.delete(t); end(); };
    return t;
  };
  const upload = device.queue.writeTexture.bind(device.queue);
  device.queue.writeTexture = (to, data, layout, size) => {
    const [w, h] = Symbol.iterator in size ? [...size] : [size.width, size.height];
    seen.uploads.push(`${to.texture.label || '?'} ${w}x${h ?? 1}`);
    upload(to, data, layout, size);
  };
  const enc = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (d) => {
    const e = enc(d);
    const render = e.beginRenderPass.bind(e), compute = e.beginComputePass.bind(e);
    e.beginRenderPass = (given) => {
      const p = begins(given)!;
      const to = [...p.colorAttachments][0]?.view;
      const t = to ? (to instanceof GPUTexture ? to : texOf.get(to)) : undefined;
      const w = t?.width ?? 0, h = t?.height ?? 0;
      seen.passes.push({ label: p.label ?? '?', w, h });
      const pass = render(p);
      // The plate's own picture is about to be covered by the known one: the pass runs, and shades nothing. At 4K it was three quarters of a frame's wait.
      if (stage?.under && share < 1 && p.label === 'plate') pass.setScissorRect(0, 0, 0, 0);
      else if (share < 1 && w && Math.abs(w / h - shape) < 0.02) { const c = cropOf(w, h); pass.setScissorRect(c.x, c.y, c.w, c.h); }
      return pass;
    };
    e.beginComputePass = (p) => { seen.compute.push(p?.label ?? '?'); return compute(begins(p)); };
    return e;
  };
}

const UNDER_WGSL = /* wgsl */ `
struct Under { rgba: vec4f, soft: vec4f }
@group(0) @binding(0) var<uniform> P: Under;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let even = (u32(at.x) + u32(at.y)) % 2u == 0u;
  // Soft pools of colour some forty pixels across and up, as a liquid's are, for the questions that compare two sizes of picture.
  let pools = P.soft.x * vec3f(sin(at.x * 0.031) * sin(at.y * 0.043), sin(at.x * 0.052 + at.y * 0.021), sin(at.y * 0.064 - at.x * 0.017));
  return vec4f(clamp(P.rgba.rgb + pools + vec3f(select(0.0, P.rgba.a, even)), vec3f(0.0), vec3f(1.0)), 1.0);
}`;

/** One stage: a size of picture, its plate, its painter and the picture it paints into. */
interface Stage { w: number; h: number; device: GPUDevice; plate: WebGPUPlate; gpu: ReturnType<typeof makeGpuState>; target: GPUTexture; paint: (view: FrameView, fluids: FluidSimulation[]) => void; fluids: FluidSimulation[]; under: [number, number, number, number] | null; pools: number; frames: number }
let stage: Stage | null = null;

interface Ask {
  settings?: Partial<VisualizerSettings>;
  /** The frame's moment in seconds; a sixtieth on from the last when left out. */
  seconds?: number;
  /** The frame's number, which the grain and the effects are seeded by; the count of frames drawn when left out. */
  n?: number;
  /** How close the shot is; 1 when left out, and below it the plate's edge comes into the picture. */
  zoom?: number;
}

function viewOf(settings: VisualizerSettings, seconds: number, n: number, zoom: number): FrameView {
  return {
    settings, time: seconds, seconds, fxFrame: n, fxSeed: 7, postTest: null, postForce: false, cutTurn: 0,
    shot: { cx: 0.5, cy: 0.5, zoom, whip: 0 }, macroOn: false, macroAmount: 0, isDarkBlend: false, flowRate: 0, cellClock: 0,
    rotations: [0, 0], harmony: [0, 1, 2, 3], lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 }, magnets: [], gelAngle: 0, moireTurn: 0, kaleidoPhase: 0,
    layer1: { zoom: 1, dx: 0, dy: 0 }, bubbles: { count: 0, strength: 0, amount: 0 },
    bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
    dimmerGain: 1, filmLevel: 0.05, filmGain: 3, mark: null, film: { kind: 'none', video: null, stream: null, url: null },
    audio: { pitchClass: 0, brightness: 0, beatPhase: 0, beatSway: 0 }, beadMask: null, outputCfg: normalizeOutput(DEFAULT_OUTPUT),
  };
}

const api = {
  /** The lenses the painter draws, by Lens Type, and the looks that wear them with each one's own strength. */
  facts() {
    return {
      lenses: cartridgePass.BUILT_IN_LENSES.map((l) => ({ id: l.id, feedback: l.usesFeedback })),
      looks: PHYSICS_LOOKS.filter((p) => (p.settings.physicsLens ?? 0) > 0).map((p) => ({ id: p.id, kind: p.settings.physicsLensType ?? 0, mix: p.settings.physicsLens!, settings: p.settings })),
      sizeTest: !!(cartridgePass as unknown as SizeTest)[SIZE_TEST],
    };
  },

  /**
   * A new stage on the lab's solver (call lab.create first). `share` below 1
   * shades only the middle of every picture-shaped pass: a 4K picture is
   * eight million pixels, and the tunnel's 68 steps on each would hold the
   * software renderer for minutes, while the texture sizes, the shaders'
   * resolution and the pixels inside the piece are all the real ones.
   */
  open(w: number, h: number, piece = 1) {
    this.close();
    const device = lab.solver().device;
    watch(device);
    share = piece; shape = w / h;
    const format: GPUTextureFormat = 'rgba8unorm';
    const target = device.createTexture({ label: 'lenspass screen', size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING });
    const plate = new WebGPUPlate(device, format);
    const gpu = makeGpuState();
    const fluids = [{ gpu: lab.solver() } as unknown as FluidSimulation];
    const st = { w, h, device, plate, gpu, target, fluids, under: null, pools: 0, frames: 0 } as unknown as Stage;
    const at = {
      device, format, screen: { hdr: false }, hdrNow: false, screenTop: 1, screenGamut: 0, painted: false,
      profiler: { renderPass: place, pass: place }, riders: [] as unknown[],
      paint: null as null | ((enc: GPUCommandEncoder, view: GPUTextureView) => boolean),
      screenFor() {},
      frame() {
        if (!this.paint) return null;
        const enc = device.createCommandEncoder({ label: 'lenspass frame' });
        this.paint(enc, target.createView());
        device.queue.submit([enc.finish()]);
        return target;
      },
    };
    gpu.stage = at as never;
    /*
      A known picture laid where the plate's own goes, for the two questions
      about the picture under the lens. The plate still does all its work
      first: the liquid's fields, the surface and its own display are what
      the lens reads beside the picture, and what the third line counts.
    */
    const ubo = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const pipes = new Map<string, GPURenderPipeline>();
    const draw = plate.draw.bind(plate);
    plate.draw = ((...a: Parameters<WebGPUPlate['draw']>) => {
      draw(...a);
      if (!st.under) return;
      const fmt = (a[6] ?? format) as GPUTextureFormat;
      let pipe = pipes.get(fmt);
      if (!pipe) {
        const module = device.createShaderModule({ label: 'lenspass under', code: UNDER_WGSL });
        pipe = device.createRenderPipeline({ label: 'lenspass under', layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format: fmt }] } });
        pipes.set(fmt, pipe);
      }
      device.queue.writeBuffer(ubo, 0, new Float32Array([...st.under, st.pools, 0, 0, 0]));
      const pass = a[0].beginRenderPass({ label: 'lenspass under', colorAttachments: [{ view: a[1], loadOp: 'clear', storeOp: 'store' }] });
      pass.setPipeline(pipe);
      pass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubo } }] }));
      pass.draw(3); pass.end();
    }) as WebGPUPlate['draw'];
    st.paint = makeDraw({ width: w, height: h } as HTMLCanvasElement, at as never, plate, gpu, {
      fluidsRef: { current: fluids }, bubblesRef: { current: new BubbleField(64) }, isActiveRef: { current: true }, drainFrameRef: { current: 0 }, isDraftRef: { current: false },
      upload: (_kind: unknown, fn: () => void) => fn(), scopedFrame: (_d: unknown, fn: () => void) => fn(), scopeNext: () => {}, c01: (v: number) => Math.max(0, Math.min(1, v)),
    } as never) as unknown as Stage['paint'];
    stage = st;
  },

  close() {
    if (!stage) return;
    stage.gpu.chain?.dispose(); stage.gpu.camera?.dispose(); stage.plate.dispose(); stage.target.destroy();
    stage = null;
    unloadLiveCartridge();
  },

  /** The picture under the lens: a colour, and how much brighter its every other pixel is (a checkerboard one pixel fine), with soft pools of colour in it or none; null for the plate's own. */
  under(u: [number, number, number, number] | null, pools = 0) { stage!.under = u; stage!.pools = pools; },

  /** Ask for the lens whole at any picture size, or as the app draws it. False when cartridgePass.ts has no such switch yet. */
  whole(on: boolean) {
    const t = (cartridgePass as unknown as SizeTest)[SIZE_TEST];
    if (!t) return false;
    t.whole = on;
    return true;
  },

  /** One frame of the app, and what it asked the device for. */
  frame(ask: Ask = {}): Seen {
    const st = stage!;
    st.frames++;
    const settings = { ...DEFAULT_SETTINGS, ...ask.settings } as VisualizerSettings;
    // The plate's display with only what this look can turn on, as the app's own opening builds it: the whole one is past what the software renderer's stack holds (19ak-a9b).
    setLeanDisplay(st.device, 'rgba16float', displayMayMask(settings));
    asked = [];
    st.paint(viewOf(settings, ask.seconds ?? 1 + st.frames / 60, ask.n ?? st.frames, ask.zoom ?? 1), st.fluids);
    for (const label of asked) unbegun.set(label, (unbegun.get(label) ?? 0) + 1);
    return this.taken();
  },

  /** The places asked for in every frame so far, and those left empty: `label xN`. */
  places() { return { asked: places, empty: [...unbegun].map(([label, n]) => `${label} x${n}`) }; },

  /** Build ahead what the app builds ahead for the lens (the chain's own list) and the copy a plate kept between steps is shown with. True when all of it was built. */
  async prepare() {
    const { device } = lab.solver();
    const mine = WebGPUPostChain.prepare(device, 'rgba8unorm', openingOf(DEFAULT_SETTINGS)).filter((p) => /lens|cartridge/i.test(p.key));
    const made = [await WebGPUPlate.prepareKept(device, 'rgba8unorm')];
    for (const p of mine) made.push(await p.build());
    return made.every(Boolean) && mine.length > 0;
  },

  /** Every GPU error since the page opened, once all the work asked for has been done. */
  async errors() { await lab.solver().device.queue.onSubmittedWorkDone(); await new Promise((r) => setTimeout(r, 50)); return [...errors]; },

  /** What was asked for since the last time this was read. A compile goes on between two frames, so what it asks for there is the next frame's, not nobody's. */
  taken(): Seen { const s = seen; seen = fresh(); return s; },

  /** Frames until the lens asked for is the one drawn, up to half a minute; what they all asked for, together. `waits` counts the frames drawn before it was up, and `bare` those of them with no plate. */
  async settle(ask: Ask = {}): Promise<Seen & { built: boolean; first: Seen; waits: number; bare: number }> {
    const first = this.frame(ask);
    const all: Seen = { passes: [...first.passes], compute: [...first.compute], modules: [...first.modules], pipelines: [...first.pipelines], textures: [...first.textures], uploads: [...first.uploads], errors: [...first.errors] };
    const pass = () => (stage!.gpu.chain as unknown as { cartridgePass: { compilingRevision: number; pipelineRevision: number } | null } | null)?.cartridgePass;
    const want = () => { const p = pass(); return !!p && p.pipelineRevision === p.compilingRevision && p.pipelineRevision >= 0; };
    // A cartridge the compiler refused is never drawn, and its message is the answer: no reason to wait the time out.
    const refused = () => { const s = readLiveCartridgeState(); const c = s.compileStatus; return c.revision === s.revision && c.ok === false; };
    let waits = 0, bare = 0;
    const note = (s: Seen) => { if (want()) return; waits++; if (!s.passes.some((p) => p.label === 'plate')) bare++; };
    note(first);
    for (let i = 0; i < 300 && !want() && !refused(); i++) {
      // The frame before is waited for: frames asked for faster than the software renderer draws them pile up behind the compile, and eighty seconds went into that pile at 4K.
      await stage!.device.queue.onSubmittedWorkDone();
      await new Promise((r) => setTimeout(r, 50));
      const s = this.frame(ask);
      note(s);
      for (const k of ['passes', 'compute', 'modules', 'pipelines', 'textures', 'uploads', 'errors'] as const) (all[k] as unknown[]).push(...s[k]);
    }
    const rest = this.taken();
    for (const k of ['modules', 'pipelines', 'textures', 'uploads', 'errors'] as const) (all[k] as unknown[]).push(...rest[k]);
    return { ...all, built: want(), first, waits, bare };
  },

  /** Let the lens pass go without drawing a frame, as the painter does on a frame with no lens up: the next lens frame starts with no last frame behind it. */
  drop() {
    const enc = stage!.device.createCommandEncoder({ label: 'lenspass drop' });
    stage!.gpu.chain?.cartridge(enc, null, null);
    stage!.device.queue.submit([enc.finish()]);
  },

  load(wgsl: string, id: string) { return loadLiveCartridge({ id, wgsl, params: [0.5], mix: 1 }); },
  unload() { unloadLiveCartridge(); },
  status() { return { ...readLiveCartridgeState().compileStatus }; },
  /** The textures alive whose label starts so, as `label WxH`. */
  held(prefix: string) { return [...alive].filter((t) => t.label.startsWith(prefix)).map((t) => `${t.label} ${t.width}x${t.height}`); },

  /** The finished picture's shaded piece, 8 bits a channel, as base64 with its size. */
  async picture() {
    const { device, target, w, h } = stage!;
    const c = share < 1 ? cropOf(w, h) : { x: 0, y: 0, w, h };
    const row = Math.ceil((c.w * 4) / 256) * 256;
    const buf = device.createBuffer({ size: row * c.h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder({ label: 'lenspass read' });
    enc.copyTextureToBuffer({ texture: target, origin: [c.x, c.y] }, { buffer: buf, bytesPerRow: row }, [c.w, c.h]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange());
    let bin = '';
    for (let y = 0; y < c.h; y++) for (let i = 0; i < c.w * 4; i += 8192) bin += String.fromCharCode(...src.subarray(y * row + i, y * row + Math.min(c.w * 4, i + 8192)));
    buf.destroy();
    return { w: c.w, h: c.h, rgba: btoa(bin) };
  },
};

(window as unknown as { lensPass: typeof api }).lensPass = api;
