/**
 * The Vortex Rings look's ring layer in the frame loop (PLAN 56-1b; the
 * physics is lib/vortexFilaments.ts, the layer sim/vortexRingsLayer.ts).
 *
 * Once a frame, on its first step: the rings take the frame's seconds (so a
 * frame of three steps moves them as far as three frames of one), fire on
 * Fire, on the kick when none are running, or on their own after a quiet
 * spell, and paint their slice into the lead plate before the solver takes
 * that step's deltas. A frame, not a step, because the rings' cost is a
 * frame's (about 2 ms at their most points, `npm run vortexrings`) and the
 * plate takes several steps a frame at 120 steps a second.
 *
 * The layer and the list the GPU draws from are made once, here, and only
 * read while the look asks for rings: on every other look this is one
 * comparison a step.
 */
import { VortexRingsLayer } from '../../sim/vortexRingsLayer';
import { takeRingsFire } from '../../lib/ringsFire';
import { VORTEX_ON_HOLD } from '../../lib/vortexHold';
import { RING_MAX_SEGMENTS, RING_SEGMENT_FLOATS } from '../../gpu/ringDraw';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import type { VisualizerSettings } from '../../types';

/** The lead plate's rings. */
export const ringsLayer = new VortexRingsLayer();
/** What the GPU draws this frame (gpu/ringDraw.ts), filled by `ringSegments`. */
export const ringList = new Float32Array(RING_MAX_SEGMENTS * RING_SEGMENT_FLOATS);

/** One step's part: on a frame's first step, the frame's rings. */
export function stepRings(
  lead: FluidSimulation | undefined, simStep: number, simSteps: number, simStepS: number,
  settings: VisualizerSettings, audio: { bass: number } | null, kickNow: boolean,
): void {
  if (simStep !== 0) return;
  // On hold (lib/vortexHold.ts, PLAN 56-1k): off whatever a setting says.
  if (VORTEX_ON_HOLD || (settings.vortexRings ?? 0) < 0.5) {
    // The look is gone: so are its rings, and a Fire pressed meanwhile is let go.
    if (ringsLayer.phase !== 'idle') { ringsLayer.phase = 'idle'; ringsLayer.st = null; ringsLayer.dye = null; }
    takeRingsFire();
    return;
  }
  const seconds = simSteps * simStepS;
  const bass01 = audio ? Math.min(1, audio.bass / 70) : 0;
  ringsLayer.step(seconds, settings, takeRingsFire(), kickNow, bass01);
  if (lead) {
    ringsLayer.paint(lead, seconds, settings);
    lead.markDirty();
  }
}

/** How many ring segments to draw this frame, written into `ringList` (0 on every other look). */
export function ringSegments(settings: VisualizerSettings): number {
  if (VORTEX_ON_HOLD || (settings.vortexRings ?? 0) < 0.5) return 0;
  return ringsLayer.segments(ringList, settings);
}
