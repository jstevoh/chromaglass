/**
 * Free-surface and oil-layer height field `h` on the solver grid (PLAN 31s-1).
 *
 * Each active step:
 *   1. Advects `h` conservatively in flux form (MUSCL + minmod) so total mass is kept.
 *   2. Levels `h` by the thin-film lubrication equation:
 *        dh/dt = div( h^3 / (3 mu) grad(p) ),   p = -sigma lap(h) + rho g h
 *      via semi-implicit Backward Euler solved with coupled 2x2 Red-Black multigrid
 *      V-cycles and finished with an exact face flux-divergence update.
 *   3. Seeds `h` where oil is poured (`mix.r`), defaulting to Sunflower oil's
 *      real viscosity, interfacial tension and density (`bottles.ts`).
 */

import { DEFAULT_LIQUID_TYPES } from '../bottles';
import { PLATE_METRES, R32, THIN_GAP_THICKNESS, thinGapViscosity } from './fluid/constants';
import { Disposer, PipelineCache, type Prep } from './kit';
import { groupOf } from './groupCache';
import type { Opening } from './opening';
import { SURFACE_KERNELS, type SurfaceKernel } from './wgsl/surfaceHeight';
import type { MixBox } from './fluid/mixBox';
import { ONE_PASS_N } from './wgsl/thinCoarse';
import { SURFACE_TAIL_LEVELS } from './wgsl/surfaceTail';

const WG = 8;
const V_CYCLES = 2;
const SWEEPS = 1;
const COARSE_SWEEPS = 16;
/** Oil seed thickness in metres: fits the 2 mm dish while forming the ~1.9 mm capillary meniscus. */
export const SURFACE_OIL_SEED_METRES = 0.0015;

/**
 * The kernels `step` runs, which it waits for behind the show rather than
 * have the opening build them (`SurfaceHeight.prepare` says why): every
 * kernel but the seed, the clear and the host's set.
 */
const STEP_BUILDS = (Object.keys(SURFACE_KERNELS) as SurfaceKernel[])
  .filter((k) => k !== 'surfaceSeedMix' && k !== 'surfaceClear' && k !== 'surfaceSetBuf')
  .map((k) => [k, SURFACE_KERNELS[k]] as const);

const OIL_BOTTLE = DEFAULT_LIQUID_TYPES.find((b) => b.id === 'oil');
export const DEFAULT_OIL_MU = (OIL_BOTTLE?.behaviour?.viscosity ?? 49) * 1e-3;
export const DEFAULT_OIL_SIGMA = (OIL_BOTTLE?.behaviour?.tension ?? 33) * 1e-3;
export const DEFAULT_OIL_RHO = (OIL_BOTTLE?.behaviour?.density ?? 0.92) * 1e3;
export const DEFAULT_WATER_SIGMA = 0.072;
export const DEFAULT_WATER_RHO = 1000;

export interface SurfaceProps {
  oilMu?: number;
  oilSigma?: number;
  oilRho?: number;
  waterMu?: number;
  waterSigma?: number;
  waterRho?: number;
}

interface Level {
  n: number;
  state: GPUBuffer;
  prop: GPUBuffer;
}

export class SurfaceHeight {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  /** The height field texture (`r32float`), in metres, exposed read-only to the plate. */
  readonly field: GPUTexture;
  /** Advected height `h` in metres as a scalar `f32` pair (4 B/cell instead of `vec4f`, PLAN 52-13a-2), keeping `levels[0].state.y` undisturbed as warm-start `p`. */
  private readonly hState: GPUBuffer;
  private readonly scratchH: GPUBuffer;
  /** Each cell's east and north Courant number, kept by the step's first advect substep for the rest (surfaceAdvectOn, PLAN 52-13a-1). */
  private readonly faces: GPUBuffer;
  private readonly levels: Level[] = [];
  /** The index of the first level the levelling runs in one pass (wgsl/surfaceTail.ts, PLAN H2c-1), or -1; and its two uniforms, coarsen and cycle. */
  private readonly tailLevel: number = -1;
  private tailU: [GPUBuffer, GPUBuffer] | null = null;
  /** The levelling's coarse levels in one pass; false runs them level by level, for `npm run onepass` only. */
  onePass = true;
  private readonly stepUni: GPUBuffer[] = [];
  private uniIdx = 0;
  private readonly dummyF32: GPUBuffer;
  private readonly defaultSub: GPUBuffer;
  private staging: GPUBuffer | null = null;
  private readonly paramsData = new ArrayBuffer(64);
  private readonly paramsU32 = new Uint32Array(this.paramsData);
  private readonly paramsF32 = new Float32Array(this.paramsData);
  private disposed = false;

  /** Live liquid properties (SI: Pa·s, N/m, kg/m³), updated when a bottle pours oil. */
  oilMu = DEFAULT_OIL_MU;
  oilSigma = DEFAULT_OIL_SIGMA;
  oilRho = DEFAULT_OIL_RHO;
  waterSigma = DEFAULT_WATER_SIGMA;
  waterRho = DEFAULT_WATER_RHO;
  waterMuOverride: number | null = null;
  /** True once oil is poured or a height profile is seeded cleanly. */
  live = false;
  /** Check-skeptic control: false turns lubrication levelling off after advection. */
  levellingEnabled = true;
  /** True while the surface is the mix's oil at the seed height (laid whole, or poured onto an empty surface) and nothing has shaped it since: `lay`. */
  private laid = false;

  /**
   * The height field's kernels: of a look that opens on its own oil, the seed
   * alone is built in the opening, and the nine the step runs first among the
   * kernels behind the show.
   *
   * They were all `later` while the height field lived only on a pour. Since
   * 27f-9m a look's own oil (Classic, which is Lava Pop since 38w-1, Lava
   * Lamp, Clock Glass, Splodascope) is laid on the solver's first step
   * (`layOil`, `Opening.oil`), which seeds the field and sets it live, so the
   * first step asked for ten of these on the frame: `npm run openingtime`'s
   * per-pipeline log on main 4950fa9 (software WebGPU, 2026-12-05) read
   * surfaceSeedMix, surfaceAdvect, surfaceAdvectOn, surfacePrepLevel,
   * surfaceCoarsenProp, surfaceTail, surfaceSmooth, surfaceRestrict,
   * surfaceProlong and surfaceFluxFinish built by `createComputePipeline` from
   * `dispatch2D` / `dispatch1D` between the opening's last build and the
   * first step, after the opening list (76) was done. On a cold Mac each is
   * about a third of a second of compile (14v-10's median 0.36 s) with the
   * frame waiting on it, so about three seconds of a frozen first frame:
   * the stop `opening.ts` exists to prevent. So all ten went in the opening
   * (2026-12-05), and the opening grew by ten.
   *
   * That was the wrong half of the cure (53-12d-4). What froze the frame was
   * the step compiling them, not their being late: the first step needs the
   * surface laid (the seed), and it levels that surface only because it can.
   * `npm run openingtime -- --bar` on main 5bb1df5 (software WebGPU,
   * 2026-12-25) had Classic ask for 88 pipelines before its first step
   * against the owner's bar of 52, these ten among them. Now the seed is
   * built ahead and `step` waits for the other nine (`STEP_BUILDS`,
   * `PipelineCache.startsBuilt`), which `prepareShow` builds first behind the
   * show; until they are in, the surface is the one the oil lays (`lay`).
   * `surfaceClear` (oil taken away) and `surfaceSetBuf` (a host's own field,
   * the checks') are never asked in an opening, so they stay behind the show
   * in their turn.
   */
  static prepare(device: GPUDevice, open?: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'surfaceHeight');
    return (Object.keys(SURFACE_KERNELS) as SurfaceKernel[])
      .map((k) => cache.computePrep(k, SURFACE_KERNELS[k], !open?.oil || k !== 'surfaceSeedMix'));
  }

  /*
    `dishMetres` is the solver's field width (FluidCore.dishMetres, PLAN
    58-2): the height solve is in metres a cell, so a cell is the dish over
    n, not the 0.2 m plate over n as it was until 58-2b.
  */
  constructor(private readonly device: GPUDevice, readonly n: number, private readonly dishMetres = PLATE_METRES) {
    this.pipelines = PipelineCache.for(device, 'surfaceHeight');
    this.field = this.disposer.track(device.createTexture({
      label: 'surface height',
      size: [n, n],
      format: R32,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    }));
    const store = (label: string, size: number) => this.disposer.track(device.createBuffer({
      label,
      size: Math.max(16, size),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    }));
    this.hState = store('surface h state', n * n * 4);
    this.scratchH = store('surface scratch h', n * n * 4);
    this.faces = store('surface faces', n * n * 8);
    /*
      The first level of ONE_PASS_N or fewer cells a side holds every level
      below it as well, each after the one above, for the levelling's coarse
      levels in one dispatch (wgsl/surfaceTail.ts, PLAN H2c-1); every other
      kernel binds it whole and reads its first n² as before. The levels
      below keep their own buffers for the levelling run level by level
      (`onePass` off, `npm run onepass`).
    */
    const sizes: number[] = [];
    for (let m = n; m >= 4; m = Math.floor(m / 2)) {
      sizes.push(m);
      if (m % 2 !== 0) break;
    }
    const tail = sizes.findIndex((m) => m <= ONE_PASS_N);
    this.tailLevel = tail >= 0 && sizes.length - tail <= SURFACE_TAIL_LEVELS ? tail : -1;
    const tailCells = this.tailLevel < 0 ? 0 : sizes.slice(this.tailLevel).reduce((a, m) => a + m * m, 0);
    sizes.forEach((m, l) => {
      const cells = l === this.tailLevel ? tailCells : m * m;
      this.levels.push({ n: m, state: store(`surface state ${m}`, cells * 16), prop: store(`surface prop ${m}`, cells * 16) });
    });
    /*
      The tail's two uniforms, written once: how many levels, which job
      (coarsen the props, or a V-cycle), the sweeps, and each level's dx as
      the f32 `uni` writes for it.
    */
    if (this.tailLevel >= 0) {
      const count = sizes.length - this.tailLevel;
      this.tailU = [1, 0].map((job) => {
        const data = new Float32Array(4 + SURFACE_TAIL_LEVELS);
        data.set([count, job, SWEEPS, COARSE_SWEEPS]);
        sizes.slice(this.tailLevel).forEach((m, k) => { data[4 + k] = this.dishMetres / m; });
        const buf = this.disposer.track(device.createBuffer({ label: `surface tail ${job ? 'coarsen' : 'cycle'}`, size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
        device.queue.writeBuffer(buf, 0, data);
        return buf;
      }) as [GPUBuffer, GPUBuffer];
    }
    this.dummyF32 = store('surface dummy', 16);
    this.defaultSub = store('surface sub default', 16);
    device.queue.writeBuffer(this.defaultSub, 0, new Float32Array([1, 1, 0, 0]));
    // Allocate enough uniform slots for seed, advect, prep, coarsen, V-cycles and finish in one encoder.
    for (let k = 0; k < 48; k++) {
      this.stepUni.push(this.disposer.track(device.createBuffer({
        label: `surface uni ${k}`,
        size: 64,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })));
    }
  }

  private uni(
    n: number,
    coarseN: number,
    parity: number,
    dt: number,
    disp: number,
    gapThickness?: number,
    seedH = SURFACE_OIL_SEED_METRES,
  ): GPUBuffer {
    if (this.uniIdx >= this.stepUni.length) {
      this.stepUni.push(this.disposer.track(this.device.createBuffer({
        label: `surface uni ${this.stepUni.length}`,
        size: 64,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })));
    }
    const buf = this.stepUni[this.uniIdx++];
    const u = this.paramsU32;
    const f = this.paramsF32;
    const nuW = thinGapViscosity(gapThickness ?? THIN_GAP_THICKNESS);
    u[0] = n;
    u[1] = Math.floor(n / 2);
    u[2] = coarseN;
    u[3] = parity;
    f[4] = this.dishMetres / n;
    f[5] = dt;
    f[6] = this.oilMu;
    f[7] = this.oilSigma;
    f[8] = this.oilRho;
    f[9] = this.waterMuOverride ?? this.waterRho * nuW;
    f[10] = this.waterSigma;
    f[11] = this.waterRho;
    f[12] = disp;
    f[13] = seedH;
    f[14] = this.levellingEnabled ? 1 : 0;
    f[15] = 9.81;
    this.device.queue.writeBuffer(buf, 0, this.paramsData);
    return buf;
  }

  private dispatch2D(pass: GPUComputePassEncoder, name: SurfaceKernel, n: number, resources: (GPUBuffer | GPUTexture)[]): void {
    const pipe = this.pipelines.computePipeline(name, SURFACE_KERNELS[name]);
    if (!pipe) return;
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, resources));
    const w = Math.ceil(n / WG);
    pass.dispatchWorkgroups(w, w);
  }

  private dispatch1D(pass: GPUComputePassEncoder, name: SurfaceKernel, count: number, resources: (GPUBuffer | GPUTexture)[], indirect?: { buf: GPUBuffer; offset: number }): void {
    const pipe = this.pipelines.computePipeline(name, SURFACE_KERNELS[name]);
    if (!pipe) return;
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, resources));
    if (indirect) pass.dispatchWorkgroupsIndirect(indirect.buf, indirect.offset);
    else pass.dispatchWorkgroups(Math.ceil(count / 64));
  }

  setProps(props: SurfaceProps): void {
    if (props.oilMu !== undefined) this.oilMu = props.oilMu;
    if (props.oilSigma !== undefined) this.oilSigma = props.oilSigma;
    if (props.oilRho !== undefined) this.oilRho = props.oilRho;
    if (props.waterSigma !== undefined) this.waterSigma = props.waterSigma;
    if (props.waterRho !== undefined) this.waterRho = props.waterRho;
    if (props.waterMu !== undefined) this.waterMuOverride = props.waterMu;
  }

  clear(pass: GPUComputePassEncoder): void {
    if (this.disposed) return;
    this.uniIdx = 0;
    const u = this.uni(this.n, 0, 0, 0, 0);
    this.dispatch2D(pass, 'surfaceClear', this.n, [u, this.hState, this.levels[0].state, this.field]);
    this.live = false;
    this.laid = false;
  }

  /**
   * Seed the height from the mix's oil: `add` what a pour put down (next over
   * prev), `replace` with the plate's whole oil. `patch` (a pour's square,
   * `mixBox`) limits the seed to those cells: prev and next agree only there,
   * since the pour writes its square alone (PLAN 19ak-66i).
   */
  seedFromMix(pass: GPUComputePassEncoder, prevMix: GPUTexture, nextMix: GPUTexture, mode: 'add' | 'replace', props?: { viscosity?: number; tension?: number; density?: number }, seedH = SURFACE_OIL_SEED_METRES, patch?: MixBox): void {
    if (this.disposed) return;
    this.uniIdx = 0;
    if (props?.viscosity && props.viscosity > 0) this.oilMu = props.viscosity * 1e-3;
    if (props?.tension && props.tension > 0) this.oilSigma = props.tension * 1e-3;
    if (props?.density && props.density > 0) this.oilRho = props.density * 1e3;
    // The patch's corner rides in coarseN, which a seed never reads (surfaceSeedMix says how).
    const corner = patch ? (patch[0] | (patch[1] << 16)) >>> 0 : 0;
    const u = this.uni(this.n, corner, mode === 'add' ? 0 : 1, 0, 0, undefined, seedH);
    this.dispatch2D(pass, 'surfaceSeedMix', patch ? patch[2] : this.n, [u, prevMix, nextMix, this.hState, this.field]);
    // A pour at the oil's own seed height onto an empty surface, or onto one that is still
    // only its oil, leaves it only its oil: the seed adds the height of the oil the pour
    // put down (`lay` says what that is kept for). A carried field's `replace` does not.
    this.laid = mode === 'add' && seedH === SURFACE_OIL_SEED_METRES && (this.laid || !this.live);
    this.live = true;
  }

  /**
   * The plate's whole oil laid as the surface: what `layOil` does on a look's
   * first step, and what `step` does again each step while levelling's
   * kernels are still being built behind the show.
   *
   * A surface is `laid` while it is the mix's oil times the seed height and
   * nothing else: after this, and after pours onto an empty surface (Classic
   * and most looks pour their oil, `addMix`, and each pour's `add` seed puts
   * down the height of the oil it added, which sums to the same thing). Until
   * something else has shaped it (a carried field, a host's own, a pour at
   * another height, levelling itself) laying it again from the mix as it is
   * now gives the surface the oil would have been laid with at this moment.
   * That is what keeps the surface on its oil through the wait: the mix is
   * carried by the flow from the first step, and a surface left as first laid
   * sits where the oil was when levelling takes it up. Measured in the lab
   * (`npm run surfaceheight`, part (e), 2026-12-25): after 60 steps of flow
   * with the step waiting, a poured surface left alone was 13.8% of the
   * oil's total away from its oil; laid again each step it is on it. On a Mac
   * the wait is about a second; on a slow GPU, where nine kernels are many
   * seconds, the oil has gone somewhere by then. One difference from a
   * surface that never waited: a pour's seed only ever adds, so where a later
   * pour took oil away the first keeps its height and this lowers it with
   * the oil. In `replace` the seed reads only the second mix, so the one
   * texture is bound for both.
   */
  lay(pass: GPUComputePassEncoder, mix: GPUTexture): void {
    this.seedFromMix(pass, mix, mix, 'replace');
    this.laid = !this.disposed;
  }

  setFromHost(data: Float32Array, props?: SurfaceProps): void {
    if (this.disposed || data.length !== this.n * this.n) return;
    if (props) this.setProps(props);
    if (!this.staging) {
      this.staging = this.disposer.track(this.device.createBuffer({
        label: 'surface host stage',
        size: this.n * this.n * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }));
    }
    this.device.queue.writeBuffer(this.staging, 0, data);
    this.uniIdx = 0;
    const u = this.uni(this.n, 0, 0, 0, 0);
    const enc = this.device.createCommandEncoder({ label: 'surface set' });
    const pass = enc.beginComputePass({ label: 'surface set' });
    this.dispatch2D(pass, 'surfaceSetBuf', this.n, [u, this.staging, this.hState, this.levels[0].state, this.field]);
    pass.end();
    this.device.queue.submit([enc.finish()]);
    this.live = true;
    this.laid = false;
  }

  step(
    enc: GPUCommandEncoder,
    opts: {
      seconds: number;
      disp: number;
      vel: GPUTexture;
      mix: GPUTexture;
      gapThickness?: number;
      thin?: { faces: GPUBuffer; sub: GPUBuffer; ind: GPUBuffer; pairs: number } | null;
      advectSubsteps?: number;
    },
    timing?: GPUComputePassTimestampWrites,
  ): void {
    if (this.disposed || !this.live) return;
    const pass = enc.beginComputePass({ label: 'surface height', timestampWrites: timing });
    // Levelling starts when its kernels are built (`prepare` says why): until then the oil lays its surface.
    if (!this.pipelines.startsBuilt(STEP_BUILDS)) {
      if (this.laid) this.lay(pass, opts.mix);
      pass.end();
      return;
    }
    this.laid = false;
    this.uniIdx = 0;
    const fine = this.levels[0];

    // 1. Conservative flux-form advection on scalar f32 height buffers, ending in `this.scratchH`.
    const thin = opts.thin;
    if (thin) {
      const u = this.uni(this.n, 0, 1, 0, opts.disp, opts.gapThickness);
      this.dispatch2D(pass, 'surfaceAdvect', this.n, [u, this.hState, this.scratchH, opts.vel, thin.faces, thin.sub, this.faces]);
      // The rest read the faces the first kept (surfaceAdvectOn).
      const advPipe = this.pipelines.computePipeline('surfaceAdvectOn', SURFACE_KERNELS.surfaceAdvectOn);
      if (advPipe) {
        const toH = groupOf(this.device, advPipe, [u, this.scratchH, this.hState, this.faces]);
        const toScratch = groupOf(this.device, advPipe, [u, this.hState, this.scratchH, this.faces]);
        pass.setPipeline(advPipe);
        for (let k = 0; k < thin.pairs; k++) {
          pass.setBindGroup(0, toH);
          pass.dispatchWorkgroupsIndirect(thin.ind, 12 * k);
          pass.setBindGroup(0, toScratch);
          pass.dispatchWorkgroupsIndirect(thin.ind, 12 * k);
        }
      }
    } else {
      const subs = Math.max(1, Math.min(7, (opts.advectSubsteps ?? 1) | 1));
      const u = this.uni(this.n, 0, 0, 0, opts.disp / subs, opts.gapThickness);
      this.dispatch2D(pass, 'surfaceAdvect', this.n, [u, this.hState, this.scratchH, opts.vel, this.dummyF32, this.defaultSub, this.faces]);
      for (let k = 1; k < subs; k += 2) {
        this.dispatch2D(pass, 'surfaceAdvectOn', this.n, [u, this.scratchH, this.hState, this.faces]);
        this.dispatch2D(pass, 'surfaceAdvectOn', this.n, [u, this.hState, this.scratchH, this.faces]);
      }
    }

    // 2. Semi-implicit thin-film lubrication levelling.
    // Measured under 53-12c (Apple M4 Metal): one Backward-Euler solve covers
    // 1/30 s (0.0333 s) within the 15% ripple-decay bar across 256²–768² (~9.0%
    // at k2 = 157.1/m vs ~4.6% with two solves), keeps 256² meniscus (<0.7%
    // lc err) and 256²/512² flow mass (<0.1% at thin=0; at 512² thin=1 two
    // substeps blew up at step 21 while one stayed finite), matches the lab
    // picture within ~0.4/255 mean, and saves ~40–48% of the pass's GPU time
    // at 30 steps/s (5.01 → 2.60 ms at 512², 12.80 → 7.69 ms at 768²). Keep
    // the split past 40 ms so slower rates (10–20 Hz) stay under 15% error.
    const seconds = Math.max(0, Math.min(0.1, opts.seconds));
    const levelSubs = seconds > 0.04 ? 2 : 1;
    const dtSub = seconds / levelSubs;
    for (let s = 0; s < levelSubs; s++) {
      const levelUnis: [GPUBuffer, GPUBuffer][] = this.levels.map((lv, idx) => {
        const cn = idx + 1 < this.levels.length ? this.levels[idx + 1].n : 0;
        return [
          this.uni(lv.n, cn, 0, dtSub, 0, opts.gapThickness),
          this.uni(lv.n, cn, 1, dtSub, 0, opts.gapThickness),
        ];
      });
      this.dispatch2D(pass, 'surfacePrepLevel', this.n, [levelUnis[0][0], opts.mix, this.scratchH, fine.state, fine.prop]);
      if (this.levellingEnabled && dtSub > 0) {
        const tail = this.onePass && this.tailU ? this.tailLevel : -1;
        for (let l = 0; l < (tail < 0 ? this.levels.length - 1 : tail); l++) {
          this.dispatch2D(pass, 'surfaceCoarsenProp', this.levels[l + 1].n, [levelUnis[l][0], this.levels[l].prop, this.levels[l + 1].prop]);
        }
        const top = this.levels[tail];
        if (tail >= 0 && tail < this.levels.length - 1) this.dispatch1D(pass, 'surfaceTail', 1, [levelUnis[tail][0], top.state, top.prop, this.tailU![0]]);
        const smooth = (l: number, count: number) => {
          const lv = this.levels[l];
          const elems = lv.n * Math.floor(lv.n / 2);
          for (let k = 0; k < count; k++) {
            this.dispatch1D(pass, 'surfaceSmooth', elems, [levelUnis[l][0], lv.state, lv.prop]);
            this.dispatch1D(pass, 'surfaceSmooth', elems, [levelUnis[l][1], lv.state, lv.prop]);
          }
        };
        const vcycle = (l: number) => {
          if (l === tail) { this.dispatch1D(pass, 'surfaceTail', 1, [levelUnis[tail][0], top.state, top.prop, this.tailU![1]]); return; }
          if (l === this.levels.length - 1) { smooth(l, COARSE_SWEEPS); return; }
          smooth(l, SWEEPS);
          const next = this.levels[l + 1];
          this.dispatch2D(pass, 'surfaceRestrict', next.n, [levelUnis[l][0], this.levels[l].state, this.levels[l].prop, next.state]);
          vcycle(l + 1);
          this.dispatch2D(pass, 'surfaceProlong', this.levels[l].n, [levelUnis[l][0], this.levels[l].state, next.state]);
          smooth(l, SWEEPS);
        };
        for (let v = 0; v < V_CYCLES; v++) vcycle(0);
      }
      const dstH = s + 1 < levelSubs ? this.scratchH : this.hState;
      this.dispatch2D(pass, 'surfaceFluxFinish', this.n, [levelUnis[0][0], fine.state, fine.prop, dstH, this.field]);
    }
    pass.end();
  }

  dispose(): void {
    this.disposed = true;
    this.disposer.dispose();
  }
}
