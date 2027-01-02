/**
 * The device's start: a GPU device asked for, the show's pipelines built
 * ahead on it, the stage it becomes, that stage's errors and its loss, and the
 * renderer the frame draws through, handed to `startWith` (PLAN 50c-6, the
 * frame loop's sixth piece out of React).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx`: `startWith`, and the block that began
 * "The device first, then the pipelines, then the show" and ran to the one
 * call of `startWith`, the end of `WebGPUStage.start(canvas)`'s second
 * `then`. The component calls `startDevice` where that block was.
 *
 * The one thing that changed shape is the state it writes. The effect kept the
 * stage, the passes built on it, the renderer, the timers and `cancelled` as
 * its own `let`s, which a moved piece can read through a getter but cannot
 * assign. They are now fields of `gpu` (`gpuState.ts`), the one object the
 * engine makes per device's life and every piece is handed, and the effect
 * reads and writes the same fields (50c-6a renamed them there first, by
 * symbol). So nothing here is a getter or a setter: `gpu.stage = s` is what
 * `stage = s` was, a store, and the draw builds and lets go of its passes on
 * `gpu.camera`, `gpu.chain` and `gpu.projector` with no call in between.
 *
 * Everything else the block used from the component comes in `refs`, under
 * its own name: the component's refs (`Box`es), its three state setters, the
 * guards and the governor's feed (already engine functions, `guards.ts` and
 * `governor.ts`), the effect's `size` and `render`, and `c01`, the
 * component's clamp. One ref is typed by the part the block touches: the
 * settings box carries the component's own `VisualizerSettings`, which the
 * engine may import, so it is whole; `layPlateRef` holds the component's
 * `layPlate`, typed by its call.
 *
 * Frame-path cost: none new. `gpuRenderer.drawFrame` is the draw every frame
 * calls, and it was in this block before the move; since 50c-7 its body is
 * `frame/draw.ts`'s `makeDraw`, called once here when the device comes up,
 * where the arrow was written, so its closure is still made once. Its reads
 * of `gpu.<pass>` are field loads where they were variable loads.
 */
import type { Box } from './types';
import { failGpu, type GpuState, type TellDevice } from './gpuState';
import { ringDrawn, ringHeld, ringLay, ringLost, ringReport, ringUp, type LiquidRing } from './liquidRing';
import { darkAsked, darkDevice, darkLine } from './lossDark';
import type { Guards } from './guards';
import type { GovernorFeed } from './governor';
import { makeDraw } from './frame/draw';
import { WebGPUStage } from '../gpu/stage';
import { WebGPUFluid, CARRY_COURANT, CARRY_SUBSTEPS, CARRY_GRID, CARRY_RATE } from '../gpu/fluid';
import { frameGpuMs, framePasses, solverStepMs } from '../gpu/gpuTimes';
import { GpuLag } from '../gpu/gpuLag';
import { TAKE_OVER_KEYS, moveWay } from '../gpu/fluid/move';
import { makeSolverSwap, type SwapBuildOpts } from './solverSwap';
import { WebGPUPlate } from '../gpu/plate';
import { WebGPUFrameProbe } from '../gpu/probe';
import type { PostTest } from '../gpu/post';
import { isGpuFailure } from '../gpu/device';
import { viewTally } from '../gpu/viewRenew';
import { kitSelfTest, pressureSelfTest } from '../gpu/selftest';
import { prepareShow } from '../gpu/prepare';
import { openingOf } from '../gpu/opening';
import type { BubbleField } from '../lib/bubbles';
import { standbyHand } from '../lib/standbyHand';
import * as crashLog from '../lib/crashLog';
import { introQuiet } from '../lib/intro';
import type { FlashGuard } from '../lib/flashGuard';
import type { QualityGovernor } from '../lib/governor';
import type { CarryReading } from '../lib/carryWatch';
import { GRID_SIZE } from '../sim/constants';
import { STAGE_TIMINGS, KERNEL_TIMINGS, PREPARE_OFF, SWAP_OFF, RECOVERY_TRIES, ERROR_STORM, recoveryWaitMs, recoveryRemainingMs } from '../sim/stepping';
import type { FluidSimulation } from '../sim/fluidSimulation';
import type { FrameView, LookPhase, PlateRenderer } from '../sim/frameTypes';
import type { VisualizerSettings } from '../types';

/** What the device's start reads and calls from the component and the effect, each under its own name there. */
export interface StartRefs {
  fluidsRef: Box<FluidSimulation[]>;
  bubblesRef: Box<BubbleField>;
  settingsRef: Box<VisualizerSettings>;
  governorRef: Box<QualityGovernor | null>;
  gpuSupportedRef: Box<boolean | null>;
  recoveryTriesRef: Box<number>;
  selfHealsRef: Box<number[]>;
  glLostRef: Box<boolean>;
  plateKeptRef: Box<boolean>;
  /** The liquid kept against a lost device, laid on the next (PLAN 54r-4, liquidRing.ts). */
  liquidRingRef: Box<LiquidRing>;
  isDraftRef: Box<boolean>;
  isActiveRef: Box<boolean>;
  livePresetRef: Box<string>;
  layPlateRef: Box<(presetId: string, layBack?: boolean, phase?: LookPhase) => void>;
  phaseLaysRef: Box<number>;
  flashRef: Box<FlashGuard>;
  flashGainRef: Box<number>;
  drainFrameRef: Box<number>;
  postForceRef: Box<boolean>;
  postTestRef: Box<PostTest | null>;
  fxFrameRef: Box<number>;
  fxSeedRef: Box<number>;
  fxHoldRef: Box<number | null>;
  plateAtRef: Box<((clientX: number, clientY: number) => { x: number; y: number }) | null>;
  magnetHandRef: Box<{ x: number; y: number; at: number } | null>;
  lastMagnetRef: Box<{ x: number; y: number; strength: number; height: number; radius: number; held: boolean; field: number } | null>;
  /** The host's ear for what became of the device: the failure screen, the lost-device caption, and the plate built again (PLAN 50d-5c-1). */
  tellDevice: TellDevice;
  healStage: Guards['healStage'];
  outOfMemory: Guards['outOfMemory'];
  scopedFrame: Guards['scopedFrame'];
  upload: Guards['upload'];
  scopeNext: Guards['scopeNext'];
  govern: GovernorFeed['govern'];
  /** The effect's canvas sizing: sets the canvas's pixels and returns the device-pixel ratio it used. */
  size: () => number;
  /** The effect's frame: draws one and asks for the next. */
  render: (ts?: number) => void;
  /** The component's clamp to [0, 1]. */
  c01: (v: number) => number;
}

const SCREEN_HOLD_REASONS: readonly [number, string][] = [
  [1, 'live stack stream'],
  [2, 'projector output'],
  [4, 'camera without post chain'],
  [8, 'draft render'],
  [16, 'live plate stream'],
  [32, 'TV feed'],
  [64, 'NDI Out'],
  [128, 'held SDR'],
];

function screenWhy(stage: WebGPUStage, mask: number): string {
  if (!stage.screen.hdr || stage.hdrNow) return stage.screen.why;
  if (stage.frames === 0 && mask === 0) return stage.screen.why;
  const reasons: string[] = [];
  for (const [bit, label] of SCREEN_HOLD_REASONS) if (mask & bit) reasons.push(label);
  return `SDR now: ${reasons.length ? reasons.join(', ') : 'window is on an SDR screen'}`;
}

/** Ask for a device and bring the show up on it; everything it makes lands in `gpu`. */
export function startDevice(canvas: HTMLCanvasElement, gpu: GpuState, refs: StartRefs): void {
  const {
    fluidsRef, bubblesRef, settingsRef, governorRef, gpuSupportedRef, recoveryTriesRef, selfHealsRef,
    glLostRef, plateKeptRef, liquidRingRef, isDraftRef, isActiveRef, livePresetRef, layPlateRef, phaseLaysRef,
    flashRef, flashGainRef, drainFrameRef, postForceRef, postTestRef, fxFrameRef, fxSeedRef, fxHoldRef,
    plateAtRef, magnetHandRef, lastMagnetRef, tellDevice,
    healStage, outOfMemory, scopedFrame, upload, scopeNext, govern, size, render, c01,
  } = refs;

  /** The renderer is up: size it, give the governor its ladder, and go. */
  const startWith = (r: PlateRenderer) => {
    gpu.renderer = r;
    govern(r, true);
    r.resize();
    render();
  };

  /*
    The device first, then the pipelines, then the show. The solver's first
    step used to ask for forty-four pipelines on the frame, and on a Mac
    with a cold shader cache the GPU process compiled them before it would
    present another frame: nine seconds of a stopped plate a few seconds
    into every CI run (`gpu/prepare.ts`). Built ahead, what the look opens
    with compiles while the starting frame is up and the first step finds
    it waiting; the rest compiles behind the show.
  */
  // Coming back from a loss, the clock on the dark is cut here and where the device arrives (lossDark.ts, PLAN 54r-4b).
  darkAsked(liquidRingRef.current.dark, performance.now());
  void WebGPUStage.start(canvas).then(async (s) => {
    if (gpu.cancelled || isGpuFailure(s)) return s;
    darkDevice(liquidRingRef.current.dark, performance.now());
    // `?prepare=0` opens the show the old way, every pipeline built on the
    // frame that first needs it: `npm run startup`'s control, so a run
    // measures the freeze it guards against as well as its absence.
    // The thin gap's pipelines too, which otherwise wait for nothing but
    // build behind the old plate (WebGPUFluid.buildAhead says why).
    // `?swap=0`: a grid move as it was made before PLAN 47p-7c-2t, `npm run gridmove`'s control; `?swap=beside`, only the build beside it off.
    if (SWAP_OFF) { moveWay.ahead = SWAP_OFF === 'beside'; moveWay.beside = false; }
    if (PREPARE_OFF) { WebGPUFluid.buildAhead = false; return s; }
    /*
      Never the reason the show does not open. The builds themselves cannot
      fail (a pipeline that will not build ahead is left to the frame), but
      the lists are written by hand, and a kernel renamed under one throws
      while it is being read. Before this that name threw inside a frame,
      where the loop catches it; out here nothing would have, and the page
      would have sat on its starting frame with a live device and no stage.
    */
    gpu.preparing = s.device;
    try {
      // What the look now up turns on: the opening's, or the one on when a
      // lost device is replaced mid-show, and its oil (`gpu/opening.ts`).
      // The intro held still until the opening is built (`Quiet` in
      // gpu/prepare.ts says why), and the builds counted on its line.
      const got = await prepareShow(s.device, s.format, { float32Filterable: s.gpu.float32Filterable, quiet: introQuiet }, openingOf(settingsRef.current, fluidsRef.current.some((f) => f.oilPending)));
      if (got.timedOut || got.ready < got.asked) {
        console.warn(`ChromaGlass: ${got.ready} of ${got.asked} pipelines built ahead in ${got.ms} ms${got.timedOut ? ' (stopped waiting)' : ''}; the rest are built on the frame.`);
      }
    } catch (err) {
      console.warn('ChromaGlass: the pipelines could not be built ahead; the frame builds them.', err);
    } finally {
      gpu.preparing = null;
    }
    return s;
  }).then((s) => {
    // Too late: this effect has already been torn down. Destroy the device
    // and nothing else — `dispose` would also unconfigure the canvas, and in
    // React's development double-run the canvas is the one the second run
    // is already drawing on, so its next `getCurrentTexture` threw and the
    // loop died (S12). Only in dev, but it looked exactly like the real
    // thing and cost a hunt.
    if (gpu.cancelled) { if (!isGpuFailure(s)) s.device.destroy(); return; }
    if (isGpuFailure(s)) {
      // Coming back from a loss, the answer is usually "not yet" rather
      // than "never": ask again, backing off, for about two and a half minutes.
      // The same holds for a performer who reloads while the GPU is still coming
      // back: the stored crash log knows a load minutes ago drew or lost a device
      // (PLAN 55-20b), so do not drop straight to the first-run page.
      const tries = recoveryTriesRef.current;
      const priorLost = !glLostRef.current && !isDraftRef.current && s.failure !== 'no-webgpu' && crashLog.priorLoadDrew();
      if ((glLostRef.current || priorLost) && tries < RECOVERY_TRIES) {
        if (priorLost) glLostRef.current = true;
        recoveryTriesRef.current = tries + 1;
        const wait = recoveryWaitMs(tries);
        console.warn(`ChromaGlass: no device yet after a loss (${s.failure}: ${s.detail}); asking again in ${wait / 1000}s.`);
        tellDevice({ type: 'lost', lost: true, leftMs: recoveryRemainingMs(tries) });
        gpu.retryTimer = setTimeout(() => tellDevice({ type: 'rebuild' }), wait);
        return;
      }
      console.error(`ChromaGlass needs WebGPU: ${s.failure} (${s.detail})`);
      failGpu(gpu, tellDevice, s);
      return;
    }
    gpu.stage = s;
    const bornAt = performance.now();
    /*
      A device that has held for five seconds is a recovery that worked, and
      the count of tries starts again. Before this it only started again when
      a device that had lived that long was *lost*, so recoveries in quick
      succession — a heal, then a loss, then another — kept adding to one
      count across unrelated incidents, and a long session could spend all
      its tries and put up the permanent screen on a loss it would
      otherwise have come back from. The soak's hung-request check found it.
    */
    gpu.healthyTimer = setTimeout(() => {
      if (gpu.stage !== s) return;
      recoveryTriesRef.current = 0;
      // And the ring's tries (PLAN 54r-4); the stand-by card off again if the ring put it on.
      if (ringHeld(liquidRingRef.current)) standBy(liquidRingRef.current, false);
    }, 5000);
    // A new device is a new chance for the solver, whatever the last one
    // managed; the failure screen's "Try again" relies on it too.
    gpuSupportedRef.current = null;

    /*
      Errors the device reports on its own, counted. One is a bug to log;
      one every frame is GPU objects gone invalid — a texture that did not
      allocate, a bind group built on it — and a plate that will stay black
      with a device that is still alive, which no loss handler hears about.
      So a sustained stream is treated as a loss: rebuild. Out of memory
      says so, and caps the grid first.
    */
    let errorWindowStart = 0;
    let errorsInWindow = 0;
    s.device.addEventListener('uncapturederror', (e) => {
      if (gpu.cancelled || gpu.stage !== s) return;
      const error = (e as GPUUncapturedErrorEvent).error;
      if (typeof GPUOutOfMemoryError !== 'undefined' && error instanceof GPUOutOfMemoryError) {
        outOfMemory(fluidsRef.current[0]?.gpu?.N ?? governorRef.current?.rung.grid ?? 0, error.message);
        return;
      }
      const now = performance.now();
      if (now - errorWindowStart > 3000) { errorWindowStart = now; errorsInWindow = 0; }
      if (++errorsInWindow === ERROR_STORM) healStage(`${ERROR_STORM} GPU errors in 3s (last: ${error?.message?.slice(0, 160) ?? 'unknown'})`);
    });
    // The report's GPU and its frame. `grabFrame` is the only read that
    // works: a presented WebGPU canvas reads back black.
    if (!isDraftRef.current) crashLog.provideReport({
      gpu: () => {
        const l = s.device.limits;
        return {
          label: s.gpu.label, gpuClass: s.gpu.gpuClass, fallback: s.gpu.fallback, format: s.format,
          limits: { maxTextureDimension2D: l.maxTextureDimension2D, maxBufferSize: l.maxBufferSize, maxStorageBufferBindingSize: l.maxStorageBufferBindingSize, maxComputeWorkgroupStorageSize: l.maxComputeWorkgroupStorageSize },
          lost: gpu.stage !== s,
        };
      },
      grab: () => (gpu.stage === s ? s.grabFrame() : null),
    });

    /*
      A solver at a grid, inside its own out-of-memory scope (see attachSolver
      below): a texture the GPU cannot hold comes back invalid, not thrown.
    */
    const buildSolver = (grid: number, opts?: SwapBuildOpts) => {
      s.device.pushErrorScope('out-of-memory');
      let solver: WebGPUFluid;
      try {
        solver = new WebGPUFluid(s.device, grid, GRID_SIZE, {
          float32Filterable: s.gpu.float32Filterable,
          timestamps: s.gpu.timestamps,
          kernelTimings: KERNEL_TIMINGS,
          skipClear: opts?.skipClear,
          dishMetres: opts?.dishMetres ?? opts?.prewarmFrom?.dishMetres,
        });
        if (opts?.prewarmFrom) {
          solver.prewarmFrom(opts.prewarmFrom);
          gpu.platePass?.prepareLayers(opts.layerCount ?? 1, grid, opts.prewarmFrom.regridNeeds.oilBodies);
        }
      } catch (err) { void s.device.popErrorScope().catch(() => {}); throw err; }
      solver.stageTimings = STAGE_TIMINGS;
      return { solver, oom: s.device.popErrorScope() };
    };
    // A grid move made beside the show (PLAN 47p-7c-2t, engine/solverSwap.ts).
    const swap = makeSolverSwap(
      s.device,
      buildSolver,
      (grid, why) => { if (!gpu.cancelled && gpu.stage === s) outOfMemory(grid, why); },
      () => gpu.platePass?.releaseStagedLayers(),
    );

    /**
     * The GPU, taken away (docs/webgpu-plan.md, P4).
     *
     * A projector plugged into a running laptop, a Mac switching between
     * its GPUs, a driver resetting under load: the device is lost and
     * every texture, buffer and pipeline with it. WebGPU has no event to
     * say it is back — there is no restore, only a new device — so the
     * recovery is to ask for one, which is what bumping the epoch does:
     * this effect runs again from the top.
     *
     * `cancelled` is already set by then if the loss is our own teardown
     * destroying the device, so a normal unmount goes quietly.
     */
    s.lost.then((info) => {
      swap.drop();
      if (gpu.cancelled) return;
      console.error('WebGPU device lost:', info.reason, info.message);
      crashLog.deviceLost(info.reason);
      // A device that dies as soon as it is made is not "back"; asking for
      // the next one at once only feeds a loop of them. Back off instead.
      const shortLived = performance.now() - bornAt < 5000;
      // Dropping rather than detaching skips a readback from a dead
      // device. The plate is carried across on its last readback (S1),
      // unless the stage has already been rebuilt once in the last minute:
      // then the plate may be what is broken, and a fresh look is safer.
      const recentHeals = selfHealsRef.current.filter((t) => performance.now() - t < 60_000).length;
      const keep = recentHeals < 2;
      ringLost(liquidRingRef.current, performance.now(), keep);
      let kept = fluidsRef.current.length > 0;
      for (const fluid of fluidsRef.current) kept = fluid.dropGpu(keep) && kept;
      plateKeptRef.current = keep && kept;
      gpu.camera = null;
      gpu.projector = null;
      gpu.probe = null;
      gpu.stage = null;
      flashRef.current.reset();
      flashGainRef.current = 1;
      glLostRef.current = true;
      tellDevice({ type: 'lost', lost: true });
      if (shortLived && recoveryTriesRef.current < RECOVERY_TRIES) {
        const tries = recoveryTriesRef.current++;
        const wait = recoveryWaitMs(tries);
        tellDevice({ type: 'lost', lost: true, leftMs: recoveryRemainingMs(tries) });
        gpu.retryTimer = setTimeout(() => tellDevice({ type: 'rebuild' }), wait);
      } else {
        recoveryTriesRef.current = 0;
        tellDevice({ type: 'rebuild' });
      }
    });

    // Coming back from one. The dye lived in the solver's textures and they
    // died with the device, but the last readback did not: the loss handler
    // put it back into the CPU arrays, and the solver the loop attaches next
    // opens on it — the same plate, a frame or two old (S1). Only when there
    // was nothing to carry, or the stage has been rebuilt twice in a minute,
    // is the look laid again instead.
    //
    // Since PLAN 54r-4 the plate comes back whole when it can: the liquid kept
    // every few seconds (the mix, the ferrofluid, the poured liquids, the
    // reactions, with the dye and the flow of the same moment) is put on this
    // device as each layer's carry, which its first solver takes over as it
    // takes a governor's move; the frame-old dye above is set aside for it.
    // With nothing kept, the dye alone as before; past three short-lived
    // tries, the look laid fresh and the stand-by card on the stream.
    if (glLostRef.current) {
      const ring = liquidRingRef.current;
      const laid = ringLay(ring, s.device, fluidsRef.current, performance.now());
      const kept = plateKeptRef.current || laid > 0;
      plateKeptRef.current = false;
      if (!kept) layPlateRef.current(livePresetRef.current, true);
      if (ring.spent && !ring.looping) standBy(ring, true);
      ringUp(ring, performance.now());
      glLostRef.current = false;
      tellDevice({ type: 'lost', lost: false });
      crashLog.recovered(`a new device (${s.gpu.label}), ${laid > 0 ? `the plate carried across with its liquid (${ring.last})` : kept ? 'the plate carried across (its dye alone)' : `${livePresetRef.current} laid again${ring.spent ? ' (the ring\'s tries ran out: stand-by on)' : ''}`}`);
    }

    /**
     * WebGPU's side of the bargain (docs/webgpu-plan.md, P3).
     *
     * The solver is wired and so is the picture: the show's own loop
     * runs, the fields live in `gpu/fluid.ts`, and the composite draws
     * them over the three pictures the page hands across each frame —
     * then the camera, the post chain and the projector in turn, and the
     * flash probe reads back what the wall got.
     */
    const plate = new WebGPUPlate(s.device, s.format);
    gpu.platePass = plate;
    /*
      Every layer's carries as one reading (PLAN 53-2, lib/carryWatch.ts): the
      fastest face of any, and the capped steps of all. One object for the
      life of the renderer, refilled each frame.
    */
    const carryNow: CarryReading = { speed: 0, capped: 0, clamped: 0, cap: CARRY_COURANT * CARRY_SUBSTEPS, capGrid: CARRY_GRID, capRate: CARRY_RATE };
    const carryOf = (fluids: readonly FluidSimulation[]): CarryReading | null => {
      let any = false;
      carryNow.speed = 0; carryNow.capped = 0; carryNow.clamped = 0; carryNow.where = null; carryNow.edgeRate = 0;
      for (const f of fluids) {
        if (!(f.gpu instanceof WebGPUFluid) || !f.gpu.thinGapLive) continue;
        const h = f.gpu.carryHeard, n = f.gpu.N;
        any = true;
        // The fastest face yet and where, by the share of the plate it crossed (PLAN 47p-7c-2w-d-3).
        if (h.peak && (!carryNow.where || h.peak.courant / n > carryNow.where.courant / carryNow.where.grid)) carryNow.where = { ...h.peak, grid: n };
        carryNow.speed = Math.max(carryNow.speed, h.speed);
        // And the slowest rate any layer's oil edge holds at (PLAN 53-16r): the governor does not halve the rate under it.
        carryNow.edgeRate = Math.max(carryNow.edgeRate ?? 0, h.edge);
        carryNow.capped += h.capped;
        carryNow.clamped += h.clamped;
      }
      return any ? carryNow : null;
    };
    // One question of this device, asked on its first painted frame (drawFrame below): is the picture done? The answer starts
    // the fade and ends the dark. A lost device answers too, and is not heard: the next one's first picture is the end of it.
    let firstAsked = false;
    const firstDone = (): void => {
      if (gpu.cancelled || gpu.stage !== s) return;
      const dark = ringDrawn(liquidRingRef.current, performance.now());
      if (dark) crashLog.record('info', 'gpu', darkLine(dark));
    };
    const gpuRenderer: PlateRenderer = {
      info: { renderer: s.gpu.label, gpuClass: s.gpu.gpuClass },
      maxTexture: s.device.limits.maxTextureDimension2D,
      resize: () => { size(); },
      attachSolver(fluid, wantRes) {
        if (wantRes <= 0) {
          swap.drop(fluid);
          if (fluid.gpu) fluid.detachGpu(false);
          return true;
        }
        if (fluid.gpu && fluid.gpu.N === wantRes) { swap.drop(fluid); return true; }
        try {
          /*
            A move from a grid the plate is playing on is made beside it: the
            new solver built while the old one plays on, and the plate carried
            across a frame or two later (engine/solverSwap.ts, which says why
            the peak this costs is one layer's and not the show's).
          */
          if (fluid.gpu && moveWay.beside) { swap.move(fluid, wantRes, fluidsRef.current.length); return true; }
          /*
            The first solver, a new device's, a render's, and `?swap=0`'s
            control: the old solver, if any, goes before the new one is built.
            `detachGpu` carries the field to the CPU arrays, and the new solver
            starts from them as before.
          */
          if (fluid.gpu) fluid.detachGpu();
          /*
            And out of memory is not an exception. A texture the GPU cannot
            hold comes back as an invalid object, silently, and every frame
            after that draws nothing — the black plate with a live device
            that no loss handler ever hears about. The scope is how it is
            heard: if it catches one, this solver is dropped and the
            governor steps down (see `outOfMemory`).
          */
          const { solver, oom } = buildSolver(wantRes);
          fluid.attachGpu(solver);
          void oom.then((err) => {
            if (!err || gpu.cancelled || gpu.stage !== s) return;
            // Keeping the plate: this solver never spoke, so what comes back
            // is the seed it opened on, and the smaller one opens on that.
            if (fluid.gpu === solver) fluid.dropGpu(true);
            outOfMemory(wantRes, err.message);
          }, () => { /* the device went; the loss handler has it */ });
          return true;
        } catch (err) {
          /*
            No degraded show (docs/webgpu-plan.md, the decision).

            Dropping to the CPU solver is what this used to do, and while
            WebGPU was behind a flag that was a reasonable way to keep
            drawing. It is not one now: this stage samples the solver's
            textures, so a field on the CPU is a field it cannot draw —
            the plate would simulate perfectly well behind a black screen,
            which is the failure CI found on the ladder's bottom rung.

            So say so instead. A machine that cannot run the solver gets
            the same screen as a machine with no WebGPU at all.
          */
          // A move beside that would not build leaves the plate on the grid it was playing.
          if (!(fluid.gpu && moveWay.beside)) fluid.dropGpu();
          /*
            But first, smaller. A grid that will not allocate is far more
            often a GPU short of memory — a projector's framebuffer added
            mid-set, another tab, the rung the governor had just climbed to
            — than a GPU that cannot run the show, and this used to end the
            show on the spot, with no way back but a reload. So the governor
            drops a rung and never climbs back to this one; the next frame
            attaches there. Only the bottom rung failing is the screen.
          */
          const governor = governorRef.current;
          if (governor && governor.failRung(performance.now() * 0.001)) {
            console.warn(`ChromaGlass: the solver would not start at ${wantRes}²; stepping down a rung.`, err);
            return true;
          }
          console.error('ChromaGlass: the WebGPU solver would not start.', err);
          failGpu(gpu, tellDevice, {
            failure: 'no-adapter',
            detail: `the solver would not start at ${wantRes}²: ${String(err).slice(0, 120)}`,
          });
          return false;
        }
      },
      /*
        And after each frame's draw, the last of its submits, how far the GPU
        runs behind them, for the governor (PLAN 47p-7c-2n, gpu/gpuLag.ts):
        one probe in flight, the two closures made once per device.
      */
      drawFrame: ((draw, lag) => (view: FrameView, fluids: FluidSimulation[]) => {
        const seen = draw(view, fluids);
        governorRef.current?.hearLag(lag.probe(gpu.stage?.device.queue));
        // And count the frame until the GPU has done it: the draw gate holds the show to two ahead (13-native-1c).
        gpu.ahead.sent(gpu.stage?.device.queue, performance.now());
        // A new device's first picture, once the GPU has done it: the fade up starts and the dark is read (54r-4b).
        if (liquidRingRef.current.fadeArmed && !firstAsked && gpu.stage?.painted) {
          firstAsked = true;
          // A queue that will not say (a device behind another's bindings) is taken as done: the plate is never left held black.
          try { gpu.stage.device.queue.onSubmittedWorkDone().then(firstDone, firstDone); } catch { firstDone(); }
        }
        return seen;
      })(makeDraw(canvas, s, plate, gpu, {
        fluidsRef, bubblesRef, isActiveRef, drainFrameRef, isDraftRef, upload, scopedFrame, scopeNext, c01,
      }), new GpuLag()),
      /*
        What the GPU spent, from the profilers (`gpu/gpuTimes.ts`, whose
        arithmetic `npm run passtimes` holds in node): the drawing plus one
        solver step per layer for each step the loop took, for the governor;
        and, for `?debug`'s readout under the grid (PLAN 14ab-17), every
        pass by name in ms a frame.
      */
      gpuFrameMs: (steps: number) => frameGpuMs(gpu.stage, fluidsRef.current, steps),
      gpuStepMs: () => (gpu.stage ? solverStepMs(fluidsRef.current) : 0),
      gpuPasses: (sps: number, frameMs: number) => framePasses(gpu.stage, fluidsRef.current, sps, frameMs),
      carry: () => carryOf(fluidsRef.current),
      debug: () => ({
        // The carries' fastest face and capped steps (PLAN 53-2), for 53-2c's Mac check and 54r-1a's soak.
        carry: carryOf(fluidsRef.current) && { ...carryNow },
        // Grid moves made beside the show on this device (PLAN 47p-7c-2t), for `npm run gridmove`.
        gridMoves: swap.made,
        gridMoveKeys: [...TAKE_OVER_KEYS],
        webgpu: gpu.stage && {
          label: gpu.stage.gpu.label, gpuClass: gpu.stage.gpu.gpuClass, fallback: gpu.stage.gpu.fallback,
          timestamps: gpu.stage.gpu.timestamps, format: gpu.stage.format, frames: gpu.stage.frames,
          // Of those, the frames that drew the plate (55-20d): the one to read for "the plate draws".
          paintedFrames: gpu.stage.paintedFrames,
          // Frames this stage skipped for want of a canvas texture (13-native-6b-17), for `npm run enginehelper`'s lost-device control (6b-17b).
          skipped: gpu.stage.skipped,
          // What the screen can show (52-3) and whether this frame was shown in it: on the owner's M5 Max this should read hdr true.
          screen: { ...gpu.stage.screen, now: gpu.stage.hdrNow, top: gpu.stage.screenTop, why: screenWhy(gpu.stage, gpu.screenMask) },
          // Texture views made again before WebKit's lists on them grow (`gpu/viewRenew.ts`), for `npm run gpugrow`.
          views: viewTally(),
          cpuMs: +gpu.cpuMs.toFixed(3),
          timings: Object.fromEntries(gpu.stage.profiler.ms),
          /**
           * The solver's own passes, per layer. It keeps a profiler of
           * its own — the stage's only sees what the stage encodes — and
           * without this the expensive half of a frame at the top rungs
           * was the half nothing reported.
           */
          solver: fluidsRef.current.map((f) => (
            f.gpu instanceof WebGPUFluid ? Object.fromEntries(f.gpu.profiler.ms) : null
          )),
          /**
           * Ask the step to time itself stage by stage (H0), or stop.
           *
           * `solver` above says a step costs 9 ms and nothing about which
           * of its hundred-odd dispatches that is. Turned on, every stage
           * gets its own pass and its own timestamps, and `solver` names
           * them: squeeze, viscosity, project 1, advect velocity, project
           * 2, forces, current, dye diffuse, advect dye, dye grid, sharpen, grain,
           * decay. It costs a dozen pass boundaries a step, so the total
           * reads a little high — the shares are the point, not the sum.
           */
          /** Per layer on a thin gap, the substeps its carries last ran and the most this step encoded for them (`reads.ts`, substepsAsked); null off one. */
          carrySubsteps: fluidsRef.current.map((f) => (f.gpu instanceof WebGPUFluid && f.gpu.thinGapLive ? { asked: f.gpu.substepsAsked, encoded: f.gpu.substepsNow } : null)),
          /** Per layer, the kernel passes `?stages=kernels` could not time for want of a slot: its shares are whole only at 0 (`gpu/fluid/kernelPass.ts`). */
          untimedKernels: fluidsRef.current.map((f) => (f.gpu instanceof WebGPUFluid ? f.gpu.kernels?.untimed ?? 0 : 0)),
          stageTimings: (on: boolean) => {
            for (const f of fluidsRef.current) {
              if (f.gpu instanceof WebGPUFluid) { f.gpu.profiler.ms.clear(); f.gpu.stageTimings = on; }
            }
            return on;
          },
          /**
           * The spun dish's swirl held off (`on` false) or let run, for
           * `npm run swirlcost` (PLAN 22k), and every layer's count of the
           * steps taken and the steps that ran it since the page opened.
           */
          swirl: (on?: boolean) => {
            if (on !== undefined) WebGPUFluid.swirlHeldOff = !on;
            return fluidsRef.current.map((f) => (f.gpu instanceof WebGPUFluid ? { ...f.gpu.swirlCount, heldOff: WebGPUFluid.swirlHeldOff } : null));
          },
          /** The lead plate's swirl stage timed on the GPU (WebGPUFluid.benchSwirl). */
          benchSwirl: async (reps: number, thin: boolean) => {
            const g = fluidsRef.current[0]?.gpu;
            return g instanceof WebGPUFluid ? await g.benchSwirl(reps, thin) : null;
          },
        },
        /** The picture as RGBA rows, drawn and copied in one task (a presented WebGPU canvas reads black). */
        grabFrame: () => gpu.stage?.grabFrame() ?? null,
        /** The air field (H6), for `npm run bubbles` to ask where the air is. */
        /** Whether the phase is being stepped, and how much is on the plate. */
        phaseState: () => {
          const g = fluidsRef.current[0]?.gpu;
          return g instanceof WebGPUFluid ? { live: g.phaseIsLive } : null;
        },
        /** The second phase (H7), for the harness. */
        /** Where the hand holds the magnet (plate units), while it does. */
        magnetHand: () => magnetHandRef.current,
        /**
         * Where on the plate a hand at this window point would land (plate
         * units, unrounded): the pointer's own mapping, turn and closeup and
         * all, so `npm run magnet` can lay its drag out on the plate rather
         * than across the window.
         */
        plateAt: (clientX: number, clientY: number) => plateAtRef.current?.(clientX, clientY) ?? null,
        magnetNow: () => lastMagnetRef.current,
        phaseLays: () => phaseLaysRef.current,
        readPhase: async () => {
          const lead = fluidsRef.current[0];
          return lead?.gpu instanceof WebGPUFluid ? await lead.gpu.readPhase() : null;
        },
        /** The gap between the glasses and its rate, for the press checks. */
        readSqueeze: async () => {
          const lead = fluidsRef.current[0];
          return lead?.gpu instanceof WebGPUFluid ? await lead.gpu.readSqueeze() : null;
        },
        readAir: async () => {
          const lead = fluidsRef.current[0];
          return lead?.gpu instanceof WebGPUFluid ? await lead.gpu.readAir() : null;
        },
        /** The kit checked on this GPU: a compute pipeline, a ping-pong pair, the readback ring, the profiler. */
        kitSelfTest: () => (gpu.stage ? kitSelfTest(gpu.stage.device, gpu.stage.gpu.timestamps) : null),
        /**
         * Twelve red-black sweeps against twenty-four Jacobi passes on one
         * divergence field, by the residual each leaves (H2). The claim
         * that halving the projection costs nothing is a textbook one
         * about someone else's problem until this is run on this GPU.
         */
        pressureSelfTest: () => (gpu.stage ? pressureSelfTest(gpu.stage.device) : null),
        /**
         * Take the device away, as a driver would. The recovery is the
         * app's own: a new device, a rebuilt stage, the look laid again.
         */
        loseDevice: () => { gpu.stage?.device.destroy(); },
        /** The liquid kept against a loss (PLAN 54r-4): how many moments, how old, how big, and the last lay. */
        ring: () => ({ ...ringReport(liquidRingRef.current, performance.now()), opened: fluidsRef.current.map((f) => f.openedOnCarry) }),
        /**
         * The projector's pass: built
         * only when it would change a pixel, so a harness asking whether
         * a mapping reached the engine asks this. One surface, one
         * question, either engine.
         */
        outputPass: gpu.projector,
        /**
         * The post chain, for `npm run fx`: what it is doing, and the four
         * hooks that set something, which write the show's own refs.
         */
        post: {
          active: !!gpu.chain,
          float: gpu.chain?.float ?? null,
          history: gpu.chain?.historySize ?? null,
          frame: fxFrameRef.current,
          force: (on: boolean) => { postForceRef.current = !!on; },
          test: (mode: 0 | 1 | 2, delay = 1) => { postTestRef.current = mode ? { mode, delay } : null; },
          seed: (n: number) => { fxSeedRef.current = n >>> 0; },
          /** Hold the effects' clock at one frame (null lets it run), so a frame can be drawn twice. */
          hold: (frame: number | null) => { fxHoldRef.current = frame === null ? null : frame >>> 0; },
          ringSelfTest: () => gpu.chain?.ringSelfTest() ?? null,
        },
        /** The guard's own state, and the luminance it is being fed. */
        flash: () => ({ ...flashRef.current.state, luminance: gpu.probe?.luminance ?? null }),
        /**
         * The reduction, against a frame whose mean is known by
         * construction: white rectangles on black, measured with a stall.
         */
        probeSelfTest: async (rects: [number, number, number, number][]) => {
          if (!gpu.stage) return null;
          if (!gpu.probe) gpu.probe = new WebGPUFrameProbe(s.device);
          const painted = gpu.stage.frame(gpu.probe.painter(gpu.stage.format, rects));
          if (!painted) return null;
          const lit = rects.reduce((a, [, , w, h]) => a + w * h, 0) / (canvas.width * canvas.height);
          return { mean: await gpu.probe.measureNow(painted), lit };
        },
        gpuFailure: gpu.failure,
      }),
    };
    startWith(gpuRenderer);
  });
}

/**
 * The stand-by card on the live stream, or off (PLAN 54r-0c), for the ring's
 * tries running out (PLAN 54r-4): the loop the stream shows while the plate is
 * put right, through the switch the stream hands in (lib/standbyHand.ts: the
 * engine bundles without React, so it cannot import the stream; no stream
 * loaded, or a worker host, means no card to put on). A card the operator put
 * on is left as it is, and only the ring's own is taken off.
 */
function standBy(ring: LiquidRing, on: boolean): void {
  const hand = standbyHand();
  if (!hand) return;
  if (on && hand.on()) return;
  if (on) ring.looping = true;
  void hand.set(on).then(() => {
    // Its own source, not `recovery`: the stream's switch resolves when it finishes, which can
    // land after the plate has stopped again, and a stand-by card moving is not a comeback (55-20c).
    crashLog.record('info', 'standby', on ? 'the stand-by card on the stream while the plate is laid again' : 'the stand-by card off: the plate held');
  }).catch(() => { /* the stream could not switch: the plate's recovery goes on */ });
}
