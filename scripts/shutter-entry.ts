/**
 * The page `npm run shutter` draws in (PLAN 52-9b, scripts/shutter.mjs): the
 * lab's real solver, drawn by the app's own `makeDraw`
 * (src/engine/frame/draw.ts) with the real plate, camera and shutter pass, one
 * draw kept across frames as the show keeps it.
 *
 * Nothing on the way to the shutter is stood in for. The blur is only right if
 * its idea of where a place on the plate goes next agrees with what the plate's
 * shader draws there, sign by sign (rows up or down, turns this way or that,
 * mirrors), and a painted stand-in would have carried the check's idea of that
 * instead of the plate's. What is read is the camera's scene: after the
 * shutter, before the lens.
 */
import { BASE } from './lab-entry';
import { makeDraw } from '../src/engine/frame/draw';
import { makeGpuState } from '../src/engine/gpuState';
import { WebGPUCamera } from '../src/gpu/camera';
import type { WebGPUFluid } from '../src/gpu/fluid';
import { displayMayMask } from '../src/gpu/displayLean';
import { WebGPUPlate, setLeanDisplay } from '../src/gpu/plate';
import { advanceCellClock, stepDisplacement } from '../src/lib/detailFlow';
import { BubbleField } from '../src/lib/bubbles';
import { DEFAULT_OUTPUT, normalizeOutput } from '../src/lib/outputConfig';
import type { FluidSimulation } from '../src/sim/fluidSimulation';
import type { FrameView } from '../src/sim/frameTypes';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';

/** One frame of the show: where the plate, the camera and the mirrors are, and the clocks. */
export interface FrameSpec {
  settings: Partial<VisualizerSettings>;
  /** The show's seconds. The plate's own `time` stands still, so nothing but what is asked for moves. */
  seconds: number;
  rotation?: number;
  shot?: { cx: number; cy: number; zoom: number };
  kaleidoPhase?: number;
  cellClock?: number;
  /** Read the camera's scene back. */
  read?: boolean;
  /**
   * The show ran this frame and nobody will look at it: everything but the
   * plate's own raster, a second each on a software adapter. The shutter's
   * clock still sees the frame, which is all the frames before a reading are for.
   */
  unseen?: boolean;
  /** Paint this disc of light in place of the plate (`painted` stages): its place in pixels, radius and light. */
  disc?: { x: number; y: number; r: number; light: number };
}

interface Open {
  device: GPUDevice; w: number; h: number; target: GPUTexture; plate: WebGPUPlate;
  format: GPUTextureFormat; painted: boolean; gpu: ReturnType<typeof makeGpuState>; draw: ReturnType<typeof makeDraw>; fluids: FluidSimulation[]; errors: string[];
}

const lab = () => (window as unknown as { lab: { solver(): WebGPUFluid } }).lab;

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** The scene's rows, tightly packed; the copy itself was put in the frame's own encoder. */
async function rowsOf(buf: GPUBuffer, row: number, tight: number, h: number): Promise<string> {
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buf.getMappedRange()), out = new Uint8Array(tight * h);
  for (let y = 0; y < h; y++) out.set(src.subarray(y * row, y * row + tight), y * tight);
  buf.destroy();
  return toBase64(out);
}

let open: Open | null = null;
let cellClock = 0;

/*
  A disc of plain light where the plate would have drawn, for the lines about
  light and not about motion: the Physical lens's half-float scene and a
  canvas that keeps blue first. Those need another build of the plate's
  display each (over a minute apiece on a software adapter) and ask nothing of it:
  a disc of a known light at a known place has an answer to the last bit.
*/
const DISC = `
struct D { at: vec2f, r: f32, light: f32 }
@group(0) @binding(0) var<uniform> d: D;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  return vec4f(vec3f(clamp(d.r + 0.5 - distance(p.xy, d.at), 0.0, 1.0) * d.light), 1.0);
}`;
const discs = new Map<GPUTextureFormat, GPURenderPipeline>();

function paintDisc(o: Open, disc: { x: number; y: number; r: number; light: number }): void {
  const paint = (encoder: GPUCommandEncoder, target: GPUTextureView): void => {
    // The camera waits for the plate's depth picture, which the plate's own draw would have made.
    (o.plate as unknown as { keepAux(size: { width: number; height: number }, on: boolean): void }).keepAux({ width: o.w, height: o.h }, true);
    const format = o.gpu.camera ? (o.gpu.camera as unknown as { scene: GPUTexture }).scene.format : o.format;
    let pipe = discs.get(format);
    if (!pipe) {
      const module = o.device.createShaderModule({ code: DISC });
      pipe = o.device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format }] } });
      discs.set(format, pipe);
    }
    const buf = o.device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    o.device.queue.writeBuffer(buf, 0, new Float32Array([disc.x, disc.y, disc.r, disc.light]));
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store' }] });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, o.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] }));
    pass.draw(3);
    pass.end();
  };
  o.plate.draw = paint as unknown as WebGPUPlate['draw'];
}

const api = {
  /**
   * A stage of w by h pixels over the lab's solver, which `lab.create` has made.
   * `looks` names every setting the frames will turn on: the plate draws lean
   * for them, as the app opens a look (`displayLean.ts`), because the whole
   * display is too big a function for a cloud session's software adapter
   * ("Local variable exceeds stack size limit", and the GPU process is gone).
   * A frame that reached past them would draw whole and lose the device, so
   * this cannot quietly draw something else.
   */
  open(w: number, h: number, looks: Partial<VisualizerSettings> = {}, format: GPUTextureFormat = 'rgba8unorm', painted = false): void {
    api.close();
    const solver = lab().solver();
    const device = (solver as unknown as { device: GPUDevice }).device;
    const patched = device as unknown as { shutterPatched?: boolean };
    if (!patched.shutterPatched) {
      patched.shutterPatched = true;
      const create = device.createTexture.bind(device);
      device.createTexture = (d) => create(d.label === 'camera scene' ? { ...d, usage: d.usage | GPUTextureUsage.COPY_SRC } : d);
    }
    cellClock = 0;
    const errors: string[] = [];
    device.addEventListener('uncapturederror', (e) => errors.push((e as GPUUncapturedErrorEvent).error.message.slice(0, 300)));
    const target = device.createTexture({ label: 'shutter target', size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const plate = new WebGPUPlate(device, format);
    setLeanDisplay(device, format, displayMayMask({ ...DEFAULT_SETTINGS, camera: 1, ...looks, dimmer: 1 }), 'asked');
    const gpu = makeGpuState();
    const fluids = [{ gpu: solver } as unknown as FluidSimulation];
    const stage = {
      device, format, screen: { hdr: false }, hdrNow: false, screenTop: 1, screenGamut: 0, painted: false,
      profiler: { renderPass: () => undefined }, riders: [] as unknown[],
      paint: null as null | ((enc: GPUCommandEncoder, view: GPUTextureView) => boolean),
      screenFor() {},
      frame() {
        if (!this.paint) return null;
        const enc = device.createCommandEncoder({ label: 'shutter frame' });
        this.paint(enc, target.createView());
        device.queue.submit([enc.finish()]);
        return target;
      },
    };
    gpu.stage = stage as never;
    const draw = makeDraw({ width: w, height: h } as HTMLCanvasElement, stage as never, plate, gpu, {
      fluidsRef: { current: fluids }, bubblesRef: { current: new BubbleField(64) }, isActiveRef: { current: false },
      drainFrameRef: { current: 0 }, isDraftRef: { current: false },
      upload: (_kind, fn) => fn(), scopedFrame: (_dev, fn) => fn(), scopeNext: () => {},
      c01: (v: number) => Math.max(0, Math.min(1, v)),
    });
    open = { device, w, h, target, plate, format, painted, gpu, draw, fluids, errors };
  },

  /** Draw the frames in order, as the show would, and read back the ones that ask. */
  async frames(list: FrameSpec[]) {
    const o = open!;
    const proto = WebGPUCamera.prototype as unknown as { draw: WebGPUCamera['draw'] };
    const real = proto.draw;
    let want = false;
    let asked: { buf: GPUBuffer; row: number; tight: number; format: GPUTextureFormat } | null = null;
    proto.draw = function (this: WebGPUCamera, encoder, ...rest) {
      const scene = (this as unknown as { scene: GPUTexture | null }).scene;
      if (want && scene) {
        const tight = o.w * (scene.format === 'rgba16float' ? 8 : 4), row = Math.ceil(tight / 256) * 256;
        const buf = o.device.createBuffer({ size: row * o.h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        encoder.copyTextureToBuffer({ texture: scene }, { buffer: buf, bytesPerRow: row }, [o.w, o.h]);
        asked = { buf, row, tight, format: scene.format };
      }
      real.call(this, encoder, ...rest);
    };
    const out: Array<{ scene: string; format: string; view: number[] } | null> = [];
    try {
      for (const f of list) {
        want = !!f.read;
        asked = null;
        if (o.painted) paintDisc(o, f.disc!);
        else if (f.unseen) o.plate.draw = () => {};
        o.draw(viewOf(f), o.fluids);
        // The class's own draw again: the stand-in was this frame's.
        delete (o.plate as unknown as { draw?: unknown }).draw;
        const got = asked as { buf: GPUBuffer; row: number; tight: number; format: GPUTextureFormat } | null;
        const u = (name: string, i = 0) => o.plate.pack.scalar(name, i);
        out.push(got ? {
          scene: await rowsOf(got.buf, got.row, got.tight, o.h), format: got.format,
          view: [u('camCenter', 0), u('camCenter', 1), u('camZoom'), u('rotation0'), u('kaleido'), u('dishSpread')],
        } : null);
      }
      await o.device.queue.onSubmittedWorkDone();
    } finally { proto.draw = real; }
    const cam = o.gpu.camera as unknown as { sceneAlt: unknown; shutterPass: { clock: { motion: object } } | null } | null;
    return {
      frames: out, errors: o.errors.splice(0),
      built: { camera: !!cam, spare: !!cam?.sceneAlt, pass: !!cam?.shutterPass },
      motion: cam?.shutterPass ? { ...cam.shutterPass.clock.motion } : null,
    };
  },

  /** Step the lab's solver n steps, and give back how far its cells have travelled (the app's cell clock). */
  async step(n: number): Promise<number> {
    await (window as unknown as { lab: { step(n: number): Promise<void> } }).lab.step(n);
    for (let i = 0; i < n; i++) cellClock = advanceCellClock(cellClock, stepDisplacement(BASE.dt, BASE.advection, lab().solver().N));
    return cellClock;
  },

  close(): void {
    if (!open) return;
    open.gpu.camera?.dispose(); open.gpu.chain?.dispose(); open.gpu.projector?.dispose();
    open.plate.dispose(); open.target.destroy();
    open = null;
  },
};

function viewOf(f: FrameSpec): FrameView {
  const settings: VisualizerSettings = { ...DEFAULT_SETTINGS, camera: 1, ...f.settings, dimmer: 1 };
  return {
    settings, time: 1, seconds: f.seconds, fxFrame: 1, fxSeed: 7, postTest: null, postForce: false, cutTurn: 0,
    shot: { cx: 0.5, cy: 0.5, zoom: 1, ...f.shot, whip: 0 },
    macroOn: false, macroAmount: 0, isDarkBlend: false, flowRate: 0, cellClock: f.cellClock ?? 0,
    rotations: [f.rotation ?? 0, 0], harmony: [0, 1, 2, 3], lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 },
    magnets: [], gelAngle: 0, moireTurn: 0, kaleidoPhase: f.kaleidoPhase ?? 0, layer1: { zoom: 1, dx: 0, dy: 0 },
    bubbles: { count: 0, strength: 0, amount: 0 }, bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
    dimmerGain: 1, filmLevel: 0.05, filmGain: 3, mark: null, film: { kind: 'none', video: null, stream: null, url: null },
    audio: { pitchClass: 0, brightness: 0, beatPhase: 0, beatSway: 0 }, beadMask: null, outputCfg: normalizeOutput(DEFAULT_OUTPUT),
  };
}

export type ShutterApi = typeof api;
Object.assign(window, { shutterLab: api });
