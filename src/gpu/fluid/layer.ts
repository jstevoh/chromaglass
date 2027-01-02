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
 * surfactant film, 38w-3) or soap/ethanol pulls it (`tensionDrive`), each step
 * moves, in sub-steps, the dye with the layer's volume, the layer itself, and
 * the film with the layer's surface: the layer thins behind the spreading front,
 * piles into a rim ahead of it, and carries its colour out with it.
 *
 * The pool's life is its surface, not a clock (PLAN 47g-21). It used to live on
 * `layerSettleSeconds` (five levelling times of a 1 cm bump on the pool at rest,
 * capped at 120 s) and drop whatever stood on it when the clock ran out: on a
 * 0.1 mm pool a pour's heap still stood 0.377 mm above rest at 120 s and
 * vanished in one frame with all its water. A heap many pools deep spreads as
 * the eighth root of time (Huppert 1982) and has no fixed deadline. Now the
 * layer stays live and handed to the plate (`layerLive`, `layerDepthM`) for as
 * long as it is uneven or off its rest depth:
 * - While undriven and awake, every `LAYER_CHECK_EVERY` steps a small two-pass
 *   GPU reduction (`layerStatsTiles`, `layerStatsFold`) finds mean(H − 1),
 *   max H, min H and any non-finite cell in a 16-byte buffer, read back without
 *   stalling through `ReadbackRing` (kit.ts). On a thin-gap dish (`OPEN_RIM`),
 *   cells at or past the rim are skipped in both the span and the cell count.
 *   Never reads the whole layer back, never awaits in a step, and uses no
 *   indirect dispatch.
 * - Once `max − min ≤ LAYER_QUIET_SPAN` (0.005 pools), the pool goes quiet:
 *   still handed to the plate at the same texture, no longer solved, and
 *   `layerWanted` answers false so it keeps no wet pass alive. If it is also
 *   back at rest (`|mean − 1| ≤ LAYER_REST_EPS`), the layer ends instead.
 * - Turning Pool Depth to 0 ends the layer at once; turning it to another
 *   positive depth while quiet updates `layerDepthM` and keeps the pool drawn.
 * - A pour (`addLayerCap`), a film, a soap or alcohol pull, or `setLayer` wakes
 *   the pool as it stood (never relaid at rest under what arrives) and bumps
 *   `layerWake`. Each readback records the wake count when it was asked; any
 *   answer from before the last wake, an older readback epoch, or a disposed
 *   solver is thrown away.
 *
 * What levels it (PLAN 47g-2). The pressure under the surface is the water's
 * weight and the surface's curvature together, P = H − ℓ² ∇·(w ∇H) with
 * ℓ² = σ / (ρ g Δx²) (water's σ, three cells² at 128 across, nearly seven at 192)
 * and w = clamp((σ − Π − drive) / σ, 0, 1) the share of clean water's tension
 * left after the film and soap/ethanol on each face (PLAN 47g-12), so a ripple
 * a few cells long is flattened mostly by surface tension on clean water and
 * lasts longer under a film. That term is fourth order and no sub-step count
 * the frame can pay holds it explicitly, so each step first solves the
 * levelling implicitly (`solveLayer`: a coupled pair H and P on a multigrid of
 * the layer's own, `LAYER_MG_CYCLES` V-cycles of `LAYER_MG_SWEEPS` red-black
 * sweeps each way, warm-started from the last step's P) and the sub-steps then
 * move water down that solved pressure. The known answer it is held to is a
 * ripple's decay per step, `npm run marangonidrop` line 6.
 *
 * Why the viscosity floor. μ is the carrier's (thinGapViscosity), floored at
 * 0.05 Pa·s as RM-D's spreading is, so the two read the same on the plate's
 * clock.
 *
 * Carried across a regrid (PLAN 47g-3, 47g-21): `handOver` copies H, the rest
 * depth and whether the pool is quiet; `takeOver` resamples H by area onto the
 * new grid, preserving quietness and bumping `layerWake` so any pre-move read
 * is discarded. Because area-averaging a level field stays level, a quiet pool
 * arrives quiet with its depth and water intact without paying to re-measure
 * it. The film that drives the layer is `wet.ts`'s state and is not carried
 * yet (PLAN 47g-13): after a move the layer goes on levelling but is no longer
 * pulled.
 */

import { FIELD_USAGE, PingPong, ReadbackRing, bindGroup, readbackEpoch } from '../kit';
import type { LiquidBehaviour } from '../../types';
import { R32, RGBA32, THIN_GAP_THICKNESS, thinGapViscosity } from './constants';
import type { FieldCarry } from './constants';
import type { GpuStepParams, SolverCarry } from '../solverTypes';
import { WATER_DENSITY } from '../wgsl/spikes';
import { OPEN_RIM } from '../../lib/turntable';
import { ETHANOL_SIGMA, WATER_SIGMA } from '../../lib/alcohol';
import { SOAP_DROP, soapStrength } from './soap';
import { LAYER_H_STEPS, LAYER_KERNELS, LAYER_REDUCE_GROUPS } from '../wgsl/fluid/layer';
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
/** The surface-level reduction's kernels, writing storage buffers (wgsl/fluid/layer.ts, PLAN 47g-21). */
const LAYER_STATS_KERNELS = ['layerStatsTiles', 'layerStatsFold'];
/** Steps between undriven levelness checks: well inside `poolkeep`'s 30-step grace window once level. */
const LAYER_CHECK_EVERY = 8;
/** Lowest-to-highest H span (in pools) at or under which the pool is flat enough to stop solving. */
const LAYER_QUIET_SPAN = 0.005;
/** Distance of mean H from 1 (in pools) at or under which a level pool counts as back at rest and ends. */
const LAYER_REST_EPS = 0.0005;
/** Ring bookkeeping slots (power of two above the 3-slot `ReadbackRing`). */
const LAYER_RING_MASK = 7;

/** What a move to another grid carries of the layer (PLAN 47g-3, 47g-21): H as it stood, its rest depth, and whether it was already quiet. */
interface LayerCarry {
  readonly h: GPUTexture;
  readonly depthM: number;
  readonly quiet: boolean;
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
/** Quantise a depth to `1 / LAYER_H_STEPS` (2^-20, exact in f32 up to 16 pools; PLAN 47g-20). */
function quantLayerH(raw: number): number {
  const v = Number.isFinite(raw) && raw > 0 ? raw : 0;
  return v >= 16 ? v : Math.round(v * LAYER_H_STEPS) / LAYER_H_STEPS;
}

export class FluidLayer extends FluidWet {
  private layerDrive: GPUTexture | null = null;
  private layerQuiet = false;
  private layerWake = 0;
  private layerCheckSteps = 0;
  private layerThin = false;
  /** The levelling solve's grids, finest first; made on the layer's first step at this size. */
  private layerGrids: LayerGrid[] = [];
  /** True while the finest grid's p is the last step's, so the solve starts from it. */
  private layerWarm = false;
  /** True once every kernel of the solve and reduction is compiled (`carrierWetWanted` asks until then). */
  private layerBuilt = false;
  /** Reused one-texture read list for `addLayerCap` so a held pour allocates no array per step. */
  private readonly layerReads: GPUTexture[] = [];
  /** Lazy GPU reduction buffers and ring for measuring lowest, highest and mean H without stalling (PLAN 47g-21). */
  private layerStatsArgs: GPUBuffer | null = null;
  private layerStatsPartials: GPUBuffer | null = null;
  private layerStatsResult: GPUBuffer | null = null;
  private layerStatsRing: ReadbackRing | null = null;
  private readonly layerStatsArgsData = new ArrayBuffer(16);
  private readonly layerStatsArgsF = new Float32Array(this.layerStatsArgsData);
  private readonly layerStatsArgsU = new Uint32Array(this.layerStatsArgsData);
  private readonly layerCheckSeqs = new Float64Array(LAYER_RING_MASK + 1).fill(-1);
  private readonly layerCheckWakes = new Float64Array(LAYER_RING_MASK + 1);
  private layerCheckTaken = -1;
  private layerCheckEpoch = -1;
  private layerStatsView: Float32Array | null = null;
  private layerStatsTileTexA: GPUTexture | null = null;
  private layerStatsTileGroupA: GPUBindGroup | null = null;
  private layerStatsTileTexB: GPUTexture | null = null;
  private layerStatsTileGroupB: GPUBindGroup | null = null;
  private layerStatsFoldGroup: GPUBindGroup | null = null;

  private soapShare(p: GpuStepParams): number {
    if (!this.mix || !this.mixLive) return 0;
    const soap = soapStrength(p.surfactantFlow, this.soapPoured);
    return soap > 0.001 ? soap : 0;
  }

  private alcShare(p: GpuStepParams, thin: boolean): number {
    if (!thin || !this.solvent || !this.solventLive) return 0;
    const alcRaw = Math.max(0, Math.min(ALCOHOL_BURST_MAX, p.alcoholBurst ?? 0));
    return alcRaw > 0.001 ? alcRaw : 0;
  }

  private wakeLayer(): void {
    this.layerQuiet = false;
    this.layerWake++;
    this.layerCheckSteps = 0;
  }

  private dropLayerState(): void {
    this.layerLive = false;
    this.layerDepthM = 0;
    this.layerQuiet = false;
    this.layerWarm = false;
    this.layerWake++;
    this.layerCheckSteps = 0;
  }

  private ensureLayerStats(): ReadbackRing {
    if (!this.layerStatsRing) {
      this.layerStatsArgs = this.disposer.track(this.device.createBuffer({
        label: 'layer stats args', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }));
      this.layerStatsPartials = this.disposer.track(this.device.createBuffer({
        label: 'layer stats partials', size: LAYER_REDUCE_GROUPS * 32, usage: GPUBufferUsage.STORAGE,
      }));
      this.layerStatsResult = this.disposer.track(this.device.createBuffer({
        label: 'layer stats result', size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
      }));
      this.layerStatsRing = new ReadbackRing(this.device, this.disposer, 16, 3, 'layer stats');
    }
    return this.layerStatsRing;
  }

  /** Fold in any landed levelness reading; discard answers from before the last wake, epoch, or dispose. */
  private takeLayerCheck(): void {
    const ring = this.layerStatsRing;
    if (this.disposed || !ring) return;
    const ep = readbackEpoch();
    if (this.layerCheckEpoch !== ep) {
      this.layerCheckEpoch = ep;
      this.layerCheckTaken = ring.landed;
      this.layerCheckSeqs.fill(-1);
      this.layerCheckSteps = 0;
      return;
    }
    const data = ring.latest;
    const landed = ring.landed;
    if (!data || landed === this.layerCheckTaken) return;
    this.layerCheckTaken = landed;
    if (!this.layerLive || this.layerQuiet) return;
    const idx = landed & LAYER_RING_MASK;
    if (this.layerCheckSeqs[idx] !== landed || this.layerCheckWakes[idx] !== this.layerWake) return;
    let view = this.layerStatsView;
    if (!view || view.buffer !== data) {
      view = new Float32Array(data);
      this.layerStatsView = view;
    }
    const meanMinus1 = view[0];
    const hi = view[1];
    const lo = view[2];
    const bad = view[3];
    if (bad !== 0 || !Number.isFinite(meanMinus1) || !Number.isFinite(hi) || !Number.isFinite(lo)) return;
    if (hi - lo <= LAYER_QUIET_SPAN) {
      if (Math.abs(meanMinus1) <= LAYER_REST_EPS) this.dropLayerState();
      else this.layerQuiet = true;
    }
  }

  /** Dispatch the two-pass GPU reduction of H and copy its 16-byte answer into a free ring slot. */
  private askLayerCheck(): boolean {
    if (this.disposed || !this.dropLayer) return false;
    const ring = this.ensureLayerStats();
    const ep = readbackEpoch();
    if (this.layerCheckEpoch !== ep) {
      this.layerCheckEpoch = ep;
      this.layerCheckTaken = ring.landed;
      this.layerCheckSeqs.fill(-1);
    }
    if (!ring.hasFree) return false;
    const tilesPipe = this.pipelines.computePipeline('layerStatsTiles', LAYER_KERNELS.layerStatsTiles);
    const foldPipe = this.pipelines.computePipeline('layerStatsFold', LAYER_KERNELS.layerStatsFold);
    if (!tilesPipe || !foldPipe) return false;
    const h = this.dropLayer.read;
    let tileGroup: GPUBindGroup | null = null;
    if (this.layerStatsTileTexA === h) tileGroup = this.layerStatsTileGroupA;
    else if (this.layerStatsTileTexB === h) tileGroup = this.layerStatsTileGroupB;
    if (!tileGroup) {
      tileGroup = bindGroup(this.device, tilesPipe, [this.layerStatsArgs!, h, this.layerStatsPartials!]);
      if (!this.layerStatsTileTexA || this.layerStatsTileTexA.width !== h.width) {
        this.layerStatsTileTexA = h;
        this.layerStatsTileGroupA = tileGroup;
        this.layerStatsTileTexB = null;
        this.layerStatsTileGroupB = null;
      } else {
        this.layerStatsTileTexB = h;
        this.layerStatsTileGroupB = tileGroup;
      }
    }
    if (!this.layerStatsFoldGroup) {
      this.layerStatsFoldGroup = bindGroup(this.device, foldPipe, [this.layerStatsArgs!, this.layerStatsPartials!, this.layerStatsResult!]);
    }
    this.layerStatsArgsF[0] = this.N;
    this.layerStatsArgsU[1] = LAYER_REDUCE_GROUPS;
    this.layerStatsArgsF[2] = this.layerThin ? OPEN_RIM : 0;
    this.layerStatsArgsF[3] = 0;
    this.device.queue.writeBuffer(this.layerStatsArgs!, 0, this.layerStatsArgsData);
    const enc = this.device.createCommandEncoder({ label: 'layer check' });
    const pass = enc.beginComputePass({ label: 'layer check' });
    pass.setPipeline(tilesPipe);
    pass.setBindGroup(0, tileGroup);
    pass.dispatchWorkgroups(LAYER_REDUCE_GROUPS);
    pass.setPipeline(foldPipe);
    pass.setBindGroup(0, this.layerStatsFoldGroup);
    pass.dispatchWorkgroups(1);
    pass.end();
    const slot = ring.copyFrom(enc, this.layerStatsResult!);
    this.submitRead(enc);
    if (!slot) return false;
    const seq = ring.issued;
    const idx = seq & LAYER_RING_MASK;
    this.layerCheckSeqs[idx] = seq;
    this.layerCheckWakes[idx] = this.layerWake;
    ring.collect(slot);
    return true;
  }

  /**
   * Asked on every step, whether or not the wet stage then runs (fluid.ts), so
   * the things the layer owes a step its stage skips are done here and not in
   * `layerWanted`, which is the last term of the stage's `||` and is never
   * reached while Dry Time is up or a film is live.
   *
   * With Pool Depth up the solve and reduction may run on the next pour: all
   * eight kernels are compiled behind the show, asked for on every step until
   * all answer. A kernel that is not ready when the layer first steps is
   * compiled there and then, which is right for a check and a hitch on a stage.
   *
   * A live pool's rest depth follows Pool Depth even while quiet (no solve runs
   * then), and any landed levelness answer is folded in here before deciding
   * whether the wet stage is wanted, so a quiet pool stops keeping the stage
   * alive on the step after its answer lands.
   *
   * With Pool Depth at 0 any live or quiet layer is dropped at once. The stage
   * can be skipped on that very step (no film, no Dry Time), so `stepLayer`'s
   * own reset would never run and the plate would go on drawing a frozen pool
   * through `fields`. Inert at 0 means no layer at 0.
   */
  protected override carrierWetWanted(p: GpuStepParams): boolean {
    const depthMm = Math.min(LAYER_DEPTH_MAX_MM, p.layerDepth ?? 0);
    if (depthMm > 0) {
      if (!this.layerBuilt) {
        let built = true;
        for (const name of LAYER_MG_KERNELS) if (!this.builtPipeline(name, RGBA32)) built = false;
        for (const name of LAYER_STATS_KERNELS) if (!this.pipelines.builtCompute(name, LAYER_KERNELS[name])) built = false;
        this.layerBuilt = built;
      }
      if (this.layerLive) {
        this.layerDepthM = depthMm / 1000;
        const thin = (p.thinGap ?? 0) > 0.5;
        if (!this.layerQuiet && !this.oilSpreadLive && this.soapShare(p) === 0 && this.alcShare(p, thin) === 0) {
          this.takeLayerCheck();
        }
      }
    } else if (this.layerLive || this.layerDepthM > 0) {
      this.dropLayerState();
    }
    return super.carrierWetWanted(p);
  }

  protected override layerWanted(p: GpuStepParams): boolean {
    if (!((p.layerDepth ?? 0) > 0)) return false;
    if (this.layerLive && !this.layerQuiet) return true;
    const thin = (p.thinGap ?? 0) > 0.5;
    return this.soapShare(p) > 0 || this.alcShare(p, thin) > 0;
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
    const soap = this.soapShare(p);
    const alc = this.alcShare(p, this.layerThin);
    const hasDrive = soap > 0 || alc > 0;
    if (!(depthMm > 0) || (!sp && !hasDrive && !this.layerLive)) {
      this.dropLayerState();
      return false;
    }
    const h0 = depthMm / 1000;
    const mu = Math.max(1000 * thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS), 0.05);
    if (this.oilSpreadLive || hasDrive) {
      if (!this.layerLive || !this.dropLayer || this.dropLayer.size[0] !== this.N) this.restLayer(pass);
      this.layerLive = true;
      this.layerDepthM = h0;
      this.wakeLayer();
    } else if (!this.layerLive || !this.dropLayer) {
      this.layerDepthM = 0;
      return false;
    } else if (this.layerQuiet) {
      this.layerDepthM = h0;
      return false;
    } else {
      this.layerDepthM = h0;
      if (++this.layerCheckSteps >= LAYER_CHECK_EVERY) {
        if (this.askLayerCheck()) this.layerCheckSteps = 0;
      }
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
    if (!this.layerLive || !this.dropLayer || this.dropLayer.size[0] !== this.N) {
      this.restLayer(pass);
      this.layerLive = true;
    }
    this.wakeLayer();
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
      this.dropLayerState();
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
    this.wakeLayer();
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
   * go the rest depth it was laid at and whether it was already quiet, so a
   * quiet pool arrives quiet on the new grid with its depth and water intact
   * (area-averaging a level field leaves it level), while an uneven pool keeps
   * levelling there. The solve's head is not carried: it is made again from the
   * carried H on the first step (`layerWarm`), as it is after any other write
   * to H.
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
    const layer: LayerCarry = { h: t, depthM: this.layerDepthM, quiet: this.layerQuiet };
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
      this.wakeLayer();
      this.layerQuiet = l.quiet;
      this.layerWarm = false;
    }
    return super.takeOver(c);
  }

  override clear(): void {
    this.dropLayerState();
    super.clear();
  }

  override clearSlice(slice: number): boolean {
    if (slice === 0) this.dropLayerState();
    return super.clearSlice(slice);
  }
}
