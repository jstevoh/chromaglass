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
import { PHYSICS_LENS_IDS, physicsLensOn } from '../lib/physicsLens';
import { gardenWater } from '../lib/garden';
import { POLYMER_LENS_TYPE } from '../lib/polymer';
import { WALKER_LENS_TYPE } from '../lib/walkers';
import { SONO_LENS_TYPE, sonoDrive } from '../lib/sono';

type GardenStepParams = { waterGlass?: number };
type DryStepParams = { dryTime?: number; pourSweep?: number; shearThickening?: number; oddViscosity?: number; oilPartition?: number; stickSlip?: number; activeNematic?: number; nematicSeen?: boolean };
/** The step's own flags, read from the lens's two settings (`BesideSettings`). */
type PolymerStepParams = { polymer?: boolean; walkers?: boolean; sono?: number };
type BesideSettings = { physicsLens?: number; physicsLensType?: number; physicsLensDetail?: number } & { soapFilm?: number; soapFilmRate?: number; soapFilmTilt?: number; soapFilmElastic?: number; soapFilmThin?: number } & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & Omit<DryStepParams, 'nematicSeen'>;

type BesideStepResult = ReturnType<typeof soapFilmStep> & PolymerStepParams & TankStepParams & FaradayStepParams & GlowStepParams & GardenStepParams & DryStepParams;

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
  // Two-way thin-gap coupling (PLAN 34a-15): Wyart–Cates DST jamming and parity-breaking odd/Hall viscosity.
  // Absent when 0 so every existing look passes the exact same step object; read here because fluidSimulation.ts is at its size ceiling.
  const thick = Number.isFinite(s.shearThickening) && (s.shearThickening as number) > 0 ? Math.min(1, s.shearThickening as number) : undefined;
  const odd = Number.isFinite(s.oddViscosity) && Math.abs(s.oddViscosity as number) > 1e-5 ? Math.max(-1, Math.min(1, s.oddViscosity as number)) : undefined;
  // Marbling partitioning & hand-on-glass stick-slip kinematics (PLAN 34a-17); absent when 0 so default step objects stay identical.
  const part = Number.isFinite(s.oilPartition) && (s.oilPartition as number) > 0 ? Math.min(1, s.oilPartition as number) : undefined;
  const slip = Number.isFinite(s.stickSlip) && (s.stickSlip as number) > 0 ? Math.min(1, s.stickSlip as number) : undefined;
  // Lazy 2D Q-tensor active nematics pass (PLAN 34a-18): front plate only, absent when 0.
  const nem = layer === 0 && Number.isFinite(s.activeNematic) && (s.activeNematic as number) > 0.001 ? Math.min(1, s.activeNematic as number) : undefined;
  // The elastic liquid's stress (PLAN 34a-22-polymer): carried only while Physics Lens 2 shows, on the front plate, whose stress is what that lens draws.
  const thread = layer === 0 && physicsLensOn(s) && Math.round(Number(s.physicsLensType) || 0) === POLYMER_LENS_TYPE ? true : undefined;
  // Drops walking on the shaken dish (PLAN 34a-22-pilotwave): only while Physics Lens 6, which draws them, shows; with the shaker off there is no dish to walk on.
  const walk = layer === 0 && shake.faradayHz !== undefined && physicsLensOn(s) && Math.round(Number(s.physicsLensType) || 0) === WALKER_LENS_TYPE ? true : undefined;
  // The sound in the dish and the bubbles that shine in it (PLAN 34a-22-sonoluminescence): while Physics Lens 9 shows, on the front plate, Lens Detail being how hard the sounder pushes.
  const sono = layer === 0 && physicsLensOn(s) && Math.round(Number(s.physicsLensType) || 0) === SONO_LENS_TYPE ? sonoDrive(s.physicsLensDetail ?? 0.5) : undefined;
  // And the liquid crystal itself whenever the lens that looks at it is on, whatever its activity (PLAN 34a-22-nematics).
  const seen = (layer === 0 && physicsLensOn(s) && PHYSICS_LENS_IDS[Math.round(s.physicsLensType ?? 0)] === 'active-nematics') || undefined;
  if (out) {
    out.pourSweep = sweep;
    out.shearThickening = thick;
    out.oddViscosity = odd;
    out.oilPartition = part;
    out.stickSlip = slip;
    out.activeNematic = nem;
    out.polymer = thread;
    out.walkers = walk;
    out.sono = sono;
    out.nematicSeen = seen;
    if (layer > 0) {
      out.soapFilm = undefined; out.soapFilmRate = undefined; out.soapFilmTilt = undefined; out.soapFilmElastic = undefined; out.soapFilmThin = undefined;
    } else {
      out.soapFilm = s.soapFilm ?? 0; out.soapFilmRate = s.soapFilmRate ?? 1; out.soapFilmTilt = s.soapFilmTilt ?? 90; out.soapFilmElastic = s.soapFilmElastic ?? 0; out.soapFilmThin = s.soapFilmThin ?? 0;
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
  if (tank.tank === undefined && shake.faradayHz === undefined && glow.glow === undefined && water === 0 && dry === undefined && sweep === undefined && thick === undefined && odd === undefined && part === undefined && slip === undefined && nem === undefined && seen === undefined && thread === undefined && sono === undefined) return soapFilmStep(s, layer);
  return { ...soapFilmStep(s, layer), ...tank, ...shake, ...glow, ...(water > 0 ? { waterGlass: water } : {}), ...(dry !== undefined ? { dryTime: dry } : {}), ...(sweep !== undefined ? { pourSweep: sweep } : {}), ...(thick !== undefined ? { shearThickening: thick } : {}), ...(odd !== undefined ? { oddViscosity: odd } : {}), ...(part !== undefined ? { oilPartition: part } : {}), ...(slip !== undefined ? { stickSlip: slip } : {}), ...(nem !== undefined ? { activeNematic: nem } : {}), ...(seen ? { nematicSeen: seen } : {}), ...(thread ? { polymer: thread } : {}), ...(sono !== undefined ? { sono } : {}), ...(walk ? { walkers: walk } : {}) };
}
