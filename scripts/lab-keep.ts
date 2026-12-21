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
