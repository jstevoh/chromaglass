/**
 * Reynolds film drainage clock for touching oil drops (PLAN 47z-3 / 28k-2).
 *
 * Kept in a layer of its own between `FluidFilmCarry` and `WebGPUFluid` so
 * `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`).
 */

import type { GpuStepParams } from '../solverTypes';
import type { PingPong } from '../kit';
import { carrierViscosity, WATER_NU } from '../../lib/turntable';
import { FILM_MU, FILM_PUSH, GAP_METRES, LIQUID_DENSITY, R32, REST_GAP, THIN_GAP_THICKNESS, thinGapViscosity } from './constants';
import { mixAcidStep, mixCHPlan, mixRelaxPlan } from './phase';
import { FluidFilmCarry } from './filmCarry';

/**
 * Dimensionless Reynolds/Chesters drainage geometry factor (R_film / h_crit)^2
 * bridging (mu R^2) / (gap sigma) to macroscopic surfactant-stabilised film
 * drainage times (matching `DRAINAGE_FILM_FACTOR` in `src/lib/bubbles.ts`).
 */
export const FILM_DRAIN_FACTOR = 7200;

/** Seconds over which separated open water heals its drainage clock back to 0. */
export const FILM_HEAL_SECONDS = 1.5;

/**
 * Post-rupture van der Waals / capillary bridge pull in units of `pull` (`mixFilm`
 * `A.a.z`). While intact (`drainF > 0`), `mixFilm` pushes the drops out to 4-6 cells
 * apart so `mixSmooth` cannot bridge them; once the drained film ruptures, this pull
 * brings the facing interfaces across that grid gap in ~0.3-0.5 s without depending
 * on `filmHold`.
 */
export const FILM_RUPTURE_PULL = 2.0;

export class FluidFilmDrain extends FluidFilmCarry {
  private readonly relaxNums = new Float64Array(3);

  static filmDrainBuilds(filmHold: boolean): [string, GPUTextureFormat[], boolean][] {
    return [
      ['filmDrainAdvect', [R32], filmHold],
      ['filmDrainStep', [R32], filmHold],
    ];
  }

  protected advectFilmDrain(pass: GPUComputePassEncoder, p: GpuStepParams, disp: number, thin: boolean): void {
    const hold = Math.max(0, p.filmHold ?? 0), oil = Math.max(0, p.oilTension ?? 0);
    if (!this.filmDrainLive || !this.filmDrain || hold <= 0.001 || oil <= 0.001) return;
    const vel = thin ? this.ride() : this.velForced;
    const dx = this.riding ? this.driftCells[0] + this.driftCells[2] : 0;
    const dy = this.riding ? this.driftCells[1] + this.driftCells[3] : 0;
    this.run(pass, 'filmDrainAdvect', this.filmDrain.write, [this.filmDrain.read, vel, this.mix!.read],
      this.arg('film drain advect', [disp * this.N, dx, dy, 0]));
    this.filmDrain.swap();
  }

  protected stepFilmDrain(pass: GPUComputePassEncoder, p: GpuStepParams, thin: boolean): void {
    const hold = Math.max(0, p.filmHold ?? 0), oil = Math.max(0, p.oilTension ?? 0);
    if (hold <= 0.001 || oil <= 0.001 || !this.mix || !this.mixLive) {
      if (this.filmDrain && this.filmDrainLive) {
        for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
        this.filmDrainLive = false;
      }
      return;
    }
    const fd = this.ensureFilmDrain();
    const nu = thin ? thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) : carrierViscosity(p.visc <= 1 ? 'thin' : 'thick');
    const muClear = LIQUID_DENSITY * nu;
    const lnClear = Math.log(Math.max(nu / WATER_NU, 1e-6));
    const sigma = oil * this.oilSigma;
    const fallbackGap = this.coverGap * GAP_METRES;
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const species = this.gardenLive && this.gardenFresh && this.gardenView && this.readsSpecies ? this.gardenView
      : this.species && this.speciesLive && this.readsSpecies ? this.species.read : this.blank('rgba');
    this.run(pass, 'filmDrainStep', fd.write, [fd.read, this.mix.read, this.squeeze.read, this.vel.read, species],
      this.arg('film drain step', [muClear, sigma, fallbackGap, seconds, hold, lnClear, FILM_DRAIN_FACTOR, FILM_HEAL_SECONDS]));
    fd.swap();
    this.filmDrainLive = true;
  }

  /**
   * Run the `mix` stage: advect contact drainage clocks before `mixAdvect` so
   * both read the pre-advect oil mask, advance Cahn-Hilliard with the timed
   * Film Hold, and update drainage clocks for the next step.
   */
  protected stepMixStage(
    pass: GPUComputePassEncoder,
    p: GpuStepParams,
    m: PingPong,
    disp: number,
    thin: boolean,
    sealed: boolean,
    oil: number,
    sp: Float64Array,
    soapRim: number,
    mixNums: Float64Array,
  ): void {
    this.advectFilmDrain(pass, p, disp, thin);
    if (thin) {
      this.carrySubsteps(pass, 'mixAdvect', m, this.arg('mix advect thin', [+sealed, 0, 0, 0, 0, disp, 1, REST_GAP]), undefined, this.mixArgs(+sealed, disp, this.mixGapPrimed, this.airCarry ? Math.max(0, Math.min(1, p.bubbleClear ?? 1)) : 0));
      this.runMixGapSeen(pass);
    } else {
      this.runPressed(pass, 'mixAdvect', m.write, [m.read, this.velForced], this.arg('mix advect', [0, 0, 0, 0, 0, disp, 1, 0]));
      m.swap();
    }
    const relax = mixRelaxPlan(p.magnetSeconds, this.N, this.relaxNums);
    const relaxArgs = relax[0] > 0 ? this.arg('mix relax', [0, 0, 0, 0, 0, 0, 1, relax[1]]) : null;
    for (let k = 0; k < relax[0]; k++) {
      this.run(pass, 'mixUpdate', m.write, [m.read], relaxArgs!);
      m.swap();
    }
    this.stepFilmDrain(pass, p, thin);
    const ch = mixCHPlan(p.magnetSeconds, this.N, mixNums);
    const acid = mixAcidStep(p.magnetSeconds, this.N);
    const subs = oil > 0 ? Math.max(1, ch[0]) : 1;
    const none = this.arg('none', [0, 0, 0, 0]);
    const film = oil > 0 ? this.arg('mix mu', [FILM_MU * Math.max(0, Math.min(1, p.filmHold ?? 0)), 0, 0, 0]) : none;
    const drain = this.drainTex();
    for (let k = 0; k < subs; k++) {
      this.run(pass, 'mixMu', m.write, [m.read, drain], film);
      m.swap();
      this.run(pass, 'mixUpdate', m.write, [m.read], k === 0
        ? this.arg('mix update', [ch[1] * (oil > 0 ? 1 : 0), sp[4], soapRim, acid, sp[5], +sealed])
        : this.arg('mix update oil', [ch[1], 0, 0, 0, 1, +sealed]));
      m.swap();
    }
  }

  /**
   * Film Hold's disjoining push while intact (`A.a.x`), and the post-rupture
   * bridge pull (`A.a.z`) once `filmDrain` reaches rupture (`mixFilm`).
   */
  protected stepMixFilm(pass: GPUComputePassEncoder, mixRead: GPUTexture, smooth: GPUTexture, pull: number, cells: number, hold: number): void {
    this.run(pass, 'mixFilm', this.vel.write, [this.vel.read, mixRead, smooth, this.drainTex()],
      this.arg('mix film', [pull * FILM_PUSH * hold, cells, pull * FILM_RUPTURE_PULL, 0]));
    this.vel.swap();
  }
}
