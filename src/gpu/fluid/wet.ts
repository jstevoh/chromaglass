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
import { BZ_GRID, GAP_METRES, HOLD_APART_FINE, LIES_B0, LIES_GRID, OIL_LIFT, PLATE_METRES, R32, RG32, RGBA32, ROCK_FALL, THIN_GAP_THICKNESS, VEL, thinGapViscosity } from './constants';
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
const POUR_FILM_DESORB_SECONDS = 3;
const POUR_FILM_FLOOR = 0.02;
/*
 * Coupled thin-film thickness constants (PLAN 38w-3b; Troian, Herbolzheimer &
 * Safran, PRL 65, 333, 1990; Jensen & Grotberg, JFM 239, 255, 1992).
 *
 * - `POUR_FILM_THICKNESS_M`: uniform initial thin liquid film thickness `h₀`
 *   (0.5 mm, a quarter of the dish's 2 mm rest gap) carrying the surface-active
 *   pour film. At `dx = 1.56 mm` (`128²`), the capillary ridge width
 *   `w ~ h₀ √(σ / S) ≈ 0.8 mm` is resolved alongside the 10–20 cell reach.
 * - `POUR_FILM_FLOOR_H_FRAC`: disjoining-pressure floor (`0.02 · h₀`) preventing
 *   `h = 0` pinchoff behind the advancing Marangoni front.
 * - `POUR_FILM_MIN_SIGMA`: lower clamp on `σ(Γ) = σ_water − Π(Γ)` in the
 *   capillary pressure `p = −σ ∇²h`.
 * - `POUR_FILM_DS_M2_S`: real molecular surface diffusivity of a soluble
 *   surfactant in water (`10⁻⁹ m²/s`), kept uninflated so angular modes are
 *   not artificially damped.
 * - `POUR_FILM_CAP_STABILITY`: explicit stability factor for the 4th-order
 *   capillary term `−(h³/3μ) σ ∇⁴h` (2D 5-point biharmonic spectral radius is
 *   `64`, so the exact Euler bound is `1/32 ≈ 0.031` times `3 μ dx⁴ / (σ h³)`
 *   → `0.06` here with `hPeak = 1.4 h₀` matches the stable run measured in
 *   `scratch/sim_lubrication2.mjs`, with the per-face `±0.22` guard in
 *   `pourFilmFlux` for finer grids where `subs` hits `POUR_FILM_MAX_SUBS`).
 */
const POUR_FILM_THICKNESS_M = 0.0005;
const POUR_FILM_FLOOR_H_FRAC = 0.02;
const POUR_FILM_MIN_SIGMA = 0.01;
const POUR_FILM_DS_M2_S = 1e-9;
const POUR_FILM_CAP_STABILITY = 0.06;
const POUR_FILM_MAX_SUBS = 64;

export class FluidWet extends FluidCover {
  protected oilSpread: PingPong | null = null;
  protected oilSpreadLive = false;
  protected multiPhase: PingPong | null = null;
  protected multiPhaseMuTex: GPUTexture | null = null;
  protected multiPhaseLive = false;
  protected multiPhaseChi: [number, number, number, number, number, number] = fourPhaseChi();
  /** True while `oilSpread` holds a pour's surfactant film (38w-3) rather than RM-D's oil, which never desorbs. */
  private pourFilm = false;
  /** Thin-film thickness `h` (m, `r32float`) and capillary pressure `p` (Pa, `r32float`) for `pourFilm` (38w-3b). */
  private pourFilmH: PingPong | null = null;
  private pourFilmP: GPUTexture | null = null;
  private pourFilmLive = false;
  private pourFilmMeanH = 0;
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
    this.pourFilmLive = false;
    this.pourFilmMeanH = 0;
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
    this.pourFilmLive = false;
    this.pourFilmMeanH = 0;
    this.splatSpread(x, y, radius, Math.max(0, spreadingCoefficient(what, 1)), coverage, clearTag);
  }

  /** Lay `coverage` of film with spreading pressure `s0` (N/m) on `oilSpread`. */
  private splatSpread(x: number, y: number, radius: number, s0: number, coverage: number, clearTag: boolean): void {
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
      this.arg('oil spread splat', [x, y, radius, clearTag ? 1 : 0, coverage, s0, coverage, 0]),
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
   * nothing: that surface is already covered.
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
    this.splatSpread(x, y, radius, s0, cov, false);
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

  /**
   * Current mean thickness (m) of the pour film's lubrication layer `h` (0 when
   * no pour film is active, PLAN 38w-3b). Conserved by `∂h/∂t + ∇·q = 0` inside
   * the zero-flux dish rim while the film is live.
   */
  pourFilmThickness(): number {
    return this.pourFilm && this.pourFilmLive ? this.pourFilmMeanH : 0;
  }

  /** Allocate and fill the pour film's `r32float` thickness (`h`) and capillary pressure (`p`) fields on first use. */
  private ensurePourFilmFields(pass?: GPUComputePassEncoder): { h: PingPong; p: GPUTexture } {
    const h = (this.pourFilmH ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'pour film h'));
    const p = (this.pourFilmP ??= this.disposer.track(this.device.createTexture({
      label: 'pour film p',
      size: [this.N, this.N],
      format: R32,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    })));
    if (!this.pourFilmLive) {
      if (pass) {
        for (const t of [h.a, h.b]) this.fill(pass, t, [POUR_FILM_THICKNESS_M, 0, 0, 0], this.N);
        this.fill(pass, p, [0, 0, 0, 0], this.N);
      } else {
        const enc = this.device.createCommandEncoder({ label: 'pour film h init' });
        const own = enc.beginComputePass({ label: 'pour film h init' });
        this.simF[0] = this.N;
        this.simF[1] = this.L;
        this.simWrite();
        for (const t of [h.a, h.b]) this.fill(own, t, [POUR_FILM_THICKNESS_M, 0, 0, 0], this.N);
        this.fill(own, p, [0, 0, 0, 0], this.N);
        own.end();
        this.submit(enc);
      }
      this.pourFilmLive = true;
      this.pourFilmMeanH = POUR_FILM_THICKNESS_M;
    }
    return { h, p };
  }

  /** Read back the pour film's thickness field `h` (`r32float`, metres; zeros when inactive, 38w-3b). */
  async readPourFilmThickness(): Promise<{ n: number; data: Float32Array }> {
    if (!this.pourFilmLive || !this.pourFilmH) {
      return { n: this.N, data: new Float32Array(this.N * this.N) };
    }
    return { n: this.N, data: await this.readTexR32(this.pourFilmH.read) };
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
    if (volume && what && radius > 0 && take > 0) {
      this.layPourFilm(x, y, radius, take, what as Partial<LiquidBehaviour>);
      if (this.pourFilm && !this.pourFilmLive) this.ensurePourFilmFields();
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

  override clear(): void {
    // The one clear a sliced regrid may skip: attachGpu's, next after the last slice (core.ts, slicedFresh).
    if (this.slicedFresh) { this.slicedFresh = false; return; }
    super.clear();
    this.oilSpreadLive = false;
    this.pourFilm = false;
    this.pourFilmLive = false;
    this.pourFilmMeanH = 0;
    this.multiPhaseLive = false;
    if (this.oilSpread || this.pourFilmH || this.pourFilmP || this.multiPhase) {
      const enc = this.device.createCommandEncoder({ label: 'clear wet extras' });
      const pass = enc.beginComputePass({ label: 'clear wet extras' });
      this.simF[0] = this.N;
      this.simF[1] = this.L;
      this.simWrite();
      if (this.oilSpread) for (const t of [this.oilSpread.a, this.oilSpread.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.pourFilmH) for (const t of [this.pourFilmH.a, this.pourFilmH.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      if (this.pourFilmP) this.fill(pass, this.pourFilmP, [0, 0, 0, 0], this.N);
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
      this.pourFilm = false;
      this.pourFilmLive = false;
      this.pourFilmMeanH = 0;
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
        || this.psi || this.surfaceHeight || this.oilSpread || this.pourFilmH || this.pourFilmP || this.multiPhase);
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
    if (this.pourFilmH) for (const t of [this.pourFilmH.a, this.pourFilmH.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.pourFilmP) this.fill(pass, this.pourFilmP, [0, 0, 0, 0], this.N);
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
      ['pourFilmPressure', [R32], false],
      ['pourFilmFlux', [dye, RGBA32, R32], false],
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
    if (this.pourFilm && seconds > 0) {
      // The film's clock runs only while it is live: a spent film releases the field here,
      // so `carrierWetWanted` goes false and a long-ago pour costs no step.
      this.filmClock += seconds;
      if (this.filmLeft() <= POUR_FILM_FLOOR) {
        this.pourFilm = false;
        this.pourFilmLive = false;
        this.pourFilmMeanH = 0;
        this.oilSpreadLive = false;
      }
    }
    if (this.oilSpreadLive && this.oilSpread && seconds > 0) {
      const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
      const mu = Math.max(1000 * nu, 0.05);
      const dx = PLATE_METRES / this.N;
      const rim = thin ? OPEN_RIM : 0;
      const wetTex = this.carrierWetLive && this.carrierWet ? this.carrierWet.read : this.blank('r');
      const sp = this.oilSpread;
      if (this.pourFilm) {
        // Coupled Troian / Jensen–Grotberg thin-film lubrication (38w-3b):
        // p = −σ(Γ)∇²h, q = (h²/2μ)∇σ − (h³/3μ)∇p, u_s = (h/μ)∇σ − (h²/2μ)∇p.
        const { h, p: pTex } = this.ensurePourFilmFields(pass);
        const h0 = POUR_FILM_THICKNESS_M;
        const hPeak = 1.4 * h0;
        const dtCap = (POUR_FILM_CAP_STABILITY * 3 * mu * dx * dx * dx * dx) / (WATER_SIGMA * hPeak * hPeak * hPeak);
        const dtMar = (0.16 * mu * dx * dx) / (h0 * 0.027);
        const subs = Math.max(1, Math.min(POUR_FILM_MAX_SUBS, Math.ceil(seconds / Math.min(seconds, dtCap, dtMar))));
        const dtSub = seconds / subs;
        const k = dtSub / (mu * dx * dx);
        const keep = Math.exp(-dtSub / POUR_FILM_DESORB_SECONDS);
        const diffSub = (POUR_FILM_DS_M2_S * dtSub) / (dx * dx);
        const hFloor = POUR_FILM_FLOOR_H_FRAC * h0;
        const pArgs = this.arg('pour film p', [WATER_SIGMA, 1 / (dx * dx), POUR_FILM_MIN_SIGMA, rim]);
        const kDye = this.arg('pour film dye', [k, 0, 0, 0, rim, 0, 0, 0]);
        const kCov = this.arg('pour film cov', [k, 1, keep, 0, rim, diffSub, 0, 0]);
        const kH = this.arg('pour film h', [k, 2, 0, hFloor, rim, 0, 0, 0]);
        for (let s = 0; s < subs; s++) {
          this.run(pass, 'pourFilmPressure', pTex, [h.read, sp.read, wetTex], pArgs);
          this.run(pass, 'pourFilmFlux', this.dye.write, [this.dye.read, sp.read, wetTex, h.read, pTex], kDye);
          this.run(pass, 'pourFilmFlux', sp.write, [sp.read, sp.read, wetTex, h.read, pTex], kCov);
          this.run(pass, 'pourFilmFlux', h.write, [h.read, sp.read, wetTex, h.read, pTex], kH);
          this.dye.swap();
          sp.swap();
          h.swap();
        }
      } else {
        const hc = this.coverGap * GAP_METRES;
        // Couette–Marangoni surface-film mobility h / (4 μ) in cell² / (N/m) over this step.
        const kStep = ((hc / (4 * Math.max(mu, 1e-4))) * seconds) / (dx * dx);
        const subs = Math.max(1, Math.min(24, Math.ceil((kStep * 0.016) / 0.16)));
        const kSub = kStep / subs;
        const kDye = this.arg('oil spread dye', [kSub, 0, 0, 0, rim, 0, 0, 0]);
        const kCov = this.arg('oil spread cov', [kSub, 1, 0, 0, rim, 0, 0, 0]);
        for (let s = 0; s < subs; s++) {
          this.run(pass, 'oilSpreadFlux', this.dye.write, [this.dye.read, sp.read, wetTex], kDye);
          this.dye.swap();
          this.run(pass, 'oilSpreadFlux', sp.write, [sp.read, sp.read, wetTex], kCov);
          sp.swap();
        }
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
