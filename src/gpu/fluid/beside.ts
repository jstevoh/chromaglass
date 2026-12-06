/**
 * The solvers that run beside the plate's own (`stepBeside`, `stepSloshDish`),
 * on `enc` before the step's pass: the frame's soap film, the tank's side view,
 * the dish on a shaker, the water's glow, and the sloshed dish. Part of the
 * solver's class chain; the map is at the top of `gpu/fluid.ts`.
 */

import type { GpuStepParams } from '../solverTypes';
import { WATER_NU } from '../../lib/turntable';
import { gardenWater } from '../../lib/garden';
import { WebGPUSlosh } from '../slosh';
import { SoapFilmPlate, SOAP_PLATE_DX, soapLean } from '../soapFilmPlate';
import { TankPlate } from '../tankPlate';
import { FaradayPlate } from '../faraday';
import { GlowPlate, GLOW_SHEAR, GLOW_RECHARGE } from '../glow';
import { SOAP_FRAME_SPAN } from '../soapFrame';
import { THIN_GAP_THICKNESS, VEL, thinGapViscosity } from './constants';
import { FluidInputs } from './inputs';

export class FluidBeside extends FluidInputs {
  /**
   * The solvers that run beside the plate's own, on `enc` before the step's
   * pass: the frame's soap film, the tank's side view, the dish on a shaker
   * and the water's glow.
   */
  protected stepBeside(enc: GPUCommandEncoder, p: GpuStepParams): void {
    this.stepSoapPlate(enc, p);
    this.stepTankPlate(enc, p);
    this.stepFaradayPlate(enc, p);
    this.stepGlowPlate(enc, p);
    // The garden's dish and clock for its pour and its step (PLAN 48t): the front plate's only (besidePlate.ts).
    this.gardenWater = gardenWater(p.waterGlass);
    this.gardenNu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    this.gardenSeconds = Number.isFinite(p.magnetSeconds) ? Math.max(0, Math.min(0.1, p.magnetSeconds as number)) : 1 / 60;
  }

  /**
   * The water's glow (PLAN 48c, gpu/glow.ts): made the first time Glow is up,
   * stepped on the show's own seconds with the flow the last step left (the
   * flow over the glass, the glass's own drift taken off, since it is the
   * water's shear against the glass the organisms feel) and the squeeze
   * film's gap, whose depth sets the gap's wall shear and how much water
   * glows. Turned off, it goes, and the next time the sea has rested.
   */
  protected stepGlowPlate(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!((p.glow ?? 0) > 0.001)) {
      if (this.glowPlate) { this.glowPlate.dispose(); this.glowPlate = null; }
      return;
    }
    if (!this.glowPlate) {
      this.glowPlate = new GlowPlate(this.device);
      if (this.pendingPlankton.length > 0) {
        for (const q of this.pendingPlankton) this.glowPlate.pour(q.x, q.y, q.r, q.take, q.plankton, q.push, this.squeeze.read);
        this.pendingPlankton.length = 0;
      }
    }
    // The uv a unit of velocity moves the dye this step (lib/detailFlow.ts stepDisplacement).
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    const thin = this.thinLive;
    const species = this.species && this.speciesLive && this.readsSpecies ? this.species.read : null;
    const lnClear = thin ? Math.log(thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) / WATER_NU) : 0;
    // The shaken dish's wave too, stepped just before (stepBeside), so its strain lights and streams the cells (48c-6, 48c-7, 48c-8).
    this.glowPlate.step(enc, p.magnetSeconds ?? 1 / 60, this.ride(), this.squeeze.read, travel, p.glowShear ?? GLOW_SHEAR, p.glowRecharge ?? GLOW_RECHARGE, this.faradayPlate?.field ?? null, p.faradayHz ?? 0, species, lnClear, thin);
  }

  /**
   * The dish on a shaker (PLAN 48f, gpu/faraday.ts): made the first time
   * Shaker is up, stepped on the show's own seconds at the Shake the patch
   * bay folded (a cord carries the music there). Turned off, it goes, and
   * the next time the water is still.
   */
  protected stepFaradayPlate(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!((p.faradayHz ?? 0) > 0)) {
      if (this.faradayPlate) { this.faradayPlate.dispose(); this.faradayPlate = null; }
      return;
    }
    if (!this.faradayPlate) this.faradayPlate = new FaradayPlate(this.device);
    // The pattern rides the plate's own flow: the uv a unit of velocity moves the dye this step (lib/detailFlow.ts stepDisplacement).
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    this.faradayPlate.step(enc, p.magnetSeconds ?? 1 / 60, p.faraday ?? 0, p.faradayHz ?? 0, p.faradayRock ?? 0, this.ride(), travel, p.faraday2 ?? 0, p.faradayHz2 ?? 0, !!this.pipeline('addFaraday', VEL));
  }

  /**
   * The tank seen through its side (PLAN 47n, gpu/tankPlate.ts): made the
   * first time Tank is up, stepped on the show's own seconds, with the
   * fingers held on the plate to carry its nozzle. Turned off, it goes, and
   * the next time it is clear water.
   */
  protected stepTankPlate(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!((p.tank ?? 0) > 0.001)) {
      if (this.tankPlate) { this.tankPlate.dispose(); this.tankPlate = null; }
      return;
    }
    if (!this.tankPlate) this.tankPlate = new TankPlate(this.device);
    this.tankPlate.step(enc, p.magnetSeconds ?? 1 / 60, p, p.boilHolds);
  }

  /**
   * The frame's soap film (PLAN 32d, gpu/soapFilmPlate.ts), on `enc` before the
   * step's pass: made the first time Soap Film is up and stepped on the film's
   * own clock (the show's seconds times the drain rate), blown by the flow the
   * last step left. Turned off, it goes, and the next time it is a fresh film.
   */
  protected stepSoapPlate(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!((p.soapFilm ?? 0) > 0.001)) {
      if (this.soapPlate) { this.soapPlate.dispose(); this.soapPlate = null; }
      return;
    }
    const lean = soapLean(p.soapFilmTilt);
    if (!this.soapPlate) this.soapPlate = new SoapFilmPlate(this.device, undefined, lean);
    this.soapPlate.lean = lean;
    const rate = Math.max(0, p.soapFilmRate ?? 1);
    // The uv a unit of velocity moves the dye this step (lib/detailFlow.ts stepDisplacement), in the frame's metres.
    const travel = p.dt * p.advection * ((this.N - 2) / this.N) * this.soapPlate.field.nx * SOAP_PLATE_DX / SOAP_FRAME_SPAN;
    this.soapPlate.step(enc, (p.magnetSeconds ?? 1 / 60) * rate, this.velForced, travel);
  }

  /** Step the dish on `enc` if it is driven and built, and say which flow `addSlosh` lays over the gap's. */
  protected stepSloshDish(enc: GPUCommandEncoder, p: GpuStepParams): void {
    const drive = this.sloshDrive;
    if (!drive) { this.sloshTex = null; return; }
    if (!this.slosh) this.slosh = new WebGPUSlosh(this.device);
    // Built behind the show unless the look tips its dish (Opening.slosh); until built, it waits.
    if (!this.slosh.ready()) { this.sloshTex = null; return; }
    // The oil is the mix's, while the look has Oil Tension and the mix is made (lib/slosh.ts: the lens floats at its capillary thickness).
    const oil = this.mix && (p.oilTension ?? 0) > 0 ? { tex: this.mix.read, n: this.N } : null;
    this.slosh.step(enc, p.magnetSeconds ?? 1 / 60, drive.ax, drive.ay, drive.nu, drive.presses, oil, this.sloshLevel, this.profiler.pass('slosh'), drive.spin, drive.spinRate);
    this.sloshLevel = false;
    this.sloshTex = this.slosh.flow;
  }
}
