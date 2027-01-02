// Bundled into a page by scripts/lab.mjs for `npm run cornstarch` (PLAN.md
// 34a-22d): the lab, and a way to lay a known dent in the cornstarch layer,
// shake it at a known strength and read its height back, alone or in the
// solver, with the lens pass (lab-lens.ts) to draw it. Its own entry, as
// lab-polymer.ts is, so the labs every other check opens stay as they were.
import './lab-lens.ts';
import { CornstarchPlate } from '../src/gpu/cornstarchPlate';
import {
  CORN_DEPTH, CORN_ETA, CORN_FILM, CORN_N, CORN_PHI_ROUGH, CORN_RHO, CORN_SHAKE_GAIN, CORN_SIGMA, cornDownhill, cornFluidity, cornOn, cornPhi, cornReach, cornShake, cornTable,
} from '../src/lib/cornstarch';
import { CORN_KERNELS } from '../src/gpu/wgsl/cornstarch';
import { DISH_METRES } from '../src/lib/turntable';
import { besideStep } from '../src/gpu/besidePlate';
import { openingOf } from '../src/gpu/opening';
import type { WebGPUFluid } from '../src/gpu/fluid';
import { layKick } from '../src/sim/kickLay';

const lab = (window as unknown as { lab: { solver(): WebGPUFluid; step(n: number, o: object): Promise<void> } }).lab;
type Inner = { device: GPUDevice; cornPlate: CornstarchPlate | null; faradayPlate: unknown; groups: Map<string, unknown> };
const inner = () => lab.solver() as unknown as Inner;
const N = CORN_N;

async function readBuf(device: GPUDevice, b: GPUBuffer): Promise<Float32Array> {
  const buf = device.createBuffer({ size: b.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(b, 0, buf, 0, b.size);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const out = new Float32Array(buf.getMappedRange().slice(0));
  buf.destroy();
  return out;
}

/** A layer of its own, with no solver in the way of the model. */
let own: { plate: CornstarchPlate; device: GPUDevice } | null = null;
const plateOf = (solver: boolean) => (solver ? inner().cornPlate : own?.plate ?? null);

/** What a height field is: millimetres, and the share of the dish that is bare or stands over half again its depth. */
function shape(h: Float32Array) {
  let sum = 0, low = Infinity, high = -Infinity, bad = 0, bare = 0, tall = 0;
  for (const v of h) { sum += v; if (v < low) low = v; if (v > high) high = v; if (!Number.isFinite(v)) bad++; if (v < 0.2 * CORN_DEPTH) bare++; if (v > 1.5 * CORN_DEPTH) tall++; }
  const mean = sum / h.length;
  let sq = 0;
  for (const v of h) sq += (v - mean) ** 2;
  return { mean: mean * 1e3, low: low * 1e3, high: high * 1e3, rms: Math.sqrt(sq / h.length) * 1e3, bare: bare / h.length, tall: tall / h.length, bad };
}

const api = {
  numbers: {
    N, dish: DISH_METRES, depth: CORN_DEPTH, film: CORN_FILM, rho: CORN_RHO, sigma: CORN_SIGMA, eta: CORN_ETA,
    gain: CORN_SHAKE_GAIN, rough: CORN_PHI_ROUGH,
  },
  law: {
    phi: cornPhi, shake: cornShake, reach: cornReach, on: cornOn, fluidity: cornFluidity,
    downhill: (slope: number, depth: number, g: number, hz: number, phi: number) => cornDownhill(slope, depth, g, hz, cornTable(phi)),
  },
  /** A plate alone: a level layer. */
  async alone() {
    const device = inner().device;
    device.pushErrorScope('validation');
    own?.plate.dispose();
    own = { plate: new CornstarchPlate(device, DISH_METRES), device };
    const err = await device.popErrorScope();
    return err ? err.message : null;
  },
  /** Lay a height: `h(x, y)` in depths of the layer at rest, `x` and `y` metres from the dish's middle. Held to the layer's own volume, as a dent pushed by hand is. */
  lay(h: string, solver = false) {
    const device = inner().device, plate = plateOf(solver)!;
    const at = new Function('x', 'y', `return (${h});`) as (x: number, y: number) => number;
    const d = new Float32Array(N * N);
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = at(((i + 0.5) / N - 0.5) * DISH_METRES, ((j + 0.5) / N - 0.5) * DISH_METRES); d[j * N + i] = v; sum += v; }
    const lift = 1 - sum / d.length;
    for (let i = 0; i < d.length; i++) d[i] = Math.max(CORN_FILM, (d[i] + lift) * CORN_DEPTH);
    device.queue.writeBuffer(plate.depth, 0, d);
  },
  /** Run it alone: `n` steps of `seconds`, at the Shake dial `dial`, the Shaker's `hz` and Shear Thickening `thick`; `right`, dishes a second the plate's flow goes along x. */
  async run(n: number, dial: number, hz: number, thick: number, seconds = 1 / 60, right = 0) {
    const o = own!;
    let flow: GPUTexture | null = null;
    if (right) {
      flow = o.device.createTexture({ size: [4, 4], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      const one = new Uint16Array(64); // 1 in half floats, on x alone
      for (let i = 0; i < 16; i++) one[i * 4] = 0x3c00;
      o.device.queue.writeTexture({ texture: flow }, one, { bytesPerRow: 32 }, [4, 4]);
    }
    o.device.pushErrorScope('validation');
    for (let i = 0; i < n; i++) {
      const enc = o.device.createCommandEncoder();
      o.plate.step(enc, seconds, dial, hz, thick, flow, right * seconds);
      o.device.queue.submit([enc.finish()]);
      if (i % 30 === 29) await o.device.queue.onSubmittedWorkDone();
    }
    const err = await o.device.popErrorScope();
    return err ? err.message : null;
  },
  async shape(solver = false) { const p = plateOf(solver); return p ? shape(await readBuf(inner().device, p.depth)) : null; },
  /** The height in millimetres at places given in metres from the middle. */
  async at(pts: [number, number][], solver = false) {
    const p = plateOf(solver); if (!p) return null;
    const h = await readBuf(inner().device, p.depth);
    return pts.map(([x, y]) => h[Math.floor((y / DISH_METRES + 0.5) * N) * N + Math.floor((x / DISH_METRES + 0.5) * N)] * 1e3);
  },
  /** The whole height as bytes, 0 to 2.2 depths, for a picture or a hash. */
  async grey(solver = false) {
    const p = plateOf(solver); if (!p) return null;
    return Array.from(await readBuf(inner().device, p.depth), (v) => Math.round(Math.min(255, Math.max(0, v / CORN_DEPTH / 2.2 * 255))));
  },
  async raw(solver = false) { const p = plateOf(solver); return p ? Array.from(await readBuf(inner().device, p.depth)) : null; },
  held() {
    const s = inner();
    return { corn: !!s.cornPlate, water: !!s.faradayPlate, groups: [...s.groups.keys()].filter((k) => k.startsWith('addFaraday:')).length };
  },
  device: () => inner().device,
  code: CORN_KERNELS,
  reset() { own!.plate.reset(); },
  poke(x: number, y: number, r: number, share: number) { own!.plate.poke(x, y, r, share); },
  /** The app's own kick (sim/kickLay.ts) at (x, y) of 1, on the solver's plate. */
  kick(x: number, y: number, amount: number) {
    const s = lab.solver() as unknown as { L: number; puff(x: number, y: number, a: number): void };
    layKick({ size: s.L, gpu: s, thinGap: false, kickRelease: { kick() {} }, applySquish() {} } as never, x * s.L - 0.5, y * s.L - 0.5, amount, 0, [64, 44, 24], 1, 0);
  },
  bowl(x: number, y: number, r: number, amount: number) {
    const s = lab.solver() as unknown as { L: number; pressBowl(x: number, y: number, r: number, a: number): void };
    s.pressBowl(x * s.L, y * s.L, r * s.L, amount);
  },
  /** Every texture, buffer, pass and dispatch the solver asks the device for while `n` steps run with these settings. */
  async cost(n: number, over: object) {
    const device = inner().device, seen = { textures: 0, buffers: 0, passes: 0, dispatches: 0, corn: 0 };
    const was = { t: device.createTexture, b: device.createBuffer, e: device.createCommandEncoder };
    const name = (d?: { label?: string }) => { if (/cornstarch/i.test(d?.label ?? '')) seen.corn++; };
    device.createTexture = function (d) { seen.textures++; name(d); return was.t.call(device, d); };
    device.createBuffer = function (d) { seen.buffers++; name(d); return was.b.call(device, d); };
    device.createCommandEncoder = function (d) {
      const enc = was.e.call(device, d), begin = enc.beginComputePass;
      enc.beginComputePass = function (pd) {
        seen.passes++; name(pd);
        const pass = begin.call(enc, pd), go = pass.dispatchWorkgroups;
        pass.dispatchWorkgroups = function (x, y, z) { seen.dispatches++; go.call(pass, x, y, z); };
        return pass;
      };
      return enc;
    };
    try { await lab.step(n, over); }
    finally { device.createTexture = was.t; device.createBuffer = was.b; device.createCommandEncoder = was.e; }
    return seen;
  },
  beside: (...a: unknown[]) => (besideStep as unknown as (...b: unknown[]) => Record<string, unknown>)(...a),
  opening: (s: object) => openingOf(s as never),
};
(window as unknown as { cornLab: typeof api }).cornLab = api;
