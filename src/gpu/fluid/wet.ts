/**
 * Solver layer for clear carrier wetness, drying, Harkins–Marangoni oil spreading,
 * and pairwise Flory–Huggins multicomponent mixing (PLAN RM-D, RM-F).
 *
 * Sits between `FluidCover` and `WebGPUFluid` so `gpu/fluid.ts` stays well below
 * its 100 KB file-size ceiling (`npm run sizes`). Inert (`carrierWetWanted(p) === false`)
 * on every look that leaves `dryTime` at 0 and has not poured onto the spreading
 * or multicomponent fields, so every existing check and preset runs unchanged.
 */

import { FIELD_USAGE, PingPong } from '../kit';
import { kernel } from '../wgsl/fluid';
import type { GpuStepParams } from '../solverTypes';
import type { LiquidBehaviour } from '../../types';
import { OPEN_RIM } from '../../lib/turntable';
import { carrierDensity, spreadingCoefficient } from '../../lib/liquidProps';
import { fourPhaseChi } from '../../lib/miscibility';
import { WATER_DENSITY } from '../wgsl/spikes';
import { BZ_GRID, GAP_METRES, HOLD_APART_FINE, LIES_B0, LIES_GRID, OIL_LIFT, PLATE_METRES, R32, RG32, RGBA32, ROCK_FALL, THIN_GAP_THICKNESS, VEL, thinGapViscosity } from './constants';
import { FluidCover } from './cover';

/** Drying rate numerator so `wet = 1` reaches `wet < 0.1` at `(1 - 0.1) / 0.95 = 0.947 * dryTime` (within ±10% of `dryTime`). */
export const WET_DRY_SPAN = 0.95;

/** Reference interdiffusion mobility `D_M` (m²/s) for dish-scale multicomponent mixing (`RM-D`). */
const MULTIPHASE_D_M2_S = 3.2e-4;
const MULTIPHASE_KAPPA = 0.35;
const MULTIPHASE_MAX_M = 0.048;

export class FluidWet extends FluidCover {
  protected oilSpread: PingPong | null = null;
  protected oilSpreadLive = false;
  protected multiPhase: PingPong | null = null;
  protected multiPhaseMuTex: GPUTexture | null = null;
  protected multiPhaseLive = false;
  protected multiPhaseChi: [number, number, number, number, number, number] = fourPhaseChi();

  /** Allocate and fill the clear carrier `wet` mask to `1` (full clear liquid) on first use. */
  protected ensureCarrierWetField(pass?: GPUComputePassEncoder): PingPong {
    if (!this.carrierWet) {
      this.carrierWet = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'carrier wet');
    }
    if (!this.carrierWetLive) {
      if (pass) {
        for (const t of [this.carrierWet.a, this.carrierWet.b]) this.fill(pass, t, [1, 0, 0, 1], this.N);
      } else {
        const enc = this.device.createCommandEncoder({ label: 'carrier wet init' });
        const own = enc.beginComputePass({ label: 'carrier wet init' });
        this.simF[0] = this.N;
        this.simF[1] = this.L;
        this.simWrite();
        for (const t of [this.carrierWet.a, this.carrierWet.b]) this.fill(own, t, [1, 0, 0, 1], this.N);
        own.end();
        this.submit(enc);
      }
      this.carrierWetLive = true;
    }
    return this.carrierWet;
  }

  /**
   * Set the clear carrier wetness mask (`0` = bare dry glass, `1` = clear wet carrier),
   * either uniformly or cell-by-cell in normalized `[0, 1]` plate coordinates (PLAN RM-F).
   */
  setCarrierWet(fill: number | ((x: number, y: number, n: number) => number)): void {
    const w = this.carrierWet ?? (this.carrierWet = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'carrier wet'));
    const n = this.N;
    const data = new Float32Array(n * n);
    if (typeof fill === 'number') {
      data.fill(Math.max(0, Math.min(1, Number.isFinite(fill) ? fill : 1)));
    } else {
      for (let j = 0; j < n; j++) {
        const y = (j + 0.5) / n;
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) / n;
          data[j * n + i] = Math.max(0, Math.min(1, fill(x, y, n)));
        }
      }
    }
    for (const tex of [w.a, w.b]) {
      this.device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: n * 4 }, [n, n]);
    }
    this.plateClean = false;
    this.slicedFresh = false;
    this.carrierWetLive = true;
    this.reads.wroteOne();
  }

  /** Read back the `N × N` clear carrier wetness field (`1` everywhere when untouched). */
  async readCarrierWet(): Promise<{ n: number; data: Float32Array }> {
    if (!this.carrierWetLive || !this.carrierWet) {
      const data = new Float32Array(this.N * this.N);
      data.fill(1);
      return { n: this.N, data };
    }
    const data = await this.readTexR32(this.carrierWet.read);
    return { n: this.N, data };
  }

  /** Pre-fill or clear the oil surface coverage field (`coverage = 1` models an already oil-covered plate, PLAN RM-D). */
  fillOilSpread(coverage: number, what?: Pick<LiquidBehaviour, 'tension' | 'interfacial'>): void {
    const s = (this.oilSpread ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'oil spread'));
    const cov = Math.max(0, Number.isFinite(coverage) ? coverage : 0);
    const s0 = Math.max(0, spreadingCoefficient(what, 1));
    const enc = this.device.createCommandEncoder({ label: 'fill oil spread' });
    const pass = enc.beginComputePass({ label: 'fill oil spread' });
    this.simF[0] = this.N;
    this.simF[1] = this.L;
    this.simWrite();
    for (const t of [s.a, s.b]) this.fill(pass, t, [cov, cov * s0, 0, 0], this.N);
    pass.end();
    this.submit(enc);
    this.oilSpreadLive = cov > 0;
  }

  /**
   * Pour a spreading oil drop at `(x, y)` of radius `radius` with initial excess coverage `coverage`
   * (default `6`, enough volume to spread past `2.4×` its pour radius as a monolayer on clean water, PLAN RM-D).
   */
  pourOilSpread(
    x: number,
    y: number,
    radius: number,
    what?: Pick<LiquidBehaviour, 'tension' | 'interfacial'>,
    coverage = 6,
    clearTag = true,
  ): void {
    if (!(radius > 0) || !(coverage > 0)) return;
    const s = (this.oilSpread ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'oil spread'));
    const enc = this.device.createCommandEncoder({ label: 'pour oil spread' });
    const pass = enc.beginComputePass({ label: 'pour oil spread' });
    this.simF[0] = this.N;
    this.simF[1] = this.L;
    this.simWrite();
    if (!this.oilSpreadLive) {
      for (const t of [s.a, s.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    }
    const s0 = Math.max(0, spreadingCoefficient(what, 1));
    this.run(
      pass,
      'oilSpreadSplat',
      s.write,
      [s.read],
      this.arg('oil spread splat', [x, y, radius, clearTag ? 1 : 0, coverage, s0, coverage, 0]),
    );
    s.swap();
    pass.end();
    this.submit(enc);
    this.oilSpreadLive = true;
  }

  /** Read back `oilSpread` (`rgba32float`: `.r` total coverage Γ_o, `.g` Γ_o·S₀, `.b` poured drop tracer). */
  async readOilSpread(): Promise<{ n: number; data: Float32Array }> {
    if (!this.oilSpreadLive || !this.oilSpread) {
      return { n: this.N, data: new Float32Array(this.N * this.N * 4) };
    }
    return { n: this.N, data: await this.readTexRGBA32(this.oilSpread.read) };
  }

  /**
   * Initialize the 4-component pairwise Flory–Huggins field (`species` names four shelf liquids,
   * e.g. `['water', 'oil', 'silicone', 'alcohol']`, and `init` returns cell volume shares, PLAN RM-D).
   */
  layMultiPhase(
    species: readonly [string, string, string, string],
    init: (x: number, y: number, n: number) => [number, number, number, number],
  ): void {
    const mp = (this.multiPhase ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'multi phase'));
    if (!this.multiPhaseMuTex) {
      this.multiPhaseMuTex = this.disposer.track(this.device.createTexture({
        label: 'multi phase mu',
        size: [this.N, this.N],
        format: RGBA32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    this.multiPhaseChi = fourPhaseChi(species);
    const n = this.N;
    const data = new Float32Array(n * n * 4);
    for (let j = 0; j < n; j++) {
      const y = (j + 0.5) / n;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) / n;
        const [a, b, c, d] = init(x, y, n);
        const a0 = Math.max(0, a), b0 = Math.max(0, b), c0 = Math.max(0, c), d0 = Math.max(0, d);
        const s = a0 + b0 + c0 + d0;
        const k = (j * n + i) * 4;
        if (s > 1e-6) {
          data[k] = a0 / s;
          data[k + 1] = b0 / s;
          data[k + 2] = c0 / s;
          data[k + 3] = d0 / s;
        } else {
          data[k] = 1;
        }
      }
    }
    for (const tex of [mp.a, mp.b]) {
      this.device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: n * 16 }, [n, n]);
    }
    this.plateClean = false;
    this.slicedFresh = false;
    this.multiPhaseLive = true;
    this.reads.wroteOne();
  }

  /** Read back the 4-component `multiPhase` field (`N × N × 4` float32 volume fractions). */
  async readMultiPhase(): Promise<{ n: number; data: Float32Array }> {
    if (!this.multiPhaseLive || !this.multiPhase) {
      return { n: this.N, data: new Float32Array(this.N * this.N * 4) };
    }
    return { n: this.N, data: await this.readTexRGBA32(this.multiPhase.read) };
  }

  /** Re-wet a poured disc when aqueous liquid is poured onto a drying/dry plate (PLAN RM-F). */
  override pour(
    x: number,
    y: number,
    radius: number,
    take: number,
    sp: Parameters<FluidCover['pour']>[4],
    volume = true,
    what?: Parameters<FluidCover['pour']>[6],
    plateSigma?: Parameters<FluidCover['pour']>[7],
  ): void {
    super.pour(x, y, radius, take, sp, volume, what, plateSigma);
    if (this.carrierWetLive && this.carrierWet && radius > 0 && take > 0) {
      const enc = this.device.createCommandEncoder({ label: 'carrier wet pour' });
      const pass = enc.beginComputePass({ label: 'carrier wet pour' });
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simWrite();
      this.run(pass, 'wetSplat', this.carrierWet.write, [this.carrierWet.read], this.arg('wet splat', [x, y, radius, take]));
      this.carrierWet.swap();
      pass.end();
      this.submit(enc);
    }
  }

  override clear(): void {
    // The one clear a sliced regrid may skip: attachGpu's, next after the last slice (core.ts, slicedFresh).
    if (this.slicedFresh) { this.slicedFresh = false; return; }
    super.clear();
    this.oilSpreadLive = false;
    this.multiPhaseLive = false;
    if (this.oilSpread || this.multiPhase) {
      const enc = this.device.createCommandEncoder({ label: 'clear wet extras' });
      const pass = enc.beginComputePass({ label: 'clear wet extras' });
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simWrite();
      if (this.oilSpread) for (const t of [this.oilSpread.a, this.oilSpread.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.multiPhase) for (const t of [this.multiPhase.a, this.multiPhase.b]) this.fill(pass, t, [1, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
    }
    this.plateClean = true;
  }

  /** Whether the outgoing plate packs Oil Bodies (so `WebGPUPlate.prepareLayers` can stage `oilBuf`). */
  get regridNeeds(): { oilBodies: boolean } {
    return {
      oilBodies: this.bodiesWanted || (this.mixLive && !!this.oilDye && !this.oilDyeStale),
    };
  }

  /**
   * Pre-allocate the lazy fields `old` is actively using before `clearSlice`
   * faults them in across frames, so `takeOver` and the first step after the
   * swap allocate nothing on the swap frame (PLAN 47p-7c-2t-c).
   */
  prewarmFrom(old: FluidWet): void {
    if (old.mix) this.mix ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'mix');
    if (old.filmDrain) this.filmDrain ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'film drain');
    if (old.oilDye) this.ensureOilDye();
    if (old.waterShare) this.ensureWaterShare();
    if (old.oilReach) this.ensureReach();
    if (old.surfaceHeight) this.ensureSurfaceHeight();
    if (old.species) this.species ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'species');
    if (old.solvent) {
      this.solvent ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'solvent');
      this.cloudView ??= this.disposer.track(this.device.createTexture({
        label: 'cloud view', size: [this.N, this.N], format: RGBA32, usage: FIELD_USAGE,
      }));
    }
    if (old.garden) {
      this.garden ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'garden');
      this.gardenView ??= this.disposer.track(this.device.createTexture({
        label: 'garden view', size: [this.N, this.N], format: RGBA32, usage: FIELD_USAGE,
      }));
    }
    if (old.chem || old.reagentLive) this.ensureChem();
    if (old.carrierWet) this.carrierWet ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'carrier wet');
    if (old.rxn) this.rxn ??= new PingPong(this.device, this.disposer, [BZ_GRID, BZ_GRID], RGBA32, 'rxn');
    if (old.lies) this.lies ??= new PingPong(this.device, this.disposer, [LIES_GRID, LIES_GRID], RGBA32, 'liesegang');
    if (old.hsPrev) this.ensureThinGap();
    if (old.scratchR) this.scratch();
    if (old.velScratch) this.ensureVelScratch();
    if (old.rimPhi) this.rimRing();
    if (old.stand) this.ensureStand();
    if (old.holdSoft) this.ensureHoldApart();
    if (old.phaseGap) this.ensurePhaseGap();
    if (old.mixGap) this.ensureMixGap();
    if (old.phaseFaces) this.ensurePhaseFaces();
    if (old.slumpBufs) this.ensureSlump();
    if (old.viewTex) {
      this.viewTex ??= this.disposer.track(this.device.createTexture({
        label: 'view', size: [this.N, this.N], format: 'rgba32uint', usage: FIELD_USAGE,
      }));
    }
    if (old.meniscusTex) {
      this.meniscusTex ??= this.disposer.track(this.device.createTexture({
        label: 'oil meniscus', size: [this.N, this.N], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    if (old.psi) this.psi ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'psi');
    if (old.phaseMuT) {
      this.phaseMuT ??= this.disposer.track(this.device.createTexture({
        label: 'phase mu', size: [this.N, this.N], format: RG32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    if (old.air) this.ensureAir();
  }

  /**
   * Clear and fault in a slice of this solver's textures and buffers across
   * frames while the active solver keeps running (`engine/solverSwap.ts`, PLAN
   * 47p-7c-2t-c). Returns true once the final slice has been submitted.
   */
  clearSlice(slice: number): boolean {
    if (slice === 0) {
      this.resetClearFlags();
      this.oilSpreadLive = false;
      this.multiPhaseLive = false;
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simF[51] = this.coverGap;
      this.simWrite();
      const enc = this.device.createCommandEncoder({ label: 'regrid clear 0' });
      const pass = enc.beginComputePass({ label: 'regrid clear 0' });
      for (const t of [this.squeeze.a, this.squeeze.b]) this.run(pass, 'gapRest', t, [], this.arg('gap rest', [0, 0, 0, 0]));
      if (this.grain) {
        const identity = this.arg('grain identity', [0, 0, 0, 0]);
        this.run(pass, 'seedGrain', this.grain.a, [this.grain.b], identity);
        this.run(pass, 'seedGrain', this.grain.b, [this.grain.a], identity);
      }
      pass.end();
      enc.clearBuffer(this.press);
      enc.clearBuffer(this.spress);
      if (this.hsPour) enc.clearBuffer(this.hsPour);
      if (this.hsLiftPsi) enc.clearBuffer(this.hsLiftPsi);
      if (this.hsSealPsi) enc.clearBuffer(this.hsSealPsi);
      if (this.hsStirPsi) enc.clearBuffer(this.hsStirPsi);
      if (this.hsFlow) enc.clearBuffer(this.hsFlow);
      if (this.hsP) enc.clearBuffer(this.hsP);
      if (this.hsP2) enc.clearBuffer(this.hsP2);
      if (this.hsGap) enc.clearBuffer(this.hsGap);
      this.submit(enc);
      return false;
    }
    if (slice === 1) {
      const enc = this.device.createCommandEncoder({ label: 'regrid clear 1' });
      const pass = enc.beginComputePass({ label: 'regrid clear 1' });
      for (const t of [this.cur.a, this.cur.b, this.curP.a, this.curP.b, this.curDiv, this.swirl.a, this.swirl.b, this.swirlP.a, this.swirlP.b, this.swirlDiv]) {
        this.fill(pass, t, [0, 0, 0, 0], this.M);
      }
      for (const t of [this.div, this.divRaw, this.scratchA, this.scratchB]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.scratchR) this.fill(pass, this.scratchR, [0, 0, 0, 0], this.N);
      if (this.velScratch) this.fill(pass, this.velScratch, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
      return false;
    }
    if (slice === 2) {
      const enc = this.device.createCommandEncoder({ label: 'regrid clear 2' });
      const pass = enc.beginComputePass({ label: 'regrid clear 2' });
      for (const t of [this.dye.a, this.dye.b, this.vel.a, this.vel.b, this.velForced]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
      return false;
    }
    if (slice === 3) {
      const enc = this.device.createCommandEncoder({ label: 'regrid clear 3' });
      const pass = enc.beginComputePass({ label: 'regrid clear 3' });
      for (const t of [this.liquids0.a, this.liquids0.b, this.liquids1.a, this.liquids1.b, this.phase.a, this.phase.b]) {
        this.fill(pass, t, [0, 0, 0, 0], this.N);
      }
      if (this.mix) for (const t of [this.mix.a, this.mix.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      this.clearMixBead();
      if (this.filmDrain) for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.oilDye) for (const t of [this.oilDye.a, this.oilDye.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.waterShare) for (const t of [this.waterShare.a, this.waterShare.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.oilReach) for (const t of [this.oilReach.a, this.oilReach.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
      const hasTail = !!(this.species || this.solvent || this.cloudView || this.garden || this.gardenView
        || this.chem || this.rxn || this.lies || this.carrierWet || this.hsPrev || this.hsMid
        || this.stand || this.holdSoft || this.holdForce || this.meniscusTex
        || this.psi || this.surfaceHeight || this.oilSpread || this.multiPhase);
      if (!hasTail) {
        this.plateClean = true;
        this.slicedFresh = true;
        return true;
      }
      return false;
    }
    const enc = this.device.createCommandEncoder({ label: 'regrid clear 4' });
    const pass = enc.beginComputePass({ label: 'regrid clear 4' });
    if (this.species) for (const t of [this.species.a, this.species.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.solvent) for (const t of [this.solvent.a, this.solvent.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.cloudView) this.fill(pass, this.cloudView, [0, 0, 0, 0], this.N);
    if (this.garden) for (const t of [this.garden.a, this.garden.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.gardenView) this.fill(pass, this.gardenView, [0, 0, 0, 0], this.N);
    if (this.chem) for (const t of [this.chem.a, this.chem.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.rxn) for (const t of [this.rxn.a, this.rxn.b]) this.fill(pass, t, [0, 0, 0, 0], BZ_GRID);
    if (this.lies) for (const t of [this.lies.a, this.lies.b]) this.fill(pass, t, [0, LIES_B0, 0, 0], LIES_GRID);
    if (this.carrierWet) for (const t of [this.carrierWet.a, this.carrierWet.b]) this.fill(pass, t, [1, 0, 0, 1], this.N);
    if (this.hsPrev) this.fill(pass, this.hsPrev, [0, 0, 0, 0], this.N);
    if (this.hsMid) this.fill(pass, this.hsMid, [0, 0, 0, 0], this.N);
    if (this.stand) this.fill(pass, this.stand, [0, 0, 0, 0], this.N);
    if (this.holdSoft) this.fill(pass, this.holdSoft, [0, 0, 0, 0], this.L * HOLD_APART_FINE);
    if (this.holdForce) this.fill(pass, this.holdForce, [0, 0, 0, 0], this.L * HOLD_APART_FINE);
    if (this.meniscusTex) this.fill(pass, this.meniscusTex, [0, 0, 0, 0], this.N);
    if (this.psi) for (const t of [this.psi.a, this.psi.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.surfaceHeight) this.fill(pass, this.surfaceHeight.field, [0, 0, 0, 0], this.N);
    if (this.oilSpread) for (const t of [this.oilSpread.a, this.oilSpread.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.multiPhase) for (const t of [this.multiPhase.a, this.multiPhase.b]) this.fill(pass, t, [1, 0, 0, 0], this.N);
    pass.end();
    this.submit(enc);
    this.plateClean = true;
    this.slicedFresh = true;
    return true;
  }

  /** Pre-compile list for the RM-D/RM-F kernels in `WebGPUFluid.prepare`. */
  static wetBuilds(dye: GPUTextureFormat): [string, GPUTextureFormat[], boolean][] {
    return [
      ['wetSplat', [R32], false],
      ['wetDry', [R32], false],
      ['oilSpreadSplat', [RGBA32], false],
      ['oilSpreadFlux', [dye, RGBA32], false],
      ['multiPhaseMu', [RGBA32], false],
      ['multiPhaseStep', [RGBA32], false],
    ];
  }

  /*
    The drift's two kernels in every format a carried field comes in (the
    colour's, the poured liquids' half floats, the mix's and the species'
    full floats, the ferrofluid's one channel), built behind the show
    (prepare, prepareThinGap) and never on a frame: until they are ready the
    carries ride the whole flow in substeps, as they did, so the first kick
    that slides the glass does not stop the frame to compile them.
  */
  protected static driftBuilds(dye: GPUTextureFormat): [string, string][] {
    return [
      [`driftOff:${VEL}`, kernel('driftOff', VEL)],
      ...[...new Set([dye, 'rgba16float', RGBA32, R32] as GPUTextureFormat[])].map((f): [string, string] => [`driftShift:${f}`, kernel('driftShift', f)]),
      // Both of the dye's shares at once (PLAN 38w-33, shiftShares), with Oil Bodies.
      [`driftShiftSplit:${dye}`, kernel('driftShiftSplit', dye)],
    ];
  }
  protected driftIsReady(): boolean {
    if (!this.driftReady) this.driftReady = FluidWet.driftBuilds(this.dyeFormat).every(([key, code]) => this.pipelines.hasCompute(key, code));
    return this.driftReady;
  }

  /** Effective oil-body buoyancy `kappa` when a poured shelf oil carries its own density (PLAN 38s). */
  protected liftKappaFor(p: GpuStepParams, fallback: number, seconds: number, disp: number): number {
    if (this.oilRhoPoured === null) return fallback;
    const gt = p.gapThickness;
    const rhoW = gt !== undefined && gt >= 0.95 ? carrierDensity(gt) : WATER_DENSITY;
    const rhoO = this.oilDensityGcm3Effective(p.oilWeight) * 1000;
    return -OIL_LIFT * ((rhoW - rhoO) / rhoW) * seconds / (PLATE_METRES * Math.max(disp, 1e-9) * ROCK_FALL);
  }

  /** Effective carrier density (kg/m³) for Rosensweig film wave spacing `k` (PLAN 38s). */
  protected carrierRhoForFilm(p: GpuStepParams): number {
    if (this.speciesPoured) return this.speciesPoured.rho;
    if (this.mixLive && (p.oilTension ?? 0) > 0.25) return this.oilDensityGcm3Effective(p.oilWeight) * 1000;
    const gt = p.gapThickness;
    return gt !== undefined && gt >= 0.95 ? carrierDensity(gt) : WATER_DENSITY;
  }

  protected carrierWetWanted(p: GpuStepParams): boolean {
    return ((p.dryTime ?? 0) > 0) || this.oilSpreadLive || this.multiPhaseLive;
  }

  protected stepCarrierWet(pass: GPUComputePassEncoder, p: GpuStepParams, thin: boolean): void {
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const dryTime = Number.isFinite(p.dryTime) ? (p.dryTime as number) : 0;
    if (dryTime > 0 && seconds > 0) {
      const w = this.ensureCarrierWetField(pass);
      const delta = (WET_DRY_SPAN * seconds) / dryTime;
      this.run(pass, 'wetDry', w.write, [w.read], this.arg('wet dry', [delta, 0, 0, 0]));
      w.swap();
    }
    if (this.oilSpreadLive && this.oilSpread && seconds > 0) {
      const hc = this.coverGap * GAP_METRES;
      const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
      const mu = Math.max(1000 * nu, 0.05);
      const dx = PLATE_METRES / this.N;
      // Couette–Marangoni surface-film mobility h / (4 μ) in cell² / (N/m) over this step.
      const kStep = ((hc / (4 * Math.max(mu, 1e-4))) * seconds) / (dx * dx);
      const subs = Math.max(1, Math.min(24, Math.ceil((kStep * 0.016) / 0.16)));
      const kSub = kStep / subs;
      const rim = thin ? OPEN_RIM : 0;
      const wetTex = this.carrierWetLive && this.carrierWet ? this.carrierWet.read : this.blank('r');
      const kDye = this.arg('oil spread dye', [kSub, 0, 0, 0, rim, 0, 0, 0]);
      const kCov = this.arg('oil spread cov', [kSub, 1, 0, 0, rim, 0, 0, 0]);
      const sp = this.oilSpread;
      for (let s = 0; s < subs; s++) {
        this.run(pass, 'oilSpreadFlux', this.dye.write, [this.dye.read, sp.read, wetTex], kDye);
        this.dye.swap();
        this.run(pass, 'oilSpreadFlux', sp.write, [sp.read, sp.read, wetTex], kCov);
        sp.swap();
      }
    }
    if (this.multiPhaseLive && this.multiPhase && this.multiPhaseMuTex && seconds > 0) {
      const dx = PLATE_METRES / this.N;
      const mTotal = (MULTIPHASE_D_M2_S * seconds) / (dx * dx);
      const subs = Math.max(1, Math.min(256, Math.ceil(mTotal / MULTIPHASE_MAX_M)));
      const mSub = Math.min(MULTIPHASE_MAX_M, mTotal / subs);
      const [c01, c02, c03, c12, c13, c23] = this.multiPhaseChi;
      const muArgs = this.arg('multi phase mu', [c01, c02, c03, c12, c13, c23, MULTIPHASE_KAPPA, 0]);
      const stepArgs = this.arg('multi phase step', [mSub, 0, 0, 0]);
      const mp = this.multiPhase;
      for (let s = 0; s < subs; s++) {
        this.run(pass, 'multiPhaseMu', this.multiPhaseMuTex, [mp.read], muArgs);
        this.run(pass, 'multiPhaseStep', mp.write, [mp.read, this.multiPhaseMuTex], stepArgs);
        mp.swap();
      }
    }
  }

  private async readTexR32(tex: GPUTexture): Promise<Float32Array> {
    const n = tex.width;
    const row = Math.ceil((n * 4) / 256) * 256;
    const buf = this.device.createBuffer({ size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read wet' });
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const mapped = new Float32Array(buf.getMappedRange());
    const out = new Float32Array(n * n);
    const stride = row / 4;
    for (let j = 0; j < n; j++) out.set(mapped.subarray(j * stride, j * stride + n), j * n);
    buf.unmap();
    buf.destroy();
    return out;
  }

  private async readTexRGBA32(tex: GPUTexture): Promise<Float32Array> {
    const n = tex.width;
    const row = Math.ceil((n * 16) / 256) * 256;
    const buf = this.device.createBuffer({ size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read rgba32' });
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const mapped = new Float32Array(buf.getMappedRange());
    const out = new Float32Array(n * n * 4);
    const stride = row / 4;
    for (let j = 0; j < n; j++) out.set(mapped.subarray(j * stride, j * stride + n * 4), j * n * 4);
    buf.unmap();
    buf.destroy();
    return out;
  }
}
