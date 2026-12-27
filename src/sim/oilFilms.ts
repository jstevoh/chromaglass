/**
 * The oil's own settings, handed to the solver's step: Oil Tension and Oil
 * Bodies, and the five that act on the water films between a look's oil
 * cells: Film Hold, Meniscus, Foam Coarsening (PLAN 53-21), Sticky Films
 * (47z-6) and Film Popping (47z-7).
 *
 * They are clamped and written here, beside `FluidSimulation.deriveStep`,
 * because that file is over its size budget and may not grow (`npm run sizes`):
 * the four it already set moved out with the fifth, so the file got shorter,
 * not longer. The class still reads each setting itself and hands the numbers
 * over, rather than handing over `settings` whole. That is on purpose: the
 * panel offers a setting per plate only when the solver's class can be seen to
 * read it (`npm run panel`, "every per-plate setting is one the solver actually
 * reads"), and a read hidden in a helper would have to be taken on trust.
 */
import type { GpuStepParams } from '../gpu/solverTypes';

const c01 = (v: number | undefined) => Math.max(0, Math.min(1, v ?? 0));

/** Each 0 to 1, into the step's params (an unset key is 0: a look saved before the key keeps its plate). */
export function oilFilms(
  p: GpuStepParams,
  oilTension: number | undefined,
  oilBodies: number | undefined,
  filmHold: number | undefined,
  meniscus: number | undefined,
  foamCoarsen: number | undefined,
  filmStick: number | undefined,
  filmPop: number | undefined,
): void {
  p.oilTension = c01(oilTension);
  p.oilBodies = c01(oilBodies);
  p.filmHold = c01(filmHold);
  p.meniscus = c01(meniscus);
  p.foamCoarsen = c01(foamCoarsen);
  p.filmStick = c01(filmStick);
  p.filmPop = c01(filmPop);
}
