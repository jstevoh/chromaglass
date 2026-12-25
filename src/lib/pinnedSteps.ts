/**
 * `?steps=N`, the solver's step rate pinned from the page's address (PLAN
 * 46e; why a rate is pinned at all: `PINNED_STEP_RATE` in sim/stepping.ts,
 * which reads it here). Its own module, with nothing imported, so the draw
 * gate (lib/drawGate.ts `imageGate`, PLAN 47p-7c-2w) reads the same rate the
 * solver steps at without importing the solver: a gate that read only the
 * governor would hold a 120 Hz screen to sixty draws for a page pinned at
 * 120 steps, and half its images would never be shown.
 *
 * Between 5 and 240 a second, else null (the governor's).
 */
export function stepsAsked(search: string): number | null {
  const n = Number(new URLSearchParams(search).get('steps'));
  return Number.isFinite(n) && n >= 5 && n <= 240 ? n : null;
}

/**
 * `?stepafter=1` or `0`: the step after the drawing, or before it, whatever
 * the frame costs (`stepAfterDraw`, engine/frame/stepsOwed.ts, PLAN
 * 47p-7c-2g-4). For timing one order against the other in one build, and for
 * a GPU that reports no timings, where the order would otherwise never turn.
 * Null, the measured choice, for everyone else.
 */
export function stepAfterAsked(search: string): boolean | null {
  const v = new URLSearchParams(search).get('stepafter');
  return v === '1' ? true : v === '0' ? false : null;
}
