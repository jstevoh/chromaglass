/**
 * Solver layer for clear carrier wetness, drying, Harkins–Marangoni oil spreading,
 * and pairwise Flory–Huggins multicomponent mixing (PLAN RM-D, RM-F).
 *
 * Sits between `FluidCover` and `WebGPUFluid` so `gpu/fluid.ts` stays well below
 * its 100 KB file-size ceiling (`npm run sizes`). Inert (`carrierWetWanted(p) === false`)
 * on every look that leaves `dryTime` at 0 and has not poured onto the spreading
 * or multicomponent fields, so every existing check and preset runs unchanged.
 */

import { PingPong } from '../kit';
import { kernel } from '../wgsl/fluid';
import type { GpuStepParams } from '../solverTypes';
import type { LiquidBehaviour } from '../../types';
import { OPEN_RIM } from '../../lib/turntable';
import { carrierTension } from '../../lib/cover';
import { carrierDensity, spreadingCoefficient } from '../../lib/liquidProps';
import { fourPhaseChi } from '../../lib/miscibility';
import { WATER_DENSITY } from '../wgsl/spikes';
import { GAP_METRES, LIQUID_DENSITY, OIL_LIFT, PLATE_METRES, R32, REST_GAP_METRES, RGBA32, ROCK_FALL, THIN_GAP_THICKNESS, VEL, thinGapViscosity } from './constants';
import { FluidCover } from './cover';

const DYED_DROP_SIGMA = 0.038;
const POUR_MARANGONI_DEPTH = REST_GAP_METRES * 0.045;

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
  protected pourFilm: PingPong | null = null;
  protected pourVel: GPUTexture | null = null;
  protected pourFilmLive = false;
  protected pendingMarangoniPours: { x: number; y: number; r: number; take: number; sigma: number | null; plateSigma?: number }[] = [];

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

  /** Re-wet a poured disc when aqueous liquid is poured onto a drying/dry plate (PLAN RM-F) and queue Marangoni edge stress (PLAN 38w-3). */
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
    if (volume && radius > 0 && take > 0 && this.pendingMarangoniPours.length < 32) {
      const explicitTension = what?.tension ?? sp?.tension;
      const sigma = explicitTension && explicitTension > 0
        ? explicitTension * 1e-3
        : (sp === null && !what ? null : -1);
      if (sigma === null || sigma >= 0) {
        this.pendingMarangoniPours.push({ x, y, r: radius, take, sigma, plateSigma });
      }
    }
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

  override applyDeltas(...args: Parameters<FluidCover['applyDeltas']>): void {
    super.applyDeltas(...args);
    const dyeAdd = args[0];
    const L = this.L;
    for (let k = this.pendingMarangoniPours.length - 1; k >= 0; k--) {
      const q = this.pendingMarangoniPours[k];
      if (q.sigma !== null) continue;
      const cx = Math.max(0, Math.min(L - 1, Math.round(q.x * L)));
      const cy = Math.max(0, Math.min(L - 1, Math.round(q.y * L)));
      let dyed = false;
      for (let dy = -1; dy <= 1 && !dyed; dy++) {
        for (let dx = -1; dx <= 1 && !dyed; dx++) {
          const px = Math.max(0, Math.min(L - 1, cx + dx));
          const py = Math.max(0, Math.min(L - 1, cy + dy));
          if (dyeAdd[(py * L + px) * 4 + 3] > 1e-6) dyed = true;
        }
      }
      if (dyed) q.sigma = DYED_DROP_SIGMA;
      else this.pendingMarangoniPours.splice(k, 1);
    }
  }

  private ensurePourFilm(pass: GPUComputePassEncoder): PingPong {
    const f = (this.pourFilm ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'pour film'));
    this.pourVel ??= this.disposer.track(this.device.createTexture({
      label: 'pour vel',
      size: [this.N, this.N],
      format: RGBA32,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
    }));
    if (!this.pourFilmLive) {
      for (const t of [f.a, f.b, this.pourVel]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    }
    return f;
  }

  private flushPendingMarangoniPours(pass: GPUComputePassEncoder, p: GpuStepParams): void {
    if (this.pendingMarangoniPours.length === 0) return;
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    const carrierSig = carrierTension(nu);
    for (let k = 0; k < this.pendingMarangoniPours.length; k++) {
      const q = this.pendingMarangoniPours[k];
      if (q.sigma === null || q.sigma < 0) continue;
      const plateSig = q.plateSigma && q.plateSigma > 0 ? Math.max(q.plateSigma, carrierSig) : carrierSig;
      const dSigma = plateSig - q.sigma;
      if (dSigma <= 1e-4) continue;
      const f = this.ensurePourFilm(pass);
      const seed = Math.round(q.x * 997) * 31 + Math.round(q.y * 991);
      this.run(pass, 'pourFilmSplat', f.write, [f.read], this.arg('pour film splat', [q.x, q.y, q.r, q.take, dSigma, plateSig, seed, 0]));
      f.swap();
      this.pourFilmLive = true;
    }
    this.pendingMarangoniPours = this.pendingMarangoniPours.filter((q) => q.sigma === null);
  }

  protected override wetPrepPass(pass: GPUComputePassEncoder, p: GpuStepParams, disp: number): void {
    super.wetPrepPass(pass, p, disp);
    this.flushPendingMarangoniPours(pass, p);
    if (!this.pourFilmLive || !this.pourFilm || !this.thinLive) return;
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    const mu = LIQUID_DENSITY * nu;
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const dx = PLATE_METRES / this.N;
    const invDispN = 1 / Math.max(disp * this.N, 1e-6);
    const kBaroSol = (POUR_MARANGONI_DEPTH / mu) * (seconds / (dx * dx)) * 0.25 * invDispN;
    const args = this.arg('pour marangoni force', [kBaroSol, 110, 0.25 * invDispN, 0]);
    this.run(pass, 'pourMarangoniForce', this.vel.write, [this.vel.read, this.pourFilm.read], args);
    this.vel.swap();
  }

  override clear(): void {
    super.clear();
    this.oilSpreadLive = false;
    this.multiPhaseLive = false;
    this.pourFilmLive = false;
    if (this.pendingMarangoniPours) this.pendingMarangoniPours.length = 0;
    if (this.oilSpread || this.multiPhase || this.pourFilm) {
      const enc = this.device.createCommandEncoder({ label: 'clear wet extras' });
      const pass = enc.beginComputePass({ label: 'clear wet extras' });
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simWrite();
      if (this.oilSpread) for (const t of [this.oilSpread.a, this.oilSpread.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.multiPhase) for (const t of [this.multiPhase.a, this.multiPhase.b]) this.fill(pass, t, [1, 0, 0, 0], this.N);
      if (this.pourFilm) for (const t of [this.pourFilm.a, this.pourFilm.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.pourVel) this.fill(pass, this.pourVel, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
    }
  }

  /** Pre-compile list for the RM-D/RM-F/38w-3 kernels in `WebGPUFluid.prepare`. */
  static wetBuilds(dye: GPUTextureFormat): [string, GPUTextureFormat[], boolean][] {
    return [
      ['wetSplat', [R32], false],
      ['wetDry', [R32], false],
      ['oilSpreadSplat', [RGBA32], false],
      ['oilSpreadFlux', [dye, RGBA32], false],
      ['multiPhaseMu', [RGBA32], false],
      ['multiPhaseStep', [RGBA32], false],
      ['pourFilmSplat', [RGBA32], false],
      ['pourFilmRelax', [RGBA32], false],
      ['pourFilmVel', [RGBA32], false],
      ['pourMarangoniForce', [VEL], false],
      ['pourFilmCarry', [dye, RGBA32], false],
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
    return ((p.dryTime ?? 0) > 0) || this.oilSpreadLive || this.multiPhaseLive || this.pourFilmLive || this.pendingMarangoniPours.length > 0;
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
    if (this.pendingMarangoniPours.length > 0) this.flushPendingMarangoniPours(pass, p);
    if (this.pourFilmLive && this.pourFilm && this.pourVel && thin && seconds > 0) {
      const subs = 3;
      const dtSub = seconds / subs;
      const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
      const mu = LIQUID_DENSITY * nu;
      const dx = PLATE_METRES / this.N;
      const kM = (POUR_MARANGONI_DEPTH / (2 * mu)) * (dtSub / (dx * dx)) * 0.045;
      const beta = 110;
      const relaxArgs = this.arg('pour relax', [beta, 0.04, 1.6, 1.0]);
      const velArgs = this.arg('pour vel', [kM, beta, 0.16, 0]);
      const dyeCarryArgs = this.arg('pour dye carry', [0, 0, 1, 0]);
      const filmCarryArgs = this.arg('pour film carry', [0.08, 0.00012, Math.exp(-dtSub / 0.85), 1]);
      for (let s = 0; s < subs; s++) {
        for (let it = 0; it < 12; it++) {
          this.run(pass, 'pourFilmRelax', this.pourFilm.write, [this.pourFilm.read], relaxArgs);
          this.pourFilm.swap();
        }
        this.run(pass, 'pourFilmVel', this.pourVel, [this.pourFilm.read], velArgs);
        this.run(pass, 'pourFilmCarry', this.dye.write, [this.dye.read, this.pourVel], dyeCarryArgs);
        this.dye.swap();
        this.run(pass, 'pourFilmCarry', this.pourFilm.write, [this.pourFilm.read, this.pourVel], filmCarryArgs);
        this.pourFilm.swap();
      }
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
