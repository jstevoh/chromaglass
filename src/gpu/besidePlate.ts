/**
 * The settings a step hands the solvers that run beside the plate's own
 * (`fluid/passes.ts` stepBeside): the frame's soap film (PLAN 32d,
 * gpu/soapFilmPlate.ts), the tank's side view (PLAN 47n, gpu/tankPlate.ts),
 * the dish on a shaker (PLAN 48f, gpu/faraday.ts) and the water's glow
 * (PLAN 48c, gpu/glow.ts); and the chemical garden's Water Glass (PLAN 48t,
 * lib/garden.ts), which is the plate's own but new, and so here.
 * One spread in the sim's step params (`sim/fluidSimulation.ts`) for all, so
 * a solver added beside the plate is added here and not in that file.
 */
import { soapFilmStep } from './soapFilmPlate';
import { tankStep, type TankStepParams } from './tankPlate';
import { faradayStep, type FaradayStepParams } from './faraday';
import { glowStep, type GlowStepParams } from './glow';
import { gardenWater } from '../lib/garden';

type GardenStepParams = { waterGlass?: number };
type DryStepParams = { dryTime?: number };
type BesideSettings = { soapFilm?: number; soapFilmRate?: number } & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & DryStepParams;

export function besideStep(s: BesideSettings, layer: number): ReturnType<typeof soapFilmStep> & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & DryStepParams {
  // With the tank, the shaker, the glow, the garden and drying off, the soap film's own object as it was before them: no second object a step.
  const tank = tankStep(s, layer);
  const shake = faradayStep(s, layer);
  const glow = glowStep(s, layer);
  // The front plate's only, as the glow is; 0 (no field, nothing stepped) on every look but the garden's.
  const water = layer > 0 ? 0 : gardenWater(s.waterGlass);
  const dry = Number.isFinite(s.dryTime) && (s.dryTime as number) > 0 ? (s.dryTime as number) : undefined;
  if (tank.tank === undefined && shake.faradayHz === undefined && glow.glow === undefined && water === 0 && dry === undefined) return soapFilmStep(s, layer);
  return { ...soapFilmStep(s, layer), ...tank, ...shake, ...glow, ...(water > 0 ? { waterGlass: water } : {}), ...(dry !== undefined ? { dryTime: dry } : {}) };
}
