/**
 * Faraday waves on the plate (PLAN 48f): the dish shaken up and down, and the
 * standing pattern its liquid grows, stepped with the plate and drawn by it
 * (wgsl/plateFaraday.ts).
 *
 * What was asked (the owner, 2026-11-21): "anything that can be impacted by
 * the music itself. Like the standing-wave patterns for example." A real
 * dish of water on a speaker playing the music makes exactly that: past a
 * threshold the shaking stands up as a lattice of waves at half its
 * frequency, cells big under a bass note and fine under a high one, growing
 * over a second as the note swells and settling as it dies.
 *
 * The rule the music keeps (CLAUDE.md, *Physics writes, rendering reads*):
 * the sound reaches this only through a cord on Shake, the dish's
 * acceleration, which the patch bay folds into the settings like any other.
 * Nothing here hears the music; the solver's step takes the acceleration
 * and the drive's frequency and nothing else, and the pattern, its scale and
 * whether it is there at all are the liquid's (src/lib/faraday.ts,
 * wgsl/faraday.ts).
 *
 * Off (Shaker at 0 Hz, every look until a performer turns it on) nothing
 * here is made or run; turned off, it goes, and the next time the water is
 * still.
 */
import { PipelineCache, bindGroup, Disposer, type Prep } from './kit';
import { FARADAY_KERNELS, FARADAY_N, type FaradayKernel } from './wgsl/faraday';
import { WalkerPlate } from './walkers';
import { PLATE_METRES, VEL } from './fluid/constants';
import {
  FARADAY_DEPTH, FARADAY_G, FARADAY_HZ_MAX, FARADAY_HZ_MIN, FARADAY_ROCK_MAX, FARADAY_SHAKE_MAX, FARADAY_WATER, type FaradayBath,
  faradayCapillaryShare, faradayCubicScale, faradayDetuneNL, faradayFloorFriction, faradayGrowth, faradayK, faradayStreamingGamma,
} from '../lib/faraday';
import { WALKER_BATH, WALKER_LENS_TYPE } from '../lib/walkers';
import type { Opening } from './opening';

export { FARADAY_N };

/** The dish's own disturbances, m/√s: what a pattern grows from (wgsl/faraday.ts). */
export const FARADAY_NOISE = 1e-7;
/** The longest substep, seconds: two a frame at 60. */
export const FARADAY_SUBSTEP = 1 / 120;
/** At most this many a step: a slow frame steps longer substeps, not more of them. */
export const FARADAY_SUBSTEPS = 4;

let nextPlateId = 1;

/** What a step needs of the settings: the front plate's only (one dish on the speaker). */
export interface FaradayStepParams {
  /** Shake: the dish's peak acceleration, in g. */
  faraday?: number;
  /** Shaker: the drive's frequency, Hz; 0 is no shaker. */
  faradayHz?: number;
  /** Second Tone: optional second drive frequency, Hz (PLAN 48f-5; 0 is off). */
  faradayHz2?: number;
  /** Second Shake: peak acceleration of the second tone, in g (PLAN 48f-5). */
  faraday2?: number;
  /** Rock: how far the strobe slips from the wave's own frequency, Hz; 0 holds the pattern at its crest. */
  faradayRock?: number;
}

const NO_FARADAY: FaradayStepParams = Object.freeze({});
/* One object, refilled: besideStep spreads it into the step's params at once, so no frame keeps it. */
const SHAKEN: FaradayStepParams = { faraday: 0, faradayHz: 0, faradayHz2: 0, faraday2: 0, faradayRock: 0 };

export function faradayStep(s: FaradayStepParams, layer: number): FaradayStepParams {
  if (layer > 0 || !((s.faradayHz ?? 0) > 0)) return NO_FARADAY;
  SHAKEN.faraday = s.faraday ?? 0;
  SHAKEN.faradayHz = s.faradayHz;
  SHAKEN.faradayHz2 = s.faradayHz2 ?? 0;
  SHAKEN.faraday2 = s.faraday2 ?? 0;
  SHAKEN.faradayRock = s.faradayRock ?? 0;
  return SHAKEN;
}

/** The drive's frequency the step uses: the setting held to the range the grid resolves. */
export function faradayHzOf(hz: number | undefined): number {
  const h = Number.isFinite(hz) ? (hz as number) : 0;
  return Math.max(FARADAY_HZ_MIN, Math.min(FARADAY_HZ_MAX, h));
}

/**
 * The standing wave on an n × n grid over the plate, metres: `h` its
 * amplitude (the envelope the solver steps), `eta` the surface as the strobe
 * catches it (h cos φ), which is what the plate draws.
 */
export interface FaradayField {
  /** The wave's amplitude; null with cornstarch in the dish, which has no wave (cornstarchPlate.ts). */
  h: GPUBuffer | null;
  eta: GPUBuffer;
  n: number;
}

/*
  The waves' own VKM (2001) mean flow (wgsl/faraday.ts): the share of its
  progressive part, the term that keeps a grown pattern's defects moving.
*/
const FARADAY_PROG_MUL = 1.0;

/* Where the cubic sits in a slot's pass list (the constructor's order). */
const CUBIC_PASS = 14;
/* Where the wave's own step forward sits: walking drops go in just before it. */
const ADVANCE_PASS = 17;

/** A shaken dish kept over a grid move (`FaradayPlate.keep`): its wave, the strobe's place, and the walking drops if it holds any. */
export interface FaradayCarry { readonly wave: readonly GPUBuffer[]; readonly drops: GPUBuffer | null; readonly phase: number; readonly seed: number; destroy(): void }

export class FaradayPlate {
  readonly id = nextPlateId++;
  private readonly disposer = new Disposer();
  private readonly spec: GPUBuffer;
  private readonly z: GPUBuffer;
  private readonly uv: GPUBuffer;
  private readonly zq: GPUBuffer;
  /* The waves' push on the liquid, packed (Fx + i Fy), and the flow it makes (Ux + i Uy), m/s. */
  private readonly zf: GPUBuffer;
  private readonly zu: GPUBuffer;
  /* No plate flow: a texel of nought, for a dish stepped on its own (the lab's checks). */
  private readonly still: GPUTexture;
  /* The flow the cubic's groups were built over: rebuilt when the plate hands it another (fields.ts ride). */
  private vel: GPUTexture | null = null;
  private readonly cubicPipe: GPUComputePipeline;
  /** The cubic's stiffness gauge: largest |Z|², |∇Z|², and triad field of the substep, as float bits. */
  private readonly stiff: GPUBuffer;
  readonly field: FaradayField & { h: GPUBuffer };
  readonly meanFlow: { readonly zu: GPUBuffer; readonly n: number; readonly id: number };
  /** One uniform buffer a substep slot, so each substep's seed is its own (writes land before the encoder runs). */
  private readonly uni: GPUBuffer[] = [];
  /* Each substep slot's eighteen passes, their bind groups built once (one uniform buffer a slot); the cubic's are rebuilt on a new plate flow. */
  private readonly passes: { pipe: GPUComputePipeline; group: GPUBindGroup; x: number; y: number }[][] = [];
  private readonly args = new Float32Array(32);
  /* The strobe's slip, radians, carried across steps so a rock never jumps (wrapped at a turn). */
  private phase = 0;
  /* What the drives' frequencies set, worked out again only when they change (faradayK is a bisection). */
  private hz = -1;
  private kc = 0;
  /* The k the cubic's scale was worked out at: the ring's, or with a Second Tone the two rings' geometric mean (48f-5). */
  private kw = -1;
  private hz2 = -1;
  private k2 = 0;
  private dual = false;
  private seed = 1;
  /* The liquid in the dish: water, or the silicone oil that walking drops are kept on. */
  private bath: FaradayBath = FARADAY_WATER;
  private walkers: WalkerPlate | null = null;
  /** The walking drops (gpu/walkers.ts), or null with Physics Lens 6 off. */
  get drops(): GPUBuffer | null { return this.walkers?.drops ?? null; }

  /** The kernels, for the show to build before it opens (gpu/prepare.ts): ahead when the look opens with the shaker on. */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'faraday');
    return [
      ...Object.entries(FARADAY_KERNELS).map(([k, code]) => cache.computePrep(k, code, !open.faraday)),
      ...WalkerPlate.prepare(device, !open.faraday || open.physicsLens !== WALKER_LENS_TYPE),
    ];
  }

  /*
    `dishMetres` is the solver's field width (FluidCore.dishMetres, PLAN
    58-2): the waves are solved in metres over the same field the flow is,
    so the field's width and the flow's metres a unit are the dish, not the
    0.2 m plate they were until 58-2b. The faraday caustic reads the same
    width from the solver's fields entry (plate.ts).
  */
  constructor(private readonly device: GPUDevice, private readonly dishMetres = PLATE_METRES) {
    const n = FARADAY_N;
    const store = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
    this.spec = this.disposer.track(device.createBuffer({ label: 'faraday spectrum', size: n * n * 8, usage: store }));
    this.z = this.disposer.track(device.createBuffer({ label: 'faraday work', size: n * n * 8, usage: store }));
    this.uv = this.disposer.track(device.createBuffer({ label: 'faraday complex envelope', size: n * n * 8, usage: store }));
    this.zq = this.disposer.track(device.createBuffer({ label: 'faraday triad', size: n * n * 8, usage: store }));
    this.zf = this.disposer.track(device.createBuffer({ label: 'faraday push', size: n * n * 8, usage: store }));
    this.zu = this.disposer.track(device.createBuffer({ label: 'faraday mean flow', size: n * n * 8, usage: store }));
    const h = this.disposer.track(device.createBuffer({ label: 'faraday height', size: n * n * 4, usage: store }));
    const eta = this.disposer.track(device.createBuffer({ label: 'faraday surface', size: n * n * 4, usage: store }));
    this.stiff = this.disposer.track(device.createBuffer({ label: 'faraday stiffness', size: 16, usage: store }));
    this.still = this.disposer.track(device.createTexture({ label: 'faraday still', size: [1, 1], format: VEL, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }));
    this.field = { h, eta, n };
    this.meanFlow = { zu: this.zu, n, id: this.id };
    for (let s = 0; s < FARADAY_SUBSTEPS; s++) {
      this.uni.push(this.disposer.track(device.createBuffer({ label: `faraday args ${s}`, size: 128, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })));
    }
    const cfg = (label: string, axis: number, sign: number) => {
      const b = this.disposer.track(device.createBuffer({ label: `faraday fft ${label}`, size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      device.queue.writeBuffer(b, 0, new Float32Array([axis, sign, 0, 0]));
      return b;
    };
    const rowF = cfg('rows forward', 0, -1), colF = cfg('cols forward', 1, -1), rowB = cfg('rows back', 0, 1), colB = cfg('cols back', 1, 1);
    const cache = PipelineCache.for(device, 'faraday');
    const pipe = (k: FaradayKernel): GPUComputePipeline => {
      const p = cache.computePipeline(k, FARADAY_KERNELS[k]);
      if (!p) throw new Error(`faraday pipeline ${k} failed to build`);
      return p;
    };
    const fft = pipe('faradayFft'), height = pipe('faradayHeight'), triad = pipe('faradayTriad'), force = pipe('faradayForce'), stream = pipe('faradayStream');
    const advance = pipe('faradayAdvance');
    this.cubicPipe = pipe('faradayCubic');
    const flat = Math.ceil((n * n) / 64);
    const at = (p: GPUComputePipeline, res: (GPUBuffer | GPUTexture)[], x: number, y = 1) => ({ pipe: p, group: bindGroup(device, p, res), x, y });
    for (const uni of this.uni) {
      this.passes.push([
        at(fft, [uni, rowB, this.z], n), at(fft, [uni, colB, this.z], n),
        at(height, [uni, this.z, h, this.stiff, eta, this.uv, this.zq], flat),
        at(force, [uni, this.uv, this.zf], n / 8, n / 8),
        at(fft, [uni, rowF, this.zf], n), at(fft, [uni, colF, this.zf], n),
        at(stream, [uni, this.zf, this.zu], flat),
        at(fft, [uni, rowB, this.zu], n), at(fft, [uni, colB, this.zu], n),
        at(fft, [uni, rowF, this.zq], n), at(fft, [uni, colF, this.zq], n),
        at(triad, [uni, this.zq], flat),
        at(fft, [uni, rowB, this.zq], n), at(fft, [uni, colB, this.zq], n),
        at(this.cubicPipe, [uni, this.uv, this.z, this.stiff, this.zu, this.still, this.zq], n / 8, n / 8),
        at(fft, [uni, rowF, this.z], n), at(fft, [uni, colF, this.z], n),
        at(advance, [uni, this.z, this.spec, this.stiff], flat),
      ]);
    }
  }

  /* The cubic's groups over the plate's flow `vel` (or none): built again only when the plate hands another texture. */
  private bindFlow(vel: GPUTexture | null): void {
    if (vel === this.vel) return;
    this.vel = vel;
    const n = FARADAY_N;
    for (let s = 0; s < this.uni.length; s++) {
      const list = this.passes[s];
      list[CUBIC_PASS] = {
        pipe: this.cubicPipe,
        group: bindGroup(this.device, this.cubicPipe, [this.uni[s], this.uv, this.z, this.stiff, this.zu, vel ?? this.still, this.zq]),
        x: n / 8, y: n / 8,
      };
    }
  }

  /*
    The dish with walking drops on it, or without (PLAN 34a-22-pilotwave). With
    them the liquid is the experiments' silicone oil: on water the threshold
    at 32 Hz is 0.085 g, a tenth of what it takes to lift a drop off the
    surface at all, so a real one drowns before it can walk. What is standing
    when the liquid changes rings on in the new one.
  */
  private hold(walking: boolean): void {
    if (walking === !!this.walkers) return;
    this.walkers?.dispose();
    this.walkers = walking
      ? new WalkerPlate(this.device, { uni: this.uni, uv: this.uv, z: this.z, zu: this.zu, still: this.still, n: FARADAY_N, metres: this.dishMetres })
      : null;
    this.bath = walking ? WALKER_BATH : FARADAY_WATER;
    this.hz = this.hz2 = this.kw = -1;
  }

  /**
   * One step of `seconds` on `enc`: the dish shaken at `shakeG` (its peak
   * acceleration in g, the Shake setting) and `hz` (the Shaker setting), the
   * strobe slipped `rock` Hz (the Rock setting), and the pattern carried by
   * the plate's flow `vel` (the solver's velocity texture, none for a dish
   * on its own), whose unit moves the dye `travel` of the plate's width a
   * step of `seconds` (lib/detailFlow.ts stepDisplacement). `coupled` tells
   * the cubic when the plate flow already includes this dish's `zu`, and
   * `walking` puts drops on it (Physics Lens 6, gpu/walkers.ts).
   */
  step(
    enc: GPUCommandEncoder,
    seconds: number,
    shakeG: number,
    hz: number,
    rock = 0,
    vel: GPUTexture | null = null,
    travel = 0,
    shakeG2 = 0,
    hz2 = 0,
    coupled = false,
    walking = false,
  ): void {
    const total = Math.max(0, Math.min(0.1, Number.isFinite(seconds) ? seconds : 0));
    if (!(total > 0)) return;
    this.hold(walking);
    this.bindFlow(vel);
    const { nu, surface } = this.bath;
    const subs = Math.max(1, Math.min(FARADAY_SUBSTEPS, Math.ceil(total / FARADAY_SUBSTEP)));
    const dt = total / subs;
    const a = this.args;
    const f = faradayHzOf(hz);
    const accel = FARADAY_G * Math.max(0, Math.min(FARADAY_SHAKE_MAX, Number.isFinite(shakeG) ? shakeG : 0));
    if (f !== this.hz) {
      this.hz = f;
      this.kc = faradayK(f, FARADAY_DEPTH, surface);
      a[11] = faradayCapillaryShare(this.kc, surface);
      a[17] = faradayStreamingGamma(this.kc, FARADAY_DEPTH, nu, surface);
      a[18] = faradayFloorFriction(FARADAY_DEPTH, nu);
      a[29] = faradayDetuneNL(this.kc, FARADAY_DEPTH, surface);
    }
    /*
      The Second Tone (48f-5). Its drive, its ring k_2, the two rings' blend
      w12 and the Lifshitz–Petrich triad coupling g2 are 48f-5's, unchanged,
      save that the cubic's scale at the rings' geometric k is 48f-2's derived
      one (faradayCubicScale) where 48f-5 had the old fitted FARADAY_S0 (gone
      with 48f-2). With a second tone the kernels step the dish's real
      amplitude as 48f-5 was built (wgsl/faraday.ts "the Second Tone"): the
      complex amplitude Z is one drive's frame, and a ring pumped at the
      other frequency turns in it, so the two tones on one Z is its own work
      (PLAN 48f-5b), not a merge's.
    */
    const kc = this.kc;
    let w12 = 0;
    let kw = kc;
    const dualOn = Number.isFinite(hz2) && hz2 > 0 && Number.isFinite(shakeG2) && shakeG2 > 0;
    if (dualOn) {
      const f2 = faradayHzOf(hz2);
      if (f2 !== this.hz2) {
        this.hz2 = f2;
        this.k2 = faradayK(f2, FARADAY_DEPTH, surface);
      }
      const a2 = FARADAY_G * Math.max(0, Math.min(FARADAY_SHAKE_MAX, shakeG2));
      const k2 = this.k2;
      const l1 = Math.max(0, faradayGrowth(kc, accel, f, FARADAY_DEPTH, nu, surface));
      const l2 = Math.max(0, faradayGrowth(k2, a2, f2, FARADAY_DEPTH, nu, surface));
      const sep = 1 - Math.exp(-(((k2 - kc) / (0.15 * Math.sqrt(kc * k2))) ** 2));
      const lGeom = Math.sqrt(l1 * l2);
      w12 = sep * (l1 + l2 > 0 ? (2 * lGeom) / (l1 + l2) : 0);
      if (w12 > 0) kw = Math.sqrt(kc * k2);
      a[20] = a2; a[21] = f2; a[22] = 1.05 * sep * Math.sqrt(faradayCubicScale(Math.sqrt(kc * k2), FARADAY_DEPTH, nu, surface) * lGeom); a[23] = w12;
      a[24] = kc; a[25] = k2; a[26] = lGeom; a[27] = 0;
      this.dual = true;
    } else if (this.dual) {
      a.fill(0, 20, 28);
      this.dual = false;
    }
    if (kw !== this.kw) {
      this.kw = kw;
      a[10] = faradayCubicScale(kw, FARADAY_DEPTH, nu, surface);
    }
    const n = FARADAY_N;
    a[0] = n; a[1] = this.dishMetres; a[2] = dt; a[3] = Math.log2(n);
    a[4] = accel;
    a[5] = f; a[6] = FARADAY_DEPTH; a[7] = nu; a[8] = FARADAY_G; a[9] = surface;
    a[12] = kw; a[13] = FARADAY_NOISE; a[15] = coupled && vel ? 1 : 0;
    // The plate's flow in m/s a unit: what it moves the dye a step, over the step's seconds.
    a[16] = vel && Number.isFinite(travel) && travel > 0 ? (travel * this.dishMetres) / total : 0;
    a[28] = FARADAY_PROG_MUL;
    const slip = 2 * Math.PI * Math.max(-FARADAY_ROCK_MAX, Math.min(FARADAY_ROCK_MAX, Number.isFinite(rock) ? rock : 0));
    // The wave's second-order tuning, on the walking drops' oil alone (wgsl/faraday.ts): every other dish is stepped as it was.
    a[27] = this.walkers && !dualOn ? 1 : 0;
    this.walkers?.ready(f, accel, kc, FARADAY_DEPTH, vel);
    const pass = enc.beginComputePass({ label: 'faraday' });
    for (let s = 0; s < subs; s++) {
      // A 24-bit linear congruence in 32-bit integers: in doubles its product passes 2^53 and the sequence falls into a short cycle.
      this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0xffffff;
      a[14] = this.seed;
      this.phase = (this.phase + slip * dt) % (2 * Math.PI);
      a[19] = Math.cos(this.phase);
      a[30] = Math.sin(this.phase);
      this.device.queue.writeBuffer(this.uni[s], 0, a);
      const list = this.passes[s];
      for (let i = 0; i < list.length; i++) {
        if (i === ADVANCE_PASS) this.walkers?.run(pass, s);
        const p = list[i];
        pass.setPipeline(p.pipe);
        pass.setBindGroup(0, p.group);
        pass.dispatchWorkgroups(p.x, p.y);
      }
    }
    pass.end();
  }

  /* What holds the wave from one step to the next, and what is drawn or carried before the next one works the rest out again. */
  private get waves(): GPUBuffer[] { return [this.spec, this.z, this.zu, this.field.h, this.field.eta]; }

  /*
    The dish kept over a grid move (PLAN 34a-22-pilotwave). Its own grid is the
    same whatever the plate's is, so the wave is copied, not resampled. Before
    this the new solver made a still dish, and a pattern that had taken twenty
    seconds to stand was gone, and the walking drops would have been back at
    their first places, whenever the picture's size moved the grid.
  */
  keep(enc: GPUCommandEncoder): FaradayCarry {
    const copy = (b: GPUBuffer): GPUBuffer => {
      const c = this.device.createBuffer({ label: 'kept faraday', size: b.size, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
      enc.copyBufferToBuffer(b, 0, c, 0, b.size);
      return c;
    };
    const wave = this.waves.map(copy), drops = this.walkers ? copy(this.walkers.drops) : null;
    return { wave, drops, phase: this.phase, seed: this.seed, destroy: () => { for (const b of wave) b.destroy(); drops?.destroy(); } };
  }

  /** Lay a kept dish on this one, which has not stepped yet. */
  take(enc: GPUCommandEncoder, c: FaradayCarry): void {
    this.waves.forEach((b, i) => enc.copyBufferToBuffer(c.wave[i], 0, b, 0, b.size));
    this.phase = c.phase; this.seed = c.seed;
    this.hold(!!c.drops);
    if (c.drops && this.walkers) enc.copyBufferToBuffer(c.drops, 0, this.walkers.drops, 0, c.drops.size);
  }

  /** Still water again (the plate's wipe). */
  reset(enc?: GPUCommandEncoder): void {
    const e = enc ?? this.device.createCommandEncoder({ label: 'faraday reset' });
    e.clearBuffer(this.spec); e.clearBuffer(this.z); e.clearBuffer(this.uv); e.clearBuffer(this.zq);
    e.clearBuffer(this.field.h); e.clearBuffer(this.field.eta); e.clearBuffer(this.stiff);
    e.clearBuffer(this.zf); e.clearBuffer(this.zu);
    this.phase = 0;
    this.walkers?.lay();
    if (!enc) this.device.queue.submit([e.finish()]);
  }

  dispose(): void {
    this.walkers?.dispose();
    this.disposer.dispose();
  }
}
