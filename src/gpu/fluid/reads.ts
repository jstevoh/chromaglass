/**
 * What comes back from the plate: the readbacks the CPU draws from, the stats the governor
 * and the checks read, and the checks' own reads of single fields. Part of the solver's class
 * chain; the map is at the top of `gpu/fluid.ts`.
 */

import { PingPong, ReadbackRing, bindGroup, readbackEpoch } from '../kit';
import type { FrameRider } from '../stage';
import { MOTION_KERNELS, STATS_GROUPS, STATS_KERNELS } from '../wgsl/stats';
import { motionFromSums, type PlateMotion } from '../../lib/liquidMotion';
import type { GpuStepParams } from '../solverTypes';
import { rimCount } from '../../lib/rimMask';
import { RimRead } from '../rimRead';
import { CARRY_CLAMP, CARRY_COURANT, CARRY_SUB_BYTES, CARRY_PAIRS, carryPairsFor, REST_GAP, RGBA32, type FieldStats } from './constants';
import type { SurfaceProps } from '../surfaceHeight';
import { READ_BUILDS } from './behind';
import { FluidInputs } from './inputs';

/** Edge length of the coarse phase readback Follow polls (PLAN 29e). */
export const PHASE_READ_SIZE = 96;

/** What the carries' pairs peak keeps a landed copy (PLAN 47p-7c-2w-d): half in about thirty, half a second at sixty steps. */
const PAIRS_FADE = 0.977;

/** The two readback rings `askRead` drains; kept at module scope to avoid per-frame array literals. */
const READ_FIELDS = ['dye', 'vel'] as const;

/** A face of the solver's grid: the west or south cell's x and y, and which of its faces (PLAN 47p-7c-2w-d-3). */
export interface CarryFace { x: number; y: number; axis: 'east' | 'north'; r: number }
/**
 * The fastest face the solver has carried and what lay there on that step:
 * its Courant number (cells a step), the narrower of its two gaps over the
 * rest gap, how fast that gap was moving (the squeeze's rate, gap over the
 * step's dt, below zero closing)
 * and how many of the 25 cells round it are past the rim or the air edge.
 */
export interface CarryPeak extends CarryFace {
  courant: number; gap: number; rate: number; edge: number;
  /**
   * And its parts (PLAN 47p-7c-2w-d-3b): the solver's step it came on, the
   * face as carried and the solve's own face (signed, cells a step; the
   * difference is what the step laid on after the solve), the forces' u*
   * there before the solve (M·u*, scaled as the face), and the oil's share
   * in its two cells.
   */
  step: number; carried: number; solve: number; star: number; oil: [number, number];
  /** The solve's P and the mobility in its two cells, and each cell's four faces outward (east, north, west, south; cells a step). */
  p: [number, number]; mob: [number, number]; out: [number[], number[]];
}

/**
 * carryPlan's face (its cell's index times two plus its axis, -1 for none)
 * on a grid of n, with r its distance from the plate's middle in radii (the
 * rim near 1).
 */
export function carryFace(face: number, n: number): CarryFace | null {
  if (!Number.isFinite(face) || face < 0) return null;
  const cell = Math.floor(face / 2), x = cell % n, y = Math.floor(cell / n);
  return { x, y, axis: face % 2 ? 'north' : 'east', r: Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2) };
}

/** carryPlan's sub[7..11] and sub[13..30] as a CarryPeak, or null before any face moved. */
export function carryPeak(f: ArrayLike<number>, n: number): CarryPeak | null {
  const at = f[7] > 0 ? carryFace(f[8], n) : null;
  return at ? { ...at, courant: f[7], gap: f[9], rate: f[10], edge: f[11], step: f[13], carried: f[14], solve: f[15], star: f[16], oil: [f[17], f[18]], p: [f[19], f[20]], mob: [f[21], f[22]], out: [Array.from({ length: 4 }, (_, k) => f[23 + k]), Array.from({ length: 4 }, (_, k) => f[27 + k])] } : null;
}

export class FluidReads extends FluidInputs {

  /**
   * The share of the dish that is poured liquid (PLAN 18d-2), the mean of the
   * species' first channel inside the rim, read back from the GPU: what the
   * automation's headroom asks before it doses glycerine, now that nothing
   * fades it (lib/liquidPhase.ts, headroom). A few hundred kilobytes, read
   * once a second or so (LiquidVisualizer). When the dish has been flushed
   * to a millionth and nothing was poured while it was read, the field is
   * dropped and its stage stops running.
   */
  async speciesShare(): Promise<number> {
    if (!this.species || !this.speciesLive) { this.speciesSnap = null; return 0; }
    const pours = this.speciesQuiet;
    const clears = this.speciesClears;
    this.shareRead ??= new RimRead(this.device, this.disposer, 'species share');
    const share = await this.shareRead.read(this.L, this.rbRow, this.readTarget, (enc) => {
      this.simF[0] = this.N; this.simF[1] = this.L;
      this.simWrite();
      const pass = enc.beginComputePass();
      this.run(pass, 'downsample', this.readTarget, [this.speciesLive ? this.species!.read : this.blank('rgba')], this.arg4('none', 0), this.L);
      pass.end();
    });
    if (clears !== this.speciesClears) { this.speciesSnap = null; return 0; }
    // Kept while a garden is on the plate (PLAN 48t): its reaction and its view are the species' stage's, and a dish drained of salt still holds its walls.
    if (share < 1e-6 && pours === this.speciesQuiet && !this.gardenLive) {
      if (this.pouredShearLive && this.hsShearPoured) {
        const enc = this.device.createCommandEncoder({ label: 'clear poured shear' });
        enc.clearBuffer(this.hsShearPoured);
        this.submit(enc);
      }
      this.speciesLive = this.pouredShearLive = this.solventLive = this.cloudFresh = false;
      this.speciesSnap = null;
      return share;
    }
    const data = this.shareRead.data;
    this.speciesSnap = data && this.speciesPoured ? { L: this.L, data, poured: this.speciesPoured } : null;
    return share;
  }

  /**
   * The species field downsampled to the logical grid (L × L × 4, rgba32float)
   * and the last poured species' surface tension and density (`pouredOf`,
   * PLAN 33f), shared with `speciesShare`'s one-second read so only one GPU
   * read runs. Null when no species is live or when a plate clear landed
   * before or during the read.
   */
  async speciesSnapshot(): Promise<{ L: number; data: Float32Array; poured: { sigma: number; rho: number } } | null> {
    if (!this.species || !this.speciesLive || !this.speciesPoured) { this.speciesSnap = null; return null; }
    const clears = this.speciesClears;
    await this.speciesShare();
    if (clears !== this.speciesClears || !this.speciesLive || !this.speciesPoured) return null;
    return this.speciesSnap;
  }

  /**
   * What the species costs the GPU (PLAN 18d-11), as benchSwirl times the
   * swirl's: `reps` of it back to back on the plate's own textures, after a
   * thin step has planned the carry's substeps, submit to done, in ms. Two
   * counts and the slope between them leave out the submit's fixed cost. For
   * `npm run thick`; CI's Mac grants no timestamp queries. `what`:
   *   'alone', the species' stage as 18d-1 ran it, its own carry and the rim;
   *   'dye', the colour's own carry alone, the work every thin step does
   *     whether anything is poured or not;
   *   'pair', the two together as a thin step now runs them (18d-11a): the
   *     colour's carry taking the species along, then the rim.
   * So the species costs a step 'alone' as it was and 'pair' less 'dye' as
   * it is, each readable as a share of 'dye' on whatever GPU runs the bench.
   */
  async benchSpecies(reps: number, what: 'alone' | 'dye' | 'pair' = 'alone'): Promise<number> {
    if (!this.species || !this.speciesLive || !this.carryInd) return NaN;
    const enc = this.device.createCommandEncoder({ label: 'bench species' });
    const pass = enc.beginComputePass({ label: 'bench species' });
    const args = this.arg('bench dye carry', [0, 0, 0, 0, 0, this.speciesDisp, 1, REST_GAP]);
    const wasAir = this.airCarry;
    this.airCarry = false;
    try {
      for (let k = 0; k < reps; k++) {
        if (what === 'alone') this.stepSpecies(pass);
        else {
          this.carrySubsteps(pass, 'bodyAdvect', this.dye, args, what === 'pair' ? this.species : undefined);
          if (what === 'pair') this.stepSpecies(pass, false);
        }
      }
    } finally {
      this.airCarry = wasAir;
    }
    pass.end();
    await this.device.queue.onSubmittedWorkDone();
    const t0 = performance.now();
    this.submit(enc);
    await this.device.queue.onSubmittedWorkDone();
    return performance.now() - t0;
  }

  /**
   * The dye's two shares carried `reps` times as the last step carried them
   * (its plate, its substeps, its air), in one pass (`fused`) or apart, the
   * ms the queue took. For `npm run splitcarry`, which reads the slope
   * between two counts so the submit's own cost drops out.
   */
  async benchShares(reps: number, fused: boolean): Promise<number> {
    if (!this.oilDye || !this.sharesArgs) return NaN;
    const was = this.fuseSplit;
    this.fuseSplit = fused;
    const enc = this.device.createCommandEncoder({ label: 'bench shares' });
    const pass = enc.beginComputePass({ label: 'bench shares' });
    for (let k = 0; k < reps; k++) this.carryShares(pass, this.oilDye, this.sharesThin, this.sharesArgs, undefined, this.sharesAt);
    pass.end();
    this.fuseSplit = was;
    await this.device.queue.onSubmittedWorkDone();
    const t0 = performance.now();
    this.submit(enc);
    await this.device.queue.onSubmittedWorkDone();
    return performance.now() - t0;
  }

  /** The clear film read back whole (thickness, solvent, ·, ·), or null with none on the plate. For checks. */
  async readFilm(): Promise<{ n: number; data: Float32Array } | null> {
    if (!this.film || this.filmLaid <= 0) return null;
    return this.readTextureRgba(this.film.read, 'read film');
  }

  /** The mix or the reactions, read back whole (RGBA per texel). For checks. */
  async readChemistry(which: 'mix' | 'rxn' | 'lies' | 'chem'): Promise<{ n: number; data: Float32Array } | null> {
    const pp = which === 'chem' ? this.chem : which === 'mix' ? this.mix : which === 'rxn' ? this.rxn : this.lies;
    if (!pp) return null;
    return this.readTextureRgba(pp.read, `read ${which}`);
  }

  /** Read any RGBA32 or rgba16float texture back whole as floats at its native `n × n` grid. */
  protected async readTextureRgba(tex: GPUTexture, label: string): Promise<{ n: number; data: Float32Array }> {
    const n = tex.width;
    // The reaction's and velocity fields may be half floats (rgba16float); RGBA32 is 16 bytes/texel, half is 8.
    if (tex.format !== RGBA32) {
      const row = Math.ceil((n * 8) / 256) * 256;
      const buf = this.device.createBuffer({ label, size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = this.device.createCommandEncoder({ label });
      enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [n, n]);
      this.submitRead(enc);
      await buf.mapAsync(GPUMapMode.READ);
      const all = new Uint16Array(buf.getMappedRange().slice(0));
      buf.unmap();
      buf.destroy();
      const half = (h: number) => {
        const e = (h >> 10) & 31, m = h & 1023, sign = h & 32768 ? -1 : 1;
        return sign * (e === 0 ? m * 2 ** -24 : e === 31 ? (m ? NaN : Infinity) : (1 + m / 1024) * 2 ** (e - 15));
      };
      const out = new Float32Array(n * n * 4);
      const stride = row / 2;
      for (let y = 0; y < n; y++) for (let k = 0; k < n * 4; k++) out[y * n * 4 + k] = half(all[y * stride + k]);
      return { n, data: out };
    }
    const row = Math.ceil((n * 16) / 256) * 256;
    const buf = this.device.createBuffer({ label, size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label });
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    const out = new Float32Array(n * n * 4);
    const stride = row / 4;
    for (let y = 0; y < n; y++) out.set(all.subarray(y * stride, y * stride + n * 4), y * n * 4);
    buf.unmap();
    buf.destroy();
    return { n, data: out };
  }

  /**
   * The air field, read back whole. For checks, not for a frame.
   *
   * A field can be the right size, hold the right amount and still be wrong
   * — flipped in y, or off by a texel — and every one of those still looks
   * like air in the right quantity. The only question that catches it is
   * *where*, which needs the field itself rather than a summary of it.
   */
  private phaseTarget: GPUTexture | null = null;
  private phaseRing: ReadbackRing | null = null;
  private phaseView: Float32Array | null = null;
  private rbPhase: Float32Array | null = null;
  private phaseRow = 0;
  private phaseAsked = -1;
  private phaseTaken = -1;
  private phaseSeq = -1;
  private phaseClearSeen = 0;
  private phaseDropThrough = -1;

  /** Latest coarse phase field (96×96, 0 clear to 1 full) for Follow, or null before first read. */
  get rbPhaseView(): Float32Array | null { return this.rbPhase; }
  get rbPhaseSize(): number { return PHASE_READ_SIZE; }
  get rbPhaseLanded(): number { return this.phaseSeq; }

  /**
   * Non-blocking coarse readback of the ferrofluid phase field (PLAN 29e).
   *
   * `readPhase()` stalls the queue and copies the full N×N grid, which is
   * fine for checks and too slow for a live frame. Follow asks for this a few
   * times a second while ferrofluid is live: it reuses `downsample` into a
   * lazy 96×96 texture and a two-slot `ReadbackRing`, never awaits inside a
   * frame, and returns true only on frames a fresh landing is copied into
   * `rbPhaseView`.
   */
  readPhaseAsync(ask = true): boolean {
    if (!this.phaseLive || !this.device) return false;
    if (!this.phaseTarget || !this.phaseRing || !this.rbPhase) {
      this.phaseTarget = this.disposer.track(this.device.createTexture({
        label: 'phase readback', size: [PHASE_READ_SIZE, PHASE_READ_SIZE], format: RGBA32,
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
      }));
      this.phaseRow = Math.ceil((PHASE_READ_SIZE * 16) / 256) * 256;
      this.phaseRing = new ReadbackRing(this.device, this.disposer, this.phaseRow * PHASE_READ_SIZE, 2, 'phase readback');
      this.rbPhase = new Float32Array(PHASE_READ_SIZE * PHASE_READ_SIZE);
    }
    if (this.phaseClearSeen !== this.phaseClears) {
      this.phaseClearSeen = this.phaseClears;
      this.phaseAsked = -1;
      this.phaseSeq = -1;
      this.phaseDropThrough = this.phaseRing.issued;
    }
    if (ask && this.phaseRing.hasFree && this.reads.count !== this.phaseAsked) {
      const prevN = this.simF[0], prevL = this.simF[1];
      this.simF[0] = this.N; this.simF[1] = PHASE_READ_SIZE;
      this.simWrite();
      const enc = this.device.createCommandEncoder({ label: 'phase readback' });
      const pass = enc.beginComputePass({ label: 'downsample phase' });
      this.run(pass, 'downsample', this.phaseTarget, [this.phase.read], this.arg4('none', 0), PHASE_READ_SIZE);
      pass.end();
      const slot = this.phaseRing.reserve();
      if (slot) {
        enc.copyTextureToBuffer({ texture: this.phaseTarget }, { buffer: slot, bytesPerRow: this.phaseRow }, [PHASE_READ_SIZE, PHASE_READ_SIZE]);
        this.submitRead(enc);
        this.phaseRing.collect(slot);
        this.phaseAsked = this.reads.count;
      }
      this.simF[0] = prevN; this.simF[1] = prevL;
      this.simWrite();
    }
    const data = this.phaseRing.latest;
    const landed = this.phaseRing.landed;
    if (!data || landed === this.phaseTaken || landed <= this.phaseDropThrough) return false;
    this.phaseTaken = landed;
    let src = this.phaseView;
    if (!src || src.buffer !== data) {
      src = new Float32Array(data);
      this.phaseView = src;
    }
    const stride = this.phaseRow / 4;
    const dst = this.rbPhase;
    for (let y = 0; y < PHASE_READ_SIZE; y++) {
      const s0 = y * stride, d0 = y * PHASE_READ_SIZE;
      for (let x = 0; x < PHASE_READ_SIZE; x++) dst[d0 + x] = src[s0 + x * 4];
    }
    this.phaseSeq = landed;
    return true;
  }

  /**
   * The second phase, read back whole. For checks, not for a frame.
   *
   * Four bytes a texel, because the phase is `r32float` — and that is worth
   * saying next to `readAir` below, which is two, because the two fields have
   * opposite formats for opposite reasons and a reader that assumes the wrong
   * one produces a plausible field in the wrong place rather than an error.
   */
  async readPhase(): Promise<{ n: number; data: Float32Array } | null> {
    // Not gated on `phaseLive`: a readback for checks has to be able to say
    // "the field is empty", and a null that means both "no phase" and "no GPU"
    // is an instrument that cannot tell a cleared plate from a broken one.
    if (!this.device) return null;
    const n = this.N;
    const row = Math.ceil((n * 4) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read phase', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read phase' });
    enc.copyTextureToBuffer({ texture: this.phase.read }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    const out = new Float32Array(n * n);
    const stride = row / 4;
    for (let y = 0; y < n; y++) out.set(all.subarray(y * stride, y * stride + n), y * n);
    buf.unmap();
    buf.destroy();
    return { n, data: out };
  }

  /**
   * The squeeze film, read back whole: the gap and its rate. For checks.
   *
   * RGBA32, so sixteen bytes a texel — r is the gap between the glasses, g is
   * how fast it is changing, which is the thing that moves any liquid at all.
   * (b is the rate the press's memory carries on, g without the rhythm
   * sheet's; a what the floor has refused the sheet: squeezeUpdate, PLAN
   * 27f-4. Not read back.)
   */
  async readSqueeze(): Promise<{ n: number; gap: Float32Array; rate: Float32Array } | null> {
    const n = this.N;
    const row = Math.ceil((n * 16) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read squeeze', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read squeeze' });
    enc.copyTextureToBuffer({ texture: this.squeeze.read }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    const gap = new Float32Array(n * n), rate = new Float32Array(n * n);
    const stride = row / 4;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        gap[y * n + x] = all[y * stride + x * 4];
        rate[y * n + x] = all[y * stride + x * 4 + 1];
      }
    }
    buf.unmap();
    buf.destroy();
    return { n, gap, rate };
  }

  /**
   * What the swirl stage costs the GPU, for `npm run swirlcost` (PLAN 22k):
   * `reps` swirl stages, as a thin plate runs it (`thin`) or as the old
   * plate does, encoded back to back in one pass and timed from submit to
   * the queue's done, in milliseconds.
   *
   * Timed this way because CI's Mac grants no timestamp queries (the
   * profiler reads nothing there, measured on #258), and the frame rate
   * alone could not see it: two runs of the nine looks read the swirl at
   * 2 fps of 41 and at nothing of 30, each look's own pair scattered by
   * five frames either way. It waits for the queue to empty first, so the
   * frame's own work is not timed with it, and the caller times two counts
   * of reps and takes the slope, which leaves out the submit's fixed cost.
   *
   * On the plate's own swirl textures, with a made-up drive: on the thin
   * plate what it writes is overwritten by the next step that runs the
   * swirl, and the next step that does not empties it (swirlLive).
   */
  async benchSwirl(reps: number, thin: boolean): Promise<number> {
    const p = { spinDish: 0.01, spinLiquid: 0.02, spinTau: 3, spinNu: 1e-6, magnetSeconds: 1 / 60, spinDyeWeight: 0.5 } as GpuStepParams;
    const enc = this.device.createCommandEncoder({ label: 'bench swirl' });
    const pass = enc.beginComputePass({ label: 'bench swirl' });
    for (let k = 0; k < reps; k++) this.stepSwirl(pass, p, thin);
    pass.end();
    this.swirlLive = true;
    // Behind whatever the frame has already queued, so it is not timed with it.
    await this.device.queue.onSubmittedWorkDone();
    const t0 = performance.now();
    this.submit(enc);
    await this.device.queue.onSubmittedWorkDone();
    return performance.now() - t0;
  }

  /**
   * The spun dish's swirl (spinSwirl), read back whole on its own grid: m × m
   * velocities (x, y), plate widths a second, in the frame turning with the
   * liquid. For `npm run dish`, not for a frame.
   */
  async readSwirl(): Promise<{ m: number; data: Float32Array }> {
    const m = this.M;
    const row = Math.ceil((m * 8) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read swirl', size: row * m, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read swirl' });
    enc.copyTextureToBuffer({ texture: this.swirl.read }, { buffer: buf, bytesPerRow: row }, [m, m]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const halves = new Uint16Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    const half = (h: number): number => {
      const e = (h >> 10) & 0x1f, f = h & 0x3ff, sgn = h & 0x8000 ? -1 : 1;
      return e === 0 ? sgn * f * 2 ** -24 : e === 31 ? (f ? NaN : sgn * Infinity) : sgn * (1 + f / 1024) * 2 ** (e - 15);
    };
    const data = new Float32Array(m * m * 2);
    const stride = row / 2;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      data[(y * m + x) * 2] = half(halves[y * stride + x * 4]);
      data[(y * m + x) * 2 + 1] = half(halves[y * stride + x * 4 + 1]);
    }
    return { m, data };
  }

  async readAir(): Promise<{ n: number; data: Float32Array } | null> {
    const tex = this.airOutLive && this.airOutTex ? this.airOutTex : this.air?.field;
    if (!tex) return null;
    const n = this.N;
    /*
      Eight bytes a texel, because the field is `rgba16float` (it was
      `r16float`, two bytes, before it carried the bubbles' looks).

      This read assumed four and a `Float32Array` when the field was
      `r32float`, and kept assuming it after the format changed. What it
      produced was not an error: it was a field with air in it, 190 cells
      of it, peaking at 0.01 and sitting a sixth of the plate from where the
      bubble was. Two half floats read as one single. Every conclusion drawn
      from it was about the reader.
    */
    // Four half floats a texel since the field carries the bubbles' looks too; the coverage is the first.
    const row = Math.ceil((n * 8) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read air', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read air' });
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const halves = new Uint16Array(buf.getMappedRange().slice(0));
    const out = new Float32Array(n * n);
    const stride = row / 2;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const h = halves[y * stride + x * 4];
        const sign = h & 0x8000 ? -1 : 1;
        const exp = (h >> 10) & 0x1f;
        const man = h & 0x3ff;
        out[y * n + x] = exp === 0 ? sign * man * 2 ** -24
          : exp === 31 ? (man ? NaN : sign * Infinity)
          : sign * (man + 1024) * 2 ** (exp - 25);
      }
    }
    buf.unmap();
    buf.destroy();
    return { n, data: out };
  }

  /**
   * Each trough cell's bead, the liquid stood past its gap in rest gaps, and
   * the oil in it (mixVolumed in wgsl/fluid.ts, PLAN 47p-7c-2w-d-3e),
   * row-major, zero inside the dish: the oil's volume in a cell is its share
   * times the gap, and its bead's oil. Null before the oil's volume carry
   * has a buffer.
   */
  async readMixBead(): Promise<{ n: number; bead: Float32Array; oil: Float32Array } | null> {
    const n = this.N, size = n * n * 4;
    if (!this.mixGap || this.mixGap.size < 3 * size) return null;
    const buf = this.device.createBuffer({ label: 'read mix bead', size: 2 * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read mix bead' });
    enc.copyBufferToBuffer(this.mixGap, size, buf, 0, 2 * size);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    return { n, bead: all.slice(0, n * n), oil: all.slice(n * n) };
  }

  /**
   * How many substeps the last thin step's carries took, and the Courant
   * number that asked for them, and the whole cells of the glass's drift
   * taken out of them (driftCells): for a check. Null off a thin gap.
   */
  async readCarry(): Promise<{ n: number; courant: number; capped: number; clamped: number; short: number; drift: [number, number]; glass: [number, number]; at: CarryFace | null; peak: CarryPeak | null } | null> {
    if (!this.carrySub) return null;
    const drift: [number, number] = this.riding ? [this.driftCells[0] + this.driftCells[2], this.driftCells[1] + this.driftCells[3]] : [0, 0];
    const buf = this.device.createBuffer({ size: CARRY_SUB_BYTES, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read carry' });
    enc.copyBufferToBuffer(this.carrySub, 0, buf, 0, CARRY_SUB_BYTES);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    // capped and clamped: the steps since the plan's buffer was made (carryPlan, PLAN 53-2).
    // And where the fastest face was, this step's and the solver's fastest yet (PLAN 47p-7c-2w-d-3).
    return { n: f[1], courant: f[2], capped: f[3], clamped: f[4], short: f[5], drift, glass: [this.glassCells[0], this.glassCells[1]], at: carryFace(f[6], this.N), peak: carryPeak(f, this.N) };
  }

  /*
    What the carries' plan said, heard every frame without waiting (PLAN 53-2).

    At the substeps' cap (substepCap of CARRY_COURANT, 13.2 cells a step on
    384² and in proportion to the grid above it, carrySubstepsAt)
    the colour stops keeping up with its liquid: each substep carries more
    than its share, and past CARRY_CLAMP of a cell the flux step holds it
    back. Under Lava Pop's press at 768² the plan sat at 33 and the colour
    went 30 to 90% as far as its liquid (PLAN 53 stage A). Only the governor
    can do anything about that, by giving up grid (fewer cells a step at the
    same speed), so it has to hear it: carryPlan counts capped and clamped
    steps on the GPU, and this copies the plan's buffer into a ring of
    three after each step's commands, takes whatever copy has landed, and
    adds what the counts rose by to `carryHeard`. A count, not a flag, so a
    frame whose copy found no free slot loses nothing. The plan's buffer is
    made once a solver and a new grid is a new solver, so the counts only
    rise. `speed` is the fastest face in grids a second: what the governor
    scales by a rung's grid and rate to ask whether that rung would cap the
    carry. It is divided by the seconds of the step the landed copy was
    taken after, kept by the copy's number, not this step's: the first
    copies after a change of rate are of steps at the old rate.
  */
  readonly carryHeard: { speed: number; capped: number; clamped: number; cap: number; clamp: number; peak: CarryPeak | null; edge: number } = { speed: 0, capped: 0, clamped: 0, cap: CARRY_COURANT * this.substepCap, clamp: CARRY_CLAMP * this.substepCap, peak: null, edge: 0 };
  private carryRing: ReadbackRing | null = null;
  private carryAsked: GPUBuffer | null = null;
  private carryLanded = -1;
  private readonly carryCounts = [0, 0];
  /** Each copy's step's real seconds, by its number in the ring (three in flight at most). */
  private readonly carrySeconds = new Float64Array(4);

  /** In the step's encoder, after its commands: the plan's copy asked for (PLAN 53-2). */
  protected askCarry(enc: GPUCommandEncoder, seconds: number | undefined): void {
    // What this step's oil edge can stand (`edgeLaid`, passes.ts; PLAN 53-16r): known here with no readback, so heard the same frame.
    this.carryHeard.edge = this.edgeLaid;
    this.edgeLaid = 0;
    if (!this.carrySub || !this.thinGapLive) return;
    this.carryRing ??= new ReadbackRing(this.device, this.disposer, CARRY_SUB_BYTES, 3, 'carry plan');
    this.carryAsked = this.carryRing.copyFrom(enc, this.carrySub);
    if (this.carryAsked) this.carrySeconds[this.carryRing.issued % 4] = seconds ?? 1 / 60;
  }

  /** After the step's submit: the copy's read started, and what has landed heard. */
  protected hearCarry(): void {
    const ring = this.carryRing;
    if (!ring) return;
    if (this.carryAsked) { ring.collect(this.carryAsked); this.carryAsked = null; }
    const data = ring.latest;
    if (!data || ring.landed === this.carryLanded) return;
    this.carryLanded = ring.landed;
    const f = new Float32Array(data, 0, CARRY_SUB_BYTES / 4);
    const h = this.carryHeard, c = this.carryCounts;
    if (!h.peak || f[7] > h.peak.courant) h.peak = carryPeak(f, this.N);
    h.capped += f[3] - c[0];
    h.clamped += f[4] - c[1];
    c[0] = f[3]; c[1] = f[4];
    h.speed = f[2] / (this.N * Math.max(this.carrySeconds[ring.landed % 4], 1e-6));
    // The pairs the landed step's fastest face needed, held as a peak that fades (PLAN 47p-7c-2w-d): what the next steps encode.
    const need = Math.max(0, Math.ceil((Math.ceil(f[2] / CARRY_COURANT) - 1) / 2));
    this.substepsAsked = Math.max(1, Math.ceil(f[2] / CARRY_COURANT));
    this.pairsPeak = Math.max(Number.isFinite(need) ? need : this.substepPairs, this.pairsPeak * PAIRS_FADE);
  }

  /*
    The pairs a step encodes (carryPairsFor, PLAN 47p-7c-2w-d), from the
    peak the readback keeps. The peak fades by PAIRS_FADE a landed copy,
    about half a second to halve at sixty steps: a press lasts a few steps
    a beat, and a reserve that fell away between two beats would be short
    on the next. Off a thin gap nothing lands and the step encodes
    CARRY_PAIRS, as it always did.
  */
  /**
   * The substeps the last landed step's fastest face asked for (its Courant
   * number over CARRY_COURANT), before the cap: what the carries ran, where
   * `substepsNow` is what the step encoded for them. `npm run stages` prints
   * the two beside the carries' milliseconds (PLAN 52-13a-8), since a carry
   * costs its kernel times this.
   */
  substepsAsked = 1;
  private pairsPeak = 0;
  protected choosePairs(): void {
    this.pairsNow = this.thinGapLive ? carryPairsFor(this.pairsPeak, (this.capNow - 1) / 2) : CARRY_PAIRS;
  }

  // ── What the CPU reads ────────────────────────────────────────────

  /*
    The read rides the frame's own encoder (PLAN 46n). It was a submit of
    its own, the frame's second or third (the step's, this, then the
    frame's, and the flash guard's probe after): each submit is a command
    buffer the driver commits and schedules on its own, and the read did
    nothing the frame's encoder could not carry, since the downsample reads
    only the grid's two sizes from `sim` (the same in every copy any writer
    leaves there) and the fields the steps already wrote. So once the draw
    has carried a read (`armRide`, from engine/frame/draw.ts), the next
    `readbackAsync` only asks, and the stage's frame encodes it before its
    paint (`frameRider.before`, the read's old place: after the steps,
    before the picture) and collects it after its submit. A read asked and
    not carried (no frame drawn: a draft, a stopped stage) goes as its own
    submit at the next ask, as it always did, and so does every read after
    `forgetReadbacks` (a render's start, which waits on its reads with no
    frame between) until a frame carries one again, and `readback()`'s.
  */
  private rideEpoch = -1;
  private readAsked = false;
  private readonly readBufs: [GPUBuffer | null, GPUBuffer | null] = [null, null];
  private rbPair: [ReadbackRing, ReadbackRing] | null = null;
  /** Kept views over `rbRings` (`dye`, `vel`), rebuilt only when `ArrayBuffer` identity changes. */
  private readonly rbViews: { dye: Float32Array | null; vel: Float32Array | null } = { dye: null, vel: null };
  /** Lazy async gap readback (`squeeze.read.r`, downsampled to L × L) used only while the rhythm sheet is live (PLAN 38l-3). */
  private gapRing: ReadbackRing | null = null;
  private gapBuf: GPUBuffer | null = null;
  private gapView: Float32Array | null = null;
  private gapSrcView: Float32Array | null = null;
  private gapAsked = false;
  private gapWroteSeen = -1;
  private gapLandedSeq = -1;
  private gapEpoch = -1;
  private gapOnIssue: ((seq: number) => void) | null = null;

  /** What the stage's frame carries for this solver: the asked reads, encoded before the paint, collected after the submit. */
  readonly frameRider: FrameRider = {
    before: (enc) => {
      if (this.readAsked) {
        this.readAsked = false;
        this.encodeRead(enc);
      }
      if (this.gapAsked) {
        this.gapAsked = false;
        this.encodeGapRead(enc);
      }
    },
    submitted: () => {
      this.collectRead();
      this.collectGapRead();
    },
  };

  setGapIssueHook(fn: ((seq: number) => void) | null): void { this.gapOnIssue = fn; }
  get rbGapView(): Float32Array | undefined { return this.gapView ?? undefined; }
  get rbGapIssued(): number { return this.gapRing?.issued ?? 0; }
  get rbGapLanded(): number { return this.gapLandedSeq; }

  private ensureGapRing(): ReadbackRing {
    if (!this.gapRing) {
      this.gapRing = new ReadbackRing(this.device, this.disposer, this.rbRow * this.L, 2, 'gap readback');
      this.gapView = new Float32Array(this.L * this.L);
    }
    return this.gapRing;
  }

  private encodeGapRead(enc: GPUCommandEncoder): boolean {
    const ring = this.ensureGapRing();
    if (!ring.hasFree) return false;
    const buf = ring.reserve()!;
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const pass = enc.beginComputePass({ label: 'downsample gap' });
    this.run(pass, 'downsample', this.readTarget, [this.squeeze.read], this.arg4('none', 0), this.L);
    pass.end();
    enc.copyTextureToBuffer({ texture: this.readTarget }, { buffer: buf, bytesPerRow: this.rbRow }, [this.L, this.L]);
    this.gapBuf = buf;
    this.gapWroteSeen = this.reads.count;
    this.gapOnIssue?.(ring.issued);
    return true;
  }

  private collectGapRead(): void {
    if (!this.gapBuf || !this.gapRing) return;
    this.gapRing.collect(this.gapBuf);
    this.gapBuf = null;
  }

  /** Request and harvest the plate gap (L × L `r` channel) without stalling; rides `frameRider` when armed (PLAN 38l-3). */
  readGapAsync(): boolean {
    const ring = this.ensureGapRing();
    const ep = readbackEpoch();
    if (this.gapEpoch !== ep) { this.gapEpoch = ep; this.gapWroteSeen = -1; }
    if ((this.reads.count !== this.gapWroteSeen || !ring.latest) && ring.hasFree) {
      if (!this.gapAsked && this.rideEpoch === ep) {
        this.gapAsked = true;
      } else {
        if (this.gapAsked) this.rideEpoch = -1;
        this.gapAsked = false;
        const enc = this.device.createCommandEncoder({ label: 'read gap' });
        this.encodeGapRead(enc);
        this.submitRead(enc);
        this.collectGapRead();
      }
    }
    const data = ring.latest;
    if (!data || ring.landed === this.gapLandedSeq) return false;
    this.gapLandedSeq = ring.landed;
    let src = this.gapSrcView;
    if (!src || src.buffer !== data) {
      src = new Float32Array(data);
      this.gapSrcView = src;
    }
    const dst = this.gapView!;
    const stride = this.rbRow / 4;
    for (let y = 0; y < this.L; y++) {
      const s0 = y * stride, d0 = y * this.L;
      for (let i = 0; i < this.L; i++) dst[d0 + i] = src[s0 + i * 4];
    }
    return true;
  }

  /** The draw carries this solver's reads from the next frame on (until `forgetReadbacks`). */
  armRide(): void { this.rideEpoch = readbackEpoch(); }

  /** Both fields downsampled and copied into a free slot each, in `enc`; false with no free slot. */
  private encodeRead(enc: GPUCommandEncoder): boolean {
    const rings = this.rbRings;
    if (!rings.dye.hasFree || !rings.vel.hasFree) return false;
    const dyeBuf = rings.dye.reserve()!;
    const velBuf = rings.vel.reserve()!;
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const none = this.arg4('none', 0);
    for (let k = 0; k < 2; k++) {
      const dye = k === 0;
      const pass = enc.beginComputePass({ label: dye ? 'downsample dye' : 'downsample vel' });
      this.run(pass, 'downsample', this.readTarget, [dye ? this.dye.read : this.velForced], none, this.L);
      pass.end();
      enc.copyTextureToBuffer({ texture: this.readTarget }, { buffer: dye ? dyeBuf : velBuf, bytesPerRow: this.rbRow }, [this.L, this.L]);
    }
    this.readBufs[0] = dyeBuf; this.readBufs[1] = velBuf;
    this.reads.askedNow();
    return true;
  }

  /** After the submit that carried `encodeRead`'s commands: both slots' reads started. */
  private collectRead(): void {
    const b = this.readBufs;
    if (b[0]) this.rbRings.dye.collect(b[0]);
    if (b[1]) this.rbRings.vel.collect(b[1]);
    b[0] = null; b[1] = null;
  }

  /**
   * Start a read of both fields, downsampled to the logical grid, and take
   * whatever has come back. The readers (the bead camera, the dye regulator)
   * see a field a frame or two old, as they did on WebGL.
   */
  readbackAsync(): boolean { return this.askRead(true); }

  private askRead(ride: boolean): boolean {
    // Asked only after a write and while both rings have a free slot, each
    // field copied straight from readTarget into its slot (`ReadGate`, PLAN
    // 14ab-3, H2c-7): when a ring is full, nothing is encoded and askedNow is
    // held back so the next frame asks again. The same while the show waits
    // for the downsample behind it (`READ_BUILDS`): the readers have the
    // field a few frames later than they had it, as `readback()` says.
    const rings = this.rbRings;
    if (this.reads.wants(this.rbPair ??= [rings.dye, rings.vel]) && rings.dye.hasFree && rings.vel.hasFree && this.pipelines.startsBuilt(READ_BUILDS)) {
      if (ride && !this.readAsked && this.rideEpoch === readbackEpoch()) {
        this.readAsked = true;
      } else {
        // Not carried since it was asked (or not to be carried): its own submit, and no ride until a frame arms one again.
        if (this.readAsked) this.rideEpoch = -1;
        this.readAsked = false;
        const enc = this.device.createCommandEncoder({ label: 'readback' });
        this.encodeRead(enc);
        this.submitRead(enc);
        this.collectRead();
      }
    }
    return this.takeRead();
  }

  /** Whatever has come back and not been handed out yet, into the two mirrors; whether there was any. */
  private takeRead(): boolean {
    const rings = this.rbRings;
    let fresh = false;
    const rowFloats = this.L * 4;
    const stride = this.rbRow / 4;
    for (let k = 0; k < READ_FIELDS.length; k++) {
      const which = READ_FIELDS[k];
      const data = this.reads.take(rings[which]);
      if (!data) continue;
      // ReadbackRing.latest is one ArrayBuffer overwritten in place (kit.ts, 53-13-3d); keep one view per ring,
      // rebuilt only on identity change, and copy strided rows by index to avoid per-row subarray views.
      let src = this.rbViews[which];
      if (!src || src.buffer !== data) {
        src = new Float32Array(data);
        this.rbViews[which] = src;
      }
      const dst = which === 'dye' ? this.rbDye : this.rbVel;
      if (stride === rowFloats) dst.set(src);
      else {
        for (let y = 0; y < this.L; y++) {
          const s0 = y * stride, d0 = y * rowFloats;
          for (let i = 0; i < rowFloats; i++) dst[d0 + i] = src[s0 + i];
        }
      }
      if (which === 'dye') this.rbDyeSeq = rings.dye.landed;
      fresh = true;
    }
    return fresh;
  }

  /**
   * Measure the plate on the GPU: the mean dye, the mean colour, the peak
   * density and the fastest flow, in 32 bytes rather than a megabyte.
   *
   * The velocity it measures is the forced one the dye rides, which is what
   * the CPU's mirror held. Like `readbackAsync`, it starts a read and takes
   * whatever has landed, so the answer is a frame or two old — which is what
   * the readers had before.
   */
  measure(): FieldStats {
    const buf = new ArrayBuffer(16);
    new Float32Array(buf, 0, 1)[0] = this.N;
    new Uint32Array(buf, 4, 1)[0] = STATS_GROUPS;
    new Float32Array(buf, 8, 1)[0] = this.thinLive ? 1 : 0;
    this.device.queue.writeBuffer(this.statsArgs, 0, buf);
    const enc = this.device.createCommandEncoder({ label: 'measure' });
    const pass = enc.beginComputePass({ label: 'measure' });
    this.statsRun(pass, 'statsTiles', [this.dye.read, this.velForced, this.statsPartials], STATS_GROUPS);
    this.statsRun(pass, 'statsFold', [this.statsPartials, this.statsResult], 1);
    pass.end();
    const slot = this.statsRing.copyFrom(enc, this.statsResult);
    this.submitRead(enc);
    if (slot) this.statsRing.collect(slot);
    const data = this.statsRing.latest;
    this.statsFresh = !!data;
    if (data && this.statsRing.landed > this.statsLatest.at) {
      const f = new Float32Array(data);
      const area = this.thinLive ? this.dishArea : this.N * this.N;
      this.statsLatest = {
        meanDensity: f[3] / area,
        meanColor: [f[0] / area, f[1] / area, f[2] / area],
        maxDensity: f[4], maxVx: f[5], maxVy: f[6], maxSpeed: f[7],
        at: this.statsRing.landed,
      };
    }
    return this.statsLatest;
  }

  /** Number of grid cells inside the circular dish rim (r < OPEN_RIM = 0.5) on a thin gap. */
  private get dishArea(): number { return rimCount(this.N); }

  /**
   * The same measurement, waiting for the GPU. For harnesses, not the show:
   * it answers about the plate as it is now rather than as it was two frames
   * ago, at the cost of a stall.
   */
  async measureNow(): Promise<FieldStats> {
    const buf = new ArrayBuffer(16);
    new Float32Array(buf, 0, 1)[0] = this.N;
    new Uint32Array(buf, 4, 1)[0] = STATS_GROUPS;
    new Float32Array(buf, 8, 1)[0] = this.thinLive ? 1 : 0;
    this.device.queue.writeBuffer(this.statsArgs, 0, buf);
    const out = this.device.createBuffer({ label: 'stats now', size: 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'measure now' });
    const pass = enc.beginComputePass({ label: 'measure now' });
    this.statsRun(pass, 'statsTiles', [this.dye.read, this.velForced, this.statsPartials], STATS_GROUPS);
    this.statsRun(pass, 'statsFold', [this.statsPartials, this.statsResult], 1);
    pass.end();
    enc.copyBufferToBuffer(this.statsResult, 0, out, 0, 32);
    this.submitRead(enc);
    await out.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(out.getMappedRange().slice(0));
    out.unmap();
    out.destroy();
    const area = this.thinLive ? this.dishArea : this.N * this.N;
    return {
      meanDensity: f[3] / area,
      meanColor: [f[0] / area, f[1] / area, f[2] / area],
      maxDensity: f[4], maxVx: f[5], maxVy: f[6], maxSpeed: f[7],
      at: this.statsLatest.at,
    };
  }

  private statsRun(pass: GPUComputePassEncoder, name: string, rest: (GPUBuffer | GPUTexture)[], groups: number): void {
    const pipe = this.pipelines.computePipeline(name, STATS_KERNELS[name]);
    if (!pipe) return;
    // The dye is a ping-pong, so the key has to name the half that is bound:
    // a group cached under the kernel's name alone would go on measuring
    // whichever texture happened to be the read side when it was made.
    const key = `stats ${name}:${rest.map((r) => r.label).join(',')}`;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.statsArgs, ...rest]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(groups);
  }

  /*
    Lazy 32-byte motion reduction (docs/link.md, PLAN 61a-4): allocated and
    dispatched only when a caller asks for `measureMotion` or
    `measureMotionNow`. The live app's `motionReport()` (`src/engine/acts.ts`)
    sums the mirror `ReadGate` already lands, with no second readback; these
    two methods give the solver itself exact full-grid readings on demand.
  */
  private motionArgs: GPUBuffer | null = null;
  private motionPartials: GPUBuffer | null = null;
  private motionResult: GPUBuffer | null = null;
  private motionRing: ReadbackRing | null = null;
  private readonly motionArgsData = new ArrayBuffer(16);
  private readonly motionArgsF = new Float32Array(this.motionArgsData);
  private readonly motionArgsU = new Uint32Array(this.motionArgsData);
  private readonly motionScale = new Float64Array(4);
  private readonly motionTileGroups = new Map<GPUTexture, GPUBindGroup>();
  private motionFoldGroup: GPUBindGroup | null = null;
  private motionView: Float32Array | null = null;
  private readonly motionOut: PlateMotion = { speed: 0, turning: 0, driftX: 0, driftY: 0 };
  private motionHas = false;
  private motionAsked = -1;
  private motionTaken = -1;
  private motionEpoch = -1;

  private motionPerUnit(): number {
    return this.lastMagnetSeconds > 0 ? this.lastDisp / this.lastMagnetSeconds : 0;
  }

  private ensureMotion(): ReadbackRing {
    if (!this.motionRing) {
      this.motionArgs = this.disposer.track(this.device.createBuffer({ label: 'motion args', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      this.motionPartials = this.disposer.track(this.device.createBuffer({ label: 'motion partials', size: STATS_GROUPS * 2 * 16, usage: GPUBufferUsage.STORAGE }));
      this.motionResult = this.disposer.track(this.device.createBuffer({ label: 'motion result', size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
      this.motionRing = new ReadbackRing(this.device, this.disposer, 32, 2, 'motion');
    }
    return this.motionRing;
  }

  private writeMotionArgs(): void {
    this.motionArgsF[0] = this.N;
    this.motionArgsU[1] = STATS_GROUPS;
    this.motionArgsF[2] = this.thinLive ? 1 : 0;
    this.motionArgsF[3] = 0;
    this.device.queue.writeBuffer(this.motionArgs!, 0, this.motionArgsData);
  }

  private runMotion(pass: GPUComputePassEncoder): boolean {
    const tilesPipe = this.pipelines.computePipeline('motionTiles', MOTION_KERNELS.motionTiles);
    const foldPipe = this.pipelines.computePipeline('motionFold', MOTION_KERNELS.motionFold);
    if (!tilesPipe || !foldPipe) return false;
    const dye = this.dye.read;
    let tileGroup = this.motionTileGroups.get(dye);
    if (!tileGroup) {
      tileGroup = bindGroup(this.device, tilesPipe, [this.motionArgs!, dye, this.velForced, this.motionPartials!]);
      this.motionTileGroups.set(dye, tileGroup);
    }
    if (!this.motionFoldGroup) {
      this.motionFoldGroup = bindGroup(this.device, foldPipe, [this.motionArgs!, this.motionPartials!, this.motionResult!]);
    }
    pass.setPipeline(tilesPipe);
    pass.setBindGroup(0, tileGroup);
    pass.dispatchWorkgroups(STATS_GROUPS);
    pass.setPipeline(foldPipe);
    pass.setBindGroup(0, this.motionFoldGroup);
    pass.dispatchWorkgroups(1);
    return true;
  }

  /**
   * Measure the plate's speed, turning and dye-weighted drift without stalling,
   * in `docs/link.md`'s units. Starts a 32-byte read when the field has moved
   * since the last ask and returns the last reading that landed (reused in
   * place, null before the first).
   */
  measureMotion(): PlateMotion | null {
    const ring = this.ensureMotion();
    const ep = readbackEpoch();
    if (this.motionEpoch !== ep) { this.motionEpoch = ep; this.motionAsked = -1; }
    if (ring.hasFree && (this.reads.count !== this.motionAsked || !ring.latest)) {
      this.writeMotionArgs();
      const enc = this.device.createCommandEncoder({ label: 'measure motion' });
      const pass = enc.beginComputePass({ label: 'measure motion' });
      const ok = this.runMotion(pass);
      pass.end();
      if (ok) {
        const slot = ring.copyFrom(enc, this.motionResult!);
        this.submitRead(enc);
        if (slot) {
          this.motionScale[ring.issued % 4] = this.motionPerUnit();
          ring.collect(slot);
          this.motionAsked = this.reads.count;
        }
      }
    }
    const data = ring.latest;
    if (data && ring.landed !== this.motionTaken) {
      this.motionTaken = ring.landed;
      let src = this.motionView;
      if (!src || src.buffer !== data) {
        src = new Float32Array(data);
        this.motionView = src;
      }
      motionFromSums(src, this.motionScale[ring.landed % 4], this.motionOut);
      this.motionHas = true;
    }
    return this.motionHas ? this.motionOut : null;
  }

  /**
   * The same motion measurement, waiting for the GPU. For checks, not the
   * show: reads the plate as it stands now without disturbing `measureMotion`'s
   * ring state.
   */
  async measureMotionNow(): Promise<PlateMotion> {
    this.ensureMotion();
    this.writeMotionArgs();
    const perUnit = this.motionPerUnit();
    const out = this.device.createBuffer({ label: 'motion now', size: 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'measure motion now' });
    const pass = enc.beginComputePass({ label: 'measure motion now' });
    const ok = this.runMotion(pass);
    pass.end();
    if (!ok) {
      out.destroy();
      return { speed: 0, turning: 0, driftX: 0, driftY: 0 };
    }
    enc.copyBufferToBuffer(this.motionResult!, 0, out, 0, 32);
    this.submitRead(enc);
    await out.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(out.getMappedRange().slice(0));
    out.unmap();
    out.destroy();
    return motionFromSums(f, perUnit);
  }

  /**
   * The fields as the CPU last saw them. WebGPU cannot read a texture back
   * without waiting for the queue, and the callers of this — carrying the
   * plate across a resolution change, and detaching — would rather have the
   * frame-old copy the ring already holds than stall the show for a fresh
   * one. Call `readbackAsync` first if the age matters.
   *
   * It takes what has landed and asks for nothing (PLAN 13-native-9e-5). It
   * used to start a read of its own first, and its one caller, the plate
   * being carried off a solver that is disposed of in the same call, could
   * never have that read: the ring's two buffers were destroyed a few lines
   * on with their maps still waiting. That cost two downsamples and two
   * 590 KB copies at every grid move for nothing, and it was the engine's own
   * way into the fault in Dawn's Node binding that ended the Mac app's helper
   * with exit 11 (a buffer destroyed while its map waits, 13-native-9e): in
   * 240 frames with nine grid moves the helper let go of 14 such buffers,
   * every one of them here, and now lets go of none (`npm run mapsheld`).
   */
  readback(): { dye: Float32Array; vel: Float32Array } {
    this.takeRead();
    return { dye: this.rbDye, vel: this.rbVel };
  }

  /**
   * Read a field straight out, waiting for the GPU. For checks, not the show.
   *
   * By default (`grid = 'logical'`) downsamples the N×N solver texture to the
   * logical L×L grid (`192²` in the app, matching `rbDyeView` and `rbVelView`).
   * Pass `'gpu'` to read the full N×N GPU texture without downsampling (PLAN 38w-26).
   */
  async readField(
    which: 'dye' | 'vel' | 'grain' | 'oilDye' | 'species' | 'mix' | 'liquids0' | 'liquids1' | 'solvent' | 'cloud' | 'garden',
    grid: 'logical' | 'gpu' = 'logical',
  ): Promise<Float32Array> {
    const src = which === 'dye' ? this.dye.read : which === 'vel' ? this.velForced : which === 'oilDye' ? this.oilDye?.read
      : which === 'mix' ? (this.mixLive ? this.mix?.read : this.blank('rgba'))
      : which === 'liquids0' ? (this.liquidsLive ? this.liquids0.read : this.blank('rgba'))
      : which === 'liquids1' ? (this.liquidsLive ? this.liquids1.read : this.blank('rgba'))
      : which === 'species' ? (this.speciesLive ? this.species?.read : this.blank('rgba'))
      // The ouzo's solvent (ethanol, oil dissolved, oil as droplets: wgsl/fluid/ouzo.ts) and what the plate is handed for the species, PLAN 48s.
      : which === 'solvent' ? (this.solventLive ? this.solvent?.read : this.blank('rgba'))
      : which === 'cloud' ? (this.fields.species ?? this.blank('rgba'))
      // The garden's metal, silicate and precipitate (wgsl/fluid/garden.ts), PLAN 48t.
      : which === 'garden' ? (this.gardenLive ? this.garden?.read : this.blank('rgba')) : this.grain?.read;
    if (!src) throw new Error(`no ${which} field`);
    if (grid === 'gpu') {
      // Inactive optional fields alias the 1×1 blank texture (no COPY_SRC); return zeroed N×N on the CPU.
      if (src.width === 1 && this.N !== 1) return new Float32Array(this.N * this.N * 4);
      return (await this.readTextureRgba(src, `read ${which} gpu`)).data;
    }
    this.simF[0] = this.N; this.simF[1] = this.L;
    this.simWrite();
    const enc = this.device.createCommandEncoder({ label: 'read field' });
    const pass = enc.beginComputePass();
    this.run(pass, 'downsample', this.readTarget, [src], this.arg4('none', 0), this.L);
    pass.end();
    const row = this.rbRow;
    const buf = this.device.createBuffer({ size: row * this.L, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: this.readTarget }, { buffer: buf, bytesPerRow: row }, [this.L, this.L]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const padded = new Float32Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    const out = new Float32Array(this.L * this.L * 4);
    const stride = row / 4;
    for (let y = 0; y < this.L; y++) out.set(padded.subarray(y * stride, y * stride + this.L * 4), y * this.L * 4);
    return out;
  }

  /** Free-surface / oil-layer height h in metres, read back whole (r32float), for checks. */
  async readSurfaceHeight(): Promise<{ n: number; data: Float32Array } | null> {
    if (!this.device) return null;
    const sh = this.surfaceHeight;
    if (!sh) return { n: this.N, data: new Float32Array(this.N * this.N) };
    const n = sh.n;
    const row = Math.ceil((n * 4) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read surface height', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read surface height' });
    enc.copyTextureToBuffer({ texture: sh.field }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    const out = new Float32Array(n * n);
    const stride = row / 4;
    for (let y = 0; y < n; y++) out.set(all.subarray(y * stride, y * stride + n), y * n);
    buf.unmap();
    buf.destroy();
    return { n, data: out };
  }

  /** Seed an explicit height profile h (in metres, N x N) and optional liquid properties. For checks. */
  setSurfaceHeight(data: Float32Array, props?: SurfaceProps): void {
    this.ensureSurfaceHeight().setFromHost(data, props);
  }

  /** Toggle lubrication levelling on/off (default true) for lab check controls. */
  setSurfaceLevelling(on: boolean): void {
    this.ensureSurfaceHeight().levellingEnabled = on;
  }
}
