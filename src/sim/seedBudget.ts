import { ownPreset } from '../presets';
import { lookOpening } from '../lib/lookOrigin';

/**
 * The Dye Budget a look's opening picture was composed against
 * (lib/dyeTarget.ts lookTarget: what the automation holds is the picture's own
 * mean, scaled by where the dial stands against this). A built-in's own
 * budget, and for a saved look its origin's (PLAN 59-53): the copy is laid
 * with the origin's picture, and the owner who moved the dial before saving
 * saw it scaled against that look's. Through `ownPreset`, not `findPreset`: a
 * look on hold is still seeded as itself (presets.ts), and so is its copy.
 */
// The named opening picture's, when the look names one (PLAN 59-54): the level belongs to the picture.
export const seedBudgetOf = (look: string): number => ownPreset(lookOpening(look))?.settings.dyeBudget ?? 0.85;
