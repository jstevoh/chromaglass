/**
 * What a cell with air in it hands on, solved before each carry (PLAN 15g-8f, 38h-16b).
 *
 * The kernels and the reasoning are in wgsl/fluid/airDonor.ts: the liquid a
 * bubble lets back in crosses several cells within one substep, so the colour
 * it brings has to be followed through all of them, not through the last two.
 * This layer owns the textures that solve writes and encodes its passes. It
 * sits between the fields and the passes so that the hand's sixths
 * (runThinFaced), the planned substeps (carrySubsteps) and the old plate's
 * kept faces (airCarry.ts, carryFlux) can all ask for it.
 */

import { bindGroup } from '../kit';
import { kernel } from '../wgsl/fluid';
import { RGBA32 } from './constants';
import { FluidFields } from './fields';

/** Cells across the tile one pass of the solve follows incoming colour through. */
const TILE = 8;
/** Passes for air that comes as a texture with no radii to go by (the boil's vapour): enough for bubbles up to five cells in radius. */
const PASSES_NO_LIST = 2;

/**
 * Passes that take colour from a bubble's rim to its middle: the tiles its
 * radius crosses, and one for where the tiles' edges happen to fall. Colour
 * crosses cells' edges and never their corners, so along a diagonal it walks
 * the two sides of the square, root two times the radius, and that is the
 * distance to count. By the radius alone a bubble of 38 cells stopped short on
 * its diagonals: one step after it popped 292 cells were more than 0.01 from
 * the finished answer, the worst by 0.19 of the pool; counted this way, with
 * the turns a tile needs (wgsl/fluid/airDonor.ts), the worst is 0.0003.
 * Always even, so the answer ends in the first texture of the pair whatever
 * the count is, and the carries' bind groups need not know it.
 */
export function donorPasses(widest: number, grid: number): number {
  const passes = widest > 0 ? Math.ceil((widest * grid * Math.SQRT2) / TILE) + 1 : PASSES_NO_LIST;
  return 2 * Math.ceil(passes / 2);
}

export class FluidAirDonor extends FluidFields {
  /** Two carried fields' answers, a ping-pong each: [0, 1] the first field's, [2, 3] its pair's. */
  private donorTex: GPUTexture[] = [];

  private donorPipe(name: string): GPUComputePipeline | null {
    // Prebuilt behind the show under the same key: with the thin gap's kernels (THIN_GAP_LATER_KERNELS), or for the old plate by KEPT_DONOR.
    return this.pipelines.computePipeline(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
  }

  /** The two kernels the old plate's carry solves with: whole fields, and a fraction its args already hold. */
  static readonly KEPT_DONOR = ['airDonorStart', 'airDonorThin'];
  /** Every kernel of the solve: the thin gap's carries use them all. */
  static readonly ALL_DONOR = ['airDonorStart', 'airDonorStartSplit', 'airDonorSub', 'airDonorSubSplit', 'airDonorThin'];

  /** Whether the kernels of the solve are built (asking builds them): a carry takes the air only then. */
  protected donorReady(names = FluidAirDonor.ALL_DONOR): boolean {
    let all = true;
    for (const n of names) all = !!this.donorPipe(n) && all;
    return all;
  }

  protected dropDonor(): void {
    for (const t of this.donorTex) this.disposer.release(t);
    this.donorTex.length = 0;
  }

  /**
   * The air's textures a carry binds: the air before and after the step, then
   * what each cell hands on of the first field and, for a carry of two, of
   * the second. Blanks while the plate has no air (`air` is airPair's answer),
   * where the carries never look at them.
   */
  protected airOn(air: GPUTexture[], two: boolean): GPUTexture[] {
    const a = this.air ? this.donorOf(0) : air[3];
    if (!two) return [air[0], air[1], a];
    return [air[0], air[1], a, this.air ? this.donorOf(1) : air[3]];
  }

  private donorOf(which: 0 | 1): GPUTexture {
    if (!this.donorTex.length) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      for (let i = 0; i < 4; i++) this.donorTex.push(this.disposer.track(this.device.createTexture({ label: `air donor ${i}`, size: [this.N, this.N], format: RGBA32, usage })));
    }
    return this.donorTex[2 * which];
  }

  /**
   * Solve what each cell with air hands on of `src` in the carry about to run
   * with `args`, after airGive has said how each such cell divides its liquid.
   * `oil` is taken off `src` where the carry's first field is the dye less the
   * oil's share of it. Planned substeps go through the carry's own indirect
   * dispatch (`indirect` its offset); the hand's sixths go whole.
   */
  protected solveDonor(pass: GPUComputePassEncoder, planned: boolean, args: GPUBuffer, air: GPUTexture[], src: GPUTexture, which: 0 | 1, indirect?: number, oil?: GPUTexture): void {
    if (!this.air) return;
    const start = this.donorPipe(oil ? 'airDonorStartSplit' : 'airDonorStart');
    const step = this.donorPipe(oil ? 'airDonorSubSplit' : planned ? 'airDonorSub' : 'airDonorThin');
    if (!start || !step) return;
    this.donorOf(which);
    const tex = this.donorTex;
    const own = 2 * which;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air donor'), args), src), tex[own]);
    at = this.groupAt(this.groupAt(at, air[0]), oil ?? 'whole');
    // The lists of what a pass binds are made only while its group is: this runs for every field of every substep, and from the second frame on it makes nothing.
    const first = this.groupAt(at, 0);
    first.group ??= bindGroup(this.device, start, oil ? [this.sim, args, src, air[2], tex[own], tex[own + 1], oil] : [this.sim, args, src, air[2], tex[own], tex[own + 1]]);
    this.donorPass(pass, start, first.group, indirect);
    const passes = donorPasses(this.air.widest, this.N);
    for (let s = 0; s < passes; s++) {
      // Every other pass reads and writes the same pair, so two groups serve any depth.
      const node = this.groupAt(at, 1 + s % 2);
      if (!node.group) {
        const list: (GPUTexture | GPUBuffer)[] = [this.sim, args, src, air[0], air[1], air[2], air[3], tex[own + s % 2], tex[own + 1 - s % 2]];
        if (planned) list.push(this.carrySub!);
        if (oil) list.push(oil);
        node.group = bindGroup(this.device, step, list);
      }
      this.donorPass(pass, step, node.group, indirect);
    }
  }

  private donorPass(pass: GPUComputePassEncoder, pipe: GPUComputePipeline, group: GPUBindGroup, indirect?: number): void {
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    if (indirect === undefined) {
      const w = Math.ceil(this.N / TILE);
      pass.dispatchWorkgroups(w, w);
    } else {
      pass.dispatchWorkgroupsIndirect(this.carryInd!, indirect);
    }
  }
}
