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
