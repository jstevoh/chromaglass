/**
 * The settings a step hands the solvers that run beside the plate's own
 * (`fluid/passes.ts` stepBeside): the frame's soap film (PLAN 32d,
 * gpu/soapFilmPlate.ts), the tank's side view (PLAN 47n, gpu/tankPlate.ts),
 * the dish on a shaker (PLAN 48f, gpu/faraday.ts) and the water's glow
 * (PLAN 48c, gpu/glow.ts); and the chemical garden's Water Glass (PLAN 48t,
 * lib/garden.ts), which is the plate's own but new, and so here, as are the
 * gear drop's two dials (PLAN 53-22b, fluid/gear.ts).
 * One spread in the sim's step params (`sim/fluidSimulation.ts`) for all, so
 * a solver added beside the plate is added here and not in that file.
 */
import { soapFilmStep } from './soapFilmPlate';
import { tankStep, type TankStepParams } from './tankPlate';
import { faradayStep, type FaradayStepParams } from './faraday';
import { glowStep, type GlowStepParams } from './glow';
import { gardenWater } from '../lib/garden';
import { gearDials } from './fluid/gear';

type GardenStepParams = { waterGlass?: number };
type DryStepParams = { dryTime?: number; pourSweep?: number };
type GearSettings = { gearCoils?: number; gearWire?: number };
type GearStepParams = { gearBr?: number; gearBa?: number };
type BesideSettings = { soapFilm?: number; soapFilmRate?: number; soapFilmTilt?: number; soapFilmThin?: number } & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & DryStepParams & GearSettings;

type BesideStepResult = ReturnType<typeof soapFilmStep> & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & DryStepParams & GearStepParams;

export function besideStep(s: BesideSettings, layer: number, out?: Partial<BesideStepResult>): BesideStepResult {
  // With the tank, the shaker, the glow, the garden and drying off, the soap film's own object as it was before them: no second object a step.
  const tank = tankStep(s, layer);
  const shake = faradayStep(s, layer);
  const glow = glowStep(s, layer);
  // The front plate's only, as the glow is; 0 (no field, nothing stepped) on every look but the garden's.
  const water = layer > 0 ? 0 : gardenWater(s.waterGlass);
  const dry = Number.isFinite(s.dryTime) && (s.dryTime as number) > 0 ? (s.dryTime as number) : undefined;
  // Pour Sweep (PLAN 59-20f): the share of the colour a pour's film carries. Passed on only when the look
  // turned it down, so every other look's step is the object it always was; absent reads as 1 in the solver.
  const sweep = Number.isFinite(s.pourSweep) && (s.pourSweep as number) < 1 ? (s.pourSweep as number) : undefined;
  // Gear Teeth and Gear Turn (PLAN 53-22b) are two currents, the coils' and the wire's; the solver takes the two
  // magnetic Bond numbers, which go as the currents squared (gearDials says why). Passed on only while a dial is
  // off 0, so every other look's step is the object it always was: absent, the solver's `gearAsked` is false, no
  // stage of the field runs and the plate is a thin gap only where Thin Gap says.
  const gear = gearDials(s.gearCoils, s.gearWire);
  const geared = gear.gearBr > 0 || gear.gearBa !== 0;
  if (out) {
    out.pourSweep = sweep;
    out.gearBr = geared ? gear.gearBr : undefined; out.gearBa = geared ? gear.gearBa : undefined;
    if (layer > 0) {
      out.soapFilm = undefined; out.soapFilmRate = undefined; out.soapFilmTilt = undefined; out.soapFilmThin = undefined;
    } else {
      out.soapFilm = s.soapFilm ?? 0; out.soapFilmRate = s.soapFilmRate ?? 1; out.soapFilmTilt = s.soapFilmTilt ?? 90; out.soapFilmThin = s.soapFilmThin ?? 0;
    }
    out.tank = tank.tank; out.tankFeed = tank.tankFeed; out.tankWeight = tank.tankWeight;
    out.tankNozzle = tank.tankNozzle; out.tankDrain = tank.tankDrain; out.tankHue = tank.tankHue;
    out.faraday = shake.faraday; out.faradayHz = shake.faradayHz; out.faradayHz2 = shake.faradayHz2;
    out.faraday2 = shake.faraday2; out.faradayRock = shake.faradayRock;
    out.glow = glow.glow; out.glowShear = glow.glowShear; out.glowRecharge = glow.glowRecharge;
    out.waterGlass = water > 0 ? water : undefined;
    out.dryTime = dry;
    return out as BesideStepResult;
  }
  if (tank.tank === undefined && shake.faradayHz === undefined && glow.glow === undefined && water === 0 && dry === undefined && sweep === undefined && !geared) return soapFilmStep(s, layer);
  return { ...soapFilmStep(s, layer), ...tank, ...shake, ...glow, ...(water > 0 ? { waterGlass: water } : {}), ...(dry !== undefined ? { dryTime: dry } : {}), ...(sweep !== undefined ? { pourSweep: sweep } : {}), ...(geared ? gear : {}) };
}
