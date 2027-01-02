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
import { WATER_SIGMA, carrierDensity, spreadingCoefficient } from '../../lib/liquidProps';
import { fourPhaseChi } from '../../lib/miscibility';
import { WATER_DENSITY } from '../wgsl/spikes';
import { BZ_GRID, GAP_METRES, HOLD_APART_FINE, LIES_B0, LIES_GRID, OIL_LIFT, R32, RG32, RGBA32, ROCK_FALL, THIN_GAP_THICKNESS, VEL, thinGapViscosity } from './constants';
import { FluidCover } from './cover';

/** Drying rate numerator so `wet = 1` reaches `wet < 0.1` at `(1 - 0.1) / 0.95 = 0.947 * dryTime` (within ±10% of `dryTime`). */
export const WET_DRY_SPAN = 0.95;

/** Reference interdiffusion mobility `D_M` (m²/s) for dish-scale multicomponent mixing (`RM-D`). */
const MULTIPHASE_D_M2_S = 3.2e-4;
const MULTIPHASE_KAPPA = 0.35;
const MULTIPHASE_MAX_M = 0.048;

/*
 * A fresh pour's surfactant film (PLAN 38w-3). A drop of milk, glycerine or any
 * liquid whose own surface tension sits below the plate's water lands carrying
 * surface-active matter (milk's proteins and fatty acids) onto a cleaner sheet.
 * Where the surface is dirtier its tension is lower, so the cleaner water around
 * pulls the surface outward: the Marangoni spread every kitchen milk-and-soap
 * demonstration shows, and the radial rays a poured drop throws on a still tray.
 * That pull is a shear at the surface, not a pressure in the bulk: its
 * depth-averaged force is the gradient of a scalar (the surface tension), which
 * the plate's pressure projection removes whole, so pushing it into the velocity
 * field would do nothing. RM-D's oil film already moves surface matter by the
 * real surface-shear law (Couette–Marangoni mobility h / 4μ, the flux kernel), so
 * the pour lays its surfactant into that same film and lets the same law spread
 * it and carry the surface dye with it.
 *
 * The three numbers below are not measured on this rig; the plan log lists them
 * under Found so a filmed pour can set them.
 *
 * - `POUR_FILM_MONOLAYERS`: surface excess a pour lays per unit share of a held
 *   pour step, in monolayers. A real drop carries thousands of monolayers' worth
 *   of protein in its bulk, but only what reaches the surface while the drop
 *   spreads drives the Marangoni flow; a dozen per full share keeps the spread
 *   front short of the rim on a 0.45 mm gap, as the kitchen demonstration does.
 * - `POUR_FILM_DESORB_SECONDS`: e-folding time for the film to leave the surface
 *   (soluble surfactant desorbing into the bulk, the excess diluting). Real
 *   milk films stop spreading within a few seconds of landing.
 * - `POUR_FILM_FLOOR`: coverage below which the film is spent; the field is
 *   released so a plate that was poured on long ago costs nothing.
 *
 * What this does not grow is the fingering. A spreading surfactant front breaks
 * into fingers (Troian, Herbolzheimer & Safran, PRL 65, 333, 1990) because the
 * thin film just ahead of it cannot keep up with the Marangoni-driven film
 * behind, and outside a soluble surfactant's clear zone pairs of vortices grow
 * along the interface and run outward (Roché et al., PRL 112, 208302, 2014,
 * arXiv 1312.3964). Both live in
 * the liquid's depth (film thickness, the shear layer), which this surface-
 * coverage film and the depth-averaged plate do not carry, so the front here
 * stays round. An angular seed laid with the film was tried and measured: the
 * film's own spreading smooths it away by the time the front has gone a few
 * pour radii (plan log, Failed), as a Laplacian smooths any angular mode of a
 * small source. Streaks wait on a thickness-coupled film (plan log, Found).
 */
const POUR_FILM_MONOLAYERS = 12;
export const POUR_FILM_DESORB_SECONDS = 3;
const POUR_FILM_FLOOR = 0.02;
/**
 * How far past a pour's own heap radius its surfactant film reaches on a pool
 * (PLAN 47g-17, 47g-19). `oilSpreadSplat`'s soft edge starts at 0.72 of its
 * radius, so laid at the drop's own radius the film falls off inside the foot
 * and never thins the thin film ahead of it; at 1.15 the whole heap sits under
 * full coverage and the tension drop acts just past the heap's edge.
 */
const POUR_FILM_OVER = 1.15;
/*
  Most sub-steps a step takes to spread the film, each one dispatch moving the
  colour and the film together. It was 24 of two dispatches each, for the same
  faces found twice; one pass finds them once, so 48 is the same number of
  dispatches. The app's 512 plate asks for 110 at the 2 mm gap. What the cap
  cuts off is speed, never steadiness (FILM_FACE, wgsl/fluid/wet.ts): a CPU
  model of a milk pour held a third of a second reaches, two seconds in, 97% as
  far with 48 as with all 110, and 82% with 24. A 1,024 plate asks for 437 and
  falls well short (59-20i).
*/
const FILM_MAX_SUBS = 48;

export class FluidWet extends FluidCover {
  protected oilSpread: PingPong | null = null;
  protected oilSpreadLive = false;
  protected multiPhase: PingPong | null = null;
  protected multiPhaseMuTex: GPUTexture | null = null;
  protected multiPhaseLive = false;
  protected multiPhaseChi: [number, number, number, number, number, number] = fourPhaseChi();
  /** True while `oilSpread` holds a pour's surfactant film (38w-3) rather than RM-D's oil, which never desorbs. */
  protected pourFilm = false;
  /** Seconds of carrier-wet stepping since construction; the pour film's clock. */
  private filmClock = 0;
  /** `filmClock` at the last pour-film lay, and the most coverage any cell could hold then. */
  private filmAt = 0;
  private filmPeak = 0;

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
    this.pourFilm = false;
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
    // RM-D's oil takes the field over: it never desorbs, so a pour film's clock stops here.
    this.pourFilm = false;
    this.splatSpread(x, y, radius, Math.max(0, spreadingCoefficient(what, 1)), coverage, clearTag);
  }

  /**
   * Lay `coverage` of film with spreading pressure `s0` (N/m) on `oilSpread`.
   * When `againstSurface` is true (`layPourFilm`), `oilSpreadSplat` computes
   * Harkins' spreading coefficient per cell against the film already covering
   * that cell (S = S₀_clean − Π_local; PLAN 38w-3d). RM-D's `pourOilSpread`
   * leaves it false so its oil-lens coverage stays unchanged.
   */
  private splatSpread(
    x: number,
    y: number,
    radius: number,
    s0: number,
    coverage: number,
    clearTag: boolean,
    againstSurface = false,
  ): void {
    const s = (this.oilSpread ??= new PingPong(this.device, this.disposer, [this.N, this.N], RGBA32, 'oil spread'));
    const enc = this.device.createCommandEncoder({ label: 'pour oil spread' });
    const pass = enc.beginComputePass({ label: 'pour oil spread' });
    this.simF[0] = this.N;
    this.simF[1] = this.L;
    this.simWrite();
    if (!this.oilSpreadLive) {
      for (const t of [s.a, s.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    }
    this.run(
      pass,
      'oilSpreadSplat',
      s.write,
      [s.read],
      this.arg('oil spread splat', [x, y, radius, clearTag ? 1 : 0, coverage, s0, coverage, againstSurface ? 1 : 0]),
    );
    s.swap();
    pass.end();
    this.submit(enc);
    this.oilSpreadLive = true;
  }

  /**
   * A fresh pour's surfactant film (38w-3, the constants' comment above). Only a
   * liquid whose own tension `σ_d` sits below the plate's water lays one: its
   * spreading pressure is `S₀ = σ_water − σ_d` (milk 0.027 N/m, glycerine 0.009),
   * and a drop at or above water's tension (syrup) has nothing to spread. Bottles
   * with an oil–water interface (`interfacial`, RM-D's own oil) or their own
   * Marangoni models (ethanol, soap) are left to those. So is the ferrofluid
   * (`magnetic`): its 29 mN/m is the oil that carries its particles, and an oil
   * on water spreads as a lens by its spreading coefficient (RM-D's physics),
   * not as a soluble film that desorbs. A drop poured onto RM-D's live oil adds
   * nothing: that surface is already covered. When pouring onto an earlier
   * surfactant film, `againstSurface = true` tells `oilSpreadSplat` to use
   * Harkins' spreading coefficient against the local surface pressure already
   * at each cell (Harkins & Feldman 1922; PLAN 38w-3d) where the cell holds
   * another liquid (`S = σ_local − σ_drop = S₀_clean − Π_local`, laying nothing
   * where `S ≤ 0`), and to keep the liquid's own `S₀` where it lands on its
   * own film (PLAN 38w-3e) so a held stream never dilutes its own push.
   */
  private layPourFilm(x: number, y: number, radius: number, take: number, what: Partial<LiquidBehaviour>): void {
    const tension = what.tension;
    if (!(tension !== undefined && tension > 0) || what.interfacial !== undefined) return;
    if ((what.ethanol ?? 0) > 0 || (what.soap ?? 0) > 0 || (what.magnetic ?? 0) > 0) return;
    const s0 = WATER_SIGMA - tension * 1e-3;
    if (!(s0 > 0)) return;
    if (this.oilSpreadLive && !this.pourFilm) return;
    const cov = POUR_FILM_MONOLAYERS * Math.min(1, take);
    if (!(cov > 0)) return;
    this.filmPeak = this.filmLeft() + cov;
    this.filmAt = this.filmClock;
    this.pourFilm = true;
    this.splatSpread(x, y, radius, s0, cov, false, true);
  }

  /**
   * The pour film for an open dish's pool (Pool Depth, PLAN 47g-9, 47g-17;
   * sim/pourLay.ts). Laid `POUR_FILM_OVER` past `radius` so the film clears the
   * heap's foot (47g-19). `FluidLayer` overrides this to also add the pour's
   * uncapped volume cap (`pool`, in pool depths at `depthMm`) to the layer.
   */
  layPourSurface(
    x: number, y: number, radius: number, take: number, what: Partial<LiquidBehaviour>,
    _pool?: number, _depthMm?: number,
  ): void {
    if (radius > 0 && take > 0) this.layPourFilm(x, y, radius * POUR_FILM_OVER, take, what);
  }

  /** The most coverage any cell of the pour film can hold now: every lay since, decayed at the desorption rate. */
  private filmLeft(): number {
    if (!this.pourFilm) return 0;
    return this.filmPeak * Math.exp(-(this.filmClock - this.filmAt) / POUR_FILM_DESORB_SECONDS);
  }

  /** Seconds until the last pour's surfactant film is spent and released (0 when there is none, 38w-3). */
  pourFilmSeconds(): number {
    const left = this.filmLeft();
    return left > POUR_FILM_FLOOR ? POUR_FILM_DESORB_SECONDS * Math.log(left / POUR_FILM_FLOOR) : 0;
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
    // Only a real pour lands with its surface still fresh; `volume` false lays a pool as though poured long ago.
    if (volume && what && radius > 0 && take > 0) this.layPourFilm(x, y, radius, take, what as Partial<LiquidBehaviour>);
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
    this.pourFilm = false;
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
    if (old.mazeKT) {
      this.mazeKT ??= this.disposer.track(this.device.createTexture({
        label: 'maze k', size: [this.N, this.N], format: RG32,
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
      this.pourFilm = false;
      this.multiPhaseLive = false;
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simF[51] = this.coverGap;
      this.simWrite();
      const enc = this.device.createCommandEncoder({ label: 'regrid clear 0' });
      const pass = enc.beginComputePass({ label: 'regrid clear 0' });
      this.layGapRest(pass);
      if (this.grain) {
        const identity = this.arg('grain identity', [0, 0, 0, 0]);
        this.run(pass, 'seedGrain', this.grain.a, [this.grain.b], identity);
        this.run(pass, 'seedGrain', this.grain.b, [this.grain.a], identity);
      }
      pass.end();
      enc.clearBuffer(this.press);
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
      ['oilSpreadFlux', [dye], false],
      ['multiPhaseMu', [RGBA32], false],
      ['multiPhaseStep', [RGBA32], false],
      // The Marangoni drop's layer (layer.ts, PLAN 47g, 47g-17): its volume cap, thickness, and the dye and film it moves.
      ['layerSplat', [R32], false],
      ['layerH', [R32], false],
      ['layerMove', [dye, RGBA32], false],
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
    return -OIL_LIFT * ((rhoW - rhoO) / rhoW) * seconds / (this.dishMetres * Math.max(disp, 1e-9) * ROCK_FALL);
  }

  /** Effective carrier density (kg/m³) for Rosensweig film wave spacing `k` (PLAN 38s). */
  protected carrierRhoForFilm(p: GpuStepParams): number {
    if (this.speciesPoured) return this.speciesPoured.rho;
    if (this.mixLive && (p.oilTension ?? 0) > 0.25) return this.oilDensityGcm3Effective(p.oilWeight) * 1000;
    const gt = p.gapThickness;
    return gt !== undefined && gt >= 0.95 ? carrierDensity(gt) : WATER_DENSITY;
  }

  protected carrierWetWanted(p: GpuStepParams): boolean {
    return ((p.dryTime ?? 0) > 0) || this.oilSpreadLive || this.multiPhaseLive || this.layerWanted(p);
  }

  /** The Marangoni drop's layer still levelling after its film is spent (layer.ts, PLAN 47g). */
  protected layerWanted(_p: GpuStepParams): boolean {
    return false;
  }

  /**
   * Move the spreading film, the dye and the layer under them on a layer of finite
   * depth (layer.ts, PLAN 47g). False leaves the film to RM-D's fixed-depth flux.
   */
  protected stepLayer(_pass: GPUComputePassEncoder, _p: GpuStepParams, _seconds: number, _rim: number, _wet: GPUTexture): boolean {
    return false;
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
    if (this.pourFilm && seconds > 0) {
      // The film's clock runs only while it is live: a spent film releases the field here,
      // so `carrierWetWanted` goes false and a long-ago pour costs no step.
      this.filmClock += seconds;
      if (this.filmLeft() <= POUR_FILM_FLOOR) {
        this.pourFilm = false;
        this.oilSpreadLive = false;
      }
    }
    const rim = thin ? OPEN_RIM : 0;
    const spreadWet = (): GPUTexture => (this.carrierWetLive && this.carrierWet ? this.carrierWet.read : this.blank('r'));
    if (this.oilSpread && seconds > 0 && this.stepLayer(pass, p, seconds, rim, spreadWet())) {
      // The layer of finite depth moved the film and the dye this step (layer.ts).
    } else if (this.oilSpreadLive && this.oilSpread && seconds > 0) {
      const hc = this.coverGap * GAP_METRES;
      const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
      const mu = Math.max(1000 * nu, 0.05);
      const dx = this.dishMetres / this.N;
      // Couette–Marangoni surface-film mobility h / (4 μ) in cell² / (N/m) over this step.
      const kStep = ((hc / (4 * Math.max(mu, 1e-4))) * seconds) / (dx * dx);
      const subs = Math.max(1, Math.min(FILM_MAX_SUBS, Math.ceil((kStep * 0.016) / 0.16)));
      // The pour film leaves the surface at its desorption rate, applied per sub-step to the
      // coverage only (`.a.z`, 0 keeps all): the dye it carried stays where the film left it.
      const keep = this.pourFilm ? Math.exp(-seconds / subs / POUR_FILM_DESORB_SECONDS) : 0;
      // How much of the colour a pour's film carries out to its rim (Pour Sweep, PLAN 59-20f): 1 is all of
      // it, as before. RM-D's own oil is not a pour and always carries it all. Still a face flux either way,
      // so whatever leaves one cell arrives in the next and no colour is made or lost.
      const sweep = this.pourFilm && Number.isFinite(p.pourSweep) ? Math.min(1, Math.max(0, p.pourSweep as number)) : 1;
      const args = this.arg('oil spread', [kStep / subs, sweep, keep, 0, rim, 0, 0, 0]);
      const wetTex = spreadWet();
      const sp = this.oilSpread;
      for (let s = 0; s < subs; s++) {
        this.run2(pass, 'oilSpreadFlux', this.dye.write, sp.write, [this.dye.read, sp.read, wetTex], args);
        this.dye.swap();
        sp.swap();
      }
    }
    if (this.multiPhaseLive && this.multiPhase && this.multiPhaseMuTex && seconds > 0) {
      const dx = this.dishMetres / this.N;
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

  protected async readTexR32(tex: GPUTexture): Promise<Float32Array> {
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
