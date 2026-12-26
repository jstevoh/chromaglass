/**
 * The dials of what a bubble does by itself (PLAN 38h-20) and of the light it
 * bends (38h-16ap), in a file of their
 * own because `src/types.ts` is at the size a file may be, and beside the
 * physics rather than in it because the settings are read by scripts that run
 * TypeScript straight through node, where a module with imports of its own
 * would have to be followed too. What each dial does to the forces is
 * `driftFactor` and `raftFilmLife` in `bubbleDrift.ts`.
 */
export interface BubbleDialSettings {
  /** How hard bubbles are pushed about a level plate by themselves: 0 off, 0.5 nature, 1 about 32 times nature. */
  bubbleDrift?: number;
  /** How hard bubbles pull each other into rafts, and how long the films in a raft hold: 0 off, 0.5 nature for an open dish, 1 about 32 times. */
  bubbleRaft?: number;
  /**
   * Bubble Glow (PLAN 38h-16ap), 0 to 1, 0 as it was: how many millimetres past
   * the liquid the lens is focused as the bubbles see it, so the light each rim
   * bends fills its dark ring and lands on the dye outside as a rim and a glow.
   * Real for the first half; past it the lens also opens wider than any
   * projector's (`bubbleGlow.ts`).
   */
  bubbleGlow?: number;
}

/** All off: a bubble goes only where the liquid carries it and ignores its neighbours until they touch, as it always has,
    and its bent light lands where the lens's focus on the liquid puts it. */
export const BUBBLE_DIAL_DEFAULTS: Required<BubbleDialSettings> = { bubbleDrift: 0, bubbleRaft: 0, bubbleGlow: 0 };
