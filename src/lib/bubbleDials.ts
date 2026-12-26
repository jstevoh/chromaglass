/**
 * The dials of what bubbles do by themselves (PLAN 38h-20, 38h-21) and of the light
 * they bend (38h-16ap, 38h-16bk), in a file of their
 * own because `src/types.ts` is at the size a file may be, and beside the
 * physics rather than in it because the settings are read by scripts that run
 * TypeScript straight through node, where a module with imports of its own
 * would have to be followed too. What each dial does to the forces is
 * `driftFactor` and `raftFilmLife` in `bubbleDrift.ts`; what Fizz does to the
 * gas in the liquid is `bubbleGas.ts`.
 */
export interface BubbleDialSettings {
  /** Bubbles born of the liquid itself: 0 a flat liquid with no gas in it, up through a fizzing tablet and well past it. */
  bubbleFizz?: number;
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
  /**
   * Bubble Tint (PLAN 38h-16bk), 0 to 1, 0 as it was: how much of the dyed
   * liquid a bubble that touches both glasses leaves on them, so its middle
   * shows the lamp through that film and not the bare lamp. Up to 0.7 a real
   * bubble could leave it; past that, more than any would (`bubbleTint.ts`).
   */
  bubbleTint?: number;
}

/** All off: the liquid gives up no gas, a bubble goes only where the liquid carries it and ignores its neighbours until they touch, as it always has,
    and its bent light lands where the lens's focus on the liquid puts it, and the glass inside it is wiped dry. */
export const BUBBLE_DIAL_DEFAULTS: Required<BubbleDialSettings> = { bubbleFizz: 0, bubbleDrift: 0, bubbleRaft: 0, bubbleGlow: 0, bubbleTint: 0 };
