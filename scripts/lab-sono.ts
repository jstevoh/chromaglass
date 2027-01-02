// Bundled into a page by scripts/lab.mjs for `npm run sonofield` (PLAN.md
// 34a-22-sonoluminescence): the lab with the lens pass (lab-lens.ts), and a
// dish of sound of its own over a depth, an oil, a flow and a dye the check
// writes, with its fields read back. Its own entry, as lab-polymer.ts is, so
// the labs every other check opens stay as they were.
import './lab-lens.ts';
import { SonoPlate } from '../src/gpu/sonoPlate';
import * as S from '../src/lib/sono';
import { SONO_GLOW_D, SONO_GLOW_DYE, SONO_GLOW_ESCAPE, SONO_STAR_M } from '../src/gpu/wgsl/sono';
import { SONO_EXPOSURE, SONO_SCATTER } from '../src/gpu/wgsl/lenses/sonoluminescence';
import { LENS_DYE_NAT, LENS_REST_M } from '../src/gpu/wgsl/lensSurface';
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_METRES } from '../src/lib/turntable';
import { besideStep } from '../src/gpu/besidePlate';
import type { WebGPUFluid } from '../src/gpu/fluid';

const lab = (window as unknown as { lab: { solver(): WebGPUFluid } }).lab;
type Inner = { device: GPUDevice; sonoPlate: SonoPlate | null; groups: Map<string, unknown> };
const inner = () => lab.solver() as unknown as Inner;

async function bytes(device: GPUDevice, copy: (enc: GPUCommandEncoder, to: GPUBuffer) => void, size: number): Promise<ArrayBuffer> {
  const buf = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  copy(enc, buf);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const out = buf.getMappedRange().slice(0);
  buf.destroy();
  return out;
}
const readBuf = async (device: GPUDevice, b: GPUBuffer) => new Float32Array(await bytes(device, (enc, to) => enc.copyBufferToBuffer(b, 0, to, 0, b.size), b.size));
const unhalf = (v: number) => { const e = (v >> 10) & 31, m = v & 1023, s = v & 0x8000 ? -1 : 1; return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15); };
async function readHalf(device: GPUDevice, t: GPUTexture, ch: number): Promise<Float32Array> {
  const row = Math.ceil((t.width * ch * 2) / 256) * 256;
  const raw = new Uint16Array(await bytes(device, (enc, to) => enc.copyTextureToBuffer({ texture: t }, { buffer: to, bytesPerRow: row }, [t.width, t.height]), row * t.height));
  const out = new Float32Array(t.width * t.height * ch);
  for (let y = 0; y < t.height; y++) for (let i = 0; i < t.width * ch; i++) out[y * t.width * ch + i] = unhalf(raw[(y * row) / 2 + i]);
  return out;
}
const half = (() => {
  const fl = new Float32Array(1), u = new Uint32Array(fl.buffer);
  return (v: number) => {
    fl[0] = v;
    const s = (u[0] >> 16) & 0x8000, e = ((u[0] >> 23) & 255) - 112, m = u[0] & 0x7fffff;
    if (e <= 0) return e < -10 ? s : s | (((m | 0x800000) >> (1 - e)) + 0x1000 >> 13);
    return e > 30 ? s | 0x7bff : s | ((e << 10) + ((m + 0x1000) >> 13));
  };
})();

interface Dish { gap?: string; oil?: string; vel?: string; dye?: string }
let own: { plate: SonoPlate; device: GPUDevice; tex: Record<'gap' | 'oil' | 'vel' | 'dye', GPUTexture> } | null = null;
const SIDE = 192;
const plate = (solver: boolean) => { const p = solver ? inner().sonoPlate : own?.plate; if (!p) throw new Error('sonoLab: no dish of sound'); return p; };

const api = {
  numbers: { ...S, GLOW_D: SONO_GLOW_D, GLOW_DYE: SONO_GLOW_DYE, GLOW_ESCAPE: SONO_GLOW_ESCAPE, STAR_M: SONO_STAR_M, EXPOSURE: SONO_EXPOSURE, SCATTER: SONO_SCATTER, DYE_NAT: LENS_DYE_NAT, REST_M: LENS_REST_M, dish: DISH_METRES, gapM: DISH_GAP_METRES, gapUnit: DISH_GAP_FIELD_METRES },

  /** A dish of sound alone, each thing it reads a function's text of a place in metres from the middle: `gap` metres deep, `oil` a share, `vel` the solver's own unit, `dye` three densities. */
  async alone(d: Dish = {}) {
    const device = inner().device;
    device.pushErrorScope('validation');
    own?.plate.dispose();
    if (own) for (const t of Object.values(own.tex)) t.destroy();
    const make = (of: string, to: (v: number[]) => number[]) => {
      const at = new Function('x', 'y', 'r', `return [${of}].flat();`) as (x: number, y: number, r: number) => number[];
      const t = device.createTexture({ size: [SIDE, SIDE], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      const v = new Uint16Array(SIDE * SIDE * 4);
      for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
        const x = ((i + 0.5) / SIDE - 0.5) * DISH_METRES, y = ((j + 0.5) / SIDE - 0.5) * DISH_METRES;
        to(at(x, y, Math.hypot(x, y))).forEach((q, c) => { v[(j * SIDE + i) * 4 + c] = half(q); });
      }
      device.queue.writeTexture({ texture: t }, v, { bytesPerRow: SIDE * 8 }, [SIDE, SIDE]);
      return t;
    };
    const same = (v: number[]) => v;
    own = { device, plate: new SonoPlate(device, SIDE), tex: { gap: make(d.gap ?? '0.003', ([g]) => [g / DISH_GAP_FIELD_METRES]), oil: make(d.oil ?? '0', same), vel: make(d.vel ?? '[0, 0]', same), dye: make(d.dye ?? '[0, 0, 0]', same) } };
    const err = await device.popErrorScope();
    return err ? err.message : null;
  },
  /** Run it: `n` steps of `seconds` each with the sounder at `drive` atmospheres. */
  async run(n: number, drive: number, seconds = 1 / 60, travel = 0) {
    const { device, plate: p, tex: t } = own!;
    device.pushErrorScope('validation');
    for (let i = 0; i < n; i++) {
      const enc = device.createCommandEncoder();
      p.step(enc, drive, seconds, travel, t.vel, t.gap, t.oil, t.dye);
      device.queue.submit([enc.finish()]);
      if (i % 20 === 19) await device.queue.onSubmittedWorkDone();
    }
    const err = await device.popErrorScope();
    return err ? err.message : null;
  },
  /** The sound: how hard it swings in each cell, Pa (two numbers, in step and a quarter cycle behind), with the depth and the oil it met. */
  async sound(solver = false) { return Array.from(await readBuf(inner().device, plate(solver).seen.field)); },
  /** The bubbles alive: where (m from the middle), age s, swing Pa, light. */
  async bubbles(solver = false) {
    const b = await readBuf(inner().device, plate(solver).seen.bubbles), out: number[][] = [];
    for (let i = 0; i < b.length; i += 8) if (b[i + 4] >= 0) out.push([b[i], b[i + 1], b[i + 4], b[i + 5], b[i + 6], b[i + 2], b[i + 3], i / 8]);
    return out;
  },
  /** Lay bubbles by hand: each [x, y, age] in metres and seconds, and no others. */
  lay(list: [number, number, number][]) {
    const b = new Float32Array(S.SONO_BUBBLES * 8);
    for (let i = 0; i < S.SONO_BUBBLES; i++) { const q = list[i]; if (q) b.set([q[0], q[1], q[0], q[1], q[2], 0, 0, 0], i * 8); else b[i * 8 + 4] = -1e6; }
    inner().device.queue.writeBuffer(own!.plate.seen.bubbles, 0, b);
  },
  /** The picture of the bubbles' own light: its whole, and its side. */
  async light(solver = false) { const t = plate(solver).light, v = await readHalf(inner().device, t, 1); let sum = 0, bad = 0; for (const q of v) { if (Number.isFinite(q)) sum += q; else bad++; } return { side: t.width, sum, bad, max: v.reduce((a, q) => Math.max(a, q), 0) }; },
  async glow(solver = false) { return Array.from(await readHalf(inner().device, plate(solver).glow, 4)); },
  async flow(solver = false) { return Array.from(await readBuf(inner().device, plate(solver).flow.zu)); },
  /** Light written by hand into the app's own two pictures, in place of what its bubbles gave: `stars` one number everywhere, `loose` three. */
  shine(stars: number, loose: number[]) {
    const p = plate(true), side = p.light.width, n = p.glow.width, q = inner().device.queue;
    q.writeTexture({ texture: p.light }, new Uint16Array(side * side).fill(half(stars)), { bytesPerRow: side * 2 }, [side, side]);
    const g = new Uint16Array(n * n * 4);
    for (let i = 0; i < g.length; i++) g[i] = half(i % 4 === 3 ? 1 : loose[i % 4]);
    q.writeTexture({ texture: p.glow }, g, { bytesPerRow: n * 8 }, [n, n]);
  },
  /** What `n` of the app's steps ask the graphics chip for, as lab-polymer.ts counts them; `sono` is how many of those carry this feature's name. */
  async cost(n: number, over: Record<string, unknown>) {
    const device = inner().device;
    const seen = { textures: 0, buffers: 0, passes: 0, dispatches: 0, sono: 0 };
    const was = { t: device.createTexture, b: device.createBuffer, e: device.createCommandEncoder };
    const name = (d?: { label?: string }) => { if (/sono|beside force/i.test(d?.label ?? '')) seen.sono++; };
    device.createTexture = function (d) { seen.textures++; name(d); return was.t.call(device, d); };
    device.createBuffer = function (d) { seen.buffers++; name(d); return was.b.call(device, d); };
    device.createCommandEncoder = function (d) {
      const enc = was.e.call(device, d);
      const begin = enc.beginComputePass, draw = enc.beginRenderPass;
      enc.beginComputePass = function (pd) {
        seen.passes++; name(pd);
        const pass = begin.call(enc, pd), go = pass.dispatchWorkgroups;
        pass.dispatchWorkgroups = function (x, y, z) { seen.dispatches++; go.call(pass, x, y, z); };
        return pass;
      };
      enc.beginRenderPass = function (pd) { seen.passes++; name(pd); return draw.call(enc, pd); };
      return enc;
    };
    try { await (window as unknown as { lab: { step(n: number, o: object): Promise<void> } }).lab.step(n, over); }
    finally { device.createTexture = was.t; device.createBuffer = was.b; device.createCommandEncoder = was.e; }
    return seen;
  },
  held() { return { plate: !!inner().sonoPlate, groups: [...inner().groups.keys()].filter((k) => k.includes('addSono')).length }; },
  /** What the app's own map from settings to step asks for. */
  beside(s: Record<string, unknown>, layer: number, out?: Record<string, unknown>) { return { ...besideStep(s as never, layer, out as never) }; },
};
(window as unknown as { sonoLab: typeof api }).sonoLab = api;
