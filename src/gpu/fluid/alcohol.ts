/**
 * Alcohol on the surface (PLAN 42n-1): the step's evaporation of the
 * ethanol the plate holds, and the Marangoni flow with the alcohol's pull
 * beside the soap's. The physics is `src/lib/alcohol.ts`; the kernels are
 * `wgsl/fluid/alcohol.ts` and `marangoniFlux` (wgsl/fluid/oil.ts).
 *
 * Kept in a layer of its own between `FluidFilmDrain` and `WebGPUFluid` so
 * `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`), as the
 * film drain's is.
 *
 * The setting is Alcohol Bursts (`alcoholBurst`): how far alcohol pulls the
 * tension down against the measured mixture's, 1 real, 2 twice that, 0 off.
 * At 0 nothing here runs and nothing is made: an alcohol pour is laid as it
 * was before (as viscosity in the species, and as ethanol only where an
 * ouzo needs it), and every look that leaves the dial at 0 is the plate it
 * was. Up, a pour of any bottle with ethanol in it lays that ethanol in the
 * ouzo's solvent field (FluidInputs.pour, `alcoholOn`), where the species'
 * carry moves it and the open rim lets it out; each step the surface gives
 * some to the air (faster under a Blow, and where the gap is thin); and the
 * surface flows away from it, carrying the dye, the soap and the alcohol
 * itself, until the tension is level.
 *
 * The flow's speed is the soap's (SOAP_SPREAD, its named shortcut, PLAN
 * 38c-1: some seven hundred times under the real K, capped at SOAP_FRONT),
 * per unit of the tension's drop, so a drop of alcohol pulls as a soap would
 * that lowered the tension as far, and burst fronts are as slow as the
 * soap's. The real speed is 38c-1's to give both.
 */

import type { GpuStepParams } from '../solverTypes';
import type { PingPong } from '../kit';
import { FIELD_USAGE } from '../kit';
import { RGBA32 } from './constants';
import { FluidFilmDrain } from './filmDrain';
import { AIR_DENSITY, WALL_JET_FRICTION } from '../../lib/breath';
import { airTransfer, BREATH_LENGTH, ROOM_AIR, ROOM_LENGTH } from '../../lib/alcohol';

/** Alcohol Bursts' top: twice the real mixture's pull. */
export const ALCOHOL_BURST_MAX = 2;
/** The room's coefficient, and the jet's at 1 m/s (k goes as √U), m/s: src/lib/alcohol.ts. */
const ROOM_K = airTransfer(ROOM_AIR, ROOM_LENGTH);
const JET_K1 = airTransfer(1, BREATH_LENGTH);
const TAU_U2 = 2 / (AIR_DENSITY * WALL_JET_FRICTION);

export class FluidAlcohol extends FluidFilmDrain {
  static alcoholBuilds(): [string, GPUTextureFormat[], boolean][] {
    // Behind the show: nothing runs them until a look with the dial up pours alcohol.
    return [
      ['alcoholEvaporate', [RGBA32], false],
      ['tensionDrive', [RGBA32], false],
    ];
  }

  /** The tension the flow reads (tensionDrive's .g), made at the first step with alcohol on the plate. */
  private drive: GPUTexture | null = null;

  /**
   * The step's Alcohol Bursts, 0 when it is off or there is no alcohol to
   * pull: remembered for the pours until the next step (`alcoholOn`).
   */
  protected alcoholDial(p: GpuStepParams, thin: boolean): number {
    const a = Math.max(0, Math.min(ALCOHOL_BURST_MAX, p.alcoholBurst ?? 0));
    this.alcoholOn = thin && a > 0.001;
    return this.alcoholOn && this.solventLive && this.solvent ? a : 0;
  }

  /** The ethanol given to the air over the step's real seconds, the breath's jet where a Blow lays one (`breath`, null when none). */
  protected evaporateAlcohol(pass: GPUComputePassEncoder, breath: GPUTexture | null, seconds: number): void {
    const v = this.solvent!;
    this.run(pass, 'alcoholEvaporate', v.write, [v.read, this.squeeze.read, breath ?? this.blank('rgba')],
      this.arg('alcohol evaporate', [Math.max(0, seconds), ROOM_K, JET_K1, TAU_U2]));
    v.swap();
  }

  /** The tension the last step's flow read (tensionDrive's .g in the soap's units), N×N, or null before alcohol has run: for checks (`npm run alcohol`). */
  async readTension(): Promise<Float32Array | null> {
    return this.drive ? (await this.readTextureRgba(this.drive, 'read tension')).data : null;
  }

  /**
   * The Marangoni flow (marangoniFlux): what rides the surface carried away
   * from where the tension is lowest. `sp` is soapPlan's, at the soap's own
   * dial when there is no alcohol (and then exactly the soap's flow as it
   * was), at full when there is, with the soap's share in the drive instead.
   * `alc` is the step's Alcohol Bursts (alcoholDial), `rim` the open rim.
   */
  protected surfaceFlow(pass: GPUComputePassEncoder, sp: Float64Array, soap: number, alc: number, rim: number): void {
    const mix = this.mix && this.mixLive ? this.mix : null;
    const k = this.arg('marangoni', [sp[1] / sp[6], 0, sp[2] / sp[6], sp[3], rim, sp[7], 0, 0]);
    const kMix = this.arg('marangoni mix', [sp[1], 1, sp[2], sp[3], rim, 0, 0, 0]);
    if (!(alc > 0)) {
      for (let s = 0; s < sp[0]; s++) {
        for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', this.dye.write, [this.dye.read, mix!.read], k); this.dye.swap(); }
        this.run(pass, 'marangoniFlux', mix!.write, [mix!.read, mix!.read], kMix);
        mix!.swap();
      }
      return;
    }
    const v = this.solvent!;
    if (!this.drive || this.drive.width !== this.N) {
      this.drive?.destroy();
      this.drive = this.disposer.track(this.device.createTexture({ label: 'tension drive', size: [this.N, this.N], format: RGBA32, usage: FIELD_USAGE }));
    }
    const drive = this.drive;
    const kDrive = this.arg('tension drive', [soap, alc, 0, 0]);
    const kAlc = this.arg('marangoni alcohol', [sp[1] / sp[6], 2, sp[2] / sp[6], sp[3], rim, sp[7], 0, 0]);
    for (let s = 0; s < sp[0]; s++) {
      this.run(pass, 'tensionDrive', drive, [mix ? mix.read : this.blank('rgba'), v.read, this.squeeze.read], kDrive);
      for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', this.dye.write, [this.dye.read, drive], k); this.dye.swap(); }
      if (mix) { this.run(pass, 'marangoniFlux', mix.write, [mix.read, drive], kMix); mix.swap(); }
      for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', v.write, [v.read, drive], kAlc); v.swap(); }
    }
  }
}
