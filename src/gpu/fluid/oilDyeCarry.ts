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
import { RGBA32 } from './constants';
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
}
