/**
 * The plate's engine, mounted on a canvas (PLAN 50d-5c).
 *
 * Until this slice the plate component's one long effect was the engine's
 * life: on the canvas it made the GPU state and the fault doors, every stage
 * of the frame (50c-6 to 50c-7d-11 moved each of them here a piece at a time,
 * and left the effect only their makes), started the device, sized the canvas
 * and hooked the page's window, pointer, frame ask and debug report; its
 * cleanup let all of it go. That body is this function now, moved as it was:
 * the same statements in the same order, made once per mount where they were
 * made once per effect run, and the cleanup the function it returns. The
 * component's effect calls it and returns what it returns, with the same two
 * reasons to run again (`noise2D` and `glEpoch`), so nothing the plate does
 * changed.
 *
 * What the mount takes is what a host without React has to hand it, which is
 * the point of the slice: the web's worker (50d-5e) and the Mac app's Dawn
 * helper (13-native-6b) mount the same engine.
 *
 *   - `canvas`: what it draws on. The page's own; a worker's is the transferred
 *     `OffscreenCanvas` (5e), which is why the canvas is an argument and not a
 *     ref the engine reads.
 *   - `state`: the plate's own boxes (`makeEngineState()`, 50d-5a), and `inbox`,
 *     the boxes its inputs arrive in (`makeInbox`, 50d-5b). The mount reads both
 *     under the names the effect read them by, destructured once at the top, so
 *     no line of the body changed.
 *   - `plate`: the plate's own helpers (`makePlate(state, inbox)`, `plate.ts`,
 *     50d-5d): the palette walk, the drops, the gestures, the lays, the film's
 *     read-back and the stage clocks. The host makes them, not the mount,
 *     because the component's handle calls the same ones, and Keep Full's hand
 *     and the noise keep state that must be one per plate.
 *   - `lends`: what is still the component's: the refs a prop fills (the room's
 *     and the film's readings, the tempo, the draft flag, the ride's count, the
 *     aim and pinch callbacks, the preview hole), and
 *     React's three setters (the GPU's failure, the lost context, the rebuild's
 *     epoch), which a worker's host turns into `status` messages. The sound
 *     handed over between frames is the inbox's (an `ear` message) and the
 *     staged flag an event (`staged`) since 50d-5d-2. Each is typed as the stage that takes it types it, so
 *     this file imports nothing from React, `components/` or `hooks/`
 *     (`npm run enginestate` holds that for the bundle).
 *   - `host`: the page's own parts, which a worker does not have and the page
 *     cannot give it. The window's resize listener, the projector's and the checks'
 *     frame ask (`window.__chromaglassFrame`, never a draft's), the pointer and
 *     the fingers on the canvas, and the `?debug` report with the crash log's
 *     provider were the effect's own calls on `window` and the canvas; they are
 *     the host's now, called at the same lines and let go of in the same order.
 *     The page's host is `components/plateHost.ts`. A worker's will listen for
 *     `resize` messages, take its hands as `hands` messages, answer the frame ask
 *     by id and leave the report to the page. `emit`, the engine's voice back
 *     (status and events, 50d-5b), is the host's too: on the page it turns them
 *     into the component's callbacks, in a worker it posts them.
 *
 * The comments below came with the code and say "the effect" and "the
 * component" where they did; read the effect as this mount.
 */
import { PALETTE_RGB } from '../constants';
import { trackReadbacks, forgetReadbacks, readbacksLanded } from '../gpu/kit';
import { clearDrops } from '../lib/dropImpact';
import { detectTier, sizeCanvas } from '../lib/platform';
import type { SpinDrag } from '../lib/turntable';
import { resolveSimResolution } from '../sim/stepping';
import { makeClocks } from './clocks';
import { makeStatusPublisher, type DebugRefs, type attachDebug } from './debug';
import { makeFaultState } from './faults';
import { makeChem } from './frame/chem';
import { makeDrain } from './frame/drain';
import { makeFold, type FoldRefs } from './frame/fold';
import { makeGrid } from './frame/grid';
import { makeHouse } from './frame/house';
import { makeLoop } from './frame/loop';
import { makeMacro, type MacroRefs } from './frame/macro';
import { makeMagnetFor } from './frame/magnet';
import { makePresent } from './frame/present';
import { makeRoom } from './frame/room';
import { makeRun } from './frame/run';
import { makeStep } from './frame/step';
import { makeTick, type TickRefs } from './frame/tick';
import { makeGovernor } from './governor';
import { makeGpuState, releaseGrabs, type TellDevice } from './gpuState';
import { makeGuards } from './guards';
import type { makeInbox, Emit } from './inbox';
import type { PointerRefs, attachPointer } from './pointer';
import { startDevice } from './start';
import type { EngineState } from './state';
import { c01 } from './gesture';
import type { PlateHelpers } from './plate';
import type { AudioData } from '../lib/audioData';

/** The boxes the engine's inputs arrive in (`inbox.ts`, 50d-5b). */
export type EngineInbox = ReturnType<typeof makeInbox>;

/**
 * What the component still lends the mount (14 since its helpers moved beside
 * their stages, 50d-5d; 12 since the sound handed over joined the inbox and the
 * staged flag became an event, 50d-5d-2; 11 since the ear asked at the frame's
 * top became the host's, 50d-5d-3; 8 since React's setters became the host's
 * `device`, 50d-5c-1): each typed as the stage it is handed to
 * types it. A worker's host (`worker.ts`, 50d-5e) makes its own of each.
 */
export type MountLends =
  Pick<FoldRefs, 'sceneRef' | 'filmSenseRef' | 'ridingRef'> &
  Pick<TickRefs, 'tempoRef'> &
  Pick<DebugRefs, 'isDraftRef'> &
  Pick<PointerRefs, 'onPinchZoomRef' | 'frameRef'> &
  Pick<MacroRefs, 'onAimRef'>;

/** The page's own parts, behind which the engine runs the same on the page, in a worker or in the Mac helper. */
export interface EngineHost {
  /** Where the engine's status and events go (`inbox.ts`'s `Emit`): the page's callbacks, or a worker's `postMessage`. */
  emit: Emit;
  /**
   * The ear, asked at the top of each frame for this frame's reading (PLAN
   * 50d-5d-3): the page's (the room's ear, else the `audioData` prop). Left
   * out by a host whose ear is on the other side of a port (the worker,
   * 50d-5e): the frame then reads the last `ear` message that arrived, which
   * the page sends at each reading its ear publishes.
   */
  hear?: () => AudioData | null;
  /**
   * What became of the GPU's device (PLAN 50d-5c-1): the page's host turns it
   * back into React's state, a worker posts it, and `rebuild` asks either to
   * mount the plate again. Said, never awaited: `rebuild` may be answered at
   * once or after the caller returns, and unmounts the engine that said it.
   */
  device: TellDevice;
  /** Calls `resize` each time the drawing surface's window changes size, and gives back what stops it. */
  onResize: (resize: () => void) => () => void;
  /** Offers the projector's and the checks' frame ask, and gives back what takes it away. Never asked of a draft. */
  provideFrame: (ask: ReturnType<typeof makeRun>['askFrame']) => () => void;
  /** The pointer and the fingers on the canvas (`pointer.ts`, 50c-1). */
  attachPointer: typeof attachPointer;
  /** The `?debug` report and the crash log's provider (`debug.ts`, 50c-2). */
  attachDebug: typeof attachDebug;
}

/**
 * Mounts the plate's engine on `canvas` and gives back its unmount. What each
 * argument is, and why, is this file's header.
 */
export function mountEngine(canvas: HTMLCanvasElement, state: EngineState, inbox: EngineInbox, plate: PlateHelpers, lends: MountLends, host: EngineHost): () => void {
  const {
    fluidsRef, handedRef, drainFrameRef, kaleidoPhaseRef, harmonyRef, turingClockRef, turingDriftRef, harmonyLockRef,
    presetContractRef, paletteWindowRef, journeyRef, backLookRef, backDyesRef, backHandoffRef, platesScratchRef,
    bubblesRef, bubbleDebugRef, beadsRef, rockRef, coverRef, dropMoveRef, lampRef, postForceRef, postTestRef, fxFrameRef,
    fxSeedRef, fxHoldRef, flashRef, flashGainRef, layer1ViewRef, externalTiltRef, handTiltRef, chemRef, roomStirRef,
    filmStirRef, lastHandsAtRef, modRef, patchRef, areaHandsRef, areaSinksRef, platesAreaRef, cordMastersRef,
    markRef, videoPourRef, pourFrameRef, inkTitleRef, videoFlowRef, filmRef, videoPourReadsRef, injectStyleRef, plateLiquidsRef,
    areasRef, areaKicksRef, wanderClockRef, rotationAnglesRef, spinVelRef, dishSpinRef, liquidSpinRef, dishAngleRef,
    autoSpinRef, spinHandsRef, glLostRef, livePresetRef, recoveryTriesRef, selfHealsRef, plateKeptRef, liquidRingRef, gridCapRef,
    plateTsRef, aimDragRef, aimProbeRef, isMouseDownRef, mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef,
    blowStepsRef, remoteHandsRef, extraHandsRef, primaryTouchRef, pinchRef, simulationTimeRef, lastTimeRef,
    beatClockRef, tempoMulRef, bzSeedAtRef, musicDropsRef, musicAirRef, liesSeedAtRef, loudnessRef, evolveLoudRef, kickRef,
    kickCountRef, heardKicksRef, musicBubblesRef, soundLearnRef, songShapeRef, hitSourceRef, melodyWalkRef,
    melodyQueueRef, melodyLineRef, noteVoicesRef, voiceDropsRef, songEventsRef, songSeqRef, songClockRef, barGridRef,
    accentRef, phrasingRef, phraseRef, lastFloodRef, frameBubblesRef, paceTargetRef, paceNowRef, lastThinRef,
    autoEventsRef, autoStrokeRef, camBassRef, gestureFrameRef, beadFrameRef, dropClockRef, dropLaidRef, macroCamRef,
    macroShotRef, filmHistRef, stepClockRef, lastStampRef, simMsRef, stepsPerSecRef, framesDrawnRef, catchUpRef,
    stepFramesRef, lateStepFramesRef, gpuSupportedRef, engineStatusRef, engineStatusAtRef, governorRef, dprRef,
    stageRef, resizeRef, reladderRef, renderingRef, renderApiRef, lastMacroOnRef, filmLevelRef, filmGainRef,
    drawnRectRef, plateAtRef, wallPointRef, phasePendingRef, magnetHandRef, remoteHoldsRef, magnetLookRef,
    magnetWalkRef, magnetWalkAtRef, magnetStepRef, lastMagnetRef, phaseSolverRef, phaseAmountRef, phaseByHandRef,
    phaseLaysRef, magnetToldRef, ferroPouredAtRef, ferroToldRef, handoffRef, handFadeRef, hearingRef,
  } = state;
  const {
    settingsPropRef, settingsRef, rideRef, selectedLiquidRef, activeLayerRef, activeToolRef, toolAmountRef,
    isAutomatedRef, isActiveRef, outputCfgRef, soundBindingsRef, seedCountRef, clearTriggerRef, drainTriggerRef,
    lastSeedCount, lastClearTrigger, lastDrainTrigger, audioDataRef, flickSpin,
  } = inbox;
  const {
    clocks, handPoursFerro, noise2D, harmonyOf, stylesOf, liquidsOf, areasOf, areaDyeOf, areaColor, layAreaLiquids,
    pourIntoArea, layMelodyDrop, doseArea, keepFullRef, harmonyFromContract, layOptsRef, musicSink, readVideoFrame,
    spinHandOf, floodPour, performGesture, performGestureBanked, layPhaseRef, layPlateRef, releaseHeld, landed,
  } = plate;
  const {
    sceneRef, filmSenseRef, tempoRef, isDraftRef,
    ridingRef, onAimRef, onPinchZoomRef, frameRef,
  } = lends;
  const { emit, device: tellDevice } = host;
  // The ear the frame asks at its top (PLAN 50d-5d-3): the host's own ear, else the last `ear` that arrived.
  const liveHeard = host.hear ?? inbox.heard;
  // Whether a stage holds the plate, told to the page as an event (PLAN 50d-5d-2): it was React's setter, lent.
  const setStaged = (staged: boolean) => emit({ type: 'event', at: performance.now(), event: { event: 'staged', staged } });


  // ── The show's own frame loop ────────────────────────────
  // Engine-free: it decides what a frame is and hands it to whichever
  // renderer started (docs/webgpu-plan.md, P3). Both branches below build
  // one and call `startWith`.
  const tier = detectTier();
  // The GPU state the loop and the device's start share, the engine's from here on
  // (src/engine/gpuState.ts, PLAN 50c-6): the renderer, the stage and its passes, the timers.
  const gpu = makeGpuState();
  // The fault-injection state the debug report writes and the frame counts down
  // (src/engine/faults.ts, PLAN 50c-2a).
  const faults = makeFaultState();

  // The loop's run, moved to the engine as it was (src/engine/frame/run.ts, PLAN 50c-7d-10): the draw
  // gate, the guarded draw, this window's animation frame and the projector's ask, and the frame id the
  // cleanup cancels. Made here, before the debug report and the clocks that read its gate; the frame
  // itself and the self-heal are declared below, so it reaches them through arrows, as the report does.
  const { drawGate, render, askFrame, rearm, stopLoop, startLoop } = makeRun({
    governorRef, renderingRef, plateTsRef, gpu,
    healStage: (why) => healStage(why),
    renderFrame: () => renderFrame(),
  });

  // The render's stamps and the plate's clocks, moved to the engine as they were
  // (src/engine/clocks.ts, PLAN 50c): what a render resets as it begins and ends, so a film
  // is a function of its seed, look, settings and song, and not of the evening before it.
  const { resetStamps, resetPlateClocks } = makeClocks({
    lastTimeRef, lastStampRef, lastThinRef, lastFloodRef, musicDropsRef, musicAirRef, bzSeedAtRef, liesSeedAtRef,
    magnetWalkAtRef, magnetHandRef, remoteHoldsRef, handoffRef, handFadeRef, backLookRef, backDyesRef,
    backHandoffRef, emit, externalTiltRef, handTiltRef, inkTitleRef, journeyRef, flashRef, flashGainRef,
    fluidsRef, beatClockRef, heardKicksRef, audioDataRef, soundLearnRef, songShapeRef, hitSourceRef,
    melodyWalkRef, melodyQueueRef, barGridRef, accentRef, noteVoicesRef, voiceDropsRef, songEventsRef,
    simulationTimeRef, stepClockRef, wanderClockRef, loudnessRef, evolveLoudRef, tempoMulRef, kickRef,
    kickCountRef, magnetWalkRef, phrasingRef, phraseRef, modRef, beadsRef, fxFrameRef, dropClockRef,
    dropLaidRef, beadFrameRef, gestureFrameRef, areaHandsRef, rockRef, coverRef, lampRef, kaleidoPhaseRef,
    filmLevelRef, filmGainRef, macroShotRef, macroCamRef, lastMacroOnRef, camBassRef, autoStrokeRef,
    magnetLookRef, lastMagnetRef, phaseAmountRef, settingsRef, clocks,
  });
  renderApiRef.current = {
    begin: async (o) => {
      if (gpu.cancelled) throw new Error('the plate was rebuilt (the GPU was lost): start the render again');
      if (!gpu.renderer || !gpu.stage || glLostRef.current) throw new Error('the plate is not up yet');
      const governor = governorRef.current;
      /*
        The grid: what the settings pin, or for 'auto' the rung this
        machine opens on, never the governor's rung of the moment. That one
        climbs and falls with the live show's frame times, so two renders
        of the same seed a few seconds apart could be laid on two grids,
        which are two films (and the render reports its grid, so the check
        can see which it got).
      */
      /*
        And never above the out-of-memory cap (`gridCapRef`, every shortage
        this session): the opening rung within it for 'auto', and a pinned
        grid larger than it brought down to that rung too, since a render
        is exactly the moment the plate is rebuilt from scratch at its
        grid, and a grid the GPU has refused once it refuses again.
        (`o.grid` is the caller's own, for the checks, and left alone.)
      */
      const cap = gridCapRef.current;
      const within = governor?.openingRungWithin(cap).grid;
      const asked = governor && within !== undefined ? resolveSimResolution(settingsRef.current.simResolution, governor, gpu.renderer.maxTexture, within) : 256;
      const grid = o.grid ?? (asked > cap && within !== undefined ? within : asked);
      const stepRate = o.stepRate ?? 60;
      stopLoop();
      renderingRef.current = { fps: o.fps, stepRate, frame: 0, width: o.width, height: o.height, grid, digestOn: !!o.digest, digest: null };
      trackReadbacks(true);
      gpu.renderer.resize();
      resize();
      setStaged(true);
      for (const f of fluidsRef.current) {
        /*
          Nothing handed over: the render lays its own look on its own
          grid from the seed, and the live show's ferrofluid or oil in
          its solver would make two renders of one seed differ by what
          the show held when each began (PLAN 9w's carry is for the
          governor's moves, not this).
        */
        if (f.gpu) f.detachGpu(false);
        f.forgetCarry();
        gpu.renderer.attachSolver(f, grid);
      }
      /*
        The passes that remember a frame, rebuilt. The flash probe keeps
        its last reading outside its ring (`luminance` answers from it until
        a new one lands), so the render's first frame folded the live show's
        brightness into the flash guard; and the post chain keeps a ring of
        past frames that a delay effect reads. Both are built again on the
        first frame that wants them, knowing nothing of the evening.
      */
      gpu.probe?.dispose();
      gpu.probe = null;
      gpu.chain?.dispose();
      gpu.chain = null;
      resetPlateClocks();
      forgetReadbacks();
      const lookId = o.lookId ?? livePresetRef.current;
      layPlateRef.current(lookId);
      {
        // Each plate's own history, after the look has laid its angles.
        const drawn = Math.max(1, 1.5 * Math.max(o.width, o.height));
        fluidsRef.current.forEach((f, l) => f.forgetHistory(rotationAnglesRef.current[l] ?? 0, 0.5 * o.width / drawn, 0.5 * o.height / drawn));
        /*
          And the dropper's tip with the drops still falling (lib/dropImpact.ts
          clearDrops, which nothing called). A pour under half a drop on the
          thin gap is held at the tip until it makes one, so a render began
          with whatever the last had left there and the same seed fell a drop
          on another step: since the music's hands pour through drops (38v-1),
          two Evolve renders of one seed parted 4.5 s in (`npm run render-app`).
        */
        for (const f of fluidsRef.current) clearDrops(f.drops);
      }
      // The laid plate, read back twice, so the first frame's readers (the
      // dye regulator, the beads) see this plate and not nothing.
      for (let k = 0; k < 2; k++) {
        for (const f of fluidsRef.current) f.syncFromGpu();
        await gpu.stage.device.queue.onSubmittedWorkDone();
        await readbacksLanded();
      }
      return { grid, lookId, stepRate };
    },
    step: (audio, timestampUs, durationUs) => {
      /*
        The loss first, then whether a render is running.

        The other way round, a GPU lost mid-render was reported as "step
        with no render running", which is true and says nothing: the loss
        rebuilds the stage through this effect's cleanup, the cleanup ends
        the render from outside (it clears `renderingRef`, so the new loop
        can draw), and by the time the render loop asks this hold for its
        next frame the ref it checked first was already empty. What
        happened was the GPU going away, and that is what the render has
        to say (`npm run render-app`, render L, measured it on the Mac:
        "The render failed: step with no render running."). So everything
        that means "this hold's stage is gone" is asked before anything
        else: the cleanup has run (`cancelled`), the loss handler has run
        and the rebuild has not (`glLostRef`), or there is no stage.
      */
      if (gpu.cancelled || glLostRef.current || !gpu.stage) throw new Error('the GPU was lost during the render');
      const r = renderingRef.current;
      if (!r) throw new Error('step with no render running');
      audioDataRef.current = audio;
      stopLoop();
      renderFrame();
      r.frame++;
      return new VideoFrame(canvas, { timestamp: timestampUs, duration: durationUs });
    },
    digest: () => renderingRef.current?.digest ?? null,
    settle: async () => {
      /*
        The same order as `step`, on both sides of the wait. Before it: a
        hold whose stage has gone has no queue to wait on, and it used to
        skip the wait and report the frame settled, so the loss surfaced one
        frame later as whatever `step` said. After it: the loss can land
        while this waits (a lost device settles its pending work), and the
        frame just waited for was drawn on a device that no longer exists.
        Either way the render stops here and says why.
      */
      const lost = () => gpu.cancelled || glLostRef.current || !gpu.stage;
      const gone = () => new Error('the GPU was lost during the render');
      if (lost()) throw gone();
      try {
        await gpu.stage!.device.queue.onSubmittedWorkDone();
        await readbacksLanded();
      } catch (e) {
        // A wait that failed because the device went is the loss, not
        // whatever the promise was rejected with.
        throw lost() ? gone() : e;
      }
      if (lost()) throw gone();
    },
    end: () => {
      // The loss first here too: a hold whose stage has gone was already
      // ended by the cleanup that retired it, and has nothing to hand back.
      if (gpu.cancelled || !renderingRef.current) return;
      renderingRef.current = null;
      /*
        The solvers' view half-extent back to the window's framing. During
        the render it was the film's (see the frame's rotation block), and
        live it is recomputed each frame, but only while the show is
        active: handed back to a paused show, the plate kept the film's
        framing, so gravity's reach was worked out for a 16:9 film on a
        16:10 window until someone pressed play. Worked out here the way
        the live frame does it, from the element's box.
      */
      {
        const vw = canvas.clientWidth, vh = canvas.clientHeight;
        const drawn = Math.max(1, 1.5 * Math.max(vw, vh));
        for (const f of fluidsRef.current) { f.viewHalfW = 0.5 * vw / drawn; f.viewHalfH = 0.5 * vh / drawn; }
      }
      trackReadbacks(false);
      resetStamps();
      // The flash probe's last reading is the film's last frame, not the
      // room's: built again, as at the start (see `begin`).
      gpu.probe?.dispose();
      gpu.probe = null;
      audioDataRef.current = liveHeard();
      setStaged(stageRef.current !== null);
      // The loop first, so that a resize which throws on a half-dead
      // device still leaves the show drawing (its guard handles the rest).
      startLoop();
      try { gpu.renderer?.resize(); resize(); } catch (e) { console.error('ChromaGlass: resizing after a render', e); }
    },
  };

  // A draft's frames are the desk's (PLAN.md 8b): the projector asks the wall's engine.
  const unprovideFrame = isDraftRef.current ? null : host.provideFrame(askFrame);

  // The `?debug` report and the crash log's provider, moved to the engine as they were
  // (src/engine/debug.ts, PLAN 50c). It reads `renderer` through a getter and writes
  // the four fault hooks directly on `faults` (PLAN 50c-2a).
  const { unprovide } = host.attachDebug({
    faults,
    isDraftRef, engineStatusRef, engineStatusAtRef, emit, governorRef, gridCapRef, glLostRef,
    activeLayerRef, activeToolRef, wallPointRef, framesDrawnRef, clearTriggerRef, handedRef, lastTimeRef,
    beatClockRef, audioDataRef, hearingRef, ridingRef, simMsRef, stepsPerSecRef, catchUpRef, fluidsRef,
    stepFramesRef, lateStepFramesRef, externalTiltRef, blowStepsRef, bubblesRef, bubbleDebugRef, phraseRef,
    isActiveRef, mousePosRef, isMouseDownRef, dropLaidRef, extraHandsRef, pinchRef,
    lastClearTrigger, lastDrainTrigger, kickCountRef, heardKicksRef, musicBubblesRef, beadsRef, chemRef,
    filmRef, rotationAnglesRef, spinVelRef, dishSpinRef, liquidSpinRef, outputCfgRef, markRef, macroShotRef,
    aimProbeRef, harmonyRef, presetContractRef, paletteWindowRef, journeyRef, lampRef, settingsRef,
    livePresetRef, autoEventsRef, flashRef,
    tier, drawGate, PALETTE_RGB, performGesture, performGestureBanked, landed, flickSpin,
    // Declared below this line in the effect, so it is reached when a hook calls it, as the report's closure reached it.
    outOfMemory: (grid, detail) => outOfMemory(grid, detail),
  }, {
    getRenderer: () => gpu.renderer,
    getGpuFailure: () => gpu.failure,
  });
  const spinScratch: SpinDrag = { nu: 0, gap: 0, tau: 1 };
  const publishStatus = makeStatusPublisher({
    faults, fluidsRef, governorRef, dprRef, stageRef, gpuSupportedRef,
    engineStatusRef, engineStatusAtRef, emit, simMsRef, stepsPerSecRef, tier,
    getRenderer: () => gpu.renderer,
  });

  // The GPU's self-heal, out-of-memory, error-scope and upload guards, moved to the engine as
  // they were (src/engine/guards.ts, PLAN 50c). They read `gpu` directly and write `gpu.failure`
  // on an unhealable OOM; `scopeSoon` is theirs now, and the places that armed it call `scopeNext(2)`.
  const { healStage, outOfMemory, scopedFrame, upload, scopeNext } = makeGuards({
    selfHealsRef, glLostRef, gridCapRef, governorRef, stageRef, fluidsRef, tellDevice,
    // Declared below this line in the effect, so it is reached when a guard calls it, as the closure reached it.
    govern: (r, fresh) => govern(r, fresh),
  }, gpu);

  // The governor's feed and per-look step memory (src/engine/governor.ts, PLAN 50c, 47p-7c-2s).
  const { govern, syncLook } = makeGovernor({ governorRef, stageRef, gridCapRef, tier, livePresetRef, handoffRef });
  reladderRef.current = () => { if (gpu.renderer && !gpu.cancelled) govern(gpu.renderer, false); };

  // The frame's fold before the steps and the magnet the steps hand each look, moved to the
  // engine as they were (src/engine/frame/fold.ts and magnet.ts, PLAN 50c-7d). The component's
  // own refs as they are, made once per effect run; the fold's frame value its argument.
  const foldFrame = makeFold({
    sceneRef, filmSenseRef, backLookRef, platesScratchRef, modRef, patchRef, cordMastersRef, audioDataRef,
    liveHeard, hearingRef, ridingRef, plateTsRef, settingsPropRef, settingsRef, rideRef, tempoMulRef,
    soundLearnRef, hitSourceRef, noteVoicesRef, soundBindingsRef, watchBuild: plate.build.watch,
  });
  const magnetFor = makeMagnetFor({
    fluidsRef, settingsRef, toolAmountRef, isAutomatedRef, isActiveRef, extraHandsRef, magnetHandRef,
    magnetLookRef, magnetWalkRef, magnetWalkAtRef, magnetStepRef, lastMagnetRef, emit, magnetToldRef,
  });
  // The frame's clocks and step count, moved to the engine as they were (src/engine/frame/tick.ts,
  // PLAN 50c-7d-4), made once per effect run beside the fold; the frame's values its arguments.
  const tickFrame = makeTick({
    c01, fluidsRef, isAutomatedRef, isActiveRef, evolveLoudRef, kickRef, beatClockRef, songShapeRef, melodyQueueRef,
    melodyLineRef, songClockRef, barGridRef, phraseRef, paceNowRef, simMsRef, modRef, soundLearnRef, hitSourceRef,
    soundBindingsRef, tempoMulRef, tempoRef, drawGate, governorRef, stepClockRef, lastStampRef, lastTimeRef,
    stepsPerSecRef, catchUpRef, stepFramesRef, lateStepFramesRef, frameBubblesRef, paceTargetRef, simulationTimeRef,
    wanderClockRef, loudnessRef, kickCountRef, heardKicksRef, melodyWalkRef, songEventsRef, songSeqRef,
    emit, phrasingRef,
  });
  // The frame's drain and clear, moved to the engine as they were (src/engine/frame/drain.ts,
  // PLAN 50c-7d-5), made once per effect run beside the clocks; the frame's values its arguments.
  const drainFrame = makeDrain({
    fluidsRef, drainFrameRef, harmonyRef, harmonyLockRef, presetContractRef, harmonyFromContract, bubblesRef,
    beadsRef, macroCamRef, activeLayerRef, dropMoveRef, drainTriggerRef, lastDrainTrigger, clearTriggerRef, lastClearTrigger,
  });
  // The frame's grid and governor's rung, moved to the engine as they were (src/engine/frame/grid.ts,
  // PLAN 50c-7d-6), made once per effect run beside the drain; the frame's values its arguments.
  const gridFrame = makeGrid({
    fluidsRef, settingsRef, selectedLiquidRef, layPhaseRef, governorRef, dprRef, gpuSupportedRef, gpu,
    publishStatus, phaseSolverRef, phasePendingRef, phaseByHandRef, phaseAmountRef, bzSeedAtRef, liesSeedAtRef,
    ferroPouredAtRef, ferroToldRef, emit,
  });
  // The frame's chemistry, and the room's and film's readings, moved to the engine as they were
  // (src/engine/frame/chem.ts and room.ts, PLAN 50c-7d-6b), made once per effect run beside the grid.
  const chemFrame = makeChem({ c01, fluidsRef, drainFrameRef, harmonyRef, isActiveRef, turingClockRef, turingDriftRef });
  const roomFrame = makeRoom({
    c01, fluidsRef, drainFrameRef, harmonyRef, isActiveRef, performGesture, sceneRef, filmSenseRef,
    lastHandsAtRef, videoPourRef, pourFrameRef, videoFlowRef, readVideoFrame, videoPourReadsRef,
  });
  // The frame's housekeeping and the plates' turning, moved to the engine as they were
  // (src/engine/frame/house.ts, PLAN 50c-7d-7), made once per effect run beside the room.
  const houseFrame = makeHouse({
    c01, fluidsRef, noise2D, drainFrameRef, harmonyRef, isActiveRef, rotationAnglesRef, beatClockRef,
    wanderClockRef, spinVelRef, dishSpinRef, liquidSpinRef, spinHandsRef, canvas, dishAngleRef, autoSpinRef,
    spinScratch,
  });
  // The macro camera and its film exposure, moved to the engine as they were
  // (src/engine/frame/macro.ts, PLAN 50c-7d-8), made once per effect run beside the housekeeping.
  const macroFrame = makeMacro({
    fluidsRef, drainFrameRef, activeLayerRef, isActiveRef, kickRef, macroCamRef, camBassRef, macroShotRef,
    lastMacroOnRef, filmLevelRef, filmGainRef, onAimRef, canvas, filmHistRef,
  });
  // What the frame is and its hand-off to the draw, moved to the engine as they were
  // (src/engine/frame/present.ts, PLAN 50c-7d-8), made once per effect run beside the macro camera.
  const presentFrame = makePresent({
    c01, fluidsRef, noise2D, harmonyRef, bubblesRef, beadsRef, rockRef, coverRef, paceNowRef, magnetHandRef, markRef,
    rotationAnglesRef, isAutomatedRef, isActiveRef, beatClockRef, kickRef, phraseRef, macroCamRef, kaleidoPhaseRef,
    lampRef, fxFrameRef, flashRef, flashGainRef, modRef, audioDataRef, tempoMulRef, loudnessRef, kickCountRef,
    filmLevelRef, filmGainRef, magnetLookRef, clocks, bubbleDebugRef, outputCfgRef, filmRef, spinVelRef, isDraftRef,
    postForceRef, postTestRef, fxSeedRef, fxHoldRef, layer1ViewRef, liquidRingRef, canvas, gpu,
    wanderClockRef,
  });

  // The solver's steps for a frame, moved to the engine as they were (src/engine/frame/step.ts,
  // PLAN 50c-7b): every input, tool, sound and look hand on each layer, then each layer's step.
  // The component's own refs and helpers as they are; the frame's values its arguments.
  const stepPlate = makeStep({
    c01, fluidsRef, noise2D, lastSeedCount, seedCountRef, drainFrameRef, harmonyRef,
    harmonyLockRef, presetContractRef, journeyRef, backDyesRef, backHandoffRef, platesScratchRef, harmonyOf,
    stylesOf, liquidsOf, areasOf, areaDyeOf, areaColor, layAreaLiquids, pourIntoArea,
    layMelodyDrop, doseArea, keepFullRef, harmonyFromContract, bubblesRef, beadsRef, rockRef,
    coverRef, dropMoveRef, externalTiltRef, handTiltRef, roomStirRef, filmStirRef, areaHandsRef, areaSinksRef,
    platesAreaRef, cordMastersRef, layOptsRef, musicSink, inkTitleRef, markRef, injectStyleRef,
    plateLiquidsRef, areasRef, areaKicksRef, rotationAnglesRef, livePresetRef, handoffRef, handFadeRef,
    settingsRef, selectedLiquidRef, activeLayerRef, activeToolRef, toolAmountRef, isAutomatedRef,
    isActiveRef, isMouseDownRef, mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef,
    blowStepsRef, remoteHandsRef, extraHandsRef, evolveLoudRef, kickRef, beatClockRef, musicBubblesRef, musicDropsRef, musicAirRef,
    songShapeRef, songEventsRef, melodyQueueRef, melodyLineRef, noteVoicesRef, voiceDropsRef, songClockRef,
    barGridRef, accentRef, phraseRef, lastFloodRef, floodPour, paceNowRef, lastThinRef,
    autoEventsRef, autoStrokeRef, emit, gestureFrameRef, beadFrameRef,
    dropClockRef, dropLaidRef, macroCamRef, simMsRef, magnetHandRef, remoteHoldsRef, layPhaseRef,
    handPoursFerro, clocks,
  });

  // The frame loop itself, moved to the engine as it was (src/engine/frame/loop.ts, PLAN 50c-7d-9):
  // the frame's head, every stage above in its order, and the governor's judgement at its foot. Made
  // once per effect run after the stages it calls; the guarded draw and a render's `step` call it.
  // It asks for the next frame through `rearm`, the run's (src/engine/frame/run.ts), which keeps the id `stopLoop` cancels.
  const renderFrame = makeLoop({
    framesDrawnRef, glLostRef, isDraftRef, governorRef, isMouseDownRef, fluidsRef, renderingRef, stepClockRef,
    liquidRingRef, canvas, gpu, faults, syncLook, releaseHeld, foldFrame, magnetFor, tickFrame, drainFrame, gridFrame, chemFrame,
    roomFrame, stepPlate, houseFrame, macroFrame, presentFrame,
    rearm,
  });

  // ── The stage ─────────────────────────────────────────────────────
  // Before anything else: a canvas holds one kind of context for life, so
  // the stage takes it here and everything else draws through what it
  // returns.
  const size = () => {
    scopeNext(2);   // the canvas's own targets are about to be reallocated
    const dpr = dprRef.current;
    sizeCanvas(canvas, dpr, stageRef.current, gpu.stage?.device.limits.maxTextureDimension2D ?? 8192, renderingRef.current);
    return dpr;
  };
  // The device's start, moved to the engine as it was (src/engine/start.ts, PLAN 50c-6):
  // the device, the pipelines built ahead, the stage, its loss and its renderer, then `startWith`.
  startDevice(canvas, gpu, {
    fluidsRef, bubblesRef, settingsRef, governorRef, gpuSupportedRef, recoveryTriesRef, selfHealsRef,
    glLostRef, plateKeptRef, liquidRingRef, isDraftRef, isActiveRef, livePresetRef, layPlateRef, phaseLaysRef,
    flashRef, flashGainRef, drainFrameRef, postForceRef, postTestRef, fxFrameRef, fxSeedRef, fxHoldRef,
    plateAtRef, magnetHandRef, lastMagnetRef, tellDevice,
    healStage, outOfMemory, scopedFrame, upload, scopeNext, govern, size, render, c01,
  });

  /*
    The canvas's own pixels (docs/webgpu-plan.md, P7).

    One path now, so this is where the size is decided for everything: the
    governor's rung as a device-pixel ratio, and a projector's own pixels
    when one is attached, with the renderer's texture limit as the ceiling.

    Both of those were lost on the WebGPU path while there were two. It
    sized the canvas from the raw device ratio — so the ladder's dpr rungs
    did nothing — and it returned before this listener was registered, so a
    window that changed size kept the pixels it started with.
  */
  const resize = () => sizeCanvas(canvas, dprRef.current, stageRef.current, gpu.renderer?.maxTexture ?? 8192, renderingRef.current);
  resizeRef.current = resize;
  const unlistenResize = host.onResize(resize);
  resize();

  // The pointer and the fingers (src/engine/pointer.ts, PLAN 50c).
  const pointer = host.attachPointer(canvas, {
    stageRef, frameRef, macroShotRef, settingsRef, rotationAnglesRef, layer1ViewRef, activeLayerRef,
    activeToolRef, toolAmountRef, fluidsRef, spinHandsRef, onAimRef, onPinchZoomRef, externalTiltRef,
    isMouseDownRef, mousePosRef, lastMousePosRef, strokeLastRef, dropClockRef, dropLaidRef,
    primaryTouchRef, extraHandsRef, pinchRef, aimDragRef, aimProbeRef,
    drawnRectRef, plateAtRef, wallPointRef, spinHandOf,
    // A chord's lent tool, through the inbox as the page's desk sends one (PLAN 50d-5b-4).
    desk: (patch) => { inbox.take({ type: 'desk', at: performance.now(), patch }); },
  });

  /**
   * One frame (docs/webgpu-plan.md, P3).
   *
   * Everything here is the renderer's: the programs, the textures, the
   * uniforms, the passes. What the show decided this frame arrives in
   * `view`, and nothing else crosses — which is what lets a WebGPU
   * renderer take the same call when its compositor lands.
   */
  return () => {
    gpu.cancelled = true;
    /*
      A render in progress does not survive its stage. A GPU lost halfway
      rebuilds everything through this cleanup, and the new loop's first
      frame returns at once while `renderingRef` is set: with it left set,
      the render's own hold (this closure's) was the only thing that could
      clear it, and the live show came back with no frame loop at all. So
      the render is ended here, from outside: the new loop draws, the next
      `step` on the old hold throws (`cancelled`), and the render's
      cleanup asks for whatever hold exists now, which has nothing to end.
    */
    if (renderingRef.current) {
      renderingRef.current = null;
      trackReadbacks(false);
      audioDataRef.current = liveHeard();
      setStaged(stageRef.current !== null);
    }
    renderApiRef.current = null;
    // Not the film: it is a <video>, not a GPU object, and outlives a rebuild (stopped on unmount, by the effect above `__cgVideo`).
    unlistenResize();
    // Its listeners off and the fingers let go of, where they always were (src/engine/pointer.ts).
    pointer.detach();
    stopLoop();
    // And the frame the projector could ask for goes with it (only ever the wall engine's).
    unprovideFrame?.();
    unprovide();
    if (gpu.retryTimer) clearTimeout(gpu.retryTimer);
    if (gpu.healthyTimer) clearTimeout(gpu.healthyTimer);
    gpu.preparing?.destroy();

    gpu.camera?.dispose();
    gpu.camera = null;
    gpu.projector?.dispose();
    gpu.projector = null;
    gpu.probe?.dispose();
    gpu.probe = null;
    releaseGrabs(gpu);
    gpu.chain?.dispose();
    gpu.chain = null;
    gpu.platePass?.dispose();
    gpu.platePass = null;
    gpu.stage?.dispose();
    gpu.stage = null;
  };
}
