/**
 * The passes a step runs, below `step` itself: the projection (Jacobi sweeps and the
 * multigrid V-cycle), the thin gap's projection and its substepped carries, the current and
 * the spun dish's swirl, the ferrofluid's phase passes, the species and the particles. Part of
 * the solver's class chain; the map is at the top of `gpu/fluid.ts`.
 */

import { FIELD_USAGE, PingPong, bindGroup } from '../kit';
import { kernel } from '../wgsl/fluid';
import type { GpuStepParams } from '../solverTypes';
import { stepDisplacement } from '../../lib/detailFlow';
import { WebGPUSlosh } from '../slosh';
import { DISH_GAP_METRES, OPEN_RIM, WATER_NU } from '../../lib/turntable';
import { DYE_FLOOR } from '../../lib/dye';
import { WebGPUParticles } from '../particles';
import { PRESSURE_SWEEPS, MG_CYCLES, MG_SWEEPS, MG_COARSE_SWEEPS, DIV_GROUPS, THIN_GAP_THICKNESS, FERRO_NU, oilLightnessOf, oilNuOf, CARRY_COURANT, CARRY_SUBSTEPS, CARRY_PAIRS, CARRY_CLAMP, DRIFT_MOST, DRIFT_LEAST, BZ_GRID, LIES_GRID, CURRENT_ITERS, SPIN_OIL_LIGHT, LIQUID_FALL, LIFT_SWEEPS, SEAL_KERNEL_NAMES, STIR_KERNEL_NAMES, PLATE_METRES, REST_GAP, REST_GAP_METRES, GAP_METRES, NU_REF, DYE_LAYER, thinGapViscosity, R32, RG32, VEL, AIR_DISP_LEAST, HOLD_APART_FINE, HOLD_APART_WIDER, OIL_CELLS, oilBodyLn } from './constants';
import { FluidFields } from './fields';
import { capSpreadFor } from '../wgsl/fluid/capFace';
import { THREAD_PULL } from '../wgsl/fluid/capillary';

// The spread for an S (capSpreadFor), called once in capFaces for both laws so droplaw's control nulls both.
function spreadOf(S: number): number { return capSpreadFor(S); }
import type { SlumpPlan } from './slump';
import { WARM_GROUPS } from '../wgsl/thinWarm';
import { PLATE_BOIL_WGSL } from '../wgsl/lampBoil';
import { HAND_RADIUS, seedBoilSites } from '../lampBoil';
import { SoapFilmPlate, SOAP_PLATE_DX, soapLean } from '../soapFilmPlate';
import { TankPlate } from '../tankPlate';
import { FaradayPlate } from '../faraday';
import { GlowPlate, GLOW_SHEAR, GLOW_RECHARGE } from '../glow';
import { SOAP_FRAME_SPAN } from '../soapFrame';
import { GARDEN_RATE, GARDEN_TEAR_PA, gardenWater } from '../../lib/garden';

/**
 * How much of the plate the air's cover has to change in a step (a bubble of
 * radius 0.018 of the plate landing whole or popping) for the thin solve to
 * spend twice its V-cycles on that step and the next (PLAN 15g-8d).
 */
const AIR_SETTLE_COVER = 1e-3;

export class FluidPasses extends FluidFields {
  /** Steps left on which the thin solve runs twice its V-cycles, after a bubble landed or popped (AIR_SETTLE_COVER). */
  private airSettle = 0;
  /** What each cell with air in it divides its amounts among this substep (airGive), made by the first carry that sees the air. */
  private airGiveTex: GPUTexture | null = null;
  /** And the share of a cell each of its faces brings in this substep (airGive's second output). */
  private airInTex: GPUTexture | null = null;
  /** Whether the amounts' carries take the air's room this step (set in `step`, PLAN 15g-8b). */
  protected airCarry = false;
  /** The oil's σκ, c̃ and rim Φ a cell for the thin solve's faces (PLAN 38e-2b, wgsl/fluid/capFace.ts), and whether this step wrote it. */
  private capK: GPUTexture | null = null;
  private capS: GPUTexture | null = null;
  // The faces' two fields, this step's and last step's (the step's history, capFace.ts's STEP_WGSL), and which is last's.
  private capKs: GPUTexture[] = [];
  // Each cell's σκ, this step's and last step's (capCurve writes one, reads the other).
  private capHs: GPUTexture[] = [];
  private capLast = 0;
  // Whether the step before this one laid the pull at the faces, so last step's field is this one's history.
  private capHist = false;
  private capFLive = false;
  /** airPair's answers, kept so a step allocates nothing for them: the air's four, or four blanks. */
  private readonly airTex: GPUTexture[] = [];
  private readonly noAirTex: GPUTexture[] = [];
  /** The planned substeps' arguments with the air (airArgs), and their buffers' names, made once. */
  private readonly airArgBufs: GPUBuffer[] = [];
  private readonly airArgNames = Array.from({ length: 1 + 2 * CARRY_PAIRS }, (_, i) => `body advect thin @${i}`);

  /**
   * A carry on a thin gap through the solve's own faces (THIN_FACE in
   * wgsl/fluid.ts), in one pass: runPressed's bindings with the solve's faces
   * (hsFlow, PLAN 18a-8) in place of the pressure, then the gap and the mobility.
   */
  protected runThinFaced(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, src: GPUTexture, args: GPUBuffer): void {
    // bodyAdvectThin carries amounts, so while there is air it takes it (airLiquid in wgsl/fluid.ts, PLAN 15g-8b);
    // until its Air kernel is built, the plain carry, which keeps every amount too.
    const airPipe = name === 'bodyAdvectThin' && this.airCarry ? this.pipeline('bodyAdvectThinAir', dst.format) : null;
    const pipe = airPipe ?? this.pipeline(name, dst.format);
    if (!pipe) return;
    const ride = this.ride();
    const air = airPipe ? this.airPair() : null;
    if (air) this.airGive(pass, false, args);
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'thin faced'), pipe), dst), src), args), this.squeeze.read);
    if (air) at = this.groupAt(at, air[0]);
    const last = this.groupAt(at, ride);
    let group = last.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, src, ride, dst, this.hsFlow!, this.squeeze.read, this.hsMob!, ...(air ?? [])]);
      last.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /**
   * The step's air before and after it and what each cell with air in it
   * divides its amounts among this substep (airGive), for the carries of
   * amounts (airLiquid in wgsl/fluid.ts); blanks, so no air, on a plate that
   * has never had a bubble. The same array each call, its first the step's
   * air before it, which names the pair (the other is its twin).
   */
  protected airPair(): GPUTexture[] {
    if (!this.air) {
      if (!this.noAirTex.length) this.noAirTex.push(this.blank('rgba'), this.blank('rgba'), this.blank('r'), this.blank('rgba'));
      return this.noAirTex;
    }
    if (!this.airGiveTex || !this.airInTex) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      this.airGiveTex = this.disposer.track(this.device.createTexture({ label: 'air give', size: [this.N, this.N], format: R32, usage }));
      this.airInTex = this.disposer.track(this.device.createTexture({ label: 'air in', size: [this.N, this.N], format: 'rgba32float', usage }));
    }
    const t = this.airTex;
    t[0] = this.air.prev; t[1] = this.air.field; t[2] = this.airGiveTex; t[3] = this.airInTex;
    return t;
  }

  /** Free the air pair and its scratch targets after a quiet minute; clear bind-group caches so stale targets are never reused. */
  protected dropAir(): void {
    this.air?.dispose();
    this.air = null;
    if (this.airGiveTex) { this.disposer.release(this.airGiveTex); this.airGiveTex = null; }
    if (this.airInTex) { this.disposer.release(this.airInTex); this.airInTex = null; }
    this.airTex.length = 0;
    this.airPush = 0;
    this.airCover = 0;
    this.airCoverPrev = 0;
    this.airQuietSeconds = 0;
    this.groups.clear();
    this.groupRoot = { kids: new Map() };
  }

  /**
   * Encode this step's air splat (when live or clearing), update `airPush`/`airCover`,
   * and release the air storage after a quiet minute with neither bubbles nor boil (H2c-8).
   */
  protected stepAir(enc: GPUCommandEncoder, p: GpuStepParams, thin: boolean, disp: number): void {
    if (this.air?.needsSplat) {
      this.air.splat(enc, (label) => this.profiler.renderPass(label));
    }
    const hadAir = thin && this.airPush > 0 && this.airCover > 0;
    const airAny = !!this.air?.any;
    this.airPush = (airAny || hadAir) && disp > AIR_DISP_LEAST ? (p.bubbleClear ?? 1) : 0;
    this.squeezeGain = Math.max(0, Math.min(1, p.platePressure ?? 0.4)) * 2.2;
    this.airCoverPrev = this.airCover;
    this.airCover = this.air ? this.air.coverage : 0;
    if (this.air) {
      if (airAny || hadAir || this.air.needsSplat) {
        this.airQuietSeconds = 0;
      } else {
        this.airQuietSeconds += Math.max(0, p.magnetSeconds ?? 1 / 60);
        if (this.airQuietSeconds >= 60) this.dropAir();
      }
    }
    this.lastDt = p.dt;
  }

  /** Whether both airGive kernels are built (asking builds them): a carry takes the air only then. */
  protected airGiveReady(): boolean {
    return !!this.airGivePipe(true) && !!this.airGivePipe(false);
  }

  private airGivePipe(planned: boolean): GPUComputePipeline | null {
    const name = planned ? 'airGiveSub' : 'airGiveThin';
    // Prebuilt with the thin gap's kernels (THIN_GAP_KERNELS), under the same key.
    return this.pipelines.computePipeline(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
  }

  /**
   * Each planned substep's arguments for a carry taking the air: its index
   * (A.a.x, the share of the step done before it is the plan's share times
   * it, decided on the GPU), how much of a cell the air takes, the step's
   * displacement. The first is 0, then each pair's two are 1 + 2k and 2 + 2k.
   */
  protected airArgs(room: number, disp: number): GPUBuffer[] {
    const v = this.argScratch;
    for (let i = 0; i < this.airArgNames.length; i++) {
      v[0] = i; v[1] = room; v[2] = 0; v[3] = 0; v[4] = 0; v[5] = disp; v[6] = 1; v[7] = REST_GAP;
      this.airArgBufs[i] = this.argWrite(this.airArgNames[i]);
    }
    return this.airArgBufs;
  }

  /**
   * airGive for the carry about to run with `args`, while there is air to
   * carry round (airCarry): the planned substeps' through the same indirect
   * dispatch as the carry (`indirect` its offset), the hand's sixths whole.
   * With no air the carries read a liquid of 1 and never look at it.
   */
  private airGive(pass: GPUComputePassEncoder, planned: boolean, args: GPUBuffer, indirect?: number): void {
    if (!this.airCarry || !this.air) return;
    const pipe = this.airGivePipe(planned);
    if (!pipe) return;
    const air = this.airPair();
    const ride = this.ride();
    const at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air give'), pipe), args), ride), this.squeeze.read);
    const last = this.groupAt(at, air[0]);
    let group = last.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ride, air[2], planned ? this.carryFaces! : this.hsFlow!, ...(planned ? [this.carrySub!] : []), this.squeeze.read, this.hsMob!, air[0], air[1], air[3]]);
      last.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    if (indirect === undefined) {
      const w = Math.ceil(this.N / 8);
      pass.dispatchWorkgroups(w, w);
    } else {
      pass.dispatchWorkgroupsIndirect(this.carryInd!, indirect);
    }
  }

  /** The ferrofluid's carry velocity on a thin gap (phaseVelocity), or the mixture's off it. */
  private phaseVel(thin = true): GPUTexture { return thin && this.phaseVelT ? this.phaseVelT : this.ride(); }

  /**
   * phaseAdvect: runPressed's bindings, then the gap, the gap the phase last
   * saw, and the thin solve's faces (hsFlow, PLAN 18a-8) and mobility (a stand-in for each until
   * Thin Gap has run: the kernel reads them only under it).
   */
  protected runPhaseAdvect(pass: GPUComputePassEncoder, args: GPUBuffer): void {
    const pipe = this.pipeline('phaseAdvect', this.phase.write.format);
    if (!pipe) return;
    const thin = !!this.hsP && !!this.hsMob;
    /*
      The ferrofluid's own velocity only on a step that wrote it: hsP and
      hsMob outlive Thin Gap, so keyed off them alone, a plate whose Thin Gap
      was switched off kept carrying the ferrofluid on the last thin step's
      phaseVelT, frozen (a dragged drop, magnet off, slid on 0.0425 of the
      plate in 120 steps and smeared to no half-full cell; PLAN 29c-8).
    */
    const ride = this.phaseVel(thin && this.thinLive);
    const key = `phaseAdvect:${this.phase.read.label}:${this.squeeze.read.label}:${args.label}:${thin}:${ride.label}`;
    let group = this.groups.get(key);
    if (!group) {
      const gap = this.ensurePhaseGap();
      group = bindGroup(this.device, pipe, [this.sim, args, this.phase.read, ride, this.phase.write, this.press, this.squeeze.read, gap,
        thin ? this.hsFlow! : gap, thin ? this.hsMob! : gap, this.ensureStand()]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /**
   * phaseCompress: run's bindings, then the phase's substep plan (phasePlan's
   * psub: 1/m and m), for the substeps the step's carry ran, which the
   * step's deficit at each face is summed over.
   */
  protected runPhaseCompress(pass: GPUComputePassEncoder, stand: GPUTexture, args: GPUBuffer): void {
    const pipe = this.pipeline('phaseCompress', this.phase.write.format);
    if (!pipe) return;
    const reads = [this.phase.read, this.phaseBlurT!, this.phaseVel(), this.squeeze.read, stand];
    const key = `phaseCompress:${this.phase.write.label}:${reads.map((r) => r.label).join(',')}:${args.label}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...reads, this.phase.write, this.phaseSub!]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /**
   * The ferrofluid carried as a volume on a thin gap: phasePlan picks the
   * substeps from the colour's plan this step (planCarry, run in the advect
   * dye stage before this), at least `least`, and each is phaseAdvectPlan from
   * the read field to the write and phaseGridPlan back, dispatched
   * indirectly, so one not needed runs no workgroups and the phase ends in
   * the read field whatever the count.
   */
  protected runPhasePlanned(pass: GPUComputePassEncoder, least: number, disp: number, stand: GPUTexture): void {
    const plan = this.pipeline('phasePlan', R32);
    const adv = this.pipeline('phaseAdvectPlan', this.phase.write.format);
    const grid = this.pipeline('phaseGridPlan', this.phase.write.format);
    if (!plan || !adv || !grid) return;
    const w = Math.ceil(this.N / 8);
    const planArgs = this.arg('phase plan', [least, CARRY_SUBSTEPS, w, 0]);
    let group = this.groups.get(`phasePlan:${planArgs.label}`);
    if (!group) {
      group = bindGroup(this.device, plan, [this.sim, planArgs, this.carrySub!, this.phaseInd!, this.phaseSub!]);
      this.groups.set(`phasePlan:${planArgs.label}`, group);
    }
    pass.setPipeline(plan);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(1);
    const gap = this.ensurePhaseGap();
    const there = this.phase.read, back = this.phase.write, ride = this.phaseVel();
    for (let j = 0; j < CARRY_SUBSTEPS; j++) {
      const a = this.arg(this.nameOf('phase advect plan ', j), [1, j, 0, REST_GAP, 0, disp, 1, 0]);
      const ka = `phaseAdvectPlan:${there.label}:${this.squeeze.read.label}:${a.label}:${stand.label}:${ride.label}`;
      let ga = this.groups.get(ka);
      if (!ga) {
        ga = bindGroup(this.device, adv, [this.sim, a, there, ride, back, this.press, this.squeeze.read, gap, this.hsFlow!, this.hsMob!, stand, this.phaseSub!]);
        this.groups.set(ka, ga);
      }
      pass.setPipeline(adv);
      pass.setBindGroup(0, ga);
      pass.dispatchWorkgroupsIndirect(this.phaseInd!, 12 * j);
      const g = this.arg4(this.nameOf('phase grid plan ', j), j);
      const kg = `phaseGridPlan:${back.label}:${this.squeeze.read.label}:${g.label}:${stand.label}`;
      let gg = this.groups.get(kg);
      if (!gg) {
        gg = bindGroup(this.device, grid, [this.sim, g, back, there, this.squeeze.read, gap, stand, this.phaseSub!]);
        this.groups.set(kg, gg);
      }
      pass.setPipeline(grid);
      pass.setBindGroup(0, gg);
      pass.dispatchWorkgroupsIndirect(this.phaseInd!, 12 * j);
    }
  }

  /** The gap as the phase has now seen it (phaseGapSeen), every step the phase moves, whichever solver. */
  protected runPhaseGapSeen(pass: GPUComputePassEncoder): void {
    const pipe = this.pipeline('phaseGapSeen', R32);
    if (!pipe) return;
    const key = `phaseGapSeen:${this.squeeze.read.label}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, this.arg('none', [0, 0, 0, 0]), this.squeeze.read, this.ensurePhaseGap()]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
    this.phaseGapPrimed = true;
  }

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
    this.faradayPlate.step(enc, p.magnetSeconds ?? 1 / 60, p.faraday ?? 0, p.faradayHz ?? 0, p.faradayRock ?? 0, this.ride(), travel, p.faraday2 ?? 0, p.faradayHz2 ?? 0);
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

  /**
   * What a step runs in passes of their own before the air is drawn: what
   * the poured liquids do, then the plate's boil. `step` calls this where it
   * called the boil alone.
   */
  protected stepAhead(enc: GPUCommandEncoder, p: GpuStepParams): void {
    this.stepLiquids(enc, p);
    this.stepPlateBoil(enc, p);
  }

  /**
   * What a bottle's liquid does to the plate, once a step, every step it is
   * on the plate (PLAN 15e-1; 14ab-17 is the same fault met again).
   *
   * The soap thins the dye it lies on (`soapThin`) and the liquids push the
   * flow (`liquidForces`: the soap's pull down its own gradient, a thick
   * liquid's drag, a heavy one's slide down a rocked plate, an oil keeping
   * to itself). Both ran inside the fold of the frame's hand-laid deltas
   * (`foldDeltas`: the thinning in `deltaDye`, the forces after `deltaVel`),
   * and a step nothing was laid in has no fold. A force a liquid puts on
   * the liquid round it is there every instant the liquid is, whoever else
   * touches the plate. The app folded on every step by accident: the CPU's
   * copy of the liquids marked the deltas written while it held any, and it
   * held the first pour forever, since it stops being stepped once the GPU
   * has the liquids (liquidPhase.ts, gpuNative). A Clear empties that copy
   * and nothing fills it again, so a liquid poured after a Clear was carried
   * and drawn and did nothing until a hand, a kick or a bubble wrote a
   * delta. Measured on a 64² plate rocked for six steps, a heavy drop and a
   * soap's (`npm run liquidpush`): with no fold the slide under the heavy
   * drop was 0 and the soap thinned no dye, where one fold a step gave
   * 3.4e-2 and 8.3%; and with two folds a step (a frame that also read the
   * plate back, pullStateFromGpu) 1.86 and 1.92 times that.
   *
   * Here, first in the step and in this order, they meet the plate exactly
   * as one fold before the step left it for them, so a show that did fold
   * every step sees the same arithmetic. On a thin gap only the drags are
   * left here (liquidForces says why); the heavy liquid's weight is
   * `driveLiquids`, after the gap keeps its flow. The thinning being an
   * erasure and not a push is 15e-5.
   *
   * Nothing runs on a plate no bottle was poured on (`liquidsLive`).
   */
  protected stepLiquids(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!this.liquidsLive) return;
    // Real step seconds (PLAN 15e-2), not Speed's S.dt, so a bottle's thinning and drags match per-second physics.
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const pass = enc.beginComputePass({ label: 'liquids', timestampWrites: this.profiler.pass('liquids') });
    this.run(pass, 'soapThin', this.dye.write, [this.dye.read, this.liquids0.read], this.arg('soap thin', [seconds, 0, 0, 0]));
    this.dye.swap();
    this.run(pass, 'liquidForces', this.vel.write, [this.vel.read, this.liquids0.read, this.liquids1.read], this.arg('liquid forces', [1.1, this.thinLive ? 1 : 0, 2.6, 0.9, 3.0, 0.9, 0.22, seconds]));
    this.vel.swap();
    pass.end();
  }

  /**
   * A heavy liquid's weight down a rocked thin gap, as the thin solve's
   * drive (PLAN 15e-10; the kernel, liquidDrive, says the physics). `step`
   * calls it after 'thin gap keep', while a bottle has been poured.
   *
   * It went in with the other liquids' pushes before the keep, so the gap
   * read it as flow the liquid already had, which its drag takes within the
   * step: on a 64² plate rocked 0.5 for six steps (`npm run liquidpush`) the
   * slide under a heavy drop was −9.4e-4 beside a flow of 0.53, two
   * thousandths of it and against the rock's way, where the open plate's was
   * 3.4e-2. So on the plate every look uses, a syrup or a glycerine did not
   * slide down a rocked plate at all. Here it is a weight: LIQUID_FALL at
   * the cover's gap (h², as the oil's lift and the colour's weight carry
   * it), times the tilt and Plate Rock's gain, turned into the flow's
   * per-step speed as the breath's is.
   */
  protected driveLiquids(pass: GPUComputePassEncoder, p: GpuStepParams, disp: number): void {
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    // The cover's gap over the rest gap, squared (cover.ts coverH2, a class above this one): Darcy's h².
    const k = LIQUID_FALL * (this.coverGap / REST_GAP) ** 2 * (p.rockGain ?? 1) * seconds / (PLATE_METRES * Math.max(disp, 1e-9));
    const oil = this.mix && this.mixLive && (p.oilTension ?? 0) > 0.001 ? this.mix.read : this.blank('rgba');
    this.run(pass, 'liquidDrive', this.vel.write, [this.vel.read, this.liquids0.read, this.liquids1.read, oil], this.arg('liquid drive', [k * p.rockX, k * p.rockY, 0, 0]));
    this.vel.swap();
  }

  /**
   * Step the plate's thermal and two-phase boil model (PLAN §36e-2, PLATE_BOIL_WGSL)
   * when the Heat dial is up or cooling down after it was turned off. At Heat = 0
   * (every look's default), nothing here allocates or runs. Runs before `air.splat`
   * so the step's steam coverage is merged in the single `air.splat` render pass.
   */
  protected stepPlateBoil(enc: GPUCommandEncoder, p: GpuStepParams): void {
    const heat = Math.max(0, Math.min(1, Number.isFinite(p.heat) ? (p.heat as number) : 0));
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    if (heat > 1e-4) this.boilTail = 30;
    else if (this.boilTail > 0) this.boilTail = Math.max(0, this.boilTail - seconds);
    const want = heat > 1e-4 || this.boilTail > 0;
    if (!want) {
      if (this.boilLive) {
        this.boilLive = false;
        this.air?.setBoilAlpha(null);
      }
      return;
    }

    const disp = stepDisplacement(p.dt, p.advection, this.N);
    const thin = this.thinLive;

    if (!this.boilAlpha) {
      this.boilAlpha = new PingPong(this.device, this.disposer, [this.N, this.N], RG32, 'boil alpha');
      this.boilFresh = true;
      const { dTnuc } = seedBoilSites({ n: this.N, width: PLATE_METRES });
      this.boilSites = this.disposer.track(this.device.createBuffer({
        label: 'boil sites',
        size: dTnuc.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }));
      this.device.queue.writeBuffer(this.boilSites, 0, dTnuc.buffer, dTnuc.byteOffset, dTnuc.byteLength);
      this.boilUni = this.disposer.track(this.device.createBuffer({
        label: 'boil uniforms',
        size: 112,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }));
    }
    this.ensureThinGap();
    const pipe = this.pipelines.computePipeline('plateBoilStep', PLATE_BOIL_WGSL);
    if (!pipe) return;

    const upright = Math.max(0, Math.min(1, p.plateUpright ?? 0));
    const gx = p.gravityX ?? 0, gy = p.gravityY ?? -1;
    const gl = Math.hypot(gx, gy) || 1;
    const upX = -upright * gx / gl;
    const upY = -upright * gy / gl;
    const holds = p.boilHolds;
    const holdCount = holds ? Math.min(4, holds.length) : 0;

    const f32 = this.boilUniF;
    const u32 = this.boilUniU;
    f32[0] = this.N;
    f32[1] = seconds;
    f32[2] = disp;
    f32[3] = heat;
    f32[4] = Math.max(0, Math.min(1, p.dimmer ?? 1));
    f32[5] = REST_GAP;
    f32[6] = REST_GAP_METRES;
    f32[7] = PLATE_METRES;
    f32[8] = upX;
    f32[9] = upY;
    u32[10] = holdCount;
    u32[11] = (thin ? 1 : 0) | (this.boilFresh ? 2 : 0);
    this.boilFresh = false;
    for (let i = 0; i < 4; i++) {
      const h = i < holdCount ? holds![i] : null;
      f32[12 + i * 4] = h ? h.x : 0;
      f32[12 + i * 4 + 1] = h ? h.y : 0;
      f32[12 + i * 4 + 2] = h ? (h.radius ?? HAND_RADIUS) : 0;
      f32[12 + i * 4 + 3] = 0;
    }
    this.device.queue.writeBuffer(this.boilUni!, 0, this.boilUniData);

    const key = `plateBoilStep:${this.vel.read.label}:${this.dye.read.label}:${this.squeeze.read.label}:${this.boilAlpha.read.label}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [
        this.boilUni!,
        this.vel.read,
        this.velForced,
        this.dye.read,
        this.squeeze.read,
        this.boilAlpha.read,
        this.boilSites!,
        this.vel.write,
        this.boilAlpha.write,
        this.hsPour!,
      ]);
      this.groups.set(key, group);
    }

    const pass = enc.beginComputePass({ label: 'boil', timestampWrites: this.profiler.pass('boil') });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
    pass.end();

    this.vel.swap();
    this.boilAlpha.swap();
    this.boilLive = true;
    this.airQuietSeconds = 0;
    this.ensureAir().setBoilAlpha(this.boilAlpha.read);
  }

  /**
   * The species' stage (PLAN 18d): its carry in the colour's substeps, unless
   * the colour's carry has taken it along already (`carry` false, PLAN 18d-11a:
   * bodyAdvectPairSub), then the rim. What the flow has carried past the rim has left the dish over
   * it (the open rim, OPEN_RIM, where the thin solve holds the pressure at
   * the air's), so it is taken off the plate there; nothing else takes any
   * away (18d-2: a liquid leaves by being flushed, it does not fade).
   */
  protected stepSpecies(pass: GPUComputePassEncoder, carry = true): void {
    const sp = this.species!;
    if (carry) this.carrySubsteps(pass, 'bodyAdvect', sp, this.arg('species advect thin', [0, 0, 0, 0, 0, this.speciesDisp, 1, REST_GAP]));
    this.run(pass, 'speciesSplat', sp.write, [sp.read, this.squeeze.read], this.arg('species rim', [0, 0, 0, 0, 0, 0, 0, OPEN_RIM]));
    sp.swap();
    if (this.solventLive && this.solvent) this.stepOuzo(pass, this.solvent);
    if (this.gardenLive && this.garden) this.stepGarden(pass, this.garden);
  }

  /**
   * The ouzo's solvent carried with the colour (PLAN 48s), beside the
   * chemistry's carry and by the same call: the colour's arguments and, while
   * there is air, the air's, so the ethanol and the oil cross the same faces
   * in the same substeps as the dye and the species they were poured with,
   * and leave a bubble's hole as those do. Nothing with no ouzo on the plate.
   */
  protected carrySolvent(pass: GPUComputePassEncoder, args: GPUBuffer, argsAt?: GPUBuffer[]): void {
    // And the garden's metal, silicate and precipitate (PLAN 48t), by the same call.
    if (this.gardenLive && this.garden) {
      this.carrySubsteps(pass, 'bodyAdvect', this.garden, args, undefined, argsAt);
      this.gardenCarried = true;
    }
    if (!this.solventLive || !this.solvent) return;
    this.carrySubsteps(pass, 'bodyAdvect', this.solvent, args, undefined, argsAt);
    this.solventCarried = true;
  }
  private solventCarried = false;
  private gardenCarried = false;
  private gardenSteps = 0;

  /**
   * The garden's stage (PLAN 48t; lib/garden.ts, wgsl/fluid/garden.ts), after
   * the species' and only while there is a garden on the plate. Carried here
   * as the species just was where the colour's carry did not take it along;
   * then the reaction (`gardenReact`); then the view the thin solve and the
   * plate are handed in the species' place.
   */
  private stepGarden(pass: GPUComputePassEncoder, g: PingPong): void {
    if (!this.gardenCarried) this.carrySubsteps(pass, 'bodyAdvect', g, this.arg('garden advect thin', [0, 0, 0, 0, 0, this.speciesDisp, 1, REST_GAP]));
    this.gardenCarried = false;
    /*
      The pascals one unit of drag·|u| makes across a cell, for the
      membrane's rupture (gardenReact; lib/garden.ts GARDEN_TEAR_PA): Darcy's
      12μ/h², μ the clear liquid's (ρ 1000 times the step's ν) and h the
      dish's two millimetres (not GAP_METRES, the gap field's own scale,
      thirty-three times that: the first build used it and tore nothing,
      a thousandth of the pressure), times the
      metres a second one unit of the solve's velocity is (its displacement
      a step, speciesDisp, in plates, over the step's seconds) and the
      cell's width.
    */
    const pa = 1000 * 12 * this.gardenNu / (DISH_GAP_METRES * DISH_GAP_METRES) * (this.speciesDisp * PLATE_METRES / Math.max(1e-6, this.gardenSeconds)) * (PLATE_METRES / this.N);
    this.run(pass, 'gardenReact', g.write, [g.read, this.velForced], this.arg('garden react', [this.gardenSeconds * GARDEN_RATE, pa, GARDEN_TEAR_PA, (this.gardenSteps = (this.gardenSteps + 1) % 4096)]));
    g.swap();
    this.writeGardenView(pass);
  }

  /** The species with the garden's precipitate added (`gardenView`), for the thin solve and the plate: after a step and after a pour. */
  protected writeGardenView(pass: GPUComputePassEncoder): void {
    if (!this.garden) return;
    this.gardenView ??= this.disposer.track(this.device.createTexture({ label: 'garden view', size: [this.N, this.N], format: 'rgba32float', usage: FIELD_USAGE }));
    // On the ouzo's view when there is one, so a garden and a cloud on one plate are both drawn (both add to the species, on different channels but the scatter, which they share as two hazes do).
    const species = this.solventLive && this.cloudFresh && this.cloudView ? this.cloudView : this.species && this.speciesLive ? this.species.read : this.blank('rgba');
    this.run(pass, 'gardenView', this.gardenView, [species, this.garden.read], this.arg('none', [0, 0, 0, 0]));
    this.gardenFresh = true;
  }

  /**
   * The ouzo's stage (PLAN 48s; lib/ouzo.ts, wgsl/fluid/ouzo.ts), after the
   * species' and only while there is anise oil on the plate. Where the colour
   * was carried some other way and the species alone (the maze's sixths),
   * the solvent is carried here as the species just was; then the phase
   * change and the rim in one pass (`ouzoCloud`), then the droplets'
   * scattering onto the species for the plate.
   */
  private stepOuzo(pass: GPUComputePassEncoder, v: PingPong): void {
    if (!this.solventCarried) this.carrySubsteps(pass, 'bodyAdvect', v, this.arg('solvent advect thin', [0, 0, 0, 0, 0, this.speciesDisp, 1, REST_GAP]));
    this.solventCarried = false;
    this.run(pass, 'ouzoCloud', v.write, [v.read, this.squeeze.read], this.arg('none', [0, 0, 0, 0]));
    v.swap();
    this.writeCloudView(pass);
  }

  /** The species with the droplets' scattering added (`ouzoView`), for the plate: after a step, and after an Undo has put both fields back. */
  protected writeCloudView(pass: GPUComputePassEncoder): void {
    if (!this.species || !this.solvent) return;
    this.cloudView ??= this.disposer.track(this.device.createTexture({ label: 'cloud view', size: [this.N, this.N], format: 'rgba32float', usage: FIELD_USAGE }));
    this.run(pass, 'ouzoView', this.cloudView, [this.species.read, this.solvent.read], this.arg('none', [0, 0, 0, 0]));
    this.cloudFresh = true;
  }

  /** The heat carried with the liquid on a thin gap (PLAN 38f): h·T and h, made on the first thin step. */
  private heatCarried: PingPong | null = null;

  /**
   * The lamp's heat carried with the liquid on a thin gap (PLAN 38f;
   * heatPack in wgsl/fluid/dye.ts says how and why): packed as amounts,
   * carried in the colour's substeps (planCarry ran in the advect dye stage
   * before this) and put back in the velocity's z.
   *
   * Not while the plate's own boil runs (fluid.ts skips the stage on
   * boilLive): the boil carries its temperature itself (boilAdvect, in
   * float32, weighted by the liquid's heat capacity, wgsl/lampBoil.ts) and
   * keeps a float32 copy beside the half-float z so a 1/60 s step's heating,
   * under one half-float step, is not lost. Carried twice, this round trip
   * moved z off that copy every step, the boil took the half-float again and
   * lost each step's heat: `npm run plateboil -- --part=boil` on Metal went
   * 6/6 → 2/6, the held hand's spot stalling at 52 °C and then cooling
   * 0.93 K/s at 1/60 s steps. One owner for the heat while the boil is on.
   *
   * Carried in the velocity's half-float, whose carry pipeline is built
   * before the show opens. A float32 carry was tried for Metal's lost heat
   * and changed nothing (96.8% kept either way, `npm run heat` line 9) while
   * its pipeline compiled in the frame; the loss was the store's rounding,
   * which heatUnpack now does to the nearest half-float itself.
   */
  protected carryHeat(pass: GPUComputePassEncoder, disp: number, argsAt?: GPUBuffer[]): void {
    const h = this.heatCarried ??= new PingPong(this.device, this.disposer, [this.N, this.N], VEL, 'heat carried');
    const gap = this.arg('heat gap', [REST_GAP, 0, 0, 0]);
    this.hsRun(pass, 'heatPack', `heatPack:${this.vel.read.label}:${h.write.label}:${this.squeeze.read.label}`, gap, [this.vel.read, this.squeeze.read, h.write]);
    h.swap();
    // With the colour's air arguments: a bubble pushes the heat out of its core with the liquid.
    this.carrySubsteps(pass, 'bodyAdvect', h, this.arg('body advect thin', [0, 0, 0, 0, 0, disp, 1, REST_GAP]), undefined, argsAt);
    this.hsRun(pass, 'heatUnpack', `heatUnpack:${this.vel.read.label}:${h.read.label}`, gap, [this.vel.read, h.read, this.vel.write]);
    this.vel.swap();
  }

  protected packView(pass: GPUComputePassEncoder, meniscus = 0): void {
    if (!this.viewTex) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      this.viewTex = this.disposer.track(this.device.createTexture({ label: 'view', size: [this.N, this.N], format: 'rgba32uint', usage }));
    }
    this.blank('r');
    const has = [this.phaseLive, this.mixLive && !!this.mix, this.rxnLive && !!this.rxn, this.liesLive && !!this.lies];
    const film = this.filmLaid > 0 && !!this.film;
    this.run(pass, 'packView', this.viewTex, [
      has[0] ? this.phase.read : this.blankR!,
      has[1] ? this.mix!.read : this.blankRGBA!,
      has[2] ? this.rxn!.read : this.blankRGBA!,
      has[3] ? this.lies!.read : this.blankRGBA!,
      this.squeeze.read,
      film ? this.film!.read : this.blankRGBA!,
      this.oilMeniscus(pass, meniscus, has[1]) ?? this.blankR!,
    ], this.arg('view', [...has.map((h) => (h ? 1 : 0)), BZ_GRID, LIES_GRID, film ? this.film!.size[0] : 1, film ? 1 : 0]));
  }

  /**
   * The oil's column share at its wall, a half-round meniscus half the gap
   * wide (PLAN 47b-7, wgsl/fluid/meniscus.ts says why), for packView to put in
   * the view's oil. Only with the Meniscus dial up and oil on the plate: at 0
   * packView reads the phase field's outline exactly as before.
   */
  protected oilMeniscus(pass: GPUComputePassEncoder, dial: number, oil: boolean): GPUTexture | null {
    if (!(dial > 0.001) || !oil) return null;
    if (!this.meniscusTex) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      this.meniscusTex = this.disposer.track(this.device.createTexture({ label: 'oil meniscus', size: [this.N, this.N], format: R32, usage }));
    }
    this.run(pass, 'oilMeniscus', this.meniscusTex, [this.mix!.read, this.squeeze.read], this.arg('meniscus', [Math.min(1, dial), 0, 0, 0]));
    return this.meniscusTex;
  }

  /**
   * The dye's slump (PLAN 18m, 18m-1a; wgsl/slump.ts), a backward-Euler step
   * in `plan.substeps` substeps: each works out its faces from the plate as
   * it is, sweeps the implicit system `plan.sweeps` times, and moves the dye
   * by the fluxes the sweeps reached. The plan is fluid/slump.ts's.
   */
  protected stepSlump(pass: GPUComputePassEncoder, plan: SlumpPlan, oilMix: GPUTexture): void {
    // A pipeline that failed to build is skipped by a dispatch, and a swap after a
    // skipped apply would hand the plate the other buffer's stale dye: all three, or no slump.
    if (!this.pipeline('slumpFaces', R32) || !this.pipeline('slumpSmooth', R32) || !this.pipeline('slumpApply', this.dye.write.format)) return;
    const { x, faces } = this.ensureSlump();
    const half = Math.ceil(Math.ceil(this.N / 2) / 8), w = Math.ceil(this.N / 8);
    const rates = this.arg('slump rate', [plan.visc, DYE_LAYER, GAP_METRES, 1 / -Math.log(DYE_FLOOR), plan.courant, plan.puddle, 0, 0]);
    const red = this.arg('slump sweep 0', [0, 0, 0, 0]), black = this.arg('slump sweep 1', [1, 0, 0, 0]), last = this.arg('slump sweep last', [1, 1, 0, 0]);
    const none = this.arg('none', [0, 0, 0, 0]);
    /*
      The arrays a dispatch is handed, made once a step and refilled as the
      dye swaps: a group is found by the objects in them (runSlump), so an
      array is only read whole on a group's first use, and one a dispatch
      was garbage (`npm run encode`, PLAN H2c-1).
    */
    const bufs = [faces, x];
    const read = [this.dye.read], laid = [this.dye.read, this.squeeze.read, oilMix], both = [this.dye.read, this.dye.write];
    for (let k = 0; k < plan.substeps; k++) {
      read[0] = laid[0] = both[0] = this.dye.read;
      both[1] = this.dye.write;
      this.runSlump(pass, 'slumpFaces', R32, laid, bufs, rates, w, w);
      for (let s = 0; s < plan.sweeps; s++) {
        this.runSlump(pass, 'slumpSmooth', R32, read, bufs, red, half, w);
        this.runSlump(pass, 'slumpSmooth', R32, read, bufs, s === plan.sweeps - 1 ? last : black, half, w);
      }
      this.runSlump(pass, 'slumpApply', this.dye.write.format, both, bufs, none, w, w);
      this.dye.swap();
    }
  }

  /** A slump dispatch: textures (read, then any written) and then the slump's buffers, its group found by the objects it binds. */
  private runSlump(pass: GPUComputePassEncoder, name: string, format: GPUTextureFormat, textures: GPUTexture[], bufs: GPUBuffer[], args: GPUBuffer, wx: number, wy: number): void {
    const pipe = this.pipeline(name, format);
    if (!pipe) return;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'slump'), pipe), args);
    for (let i = 0; i < textures.length; i++) at = this.groupAt(at, textures[i]);
    let group = at.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...textures, ...bufs]);
      at.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(wx, wy);
  }

  protected stepParticles(enc: GPUCommandEncoder, p: GpuStepParams): void {
    this.stepSurfaceHeight(enc, p);
    // The closeup's fine dye rides the same velocity by the same displacement (PLAN 47a-1, fineDye.ts).
    this.fine?.step(enc, this.dye.read, this.velForced, this.N, stepDisplacement(p.dt, p.advection, this.N), p.dt);
    const want = Math.max(0, Math.min(1, p.particles ?? 0));
    if (want <= 0) {
      if (this.particles) { this.particles.dispose(); this.particles = null; }
      return;
    }
    if (!this.particles) this.particles = new WebGPUParticles(this.device, this.N);
    this.particles.step(enc, this.dye.read, this.velForced, {
      amount: want,
      life: p.particleLife,
      // Born only where there is dye worth carrying. Below this a particle
      // would pick up a colour that is mostly the plate's own floor and lay
      // it back down as a haze.
      floor: 0.02,
      disp: stepDisplacement(p.dt, p.advection, this.N),
      dt: p.dt,
      seed: 0x9e3779b9,
    }, this.stageTimings ? (label) => this.profiler.pass(label) : undefined);
  }

  /** Step free-surface and oil-layer height h in metres (PLAN 31s-1). */
  protected stepSurfaceHeight(enc: GPUCommandEncoder, p: GpuStepParams): void {
    const sh = this.surfaceHeight;
    if (!sh || !sh.live) return;
    const thin = this.thinLive && !!this.hsP && !!this.hsMob && !!this.carrySub && !!this.carryInd;
    const disp = stepDisplacement(p.dt, p.advection, this.N);
    const vel = thin ? this.ride() : this.velForced;
    const mix = this.mixLive && this.mix ? this.mix.read : this.blank('rgba');
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const maxCells = Math.max(1, Math.ceil(this.statsLatest.maxSpeed * disp * this.N / 0.4));
    sh.step(enc, {
      seconds,
      disp,
      vel,
      mix,
      gapThickness: p.gapThickness,
      thin: thin ? { pr: this.hsP!, sq: this.squeeze.read, mob: this.hsMob!, sub: this.carrySub!, ind: this.carryInd! } : null,
      advectSubsteps: maxCells,
    }, this.profiler.pass('surfaceHeight'));
  }

  protected jacobi(pass: GPUComputePassEncoder, field: PingPong, a: [number, number, number, number], iters: number, label: string): void {
    if (a.every((v) => v <= 0)) return;
    const scratch = label === 'dye' ? this.scratchA : this.ensureVelScratch();
    // x0, the field before the diffusion, kept while the field ping-pongs.
    this.run(pass, 'scaleDye', scratch, [field.read], this.arg('scale one', [1, 0, 0, 0]));
    const rcp = a.map((v) => 1 / (1 + 4 * v));
    const args = this.arg(`jacobi ${label}`, [...a, ...rcp]);
    for (let k = 0; k < iters; k++) {
      this.run(pass, 'jacobi', field.write, [field.read, scratch], args);
      field.swap();
    }
  }

  /** Red-black sweeps on level 0, the packed buffer; `first` reads a zero guess on sweep 0 (H2c-3, `mgSmooth`). */
  private smooth0(pass: GPUComputePassEncoder, sweeps: number, first = false): void {
    const pipe = this.pipelines.computePipeline('pressureRedBlack', kernel('pressureRedBlack', 'r32float'));
    if (!pipe) return;
    const half = Math.ceil((this.N * (this.N / 2)) / 64);
    for (let k = 0; k < sweeps; k++) {
      const z = first && k === 0 ? 1 : 0;
      for (let parity = 0; parity < 2; parity++) {
        const args = this.arg4(this.nameOf(z ? 'pressure zero ' : 'pressure ', parity), parity, z);
        const key = this.nameOf(z ? 'pressureRedBlack0:' : 'pressureRedBlack:', parity);
        let group = this.groups.get(key);
        if (!group) {
          group = bindGroup(this.device, pipe, [this.sim, args, this.div, this.press]);
          this.groups.set(key, group);
        }
        pass.setPipeline(pipe);
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(half);
      }
    }
  }

  /**
   * One multigrid V-cycle from level `l` down (see `mgRestrict0` in
   * `wgsl/fluid.ts` for why). Smooth, hand the residual to the level below,
   * solve there, bring the correction back, smooth again; the coarsest level
   * is small enough for sweeps alone to finish it.
   */
  private vcycle(pass: GPUComputePassEncoder, l: number, cold = false): void {
    const smooth = (level: number, sweeps: number, first: boolean) => {
      if (level === 0) { this.smooth0(pass, sweeps, first); return; }
      const lv = this.mg[level - 1];
      for (let k = 0; k < sweeps; k++) {
        const z = first && k === 0 ? 1 : 0;
        for (let parity = 0; parity < 2; parity++) {
          this.dispatchBuf(pass, 'mgSmooth', this.nameOf(z ? 'mgSmooth0:' : 'mgSmooth:', level, ':', parity), this.arg4(this.nameOf(z ? 'mg smooth0 ' : 'mg smooth ', level, ' ', parity), lv.n, parity, z),
            [lv.b, lv.p], lv.n * Math.ceil(lv.n / 2));
        }
      }
    };
    // A coarse level's guess is zero on entry, and level 0's on a cold projection's first cycle (`cold`): read so, not zeroed first (H2c-3).
    const fold = this.foldZero && (l > 0 || cold);
    if (l === this.mg.length) { smooth(l, MG_COARSE_SWEEPS, fold); return; }
    smooth(l, MG_SWEEPS, fold);
    const below = this.mg[l];
    if (l === 0) {
      this.dispatchBuf(pass, 'mgRestrict0', 'mgRestrict0', this.arg('none', [0, 0, 0, 0]), [this.div, this.press, below.b], below.n * below.n);
    } else {
      const here = this.mg[l - 1];
      this.dispatchBuf(pass, 'mgRestrict', this.nameOf('mgRestrict:', l), this.arg4(this.nameOf('mg level ', l), here.n), [here.p, here.b, below.b], below.n * below.n);
    }
    if (!this.foldZero) this.dispatchBuf(pass, 'mgZero', this.nameOf('mgZero:', l + 1), this.arg4(this.nameOf('mg zero ', l + 1), below.n * below.n), [below.p], below.n * below.n);
    this.vcycle(pass, l + 1);
    if (l === 0) {
      // Into level 0's packed buffer (A.a.y = 1): `mgProlong` in wgsl/fluid.ts.
      this.dispatchBuf(pass, 'mgProlong', 'mgProlong0', this.arg('mg prolong 0', [this.N, 1, 0, 0]), [below.p, this.press], this.N * this.N);
    } else {
      const here = this.mg[l - 1];
      this.dispatchBuf(pass, 'mgProlong', this.nameOf('mgProlong:', l), this.arg4(this.nameOf('mg level ', l), here.n), [below.p, here.p], here.n * here.n);
    }
    smooth(l, MG_SWEEPS, false);
  }

  /**
   * Make the velocity divergence-free: find the pressure whose gradient
   * cancels the divergence, and subtract it.
   *
   * `PRESSURE_SWEEPS` red-black Gauss-Seidel sweeps where this was
   * `PRESSURE_ITERS` Jacobi passes. Each sweep is two dispatches over half
   * the grid — the same arithmetic as one Jacobi pass — and converges about
   * twice as fast, because the second half of a sweep reads a first half
   * that has already moved. See the kernel in `wgsl/fluid.ts` for why the
   * pressure had to leave its texture to allow it.
   */
  protected project(pass: GPUComputePassEncoder): void {
    const none = this.arg('none', [0, 0, 0, 0]);
    // The fifth number is the mean of the rate term over the plate, which the
    // kernel subtracts so that term averages to zero.
    const invDt = 1 / Math.max(this.lastDt, 1e-4);
    const airCur = this.air ? this.air.field : this.blank('rgba');
    const airPrev = this.air ? this.air.prev : this.blank('rgba');
    this.run(pass, 'divergence', this.divRaw, [this.vel.read, airCur, airPrev, this.squeeze.read],
      this.arg('air source', [this.airPush, invDt, this.airCover, 0,
        (this.airCover - this.airCoverPrev) * invDt,
        // The press: how much of it reaches the flow. Its mean is no longer
        // guessed here (see divTiles).
        0, this.squeezeGain, 0]));
    /*
      Then the whole right-hand side made to sum to zero, exactly: its plate
      mean found on the GPU and taken off every cell (divTiles in
      wgsl/fluid.ts says why that is the closed plate's physics and not a
      patch). Three small dispatches, against the dozens the solve runs.
    */
    this.dispatchBuf(pass, 'divTiles', 'divTiles', this.arg('none', [0, 0, 0, 0]), [this.divRaw, this.divPartials], DIV_GROUPS * 64);
    this.dispatchBuf(pass, 'divFold', 'divFold', this.arg('div fold', [DIV_GROUPS, 0, 0, 0]), [this.divPartials, this.divMean], 64);
    this.dispatchBuf2(pass, 'divCentre', 'divCentre', [this.divRaw, this.divMean, this.div]);
    if (!this.foldZero) this.clearBuffer(pass, this.press, 'clear pressure');

    if (this.pressureSolver === 'multigrid' && this.mg.length > 0) {
      for (let c = 0; c < MG_CYCLES; c++) this.vcycle(pass, 0, c === 0);
    } else {
      this.smooth0(pass, PRESSURE_SWEEPS, this.foldZero);
    }

    const grad = this.pipelines.computePipeline('gradientSubtractBuf', kernel('gradientSubtractBuf', 'rgba16float'));
    if (grad) {
      const gkey = `gradientSubtractBuf:${this.vel.write.label}`;
      let ggroup = this.groups.get(gkey);
      if (!ggroup) {
        ggroup = bindGroup(this.device, grad, [this.sim, none, this.vel.read, this.vel.write, this.press]);
        this.groups.set(gkey, ggroup);
      }
      pass.setPipeline(grad);
      pass.setBindGroup(0, ggroup);
      pass.dispatchWorkgroups(Math.ceil(this.N / 8), Math.ceil(this.N / 8));
      this.vel.swap();
    }
  }

  /** The swirl: the dish's drag and the centrifuge, then the current's projection on its own textures. */
  protected stepSwirl(pass: GPUComputePassEncoder, p: GpuStepParams, thin: boolean): void {
    const spin = p.spinLiquid ?? 0;
    const tau = Math.max(1e-4, p.spinTau ?? 1);
    const mixOn = this.mixLive && !!this.mix;
    this.run(pass, 'spinSwirl', this.swirl.write, [
      this.swirl.read, this.dye.read, this.squeeze.read,
      mixOn ? this.mix!.read : this.blank('rgba'),
      this.phaseLive ? this.phase.read : this.blank('r'),
    ], this.arg('swirl', [p.spinDish ?? 0, 1 / tau, spin * spin, thin ? -1 : Math.max(0, p.magnetSeconds ?? 1 / 60),
      Math.max(1e-7, p.spinNu ?? 1e-6), oilNuOf(p.oilThickness), Math.max(0, p.spinDyeWeight ?? 0), SPIN_OIL_LIGHT * oilLightnessOf(p.oilWeight)]), this.M);
    this.swirl.swap();
    /*
      A thin gap stops here, at one dispatch where it was thirteen (PLAN 22k).

      There the swirl field is the dish's drive, a speed at the rest gap
      (spinSwirl's thin branch, which keeps no state), and it goes into the
      flow before the thin solve, which makes the whole flow conserve liquid
      with the gap in it: ∇·(h u) = 0, by its own multigrid. Projecting the
      drive first, by ten Jacobi sweeps of ∇·u = 0 on the current's grid, did
      a weaker version of the same job with the wrong operator. Where the gap
      is even the solve takes away exactly what it took away; where a press
      or a dome makes it uneven what it took away is a gradient of u, not of
      hu, and handing the solve the drive as it is lets the right projection
      decide. Since #252 the nine thin music looks run the swirl on most of
      their steps while the band plays; this is the part of it that did
      nothing the solve after it does not do. The old plate has no solve
      after it that sees the swirl (it is laid over the projected flow), so
      it keeps its own projection.
    */
    if (thin) return;
    // A name of its own: the current's passes and the open plate's addCurrent run in this same step with other numbers (PLAN 46r, stepCurrent).
    const m = this.arg('swirl grid', [0, this.M, 0, 0]);
    this.run(pass, 'curDivergence', this.swirlDiv, [this.swirl.read], m, this.M);
    for (let k = 0; k < CURRENT_ITERS; k++) {
      this.run(pass, 'curPressure', this.swirlP.write, [this.swirlP.read, this.swirlDiv], m, this.M);
      this.swirlP.swap();
    }
    this.run(pass, 'curGradient', this.swirl.write, [this.swirl.read, this.swirlP.read], m, this.M);
    this.swirl.swap();
  }

  /**
   * A carried field moved the rest of the way with the glass's drift, in
   * cells (driftShift), after its carry rode the flow less the drift.
   * Nothing when there is none.
   */
  protected shiftCarried(pass: GPUComputePassEncoder, field: PingPong, what: 'amount' | 'mix' | 'volume' = 'amount'): void {
    if (!this.riding) return;
    const mode = what === 'mix' ? 1 : what === 'volume' ? 2 : 0;
    this.run(pass, 'driftShift', field.write, [field.read, this.squeeze.read], this.arg(`drift shift ${what}`, [...this.driftCells, mode, 0, 0, 0]));
    field.swap();
  }

  /**
   * How many substeps this step's carries take on a thin gap, decided on the
   * GPU (carryCourant, carryPlan in wgsl/fluid.ts): after the velocity the
   * carries ride is final, before the first of them. carryCourant also keeps
   * every face it built in carryFaces, which each planned carry and airGive
   * read in place of the solve's faces (PREBUILT_FACE in wgsl/fluid/shared.ts,
   * PLAN 52-13a-1): the ride, hsFlow, the squeeze and the mobility do not
   * change between here and the step's last carry, so the faces would come
   * out the same every substep, and building them was most of a carry's cost.
   */
  protected planCarry(pass: GPUComputePassEncoder, disp: number): void {
    this.ensureThinGap();
    const ride = this.ride();
    this.hsRun(pass, 'carryCourant', `carryCourant:${ride.label}:${this.squeeze.read.label}`, this.arg('carry courant', [0, 0, 0, 0, 0, disp, 1, REST_GAP]),
      [ride, this.hsFlow!, this.carryMost!, this.squeeze.read, this.hsMob!, this.carryFaces!]);
    this.hsRun(pass, 'carryPlan', 'carryPlan', this.arg('carry plan', [CARRY_COURANT, CARRY_SUBSTEPS, Math.ceil(this.N / 8), CARRY_PAIRS, CARRY_CLAMP, 0, 0, 0]),
      [this.carryMost!, this.carryInd!, this.carrySub!], 1);
  }

  /**
   * Whether the dye can be carried as its two liquids' shares this step
   * (PLAN 38w-29, 38w-32; the advect dye stage in fluid.ts): the split, the
   * join and the oil's own carry (`sharp`, the thin gap's with or without
   * the air, or the old plate's) all built. Asking builds the ones that are
   * not, so the step after a bubble first lands or Thin Gap is first turned
   * off carries the old way only until they are in.
   */
  /** How many steps carried the oil's colour in the air's room (bodyAdvectSharpSubAir): `npm run oilride -- --plate=air` asks it ran, not only that there was air. */
  sharpAirCarries = 0;
  /** How many carries ran in the step's planned substeps, ever (carrySubsteps): `npm run substeps` reads it a step, with the substeps, to see what the carries cost. */
  carryRuns = 0;

  protected splitReady(sharp: string, od: PingPong): boolean {
    const f = od.read.format;
    return !!this.pipeline('bodyWater', f) && !!this.pipeline('bodyJoin', f) && !!this.pipeline(sharp, f);
  }

  /**
   * One carry (`bodyAdvect`, `bodyAdvectSharp` or `mixAdvect`) of `field` along the step's
   * velocity, in the substeps planCarry chose: the first as always, the rest
   * in pairs that go to the write field and back, each pair dispatched
   * indirectly so one this step does not need runs no workgroups. The field
   * ends swapped once, as a single carry leaves it.
   */
  protected carrySubsteps(pass: GPUComputePassEncoder, name: 'bodyAdvect' | 'bodyAdvectSharp' | 'bodyAdvectSplit' | 'mixAdvect', field: PingPong, args: GPUBuffer, also?: PingPong, argsAt?: GPUBuffer[]): void {
    /*
      With `also`, two fields through the same faces in one pass: the
      species (always rgba32float) on bodyAdvect's pair, or, for
      bodyAdvectSplit, the oil's share of the dye beside the dye (PLAN
      38w-33, carryShares, wgsl/fluid/split.ts). The split's first substep
      reads the whole dye and writes the water's share to a texture of its
      own (`water`), which the rest carry on; every substep writes the
      joined dye to the dye's next texture, so the last that runs leaves it
      there, and the dye swaps once at the end.
    */
    const split = name === 'bodyAdvectSplit';
    if (split && !also) return;
    const kernelName = split ? 'bodyAdvectSplitSub' : also ? 'bodyAdvectPairSub' : `${name}Sub`;
    /*
      The amounts' carries take the air while there is any (`argsAt`, from
      airArgs; airLiquid in wgsl/fluid.ts, PLAN 15g-8b), in their Air kernels;
      until one is built, the plain carry, which keeps every amount too.
    */
    const airPipe = argsAt && name !== 'mixAdvect' ? this.pipeline(`${kernelName}Air`, field.format) : null;
    const pipe = airPipe ?? this.pipeline(kernelName, field.format);
    if (!pipe) return;
    const onPipe = split ? this.pipeline(airPipe ? 'bodyAdvectSplitOnSubAir' : 'bodyAdvectSplitOnSub', field.format) : pipe;
    if (!onPipe) return;
    this.carryRuns++;
    if (!airPipe) argsAt = undefined;
    else if (name === 'bodyAdvectSharp' || split) this.sharpAirCarries++;
    const ride = this.ride();
    const air = airPipe ? this.airPair() : null;
    const whole = split ? field.write : undefined;
    const group = (p: GPUComputePipeline, a: GPUBuffer, src: GPUTexture, dst: GPUTexture, src2?: GPUTexture, dst2?: GPUTexture) => {
      let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'carry'), p), a), src), dst);
      if (src2) at = this.groupAt(at, src2);
      if (whole) at = this.groupAt(at, whole);
      at = this.groupAt(this.groupAt(at, this.squeeze.read), ride);
      if (air) at = this.groupAt(at, air[0]);
      let g = at.group;
      if (!g) {
        g = bindGroup(this.device, p, [this.sim, a, src, ride, dst, this.carryFaces!, this.carrySub!, this.squeeze.read, this.hsMob!, ...(src2 && dst2 ? [src2, dst2] : []), ...(whole ? [whole] : []), ...(air ?? [])]);
        at.group = g;
      }
      return g;
    };
    // The split's water's share rides its own texture after the first substep; anything else, the field itself.
    const on = split ? this.ensureWaterShare() : field;
    // Taking the air, each substep its own arguments, which carry its index, and airGive before each, through the same dispatch.
    const gives = !!air;
    const w = Math.ceil(this.N / 8);
    const a0 = argsAt ? argsAt[0] : args;
    if (gives) this.airGive(pass, true, a0);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group(pipe, a0, field.read, on.write, also?.read, also?.write));
    pass.dispatchWorkgroups(w, w);
    on.swap();
    also?.swap();
    const there = argsAt ? null : group(onPipe, args, on.read, on.write, also?.read, also?.write);
    const back = argsAt ? null : group(onPipe, args, on.write, on.read, also?.write, also?.read);
    for (let k = 0; k < CARRY_PAIRS; k++) {
      for (let half = 1; half <= 2; half++) {
        const a = argsAt ? argsAt[half + 2 * k] : args;
        if (gives) this.airGive(pass, true, a, 12 * k);
        pass.setPipeline(onPipe);
        pass.setBindGroup(0, half === 1
          ? there ?? group(onPipe, a, on.read, on.write, also?.read, also?.write)
          : back ?? group(onPipe, a, on.write, on.read, also?.write, also?.read));
        pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * k);
      }
    }
    // The joined dye once, from the shares the last substep left (splitJoin, PLAN 52-13a-3).
    if (split) { this.run(pass, 'splitJoin', field.write, [on.read, also!.read], args); field.swap(); }
    // What a dry core still holds above its film, to the liquid at its rim (airShed in wgsl/fluid.ts).
    if (gives && this.air && split) {
      // Each share its own (airShedSplit, PLAN 38w-33): the shed floors what a dry cell keeps.
      this.run2(pass, 'airShedSplit', field.write, also!.write, [field.read, also!.read, this.air.prev, this.air.field], a0);
      field.swap();
      also!.swap();
    } else if (gives && this.air) {
      for (const f of also ? [field, also] : [field]) {
        this.run(pass, 'airShed', f.write, [f.read, this.air.prev, this.air.field], a0);
        f.swap();
      }
    }
    // And the rest of the way with the glass's drift.
    if (split) { this.shiftShares(pass, field, also!); return; }
    this.shiftCarried(pass, field, name === 'mixAdvect' ? 'mix' : 'amount');
    if (also) this.shiftCarried(pass, also);
  }

  /*
    The glass's drift of the dye and the oil's share of it together
    (driftShiftSplit, PLAN 38w-33): each share drifted with its own
    neighbours, the dye written as their sum, as shiftCarried drifted them
    apart before the join.
  */
  protected shiftShares(pass: GPUComputePassEncoder, dye: PingPong, od: PingPong): void {
    if (!this.riding) return;
    this.sharesDrifted++;
    this.run2(pass, 'driftShiftSplit', dye.write, od.write, [dye.read, od.read, this.squeeze.read], this.arg('drift shift amount', [...this.driftCells, 0, 0, 0, 0]));
    dye.swap();
    od.swap();
  }

  /**
   * The plate's dye carried as its two liquids' shares (PLAN 38w-29, 38w-32,
   * 38w-33; the advect dye stage in fluid.ts): on a thin gap through `args`
   * (and `argsAt` while there is air), on the old plate (`thin` false) in
   * bodyAdvect's one step. One pass of both shares where its kernels are
   * built and `fuseSplit` is on; else the split, the two carries and the
   * join apart, as 38w-29 shipped them (`npm run splitcarry` asks both give
   * the same fields); else, until those are built too, the whole dye and the
   * oil's share both the dye's way. Returns whether `rider` (the species)
   * rode the dye's carry; the fused pass carries no third field, so the
   * species then takes its own stage.
   */
  protected carryShares(pass: GPUComputePassEncoder, od: PingPong, thin: boolean, args: GPUBuffer, rider?: PingPong, argsAt?: GPUBuffer[]): boolean {
    const f = od.read.format;
    this.sharesThin = thin;
    this.sharesArgs = args;
    this.sharesAt = argsAt;
    // The drift's per-share kernel is asked only while riding, which waits for it (driftBuilds); the shed's with air, built behind as the air's carries are.
    if (this.fuseSplit && (!argsAt || this.pipeline('airShedSplit', f))) {
      this.lastShareCarry = 'one pass';
      if (thin && this.pipeline(argsAt ? 'bodyAdvectSplitSubAir' : 'bodyAdvectSplitSub', f) && this.pipeline(argsAt ? 'bodyAdvectSplitOnSubAir' : 'bodyAdvectSplitOnSub', f) && this.pipeline('splitJoin', f)) {
        this.carrySubsteps(pass, 'bodyAdvectSplit', this.dye, args, od, argsAt);
        return false;
      }
      if (!thin && this.pipeline('bodyAdvectSplit', f)) {
        this.runPressed2(pass, 'bodyAdvectSplit', this.dye.write, od.write, [this.dye.read, od.read, this.velForced], args);
        this.dye.swap();
        od.swap();
        return false;
      }
    }
    const none = this.arg('none', [0, 0, 0, 0]);
    const split = this.splitReady(thin ? (argsAt ? 'bodyAdvectSharpSubAir' : 'bodyAdvectSharpSub') : 'bodyAdvectSharp', od);
    this.lastShareCarry = split ? 'apart' : 'whole';
    if (split) { this.run(pass, 'bodyWater', this.dye.write, [this.dye.read, od.read], none); this.dye.swap(); }
    if (thin) {
      this.carrySubsteps(pass, 'bodyAdvect', this.dye, args, rider, argsAt);
      this.carrySubsteps(pass, split ? 'bodyAdvectSharp' : 'bodyAdvect', od, args, undefined, argsAt);
    } else {
      this.runPressed(pass, 'bodyAdvect', this.dye.write, [this.dye.read, this.velForced], args);
      this.dye.swap();
      this.runPressed(pass, split ? 'bodyAdvectSharp' : 'bodyAdvect', od.write, [od.read, this.velForced], args);
      od.swap();
    }
    if (split) { this.run(pass, 'bodyJoin', this.dye.write, [this.dye.read, od.read], none); this.dye.swap(); }
    return thin && !!rider;
  }

  /**
   * Whether the sealed bottle's kernels are built (PLAN 27f-9): until they
   * are, a standing plate's weight goes on the open rim as before. The app
   * builds them behind the show (prepare, LIFT_KERNELS); a plate that stands
   * up before that, or one prepare never ran for (the lab), asks for them
   * here once, off the frame, rather than compiling them in it.
   */
  protected sealReady(): boolean {
    let ready = true;
    for (const name of SEAL_KERNEL_NAMES) {
      const key = this.pipelineKey(name, 'thin'), code = kernel(name, 'rgba16float');
      if (this.pipelines.hasCompute(key, code)) continue;
      ready = false;
      if (!this.sealAsked) void this.pipelines.prepareCompute(key, code);
    }
    if (!ready) this.sealAsked = true;
    return ready;
  }
  private sealAsked = false;

  /**
   * A standing plate's weight inside a sealed bottle (PLAN 27f-9,
   * wgsl/fluid/seal.ts has the physics): G·w laid as the closed cell's
   * circulation, w = `wax` × the dye over its mean (less the oil's
   * lightness) − `heat` × the heat, the numbers mixForce laid on the open
   * rim, and the Buoyancy dial's heat lift the lasting current carried
   * (currentForces' S.up·curBuoy·T, capped at maxCurrent as it was there),
   * which writeSim takes out of the current while this runs. Without a boil:
   * the boil's own buoyancy (PLAN 36e-2) stays in the current. Ψ is relaxed
   * LIFT_SWEEPS sweeps a step from where the last step left it, as the oil's
   * lift is: the wax changes shape slowly, and short of converged it is still
   * a circulation with nothing through the wall.
   */
  protected sealWeight(pass: GPUComputePassEncoder, p: GpuStepParams, mixTex: GPUTexture, upright: number, gx: number, gy: number, wax: number, heat: number): void {
    this.ensureThinGap();
    const m = this.liftN;
    const lift = this.boilLive ? 0 : upright * Math.max(0, p.currentBuoy ?? 0);
    this.hsRun(pass, 'sealSource', `sealSource:${this.dye.read.label}:${mixTex.label}:${this.vel.read.label}`,
      this.arg('seal source', [m, wax, heat, lift, Math.max(0, p.maxCurrent ?? 0.002), 1 / Math.max(upright, 1e-3), 0, 0]),
      [this.dye.read, mixTex, this.vel.read, this.hsSealSrc!], m * m);
    const omega = 2 / (1 + Math.sin(Math.PI / m));
    for (let k = 0; k < LIFT_SWEEPS; k++) {
      for (const parity of [0, 1]) {
        this.hsRun(pass, 'hsLiftRelax', `sealRelax:${parity}`, this.arg(`seal relax ${parity}`, [m, parity, omega, 0]), [this.hsSealSrc!, this.hsSealPsi!], m * (m / 2));
      }
    }
    this.hsRun(pass, 'sealFlow', `sealFlow:${this.vel.read.label}`, this.arg('seal flow', [m, gx, gy, 0]), [this.vel.read, this.hsSealPsi!, this.vel.write]);
    this.vel.swap();
  }

  /**
   * Turbulence's stir on the thin gap, as the closed dish lets it turn
   * (PLAN 18a-25, wgsl/fluid/stir.ts has the physics): Φ with −∇²Φ = −∇²ψ
   * inside the rim and Φ = 0 on it, ψ the curl noise forcesB lays on the old
   * plate, relaxed LIFT_SWEEPS sweeps a step from where the last left it, and
   * ∇⊥Φ added to the velocity before the gap's solve. Laid open, as forcesB
   * laid it until then, the lab's dish kept 7% of its dye in 600 steps at
   * Turbulence 0.5. Until the kernels are built (behind the show, or asked
   * for here once, off the frame) the thin gap is not stirred at all.
   */
  protected stirClosed(pass: GPUComputePassEncoder, p: GpuStepParams): void {
    if (!((p.turbScale ?? 0) > 0.005) || !this.stirReady()) return;
    this.ensureThinGap();
    const m = this.liftN;
    this.hsRun(pass, 'stirSource', 'stirSource', this.arg('stir source', [m, 0, 0, 0]), [this.hsStirSrc!], m * m);
    const omega = 2 / (1 + Math.sin(Math.PI / m));
    for (let k = 0; k < LIFT_SWEEPS; k++) {
      for (const parity of [0, 1]) {
        this.hsRun(pass, 'hsLiftRelax', `stirRelax:${parity}`, this.arg(`stir relax ${parity}`, [m, parity, omega, 0]), [this.hsStirSrc!, this.hsStirPsi!], m * (m / 2));
      }
    }
    this.hsRun(pass, 'stirFlow', `stirFlow:${this.vel.read.label}`, this.arg('stir flow', [m, 0, 0, 0]), [this.vel.read, this.hsStirPsi!, this.vel.write]);
    this.vel.swap();
  }

  /** The stir's kernels, built behind the thin gap's own (prepareThinGap): a lab that awaits that build has them from its first step. */
  protected async buildStir(): Promise<void> {
    for (const name of STIR_KERNEL_NAMES) await this.pipelines.prepareCompute(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
  }

  /** Whether the stir's kernels are built, as sealReady asks for the seal's. */
  protected stirReady(): boolean {
    let ready = true;
    for (const name of STIR_KERNEL_NAMES) {
      const key = this.pipelineKey(name, 'thin'), code = kernel(name, 'rgba16float');
      if (this.pipelines.hasCompute(key, code)) continue;
      ready = false;
      if (!this.stirAsked) void this.pipelines.prepareCompute(key, code);
    }
    if (!ready) this.stirAsked = true;
    return ready;
  }
  private stirAsked = false;

  /** A dispatch over textures and buffers in binding order, its group cached under `key`: 2D over the grid, or 1D over `count`. */
  protected hsRun(pass: GPUComputePassEncoder, name: string, key: string, args: GPUBuffer, resources: (GPUBuffer | GPUTexture)[], count?: number): void {
    const pipe = this.pipelines.computePipeline(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
    if (!pipe) return;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...resources]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    if (count === undefined) {
      const w = Math.ceil(this.N / 8);
      pass.dispatchWorkgroups(w, w);
    } else {
      pass.dispatchWorkgroups(Math.ceil(count / 64));
    }
  }

  /** Hook overridden by `FluidCover` to stamp air cells, curvature and rim jump before divergence. */
  protected wetPrepPass(_pass: GPUComputePassEncoder, _p: GpuStepParams, _disp: number): void {}

  /**
   * The oil's capillary pull for the thin solve's faces (PLAN 38e-2b, on a
   * semi-implicit step since 47z-2d and 38e-2c): each cell's σκ, its blur
   * and the rim's held pressure, which hsDivergence lays through every face
   * with the pressure's own weights, unclipped (wgsl/fluid/capFace.ts says why). `reads` are the blur, the gap, the
   * rim's ring and the oil; `a` is (σ, the thread's cap, the waist's take-back, 0).
   */
  protected capFaces(pass: GPUComputePassEncoder, p: GpuStepParams, [soft, gap, rim, oil]: GPUTexture[], a: number[]): void {
    // The faces' fields, two so last step's is this step's history (capFace's step), each written by capCurve and
    // then by capFace over it once capSpread has read it; each cell's σκ, two likewise; and the spread between.
    if (!this.capS) {
      this.capKs = [this.capField('capillary curvature, then at the faces, a'), this.capField('capillary curvature, then at the faces, b')];
      this.capHs = [this.capField('capillary σκ, a', 'r32float'), this.capField('capillary σκ, b', 'r32float')];
      this.capS = this.capField('capillary spread');
    }
    /*
      The spreads (capSpreadFor): MσΔt in cells³ a step, σΔt at the
      reference liquid's mobility being σ times the cap's disp·N; an edge's
      waves relax at the pair's reduced mobility, M_oil·M_clear/(M_oil +
      M_clear), which in the reference's units is (ν_ref/ν)/(1 + B), B the
      oil's drag over the clear liquid's (oilBodyLn, hsPrep's oilBody): a
      third on the lab's plate, nearer one for a thin wax in a thick liquid,
      whose waves are three times as fast. A thread's pull, slowed by
      THREAD_PULL, is on the faces too since PLAN 38e-2c, spread at its own
      slowed S's width.
    */
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    const pair = NU_REF / nu / (1 + Math.exp(oilBodyLn(nu, p.oilThickness)));
    const S = Math.max(0, a[0]) * OIL_CELLS / Math.max(Math.abs(a[1]), 1e-12) * pair;
    // A thread's and its beads' pull is slowed by THREAD_PULL (capPull), and its spread is its own: the slowed S's.
    const slow = Math.min(1, THREAD_PULL * Math.abs(a[1]) / Math.max(a[0], 1e-20));
    const args = this.arg('cap face', [a[0], a[1], a[2], spreadOf(S), this.capHist ? 1 : 0, spreadOf(S * slow)]);
    // capCurve reads last step's σκ and pull (last step's faces) and writes this step's σκ beside what is spread.
    const last = this.capKs[this.capLast], now = this.capKs[1 - this.capLast];
    this.run2(pass, 'capCurve', now, this.capHs[1 - this.capLast], [soft, gap, oil, this.capHs[this.capLast], last], args);
    this.run(pass, 'capSpread', this.capS!, [now], args);
    this.run(pass, 'capFace', now, [this.capS!, soft, rim, last], args);
    this.capK = now;
    this.capLast = 1 - this.capLast;
    this.capFLive = true;
  }

  private capField(label: string, format: GPUTextureFormat = 'rgba32float'): GPUTexture {
    return this.disposer.track(this.device.createTexture({ label, size: [this.N, this.N], format, usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING }));
  }

  /**
   * One step of the plate as a Hele-Shaw cell (wgsl/thinGap.ts): the forces
   * read as terminal speeds and the drag, the mobility, the right-hand side,
   * a variable-coefficient multigrid with the rim held open, and the
   * velocity the step ends with.
   */
  protected thinProject(pass: GPUComputePassEncoder, p: GpuStepParams, disp: number, hands: GPUTexture | null): void {
    const prev = this.ensureThinGap();
    const mob = this.hsMob!;
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const phase = this.phaseLive ? this.phase.read : this.blankPhase();
    const mid = this.hsMidNow ?? prev;
    /*
      Glass Smear is the glass sliding over the liquid (hsPrep): the liquid's
      column goes at half the glass's speed. The old push gave the colour a
      noise's 0 to 1 of smearX, half on average, and a pool pushed while the
      clear liquid round it is not goes at about half its push (Darcy's), so
      the colour went at about a quarter of smearX (lab: 0.27). The glass is
      taken at half smearX, so the liquid, colour and all, goes at a quarter
      (0.25): a look's smear moves its colour as fast as it did, and now
      moves the liquid it is in with it.

      Plate Rock's cover glass is the same glass moving (PLAN 27a-1,
      lib/plateRock.ts): its slide, in m/s, in the flow's units (seconds
      over the plate's width and disp, as the breath's), and the liquid
      dragged toward half of it.
    */
    const toFlow = seconds / (PLATE_METRES * Math.max(disp, 1e-9));
    // A slide that is not a number is none: glassFlow keeps what it is given, and the plate would keep the NaN.
    const slide = (v: number | undefined) => (Number.isFinite(v) ? v as number : 0);
    const glassX = 0.25 * p.smearX + 0.5 * slide(p.coverX) * toFlow;
    const glassY = 0.25 * p.smearY + 0.5 * slide(p.coverY) * toFlow;
    /*
      And how far that pull carries the film this step, for the carries to
      take out (driftCells, and why): hsPrep's drag, u = (u + kΔt·glass) /
      (1 + kΔt), at the cover's gap (38r-5), in whole cells a step.
    */
    const hc = this.coverGap * GAP_METRES;
    const kdt = 12 * nu / (hc * hc) * seconds;
    this.glassFlow = [(this.glassFlow[0] + kdt * glassX) / (1 + kdt), (this.glassFlow[1] + kdt * glassY) / (1 + kdt)];
    this.glassCells = [this.glassFlow[0] * disp * this.N, this.glassFlow[1] * disp * this.N];
    const whole = (c: number) => Math.max(-DRIFT_MOST, Math.min(DRIFT_MOST, Math.round(c)));
    const [wx, wy] = [whole(this.glassCells[0]), whole(this.glassCells[1])];
    const frac = (c: number, w: number) => Math.max(-0.5, Math.min(0.5, c - w));
    const on = Math.max(Math.abs(this.glassCells[0]), Math.abs(this.glassCells[1])) >= DRIFT_LEAST;
    this.driftCells = on ? [wx, wy, frac(this.glassCells[0], wx), frac(this.glassCells[1], wy)] : [0, 0, 0, 0];
    const hand = hands ?? this.blankPhase();
    // The poured liquids' viscosities (PLAN 18d), or nothing poured.
    const species = this.gardenLive && this.gardenFresh && this.gardenView && this.readsSpecies ? this.gardenView
      : this.species && this.speciesLive && this.readsSpecies ? this.species.read : this.blank('rgba');
    const film = this.filmLaid > 0 && !!this.film ? this.film.read : this.blank('rgba');
    const airCur = this.air ? this.air.field : this.blank('rgba');
    const airPrev = this.air ? this.air.prev : this.blank('rgba');
    /* The oil bodies' viscosity (hsPrep's oilBody, PLAN 27f-7). */
    const oilMix = this.mixLive && this.mix ? this.mix.read : this.blank('rgba');
    this.hsRun(pass, 'hsPrep', `hsPrep:${this.vel.read.label}:${mid.label}:${this.squeeze.read.label}:${phase.label}:${hand.label}:${species.label}:${film.label}:${airCur.label}:${airPrev.label}:${oilMix.label}`,
      this.arg('thin prep', [12 * nu / (GAP_METRES * GAP_METRES), seconds, REST_GAP, this.airPush, this.phaseLive ? (p.ferroViscosity ?? FERRO_NU) / nu : 1,
        NU_REF / nu, glassX, glassY]),
      [this.vel.read, prev, mid, this.squeeze.read, phase, hand, this.vel.write, mob, species, film, airCur, airPrev, oilMix]);
    this.vel.swap();
    /*
      The oil's capillary flux at the faces (capFaces, PLAN 38e-2b), driven as
      hsPrep drives a body force: (ν_ref/ν)·(12ν/G²)·Δt, over the cover's (h/h₀)² in the kernel.
    */
    const capF = this.capFLive && this.capK ? this.capK : this.blank('rgba');
    const capDrive = this.capFLive ? 12 * NU_REF / (GAP_METRES * GAP_METRES) * seconds : 0;
    this.capHist = this.capFLive;
    this.capFLive = false;
    /*
      The air edge's capillary jumps at liquid-air faces (PLAN 38r-16,
      wetPrepPass in fluid/cover.ts), or a 16-byte zero buffer the kernels
      read as "no air edge" (arrayLength under n², bit for bit the old solve).
      Binding 13: binding 12 is the oil's capF since 38e-2b.
    */
    this.wetPrepPass(pass, p, disp);
    const wJump = this.wetJumpBuf();
    this.hsRun(pass, 'hsDivergence', `hsDivergence:${this.vel.read.label}:${this.squeeze.read.label}:${airCur.label}:${airPrev.label}:${capF.label}:${wJump.label}`,
      this.arg('thin divergence', [this.airPush, capDrive, this.airCover, REST_GAP, (this.airCover - this.airCoverPrev) / Math.max(disp, 1e-9), 1 / Math.max(disp, 1e-9), this.hsPrimed ? 0 : 1, 0]),
      [this.vel.read, this.squeeze.read, airCur, airPrev, this.div, mob, this.hsGap!, this.hsPour!, this.hsFlow!, this.hsFlowStar!, capF, wJump]);
    this.hsPrimed = true;
    // Each coarse level's faces and rim, from the level above it; below the one pass's top level, in its one dispatch (PLAN H2c-1).
    const tail = this.onePass ? this.tailLevel : -1;
    // An open rim (the bead gone, air at the walls) reads as air past level 0's edge cells (38r-16).
    const openEdge = this.wetDirty && this.rimIsAir ? 1 : 0;
    for (let l = 0; l < (tail < 0 ? this.mg.length : tail + 1); l++) {
      const fineN = l === 0 ? this.N : this.mg[l - 1].n;
      this.hsRun(pass, 'hsCoarsen', this.nameOf('hsCoarsen:', l), this.arg4(this.nameOf('thin coarsen ', l), fineN, l === 0 ? 1 : 0, l === 0 ? openEdge : 0),
        this.hsLevelsOf()[l].coarsen, this.mg[l].n * this.mg[l].n);
    }
    if (tail >= 0 && tail + 1 < this.mg.length) this.hsTail(pass, 1);
    /*
      Warm-started: the solve begins from the last step's P, not from zero.
      It looked as if it began from zero: hsP was cleared under the bind
      group key 'clear pressure', which the old plate's clear of `press` had
      already built on `press`, so it zeroed `press` (which hsGradient then
      overwrites) and left hsP as the last step had it; after a groups.clear()
      the first caller took the key, and the thin gap went cold. Every number
      Thin Gap was measured and shipped on came from the warm start, and a
      cold one does not reach them in hsCycles V-cycles: in `npm run thingap`
      a press on a 130² grid moved its ring 63% of the way the displaced
      volume puts it, against 100% warm (128² is 100% either way). A Hele-Shaw
      cell's pressure changes smoothly from one step to the next, so the last
      step's is the standard first guess; it is chosen here rather than left
      to whichever clear ran first (PLAN 18a-12).
    */
    /*
      More V-cycles with air on the plate. A bubble's core takes no part in
      the solve (hsPrep, PLAN 15g-8d), and the step after one lands, the
      warm start is the step it pushed its liquid out on: in two cycles the
      flow round it was left 4% short of conserving the liquid, a ring 4%
      bright in the colour (`npm run bubbledye`, the bubble put down whole,
      1.042 against 1.009), in four it is what the plate held. So twice the
      cycles on the step a bubble lands whole or pops and the step after.
      A drifting bubble changes the solve a little each step: two cycles
      left a cell 1.079 of the pool round one, three 1.036, four 1.031, so
      three while any air is down. Four on every step with air cost the
      Mac's Bass Drop, whose kicks blow bubbles, its rhythm check's bar
      (`SQUEEZE_GPU=1` squeeze.mjs: 199 steps in 12 s against 200, where
      other PRs read 210 to 239).
    */
    /*
      The warm start fitted to this step (wgsl/thinWarm.ts, PLAN 38r-12):
      at 2 mm the flow dies on the gap's viscous time, under a step, and the
      last step's P alone was a worse first guess than zero.
    */
    const warmRes = this.hsLevelsOf()[0].warm;
    this.hsRun(pass, 'hsWarmDot', this.nameOf('hsWarmDot jump ', this.jumpKey()), this.arg4('warm dot', openEdge), warmRes[0], WARM_GROUPS * 64);
    this.hsRun(pass, 'hsWarmFit', 'hsWarmFit', this.arg4('none', 0), warmRes[1], 64);
    this.hsRun(pass, 'hsWarmScale', 'hsWarmScale', this.arg4('none', 0), warmRes[2], this.N * this.N);
    if (Math.abs(this.airCover - this.airCoverPrev) > AIR_SETTLE_COVER) this.airSettle = 2;
    const settle = this.airSettle > 0 && this.airPush > 0;
    if (this.airSettle > 0) this.airSettle--;
    const cycles = this.hsCycles + (this.wetDirty ? 4 : settle ? this.hsCycles : this.airPush > 0 ? 1 : 0);
    for (let c = 0; c < cycles; c++) this.hsCycle(pass, 0);
    this.hsRun(pass, 'hsGradient', `hsGradient:${this.vel.read.label}:${this.squeeze.read.label}:${wJump.label}`, this.arg('thin gradient', [REST_GAP, 0, 0, 0]),
      [this.vel.read, this.squeeze.read, this.vel.write, this.hsP!, mob, this.press, this.hsFlowStar!, this.hsFlow!, wJump]);
    this.vel.swap();
  }

  /**
   * The thin solve's coarse levels from `tailLevel` down, in one dispatch
   * of one workgroup (wgsl/thinCoarse.ts, PLAN H2c-1): `faces` 1 builds the
   * levels' faces and rims below the top one, 0 runs a V-cycle on them. On
   * the levels of 48² or less a dispatch was nearly all overhead: 65 of them
   * a V-cycle at 512², where the step makes two.
   */
  private hsTail(pass: GPUComputePassEncoder, faces: 0 | 1): void {
    const t = this.tailLevel;
    const top = this.mg[t];
    const v = this.argScratch;
    v[0] = top.n; v[1] = this.mg.length - t; v[2] = MG_SWEEPS; v[3] = MG_COARSE_SWEEPS; v[4] = faces; v[5] = 0; v[6] = 0; v[7] = 0;
    const args = this.argWrite(faces ? 'thin tail faces' : 'thin tail cycle');
    this.hsRun(pass, 'hsTail', faces ? 'hsTail:faces' : 'hsTail:cycle', args, [top.p, top.b, this.hsMobC[t], this.hsFaceC[t]], 1);
  }

  /**
   * What each of the thin multigrid's dispatches binds, made once: the
   * arrays were written out at every dispatch, and the bind group they make
   * is cached by its key, so all but the first of them were garbage. With
   * the coarse levels in one pass (PLAN H2c-1) a step makes half the
   * dispatches it did and the step's own allocations weigh twice as much on
   * each in `npm run encode`'s "a dispatch allocates under 192 bytes"; the
   * sweeps' arrays and their closure were 4 KB of a step's 34.
   */
  private hsLevels: { mob: GPUBuffer; smooth: (GPUBuffer | GPUTexture)[]; restrict: (GPUBuffer | GPUTexture)[]; prolong: (GPUBuffer | GPUTexture)[]; zero: GPUBuffer[]; coarsen: GPUBuffer[]; warm: (GPUBuffer | GPUTexture)[][] }[] = [];

  /*
    Which jump buffer level 0's smoother, residual and warm start are bound
    to, for their groups' keys: hsRun caches a group by its key alone, and
    those three now read the jump buffer (the faces' levels, wgsl/thinFace.ts).
    Keyed without it, a plate that solved before air reached its rim kept
    the zero buffer's harmonic faces in the smoother while the divergence
    and the gradient (keyed by the buffer's label) took the ghost faces, and
    a plate cleared after a lift kept the ghost faces with no air.
  */
  private jumpKey(): number { return this.wetJumpBuf() === this.wetJump ? 1 : 0; }

  private hsLevelsOf(): typeof this.hsLevels {
    const mob = this.hsMob!;
    const jump = this.wetJumpBuf();
    if (this.hsLevels.length === this.mg.length + 1 && this.hsLevels[0].mob === mob && this.hsLevels[0].smooth[3] === jump) return this.hsLevels;
    this.hsLevels = [];
    for (let l = 0; l <= this.mg.length; l++) {
      const here = l === 0 ? null : this.mg[l - 1];
      const below = l < this.mg.length ? this.mg[l] : null;
      this.hsLevels.push({
        mob,
        smooth: here ? [here.b, here.p, this.hsMobC[l - 1], this.hsFaceC[l - 1]] : [this.div, this.hsP!, mob, jump],
        restrict: !below ? [] : here ? [here.p, here.b, this.hsMobC[l - 1], this.hsFaceC[l - 1], below.b] : [this.div, this.hsP!, mob, below.b, jump],
        prolong: !below ? [] : here ? [below.p, here.p, this.hsMobC[l - 1]] : [below.p, this.hsP!, mob],
        zero: below ? [below.p] : [],
        /*
          Level 0 has no face buffer (its faces are its cells' harmonic means), so its
          cells fill the slot too: read twice is allowed, read and written in one dispatch is not.
        */
        coarsen: !below ? [] : here ? [this.hsMobC[l - 1], this.hsFaceC[l - 1], this.hsMobC[l], this.hsFaceC[l]] : [mob, mob, this.hsMobC[0], this.hsFaceC[0]],
        // The warm start's three (thinProject), on level 0's entry only.
        warm: here ? [] : [[this.div, this.hsP!, mob, this.hsP2!, this.hsWarm!, jump], [this.hsWarm!], [this.hsP!, this.hsP2!, this.hsWarm!]],
      });
    }
    return this.hsLevels;
  }

  /** `sweeps` red-black sweeps of the thin multigrid's level `level` (0 the fine grid, l the level of `mg[l - 1]`). */
  private hsSmoothLevel(pass: GPUComputePassEncoder, level: number, sweeps: number, first = false): void {
    const res = this.hsLevelsOf()[level].smooth;
    const openEdge = this.wetDirty && this.rimIsAir ? 1 : 0;
    for (let k = 0; k < sweeps; k++) {
      for (let parity = 0; parity < 2; parity++) {
        if (level === 0) {
          this.hsRun(pass, 'hsSmooth0', this.nameOf('hsSmooth0 jump ', this.jumpKey(), ':', parity), this.arg4(this.nameOf('thin pressure ', parity), parity, openEdge), res, this.N * (this.N / 2));
        } else {
          const lv = this.mg[level - 1];
          // A coarse level's first red half reads its black neighbours as the zero guess (H2c-3, wgsl/thinGap.ts hsSmooth).
          const z = first && k === 0 && parity === 0 ? 1 : 0;
          this.hsRun(pass, 'hsSmooth', this.nameOf(z ? 'hsSmooth0:' : 'hsSmooth:', level, ':', parity), this.arg4(this.nameOf(z ? 'mg smooth0 ' : 'mg smooth ', level, ' ', parity), lv.n, parity, z), res, lv.n * Math.ceil(lv.n / 2));
        }
      }
    }
  }

  /** One V-cycle of the thin gap's variable-coefficient multigrid, as `vcycle` is for the old one. */
  private hsCycle(pass: GPUComputePassEncoder, l: number): void {
    const fold = this.foldZero && l > 0;
    if (l === this.mg.length) { this.hsSmoothLevel(pass, l, MG_COARSE_SWEEPS, fold); return; }
    this.hsSmoothLevel(pass, l, MG_SWEEPS, fold);
    const at = this.hsLevelsOf()[l];
    const below = this.mg[l];
    const tail = this.onePass && l === this.tailLevel;
    if (l === 0) {
      this.hsRun(pass, 'hsRestrict0', this.nameOf('hsRestrict0 jump ', this.jumpKey()), this.arg4('hs restrict 0', this.wetDirty && this.rimIsAir ? 1 : 0), at.restrict, below.n * below.n);
    } else {
      this.hsRun(pass, 'hsRestrict', this.nameOf('hsRestrict:', l), this.arg4(this.nameOf('mg level ', l), this.mg[l - 1].n), at.restrict, below.n * below.n);
    }
    if (tail) {
      this.hsTail(pass, 0);
    } else {
      if (!this.foldZero) this.dispatchBuf(pass, 'mgZero', this.nameOf('mgZero:', l + 1), this.arg4(this.nameOf('mg zero ', l + 1), below.n * below.n), at.zero, below.n * below.n);
      this.hsCycle(pass, l + 1);
    }
    if (l === 0) {
      this.hsRun(pass, 'hsProlong0', 'hsProlong0', this.arg4('none', 0), at.prolong, this.N * this.N);
    } else {
      const here = this.mg[l - 1];
      this.hsRun(pass, 'hsProlong', this.nameOf('hsProlong:', l), this.arg4(this.nameOf('mg level ', l), here.n), at.prolong, here.n * here.n);
    }
    this.hsSmoothLevel(pass, l, MG_SWEEPS);
  }

  /**
   * The lasting current: forces, then its own projection, on the M grid.
   *
   * Its args are under a name nothing else in a step writes (PLAN 46r). They
   * were under 'current grid', which the swirl's projection and the open
   * plate's addCurrent also wrote, each with its own numbers: z here is
   * whether the boil runs (currentForces takes the boil's density rise for
   * the clamped linear one), z there is Depth Drag's exponent. A buffer holds
   * what was written to it last before the submit (`arg`), and on the open
   * plate that was addCurrent's, so currentForces read Depth Drag as the
   * boil. Measured on a 64² open plate, upright, a 30 K spot, one step
   * (`npm run argnames`): at Depth Drag 1.5 and Heat 0 the current came to
   * 0.33 against the 0.0094 it has at Depth Drag 0, the boil's uncapped rise
   * with no boil; and at Heat 1 and Depth Drag 0 a 70 K spot's current sat
   * at its cap, the boil's rise not read at all. A thin gap's addCurrent
   * already had a name of its own ('current grid thin'), so the looks, which
   * all open thin, never showed it.
   */
  protected stepCurrent(pass: GPUComputePassEncoder): void {
    const m = this.arg('current step', [0, this.M, this.boilLive ? 1 : 0, 0]);
    this.run(pass, 'currentForces', this.cur.write, [this.cur.read, this.vel.read, this.dye.read], m, this.M);
    this.cur.swap();
    this.run(pass, 'curDivergence', this.curDiv, [this.cur.read], m, this.M);
    for (let k = 0; k < CURRENT_ITERS; k++) {
      this.run(pass, 'curPressure', this.curP.write, [this.curP.read, this.curDiv], m, this.M);
      this.curP.swap();
    }
    this.run(pass, 'curGradient', this.cur.write, [this.cur.read, this.curP.read], m, this.M);
    this.cur.swap();
  }

  /**
   * The dye's molecular diffusion and along-flow dispersion (`dyeDisperse`,
   * PLAN 18h, 46k), or nothing when both diffusion terms are zero (`dm <= 0`
   * and `kappaT <= 0` or `dispCells <= 0`, as on Classic and the thirteen
   * other looks with Diffusion Rate at 0) and Oil Bodies is not unspreading.
   *
   * Read in the code (2026-11-13): the stage's gate had `dispCells > 0 || …`
   * in front of the diffusion check, from when shear dispersion was always on,
   * so every moving step ran `dyeDisperse` (one full-grid dispatch, 25 loads
   * of the rgba32float dye a cell) even with `dm = 0` and `kappaT = 0`. In
   * `wgsl/fluid/dye.ts`, `getDisp` returns `vec3f(dm + fac * v.x², dm + fac *
   * v.y², fac * v.x * v.y)` where `shear = kappaT * gapRel² * |v|²` and `v =
   * vel * dispCells`. When `dm = 0` and either `kappaT = 0` or `dispCells =
   * 0`, `getDisp` is `vec3f(0)` at every cell, every face flux `fluxX` and
   * `fluxY` is `±0`, and `here + netFlux` writes back the cell's own dye bit
   * for bit (the previous step's `decayDye` clamped every channel to `+0.0` or
   * above, so `x + (±0.0)` is `x`).
   *
   * Oil Bodies (`bodies`: `bodiesOn && !bodiesFresh`) stays outside the gate:
   * `bodyUnspread` (`wgsl/fluid/oil.ts`) writes `max(dye - spread, 0) +
   * max(kept, 0)`, and because `slump` and `decayDye` at the end of the step
   * before act on `this.dye` alone and not `this.oilDye`, a cell where `dye`
   * dropped below `oilDye` is raised back to `oilDye` by that clamp, and a
   * cell with both above zero computes `(dye - od) + od` in float32, which is
   * not bit-identical to `dye` across different exponents.
   */
  /**
   * Hold Apart's stress for this step's forcesB (PLAN 18d-6): the dye blurred onto the stress's own grid (four passes
   * of holdSoft, along x and y a cell apart and again `HOLD_APART_WIDER` apart, between the two textures) and the
   * stress's divergence taken there, while the dial is up. With the dial at 0 the dye itself, which fills the binding
   * and is not read (S.tension is 0 there).
   */
  protected holdSoftStep(pass: GPUComputePassEncoder, p: GpuStepParams): GPUTexture {
    if (!((p.holdApart ?? 0) > 0)) return this.dye.read;
    this.ensureHoldApart();
    const m = this.L * HOLD_APART_FINE;
    const w = HOLD_APART_WIDER;
    this.run(pass, 'holdSoft', this.holdForce!, [this.dye.read], this.arg('hold x', [1, 0, 0, 0]), m);
    this.run(pass, 'holdSoft', this.holdSoft!, [this.holdForce!], this.arg('hold y', [0, 1, 0, 0]), m);
    this.run(pass, 'holdSoft', this.holdForce!, [this.holdSoft!], this.arg('hold wide x', [w, 0, 0, 0]), m);
    this.run(pass, 'holdSoft', this.holdSoft!, [this.holdForce!], this.arg('hold wide y', [0, w, 0, 0]), m);
    // A.a.x: how far from the open rim the stress starts, in these cells: the blur's reach (2 + 2w), the two differences' (2) and one over.
    this.run(pass, 'holdStress', this.holdForce!, [this.holdSoft!], this.arg('hold stress', [5 + 2 * w, 0, 0, 0]), m);
    return this.holdForce!;
  }

  protected disperseWanted(dm: number, kappaT: number, dispCells: number, bodies: boolean): boolean {
    return bodies || dm > 0 || (kappaT > 0 && dispCells > 0);
  }

  protected disperseDye(pass: GPUComputePassEncoder, dm: number, kappaT: number, dispCells: number, dispCap: number, bodies: boolean): void {
    if (!this.disperseWanted(dm, kappaT, dispCells, bodies)) return;
    this.run(pass, 'dyeDisperse', this.dye.write, [this.dye.read, this.velForced, this.squeeze.read],
      this.arg('dye disperse', [dm, kappaT, REST_GAP, dispCells, dispCap, 0, 0, 0]));
    this.dye.swap();
    if (bodies) {
      const od = this.oilDye!;
      // Keep oil's pre-dispersion share in scratchB for bodyUnspread
      this.run(pass, 'scaleDye', this.scratchB, [od.read], this.arg('scale one', [1, 0, 0, 0]));
      this.run(pass, 'dyeDisperse', od.write, [od.read, this.velForced, this.squeeze.read],
        this.arg('dye disperse oil', [dm, kappaT, REST_GAP, dispCells, dispCap, 0, 0, 0]));
      od.swap();
      this.run(pass, 'bodyUnspread', this.dye.write, [this.dye.read, od.read, this.scratchB], this.arg('unspread dye', [0, 0, 0, 0]));
      this.run(pass, 'bodyUnspread', od.write, [this.dye.read, od.read, this.scratchB], this.arg('unspread oil', [0, 0, 0, 1]));
      this.dye.swap();
      od.swap();
    }
  }

  /**
   * The poured liquids' two fields, carried as the step carries the dye
   * (`how`: the thin gap's substepped carry, MacCormack, or the old plate's
   * bodyAdvect), or not at all while nothing has been poured since the plate
   * was last cleared (liquidsLive).
   *
   * Read in the code (2026-11-13): every step carried both, at every look,
   * though most never pour a liquid: two MacCormack advections (three
   * dispatches each) or two substepped carries (a dispatch a substep and the
   * glass's drift) of fields that are zero. Every one of those kernels is a
   * carry, a sum of the field's own values times weights (fluxes, a
   * bilinear backtrace and its correction clamped to the neighbours' range,
   * airShed's gather of what dry cells hold), so a field of zeros comes out
   * zeros, and skipping it leaves the same zeros in whichever half of the
   * pair is read. Nothing else reads the carry's side effects: airGive's
   * shares are worked out again, from the air, before every carry that takes
   * them. The gate is the one stepLiquids has for the liquids' forces
   * (15e-1) and chemLive is for the reaction's grid. `npm run encode` holds
   * both ways of it: no carry on a plate never poured on or cleared, and
   * the carries back, open plate and thin gap, after one drop.
   */
  protected carryLiquids(pass: GPUComputePassEncoder, how: 'thin' | 'mac' | 'pressed', args: GPUBuffer | null, disp = 0, at?: GPUBuffer[]): void {
    if (!this.liquidsLive) return;
    this.carryLiquid(pass, this.liquids0, how, args, disp, at);
    this.carryLiquid(pass, this.liquids1, how, args, disp, at);
  }

  private carryLiquid(pass: GPUComputePassEncoder, f: PingPong, how: 'thin' | 'mac' | 'pressed', args: GPUBuffer | null, disp: number, at?: GPUBuffer[]): void {
    if (how === 'mac') { this.macCormack(pass, f, this.velForced, disp, 'dye'); return; }
    if (how === 'thin') { this.carrySubsteps(pass, 'bodyAdvect', f, args!, undefined, at); return; }
    this.runPressed(pass, 'bodyAdvect', f.write, [f.read, this.velForced], args!);
    f.swap();
  }

  protected macCormack(pass: GPUComputePassEncoder, field: PingPong, velTex: GPUTexture, disp: number, label: string): void {
    const fwd = this.arg('advect forward', [disp, 0, 0, 0]);
    const back = this.arg('advect back', [-disp, 0, 0, 0]);
    const phi0 = field.read;
    this.run(pass, 'advect', this.scratchA, [phi0, velTex, this.sampler], fwd);
    this.run(pass, 'advect', this.scratchB, [this.scratchA, velTex, this.sampler], back);
    // The dye is an amount and thins where the flow spreads (see macCormack);
    // the velocity is carried as it was.
    const last = label === 'dye' ? this.arg('advect dye conserving', [disp, 1, 0, 0]) : fwd;
    this.run(pass, 'macCormack', field.write, [phi0, this.scratchA, this.scratchB, velTex, this.sampler], last);
    field.swap();
  }
}
