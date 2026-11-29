/**
 * Light (PLAN 52-1, 52-2): how the plate is lit and drawn. 0 is Classic,
 * today's picture; above 0 is Physical, and the amount is the dial 52-2's
 * tone curve reads (how far under the screen's white the lamp's white is
 * shown). A dial and not a switch because the first look drawn both ways
 * was 58% bare lamp with nothing brighter, and a switch to Physical only
 * greyed it. Read it through these two, never by comparing to 1.
 *
 * Added by 52-4 (one real surface per layer), which reads only whether it
 * is on; 52-2's PR carries the same two exports and keeps one copy.
 */
import type { VisualizerSettings } from '../types';

/** Physical light is on: any amount above nothing. */
export const physicalLight = (s: Pick<VisualizerSettings, 'lightModel'>): boolean => lightAmount(s) > 0.001;

/** The dial, 0 to 1, clamped; 0 for anything not a number. */
export const lightAmount = (s: Pick<VisualizerSettings, 'lightModel'>): number => {
  const v = s.lightModel;
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
};
