import { findPreset } from '../presets';
import { lookOrigin } from '../lib/lookOrigin';

/**
 * The Dye Budget a look's opening picture was composed against
 * (lib/dyeTarget.ts lookTarget: what the automation holds is the picture's own
 * mean, scaled by where the dial stands against this). A built-in's own
 * budget, and for a saved look its origin's (PLAN 59-53): the copy is laid
 * with the origin's picture, and the owner who moved the dial before saving
 * saw it scaled against that look's.
 */
export const seedBudgetOf = (look: string): number => findPreset(lookOrigin(look))?.settings.dyeBudget ?? 0.85;
