/*
  The path a hand's reach takes, for every hand that moves the dish: the rock
  (lib/plateRock.ts) and the roll (lib/glassRoll.ts). A file of its own so the
  glass, which checks read straight through node, need not bring the rock's
  whole dish in with it.
*/
/**
 * Minimum jerk from where the hand is, moving as it is, to rest at `p1`
 * (Flash and Hogan's quintic with the start's speed kept and both ends'
 * acceleration nought): where the reach is at `tau` (0 to 1) and its speed
 * per unit tau. `v0` is the start's speed per unit tau (speed a second × the
 * reach's seconds). From rest it is 10τ³ − 15τ⁴ + 6τ⁵ of the way; a lean
 * that falls before the last reach has finished carries the hand's speed on
 * into the next rather than stopping it dead.
 */
export function reach(p0: number, v0: number, p1: number, tau: number): [number, number] {
  const u = Math.max(0, Math.min(1, tau));
  const d = p1 - p0 - v0;
  const c3 = 10 * d + 4 * v0, c4 = -15 * d - 7 * v0, c5 = 6 * d + 3 * v0;
  const u2 = u * u, u3 = u2 * u;
  return [p0 + v0 * u + c3 * u3 + c4 * u3 * u + c5 * u3 * u2, v0 + 3 * c3 * u2 + 4 * c4 * u3 + 5 * c5 * u3 * u];
}
