/**
 * The clear film laid and fed as a spiral galaxy (PLAN 59-60, wgsl/filmArms.ts, which says why).
 *
 * A layer of its own between `FluidLayer` and `FluidFilmCarry`, as that is between it and
 * `WebGPUFluid`, so `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`).
 */
import { PingPong } from '../kit';
import type { GpuStepParams } from '../solverTypes';
import { FILM_DT, R32, RGBA32 } from './constants';
import { armsAtRest, stepArms } from './filmArmsState';
import { FluidLayer } from './layer';
import { list1, list2 } from './lists';

/**
 * Steps of the film's own time run at once when the arms are laid, so the first frame is torn film
 * and not the noise it was laid with.
 */
const AHEAD = 240;

/**
 * A front's strength for a strike's height. The look's cords are 0.6 deep, the most that fades in
 * with a look (`npm run desk`), and a front of 0.6 was barely there in the app's film (a kick 1.07
 * times its surroundings, `reelreader beatlock`), so a full hit through one is nine tenths of a front.
 */
const FRONT_GAIN = 1.5;

export class FluidFilmArms extends FluidLayer {
  /** Film Arms, 0 to 1; 0 where the film is not the arms'. */
  protected armsOf(p: GpuStepParams): number {
    const a = p.clearFilmArms ?? 0;
    if (a > 0.001) return Math.min(1, a);
    // Off: a front on its way out goes with it, or raising the arms again would play an old kick.
    if (this.armsLive.near >= 0 || this.armsLive.far >= 0) this.armsLive = armsAtRest();
    return 0;
  }

  /** The arms laid over the whole plate at thickness `h`, and torn. */
  protected layArms(pass: GPUComputePassEncoder, f: PingPong, n: number, h: number, dust: number): void {
    this.armsLive = armsAtRest();
    // Not built yet (the arms asked for on a show that opened without them): the film stays flat and the feed raises them.
    if (!this.pipeline('filmArms', RGBA32) || !this.pipeline('filmMu', R32) || !this.pipeline('filmUpdate', RGBA32)) return;
    this.run(pass, 'filmArms', f.write, list1(f.read), this.arg8('film arms', h, 0, 0, 1, -1, -1), n);
    f.swap();
    const mu = this.arg8('film dust ahead', dust), step = this.arg8('film step ahead', FILM_DT);
    for (let k = 0; k < AHEAD; k++) {
      this.run(pass, 'filmMu', this.filmP!, list1(f.read), mu, n);
      this.run(pass, 'filmUpdate', f.write, list2(f.read, this.filmP!), step, n);
      f.swap();
    }
  }

  /** One step's fresh film into the arms, at thickness `h`. */
  protected feedArms(pass: GPUComputePassEncoder, f: PingPong, n: number, h: number, arms: number, p: GpuStepParams): void {
    const s = this.armsLive, seconds = Math.max(0, p.magnetSeconds ?? 1 / 60), stars = p.clearFilmStars ?? 0;
    stepArms(s, seconds, p.clearFilmPulse ?? 0, stars);
    if (!this.pipeline('filmFeed', RGBA32)) return;
    this.run(pass, 'filmFeed', f.write, list1(f.read),
      this.arg8('film feed', h, s.t, seconds, arms, s.near, s.far, stars, s.seed + Math.min(0.999, FRONT_GAIN * s.height)), n);
    f.swap();
  }

  /** The kernels the arms add to the film's (fluid.ts builds them behind the show, or before the first frame for a look that opens on them). */
  static armsBuilds(open: boolean): [string, GPUTextureFormat[], boolean][] {
    return [['filmArms', [RGBA32], open], ['filmFeed', [RGBA32], open]];
  }
}
