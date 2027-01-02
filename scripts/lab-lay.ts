// A plate laid by hand for a Physics Lens to read (PLAN 34a-22l), for
// scripts/lab-lens.ts: the surface, the flow and the dye the lens pass is
// handed, written from a few known numbers and not by the solver.
//
// Why not the solver's own. A lens's law is a formula of the slope, the flow's
// gradient and the dye at one place, and the check works it by hand there. On
// a solved plate those are only known by reading them back, so the hand would
// be working from the same numbers, read the same way, that the lens reads: a
// reader that took the slope's two halves the wrong way round would be right
// on both sides. Here the check knows what was laid before anything is packed.
// The solver's own fields are what the end-to-end lines use.
import { SURFACE_TAG, SURFACE_WORDS } from '../src/gpu/wgsl/plateSurface';
import { DISH_METRES } from '../src/lib/turntable';
import type { PlateFluidFields } from '../src/gpu/cartridgePass';

/** What is laid: x and y are the plate's own, metres from the dish's centre, +y down the screen of a plate at rest. */
export interface LaidPlate {
  /** The water's depth at the centre, metres. */
  depth: number;
  /** The top's slope, the same everywhere. */
  slope?: [number, number];
  /** Oil all over, metres. */
  oil?: number;
  /** A cap of oil on top: where (metres), the radius of its dome and of its rim. */
  cap?: { x: number; y: number; R: number; rim: number };
  /** The water's index rising across the dish, per metre (warm to cool, or a syrup's edge). */
  index?: [number, number];
  /** The velocity's gradient in the solver's units per plate width: (du/dx, du/dy, dv/dx, dv/dy). */
  flow?: [number, number, number, number];
  /** That flow growing across the dish: every velocity times 1 + a (u - 1/2) + b (v - 1/2), so the gradient is another one at every place. */
  flowRamp?: [number, number];
  /** The dye's density, at the centre. */
  dye?: [number, number, number, number];
  /** The dye growing across the dish: its packed value (the square root the texture holds) times 1 + a (u - 1/2) + b (v - 1/2), a straight line that a linear sampler gives back exactly. */
  dyeRamp?: [number, number];
}

const N = 256;
/** The velocity's grid is coarse on purpose: a half float's rounding is 3% of a difference over two cells of 256, and a tenth of that here. */
const FLOW_N = 32;
/**
 * What is laid that none of the five laws reads, so a lens that reads it is
 * off: the top's height stands this much above its liquid (the plate's own do
 * part under a bubble of air), a film of oil this many nanometres thick lies
 * on it, and the velocity carries a speed and a warmth.
 */
const LIFT_M = 0.001, FILM_NM = 400, UNREAD = [0.7, 0.9];
/** How much a ramp multiplies by at a place. */
const ramp = (r: [number, number] | undefined, u: number, v: number) => 1 + (r ? r[0] * (u - 0.5) + r[1] * (v - 0.5) : 0);

/** A number to a half float, to nearest. */
function half(v: number): number {
  const s = v < 0 || Object.is(v, -0) ? 0x8000 : 0, a = Math.abs(v);
  if (!(a >= 2 ** -24)) return s;
  const e = Math.max(-14, Math.min(15, Math.floor(Math.log2(a))));
  const m = Math.round(a / 2 ** (e - 10));
  // m is 1024 to 2048 for a normal number: the carry to 2048 is the next exponent, which the sum makes by itself.
  return s | (a < 2 ** -14 ? m : ((e + 15) << 10) + (m - 1024));
}

/** The fields a laid plate hands the lens, in place of the solver's. */
export function layPlate(device: GPUDevice, L: LaidPlate): Pick<PlateFluidFields, 'vel' | 'dye' | 'surface'> & { destroy(): void } {
  const words = new Uint32Array(SURFACE_WORDS * (1 + N * N));
  new Float32Array(words.buffer)[0] = SURFACE_TAG;
  words[1] = N;
  const pack = (a: number, b: number) => (half(a) | (half(b) << 16)) >>> 0;
  const [sx, sy] = L.slope ?? [0, 0], [nx, ny] = L.index ?? [0, 0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * DISH_METRES, y = ((j + 0.5) / N - 0.5) * DISH_METRES;
    let oil = L.oil ?? 0, tx = sx, ty = sy, kappa = 0;
    const c = L.cap;
    if (c) {
      const dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy;
      // A dome shallow enough that its sphere is its parabola: what a wetting drop of oil is.
      if (r2 < c.rim * c.rim) { oil += (c.rim * c.rim - r2) / (2 * c.R); tx -= dx / c.R; ty -= dy / c.R; kappa = 1 / c.R; }
    }
    const liquid = L.depth + sx * x + sy * y + oil;
    const o = SURFACE_WORDS * (1 + j * N + i);
    words[o] = pack(tx, ty);
    words[o + 1] = pack(liquid + LIFT_M, liquid);
    words[o + 2] = pack(FILM_NM, nx * x + ny * y);
    words[o + 3] = pack(kappa, oil);
  }
  const surface = device.createBuffer({ size: words.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  device.queue.writeBuffer(surface, 0, words);

  const field = (n: number, at: (u: number, v: number) => number[]) => {
    const px = new Uint16Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at((i + 0.5) / n, (j + 0.5) / n).forEach((v, k) => { px[(j * n + i) * 4 + k] = half(v); });
    const t = device.createTexture({ size: [n, n], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: t }, px, { bytesPerRow: n * 8 }, [n, n]);
    return t;
  };
  const G = L.flow ?? [0, 0, 0, 0], d = L.dye ?? [0, 0, 0, 0];
  const vel = field(FLOW_N, (u, v) => {
    const s = ramp(L.flowRamp, u, v);
    return [(G[0] * (u - 0.5) + G[1] * (v - 0.5)) * s, (G[2] * (u - 0.5) + G[3] * (v - 0.5)) * s, ...UNREAD];
  });
  // The dye's packing (wgsl/pack.ts): the square root of an eighth of the density.
  const dye = field(FLOW_N, (u, v) => d.map((x) => Math.sqrt(x / 8) * ramp(L.dyeRamp, u, v)));
  return { vel, dye, surface, destroy() { vel.destroy(); dye.destroy(); surface.destroy(); } };
}
