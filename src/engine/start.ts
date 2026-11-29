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
 * Frame-path cost: none new. `gpuRenderer.drawFrame` below is the draw every
 * frame calls, and it was in this block before the move: its closures are
 * made once, when the device comes up, as they were, and its reads of
 * `gpu.<pass>` are field loads where they were variable loads.
 */
import type { Box } from './types';
import type { GpuState } from './gpuState';
import type { Guards } from './guards';
import type { GovernorFeed } from './governor';
import { WebGPUStage } from '../gpu/stage';
import { WebGPUFluid } from '../gpu/fluid';
import { WebGPUPlate, pictureSize } from '../gpu/plate';
import { fillPlateUniforms } from '../gpu/plateUniforms';
import { WebGPUCamera, fillCameraUniforms } from '../gpu/camera';
import { WebGPUOutput, fillOutputUniforms } from '../gpu/output';
import { WebGPUFrameProbe } from '../gpu/probe';
import { WebGPUPadGrab } from '../gpu/padGrab';
import { WebGPUPostChain, type PostTest } from '../gpu/post';
import { isGpuFailure, type GpuFailure } from '../gpu/device';
import { kitSelfTest, pressureSelfTest } from '../gpu/selftest';
import { prepareShow } from '../gpu/prepare';
import { openingOf } from '../gpu/opening';
import { grabPadPicture, padPictureWanted } from '../lib/padPicture';
import { liveFrameSize } from '../lib/liveFrame';
import { outputIsIdentity, sourcesAskedFor } from '../lib/outputConfig';
import { sourceSettings } from '../lib/plateSources';
import { type BubbleField, MAX_BUBBLES } from '../lib/bubbles';
import * as crashLog from '../lib/crashLog';
import { introQuiet } from '../lib/intro';
import type { FlashGuard } from '../lib/flashGuard';
import type { QualityGovernor } from '../lib/governor';
import { GRID_SIZE } from '../sim/constants';
import { STAGE_TIMINGS, PREPARE_OFF, RECOVERY_TRIES, ERROR_STORM } from '../sim/stepping';
import { syncBubblesGpu } from '../sim/speciesPoll';
import type { FluidSimulation } from '../sim/fluidSimulation';
import type { LookPhase, PlateRenderer } from '../sim/frameTypes';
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
  /** The component's state setters: the failure screen, the lost-device screen, and the epoch that runs the effect again. */
  setGpuFailure: (failure: GpuFailure | null) => void;
  setGlLost: (lost: boolean) => void;
  setGlEpoch: (next: (n: number) => number) => void;
  /**
   * The failure screen's state as this run of the effect saw it: the self-test
   * hook below hands it back under its own name, the value the effect's
   * closure held, so it is passed as that value, not a box.
   */
  gpuFailure: GpuFailure | null;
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

/** Ask for a device and bring the show up on it; everything it makes lands in `gpu`. */
export function startDevice(canvas: HTMLCanvasElement, gpu: GpuState, refs: StartRefs): void {
  const {
    fluidsRef, bubblesRef, settingsRef, governorRef, gpuSupportedRef, recoveryTriesRef, selfHealsRef,
    glLostRef, plateKeptRef, isDraftRef, isActiveRef, livePresetRef, layPlateRef, phaseLaysRef,
    flashRef, flashGainRef, drainFrameRef, postForceRef, postTestRef, fxFrameRef, fxSeedRef, fxHoldRef,
    plateAtRef, magnetHandRef, lastMagnetRef, setGpuFailure, setGlLost, setGlEpoch, gpuFailure,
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
  void WebGPUStage.start(canvas).then(async (s) => {
    if (gpu.cancelled || isGpuFailure(s)) return s;
    // `?prepare=0` opens the show the old way, every pipeline built on the
    // frame that first needs it: `npm run startup`'s control, so a run
    // measures the freeze it guards against as well as its absence.
    // The thin gap's pipelines too, which otherwise wait for nothing but
    // build behind the old plate (WebGPUFluid.buildAhead says why).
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
      // than "never": ask again, backing off, for about two minutes.
      const tries = recoveryTriesRef.current;
      if (glLostRef.current && tries < RECOVERY_TRIES) {
        recoveryTriesRef.current = tries + 1;
        const wait = Math.min(30_000, 1000 * 2 ** tries);
        console.warn(`ChromaGlass: no device yet after a loss (${s.failure}: ${s.detail}); asking again in ${wait / 1000}s.`);
        gpu.retryTimer = setTimeout(() => setGlEpoch((n) => n + 1), wait);
        return;
      }
      console.error(`ChromaGlass needs WebGPU: ${s.failure} (${s.detail})`);
      setGpuFailure(s);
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
      eight tries and put up the permanent screen on a loss it would
      otherwise have come back from. The soak's hung-request check found it.
    */
    gpu.healthyTimer = setTimeout(() => { if (gpu.stage === s) recoveryTriesRef.current = 0; }, 5000);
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
      setGlLost(true);
      if (shortLived && recoveryTriesRef.current < RECOVERY_TRIES) {
        const tries = recoveryTriesRef.current++;
        gpu.retryTimer = setTimeout(() => setGlEpoch((n) => n + 1), Math.min(30_000, 1000 * 2 ** tries));
      } else {
        recoveryTriesRef.current = 0;
        setGlEpoch((n) => n + 1);
      }
    });

    // Coming back from one. The dye lived in the solver's textures and they
    // died with the device, but the last readback did not: the loss handler
    // put it back into the CPU arrays, and the solver the loop attaches next
    // opens on it — the same plate, a frame or two old (S1). Only when there
    // was nothing to carry, or the stage has been rebuilt twice in a minute,
    // is the look laid again instead.
    if (glLostRef.current) {
      const kept = plateKeptRef.current;
      plateKeptRef.current = false;
      if (!kept) layPlateRef.current(livePresetRef.current, true);
      glLostRef.current = false;
      setGlLost(false);
      crashLog.recovered(`a new device (${s.gpu.label}), ${kept ? 'the plate carried across' : `${livePresetRef.current} laid again`}`);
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
    /** One solver step, every layer: the solver keeps its own profiler, per pass and per step. */
    const stepMs = (): number => {
      let ms = 0;
      for (const f of fluidsRef.current) {
        if (!(f.gpu instanceof WebGPUFluid)) continue;
        for (const v of f.gpu.profiler.ms.values()) ms += v;
      }
      return ms;
    };
    const gpuRenderer: PlateRenderer = {
      info: { renderer: s.gpu.label, gpuClass: s.gpu.gpuClass },
      maxTexture: s.device.limits.maxTextureDimension2D,
      resize: () => { size(); },
      attachSolver(fluid, wantRes) {
        if (wantRes <= 0) {
          if (fluid.gpu) fluid.detachGpu(false);
          return true;
        }
        if (fluid.gpu && fluid.gpu.N === wantRes) return true;
        /*
          The old solver goes before the new one is built, not after: at
          the top rungs a solver is a couple of hundred megabytes a layer,
          and holding both across the swap doubled the peak at exactly the
          moment the governor had decided there was room — the moment most
          likely to find there was not. `detachGpu` carries the field to
          the CPU arrays, and the new solver starts from them as before.
        */
        if (fluid.gpu) fluid.detachGpu();
        try {
          /*
            And out of memory is not an exception. A texture the GPU cannot
            hold comes back as an invalid object, silently, and every frame
            after that draws nothing — the black plate with a live device
            that no loss handler ever hears about. The scope is how it is
            heard: if it catches one, this solver is dropped and the
            governor steps down (see `outOfMemory`).
          */
          s.device.pushErrorScope('out-of-memory');
          const solver = new WebGPUFluid(s.device, wantRes, GRID_SIZE, {
            float32Filterable: s.gpu.float32Filterable,
            timestamps: s.gpu.timestamps,
          });
          solver.stageTimings = STAGE_TIMINGS;
          fluid.attachGpu(solver);
          void s.device.popErrorScope().then((oom) => {
            if (!oom || gpu.cancelled || gpu.stage !== s) return;
            // Keeping the plate: this solver never spoke, so what comes back
            // is the seed it opened on, and the smaller one opens on that.
            if (fluid.gpu === solver) fluid.dropGpu(true);
            outOfMemory(wantRes, oom.message);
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
          fluid.dropGpu();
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
          setGpuFailure({
            failure: 'no-adapter',
            detail: `the solver would not start at ${wantRes}²: ${String(err).slice(0, 120)}`,
          });
          return false;
        }
      },
      drawFrame: (view, fluids) => scopedFrame(s.device, () => {
        const t0 = performance.now();
        // Every layer whose solver is the WebGPU one. A field still on
        // the CPU has nothing for the compositor to sample, so it sits
        // this frame out rather than drawing a stale plate.
        const fields = fluids
          .map((f) => (f.gpu instanceof WebGPUFluid ? f.gpu.fields : null))
          .filter((f): f is NonNullable<typeof f> => !!f);
        if (fields.length && gpu.stage) {
          // The three pictures the page hands over, on the frames they
          // change: the beads when they moved, the mark on the
          // frame it arrives, and the film's frame every frame it plays.
          // The uniforms are told about each of them in `plateUniforms`,
          // under the same conditions, or the shader would be drawing a
          // picture it had not been given.
          //
          // Each upload is fenced. `copyExternalImageToTexture` throws on
          // a picture it cannot take — a video whose camera track ended, a
          // frame the size of which changed between measuring and copying,
          // a cross-origin image — and a throw here used to end the loop.
          // A picture that will not upload is left out of this frame.
          if (view.beadMask) upload('beads', () => plate.setBeads(view.beadMask!));
          const mk = view.mark;
          if (!mk) { plate.setSource('mark', null); gpu.chain?.setMark(null, 0, 0); }
          else if (mk.dirty) {
            // Clean whatever happens: a mark that will not upload once will
            // not upload the next sixty times either.
            mk.dirty = false;
            upload('mark', () => {
              plate.setSource('mark', mk.source);
              // The chain's finish lays the mark over the frame when it is
              // the one finishing, so it needs the picture as well.
              const [mw, mh] = pictureSize(mk.source);
              gpu.chain?.setMark(mk.source, mw, mh);
            });
          }
          const film = view.film;
          if (film.kind !== 'none' && film.video && film.video.readyState >= 2 && film.video.videoWidth > 0) {
            upload('film', () => plate.setSource('film', film.video!));
          }
          // Two passes when the camera is on: the plate is
          // drawn into a texture and the camera looks at it, because
          // refraction, depth of field, bloom and the sensor's roll-off
          // all need the finished picture to sample from. Built the first
          // frame it would do anything and dropped when it would not, so
          // a show without a camera never pays for the second target.
          const camAmt = c01(view.settings.camera ?? 0);
          if (camAmt > 0.001 && !gpu.camera) { gpu.camera = new WebGPUCamera(s.device, s.format); scopeNext(2); }
          else if (camAmt <= 0.001 && gpu.camera) { gpu.camera.dispose(); gpu.camera = null; }
          const cam = gpu.camera;

          // The post chain, when an effect is on. None exist yet; the
          // harness's test effect is what runs (docs/filters-plan.md,
          // F0). Off, none of it is built and the plate finishes the
          // frame itself, exactly as before there was a chain.
          const postTest = view.postTest;
          // A look asking for film stock is what builds the chain, the same
          // as the harness's test effect is (F1).
          const wantStock = (view.settings.stock ?? 0) > 0.001;
          const wantPost = view.postForce || (postTest?.mode ?? 0) > 0 || wantStock;
          if (wantPost && !gpu.chain) {
            gpu.chain = new WebGPUPostChain(s.device, s.format);
            scopeNext(2);
            // A mark that arrived before the chain did: it is uploaded on
            // the frame it arrives and never again, so a chain built
            // later would finish every frame without it.
            if (view.mark) {
              const [mw, mh] = pictureSize(view.mark.source);
              gpu.chain.setMark(view.mark.source, mw, mh);
            }
          } else if (!wantPost && gpu.chain) { gpu.chain.dispose(); gpu.chain = null; }
          const post = gpu.chain;

          // The projector, last: flip, corner pin, blanking and grade (or
          // the Mixer stack stream's square pass while one is on air).
          const stackSize = isDraftRef.current ? null : liveFrameSize('stack');
          const wantOut = !outputIsIdentity(view.outputCfg) || !!stackSize;
          if (wantOut && !gpu.projector) { gpu.projector = new WebGPUOutput(s.device, s.format); scopeNext(2); }
          else if (!wantOut && gpu.projector) { gpu.projector.dispose(); gpu.projector = null; }
          const out = gpu.projector;
          const quads = out ? fillOutputUniforms(out.pack, view.outputCfg, canvas.width, canvas.height) : 0;
          fillPlateUniforms(plate.pack, {
            view, fluids,
            width: canvas.width, height: canvas.height,
            derived: true,
            grid: fields[0].dye.width,
            // The plate leaves the grain to the camera when it is on, and
            // still dithers into its 8-bit texture, or a dark ramp bands
            // before the camera ever sees it.
            cameraOn: !!cam,
            // With a chain, the finish happens at the end of it instead.
            postChain: !!post,
          });
          /*
            A projector's own source (PLAN.md §16b): the front plate alone,
            the back plate alone or the film alone, for each one an enabled
            surface asks for, and nothing at all when every surface shows
            the wall. Each is filled from the frame's settings with the
            other rows at nothing (lib/plateSources.ts), with no camera and
            no chain, so its display pass does its own finish: the dimmer,
            the flash guard's gain and the logo, as the wall has them.
          */
          const sourcesNow = out ? sourcesAskedFor(view.outputCfg) : [];
          // A source picked mid-show allocates two canvas-sized textures on
          // its first frame (the output's and the plate's second target):
          // scope that frame, as a new projector's is, so running out of
          // memory there steps the governor down rather than blacking every
          // projector with a bind group that fails each frame.
          const sourcesKey = sourcesNow.join(' ');
          if (sourcesKey !== gpu.sourcesBefore) { if (sourcesNow.some(k => !gpu.sourcesBefore.split(' ').includes(k))) scopeNext(2); gpu.sourcesBefore = sourcesKey; }
          plate.keepSources(sourcesNow);
          out?.keepSources(sourcesNow);
          for (const kind of sourcesNow) {
            fillPlateUniforms(plate.sourcePack(kind), {
              view: { ...view, settings: sourceSettings(kind, view.settings) }, fluids,
              width: canvas.width, height: canvas.height,
              derived: true,
              grid: fields[0].dye.width,
              cameraOn: false,
              postChain: false,
            });
          }
          // What the finish needs, taken from the uniforms the plate was
          // just given rather than worked out a second time here: the
          // dimmer with the flash guard folded in, and the mark's fader
          // and rectangle. One mapping, so the two cannot drift.
          const [dimmerNow] = plate.pack.get('dimmer');
          const [markOnNow] = plate.pack.get('markOn');
          const markRectNow = plate.pack.get('markRect') as [number, number, number, number];
          const markGradeNow = plate.pack.get('markGrade') as [number, number, number, number];
          const [markBlendNow] = plate.pack.get('markBlend');
          if (cam) {
            fillCameraUniforms(cam.pack, {
              time: view.time,
              amount: camAmt,
              refraction: view.settings.refraction ?? 0,
              chromatic: view.settings.chromaticAberration ?? 0,
              focus: view.settings.focus ?? 0.5,
              aperture: view.settings.aperture ?? 0,
              bloom: view.settings.bloom ?? 0,
              // Into the chain's half floats, nothing: its finish
              // dithers once, at the end.
              dither: post ? 0 : 1,
            }, canvas.width, canvas.height);
          }
          // The painter stays set, so `grabFrame` photographs the picture
          // rather than an empty pass.
          gpu.stage.paint = (encoder, target) => {
            const size = { width: canvas.width, height: canvas.height };
            /*
              The fields are read here rather than taken from the frame
              that set this painter, because the painter outlives that
              frame: `grabFrame` runs it again later, and by then a rung
              change may have disposed the solver those textures belonged
              to. A submit answers that with "Destroyed texture used in a
              submit" — which is what CI's show night found on the first
              run that had a machine slow enough to change rung while a
              harness was photographing the plate.
            */
            const live = fluidsRef.current
              .map((f) => (f.gpu instanceof WebGPUFluid ? f.gpu.fields : null))
              .filter((f): f is NonNullable<typeof f> => !!f);
            /*
              Nothing to draw from: a rung change disposed the solver and
              the next one is not up yet. Say so rather than returning
              quietly — a painter that declines leaves the target exactly
              as it was acquired, and a harness photographing it then
              reads every channel zero and calls it a black plate. This is
              what made `npm run wall` fail about once in a few runs on a
              slow machine, on the one check whose whole job is to catch a
              black frame in front of a room.
            */
            if (!live.length) return false;
            // A rebuild may also have changed the grid the uniforms were
            // filled for; the shader samples by that number.
            if (live[0].dye.width !== fields[0].dye.width) {
              plate.pack.set('gridSize', live[0].dye.width);
              for (const kind of sourcesNow) plate.sourcePack(kind).set('gridSize', live[0].dye.width);
            }
            // Where each pass hands the frame on: the projector's texture
            // if there is one, else the canvas; the chain's picture if
            // there is one, else that; and the camera's scene if there is
            // one, else that. Read inside out, it is the chain in order.
            const screen = out ? out.sceneView(size.width, size.height) : target;
            const afterEffects = post ? post.sceneView(size.width, size.height) : screen;
            // Each pass is told whether it is writing a texture or the
            // canvas, because a picture handed on has to be stored the
            // way the next pass reads it (FLIP_Y, in `wgsl/plate.ts`).
            // And what each one is drawing into, since the chain's
            // picture is half float where the canvas and the projector's
            // texture are not.
            const stageFormat = s.format;
            const plateFormat = cam ? stageFormat : post ? post.pictureFormat : stageFormat;
            /*
              The particles are drawn here, once, rather than in the solver
              step that moves them (H1).

              Several steps happen per frame and only the last is seen, so
              splatting per step would draw the whole population over again
              for each one and pay for it every time. This is also the last
              moment before the compositor samples the target, which is
              what makes one splat enough.
            */
            for (const f of fluidsRef.current) {
              if (f.gpu instanceof WebGPUFluid) {
                f.gpu.splatParticles(encoder, (label) => gpu.stage?.profiler.renderPass(label));
              }
            }
            plate.draw(
              encoder,
              cam ? cam.sceneView(size.width, size.height) : afterEffects,
              size, live,
              gpu.stage?.profiler.renderPass('plate'),
              !!cam || !!post || !!out,
              plateFormat,
            );
            if (cam && plate.auxTarget) {
              cam.draw(
                encoder, afterEffects, plate.auxTarget,
                gpu.stage?.profiler.renderPass('camera'), !!post || !!out,
                post ? post.pictureFormat : stageFormat,
              );
            }
            if (post) {
              post.effects(encoder, view.fxFrame, view.fxSeed, postTest);
              /*
                The stock last, over whatever the effects left.

                That is the order light met it: everything in front of the
                lens happened, and then it was photographed. An effect that
                ran after the stock would be a digital thing on top of
                film, which is the look this is here to avoid.
              */
              post.stock(encoder, view.fxSeed, {
                stock: view.settings.stock ?? 0,
                stockType: view.settings.stockType ?? 0,
                grain: view.settings.stockGrain ?? 0,
                grainSize: view.settings.stockGrainSize ?? 2,
                weave: view.settings.stockWeave ?? 0,
                gate: view.settings.stockGate ?? 0,
                // The film's own rate, not the display's: at 60 fps a
                // 24 fps film holds each frame for two or three, which is
                // what makes grain crawl rather than fizz.
                filmFrame: Math.floor(view.fxFrame * (24 / 60)),
              });
              post.finish(encoder, screen, {
                dimmer: dimmerNow,
                markOn: markOnNow,
                markRect: markRectNow,
                markGrade: markGradeNow,
                markBlend: markBlendNow,
              }, gpu.stage?.profiler.renderPass('finish'), !!out);
            }
            // Each projector source, from the plates this frame just packed
            // and derived: only the full-screen display again, timed on its
            // own so the Mac can say what a second picture costs.
            if (out) {
              for (const kind of sourcesNow) {
                plate.drawSource(encoder, kind, out.sourceView(kind, size.width, size.height), size, live,
                  gpu.stage?.profiler.renderPass(`plate ${kind}`), stageFormat);
              }
              const drew = out.draw(encoder, target, quads, gpu.stage?.profiler.renderPass('output'), stackSize);
              if (!drew) return false;
            }
            return true;
          };
        }
        /*
          The same list the compositor is given, handed to the solver too
          (H6 · A). Active frames sync per step in the loop above
          (`syncBubblesGpu`, H2c-8) so multi-step frames spread bubble rate
          across steps; frozen/draining frames sync here.
        */
        {
          // The lead plate only: bubbles sit on the front of the dish, so background layers stay empty.
          const lead = fluidsRef.current[0];
          if (lead?.gpu instanceof WebGPUFluid) {
            const live = Math.min(bubblesRef.current.bubbles.length, MAX_BUBBLES);
            if (!isActiveRef.current || drainFrameRef.current !== 0) syncBubblesGpu(lead, bubblesRef.current);
            /*
              And the dye those bubbles displace, put back as a ring
              (H6 · A). Before the hand-off in reading order but after it in
              effect: the deposit goes into the CPU's delta buffers and is
              folded in on the next flush, by which time the solver has
              taken the disc. Measured without it, the plate drained to 83%
              of its dye in twenty seconds and a popped bubble never got
              its colour back.
            */
            lead.depositBubbleRims(bubblesRef.current.packed, live);
          }
        }
        const frame = gpu.stage?.frame();
        gpu.cpuMs += (performance.now() - t0 - gpu.cpuMs) * 0.1;

        // ── What a pad on Draw sees ──────────────────────────
        // The same frame, shrunk and read back on this device a frame or
        // two behind, as the probe below reads it; only while a remote is
        // asking. The frame task's canvas tap then leaves it alone.
        if (frame && !isDraftRef.current && padPictureWanted()) {
          if (gpu.padGrab && gpu.padGrab.device !== s.device) { gpu.padGrab.dispose(); gpu.padGrab = null; }
          const grab = gpu.padGrab ??= new WebGPUPadGrab(s.device);
          grabPadPicture((w, h) => grab.grab(frame, w, h), frame.width, frame.height);
        }

        // ── What the audience just saw ───────────────────────
        // The delivered frame, reduced on the GPU to one number, a frame
        // or two behind. The reading goes back rather than
        // the verdict: the loop folds it into the gain that reaches the
        // next frame's view.
        if (view.outputCfg.flashGuard && frame) {
          if (!gpu.probe) gpu.probe = new WebGPUFrameProbe(s.device);
          gpu.probe.measure(frame);
          return gpu.probe.luminance;
        }
        if (gpu.probe) { gpu.probe.dispose(); gpu.probe = null; }
        return null;
      }),
      /**
       * The drawing, plus one solver step per layer for each step the
       * loop took. The profiler's numbers are per pass and per step, so
       * the steps are what turns them into the cost of a frame.
       */
      gpuFrameMs: (steps: number) => {
        if (!gpu.stage) return 0;
        let ms = 0;
        for (const v of gpu.stage.profiler.ms.values()) ms += v;
        return steps > 0 ? ms + stepMs() * steps : ms;
      },
      gpuStepMs: () => (gpu.stage ? stepMs() : 0),
      debug: () => ({
        webgpu: gpu.stage && {
          label: gpu.stage.gpu.label, gpuClass: gpu.stage.gpu.gpuClass, fallback: gpu.stage.gpu.fallback,
          timestamps: gpu.stage.gpu.timestamps, format: gpu.stage.format, frames: gpu.stage.frames,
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
          const lit = rects.reduce((a, [, , w, h]) => a + w * h, 0) / (canvas.width * canvas.height);
          return { mean: await gpu.probe.measureNow(painted), lit };
        },
        gpuFailure,
      }),
    };
    startWith(gpuRenderer);
  });
}
