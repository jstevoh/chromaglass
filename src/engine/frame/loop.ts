/**
 * The frame loop itself (PLAN 50c-7d-9): `renderFrame`, the one function the
 * page's animation frame and a song render's `step` call for every frame,
 * moved here from `components/LiquidVisualizer.tsx` as it was written. With
 * it the whole frame runs as one engine function: its head, every stage the
 * earlier moves carried out (fold, tick, drain, grid, chemistry, room, the
 * steps, housekeeping, macro camera, what the frame is and the draw), and the
 * governor's judgement of the frame at its foot.
 *
 * What it does, in the order the frame has always done it. It counts the
 * frame for the debug panel. While the context is lost and not yet back it
 * asks for the next frame and touches nothing else. The checks' fault doors
 * come next (a test throw, a forced step down the ladder, a storm of
 * validation errors), then the heartbeat the crash log listens for. It reads
 * the steps a second this frame aims for (the render's, a pinned rate, or the
 * governor's) and so what one step stands for in seconds, folds the frame's
 * sound, faders and patch bay, and, when there is a plate to draw, runs the
 * stages in their order. Last, outside a render, the governor is fed this
 * frame: the look it belongs to, the carries' reading, what the frame cost the
 * GPU and one step apart, and whether the step clock carried a step late. It
 * asks for the next frame as its last line.
 *
 * Why this stage. The owner asked to speed the move to Metal so the plate
 * can be climbed for quality on the Mac's own GPU, and that move runs this
 * engine in two hosts, the page's worker and the Mac app's Dawn helper (50d,
 * 13-native-6b). Neither host has the component; both need the frame as one
 * call. The governor's sample is what keeps the plate on its top grid on the
 * MacBook Pro, so it has to come along with the frame rather than stay
 * behind in the page. Here the loop reads only boxes the component already
 * owns, the effect's `gpu` and fault doors, the stages the effect made once,
 * and the governor's `syncLook`. The one thing it wrote of the effect's own,
 * `animationFrameId = requestAnimationFrame(render)`, is the effect's
 * `rearm` now, so the effect keeps the id its cleanup cancels.
 *
 * This is a move, not a change of behaviour: the lines are the frame's, two
 * spaces to the left (they were six in under `renderFrame`'s arrow and are
 * four in as this arrow's body), with nothing renamed, copied or reordered.
 * The arrow's head and its closing are the only new lines, and the two
 * `animationFrameId = requestAnimationFrame(render)` statements read
 * `rearm()`.
 */
import { keepLiquid } from '../liquidRing';
import type { StartRefs } from '../start';
import * as crashLog from '../../lib/crashLog';
import { PINNED_STEP_RATE } from '../../sim/stepping';
import { stepAfterAsked } from '../../lib/pinnedSteps';
import { stepAfterDraw } from './stepsOwed';
import { clockIsFixed } from '../../lib/showClock';
import type { ClockRefs } from '../clocks';
import type { DebugRefs } from '../debug';
import type { FaultState } from '../faults';
import type { GpuState } from '../gpuState';
import type { GovernorFeed } from '../governor';
import type { Box } from '../types';
import type { makeChem } from './chem';
import type { makeDrain } from './drain';
import type { makeFold } from './fold';
import type { GridRendering, makeGrid } from './grid';
import type { makeHouse } from './house';
import type { makeMacro } from './macro';
import type { makeMagnetFor } from './magnet';
import type { makePresent, PresentRendering } from './present';
import type { makeRoom } from './room';
import type { makeStep } from './step';
import type { StepRefs } from './stepRefs';
import type { makeTick, TickRendering } from './tick';

/** A song render in progress, as much of it as the stages read. */
export type LoopRendering = TickRendering & GridRendering & PresentRendering;

/**
 * What the loop reads of the component and the effect, each under its own
 * name there: the boxes, the canvas, the effect's `gpu` and fault doors, and
 * the stages the effect made once.
 */
export type LoopRefs = Pick<DebugRefs, 'framesDrawnRef' | 'glLostRef' | 'isDraftRef' | 'governorRef' | 'isMouseDownRef'>
  & Pick<StepRefs, 'fluidsRef'> & Pick<ClockRefs, 'stepClockRef'> & Pick<StartRefs, 'liquidRingRef'> & {
  /** A song render in progress, or null live. */
  renderingRef: Box<LoopRendering | null>;
  /** The canvas the plate is drawn on: no pixels, no frame. */
  canvas: HTMLCanvasElement;
  /** The effect's GPU state: the stage for the storm door, the renderer for the carries and costs. */
  gpu: GpuState;
  /** The checks' fault doors (src/engine/faults.ts). */
  faults: FaultState;
  /** Asks for the next animation frame, keeping its id where the effect's cleanup cancels it. */
  rearm: () => void;
  /** The governor's look sync, read before each sample. */
  syncLook: GovernorFeed['syncLook'];
  /** Lays the hands' gestures held for Input Delay that are due by now (PLAN 54i-2, engine/heldGestures.ts). */
  releaseHeld: (now: number) => void;
  foldFrame: ReturnType<typeof makeFold>;
  magnetFor: ReturnType<typeof makeMagnetFor>;
  tickFrame: ReturnType<typeof makeTick>;
  drainFrame: ReturnType<typeof makeDrain>;
  gridFrame: ReturnType<typeof makeGrid>;
  chemFrame: ReturnType<typeof makeChem>;
  roomFrame: ReturnType<typeof makeRoom>;
  stepPlate: ReturnType<typeof makeStep>;
  houseFrame: ReturnType<typeof makeHouse>;
  macroFrame: ReturnType<typeof makeMacro>;
  presentFrame: ReturnType<typeof makePresent>;
};

/**
 * The frame loop: made once per effect run after the stages it calls, and
 * called once a frame by the guarded draw and by a song render's `step`.
 */
export function makeLoop(refs: LoopRefs) {
  const {
    framesDrawnRef, glLostRef, isDraftRef, governorRef, isMouseDownRef, fluidsRef, renderingRef, stepClockRef,
    liquidRingRef, canvas, gpu, faults, rearm, syncLook, releaseHeld, foldFrame, magnetFor, tickFrame, drainFrame, gridFrame, chemFrame,
    roomFrame, stepPlate, houseFrame, macroFrame, presentFrame,
  } = refs;
  // Whether a step goes to the GPU after the frame's drawing (`stepAfterDraw`), as last decided.
  let stepsAfter = false;
  const afterAsked = typeof window === 'undefined' ? null : stepAfterAsked(window.location.search);
  return () => {
    framesDrawnRef.current++;
    // The context is gone and not back yet. Keep the loop alive but touch
    // nothing: the restore bumps `glEpoch`, which rebuilds and restarts it.
    if (glLostRef.current) { rearm(); return; }
    if (faults.throwFrames > 0) { faults.throwFrames--; throw new Error('a test throw (throwFrames)'); }
    if (faults.stepDownFrames > 0) { faults.stepDownFrames--; governorRef.current?.failRung(performance.now() * 0.001); }
    if (faults.stormFrames > 0 && gpu.stage) {
      faults.stormFrames--;
      // A buffer with no usage is a validation error, uncaptured by design.
      try { gpu.stage.device.createBuffer({ size: 4, usage: 0 }); } catch { /* some implementations throw instead */ }
    }
    // The heartbeat: a visible tab that stops getting here has stopped.
    if (!isDraftRef.current) crashLog.beat();
    const workStart = performance.now();
    let frameS = 0;
    /** How many solver steps this frame took, for the governor's GPU budget. */
    let stepsThisFrame = 0;
    /*
      How many steps a second this frame is aiming for, and what one of them
      stands for in wall-clock seconds (H2b). Read once, here, so everything
      downstream that counts steps where it means seconds — the accumulator,
      the beads, the bubbles, the rocks, the room and film stirs, the liquid
      chemistry — agrees with the solver about how long a step is.
    */
    const rendering = renderingRef.current;
    /*
      A stepped film (PLAN 13-native-film-1): the native Mac app's helper
      holds the show clock fixed and draws one frame a step of it, as fast
      as the encoder takes them, without the song render's `begin`, which
      would lay the look again from its seed and throw away the show being
      filmed. The governor must not read those frames: their wall-clock
      cost is the encoder's wait as much as the GPU's, and a governor that
      stepped the grid down halfway through a take would put a seam in the
      film that the show never had. So while the clock is fixed it is left
      as it was when the film began, the same as a render leaves it.
    */
    const governed = !rendering && !clockIsFixed();
    const stepRate = rendering?.stepRate ?? PINNED_STEP_RATE ?? governorRef.current?.stepRate ?? 60;
    const simStepS = 1 / stepRate;
    // The frame's sound, the faders' ride and the patch bay's fold, before the steps: in
    // src/engine/frame/fold.ts since PLAN 50c-7d, as they were. The magnet the steps hand each
    // look (`magnetFor`) is made once per effect run beside it (frame/magnet.ts).
    const { currentAudioData, patch, patchCtx, patchNow, currentSettings } = foldFrame(rendering);
    // The hands' gestures held for Input Delay that are due, before the steps, so they are in this
    // frame's flow (PLAN 54i-2). Nothing held at the default delay of 0: one comparison.
    releaseHeld(workStart);

    if (fluidsRef.current.length > 0 && canvas.width > 0 && canvas.height > 0) {
      // The frame's clocks and its step count: in src/engine/frame/tick.ts since PLAN 50c-7d-4, as
      // they were. The two lets the governor's sample reads at the frame's end are set from them here.
      const { now, realDt, time, simSteps, sixtieths } = tickFrame(rendering, simStepS, currentAudioData, currentSettings);
      frameS = realDt;
      stepsThisFrame = simSteps;

      // The drain and the clear: in src/engine/frame/drain.ts since PLAN 50c-7d-5, as they were.
      drainFrame(currentSettings, sixtieths);

      // Match the governor's memo and launch opening rung to the live look before `gridFrame`
      // picks the solver's grid, so a saved look landing before frame 1 does not allocate the
      // default look's grid first (PLAN 47p-7c-2x). The call at the bottom still updates
      // `setHandover` after `stepPlate`.
      if (governorRef.current && governed) syncLook();

      // The grid and the governor's rung, and what a new solver is owed: in src/engine/frame/grid.ts
      // since PLAN 50c-7d-6, as they were. The lead plate's solver comes back for the chemistry.
      const leadGpu = gridFrame(rendering, currentSettings, stepRate, now);

      // The chemistry: in src/engine/frame/chem.ts since PLAN 50c-7d-6b, as it was.
      chemFrame(leadGpu, currentSettings, sixtieths, time);

      // ── Fixed-timestep phase ───────────────────────────────
      // Injection and the solver share one loop so dye-per-second, air
      // bursts and beat rings stay constant whatever the frame rate is.
      // The room's and the film's readings, the room's hands and the Video Pour: in src/engine/frame/room.ts
      // since PLAN 50c-7d-6b, as they were. The steps read the four names it hands back.
      const { roomDrive, roomReading, filmDrive, filmReading } = roomFrame(currentSettings, realDt);

      // The solver's steps, moved to the engine as they were (src/engine/frame/step.ts, PLAN 50c-7b).
      // Before the drawing, except where the GPU cannot do both in one refresh and the next one owes
      // no step: there this frame lays the picture it has and steps after it, at the block's end, and
      // the next draws what the step made (`stepAfterDraw`, PLAN 47p-7c-2g-4). A frame owing no step
      // always calls here: what it does then (the kick let go, a logo asked for) is for this drawing.
      // Never in a render or a stepped film, whose every frame is its own step's picture.
      stepsAfter = governed && stepAfterDraw(simSteps, simStepS, stepClockRef.current?.refreshS ?? 0,
        gpu.renderer?.gpuFrameMs?.(1) ?? 0, stepsAfter, afterAsked);
      const stepLast = stepsAfter && simSteps > 0;
      if (!stepLast) {
        stepPlate(simSteps, simStepS, time, now, currentSettings, currentAudioData, patch, patchCtx, patchNow,
          magnetFor, roomDrive, roomReading, filmDrive, filmReading);
      }

      // GPU fields come back to the CPU once per frame for the readers below
      for (const fluid of fluidsRef.current) fluid.syncFromGpu();
      // And every few seconds the liquid kept small against a lost device (PLAN 54r-4, src/engine/liquidRing.ts).
      keepLiquid(liquidRingRef.current, fluidsRef.current, workStart, rendering !== null);

      // The housekeeping and the plates' turning: in src/engine/frame/house.ts since PLAN 50c-7d-7, as
      // they were. What the frame is reads the one name it hands back.
      const isDarkBlend = houseFrame(rendering, currentSettings, patch, currentAudioData, realDt, time);

      // The macro camera and its film exposure: in src/engine/frame/macro.ts since PLAN 50c-7d-8, as they
      // were. What the frame is and the draw read the three names it hands back.
      const { macroOn, macroAmount, shot } = macroFrame(currentSettings, currentAudioData, realDt);

      // What the frame is and the frame handed to whatever draws it: in src/engine/frame/present.ts since
      // PLAN 50c-7d-8, as they were.
      presentFrame(rendering, currentSettings, currentAudioData, realDt, time, simSteps, isDarkBlend,
        macroOn, macroAmount, shot);

      // The step that follows the drawing, one of the two places it is called: see above.
      if (stepLast) {
        stepPlate(simSteps, simStepS, time, now, currentSettings, currentAudioData, patch, patchCtx, patchNow,
          magnetFor, roomDrive, roomReading, filmDrive, filmReading);
      }
    }

    // Governor: judge this frame. A rung change takes effect through the
    // engine block on the next frame, which reallocates the solver and
    // resizes the canvas as needed.
    //
    // `frameS` is the interval since the last frame this loop *drew*, and
    // only frames the draw gate let through get here (PLAN.md §14b). Before
    // the gate, with the wall up, the show's frames and the projector's asks
    // interleaved, so the governor was fed two half-intervals for every
    // refresh: two clocks each managing thirty read as one holding sixty,
    // and it never stepped down while the wall was up.
    if (frameS > 0 && governorRef.current && governed) {
      syncLook();
      // No heavy post pass yet; the carries' reading (53-2).
      governorRef.current.heavyPost = false;
      governorRef.current.hearCarry(gpu.renderer?.carry?.());
      // What this frame cost the GPU, where the engine can say. Without it
      // the budget is JavaScript time: on WebGPU half a millisecond of
      // encoding, nothing of the machine's load.
      //
      // And what one step costs, apart: at thirty half the frames take
      // none, saying nothing of sixty (14aa-3). `late`: owed two steps,
      // carried one (46e-5).
      const gpuMs = gpu.renderer?.gpuFrameMs?.(stepsThisFrame) ?? 0;
      const gpuStepMs = gpu.renderer?.gpuStepMs?.() ?? 0;
      governorRef.current.sample(frameS, performance.now() - workStart, performance.now() * 0.001, isMouseDownRef.current, gpuMs, gpuStepMs, stepsThisFrame, stepClockRef.current?.late);
    }

    rearm();
  };
}
