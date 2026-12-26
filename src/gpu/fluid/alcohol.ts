/**
 * Alcohol on the surface (PLAN 42n-1): the step's evaporation of the
 * ethanol the plate holds, and the Marangoni flow with the alcohol's pull
 * beside the soap's. The physics is `src/lib/alcohol.ts`; the kernels are
 * `wgsl/fluid/alcohol.ts` and `marangoniFlux` (wgsl/fluid/oil.ts).
 *
 * Kept in a layer of its own between `FluidFoamGas` and `WebGPUFluid` so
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
 * The flow's acceleration is the soap's (SOAP_ACCEL and SOAP_DRAG, PLAN
 * 38c-1), per unit of the tension's drop, so a drop of alcohol pulls as a
 * soap would that lowered the tension as far, and burst fronts run at the
 * real Marangoni wave speed.
 */

import type { GpuStepParams } from '../solverTypes';
import { PingPong, FIELD_USAGE } from '../kit';
import { RGBA32 } from './constants';
import { FluidFoamGas } from './foamGas';
import { ALCOHOL_BURST_MAX } from './layer';
import { SOAP_ACCEL, SOAP_DROP } from './soap';
import { AIR_DENSITY, WALL_JET_FRICTION } from '../../lib/breath';
import { airTransfer, BREATH_LENGTH, ETHANOL_SIGMA, ROOM_AIR, ROOM_LENGTH, WATER_SIGMA } from '../../lib/alcohol';

export { ALCOHOL_BURST_MAX };
/** The room's coefficient, and the jet's at 1 m/s (k goes as √U), m/s: src/lib/alcohol.ts. */
const ROOM_K = airTransfer(ROOM_AIR, ROOM_LENGTH);
const JET_K1 = airTransfer(1, BREATH_LENGTH);
const TAU_U2 = 2 / (AIR_DENSITY * WALL_JET_FRICTION);

export class FluidAlcohol extends FluidFoamGas {
  static alcoholBuilds(): [string, GPUTextureFormat[], boolean][] {
    // Behind the show: nothing runs them until a look with the dial up pours alcohol or soap.
    return [
      ['alcoholEvaporate', [RGBA32], false],
      ['tensionDrive', [RGBA32], false],
      ['marangoniVel', [RGBA32], false],
      ['alcoholFilmSync', [RGBA32], false],
      ['alcoholVel', [RGBA32], false],
      ['alcoholFilm', [RGBA32], false],
      // The foam's gas pass, one layer down, listed here so `gpu/fluid.ts` (at its ceiling) need not name it.
      ...FluidFoamGas.foamGasBuilds(),
    ];
  }

  /** The tension the flow reads (tensionDrive's .g), made at the first step with alcohol on the plate. */
  private drive: GPUTexture | null = null;
  /** Staggered Marangoni surface velocity (m/s, east face .x, north face .y), made on first use and zeroed on clear(). */
  private surfVel: PingPong | null = null;
  /** Carried surface alcohol composition (.r = φ_film, .g = last solvent.g seen), made on first use with alcohol. */
  private filmPhi: PingPong | null = null;
  private marangoniCleared = -1;
  private filmCleared = -1;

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
   * The Marangoni flow (`marangoniVel` + `marangoniFlux`): what rides the
   * surface carried away from where the tension is lowest. `sp` is
   * soapPlan's, at the soap's own dial when there is no alcohol (and then
   * exactly the soap's flow), at full when there is, with the soap's
   * share in the drive instead. `alc` is the step's Alcohol Bursts
   * (alcoholDial), `rim` the open rim.
   */
  protected surfaceFlow(pass: GPUComputePassEncoder, sp: Float64Array, soap: number, alc: number, rim: number): void {
    if (!(sp[1] > 0)) return;
    const mix = this.mix && this.mixLive ? this.mix : null;
    if (!this.surfVel || this.surfVel.read.width !== this.N) {
      this.surfVel?.read.destroy();
      this.surfVel?.write.destroy();
      this.surfVel = new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'marangoni vel');
      this.marangoniCleared = -1;
    }
    if (this.marangoniCleared !== this.speciesClears) {
      this.run(pass, 'fill', this.surfVel.read, [], this.arg('marangoni zero', [0, 0, 0, 0, this.N, this.N, 0, 0]));
      this.marangoniCleared = this.speciesClears;
    }
    const sv = this.surfVel;
    const effDial = alc > 0 ? 1 : Math.max(0, soap);
    // Alcohol puts soap's dial inside tensionDrive and leaves effDial at 1; without it effDial already carries soap.
    const heatShare = alc > 0 ? Math.max(0, soap) : 1;
    const kVel = this.arg('marangoni vel', [effDial * SOAP_ACCEL * sp[1], sp[3], sp[2] / sp[1], rim, heatShare, 0, 0, 0]);
    const k = this.arg('marangoni', [sp[1] / sp[6], 0, sp[2] / sp[6], 0, rim, sp[7], 0, 0]);
    const kMix = this.arg('marangoni mix', [sp[1], 1, sp[2], 0, rim, 0, 0, 0]);
    const kAcid = this.arg('marangoni acid', [sp[1] / sp[6], 3, sp[2] / sp[6], 0, rim, sp[7], 0, 0]);
    if (!(alc > 0)) {
      for (let s = 0; s < sp[0]; s++) {
        this.run(pass, 'marangoniVel', sv.write, [sv.read, mix ? mix.read : this.blank('rgba'), this.vel.read], kVel);
        sv.swap();
        for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', this.dye.write, [this.dye.read, sv.read], k); this.dye.swap(); }
        if (mix) {
          this.run(pass, 'marangoniFlux', mix.write, [mix.read, sv.read], kMix);
          mix.swap();
          for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', mix.write, [mix.read, sv.read], kAcid); mix.swap(); }
        }
      }
      return;
    }
    const v = this.solvent!;
    if (!this.drive || this.drive.width !== this.N) {
      this.drive?.destroy();
      this.drive = this.disposer.track(this.device.createTexture({ label: 'tension drive', size: [this.N, this.N], format: RGBA32, usage: FIELD_USAGE }));
    }
    if (!this.filmPhi || this.filmPhi.read.width !== this.N) {
      this.filmPhi?.read.destroy();
      this.filmPhi?.write.destroy();
      this.filmPhi = new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'alcohol film');
      this.filmCleared = -1;
    }
    if (this.filmCleared !== this.speciesClears) {
      this.run(pass, 'fill', this.filmPhi.read, [], this.arg('alcohol film zero', [0, 0, 0, 0, this.N, this.N, 0, 0]));
      this.filmCleared = this.speciesClears;
    }
    const drive = this.drive;
    const fp = this.filmPhi;
    const deepest = Math.max(soap, alc * (WATER_SIGMA - ETHANOL_SIGMA) / SOAP_DROP);
    const kDrive = this.arg('tension drive', [soap, alc, 0, 0]);
    const kAlcVel = this.arg('alcohol vel', [effDial * SOAP_ACCEL * sp[1], sp[3], sp[2] / sp[1], rim, alc, deepest, heatShare, 0]);
    const kAlc = this.arg('marangoni alcohol', [sp[1] / sp[6], 2, sp[2] / sp[6], 0, rim, sp[7], 0, 0]);
    const kFilm = this.arg('alcohol film', [sp[1], sp[2], rim, 0]);
    this.run(pass, 'alcoholFilmSync', fp.write, [fp.read, v.read, this.squeeze.read], this.arg('alcohol film sync', [0, 0, 0, 0]));
    fp.swap();
    for (let s = 0; s < sp[0]; s++) {
      this.run(pass, 'tensionDrive', drive, [mix ? mix.read : this.blank('rgba'), v.read, this.squeeze.read], kDrive);
      this.run(pass, 'alcoholVel', sv.write, [sv.read, drive, fp.read, this.vel.read], kAlcVel);
      sv.swap();
      for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', this.dye.write, [this.dye.read, sv.read], k); this.dye.swap(); }
      if (mix) {
        this.run(pass, 'marangoniFlux', mix.write, [mix.read, sv.read], kMix);
        mix.swap();
        for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', mix.write, [mix.read, sv.read], kAcid); mix.swap(); }
      }
      for (let d = 0; d < sp[6]; d++) { this.run(pass, 'marangoniFlux', v.write, [v.read, sv.read], kAlc); v.swap(); }
      this.run(pass, 'alcoholFilm', fp.write, [fp.read, sv.read, v.read], kFilm);
      fp.swap();
    }
  }
}
