/**
 * Doubled sub-stepping when a poured oil edge runs on a slow step (PLAN
 * 38h-16cy-6d, 53-16r, 53-16v).
 *
 * What was wrong. At thirty steps a second, Classic's oil edge overshoots its
 * semi-implicit step: the pull's curvature is spread for a sixtieth of a
 * second so two drops join at the same pace across rates (`capPaceOf`,
 * PLAN 53-3k-1), which puts a thirtieth's worst wave past its stability bound
 * of 4 (5.2 to 5.6 on Oil and Water). No single step a frame passed both
 * `joinpace` and `filmrate` (the step-share clamp read `joinpace` 1.228 and
 * mist 2.32 %; scaling `CAP_LEAK` read 1.097; spreading at thirty's own width
 * merged drops). After 38h-16cy-6, `npm run filmrate` read 2.33 and 2.67 at
 * thirty against the limit of 2.4.
 *
 * What is here. When an open thin gap has a live poured oil edge (`mixLive`,
 * `faces`, not a sealed bottle whose own spread and cap live in `bottle.ts`)
 * and the step is at least `DOUBLE_SECONDS` long (halfway between sixty and
 * thirty steps a second, so jitter near sixty never triggers it and thirty
 * always does), the solver runs the coupled edge pull, pressure solve and
 * carries twice, each for half the step's `dt`, `disp` and `magnetSeconds`
 * (one sixtieth each at thirty).
 *
 * What stays outside (once per step, for the full `dt`, `disp` and seconds):
 * - Uploaded deltas (`applyDeltas`: kicks, strokes, velocity deltas), pours
 *   (`hsPour` saved/restored, `mixPours` consumed in half 1), `hands` and
 *   `breath` consumed once before the loop. A kick is already in `vel.read`
 *   before half 1, so half 2 starts from half 1's damped and projected flow
 *   and never lays the impulse twice.
 * - `stepAhead`, `stepAir`, `stepSloshDish`, `stepBeside`, `squeeze`,
 *   `viscosity`, `momentum`, `dye disperse` (on half 1's `velForced`),
 *   `dye grid`, `evaporate`, `marangoni`, `phase`, `phase displace`, `bodies`,
 *   `bz`, `liesegang`, `sharpen`, `grain`, `slump`, `decay`, `carrier wet`,
 *   `view`, and `particles`.
 *
 * What runs inside (twice, each for half the step):
 * - `thin gap keep` (`hsPrev = vel.read`), `magnet`, `maze force`,
 *   `phase capillary`, `phase tilt`, `mix force` (`capFaces`, `rimLaplace`,
 *   `mixForce`, `sealWeight`, `stepMixFilm`), `thin body`, `thin gap mid`,
 *   `confine`, `swirl`, `forces`, `thin gap` (`wetPrepareStep`, `thinProject`,
 *   `applySurfaceFlow`, `driftOff`), `wet`, `advect dye`, `wet shed`,
 *   `carry heat`, `mix` (`stepMixStage`, updating `mix.read` before half 2's
 *   `capFaces`), `species`, and `film` (only when Clear Film > 0.001, so
 *   `carryFilm` reads the matching half's `carrySub`/`carryInd`).
 * - Because `hsPrep` multiplies body and stirring forces by `k0 * halfSec`,
 *   running those terminal-velocity forces in both halves preserves the exact
 *   total impulse over the full step without halving them or breaking a
 *   one-shot uploaded delta.
 *
 * Queue-write isolation. Every `queue.writeBuffer` lands before the whole
 * command buffer executes, so half 2 must never overwrite a uniform slot read
 * by half 1:
 * - `argWrite` maps every uniform name in half 2 to a cached `<name> #2`
 *   buffer, isolating `arg`, `arg4`, `arg8`, `airArgs`, `mixArgs`, `hsTail`
 *   and `thinSolve`.
 * - `sim` is copied on the GPU timeline (`copyBufferToBuffer`, ordered with
 *   passes) from `simHalfBuf` (patching `S.disp` to half when no hand is down
 *   so `mixPhase`'s `flowCells` sees the half step, and `S.lampCool` to half
 *   so `mixForce` cools twice at half rate for the exact total exponential;
 *   `S.dt` stays full for `hsBody`'s `AIR_GUST`, and `S.holdCap` stays full so
 *   Hold Apart caps at the same speed) before half 1, and restored from
 *   `simFullBuf` right after half 2.
 * - `hsGap` (when primed) and `hsPour` are copied to scratch before half 1
 *   and restored before half 2 while `hsDivergence` reads the full `disp` in
 *   `A.b.x` and `A.b.y` (and `halfSec` in `capDrive`, `A.a.y`), so a press,
 *   pour or bubble arrival spreads evenly across both halves at sixty's speed
 *   rather than hitting half 1 at double speed.
 * - On half 2 with bubbles (`airCarry`), `airPair` hands `[field, field, …]`
 *   so half 1 drains `prev → field` once and half 2 treats the bubble as
 *   standing.
 * - When `stageTimings` is off, each pass segment carries a distinct profiler
 *   label (`solver step (1)`, `solver step (2)`, `solver step (tail)`); when
 *   on, half 2's stages carry a cached ` #2` suffix.
 * - At sixty steps a second, or with no oil edge, `doubled` is false and
 *   nothing here allocates, ends a pass, copies a buffer, or changes a label:
 *   the command stream is byte-for-byte today's.
 *
 * Kept out of `gpu/fluid.ts` and `gpu/fluid/passes.ts` so both stay under
 * their 100 KB size ceilings (`npm run sizes`).
 */

import type { GpuStepParams } from '../solverTypes';
import type { Disposer, GpuProfiler } from '../kit';
import { CAP_PACE_RATE } from '../wgsl/fluid/capFace';
import {
  AIR_SHEAR, GAP_METRES, LIFT_SWEEPS, LIQUID_DENSITY, LIQUID_FALL,
  NU_REF, OIL_LIFT, REST_GAP, ROCK_FALL, SIM_FLOATS, THIN_GAP_THICKNESS,
  dripWeightOf, lampCoolOf, oilLightnessOf, thinGapViscosity,
} from './constants';
import { list2, list3, list7, list8 } from './lists';
import { hypot } from '../../lib/hypot.ts';

/**
 * Shortest step length (seconds) that doubles the oil edge, solve and carries:
 * halfway between 60 Hz (0.0167 s) and 30 Hz (0.0333 s), so slight frame-rate
 * jitter near sixty never doubles and thirty always does.
 */
export const DOUBLE_SECONDS = 1.5 / CAP_PACE_RATE;

/** Whether this step runs the oil edge, pressure solve and carries in two half-steps. */
export function oilDoubleOn(
  thin: boolean,
  mixLive: boolean,
  faces: boolean,
  bottle: boolean,
  seconds: number | undefined,
): boolean {
  return thin && mixLive && faces && !bottle && seconds !== undefined && Number.isFinite(seconds) && seconds >= DOUBLE_SECONDS;
}

/** Callback surface `HalfStep.thinBody` needs from `WebGPUFluid`. */
export interface ThinBodyHost {
  readonly coverGap: number;
  readonly dishMetres: number;
  readonly liquidsLive: boolean;
  readonly phaseLive: boolean;
  readonly liftN: number;
  readonly hsLiftSrc: GPUBuffer | null;
  readonly hsLiftPsi: GPUBuffer | null;
  readonly hsLiftB: GPUBuffer | null;
  readonly vel: { read: GPUTexture; write: GPUTexture; swap(): void };
  readonly dye: { read: GPUTexture };
  readonly squeeze: { read: GPUTexture };
  readonly oilDye: { read: GPUTexture } | null;
  readonly liquids0: { read: GPUTexture };
  readonly liquids1: { read: GPUTexture };
  readonly phase: { read: GPUTexture };
  blank(kind: 'r' | 'rgba'): GPUTexture;
  blankPhase(): GPUTexture;
  ensureThinGap(): GPUTexture;
  liftReady(relax: string): boolean;
  oilBodyLnEffective(nu: number, oilThickness?: number, oilWeight?: number): number;
  liftKappaFor(p: GpuStepParams, kappa: number, seconds: number, disp: number): number;
  hsRun(pass: GPUComputePassEncoder, name: string, args: GPUBuffer, resources: (GPUBuffer | GPUTexture)[], count?: number): void;
  arg8(name: string, a: number, b?: number, c?: number, d?: number, e?: number, f?: number, g?: number, h?: number): GPUBuffer;
}

/** State the `HalfStep` controller needs to save/restore `sim`, `hsGap` and `hsPour` around the two halves. */
export interface HalfBuffers {
  readonly sim: GPUBuffer;
  readonly simData: ArrayBuffer;
  readonly hsGap: GPUBuffer | null;
  readonly hsPour: GPUBuffer | null;
  readonly stageEnc: GPUCommandEncoder | null;
  stagePass: GPUComputePassEncoder | null;
  readonly profiler: GpuProfiler;
  readonly N: number;
  readonly coverGap: number;
}

export class HalfStep {
  /** True while encoding either half of a doubled step. */
  active = false;
  /** True if the most recent step was doubled (so `askCarry` reports the half's seconds). */
  lastDoubled = false;
  /** Which half is being encoded (0 or 1); always 0 when not active. */
  index: 0 | 1 = 0;
  /** Full step's `disp`, read by `hsDivergence` override so press/pour/air stay at full-step rate. */
  fullDisp = 0;
  /** Half step's `dt`, `disp` and `seconds`. */
  halfDt = 0;
  halfDisp = 0;
  halfSec = 0;
  /** Saved `hsPrimed` from before half 1 (only restore `hsGap` before half 2 when primed). */
  private wasPrimed = false;
  private savedGardenSec = 1 / 60;
  /** Reusable `soapPlan` scratch so half-step soap pacing never overwrites the outer step's `soapNums`. */
  readonly soapNums = new Float64Array(8);
  /** Reusable step params object patched in-place for each doubled step (no per-frame allocation). */
  private readonly params = {} as GpuStepParams;

  /** Cached `<name> #2` keys so half 2 never allocates strings after its first doubled step. */
  private readonly argNames2 = new Map<string, string>();
  private readonly stageNames2 = new Map<string, string>();
  /** Cached 4-element `airPair` array for half 2 (`[field, field, give, in]`). */
  private readonly airTex2: GPUTexture[] = [];

  /** Lazy GPU buffers allocated only on the first doubled step. */
  private simFullBuf: GPUBuffer | null = null;
  private simHalfBuf: GPUBuffer | null = null;
  private hsGapSave: GPUBuffer | null = null;
  private hsPourSave: GPUBuffer | null = null;

  /** Bit-comparison caches for `simFullBuf` and `simHalfBuf` (matching `core.ts`'s `simWrite`). */
  private readonly simFullHeld = new Uint32Array(SIM_FLOATS);
  private readonly simHalfHeld = new Uint32Array(SIM_FLOATS);
  private readonly simPatch = new ArrayBuffer(SIM_FLOATS * 4);
  private readonly simPatchF = new Float32Array(this.simPatch);
  private readonly simPatchU = new Uint32Array(this.simPatch);
  private simFullWritten = false;
  private simHalfWritten = false;

  constructor(private readonly device: GPUDevice, private readonly disposer: Disposer) {}

  /** Uniform buffer key for the active half (unchanged on normal steps and half 1). */
  argName(name: string): string {
    if (!this.active || this.index === 0) return name;
    let out = this.argNames2.get(name);
    if (out === undefined) { out = `${name} #2`; this.argNames2.set(name, out); }
    return out;
  }

  /** Stage profiler label for the active half (unchanged on normal steps and half 1). */
  stageLabel(label: string): string {
    if (!this.active || this.index === 0) return label;
    let out = this.stageNames2.get(label);
    if (out === undefined) { out = `${label} #2`; this.stageNames2.set(label, out); }
    return out;
  }

  /** Half 2's air texture list: the bubble stands still at `field`, so half 1 drains `prev → field` once. */
  airSecond(base: GPUTexture[]): GPUTexture[] {
    if (base.length < 4) return base;
    this.airTex2[0] = base[1];
    this.airTex2[1] = base[1];
    this.airTex2[2] = base[2];
    this.airTex2[3] = base[3];
    return this.airTex2;
  }

  /** Reuse one params object for the doubled step's halves with `dt` and `magnetSeconds` halved. */
  halfParams(p: GpuStepParams, halfDt: number, halfSec: number): GpuStepParams {
    const out = this.params as unknown as Record<string, unknown>;
    const src = p as unknown as Record<string, unknown>;
    for (const k in src) out[k] = src[k];
    this.params.dt = halfDt;
    this.params.magnetSeconds = halfSec;
    return this.params;
  }

  /**
   * Prepare for half 1: copy the half-step `sim` into `this.sim` and snapshot
   * `hsGap` (when primed) and `hsPour` before opening half 1's compute pass.
   */
  beforeFirst(
    enc: GPUCommandEncoder,
    host: HalfBuffers,
    fullDisp: number,
    fullDt: number,
    fullSec: number,
    hasHands: boolean,
    wasPrimed: boolean,
    gardenSec: number,
  ): number {
    this.active = true;
    this.lastDoubled = true;
    this.index = 0;
    this.fullDisp = fullDisp;
    this.halfDt = fullDt * 0.5;
    this.halfDisp = fullDisp * 0.5;
    this.halfSec = fullSec * 0.5;
    this.wasPrimed = wasPrimed;
    this.savedGardenSec = gardenSec;

    host.stagePass?.end();
    host.stagePass = null;

    const bytes = SIM_FLOATS * 4;
    this.simFullBuf ??= this.disposer.track(this.device.createBuffer({ label: 'sim full save', size: bytes, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
    this.simHalfBuf ??= this.disposer.track(this.device.createBuffer({ label: 'sim half', size: bytes, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));

    const srcU = new Uint32Array(host.simData);
    this.writeIfChanged(this.simFullBuf, srcU, this.simFullHeld, this.simFullWritten);
    this.simFullWritten = true;

    this.simPatchU.set(srcU);
    // Halve S.disp for mixPhase's flowCells when no hand is down (hsPrep reads S.disp for hand speed).
    // S.dt stays full (hsBody AIR_GUST) and S.holdCap stays full (forcesB velocity cap).
    if (!hasHands) this.simPatchF[4] = this.halfDisp;
    // Halve S.lampCool so mixForce's two exp(-across/2) steps match one exp(-across).
    this.simPatchF[54] = lampCoolOf(host.coverGap * GAP_METRES, this.halfSec);
    this.writeIfChanged(this.simHalfBuf, this.simPatchU, this.simHalfHeld, this.simHalfWritten);
    this.simHalfWritten = true;

    enc.copyBufferToBuffer(this.simHalfBuf, 0, host.sim, 0, bytes);

    const nBytes = Math.max(16, host.N * host.N * 4);
    if (wasPrimed && host.hsGap) {
      this.hsGapSave ??= this.disposer.track(this.device.createBuffer({ label: 'hsGap save', size: nBytes, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      enc.copyBufferToBuffer(host.hsGap, 0, this.hsGapSave, 0, nBytes);
    }
    if (host.hsPour) {
      this.hsPourSave ??= this.disposer.track(this.device.createBuffer({ label: 'hsPour save', size: nBytes, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      enc.copyBufferToBuffer(host.hsPour, 0, this.hsPourSave, 0, nBytes);
    }

    if (!host.stageEnc) {
      host.stagePass = enc.beginComputePass({ label: 'step', timestampWrites: host.profiler.pass('solver step (1)') });
    }
    return gardenSec * 0.5;
  }

  /** Restore `hsGap` (when primed) and `hsPour` before half 2 and switch uniform/stage slots to `#2`. */
  beforeSecond(enc: GPUCommandEncoder, host: HalfBuffers): void {
    host.stagePass?.end();
    host.stagePass = null;
    const nBytes = Math.max(16, host.N * host.N * 4);
    if (this.wasPrimed && host.hsGap && this.hsGapSave) {
      enc.copyBufferToBuffer(this.hsGapSave, 0, host.hsGap, 0, nBytes);
    }
    if (host.hsPour && this.hsPourSave) {
      enc.copyBufferToBuffer(this.hsPourSave, 0, host.hsPour, 0, nBytes);
    }
    this.index = 1;
    if (!host.stageEnc) {
      host.stagePass = enc.beginComputePass({ label: 'step', timestampWrites: host.profiler.pass('solver step (2)') });
    }
  }

  /** Restore the full-step `sim` after half 2 before decay, phase, reactions and particles run. */
  afterBoth(enc: GPUCommandEncoder, host: HalfBuffers): number {
    this.active = false;
    this.index = 0;
    host.stagePass?.end();
    host.stagePass = null;
    if (this.simFullBuf) {
      enc.copyBufferToBuffer(this.simFullBuf, 0, host.sim, 0, SIM_FLOATS * 4);
    }
    if (!host.stageEnc) {
      host.stagePass = enc.beginComputePass({ label: 'step', timestampWrites: host.profiler.pass('solver step (tail)') });
    }
    return this.savedGardenSec;
  }

  /**
   * Rewrite `hsDivergence`'s `A.b.x` and `A.b.y` (rate, press and pour) to use
   * `fullDisp` while leaving `A.a.y` (`capDrive`) at `halfSec`.
   */
  divergenceArgs(
    airPush: number,
    capDrive: number,
    airCover: number,
    airCoverPrev: number,
    primed: boolean,
    arg8: (name: string, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => GPUBuffer,
  ): GPUBuffer {
    const invFull = 1 / Math.max(this.fullDisp, 1e-9);
    return arg8('thin divergence', airPush, capDrive, airCover, REST_GAP, (airCover - airCoverPrev) * invFull, invFull, primed ? 0 : 1, 0);
  }

  /**
   * Encode the `thin body` stage (extracted from `gpu/fluid.ts` so `fluid.ts`
   * stays under its 100 KB ceiling while keeping every `this.stage(...)` call
   * inside `step`).
   */
  runThinBody(
    host: ThinBodyHost,
    pass: GPUComputePassEncoder,
    p: GpuStepParams,
    disp: number,
    breath: GPUTexture | null,
    rockOn: boolean,
    rockGain: number,
    lifting: boolean,
    closing: boolean,
    mixTex: GPUTexture,
    bodiesOn: boolean,
    coverH2: number,
  ): void {
    host.ensureThinGap();
    const h0 = host.coverGap * GAP_METRES;
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const breathScale = breath ? (h0 / (2 * LIQUID_DENSITY * NU_REF)) * seconds / (host.dishMetres * Math.max(disp, 1e-9)) : 0;
    const breathTex = breath ?? host.blank('rgba');
    const oilDyeTex = lifting && bodiesOn && host.oilDye ? host.oilDye.read : host.blank('rgba');
    const liqOn = host.liquidsLive && hypot(p.rockX, p.rockY) > 1e-5;
    const liqK = liqOn ? LIQUID_FALL * seconds / (host.dishMetres * Math.max(disp, 1e-9) * ROCK_FALL) : 0;
    const liq0 = liqOn ? host.liquids0.read : host.blank('rgba');
    const liq1 = liqOn ? host.liquids1.read : host.blank('rgba');
    const ph = liqOn && host.phaseLive ? host.phase.read : host.blankPhase();
    let closedB = 0, closedK = 0;
    if (lifting) {
      if (host.liftReady('hsLiftRelaxOil')) {
        const m = host.liftN, lnB = host.oilBodyLnEffective(thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS), p.oilThickness, p.oilWeight);
        // Signed by the oil's own weight (Oil Weight, PLAN 27f-9c): a wax heavier than the water falls down the tipped plate.
        const kappa = -OIL_LIFT * oilLightnessOf(p.oilWeight) * seconds / (host.dishMetres * Math.max(disp, 1e-9) * ROCK_FALL);
        host.hsRun(pass, 'hsLiftSource', host.arg8('lift source', m, lnB, host.liftKappaFor(p, kappa, seconds, disp), liqK),
          list8(mixTex, host.hsLiftSrc!, host.hsLiftB!, host.dye.read, oilDyeTex, liq0, liq1, ph), m * m);
        const omega = 2 / (1 + Math.sin(Math.PI / m));
        for (let k = 0; k < LIFT_SWEEPS; k++) {
          for (let parity = 0; parity < 2; parity++) {
            host.hsRun(pass, 'hsLiftRelaxOil', host.arg8(`lift relax ${parity}`, m, parity, omega, 0),
              list3(host.hsLiftSrc!, host.hsLiftPsi!, host.hsLiftB!), m * (m / 2));
          }
        }
        closedB = lnB; closedK = 1;
      }
    } else if (closing) {
      if (host.liftReady('hsLiftRelax')) {
        const m = host.liftN, blank = host.blank('rgba');
        host.hsRun(pass, 'hsLiftSource', host.arg8('lift source', m, 0, 0, liqK),
          list8(blank, host.hsLiftSrc!, host.hsLiftB!, host.dye.read, blank, liq0, liq1, ph), m * m);
        const omega = 2 / (1 + Math.sin(Math.PI / m));
        for (let k = 0; k < LIFT_SWEEPS; k++) {
          for (let parity = 0; parity < 2; parity++) {
            host.hsRun(pass, 'hsLiftRelax', host.arg8(`weight relax ${parity}`, m, parity, omega, 0), list2(host.hsLiftSrc!, host.hsLiftPsi!), m * (m / 2));
          }
        }
        closedB = 0; closedK = 2;
      }
    }
    host.hsRun(pass, 'hsBody',
      host.arg8('thin body', dripWeightOf(p), AIR_SHEAR, REST_GAP, breathScale,
        rockOn ? ROCK_FALL * coverH2 * rockGain * p.rockX : 0, rockOn ? ROCK_FALL * coverH2 * rockGain * p.rockY : 0, closedB, closedK),
      list7(host.vel.read, host.dye.read, host.squeeze.read, host.vel.write, breathTex, mixTex, host.hsLiftPsi!));
    host.vel.swap();
  }

  private writeIfChanged(buf: GPUBuffer, data: Uint32Array, held: Uint32Array, written: boolean): void {
    let same = written;
    for (let i = 0; same && i < SIM_FLOATS; i++) same = data[i] === held[i];
    if (same) return;
    held.set(data);
    this.device.queue.writeBuffer(buf, 0, data.buffer as ArrayBuffer, data.byteOffset, data.byteLength);
  }
}
