/**
 * A look handing over, for one solver step (PLAN 50c-7c): three sections of
 * the step loop that stood together, moved here from `step.ts` as they were
 * written. "A pressed look change handing over", "The back plate taking a
 * look of its own" and "Seed trigger".
 *
 * The first thins everything on the front plate to `HANDOFF_KEEP` of
 * itself over the fade while the new look is laid back in at the rate the
 * old one thins. The second is the same handover for plate 1 alone, waiting
 * while that plate is still being built. The third answers a seed asked for
 * since the last step: the closeup's camera is reset, a harmony is picked
 * (or the locked one kept), and every plate is laid with eight pours of its
 * own look's dyes and liquids.
 *
 * Why together and why here. All three are a plate being given what a look
 * asks for (its dyes, its styles, its liquids, through the same helpers),
 * and they ran one after another with nothing between them. They read none
 * of the frame's values at all: their clock is the show's own (`showNow`),
 * so this arrow takes no arguments.
 *
 * The lines are the loop's, two spaces to the left: they were six in under
 * the `for` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered.
 */
import type { StepRefs } from './stepRefs';
import { harmonyColor, pickHarmony } from '../../constants';
import { plateAreas } from '../../lib/plateAreas';
import { openLook } from '../../lib/openingSame';
import { lookOpening } from '../../lib/lookOrigin';
import { showNow } from '../../lib/showClock';
import { GRID_SIZE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { HANDOFF_KEEP, HANDOFF_POURS } from '../../sim/stepping';
import { doseLiquid } from '../../sim/tools';

/** The handover's step: made once in `makeStep`, called once a solver step after the hue journey and Keep Full. */
export function makeStepHandover(refs: StepRefs) {
  const {
    fluidsRef, noise2D, lastSeedCount, seedCountRef, drainFrameRef, harmonyRef, harmonyLockRef,
    presetContractRef, backDyesRef, backHandoffRef, harmonyOf, stylesOf, liquidsOf, layAreaLiquids,
    pourIntoArea, injectStyleRef, plateLiquidsRef, areasRef, livePresetRef, handoffRef,
    settingsRef, isActiveRef, macroCamRef, layPhaseRef
  } = refs;
  return (): void => {
    // ── A pressed look change handing over (see `handoffRef`) ──
    {
      const h = handoffRef.current;
      if (h && isActiveRef.current && drainFrameRef.current === 0) {
        const nowMs = showNow();
        const p = Math.min(1, (nowMs - h.start) / h.dur);
        const dtMs = Math.max(0, Math.min(100, nowMs - h.last));
        h.last = nowMs;
        // Everything on the plate thins, a little each frame, to
        // HANDOFF_KEEP of itself by the end; the new look is laid back
        // in at the rate it thins, so what is left of the old look at
        // the end is HANDOFF_KEEP and the new look is all the rest.
        const lambda = -Math.log(HANDOFF_KEEP);
        // The plates this Go is for: all of them, or only the front
        // while the back plate has a look of its own (see backDyesRef).
        // Decided on the handover's first frame and kept: a Follow the
        // front pressed half way through must not start thinning plate
        // 1 with no seed of this look to rise into it.
        h.plates ??= backDyesRef.current ? 1 : fluidsRef.current.length;
        const handed = fluidsRef.current.slice(0, h.plates);
        for (const fluid of handed) fluid.thinDye(Math.exp(-lambda * dtMs / h.dur));
        const id = livePresetRef.current;
        const lead = fluidsRef.current[0];
        /*
          The incoming look, laid once and risen into.

          At the start its seed is worked out once per plate and kept
          (captureSeed), the old look's chemistry and liquids cleared;
          every frame after, the same share of that one picture goes in
          as the plate thins, so what arrives is the new look coming up
          in place. Laid in eight separate doses it flashed: the seeding
          is random, so each dose put its blobs somewhere new, and a look
          with no palette of its own picked a new palette for each.
          The share balances the thinning (λ a fade), so by the end the
          new look is all but HANDOFF_KEEP of the plate.
        */
        if (!h.seeds) {
          if (!h.dyeOnly && h.dosed === 0) {
            for (const fluid of handed) { fluid.clearChemistry(); fluid.liquid.clear(); }
            fluidsRef.current[0]?.gpu?.clearChemistry?.();
          }
          h.seeds = handed.map((fluid, i) => {
            if (!id) return null;
            if (i === 0) {
              let seeded: number[] = [];
              /*
                The look's opening (PLAN 59-55), drawn once per look change: the
                same one when it asks, the night's when the look before held
                the dice, and through its variety's map. A seed taken again (a
                palette chosen, which has no look with it or comes during a
                Go) is laid through the map the picture on the glass was laid
                with (null), so the new colours rise where the pools are: a
                second map moved them by the slide and the bend.
              */
              let variety: number | null = null;
              if (h.phase && !h.opened) {
                openLook(`look:${lookOpening(id)}`, !!h.phase.openingSame); // the dice a cut lays it on (lay.ts)
                variety = h.phase.openingVariety ?? 0;
                h.opened = true;
              }
              const seed = fluid.captureSeed(() => { seeded = fluid.seedPreset(id, noise2D, harmonyLockRef.current, variety); });
              if (!harmonyLockRef.current && !presetContractRef.current) harmonyRef.current = seeded;
              return seed;
            }
            return null;
          });
          h.dosed = Math.max(h.dosed, 1);
        }
        const share = Math.min(1, lambda * dtMs / h.dur);
        h.seeds.forEach((seed, i) => { if (seed && i < handed.length) fluidsRef.current[i]?.addSeedShare(seed, share); });
        // The second phase, once, half way: it is a body, not a wash.
        if (h.dosed === 1 && p >= 0.5) {
          h.dosed = 2;
          /*
            By what the incoming look asks for (h.phase, from the app),
            not the settings: half way through the fade they are half
            way between the looks, so from a plate with Ferrofluid up
            (the bottle's pour) to a look with none they read 0.3 here,
            and the incoming look's ring was laid over the pour, a black
            chunk fading out over the second half (PLAN 15i).
          */
          const asked = h.phase?.phaseAmount ?? settingsRef.current.phaseAmount ?? 0;
          if (asked > 0.002) layPhaseRef.current(livePresetRef.current, asked, h.phase?.phaseScale);
          else lead?.gpu?.clearPhase?.();
          const handedAreas = areasRef.current;
          // An area look's liquids go into its areas, as laying it pours them.
          if (lead && handedAreas) layAreaLiquids(lead, 0, handedAreas, 2);
          else if (lead) {
            for (let i = 0; i < 4; i++) {
              doseLiquid(lead, plateLiquidsRef.current, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
            }
          }
        }
        // And its palette, poured through the second half.
        const due = Math.floor(Math.max(0, Math.min(1, (p - 0.4) / 0.5)) * HANDOFF_POURS + 1e-6);
        while (h.poured < Math.min(due, HANDOFF_POURS)) {
          h.poured++;
          const fluid = handed[h.poured % Math.max(1, handed.length)];
          if (!fluid) break;
          // An area look's palette is poured into its areas, each its own dye.
          const handedAreas = areasRef.current;
          if (handedAreas) { pourIntoArea(fluid, 0, handedAreas, injectStyleRef.current); continue; }
          const rx = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
          const ry = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
          const color = harmonyColor(harmonyRef.current);
          const styles = injectStyleRef.current;
          fluid.autoInject(DICE.lay.pick(styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5);
          if (h.dyeOnly) continue;
          fluid.addTemp(rx, ry, 1.2);
          doseLiquid(fluid, plateLiquidsRef.current, rx, ry, 0.8);
        }
        if (p >= 1) handoffRef.current = null;
      }
    }

    // ── The back plate taking a look of its own (§16a) ──
    /*
      The front's handover above, for plate 1 alone: its dye thins to
      HANDOFF_KEEP over the fade while the look's seed rises into it,
      then the look's palette is poured through the second half. Its
      chemistry and liquids are cleared at the start, as the front's
      are, and the room's chemistry field is left alone because it is
      the front's. Waits, rather than running out, while plate 1 is
      still being built: App raises the plate count on the same press.
    */
    {
      const h = backHandoffRef.current;
      const dyes = backDyesRef.current;
      const fluid = fluidsRef.current[1];
      if (h && dyes && isActiveRef.current && drainFrameRef.current === 0) {
        const nowMs = showNow();
        if (!fluid) { h.start = nowMs; h.last = nowMs; }
        else {
          const p = Math.min(1, (nowMs - h.start) / h.dur);
          const dtMs = Math.max(0, Math.min(100, nowMs - h.last));
          h.last = nowMs;
          const lambda = -Math.log(HANDOFF_KEEP);
          fluid.thinDye(Math.exp(-lambda * dtMs / h.dur));
          if (!h.seed) {
            fluid.clearChemistry();
            fluid.liquid.clear();
            let seeded: number[] = [];
            // The back plate lays in its own look's dyes, never the palette
            // lock's: the lock pins the front plate only (PLAN 16a-palette,
            // the owner 2026-12-19: two stacked looks under a lock came out
            // one palette). Before this the first lay of every Go to Back
            // Plate seeded in the lock's colours and kept them.
            h.seed = fluid.captureSeed(() => { seeded = fluid.seedPreset(dyes.id, noise2D, null); });
            if (!dyes.contract && seeded.length > 0) dyes.harmony = seeded;
            const backAreas = plateAreas(dyes.id);
            if (backAreas) layAreaLiquids(fluid, 1, backAreas, 2);
            else for (let i = 0; i < 4; i++) {
              doseLiquid(fluid, dyes.liquids, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
            }
          }
          fluid.addSeedShare(h.seed, Math.min(1, lambda * dtMs / h.dur));
          const due = Math.floor(Math.max(0, Math.min(1, (p - 0.4) / 0.5)) * HANDOFF_POURS + 1e-6);
          while (h.poured < Math.min(due, HANDOFF_POURS)) {
            h.poured++;
            const backAreas = plateAreas(dyes.id);
            if (backAreas) { pourIntoArea(fluid, 1, backAreas, dyes.styles); continue; }
            const rx = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
            const ry = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
            const color = harmonyColor(harmonyOf(1));
            fluid.autoInject(DICE.lay.pick(dyes.styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5);
            fluid.addTemp(rx, ry, 1.2);
            doseLiquid(fluid, dyes.liquids, rx, ry, 0.8);
          }
          if (p >= 1) backHandoffRef.current = null;
        }
      }
    }

    // ── Seed trigger ───────────────────────────────────────
    if (seedCountRef.current > lastSeedCount.current && drainFrameRef.current === 0) {
      lastSeedCount.current = seedCountRef.current;
      macroCamRef.current.reset();
      harmonyRef.current = harmonyLockRef.current ?? pickHarmony();
      fluidsRef.current.forEach((fluid, li) => {
        // Each plate from its own look's dyes (§16a); the front's for a
        // back plate that follows it.
        const styles = stylesOf(li);
        for (let i = 0; i < 8; i++) {
          const rx = DICE.lay.int(GRID_SIZE - 20) + 10;
          const ry = DICE.lay.int(GRID_SIZE - 20) + 10;
          const color = harmonyColor(harmonyOf(li));
          const style = DICE.lay.pick(styles);
          fluid.autoInject(style, rx, ry, 10.0, color.r, color.g, color.b, 0.5, false, 1, false);
          fluid.addTemp(rx, ry, 2.0);
          // A fresh plate is laid with its liquids, not dosed into them.
          doseLiquid(fluid, liquidsOf(li), rx, ry, 1.4);
        }
      });
    }
  };
}
