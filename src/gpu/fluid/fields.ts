/**
 * The fields a look makes the first time it needs them (the mix, the film, the reaction's
 * grids, the thin gap's), the getters the frame loop reads, and the dispatch helpers the
 * passes above share. Part of the solver's class chain; the map is at the top of `gpu/fluid.ts`.
 */

import { PingPong, bindGroup } from '../kit';
import { RIM_SAMPLES, kernel } from '../wgsl/fluid';
import type { GpuStepParams } from '../solverTypes';
import type { SloshDrive } from '../../lib/slosh';
import { DISH_GAP_RANGE, dragSeconds } from '../../lib/turntable';
import { ferroEffectiveNu } from '../../lib/liquidProps';
import { WebGPUAir } from '../air';
import { StandingFilm } from '../standing';
import { fieldOnAxis, MAGNET_BR, SPIKE_B_REF } from '../wgsl/spikes';
import { AIR_CAPACITY, REST_GAP, CARRY_COURANT, CARRY_CLAMP, CARRY_SUB_BYTES, FERRO_NU, FILM_GRID, GAP_METRES, LIES_B0, BZ_GRID, LIES_GRID, OIL_TENSION_SIGMA, OIL_THICKNESS, SWIRL_DISH_MIN, SWIRL_SPIN_MIN, liftGrid, GRAIN_PERIOD, VEL, R32, RGBA32, HOLD_APART_FINE, oilBodyLn, oilNuOf, oilRhoOf, type FieldStats, thinGapViscosity, NU_REF, THIN_GAP_THICKNESS } from './constants';
import { indexPower } from '../../lib/rheology';
import { CLAMP_BUILDS } from './behind';
import { FluidCore } from './core';

/** The momentum flux of a gap's parabolic flow against its mean's, ∫u²/(ū²h) = 6/5 (thinMomentum). */
export const MOMENTUM_GAP = 6 / 5;
import { WARM_FIT } from '../wgsl/thinWarm';
import { KRYLOV_FLOATS } from '../wgsl/thinKrylov';
import { FineDye } from '../fineDye';
import type { CloseupWindow } from '../closeupWindow';

export class FluidFields extends FluidCore {
  /** The same, for the hands (PlateSolver.thinGapLive). */
  get thinGapLive(): boolean { return this.thinLive; }
  get oilCover(): number { return this.oilPoured; }
  get chemistryLive(): { rxn: boolean; lies: boolean } { return { rxn: this.rxnLive, lies: this.liesLive }; }
  /** For the harness: whether the phase stage is running at all. */
  get phaseIsLive(): boolean { return this.phaseLive; }

  /** Ferrofluid kinematic viscosity including Shliomis (1972) rotational viscosity under the active magnet (PLAN 38s). */
  protected ferroNuFor(p: GpuStepParams): number {
    if (p.ferroViscosity !== undefined) return p.ferroViscosity;
    if (!(this.phaseLive && p.magnetStrength > 0.0001)) return FERRO_NU;
    const bShare = fieldOnAxis(p.magnetStrength, p.magnetHeight, p.magnetRadius);
    return ferroEffectiveNu(FERRO_NU, bShare * SPIKE_B_REF * MAGNET_BR);
  }

  /** Effective oil kinematic viscosity (m²/s): bottle-poured oil when Oil Thickness is left at its default (PLAN 38s). */
  protected oilNuEffective(oilThickness?: number): number {
    if (this.oilNuPoured !== null && (!Number.isFinite(oilThickness) || oilThickness === OIL_THICKNESS)) return this.oilNuPoured;
    return oilNuOf(oilThickness);
  }

  /** Effective oil density (g/cm³): bottle-poured oil when Oil Weight is left at its default (PLAN 38s). */
  protected oilDensityGcm3Effective(oilWeight?: number): number {
    if (this.oilRhoPoured !== null && (!Number.isFinite(oilWeight) || oilWeight === -0.05)) return this.oilRhoPoured;
    const w = Number.isFinite(oilWeight) ? Math.max(-1, Math.min(1, oilWeight as number)) : -0.05;
    return Math.max(0.2, 1 + w * 2.4);
  }

  /** Effective oil buoyancy offset in dye units for `S.oilRho` (`writeSim`, PLAN 27f-9c, 38s). */
  protected oilRhoEffective(oilWeight?: number): number {
    if (this.oilRhoPoured !== null && (!Number.isFinite(oilWeight) || oilWeight === -0.05)) {
      return 1.25 * (this.oilRhoPoured - 1);
    }
    return oilRhoOf(oilWeight);
  }

  /** ln(ρ_oil · ν_oil / (ρ_w · ν)) for hsPrep, capFaces, and hsLiftRelaxOil (PLAN 38s). */
  protected oilBodyLnEffective(nu: number, oilThickness?: number, oilWeight?: number): number {
    if (this.oilNuPoured === null && this.oilRhoPoured === null) return oilBodyLn(nu, oilThickness);
    return Math.log((this.oilDensityGcm3Effective(oilWeight) * this.oilNuEffective(oilThickness)) / nu);
  }

  /**
   * The pair's reduced mobility, which an edge's waves relax at (capFaces' account in passes.ts): S is σ·disp·N
   * times it. Here beside the ratio it is made of, and not in passes.ts, which is at its size's ceiling: the
   * step reads it too, to hold a bottle's pull to what the faces carry (bottle.ts, PLAN 59-37b).
   */
  protected capPair(p: GpuStepParams): number {
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    return NU_REF / nu / (1 + Math.exp(this.oilBodyLnEffective(nu, p.oilThickness, p.oilWeight)));
  }

  /**
   * `arg` with four numbers and no array to carry them: for the multigrids'
   * sweeps, the most asked of all, where the array literal a call is written
   * with was most of what was left of a step's garbage (`npm run encode`).
   */
  protected arg4(name: string, x: number, y = 0, z = 0, w = 0): GPUBuffer {
    const v = this.argScratch;
    v[0] = x; v[1] = y; v[2] = z; v[3] = w; v[4] = 0; v[5] = 0; v[6] = 0; v[7] = 0;
    return this.argWrite(name);
  }

  /**
   * The timestamp pair the particles ask for by name, made once (PLAN 46v-4):
   * `stepParticles` wrote the arrow where it passed it, a new one every step
   * that stages were being timed.
   */
  protected readonly particleTiming = (label: string) => this.profiler.pass(label);

  /**
   * The same for all eight (PLAN 46v-3): every args literal `step` wrote was
   * a new array a dispatch.
   */
  protected arg8(name: string, a: number, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0): GPUBuffer {
    const v = this.argScratch;
    v[0] = a; v[1] = b; v[2] = c; v[3] = d; v[4] = e; v[5] = f; v[6] = g; v[7] = h;
    return this.argWrite(name);
  }

  /**
   * The thin gap's momentum carried along itself, ρ(u·∇)u, as the args of the
   * `phaseMomentum` kernel (wgsl/fluid/phaseForces.ts): [the trace's reach,
   * every liquid's share (1) or the ferrofluid's alone (0), 0, 0]; a reach of
   * 0 carries nothing.
   *
   * What was there. When the plate became a Hele-Shaw cell (PLAN §18a,
   * wgsl/thinGap.ts) the velocity stopped carrying itself: in a gap the
   * inertial term is weighed against the glass's drag, their ratio the
   * reduced Reynolds number Re·h/L, under a tenth for the oils, and the carry
   * was dropped for the step's time, a shortcut written down there. Only the
   * ferrofluid's share was put back (PLAN 29c), because a drop dragged at
   * the hand's speed outran its own momentum. That left nothing on the plate
   * able to carry itself, and the Rings tool is nothing else: a vortex pair
   * is two cores of spin, each moved by the flow of the other, and on the
   * plate without the carry a pair laid in water (Thickness 0, drag time
   * 0.33 s) stood where it was laid and faded at the drag time, 0.0002 of the
   * plate in a second where its own law sends it 0.09 (`npm run rings`, the
   * control).
   *
   * Now. Every liquid's momentum travels, on every thin gap, with the share
   * of it a gap carries: averaged across a gap whose flow is a parabola, the
   * momentum flux is 6/5 of ū ū (∫ u² over the gap against ū² h), so the
   * velocity is traced back 6/5 of a step (MOMENTUM_GAP). Taking the curl, the
   * spin then rides the flow at 6/5 ū, and a pair's speed is 6/5 Γ/(4πb):
   * the gap-averaged law (Gondret and Rabaud 1997 take the same 6/5 for the
   * Kelvin–Helmholtz waves of a Hele-Shaw cell), held by `npm run rings`.
   * The pressure solve after the forces takes the divergence the carry
   * leaves, as the old plate's second projection did. One full-grid pass, the
   * open plate's own first-order carry (H2c-5). The ferrofluid's own carry
   * is that carry with its share, so with every liquid's momentum carried it
   * is not run as well; `inertia: 0` is the lab's control, the step before,
   * and keeps the ferrofluid's share as it was.
   */
  /*
   * The ferrofluid's own share stays switchable (19ak-36). `ferrohold` proves
   * the ferrofluid's carry is worth its drop's lead by running the drag with
   * `phaseMomentum: 0`, and once every liquid was carried that switch reached
   * nothing: the run without it read the lead it was meant to lose (6.86R
   * against 6.83R on the fifth shard, 12-06). So with every liquid carried,
   * `phaseMomentum: 0` carries every liquid but the ferrofluid (a.z, a share
   * of 1 − φ), which is the step the control means; off a ferrofluid look φ
   * is nothing and the two are the same carry.
   */
  protected thinMomentum(p: GpuStepParams, disp: number): [number, number, number, number] {
    if ((p.inertia ?? 1) > 0) return [disp * MOMENTUM_GAP, 1, this.phaseLive && (p.phaseMomentum ?? 1) <= 0 ? 1 : 0, 0];
    return this.phaseLive && (p.phaseMomentum ?? 1) > 0 ? [disp, 0, 0, 0] : [0, 0, 0, 0];
  }

  /**
   * The grid filter's three kernels in the dye's format (PLAN 18a-8c), with
   * the old plate's builds (WebGPUFluid.oldPlateBuilds). Every opening waited
   * for them until 18a-8c, though none had run them since 18a-8b took the
   * filter off the thin gap, which every look opens on: three compiles of the
   * show's wait for a stage that stayed dark. Built with the old plate's own
   * pipelines instead, they are waited for by a look that opens with Thin Gap
   * off and otherwise built off the frame when Thin Gap is first turned off
   * (prepareOldPlate), the plate staying thin until they are in, so the first
   * old step finds all three.
   */
  protected static gridBuilds(dye: GPUTextureFormat): [string, string][] {
    return (['dampGridCurv', 'dampGridLimit', 'dampGrid'] as const).map((name): [string, string] => [`${name}:${dye}`, kernel(name, dye)]);
  }

  /**
   * The grid's checkerboard out of the dye (dampGrid, and why), topped up to
   * GRID_DAMP a step on the old plate: `top` is what is left of it after the
   * Jacobi diffusion's 8a/(1+8a). None on a thin gap, whose faces lay no
   * checkerboard (GRID_DAMP's note, 18a-8b).
   *
   * All three kernels are asked before any runs. Each reads the one before
   * it, and `run` skips a kernel that failed to build and goes on to the
   * next, so a dampGridCurv that never built would leave dampGrid adding the
   * last field's scratchA into the dye, and the swap would hand the plate
   * that. All three or none, as the slump asks. They are built wherever the
   * old plate runs (gridBuilds); only a lab that forces `gridDamp` onto a
   * thin gap (`npm run grating`, section 7) builds them here, on its frame.
   * Three calls rather than a walk over a list: no closure made a step.
   */
  protected dampGrids(pass: GPUComputePassEncoder, top: number, bodiesOn: boolean): void {
    const f = this.dye.write.format;
    if (!this.pipeline('dampGridCurv', f) || !this.pipeline('dampGridLimit', f) || !this.pipeline('dampGrid', f)) return;
    const k = this.arg4('dye grid', top);
    this.dampGridOf(pass, this.dye, k);
    // The oil's share has the same grid in it, from the same faces.
    if (bodiesOn && this.oilDye) this.dampGridOf(pass, this.oilDye, k);
  }

  private dampGridOf(pass: GPUComputePassEncoder, field: PingPong, k: GPUBuffer): void {
    this.run(pass, 'dampGridCurv', this.scratchA, [field.read, field.write], k);
    this.run(pass, 'dampGridLimit', this.scratchB, [field.read, this.scratchA], k);
    this.run(pass, 'dampGrid', field.write, [field.read, this.scratchA, this.scratchB], k);
    field.swap();
  }


  /**
   * The names the multigrids ask for on every sweep (`mg smooth 3 1`,
   * `hsSmooth:3:1`), each made once. A template literal is a new string every
   * time it runs, and the map it is looked up in hashes it again: the two
   * V-cycles a step asked for some two hundred of each (`npm run encode`).
   * Each prefix is used with one separator, so the prefix alone keys the table.
   */
  protected nameOf(prefix: string, b: number, sep?: string, c?: number): string {
    let byB = this.names.get(prefix);
    if (!byB) { byB = new Map(); this.names.set(prefix, byB); }
    let byC = byB.get(b);
    if (!byC) { byC = new Map(); byB.set(b, byC); }
    const k = c ?? -1;
    let name = byC.get(k);
    if (name === undefined) { name = c === undefined ? `${prefix}${b}` : `${prefix}${b}${sep}${c}`; byC.set(k, name); }
    return name;
  }

  /**
   * carryClamped (wgsl/fluid/held.ts, PLAN 19ak-38d-2g): on a step whose
   * largest face asks past the clamp, each cell's kept outflow made what its
   * faces carry, so the planned carries hold each face over that. After
   * carryPlan, through the indirect slot it sizes after the pairs' (no
   * workgroups on any other step). Until it is built, the asked sum, which
   * holds a face tighter than it needs and never makes colour.
   */
  protected clampCarried(pass: GPUComputePassEncoder, disp: number): void {
    const pipe = this.pipelines.startsBuilt(CLAMP_BUILDS) ? this.thinPipe('carryClamped') : null;
    if (!pipe) return;
    const args = this.arg('carry courant', [0, 0, 0, 0, 0, disp, 1, REST_GAP]);
    const at = this.groupAt(this.groupAt(this.groupRoot, 'carry clamped'), args);
    at.group ??= bindGroup(this.device, pipe, [this.sim, args, this.carryFaces!, this.carrySub!]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, at.group);
    pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * this.substepPairs);
  }

  /**
   * The plan (carryCourant's second dispatch, wgsl/fluid/carry.ts; its own
   * pipeline, carryPlan, until PLAN 53-12d-3b): the step's substeps from the
   * Courant pass's largest face, one thread. A.a.x above zero picks it. It reads the gap and the mobility at that face
   * for the fastest the solver has carried (PLAN 47p-7c-2w-d-3), so its bind
   * group follows the squeeze's ping-pong, and A.b.w is the rest gap. And
   * the parts of that face (PLAN 47p-7c-2w-d-3b): the solve's faces, the
   * forces' u*, the faces as carried and the oil's share, so it follows the
   * mix's ping-pong too (a 1×1 blank with no oil, read as none).
   */
  protected runCarryPlan(pass: GPUComputePassEncoder): void {
    const pipe = this.thinPipe('carryCourant');
    if (!pipe) return;
    const args = this.arg('carry plan', [CARRY_COURANT, this.substepsNow, Math.ceil(this.N / 8), this.pairsNow, CARRY_CLAMP, this.capNow, this.substepPairs, REST_GAP]);
    const oil = this.mixLive && this.mix ? this.mix.read : this.blank('rgba');
    const at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'carry plan'), args), this.squeeze.read), oil);
    at.group ??= bindGroup(this.device, pipe, [this.sim, args, this.carryMost!, this.carryInd!, this.carrySub!, this.squeeze.read, this.hsMob!, this.hsFlow!, this.hsFlowStar!, this.carryFaces!, oil, this.blank('rgba')]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, at.group);
    pass.dispatchWorkgroups(1);
  }

  /** A thin-gap kernel's pipeline, prebuilt with the rest (THIN_GAP_KERNELS) under the same key, as hsRun asks it; `npm run carryheld` asks carryCourant (for its plan) and carryClamped by it. */
  private thinPipe(name: string): GPUComputePipeline | null {
    return this.pipelines.computePipeline(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
  }

  /*
    The old plate's carries of an amount (PLAN 19ak-38d-2f): bodyAdvect, the
    oil's share's bodyAdvectSharp and both shares' bodyAdvectSplit read the
    step's faces where pressedFaces kept them, in the pressure's slot, and
    hold each to its donor's share of what it holds (wgsl/fluid/held.ts). The
    faces are built once a step, before the first of them: the advect dye
    stage marks them stale, and none of what they read (the forced velocity,
    the pressure) changes between its carries. Until pressedFaces is built
    the carries wait, as they wait for their own pipelines.
  */
  private static readonly KEPT_CARRIES = new Set(['bodyAdvect', 'bodyAdvectSharp', 'bodyAdvectSplit']);
  /** Whether the old plate's kept faces are last step's: set by the advect dye stage, cleared once pressedFaces has run. */
  protected pressedStale = true;
  private pressedKept: GPUBuffer | null = null;

  /** What a pressed carry binds after the textures it writes: the pressure, or a held carry's kept faces (null until pressedFaces is built). */
  protected pressSlot(pass: GPUComputePassEncoder, name: string, vel: GPUTexture, args: GPUBuffer): GPUBuffer | null {
    if (!FluidFields.KEPT_CARRIES.has(name)) return this.press;
    const pipe = this.pipeline('pressedFaces', 'r32float');
    if (!pipe) return null;
    this.pressedKept ??= this.disposer.track(this.device.createBuffer({ label: 'pressed faces', size: Math.max(16, 16 * this.N * this.N), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
    if (this.pressedStale) {
      const at = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'pressed faces'), vel), args);
      at.group ??= bindGroup(this.device, pipe, [this.sim, args, vel, this.press, this.pressedKept]);
      pass.setPipeline(pipe);
      pass.setBindGroup(0, at.group);
      const w = Math.ceil(this.N / 8);
      pass.dispatchWorkgroups(w, w);
      this.pressedStale = false;
    }
    return this.pressedKept;
  }

  /** As run, with the pressure buffer bound after the texture written (a held carry: the step's kept faces, pressSlot). */
  protected runPressed(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, reads: GPUTexture[], args: GPUBuffer): void {
    const pipe = this.pipeline(name, dst.format);
    if (!pipe) return;
    const press = this.pressSlot(pass, name, reads[reads.length - 1], args);
    if (!press) return;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'press'), pipe), dst), args);
    for (let i = 0; i < reads.length; i++) at = this.groupAt(at, reads[i]);
    let group = at.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...reads, dst, press]);
      at.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /** As runPressed, for a kernel that writes two textures (bodyAdvectSplit): the reads, both written, then the pressure. */
  protected runPressed2(pass: GPUComputePassEncoder, name: string, dst0: GPUTexture, dst1: GPUTexture, reads: GPUTexture[], args: GPUBuffer): void {
    const pipe = this.pipeline(name, dst0.format);
    if (!pipe) return;
    const press = this.pressSlot(pass, name, reads[reads.length - 1], args);
    if (!press) return;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'press'), pipe), dst0), dst1), args);
    for (let i = 0; i < reads.length; i++) at = this.groupAt(at, reads[i]);
    let group = at.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...reads, dst0, dst1, press]);
      at.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /** The gap the ferrofluid has seen, made zero (unprimed) the first time. */
  protected ensurePhaseGap(): GPUBuffer {
    if (!this.phaseGap) {
      this.phaseGap = this.disposer.track(this.device.createBuffer({ label: 'phase gap seen', size: Math.max(16, this.N * this.N * 4), usage: GPUBufferUsage.STORAGE }));
    }
    return this.phaseGap;
  }

  /**
   * The gap the oil has seen, made zero (unprimed) the first time, then each
   * trough cell's bead (the liquid stood past its gap) and the oil in it
   * (mixVolumed in wgsl/fluid.ts, PLAN 47p-7c-2w-d-3e), read by lab.mixBead.
   * COPY_DST for clearMixBead's write: without it the write failed validation
   * and a cleared mix kept its beads' oil (`npm run droplaw`'s first line, 2w-d-3h).
   */
  protected ensureMixGap(): GPUBuffer {
    if (!this.mixGap) {
      this.mixGap = this.disposer.track(this.device.createBuffer({ label: 'mix gap seen', size: Math.max(16, 3 * this.N * this.N * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
    }
    return this.mixGap;
  }

  /** Snapshot `squeeze.read` into a gap-seen storage buffer (`phaseGap` or `mixGap`) for the next step's volume carry. */
  protected runGapSeen(pass: GPUComputePassEncoder, prefix: string, buf: GPUBuffer): void {
    const pipe = this.pipeline('phaseGapSeen', R32);
    if (!pipe) return;
    const key = `${prefix}:${this.squeeze.read.label}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, this.arg('none', [0, 0, 0, 0]), this.squeeze.read, buf]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /** Record `sq` into `mixGap` before `squeezeUpdate` or after `mixAdvectSub` so oil volume carry sees the true pre-step gap. */
  protected runMixGapSeen(pass: GPUComputePassEncoder): void {
    this.runGapSeen(pass, 'mixGapSeen', this.ensureMixGap());
    this.mixGapPrimed = true;
  }

  /**
   * Snapshot `squeeze.read` into `mixGap` before `squeezeUpdate` alters the gap,
   * only while a thin-gap plate carries live oil (`this.mixLive`). Without
   * this gate, an oil-free thin plate clears `mixGapPrimed` every step
   * (`fluid.ts`) and dispatches `phaseGapSeen` on every step with no mix stage
   * to read it (PLAN 46w-2, H2c-3).
   */
  protected primeMixGap(pass: GPUComputePassEncoder, thin: boolean): void {
    if (thin && this.mixLive && !this.mixGapPrimed) this.runMixGapSeen(pass);
  }

  /** Each cell's east and north face for the ferrofluid's carry, kept once a step by phaseFaces (PLAN 52-13a-6). */
  protected ensurePhaseFaces(): GPUBuffer {
    if (!this.phaseFaces) {
      this.phaseFaces = this.disposer.track(this.device.createBuffer({ label: 'phase faces', size: Math.max(16, 2 * this.N * this.N * 4), usage: GPUBufferUsage.STORAGE }));
    }
    return this.phaseFaces;
  }

  /**
    Drive the slosh dish for the coming step (lib/slosh.ts SloshDrive: the tilt,
    the water's viscosity, the presses, and whether to lay it level first), or
    null to leave it out and at rest: the plate's thin stage is then the one it
    was before the dish existed, bit for bit. The visualizer decides, without a
    readback, when the dish has rung down (`SloshClock`).
  */
  setSlosh(drive: SloshDrive | null): void {
    if (!drive) { this.sloshDrive = null; this.sloshTex = null; this.sloshLevel = true; return; }
    this.sloshDrive = drive;
    if (drive.level) this.sloshLevel = true;
  }

  /** The dish's depth for the plate's drawing (red: both layers over the rest depth; green: the oil's share), while it is driven. */
  get sloshDepth(): GPUTexture | null { return this.sloshTex && this.slosh ? this.slosh.depth : null; }

  protected writeSplatArgs(count: number, scale = 1, angle = 0): void {
    const buf = new ArrayBuffer(32);
    new Uint32Array(buf, 0, 1)[0] = count;
    new Float32Array(buf, 4, 6).set([this.N, this.L, scale, angle, Math.cos(angle), Math.sin(angle)]);
    this.device.queue.writeBuffer(this.splatArgs, 0, buf);
  }

  /**
   * Birth and motion for the particle population, building or releasing it
   * as the amount crosses zero.
   *
   * The population is sized by the grid, so a rung change takes it with the
   * rest of the solver — a new `WebGPUFluid` is built and this one is
   * disposed, and the particles go with it. They do not survive the change,
   * which is right: they carry positions in a field that no longer exists.
   */
  /**
   * The bubbles this plate is carrying, from `BubbleField.packed`.
   *
   * Called by the frame rather than the step: the list is the renderer's
   * bookkeeping and moves at the frame's pace, and stamping the same
   * positions again on every one of the step's iterations would cost the
   * splat several times over for one picture.
   */
  /**
   * How much of the plate the air is taking, or 0 when nothing is excluding.
   *
   * The budget servo needs it: the exclusion is a multiply, so the dye it
   * displaces leaves the field, and the servo is what keeps the plate's
   * total rather than a ring at the rim (H6 · A).
   */
  get airDisplacing(): number { return this.airPush > 0 ? this.airCover : 0; }

  protected ensureMix(): PingPong {
    if (!this.mix) {
      this.mix = new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'mix');
      const enc = this.device.createCommandEncoder({ label: 'mix clear' });
      const pass = enc.beginComputePass();
      for (const t of [this.mix.a, this.mix.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
    }
    return this.mix;
  }

  /** Lazy contact-film drainage clock field (`r32float`, PLAN 47z-3), cleared to 0 on first allocation. */
  protected ensureFilmDrain(): PingPong {
    if (!this.filmDrain) {
      this.filmDrain = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'film drain');
      const enc = this.device.createCommandEncoder({ label: 'film drain clear' });
      const pass = enc.beginComputePass();
      for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      pass.end();
      this.submit(enc);
    }
    return this.filmDrain;
  }

  /** Current drainage clock texture for `mixMu`/`mixFilm`/`capCurve`, or 1x1 zero blank when inactive. */
  protected drainTex(): GPUTexture {
    return this.filmDrainLive && this.filmDrain ? this.filmDrain.read : this.blank('r');
  }

  /** The clear film's fields (PLAN §20b), made the first time a plate asks for a film. */
  protected ensureFilm(): PingPong {
    if (!this.film) {
      const n = Math.min(FILM_GRID, this.N);
      this.film = new PingPong(this.device, this.disposer, [n, n], 'rgba32float', 'film');
      this.filmP = this.disposer.track(this.device.createTexture({
        label: 'film pressure', size: [n, n], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.film;
  }

  /** Whether a clear film is on the plate (PLAN §20b). */
  get filmOn(): boolean { return this.filmLaid > 0; }

  protected ensureRxn(): PingPong {
    if (!this.rxn) {
      this.rxn = new PingPong(this.device, this.disposer, [BZ_GRID, BZ_GRID], 'rgba32float', 'rxn');
      const enc = this.device.createCommandEncoder({ label: 'rxn clear' });
      const pass = enc.beginComputePass();
      for (const t of [this.rxn.a, this.rxn.b]) this.fill(pass, t, [0, 0, 0, 0], BZ_GRID);
      pass.end();
      this.submit(enc);
    }
    return this.rxn;
  }

  /** An empty 1×1 phase, for a kernel that reads the ferrofluid when none is on the plate. */
  protected blankPhase(): GPUTexture {
    if (!this.blankPhaseTex) {
      this.blankPhaseTex = this.disposer.track(this.device.createTexture({ label: 'blank phase', size: [1, 1], format: R32, usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING }));
    }
    return this.blankPhaseTex;
  }

  protected ensureLies(): PingPong {
    if (!this.lies) {
      this.lies = new PingPong(this.device, this.disposer, [LIES_GRID, LIES_GRID], 'rgba32float', 'liesegang');
      this.fillLies();
    }
    return this.lies;
  }

  /*
    The Gray–Scott reaction's field in the dye's format, allocated on the first
    pour of Turing Reagent or step of Chemistry rather than for every look at
    startup (PLAN 46n, 50g). Full floats wherever the GPU can filter them
    (every Mac, and SwiftShader): a half float's step just under 1 is 1/2048,
    so feed × (1 − u) stalled short of 1 and shifted the labyrinth's stripe
    wavelength across rungs (`npm run turing`, line 1; PLAN 26d-5).
  */
  protected ensureChem(): PingPong {
    if (!this.chem) {
      this.chem = new PingPong(this.device, this.disposer, [this.N, this.N], this.dyeFormat, 'chem');
    }
    return this.chem;
  }

  /** The gel as it starts: B spread evenly, nothing else. */
  private fillLies(): void {
    const enc = this.device.createCommandEncoder({ label: 'liesegang fill' });
    const pass = enc.beginComputePass();
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    for (const t of [this.lies!.a, this.lies!.b]) this.fill(pass, t, [0, LIES_B0, 0, 0], LIES_GRID);
    pass.end();
    this.submit(enc);
  }

  /**
   * The oil's pressure round the open rim (rimLaplace, PLAN 18g-6): one row,
   * a sample about a cell of the rim apart, a multiple of the kernel's 64
   * threads and at most its arrays' RIM_SAMPLES (past 1024 cells round, a
   * 330 plate, the samples spread to a cell and a half and more; the
   * force they sum is a blur five cells wide). Zero until first written,
   * which on the old plate, whose rim is closed, it never is.
   */
  protected rimRing(): GPUTexture {
    if (!this.rimPhi) {
      const k = Math.min(RIM_SAMPLES, 64 * Math.ceil(Math.PI * this.N / 64));
      this.rimPhi = this.disposer.track(this.device.createTexture({
        label: 'rim oil pressure', size: [k, 1], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.rimPhi;
  }

  protected scratch(): GPUTexture {
    if (!this.scratchR) {
      this.scratchR = this.disposer.track(this.device.createTexture({
        label: 'scratch r', size: [this.N, this.N], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.scratchR;
  }

  protected ensureVelScratch(): GPUTexture {
    if (!this.velScratch) {
      this.velScratch = this.disposer.track(this.device.createTexture({
        label: 'velocity scratch', size: [this.N, this.N], format: VEL,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.velScratch;
  }

  protected ensureReach(): PingPong {
    if (!this.oilReach) this.oilReach = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'oil reach');
    return this.oilReach;
  }

  /**
   * The slump's solve (PLAN 18m-1a), made once: `x` the amount the sweeps
   * reach, a float a cell, and `faces` each cell's east then north face rate,
   * two floats a cell. Row-major, as the thin gap's buffers are.
   */
  protected ensureSlump(): { x: GPUBuffer; faces: GPUBuffer } {
    if (!this.slumpBufs) {
      const make = (label: string, floats: number) => this.disposer.track(this.device.createBuffer({ label, size: floats * 4, usage: GPUBufferUsage.STORAGE }));
      this.slumpBufs = { x: make('slump amount', this.N * this.N), faces: make('slump faces', 2 * this.N * this.N) };
    }
    return this.slumpBufs;
  }

  protected ensureOilDye(): PingPong {
    // A share just made starts from the plate as it is, as a stale one does
    // (the 'advect dye' stage, bodiesFresh): the oil already laid holds the
    // colour already in it.
    if (!this.oilDye) { this.oilDye = new PingPong(this.device, this.disposer, [this.N, this.N], this.dyeFormat, 'oil dye'); this.oilDyeStale = true; }
    return this.oilDye;
  }

  /** The water's share of the dye between the substeps of its carry with the oil's (PLAN 38w-33, carrySubsteps): made the first time Oil Bodies carries in one pass. */
  protected ensureWaterShare(): PingPong {
    if (!this.waterShare) this.waterShare = new PingPong(this.device, this.disposer, [this.N, this.N], this.dyeFormat, 'water share');
    return this.waterShare;
  }


  /** Whether the layer holds an allocated air field (bubbles or boil). */
  get airLive(): boolean { return this.air !== null; }

  /** The air field, allocated only once the layer carries a bubble or boil. */
  protected ensureAir(): WebGPUAir {
    if (!this.air) this.air = new WebGPUAir(this.device, this.N, AIR_CAPACITY);
    return this.air;
  }

  /**
   * The bubbles, from the list. Every pocket is laid with the wall surface
   * tension gives it (wgsl/air.ts), using half the live cover gap as a share
   * of the dish width.
   */
  setBubbles(packed: Float32Array, count: number, finger?: Float32Array, shape?: Float32Array): void {
    if (count <= 0 && !this.air) return;
    const air = this.ensureAir();
    if (count > 0) this.airQuietSeconds = 0;
    air.setBubbles(packed, count, 0.5 * this.coverGap * GAP_METRES / this.dishMetres, finger, shape);
  }

  /**
   * The splat, once a frame: the population drawn into the texture the
   * compositor adds. Encoded into the *frame's* encoder rather than a step's,
   * because several steps happen per frame and only the last one is seen.
   */
  splatParticles(enc: GPUCommandEncoder, timing?: (label: string) => GPURenderPassTimestampWrites | undefined): void {
    this.particles?.splat(enc, timing);
  }

  /** The closeup's fine dye (PLAN 47a-1, fineDye.ts), made when the closeup first asks for it. */
  protected fine: FineDye | null = null;

  /** Where the closeup looks, how much fine dye it shows and how sharp its edges are born (Fine Edges), for the next step (plateUniforms.ts); null stops it. */
  setCloseupWindow(w: CloseupWindow | null, amount: number, edge = 0): void {
    if (w && !this.fine) this.fine = new FineDye(this.device);
    this.fine?.setWindow(w, amount, edge);
    // A cut is drawn from this frame's own window and not the next step's (PLAN 47a-3h, `FineDye.cut`). Its own submit,
    // ahead of the frame's, and not counted as a write: no field of the solver changes, and a count would ask for a
    // readback, which the camera reads. With no window held the slot is the particles', if the look has any, and the
    // cut waits for the step: the plate would read their splat as the detail on this frame.
    if (this.fine?.cut && (this.fine.window || !this.particles)) {
      const enc = this.device.createCommandEncoder({ label: 'fine dye cut' });
      this.fine.step(enc, this.dye.read, this.velForced, this.N, 0, 0, 0, this.dishMetres, true);
      this.submitRead(enc);
    }
  }

  /** The window the fine detail is in, and how much the plate adds; null and 0 when there is none. */
  get fineWindow(): CloseupWindow | null { return this.fine?.window ?? null; }
  get fineStrength(): number { return this.fine?.strength ?? 0; }

  /** The fine detail the plate adds in the closeup, or null when there is none. */
  get fineDetail(): GPUTexture | null { return this.fine?.detail ?? null; }

  /** As dispatchBuf, over the grid in 8 × 8 tiles, with no args of its own. */
  protected dispatchBuf2(pass: GPUComputePassEncoder, name: string, key: string, resources: (GPUBuffer | GPUTexture)[]): void {
    const pipe = this.pipelines.computePipeline(name, kernel(name, 'r32float'));
    if (!pipe) return;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, this.arg('none', [0, 0, 0, 0]), ...resources]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /**
   * Whether the spun dish's swirl runs this step (see SWIRL_DISH_MIN): while
   * the dish and its liquid move against each other or the liquid is a
   * centrifuge, and for five of the slowest drag times after.
   */
  protected swirlWanted(p: GpuStepParams): boolean {
    const dish = Math.abs(p.spinDish ?? 0), spin = Math.abs(p.spinLiquid ?? 0);
    if (!Number.isFinite(dish) || !Number.isFinite(spin)) return false;
    const nu = Math.max(1e-7, p.spinNu ?? 1e-6);
    if (dish > SWIRL_DISH_MIN || spin > SWIRL_SPIN_MIN) {
      this.swirlTail = 5 * dragSeconds(nu, DISH_GAP_RANGE[1]);
      return true;
    }
    this.swirlTail -= Math.max(0, p.magnetSeconds ?? 1 / 60);
    return this.swirlTail > 0;
  }

  /** A 1×1 texture of zeros, for a pass whose optional field a plate does not have. */
  protected blank(kind: 'r' | 'rgba'): GPUTexture {
    if (!this.blankR || !this.blankRGBA) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      this.blankR = this.disposer.track(this.device.createTexture({ label: 'blank r', size: [1, 1], format: R32, usage }));
      this.blankRGBA = this.disposer.track(this.device.createTexture({ label: 'blank rgba', size: [1, 1], format: 'rgba32float', usage }));
    }
    return kind === 'r' ? this.blankR : this.blankRGBA;
  }

  /** Lazy 16-byte storage stand-in for `hsPrep`'s poured-shear buffer when no pad is down. */
  protected blankShear(): GPUBuffer {
    return (this.blankShearBuf ??= this.disposer.track(this.device.createBuffer({
      label: 'blank poured shear', size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    })));
  }

  protected ensurePouredShear(): PingPong {
    return (this.pouredShear ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'poured shear'));
  }

  protected ensureHsShearPoured(): GPUBuffer {
    return (this.hsShearPoured ??= this.disposer.track(this.device.createBuffer({
      label: 'thin gap poured shear thinning', size: Math.max(16, this.N * this.N * 4),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    })));
  }

  /** Lay a poured ink carrier's shear-thinning exponent into `pouredShear` (PLAN 37x-12a).
   *  Stored as positive `(1 - n) / 2` because `bodyAdvect` floors carried channels at 0. */
  protected layInkShear(pass: GPUComputePassEncoder, pad: GPUTexture, carrier: { share: number; lnNu: number; shearIndex?: number }): void {
    const p = carrier.shearIndex === undefined ? 0 : indexPower(carrier.shearIndex);
    if (p < 0) {
      const ps = this.ensurePouredShear();
      this.ensureHsShearPoured();
      if (!this.pouredShearLive) for (const t of [ps.a, ps.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      this.run(pass, 'inkSpecies', ps.write, [ps.read, pad, this.sampler], this.arg('ink poured shear', [Math.min(1, carrier.share), Math.max(0, carrier.lnNu), -p, 0]));
      ps.swap();
      this.pouredShearLive = true;
    } else if (this.pouredShearLive && this.pouredShear) {
      const ps = this.pouredShear;
      this.run(pass, 'inkSpecies', ps.write, [ps.read, pad, this.sampler], this.arg('ink poured shear clear', [Math.min(1, carrier.share), 0, 0, -1]));
      ps.swap();
    }
  }

  /** Replace `pouredShear` under a Newtonian pour laid in place (no push). */
  protected splatPouredShear(pass: GPUComputePassEncoder, x: number, y: number, radius: number, take: number): void {
    const ps = this.pouredShear;
    if (!ps) return;
    this.run(pass, 'speciesSplat', ps.write, [ps.read, this.squeeze.read], this.arg('poured shear clear', [x, y, radius, take, 0, 0, 0, -1]));
    ps.swap();
  }

  /** Resample a carried `pouredShear` field onto this solver's grid (`takeOver`). */
  protected takePouredShear(pass: GPUComputePassEncoder, tex: GPUTexture, n: number): void {
    const ps = this.ensurePouredShear();
    this.ensureHsShearPoured();
    this.run(pass, 'carryArea', ps.write, [tex], this.arg('carry poured shear', [n, this.N, 0, 0]));
    ps.swap();
    this.pouredShearLive = true;
  }

  /** Take the mix and the reactions off the plate (moved from inputs.ts to keep it under 100 KB). */
  clearChemistry(): void {
    const enc = this.device.createCommandEncoder({ label: 'clear chemistry' });
    const pass = enc.beginComputePass();
    if (this.mix) for (const t of [this.mix.a, this.mix.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.clearMixBead();
    if (this.filmDrain) for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.filmDrainLive = false;
    if (this.liquids0) for (const t of [this.liquids0.a, this.liquids0.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.liquids1) for (const t of [this.liquids1.a, this.liquids1.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.liquidsLive = false;
    if (this.surfaceHeight) this.surfaceHeight.clear(pass);
    if (this.species) for (const t of [this.species.a, this.species.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.pouredShear) for (const t of [this.pouredShear.a, this.pouredShear.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.speciesLive = false;
    this.pouredShearLive = false;
    this.solventLive = this.cloudFresh = false;
    this.gardenLive = this.gardenFresh = false;
    this.speciesClears++;
    this.speciesPoured = null;
    this.speciesSnap = null;
    this.pendingPlankton.length = 0;
    this.glowPlate?.reset();
    // With the oil gone its colour is the water's: the share is emptied, the dye kept.
    if (this.oilDye) for (const t of [this.oilDye.a, this.oilDye.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.oilPoured = 0;
    this.soapPoured = false;
    this.oilSigma = OIL_TENSION_SIGMA;
    this.oilNuPoured = null;
    this.oilRhoPoured = null;
    if (this.carrierWet) for (const t of [this.carrierWet.a, this.carrierWet.b]) this.fill(pass, t, [1, 0, 0, 1], this.N);
    this.carrierWetLive = false;
    if (this.rxn) for (const t of [this.rxn.a, this.rxn.b]) this.fill(pass, t, [0, 0, 0, 0], BZ_GRID);
    if (this.lies) for (const t of [this.lies.a, this.lies.b]) this.fill(pass, t, [0, LIES_B0, 0, 0], LIES_GRID);
    // Gray–Scott too: it was left out, so a look's coral kept growing, and
    // depositing, under the next look, in that look's colours.
    if (this.chem) for (const t of [this.chem.a, this.chem.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    pass.end();
    if (this.hsShearPoured) enc.clearBuffer(this.hsShearPoured);
    this.submit(enc);
    this.mixLive = false;
    this.rxnLive = false;
    this.liesLive = false;
    this.chemLive = false;
    this.reagentLive = false;
  }

  /**
   * The film's kernels built now, as prepareThinGap builds the thin gap's:
   * for checks, which measure the film from a magnet's first step. The app
   * builds them behind the show, the first time a magnet is close enough.
   */
  prepareFilm(): Promise<void> {
    if (!this.layer) this.layer = new StandingFilm(this.device, this.pipelines, this.disposer, this.N, this.dishMetres);
    return this.layer.prepare();
  }

  /**
   * Hold Apart's two fields (PLAN 18d-6; wgsl/fluid/forces.ts holdSoft and holdStress write them, forcesB reads the second), made the first time
   * the dial is up: `HOLD_APART_FINE` cells to the logical cell, and 32-bit, since the stress is a small difference of the blurred dye's
   * differences and 16 bits of it shook every straight edge (holdSoft has the number).
   */
  protected ensureHoldApart(): void {
    if (this.holdSoft && this.holdForce) return;
    const make = (label: string) => this.disposer.track(this.device.createTexture({
      label, size: [this.L * HOLD_APART_FINE, this.L * HOLD_APART_FINE], format: RGBA32,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.holdSoft = make('hold soft');
    this.holdForce = make('hold force');
  }

  /** The standing layer's window (see standOn), made once, zero until a film writes it. */
  protected ensureStand(): GPUTexture {
    if (!this.stand) {
      this.stand = this.disposer.track(this.device.createTexture({
        label: 'stand', size: [this.N, this.N], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.stand;
  }

  /** The thin-gap solver's storage, made once; returns the velocity snapshot. */
  protected ensureThinGap(): GPUTexture {
    if (!this.hsPrev) {
      this.hsPrev = this.disposer.track(this.device.createTexture({
        label: 'thin gap before forces', size: [this.N, this.N], format: VEL,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
      const buf = (label: string, n: number) => this.disposer.track(this.device.createBuffer({ label, size: Math.max(16, n * n * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      this.hsMid = this.disposer.track(this.device.createTexture({
        label: 'thin gap after body forces', size: [this.N, this.N], format: VEL,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      }));
      // Each cell's mobility, the share of its rim face the oil holds shut (thinFace.ts, hsRim; PLAN 19ak-63 d-5),
      // the oil's own drive across that face (hsOilEdge; PLAN 18g-8e), the oil's open share of it, how fast the face pulls on the cell's oil and how fast the cell fills from behind (hsPrep; PLAN 18g-8i).
      this.hsMob = this.disposer.track(this.device.createBuffer({ label: 'thin gap mobility', size: 6 * this.N * this.N * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      // The share of each cell's viscosity the shear has taken (PLAN 53-17, wgsl/thinShear.ts): a clear liquid that
      // thins as it is sheared is read a step late and eased toward Carreau's value, so the state the easing needs
      // lives here, one float a cell, 0 (a Newtonian liquid) at rest. Never read with Shear Thinning at 0.
      this.hsShear = buf('thin gap shear thinning', this.N);
      // The tipped dish's closed circulation (PLAN 27f-5, hsBody): its Ψ, its right-hand side and the oil's drag.
      this.liftN = liftGrid(this.N);
      this.hsLiftSrc = this.disposer.track(this.device.createBuffer({ label: 'oil lift source', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE }));
      this.hsLiftPsi = this.disposer.track(this.device.createBuffer({ label: 'oil lift psi', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      this.hsLiftB = this.disposer.track(this.device.createBuffer({ label: 'oil lift drag', size: this.liftN * this.liftN * 4, usage: GPUBufferUsage.STORAGE }));
      // The sealed bottle's (PLAN 27f-9, wgsl/fluid/seal.ts): the same grid, a weight of its own.
      this.hsSealSrc = this.disposer.track(this.device.createBuffer({ label: 'seal source', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE }));
      this.hsSealPsi = this.disposer.track(this.device.createBuffer({ label: 'seal psi', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      // Turbulence's closed stir (PLAN 18a-25, wgsl/fluid/stir.ts): the same grid again.
      this.hsStirSrc = this.disposer.track(this.device.createBuffer({ label: 'stir source', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE }));
      this.hsStirPsi = this.disposer.track(this.device.createBuffer({ label: 'stir psi', size: this.liftN * this.liftN * 8, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      // The thin solve's own P, packed as the old solver's pressure is. The thin
      // carries read the faces since 18a-8 (hsFlow); hsGradient hands phaseAdvect's area form c·P
      // in that one (wgsl/thinGap.ts, hsGradient).
      this.hsP = buf('thin gap pressure', this.N);
      // The solve's faces, the flow's state, and what u* would carry through them (PLAN 18a-8, wgsl/thinFlow.ts).
      this.hsFlow = this.disposer.track(this.device.createBuffer({ label: 'thin gap faces', size: Math.max(16, 4 * this.N * this.N * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      this.hsFlowStar = this.disposer.track(this.device.createBuffer({ label: 'thin gap faces before', size: Math.max(16, 2 * this.N * this.N * 4), usage: GPUBufferUsage.STORAGE }));
      // The warm start's sums and fit, and the step before last's P (wgsl/thinWarm.ts, PLAN 38r-12).
      this.hsWarm = this.disposer.track(this.device.createBuffer({ label: 'thin warm start', size: (WARM_FIT + 4) * 4, usage: GPUBufferUsage.STORAGE }));
      this.hsP2 = buf('thin gap pressure before', this.N);
      // The Krylov step's start and last direction, packed as hsP, and its sums (wgsl/thinKrylov.ts, PLAN 48t-9).
      this.hsKrylovX = buf('thin solve start', this.N);
      this.hsKrylovD = buf('thin solve direction', this.N);
      this.hsKrylovK = this.disposer.track(this.device.createBuffer({ label: 'thin solve sums', size: KRYLOV_FLOATS * 4, usage: GPUBufferUsage.STORAGE }));
      this.hsGap = buf('thin gap before', this.N);
      this.hsPour = this.disposer.track(this.device.createBuffer({ label: 'thin pour', size: Math.max(16, this.N * this.N * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
      /*
        Each coarse level's rim, and its faces: every cell's east face, then
        every cell's north. The one pass's top level holds the levels below
        it too, as core.ts's `mg` does (wgsl/thinCoarse.ts, PLAN H2c-1).
      */
      const cellsOf = (l: number) => l !== this.tailLevel ? this.mg[l].n * this.mg[l].n : this.mg.slice(l).reduce((a, lv) => a + lv.n * lv.n, 0);
      this.hsMobC = this.mg.map((lv, l) => this.disposer.track(this.device.createBuffer({ label: `thin gap rim ${lv.n}`, size: Math.max(16, cellsOf(l) * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST })));
      this.hsFaceC = this.mg.map((lv, l) => this.disposer.track(this.device.createBuffer({ label: `thin gap faces ${lv.n}`, size: Math.max(16, 2 * cellsOf(l) * 4), usage: GPUBufferUsage.STORAGE })));
      this.carryMost = this.disposer.track(this.device.createBuffer({ label: 'carry courant', size: 16, usage: GPUBufferUsage.STORAGE }));
      this.carryInd = this.disposer.track(this.device.createBuffer({ label: 'carry pairs', size: 12 * (this.substepPairs + 1), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT }));
      this.carrySub = this.disposer.track(this.device.createBuffer({ label: 'carry substeps', size: CARRY_SUB_BYTES, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
      this.carryFaces = this.disposer.track(this.device.createBuffer({ label: 'carry faces', size: Math.max(16, 4 * this.N * this.N * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
      this.phaseInd = this.disposer.track(this.device.createBuffer({ label: 'phase substeps', size: 12 * this.substepMost, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT }));
      this.phaseSub = this.disposer.track(this.device.createBuffer({ label: 'phase share', size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
    }
    return this.hsPrev;
  }

  /**
   * The air edge's buffer (PLAN 38r-16): the capillary jump p_Γ at each liquid
   * cell on the front in its first half and each cell's PLIC distance to the
   * edge in its second (written by wetPrep, from FluidCover's wetPrepPass), or
   * a 16-byte zero buffer while no air stands under the glass, which the
   * kernels read as "no air edge" (arrayLength under n²): the old solve, bit
   * for bit.
   */
  protected wetJumpBuf(): GPUBuffer {
    return this.wetDirty && this.wetJump ? this.wetJump : this.wetJumpZero;
  }

  /** The flow the thin carries ride: the forced flow, less the glass's drift when it has one (driftCells). */
  protected ride(): GPUTexture {
    return this.riding ? this.velRide : this.velForced;
  }

  /** The last measurement, without asking for another. */
  get stats(): FieldStats { return this.statsLatest; }

  /** Whether any measurement has come back yet. */
  get measured(): boolean { return this.statsFresh; }

  /** Which copy the last measurement came from; it rises as fresh ones land. */
  get measuredSeq(): number { return this.statsLatest.at; }

  get rbDyeView(): Float32Array { return this.rbDye; }
  /** The dye readback's sequence: the newest copy issued, and the newest landed in `rbDyeView`. */
  get rbDyeIssued(): number { return this.rbRings.dye.issued; }
  /*
    The reading in rbDyeView, not the newest to land in the ring. A copy lands
    asynchronously and waits in the ring until the next readbackAsync copies
    it across, so the ring's `landed` ran up to a frame ahead of the view:
    Finger and Press, told their last move was in the reading, read the one
    before it and put the dye they had already moved down again, and the
    Finger added a third of what it stroked (npm run tools, +172 on 426).
  */
  get rbDyeLanded(): number { return this.rbDyeSeq; }
  get rbVelView(): Float32Array { return this.rbVel; }

  /** The pigment coordinates' crossfade. */
  get grainMix(): number {
    const c = Math.cos(Math.PI * (this.grainAge / GRAIN_PERIOD));
    return c * c;
  }

  /**
   * The pigment's coordinates, where the device can carry them. Named as the
   * WebGL solver names it, because that is what the plate asks both of them
   * for (`PlateSolver` in `lib/gpuFluid.ts`).
   */
  get grainTexture(): GPUTexture | null { return this.grain?.read ?? null; }

  /** The print stops: the plate shows the solver's dye alone again (no reaction on the plate, or a look that does not print). */
  endPrint(): void { this.printLive = false; }

  /** Submit count of writes to this solver's fields, so `WebGPUPlate.draw` packs only after a write (PLAN H2c-9). */
  get fieldWrites(): number { return this.reads.count; }

  /** The fields, for the compositor (P3) to read directly. */
  get fields() {
    return {
      writes: this.reads.count,
      dye: this.printLive && this.printDye ? this.printDye : this.dye.read,
      vel: this.vel.read,
      velForced: this.velForced,
      grain: this.grain?.read ?? null,
      /** The particle splat, or in the closeup the fine detail in its place (PLAN 47a-1); null with neither. */
      particles: this.fineDetail ?? (this.particles ? (this.particles.idle ? null : this.particles.target) : this.fine?.spare ?? null),
      /** The air field (H6), or null when no bubble or air edge is on this plate. */
      air: this.airOutLive && this.airOutTex ? this.airOutTex : this.air?.any ? this.air.field : null,
      /** The bubbles as that field was stamped from them, for the plate to draw each from its own disc (38h-15). */
      airGeo: this.air?.any ? this.air.geo : null,
      /** The second phase (H7), or null when none has been poured. */
      phase: this.phaseLive ? this.phase.read : null,
      /** The mix (oil, soap, acidity) and the reactions, or null where none. */
      mix: this.mixLive && this.mix ? this.mix.read : null,
      rxn: this.rxnLive && this.rxn ? this.rxn.read : null,
      lies: this.liesLive && this.lies ? this.lies.read : null,
      /** All of it packed for the plate (see packView), once a step has run. */
      view: this.viewTex,
      chem: this.chemLive && this.chem ? this.chem.read : null,
      /*
        The oil's own share of the dye (Oil Bodies, bodyPartition), or null
        when the oil carries no colour of its own or the plate shows a print:
        with it the pack lets a part-oil cell's two liquids pass the light
        side by side (packDyeBodies in wgsl/pack.ts, PLAN 47z-1).
      */
      oilDye: this.bodiesWanted && !this.oilDyeStale && this.oilDye && !(this.printLive && this.printDye) && this.mixLive && this.mix ? this.oilDye.read : null,
      /** The poured species field (carries scatter in b channel); with ouzo on the plate, the same with its cloud's scatter added (PLAN 48s, `cloudView`); with a chemical garden, the same with its precipitate's drag, index and scatter (PLAN 48t, `gardenView`). */
      species: this.gardenLive && this.gardenFresh && this.gardenView ? this.gardenView
        : !this.speciesLive || !this.species ? null : this.solventLive && this.cloudFresh && this.cloudView ? this.cloudView : this.species.read,
      /** The frame's soap film's thickness (PLAN 32d), or null when Soap Film is off. */
      soapFilm: this.soapPlate?.field ?? null,
      /** The tank's dye (PLAN 47n), or null when Tank is off: the plate draws it in its own place. */
      tank: this.tankPlate?.field ?? null,
      /** The cover glass's live gap, metres (PLAN 38r-17). */
      coverMetres: this.coverGap * GAP_METRES,
      /** The solver's field width, metres (PLAN 58-2): what the plate's own sums of metres a cell take (58-2b). */
      dishMetres: this.dishMetres,
      /** The shaken dish's standing wave (PLAN 48f), or null with no shaker. */
      faraday: this.shaken?.field ?? null,
      /** Free-surface and oil-layer height field in metres (PLAN 31s-1). */
      surfaceHeight: this.surfaceHeight?.live ? this.surfaceHeight.field : null,
      /** Clear carrier wetness mask (0 bare glass, 1 wet carrier; PLAN RM-F), or null when uniformly wet. */
      wet: this.carrierWetLive && this.carrierWet ? this.carrierWet.read : null,
      /** Marangoni pool layer thickness H = h / h₀ (`r32float`, PLAN 47g, 47g-4), or null while inactive. */
      layer: this.layerLive && this.dropLayer && this.layerDepthM > 0 ? this.dropLayer.read : null,
      /** Resting pool depth h₀ in metres (PLAN 47g-4), 0 while inactive. */
      layerMetres: this.layerLive && this.dropLayer && this.layerDepthM > 0 ? this.layerDepthM : 0,
      /** The water's glow (PLAN 48c), or null when Glow is off. */
      glow: this.glowPlate?.field ?? null,
      /** Live 2D Beris–Edwards Q-tensor active nematics field (`rgba32float`, PLAN 34a-18), or null when off. */
      nematicQ: this.nematicPlate?.field ?? null,
      /** The elastic liquid's stretch (Cxx, Cxy, Cyy, and the share that holds no threads) (`rgba32float`, PLAN 34a-22-polymer), or null when its lens is off. */
      polymerC: this.polymerPlate?.field ?? null,
      /** The walking drops: (radius, how many, the dish's width, 1) then (x, y, vx, vy) each, metres (PLAN 34a-22-pilotwave), or null when their lens or the shaker is off. */
      walkers: this.faradayPlate?.drops ?? null,
      /** The bubbles' light and its glow in the liquid (`r16float`, `rgba16float`, PLAN 34a-22-sonoluminescence), or null when their lens is off. */
      sonoLight: this.sonoPlate?.light ?? null,
      sonoGlow: this.sonoPlate?.glow ?? null,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.particles?.dispose();
    this.particles = null;
    this.fine?.dispose();
    this.fine = null;
    this.air?.dispose();
    this.air = null;
    this.slosh?.dispose();
    this.soapPlate?.dispose();
    this.tankPlate?.dispose();
    this.tankPlate = null;
    this.faradayPlate?.dispose();
    this.faradayPlate = null;
    this.surfaceHeight?.dispose();
    this.surfaceHeight = null;
    this.glowPlate?.dispose();
    this.glowPlate = null;
    this.nematicPlate?.dispose();
    this.nematicPlate = null;
    this.polymerPlate?.dispose();
    this.polymerPlate = null;
    this.sonoPlate?.dispose();
    this.sonoPlate = null;
    this.cornPlate?.dispose();
    this.cornPlate = null;
    this.slosh = null;
    this.disposer.dispose();
    this.groups.clear();
    this.groupRoot = { kids: new Map() };
  }
}
