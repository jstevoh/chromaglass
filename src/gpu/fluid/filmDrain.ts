/**
 * Reynolds film drainage clock for touching oil drops (PLAN 47z-3 / 28k-2).
 *
 * Kept in a layer of its own between `FluidOilDyeCarry` and `WebGPUFluid` so
 * `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`).
 */

import type { GpuStepParams } from '../solverTypes';
import { bindGroup, type PingPong } from '../kit';
import { carrierViscosity, WATER_NU } from '../../lib/turntable';
import { FILM_MU, FILM_PUSH, FILM_RUPTURE_PULL, GAP_METRES, LIQUID_DENSITY, R32, REST_GAP, RGBA32, THIN_GAP_THICKNESS, thinGapViscosity, VEL } from './constants';
import { MIX_CH_MAX_M, MIX_PHASE_CH, mixAcidStep, mixCHPlan, mixPhasePlan, mixRelaxPlan } from './phase';
import { kernel } from '../wgsl/fluid';
import { named } from './behind';
import { filmPopMobility } from './filmPop';
import { FluidOilDyeCarry } from './oilDyeCarry';
import { MIX_POURS_MOST, pourHole, poursOil } from './mixPour';

/**
 * Dimensionless Reynolds/Chesters drainage geometry factor (R_film / h_crit)^2
 * bridging (mu R^2) / (gap sigma) to macroscopic surfactant-stabilised film
 * drainage times (matching `DRAINAGE_FILM_FACTOR` in `src/lib/bubbles.ts`).
 */
export const FILM_DRAIN_FACTOR = 7200;

/** Seconds over which separated open water heals its drainage clock back to 0. */
export const FILM_HEAL_SECONDS = 1.5;

/**
 * Film Hold's four kernels, started together: the clock carried and wound on
 * (`filmDrainAdvect`, `filmDrainStep`), its potential in the oil's phase
 * field (`mixFilmMu`) and its push on the flow (`mixFilm`).
 *
 * They were in the opening of every look with oil and Film Hold up, so the
 * show waited for them: `npm run openingtime -- --bar` on main ac67618
 * (software WebGPU, 2026-12-25) had Classic ask for 76 pipelines before its
 * first step against the owner's bar of 52 (53-12d-4). The film they hold is
 * the water draining from between two drops, which takes the drops coming
 * within a few cells of each other and then the best part of a second: a
 * step without them is a step in which no film has drained yet, and the
 * clock starts from nought when they are in, as it does for any two drops
 * that have just met. All four or none: the clock alone would drain films
 * nothing was holding, and the push alone would hold them for ever.
 *
 * On the open thin gap and in a bottle the push is laid with the oil's own
 * pull, on the edge itself (`filmPush`, wgsl/fluid/capFace.ts), so there it
 * starts with that pull (`CAP_BUILDS`, behind.ts). A clock not yet running
 * reads nought, which is a film still whole: the drops are held.
 *
 * They are the very first built behind the show (`prepareShow`,
 * `startsFirst`), ahead of the levelling and the slump, because two drops
 * that join in the meantime do not come apart again: four kernels on two
 * lanes at 70 ms each are in within some ten steps on a Mac.
 */
export const FILM_BUILDS = named([['filmDrainAdvect', R32], ['filmDrainStep', R32], ['mixFilmMu', R32], ['mixFilm', VEL]]);

/**
 * The kernel that gives a pour's volume to the oil it lands in (`mixPour`),
 * waited for the same way. Only a pour asks for it, and no look pours on its
 * first step (Classic asked for it in the opening and not once in the forty
 * steps after, 53-12d-4b). A pour made before it is built is not lost: it
 * stays on the list (`mixPours`) and lands on the step that finds it built.
 */
const POUR_BUILDS = named([['mixPour', RGBA32]]);

export class FluidFilmDrain extends FluidOilDyeCarry {
  private readonly relaxNums = new Float64Array(3);
  private oilSubBuf: GPUBuffer | null = null;
  /** Volume poured since the last step, for the oil it landed in (mixPour.ts): eight numbers each, `mixPour`'s two vectors. */
  private readonly pourNums = new Float32Array(8 * MIX_POURS_MOST);
  private mixPours?: number;
  private pourBuf?: GPUBuffer;
  private readonly holeNums = new Float64Array(2);

  /** A pour with volume is kept for the mix's next step, once every body it lays is down (mixPour.ts). */
  override pour(...a: Parameters<FluidOilDyeCarry['pour']>): void {
    super.pour(...a);
    const [x, y, radius, take, , volume = true, what] = a;
    if (!volume || !this.hsPour || !(radius > 0) || !(take > 0)) return;
    // The first drop of oil on a bare plate is poured a moment before its body makes the mix live: kept, alone.
    const oil = poursOil(what);
    if (!this.mixLive) this.mixPours = undefined;
    const k = this.mixPours ?? 0;
    if (!(this.mixLive || oil) || k >= MIX_POURS_MOST) return;
    const [hole, cut] = oil ? [0, 0] : pourHole(radius, take, this.N, this.holeNums);
    this.pourNums.set([x, y, radius, take, hole, cut, 0, 0], 8 * k);
    this.mixPours = k + 1;
  }

  protected override resetClearFlags(): void {
    super.resetClearFlags();
    this.mixPours = undefined;
  }

  /** Give each pour's volume the oil of the cells it went into, and open a water drop's hole, before the carry. */
  private stepMixPours(pass: GPUComputePassEncoder, m: PingPong): void {
    const pipe = this.pipeline('mixPour', m.format);
    if (pipe) {
      const buf = (this.pourBuf ??= this.disposer.track(this.device.createBuffer({ label: 'mix pours', size: this.pourNums.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })));
      this.device.queue.writeBuffer(buf, 0, this.pourNums);
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bindGroup(this.device, pipe, [this.sim, this.arg('mix pour', [this.mixPours ?? 0, 0, 0, 0]), m.read, m.write, buf]));
      pass.dispatchWorkgroups(Math.ceil(this.N / 8), Math.ceil(this.N / 8));
      m.swap();
    }
    this.mixPours = undefined;
  }
  private readonly chNums = new Float64Array(3);

  /** Film Hold's clock, behind the show always: it starts when built (`FILM_BUILDS`). */
  static filmDrainBuilds(): [string, GPUTextureFormat[], boolean][] {
    return [
      ['filmDrainAdvect', [R32], false],
      ['filmDrainStep', [R32], false],
    ];
  }

  /** Conservative phase-field and Film Hold chemical-potential pipelines alongside `mixUpdate`. A pour's and Film Hold's start when built (`POUR_BUILDS`, `FILM_BUILDS`). */
  static mixBuilds(open: { mix: boolean; oil: boolean; oilPull: boolean; oilBodies: boolean }, dye: GPUTextureFormat): [string, GPUTextureFormat[], boolean][] {
    return [
      // With Oil Bodies the mix stage runs the booked pair in their place, and
      // the oil's dye after them (oilDyeCarry.ts): one pipeline more, not three.
      ['mixUpdate', [RGBA32], (open.mix || open.oil) && !open.oilBodies],
      ['mixPhase', [RGBA32], open.oilPull && !open.oilBodies],
      ['mixUpdateBooked', [RGBA32], open.oilBodies],
      ['mixPhaseBooked', [RGBA32], open.oilBodies],
      ['dyeWithOil', [dye], open.oilBodies],
      ['mixPour', [RGBA32], false],
      ['mixFilmMu', [R32], false],
      ['mixMu', [RGBA32], open.oilPull && MIX_PHASE_CH > 0],
    ];
  }

  /** Single-step `sub` fallback `[1, 1, 0, 0]` when not running on a planned thin gap. */
  private oilSubFallback(): GPUBuffer {
    if (!this.oilSubBuf) {
      this.oilSubBuf = this.disposer.track(this.device.createBuffer({
        label: 'oil sub fallback',
        size: 16,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }));
      this.device.queue.writeBuffer(this.oilSubBuf, 0, new Float32Array([1, 1, 0, 0]));
    }
    return this.oilSubBuf;
  }

  /** Cached bind group for `mixPhase` (`[sim, args, src, dst, vel, sq, muFilm, sub]`). */
  private mixPhaseGroup(
    pipe: GPUComputePipeline,
    args: GPUBuffer,
    src: GPUTexture,
    dst: GPUTexture,
    vel: GPUTexture,
    sq: GPUTexture,
    muFilm: GPUTexture,
    sub: GPUBuffer,
    book: GPUBuffer | null,
  ): GPUBindGroup {
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'mixPhase'), pipe), args), src);
    at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(at, dst), vel), sq), muFilm);
    at = this.groupAt(at, sub);
    if (!at.group) at.group = bindGroup(this.device, pipe, book ? [this.sim, args, src, dst, vel, sq, muFilm, sub, book] : [this.sim, args, src, dst, vel, sq, muFilm, sub]);
    return at.group;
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

  /** A foam's gas through its films (Foam Coarsening, PLAN 53-21): `FluidFoamGas` in `foamGas.ts` fills this in, one layer up, so this file does not carry it. */
  protected stepFoamGas(_pass: GPUComputePassEncoder, _p: GpuStepParams, _m: PingPong, _sq: GPUTexture, _thin: boolean): void {}

  protected stepFilmDrain(pass: GPUComputePassEncoder, p: GpuStepParams, thin: boolean): void {
    const hold = Math.max(0, p.filmHold ?? 0), oil = Math.max(0, p.oilTension ?? 0);
    if (hold <= 0.001 || oil <= 0.001 || !this.mix || !this.mixLive) {
      if (this.filmDrain && this.filmDrainLive) {
        for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
        this.filmDrainLive = false;
      }
      return;
    }
    if (!this.pipelines.startsBuilt(FILM_BUILDS)) return;
    const fd = this.ensureFilmDrain();
    const nu = thin ? thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) : carrierViscosity(p.visc <= 1 ? 'thin' : 'thick');
    const muClear = LIQUID_DENSITY * nu;
    const lnClear = Math.log(Math.max(nu / WATER_NU, 1e-6));
    const sigma = oil * this.oilSigma;
    const fallbackGap = this.coverGap * GAP_METRES;
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const species = this.gardenLive && this.gardenFresh && this.gardenView && this.readsSpecies ? this.gardenView
      : this.species && this.speciesLive && this.readsSpecies ? this.species.read : this.blank('rgba');
    const pop = Math.max(0, p.filmPop ?? 0);
    // Everything in the drainage time that is one number for the whole plate, so the arguments have room for the glue and the holes.
    const slowness = FILM_DRAIN_FACTOR * hold * muClear / (sigma * filmPopMobility(pop));
    this.run(pass, 'filmDrainStep', fd.write, [fd.read, this.mix.read, this.squeeze.read, this.vel.read, species],
      this.arg('film drain step', [slowness, Math.max(0, p.filmStick ?? 0), fallbackGap, seconds, pop, lnClear, 0, FILM_HEAL_SECONDS]));
    fd.swap();
    this.filmDrainLive = true;
  }

  /** The film clock read back (one number a cell, 0 where no film stands), or null with none on the plate. For checks. */
  async readFilmDrain(): Promise<Float32Array | null> {
    if (!this.filmDrain || !this.filmDrainLive) return null;
    const n = this.N, row = Math.ceil((n * 4) / 256) * 256, label = 'read film drain';
    const buf = this.device.createBuffer({ label, size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label });
    enc.copyTextureToBuffer({ texture: this.filmDrain.read }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0)), out = new Float32Array(n * n);
    buf.destroy();
    for (let j = 0; j < n; j++) out.set(all.subarray(j * row / 4, j * row / 4 + n), j * n);
    return out;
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
    if (this.mixPours && this.pipelines.startsBuilt(POUR_BUILDS)) this.stepMixPours(pass, m);
    if (thin) {
      this.carrySubsteps(pass, 'mixAdvect', m, this.arg('mix advect thin', [+sealed, 0, 0, 0, 0, disp, 1, REST_GAP]), undefined, this.mixArgs(+sealed, disp, this.mixGapPrimed, this.airCarry ? Math.max(0, Math.min(1, p.bubbleClear ?? 1)) : 0));
      this.runMixGapSeen(pass);
    } else {
      this.runPressed(pass, 'mixAdvect', m.write, [m.read, this.velForced], this.arg('mix advect', [0, 0, 0, 0, 0, disp, 1, 0]));
      m.swap();
    }
    // The gap the oil's shares are shares of: mixUpdate and mixPhase move volumes, c·h.
    const sq = thin ? this.squeeze.read : this.blank('r');
    // From here on oil moves by itself, not with the flow that has just carried it and its dye: the
    // book keeps what crosses each face, and the dye is sent after it when the oil is done.
    const book = oil > 0 ? this.openOilBook() : null;
    const relax = mixRelaxPlan(p.magnetSeconds, this.N, this.relaxNums);
    const relaxArgs = relax[0] > 0 ? this.arg('mix relax', [0, 0, 0, 0, 0, 0, 1, relax[1]]) : null;
    for (let k = 0; k < relax[0]; k++) {
      this.runMixUpdate(pass, m, sq, relaxArgs!, book);
    }
    this.stepFilmDrain(pass, p, thin);
    this.stepFoamGas(pass, p, m, sq, thin);
    const acid = mixAcidStep(p.magnetSeconds, this.N, this.dishMetres);
    if (!(oil > 0)) {
      this.run(pass, 'mixUpdate', m.write, [m.read, sq], this.arg('mix update', [0, sp[4], soapRim, acid, sp[5], +sealed]));
      m.swap();
      return;
    }
    const asked = Math.max(0, Math.min(1, p.filmHold ?? 0)), hold = asked > 0 && this.pipelines.startsBuilt(FILM_BUILDS) ? asked : 0;
    const drain = this.drainTex();
    // The hybrid (53-16): a share of today's Cahn-Hilliard step beside Jain's field, for what
    // Jain's flux has no term for: an edge's curvature relaxing (a lumpy drop rounds) and the
    // double well emptying faint oil out of a thin water gap (two drops' tails do not bridge).
    //
    // It runs before Jain's substeps, not after, so every step ends on Jain's profile and the
    // next step's edge pull (mixSmooth, mixForce) reads that profile whatever the frame rate.
    // Run after, the pull read Cahn-Hilliard's own profile instead, in chunks the size of a
    // step, and two drops joined at a pace that moved with the rate: joinpace's 30 against 120
    // read 1.062 (bar 1.05), split half before and half after 1.055, equal-sized substeps at
    // every rate 1.051; run before, 1.032 (12-19, cloud lab; Jain's edge alone 1.046).
    if (MIX_PHASE_CH > 0) {
      const ch = mixCHPlan(p.magnetSeconds, this.N, this.chNums);
      const total = ch[0] * ch[1] * MIX_PHASE_CH;
      // Cut the substeps rather than shrinking each substep's m (53-16c): the
      // Cahn-Hilliard flow integrates the same total M·dt over the same step
      // time, so the hybrid's physics is unchanged while cutting 768² at 60 Hz
      // from 8 to 4 dispatches each of mixMu and mixUpdate (384² from 4 to 2).
      // The explicit fourth-order step is stable up to 0.0147 with OIL_WELL
      // (src/gpu/fluid/constants.ts), so MIX_CH_MAX_M (0.012) bounds every
      // substep: if taking fewer substeps would push m past it, keep more
      // substeps instead. Dividing total over subs also preserves M·dt exactly
      // when ch[0] × MIX_PHASE_CH is not a whole number (at 256² and 60 Hz,
      // 3 × 0.01067 × 0.5 = 0.016 runs as 2 × 0.008 rather than 2 × 0.01067).
      const subs = total > 0
        ? Math.max(Math.ceil(ch[0] * MIX_PHASE_CH - 1e-9), Math.ceil(total / MIX_CH_MAX_M - 1e-9))
        : 0;
      const mSub = subs > 0 ? Math.min(MIX_CH_MAX_M, total / subs) : 0;
      const none = this.arg('none', [0, 0, 0, 0]);
      const upd = this.arg('mix update ch', [mSub, 0, 0, 0, 1, +sealed]);
      for (let k = 0; k < subs; k++) {
        this.run(pass, 'mixMu', m.write, [m.read, drain], none);
        m.swap();
        this.runMixUpdate(pass, m, sq, upd, book);
      }
    }
    let muFilm = this.blank('r');
    if (hold > 0) {
      muFilm = this.scratch();
      this.run(pass, 'mixFilmMu', muFilm, [m.read, drain], this.arg('mix mu', [FILM_MU * hold, 0, 0, 0]));
    }
    const pipe = this.pipeline(book ? 'mixPhaseBooked' : 'mixPhase', m.format);
    if (!pipe) return;
    const pace = mixPhasePlan(p.magnetSeconds, this.N, mixNums, this.dishMetres);
    const vel = thin ? this.ride() : this.velForced;
    const subThin = thin && !!this.carrySub && !!this.carryInd;
    const sub = subThin ? this.carrySub! : this.oilSubFallback();
    const filmStep = hold > 0 ? pace[2] : 0;
    const a0 = this.arg('mix phase', [pace[1], sp[4], soapRim, acid, sp[5], 1, filmStep, pace[0]]);
    const aLater = this.arg('mix phase oil', [pace[1], 0, 0, 0, 1, 0, filmStep, pace[0]]);
    const w = Math.ceil(this.N / 8);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, this.mixPhaseGroup(pipe, a0, m.read, m.write, vel, sq, muFilm, sub, book));
    pass.dispatchWorkgroups(w, w);
    m.swap();
    const pacePairs = Math.floor((Math.max(1, pace[0]) - 1) / 2);
    const gRead = this.mixPhaseGroup(pipe, aLater, m.read, m.write, vel, sq, muFilm, sub, book);
    const gWrite = this.mixPhaseGroup(pipe, aLater, m.write, m.read, vel, sq, muFilm, sub, book);
    if (subThin) {
      for (let k = 0; k < this.pairsNow; k++) {
        pass.setBindGroup(0, gRead);
        if (k < pacePairs) pass.dispatchWorkgroups(w, w);
        else pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * k);
        m.swap();
        pass.setBindGroup(0, gWrite);
        if (k < pacePairs) pass.dispatchWorkgroups(w, w);
        else pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * k);
        m.swap();
      }
    } else {
      for (let k = 0; k < pacePairs; k++) {
        pass.setBindGroup(0, gRead);
        pass.dispatchWorkgroups(w, w);
        m.swap();
        pass.setBindGroup(0, gWrite);
        pass.dispatchWorkgroups(w, w);
        m.swap();
      }
    }
    if (book) this.dyeFollowsOil(pass, m.read, sq, p.magnetSeconds ?? 1 / 60, book);
  }

  /**
   * Film Hold's disjoining push while intact (`A.a.x`), and the post-rupture
   * bridge pull (`A.a.z`) once `filmDrain` reaches rupture (`mixFilm`).
   */
  protected stepMixFilm(pass: GPUComputePassEncoder, mixRead: GPUTexture, smooth: GPUTexture, pull: number, cells: number, hold: number): void {
    if (!this.pipelines.startsBuilt(FILM_BUILDS)) return;
    this.run(pass, 'mixFilm', this.vel.write, [this.vel.read, mixRead, smooth, this.drainTex()],
      this.arg('mix film', [pull * FILM_PUSH * hold, cells, pull * FILM_RUPTURE_PULL, 0]));
    this.vel.swap();
  }
}
