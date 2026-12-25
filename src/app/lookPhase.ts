/**
 * What a look asks of its lay, for the plate to lay it by before the look's
 * settings arrive: the ferrofluid drawn and its size, and how the opening
 * picture is set down (PLAN 59-55). Moved out of `App()` (which may not grow)
 * when the opening's two words joined the ferrofluid's.
 *
 * The plate lays a look the moment it is asked, and the page's settings patch
 * lands a render later, so at the lay `settingsRef` still holds the last
 * look. Whatever of a look decides its lay is therefore sent with it.
 */
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import type { LookPhase } from '../sim/frameTypes';

export const lookPhase = (s: Partial<VisualizerSettings>): Required<LookPhase> => ({
  phaseAmount: s.phaseAmount ?? 0,
  phaseScale: s.phaseScale ?? DEFAULT_SETTINGS.phaseScale,
  openingVariety: s.openingVariety ?? 0,
  openingSame: !!s.openingSame,
});
