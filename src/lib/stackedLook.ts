import type { VisualizerSettings } from '../types';

/**
 * The dish's structure that a back plate with a look of its own needs, held
 * through a Go of a one-plate look.
 *
 * What was reported. Filming two looks stacked on the two plates (the owner,
 * 2026-12-19), every Go of a one-plate look on the front dropped Layers to 1,
 * Blend back to Screen and Two Projectors off, while the back plate kept its
 * own look: a look that never names those keys still sets them, because
 * `lookOf` fills every look from the house defaults (lib/lookFade's
 * `targetLook`). The stage kept drawing two plates (App's `stageLayers` holds
 * two while a back look is held), so the picture was right but the desk was
 * not: the Layers control read 1, and the blend and the second lamp the
 * operator had chosen for the pair were gone, to come back only by hand.
 *
 * Why only these four. They are what the back plate's look is seen through:
 * how many plates, how their light meets (`blendMode`, `twoProjectors`) and
 * how far behind the front the back sits (`backDepth`). Everything else is
 * the front look's to set, as a Go always has. A look that itself asks for two
 * plates is taken whole: it has said how it wants the dish.
 */
export const STACK_KEYS = ['layerCount', 'blendMode', 'twoProjectors', 'backDepth'] as const;

/**
 * Guidance shown in the looks browser's Stack view and Stacked group (PLAN
 * 16a-stacks-c). Macro Bead over Cyberpunk Neon blew out pink-white when filmed
 * on the Mac (2026-12-19): two bright looks under Two Projectors add their
 * light on one wall, whereas a dark-ground look over a lighter one keeps
 * contrast.
 */
export const STACK_PAIRING_NOTE =
  'Stack a dark-ground look over a lighter one. Two bright looks under Two Projectors add together and blow out pink-white (Macro Bead over Cyberpunk Neon).';

/** `target` with the dish's stack kept from `now`, when the back plate holds a look and `target` is a one-plate look. */
export function keepStack<T extends Partial<VisualizerSettings>>(target: T, now: Partial<VisualizerSettings>, backHeld: boolean): T {
  if (!backHeld || (target.layerCount ?? 1) >= 2) return target;
  const out: Partial<VisualizerSettings> = { ...target };
  for (const k of STACK_KEYS) if (now[k] !== undefined) (out as Record<string, unknown>)[k] = now[k];
  out.layerCount = Math.max(2, now.layerCount ?? 1);
  return out as T;
}
