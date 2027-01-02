/**
 * The cover glass on its liquid (PLAN 38r-5): the solver's layer that lays the
 * gap's shape.
 *
 * Moved here from the squeeze stage of `step` in gpu/fluid.ts as it was, so
 * the cover's own state can be built beside it without growing that file
 * past its byte ceiling (CLAUDE.md "Size"; fluid.ts sat 21 bytes under it).
 */

import { PingPong, bindGroup } from '../kit';
import { kernel } from '../wgsl/fluid';
import { FluidReads } from './reads';
import type { GpuStepParams, SolverCarry, SolverSnapshot } from '../solverTypes';
import type { AirSnapshot } from '../air';
import type { FieldSnapshot } from './snapshot';
import { type FieldCarry, LIFT_SWEEPS, THIN_GAP_THICKNESS, thinGapViscosity, CARRY_COURANT, REST_GAP, GAP_METRES, LIQUID_DENSITY, WET_SUBSTEPS, WET_PAIRS, R32, VEL, AIR_EDGE_KERNELS } from './constants';
import { bottleAt } from './bottle';
import { CarryClose, type CarryRun } from './carryClose';
import { DISH_REST_GAP, DISH_GAP_FIELD_METRES, OPEN_RIM } from '../../lib/turntable';
import { CONTACT_ANGLE, COVER_AREA, COVER_FULL_ML, COVER_GLASS_G, HAND_PA, weightPressure, carrierTension, coverNew, coverAdd, coverStep, type CoverState } from '../../lib/cover';
import { carrierDensity } from '../../lib/liquidProps';
import { jamGain, oddViscCoeff, shearPower, shearScale } from '../../lib/rheology';
import { MARBLE_SHARPEN_GAIN, oilPartitionStrength, stickSlipStrength } from '../../lib/marbling';
import { NematicPlate } from '../nematicPlate';
import { type PolymerCarry, PolymerPlate } from '../polymerPlate';
import { type FaradayCarry, FaradayPlate } from '../faraday';
import { type SonoCarry, SonoPlate } from '../sonoPlate';
import { type CornCarry, CornstarchPlate } from '../cornstarchPlate';
import { CORN_BOWL, CORN_PUFF_FULL, CORN_PUFF_RADIUS, cornOn } from '../../lib/cornstarch';
import { activeNematicStrength } from '../../lib/nematic';

/**
 * The air edge's kernels as [pipeline key, code] (PLAN 38r-16), for fluid.ts
 * to build behind the show and before a first lift: AIR_EDGE_KERNELS at their
 * own formats and wetShedDye at the dye's. Here rather than written out twice
 * in fluid.ts, which sits a few hundred bytes under the 100 KB bar.
 */
export function airEdgeBuilds(dye: string): [string, string][] {
  return [...AIR_EDGE_KERNELS.map(([name, f]): [string, string] => [`${name}:${f}`, kernel(name, f)]), [`wetShedDye:${dye}`, kernel('wetShedDye', dye)]];
}

/** The gap a move hands over (FluidCover.handOver, PLAN 42a-9): the squeeze field, the shape it was laid at and the cover's ledger. */
interface GapCarry {
  readonly squeeze: GPUTexture;
  readonly curve: number;
  readonly groove: number;
  readonly coverGap: number;
  readonly coverLaid: number;
  readonly cover: CoverState | null;
  readonly coverMl: number;
  readonly coverPoured: number;
}

export class FluidCover extends FluidReads {
  /** The liquid's ledger under the glass (lib/cover.ts); null until the first step, and again after a clear. */
  protected cover: CoverState | null = null;
  /** The Liquid dial as last read, so a turn of it is liquid added or taken off. */
  private coverMl = COVER_FULL_ML;
  /** Poured since the last step, m³ (pour). */
  private coverPoured = 0;
  private coverLaid = DISH_REST_GAP;

  /*
    The rest dome as last laid (gapShape): its mean gap (the cover's, gap
    units) and its Plate Shape. The plate's condenser is set for this dish
    (PLAN 19ak-74e, wgsl/plate/derive.ts dishRestDepth), so the display reads
    the dome the solver laid, not the setting, which can run a step ahead.
  */
  get restCover(): number { return this.coverLaid; }
  get restCurve(): number { return this.lastCurve ?? 0; }

  /**
   * The cover's gap over the 2 mm the solver's constants were worked out at,
   * squared: what a Darcy speed in the gap (the colour's fall down a tipped
   * plate, ROCK_FALL; the oil's rise, OIL_LIFT; the oil's tension pull,
   * oilMobility) is multiplied by on a live cover, since each is
   * Δρ g h²/12μ or σ-driven flow with the same h² mobility. 1 at the default.
   */
  protected get coverH2(): number {
    const r = this.coverGap / DISH_REST_GAP;
    return r * r;
  }

  /**
   * The glass on its liquid, one step (lib/cover.ts coverStep): the dial's
   * turn and the step's pours into the ledger, then the glass settles or
   * lifts. Before writeSim, so the step's kernels read this step's cover.
   */
  protected coverAdvance(p: GpuStepParams): void {
    const ml = Number.isFinite(p.liquidMl) ? p.liquidMl! : COVER_FULL_ML;
    if (!this.cover) {
      this.cover = coverNew(ml);
      this.coverPoured = 0;
    } else if (ml !== this.coverMl) coverAdd(this.cover, (ml - this.coverMl) * 1e-6);
    this.coverMl = ml;
    if (this.coverPoured > 0) coverAdd(this.cover, this.coverPoured);
    this.coverPoured = 0;
    const rho = this.speciesLive && this.speciesPoured ? this.speciesPoured.rho
      : (p.gapThickness !== undefined && p.gapThickness >= 0.95 ? carrierDensity(p.gapThickness) : undefined);
    const wetBefore = this.cover.wet;
    const hBefore = this.cover.h;
    const plateBefore = this.cover.plate;
    const h = coverStep(this.cover, Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60)), {
      nu: thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS),
      grams: Number.isFinite(p.coverGrams) ? p.coverGrams! : COVER_GLASS_G,
      hand: p.coverHand ?? 0,
      rho,
    });
    const prevCover = this.coverGap;
    this.coverGap = h / DISH_GAP_FIELD_METRES;
    if (this.coverGap !== prevCover) { this.plateClean = false; this.slicedFresh = false; }
    this.rimIsAir = this.cover.wet < COVER_AREA * (1 - 1e-7);
    const dvCover = (h - hBefore) * COVER_AREA;
    const dvBead = Math.max(0, this.cover.plate - plateBefore);
    this.rimBeadShare = this.rimIsAir && dvCover > 1e-12 ? Math.min(1, dvBead / dvCover) : 0;
    if (this.rimIsAir) {
      if (!this.wetStarted) this.wetInitRadius = OPEN_RIM * Math.sqrt(Math.min(1, Math.max(0, wetBefore / COVER_AREA)));
      this.wetDirty = true;
    }
    this.wetSeed = Math.floor(Number.isFinite(p.airSeed) ? Math.abs(p.airSeed as number) : 1) % 16777216;
  }

  /** The cover's gap, metres, and in gap units. */
  get coverMetres(): number {
    return this.coverGap * DISH_GAP_FIELD_METRES;
  }
  get coverUnits(): number {
    return this.coverGap;
  }

  /**
   * A pour's volume goes into the ledger as well as into the thin solve: the
   * take of a column over a dome of πr²/2 at the live gap (lib/liquidProps.ts
   * pourShare, the other way round). The glass rises by it next step, and the
   * solve's source and the glass's rise cancel at the rim: a pour under a
   * glass the edge still holds spills nothing.
   */
  pour(x: number, y: number, radius: number, take: number, sp: Parameters<FluidReads['pour']>[4], volume = true, what?: Parameters<FluidReads['pour']>[6], plateSigma?: Parameters<FluidReads['pour']>[7]): void {
    super.pour(x, y, radius, take, sp, volume, what, plateSigma);
    if (volume && radius > 0 && take > 0 && this.hsPour) {
      const r = radius * this.dishMetres;
      this.coverPoured += take * (Math.PI * r * r) / 2 * this.coverMetres;
    }
  }

  /** A cleared plate is a fresh one: the dial's liquid, the glass where it rests on it. */
  clear(): void {
    super.clear();
    this.cover = null;
  }

  /**
   * A move (a new solver at a new grid) takes the gap with it (PLAN 42a-9).
   *
   * What was reported: `npm run oilkept` ask 5 read 0.8% more oil on the
   * curved dish after a move's first step than just before it, owed as a
   * "lay" since the dish landed (42a-1). What was measured, in the cloud lab
   * on a pressed Classic dish: the move carried every field but the gap
   * (`squeeze`). The new solver started with the clear's flat gap, its first
   * step saw `lastCurve === null` and laid the dish's rest outright, and so
   * threw away the press's dent and the floor's owed while the oil's share,
   * which was carried, stayed as it was. Oil is share times gap, so the move
   * made oil: +0.6% against the flat read ask 5 compared with, and +46%
   * against the plate as it was before the move, since a pressed middle
   * (0.56 of rest) snapped back to rest under the same share. The rhythm
   * sheet, which lives on the CPU and so survived, then disagreed with the
   * gap it had laid.
   *
   * So the gap goes with the plate, resampled by area as the share is (the
   * same `carryArea`, so the liquid under the glass is kept to within a cell
   * of the coarser grid), and with it the shape it was laid at (curve,
   * grooves, the cover's gap) and the cover's ledger. The new solver's first
   * step then only shifts it by a real change, as any other step would.
   * Nothing new is modelled: this is the move keeping what it already kept
   * for every other field. A keep against a lost device (`handOver(at)`,
   * keep.ts, any `at` above 0) copies no gap and still comes back at rest;
   * that is 42a-9b.
   */
  handOver(at = 0): FieldCarry | null {
    const carry = this.handOverCorn(this.handOverFaraday(this.handOverSono(this.handOverPolymer(super.handOver(at), at), at), at), at);
    if (!carry || at > 0 || this.lastCurve === null) return carry;
    const [w, h] = this.squeeze.size;
    const t = this.device.createTexture({
      label: 'carried gap', size: [w, h], format: this.squeeze.format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    });
    const enc = this.device.createCommandEncoder({ label: 'hand over gap' });
    enc.copyTextureToTexture({ texture: this.squeeze.read }, { texture: t }, [w, h]);
    this.submit(enc);
    const gap: GapCarry = {
      squeeze: t,
      curve: this.lastCurve,
      groove: this.lastGroove,
      coverGap: this.coverGap,
      coverLaid: this.coverLaid,
      cover: this.cover ? { ...this.cover } : null,
      coverMl: this.coverMl,
      coverPoured: this.coverPoured,
    };
    const destroy = carry.destroy;
    return { ...carry, gap, destroy: () => { destroy(); t.destroy(); } } as FieldCarry;
  }

  /** The elastic liquid's stretch goes with the plate too (PLAN 34a-22-polymer): threads do not let go because the grid moved. */
  private handOverPolymer(carry: FieldCarry | null, at: number): FieldCarry | null {
    if (!carry || at > 0 || !this.polymerPlate) return carry;
    const enc = this.device.createCommandEncoder({ label: 'hand over polymer' });
    const polymer = this.polymerPlate.keep(enc);
    this.submit(enc);
    if (!polymer) return carry;
    const destroy = carry.destroy;
    return { ...carry, polymer, destroy: () => { destroy(); polymer.plane.destroy(); polymer.glass.destroy(); } } as FieldCarry;
  }

  /** And the shaken dish, its wave and its walking drops (PLAN 34a-22-pilotwave). */
  private handOverFaraday(carry: FieldCarry | null, at: number): FieldCarry | null {
    if (!carry || at > 0 || !this.faradayPlate) return carry;
    const enc = this.device.createCommandEncoder({ label: 'hand over faraday' });
    const faraday = this.faradayPlate.keep(enc);
    this.submit(enc);
    const destroy = carry.destroy;
    return { ...carry, faraday, destroy: () => { destroy(); faraday.destroy(); } } as FieldCarry;
  }

  /** And the sound and its bubbles (PLAN 34a-22-sonoluminescence): a dish does not fall quiet because the grid moved. */
  private handOverSono(carry: FieldCarry | null, at: number): FieldCarry | null {
    if (!carry || at > 0 || !this.sonoPlate) return carry;
    const enc = this.device.createCommandEncoder({ label: 'hand over sono' });
    const sono = this.sonoPlate.keep(enc);
    this.submit(enc);
    if (!sono) return carry;
    const destroy = carry.destroy;
    return { ...carry, sono, destroy: () => { destroy(); for (const b of sono.buffers) b.destroy(); sono.light.destroy(); sono.glow.destroy(); } } as FieldCarry;
  }

  /** And the cornstarch's holes (PLAN 34a-22d): its own grid and its own metres, so a copy. */
  private handOverCorn(carry: FieldCarry | null, at: number): FieldCarry | null {
    if (!carry || at > 0 || !this.cornPlate) return carry;
    const enc = this.device.createCommandEncoder({ label: 'hand over cornstarch' });
    const corn = this.cornPlate.keep(enc);
    this.submit(enc);
    if (!corn) return carry;
    const destroy = carry.destroy;
    return { ...carry, corn, destroy: () => { destroy(); corn.h.destroy(); } } as FieldCarry;
  }

  /** Lay the carried gap first, so the mix's bead oil (mixBeadLay, in super) is laid back over the gap it was folded from. */
  takeOver(c: SolverCarry): boolean {
    const carry = c as FieldCarry & { gap?: GapCarry; polymer?: PolymerCarry; sono?: SonoCarry; faraday?: FaradayCarry; corn?: CornCarry };
    if (carry.polymer && carry.device === this.device && !this.disposed) {
      this.polymerPlate ??= new PolymerPlate(this.device, this.dishMetres);
      const enc = this.device.createCommandEncoder({ label: 'take over polymer' });
      this.polymerPlate.take(enc, carry.polymer);
      this.submit(enc);
    }
    if (carry.faraday && carry.device === this.device && !this.disposed) {
      this.faradayPlate ??= new FaradayPlate(this.device, this.dishMetres);
      const enc = this.device.createCommandEncoder({ label: 'take over faraday' });
      this.faradayPlate.take(enc, carry.faraday);
      this.submit(enc);
    }
    if (carry.sono && carry.device === this.device && !this.disposed) {
      this.sonoPlate ??= new SonoPlate(this.device, this.N);
      const enc = this.device.createCommandEncoder({ label: 'take over sono' });
      this.sonoPlate.take(enc, carry.sono, this.particleTiming);
      this.submit(enc);
    }
    if (carry.corn && carry.device === this.device && !this.disposed) {
      this.cornPlate ??= new CornstarchPlate(this.device, this.dishMetres);
      const enc = this.device.createCommandEncoder({ label: 'take over cornstarch' });
      this.cornPlate.take(enc, carry.corn);
      this.submit(enc);
    }
    const g = carry.gap;
    if (g && carry.device === this.device && !this.disposed) {
      this.simF[0] = this.N; this.simF[1] = this.L;
      this.simWrite();
      const enc = this.device.createCommandEncoder({ label: 'take over gap' });
      const pass = enc.beginComputePass({ label: 'take over gap' });
      for (let i = 0; i < 2; i++) {
        this.run(pass, 'carryArea', this.squeeze.write, [g.squeeze], this.arg('carry gap', [carry.n, this.N, 0, 0]));
        this.squeeze.swap();
      }
      pass.end();
      this.submit(enc);
      this.lastCurve = g.curve;
      this.lastGroove = g.groove;
      this.coverGap = g.coverGap;
      this.coverLaid = g.coverLaid;
      this.cover = g.cover ? { ...g.cover } : null;
      this.coverMl = g.coverMl;
      this.coverPoured = g.coverPoured;
      this.hsPrimed = false;
      this.phaseGapPrimed = false;
      this.mixGapPrimed = false;
    }
    return super.takeOver(c);
  }

  /** Copy every live GPU field and cover state for plate-level Undo (PLAN 49a). */
  takeSnapshot(): SolverSnapshot | null {
    const snap = this.captureFieldSnapshot({
      cover: this.cover ? { ...this.cover } : null,
      coverMl: this.coverMl,
      coverPoured: this.coverPoured,
      coverLaid: this.coverLaid,
    });
    if (snap && this.air && this.airCover > 0) snap.air = this.air.snapshot();
    return snap;
  }

  /** Restore fields and cover state captured by `takeSnapshot`. */
  restoreSnapshot(snap: SolverSnapshot): boolean {
    const fs = snap as FieldSnapshot;
    const s = this.applyFieldSnapshot(fs);
    if (!s) return false;
    this.cover = s.cover ? { ...s.cover } : null;
    this.coverMl = s.coverMl;
    this.coverPoured = s.coverPoured;
    this.coverLaid = s.coverLaid;
    this.restoreAir(fs.air ?? null);
    return true;
  }

  /**
   * Lay the kept plate's own bubbles back into both air fields (or clear what
   * stood on the undone plate) so the first step after Undo sees them as
   * standing, not arriving (PLAN 38h-22c). Never sets `airStands`: a new
   * crowd put down after Undo still has to push.
   */
  private restoreAir(snap: AirSnapshot | null): void {
    this.airStands = false;
    if (snap && snap.count > 0) {
      const air = this.ensureAir();
      if (this.boilLive && this.boilAlpha) air.setBoilAlpha(this.boilAlpha.read);
      const enc = this.device.createCommandEncoder({ label: 'plate undo air' });
      air.restore(enc, snap);
      this.submit(enc);
      return;
    }
    if (!this.air) return;
    if (!this.air.any && !this.air.needsSplat && this.air.geo.count === 0 && this.air.widest === 0) return;
    const enc = this.device.createCommandEncoder({ label: 'plate undo air clear' });
    this.air.clear(enc);
    this.submit(enc);
  }

  /** Whether `gapShape` will dispatch anything on this step (47p-7c-2g-2: avoid opening an empty `squeeze` pass). */
  protected gapNeedsShape(p: GpuStepParams): boolean {
    return this.lastCurve === null || this.lastCurve !== p.plateCurve || this.lastGroove !== (p.glassGrooves ?? 0) || this.coverGap !== this.coverLaid;
  }

  /** The gap's shape: laid on a new plate, shifted on a new curve (the squeeze stage's first job). */
  protected gapShape(pass: GPUComputePassEncoder, p: GpuStepParams): void {
    /*
      A new plate shape is a new pair of glasses, not a press.

      The gap springs toward its rest dome at `gapSpring`, which is tuned
      for a press lifting — about a second — and measures as a time constant
      near half a minute on a slow plate. That is right for a press and
      wrong for the dome itself: turning Plate Shape up is swapping the
      glasses, and the answer should be the shape they are, not a shape they
      reach ninety seconds later. Measured before this: eight seconds after
      setting the curve to 1, the gap had moved a sixth of the way.

      So the gap is *shifted* by the change, in `gapReshape`, which leaves a
      press's own dent in place and does not touch the rate. Re-laying it
      outright was the first version and it is a trap: the plate shape is a
      per-plate patch target, so a sound or camera mapping can drive it every
      frame, and a reset would wipe a live press sixty times a second.
    */
    const groove = p.glassGrooves ?? 0;
    if (this.lastCurve === null) {
      /*
        A plate that has just appeared is laid at the shape it is meant to
        have, absolutely.

        This branch is not a formality. The ladder builds a new solver a few
        seconds into a show, and the clear that comes with it lays the gap
        flat — so a plate whose shape was already set came back flat and
        then crept toward its dome at the spring's rate. Measured: the dome
        held for six seconds, snapped to 0.03 everywhere, and started over.
        Adopting the current shape without laying it is what caused that.
      */
      this.layGapRest(pass);
      this.lastCurve = p.plateCurve;
      this.hsPrimed = false;
      this.phaseGapPrimed = false;
      this.mixGapPrimed = false;
    } else if (this.lastCurve !== p.plateCurve || this.lastGroove !== (p.glassGrooves ?? 0) || this.coverGap !== this.coverLaid) {
      this.run(pass, 'gapReshape', this.squeeze.write, [this.squeeze.read],
        this.arg('gap reshape', [this.lastCurve, p.plateCurve, this.coverLaid, this.coverGap, this.lastGroove, groove, 0, 0]));
      this.squeeze.swap();
      /*
        New glasses, not a press: a thin gap takes the new shape as it is. A
        cover moving on its liquid is the other case. It is a squeeze, so the
        solve is left primed and hsDivergence turns the shift, through its
        gap from before, into flow: liquid drawn in at the rim under a rising
        glass that nothing poured, pushed out over it under a settling one.
      */
      if (this.lastCurve !== p.plateCurve || this.lastGroove !== groove) {
        this.hsPrimed = false;
        this.phaseGapPrimed = false;
      this.mixGapPrimed = false;
      }
      this.lastCurve = p.plateCurve;
    }
    this.lastGroove = groove;
    this.coverLaid = this.coverGap;
  }

  /** Read the wet fraction (1 liquid, 0 air) on the N×N grid row by row from y = 0 (PLAN 38r-16). */
  async readWet(): Promise<Float32Array> {
    const n = this.N;
    if (!this.wet || !this.wetStarted) {
      const out = new Float32Array(n * n);
      const rLim = this.cover ? OPEN_RIM * Math.sqrt(Math.min(1, Math.max(0, this.cover.wet / COVER_AREA))) : OPEN_RIM;
      for (let y = 0; y < n; y++) {
        const dy = (y + 0.5) / n - 0.5;
        for (let x = 0; x < n; x++) {
          const dx = (x + 0.5) / n - 0.5;
          out[y * n + x] = dx * dx + dy * dy < rLim * rLim ? 1 : 0;
        }
      }
      return out;
    }
    const row = Math.ceil((n * 4) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read wet', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read wet' });
    enc.copyTextureToBuffer({ texture: this.wet.read }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    const out = new Float32Array(n * n);
    const stride = row / 4;
    for (let y = 0; y < n; y++) out.set(all.subarray(y * stride, y * stride + n), y * n);
    buf.unmap();
    buf.destroy();
    return out;
  }

  private ensureWet(): void {
    if (this.wet) return;
    this.wet = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'wet');
    this.wetSoft = this.disposer.track(this.device.createTexture({
      label: 'wet soft', size: [this.N, this.N], format: R32,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.wetDiv = this.disposer.track(this.device.createTexture({
      label: 'wet base div', size: [this.N, this.N], format: R32,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }));
    const buf = (label: string, size: number, usage = GPUBufferUsage.STORAGE) =>
      this.disposer.track(this.device.createBuffer({ label, size, usage }));
    this.wetGapSeen = buf('wet gap seen', Math.max(16, this.N * this.N * 4));
    this.wetJump = buf('wet jump', Math.max(16, 3 * this.N * this.N * 4)); // jump, PLIC level, and 4-bit rim-pin mask (wgsl/thinFace.ts)
    this.wetMost = buf('wet courant', 16);
    this.wetInd = buf('wet pairs', 12 * WET_PAIRS, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT);
    this.wetSub = buf('wet substeps', 16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC);
  }

  /** Initialise the wet field and smooth it before thinProject runs. */
  protected wetPrepareStep(pass: GPUComputePassEncoder): void {
    if (!this.wetDirty) return;
    this.ensureThinGap();
    this.ensureWet();
    if (!this.wetStarted) {
      const initArgs = this.arg('wet init', [this.wetInitRadius, 0, 0, 0]);
      for (const t of [this.wet!.a, this.wet!.b]) this.run(pass, 'wetInit', t, [], initArgs);
      this.hsRun(pass, 'wetGapInit', this.arg('wet gap init', [this.hsPrimed ? 0 : 1, 0, 0, 0]),
        [this.squeeze.read, this.hsGap!, this.wetGapSeen!]);
      this.wetStarted = true;
    }
    this.run(pass, 'wetSmooth', this.wetSoft!, [this.wet!.read], this.arg('wet smooth', [this.rimIsAir ? 1 : 0, 0, 0, 0]));
  }

  /*
    The open rim's oil edge (thinFace.ts; PLAN 18g-8e), for hsPrep. The glass
    weighs on its liquid, P = w·g/A plus the hand's push (lib/cover.ts
    coverStep, the same P the cover's own height answers to), and the oil's
    meniscus at the cover's edge holds at most 2σ_o·sinθ/h above the air, σ_o
    the plate's oil against water (oilSigma, the poured bottles' mean or the
    looks' tuned 0.024 N/m) scaled by the Oil Tension dial, as its capillary
    pull is (fluid.ts). hsPrep takes h from each cell's own gap. In the
    solve's units (wetPrepPass's paToSol) and with P taken out, since the
    water's edge at p′ = 0 is what holds the glass up. The valve reads the
    last step's p′; on a step with none (a new plate, a grid move: the
    solver's hsPrimed is false) it reads 0, the rim's own pressure, not the
    new grid's zeroed hsP by accident. What oilkept line 5 lost across a move
    (-0.028%) was not this valve: it was the trough's bead oil folded into
    rim cells at 24 times full and cut by the step's ±8 guard (bead.ts).
  */
  protected override rimEdge(p: GpuStepParams, disp: number, sealed: boolean): GPUBuffer {
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const paToSol = seconds * seconds / Math.max(disp, 1e-9) / (LIQUID_DENSITY * this.dishMetres * this.dishMetres);
    const grams = Number.isFinite(p.coverGrams) ? p.coverGrams! : COVER_GLASS_G;
    const hand = Math.max(-1, Math.min(1, p.coverHand ?? 0));
    const sigma = Math.max(0, Math.min(1, p.oilTension ?? 0)) * this.oilSigma;
    this.shearLaw = this.arg('thin shear', [
      shearPower(p.shearThinning ?? 0),
      shearScale(this.dishMetres, disp, GAP_METRES),
      jamGain(p.shearThickening ?? 0),
      oddViscCoeff(p.oddViscosity ?? 0),
    ]);
    return this.arg('thin rim edge', [paToSol, weightPressure(grams) + hand * HAND_PA, 2 * sigma * Math.sin(CONTACT_ANGLE), DISH_GAP_FIELD_METRES, sealed ? 1 : 0, this.hsPrimed ? 1 : 0, sealed && bottleAt(p.plateUpright) ? 1 : 0, stickSlipStrength(p.stickSlip ?? 0)]);
  }

  /*
    hsPrep's last two bindings are the shear-thinning liquid's (PLAN 53-17,
    wgsl/thinShear.ts): the share of each cell's viscosity the shear has
    taken, and the law's two numbers, Carreau's exponent and the scale that
    turns a solver velocity over a gap into the liquid's time times the
    wall's shear rate (lib/rheology.ts). They join the kernel's resources
    here and not at the call in thinProject: passes.ts is held at its size
    ceiling (npm run sizes fails it for one more byte), and this class
    already owns what the cover tells that kernel. The two numbers have a
    uniform of their own, filled in rimEdge above, where the step's
    displacement is in hand: they were first laid in that uniform's last two
    places, and the bottle's glass rim took one of those the same night
    (fluid/bottle.ts), which leaves one place for two numbers. The list is
    the call's own fresh array, so pushing onto it allocates nothing more in
    the frame, and `arg` writes its buffer only when a number changed.
  */
  private shearLaw: GPUBuffer | null = null;
  private pouredShearCarried = false;
  /** Active Oil Partition strength for the current step (PLAN 34a-17; kept on FluidCover so passes.ts stays at its ceiling). */
  private oilPartitionNow = 0;

  protected override stepBeside(enc: GPUCommandEncoder, p: GpuStepParams): void {
    this.oilPartitionNow = oilPartitionStrength(p.oilPartition ?? 0);
    super.stepBeside(enc, p);
    this.stepPolymer(enc, p);
    this.stepSono(enc, p);
    this.stepCorn(enc, p);
    /*
      The active liquid crystal (PLAN 34a-22-nematics): while Active Nematic is
      up, or the lens that looks at it is on (besidePlate.ts, nematicSeen).
      Otherwise it is let go, and a step is the step it always was.
    */
    const nem = activeNematicStrength(p.activeNematic ?? 0);
    if (nem <= 0.001 && !p.nematicSeen) {
      if (this.nematicPlate) { this.nematicPlate.dispose(); this.nematicPlate = null; }
      return;
    }
    if (!this.nematicPlate) this.nematicPlate = new NematicPlate(this.device);
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    const oilTex = this.mix && this.mixLive ? this.mix.read : null;
    this.nematicPlate.step(enc, p.magnetSeconds ?? 1 / 60, this.velForced, oilTex, nem > 0.001 ? nem : 0, travel, this.particleTiming);
  }

  /**
   * What the solvers beside the plate push its liquid with, called ahead of
   * either solve (gpu/fluid.ts), so the pressure makes the push conserve
   * liquid. A velocity written here is read as the speed the force drives the
   * liquid to against the glass at the rest gap (hsPrep, `vel - mid`); the
   * solve then gives it each cell's own drag, the gap's and the oil's. No pass
   * is opened with nothing to push. `perSecond` is this step's solver units
   * to a plate width a second, so u metres a second is
   * u * perSecond / dishMetres.
   */
  protected besideForce(p: GpuStepParams, perSecond: number): void {
    if (this.nematicPlate?.pushes && this.nematicPlate.drive(this.stage('nematic force'), this.vel.read, this.vel.write)) this.vel.swap();
    // The elastic liquid's stress, and the drag of the bubbles the sound drives. On the old open plate there is no glass for those speeds to be held against (a push is kept there, step on step), so they are carried and seen but do not push.
    if (this.polymerPlate && this.thinLive) {
      this.addFlow('addPolymer', this.polymerPlate.flow, perSecond);
    }
    if (this.sonoPlate && this.thinLive) this.addFlow('addSono', this.sonoPlate.flow, perSecond);
  }

  /** Lay a field of metres a second over the flow, inside the rim, whose field it is: the shaken dish's kernel. */
  private addFlow(name: 'addPolymer' | 'addSono', { zu, n, id }: { readonly zu: GPUBuffer; readonly n: number; readonly id: string }, perSecond: number): void {
    const pipe = this.pipeline('addFaraday', VEL);
    if (!pipe) return;
    const args = this.arg(name, [n, 0, 0, perSecond / this.dishMetres]);
    const key = `${name}:${this.vel.read.label}:${id}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, this.vel.read, this.vel.write, zu]);
      this.groups.set(key, group);
    }
    const pass = this.stage('beside force');
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(this.N / 8);
    pass.dispatchWorkgroups(w, w);
    this.vel.swap();
  }

  /** The groups `addFlow` kept were made over a plate's own buffer: dropped with it, or a lens switched on and off all night would keep every one. */
  private dropFlow(name: string): void {
    for (const key of this.groups.keys()) if (key.startsWith(`${name}:`)) this.groups.delete(key);
  }

  /**
   * The shaken dish with cornstarch in it (PLAN 34a-22d, gpu/cornstarchPlate.ts),
   * in the water's place: `stepFaradayPlate` has let the water go on the same
   * two settings. The plate's own flow carries the layer (`pressBowl` and `puff`
   * push on it); what it gives back is the surface and the speed it moves at.
   */
  private stepCorn(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!cornOn(p.shearThickening, p.faradayHz)) {
      if (this.cornPlate) {
        for (const key of this.groups.keys()) if (key.startsWith('addFaraday:') && key.endsWith(`:${this.cornPlate.meanFlow.id}`)) this.groups.delete(key);
        this.cornPlate.dispose(); this.cornPlate = null;
      }
      return;
    }
    if (!this.cornPlate) this.cornPlate = new CornstarchPlate(this.device, this.dishMetres);
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    this.cornPlate.step(enc, p.magnetSeconds ?? 1 / 60, p.faraday ?? 0, p.faradayHz ?? 0, p.shearThickening ?? 0, this.ride(), travel);
  }

  /** A hand's press, a bass hand's and a drop's crater are the glass's bowls; a shaken dish of cornstarch has no glass, so they push on the layer itself, by the share they would have closed the glass. */
  override pressBowl(x: number, y: number, radius: number, amount: number): void {
    super.pressBowl(x, y, radius, amount);
    this.cornPlate?.poke(x / this.L, y / this.L, (CORN_BOWL * radius) / this.L, (3 * amount) / REST_GAP);
  }

  /** The kick, which opens a hole in cornstarch as Merkt's puff of air does (sim/kickLay.ts). */
  puff(x: number, y: number, amount: number): void {
    this.cornPlate?.poke(x / this.L, y / this.L, CORN_PUFF_RADIUS / this.dishMetres, amount / CORN_PUFF_FULL);
  }

  /** The elastic liquid's stress (PLAN 34a-22-polymer, gpu/polymerPlate.ts): made the first step its lens shows, dropped the step it does not. */
  private stepPolymer(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (!p.polymer) {
      if (this.polymerPlate) { this.dropFlow('addPolymer'); this.polymerPlate.dispose(); this.polymerPlate = null; }
      return;
    }
    if (!this.polymerPlate) this.polymerPlate = new PolymerPlate(this.device, this.dishMetres);
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    const ferro = this.phaseLive ? this.phase.read : this.blank('r');
    const oil = this.mix && this.mixLive ? this.mix.read : this.blank('rgba');
    this.polymerPlate.step(enc, p.magnetSeconds ?? 1 / 60, travel, this.velForced, this.squeeze.read, ferro, oil, this.particleTiming);
  }

  /** The sound in the dish and its bubbles (PLAN 34a-22-sonoluminescence, gpu/sonoPlate.ts): made the first step their lens shows, dropped the step it does not. */
  private stepSono(enc: GPUCommandEncoder, p: GpuStepParams): void {
    if (p.sono === undefined) {
      if (this.sonoPlate) { this.dropFlow('addSono'); this.sonoPlate.dispose(); this.sonoPlate = null; }
      return;
    }
    if (!this.sonoPlate) this.sonoPlate = new SonoPlate(this.device, this.N);
    const travel = p.dt * p.advection * ((this.N - 2) / this.N);
    const oil = this.mix && this.mixLive ? this.mix.read : this.blank('rgba');
    this.sonoPlate.step(enc, p.sono, p.magnetSeconds ?? 1 / 60, travel, this.velForced, this.squeeze.read, oil, this.dye.read, this.particleTiming);
  }

  protected override disperseWanted(dm: number, kappaT: number, dispCells: number, bodies: boolean): boolean {
    return super.disperseWanted(dm, kappaT, dispCells, bodies) || this.oilPartitionNow > 0.001;
  }

  protected override disperseDye(pass: GPUComputePassEncoder, dm: number, kappaT: number, dispCells: number, dispCap: number, bodies: boolean): void {
    const part = this.oilPartitionNow;
    if (part <= 0.001) {
      super.disperseDye(pass, dm, kappaT, dispCells, dispCap, bodies);
      return;
    }
    const oilTex = this.mix && this.mixLive ? this.mix.read : this.blank('rgba');
    const a = this.arg('dye disperse partition', [dm, kappaT, REST_GAP, dispCells, dispCap, part, 0, 0]);
    const doDisp = dm > 0 || (kappaT > 0 && dispCells > 0);
    if (doDisp) {
      if (!bodies) {
        this.run(pass, 'dyeDispersePartition', this.dye.write, [this.dye.read, this.velForced, this.squeeze.read, oilTex], a);
        this.dye.swap();
      } else {
        const od = this.oilDye!;
        if (this.splitReady('bodyJoin', od)) {
          this.run(pass, 'bodyWater', this.dye.write, [this.dye.read, od.read], this.arg('none', [0, 0, 0, 0]));
          this.run(pass, 'dyeDispersePartition', od.write, [this.dye.write, this.velForced, this.squeeze.read, oilTex], a);
          this.run(pass, 'bodyJoin', this.dye.write, [od.write, od.read], this.arg('none', [0, 0, 0, 0]));
          this.dye.swap();
        }
      }
    }
    if (part > 0.01) {
      const sharpArgs = this.arg('marble sharpen', [part * MARBLE_SHARPEN_GAIN, part, 0, 0]);
      this.run(pass, 'marbleSharpen', this.dye.write, [this.dye.read, oilTex], sharpArgs);
      this.dye.swap();
    }
  }
  protected override hsRun(pass: GPUComputePassEncoder, name: string, args: GPUBuffer, resources: (GPUBuffer | GPUTexture)[], count?: number): void {
    if (name === 'hsPrep') {
      const hasPad = this.pouredShearLive && this.pouredShear && this.hsShearPoured;
      resources.push(this.hsShear!, this.shearLaw!, hasPad ? this.pouredShear!.read : this.blank('rgba'), hasPad ? this.hsShearPoured! : this.blankShear());
    } else if (name === 'hsGradient') {
      resources.push(this.shearLaw ?? this.arg('thin shear', [0, 0, 0, 0]));
    }
    super.hsRun(pass, name, args, resources, count);
  }

  /** Carry poured shear-thinning liquids alongside the species (PLAN 37x-12a; kept here so passes.ts stays at its size ceiling). */
  protected override carrySolvent(pass: GPUComputePassEncoder, args: GPUBuffer, argsAt?: GPUBuffer[]): void {
    if (this.pouredShearLive && this.pouredShear) {
      this.carrySubsteps(pass, 'bodyAdvect', this.pouredShear, args, undefined, argsAt);
      this.pouredShearCarried = true;
    }
    super.carrySolvent(pass, args, argsAt);
  }

  /** Carry (when not fused above) and rim-clear poured shear-thinning liquids with the species stage. */
  protected override stepSpecies(pass: GPUComputePassEncoder, carry = true): void {
    super.stepSpecies(pass, carry);
    if (!this.pouredShearLive || !this.pouredShear) { this.pouredShearCarried = false; return; }
    const ps = this.pouredShear;
    if (!this.pouredShearCarried) this.carrySubsteps(pass, 'bodyAdvect', ps, this.arg('poured shear advect thin', [0, 0, 0, 0, 0, this.speciesDisp, 1, REST_GAP]), undefined, this.airCarry ? this.airArgBufs : undefined);
    this.pouredShearCarried = false;
    this.run(pass, 'speciesSplat', ps.write, [ps.read, this.squeeze.read], this.arg('species rim', [0, 0, 0, 0, 0, 0, 0, OPEN_RIM]));
    ps.swap();
  }

  /**
   * The share of each cell's viscosity the shear has taken (PLAN 53-17), as
   * hsPrep last left it: for a check (npm run shearthin sets each cell
   * against Carreau's law worked from the velocity it read). Null before a
   * thin gap has a buffer. Cells the kernel leaves early (air, glass) keep
   * what they last held.
   */
  async readShearTaken(): Promise<{ n: number; data: Float32Array } | null> {
    return this.readCells(this.hsShear, 'read shear thinning');
  }

  /**
   * Each cell's mobility as hsPrep last wrote it, the thin gap's
   * 1 / (1 + drag) with the gap's and the standing liquid's factors on it:
   * the drag the pressure solve really used. For a check (npm run shearthin
   * divides one step's mobility at the dial by the same step's at dial 0,
   * which leaves the Carreau factor alone, and sets that against the stored
   * share: a share that is right while the drag it scales is wrong shows
   * here and nowhere else). Only the first plane of hsMob, the cell's own
   * number; the planes after it are the faces'.
   */
  async readGapMobility(): Promise<{ n: number; data: Float32Array } | null> {
    return this.readCells(this.hsMob, 'read thin gap mobility');
  }

  /** One float per cell out of a per-cell buffer's first plane, for the two reads above. */
  private async readCells(from: GPUBuffer | null, label: string): Promise<{ n: number; data: Float32Array } | null> {
    const n = this.N, size = n * n * 4;
    if (!from || from.size < size) return null;
    const buf = this.device.createBuffer({ label, size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label });
    enc.copyBufferToBuffer(from, 0, buf, 0, size);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const data = new Float32Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    return { n, data };
  }

  /** Mark air cells in hsMob and write capillary curvature + rim roughness jumps into wetJump. */
  protected override wetPrepPass(pass: GPUComputePassEncoder, p: GpuStepParams, disp: number): void {
    if (!this.wetDirty || !this.wet || !this.wetSoft || !this.wetJump) return;
    const nu = thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS);
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const sigma = carrierTension(nu);
    const cosTheta = Math.cos(CONTACT_ANGLE);
    const invDisp = 1 / Math.max(disp, 1e-9);
    const paToSol = seconds * seconds * invDisp / (LIQUID_DENSITY * this.dishMetres * this.dishMetres);
    const hM = Math.max(this.coverMetres, 0.004 * GAP_METRES);
    const roughPa = (2 * sigma * cosTheta) / hM;
    this.hsRun(pass, 'wetPrep',
      this.arg('wet prep', [sigma, cosTheta, paToSol, this.rimIsAir ? 1 : 0, this.wetSeed, roughPa, 0, 0]),
      [this.wet.read, this.wetSoft, this.squeeze.read, this.vel.read, this.vel.write, this.hsMob!, this.wetJump]);
    this.vel.swap();
  }

  /**
   * Complementarity step for the rim's Gibbs-pinned meniscus (PLAN 38r-16b).
   *
   * With air standing at the cover's rim (`wetDirty && rimIsAir`), `wetAdvect`
   * refuses liquid out past the cover's edge so the field keeps the ledger's
   * volume, but an open-rim pressure solve still asks for outward flow on rim
   * faces where the ground edge's white roughness outweighs a gentle pull's
   * suction. Refused at the carry, that liquid stacked in the rim's cells
   * (`w` up to 1.62 at Thickness 0.6, hand −0.15, seed 1; 2.10 on the rim
   * run after the bead empties).
   *
   * On an M-matrix (our symmetric Poisson operator with Dirichlet air faces),
   * closing every rim face that asks for outward flux (`fluxOut > 0`) solves
   * the Signorini unilateral boundary condition: air enters where `fluxOut <= 0`,
   * and the contact line sits pinned (`u_n = 0`) where the edge holds excess
   * pressure. Closing outward faces only raises pressure elsewhere, so a few
   * active-set passes converge to zero outward rim faces while keeping the
   * initial warm-start history (`hsP2`) intact on pass 0 only.
   */
  protected override thinSolveStep(pass: GPUComputePassEncoder, lv: Parameters<FluidReads['thinSolveStep']>[1], cycles: number, openEdge: number, walls: boolean): void {
    if (!this.wetDirty || !this.rimIsAir || !this.wetDiv || !this.wetJump) {
      super.thinSolveStep(pass, lv, cycles, openEdge, walls);
      return;
    }
    this.run(pass, 'wetDivSave', this.wetDiv, [this.div], this.arg('none', [0, 0, 0, 0]));
    super.thinSolveStep(pass, lv, cycles, openEdge, walls);
    const pinArgs = this.arg('wet pin', [1, 0, 0, 0]);
    for (let k = 0; k < 10; k++) {
      this.hsRun(pass, 'wetPinUpdate', pinArgs, [this.wetDiv, this.div, this.hsP!, this.hsMob!, this.hsFlowStar!, this.wetJump]);
      // Two V-cycles per active-set update propagate the newly closed face's positive Δp to its neighbours.
      for (let c = 0; c < Math.min(cycles, 2); c++) this.hsCycle(pass, 0);
    }
  }

  /** Advance the air edge with Courant substepping (< 1 cell/substep), relax overshoots, and sharpen isotropically. */
  protected stepWet(pass: GPUComputePassEncoder, disp: number): void {
    if (!this.wetDirty || !this.wet || !this.wetGapSeen) return;
    const wJump = this.wetJumpBuf();
    const rimAir = this.rimIsAir ? 1 : 0;
    this.hsRun(pass, 'wetCourant',
      this.arg('wet courant', [0, 0, 0, 0, 0, disp, 1, REST_GAP]),
      [this.velForced, this.hsFlow!, this.wetMost!, this.squeeze.read, this.hsMob!, wJump]);
    this.hsRun(pass, 'wetPlan',
      this.arg('wet plan', [CARRY_COURANT, WET_SUBSTEPS, Math.ceil(this.N / 8), WET_PAIRS, this.rimBeadShare > 0 ? 15 : 1]),
      [this.wetMost!, this.wetInd!, this.wetSub!], 1);
    const pipe = this.pipelines.computePipeline('wetAdvect:r32float', kernel('wetAdvect', R32));
    if (pipe) {
      const advGroup = (a: GPUBuffer, src: GPUTexture, dst: GPUTexture) => {
        let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'wet'), pipe), a), src), dst), this.squeeze.read);
        at = this.groupAt(this.groupAt(at, this.velForced), wJump);
        let g = at.group;
        if (!g) {
          g = bindGroup(this.device, pipe, [this.sim, a, src, this.velForced, dst, this.hsFlow!, this.squeeze.read, this.wetGapSeen!, this.hsMob!, wJump, this.wetSub!]);
          at.group = g;
        }
        return g;
      };
      this.wetParity ^= 1;
      for (let k = 0; k < WET_PAIRS; k++) {
        const ax0 = (k + this.wetParity) & 1;
        for (let half = 0; half < 2; half++) {
          const axis = ax0 ^ half;
          const tA = half === 0 ? 0 : 0.5;
          const tB = half === 0 ? 0.5 : 1.0;
          const a = this.arg(this.nameOf('wet advect @', 2 * k + half), [k, disp, REST_GAP, rimAir, this.rimBeadShare, axis, tA, tB]);
          pass.setPipeline(pipe);
          pass.setBindGroup(0, advGroup(a, this.wet.read, this.wet.write));
          pass.dispatchWorkgroupsIndirect(this.wetInd!, 12 * k);
          this.wet.swap();
        }
      }
    }
    this.hsRun(pass, 'wetGapSeen', this.arg('wet gap seen', [0, 0, 0, 0]),
      [this.squeeze.read, this.wetGapSeen]);
    const none = this.arg('none', [0, 0, 0, 0]);
    for (let k = 0; k < 6; k++) {
      this.run(pass, 'wetRelax', this.wet.write, [this.wet.read, this.squeeze.read], none);
      this.wet.swap();
    }
    const sh = this.arg('wet sharpen', [0.68, 0, 0, 0]);
    for (let k = 0; k < 1; k++) {
      this.run(pass, 'wetSharpen', this.wet.write, [this.wet.read, this.squeeze.read], sh);
      this.wet.swap();
    }
  }

  /** Shed any residual dye left in dry air-edge cells into neighbouring liquid cells. */
  protected shedWetDye(pass: GPUComputePassEncoder): void {
    if (!this.wetDirty || !this.wet) return;
    this.run(pass, 'wetShedDye', this.dye.write, [this.dye.read, this.wet.read], this.arg('none', [0, 0, 0, 0]));
    this.dye.swap();
  }

  /** Write the air edge (1 − w inside the rim) into the composited air field for the plate to draw. */
  protected finishWet(pass: GPUComputePassEncoder, thin: boolean): void {
    if (!thin || !this.wetDirty || !this.wet) {
      this.airOutLive = false;
      return;
    }
    if (!this.airOutTex) {
      this.airOutTex = this.disposer.track(this.device.createTexture({
        label: 'air with edge', size: [this.N, this.N], format: VEL,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
      }));
    }
    const existing = this.air?.any ? this.air.field : this.blank('rgba');
    this.run(pass, 'wetToAir', this.airOutTex, [this.wet.read, existing], this.arg('wet to air', [this.air?.any ? 1 : 0, 0, 0, 0]));
    this.airOutLive = true;
  }

  /**
   * The liquid's momentum carried along itself on the thin gap (PLAN 56-1a,
   * thinMomentum in fields.ts), held inside the dish (PLAN 19ak-40c).
   *
   * What was measured. From the step that put the carry on every thin gap
   * (#1255, 12-06) `npm run rimstir`'s Turbulence 0.5 kept 90.71% of the
   * dish's dye in 600 steps, against 100.02% the commit before and 100.00%
   * on main with the carry off (`inertia: 0`); bisected on SwiftShader over
   * the 280 commits from 18a-25, every one before #1255 at 100.02%. The
   * loss starts slow and grows (99.46% at 200 steps, 96.76% at 400), and
   * the velocity past the rim stays ~1e-3 of the rim band's: nothing comes
   * in from the corners, it goes out through the rim.
   *
   * Why. A flow that turns, carried along itself, flings outward: traced
   * back along a curved streamline, each cell reads velocity pointing a
   * little across the curve, the centrifugal part of (u·∇)u. A real dish
   * answers that with pressure, higher toward the outside of each turn, and
   * the meniscus at the rim bears its share of it by bulging a hair: the
   * liquid's edge stays put, u·n = 0, as stir.ts says of the stir itself.
   * Our gap's solve holds p = 0 at the rim instead (open, so a press can
   * squeeze liquid out and draw it back, wgsl/thinGap.ts), and with p = 0
   * there the divergence the carry leaves inside drains through the rim: out
   * beside each eddy that turns near it, clear liquid in elsewhere, and
   * decayDye clears what is past the rim. A press changes the dish's volume
   * and needs the open rim; the carry changes none and should not have it.
   *
   * So the carry's change δ goes to the dish as a closed dish lets it
   * through: its curl ω = ∇×δ, Φ with −∇²Φ = ω inside and Φ = 0 on the rim,
   * and ∇⊥Φ added to the velocity in δ's place. Inside, that is the same
   * change the gap's projection would have kept of δ on an even gap (its
   * curl is the same, and the part with no curl is the pressure's); at the rim
   * it carries nothing across. Φ is solved within the step, by a multigrid
   * of its own: left to catch up over the steps after, on the stir's sweeps,
   * it fed a fast flow until the dish was washed out (PLAN 62-2f,
   * carryClose.ts).
   *
   * Not with Turbulence down, for now: there the carry goes in open as
   * #1255 laid it, and the sweeps the closing needs (sixteen over the lift's
   * grid a step) would be new work on every look's step, on the owner's
   * Mac, whose GPU Classic's 384² already fills (47p-7c-2f). The comet's straight
   * pull keeps 99.96% of the dish carried open (rimstir 4); a hand or a
   * tilt turning near the rim is the same leak in kind, unmeasured: PLAN
   * 62-2i measures it and closes the carry on every look once the cost
   * is timed on the owner's Mac.
   */
  protected carryMomentum(pass: GPUComputePassEncoder, p: GpuStepParams, mom: number[]): void {
    if (!this.stirWanted(p)) {
      this.run(pass, 'phaseMomentum', this.vel.write, [this.vel.read, this.phase.read], this.arg('momentum', mom));
      this.vel.swap();
      return;
    }
    this.run(pass, 'phaseMomentum', this.carryTex(), [this.vel.read, this.phase.read], this.arg('momentum change', [mom[0], mom[1], mom[2], 1]));
    this.ensureThinGap();
    this.carryClose ??= new CarryClose(this.device, this.disposer, this.liftN);
    this.carryClose.run(pass, this.carryRun, this.carryTex(), this.vel.read, this.vel.write);
    this.vel.swap();
  }

  /** The carry's own solve on the dish (carryClose.ts), and hsRun handed to it once. */
  private carryClose: CarryClose | null = null;
  private readonly carryRun: CarryRun = (pass, name, args, res, count) => this.hsRun(pass, name, args, res, count);
  /** The carry's change for that solve to read (carryMomentum). */
  private carryChange: GPUTexture | null = null;
  private carryTex(): GPUTexture {
    this.carryChange ??= this.disposer.track(this.device.createTexture({
      label: 'momentum change', size: [this.N, this.N], format: VEL, usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }));
    return this.carryChange;
  }

  /**
   * Turbulence's stir on the thin gap, as the closed dish lets it turn
   * (PLAN 18a-25, wgsl/fluid/stir.ts): Φ with −∇²Φ = −∇²ψ inside the rim, 0 on
   * it, relaxed warm LIFT_SWEEPS sweeps a step (its source is the stick's and
   * drifts slowly), then ∇⊥Φ into the velocity before the gap's solve. Laid
   * open the lab's dish kept 7% of its dye in 600 steps at Turbulence 0.5. Until the kernels are
   * built (behind the show, or asked for once, off the frame) it is not laid.
   */
  protected stirClosed(pass: GPUComputePassEncoder, p: GpuStepParams): void {
    if (!this.stirWanted(p)) return;
    this.stirRelax(pass);
    this.hsRun(pass, 'stirFlow', this.arg('stir flow', [this.liftN, 0, 0, 0]), [this.vel.read, this.hsStirPsi!, this.vel.write]);
    this.vel.swap();
  }
  protected stirWanted(p: GpuStepParams): boolean { return (p.turbScale ?? 0) > 0.005 && this.stirReady(); }
  /** The stir's Φ for this step. */
  protected stirRelax(pass: GPUComputePassEncoder): void {
    this.ensureThinGap();
    const m = this.liftN;
    this.hsRun(pass, 'stirSource', this.arg('stir source', [m, 0, 0, 0]), [this.hsStirSrc!], m * m);
    const omega = 2 / (1 + Math.sin(Math.PI / m));
    for (let k = 0; k < LIFT_SWEEPS; k++) {
      for (const parity of [0, 1]) {
        this.hsRun(pass, 'hsLiftRelax', this.arg(`stir relax ${parity}`, [m, parity, omega, 0]), [this.hsStirSrc!, this.hsStirPsi!], m * (m / 2));
      }
    }
  }

  private readonly mixArgBufs: GPUBuffer[] = [];
  private readonly mixArgNames = Array.from({ length: 1 + 2 * this.substepPairs }, (_, i) => `mix advect thin @${i}`);

  /** Per-substep uniform arguments for `mixAdvectSub` volume carry (substep index in `A.a.y`, primed flag in `A.a.z`, the air's room in `A.a.w`: mixAdvectSubAir, wgsl/fluid/airCarry.ts). */
  protected mixArgs(sealed: number, disp: number, vol: boolean, room = 0): GPUBuffer[] {
    const v = this.argScratch;
    for (let i = 0; i < this.substepsNow; i++) {
      v[0] = sealed; v[1] = i; v[2] = vol ? 1 : 0; v[3] = room; v[4] = 0; v[5] = disp; v[6] = 1; v[7] = REST_GAP;
      this.mixArgBufs[i] = this.argWrite(this.mixArgNames[i]);
    }
    return this.mixArgBufs;
  }
}
