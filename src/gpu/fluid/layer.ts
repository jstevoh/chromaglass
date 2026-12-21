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
 * Why the viscosity floor and the 1 cm scale. μ is the carrier's (thinGapViscosity),
 * floored at 0.05 Pa·s as RM-D's spreading is, so the two read the same on the
 * plate's clock; the settle time is the gravity levelling time of a 1 cm bump,
 * τ = 3 μ R² / (ρ g h₀³), five of them (the bump down to under 1%), held
 * between 2 s and 2 min so a deep layer still levels on screen and a shallow
 * one does not run for ever.
 *
 * Not carried across a regrid: a new grid starts with the layer at rest (PLAN 47g-3).
 */

import { PingPong } from '../kit';
import { R32, PLATE_METRES, THIN_GAP_THICKNESS, thinGapViscosity } from './constants';
import type { GpuStepParams } from '../solverTypes';
import { WATER_DENSITY } from '../wgsl/spikes';
import { FluidWet, POUR_FILM_DESORB_SECONDS } from './wet';

/** Pool Depth's top, in mm: past about 0.7 mm the gravity face cap starts to slow the levelling. */
export const LAYER_DEPTH_MAX_MM = 1;
/** Most sub-steps a step takes for the layer (three dispatches each). */
const LAYER_MAX_SUBS = 32;
/** Length scale of the levelling clock, metres: a bump the size of a poured drop's ring. */
const LAYER_SETTLE_SCALE = 0.01;

/** Seconds the layer keeps levelling after its film is spent, for a resting depth `h0` (m) and viscosity `mu` (Pa·s). */
export function layerSettleSeconds(h0: number, mu: number): number {
  const tau = (3 * mu * LAYER_SETTLE_SCALE ** 2) / (WATER_DENSITY * 9.81 * h0 ** 3);
  return Math.max(2, Math.min(120, 5 * tau));
}

export class FluidLayer extends FluidWet {
  protected dropLayer: PingPong | null = null;
  private layerLive = false;
  private layerSettle = 0;

  protected override layerWanted(p: GpuStepParams): boolean {
    return this.layerLive && (p.layerDepth ?? 0) > 0;
  }

  protected override stepLayer(pass: GPUComputePassEncoder, p: GpuStepParams, seconds: number, rim: number, wet: GPUTexture): boolean {
    const depthMm = Math.min(LAYER_DEPTH_MAX_MM, p.layerDepth ?? 0);
    const sp = this.oilSpread;
    if (!(depthMm > 0) || !sp) {
      this.layerLive = false;
      return false;
    }
    const h0 = depthMm / 1000;
    const mu = Math.max(1000 * thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS), 0.05);
    if (this.oilSpreadLive) {
      if (!this.layerLive || !this.dropLayer || this.dropLayer.size[0] !== this.N) this.restLayer(pass);
      this.layerLive = true;
      this.layerSettle = layerSettleSeconds(h0, mu);
    } else if (!this.layerLive || !this.dropLayer) {
      return false;
    } else {
      this.layerSettle -= seconds;
      if (this.layerSettle <= 0) {
        this.layerLive = false;
        return false;
      }
    }
    const dx = PLATE_METRES / this.N;
    const kM = (h0 * seconds) / (2 * mu * dx * dx);
    const kG = (WATER_DENSITY * 9.81 * h0 ** 3 * seconds) / (3 * mu * dx * dx);
    // Enough sub-steps that the Marangoni face stays under 0.16 for a front's ΔΠ of 0.016 N/m
    // (RM-D's own bound) and gravity's under its cap at a 1.5× rim (1.5³ ≈ 3.4).
    const subs = Math.max(1, Math.min(LAYER_MAX_SUBS, Math.ceil(Math.max((kM * 0.016) / 0.16, (kG * 3.4) / 0.12))));
    const keep = this.pourFilm ? Math.exp(-seconds / subs / POUR_FILM_DESORB_SECONDS) : 0;
    const dyeArgs = this.arg('layer dye', [kM / subs, kG / subs, 0, 0, rim, 0, 0, 0]);
    const covArgs = this.arg('layer cov', [kM / subs, kG / subs, keep, 1, rim, 0, 0, 0]);
    const h = this.dropLayer!;
    for (let s = 0; s < subs; s++) {
      // Every kernel reads the sub-step's old H and film, so all three swap together.
      this.run(pass, 'layerMove', this.dye.write, [h.read, sp.read, wet, this.dye.read], dyeArgs);
      this.run(pass, 'layerH', h.write, [h.read, sp.read, wet], dyeArgs);
      this.run(pass, 'layerMove', sp.write, [h.read, sp.read, wet, sp.read], covArgs);
      this.dye.swap();
      h.swap();
      sp.swap();
    }
    return true;
  }

  /** The layer at rest (H = 1 everywhere), made on first use. */
  private restLayer(pass: GPUComputePassEncoder): void {
    if (!this.dropLayer || this.dropLayer.size[0] !== this.N) {
      this.dropLayer = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'marangoni layer');
    }
    for (const t of [this.dropLayer.a, this.dropLayer.b]) this.fill(pass, t, [1, 0, 0, 0], this.N);
  }

  /** Read back the layer's thickness H = h / h₀ (`null` while it has never run). */
  async readLayer(): Promise<{ n: number; data: Float32Array } | null> {
    if (!this.dropLayer) return null;
    return { n: this.N, data: await this.readTexR32(this.dropLayer.read) };
  }

  override clear(): void {
    this.layerLive = false;
    super.clear();
  }

  override clearSlice(slice: number): boolean {
    if (slice === 0) this.layerLive = false;
    return super.clearSlice(slice);
  }
}
