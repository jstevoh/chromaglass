/**
 * The plate's layers fitted to the look's count (PLAN 50d-5e).
 *
 * The component kept this as an effect on `settings.layerCount`: a second
 * plate built (and the first one seeded, the first time) when the look asked
 * for two, the back one let go when it asked for one. It builds solvers, so
 * it is the engine's, and in a worker the page has no solvers to build: the
 * worker's host calls it when it opens and again whenever a `settings`
 * message moves the count, as the effect ran on mount and on each change of
 * the prop. Moved word for word, with the effect's closure over the
 * component's names made the arguments it read: the plate's state, the noise
 * the seed lays with and the settings at the change.
 *
 * Whole layers only, whatever arrives (a fade, a fader, a saved show): a
 * fractional count here builds a solver on one change and drops it on the
 * next. `handed` records what was asked for, every time, for the draft and
 * wall checks (`npm run draftwall` reads it through the debug hook).
 */
import { PRESET_CONTRACTS, LAYS_BACK } from '../presetPlate';
import { lookOrigin } from '../lib/lookOrigin';
import { FluidSimulation } from '../sim/fluidSimulation';
import { GRID_SIZE } from '../sim/constants';
import { doseLiquid } from '../sim/tools';
import { DICE } from '../sim/dice';
import { dropMoveReset } from '../lib/dropMoves';
import type { VisualizerSettings } from '../types';
import type { EngineState } from './state';
import type { PlateHelpers } from './plate';

/** The count a look's `layerCount` asks for: one or two whole plates. */
export const layersWanted = (settings: VisualizerSettings): number =>
  Math.max(1, Math.min(2, Math.round(settings.layerCount ?? 1)));

/** Builds or lets go of plates until there are as many as `settings` asks for. */
export function fitLayers(state: EngineState, noise2D: PlateHelpers['noise2D'], settings: VisualizerSettings): void {
  const {
    fluidsRef, harmonyRef, harmonyLockRef, presetContractRef, plateLiquidsRef, laidPresetRef,
    rotationAnglesRef, spinVelRef, dishSpinRef, liquidSpinRef, dropMoveRef, handedRef,
  } = state;
  const currentCount = fluidsRef.current.length;
  const targetCount = layersWanted(settings);

  if (currentCount < targetCount) {
    for (let i = currentCount; i < targetCount; i++) {
      const fluid = new FluidSimulation(GRID_SIZE, settings.diffusionRate, 0.0001, 0.01);
      fluid.layerIndex = i;
      if (i === 0) {
        // Seed initial preset pattern
        harmonyRef.current = fluid.seedPreset('classic', noise2D, harmonyLockRef.current);
        presetContractRef.current = PRESET_CONTRACTS['classic'];
        for (let d = 0; d < 15; d++) {
          doseLiquid(fluid, plateLiquidsRef.current,
            10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
        }
      }
      // A back plate for a look of its own is built by a Go to Back Plate on
      // a one-plate look (App keeps it staged while it has the look), whose
      // handover lays it; one a look lays itself (47b-11) is laid here.
      else if (LAYS_BACK.has(lookOrigin(laidPresetRef.current ?? ''))) fluid.seedPreset(laidPresetRef.current!, noise2D, harmonyLockRef.current, settings.openingVariety ?? 0);
      fluidsRef.current.push(fluid);
      rotationAnglesRef.current.push(DICE.lay.angle());
      spinVelRef.current.push(0);
      // A plate added is a dish at rest with still liquid, not the speeds a
      // plate dropped from this index left behind (the picture turns with
      // the liquid, so a stale one turned a fresh plate).
      dishSpinRef.current[i] = 0;
      liquidSpinRef.current[i] = 0;
      if (dropMoveRef.current[i]) dropMoveReset(dropMoveRef.current[i]);
    }
  } else if (currentCount > targetCount) {
    for (const dropped of fluidsRef.current.slice(targetCount)) { dropped.dropGpu(); dropped.forgetCarry(); }
    fluidsRef.current = fluidsRef.current.slice(0, targetCount);
    rotationAnglesRef.current = rotationAnglesRef.current.slice(0, targetCount);
    spinVelRef.current = spinVelRef.current.slice(0, targetCount);
    if (dropMoveRef.current.length > targetCount) dropMoveRef.current.length = targetCount;
  }
  handedRef.current.layers.push(targetCount);
  handedRef.current.total.layers++;
  if (handedRef.current.layers.length > 40) handedRef.current.layers.shift();
  if (handedRef.current.clears.length > 40) handedRef.current.clears.shift();
}
