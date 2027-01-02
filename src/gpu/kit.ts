import * as crashLog from '../lib/crashLog';
import { shaderCaps, specialise } from './shaderCaps';

/**
 * The small kit everything on WebGPU is built from (docs/webgpu-plan.md, P1):
 * pipelines cached by name, ping-pong textures, a readback ring, per-pass GPU
 * timings, one place that frees what was made, and error scopes under ?debug.
 *
 * Raw WebGPU, no framework. Each piece is small on purpose: the solver and
 * the compositor (P2, P3) are where the work is, and they should read as the
 * physics, not as plumbing.
 */

// ── Freeing what was made ────────────────────────────────────────────

type Destroyable = { destroy(): void };

/**
 * Everything a stage allocates, freed in one call. Textures, buffers and
 * query sets hold GPU memory until destroyed; pipelines and bind groups are
 * collected with their last reference.
 */
export class Disposer {
  private readonly items = new Set<Destroyable>();
  track<T extends Destroyable>(item: T): T { this.items.add(item); return item; }
  release(item: Destroyable): void { if (this.items.delete(item)) item.destroy(); }
  dispose(): void { for (const i of this.items) i.destroy(); this.items.clear(); }
}

// ── Pipelines ────────────────────────────────────────────────────────

type Pipelines = {
  /** By name (and entry point), then by source. */
  compute: Map<string, Map<string, GPUComputePipeline>>;
  /** By name alone: the descriptor is only built on a miss. */
  render: Map<string, GPURenderPipeline>;
};

/**
 * One set of pipelines per device, shared by everything drawing on it (S4,
 * docs/stability-plan.md).
 *
 * Every solver used to build its own cache, so a rung change — a new
 * `WebGPUFluid`, and with it new particles and air — compiled every shader
 * over again: a CPU and driver spike landing on the same frame as the memory
 * swap, for pipelines identical to the ones just thrown away. Only the grid
 * had changed, and the grid is in the uniforms, not the shaders. Now the new
 * solver finds the old one's pipelines waiting.
 *
 * A WeakMap so the pipelines go with their device: a lost device's are no
 * use to its replacement, and nothing here should keep it alive. Nothing
 * ever empties a store either. Pipelines hold nothing a `destroy()` would
 * free (WebGPU has none for them), and a solver disposed mid-show must not
 * take its successor's pipelines with it.
 */
const shared = new WeakMap<GPUDevice, { modules: Map<string, GPUShaderModule>; scopes: Map<string, Pipelines>; index: number }>();

/**
 * How the show's pipelines came to be built, on every device this page has
 * had: ahead of the show, off the frame (`prepareCompute`, `prepareRender`),
 * or on a frame that needed one it did not have.
 *
 * The second kind is what froze the opening of every show on a fresh Mac.
 * A pipeline asked for with `createComputePipeline` is handed back at once,
 * but the GPU process compiles it before it does anything else, presenting
 * frames included; the solver's first step asked for forty-odd of them, and
 * on a runner whose Metal shader cache was cold the plate stopped for nine
 * seconds with no animation frame at all (`npm run depth`, run 36243996678,
 * "from load: longest stretch without a step"). Built ahead, one at a time
 * (`gpu/prepare.ts` says why), what the look opens with before the show
 * opens and the rest behind it, the page waits behind one compile at most.
 *
 * So every build on a frame is written down, by scope, name and device, and
 * `npm run startup` fails if a show's opening made any: that is the lists in
 * `gpu/prepare.ts` falling behind what the show actually draws with.
 *
 * One ledger for the page and not one per device. It was per device, and a
 * harness reading the current device's missed everything the devices before
 * it had built: in a cloud session, where software WebGPU loses its device
 * every few seconds, a pipeline dropped from the lists was built on six
 * devices and the ledger showed one of them, 49 s in.
 */
export type PipelineLedger = {
  /** Devices that have had pipelines, numbered from 1 in the order they asked. */
  devices: number;
  /** Built ahead and ready. */
  ahead: number;
  /** Built on a frame, in order: `scope/name`, when (ms since the page began) and on which device. */
  onFrame: { name: string; at: number; device: number }[];
  /**
   * Every `scope/name` asked for, built or found, while a harness holds a set
   * here; null otherwise, which is always, in a show. A build on the frame is
   * only seen when the cache was cold for it, so once everything is built the
   * ledger above can no longer say what a look draws with. `npm run startup`
   * holds one across each look's first steps, and asks whether each look
   * opened on nothing that the show builds after it opens (`gpu/prepare.ts`).
   * Each with when it was first asked for (ms since the page began), which
   * says how far into a look a failure came.
   */
  asking: Map<string, number> | null;
  /**
   * Every `scope/name` a part that starts when built is waiting on
   * (`startsBuilt`), while a harness holds `asking`: null until the first such
   * part steps. Each with when its part first found all of its kernels built
   * (ms since the page began), 0 while it is still waiting. That is the
   * moment `startsBuilt` first answered yes for the part, which is what its
   * caller starts on; the part's own run is not written here. Those
   * names are kept out of `asking` while they are found built, so without
   * this a part whose kernels never arrive, or whose test never comes true,
   * reads to `npm run startup` exactly as one that waited and then started:
   * nothing asked early, nothing built on the frame, and the part off for the
   * whole show. The check holds each look to it: every name here started, or
   * was asked for (built on the frame), before the look's time ran out, and
   * none of them is on the opening's list (`scripts/startupgates.mjs`).
   */
  gated: Map<string, number> | null;
};

const ledger: PipelineLedger = { devices: 0, ahead: 0, onFrame: [], asking: null, gated: null };

/**
 * Pipelines that failed to build (async compile rejection, error scope on
 * synchronous build, or simulated for test: S17, docs/stability-plan.md).
 * Remembered so callers skip the stage rather than invalidating the encoder
 * and the step.
 */
const failedPipelines = new Set<string>();
const simulatedFailures = new Set<string>();
/** Counts every change to the two sets above, so a cache's kept verdicts know when to go. */
let failuresMoved = 0;

function deviceStore(device: GPUDevice) {
  let dev = shared.get(device);
  if (!dev) { dev = { modules: new Map(), scopes: new Map(), index: ++ledger.devices }; shared.set(device, dev); }
  return dev;
}

/**
 * Compute and render pipelines, built once per name. Shader modules are
 * shared by source, so two pipelines from one WGSL file compile it once.
 *
 * `new PipelineCache(device)` is a private cache, for the self-tests, which
 * want to see a pipeline built; the show asks `PipelineCache.for` for the
 * device's shared one.
 */
export class PipelineCache {
  private readonly modules: Map<string, GPUShaderModule>;
  private readonly compute: Pipelines['compute'];
  private readonly render: Pipelines['render'];
  private readonly ledger: PipelineLedger | null;
  private readonly scope: string;
  private readonly deviceIndex: number;
  constructor(
    private readonly device: GPUDevice,
    store: { modules: Map<string, GPUShaderModule>; scope?: string; device?: number } & Pipelines = { modules: new Map(), compute: new Map(), render: new Map() },
  ) {
    this.modules = store.modules;
    this.compute = store.compute;
    this.render = store.render;
    // A private cache (the self-tests') is nobody's show, and stays off the ledger.
    this.ledger = store.device ? ledger : null;
    this.scope = store.scope ?? '';
    this.deviceIndex = store.device ?? 0;
  }

  private static readonly behind = new WeakSet<GPUDevice>();

  /** Mark whether `device` still has deferred `later` pipelines queued or building behind the show. */
  static setBehind(device: GPUDevice, on: boolean): void {
    if (on) PipelineCache.behind.add(device);
    else PipelineCache.behind.delete(device);
  }

  /** Whether deferred `later` pipelines are still queued or building for this device. */
  get isBehind(): boolean {
    return PipelineCache.behind.has(this.device);
  }

  /** How the page's shared pipelines were built (see `PipelineLedger`). */
  static ledger(): PipelineLedger {
    return ledger;
  }

  /** The number the ledger gives `device` (from 1, in the order devices first asked). */
  static deviceIndex(device: GPUDevice): number {
    return deviceStore(device).index;
  }

  /**
   * Simulate a build failure for named pipeline(s) under ?debug (S17).
   * Matches full name, base name, scoped key, or substring.
   */
  static failPipeline(name: string): void {
    simulatedFailures.add(name);
    failuresMoved++;
  }

  /** Clear recorded and simulated failures (for harness test resets). */
  static resetFailures(): void {
    failedPipelines.clear();
    simulatedFailures.clear();
    failuresMoved++;
  }

  /** Whether a pipeline is currently marked failed or simulated to fail. */
  static isFailed(name: string): boolean {
    return failedPipelines.has(name) || simulatedFailures.has(name);
  }

  /**
   * The device's shared cache, under `scope` — one per owning class.
   *
   * Scoped because a shared cache is only as safe as its keys. Names were
   * picked file by file, for a cache that file had to itself — the plate's
   * `derive`, the probe's `solid` — and nothing stops two files choosing the
   * same one for different pipelines. A render pipeline can be told apart by
   * nothing but its name, since its descriptor is only made on a miss, so
   * each owner gets names of its own and two owners cannot collide. Within a
   * scope the rule is the one each owner already kept across its own calls:
   * the name says everything that shapes the pipeline, the target format
   * included. Now it has to hold across instances too, which it does for
   * everything that shares (the formats that vary are in the names).
   *
   * Shader modules stay shared across scopes. They are keyed by their
   * source, which cannot collide.
   */
  static for(device: GPUDevice, scope: string): PipelineCache {
    const dev = deviceStore(device);
    let pipes = dev.scopes.get(scope);
    if (!pipes) { pipes = { compute: new Map(), render: new Map() }; dev.scopes.set(scope, pipes); }
    return new PipelineCache(device, { modules: dev.modules, scope, device: dev.index, ...pipes });
  }

  /**
   * The shader, compiled once per source. Cut first to what this device can
   * run (`specialise`, PLAN 52-11): a source with `/*#if subgroups*\/` or
   * `/*#if f16*\/` branches keeps the side the device was granted. Keyed by
   * the uncut source: the cut is a function of the source and the device,
   * and this map is the device's own.
   */
  module(code: string, label?: string): GPUShaderModule {
    let m = this.modules.get(code);
    if (!m) { m = this.device.createShaderModule({ code: specialise(code, shaderCaps(this.device)), label }); this.modules.set(code, m); }
    return m;
  }

  /**
   * A compute pipeline, with its bind group layout read from the shader's own
   * `@binding` declarations rather than inferred.
   *
   * Not `layout: 'auto'`: that drops any binding the shader does not happen to
   * use, so a pass that ignores one of its uniforms (a fill, say) refuses the
   * bind group every one of its siblings takes. The declarations are the
   * truth, and they are right there in the source.
   *
   * Keyed by the name, the entry point and the source, not the name alone.
   * Here the source is in hand, so a name two callers gave different shaders
   * gets two pipelines rather than whichever was built first; and one file
   * with two entry points (the pressure self-test's) gets both.
   */
  private isSimulated(name: string): boolean {
    const base = name.split(':')[0];
    const scopedName = this.scope ? `${this.scope}/${name}` : name;
    const scopedBase = this.scope ? `${this.scope}/${base}` : base;
    for (const s of simulatedFailures) {
      if (s === name || s === base || s === scopedName || s === scopedBase) return true;
      if (name.includes(s) || scopedName.includes(s)) return true;
    }
    return false;
  }

  /**
   * Asked on every dispatch, and the answer is almost always no; working it
   * out is four new strings and an array each time (`npm run encode`). So the
   * answer is kept per name until either set changes (`failuresMoved`).
   */
  private isFailed(name: string): boolean {
    if (this.verdictsAt !== failuresMoved) { this.verdicts.clear(); this.verdictsAt = failuresMoved; }
    let v = this.verdicts.get(name);
    if (v === undefined) { v = this.workOutFailed(name); this.verdicts.set(name, v); }
    return v;
  }

  private readonly verdicts = new Map<string, boolean>();
  private verdictsAt = -1;

  private workOutFailed(name: string): boolean {
    const base = name.split(':')[0];
    const scopedName = this.scope ? `${this.scope}/${name}` : name;
    const scopedBase = this.scope ? `${this.scope}/${base}` : base;
    return failedPipelines.has(name) ||
           failedPipelines.has(base) ||
           failedPipelines.has(scopedName) ||
           failedPipelines.has(scopedBase) ||
           this.isSimulated(name);
  }

  private markFailed(name: string, reason: string): void {
    const scopedName = this.scope ? `${this.scope}/${name}` : name;
    if (failedPipelines.has(scopedName)) return;
    failedPipelines.add(scopedName);
    failedPipelines.add(name);
    failedPipelines.add(name.split(':')[0]);
    failuresMoved++;
    crashLog.record('error', 'pipeline', `${scopedName} failed to build: ${reason}`);
  }

  computePipeline(name: string, code: string, entryPoint = 'main'): GPUComputePipeline | null {
    /*
      The answer last given for this name, while nothing has failed since and
      no harness is listening: the solver asks here on every dispatch, five
      hundred times a step, for a pipeline it was given a moment ago, and the
      way below to that answer cost the page ~50 bytes of garbage a time
      (`npm run encode`). The same source string as last time is compared by
      identity, so a name asked with other source goes the long way and gets
      its own pipeline as before.
    */
    if (entryPoint === 'main' && this.ledger?.asking == null) {
      const hot = this.hot.get(name);
      if (hot !== undefined && hot.code === code && hot.at === failuresMoved) return hot.pipe;
    }
    const p = this.computePipelineSlow(name, code, entryPoint);
    if (p && entryPoint === 'main') this.hot.set(name, { code, pipe: p, at: failuresMoved });
    return p;
  }

  private readonly hot = new Map<string, { code: string; pipe: GPUComputePipeline; at: number }>();

  private computePipelineSlow(name: string, code: string, entryPoint: string): GPUComputePipeline | null {
    if (this.isFailed(name)) {
      if (!failedPipelines.has(name)) this.markFailed(name, 'refused by debug hook');
      return null;
    }
    const bySource = this.computeSlot(name, entryPoint);
    let p = bySource.get(code);
    // A part that starts when built is asked only when this builds it on the frame (`startsBuilt`).
    if (!p || !this.waits.has(name)) this.asked(name);
    if (!p) {
      this.device.pushErrorScope('validation');
      try {
        p = this.device.createComputePipeline(this.computeDescriptor(name, code, entryPoint));
        bySource.set(code, p);
        this.onFrame(name);
      } catch (err) {
        this.device.popErrorScope().catch(() => {});
        this.markFailed(name, err instanceof Error ? err.message : String(err));
        return null;
      }
      this.device.popErrorScope().then((err) => {
        if (err) {
          this.markFailed(name, err.message);
          bySource.delete(code);
        }
      });
    }
    return p;
  }

  renderPipeline(name: string, make: RenderRecipe): GPURenderPipeline | null {
    if (this.isFailed(name)) {
      if (!failedPipelines.has(name)) this.markFailed(name, 'refused by debug hook');
      return null;
    }
    this.asked(name);
    let p = this.render.get(name);
    if (!p) {
      this.device.pushErrorScope('validation');
      try {
        p = this.device.createRenderPipeline({ label: name, ...make((code) => this.module(code, name)) });
        this.render.set(name, p);
        this.onFrame(name);
      } catch (err) {
        this.device.popErrorScope().catch(() => {});
        this.markFailed(name, err instanceof Error ? err.message : String(err));
        return null;
      }
      this.device.popErrorScope().then((err) => {
        if (err) {
          this.markFailed(name, err.message);
          this.render.delete(name);
        }
      });
    }
    return p;
  }

  /**
   * The same pipeline `computePipeline` would build, built ahead with
   * `createComputePipelineAsync` and left in the slot it would look in, so
   * the frame that first asks finds it waiting.
   *
   * It never throws, and says whether the pipeline is in the cache now. A
   * pipeline that will not build ahead (a validation error, a device lost
   * mid-way, or simulated refusal: S17) is marked failed and skipped.
   */
  async prepareCompute(name: string, code: string, entryPoint = 'main', use = false, times?: BuildTimes): Promise<boolean> {
    const bySource = this.computeSlot(name, entryPoint);
    if (bySource.has(code)) return true;
    if (this.isFailed(name)) {
      this.markFailed(name, 'refused by debug hook');
      return false;
    }
    try {
      const p = await this.device.createComputePipelineAsync(this.computeDescriptor(name, code, entryPoint));
      if (times) times.compiled = performance.now();
      if (bySource.has(code)) return true;
      bySource.set(code, p);
      if (this.ledger) this.ledger.ahead++;
      if (use) { await firstUse(this.device, p, code); if (times) times.used = performance.now(); }
      return true;
    } catch (err) {
      this.markFailed(name, err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /** Whether `computePipeline` would find this one built, without building or asking for it. */
  hasCompute(name: string, code: string, entryPoint = 'main'): boolean {
    return !this.isFailed(name) && this.computeSlot(name, entryPoint).has(code);
  }

  /**
   * The pipeline if it is built; if not, null, and it is built off the frame
   * (`createComputePipelineAsync`) for the next time. Never compiles on the
   * frame and never counts as asked (53-12d).
   *
   * For work that can wait for its kernel, unlike a step, which cannot: the
   * liquid ring's keep (`handOver(at)`, keep.ts) copies the plate every few
   * seconds so that a lost GPU comes back with it, and a keep skipped once
   * costs only a plate three seconds older. Built on the frame instead, as
   * it was, its first keep on the show's first frame compiled four kernels
   * there, the frame stood still for them, and the start-up check saw them
   * as pipelines the opening had to wait for.
   */
  builtCompute(name: string, code: string, entryPoint = 'main'): GPUComputePipeline | null {
    if (this.isFailed(name)) return null;
    const p = this.computeSlot(name, entryPoint).get(code);
    if (p) return p;
    const key = `${entryPoint}|${name}`;
    if (!this.building.has(key)) {
      this.building.add(key);
      void this.prepareCompute(name, code, entryPoint).finally(() => this.building.delete(key));
    }
    return null;
  }

  private readonly building = new Set<string>();

  /**
   * Whether a part of the step that starts when its kernels are built may
   * run: true once every one of `builds` is built, and true at once where
   * nothing is being built behind the show (`isBehind`), so the lab, a
   * harness and `?prepare=0`, which never queue anything behind, build on
   * the frame that first asks, as they always have, and step the same from
   * their first step.
   *
   * For a part the plate can carry on without for a moment (53-12d-4): the
   * oil's surface levelling (`SurfaceHeight.step`), the dye's slump
   * (`slumpBuilds`, fluid/slump.ts), and the parts in fluid/behind.ts. `builtCompute` above is the same bargain for
   * work done once in a while; this is the one for work done every step,
   * which is dispatched through `computePipeline` and so would be written
   * down as asked. What was measured: `npm run openingtime -- --bar` on main
   * 5bb1df5 (software WebGPU, 2026-12-25) had Classic ask for 88 pipelines
   * before its first step against a bar of 52, 83 of them the opening's own
   * list, and twelve of those were these two parts' kernels, which the first
   * step runs only because they are there. Behind the show, first among the
   * kernels (`prepareShow`, `startsFirst`), they are in within about a second
   * of the first step on a Mac at the 70 ms each `movesFirst` measured.
   *
   * The names are kept, and `computePipeline` does not write an ask for one
   * of them in the ledger while it finds it built: `npm run startup` reads
   * the ledger for what a look's first forty steps asked that its opening did
   * not build, which is how it finds a kernel the opening forgot, and a part
   * that waited here for its kernels has not asked the opening for anything.
   * One of them built on the frame is still written down, both as asked and
   * as built on the frame, so a gate that stops holding is still found. A
   * kernel that failed to build does not hold the part back: the dispatch
   * finds it failed and skips it, as before.
   *
   * Which left the check blind the other way (the check's review, 2026-12-25):
   * a part that never starts asks for nothing either. So while a harness
   * holds `asking`, the names and the moment the part first found them all
   * built go in the ledger's `gated`, and the check asks of every look that
   * each one started or was built on the frame before the look's time ran out.
   */
  startsBuilt(builds: readonly (readonly [string, string])[]): boolean {
    let ready = true;
    for (const [name, code] of builds) {
      this.waits.add(name);
      if (!this.hasCompute(name, code) && !this.isFailed(name)) ready = false;
    }
    if (this.ledger?.asking) this.gate(builds, ready);
    return ready || !this.isBehind;
  }

  private readonly waits = new Set<string>();

  /** Writes a waiting part's names in the ledger, and when it started (`PipelineLedger.gated`). Only while a harness is reading. */
  private gate(builds: readonly (readonly [string, string])[], ready: boolean): void {
    if (!this.ledger) return;
    const gated = (this.ledger.gated ??= new Map<string, number>());
    const at = ready ? Math.round(performance.now()) || 1 : 0;
    for (const [name] of builds) {
      const key = `${this.scope}/${name}`;
      if (!gated.get(key)) gated.set(key, at);
    }
  }

  /**
   * Whether `renderPipeline` would find this one built, without building it.
   * With `ask`, the ask is kept in the ledger as `renderPipeline`'s would be:
   * the plate asks for its whole display so (`WebGPUPlate.displayFor`) while
   * drawing with its lean one, and a harness reading the ledger still sees
   * that a look's first steps wanted it.
   */
  hasRender(name: string, ask = false): boolean {
    if (ask) this.asked(name);
    return !this.isFailed(name) && this.render.has(name);
  }

  /** `renderPipeline`'s, ahead: see `prepareCompute`. */
  async prepareRender(name: string, make: RenderRecipe, use = false, times?: BuildTimes): Promise<boolean> {
    if (this.render.has(name)) return true;
    if (this.isFailed(name)) {
      this.markFailed(name, 'refused by debug hook');
      return false;
    }
    try {
      // The sources it is made of, for the scraps its first draw binds.
      const codes = new Set<string>();
      const desc = make((code) => { codes.add(code); return this.module(code, name); });
      const p = await this.device.createRenderPipelineAsync({ label: name, ...desc });
      if (times) times.compiled = performance.now();
      if (this.render.has(name)) return true;
      this.render.set(name, p);
      if (this.ledger) this.ledger.ahead++;
      if (use) { await firstDraw(this.device, p, desc, [...codes]); if (times) times.used = performance.now(); }
      return true;
    } catch (err) {
      this.markFailed(name, err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /** `prepareCompute`, handed over to be asked for later (see `Prep`). */
  computePrep(name: string, code: string, later = false): Prep {
    // Used once ahead only when the show opens with it: see firstUse.
    return { key: `${this.scope}/${name}`, kind: 'compute', later, build: (times) => this.prepareCompute(name, code, 'main', !later, times) };
  }

  /** `prepareRender`, handed over to be asked for later (see `Prep`). */
  renderPrep(name: string, make: RenderRecipe, later = false): Prep {
    return { key: `${this.scope}/${name}`, kind: 'render', later, build: (times) => this.prepareRender(name, make, !later, times) };
  }

  private computeSlot(name: string, entryPoint: string): Map<string, GPUComputePipeline> {
    const key = entryPoint === 'main' ? name : `${name}@${entryPoint}`;
    let bySource = this.compute.get(key);
    if (!bySource) { bySource = new Map(); this.compute.set(key, bySource); }
    return bySource;
  }

  private computeDescriptor(name: string, code: string, entryPoint: string): GPUComputePipelineDescriptor {
    const layout = this.device.createPipelineLayout({ label: name, bindGroupLayouts: [layoutFromWgsl(this.device, code, name)] });
    return { label: name, layout, compute: { module: this.module(code, name), entryPoint } };
  }

  private asked(name: string): void {
    const asking = this.ledger?.asking;
    if (asking && !asking.has(`${this.scope}/${name}`)) asking.set(`${this.scope}/${name}`, Math.round(performance.now()));
  }

  private onFrame(name: string): void {
    this.ledger?.onFrame.push({ name: `${this.scope}/${name}`, at: Math.round(performance.now()), device: this.deviceIndex });
  }
}

/*
  A pipeline's first use, done once, ahead, on scraps.

  What was reported: every opening of the show on CI's Mac stopped drawing
  for 1.0 to 2.4 s a quarter second after its first step (`npm run
  startup`, over thirty-seven runs since the opening was built ahead; three
  deploys in a row went red on its 2 s limit). Every pipeline the first
  steps use was built ahead, and none on the frame. It was not a compile
  (each of the forty looks opened on a warm cache stopped too, median 0.92
  to 1.35 s over four runs), nor the canvas's first frame (a bare page's
  stopped 0.07 s), nor the memory under the fields (a bare page making the
  show's seventy-three textures, 75.8 MB, and writing every texel stopped
  0.08 s, run 36304683847), nor the pipelines still building behind the
  show (held until it was drawing steadily, it still stopped 2.07 s, run
  36298506575). The page's own timers kept firing through it: the wait was
  on the GPU.

  Timing each submit the GPU was handed (run 36305436208) named it: 1.42 s
  of the GPU's time on one submit, the plate's first draw (the two packs,
  the two derive passes and the display into the canvas), where the same
  submit a few frames later took 0.03 s. The first draw with a render
  pipeline on this device costs something every later one does not.

  So a pipeline built ahead is also used once here, while the starting
  frame is up and in turn with the rest: a compute pipeline dispatches one
  workgroup, a render pipeline draws one triangle into a one-texel target of
  each format it draws to, each on one-texel scraps of the kinds its shader
  declares. With the draws (run 36306162647) the plate's first draw took the
  GPU 0.14 s, the longest wait for a frame in the opening was 0.82 s and
  not at the first step at all, and the forty warm openings' stops fell from
  a median of 1.08 s to 0.12 s. The dispatches alone had not moved the stop
  (1.27 s, run 36304243400). They are kept, cheap behind the starting
  frame, though what they save has not been measured on its own; the first
  solver submits still cost a few tenths of a second more than later ones
  (downsample 0.32 s, upsampleDelta 0.40 s on run 36306162647), which is
  PLAN.md's next item on this.

  Only for what the show opens with (`Prep.later` false), which is all its
  first frames use. The half built behind the show is not used ahead: each
  first draw holds the GPU for as long as it holds it, and paying all of
  them behind a running show at a fixed moment would stop its frames there
  instead. Inferred from, not proven by, run 36307168222: the render made
  right after a replaced device
  (whose later half was still being built and drawn once) left the live
  loop 4 frames in half a second where every other run had 15 to 30
  (`npm run qa`, render-app's "the live loop draws again after every
  render"). A pipeline of the later half pays its first use on the frame
  that first asks for it, as it did before.

  Handed to the GPU and not waited for, one by one: `gpu/prepare.ts` waits
  once, for all of them, when the opening's compiles are done. Each was
  waited for until 2026-10-04, and that held a lane of the opening's builds
  idle for as long as the GPU took. With the render pipelines asked first
  (`gpu/prepare.ts`), the display's, the derive's and the air's first draws
  each took 2.06 s, all three at once, the first draws on a new device
  that #181 found: three lanes of three idle for two seconds of a cold
  opening, while the forty-five kernels after them waited to be asked for
  (`npm run startup`, run 37190509856: 6.31 s of the opening's lane time
  in first uses, 6.18 s of it those three). The GPU's work is the same
  either way and still done before the show opens; the compiler no longer
  waits for it.

  Inside an error scope: a scrap the shader does not like is a first use
  that did not happen, not a GPU error for the loop's error count, and the
  frame still uses it as it always did.
*/
interface Scraps { uniform: GPUBuffer; storage: GPUBuffer; vertex: GPUBuffer; sampler: GPUSampler; tex: Map<string, GPUTexture> }
const scrapsByDevice = new WeakMap<GPUDevice, Scraps>();

function scrapsOf(device: GPUDevice): Scraps {
  let s = scrapsByDevice.get(device);
  if (!s) {
    s = {
      uniform: device.createBuffer({ label: 'first use', size: 4096, usage: GPUBufferUsage.UNIFORM }),
      storage: device.createBuffer({ label: 'first use', size: 65536, usage: GPUBufferUsage.STORAGE }),
      vertex: device.createBuffer({ label: 'first use', size: 65536, usage: GPUBufferUsage.VERTEX }),
      sampler: device.createSampler({ label: 'first use', magFilter: 'linear', minFilter: 'linear' }),
      tex: new Map(),
    };
    scrapsByDevice.set(device, s);
  }
  return s;
}

function scrapTexture(device: GPUDevice, format: GPUTextureFormat, usage: number): GPUTexture {
  const scraps = scrapsOf(device);
  const key = `${format}/${usage}`;
  let t = scraps.tex.get(key);
  if (!t) { t = device.createTexture({ label: 'first use', size: [1, 1], format, usage }); scraps.tex.set(key, t); }
  return t;
}

/** A bind group entry of scraps for each binding the sources declare. */
function scrapEntries(device: GPUDevice, codes: string[], stage: number): GPUBindGroupEntry[] {
  const scraps = scrapsOf(device);
  const byBinding = new Map<number, GPUBindGroupLayoutEntry>();
  for (const code of codes) for (const e of layoutEntries(code, stage)) if (!byBinding.has(e.binding)) byBinding.set(e.binding, e);
  return [...byBinding.values()].map((e) => {
    if (e.buffer) return { binding: e.binding, resource: { buffer: e.buffer.type === 'uniform' ? scraps.uniform : scraps.storage } };
    if (e.sampler) return { binding: e.binding, resource: scraps.sampler };
    if (e.storageTexture) return { binding: e.binding, resource: scrapTexture(device, e.storageTexture.format, GPUTextureUsage.STORAGE_BINDING).createView() };
    const kind = e.texture?.sampleType;
    const format: GPUTextureFormat = kind === 'uint' ? 'rgba32uint' : kind === 'sint' ? 'rgba32sint' : 'rgba16float';
    return { binding: e.binding, resource: scrapTexture(device, format, GPUTextureUsage.TEXTURE_BINDING).createView({ dimension: e.texture?.viewDimension ?? '2d' }) };
  });
}

async function firstUse(device: GPUDevice, pipeline: GPUComputePipeline, code: string): Promise<void> {
  device.pushErrorScope('validation');
  try {
    const enc = device.createCommandEncoder({ label: 'first use' });
    const pass = enc.beginComputePass({ label: 'first use' });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ label: 'first use', layout: pipeline.getBindGroupLayout(0), entries: scrapEntries(device, [code], GPUShaderStage.COMPUTE) }));
    pass.dispatchWorkgroups(1);
    pass.end();
    device.queue.submit([enc.finish()]);
  } catch { /* no first run; the frame's is the first */ } finally {
    await device.popErrorScope().catch(() => null);
  }
}

/** A render pipeline's first draw: see above. */
async function firstDraw(device: GPUDevice, pipeline: GPURenderPipeline, desc: GPURenderPipelineDescriptor, codes: string[]): Promise<void> {
  // A depth buffer or several samples would want scraps of their own; no
  // pipeline built ahead has either today, and one that does is drawn
  // first on the frame, as before.
  if (desc.depthStencil || (desc.multisample?.count ?? 1) > 1) return;
  const targets = [...(desc.fragment?.targets ?? [])];
  device.pushErrorScope('validation');
  try {
    const enc = device.createCommandEncoder({ label: 'first use' });
    const pass = enc.beginRenderPass({
      label: 'first use',
      colorAttachments: targets.map((t) => (t ? {
        view: scrapTexture(device, t.format, GPUTextureUsage.RENDER_ATTACHMENT).createView(), loadOp: 'clear' as GPULoadOp, storeOp: 'store' as GPUStoreOp,
      } : null)),
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ label: 'first use', layout: pipeline.getBindGroupLayout(0), entries: scrapEntries(device, codes, GPUShaderStage.FRAGMENT) }));
    [...(desc.vertex.buffers ?? [])].forEach((b, i) => { if (b) pass.setVertexBuffer(i, scrapsOf(device).vertex); });
    pass.draw(3);
    pass.end();
    device.queue.submit([enc.finish()]);
  } catch { /* no first draw; the frame's is the first */ } finally {
    await device.popErrorScope().catch(() => null);
  }
}

/**
 * One pipeline to build ahead, not yet asked for: `gpu/prepare.ts` asks for
 * them in turn, a few at a time (see there), so an owner hands over the asking, not a
 * build already under way. With the key the ledger knows it by, so a harness
 * can hold what a look asked for against what was built before it opened;
 * and whether the show can open without it (`gpu/prepare.ts` on why the
 * opening waits only for what some look opens with).
 */
export interface Prep {
  /** `scope/name`, as the ledger writes it. */
  key: string;
  /**
   * A compute pipeline or a render pipeline: `gpu/prepare.ts` asks for the
   * render pipelines first, the plate's display among them being the one
   * compile that runs for seconds where the rest run for tenths.
   */
  kind: 'compute' | 'render';
  /** Built behind the show once it has opened, not before. */
  later: boolean;
  /** Whether it is in the cache once this settles; `times`, when given, is stamped as it goes. */
  build(times?: BuildTimes): Promise<boolean>;
}

/**
 * When a build ahead got past each of its two parts, as `performance.now()`:
 * the compile, then its first use handed to the GPU (`firstUse`,
 * `firstDraw`; waited for once, for all of them, in `gpu/prepare.ts`), which
 * only the opening's half has. Unset for a part that did not happen (already in the
 * cache, refused, or built behind the show). What `npm run startup` splits
 * the opening's time by, to say which of the two the next cut should go at.
 */
export interface BuildTimes { compiled?: number; used?: number }

/** A render pipeline's descriptor, given a way to get a shader module for a source. */
export type RenderRecipe = (module: (code: string) => GPUShaderModule) => GPURenderPipelineDescriptor;

/**
 * The bind group layout a WGSL source describes, from its `@group(0)
 * @binding(n)` declarations: uniforms, sampled textures (filterable only
 * where the shader samples them through a sampler), storage textures with
 * their format, and samplers.
 */
export function layoutFromWgsl(device: GPUDevice, code: string, label?: string, stage = GPUShaderStage.COMPUTE): GPUBindGroupLayout {
  return device.createBindGroupLayout({ label, entries: layoutEntries(code, stage) });
}

/** `layoutFromWgsl`'s entries, before they are made a layout. */
export function layoutEntries(code: string, stage = GPUShaderStage.COMPUTE): GPUBindGroupLayoutEntry[] {
  const entries: GPUBindGroupLayoutEntry[] = [];
  const re = /@group\(0\)\s*@binding\((\d+)\)\s*var(?:<(\w+)(?:,\s*\w+)?>)?\s+(\w+)\s*:\s*([^;]+);/g;
  for (const m of code.matchAll(re)) {
    const binding = Number(m[1]);
    const space = m[2];
    const name = m[3];
    const type = m[4].trim();
    const visibility = stage;
    if (space === 'uniform') entries.push({ binding, visibility, buffer: { type: 'uniform' } });
    else if (space === 'storage') {
      const writable = /read_write/.test(m[0]);
      entries.push({ binding, visibility, buffer: { type: writable ? 'storage' : 'read-only-storage' } });
    }
    else if (type.startsWith('texture_storage_2d')) {
      const format = type.slice(type.indexOf('<') + 1).split(',')[0].trim() as GPUTextureFormat;
      entries.push({ binding, visibility, storageTexture: { access: 'write-only', format } });
    } else if (type.startsWith('texture_2d_array')) {
      // The history ring is a stack of frames, and `texture_2d` is a prefix of
      // `texture_2d_array`: matched the other way round, the layout asks for a
      // flat texture and the entry point does not match it.
      entries.push({ binding, visibility, texture: { sampleType: 'float', viewDimension: '2d-array' } });
    } else if (/^texture_2d\s*<\s*[ui]32\s*>/.test(type)) {
      // Integer textures are read with textureLoad, never sampled, and the
      // layout has to say which kind of integer they hold.
      entries.push({ binding, visibility, texture: { sampleType: /u32/.test(type) ? 'uint' : 'sint' } });
    } else if (type.startsWith('texture_2d')) {
      // Is it read through the sampler? A compute pass usually names the
      // texture at the sample site, so the regex can tell. A fragment shader
      // hands its textures to helper functions, where no regex can follow, so
      // there every texture is taken to be sampled — and they are: the plate
      // is drawn by sampling it.
      const sampled = stage === GPUShaderStage.FRAGMENT
        || new RegExp(`textureSample(Level)?\\(\\s*${name}\\b`).test(code);
      entries.push({ binding, visibility, texture: { sampleType: sampled ? 'float' : 'unfilterable-float' } });
    } else if (type === 'sampler') entries.push({ binding, visibility, sampler: { type: 'filtering' } });
  }
  return entries;
}

/** A bind group for a pipeline's group 0 from resources in binding order: buffers, textures (their default view), samplers or views. */
export function bindGroup(
  device: GPUDevice,
  pipeline: GPUComputePipeline | GPURenderPipeline,
  resources: (GPUBuffer | GPUTexture | GPUTextureView | GPUSampler)[],
  group = 0,
): GPUBindGroup {
  return device.createBindGroup({
    layout: pipeline.getBindGroupLayout(group),
    entries: resources.map((r, binding) => ({
      binding,
      resource: r instanceof GPUBuffer ? { buffer: r } : r instanceof GPUTexture ? r.createView() : r,
    })),
  });
}

// ── Textures ─────────────────────────────────────────────────────────

export const FIELD_USAGE = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;

/**
 * A float texture, read straight out, waiting for the GPU. For harnesses and
 * self-tests — the show never stalls like this.
 *
 * `channels` is how many floats a texel holds (2 for rg32float, 4 for
 * rgba32float); the rows come back packed, without the copy's 256-byte
 * padding.
 */
export async function readTextureF32(device: GPUDevice, tex: GPUTexture, channels: 2 | 4): Promise<Float32Array> {
  const w = tex.width, h = tex.height;
  const row = Math.ceil((w * channels * 4) / 256) * 256;
  const buf = device.createBuffer({ label: `read ${tex.label}`, size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder({ label: `read ${tex.label}` });
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [w, h]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const padded = new Float32Array(buf.getMappedRange().slice(0));
  buf.unmap();
  buf.destroy();
  const out = new Float32Array(w * h * channels);
  const stride = row / 4;
  for (let y = 0; y < h; y++) out.set(padded.subarray(y * stride, y * stride + w * channels), y * w * channels);
  return out;
}

/** Two textures of one format, read one and write the other, then swap. */
export class PingPong {
  private flip = false;
  readonly a: GPUTexture;
  readonly b: GPUTexture;
  constructor(device: GPUDevice, disposer: Disposer, readonly size: [number, number], readonly format: GPUTextureFormat, label: string, usage = FIELD_USAGE) {
    this.a = disposer.track(device.createTexture({ label: `${label} a`, size, format, usage }));
    this.b = disposer.track(device.createTexture({ label: `${label} b`, size, format, usage }));
  }
  get read(): GPUTexture { return this.flip ? this.b : this.a; }
  get write(): GPUTexture { return this.flip ? this.a : this.b; }
  swap(): void { this.flip = !this.flip; }
  /** Which of the two is read now: for choosing between bind groups made once for each way round. */
  get parity(): 0 | 1 { return this.flip ? 1 : 0; }
}

// ── Readback ─────────────────────────────────────────────────────────

/*
  Readbacks, for a song render (lib/render.ts, PLAN.md §6).

  Live, a readback lands when the GPU gets to it, a frame or two after it was
  asked for, and which frame's code sees it is the machine's timing. That is
  fine for a show and fatal for a render that has to come out the same twice:
  the dye regulator, the beads and the flash guard all act on what came back,
  so a copy that lands one frame later in the second render is a different
  film from there on. So a render waits, after each frame, for every readback
  that frame asked for (`readbacksLanded`), and each frame then sees exactly
  the previous frame's copies, every time.

  And it starts clean. What the rings hold from before the render is the live
  plate's, in whatever state the evening left it; `forgetReadbacks` makes
  every ring report nothing until a copy asked for after it lands, so the
  render's first frames read either nothing (the same nothing every time) or
  the render's own plate. Live, neither is ever called, and a ring behaves
  exactly as it did: nothing is tracked (`trackReadbacks` is on only between
  a render's begin and end, so the show pays no set and no promise per
  readback), and the epoch never moves.
*/
const inFlight = new Set<Promise<void>>();
let epoch = 0;
let tracking = false;

/** Keep count of readbacks in flight (a render, from its begin to its end), or stop. */
export function trackReadbacks(on: boolean): void {
  tracking = on;
  if (!on) inFlight.clear();
}

/** Every ring reports nothing until a copy asked for from now on lands. */
export function forgetReadbacks(): void { epoch++; }

/** How many times `forgetReadbacks` has run: a solver's reads ride the frame only within the epoch a frame armed them in (fluid/reads.ts). */
export function readbackEpoch(): number { return epoch; }

/**
 * A read that is not a ring's, waited for by a render as a ring's is: the
 * promise should settle only once whatever acts on the read has acted.
 *
 * The rings were the only reads that joined the wait, and the species poll
 * (sim/speciesPoll.ts, one `RimRead` a second) was left out. Live that is
 * right; in a render its answer, the poured share Evolve doses against and the
 * species the bubbles take their surface tension from, and the solver's own
 * "nothing poured, stop the species stage", landed on whichever frame the GPU
 * happened to finish it by, so two renders of one seed parted there (PLAN
 * 19ak-35b). Not caught: a rejection surfaces as it does untracked.
 */
export function trackLanding(landing: Promise<unknown>): void {
  if (!tracking) return;
  const settled = landing.then(() => undefined, () => undefined);
  inFlight.add(settled);
  void settled.finally(() => inFlight.delete(settled));
}

/** Resolves once every readback asked for so far has landed (or failed). */
export async function readbacksLanded(): Promise<void> {
  while (inFlight.size) await Promise.allSettled([...inFlight]);
}

/**
 * Small results back to the CPU without a stall: a few buffers in rotation,
 * each copied into and mapped asynchronously, the newest landed one kept. A
 * frame or more late, as the WebGL path's fenced reads were.
 */
export class ReadbackRing {
  private readonly slots: { buf: GPUBuffer; busy: boolean; seq: number; epoch: number }[];
  /** The epoch the newest data was asked for in; data from an older one is not handed out. */
  private dataEpoch = 0;
  private seq = 0;
  private landedSeq = -1;
  private data: ArrayBuffer | null = null;
  constructor(device: GPUDevice, disposer: Disposer, readonly bytes: number, count = 3, label = 'readback') {
    this.slots = Array.from({ length: count }, (_, i) => ({
      buf: disposer.track(device.createBuffer({ label: `${label} ${i}`, size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })),
      busy: false,
      seq: 0,
      epoch: 0,
    }));
  }

  /** The newest copy asked for: a reading is of the GPU as of its copy (see `landed`). */
  get issued(): number { return this.seq; }

  /** Whether a slot is free to be copied into. */
  get hasFree(): boolean { return this.slots.some((s) => !s.busy); }

  /**
   * Reserve a free slot and hand back its buffer to copy into (H2c-7: a
   * `copyTextureToBuffer` straight into the ring rather than through a
   * staging buffer); null when every slot is still in flight (skip this frame).
   */
  reserve(): GPUBuffer | null {
    const slot = this.slots.find((s) => !s.busy);
    if (!slot) return null;
    slot.busy = true;
    slot.seq = ++this.seq;
    slot.epoch = epoch;
    return slot.buf;
  }

  /** Copy `src` into a free slot as part of `encoder`; null when every slot is still in flight (skip this frame). */
  copyFrom(encoder: GPUCommandEncoder, src: GPUBuffer, offset = 0): GPUBuffer | null {
    const buf = this.reserve();
    if (!buf) return null;
    encoder.copyBufferToBuffer(src, offset, buf, 0, this.bytes);
    return buf;
  }

  /** After the submit: map the slot `reserve` or `copyFrom` returned, keeping its data if it is the newest to land. */
  collect(buf: GPUBuffer): void {
    const slot = this.slots.find((s) => s.buf === buf);
    if (!slot) return;
    const landing = buf.mapAsync(GPUMapMode.READ).then(() => {
      // Free the slot whatever happens: a slot left busy is a readback that
      // never comes back, and with two or three of them that is the flash
      // guard and the dye readback stopped for the rest of the show.
      try {
        if (slot.seq > this.landedSeq && slot.epoch === epoch) {
          // Into the ring's one buffer, made on the first landing — and only
          // published once the copy is done, so a mapping that throws on the
          // first read leaves `latest` null rather than a buffer of zeros
          // that looks like an empty plate.
          const mapped = new Uint8Array(buf.getMappedRange());
          const into = this.data ?? new ArrayBuffer(this.bytes);
          new Uint8Array(into).set(mapped);
          this.data = into;
          this.dataEpoch = slot.epoch;
          this.landedSeq = slot.seq;
        }
      } finally {
        try { buf.unmap(); } catch { /* destroyed under it */ }
        slot.busy = false;
      }
    }, () => { slot.busy = false; });
    if (tracking) {
      // Not caught here: a landing that throws still surfaces as an unhandled
      // rejection with the same reason, once, as it does untracked.
      inFlight.add(landing);
      void landing.finally(() => inFlight.delete(landing));
    }
  }

  /**
   * The newest data that has come back, or null before the first.
   *
   * One buffer for the life of the ring, overwritten in place as each read
   * lands (S5, docs/stability-plan.md). It was a fresh `slice` per landing:
   * ~590 KB a field, two fields a layer, every frame, which is ~70 MB/s of
   * garbage a layer and a collector that never gets to rest.
   *
   * So what this returns is a window, not a snapshot. It changes only in the
   * mapping callback, which cannot run in the middle of anyone's synchronous
   * code, so reading it through in the task that asked is safe — and every
   * reader does just that: the solver copies the fields out into `rbDye` and
   * `rbVel`, and the stats, the probe, the profiler and the self-test read
   * their few numbers and let go. A reader that wants the data past an
   * `await` or into the next frame copies it.
   */
  get latest(): ArrayBuffer | null { return this.dataEpoch === epoch ? this.data : null; }

  /** Which copy the newest data came from: it rises each time a fresh one lands. */
  get landed(): number { return this.landedSeq; }
}

// ── GPU timings ──────────────────────────────────────────────────────

/**
 * Real GPU time per labelled pass, from timestamp queries, where the device
 * has them. The WebGL path's timer queries counted queue waits on ANGLE and
 * lied; these are the governor's future input and the effects' cost badges.
 */
export class GpuProfiler {
  private readonly query: GPUQuerySet | null;
  private readonly resolve: GPUBuffer | null;
  private readonly ring: ReadbackRing | null;
  private labels: string[] = [];
  private pending: GPUBuffer | null = null;
  /**
   * Each ring copy's pass labels, keyed by `ReadbackRing.issued` when the copy
   * was encoded and read back against `ReadbackRing.landed` (H2c-labels).
   *
   * What was wrong: `afterSubmit` set `lastLabels` to the frame it had just
   * handed to `collect`, while `ring.latest` held a copy that had landed one
   * to three frames earlier. When the frame's pass list changed (camera,
   * particles, finish, output, a projector's source), every pass after the
   * change read its neighbour's timestamps for as long as the ring lagged, and
   * `gpuFrameMs` jumped on the frame of the change rather than when the frame
   * that ran the new pass came back (`npm run timelabels`, 133 readings off
   * their pass across the five lag/stall runs, `gpuFrameMs` +30.0 % on the
   * frame the camera turned on). Keyed by the copy's sequence number rather
   * than the ring slot because `resolveInto` reuses a newly freed slot at the
   * end of encoding before `afterSubmit` reads the data that slot just landed.
   * Frames the ring dropped (`copyFrom` null) are simply untimed.
   */
  private readonly labelsBySeq = new Map<number, string[]>();
  /** Smoothed milliseconds per label. */
  readonly ms = new Map<string, number>();
  constructor(private readonly device: GPUDevice, disposer: Disposer, readonly enabled: boolean, readonly capacity = 32) {
    this.query = enabled ? disposer.track(device.createQuerySet({ type: 'timestamp', count: capacity * 2 })) : null;
    this.resolve = enabled ? disposer.track(device.createBuffer({ size: capacity * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })) : null;
    this.ring = enabled ? new ReadbackRing(device, disposer, capacity * 16, 3, 'timestamps') : null;
  }

  /** The timestampWrites for one pass, or undefined when timing is off or full this frame. */
  pass(label: string): GPUComputePassTimestampWrites | undefined {
    if (!this.query || this.labels.length >= this.capacity) return undefined;
    const i = this.labels.length;
    this.labels.push(label);
    return { querySet: this.query, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 };
  }

  /**
   * The same, for a render pass. The two descriptors have the same shape and
   * the same query set; they are separate types only because WebGPU says so.
   */
  renderPass(label: string): GPURenderPassTimestampWrites | undefined {
    return this.pass(label) as GPURenderPassTimestampWrites | undefined;
  }

  /** At the end of the frame's encoding: resolve what was written this frame. */
  resolveInto(encoder: GPUCommandEncoder): void {
    if (!this.query || !this.resolve || !this.ring || !this.labels.length) { this.labels = []; return; }
    encoder.resolveQuerySet(this.query, 0, this.labels.length * 2, this.resolve, 0);
    const buf = this.ring.copyFrom(encoder, this.resolve);
    if (buf) this.labelsBySeq.set(this.ring.issued, this.labels);
    this.pending = buf;
    this.labels = [];
  }

  /** After the submit: start the read, and fold in whatever frame last came back. */
  afterSubmit(): void {
    if (this.pending && this.ring) { this.ring.collect(this.pending); this.pending = null; }
    const data = this.ring?.latest;
    const landed = this.ring?.landed ?? -1;
    const labels = this.labelsBySeq.get(landed);
    if (!data || !labels) return;
    for (const seq of this.labelsBySeq.keys()) {
      if (seq < landed) this.labelsBySeq.delete(seq);
    }
    const t = new BigInt64Array(data);
    const seen = new Set<string>();
    /*
      Clip overlapping pass intervals against the frame's high-water mark so
      Apple Silicon Metal TBDR overlapping render passes (whose vertex/tiler
      timestamps fire back-to-back within microseconds while fragment work
      pipelines behind an earlier pass) do not double-count shared GPU wall
      time into `frameGpuMs`. Non-overlapping passes (where `begin >= hi`) are
      unaffected.
    */
    let hi: bigint | null = null;
    labels.forEach((label, i) => {
      const begin = t[i * 2];
      const end = t[i * 2 + 1];
      const rawMs = Number(end - begin) / 1e6;
      if (!(rawMs >= 0 && rawMs < 1000)) return;
      const start = hi !== null && begin < hi ? hi : begin;
      const ms = end > start ? Number(end - start) / 1e6 : 0;
      if (hi === null || end > hi) hi = end;
      seen.add(label);
      const prev = this.ms.get(label);
      this.ms.set(label, prev === undefined ? ms : prev + (ms - prev) * 0.1);
    });
    /*
      A stage that stopped running has to fall to zero, not hold its last
      reading.
      
      Turning dye diffusion off skips four Jacobi passes and the solver
      measurably took 14% more steps a second for it — while this went on
      reporting the stage at 1.31 ms, the number it had been at before,
      because nothing was writing it any more and the map kept what it had.
      A profiler that reports the cost of work that is not being done is
      worse than one that reports nothing: it sent me looking for why the
      saving had not arrived when it had.
      
      Decayed rather than deleted, on the same time constant as everything
      else, so a stage that runs on alternate frames reads as half its cost
      rather than flickering between the full number and nothing.
    */
    for (const [label, prev] of this.ms) {
      if (!seen.has(label)) this.ms.set(label, prev * 0.9);
    }
  }
}

/**
 * What a pass that lives in a file of its own is handed so it can time itself:
 * it asks for a place by its label when it begins, and gets the timestampWrites
 * of whichever profiler its encoder belongs to (the stage's for the drawing, a
 * solver's for what a step encodes), or undefined when timing is off or full.
 *
 * A function, not a ready descriptor, because one call to such a file begins
 * up to eleven passes and which of them run is decided inside it: a place
 * handed over for a pass that then does not begin would be resolved holding
 * the last frame's times, and the profiler would go on charging a frame for
 * work it did not do. One type serves compute and render passes, whose
 * descriptors have the same shape (`GpuProfiler.renderPass`).
 *
 * Why every pass has to ask (PLAN 19ak, the week's review item A9): the Auto
 * quality governor steers on the sum of these places (`lib/gpuPasses.ts`
 * `frameGpuMs`), so a pass begun without one is GPU time the governor cannot
 * see. The lens, Living Matter, the optics, the pour map and the nematic field
 * arrived with twenty-two such passes between them, and on their looks the
 * governor read a frame as cheaper than it was and held quality it should
 * have shed (`npm run posttimed`).
 */
export type PassTiming = (label: string) => GPUComputePassTimestampWrites | undefined;

// ── Errors ───────────────────────────────────────────────────────────

/**
 * Under ?debug, a validation scope around `fn`, logged with its label: the
 * uncaptured-error event says something failed, a scope says where.
 */
export async function scoped<T>(device: GPUDevice, label: string, fn: () => T, debug: boolean): Promise<T> {
  if (!debug) return fn();
  device.pushErrorScope('validation');
  const out = fn();
  const err = await device.popErrorScope();
  if (err) console.error(`WebGPU validation error in ${label}:`, err.message);
  return out;
}

// ── Debug hook for pipeline failure simulation (S17) ─────────────────

if (typeof window !== 'undefined') {
  const w = window as unknown as {
    chromaglassFailPipeline?: (name: string) => void;
    chromaglassResetFailures?: () => void;
    chromaglassDebug?: unknown;
    location?: Location;
  };
  w.chromaglassFailPipeline = (name: string) => PipelineCache.failPipeline(name);
  w.chromaglassResetFailures = () => PipelineCache.resetFailures();

  try {
    const params = new URLSearchParams(window.location.search);
    const fail = params.get('failPipeline');
    if (fail) PipelineCache.failPipeline(fail);
  } catch { /* ignore */ }
}
