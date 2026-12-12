/**
 * The chemistry (PLAN 50c-7d-6b): the stage of `renderFrame` that runs right
 * after the grid and the governor's rung and before the room is read, the
 * block under "Chemistry", moved here from `components/LiquidVisualizer.tsx`
 * as it was written.
 *
 * What it does, in the order the frame has always done it. Boyle's bench, a
 * reaction-diffusion field on the lead plate's solver, grows where a look
 * with Chemistry on stands the plate in the reagent or where a pour of
 * Turing Reagent landed. With neither, the print ends and the drift returns
 * to rest. With either, and the plate live and not draining, it seeds the
 * bath once if the look asked for it, steps the reaction a share of the
 * frame's sixtieths (the feed and kill of the pattern dial, the width dial's
 * two diffusion rates), slews the print's drift on the plate's own clock,
 * and deposits the reaction's product as dye in the look's palette, the
 * print's indicator ink or the reagent's own colour, metered so a seeded
 * reef does not overfill the dish.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to one engine with two hosts, the page's worker and the Mac app's
 * Dawn helper (50d, 13-native-6b), which the owner asked to speed up so the
 * plate can be climbed on the Mac's own GPU. The chemistry reads only boxes
 * the component already owns and the frame's four values (the lead plate's
 * solver the grid stage handed back, the folded settings, the frame's
 * sixtieths and its show time), which come in as arguments; it hands nothing
 * back, since nothing after it read a name it made.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered, the block's own braces kept. The arrow's signature is the only
 * new line inside it.
 */
import { harmonyCycle } from '../../constants';
import { TURING_PRODUCT, turingInk } from '../../lib/chemistry';
import { lookTarget as dyeLookTarget } from '../../lib/dyeTarget';
import { TURING_DRIFT_PER_SECOND, TURING_ITERATIONS_PER_SECOND } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import { chemDtOf } from '../../sim/stepping';
import type { VisualizerSettings } from '../../types';
import type { Box } from '../types';
import type { StepRefs } from './stepRefs';

/**
 * What the chemistry reads and writes of the component, each under its own
 * name there: the boxes the steps already name, by their shapes, and the
 * print's two clocks beside them.
 */
export type ChemRefs = Pick<StepRefs, 'c01' | 'fluidsRef' | 'drainFrameRef' | 'harmonyRef' | 'isActiveRef'> & {
  /** The print's map clock: seconds of the plate's own time (PLAN 26d-6). */
  turingClockRef: Box<number>;
  /** The print's drift as slewed so far (TURING_DRIFT_PER_SECOND), 0 with no print. */
  turingDriftRef: Box<number>;
};

/**
 * The chemistry: made once per effect run beside the grid, called once a
 * frame where the block stood, right after the grid, inside the frame's
 * "there is a plate to draw" test.
 */
export function makeChem(refs: ChemRefs) {
  const { c01, fluidsRef, drainFrameRef, harmonyRef, isActiveRef, turingClockRef, turingDriftRef } = refs;
  return (leadGpu: FluidSimulation['gpu'] | null, currentSettings: VisualizerSettings, sixtieths: number,
    time: number): void => {
    // ── Chemistry ─────────────────────────────────────────
    // Boyle's bench: a reaction-diffusion field grows coral and cells in
    // place and deposits dye where it is active; the flow then carries the
    // dye off while the pattern keeps growing underneath.
    {
      /*
        Two ways in. A look with Chemistry on stands its whole plate in
        the reagent (the bath, grayScott) and seeds it at random; a pour
        of Turing Reagent feeds the reaction where it landed, on any
        look, and seeds itself (addReagent). Before, only the first ran
        the reaction, so the bottle did nothing on a look without
        Chemistry, and the first fed nothing, so neither grew.
      */
      const chemAmt = c01(currentSettings.chemistry ?? 0);
      const lead = fluidsRef.current[0];
      const poured = !!leadGpu?.reagentLive;
      // No reaction on the plate: nothing is printed, and the plate shows the dye itself.
      if (!(chemAmt > 0 || poured)) { leadGpu?.endPrint?.(); turingDriftRef.current = 0; }
      if ((chemAmt > 0 || poured) && lead && isActiveRef.current && drainFrameRef.current === 0) {
        const g = leadGpu;
        if (g && g.stepChemistry) {
          if (chemAmt > 0 && !g.chemLive) {
            g.seedChemistry?.(0.15 + DICE.chem.float() * 0.7, 0.15 + DICE.chem.float() * 0.7, 0.01 + DICE.chem.float() * 0.016);
          }
          // The dividing regime grows at a pace a show can watch; coral is slower than a set.
          const p = currentSettings.chemistryPattern ?? 0;
          const feed = 0.03 + p * 0.01;
          const kill = 0.055 + p * 0.005;
          const w = Math.pow(2, ((currentSettings.chemistryWidth ?? 0.5) - 0.5) * 4);
          const print0 = c01(currentSettings.turingPrint ?? 0);
          /*
            The map drifts (PLAN 26d-6): the clock is plain seconds of the plate's own
            time, advanced by the frame's share of a second and by nothing the sound
            does, so a quiet room and a loud one wander the same way and no hit moves
            the whole frame. Only the print has a drift (turingDrift), and 0 is the
            constant map every other look and today's print run on.
          */
          turingClockRef.current += sixtieths / 60;
          const driftWanted = print0 > 0 ? Math.max(0, Math.min(1, currentSettings.turingDrift ?? 0)) : 0;
          // Slewed, never stepped (TURING_DRIFT_PER_SECOND); a print that is off starts the next one from 0.
          const chemIterations = Math.max(1, Math.min(10, Math.round(sixtieths * 2.5)));
          const driftStep = TURING_DRIFT_PER_SECOND / TURING_ITERATIONS_PER_SECOND * chemIterations;
          turingDriftRef.current = print0 > 0
            ? turingDriftRef.current + Math.max(-driftStep, Math.min(driftStep, driftWanted - turingDriftRef.current))
            : 0;
          const drift = turingDriftRef.current;
          g.stepChemistry?.(chemIterations, feed, kill, 0.16 * w, 0.08 * w, chemAmt > 0 ? 1 : 0, drift, turingClockRef.current);
          // The look's palette where the look grows it; the reagent's own product where only a pour does.
          // A print is that product too, starch's complex, whatever the palette (depositChem, 26d).
          const print = print0;
          // Its colour is the indicator's (Turing Ink: starch's indigo at 0), laid over the poured dye, not in place of it.
          const c = chemAmt > 0 && print === 0 ? harmonyCycle(harmonyRef.current, time * 0.08) : print > 0 ? turingInk(currentSettings.turingInk ?? 0) : TURING_PRODUCT;
          const seededReef = lead.seedMean !== null && lead.seedMean > 0 && print === 0;
          const chemTarget = dyeLookTarget(seededReef ? lead.seedMean : null, currentSettings.dyeBudget ?? 0.85, lead.seedBudget);
          const chemRoom = seededReef ? Math.max(0, Math.min(1, (1.0 - lead.meanDensity / Math.max(0.06, chemTarget)) * 2.5)) : 1;
          const chemDt = chemDtOf(seededReef, lead, chemRoom);
          const amount = (chemAmt > 0 ? chemAmt : 0.6) * 0.02 * sixtieths * chemDt;
          g.depositChemistry?.(g.chem.read, amount, [c.r, c.g, c.b], 0.22, print, chemAmt > 0 ? 1 : 0, seededReef ? 1 : 0);
        }
      }
    }
  };
}
