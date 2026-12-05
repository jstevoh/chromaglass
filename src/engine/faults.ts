/**
 * The loop's fault-injection state (PLAN 50c-2a): the counters and flag that
 * `?debug` fault hooks set (`chromaglassDebug().throwFrames`, `stepDownFrames`,
 * `forceStepDown`, `errorStorm`) and the frame loop counts down and reads.
 *
 * Until 50c-2a these four were `let`s inside `LiquidVisualizer.tsx`'s effect,
 * so `debug.ts` (`attachDebug`) wrote them through four setters in `DebugLets`.
 * Giving them one plain engine object (`makeFaultState()`, matching `gpuState.ts`)
 * removes those setters without adding a function call to the frame: the frame
 * reads and decrements plain fields directly. Made once per effect run so a
 * rebuild starts clean.
 */
export interface FaultState {
  /** `chromaglassDebug().throwFrames(n)`: the next n frames throw, for the soak that proves the guard. */
  throwFrames: number;
  /** `stepDownFrames(n)`: a rung lost on each of the next n frames — swaps faster than a readback lands (S3, S6). */
  stepDownFrames: number;
  /*
    What `forceStepDown` asked for, kept across frames. It used to set the
    engine status once and let the next frame's own status overwrite it, and
    on a one-rung ladder (software WebGPU in a cloud session: classifyAdapter
    says 'software', so qualityLadder has one rung) `failRung` has nowhere to
    go, `governor.steppedDown` stays false, and `npm run tiers` lost the
    step-down nudge before it could read it (Measure · lab, "locator.textContent:
    Timeout 30000ms", PLAN 19aa-10). On a real ladder the governor does move
    and agrees with this anyway.
  */
  forcedStepDown: boolean;
  /** `errorStorm(n)`: an invalid GPU call on each of the next n frames, for the storm rebuild (S6). */
  stormFrames: number;
}

/** A loop's fault-injection state, clear: what the effect's four `let`s started as. */
export function makeFaultState(): FaultState {
  return {
    throwFrames: 0,
    stepDownFrames: 0,
    forcedStepDown: false,
    stormFrames: 0,
  };
}
