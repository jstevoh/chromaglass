// Bundled into a page by scripts/lab.mjs for `npm run walkers` (PLAN.md
// 34a-22-pilotwave): the lab with the lens pass (lab-lens.ts), and a shaken
// dish of its own whose drops the check can lay, count and read. Its own
// entry, as lab-polymer.ts is, so the labs every other check opens stay as
// they were.
import './lab-lens.ts';
import { FaradayPlate } from '../src/gpu/faraday';
import { besideStep } from '../src/gpu/besidePlate';
import { DISH_METRES } from '../src/lib/turntable';
import { FARADAY_DEPTH, FARADAY_G, FARADAY_WATER, faradayDamping, faradayK, faradayThreshold } from '../src/lib/faraday';
import * as W from '../src/lib/walkers';
import type { WebGPUFluid } from '../src/gpu/fluid';
import * as P from '../src/gpu/wgsl/lenses/pilotWave';

const lab = (window as unknown as { lab: { solver(): WebGPUFluid } }).lab;
type Walkers = { drops: GPUBuffer; args: GPUBuffer; a: Float32Array };
type Inner = { device: GPUDevice; faradayPlate: FaradayPlate | null };
const inner = () => lab.solver() as unknown as Inner;
const walkersOf = (p: FaradayPlate) => (p as unknown as { walkers: Walkers | null }).walkers;

async function bytes(device: GPUDevice, b: GPUBuffer): Promise<Float32Array> {
  const buf = device.createBuffer({ size: b.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(b, 0, buf, 0, b.size);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const out = new Float32Array(buf.getMappedRange().slice(0));
  buf.destroy();
  return out;
}

let own: FaradayPlate | null = null;
const plateOf = (solver: boolean) => (solver ? inner().faradayPlate : own);

const api = {
  numbers: {
    dish: DISH_METRES, depth: FARADAY_DEPTH, g: FARADAY_G, nu: W.WALKER_NU, sigma: W.WALKER_SIGMA, rho: W.WALKER_RHO, index: W.WALKER_INDEX,
    sin2: W.WALKER_SIN_PHASE, skid: W.WALKER_SKID, vibration: W.WALKER_VIBRATION, count: W.WALKERS, rim: W.WALKER_RIM,
    lens: {
      tilt: P.PILOT_LAMP_TILT, soft: P.PILOT_LAMP_SOFT, skirt: P.PILOT_SKIRT, lamps: P.PILOT_LAMPS, glint: P.PILOT_GLINT,
      scatter: P.PILOT_PIGMENT_SCATTER, absorb: P.PILOT_PIGMENT_ABSORB, body: P.PILOT_BODY_LIGHT,
    },
  },
  /** The threshold (g) of the drops' oil and of water, the wavelength (m), the wave's forgetting (s) and the drop's radius (m) at a pitch. */
  at(hz: number) {
    const { nu, surface } = W.WALKER_BATH, k = faradayK(hz, FARADAY_DEPTH, surface);
    return {
      oil: faradayThreshold(hz, FARADAY_DEPTH, nu, surface) / FARADAY_G, water: faradayThreshold(hz, FARADAY_DEPTH, FARADAY_WATER.nu, FARADAY_WATER.surface) / FARADAY_G,
      wave: 2 * Math.PI / k, forget: 1 / faradayDamping(k, FARADAY_DEPTH, nu, surface), R: W.walkerRadius(hz),
    };
  },
  /** A dish of its own, and drops laid on it by hand: (x, y, vx, vy) each, in metres from its corner. None: the 48 the app lays. */
  async alone(hz: number, drops: number[][] | null, walking = true) {
    const device = inner().device;
    own?.dispose();
    own = new FaradayPlate(device, DISH_METRES);
    device.pushErrorScope('validation');
    // The drops are made by the first step: one of a microsecond, which moves nothing.
    const enc = device.createCommandEncoder();
    own.step(enc, 1e-6, 0, hz, 0, null, 0, 0, 0, false, walking);
    device.queue.submit([enc.finish()]);
    if (drops) this.lay(drops);
    const err = await device.popErrorScope();
    return err ? err.message : null;
  },
  lay(drops: number[][], solver = false) {
    const device = inner().device, w = walkersOf(plateOf(solver)!)!;
    w.a[0] = drops.length;
    device.queue.writeBuffer(w.args, 0, w.a as Float32Array<ArrayBuffer>);
    device.queue.writeBuffer(w.drops, 16, new Float32Array(drops.flat()));
  },
  /** Run it `seconds` at `shake` g, and read the drops every `every` seconds. `second`: a second tone, (g, a second). */
  async run(seconds: number, shake: number, hz: number, every = seconds, walking = true, second: [number, number] = [0, 0]) {
    const device = inner().device, step = 1 / 40, out: number[][] = [];
    device.pushErrorScope('validation');
    let due = every;
    for (let t = step; t < seconds + step / 2; t += step) {
      const enc = device.createCommandEncoder();
      own!.step(enc, step, shake, hz, 0, null, 0, second[0], second[1], false, walking);
      device.queue.submit([enc.finish()]);
      if (t > due - step / 2) { out.push(await this.drops()); due += every; }
    }
    const err = await device.popErrorScope();
    return { err: err ? err.message : null, out };
  },
  async drops(solver = false): Promise<number[]> {
    const p = plateOf(solver), w = p && walkersOf(p);
    return w ? Array.from(await bytes(inner().device, w.drops)) : [];
  },
  /** The surface's two amplitudes (u, v), metres, along a line from `from` to `to` (metres), read straight between cells. */
  async line(from: [number, number], to: [number, number], count: number, solver = false) {
    const p = plateOf(solver)!, uv = await bytes(inner().device, (p as unknown as { uv: GPUBuffer }).uv), n = p.field.n;
    return Array.from({ length: count }, (_, i) => {
      const f = i / (count - 1), x = ((from[0] + (to[0] - from[0]) * f) / DISH_METRES) * n - 0.5, y = ((from[1] + (to[1] - from[1]) * f) / DISH_METRES) * n - 0.5;
      const a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, at = (i: number, j: number, c: number) => uv[(((j + n) % n) * n + ((i + n) % n)) * 2 + c];
      return [0, 1].map((c) => (at(a, b, c) * (1 - fx) + at(a + 1, b, c) * fx) * (1 - fy) + (at(a, b + 1, c) * (1 - fx) + at(a + 1, b + 1, c) * fx) * fy);
    });
  },
  /** The largest the surface stands anywhere, metres. */
  async most(solver = false) {
    const h = await bytes(inner().device, plateOf(solver)!.field.eta);
    let m = 0; for (const v of h) m = Math.max(m, Math.abs(v)); // one NaN and it stays NaN
    return m;
  },
  /** The shaken surface to the bit, as one number. */
  async hash(solver = false) {
    // All a step leaves for the next one and for the picture: the amplitudes in space are worked out again from the spectrum.
    let h = 2166136261;
    for (const b of (plateOf(solver) as unknown as { waves: GPUBuffer[] }).waves) for (const v of new Uint32Array((await bytes(inner().device, b)).buffer)) h = Math.imul(h ^ v, 16777619) >>> 0;
    return h;
  },
  held: () => ({ dish: !!inner().faradayPlate, drops: !!inner().faradayPlate?.drops }),
  /** Every buffer, pass and dispatch the solver asks the device for while `n` steps run with these settings. */
  async cost(n: number, over: Record<string, unknown>) {
    const device = inner().device, queue = device.queue, seen = { textures: 0, buffers: 0, groups: 0, writes: 0, passes: 0, dispatches: 0 };
    const was = { t: device.createTexture, b: device.createBuffer, g: device.createBindGroup, w: queue.writeBuffer, e: device.createCommandEncoder };
    device.createTexture = function (d) { seen.textures++; return was.t.call(device, d); };
    device.createBuffer = function (d) { seen.buffers++; return was.b.call(device, d); };
    device.createBindGroup = function (d) { seen.groups++; return was.g.call(device, d); };
    queue.writeBuffer = function (...a: Parameters<GPUQueue['writeBuffer']>) { seen.writes++; was.w.apply(queue, a); };
    device.createCommandEncoder = function (d) {
      const enc = was.e.call(device, d), begin = enc.beginComputePass;
      enc.beginComputePass = function (pd) {
        seen.passes++;
        const pass = begin.call(enc, pd), go = pass.dispatchWorkgroups;
        pass.dispatchWorkgroups = function (x, y, z) { seen.dispatches++; go.call(pass, x, y, z); };
        return pass;
      };
      return enc;
    };
    try { await (window as unknown as { lab: { step(n: number, o: object): Promise<void> } }).lab.step(n, over); }
    finally { device.createTexture = was.t; device.createBuffer = was.b; device.createBindGroup = was.g; queue.writeBuffer = was.w; device.createCommandEncoder = was.e; }
    return seen;
  },
  beside: (...a: unknown[]) => (besideStep as unknown as (...b: unknown[]) => Record<string, unknown>)(...a),
};
(window as unknown as { walkerLab: typeof api }).walkerLab = api;
