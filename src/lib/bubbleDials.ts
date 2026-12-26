/**
 * The dials of what a bubble does by itself (PLAN 38h-20), in a file of their
 * own because `src/types.ts` is at the size a file may be, and beside the
 * physics rather than in it because the settings are read by scripts that run
 * TypeScript straight through node, where a module with imports of its own
 * would have to be followed too. What each dial does to the forces is
 * `driftFactor` and `raftFilmLife` in `bubbleDrift.ts`, and `wobbleFactor` in
 * `bubbles.ts`.
 */
export interface BubbleDialSettings {
  /** How hard bubbles are pushed about a level plate by themselves: 0 off, 0.5 nature, 1 about 32 times nature. */
  bubbleDrift?: number;
  /** How hard bubbles pull each other into rafts, and how long the films in a raft hold: 0 off, 0.5 nature for an open dish, 1 about 32 times. */
  bubbleRaft?: number;
  /** How much the liquid's own weight carries a merged or popped bubble's flow (PLAN 38h-16ax): 0 none (it creeps round and shut), 0.5 nature, 1 sixteen times nature's mass (lib/bubbles.ts wobbleFactor). */
  bubbleWobble?: number;
}

/**
 * Drift and raft off: a bubble goes only where the liquid carries it and
 * ignores its neighbours until they touch, as it always has. Wobble at the
 * liquid's real weight: a merge rings as it rounds and a pop heaves.
 */
export const BUBBLE_DIAL_DEFAULTS: Required<BubbleDialSettings> = { bubbleDrift: 0, bubbleRaft: 0, bubbleWobble: 0.5 };
