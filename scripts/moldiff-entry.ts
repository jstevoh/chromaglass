// Bundled into a page by scripts/lab.mjs for `npm run moldiff` (PLAN 47a-2):
// drives WebGPUFluid + WebGPUPlate directly so molecular diffusion in FineDye's
// 32-bit fields (`f0`) and window-off plate renders can be read without changing
// shared lab helpers or FineDye's public exports.
import { WebGPUFluid } from '../src/gpu/fluid';
import { D_MOLECULAR } from '../src/gpu/fluid/constants';
import { WebGPUPlate } from '../src/gpu/plate';
import { fillPlateUniforms, type PlateView } from '../src/gpu/plateUniforms';
import { setLeanDisplay } from '../src/gpu/plate';
import { displayMayMask } from '../src/gpu/displayLean';
import { CELL_TRAVEL } from '../src/lib/detailFlow';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import type { CloseupWindow } from '../src/gpu/closeupWindow';

const BASE: GpuStepParams = {
  dt: 0.004, visc: 0.5, nu: 0.00005, diff: 0, buoyancy: 0, gravity: 0, tiltX: 0, tiltY: 0,
  advection: 1, sharpness: 0, damping: 1, heatDecay: 1, turbScale: 0, turbDetail: 3,
  holdApart: 0, phaseSharp: 0.35, phaseTension: 0.18, magnetX: 0.5, magnetY: 0.5, magnetHeight: 0.2,
  magnetStrength: 0, magnetSeconds: 1 / 60, plateCurve: 0, depthDrag: 0, gapSpring: 0.02, gapMemory: 0,
  platePressure: 0.4, vibIntensity: 0, vibFrequency: 0, drip: 0, smearX: 0, smearY: 0,
  air: 0, evapFactor: 1, time: 0, currentDamp: 1, currentBuoy: 0, rockX: 0, rockY: 0, currentGrav: 0,
  meanDensity: 0, maxCurrent: 0.01, particles: 0, particleLife: 4,
} as GpuStepParams;

type FineInternal = {
  f0: [GPUTexture, GPUTexture] | null;
  read: number;
  window: CloseupWindow | null;
  detail: GPUTexture | null;
};

let gpuPromise: Promise<{ adapter: GPUAdapter; device: GPUDevice }> | null = null;
const getGpu = () => (gpuPromise ??= (async () => {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('moldiff: no WebGPU adapter');
  const wantLimits: Record<string, number> = {};
  if (adapter.limits.maxStorageBufferBindingSize) wantLimits.maxStorageBufferBindingSize = adapter.limits.maxStorageBufferBindingSize;
  if (adapter.limits.maxBufferSize) wantLimits.maxBufferSize = adapter.limits.maxBufferSize;
  const device = await adapter.requestDevice({
    requiredFeatures: adapter.features.has('float32-filterable') ? ['float32-filterable' as GPUFeatureName] : [],
    requiredLimits: wantLimits,
  });
  device.addEventListener('uncapturederror', (e) => console.log('gpu error', (e as GPUUncapturedErrorEvent).error.message.slice(0, 400)));
  return { adapter, device };
})());

let solver: WebGPUFluid | null = null;
let plate: WebGPUPlate | null = null;
let dish = 0.2;
let N = 256;
let L = 256;
let size = 768;
let time = 0;

function makeView(macroFine: number, zoom: number): PlateView {
  const settings = { ...DEFAULT_SETTINGS, macroMode: true, macroFine } as VisualizerSettings;
  return {
    settings,
    time,
    shot: { cx: 0.5, cy: 0.5, zoom },
    macroAmount: 1,
    isDarkBlend: false,
    flowRate: CELL_TRAVEL,
    cellClock: 0,
    rotations: [0, 0],
    harmony: [0, 1, 2, 3],
    lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 },
    magnets: [],
    gelAngle: 0,
    moireTurn: 0,
    kaleidoPhase: 0,
    layer1: { zoom: 1, dx: 0, dy: 0 },
    bubbles: { count: 0, strength: 0 },
    bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
    dimmerGain: 1,
    filmLevel: 0.05,
    filmGain: 3,
    mark: null,
    film: { kind: 'none', video: null },
  };
}

function moments(data: Float32Array, w: number, h: number, flatRadiusTexels: number) {
  let mass = 0, sx = 0, sy = 0, minVal = Infinity, nonFinite = 0, maxDiffFrom1 = 0;
  const cx0 = w * 0.5, cy0 = h * 0.5;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (!Number.isFinite(a)) { nonFinite++; continue; }
      if (a < minVal) minVal = a;
      mass += a;
      sx += a * (x + 0.5);
      sy += a * (y + 0.5);
      if (flatRadiusTexels > 0 && Math.hypot(x + 0.5 - cx0, y + 0.5 - cy0) < flatRadiusTexels) {
        maxDiffFrom1 = Math.max(maxDiffFrom1, Math.abs(a - 1));
      }
    }
  }
  const mx = mass > 0 ? sx / mass : cx0;
  const my = mass > 0 ? sy / mass : cy0;
  let vx = 0, vy = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (!Number.isFinite(a)) continue;
      const dx = x + 0.5 - mx, dy = y + 0.5 - my;
      vx += a * dx * dx;
      vy += a * dy * dy;
    }
  }
  return {
    mass,
    mx,
    my,
    varX: mass > 0 ? vx / mass : 0,
    varY: mass > 0 ? vy / mass : 0,
    minVal,
    nonFinite,
    maxDiffFrom1,
  };
}

async function readFine0(flatRadiusTexels = 0) {
  const { device } = await getGpu();
  const s = solver!;
  const fine = (s as unknown as { fine: FineInternal | null }).fine;
  const w = fine?.window ?? null;
  const tex = fine?.f0 ? fine.f0[fine.read] : null;
  if (!fine || !w || !tex) return { held: false as const };
  const row = Math.ceil(tex.width * 16 / 256) * 256;
  const buf = device.createBuffer({ size: row * tex.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [tex.width, tex.height]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Float32Array(buf.getMappedRange());
  const out = new Float32Array(tex.width * tex.height * 4);
  const rowFloats = row / 4;
  for (let y = 0; y < tex.height; y++) out.set(src.subarray(y * rowFloats, y * rowFloats + tex.width * 4), y * tex.width * 4);
  buf.unmap();
  buf.destroy();
  const dxMetres = (2 * w.hx / w.texX) * dish;
  return {
    held: true as const,
    texX: w.texX,
    texY: w.texY,
    dxMetres,
    ...moments(out, tex.width, tex.height, flatRadiusTexels),
  };
}

async function readCoarseDye() {
  const data = await solver!.readField('dye');
  return moments(data, L, L, 0);
}

function disposeCase() {
  plate?.dispose();
  plate = null;
  solver?.dispose();
  solver = null;
}

const api = {
  D_MOLECULAR,
  async setup(opts: { dishMetres: number; N?: number; size?: number; zoom?: number; spotR?: number; flat?: boolean; macroFine?: number }) {
    disposeCase();
    const { adapter, device } = await getGpu();
    dish = opts.dishMetres;
    N = opts.N ?? 256;
    L = N;
    size = opts.size ?? 768;
    time = 0;
    const zoom = opts.zoom ?? 6;
    const spotR = opts.spotR ?? 0.015;
    solver = new WebGPUFluid(device, N, L, { float32Filterable: adapter.features.has('float32-filterable'), dishMetres: dish });
    solver.clear();
    plate = new WebGPUPlate(device, 'rgba8unorm');
    const dyeAdd = new Float32Array(L * L * 4);
    const velAdd = new Float32Array(L * L * 4);
    const mul = new Float32Array(L * L).fill(1);
    for (let j = 0; j < L; j++) {
      for (let i = 0; i < L; i++) {
        const dx = (i + 0.5) / L - 0.5, dy = (j + 0.5) / L - 0.5;
        const d2 = dx * dx + dy * dy;
        let f = 0;
        if (opts.flat) {
          f = d2 <= spotR * spotR ? 1 : 0;
        } else {
          f = Math.max(0, 1 - d2 / (spotR * spotR));
          f = f * f;
        }
        if (f <= 0) continue;
        const k = (i + j * L) * 4;
        dyeAdd[k] = 1.1 * f; dyeAdd[k + 1] = 0.4 * f; dyeAdd[k + 2] = 0.2 * f; dyeAdd[k + 3] = f;
      }
    }
    solver.applyDeltas(dyeAdd, velAdd, mul, BASE.dt);
    const view = makeView(opts.macroFine ?? 1, zoom);
    fillPlateUniforms(plate.pack, { view, fluids: [{ gpu: solver as never }], width: size, height: size, derived: true, grid: N, cameraOn: false, postChain: false });
    solver.step({ ...BASE, time }, true);
    await device.queue.onSubmittedWorkDone();
    const flatR = opts.flat ? 30 : 0;
    return {
      fine: await readFine0(flatR),
      coarse: await readCoarseDye(),
      adapter: `${adapter.info.vendor} ${adapter.info.architecture}`.trim(),
    };
  },
  async stepAndRead(steps: number, over: Partial<GpuStepParams> = {}, flatR = 0) {
    const { device } = await getGpu();
    for (let k = 0; k < steps; k++) {
      time += over.magnetSeconds ?? BASE.magnetSeconds;
      solver!.step({ ...BASE, ...over, time }, false);
    }
    await device.queue.onSubmittedWorkDone();
    return {
      fine: await readFine0(flatR),
      coarse: await readCoarseDye(),
    };
  },
  async renderFrame(macroFine: number, zoom: number) {
    const { device } = await getGpu();
    const view = makeView(macroFine, zoom);
    fillPlateUniforms(plate!.pack, { view, fluids: [{ gpu: solver as never }], width: size, height: size, derived: true, grid: N, cameraOn: false, postChain: false });
    solver!.step({ ...BASE, time }, false);
    setLeanDisplay(device, 'rgba8unorm', displayMayMask(view.settings), 'asked');
    const target = device.createTexture({ size: [size, size], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const enc = device.createCommandEncoder();
    const f = solver!.fields;
    plate!.draw(enc, target.createView(), { width: size, height: size }, [{
      dye: f.dye, velForced: f.velForced, grain: null, particles: solver!.fineDetail,
      air: null, airGeo: null, view: f.view, species: f.species, soapFilm: null,
      faraday: null, glow: null, surfaceHeight: null, wet: null, layer: null,
      layerMetres: 0, oilDye: f.oilDye, mix: f.mix,
    }], undefined, false);
    const row = Math.ceil(size * 4 / 256) * 256;
    const buf = device.createBuffer({ size: row * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: target }, { buffer: buf, bytesPerRow: row }, [size, size]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange());
    const out = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) out.set(src.subarray(y * row, y * row + size * 4), y * size * 4);
    buf.unmap();
    buf.destroy();
    target.destroy();
    let bin = '';
    const CHUNK = 32768;
    for (let i = 0; i < out.length; i += CHUNK) bin += String.fromCharCode(...out.subarray(i, i + CHUNK));
    return {
      held: !!solver!.fineDetail,
      b64: btoa(bin),
    };
  },
  dispose() {
    disposeCase();
  },
};

(window as unknown as { moldiff: typeof api; labReady: boolean }).moldiff = api;
(window as unknown as { labReady: boolean }).labReady = true;
