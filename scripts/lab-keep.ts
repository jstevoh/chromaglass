/**
 * The lab, with what `npm run keepliquid`'s lab half needs beside it (PLAN
 * 54r-4): the liquid kept small and read back to plain memory the way the
 * show keeps it (`handOver(KEEP_GRID)` and `readKept`, gpu/fluid/keep.ts),
 * the device then destroyed as a driver would take it, and a solver on a new
 * device opened on what was kept (`uploadKept`, `takeOver`). Its own entry
 * so that the lab every other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import type { WebGPUFluid } from '../src/gpu/fluid';
import { KEEP_GRID, keptFinite, readKept, uploadKept, type KeptLiquid } from '../src/gpu/fluid/keep';
import { makeLiquidRing, ringLay } from '../src/engine/liquidRing';
import type { FluidSimulation } from '../src/sim/fluidSimulation';

const lab = (window as unknown as { lab: { solver: () => WebGPUFluid; create: (N: number) => Promise<unknown> } }).lab;
let kept: KeptLiquid | null = null;
const deviceOf = (s: WebGPUFluid) => (s as unknown as { device: GPUDevice }).device;
/**
 * A keep takes only kernels already built and gives null until they are
 * (gpu/fluid/keep.ts, PLAN 53-12d): the show's ring then keeps again 3 s
 * later. The lab asks again every 50 ms instead, for as long as SwiftShader
 * takes to build them off the frame (bounded at 60 s, then null as before),
 * so this check still reads a keep, the first one included.
 */
async function handOverBuilt(at: number) {
  const until = performance.now() + 60_000;
  for (;;) {
    const carry = lab.solver().handOver(at);
    if (carry || performance.now() > until) return carry;
    await new Promise((r) => setTimeout(r, 50));
  }
}

(window as unknown as { keepLab: unknown }).keepLab = {
  grid: KEEP_GRID,
  /** Keep the plate as the show does; what was kept, or null. */
  async keep(at = KEEP_GRID) {
    const carry = await handOverBuilt(at);
    kept = carry ? await readKept(carry, performance.now()) : null;
    return kept && { n: kept.n, fields: Object.keys(kept.fields), bytes: kept.bytes, finite: keptFinite(kept), mixBeads: kept.scalars.mixBeads ?? null, folded: carry?.mixBeads ?? null };
  },
  /**
   * Destroy the lab's device and open a new lab (its own adapter's device)
   * at `N`; with `lay`, the kept liquid uploaded to it and taken over by its
   * solver. The new lab is what is left open.
   */
  async lose(N: number, lay = true) {
    const dev = deviceOf(lab.solver());
    dev.destroy();
    const info = await dev.lost;
    await lab.create(N);
    const s = lab.solver();
    const fresh = deviceOf(s);
    if (!lay || !kept) return { reason: info.reason, taken: false, other: fresh !== dev };
    const carry = uploadKept(fresh, kept);
    const taken = s.takeOver(carry);
    await fresh.queue.onSubmittedWorkDone();
    carry.destroy();
    return { reason: info.reason, taken, other: fresh !== dev, mixBeads: carry.mixBeads ?? null, keptBeads: kept.scalars.mixBeads ?? null };
  },
  /**
   * How many textures and buffers each of `n` keeps in a row asks the device
   * for (PLAN 54r-1n-i). The show keeps every 3 s for as long as Lava Lamp
   * plays, and each keep used to make ~9 textures and ~9 read buffers and
   * destroy them again; WebKit holds on to what a page makes, so that churn
   * grew the native app's memory by tens of MB a look. The keep now draws on
   * the solver's own scratch (KeepPool, gpu/fluid/keep.ts), so only the first
   * keep should make anything. The control is a move's carry (`handOver(0)`),
   * which still makes its own textures every time: if it counted 0 too, the
   * count would be blind.
   */
  async creates(n = 3) {
    const dev = deviceOf(lab.solver());
    const count = { tex: 0, buf: 0 };
    const tex = dev.createTexture.bind(dev);
    const buf = dev.createBuffer.bind(dev);
    dev.createTexture = (d: GPUTextureDescriptor) => { count.tex++; return tex(d); };
    dev.createBuffer = (d: GPUBufferDescriptor) => { count.buf++; return buf(d); };
    try {
      const keeps: { tex: number; buf: number; read: boolean }[] = [];
      for (let i = 0; i < n; i++) {
        count.tex = count.buf = 0;
        const carry = await handOverBuilt(KEEP_GRID);
        const read = carry ? await readKept(carry, performance.now()) : null;
        keeps.push({ ...count, read: !!read });
      }
      count.tex = count.buf = 0;
      const move = await handOverBuilt(0);
      const control = { ...count, given: !!move };
      move?.destroy();
      return { keeps, control };
    } finally {
      dev.createTexture = tex;
      dev.createBuffer = buf;
    }
  },
  /** The dye at the solver's own grid (rgba, N²). */
  async dye() { const s = lab.solver(); return { n: s.N, data: Array.from(await s.readField('dye', 'gpu')) }; },
  /**
   * The show's own choice between kept moments (`ringLay`): a ring whose
   * newest moment has one NaN written into its `name` field and whose older
   * one is clean, laid on a stand-in layer. What `keptFinite` says of each,
   * and which one the layer was given (by its age: the poisoned one is 1 ms
   * old, the clean one 2 ms), and that a carry was given at all.
   */
  async passOver(name: keyof KeptLiquid['fields']) {
    const clean = kept;
    const carry = await handOverBuilt(KEEP_GRID);
    const bad = carry ? await readKept(carry, performance.now()) : null;
    const f = bad?.fields[name];
    if (!clean || !bad || !f) return null;
    new Float32Array(f.bytes)[5] = NaN;
    bad.at = 999; clean.at = 998;
    const ring = makeLiquidRing();
    ring.kept = [[bad, clean]];
    const layer = { carry: null } as unknown as FluidSimulation;
    const laid = ringLay(ring, deviceOf(lab.solver()), [layer], 1000);
    const given = !!layer.carry;
    layer.carry?.destroy();
    return { badFinite: keptFinite(bad), cleanFinite: keptFinite(clean), laid, given, last: ring.last };
  },
};
