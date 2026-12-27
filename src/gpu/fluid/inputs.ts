/**
 * What is put into the plate from outside a step: the CPU's deltas and the splats, a poured
 * image, the chemistry's seeds and prints, the phase, the film, the liquids, and a plate
 * handed over to another solver and taken back. Part of the solver's class chain; the map is
 * at the top of `gpu/fluid.ts`.
 */

import { PingPong, bindGroup } from '../kit';
import { splatKernel } from '../wgsl/splat';
import { kernel } from '../wgsl/fluid';
import { SPLAT_FLOATS, SplatList } from '../splats';
import type { GpuStepParams, SolverCarry } from '../solverTypes';
import { SLOSH_N } from '../../lib/slosh';
import { pressShare } from '../../lib/pressRing';
import { hypot } from '../../lib/hypot';
import { dyeAbsorbances } from '../../lib/dye';
import { pouredOf } from '../../lib/bubbleLiquid';
import { LIQUID_SIGMA } from '../../lib/bubbles';
import { interfacialTension } from '../../lib/liquidProps';
import type { LiquidBehaviour } from '../../types';
import { GARDEN_DOME_CELLS, METAL_MOLAR, SILICATE_MOLAR } from '../../lib/garden';
import { OIL_TENSION_SIGMA, LIES_B0, BZ_GRID, CHEM_REF, CHEM_STABLE, CHEM_MOST, LIES_GRID, PHASE_EDGE_CELLS, R32, REST_GAP, RG32, RGBA32, VEL, type FieldCarry } from './constants';
import { SurfaceHeight } from '../surfaceHeight';
import { FluidPasses } from './passes';
import type { CoverState } from '../../lib/cover';
import { KEEP_BUILDS } from './behind';
import { KeepPool, keepSmall } from './keep';
import { mixBox } from './mixBox';
import { captureFluidSnapshot, restoreFluidSnapshot, type FieldSnapshot, type SnapshotScalars, type SnapshotTargets } from './snapshot';

/** Configuration for pulsed source-sink Hele-Shaw stirring (Jones & Aref 1988; PLAN 47f-4). */
export interface PulsedPourParams {
  sourceX: number;
  sourceY: number;
  sinkX: number;
  sinkY: number;
  radius: number;
  /** Column-share amplitude at the disc centre per step (signed + for source, - for sink). */
  take: number;
  /** Full period in solver steps; first half injects at source, second half withdraws at sink. */
  periodSteps: number;
}

export class FluidInputs extends FluidPasses {
  /*
    The Faraday dish's mean flow laid into the solver (PLAN 48f-10), and the
    projected thin-gap flow copied into the forced velocity with the slosh over
    it. They live here, not beside stepFaradayPlate in passes.ts, because
    passes.ts is at the 100 KB a file may hold (`npm run sizes`); fluid.ts's
    step calls them, and this class sits between the two in the chain.
  */
  /** Add the Faraday dish's VKM streaming mean flow (`zu`, m/s) onto `src -> dst` as a force in solver units. */
  protected dispatchFaradayForce(pass: GPUComputePassEncoder, src: GPUTexture, dst: GPUTexture, p: GpuStepParams, perSecond: number): boolean {
    if (!this.faradayPlate || !((p.faradayHz ?? 0) > 0)) return false;
    const pipe = this.pipeline('addFaraday', VEL);
    if (!pipe) return false;
    const { zu, n, id } = this.faradayPlate.meanFlow;
    const args = this.arg('add faraday', [n, 0, 0, perSecond / this.dishMetres]);
    const key = `addFaraday:${src.label}:${dst.label}:${id}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, src, dst, zu]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
    return true;
  }

  /** Add Faraday streaming as a force on the thin gap before projection, or over the open plate's forced velocity. */
  protected applyFaradayForce(pass: GPUComputePassEncoder, p: GpuStepParams, perSecond: number, thin: boolean): void {
    if (thin) {
      if (this.dispatchFaradayForce(pass, this.vel.read, this.vel.write, p, perSecond)) this.vel.swap();
      return;
    }
    if (!this.faradayPlate || !((p.faradayHz ?? 0) > 0) || !this.pipeline('addFaraday', VEL)) return;
    this.run(pass, 'scaleDye', this.vel.write, [this.velForced], this.arg('scale one', [1, 0, 0, 0]));
    this.dispatchFaradayForce(pass, this.vel.write, this.velForced, p, perSecond);
  }

  /** Copy projected thin-gap flow into `velForced`, laying `slosh` over it when driven. */
  protected applySurfaceFlow(pass: GPUComputePassEncoder, p: GpuStepParams, perSecond: number): void {
    if (this.sloshTex && this.pipeline('addSlosh', VEL)) {
      const sloshOil = !!this.mix && (p.oilTension ?? 0) > 0;
      this.run(pass, 'addSlosh', this.velForced, [this.vel.read, this.sloshTex, sloshOil ? this.mix!.read : this.sloshTex],
        this.arg('add slosh', [0, sloshOil ? 1 : 0, SLOSH_N, perSecond]));
      return;
    }
    this.run(pass, 'scaleDye', this.velForced, [this.vel.read], this.arg('scale one', [1, 0, 0, 0]));
  }

  /**
   * The video pour (PLAN 14ab-2): its frame at the video's own size, the last
   * two at the grid's, and the deltas of the frames poured since the last
   * flush, which takes them with the CPU's. Made on the first frame poured.
   */
  /** The keeps' scratch (handOver(at), keep.ts), made on the first and let go with the solver. */
  private keepPool?: KeepPool;
  private videoSrc: GPUTexture | null = null;
  private videoFrames: PingPong | null = null;
  private videoDye: PingPong | null = null;
  private videoVel: PingPong | null = null;
  /** Frames poured since the last flush. */
  private videoPending = false;
  /** `videoFrames` holds a frame this solver poured, so the next can be differenced against it. */
  private videoPrimed = false;
  private videoRefused = false;
  /** The last ink title's mask (pourInk), kept for the next title at the same size. */
  private inkSrc: GPUTexture | null = null;
  /** The ink's carrier's own mask when it is not the letters' (pourInk's `carrier.mask`, PLAN 37x-10g). */
  private padSrc: GPUTexture | null = null;
  /** A look's lay at the solver's grid and the oil's part of it (layDye), and whether it has an oil part. */
  private seedDyeTex: GPUTexture | null = null;
  private seedOilTex: GPUTexture | null = null;
  private seedOil = false;

  /**
   * Fold the CPU-side deltas into the field. `dyeAdd` is L²×4 (R,G,B
   * absorption, density), `velAdd` is L²×4 (vx, vy, temp, gap), `dyeMul` is
   * L² (1 = no change).
   *
   * `oilAdd`, L²×4 like `dyeAdd`, is the part of `dyeAdd` a look's lay says
   * is the oil's own colour (Oil Bodies), sent only by a lay that knows it
   * (seedPreset's laySplodascope and the like): the oil's colour goes to the
   * oil and the rest of the frame's dye to the water, where without it the
   * frame's dye is shared by how much of each cell is oil (bodyLand). Sent
   * whole, never by rows, and only on the flush that carries a lay.
   */
  applyDeltas(dyeAdd: Float32Array, velAdd: Float32Array, dyeMul: Float32Array, dt: number, hands: Float32Array | null = null, breath: Float32Array | null = null, sheet: Float32Array | null = null, rows: Uint8Array | null = null, oilAdd: Float32Array | null = null): void {
    const q = this.device.queue;
    if (oilAdd) {
      this.ensureOilDelta();
      this.uploads.write(q, this.cpuOilTex!, oilAdd, 16, null, this.L);
    }
    /*
      The press's plate mean used to be worked out here, from the gap deltas
      just handed across over a resting gap of 0.03, so its source could be
      made zero-mean: a press is a net source, and a closed plate's pressure
      has no solution for one (the press arrived as 0.4% of the dye moved
      before it was balanced at all). That estimate is what leaked. A press
      held in one place squeezes its gap to the floor, the delta is clamped
      away there and the gap's spring goes on moving it, so the source the
      GPU really applies is nothing like this guess, and the difference was a
      net source over the whole plate that the solve turned into a flow out
      from the middle (`npm run heldpress`, and the mirror check,
      `scripts/mirror.mjs`). The mean is now taken on the GPU from the source
      itself, in project().
    */
    this.uploads.write(q, this.cpuDyeTex, dyeAdd, 16, rows, this.L);
    const velRows = this.uploads.write(q, this.cpuVelTex, velAdd, 16, rows, this.L);
    if (!this.heatLive) {
      for (const [v0, v1] of velRows) {
        for (let k = v0 * this.L * 4; k < (v1 + 1) * this.L * 4; k += 4) {
          if (velAdd[k + 2] !== 0) { this.heatLive = true; break; }
        }
        if (this.heatLive) break;
      }
    }
    this.uploads.write(q, this.cpuMulTex, dyeMul, 4, rows, this.L);
    if (hands) {
      if (!this.handTex) {
        const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
        this.cpuHandTex = this.disposer.track(this.device.createTexture({ label: 'hands (cpu)', size: [this.L, this.L], format: RGBA32, usage }));
        this.handTex = this.disposer.track(this.device.createTexture({ label: 'hands', size: [this.N, this.N], format: RGBA32, usage }));
      }
      let fastest = 0;
      for (const [h0, h1] of this.uploads.write(q, this.cpuHandTex!, hands, 16, rows, this.L))
        for (let k = h0 * this.L * 4; k < (h1 + 1) * this.L * 4; k += 4) if (hands[k + 2] > 0.5) fastest = Math.max(fastest, hypot(hands[k], hands[k + 1]) / hands[k + 2]);
      this.handFastest = fastest;
    }
    if (breath) {
      if (!this.breathTex) {
        const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
        this.cpuBreathTex = this.disposer.track(this.device.createTexture({ label: 'breath (cpu)', size: [this.L, this.L], format: RGBA32, usage }));
        this.breathTex = this.disposer.track(this.device.createTexture({ label: 'breath', size: [this.N, this.N], format: RGBA32, usage }));
      }
      this.uploads.write(q, this.cpuBreathTex!, breath, 16, rows, this.L);
    }
    if (sheet) this.uploadGapLay('sheet', sheet);
    const glass = this.glassLaid;
    if (glass) { this.uploadGapLay('glass', this.glassGap!); this.glassGap!.fill(0); this.glassLaid = false; }
    this.simF[0] = this.N; this.simF[1] = this.L; this.simF[2] = dt;
    this.simWrite();
    // The presses' bowls since the last flush, as records (pressBowl).
    const bowls = !this.bowls.empty;
    if (bowls) this.splatRecords(this.bowls);
    this.writeSplatArgs(this.bowls.count);
    this.bowls.clear();
    const enc = this.device.createCommandEncoder({ label: 'deltas' });
    const pass = enc.beginComputePass({ label: 'deltas' });
    // Onto the full grid, the same bilinear the delta passes used to do
    // themselves. The video pour's frames since the last flush are added
    // on the way (pourVideo). Only cpuMulTex skips upsample when no bodyLand/bodyLay needs deltaMulTex.
    const bodyMul = !!((oilAdd || this.oilLayPending || (this.bodiesWanted && !this.oilDyeStale)) && this.mix && this.mixLive);
    if (this.videoPending) {
      this.upsampleSum(pass, this.cpuDyeTex, this.videoDye!.read, this.deltaDyeTex);
      if (!bowls || !this.splatRun(pass, 'upsampleDeltaSumPress', RGBA32, [this.cpuVelTex, this.videoVel!.read, this.splatBuf!, this.deltaVelTex], this.N))
        this.upsampleSum(pass, this.cpuVelTex, this.videoVel!.read, this.deltaVelTex);
      this.videoPending = false;
    } else {
      this.upsample(pass, this.cpuDyeTex, this.deltaDyeTex);
      // The gap rides in the velocity's delta (.w), and the bowls with it.
      if (!bowls || !this.splatRun(pass, 'upsampleDeltaPress', RGBA32, [this.cpuVelTex, this.splatBuf!, this.deltaVelTex], this.N))
        this.upsample(pass, this.cpuVelTex, this.deltaVelTex);
    }
    if (bodyMul) this.upsample(pass, this.cpuMulTex, this.deltaMulTex);
    if (hands) this.upsample(pass, this.cpuHandTex!, this.handTex!);
    // Kept until the step takes them: a second flush before it (pullStateFromGpu's) brings no hands of its own.
    if (hands) this.handLive = true;
    if (breath) { this.upsample(pass, this.cpuBreathTex!, this.breathTex!); this.breathLive = true; }
    if (sheet) this.raiseGapLay(pass, 'sheet');
    if (glass) this.raiseGapLay(pass, 'glass');
    if (oilAdd) { this.upsample(pass, this.cpuOilTex!, this.deltaOilTex!); this.oilLayPending = true; }
    this.foldDeltas(pass, (sheet ? 1 : 0) + (glass ? 2 : 0), bodyMul, true);
    pass.end();
    this.submit(enc);
  }

  /**
   * Lay a frame's pours down at full resolution. The list is the app's
   * (`gpu/splats.ts`); nothing but the records crosses the bus.
   */
  applySplats(list: SplatList, dt: number): void {
    if (list.empty) return;
    if (!this.heatLive) {
      const r = list.records;
      for (let i = 10; i < r.length; i += SPLAT_FLOATS) {
        if (r[i] !== 0) { this.heatLive = true; break; }
      }
    }
    const q = this.device.queue;
    this.splatRecords(list);
    this.simF[0] = this.N; this.simF[1] = this.L; this.simF[2] = dt;
    this.simWrite();
    this.writeSplatArgs(list.count);
    const enc = this.device.createCommandEncoder({ label: 'splats' });
    const pass = enc.beginComputePass({ label: 'splats' });
    this.splatPass(pass);
    this.foldDeltas(pass);
    pass.end();
    this.submit(enc);
  }

  /** The records into the splat buffer, grown to hold them. */
  private splatRecords(list: SplatList): void {
    const bytes = Math.max(64, list.count * SPLAT_FLOATS * 4);
    if (!this.splatBuf || this.splatBuf.size < bytes) {
      if (this.splatBuf) this.disposer.release(this.splatBuf);
      this.splatBuf = this.disposer.track(this.device.createBuffer({
        label: 'splats', size: Math.ceil(bytes * 1.5 / 256) * 256,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }));
      this.groups.clear();
      this.groupRoot = { kids: new Map() };
    }
    this.device.queue.writeBuffer(this.splatBuf, 0, list.records);
  }

  /** The sheet by the bilinear, as before PLAN 18a-15: `npm run gridlay`'s control, never the app's. */
  sheetBilinear = false;

  /*
    A velocity delta on the thin gap tops the liquid up to the delta's speed
    (deltaFold): that is a stroke, a hand dragging what it touches along at
    its own speed, and added instead it would pile up step after step on a
    plate that keeps its velocity. A check that lays a body force (`npm run
    droplaw`'s shear, PLAN 47z-2b) needs it added: topped up, the push set
    every cell to the same speed each step, oil and water alike, so the oil
    went at the one step's drag-damped share of it, 0.66 of the water's,
    where a force moves it at its mobility's share, m = 0.51; and every step
    the top-up took back the part of the capillary flow that ran against
    the push, so a sheared drop held at twice the law's stretch. Never the
    app's: the lab's `flush(dt, { add: true })`.
  */
  deltasAdd = false;

  /** The presses' bowls waiting for the next flush (pressBowl). */
  private readonly bowls = new SplatList(16);
  /** A pour's square of cells (mixBox), kept so a pour makes no array. */
  private readonly mixBoxScratch = new Int32Array(5);

  /**
   * A press on a thin gap, laid as the glass's own bowl at the solver's
   * resolution (PLAN 18a-14; the reason is upsampleDeltaPress's, in
   * wgsl/splat.ts). In logical cells, as the splat records are, with the
   * centre and radius unrounded. It lands with the next applyDeltas, which
   * the caller owes (the simulation's foldDue).
   */
  pressBowl(x: number, y: number, radius: number, amount: number): void {
    this.bowls.disc(x, y, radius, { gap: -3 * amount, falloff: 'plate' });
  }

  /** A lift's spokes opening the glass, at the solver's cells as a press's bowl is (PLAN 18a-15; `spokeLift` in wgsl/splat.ts). */
  liftSpokes(x: number, y: number, radius: number, reach: number, gap: number, count: number, phase: number, seed: number): void {
    this.bowls.spokes(x, y, radius, reach, gap, count, phase, seed);
  }

  /**
   * A picture poured onto the plate — `injectImage` and the text pour, at the
   * plate's own resolution rather than the 192² the CPU could manage.
   *
   * `box` is where it lands, in plate coordinates (0..1). `flipY` is for a
   * source that counts its rows downwards, which a 2D canvas does.
   */
  pourImage(src: ImageData | ImageBitmap | HTMLCanvasElement | HTMLVideoElement, box: [number, number, number, number], opts: { strength?: number; floor?: number; flipY?: boolean } = {}): void {
    const w = 'videoWidth' in src ? src.videoWidth : src.width;
    const h = 'videoHeight' in src ? src.videoHeight : src.height;
    if (!w || !h) return;
    const tex = this.device.createTexture({
      label: 'pour source', size: [w, h], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    if (src instanceof ImageData) this.device.queue.writeTexture({ texture: tex }, src.data, { bytesPerRow: w * 4 }, [w, h]);
    else this.device.queue.copyExternalImageToTexture({ source: src }, { texture: tex }, [w, h]);

    const rec = new Float32Array(SPLAT_FLOATS);
    rec.set(box, 0);
    rec[7] = opts.floor ?? 0.5;                       // the dye a dark pixel still pours
    rec[12] = opts.strength ?? 1.5;
    rec[13] = opts.flipY === false ? 0 : 1;
    this.oneRecord(rec);
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.writeSplatArgs(1);

    const enc = this.device.createCommandEncoder({ label: 'pour image' });
    const pass = enc.beginComputePass({ label: 'pour image' });
    this.fill(pass, this.deltaMulTex, [1, 0, 0, 0], this.N);     // the picture adds; it takes nothing away
    this.splatRun(pass, 'pourImage', 'rgba32float', [this.splatBuf!, this.deltaDyeTex, tex, this.sampler], this.N, false);
    this.run2(
      pass,
      'deltaFold',
      this.dye.write,
      this.vel.write,
      [this.dye.read, this.vel.read, this.deltaDyeTex, this.deltaVelTex, this.deltaMulTex],
      this.arg('delta fold image', [0, -1, 0, 0]),
    );
    this.dye.swap();
    pass.end();
    this.submit(enc);
    tex.destroy();
  }

  /**
   * A title poured as ink (PLAN 37x-10, lib/inkTitle.ts): `mask` is n × n of
   * coverage 0..1, row 0 at the plate's bottom, and `rgb` the ink's
   * absorbances; `density` of dye lands where the coverage is 1, added to
   * what is there and never replacing it, so a title poured over a pool
   * leaves the pool and the title both.
   *
   * At the solver's own grid and not the logical one: the wall is drawn from
   * this grid, and letters laid at 192 and stretched to 1024 came out soft.
   * The mask goes over as a texture (8 bits, as the video's frame does) and
   * each cell takes the mean of its footprint's taps (wgsl/splat.ts
   * `pourInk`), so a mask at any size lands at this one. Then the same fold
   * a pour's dye takes (`foldDye`), with Oil Bodies' share of it, so the
   * ink is ordinary dye from here on. False when nothing was poured.
   *
   * `carrier`, on a thin gap: the liquid the ink is made up in (PLAN
   * 37x-10g), laid into the species field under the same mask, `share` of
   * the column where the coverage is 1, with its ln(ν/ν_water). A title
   * poured in the plate's own liquid was smeared by a lively look's flow in
   * about a second, before anyone could read it (the private rehearsal,
   * 2026-11-09): the ink was as thin as what it lay in. Made up thick, the
   * letters are a liquid the flow has to go round (hsPrep reads the
   * species' viscosity into the drag and the mobility, PLAN 18d), so they
   * hold their shape while the clear liquid round them moves, and the
   * carrier's share is carried with the dye from then on, so the two stay
   * together until the wash breaks them up and the plate mixes them in.
   */
  pourInk(mask: Float32Array, n: number, rgb: readonly number[], density: number, carrier?: { share: number; lnNu: number; index: number; mask?: Float32Array; shearIndex?: number }): boolean {
    if (!(n > 0) || mask.length < n * n || !(density > 0)) return false;
    const d = this.device;
    if (!this.inkSrc || this.inkSrc.width !== n) {
      if (this.inkSrc) this.disposer.release(this.inkSrc);
      this.inkSrc = this.disposer.track(d.createTexture({
        label: 'ink mask', size: [n, n], format: 'r8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      }));
    }
    const bytes = new Uint8Array(n * n);
    for (let k = 0; k < n * n; k++) bytes[k] = Math.round(Math.min(1, Math.max(0, mask[k])) * 255);
    d.queue.writeTexture({ texture: this.inkSrc }, bytes, { bytesPerRow: n }, [n, n]);
    const rec = new Float32Array(SPLAT_FLOATS);
    rec.set([rgb[0] * density, rgb[1] * density, rgb[2] * density, density], 4);
    this.oneRecord(rec);
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.writeSplatArgs(1);
    const enc = d.createCommandEncoder({ label: 'pour ink' });
    const pass = enc.beginComputePass({ label: 'pour ink' });
    this.fill(pass, this.deltaMulTex, [1, 0, 0, 0], this.N);     // the ink adds; it takes nothing away
    const poured = this.splatRun(pass, 'pourInk', RGBA32, [this.splatBuf!, this.inkSrc, this.sampler, this.deltaDyeTex], this.N, false);
    if (poured) this.foldDye(pass);
    if (poured && carrier && carrier.share > 0 && this.thinLive) {
      if (!this.species) this.species = new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'species');
      const s = this.species;
      if (!this.speciesLive) for (const t of [s.a, s.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      let pad = this.inkSrc;
      if (carrier.mask && carrier.mask.length >= n * n) {
        if (!this.padSrc || this.padSrc.width !== n) {
          if (this.padSrc) this.disposer.release(this.padSrc);
          this.padSrc = this.disposer.track(d.createTexture({
            label: 'ink pad', size: [n, n], format: 'r8unorm',
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
          }));
        }
        for (let k = 0; k < n * n; k++) bytes[k] = Math.round(Math.min(1, Math.max(0, carrier.mask[k])) * 255);
        d.queue.writeTexture({ texture: this.padSrc }, bytes, { bytesPerRow: n }, [n, n]);
        pad = this.padSrc;
      }
      this.run(pass, 'inkSpecies', s.write, [s.read, pad, this.sampler], this.arg('ink species', [Math.min(1, carrier.share), Math.max(0, carrier.lnNu), 0, carrier.index]));
      s.swap();
      this.layInkShear(pass, pad, carrier);
      this.speciesLive = true;
      this.speciesQuiet++;
      // With ouzo on the plate (PLAN 48s): the ink takes the column's place, so the same share of the ethanol and the oil goes with what it replaced.
      if (this.solventLive && this.solvent) {
        const v = this.solvent;
        this.run(pass, 'inkSpecies', v.write, [v.read, pad, this.sampler], this.arg('ink solvent', [Math.min(1, carrier.share), 0, 0, 0]));
        v.swap();
        if (this.cloudFresh) this.writeCloudView(pass);
      }
      if (this.gardenLive && this.gardenFresh) this.writeGardenView(pass);
    }
    pass.end();
    this.submit(enc);
    return poured;
  }

  /** The oil's share of a lay, the CPU's L² and the solver's N², made together the first time a lay needs them (applyDeltas, layDye). */
  private ensureOilDelta(): void {
    if (this.cpuOilTex) return;
    const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
    this.cpuOilTex = this.disposer.track(this.device.createTexture({ label: 'oil dye delta (cpu)', size: [this.L, this.L], format: RGBA32, usage }));
    this.deltaOilTex = this.disposer.track(this.device.createTexture({ label: 'oil dye delta', size: [this.N, this.N], format: RGBA32, usage }));
  }

  /**
   * A look's lay at the solver's own grid (PLAN 38w-8): `dye` the whole lay,
   * N²×4 in the CPU's delta format (each channel's absorbance times the
   * amount, then the amount), `oil` the part of it that is the oil's own
   * colour (applyDeltas' oilAdd, the same format), or null. Held here until
   * the next lay replaces it, and laid on the plate a share at a time by
   * layShare.
   *
   * Why not the CPU's arrays: they are the 192² grid the app's deltas are
   * written on, carried up to the solver's by a bilinear (applyDeltas). The
   * frame on the wall is the middle 0.42 of the plate, so one of those cells
   * is about seven pixels of a 1080-line wall, and Classic's cells, each a
   * colour laid in an oil whose rim the solver draws a cell wide, had a dye
   * edge seven times softer than its oil's: the colour bled past the
   * meniscus into the water and the small cells were blurs (the owner,
   * 2026-11-21: "pixelated", then "complexity and clarity"). Laid here, the
   * dye's edge is the oil's.
   */
  layDye(dye: Float32Array, oil: Float32Array | null): boolean {
    const n = this.N;
    if (dye.length < n * n * 4) return false;
    const d = this.device;
    const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
    if (!this.seedDyeTex) this.seedDyeTex = this.disposer.track(d.createTexture({ label: 'lay seed dye', size: [n, n], format: RGBA32, usage }));
    d.queue.writeTexture({ texture: this.seedDyeTex }, dye, { bytesPerRow: n * 16 }, [n, n]);
    this.seedOil = !!oil && oil.length >= n * n * 4;
    if (this.seedOil) {
      this.ensureOilDelta();
      if (!this.seedOilTex) this.seedOilTex = this.disposer.track(d.createTexture({ label: 'lay seed oil', size: [n, n], format: RGBA32, usage }));
      d.queue.writeTexture({ texture: this.seedOilTex }, oil!, { bytesPerRow: n * 16 }, [n, n]);
    }
    return true;
  }

  /** `k` of the lay layDye holds onto the plate, through the same fold a CPU delta takes (foldDye), the oil's share to the oil. */
  layShare(k: number): void {
    if (!this.seedDyeTex || !(k > 0)) return;
    const d = this.device;
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const enc = d.createCommandEncoder({ label: 'lay share' });
    const pass = enc.beginComputePass({ label: 'lay share' });
    const share = this.arg('lay share', [k, 0, 1, 0]);
    this.fill(pass, this.deltaMulTex, [1, 0, 0, 0], this.N);     // a lay adds; it takes nothing away
    this.run(pass, 'seedGrain', this.deltaDyeTex, [this.seedDyeTex], share);
    if (this.seedOil) {
      this.run(pass, 'seedGrain', this.deltaOilTex!, [this.seedOilTex!], share);
      this.oilLayPending = true;
    }
    this.foldDye(pass);
    pass.end();
    this.submit(enc);
  }

  /** One splat record in the splat buffer, for a pour of one thing (pourImage, pourInk). */
  private oneRecord(rec: Float32Array): void {
    if (!this.splatBuf || this.splatBuf.size < rec.byteLength) {
      if (this.splatBuf) this.disposer.release(this.splatBuf);
      this.splatBuf = this.disposer.track(this.device.createBuffer({ label: 'splats', size: 1024, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
      this.groups.clear();
      this.groupRoot = { kids: new Map() };
    }
    this.device.queue.writeBuffer(this.splatBuf, 0, rec);
  }

  /**
   * A frame of the video pour (PLAN 14ab-2, lib/videoFlow.ts): its dye and
   * its motion as flow, worked out here and held until the next flush adds
   * them to the CPU's deltas, as the loop's writes were held in the CPU's
   * arrays. Two frames between two steps (a step rate under the refresh) add
   * up, as they did there. `fresh` is a new video: its first frame has no
   * last one to be differenced against.
   *
   * The loop it replaces read the frame back from a canvas every frame and
   * wrote 36,000 cells through `addDensity` and `addVelocity`, and marked
   * every row written, so each step sent all 1.3 MB of deltas across too.
   * Here nothing comes back and nothing goes over but the frame, which for
   * a video is a copy on the GPU (`npm run videoflow` has the numbers).
   *
   * False when nothing was poured (no frame yet, a frame that cannot be
   * read, a kernel not built), so the app can try its own way.
   */
  pourVideo(src: HTMLVideoElement | HTMLCanvasElement | ImageBitmap, fresh: boolean, dt = 1 / 60): boolean {
    const w = 'videoWidth' in src ? src.videoWidth : src.width;
    const h = 'videoHeight' in src ? src.videoHeight : src.height;
    if (!w || !h) return false;
    const d = this.device;
    if (!this.videoSrc || this.videoSrc.width !== w || this.videoSrc.height !== h) {
      if (this.videoSrc) this.disposer.release(this.videoSrc);
      this.videoSrc = this.disposer.track(d.createTexture({
        label: 'video frame', size: [w, h], format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      }));
    }
    if (!this.videoFrames) {
      const pp = (format: GPUTextureFormat, label: string) => new PingPong(d, this.disposer, [this.L, this.L], format, label);
      this.videoFrames = pp('rgba8unorm', 'video frames');
      this.videoDye = pp(RGBA32, 'video dye');
      this.videoVel = pp(RGBA32, 'video flow');
    }
    try {
      // Turned over in the copy: a frame's rows count down and the grid's up the plate, and the
      // passes lay the texture's first row on the grid's first, so without it a poured video landed
      // upside down (PLAN 14ab-13). The loop turns its rows where it reads them (`pourVideoFrameCpu`).
      d.queue.copyExternalImageToTexture({ source: src, flipY: true }, { texture: this.videoSrc }, [w, h]);
    } catch (e) {
      // A video from another origin without CORS can be played and not read, here or by a canvas.
      if (!this.videoRefused) console.warn('[video pour] the frame could not be read', e);
      this.videoRefused = true;
      return false;
    }
    const frames = this.videoFrames, dye = this.videoDye!, vel = this.videoVel!;
    this.writeSplatArgs((fresh || !this.videoPrimed ? 0 : 1) | (this.videoPending ? 2 : 0), Math.max(0, dt) * 60);
    const enc = d.createCommandEncoder({ label: 'video pour' });
    const pass = enc.beginComputePass({ label: 'video pour' });
    /*
      The sampling's group is not cached: the frame's texture is made again
      when the video's size changes, under the same label. And a kernel not
      built (refused, or failed) pours nothing, rather than marking deltas
      that were never written: `dyeIn` would then be the frames the last
      flush already took, and they would land twice.
    */
    let poured = false;
    if (this.splatRun(pass, 'videoSample', 'rgba8unorm', [this.videoSrc, this.sampler, frames.write], this.L, false)) {
      frames.swap();                                  // read: this frame; write: the last, read before it is written again
      poured = this.splatRun(pass, 'videoFlow', RGBA32, [frames.read, frames.write, dye.read, vel.read, dye.write, vel.write], this.L);
    }
    pass.end();
    this.submit(enc);
    if (!poured) return false;
    dye.swap();
    vel.swap();
    this.videoPending = true;
    this.videoPrimed = true;
    return true;
  }

  /** A wiped plate takes no frame poured before it. */
  override clear(): void {
    super.clear();
    this.videoPending = false;
    this.pulseStep = 0;
  }

  /**
   * A splat-side dispatch. `rest` is the bindings after the args uniform, in
   * the order the source declares them, and `format` is whatever storage
   * format its destination wants.
   *
   * `cache` is off where a binding is a one-shot texture: a cached group
   * would outlive it.
   */
  private splatRun(
    pass: GPUComputePassEncoder,
    name: string,
    format: GPUTextureFormat,
    rest: (GPUBuffer | GPUTexture | GPUSampler)[],
    size: number,
    cache = true,
  ): boolean {
    const pipe = this.pipelines.computePipeline(`${name}:${format}`, splatKernel(name, format));
    if (!pipe) return false;
    const label = (r: GPUBuffer | GPUTexture | GPUSampler) => (r instanceof GPUSampler ? 'sampler' : r.label);
    const key = `splat ${name}:${format}:${rest.map(label).join(',')}`;
    let group = cache ? this.groups.get(key) : undefined;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.splatArgs, ...rest]);
      if (cache) this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(size / 8);
    pass.dispatchWorkgroups(w, w);
    return true;
  }

  /** A gap change by a cubic (upsampleCubic, PLAN 18a-15): a solved plate, smooth, the bilinear drew it in facets. */
  private raiseGapLay(pass: GPUComputePassEncoder, kind: 'sheet' | 'glass'): void {
    const { cpu, full } = this.gapLay[kind]!;
    if (this.sheetBilinear || !this.splatRun(pass, 'upsampleCubic', R32, [cpu, full], this.N)) this.upsample(pass, cpu, full);
  }

  private upsample(pass: GPUComputePassEncoder, src: GPUTexture, dst: GPUTexture): void {
    this.splatRun(pass, 'upsampleDelta', dst.format, [src, dst], this.N);
  }

  private upsampleSum(pass: GPUComputePassEncoder, src: GPUTexture, more: GPUTexture, dst: GPUTexture): void {
    this.splatRun(pass, 'upsampleDeltaSum', dst.format, [src, more, dst], this.N);
  }

  private splatPass(pass: GPUComputePassEncoder): void {
    this.splatRun(pass, 'splatDeltas', 'rgba32float', [this.splatBuf!, this.deltaDyeTex, this.deltaVelTex, this.deltaMulTex], this.N);
  }

  /** The dye (and velocity when `writeVel`) takes up the delta fields (foldDeltas, and pourInk's ink on its own). */
  private foldDye(pass: GPUComputePassEncoder, writeVel = false, fullRes = true): void {
    /*
      Oil Bodies: the dye that lands this frame is shared between the two
      liquids by how much of each is where it lands (bodyLand), before the
      whole is added to, so both read the same plate.
    */
    if (this.oilLayPending && this.mix && this.mixLive) {
      /*
        A look's lay that says which colour is the oil's (applyDeltas'
        oilAdd, PLAN 47z-1): the oil takes its own colour, the water the
        rest, whatever share of each cell is oil. Shared by the oil under
        each cell instead, as bodyLand does, a lay's rim (a cell or two where
        the CPU's bilinear colour and the solver's sharper oil disagree, and
        Cahn–Hilliard then widens to four) handed the water's cobalt to the
        oil and each drop's colour to the water: the water's colour then
        crept into each drop from its edge, yellow going orange and brown
        over ten seconds (28k-5), and each drop's own colour lay round it in
        the water, where it multiplied with the water's toward black.

        Laid whether or not the last step asked for Oil Bodies, since a look
        is laid before its first step: the share is made if need be and is
        no longer stale, so that first step does not share the plate over
        again by the oil (bodiesFresh). Where the share was stale, the
        colour already on the plate is shared that way first.
      */
      const od = this.ensureOilDye();
      if (this.oilDyeStale) {
        for (const t of [od.a, od.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
        this.run(pass, 'bodyLand', od.write, [od.read, this.dye.read, this.deltaMulTex, this.mix.read], this.arg('body start', [0, 0, 0, 0]));
        od.swap();
        this.oilDyeStale = false;
      }
      this.run(pass, 'bodyLand', od.write, [od.read, this.deltaDyeTex, this.deltaMulTex, this.deltaOilTex!], this.arg('body lay', [1, 0, 0, 0]));
      od.swap();
    } else if (this.bodiesWanted && this.mix && this.mixLive && !this.oilDyeStale) {
      const od = this.ensureOilDye();
      this.run(pass, 'bodyLand', od.write, [od.read, this.deltaDyeTex, this.deltaMulTex, this.mix.read], this.arg('none', [0, 0, 0, 0]));
      od.swap();
    }
    this.oilLayPending = false;
    const foldSeed = writeVel ? ((this.heatFoldSeq = (this.heatFoldSeq + 1) & 0x7fffff)) : 0;
    const args = writeVel
      ? this.arg(fullRes ? 'delta fold' : 'delta fold cpu', [this.thinLive && !this.deltasAdd ? 1 : 0, fullRes ? 0 : 1, foldSeed, 0])
      : this.arg('delta fold dye', [0, -1, 0, 0]);
    this.run2(
      pass,
      'deltaFold',
      this.dye.write,
      this.vel.write,
      [this.dye.read, this.vel.read, this.deltaDyeTex, this.deltaVelTex, fullRes ? this.deltaMulTex : this.cpuMulTex],
      args,
    );
    this.dye.swap();
    if (writeVel) this.vel.swap();
  }

  /**
   * Dye, velocity and the plate gap take up whatever is in the delta fields, and with `sheet` the rhythm sheet's change.
   *
   * What a poured liquid does to the plate is not here any more (PLAN 15e-1):
   * it ran in this fold, so only on a step something else had written deltas
   * for, and twice on a step folded twice. It is the step's own now
   * (`stepLiquids`, passes.ts, which says what was measured).
   *
   * `handsLaid`: this fold's deltas came up from the hands' grid, so a press's
   * edge can be read there (squeezeUpdate's palmShare). Records lay at the
   * solver's own cells and the grid still holds the last hand's, so they
   * bring a blank.
   *
   * `lays`: which gap changes came up with it (squeezeUpdate's A.a.z): 1 the
   * rhythm sheet's, 2 the glass's, 3 both.
   */
  private foldDeltas(pass: GPUComputePassEncoder, lays = 0, fullRes = true, handsLaid = false): void {
    const hands = handsLaid ? this.cpuVelTex : this.blank('rgba');
    this.foldDye(pass, true, fullRes);
    this.primeMixGap(pass, this.thinLive);
    const none = this.blank('r'), y = this.thinArg();
    const sheet = lays & 1 ? this.gapLay.sheet!.full : none, glass = lays & 2 ? this.gapLay.glass!.full : none;
    this.run(pass, 'squeezeUpdate', this.squeeze.write, [this.squeeze.read, this.deltaVelTex, sheet, hands, glass], this.arg(y > 1.5 ? 'squeeze delta, no dent' : 'squeeze delta', [1, y, lays, 0]));
    this.squeeze.swap();
  }

  /**
   * A pour of Turing Reagent at (x, y), `radius` in plate units: the reaction's
   * feed where it lands, its own pattern baked in (26c), and a speck of the
   * autocatalyst to start from (addReagent's kernel, and why).
   */
  addReagent(x: number, y: number, radius: number, amount: number, pattern_val: number): void {
    const chem = this.ensureChem();
    const enc = this.device.createCommandEncoder({ label: 'add reagent' });
    const pass = enc.beginComputePass({ label: 'add reagent' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'addReagent', chem.write, [chem.read],
      this.arg('reagent splat', [x, y, radius, amount, pattern_val, 0, 0, 0]), this.N);
    chem.swap();
    pass.end();
    this.submit(enc);
    this.chemLive = true;
    this.reagentLive = true;
  }

  seedChemistry(x: number, y: number, radius: number): void {
    const chem = this.ensureChem();
    const enc = this.device.createCommandEncoder({ label: 'seed chemistry' });
    const pass = enc.beginComputePass({ label: 'seed chemistry' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'seedChem', chem.write, [chem.read],
      this.arg('seedChem splat', [x, y, radius, 0, 0, 0, 0, 0]), this.N);
    chem.swap();
    pass.end();
    this.submit(enc);
    this.chemLive = true;
  }

  /**
   * The reaction's own time: `iters` steps of Gray–Scott's unit time a frame,
   * with feed and kill, and Du, Dv the diffusion lengths' squares in cells of
   * the CHEM_REF grid; `bath` is the reagent the whole plate stands in.
   *
   * Two things were wrong here, both making the pattern coarser and softer
   * than its chemistry (PLAN.md 26d, 26-colour-b).
   *
   * It was carried twice. The step carries the field with the dye's own
   * scheme (the same faces, the same substeps: 26a's "one flux pass"), and
   * this ran a second, semi-Lagrangian carry of a frame's displacement on
   * top: the stripes moved ahead of the colour they lay, and the bilinear
   * backtrace blurred them by about a cell every frame, which the reaction
   * then had to grow back. That carry is gone.
   *
   * And its width was in cells, so a stripe was twice as wide on the 256²
   * rung as on 512². Gray–Scott's wavelength goes as the square root of
   * D over the reaction's rate, so D here is given on CHEM_REF's grid and
   * scaled by (N / CHEM_REF)² onto this one: the same stripe on the plate
   * at every rung (`npm run turing` measures it by FFT). An explicit
   * five-point step is stable only while D·dt ≤ 1/4, and at 512² the
   * default width is 0.28 and the Width knob's top 1.1 (it went unstable
   * there before, the clamp to [0, 1] turning the plate to static), so each
   * unit of time is cut into as many substeps as D needs. The reaction's
   * own terms are the same per unit of time at any substep.
   */
  stepChemistry(iters: number, feed = 0.037, kill = 0.06, Du = 1.0, Dv = 0.5, bath = 0, drift = 0, clock = 0): void {
    if (!this.chemLive) return;
    const chem = this.ensureChem();
    const s = (this.N / CHEM_REF) ** 2;
    const du = Du * s, dv = Dv * s;
    const sub = Math.max(1, Math.ceil(Math.max(du, dv) / CHEM_STABLE));
    const n = Math.min(Math.max(1, iters) * sub, CHEM_MOST);
    const enc = this.device.createCommandEncoder({ label: 'step chemistry' });
    const pass = enc.beginComputePass({ label: 'step chemistry' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    // bath: the reagent the whole plate stands in (grayScott), 0 when only pours feed it.
    // drift: how far the feed/kill map wanders (grayScott), at `clock` seconds on the reaction's slow clock.
    const args = this.arg('chem rates', [du, dv, feed, kill, bath, 1 / sub, drift, clock]);
    for (let i = 0; i < n; i++) {
      this.run(pass, 'grayScott', chem.write, [chem.read], args, this.N);
      chem.swap();
    }
    pass.end();
    this.submit(enc);
  }

  /**
   * The colour the reaction makes, laid into the dye (`depositChem`).
   *
   * With `print` 0 the activator above `threshold` deposits `colour` at
   * `amount` a frame and the flow carries it off, Boyle's bench, as the coral
   * looks have always grown. With `print` above 0 the colour is an indicator
   * in the liquid the reaction runs in, starch with the iodine of a CIMA dish
   * (26d, Turing Print): the blue-black complex forms and comes apart with
   * the activator, so the print where the reaction is fed is the complex's
   * equilibrium with the field as it stands, `print` its depth, and nothing
   * piles up. It is drawn over the dye into `printDye`, which the plate then
   * shows in the dye's place; the solver's dye is left as poured. `bath` is the reagent the whole plate stands in, as stepChemistry
   * takes it, so the print covers what the reaction is fed.
   */
  depositChemistry(chem: GPUTexture, amount: number, colour: [number, number, number], threshold = 0.22, print = 0, bath = 0, wetOnly = 0): void {
    if (amount <= 0 && print <= 0) { this.printLive = false; return; }
    const log = dyeAbsorbances(...colour);
    const enc = this.device.createCommandEncoder({ label: 'chemistry deposit' });
    const pass = enc.beginComputePass({ label: 'chemistry deposit' });
    const args = this.arg('deposit', [amount, threshold, Math.max(0, print), Math.max(0, bath), ...log, wetOnly]);
    if (print > 0) {
      /*
        The print is drawn into its own picture and the dye is left as it is.
        Before it replaced the dye on every fed cell, every frame: a liquid
        poured on the plate was gone the frame it landed, and since the
        print was written into the dye the solver carried it as well.
      */
      this.printDye ??= this.disposer.track(this.device.createTexture({
        label: 'print dye', size: [this.N, this.N], format: this.dyeFormat,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
      }));
      this.run(pass, 'depositChem', this.printDye, [this.dye.read, chem], args);
      this.printLive = true;
    } else {
      this.run(pass, 'depositChem', this.dye.write, [this.dye.read, chem], args);
      this.dye.swap();
      this.printLive = false;
    }
    pass.end();
    this.submit(enc);
  }

  /**
   * Lay the second phase down, as a soft disc (H7).
   *
   * A pour rather than a field the caller owns: the phase is the solver's,
   * like the dye, and what a hand does to it is put more of it somewhere.
   */
  addPhase(x: number, y: number, radius: number, amount: number): void {
    const enc = this.device.createCommandEncoder({ label: 'add phase' });
    const pass = enc.beginComputePass({ label: 'add phase' });
    this.run(pass, 'phaseSplat', this.phase.write, [this.phase.read],
      this.arg('phase splat', [x, y, radius, amount]));
    this.phase.swap();
    pass.end();
    this.submit(enc);
    this.phaseLive = true;
  }

  /** The laid pour, sorted into ferrofluid and clear liquid at this level (phaseSettle; phasePourLevel). */
  settlePhase(level: number): void {
    const enc = this.device.createCommandEncoder({ label: 'settle phase' });
    const pass = enc.beginComputePass({ label: 'settle phase' });
    this.run(pass, 'phaseSettle', this.phase.write, [this.phase.read], this.arg('phase settle', [level, PHASE_EDGE_CELLS]));
    this.phase.swap();
    pass.end();
    this.submit(enc);
  }

  /**
   * Take the phase off the plate — the field as well as the flag.
   *
   * This used to flip the flag and leave the texture alone, so "cleared" meant
   * "not being stepped" while the liquid was still sitting there. The next
   * pour landed on top of it, and a harness comparing two arms was really
   * comparing one arm against itself plus the other. That is why it read an
   * empty plate on one run and a full one on the next.
   */
  clearPhase(): void {
    this.phaseLive = false;
    this.phaseClears++;
    this.resetFilm();
    const enc = this.device.createCommandEncoder({ label: 'clear phase' });
    const pass = enc.beginComputePass({ label: 'clear phase' });
    for (const t of [this.phase.a, this.phase.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    pass.end();
    this.submit(enc);
  }

  /**
   * A pour (PLAN 18c, 18d): `take` of the column at the middle of a disc,
   * less toward its rim (a dome, as the soap lands), comes in as new liquid.
   *
   * Its volume goes into the thin solve as a source (hsDivergence), so the
   * liquid already there is pushed out of the way, radially, and what
   * reaches the rim leaves the dish over it. Its liquid, when it is one
   * that mixes with the clear one (glycerine, syrup, milk, alcohol: `sp`),
   * is added to the species field as that share of the column, with its
   * ln(ν/ν_water), scatter (μs′, traded from density until 18d-4a) and index (lib/liquidProps.ts, speciesOf);
   * a clear-liquid pour (water, a dye, soap) adds the volume and nothing
   * to the field, and so dilutes what it lands in by pushing it aside.
   * Added, not replaced: the liquid that was in the column is not deleted
   * but carried out of it by the flow its volume makes, which is what
   * keeps every poured share accounted for until it leaves over the rim.
   *
   * `volume` false lays the liquid as though poured long ago, with no push:
   * for a check that needs a pool in place (`npm run thick`). Only on a thin
   * gap; in plate units.
   */
  pour(x: number, y: number, radius: number, take: number, sp: { lnNu: number; density: number; index: number; scatter?: number; tension?: number; weight?: number; ethanol?: number; anise?: number; metal?: number; silicate?: number } | null, volume = true, what?: { tension?: number; density?: number; weight?: number; plankton?: number }, plateSigma = LIQUID_SIGMA): void {
    if (!(radius > 0) || !(take > 0)) return;
    const enc = this.device.createCommandEncoder({ label: 'pour' });
    const pass = enc.beginComputePass({ label: 'pour' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const push = volume && !!this.hsPour;
    if (sp) {
      if (!this.species) this.species = new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'species');
      const s = this.species;
      if (!this.speciesLive) for (const t of [s.a, s.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      this.run(pass, 'speciesSplat', s.write, [s.read, this.squeeze.read], this.arg('species splat', [x, y, radius, take, sp.lnNu, sp.scatter ?? 0, sp.index, push ? 1 : 0]));
      s.swap();
      if (this.pouredShearLive && !push) this.splatPouredShear(pass, x, y, radius, take);
      this.speciesLive = true;
      this.speciesQuiet++;
      this.speciesPoured = pouredOf(what ?? sp, plateSigma);
      /*
        A bottle with ethanol or anise oil in it (PLAN 48s, lib/ouzo.ts) lays
        both in the solvent field with the same kernel, the same dome and the
        same share as its species, so the three land as one liquid. The field
        starts at the first pour that brings oil: alcohol alone clouds
        nothing, and a plate with no anise on it carries nothing for it (an
        alcohol pour made before any anise is therefore not remembered, PLAN
        48s-2), unless Alcohol Bursts is up (PLAN 42n-1), when any ethanol
        starts it, since that ethanol lowers the tension and evaporates
        (fluid/alcohol.ts). Once it is there, alcohol poured on a cloud is ethanol the
        cloud dissolves in, and a liquid with neither that is laid in a
        column's place (no push: speciesSplat replaces that share of the
        column) takes the same share of the ethanol and the oil out with it.
        The plate's view is then made again, so a pour onto a stopped plate
        is not drawn with the species as it was before it.
      */
      const ethanol = sp.ethanol ?? 0, anise = sp.anise ?? 0;
      if (anise > 0 || (ethanol > 0 && this.alcoholOn) || (this.solventLive && (ethanol > 0 || !push))) {
        const v = (this.solvent ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'solvent'));
        if (!this.solventLive) for (const t of [v.a, v.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
        this.run(pass, 'speciesSplat', v.write, [v.read, this.squeeze.read], this.arg('solvent splat', [x, y, radius, take, ethanol, anise, 0, push ? 1 : 2]));
        v.swap();
        this.solventLive = true;
      }
      if (this.solventLive && this.cloudFresh) this.writeCloudView(pass);
      /*
        A bottle with a metal salt or silicate in it (PLAN 48t, lib/garden.ts)
        lays both in the garden's field the same way, by the same kernel, so
        the salt and its liquid land as one. The field starts at the first
        such pour; a dish whose own water holds silicate (Water Glass) is
        filled with it then, at that share of the bottle's strength, so the
        salt's first drop already meets it. A liquid with neither, laid in a
        column's place, takes the same share of both out with it, as it does
        the ouzo's. Laid in the column's place even when the pour has volume
        (layGarden says why), never added on top of what is there.
      */
      const metal = sp.metal ?? 0, silicate = sp.silicate ?? 0;
      if (metal > 0 || silicate > 0 || (this.gardenLive && !push)) this.layGarden(pass, x, y, radius, take, metal * METAL_MOLAR, silicate * SILICATE_MOLAR);
      // Any other pour changed the species under the garden: the plate is handed the view, so it is made again now (a paused plate draws the pour), as the ouzo's is.
      else if (this.gardenLive && this.gardenFresh) this.writeGardenView(pass);
    }
    const plankton = (what as { plankton?: number } | undefined)?.plankton ?? 0;
    if (plankton > 0 || (this.glowPlate && !push)) {
      if (this.glowPlate) this.glowPlate.pour(x, y, radius, take, plankton, push, this.squeeze.read);
      else if (plankton > 0) {
        if (this.pendingPlankton.length < 32) this.pendingPlankton.push({ x, y, r: radius, take, plankton, push });
      }
    }
    if (push) {
      this.hsRun(pass, 'pourVolume', this.arg('pour volume', [x, y, radius, take]), [this.hsPour!]);
    }
    pass.end();
    this.submit(enc);
  }

  /** Scratch buffer and phase counter for pulsed source-sink stirring (PLAN 47f-4). */
  private pulseBuf: Float32Array | null = null;
  private pulseStep = 0;

  /**
   * Write a signed parabolic mass source (`take > 0`) or sink (`take < 0`)
   * into the thin solve's `hsPour` buffer (PLAN 47f-4, Jones & Aref 1988).
   * Normalizes the discrete dome to `(π r² N² / 2) * take` so a source and
   * sink at different sub-cell positions exchange equal volume.
   * Writes only the rows covering the disc and returns the signed share sum.
   */
  pulseVolume(x: number, y: number, radius: number, take: number): number {
    if (!this.hsPour || !(radius > 0) || !take || !Number.isFinite(take)) return 0;
    const n = this.N;
    if (!this.pulseBuf || this.pulseBuf.length !== n * n) this.pulseBuf = new Float32Array(n * n);
    const rCells = radius * n;
    const y0 = Math.max(0, Math.floor(y * n - rCells));
    const y1 = Math.min(n - 1, Math.ceil(y * n + rCells));
    const x0 = Math.max(0, Math.floor(x * n - rCells));
    const x1 = Math.min(n - 1, Math.ceil(x * n + rCells));
    if (y0 > y1 || x0 > x1) return 0;
    const buf = this.pulseBuf;
    buf.fill(0, y0 * n, (y1 + 1) * n);
    let raw = 0;
    for (let j = y0; j <= y1; j++) {
      const uy = (j + 0.5) / n - y;
      for (let i = x0; i <= x1; i++) {
        const ux = (i + 0.5) / n - x;
        const d2 = (ux * ux + uy * uy) / (radius * radius);
        if (d2 >= 1) continue;
        const w = 1 - d2;
        buf[i + j * n] = w;
        raw += w;
      }
    }
    if (raw <= 0) return 0;
    const scale = (take * (0.5 * Math.PI * rCells * rCells)) / raw;
    let sum = 0;
    for (let j = y0; j <= y1; j++) {
      const row = j * n;
      for (let i = x0; i <= x1; i++) {
        const k = i + row;
        if (buf[k] !== 0) {
          buf[k] *= scale;
          sum += buf[k];
        }
      }
    }
    this.device.queue.writeBuffer(this.hsPour, y0 * n * 4, buf, y0 * n, (y1 - y0 + 1) * n);
    return sum;
  }

  /**
   * Advance the pulsed source-sink stirrer one step (PLAN 47f-4). First half
   * of `periodSteps` injects `+take` at `(sourceX, sourceY)`; second half
   * withdraws `-take` at `(sinkX, sinkY)`. Equal points give reversible
   * Stokes flow; separated points fold dye into striations (Jones & Aref 1988).
   */
  stepPulsedPour(p: PulsedPourParams): number {
    const period = Math.max(2, Math.round(p.periodSteps) & ~1);
    const half = period >> 1;
    const isSource = (this.pulseStep % period) < half;
    this.pulseStep = (this.pulseStep + 1) % period;
    return this.pulseVolume(
      isSource ? p.sourceX : p.sinkX,
      isSource ? p.sourceY : p.sinkY,
      p.radius,
      isSource ? p.take : -p.take,
    );
  }

  /** The garden's share of a pour (PLAN 48t; `pour` says when): its field made, and filled with the dish's own silicate, on the first. */
  private layGarden(pass: GPUComputePassEncoder, x: number, y: number, radius: number, take: number, metal: number, silicate: number): void {
    const g = (this.garden ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'garden'));
    if (!this.gardenLive) for (const t of [g.a, g.b]) this.fill(pass, t, [0, 0, this.gardenWater * SILICATE_MOLAR, 0], this.N);
    /*
      In the column's place, not on top of it, whether or not the pour has
      volume. A column here is one well-mixed cell: a pour with volume adds
      its liquid to what the column holds and lets the solve push the excess
      out, and laid that way the salt and the silicate sat in the same cells
      for a step and precipitated through the whole drop at once (the first
      lab run: solid discs, no walls), which no real drop does. A drop parts
      the liquid it lands in, and the two meet only along its edge. So the
      salt takes the column its dome covers (`gardenSplat`, as speciesSplat
      lays a liquid without its volume, its precipitate kept), all of it at the middle: the same volume as the pour's dome of
      `take` a column at radius r, laid as a dome of a whole column at
      r·√take, since a share of a column laid in place leaves the rest
      silicate under the drop, and the second run (a share in place) grew
      solid discs again. The silicate it parted is taken as pushed out
      ahead of it, which the pour's volume then does to what is left: the
      one place the garden's silicate is not conserved (`npm run garden`
      holds the metal's and the solid's sums, and the silicate's between
      pours).

      But never narrower than a cell (PLAN 48t-5). A held pour puts down
      Q Δt a step, so its dome of a whole column is √(2QΔt/πh) across
      whatever the pour's radius: about a millimetre at sixty steps a
      second, under a cell of this grid, and at a hundred and twenty
      smaller again. Laid on the grid, a dome narrower than the distance
      to the nearest cell's middle lays nothing: in the lab a steady
      0.1 mL/s into Chemical Garden's dish (a dome of 0.47 cells) laid no
      salt in thirty seconds and grew no wall, and 0.25 mL/s (0.74 cells)
      a tenth of what it poured, and Evolve's drops, a third of a column,
      lost most of theirs. So a dome under GARDEN_DOME_CELLS is laid that
      wide with a share of the column at its middle instead of all of it,
      the same salt either way (a dome's volume is its height times
      πρ²/2). Mixing the share with what the column held is what the
      whole column was there to stop, and at a cell it is harmless: under
      a held pour the column already holds the salt the steps before it
      laid, and a drop that small is a cell of salt either way.
    */
    const whole = Math.min(1, take);
    const dome = radius * Math.sqrt(whole), least = GARDEN_DOME_CELLS / this.N;
    const wide = Math.max(dome, least), share = dome >= least ? 1 : (dome / least) ** 2;
    this.run(pass, 'gardenSplat', g.write, [g.read], this.arg('garden splat', [x, y, wide, share, metal, silicate, 0, 0]));
    g.swap();
    this.gardenLive = true;
    this.writeGardenView(pass);
  }

  /**
   * Whether `pour` can push its volume without compiling: `pourVolume` is
   * built behind the show (fluid.ts, nothing poured in an opening's first
   * steps), and `computePipeline` builds a missing pipeline on the frame that
   * asks. Classic's automation drops colour from its first seconds, so a drop
   * that poured then compiled it in the opening, which `npm run startup`
   * read as the show's own wait (2.79 and 3.62 s against 1.22 and 1.35 for
   * ?prepare=0, on 18c-2's branch). Until it is in, a drop is a stamp.
   */
  pourReady(): boolean {
    return !!this.hsPour && this.pipelines.hasCompute(this.pipelineKey('pourVolume', 'thin'), kernel('pourVolume', 'rgba16float'));
  }

  /**
   * A pour onto the clear film (PLAN §20b): clear oil (`film`, in fractions of
   * the gap at the middle of the pour) thickens it, a solvent (`solvent`) lands
   * where its Marangoni pull opens a hole. In plate units. Nothing while there
   * is no film on the plate: a drop of alcohol on bare water has nothing to
   * tear, and the oil goes where it always went.
   */
  addFilm(x: number, y: number, radius: number, what: { film?: number; solvent?: number }): void {
    if (!this.film || this.filmLaid <= 0) return;
    const enc = this.device.createCommandEncoder({ label: 'add film' });
    const pass = enc.beginComputePass({ label: 'add film' });
    const n = this.film.size[0];
    this.run(pass, 'filmSplat', this.film.write, [this.film.read],
      this.arg('film splat', [x, y, radius, 0, what.film ?? 0, what.solvent ?? 0, 0, 0]), n);
    this.film.swap();
    pass.end();
    this.submit(enc);
  }

  /** Pour Liesegang's outer electrolyte (A) at a spot. */
  addLiesegang(x: number, y: number, radius: number, amount = 1): void {
    const l = this.ensureLies();
    const enc = this.device.createCommandEncoder({ label: 'add liesegang' });
    const pass = enc.beginComputePass({ label: 'add liesegang' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'gridSplat', l.write, [l.read], this.arg('lies splat', [x, y, radius, LIES_GRID, amount, 0, 0, 0]), LIES_GRID);
    l.swap();
    pass.end();
    this.submit(enc);
    this.liesLive = true;
  }

  /**
   * Pour into the mix: oil, surfactant and acidity (+ acid, − base), each an
   * amount in `what`, as a soft disc at (x, y) in plate units.
   */
  addLiquidDrop(x: number, y: number, radius: number, what: { soap?: number; body?: number; repel?: number; weight?: number; polarity?: number; bz?: number; viscosity?: number; tension?: number; density?: number }, amount: number, seconds?: number): void {
    if ((what.polarity ?? 0) <= -0.5 && (what.viscosity || what.tension || what.density)) {
      const sh = this.ensureSurfaceHeight();
      sh.setProps({
        ...(what.viscosity && what.viscosity > 0 ? { oilMu: what.viscosity * 1e-3 } : {}),
        ...(what.tension && what.tension > 0 ? { oilSigma: what.tension * 1e-3 } : {}),
        ...(what.density && what.density > 0 ? { oilRho: what.density * 1e3 } : {}),
      });
    }
    /*
      The BZ gel's activator (PLAN 25i, bottles.ts): the gel fires where it
      lands and a ring runs out from there, the reaction's own colour; it
      lays none. A whole disc with no wake behind it, so a target wave, not a
      spiral (those start from a broken wave: the visualizer's seed). Without
      BZ Reaction the gel is neither stepped nor drawn, so it shows nothing.
    */
    if ((what.bz ?? 0) > 0) this.addRxn(x, y, radius, { bz: (what.bz ?? 0) * Math.min(1, amount) });
    const take = Math.min(1, Math.max(0, amount)) * 0.6;
    const soap = (what.soap ?? 0) * amount;
    const body = (what.body ?? 0) * amount;
    const repel = (what.repel ?? 0) * amount;
    /*
      A light liquid's weight (an oil, alcohol, a soap: w below zero) goes in
      liquids1.g as its lightness, a heavy one's in liquids0.a, so each field
      holds only what is not negative (PLAN 15e-10). The carries keep a
      field from going below zero (bodyAdvect's floor, there for the dye),
      and one field of signed w lost every light bottle's weight on its
      first step: an alcohol drop on a rocked thin gap moved nothing
      (`npm run liquidfall`). The polarity's sign met the same floor
      (PLAN 15e-13): every nonpolar bottle (oil −0.9, soap −0.25, silicone
      −0.95) read zero after its first carried step, so on the open plate
      only the polar half of a pair ever pushed. It is split the same way: a
      polar bottle's polarity in liquids1.r, a nonpolar one's in liquids1.b
      (free until now), and liquidForces reads r − b. On a thin gap it still
      does not push (an oil keeps to itself there by its own tension, 38e).
    */
    const weight = what.weight ?? 0;
    const polar = what.polarity ?? 0;
    const enc = this.device.createCommandEncoder({ label: 'add liquid drop' });
    const pass = enc.beginComputePass({ label: 'add liquid drop' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'liquidSplat0', this.liquids0.write, [this.liquids0.read],
      this.arg('liquid splat 0', [x, y, radius, take, 0, body, repel, Math.max(0, weight)]));
    this.liquids0.swap();
    this.run(pass, 'liquidSplat1', this.liquids1.write, [this.liquids1.read],
      this.arg('liquid splat 1', [x, y, radius, take, Math.max(0, polar), Math.max(0, -weight), Math.max(0, -polar), 0]));
    this.liquids1.swap();
    pass.end();
    this.submit(enc);
    this.liquidsLive = true;
    // A bottle's soap lands only in mix.g, never in liquids0.r (PLAN 38c-2):
    // liquids0.r ran a gradient body force deleted by projection and erased
    // dye via soapThin, whereas mix.g moves dye conservatively by marangoniFlux
    // and keeps its total. FluidSimulation zeroes what.soap when calling here
    // because it lays soap via addMix once; direct callers still reach mix.g.
    if (soap > 0) this.addMix(x, y, radius, { soap });
  }

  protected ensureSurfaceHeight(): SurfaceHeight {
    if (!this.surfaceHeight) this.surfaceHeight = new SurfaceHeight(this.device, this.N, this.dishMetres);
    return this.surfaceHeight;
  }

  addMix(x: number, y: number, radius: number, what: { oil?: number; soap?: number; acid?: number; viscosity?: number; tension?: number; interfacial?: number; density?: number; of?: LiquidBehaviour }): void {
    const m = this.ensureMix();
    const enc = this.device.createCommandEncoder({ label: 'add mix' });
    const pass = enc.beginComputePass({ label: 'add mix' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    /*
      The pour runs over its own square of cells, not the plate, and that
      square is copied back below instead of a swap (PLAN 19ak-66i, mixBox.ts
      has the measurements: Classic's ~200-disc opening lay was 37 s of
      whole-plate passes on the checks' software GPU).
    */
    const box = mixBox(x, y, radius, this.N, this.mixBoxScratch);
    this.run(pass, 'mixSplat', m.write, [m.read],
      this.arg('mix splat', [x, y, radius, box[0], what.oil ?? 0, what.soap ?? 0, what.acid ?? 0, box[1]]), box[2]);
    if ((what.soap ?? 0) > 0) this.soapPoured = true;
    if ((what.oil ?? 0) > 0) {
      // The bottle the oil came from (38e's `of`) carries its viscosity, tension and density to the height field (31s-1).
      this.ensureSurfaceHeight().seedFromMix(pass, m.read, m.write, 'add', what.of ?? what, undefined, box);
    }
    // Flat to its edge (mixSplat), so a disc's worth; the clamp at full is not counted.
    // A negative oil cuts a hole (a compound drop's, oilLay.ts), and is taken off.
    const was = this.oilPoured;
    this.oilPoured = Math.max(0, was + Math.max(-1, Math.min(1, what.oil ?? 0)) * Math.PI * radius * radius);
    // The oil's tension (oilSigma, PLAN 38e), the plate's oil averaged by what each pour covers; a hole leaves it as it was.
    // Oil with no bottle (a look's bodies, a lamp's wax) is at the looks' tuned tension (core.ts oilSigma says why).
    const added = this.oilPoured - was;
    const sigma = (what.of || what.tension || what.interfacial) ? interfacialTension(what.of ?? what) : OIL_TENSION_SIGMA;
    if (added > 0) {
      this.oilSigma = (this.oilSigma * was + sigma * added) / this.oilPoured;
      const src = what.of ?? what;
      const rho = src.density && src.density > 0 ? src.density : ('weight' in src && typeof src.weight === 'number' ? 1 + src.weight : null);
      if (rho !== null) this.oilRhoPoured = ((this.oilRhoPoured ?? 0.88) * was + rho * added) / this.oilPoured;
      const visc = src.viscosity && src.viscosity > 0 ? src.viscosity : null;
      if (visc !== null) {
        const nu = (visc / (rho ?? 0.88)) * 1e-6;
        this.oilNuPoured = ((this.oilNuPoured ?? 50e-6) * was + nu * added) / this.oilPoured;
      }
    }
    pass.end();
    enc.copyTextureToTexture({ texture: m.write, origin: [box[0], box[1]] }, { texture: m.read, origin: [box[0], box[1]] }, [box[3], box[4]]);
    this.submit(enc);
    this.mixLive = true;
  }

  /**
   * Lay the oil cell for cell (Foam Cells, PLAN 47z-5): `oil(x, y, n)` is
   * asked for every cell of the mix at its middle, in plate units, with the
   * mix's own size, and what it answers (0..1) replaces the oil there; the
   * soap and the acidity are cleared with it, as a fresh plate has none.
   * addMix lays discs, which is all a crowd needs, but a foam's drops are
   * pressed into polygons with a film between each pair (oilLay.ts,
   * foamCell), which no sum of discs draws.
   */
  layOil(oil: (x: number, y: number, n: number) => number): void {
    const m = this.ensureMix();
    const n = this.N, data = new Float32Array(n * n * 4);
    let sum = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = Math.max(0, Math.min(1, oil((i + 0.5) / n, (j + 0.5) / n, n)));
      data[(i + j * n) * 4] = c; sum += c;
    }
    this.device.queue.writeTexture({ texture: m.read }, data, { bytesPerRow: n * 16 }, [n, n]);
    this.clearMixBead();
    this.soapPoured = false;
    this.oilPoured = sum / (n * n);
    // A look's own oil, laid with no bottle: the tension the looks were tuned at (core.ts oilSigma, PLAN 38e-3).
    this.oilSigma = OIL_TENSION_SIGMA;
    this.oilNuPoured = null;
    this.oilRhoPoured = null;
    this.mixLive = true;
    if (sum > 0 || this.surfaceHeight || (this.filmDrain && this.filmDrainLive)) {
      const enc = this.device.createCommandEncoder({ label: 'lay oil surface' });
      const pass = enc.beginComputePass({ label: 'lay oil surface' });
      if (this.filmDrain && this.filmDrainLive) {
        for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
        this.filmDrainLive = false;
      }
      if (sum > 0) this.ensureSurfaceHeight().lay(pass, m.read);
      else this.surfaceHeight?.clear(pass);
      pass.end();
      this.submit(enc);
    }
  }

  /**
   * Drag the oil along a gesture, as the app drags the dye (carryDye in
   * LiquidVisualizer): taken from each cell under the hand in proportion to
   * how near its middle the cell is, and put down a hop ahead. In plate
   * units. Only the oil moves; the soap and the acidity stay where they are.
   */
  carryMix(x: number, y: number, radius: number, ux: number, uy: number, take: number, hop: number): void {
    this.runMixCarry(radius, take, [x, y, radius, take, ux * hop, uy * hop, 0, 0]);
  }

  /**
   * The Press's oil (squeezeOut in LiquidVisualizer, through pressOil in
   * src/lib/pressRing.ts): the same share of every cell under the palm,
   * put down on the ring from the palm's rim to `outer`, where the dye goes.
   * The same kernel as carryMix in its other mode (mixCarry says how it
   * lands and why it keeps what would land off the plate).
   *
   * What a ring cell receives of the palm cell it reads is counted here, on
   * the kernel's own grid, as the colour's is counted on the mirror's
   * (pressShare, lib/pressRing.ts), rather than the formula's 1 / K, which a
   * small palm's ring does not tile: a puff six cells across (the Blow held
   * still off the straw, PLAN.md 15c) lost 3.3% of the oil it moved on a
   * Mac. Counted on the mirror's grid and handed to a finer solver, it made
   * oil instead (+0.7% of a press, `npm run pressoil`): the two grids have
   * different cells, so each counts its own.
   */
  pressMix(x: number, y: number, radius: number, outer: number, take: number): void {
    if (!(outer > radius)) return;
    const n = this.N;
    const share = pressShare(n, x * n - 0.5, y * n - 0.5, radius * n, outer / radius);
    this.runMixCarry(radius, take, [x, y, radius, take, share, 0, outer, 1]);
  }

  /** Press ring move on live dye (PLAN §15d), matching pressMix without reading stale CPU mirrors. */
  pressDye(x: number, y: number, radius: number, outer: number, take: number): boolean {
    if (!(outer > radius) || !(radius > 0) || !(take > 0)) return false;
    if (!this.pipeline('dyePress', this.dye.write.format)) return false;
    const n = this.N;
    const share = pressShare(n, x * n - 0.5, y * n - 0.5, radius * n, outer / radius);
    const enc = this.device.createCommandEncoder({ label: 'press dye' });
    const pass = enc.beginComputePass({ label: 'press dye' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'dyePress', this.dye.write, [this.dye.read], this.arg('dye press', [x, y, radius, take, share, 0, outer, 1]));
    this.dye.swap();
    pass.end();
    this.submit(enc);
    return true;
  }

  private runMixCarry(radius: number, take: number, args: number[]): void {
    if (!this.mix || !this.mixLive || !(radius > 0) || !(take > 0)) return;
    const m = this.mix;
    const enc = this.device.createCommandEncoder({ label: 'carry mix' });
    const pass = enc.beginComputePass({ label: 'carry mix' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'mixCarry', m.write, [m.read], this.arg('mix carry', args));
    m.swap();
    pass.end();
    this.submit(enc);
  }

  /**
   * Carry the ferrofluid along a gesture (the Finger, a directed blow) or
   * straight out from its middle (a puff): taken from each cell under the
   * hand in proportion to how near its middle the cell is, and put down a
   * hop away (phaseCarry). In plate units; the direction need not be unit
   * length for a stroke and is ignored for a puff. Only with ferrofluid on
   * the plate.
   */
  carryPhase(x: number, y: number, radius: number, ux: number, uy: number, take: number, hop: number, outward = false): void {
    if (!this.phaseLive || !(radius > 0) || !(take > 0) || !(hop > 0)) return;
    const len = hypot(ux, uy);
    if (!outward && !(len > 1e-6)) return;
    const enc = this.device.createCommandEncoder({ label: 'carry phase' });
    const pass = enc.beginComputePass({ label: 'carry phase' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'phaseCarry', this.phase.write, [this.phase.read],
      this.arg('phase carry', [x, y, radius, Math.min(1, take), outward ? 0 : ux / len, outward ? 0 : uy / len, hop, outward ? 1 : 0]));
    this.phase.swap();
    pass.end();
    this.submit(enc);
  }

  /** Pour into the BZ reaction: its activator, and a wake of oxidised catalyst behind it (a wave broken on one side curls into a spiral). */
  addRxn(x: number, y: number, radius: number, what: { bz?: number; bzWake?: number }): void {
    const r = this.ensureRxn();
    const enc = this.device.createCommandEncoder({ label: 'add rxn' });
    const pass = enc.beginComputePass({ label: 'add rxn' });
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    this.run(pass, 'gridSplat', r.write, [r.read],
      this.arg('rxn splat', [x, y, radius, BZ_GRID, what.bz ?? 0, what.bzWake ?? 0, 0, 0]), BZ_GRID);
    r.swap();
    pass.end();
    this.submit(enc);
    this.rxnLive = true;
  }

  /** Take the mix and the reactions off the plate. */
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
   * The liquids that live only here, copied out for the next solver (PLAN 9w).
   *
   * When the governor moves the grid the app builds a new solver and lets
   * this one go. The dye and the flow were always carried across, through
   * the CPU's 192² arrays (`FluidSimulation.attachGpu`); nothing else was,
   * because nothing else ever crosses to the CPU. So the ferrofluid, the oil
   * and soap and acidity of the mix, and the two reactions were simply gone
   * on the new grid, and the app filled the gap by pouring the look's
   * ferrofluid ring again whenever Ferrofluid was up: a pool dragged into a
   * shape came back as the ring, and ferrofluid poured from the bottle on a
   * look with none of its own came back as ferrofluid nobody poured. With
   * the Magnet moving only what is on the plate (9y), a pool lost that way
   * left the magnet nothing to hold mid-show.
   *
   * A copy on the GPU, not a read to the CPU and back: the read would be a
   * frame or more late and cost a megabyte or more each way, and the copy is
   * in queue order after this solver's last step, so what the next one
   * starts from is the plate as it was. Copies rather than this solver's own
   * textures, because the app releases the old solver before it builds the
   * new one (a solver is a couple of hundred megabytes at the top rungs, and
   * holding two doubles the peak): the copies are the field alone, 4 bytes a
   * cell for the ferrofluid and 16 for the mix, about 20 MB at 1024².
   *
   * Only what is on the plate is copied (the live flags), so a plate with
   * none of these pays one empty encoder. Null once disposed.
   *
   * `at`, a grid smaller than this one: the copies are made at that grid
   * instead, each field resampled by area with the same `carryArea` a move
   * uses (the reactions, whose grids are their own, copied whole), and the
   * carry says it came from `at`. This is the liquid kept every few seconds
   * against a lost device (PLAN 54r-4, gpu/fluid/keep.ts): read back to the
   * CPU, so it must be small, and `takeOver` lays it on any grid by the same
   * area mean it lays a move's, so a field kept at 256² and laid at 768²
   * holds every amount and every ratio a move down and up again would.
   */
  handOver(at = 0): FieldCarry | null {
    if (this.disposed) return null;
    const small = at > 0 && at < this.N ? at : 0;
    // A keep (small) uses only kernels already built and is skipped, whole, until they are (keep.ts, 53-12d); a move builds what it needs.
    if (small && !this.pipelines.startsBuilt(KEEP_BUILDS)) return null;
    const pipe = (name: string, format: GPUTextureFormat) => (small ? this.builtPipeline(name, format) : this.pipeline(name, format));
    const beadWanted = !!(this.mix && this.mixLive && this.mixGap);
    const beadPipe = beadWanted ? pipe('mixBeadFold', 'rgba32float') : null;
    if (small && beadWanted && !beadPipe) return null;
    let missing = false;
    const enc = this.device.createCommandEncoder({ label: 'hand over' });
    const made: GPUTexture[] = [];
    // A keep (any `at`) copies through the solver's own scratch, made on the first keep and reused by every one after (keep.ts KeepPool, 54r-1n-i); a move's carry makes its own and lets them go.
    const pool = at > 0 ? (this.keepPool ??= new KeepPool(this.device, this.disposer)) : undefined;
    pool?.begin();
    const texture = (label: string, w: number, h: number, format: GPUTextureFormat, usage: number): GPUTexture => {
      if (pool) return pool.texture(w, h, format, usage);
      const t = this.device.createTexture({ label, size: [w, h], format, usage });
      made.push(t);
      return t;
    };
    const shrunk = (src: GPUTexture): GPUTexture | null => {
      const p = pipe('carryArea', src.format);
      if (!p) { missing = true; return null; }
      return keepSmall(this.device, enc, p, this.sim, this.arg('keep small', [this.N, small, 0, 0]), src, small, made, pool);
    };
    const copy = (pp: PingPong | null, live: boolean, whole = false): GPUTexture | null => {
      if (!pp || !live) return null;
      if (small && !whole) return pp.size[0] === this.N ? shrunk(pp.read) : null;
      const [w, h] = pp.size;
      const t = texture(`carried ${pp.read.label}`, w, h, pp.format, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST);
      enc.copyTextureToTexture({ texture: pp.read }, { texture: t }, [w, h]);
      return t;
    };
    const copyTex = (src: GPUTexture | null): GPUTexture | null => {
      if (!src) return null;
      if (small) return src.width === this.N ? shrunk(src) : null;
      const t = texture(`carried ${src.label}`, src.width, src.height, src.format, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST);
      enc.copyTextureToTexture({ texture: src }, { texture: t }, [src.width, src.height]);
      return t;
    };
    /*
      The mix with the trough's bead oil in its fourth channel (mixBeadFold,
      wgsl/fluid/bead.ts, PLAN 47p-7c-2w-d-3e), so a move keeps it; a copy
      where there is no bead buffer yet.
    */
    const mixCarried = ((): GPUTexture | null => {
      if (!beadPipe || !this.mix || !this.mixGap) return copy(this.mix, this.mixLive);
      const t = texture(`carried ${this.mix.read.label}`, this.N, this.N, 'rgba32float', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST);
      this.simF[0] = this.N; this.simF[1] = this.L;
      this.simWrite();
      const pass = enc.beginComputePass({ label: 'fold beads' });
      pass.setPipeline(beadPipe);
      // A keep binds the group its scratch owns (54r-1n-j), one a side of the mix; the arguments are written each time, and mixGap is made once a solver.
      const args = this.arg('bead fold', [this.mixGap.size >= 3 * this.N * this.N * 4 ? 1 : 0, 0, 0, 0]), src = this.mix.read, beads = this.mixGap;
      const group = () => bindGroup(this.device, beadPipe, [this.sim, args, src, t, beads]);
      pass.setBindGroup(0, pool ? pool.group(t, src, beadPipe, group) : group());
      const w = Math.ceil(this.N / 8);
      pass.dispatchWorkgroups(w, w);
      pass.end();
      return small ? shrunk(t) : t;
    })();
    const carry: FieldCarry = {
      n: small || this.N,
      device: this.device,
      dye: copy(this.dye, true),
      vel: copy(this.vel, true),
      phase: copy(this.phase, this.phaseLive),
      mix: mixCarried,
      mixBeads: !!beadPipe,
      filmDrain: copy(this.filmDrain, this.mixLive && this.filmDrainLive),
      oilDye: copy(this.oilDye, !!this.oilDye && !this.oilDyeStale && (this.bodiesWanted || this.mixLive)),
      rxn: copy(this.rxn, this.rxnLive, true),
      lies: copy(this.lies, this.liesLive, true),
      surfaceHeight: copyTex(this.surfaceHeight?.live ? this.surfaceHeight.field : null),
      oilPoured: this.oilPoured,
      soapPoured: this.soapPoured,
      oilSigma: this.oilSigma,
      oilNuPoured: this.oilNuPoured,
      oilRhoPoured: this.oilRhoPoured,
      species: copy(this.species, this.speciesLive),
      pouredShear: copy(this.pouredShear, this.pouredShearLive),
      liquids0: copy(this.liquids0, this.liquidsLive),
      liquids1: copy(this.liquids1, this.liquidsLive),
      speciesPoured: this.speciesPoured ? { ...this.speciesPoured } : null,
      solvent: copy(this.solvent, this.speciesLive && this.solventLive),
      garden: copy(this.garden, this.gardenLive),
      chem: copy(this.chem, this.chemLive),
      reagentLive: this.reagentLive,
      carrierWet: copy(this.carrierWet, this.carrierWetLive),
      airStood: this.airCover > 0,
      pool,
      destroy: () => { for (const t of made.splice(0)) t.destroy(); },
    };
    if (missing) { carry.destroy(); return null; }
    this.submit(enc);
    return carry;
  }

  /**
   * Lay what the last solver handed over (`handOver`) onto this grid: the
   * ferrofluid and the mix resampled by area (carryArea), so the plate holds
   * the same amount of each, in the same place and shape to within a cell of
   * the coarser grid; the reactions copied as they were, their grids being
   * the same size on every solver. Call it on a fresh solver, after `clear`
   * and before its first step. False, and nothing laid, for a carry from
   * another device (the old one was lost, and its copies with it).
   *
   * The oil's share of the dye (Oil Bodies) is not carried: the dye itself
   * comes back through the CPU's 192² arrays, a frame old and at that grid,
   * so a share carried at full resolution would no longer be a share of it.
   * It starts empty, as it does whenever Oil Bodies is turned on over oil
   * that is already there, and bodyPartition hands the colour inside each
   * body back to it within a few steps.
   */
  takeOver(c: SolverCarry): boolean {
    const carry = c as FieldCarry;
    if (carry.device !== this.device || this.disposed) return false;
    this.airStands = carry.airStood;
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const enc = this.device.createCommandEncoder({ label: 'take over' });
    const pass = enc.beginComputePass({ label: 'take over' });
    if (carry.dye) {
      this.run(pass, 'carryArea', this.dye.write, [carry.dye], this.arg('carry dye', [carry.n, this.N, 0, 0]));
      this.dye.swap();
    }
    if (carry.vel) {
      this.run(pass, 'carryArea', this.vel.write, [carry.vel], this.arg('carry vel', [carry.n, this.N, 0, 0]));
      this.vel.swap();
      this.heatLive = true;
      this.project(pass);
    }
    if (carry.phase) {
      this.run(pass, 'carryArea', this.phase.write, [carry.phase], this.arg('carry phase', [carry.n, this.N, 0, 0]));
      this.phase.swap();
      this.phaseLive = true;
      this.phaseGapPrimed = false;
    }
    if (carry.mix) {
      const m = this.ensureMix();
      this.run(pass, 'carryArea', m.write, [carry.mix], this.arg('carry mix', [carry.n, this.N, 0, 0]));
      m.swap();
      // The trough's beads laid back from the carried mix's fourth channel (mixBeadLay, wgsl/fluid/bead.ts).
      const lay = carry.mixBeads ? this.pipeline('mixBeadLay', 'rgba32float') : null;
      if (lay) {
        pass.setPipeline(lay);
        pass.setBindGroup(0, bindGroup(this.device, lay, [this.sim, this.arg('bead lay', [REST_GAP, 0, 0, 0]), m.read, this.squeeze.read, m.write, this.ensureMixGap()]));
        const w = Math.ceil(this.N / 8);
        pass.dispatchWorkgroups(w, w);
        m.swap();
      }
      this.mixLive = true;
      this.mixGapPrimed = false;
      if (carry.filmDrain) {
        const fd = this.ensureFilmDrain();
        this.run(pass, 'carryArea', fd.write, [carry.filmDrain], this.arg('carry film drain', [carry.n, this.N, 0, 0]));
        fd.swap();
        this.filmDrainLive = true;
      }
      this.oilPoured = carry.oilPoured;
      this.soapPoured = !!carry.soapPoured;
      this.oilSigma = carry.oilSigma;
      this.oilNuPoured = carry.oilNuPoured;
      this.oilRhoPoured = carry.oilRhoPoured;
      if (carry.oilDye) {
        const od = this.ensureOilDye();
        this.run(pass, 'carryArea', od.write, [carry.oilDye], this.arg('carry oil dye', [carry.n, this.N, 0, 0]));
        od.swap();
        this.oilDyeStale = false;
        this.bodiesWanted = true;
      } else {
        this.oilDyeStale = true;
      }
    } else if (carry.oilDye) {
      const od = this.ensureOilDye();
      this.run(pass, 'carryArea', od.write, [carry.oilDye], this.arg('carry oil dye', [carry.n, this.N, 0, 0]));
      od.swap();
      this.oilDyeStale = false;
      this.bodiesWanted = true;
    }
    let carriedSurf: GPUTexture | null = null;
    if (carry.surfaceHeight) {
      carriedSurf = this.device.createTexture({
        label: 'surface carry tmp', size: [this.N, this.N], format: R32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      });
      this.run(pass, 'carryArea', carriedSurf, [carry.surfaceHeight], this.arg('carry surface', [carry.n, this.N, 0, 0]));
      this.ensureSurfaceHeight().seedFromMix(pass, this.blank('rgba'), carriedSurf, 'replace', undefined, 1.0);
    }
    /*
      The poured liquids, by area as the mix is (PLAN 18d-10). What was
      reported: since nothing fades the species (18d), a liquid poured stays
      for the show, and a governor's move (a new solver at a new grid) lost
      every one: a bottle of glycerine stopped dragging the moment the
      frame rate dipped. The species' channels are amounts per unit of plate
      (a share, and the share times each property), and so are the forces'
      fields (each bottle's soap, body, repel, weight and polarity times its
      share), so an area average onto the new grid keeps every amount and
      every ratio within a cell of the coarser grid, as the ferrofluid's and
      the oil's. The last bottle's tension and density go with them; the
      species' CPU snapshot is read again from the new grid.
    */
    if (carry.species) {
      const s = (this.species ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'species'));
      this.run(pass, 'carryArea', s.write, [carry.species], this.arg('carry species', [carry.n, this.N, 0, 0]));
      s.swap();
      this.speciesLive = true;
      this.speciesQuiet++;
      this.speciesPoured = carry.speciesPoured ? { ...carry.speciesPoured } : null;
    }
    if (carry.pouredShear) this.takePouredShear(pass, carry.pouredShear, carry.n);
    /*
      And the ouzo's ethanol and oil with it (PLAN 48s). The species came
      across a governor's move from 18d-10 on, and a plate that kept its
      Ouzo's share and viscosity but dropped the oil would have lost its
      cloud, and the oil, the moment the frame rate dipped. Its channels are
      amounts per unit of plate as the species' are (ethanol, oil dissolved,
      oil as droplets), so the same area average keeps each sum; a coarse
      cell that takes in cloudy and clear cells holds for one step the
      droplets of the cloudy ones, and the next step's ouzoCloud puts it on
      the curve at its own mix, the oil's sum untouched. The plate's view is
      written here so the frame before that step draws the carried cloud.
    */
    if (carry.species && carry.solvent) {
      const v = (this.solvent ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'solvent'));
      this.run(pass, 'carryArea', v.write, [carry.solvent], this.arg('carry solvent', [carry.n, this.N, 0, 0]));
      v.swap();
      this.solventLive = true;
      this.writeCloudView(pass);
    }
    /*
      And the chemical garden (PLAN 48t): its metal, silicate and the walls
      they made. The governor moves the grid a few seconds into a show and
      at every dip of the frame rate, and a garden that did not come across
      lost its walls' drag while their colour stayed, then filled the dish
      with fresh silicate at the next drop. Its channels are amounts per
      unit of plate, as the solvent's are, so the same area average keeps
      each sum; a wall a coarser grid cannot hold a cell wide is spread
      over the cell, its precipitate kept.
    */
    if (carry.garden) {
      const g = (this.garden ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'garden'));
      this.run(pass, 'carryArea', g.write, [carry.garden], this.arg('carry garden', [carry.n, this.N, 0, 0]));
      g.swap();
      this.gardenLive = true;
      this.writeGardenView(pass);
    }
    if (carry.liquids0 && carry.liquids1) {
      this.run(pass, 'carryArea', this.liquids0.write, [carry.liquids0], this.arg('carry liquids 0', [carry.n, this.N, 0, 0]));
      this.liquids0.swap();
      this.run(pass, 'carryArea', this.liquids1.write, [carry.liquids1], this.arg('carry liquids 1', [carry.n, this.N, 0, 0]));
      this.liquids1.swap();
      this.liquidsLive = true;
    }
    if (carry.chem) {
      const chem = this.ensureChem();
      this.run(pass, 'carryArea', chem.write, [carry.chem], this.arg('carry chem', [carry.n, this.N, 0, 0]));
      chem.swap();
      this.chemLive = true;
      this.reagentLive = carry.reagentLive;
    }
    if (carry.carrierWet) {
      const w = (this.carrierWet ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'carrier wet'));
      this.run(pass, 'carryArea', w.write, [carry.carrierWet], this.arg('carry carrier wet', [carry.n, this.N, 0, 0]));
      w.swap();
      this.carrierWetLive = true;
    }
    pass.end();
    const same = (from: GPUTexture | null, to: PingPong) => {
      if (!from || from.width !== to.size[0] || from.format !== to.format) return false;
      enc.copyTextureToTexture({ texture: from }, { texture: to.read }, [from.width, from.height]);
      return true;
    };
    if (carry.rxn && same(carry.rxn, this.ensureRxn())) this.rxnLive = true;
    if (carry.lies && same(carry.lies, this.ensureLies())) this.liesLive = true;
    if (carry.vel) enc.copyTextureToTexture({ texture: this.vel.read }, { texture: this.velForced }, [this.N, this.N]);
    this.submit(enc);
    carriedSurf?.destroy();
    return true;
  }

  private snapshotTargets(cover: {
    cover: CoverState | null; coverMl: number; coverPoured: number; coverLaid: number;
  }): SnapshotTargets {
    return {
      device: this.device,
      n: this.N,
      m: this.M,
      disposed: this.disposed,
      submit: (enc) => this.submit(enc),
      dye: this.dye,
      vel: this.vel,
      velForced: this.velForced,
      squeeze: this.squeeze,
      cur: this.cur,
      swirl: this.swirl,
      phase: this.phase,
      mix: this.mix,
      ensureMix: () => this.ensureMix(),
      filmDrain: this.filmDrain,
      ensureFilmDrain: () => this.ensureFilmDrain(),
      oilDye: this.oilDye,
      ensureOilDye: () => this.ensureOilDye(),
      liquids0: this.liquids0,
      liquids1: this.liquids1,
      species: this.species,
      ensureSpecies: () => (this.species ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'species')),
      pouredShear: this.pouredShear,
      ensurePouredShear: () => this.ensurePouredShear(),
      solvent: this.solvent,
      ensureSolvent: () => (this.solvent ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'solvent')),
      garden: this.garden,
      ensureGarden: () => (this.garden ??= new PingPong(this.device, this.disposer, [this.N, this.N], 'rgba32float', 'garden')),
      carrierWet: this.carrierWet,
      ensureCarrierWet: () => (this.carrierWet ??= new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'carrier wet')),
      chem: this.chem,
      ensureChem: () => this.ensureChem(),
      rxn: this.rxn,
      ensureRxn: () => this.ensureRxn(),
      lies: this.lies,
      ensureLies: () => this.ensureLies(),
      boilAlpha: this.boilAlpha,
      ensureBoilAlpha: () => (this.boilAlpha ??= new PingPong(this.device, this.disposer, [this.N, this.N], RG32, 'boil alpha')),
      film: this.film,
      ensureFilm: () => this.ensureFilm(),
      hsGap: this.hsGap,
      hsP: this.hsP,
      hsP2: this.hsP2,
      hsFlow: this.hsFlow,
      ensureThinGap: () => this.ensureThinGap(),
      scalars: {
        phaseLive: this.phaseLive,
        mixLive: this.mixLive,
        filmDrainLive: this.filmDrainLive,
        oilPoured: this.oilPoured,
        soapPoured: this.soapPoured,
        oilSigma: this.oilSigma,
        oilNuPoured: this.oilNuPoured,
        oilRhoPoured: this.oilRhoPoured,
        oilDyeStale: this.oilDyeStale,
        bodiesWanted: this.bodiesWanted,
        oilLayPending: this.oilLayPending,
        liquidsLive: this.liquidsLive,
        speciesLive: this.speciesLive,
        pouredShearLive: this.pouredShearLive,
        solventLive: this.solventLive,
        gardenLive: this.gardenLive,
        carrierWetLive: this.carrierWetLive,
        speciesClears: this.speciesClears,
        speciesPoured: this.speciesPoured,
        speciesSnap: this.speciesSnap,
        speciesDisp: this.speciesDisp,
        lastSpeciesCarry: this.lastSpeciesCarry,
        chemLive: this.chemLive,
        reagentLive: this.reagentLive,
        rxnLive: this.rxnLive,
        liesLive: this.liesLive,
        swirlLive: this.swirlLive,
        swirlTail: this.swirlTail,
        boilLive: this.boilLive,
        boilFresh: this.boilFresh,
        boilTail: this.boilTail,
        airPush: this.airPush,
        airCover: this.airCover,
        airCoverPrev: this.airCoverPrev,
        airQuietSeconds: this.airQuietSeconds,
        filmLaid: this.filmLaid,
        grainAge: this.grainAge,
        heatSeconds: this.heatSeconds,
        coverGap: this.coverGap,
        lastCurve: this.lastCurve,
        lastGroove: this.lastGroove,
        thinLive: this.thinLive,
        hsPrimed: this.hsPrimed,
        phaseGapPrimed: this.phaseGapPrimed,
        glassFlow: this.glassFlow,
        ...cover,
      },
    };
  }

  protected captureFieldSnapshot(cover: {
    cover: CoverState | null; coverMl: number; coverPoured: number; coverLaid: number;
  }): FieldSnapshot | null {
    return captureFluidSnapshot(this.snapshotTargets(cover));
  }

  protected applyFieldSnapshot(snap: FieldSnapshot): SnapshotScalars | null {
    if (!restoreFluidSnapshot(this.snapshotTargets({
      cover: null, coverMl: 0, coverPoured: 0, coverLaid: 0,
    }), snap)) return null;
    const s = snap.scalars;
    this.phaseLive = s.phaseLive;
    this.mixLive = s.mixLive;
    this.heatLive = true;
    this.filmDrainLive = !!s.filmDrainLive;
    this.oilPoured = s.oilPoured;
    this.soapPoured = !!s.soapPoured;
    this.oilSigma = s.oilSigma;
    this.oilNuPoured = s.oilNuPoured;
    this.oilRhoPoured = s.oilRhoPoured;
    this.oilDyeStale = s.oilDyeStale;
    this.bodiesWanted = s.bodiesWanted;
    this.oilLayPending = s.oilLayPending;
    this.liquidsLive = s.liquidsLive;
    this.speciesLive = s.speciesLive;
    this.pouredShearLive = !!s.pouredShearLive;
    if (this.pouredShearLive) this.ensureHsShearPoured();
    this.carrierWetLive = s.carrierWetLive;
    this.speciesClears = s.speciesClears;
    this.speciesPoured = s.speciesPoured ? { ...s.speciesPoured } : null;
    this.speciesSnap = s.speciesSnap
      ? { L: s.speciesSnap.L, data: new Float32Array(s.speciesSnap.data), poured: { ...s.speciesSnap.poured } }
      : null;
    this.speciesDisp = s.speciesDisp;
    this.lastSpeciesCarry = s.lastSpeciesCarry;
    this.chemLive = s.chemLive;
    this.reagentLive = s.reagentLive;
    if (this.chemLive || this.reagentLive) this.ensureChem();
    this.rxnLive = s.rxnLive;
    this.liesLive = s.liesLive;
    this.swirlLive = s.swirlLive;
    this.swirlTail = s.swirlTail;
    this.boilLive = s.boilLive;
    this.boilFresh = s.boilFresh;
    this.boilTail = s.boilTail;
    this.airPush = s.airPush;
    this.airCover = s.airCover;
    this.airCoverPrev = s.airCoverPrev;
    this.airQuietSeconds = s.airQuietSeconds;
    this.air?.setBoilAlpha(this.boilLive && this.boilAlpha ? this.boilAlpha.read : null);
    this.filmLaid = s.filmLaid;
    this.grainAge = s.grainAge;
    this.heatSeconds = s.heatSeconds;
    this.coverGap = s.coverGap;
    this.lastCurve = s.lastCurve;
    this.lastGroove = s.lastGroove;
    this.thinLive = s.thinLive;
    this.dropGlass(); // the picture's dent has no hand on it now
    this.hsPrimed = s.hsPrimed;
    this.phaseGapPrimed = s.phaseGapPrimed;
    this.mixGapPrimed = false;
    this.glassFlow = [s.glassFlow[0], s.glassFlow[1]];
    this.printLive = false;
    this.videoPending = false;
    this.rbDyeSeq = -1;
    /*
      The ouzo's cloud with the plate it was on (PLAN 48s): the solvent came
      back with the species, and what the plate is handed is made again from
      the two here, so the frame after an Undo shows the cloud that was undone
      to rather than the one undone, or none.
    */
    this.solventLive = s.speciesLive && s.solventLive;
    this.cloudFresh = false;
    // And the chemical garden (PLAN 48t), its view made again from the species and the walls undone to.
    this.gardenLive = s.gardenLive;
    this.gardenFresh = false;
    if (this.solventLive || this.gardenLive) {
      this.simF[0] = this.N; this.simF[1] = this.L;
      this.simWrite();
      const enc = this.device.createCommandEncoder({ label: 'undo cloud view' });
      const pass = enc.beginComputePass({ label: 'undo cloud view' });
      if (this.solventLive) this.writeCloudView(pass);
      if (this.gardenLive) this.writeGardenView(pass);
      pass.end();
      this.submit(enc);
    }
    return s;
  }

  /** One frame of the drain: inward spiral, transport, evaporate. */
  drainStep(t: number): void {
    // The drain carries the solver's dye, and the print is not in it (it is
    // laid over the dye in its own texture, 26d-3). While it runs the
    // visualizer deposits nothing, so a print left live would hold its last
    // picture still over the draining pour for fifty frames and then jump to
    // the emptied plate. The plate shows the dye that is draining instead.
    this.printLive = false;
    const pull = Math.pow(t, 0.4) * 4.0;
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const enc = this.device.createCommandEncoder({ label: 'drain' });
    const pass = enc.beginComputePass({ label: 'drain' });
    this.run(pass, 'drainVel', this.vel.write, [], this.arg('drain', [pull, t, 0, 0]));
    this.vel.swap();
    this.run(pass, 'advect', this.dye.write, [this.dye.read, this.vel.read, this.sampler], this.arg('drain advect', [0.3 / this.L, 0, 0, 0]));
    this.dye.swap();
    this.run(pass, 'scaleDye', this.dye.write, [this.dye.read], this.arg('drain fade', [1 - (0.03 + t * t * 0.35), 0, 0, 0]));
    this.dye.swap();
    pass.end();
    this.submit(enc);
  }
}
