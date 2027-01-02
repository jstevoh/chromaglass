// Bundled into a page by scripts/lab.mjs for `npm run polymerstress` (PLAN.md
// 34a-22-polymer): the lab with the lens pass (lab-lens.ts), and a way to read
// the elastic liquid's own fields, lay a known stretch in them, and hold a
// known flow under them. Its own entry, as lab-lens.ts is, so the labs every
// other check opens stay as they were.
import './lab-lens.ts';
import { PolymerPlate } from '../src/gpu/polymerPlate';
import { POLYMER_N, POLYMER_LAMBDA, POLYMER_MODULUS, POLYMER_ALPHA, POLYMER_RMS_SHEAR, POLYMER_SOLVENT, polymerSteadyShear, polymerRetardance } from '../src/lib/polymer';
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES } from '../src/lib/turntable';
import { retarderColour } from '../src/lib/polar';
import { besideStep } from '../src/gpu/besidePlate';
import type { WebGPUFluid } from '../src/gpu/fluid';

const lab = (window as unknown as { lab: { solver(): WebGPUFluid } }).lab;
type Inner = { device: GPUDevice; polymerPlate: PolymerPlate | null; groups: Map<string, unknown> };
const inner = () => lab.solver() as unknown as Inner;

async function bytes(device: GPUDevice, copy: (enc: GPUCommandEncoder, to: GPUBuffer) => void, size: number): Promise<Float32Array> {
  const buf = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  copy(enc, buf);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const out = new Float32Array(buf.getMappedRange().slice(0));
  buf.destroy();
  return out;
}
const N = POLYMER_N;
const readTex = (device: GPUDevice, t: GPUTexture) => bytes(device, (enc, to) => enc.copyTextureToBuffer({ texture: t }, { buffer: to, bytesPerRow: N * 16 }, [N, N]), N * N * 16);
const readBuf = (device: GPUDevice, b: GPUBuffer) => bytes(device, (enc, to) => enc.copyBufferToBuffer(b, 0, to, 0, b.size), b.size);

/** A plate of its own over a flow and a gap the check writes: no solver in the way of the model. */
let own: { plate: PolymerPlate; vel: GPUTexture; gap: GPUTexture; ferro: GPUTexture; oil: GPUTexture; device: GPUDevice } | null = null;
const FLOW_N = 256;

const half = (() => {
  const fl = new Float32Array(1), u = new Uint32Array(fl.buffer);
  return (v: number) => {
    fl[0] = v;
    const s = (u[0] >> 16) & 0x8000, e = ((u[0] >> 23) & 255) - 112, m = u[0] & 0x7fffff;
    if (e <= 0) return e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) + 0x1000 >> 13);
    return e > 30 ? s | 0x7bff : s | ((e << 10) + ((m + 0x1000) >> 13));
  };
})();

const api = {
  numbers: {
    N, lambda: POLYMER_LAMBDA, modulus: POLYMER_MODULUS, alpha: POLYMER_ALPHA, rms: POLYMER_RMS_SHEAR, solvent: POLYMER_SOLVENT,
    dish: DISH_METRES, gapM: DISH_GAP_METRES, gapUnit: DISH_GAP_FIELD_METRES,
  },
  steady: (wi: number) => polymerSteadyShear(wi),
  retardance: (n1: number, depth: number) => polymerRetardance(n1, depth),
  colour: (g: number) => retarderColour(g),

  /** A stress plate alone, over the speed `flow(x, y)` in metres a second (plate units in) and a level gap of `depth` metres. `flow` is a function's text, and so is `other`, the shares of ferrofluid and of oil at a place. */
  async alone(flow: string, depth: number, other = '[0, 0]') {
    const device = inner().device;
    device.pushErrorScope('validation');
    own?.plate.dispose(); own?.vel.destroy(); own?.gap.destroy(); own?.ferro.destroy(); own?.oil.destroy();
    const at = new Function('x', 'y', `return (${flow});`) as (x: number, y: number) => [number, number];
    const tex = (n: number) => device.createTexture({ size: [n, n], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const vel = tex(FLOW_N), gap = tex(8);
    const v = new Uint16Array(FLOW_N * FLOW_N * 4);
    for (let j = 0; j < FLOW_N; j++) for (let i = 0; i < FLOW_N; i++) {
      const [a, b] = at((i + 0.5) / FLOW_N, (j + 0.5) / FLOW_N), o = (j * FLOW_N + i) * 4;
      v[o] = half(a); v[o + 1] = half(b);
    }
    device.queue.writeTexture({ texture: vel }, v, { bytesPerRow: FLOW_N * 8 }, [FLOW_N, FLOW_N]);
    device.queue.writeTexture({ texture: gap }, new Uint16Array(8 * 8 * 4).fill(half(depth / DISH_GAP_FIELD_METRES)), { bytesPerRow: 64 }, [8, 8]);
    const ferro = tex(FLOW_N), oil = tex(FLOW_N), share = new Function('x', 'y', `return (${other});`) as (x: number, y: number) => [number, number];
    [ferro, oil].forEach((t, k) => {
      for (let j = 0; j < FLOW_N; j++) for (let i = 0; i < FLOW_N; i++) v[(j * FLOW_N + i) * 4] = half(share((i + 0.5) / FLOW_N, (j + 0.5) / FLOW_N)[k]);
      device.queue.writeTexture({ texture: t }, v, { bytesPerRow: FLOW_N * 8 }, [FLOW_N, FLOW_N]);
    });
    own = { plate: new PolymerPlate(device, DISH_METRES), vel, gap, ferro, oil, device };
    const err = await device.popErrorScope();
    return err ? err.message : null;
  },
  /** Run it: `n` steps of `seconds` each. */
  async run(n: number, seconds = 1 / 60) {
    const o = own!;
    o.device.pushErrorScope('validation');
    for (let i = 0; i < n; i++) {
      const enc = o.device.createCommandEncoder();
      // The flow is written in metres a second, so a speed of 1 moves seconds / dish plate widths.
      o.plate.step(enc, seconds, seconds / DISH_METRES, o.vel, o.gap, o.ferro, o.oil);
      o.device.queue.submit([enc.finish()]);
    }
    const err = await o.device.popErrorScope();
    return err ? err.message : null;
  },
  still() { own!.device.queue.writeTexture({ texture: own!.vel }, new Uint16Array(FLOW_N * FLOW_N * 4), { bytesPerRow: FLOW_N * 8 }, [FLOW_N, FLOW_N]); },

  /** Lay a stretch in the plate's own field: `c(x, y)` gives (Cxx, Cxy, Cyy, Czz) and, if it likes, the share of ferrofluid and oil there. `solver` for the plate the app's step made. */
  lay(c: string, solver = false) {
    const device = inner().device, plate = solver ? inner().polymerPlate! : own!.plate;
    const at = new Function('x', 'y', `return (${c});`) as (x: number, y: number) => number[];
    const d = new Float32Array(N * N * 4), g = new Float32Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [xx, xy, yy, zz, other = 0] = at((i + 0.5) / N, (j + 0.5) / N), k = (j * N + i) * 4;
      d.set([xx, xy, yy, other], k); g[k + 2] = zz;
    }
    device.queue.writeTexture({ texture: plate.field }, d, { bytesPerRow: N * 16 }, [N, N]);
    device.queue.writeTexture({ texture: plate.lean }, g, { bytesPerRow: N * 16 }, [N, N]);
  },

  /** The field at plate places: (Cxx, Cxy, Cyy, Czz), (Cxz, Cyz) and the speed of its push, metres a second. */
  async at(pts: [number, number][], solver = false) {
    const device = inner().device, plate = solver ? inner().polymerPlate : own!.plate;
    if (!plate) return null;
    const [p, g, s] = [await readTex(device, plate.field), await readTex(device, plate.lean), await readBuf(device, plate.flow.zu)];
    return pts.map(([x, y]) => {
      const i = Math.floor(y * N) * N + Math.floor(x * N);
      return { c: [...p.subarray(i * 4, i * 4 + 3), g[i * 4 + 2]], other: p[i * 4 + 3], lean: Array.from(g.subarray(i * 4, i * 4 + 2)), push: Array.from(s.subarray(i * 2, i * 2 + 2)) };
    });
  },
  /** The whole field's spread of stretch difference (what the polarizers see), its worst push, and whether all of it is a stretch real threads could have. */
  async whole(solver = true) {
    const device = inner().device, plate = solver ? inner().polymerPlate : own!.plate;
    if (!plate) return null;
    const p = await readTex(device, plate.field), g = await readTex(device, plate.lean), s = await readBuf(device, plate.flow.zu);
    const apart: number[] = [];
    let bad = 0, push = 0;
    for (let i = 0; i < N * N; i++) {
      const [x, xy, y] = p.subarray(i * 4, i * 4 + 3), z = g[i * 4 + 2];
      if (!(x > 0 && y > 0 && z > 0 && x * y - xy * xy > 0)) bad++;
      if (Math.hypot((i % N + 0.5) / N - 0.5, (Math.floor(i / N) + 0.5) / N - 0.5) < 0.44) apart.push(Math.hypot(x - y, 2 * xy));
      const v = Math.hypot(s[i * 2], s[i * 2 + 1]);
      if (!(v <= push)) push = v;
    }
    apart.sort((a, b) => a - b);
    const q = (f: number) => apart[Math.floor(f * (apart.length - 1))];
    return { bad, push, median: q(0.5), p90: q(0.9), p99: q(0.99), max: q(1) };
  },

  /** Where a picture's texel sits on the plate at the lab's square-on view (wgsl/lensSurface.ts, lensPlateUv). */
  place: (size: number, x: number, y: number): [number, number] => [(x + 0.5 - size / 2) / (size * 1.5) + 0.5, (y + 0.5 - size / 2) / (size * 1.5) + 0.5],
  /** What the solver holds for this lens: the plate, and bind groups kept under its name. */
  held() {
    const s = inner();
    return { plate: !!s.polymerPlate, groups: [...s.groups.keys()].filter((k) => k.startsWith('addPolymer:')).length };
  },
  /** Every texture, buffer, pass and dispatch the solver asks the device for while `n` steps run with these settings. */
  async cost(n: number, over: Record<string, unknown>) {
    const device = inner().device;
    const seen = { textures: 0, buffers: 0, passes: 0, dispatches: 0, polymer: 0 };
    const was = { t: device.createTexture, b: device.createBuffer, e: device.createCommandEncoder };
    const name = (d?: { label?: string }) => { if (/polymer|beside force/i.test(d?.label ?? '')) seen.polymer++; };
    device.createTexture = function (d) { seen.textures++; name(d); return was.t.call(device, d); };
    device.createBuffer = function (d) { seen.buffers++; name(d); return was.b.call(device, d); };
    device.createCommandEncoder = function (d) {
      const enc = was.e.call(device, d);
      const begin = enc.beginComputePass;
      enc.beginComputePass = function (pd) {
        seen.passes++; name(pd);
        const pass = begin.call(enc, pd), go = pass.dispatchWorkgroups;
        pass.dispatchWorkgroups = function (x, y, z) { seen.dispatches++; go.call(pass, x, y, z); };
        return pass;
      };
      return enc;
    };
    try { await (window as unknown as { lab: { step(n: number, o: object): Promise<void> } }).lab.step(n, over); }
    finally { device.createTexture = was.t; device.createBuffer = was.b; device.createCommandEncoder = was.e; }
    return seen;
  },
  /** What the app would put in the step for these settings (gpu/besidePlate.ts). */
  beside: (...a: unknown[]) => (besideStep as unknown as (...b: unknown[]) => Record<string, unknown>)(...a),
};
(window as unknown as { polymerLab: typeof api }).polymerLab = api;
