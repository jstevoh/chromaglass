/**
 * Solver layer for the Marangoni drop on a water layer of finite depth (PLAN 47g,
 * kernels and the equations in `wgsl/fluid/layer.ts`).
 *
 * A layer of its own between `FluidWet` and `FluidFilmCarry`, so `wet.ts` stays
 * under 40 KB and `gpu/fluid.ts` under its 100 KB ceiling (`npm run sizes`).
 * Inert while Pool Depth is 0 (the default): `stepLayer` answers false and the
 * film spreads by RM-D's fixed-depth flux exactly as before, so every existing
 * check and preset runs unchanged.
 *
 * What it adds. `layer` is the layer's thickness H = h / h₀ (`r32float`, 1 at
 * rest). While a spreading film is on the plate (RM-D's oil, or a pour's
 * surfactant film, 38w-3) each step moves, in sub-steps, the dye with the
 * layer's volume, the layer itself, and the film with the layer's surface: the
 * layer thins behind the spreading front, piles into a rim ahead of it, and
 * carries its colour out with it. When the film is spent the layer keeps
 * stepping for a while (`layerSettleSeconds`) so gravity levels it back and the
 * dye comes back in with the water, then it stops costing anything.
 *
 * What levels it (PLAN 47g-2). The pressure under the surface is the water's
 * weight and the surface's curvature together, P = H − ℓ² ∇·(w ∇H) with
 * ℓ² = σ / (ρ g Δx²) (water's σ, three cells² at 128 across, nearly seven at 192)
 * and w = clamp((σ − Π − drive) / σ, 0, 1) the share of clean water's tension
 * left after the film and soap/ethanol on each face (PLAN 47g-12), so a ripple
 * a few cells long is flattened mostly by surface tension on clean water and
 * lasts longer under a film. That term
 * is fourth order and no sub-step count the frame can pay holds it explicitly, so
 * each step first solves the levelling implicitly (`solveLayer`: a coupled pair
 * H and P on a multigrid of the layer's own, `LAYER_MG_CYCLES` V-cycles of
 * `LAYER_MG_SWEEPS` red-black sweeps each way, warm-started from the last
 * step's P) and the sub-steps then move water down that solved pressure. The
 * known answer it is held to is a ripple's decay per step, `npm run marangonidrop`
 * line 6.
 *
 * Why the viscosity floor and the 1 cm scale. μ is the carrier's (thinGapViscosity),
 * floored at 0.05 Pa·s as RM-D's spreading is, so the two read the same on the
 * plate's clock; the settle time is the gravity levelling time of a 1 cm bump,
 * τ = 3 μ R² / (ρ g h₀³), five of them (the bump down to under 1%), held
 * between 2 s and 2 min so a deep layer still levels on screen and a shallow
 * one does not run for ever.
 *
 * Carried across a regrid (PLAN 47g-3): `handOver` copies H, the rest depth and
 * the settle clock's remainder, `takeOver` resamples H by area onto the new grid,
 * so a move keeps the hole, the rim and the water's volume (line 7 of the same
 * check). The film that drives the layer is `wet.ts`'s state and is not carried
 * yet (PLAN 47g-13): after a move the layer goes on levelling but is no longer
 * pulled.
 */

import { FIELD_USAGE, PingPong } from '../kit';
import type { LiquidBehaviour } from '../../types';
import { R32, RGBA32, THIN_GAP_THICKNESS, thinGapViscosity } from './constants';
import type { FieldCarry } from './constants';
import type { GpuStepParams, SolverCarry } from '../solverTypes';
import { WATER_DENSITY } from '../wgsl/spikes';
import { OPEN_RIM } from '../../lib/turntable';
import { ETHANOL_SIGMA, WATER_SIGMA } from '../../lib/alcohol';
import { SOAP_DROP, soapStrength } from './soap';
import { LAYER_H_STEPS } from '../wgsl/fluid/layer';
import { FluidWet, POUR_FILM_DESORB_SECONDS } from './wet';

/** Alcohol Bursts' top: twice the real mixture's pull (re-exported by alcohol.ts). */
export const ALCOHOL_BURST_MAX = 2;

/** Pool Depth's top, in mm: the lubrication model's own reach on a plate whose features are centimetres. */
export const LAYER_DEPTH_MAX_MM = 1;
/** Most sub-steps a step takes for the layer (three dispatches each). */
const LAYER_MAX_SUBS = 32;
/** Multigrid cycles a step for the levelling solve, and its sweeps before and after each coarser grid. */
const LAYER_MG_CYCLES = 2;
const LAYER_MG_SWEEPS = 2;
/** Sweeps on the coarsest grid (4 to 7 cells across), where a sweep costs nothing and eight solve it. */
const LAYER_MG_COARSEST_SWEEPS = 8;
/** The solve's kernels, all writing `rgba32float` (wgsl/fluid/layer.ts). */
const LAYER_MG_KERNELS = ['layerCoef', 'layerCoarsen', 'layerStart', 'layerSmooth', 'layerRestrict', 'layerProlong'];

/** What a move to another grid carries of the layer (PLAN 47g-3): H as it stood, the rest depth it was laid at, and the seconds its settle clock had left. */
interface LayerCarry {
  readonly h: GPUTexture;
  readonly depthM: number;
  readonly settle: number;
}

/**
 * One grid of the levelling solve: its size, ℓ² in its own cells, its face
 * conductances and open weights, its (u, p, f, g), and the names of its two
 * argument buffers (one per colour swept: a name carries one value a step).
 * Three `rgba32float` textures a level, about 64 bytes a cell over all the
 * levels (38 MB at 768 across, 67 MB at 1024), made on the layer's first
 * step and kept until the solver is disposed (PLAN 47g-14).
 */
interface LayerGrid {
  n: number;
  l2: number;
  coef: GPUTexture;
  st: PingPong;
  red: string;
  black: string;
}
/** Length scale of the levelling clock, metres: a bump the size of a poured drop's ring. */
const LAYER_SETTLE_SCALE = 0.01;

/** Quantise a depth to `1 / LAYER_H_STEPS` (2^-20, exact in f32 up to 16 pools; PLAN 47g-20). */
function quantLayerH(raw: number): number {
  const v = Number.isFinite(raw) && raw > 0 ? raw : 0;
  return v >= 16 ? v : Math.round(v * LAYER_H_STEPS) / LAYER_H_STEPS;
}

/** Seconds the layer keeps levelling after its film is spent, for a resting depth `h0` (m) and viscosity `mu` (Pa·s). */
export function layerSettleSeconds(h0: number, mu: number): number {
  const tau = (3 * mu * LAYER_SETTLE_SCALE ** 2) / (WATER_DENSITY * 9.81 * h0 ** 3);
  return Math.max(2, Math.min(120, 5 * tau));
}

export class FluidLayer extends FluidWet {
  private layerDrive: GPUTexture | null = null;
  private layerSettle = 0;
  private layerThin = false;
  /** The levelling solve's grids, finest first; made on the layer's first step at this size. */
  private layerGrids: LayerGrid[] = [];
  /** True while the finest grid's p is the last step's, so the solve starts from it. */
  private layerWarm = false;
  /** True once every kernel of the solve is compiled (`carrierWetWanted` asks until then). */
  private layerBuilt = false;
  /** Reused one-texture read list for `addLayerCap` so a held pour allocates no array per step. */
  private readonly layerReads: GPUTexture[] = [];

  private driveShares(p: GpuStepParams, thin: boolean): [number, number] {
    const soap = this.mix && this.mixLive ? soapStrength(p.surfactantFlow, this.soapPoured) : 0;
    const alcRaw = Math.max(0, Math.min(ALCOHOL_BURST_MAX, p.alcoholBurst ?? 0));
    const alc = thin && this.solvent && this.solventLive && alcRaw > 0.001 ? alcRaw : 0;
    return [soap > 0.001 ? soap : 0, alc];
  }

  /**
   * Asked on every step, whether or not the wet stage then runs (fluid.ts), so
   * the two things the layer owes a step its stage skips are done here and not
   * in `layerWanted`, which is the last term of the stage's `||` and is never
   * reached while Dry Time is up or a film is live.
   *
   * With Pool Depth up the solve may run on the next pour: its six kernels are
   * compiled behind the show, asked for on every step until all six answer. A
   * kernel that is not ready when the layer first steps is compiled there and
   * then (`run`), which is right for a check and a hitch on a stage.
   *
   * With Pool Depth at 0 a layer still settling is dropped at once. The stage
   * can be skipped on that very step (no film, no Dry Time), so `stepLayer`'s
   * own reset would never run and the plate would go on drawing a frozen
   * dimple and rim through `fields`; before 47g-3 a regrid cleared that by
   * accident, and now a regrid would carry it. Inert at 0 means no layer at 0.
   */
  protected override carrierWetWanted(p: GpuStepParams): boolean {
    if ((p.layerDepth ?? 0) > 0) {
      if (!this.layerBuilt) {
        let built = true;
        for (const name of LAYER_MG_KERNELS) if (!this.builtPipeline(name, RGBA32)) built = false;
        this.layerBuilt = built;
      }
    } else if (this.layerLive || this.layerDepthM > 0) {
      this.layerLive = false;
      this.layerDepthM = 0;
      this.layerWarm = false;
    }
    return super.carrierWetWanted(p);
  }

  protected override layerWanted(p: GpuStepParams): boolean {
    if (!((p.layerDepth ?? 0) > 0)) return false;
    if (this.layerLive) return true;
    const [soap, alc] = this.driveShares(p, (p.thinGap ?? 0) > 0.5);
    return soap > 0 || alc > 0;
  }

  protected override stepCarrierWet(pass: GPUComputePassEncoder, p: GpuStepParams, thin: boolean): void {
    this.layerThin = thin;
    super.stepCarrierWet(pass, p, thin);
    // When no RM-D/pour film exists, FluidWet skips stepLayer; invoke it here so
    // soap and ethanol pulls still drive the shallow layer (PLAN 47g-7).
    if (!this.oilSpread && (p.layerDepth ?? 0) > 0) {
      const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
      if (seconds > 0) {
        const wet = this.carrierWetLive && this.carrierWet ? this.carrierWet.read : this.blank('r');
        this.stepLayer(pass, p, seconds, thin ? OPEN_RIM : 0, wet);
      }
    }
  }

  protected override stepLayer(pass: GPUComputePassEncoder, p: GpuStepParams, seconds: number, rim: number, wet: GPUTexture): boolean {
    const depthMm = Math.min(LAYER_DEPTH_MAX_MM, p.layerDepth ?? 0);
    const sp = this.oilSpread;
    const [soap, alc] = this.driveShares(p, this.layerThin);
    const hasDrive = soap > 0 || alc > 0;
    if (!(depthMm > 0) || (!sp && !hasDrive && !this.layerLive)) {
      this.layerLive = false;
      this.layerDepthM = 0;
      return false;
    }
    const h0 = depthMm / 1000;
    const mu = Math.max(1000 * thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS), 0.05);
    if (this.oilSpreadLive || hasDrive) {
      if (!this.layerLive || !this.dropLayer || this.dropLayer.size[0] !== this.N) this.restLayer(pass);
      this.layerLive = true;
      this.layerDepthM = h0;
      this.layerSettle = layerSettleSeconds(h0, mu);
    } else if (!this.layerLive || !this.dropLayer) {
      this.layerDepthM = 0;
      return false;
    } else {
      this.layerSettle -= seconds;
      if (this.layerSettle <= 0) {
        this.layerLive = false;
        this.layerDepthM = 0;
        return false;
      }
      this.layerDepthM = h0;
    }
    // Build soap's and ethanol's combined σ drop (tensionDrive, PLAN 42n-1, 47g-7)
    // in soap units; layer.ts multiplies by SOAP_DROP to add it to Π in N/m.
    let driveTex = this.blank('rgba');
    if (hasDrive) {
      if (!this.layerDrive || this.layerDrive.width !== this.N) {
        this.layerDrive?.destroy();
        this.layerDrive = this.disposer.track(this.device.createTexture({
          label: 'layer tension drive', size: [this.N, this.N], format: RGBA32, usage: FIELD_USAGE,
        }));
      }
      const mixTex = this.mix && this.mixLive ? this.mix.read : this.blank('rgba');
      const solvTex = this.solvent && this.solventLive ? this.solvent.read : this.blank('rgba');
      this.run(pass, 'tensionDrive', this.layerDrive, [mixTex, solvTex, this.squeeze.read], this.arg('layer drive', [soap, alc, 0, 0]));
      driveTex = this.layerDrive;
    }
    const dx = this.dishMetres / this.N;
    const kM = (h0 * seconds) / (2 * mu * dx * dx);
    const kG = (WATER_DENSITY * 9.81 * h0 ** 3 * seconds) / (3 * mu * dx * dx);
    /*
      Sub-steps. The film's pull is explicit: enough that its face stays under
      0.16 for the strongest active ΔΠ (0.016 N/m for RM-D and pour films, up
      to SOAP_DROP for soap or ethanol's drop for Alcohol Bursts). The weight
      and the surface's curvature are not a stability matter any more (their
      pressure is solved for the end of the step, below); the sub-steps only
      carry the layer down that pressure, and √kG of them keep the conductance
      H³ they carry it with close to the layer's own as it moves.
    */
    const maxPi = Math.max(
      this.oilSpreadLive ? 0.016 : 0,
      soap * SOAP_DROP,
      alc * (WATER_SIGMA - ETHANOL_SIGMA),
    ) || 0.016;
    const subs = Math.max(1, Math.min(LAYER_MAX_SUBS, Math.ceil(Math.max((kM * maxPi) / 0.16, Math.sqrt(kG)))));
    const keep = this.pourFilm ? Math.exp(-seconds / subs / POUR_FILM_DESORB_SECONDS) : 0;
    const dyeArgs = this.arg('layer dye', [kM / subs, kG / subs, 0, 0, rim, 0, 0, 0]);
    const covArgs = this.arg('layer cov', [kM / subs, kG / subs, keep, 1, rim, 0, 0, 0]);
    const h = this.dropLayer!;
    const head = this.solveLayer(pass, h.read, sp && this.oilSpreadLive ? sp.read : this.blank('rgba'), wet, driveTex, kG, rim);
    for (let s = 0; s < subs; s++) {
      // Every kernel reads the sub-step's old H and film, so all active fields swap together.
      const spTex = sp && this.oilSpreadLive ? sp.read : this.blank('rgba');
      this.run(pass, 'layerMove', this.dye.write, [h.read, spTex, wet, driveTex, head, this.dye.read], dyeArgs);
      this.run(pass, 'layerH', h.write, [h.read, spTex, wet, driveTex, head], dyeArgs);
      if (sp && this.oilSpreadLive) {
        this.run(pass, 'layerMove', sp.write, [h.read, sp.read, wet, driveTex, head, sp.read], covArgs);
        sp.swap();
      }
      this.dye.swap();
      h.swap();
    }
    return true;
  }

  /**
   * The solve's grids for this plate: halved while the size is even and the
   * next is at least 4 across (128 → 4 in six grids, 192 → 6, 1024 → 4 in nine).
   */
  private layerGridsFor(): LayerGrid[] {
    if (this.layerGrids.length && this.layerGrids[0].n === this.N) return this.layerGrids;
    for (const g of this.layerGrids) {
      this.disposer.release(g.coef);
      this.disposer.release(g.st.a);
      this.disposer.release(g.st.b);
    }
    const dx = this.dishMetres / this.N;
    let l2 = WATER_SIGMA / (WATER_DENSITY * 9.81 * dx * dx);
    const grids: LayerGrid[] = [];
    for (let n = this.N, l = 0; ; n /= 2, l2 /= 4, l++) {
      grids.push({
        n,
        l2,
        coef: this.disposer.track(this.device.createTexture({
          label: `layer level ${l} faces`, size: [n, n], format: RGBA32, usage: FIELD_USAGE,
        })),
        st: new PingPong(this.device, this.disposer, [n, n], RGBA32, `layer level ${l}`),
        red: `layer mg ${l} red`,
        black: `layer mg ${l} black`,
      });
      if (n % 2 !== 0 || n / 2 < 4) break;
    }
    this.layerGrids = grids;
    this.layerWarm = false;
    return grids;
  }

  /** `sweeps` red-black sweeps of one grid (each colour reads the other's fresh values). */
  private sweepLayer(pass: GPUComputePassEncoder, g: LayerGrid, red: GPUBuffer, black: GPUBuffer, sweeps: number): void {
    for (let i = 0; i < sweeps; i++) {
      this.run(pass, 'layerSmooth', g.st.write, [g.st.read, g.coef], red, g.n);
      g.st.swap();
      this.run(pass, 'layerSmooth', g.st.write, [g.st.read, g.coef], black, g.n);
      g.st.swap();
    }
  }

  /**
   * The implicit levelling solve (PLAN 47g-2, the equations in
   * wgsl/fluid/layer.ts): the layer's pressure head at the end of this step,
   * from H as it stands. Answers the finest grid's (u, p, f, g) for the
   * sub-steps to read p from.
   *
   * `h` is the layer's H, `film`, `wet` and `drive` what the face kernels read
   * (which faces are open, and the film and soap/ethanol pulls that lower σ,
   * PLAN 47g-12), `kG` the whole step's.
   */
  private solveLayer(pass: GPUComputePassEncoder, h: GPUTexture, film: GPUTexture, wet: GPUTexture, drive: GPUTexture, kG: number, rim: number): GPUTexture {
    const grids = this.layerGridsFor();
    const last = grids.length - 1;
    const fine = grids[0];
    this.run(pass, 'layerCoef', fine.coef, [h, film, wet, drive], this.arg('layer mg faces', [0, kG, 0, 0, rim, 0, 0, 0]));
    for (let l = 0; l < last; l++) {
      const g = grids[l];
      this.run(pass, 'layerCoarsen', grids[l + 1].coef, [g.coef], this.arg(g.red, [g.n, 0, g.l2, 0]), g.n / 2);
    }
    this.run(pass, 'layerStart', fine.st.write, [h, fine.coef, fine.st.read], this.arg('layer mg start', [fine.n, this.layerWarm ? 0 : 1, fine.l2, 0]));
    fine.st.swap();
    for (let cycle = 0; cycle < LAYER_MG_CYCLES; cycle++) {
      for (let l = 0; l < last; l++) {
        const g = grids[l];
        const red = this.arg(g.red, [g.n, 0, g.l2, 0]);
        this.sweepLayer(pass, g, red, this.arg(g.black, [g.n, 1, g.l2, 0]), LAYER_MG_SWEEPS);
        const c = grids[l + 1];
        this.run(pass, 'layerRestrict', c.st.write, [g.st.read, g.coef], red, c.n);
        c.st.swap();
      }
      const g = grids[last];
      this.sweepLayer(pass, g, this.arg(g.red, [g.n, 0, g.l2, 0]), this.arg(g.black, [g.n, 1, g.l2, 0]), LAYER_MG_COARSEST_SWEEPS);
      for (let l = last - 1; l >= 0; l--) {
        const f = grids[l];
        const red = this.arg(f.red, [f.n, 0, f.l2, 0]);
        this.run(pass, 'layerProlong', f.st.write, [f.st.read, f.coef, grids[l + 1].st.read], red, f.n);
        f.st.swap();
        this.sweepLayer(pass, f, red, this.arg(f.black, [f.n, 1, f.l2, 0]), LAYER_MG_SWEEPS);
      }
    }
    this.layerWarm = true;
    return fine.st.read;
  }

  /**
   * Lay a pour's surfactant film (super, widened past the heap) and add the
   * pour's own volume to the pool as a rounded cap (PLAN 47g-17). Oil and
   * ferrofluid keep their own immiscible layers and are not added to the pool.
   */
  override layPourSurface(
    x: number, y: number, radius: number, take: number, what: Partial<LiquidBehaviour>,
    pool?: number, depthMm?: number,
  ): void {
    super.layPourSurface(x, y, radius, take, what, pool, depthMm);
    const vol = pool ?? take;
    if (!(radius > 0) || !(vol > 0)) return;
    if (what.interfacial !== undefined || (what.magnetic ?? 0) > 0) return;
    const mm = Math.min(LAYER_DEPTH_MAX_MM, depthMm ?? this.layerDepthM * 1000);
    if (!(mm > 0)) return;
    this.addLayerCap(x, y, radius, vol, mm / 1000);
  }

  /**
   * Add a pour's volume to `dropLayer` as `peak * max(0, 1 - d²)` in units of
   * H = h / h₀, uncapped so a heavy stream on a shallow pool stands as tall as
   * its volume demands. Makes the layer at rest first when none exists yet
   * (for example syrup or water, which lay no film).
   */
  private addLayerCap(x: number, y: number, radius: number, peak: number, h0: number): void {
    const enc = this.device.createCommandEncoder({ label: 'pour layer' });
    const pass = enc.beginComputePass({ label: 'pour layer' });
    this.simF[0] = this.N;
    this.simF[1] = this.L;
    this.simWrite();
    const settle = layerSettleSeconds(h0, Math.max(1000 * thinGapViscosity(THIN_GAP_THICKNESS), 0.05));
    if (!this.layerLive || !this.dropLayer || this.dropLayer.size[0] !== this.N) {
      this.restLayer(pass);
      this.layerLive = true;
      this.layerSettle = settle;
    } else {
      this.layerSettle = Math.max(this.layerSettle, settle);
    }
    this.layerDepthM = h0;
    this.layerWarm = false;
    const h = this.dropLayer!;
    const reads = this.layerReads;
    reads[0] = h.read;
    this.run(pass, 'layerSplat', h.write, reads, this.arg4('layer splat', x, y, radius, peak));
    reads.length = 0;
    h.swap();
    pass.end();
    this.submit(enc);
  }

  /** The layer at rest (H = 1 everywhere), made on first use. */
  private restLayer(pass: GPUComputePassEncoder): void {
    if (!this.dropLayer || this.dropLayer.size[0] !== this.N) {
      this.dropLayer = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'marangoni layer');
    }
    for (const t of [this.dropLayer.a, this.dropLayer.b]) this.fill(pass, t, [1, 0, 0, 0], this.N);
    this.layerWarm = false;
  }

  /**
   * Lay a known layer thickness H = h / h₀ (`N × N`, clamped ≥ 0) and resting
   * pool depth `depthMm` (0 disables the layer). Used by `scripts/layerdepth.mjs`
   * to test depth and Snell refraction against an exact height profile (PLAN 47g-4).
   */
  setLayer(fill: number | Float32Array | ((x: number, y: number, n: number) => number), depthMm: number): void {
    const mm = Math.max(0, Math.min(LAYER_DEPTH_MAX_MM, Number.isFinite(depthMm) ? depthMm : 0));
    if (mm <= 0) {
      this.layerLive = false;
      this.layerDepthM = 0;
      this.reads.wroteOne();
      return;
    }
    if (!this.dropLayer || this.dropLayer.size[0] !== this.N) {
      this.dropLayer = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'marangoni layer');
    }
    const n = this.N;
    const data = new Float32Array(n * n);
    if (fill instanceof Float32Array) {
      if (fill.length !== n * n) throw new Error(`setLayer: expected ${n * n} floats, got ${fill.length}`);
      for (let k = 0; k < n * n; k++) data[k] = quantLayerH(fill[k]);
    } else if (typeof fill === 'number') {
      data.fill(quantLayerH(Number.isFinite(fill) ? fill : 1));
    } else {
      for (let j = 0; j < n; j++) {
        const y = (j + 0.5) / n;
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) / n;
          data[j * n + i] = quantLayerH(fill(x, y, n));
        }
      }
    }
    for (const tex of [this.dropLayer.a, this.dropLayer.b]) {
      this.device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: n * 4 }, [n, n]);
    }
    this.plateClean = false;
    this.slicedFresh = false;
    this.layerLive = true;
    this.layerDepthM = mm / 1000;
    this.layerSettle = 120;
    this.layerWarm = false;
    this.reads.wroteOne();
  }

  /** Read back the layer's thickness H = h / h₀ (`null` while it has never run). */
  async readLayer(): Promise<{ n: number; data: Float32Array } | null> {
    if (!this.dropLayer) return null;
    return { n: this.N, data: await this.readTexR32(this.dropLayer.read) };
  }

  /**
   * The layer goes with the plate when the grid changes (PLAN 47g-3).
   *
   * A move to another grid (the governor's, a Detail change) handed the dye,
   * the flow and the gap over and left the layer behind: the new solver had no
   * `dropLayer`, so its first step with a film live laid a flat one (H = 1)
   * under dye that still showed the hole the drop had opened, and with no film
   * live it had no layer at all, so the dimple and rim the plate was drawing
   * through (47g-4) went flat in one frame. Measured in the lab, a rippled
   * 1 mm layer moved from 128 to 192 cells read back as nothing
   * (`npm run marangonidrop`, line 7).
   *
   * H is a depth, so it is resampled by area with the same `carryArea` the dye
   * is: each new cell takes the mean of the old cells under it, weighted by
   * the overlap, which keeps the water's volume (mean H) to rounding. With it
   * go the rest depth it was laid at and what is left of its settle clock, so
   * a layer that was levelling goes on levelling for as long as it had left.
   * The solve's head is not carried: it is made again from the carried H on
   * the first step (`layerWarm`), as it is after any other write to H.
   *
   * The film that drives the layer is not this class's to carry: it is
   * `FluidWet`'s, and a pour film's desorption clock is private there. Until
   * it is carried (PLAN 47g-13) a move while a drop is still spreading keeps
   * the hole and the rim it had made and then lets them level under weight
   * and surface tension, where before it erased them. A keep against a lost
   * device (`handOver(at)`, any `at` above 0) copies no layer, as it copies
   * no gap (42a-9b).
   */
  override handOver(at = 0): FieldCarry | null {
    const carry = super.handOver(at);
    const h = this.dropLayer;
    if (!carry || at > 0 || !this.layerLive || !h || !(this.layerDepthM > 0)) return carry;
    const [w, hh] = h.size;
    const t = this.device.createTexture({
      label: 'carried layer', size: [w, hh], format: R32,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    });
    const enc = this.device.createCommandEncoder({ label: 'hand over layer' });
    enc.copyTextureToTexture({ texture: h.read }, { texture: t }, [w, hh]);
    this.submit(enc);
    const layer: LayerCarry = { h: t, depthM: this.layerDepthM, settle: this.layerSettle };
    const destroy = carry.destroy;
    return { ...carry, layer, destroy: () => { destroy(); t.destroy(); } } as FieldCarry;
  }

  /** Lay the carried layer on this grid, then take the rest (super). */
  override takeOver(c: SolverCarry): boolean {
    const carry = c as FieldCarry & { layer?: LayerCarry };
    const l = carry.layer;
    if (l && carry.device === this.device && !this.disposed) {
      this.simF[0] = this.N; this.simF[1] = this.L;
      this.simWrite();
      if (!this.dropLayer || this.dropLayer.size[0] !== this.N) {
        this.dropLayer = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'marangoni layer');
      }
      const enc = this.device.createCommandEncoder({ label: 'take over layer' });
      const pass = enc.beginComputePass({ label: 'take over layer' });
      for (let i = 0; i < 2; i++) {
        this.run(pass, 'carryArea', this.dropLayer.write, [l.h], this.arg('carry layer', [carry.n, this.N, 0, 0]));
        this.dropLayer.swap();
      }
      pass.end();
      this.submit(enc);
      this.layerLive = true;
      this.layerDepthM = l.depthM;
      this.layerSettle = l.settle;
      this.layerWarm = false;
    }
    return super.takeOver(c);
  }

  override clear(): void {
    this.layerLive = false;
    this.layerDepthM = 0;
    this.layerWarm = false;
    super.clear();
  }

  override clearSlice(slice: number): boolean {
    if (slice === 0) {
      this.layerLive = false;
      this.layerDepthM = 0;
      this.layerWarm = false;
    }
    return super.clearSlice(slice);
  }
}
