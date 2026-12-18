/**
 * The length of (x, y), without the garbage `Math.hypot` makes.
 *
 * PLAN 46j hunts the bytes the frame leaves for the collector, and the
 * bubbles' step was the biggest left in `npm run eargc`: 1.6 KB a bubble a
 * step, twelve bubbles making 19 KB a step, on code already warm and
 * optimized. A sampling heap profile of that step (2026-12-17) put 10.8 KB
 * of it in `Math.hypot` alone. V8 builds `Math.hypot` as a builtin that
 * takes any number of arguments, and it gathers them into a fresh array on
 * the heap on every call; TurboFan, which inlines `Math.sqrt` to one
 * instruction, does not reduce `Math.hypot` to anything, so the array is
 * made even in optimized code. Measured on node 22 (the V8 Chrome and
 * Electron share): 79.7 bytes a call against 0.0 for `Math.sqrt(x*x + y*y)`,
 * with Maglev on or off.
 *
 * What `Math.hypot` buys for that is a sum of squares that never overflows
 * or underflows: it scales by the larger argument first. The plate's
 * lengths are cells, metres and cells a second, nowhere near 1e154, where
 * a square overflows, or 1e-154, where it underflows to zero, so the plain
 * sum of squares is the same length to the last bit or one below it. Use this
 * wherever a length is taken in the frame; `Math.hypot` stays fine for code
 * run once.
 */
export function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/**
 * The length of (x, y, z), without the garbage `Math.hypot` makes.
 *
 * The three-argument twin of `hypot` (PLAN 46j-2): `Math.hypot` with three
 * arguments allocates 87.7 bytes a call in V8 for the arguments array, where
 * `Math.sqrt(x * x + y * y + z * z)` allocates nothing. Use this wherever a
 * three-dimensional length is taken in the frame or per step.
 */
export function hypot3(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}
