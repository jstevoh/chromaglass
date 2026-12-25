/**
 * The page `npm run gelslens` draws in (PLAN 59-20e, scripts/gelslens.mjs):
 * runs the app's own `makeDraw` (src/engine/frame/draw.ts) with the real
 * `WebGPUCamera`, `WebGPUPostChain` and `GelPass` over a deterministic lit
 * plate, and reads back:
 *  - `scene`: the exact texture `cam.draw` reads when it runs,
 *  - `camOut`: the exact picture `cam.draw` wrote, before `post.gels` or `post.finish`,
 *  - `final`: the finished frame after `post.finish`.
 *
 * Keeping this in its own entry leaves `src/` and `scripts/lab-entry.ts`
 * untouched so `npm run gelslens` measures main as it stands and the fix
 * after it with the exact same harness.
 */
import { makeDraw } from '../src/engine/frame/draw';
import { makeGpuState } from '../src/engine/gpuState';
import { WebGPUCamera } from '../src/gpu/camera';
import { WebGPUFluid } from '../src/gpu/fluid';
import { WebGPUPlate } from '../src/gpu/plate';
import { WebGPUPostChain } from '../src/gpu/post';
import { BubbleField } from '../src/lib/bubbles';
import { DEFAULT_OUTPUT, normalizeOutput } from '../src/lib/outputConfig';
import { PRESETS } from '../src/presets';
import { CUT_LOOKS } from '../src/presetsCut';
import type { FrameView } from '../src/sim/frameTypes';
import type { FluidSimulation } from '../src/sim/fluidSimulation';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';

export interface ShotSpec {
  width?: number;
  height?: number;
  format?: GPUTextureFormat;
  settings: Partial<VisualizerSettings>;
  turn?: number;
  time?: number;
  dimmer?: number;
  /** RGB colour of the flat lit plate (in scene units: display sRGB on Classic, linear on Physical). */
  plateRgb?: [number, number, number];
  /** Constant aux height in [0, 1] written into `plate.auxTarget`. */
  auxHeight?: number;
  /** Force `gpu.chain` on even when `cutGels: 0` so `camOut` compares in the same format with `dither: 0`. */
  postForce?: boolean;
  /** Skip calling `cam.gels` and `post.gels` entirely (reference control for no-gel equality). */
  skipGels?: boolean;
}

export interface ShotResult {
  width: number;
  height: number;
  format: string;
  /** Raw bytes from `cam.scene` right before `cam.draw` executes (null if camera off). */
  scene: string | null;
  sceneFormat: string | null;
  /** Raw bytes from `post`'s picture right after `cam.draw` executes, before `post.gels` (null if camera off or post off). */
  camOut: string | null;
  camOutFormat: string | null;
  /** Raw RGBA/BGRA 8-bit bytes of the finished frame. */
  final: string;
  /** Whether `WebGPUCamera` allocated a gel buffer or alternate scene texture during this shot. */
  camAllocatedGels: boolean;
  errors: string[];
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

const PLATE_PAINT_WGSL = /* wgsl */ `
struct PaintU { col: vec4f };
@group(0) @binding(0) var<uniform> P: PaintU;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs() -> @location(0) vec4f { return P.col; }
`;

async function readTexture(device: GPUDevice, tex: GPUTexture, width: number, height: number): Promise<Uint8Array> {
  const bpp = tex.format === 'rgba16float' ? 8 : 4;
  const row = Math.ceil((width * bpp) / 256) * 256;
  const buf = device.createBuffer({
    size: row * height,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  const enc = device.createCommandEncoder({ label: 'gelslens readback' });
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [width, height]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buf.getMappedRange());
  const out = new Uint8Array(width * height * bpp);
  for (let y = 0; y < height; y++) out.set(src.subarray(y * row, y * row + width * bpp), y * width * bpp);
  buf.unmap();
  buf.destroy();
  return out;
}

function copyInto(device: GPUDevice, encoder: GPUCommandEncoder, src: GPUTexture, width: number, height: number): GPUTexture {
  const dst = device.createTexture({
    label: 'gelslens snap',
    size: [width, height],
    format: src.format,
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC,
  });
  encoder.copyTextureToTexture({ texture: src }, { texture: dst }, [width, height]);
  return dst;
}

let devicePromise: Promise<GPUDevice> | null = null;
const paintPipeCache = new WeakMap<GPUDevice, Map<GPUTextureFormat, GPURenderPipeline>>();

async function getDevice(): Promise<GPUDevice> {
  if (!devicePromise) {
    devicePromise = (async () => {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error('no WebGPU adapter available');
      const features: GPUFeatureName[] = [];
      if (adapter.features.has('float32-filterable')) features.push('float32-filterable');
      const dev = await adapter.requestDevice({ requiredFeatures: features });
      // Ensure scene and post textures carry COPY_SRC so snapshots read exact untouched bytes.
      const origCreate = dev.createTexture.bind(dev);
      dev.createTexture = (desc: GPUTextureDescriptor) => {
        if (desc.label === 'camera scene' || desc.label?.startsWith('post picture')) {
          return origCreate({ ...desc, usage: desc.usage | GPUTextureUsage.COPY_SRC });
        }
        return origCreate(desc);
      };
      return dev;
    })();
  }
  return devicePromise;
}

function paintPipeline(device: GPUDevice, format: GPUTextureFormat): GPURenderPipeline {
  let byFmt = paintPipeCache.get(device);
  if (!byFmt) paintPipeCache.set(device, byFmt = new Map());
  let pipe = byFmt.get(format);
  if (!pipe) {
    const module = device.createShaderModule({ code: PLATE_PAINT_WGSL });
    pipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    });
    byFmt.set(format, pipe);
  }
  return pipe;
}

function makeDummyFluid(): FluidSimulation {
  const dummyGpu = Object.create(WebGPUFluid.prototype) as Record<string, unknown>;
  Object.defineProperty(dummyGpu, 'fields', { value: { dye: { width: 64, height: 64 } }, configurable: true });
  dummyGpu.splatParticles = () => {};
  dummyGpu.depositBubbleRims = () => {};
  dummyGpu.armRide = () => {};
  dummyGpu.frameRider = { before() {}, after() {}, submitted() {} };
  return { gpu: dummyGpu, depositBubbleRims: () => {} } as unknown as FluidSimulation;
}

const api = {
  looks: () => CUT_LOOKS.map((d) => PRESETS.find((p) => p.id === d.id)!).map((p) => ({ id: p.id, settings: p.settings })),

  async shot(spec: ShotSpec): Promise<ShotResult> {
    const device = await getDevice();
    const errors: string[] = [];
    const onErr = (e: GPUUncapturedErrorEvent) => errors.push(e.error.message);
    device.addEventListener('uncapturederror', onErr);

    const w = spec.width ?? 640;
    const h = spec.height ?? 360;
    const format: GPUTextureFormat = spec.format ?? 'rgba8unorm';
    const plateRgb = spec.plateRgb ?? [0.9, 0.85, 0.8];
    const auxHeight = spec.auxHeight ?? 0.85;

    const target = device.createTexture({
      label: 'gelslens target',
      size: [w, h],
      format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    const auxTex = device.createTexture({
      label: 'gelslens aux',
      size: [w, h],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const plateUbo = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(plateUbo, 0, new Float32Array([plateRgb[0], plateRgb[1], plateRgb[2], 1]));

    const auxUbo = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    // Flat normal (0.5, 0.5 -> n = (0, 0)), constant height `auxHeight`, bubble mask 0.
    device.queue.writeBuffer(auxUbo, 0, new Float32Array([0.5, 0.5, auxHeight, 0]));

    const plate = new WebGPUPlate(device, format);
    // Replace only `plate.draw` with our deterministic flat lit plate + flat aux so
    // `makeDraw`, `WebGPUCamera`, `WebGPUPostChain`, and `GelPass` run completely unmodified.
    const mutablePlate = plate as unknown as {
      draw: WebGPUPlate['draw'];
      drawRings: WebGPUPlate['drawRings'];
      auxTarget: GPUTexture | null;
    };
    Object.defineProperty(plate, 'auxTarget', { get: () => auxTex, configurable: true });
    mutablePlate.draw = (encoder, dst, _size, _layers, _ts, _toTexture, targetFormat = format) => {
      const pPipe = paintPipeline(device, targetFormat);
      const pBg = device.createBindGroup({ layout: pPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: plateUbo } }] });
      const pass = encoder.beginRenderPass({
        label: 'gelslens flat plate',
        colorAttachments: [{ view: dst, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      });
      pass.setPipeline(pPipe);
      pass.setBindGroup(0, pBg);
      pass.draw(3);
      pass.end();

      const aPipe = paintPipeline(device, 'rgba8unorm');
      const aBg = device.createBindGroup({ layout: aPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: auxUbo } }] });
      const aPass = encoder.beginRenderPass({
        label: 'gelslens flat aux',
        colorAttachments: [{ view: auxTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.5, g: 0.5, b: auxHeight, a: 0 } }],
      });
      aPass.setPipeline(aPipe);
      aPass.setBindGroup(0, aBg);
      aPass.draw(3);
      aPass.end();
    };
    mutablePlate.drawRings = () => {};

    const gpu = makeGpuState();
    const dummyFluid = makeDummyFluid();
    const fluids = [dummyFluid];
    const stage = {
      device,
      format,
      screen: { hdr: false },
      hdrNow: false,
      screenTop: 1,
      screenGamut: 0,
      painted: false,
      profiler: { renderPass: () => undefined },
      riders: [] as Array<{ before?: unknown; after?: unknown; submitted?: unknown }>,
      paint: null as null | ((enc: GPUCommandEncoder, view: GPUTextureView) => boolean),
      screenFor() {},
      frame() {
        if (!this.paint) return null;
        const enc = device.createCommandEncoder({ label: 'gelslens frame' });
        this.paint(enc, target.createView());
        device.queue.submit([enc.finish()]);
        return target;
      },
    };
    gpu.stage = stage as never;

    const drawFrame = makeDraw(
      { width: w, height: h } as HTMLCanvasElement,
      stage as never,
      plate,
      gpu,
      {
        fluidsRef: { current: fluids },
        bubblesRef: { current: new BubbleField(64) },
        isActiveRef: { current: false },
        drainFrameRef: { current: 0 },
        isDraftRef: { current: false },
        upload: (_kind, fn) => fn(),
        scopedFrame: (_dev, fn) => fn(),
        scopeNext: () => {},
        c01: (v: number) => Math.max(0, Math.min(1, v)),
      },
    );

    const settings: VisualizerSettings = {
      ...DEFAULT_SETTINGS,
      ...spec.settings,
      dimmer: spec.dimmer ?? 1,
    };
    const view: FrameView = {
      settings,
      time: spec.time ?? 1,
      seconds: 1,
      fxFrame: 1,
      fxSeed: 7,
      postTest: null,
      postForce: spec.postForce ?? false,
      cutTurn: spec.turn ?? 4.9,
      shot: { cx: 0.5, cy: 0.5, zoom: 1, whip: 0 },
      macroOn: false,
      macroAmount: 0,
      isDarkBlend: false,
      flowRate: 0,
      cellClock: 0,
      rotations: [0, 0],
      harmony: [0, 1, 2, 3],
      lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 },
      magnets: [],
      gelAngle: 0,
      moireTurn: 0,
      kaleidoPhase: 0,
      layer1: { zoom: 1, dx: 0, dy: 0 },
      bubbles: { count: 0, strength: 0, amount: 0 },
      bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
      dimmerGain: 1,
      filmLevel: 0.05,
      filmGain: 3,
      mark: null,
      film: { kind: 'none', video: null, stream: null, url: null },
      audio: { pitchClass: 0, brightness: 0, beatPhase: 0, beatSway: 0 },
      beadMask: null,
      outputCfg: normalizeOutput(DEFAULT_OUTPUT),
    };

    const snaps: { scene: GPUTexture | null; camOut: GPUTexture | null } = { scene: null, camOut: null };

    const camProto = WebGPUCamera.prototype as unknown as {
      draw: WebGPUCamera['draw'];
      gels?: (enc: GPUCommandEncoder, s: unknown, turn: number, physical?: boolean) => void;
    };
    const postProto = WebGPUPostChain.prototype as unknown as {
      gels: WebGPUPostChain['gels'];
    };
    const origCamDraw = camProto.draw;
    const origCamGels = camProto.gels;
    const origPostGels = postProto.gels;

    // Intercept only to snapshot `cam.scene` right before `cam.draw` reads it and
    // `post`'s active target right after `cam.draw` writes it (before `post.gels`).
    camProto.draw = function (this: WebGPUCamera, encoder, dst, aux, ts, toTexture, outFmt) {
      const priv = this as unknown as { scene: GPUTexture | null };
      if (priv.scene) snaps.scene = copyInto(device, encoder, priv.scene, w, h);
      origCamDraw.call(this, encoder, dst, aux, ts, toTexture, outFmt);
      const chain = gpu.chain as unknown as { targets: GPUTexture[]; cur: number } | null;
      if (chain && chain.targets.length === 2) {
        snaps.camOut = copyInto(device, encoder, chain.targets[chain.cur], w, h);
      }
    };
    if (spec.skipGels) {
      if (origCamGels) camProto.gels = () => {};
      postProto.gels = () => {};
    }

    let camAllocatedGels = false;
    try {
      drawFrame(view, fluids);
      const camPriv = gpu.camera as unknown as { sceneAlt?: unknown; gelPass?: unknown } | null;
      camAllocatedGels = !!(camPriv && (camPriv.sceneAlt || camPriv.gelPass));
    } finally {
      camProto.draw = origCamDraw;
      if (origCamGels) camProto.gels = origCamGels;
      postProto.gels = origPostGels;
    }

    const sceneBytes = snaps.scene ? await readTexture(device, snaps.scene, w, h) : null;
    const camOutBytes = snaps.camOut ? await readTexture(device, snaps.camOut, w, h) : null;
    const finalBytes = await readTexture(device, target, w, h);
    const sceneFormat = snaps.scene ? snaps.scene.format : null;
    const camOutFormat = snaps.camOut ? snaps.camOut.format : null;

    await device.queue.onSubmittedWorkDone();
    device.removeEventListener('uncapturederror', onErr);

    snaps.scene?.destroy();
    snaps.camOut?.destroy();
    gpu.camera?.dispose();
    gpu.chain?.dispose();
    gpu.projector?.dispose();
    plate.dispose();
    target.destroy();
    auxTex.destroy();
    plateUbo.destroy();
    auxUbo.destroy();

    return {
      width: w,
      height: h,
      format,
      scene: sceneBytes ? toBase64(sceneBytes) : null,
      sceneFormat,
      camOut: camOutBytes ? toBase64(camOutBytes) : null,
      camOutFormat,
      final: toBase64(finalBytes),
      camAllocatedGels,
      errors,
    };
  },
};

export type GelsLensApi = typeof api;
Object.assign(window, { gelsLensLab: api, labReady: true });
