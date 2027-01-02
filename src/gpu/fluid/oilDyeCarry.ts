/**
 * An oil's dye carried by the oil's own flux (PLAN 47z-1d-carry): the book of
 * what oil crossed which face in a step, and the one pass that sends the dye
 * after it. Why, and the kernels, in wgsl/fluid/oilDyeCarry.ts.
 *
 * A layer of its own under `FluidFilmDrain`, whose mix stage is the only
 * caller: `openOilBook` before the first exchange, the book's own copies of
 * `mixUpdate` and `mixPhase` in place of the plain ones, `dyeFollowsOil` last.
 */
import { bindGroup, type PingPong } from '../kit';
import { BODY_DRIFT, BODY_EVEN, BODY_HAND, BODY_PASSES, BODY_REACH_BLURS, BODY_WAY, RGBA32 } from './constants';
import { list1, list5 } from './lists';
import { FluidFilmCarry } from './filmCarry';

/*
  How fast oil dye found in water goes back up the oil's slope, cells a second
  (Jain and Mani's sharpening speed for a scalar held in one liquid). It has
  only to outrun what the carry's rounding lets out, a hundredth of a drop's
  dye over seconds, and to stay well under a cell a step: 12 a second is a
  fifth of a cell at 60 steps, and DYE_HOME_MOST holds a slow step.
*/
export const DYE_HOME = 12;
const DYE_HOME_MOST = 0.4;

export class FluidOilDyeCarry extends FluidFilmCarry {
  private oilBook: GPUBuffer | null = null;

  /**
   * The step's book, or null when there is no oil dye to send after the oil
   * (no Oil Bodies, or a share not made yet): then the plain kernels run and
   * nothing here is built. The book is empty: a buffer is made zeroed, and
   * `dyeFollowsOil` empties it behind itself.
   */
  protected openOilBook(): GPUBuffer | null {
    if (!this.bodiesWanted || !this.oilDye || this.oilDyeStale) return null;
    if (!this.pipeline('mixUpdateBooked', RGBA32) || !this.pipeline('mixPhaseBooked', RGBA32) || !this.pipeline('dyeWithOil', this.dyeFormat)) return null;
    return (this.oilBook ??= this.disposer.track(this.device.createBuffer({
      label: 'oil book', size: 8 * this.N * this.N, usage: GPUBufferUsage.STORAGE,
    })));
  }

  /** One dispatch over the plate with `book` bound last, its group kept like every other's. */
  private runBooked(pass: GPUComputePassEncoder, pipe: GPUComputePipeline, args: GPUBuffer, textures: GPUTexture[], book: GPUBuffer): void {
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, pipe), args), book);
    for (let i = 0; i < textures.length; i++) at = this.groupAt(at, textures[i]);
    at.group ??= bindGroup(this.device, pipe, [this.sim, args, ...textures, book]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, at.group);
    pass.dispatchWorkgroups(Math.ceil(this.N / 8), Math.ceil(this.N / 8));
  }

  /** `mixUpdate`, with what it moved written down when there is a book. */
  protected runMixUpdate(pass: GPUComputePassEncoder, m: PingPong, sq: GPUTexture, args: GPUBuffer, book: GPUBuffer | null): void {
    if (book) this.runBooked(pass, this.pipeline('mixUpdateBooked', RGBA32)!, args, [m.read, sq, m.write], book);
    else this.run(pass, 'mixUpdate', m.write, [m.read, sq], args);
    m.swap();
  }

  /**
   * The dye through the faces the oil went through, then the book emptied.
   * The emptying is the same pipeline under other args, so it reads the same
   * textures and writes only the book; it has to be a second dispatch, as a
   * cell's faces are read by its neighbours too.
   */
  protected dyeFollowsOil(pass: GPUComputePassEncoder, mix: GPUTexture, sq: GPUTexture, seconds: number, book: GPUBuffer): void {
    const oil = this.oilDye!;
    const pipe = this.pipeline('dyeWithOil', this.dyeFormat)!;
    const textures = [this.dye.read, oil.read, mix, sq, this.dye.write, oil.write];
    this.runBooked(pass, pipe, this.arg('dye with oil', [0, Math.min(DYE_HOME_MOST, DYE_HOME * seconds), 0, 0]), textures, book);
    this.runBooked(pass, pipe, this.arg('oil book empty', [1, 0, 0, 0]), textures, book);
    this.dye.swap();
    oil.swap();
  }

  /**
   * Oil Bodies: each liquid keeps its own colour (`bodyPartition` in
   * `wgsl/fluid/oil.ts`), passing the live air field and `bubbleClear` so
   * cells under a bubble count only the liquid left after air takes its share
   * (PLAN 38h-16cn). Kept here so `fluid.ts` stays under its size ceiling.
   */
  protected stepBodies(pass: GPUComputePassEncoder, mix: GPUTexture, bodies: number, inside: number, bubbleClear: number): void {
    const od = this.oilDye!;
    const reach = this.ensureReach();
    // The oil blurred wide (four 5×5 binomials: a reach of eight cells),
    // for colour astray from its liquid to find the way back.
    // Only the first leaves the traces of water out (BODY_WAY).
    this.run(pass, 'mixSmooth', reach.write, list1(mix), this.arg8('bodies way', BODY_WAY, 0, 0, 0));
    reach.swap();
    const none = this.arg8('none', 0, 0, 0, 0);
    for (let k = 1; k < BODY_REACH_BLURS; k++) {
      this.run(pass, 'mixSmooth', reach.write, list1(reach.read), none);
      reach.swap();
    }
    const airClear = this.air?.any ? Math.max(0, Math.min(1, bubbleClear)) : 0;
    const airField = airClear > 0 ? this.air!.field : this.blank('rgba');
    const tint = this.arg8('bodies dye', BODY_EVEN * bodies, BODY_HAND * bodies, inside, 0, BODY_DRIFT * bodies, airClear);
    const share = this.arg8('bodies oil', BODY_EVEN * bodies, BODY_HAND * bodies, inside, 1, BODY_DRIFT * bodies, airClear);
    for (let k = 0; k < BODY_PASSES; k++) {
      this.run(pass, 'bodyPartition', this.dye.write, list5(this.dye.read, od.read, mix, reach.read, airField), tint);
      this.run(pass, 'bodyPartition', od.write, list5(this.dye.read, od.read, mix, reach.read, airField), share);
      this.dye.swap();
      od.swap();
    }
  }
}
