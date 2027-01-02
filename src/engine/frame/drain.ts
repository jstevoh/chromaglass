/**
 * The drain and the clear (PLAN 50c-7d-5): the stage of `renderFrame` that
 * runs right after the frame's clocks and before the grid and the governor's
 * rung, moved here from `components/LiquidVisualizer.tsx` as it was written.
 *
 * What it does, in the order the frame has always done it. A press of Drain
 * raised the `drainTrigger` prop's counter: the frame sees it gone past the
 * last one it acted on, starts the drain's run, puts the macro camera back,
 * clears the bubbles and picks the palette the plate fills with next (the
 * owner's lock, else the look's contract, else a fresh harmony). While the
 * run lasts each layer's solver is handed how far through it is
 * (`drainStep(t)`), and the run advances by the frame's sixtieths of a second
 * so it takes five sixths of a second at any step rate; at its end every
 * layer and the plate's oil beads are cleared (PLAN 37x-12o: clearing the
 * beads when the liquid finishes leaving, rather than at the press, ensures
 * beads laid during the drain go too). A press of Clear, the same kind of
 * counter, clears the active layer at once, and the bubbles, pour map and oil
 * beads with it on the lead plate (layer 0); clearing an upper layer leaves
 * the plate's bubbles and beads alone. On a Clear of layer 0, `af.bare.hold()`
 * keeps the look's own oil beads and housekeeping's emergency dye off until
 * dye is seen on the glass again (PLAN 37x-12p, `src/sim/bareGlass.ts`); a
 * Clear on an upper layer and a finished Drain hold nothing.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to the engine on a thread of its own (50d) and to one engine with
 * two hosts, the page's worker and the Mac app's Dawn helper (13-native-6b).
 * This one reads no GPU state of its own: refs the component already hands
 * the steps (the drain's frame count, the palette and its lock, the bubbles,
 * the camera, the plates, the active layer), the two prop counters and the
 * two the frame last acted on, and the frame's two values (the folded
 * settings, for the Hue Journey the palette is picked with, and the
 * sixtieths the clocks counted), which come in as arguments. It hands
 * nothing back: what the rest of the frame reads of it (`drainFrameRef`, a
 * chemistry and a Keep Full that wait for the drain) is in refs it already
 * reads.
 *
 * The lines are the frame's, four spaces to the left: they were eight in
 * under `renderFrame`'s `if` and are four in as this arrow's body. Nothing
 * was renamed, copied or reordered; the arrow's signature is the only new
 * line.
 */
import { pickHarmony } from '../../constants';
import { dropMoveReset } from '../../lib/dropMoves';
import type { VisualizerSettings } from '../../types';
import type { Box } from '../types';
import type { StepRefs } from './stepRefs';
import { clearPourMap } from '../../lib/pourMapBridge';

/**
 * What the drain and the clear read and write of the component, each under
 * its own name there: the ones the steps already name, by their shapes, and
 * the four counters beside them.
 */
export type DrainRefs = Pick<StepRefs, 'fluidsRef' | 'drainFrameRef' | 'harmonyRef' | 'harmonyLockRef'
  | 'presetContractRef' | 'harmonyFromContract' | 'bubblesRef' | 'beadsRef' | 'macroCamRef' | 'activeLayerRef' | 'dropMoveRef'> & {
  /** The `drainTrigger` prop as it is now: a counter each press of Drain raises. */
  drainTriggerRef: Box<number>;
  /** The drain counter the frame last acted on. */
  lastDrainTrigger: Box<number>;
  /** The `clearTrigger` prop as it is now: a counter each press of Clear raises. */
  clearTriggerRef: Box<number>;
  /** The clear counter the frame last acted on. */
  lastClearTrigger: Box<number>;
};

/**
 * The drain and the clear: made once per effect run beside the clocks,
 * called once a frame where the block stood, right after them, inside the
 * frame's "there is a plate to draw" test. `currentSettings` are the fold's;
 * `sixtieths` is what the clocks counted for this frame.
 */
export function makeDrain(refs: DrainRefs) {
  const {
    fluidsRef, drainFrameRef, harmonyRef, harmonyLockRef, presetContractRef, harmonyFromContract, bubblesRef,
    beadsRef, macroCamRef, activeLayerRef, dropMoveRef, drainTriggerRef, lastDrainTrigger, clearTriggerRef, lastClearTrigger,
  } = refs;
  return (currentSettings: VisualizerSettings, sixtieths: number): void => {
    // ── Drain animation ───────────────────────────
    if (drainTriggerRef.current > lastDrainTrigger.current) {
      lastDrainTrigger.current = drainTriggerRef.current;
      drainFrameRef.current = 1;
      macroCamRef.current.reset();
      bubblesRef.current.clear();
      harmonyRef.current = harmonyLockRef.current ?? (presetContractRef.current ? harmonyFromContract(presetContractRef.current, (currentSettings.hueJourney ?? 0) > 0) : pickHarmony()); // fresh palette after drain
    }
    if (drainFrameRef.current > 0) {
      const DRAIN_FRAMES = 50;
      const frame = drainFrameRef.current;
      const t = frame / DRAIN_FRAMES;

      for (const af of fluidsRef.current) af.gpu?.drainStep(t);

      // Sixtieths, not steps: `DRAIN_FRAMES` is five sixths of a second and
      // has to stay five sixths of a second at any rate. The floor this
      // used to carry made a frame that took no step advance the drain
      // anyway, which at thirty steps on a 60 Hz screen finished it a
      // third early.
      drainFrameRef.current += sixtieths;
      if (drainFrameRef.current > DRAIN_FRAMES) {
        for (const af of fluidsRef.current) af.clearAll();
        for (const st of dropMoveRef.current) if (st) dropMoveReset(st);
        if (dropMoveRef.current.length > fluidsRef.current.length) dropMoveRef.current.length = fluidsRef.current.length;
        clearPourMap();
        beadsRef.current.clear();
        drainFrameRef.current = 0;
      }
    }

    // ── Clear trigger ─────────────────────────────
    if (clearTriggerRef.current > lastClearTrigger.current) {
      lastClearTrigger.current = clearTriggerRef.current;
      const af = fluidsRef.current[activeLayerRef.current];
      if (af) af.clearAll();
      const dm = dropMoveRef.current[activeLayerRef.current];
      if (dm) dropMoveReset(dm);
      if (activeLayerRef.current === 0) {
        if (af) af.bare.hold();
        bubblesRef.current.clear();
        clearPourMap();
        beadsRef.current.clear();
      }
    }
  };
}
