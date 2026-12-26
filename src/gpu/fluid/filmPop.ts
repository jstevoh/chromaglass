/**
 * Film Popping (PLAN 47z-7): how fast a water film between two drops drains.
 *
 * Reynolds' drainage time, which the film clock already runs on
 * (`FILM_DRAIN_FACTOR`, 47z-3), is for a film whose two faces cannot slide:
 * soap holds them still, so the liquid has to squeeze out past two walls. With
 * the soap gone the faces slip and carry the liquid out with them, and the same
 * film empties hundreds to thousands of times sooner. Clean oil and water run
 * together in a moment; soaped ones stand for minutes. So the dial is how much
 * of the soap is missing, on a log scale because that is how the times run: 0
 * is a film held by its soap, as every film here was before the dial, 0.5 is
 * thirty times faster, 1 is a thousand times. The chance half of a pop is in
 * `../wgsl/fluid/filmPop.ts`.
 */

/** How many times faster a film drains with this much of its soap gone: 1 at 0, a thousand at 1. */
export function filmPopMobility(pop: number): number { return 10 ** (3 * Math.max(0, pop)); }
