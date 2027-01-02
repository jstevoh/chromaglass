// Bundled into a page by scripts/lab.mjs for `npm run lensnematics` (PLAN.md
// 34a-22-nematics): the lens lab (lab-lens.ts) with hands on the liquid
// crystal itself. The check lays rods whose picture is known by hand, puts
// the crystal alone in a flow whose answer is known by hand, and counts what
// a look without the crystal makes the device do.
import './lab-lens.ts';
import { NematicPlate } from '../src/gpu/nematicPlate';
import { besideStep } from '../src/gpu/besidePlate';
import { NEMATICS_LENS, NEMATIC_DN, NEMATIC_DYE_DEPTH, NEMATIC_DYE_GAP } from '../src/gpu/wgsl/lenses/nematics';
import * as nem from '../src/lib/nematic';
import { bands } from '../src/lib/optics';
import { stepDisplacement } from '../src/lib/detailFlow';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import type { VisualizerSettings } from '../src/types';

const N = nem.NEMATIC_N;
type Solver = { device: GPUDevice; N: number; fields: { nematicQ?: GPUTexture | null; vel: GPUTexture }; nematicPlate?: NematicPlate | null };
const lab = (window as unknown as { lab: { solver(): Solver; step(n: number, over?: Partial<GpuStepParams>): Promise<unknown>; field(which: string): Promise<number[]> } }).lab;

/** What the device was asked for since `watch`: every texture, pipeline, bind group and dispatch, and the crystal's among them. */
const seen = { textures: [] as string[], pipelines: 0, passes: [] as string[], dispatches: 0, groups: 0 };
let watched: GPUDevice | null = null;

/** The crystal alone, in a flow the check lays. */
let alone: { plate: NematicPlate; vel: GPUTexture } | null = null;

async function readTex(tex: GPUTexture, channels: 4, half: boolean): Promise<number[]> {
  const device = lab.solver().device, w = tex.width, bytes = half ? 8 : 16, row = Math.ceil(w * bytes / 256) * 256;
  const buf = device.createBuffer({ size: row * w, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [w, w]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const raw = buf.getMappedRange().slice(0);
  buf.destroy();
  const out: number[] = [];
  if (half) {
    const u = new Uint16Array(raw);
    for (let y = 0; y < w; y++) for (let i = 0; i < w * channels; i++) out.push(unhalf(u[y * (row / 2) + i]));
  } else {
    const f = new Float32Array(raw);
    for (let y = 0; y < w; y++) for (let i = 0; i < w * channels; i++) out.push(f[y * (row / 4) + i]);
  }
  return out;
}
const unhalf = (v: number) => {
  const e = (v >> 10) & 31, m = v & 1023, s = v & 0x8000 ? -1 : 1;
  return e === 0 ? s * m * 2 ** -24 : e === 31 ? NaN : s * (1 + m / 1024) * 2 ** (e - 15);
};
const half = (v: number) => {
  if (v === 0) return 0;
  const s = v < 0 ? 0x8000 : 0, a = Math.abs(v), e = Math.floor(Math.log2(a));
  if (e < -14) return s | Math.round(a * 2 ** 24);
  return s + ((e + 15) << 10) + Math.round((a / 2 ** e - 1) * 1024);
};

/** Rods by the cell: angle (radians on the plate) and order, from the check's own functions (given as source, since they cross into the page). */
function rodsOf(angle: string, order: string): Float32Array {
  const th = new Function('x', 'y', `return ${angle}`) as (x: number, y: number) => number;
  const od = new Function('x', 'y', `return ${order}`) as (x: number, y: number) => number;
  const d = new Float32Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, t = th(u, v), s = od(u, v), i = (y * N + x) * 4;
    d[i] = 0.5 * s * Math.cos(2 * t); d[i + 1] = 0.5 * s * Math.sin(2 * t); d[i + 2] = s;
  }
  return d;
}
const lay = (tex: GPUTexture, d: Float32Array) =>
  lab.solver().device.queue.writeTexture({ texture: tex }, d as Float32Array<ArrayBuffer>, { bytesPerRow: N * 16 }, [N, N]);

const api = {
  facts() {
    const b = bands(8);
    return {
      n: N, dn: NEMATIC_DN, dyeDepth: NEMATIC_DYE_DEPTH, dyeGap: NEMATIC_DYE_GAP, lens: NEMATICS_LENS.id, nm: b.nm, rgb: b.rgb,
      a: nem.NEMATIC_LANDAU_A, k: nem.NEMATIC_ELASTIC_K, z: nem.NEMATIC_ACTIVITY_MAX, screen: nem.NEMATIC_SCREEN, lambda: nem.NEMATIC_TUMBLE_LAMBDA,
    };
  },
  /** Lay rods in the solver's own crystal (the solver must have stepped once with it on). */
  layRods(angle: string, order = '1') {
    const q = lab.solver().fields.nematicQ;
    if (!q) throw new Error('the solver holds no liquid crystal');
    lay(q, rodsOf(angle, order));
  },
  async rods() { const q = lab.solver().fields.nematicQ; return q ? readTex(q, 4, false) : null; },
  /** The speed the rods' stress asks of the liquid, cells a second. */
  async flow() { const p = lab.solver().nematicPlate; return p ? readTex(p.flow, 4, true) : null; },
  /** The liquid's velocity, and how many of the crystal's cells a second one unit of it is at these step params. */
  async speed(p: { dt: number; advection: number; magnetSeconds: number }) {
    return { vel: await lab.field('vel'), per: stepDisplacement(p.dt, p.advection, lab.solver().N) * N / p.magnetSeconds };
  },

  /**
   * The crystal alone for `steps` steps of 1/60 s in a flow given in cells a
   * second, with rods laid first; the rods at the end, and the middle cell's
   * (Qxx, Qxy) at every step asked (`every`). `hold`: no time passes, so the
   * rods stay as laid and only the flow's solve goes on.
   */
  async alone(o: { angle: string; order?: string; u?: string; v?: string; steps: number; dial?: number; every?: number; hold?: boolean }) {
    const device = lab.solver().device;
    if (alone) { alone.plate.dispose(); alone.vel.destroy(); }
    const plate = new NematicPlate(device);
    const vel = device.createTexture({ size: [N, N], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    alone = { plate, vel };
    const fu = new Function('x', 'y', `return ${o.u ?? '0'}`) as (x: number, y: number) => number;
    const fv = new Function('x', 'y', `return ${o.v ?? '0'}`) as (x: number, y: number) => number;
    const w = new Uint16Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      w[i] = half(fu((x + 0.5) / N, (y + 0.5) / N)); w[i + 1] = half(fv((x + 0.5) / N, (y + 0.5) / N));
    }
    device.queue.writeTexture({ texture: vel }, w, { bytesPerRow: N * 8 }, [N, N]);
    const dt = 1 / 60, travel = dt / N; // one unit of this velocity is a cell a second
    const go = (seconds: number) => { const enc = device.createCommandEncoder(); plate.step(enc, seconds, vel, null, o.dial ?? 0, travel); device.queue.submit([enc.finish()]); };
    go(0); // the first step seeds the crystal; the rods asked for are laid over that
    lay(plate.field, rodsOf(o.angle, o.order ?? '1'));
    const trail: number[][] = [], mid = ((N / 2) * N + N / 2) * 4;
    for (let k = 1; k <= o.steps; k++) {
      go(o.hold ? 0 : dt);
      if (o.every && k % o.every === 0) { const q = await readTex(plate.field, 4, false); trail.push([k * dt, q[mid], q[mid + 1]]); }
    }
    return { rods: await readTex(plate.field, 4, false), flow: await readTex(plate.flow, 4, true), trail };
  },

  /** Count what this solver's device is asked for from here on. */
  watch() {
    const device = lab.solver().device;
    seen.textures = []; seen.pipelines = 0; seen.passes = []; seen.dispatches = 0; seen.groups = 0;
    if (watched === device) return;
    watched = device;
    const tex = device.createTexture.bind(device), enc = device.createCommandEncoder.bind(device);
    device.createTexture = (d) => { seen.textures.push(d.label ?? ''); return tex(d); };
    const sync = device.createComputePipeline.bind(device), later = device.createComputePipelineAsync.bind(device);
    const group = device.createBindGroup.bind(device);
    device.createBindGroup = (d) => { seen.groups++; return group(d); };
    device.createComputePipeline = (d) => { seen.pipelines++; return sync(d); };
    device.createComputePipelineAsync = (d) => { seen.pipelines++; return later(d); };
    device.createCommandEncoder = (d) => {
      const e = enc(d), begin = e.beginComputePass.bind(e);
      e.beginComputePass = (p) => {
        seen.passes.push(p?.label ?? '');
        const pass = begin(p), go = pass.dispatchWorkgroups.bind(pass);
        pass.dispatchWorkgroups = (x, y, z) => { seen.dispatches++; go(x, y, z); };
        return pass;
      };
      return e;
    };
  },
  seen() { return { ...seen, textures: [...seen.textures], passes: [...seen.passes], crystal: !!lab.solver().nematicPlate }; },

  /** Every shipped look whose step asks for the crystal, by the app's own map from settings to step (besideStep), and what it asks. */
  looksWithIt() {
    return PRESETS.map((p) => {
      const out: { activeNematic?: number; nematicSeen?: boolean } = {};
      const r = besideStep({ ...DEFAULT_SETTINGS, ...p.settings } as VisualizerSettings, 0, out as GpuStepParams);
      const both = { ...(r as object | undefined), ...out } as typeof out;
      return { id: p.id, dial: both.activeNematic, seen: both.nematicSeen };
    }).filter((l) => l.dial !== undefined || l.seen !== undefined);
  },
  /** What the back plate's step asks under the same settings: the crystal is the front plate's alone. */
  backPlateAsks(id: string) {
    const p = PRESETS.find((q) => q.id === id), out: { activeNematic?: number; nematicSeen?: boolean } = {};
    const r = besideStep({ ...DEFAULT_SETTINGS, ...p?.settings } as VisualizerSettings, 1, out as GpuStepParams);
    const both = { ...(r as object | undefined), ...out } as typeof out;
    return { dial: both.activeNematic, seen: both.nematicSeen };
  },
};
(window as unknown as { nemLab: typeof api }).nemLab = api;
