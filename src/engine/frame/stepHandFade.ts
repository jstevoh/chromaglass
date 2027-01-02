/**
 * The dye of a look being faded in by hand (PLAN 10-go-t): one step of it,
 * beside the timed handover (`stepHandover.ts`), which it takes after.
 *
 * What is the same: everything on the plate thins and the other look's own
 * picture, worked out once, rises in its place at the rate it thins, so the
 * glass is never drained on the way; the liquids and the ferrofluid, which are
 * bodies and not a wash, change over at the middle; and a few pours of the new
 * palette come through the second half.
 *
 * What is not: the timed one runs on the clock and only forward. This one goes
 * where the bar goes. It keeps what share of the dye is the new look's
 * (`share`) and moves it to the share the bar asks for (lib/handFade.ts,
 * `newShare`), thinning and adding whichever way that is. A bar at rest asks
 * for the share there already is, and the plate is left to flow.
 *
 * Coming back, the old look is laid again from its opening. The dye that has
 * gone out of the dish has gone, as it would from a real one: what comes back
 * is the same look, in its own dyes, over what is left of the plate as it was,
 * and not the plate of a minute ago. Two dishes under two lamps could dissolve
 * and come back exactly. That wants a second solver for the front plate.
 *
 * The bar can be thrown from end to end, and the dye cannot follow in no time
 * at all: it takes a second for the whole travel, as the shortest timed
 * handover does.
 */
import type { FluidSimulation } from '../../sim/fluidSimulation';
import type { StepRefs } from './stepRefs';
import { harmonyColor } from '../../constants';
import { lookOpening } from '../../lib/lookOrigin';
import { openLook } from '../../lib/openingSame';
import { showNow } from '../../lib/showClock';
import { dyeMoves, newShare, rearShare, thinFor } from '../handDye';
import { GRID_SIZE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { HANDOFF_POURS } from '../../sim/stepping';
import { doseLiquid } from '../../sim/tools';

/** The quickest the dye goes from one end of the bar to the other, ms. */
const WHOLE_TRAVEL_MS = 1000;

/** The hand fade's step: made once in `makeStep`, called once a solver step beside the handover's. */
export function makeStepHandFade(refs: StepRefs) {
  const {
    fluidsRef, noise2D, drainFrameRef, harmonyRef, harmonyLockRef, backDyesRef, layAreaLiquids, pourIntoArea,
    injectStyleRef, plateLiquidsRef, areasRef, handFadeRef, isActiveRef, layPhaseRef,
  } = refs;

  /** A side's own picture for the front plate: worked out the first time the bar moves toward it. */
  const seedOf = (fluid: FluidSimulation, side: 0 | 1): Float32Array[] | null => {
    const h = handFadeRef.current;
    if (!h) return null;
    const have = h.seeds[side];
    if (have) return have;
    const look = side === 1 ? h.new : h.old;
    const phase = side === 1 ? h.to.phase : h.from;
    if (!look.id) return null;
    openLook(`look:${lookOpening(look.id)}`, !!phase?.openingSame);
    // The old look comes back in the dyes it was on: for a look with none of its own those were a pick, and a second pick is another look.
    const dyes = harmonyLockRef.current ?? (side === 0 && !look.contract ? look.harmony : null);
    let seeded: number[] = [];
    const seed = fluid.captureSeed(() => { seeded = fluid.seedPreset(look.id, noise2D, dyes, phase?.openingVariety ?? 0); });
    if (side === 1 && !harmonyLockRef.current && !look.contract) {
      look.harmony = seeded;
      if (h.side === 1) harmonyRef.current = seeded.slice();
    }
    h.seeds[side] = seed;
    return seed;
  };

  /** One pour of the palette that is on, in the look's own styles. */
  const pour = (fluid: FluidSimulation) => {
    const areas = areasRef.current;
    if (areas) { pourIntoArea(fluid, 0, areas, injectStyleRef.current); return; }
    const x = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
    const y = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
    const color = harmonyColor(harmonyRef.current);
    fluid.autoInject(DICE.lay.pick(injectStyleRef.current) ?? 'drop', x, y, 8.0, color.r, color.g, color.b, 0.5);
    fluid.addTemp(x, y, 1.2);
    doseLiquid(fluid, plateLiquidsRef.current, x, y, 0.8);
  };

  return (): void => {
    const h = handFadeRef.current;
    if (!h || !isActiveRef.current || drainFrameRef.current !== 0) return;
    const nowMs = showNow();
    const most = Math.max(0, Math.min(100, nowMs - h.last)) / WHOLE_TRAVEL_MS;
    h.last = nowMs;
    h.at += Math.max(-most, Math.min(most, h.goal - h.at));
    h.plates ??= backDyesRef.current ? 1 : fluidsRef.current.length;
    const handed = fluidsRef.current.slice(0, h.plates);
    const lead = handed[0];
    if (!lead) return;

    if (h.share > 0 || dyeMoves(h.at)) {
      const now = newShare(h.at);
      if (now !== h.share) {
        const { thin, add, up } = thinFor(h.share, now);
        const seed = seedOf(lead, up ? 1 : 0);
        lead.thinDye(thin);
        if (seed) lead.addSeedShare(seed, add);
        h.share = now;
      }
    }
    /*
      A second plate has no picture of its own to rise into it: a look is laid
      on the front, and the plates behind are filled by its pours (lay.ts). So
      there is nothing to put back if it is thinned and the hand comes down
      again. It is left alone until the middle, thinned over the second half,
      and, if the look goes back, given pours of the old palette for what it lost.
    */
    const rear = h.at > 0.5 ? rearShare(h.at) : 0;
    if (rear > h.rear) {
      for (let i = 1; i < handed.length; i++) handed[i].thinDye(thinFor(h.rear, rear).thin);
      h.rear = rear;
    }

    // The bodies, once each time the bar crosses the middle. The palette went over with the page's word (engine/handBlend.ts).
    if (h.laid !== h.side) {
      h.laid = h.side;
      for (const fluid of handed) { fluid.clearChemistry(); fluid.liquid.clear(); }
      lead.gpu?.clearChemistry?.();
      const phase = h.side === 1 ? h.to.phase : h.from;
      const asked = phase?.phaseAmount ?? 0;
      if (asked > 0.002) layPhaseRef.current(h.side === 1 ? h.to.id : h.old.id, asked, phase?.phaseScale);
      else lead.gpu?.clearPhase?.();
      const areas = areasRef.current;
      if (areas) layAreaLiquids(lead, 0, areas, 2);
      else for (let i = 0; i < 4; i++) {
        doseLiquid(lead, plateLiquidsRef.current, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
      }
      if (h.side === 0) {
        const lost = Math.ceil(h.rear * HANDOFF_POURS);
        for (let i = 1; i < handed.length; i++) for (let k = 0; k < lost; k++) pour(handed[i]);
        h.rear = 0;
      }
    }

    // The new palette's pours, where the timed handover has them; once each, however often the bar passes, until it has been back to the bottom.
    if (!dyeMoves(h.at)) h.poured = 0;
    else if (h.side === 1) {
      const due = Math.floor(Math.max(0, Math.min(1, (h.at - 0.4) / 0.5)) * HANDOFF_POURS + 1e-6);
      while (h.poured < due) { h.poured++; pour(handed[h.poured % handed.length]); }
    }

    if (h.done && h.at === h.goal) handFadeRef.current = null;
  };
}
