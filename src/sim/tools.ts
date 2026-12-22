/**
 * The hands' and the bottles' module helpers: how long a hand must hold
 * before it touches the plate, how a bottle lays its liquid, how a dose is
 * drawn from a look's dish.
 *
 * Moved out of `components/LiquidVisualizer.tsx` (PLAN 19ai-3) unchanged.
 * The frame loop calls them; they act on the CPU solver
 * (`fluidSimulation.ts`), which is why they are beside it rather than in
 * `lib/`, whose files never reach into the solver.
 */
import { LiquidType } from '../types';
import { LIQUIDS_BY_ID, AUTO_DOSE } from '../presetPlate';
import { type FluidSimulation } from './fluidSimulation';
import { GRID_SCALE, GRID_SIZE } from './constants';
import { DICE } from './dice';
import { fluidSink, type AreaSink } from '../lib/areaCords';
import { areaCentre, type PlateArea } from '../lib/plateAreas';
import { pourTint } from '../lib/liquidColour';
import { showNow } from '../lib/showClock';
import { layVolumeDisc } from './spraySplatter';

/** Every tool a hand can hold on the plate (the desk's DESK_TOOLS, the phone's dock, a take's gesture). Rings since PLAN 56-1a. */
export type HandTool = 'dropper' | 'blow' | 'spray' | 'splatter' | 'pour' | 'streak' | 'press' | 'finger' | 'magnet' | 'spin' | 'rings' | 'stirbar';

/** Seconds a track must survive before it is allowed to touch the plate. */
export const HAND_SETTLE = 0.25;

/** Seconds of standing still before a person becomes a palm on the glass. */
export const HAND_STILL_HOLD = 0.35;

/** Frame widths a second above which a person is blowing rather than pressing. */
export const HAND_MOVING = 0.06;

/** With Drop Height up, a held dropper lets go of a drop every this many sixtieths of a second (six a second at any step rate, PLAN 46e-7). */
export const DROP_EVERY = 10;

/*
  What one hand's Drop has handed the plate since it landed: the solver steps
  it was held on the plate, the drops it let go of (Drop Height up), and the
  dye it gave, the sum of every cell's share it put into the deltas (a drop
  counts its whole amount). Each finger keeps its own, so a second finger
  that started late or was skipped on some steps shows it here, before the
  solver has touched anything; `npm run phone` holds two fingers' counts to
  each other and the plate's dye to them.
*/
export type DropLaid = { steps: number; drops: number; dye: number };

export const freshLaid = (): DropLaid => ({ steps: 0, drops: 0, dye: 0 });

/*
  The bottle, from every tool that lays liquid.

  Only the Dropper put the selected bottle's liquid on the plate. Pour,
  Spray, Splat and Streak laid its colour and nothing else, so with the
  Ferrofluid bottle picked a Pour laid a pool of near-black dye that the
  Magnet could not move, and Oil laid orange water that never became an
  oil body; soap, milk, silicone and glycerine were only colours. That is
  the first row of the tool-by-liquid audit (PLAN §15), and the one a
  performer meets first: you pick a liquid and a way of putting it down,
  and you get the liquid.

  Each laying tool now calls this on the disc it lays, at the dose it lays
  with (1 is the Dropper's at the default Amount). A deposit is a pass on
  the GPU when the liquid reaches one of its fields (addPhase, addMix: a
  whole-plate dispatch and a submit each, two for Silicone with Oil
  Bodies), so every tool makes one a step per hand, as a held Dropper
  always has: the many-point tools (Spray, Splat) at one of their points,
  which wanders over the mist as the hand goes, not at all twelve.
*/
export function layBottle(af: FluidSimulation, x: number, y: number, r: number, liq: LiquidType | undefined, dose: number): void {
  if (!liq?.behaviour || !(dose > 0)) return;
  af.liquid.deposit(x, y, Math.max(1, r), liq.behaviour, dose, af.dtSeconds);
}

/** The tools that lay the bottle: every hand but the Blow, the Press, the Finger, the Magnet and the Spin. */
export const LAYING_TOOLS: ReadonlySet<string> = new Set(['dropper', 'drop', 'pour', 'spray', 'splatter', 'streak']);

export function bottleReach(liq: LiquidType | undefined, r: number): number {
  return Math.min(r, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE));
}

/*
  How much of a tool's usual dye a bottle lays with it.

  One, except for a liquid the plate draws itself. The ferrofluid's black is
  the second phase, drawn by the plate from where the phase is; its bottle's
  dye is a whisper (injectAmount 0.05, against 0.6 for Water) that the
  Dropper already honours by laying injectAmount. The other tools lay a
  fixed amount of whatever colour is picked, which for the Ferrofluid
  bottle was a heavy stain of near-black dye under the pool: the Magnet
  drew the ferrofluid off it and the stain stayed where it had been poured.
  So a magnetic bottle scales their dye by its own dose against the
  Dropper's default; every other bottle lays what it always did.
*/
export function bottleDye(liq: LiquidType | undefined): number {
  if (!((liq?.behaviour?.magnetic ?? 0) > 0)) return 1;
  return Math.min(1, (liq?.injectAmount ?? 0.8) / 0.8);
}

/**
 * Pour one dose of whatever the preset keeps in the dish.
 *
 * Picks uniformly from the list, so the inert entries are the dilution: most
 * of the time this lands on `water`, which carries no property, which is what
 * makes `['water', 'water', 'soap']` a different plate from `['soap']`. On a
 * thin gap the water is still liquid (PLAN 18c): its volume pushes what is
 * there aside, and is what flushes the glycerine these looks pour (18d-2).
 *
 * The dose is scaled by the plate's remaining headroom for that liquid, so a
 * show left running overnight cannot end as a dish of solid glycerine. See
 * `CEILING` in `liquidPhase.ts` for why that matters and `npm run liquids`
 * for the measurement — unchecked, an hour of this leaves 92% of the plate
 * too thick to move.
 */
export function doseLiquid(fluid: FluidSimulation, ids: string[], x: number, y: number, strength = 1): void {
  if ((window as any).__bottleTest) return;
  if (ids.length === 0) return;
  pourLiquid(fluid, DICE.liquids.pick(ids), x, y, strength);
}

/**
 * One dose of one named liquid: what `doseLiquid` pours once it has picked the
 * bottle, and what an area of the dish (lib/plateAreas.ts) pours, whose bottle
 * is its own and is not drawn for.
 */
export function pourLiquid(fluid: FluidSimulation, id: string, x: number, y: number, strength = 1): void {
  const liq = LIQUIDS_BY_ID.get(id);
  if (!liq?.behaviour) return;
  const room = fluid.liquid.headroom(liq.behaviour);
  if (room <= 0.02) return;
  const r = Math.max(2, Math.round((liq.injectRadius ?? 3) * GRID_SCALE));
  // Emulsion scattering (milk/oil cloudiness) needs a host body to sit in:
  // a colourless bottle dose landing on empty black water (`!hasDye`) otherwise
  // lays a grey-white scattering cloud across the dark ground (PLAN 28d-A).
  const ix = Math.max(0, Math.min(fluid.size - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(fluid.size - 1, Math.round(y)));
  const idx = ix + iy * fluid.size;
  const hasDye = (fluid.density[idx] ?? 0) + (fluid.readDensity?.[idx] ?? 0) >= 0.05;
  const b = liq.behaviour.scatter && !hasDye ? { ...liq.behaviour, scatter: 0 } : liq.behaviour;
  const dose = AUTO_DOSE * strength * room;
  const tint = pourTint(liq, liq.own ?? liq.color);
  // 18d-12a: coloured bottles (syrup, oil, milk, reagent, ferrofluid) pour
  // their natural colour alongside their liquid; clear liquids and reagents lay 0 dye.
  const milkOnDark = id === 'milk' && !hasDye && fluid.sparseDarkLook;
  const dyeAmt = tint.dose > 0 && !milkOnDark ? tint.dose * (bottleDye(liq) / 0.8) : 0;
  const poured = layVolumeDisc(fluid, x, y, r, Math.min(1, dose), 0.8 * dose, dyeAmt, tint.rgb.r, tint.rgb.g, tint.rgb.b, true, b);
  fluid.liquid.deposit(x, y, r, b, dose, undefined, !poured);
}

/**
 * Where the area cords (lib/areaCords.ts) lay on a plate: the Finger's paddle,
 * the heat and the dye through the plate's own methods, and an area of a
 * reagent's drop poured as that bottle (PLAN 25i).
 */
export const areaSink = (fluid: FluidSimulation): AreaSink => fluidSink(fluid, GRID_SCALE, pourLiquid);

/** Remote pad hands held on the glass (0–1), blocking the projector's air while held (PLAN 36e-2). */
export type RemoteHoldMap = Map<string, { layer: number; x: number; y: number; at: number }>;

export function recordRemoteHold(map: RemoteHoldMap, layer: number, id: number | undefined, x: number | undefined, y: number | undefined): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const holdId = `${layer}:${Number.isFinite(id) ? id : 0}`;
  map.set(holdId, {
    layer,
    x: Math.max(0, Math.min(1, x as number)),
    y: Math.max(0, Math.min(1, y as number)),
    at: showNow(),
  });
}

const BOIL_HOLD_POOL: { x: number; y: number }[][] = [];

function writeBoilHold(
  holds: { x: number; y: number }[],
  pool: { x: number; y: number }[],
  idx: number,
  x: number,
  y: number,
): void {
  let slot = pool[idx];
  if (!slot) {
    slot = { x, y };
    pool[idx] = slot;
  } else {
    slot.x = x;
    slot.y = y;
  }
  holds[idx] = slot;
}

export function syncBoilHolds(
  fluids: (FluidSimulation | undefined)[],
  activeLayer: number,
  drainFrame: number,
  hands: { hand: { x: number; y: number } }[],
  remoteHolds: RemoteHoldMap,
): void {
  const holdNow = showNow();
  for (let li = 0; li < fluids.length; li++) {
    const fl = fluids[li];
    if (!fl) continue;
    let pool = BOIL_HOLD_POOL[li];
    if (!pool) {
      pool = [];
      BOIL_HOLD_POOL[li] = pool;
    }
    const holds = fl.boilHolds;
    let count = 0;
    if (li === activeLayer && drainFrame === 0) {
      for (const { hand } of hands) {
        if (hand.x > 0 && hand.x < GRID_SIZE - 1 && hand.y > 0 && hand.y < GRID_SIZE - 1) {
          writeBoilHold(holds, pool, count++, (hand.x + 0.5) / GRID_SIZE, (hand.y + 0.5) / GRID_SIZE);
        }
      }
    }
    for (const [hid, h] of remoteHolds) {
      if (holdNow - h.at >= 250) { remoteHolds.delete(hid); continue; }
      if (h.layer === li && drainFrame === 0) writeBoilHold(holds, pool, count++, h.x, h.y);
    }
    holds.length = count;
  }
}

/** Where a kick lands on the dish (inside `sqArea` if given, else about the middle). */
export function kickCenter(
  sqArea: PlateArea | null,
  sheet: boolean,
  dice: { centred(): number },
): { x: number; y: number } {
  const sqAt = sqArea ? areaCentre(sqArea, GRID_SIZE) : { x: GRID_SIZE / 2, y: GRID_SIZE / 2 };
  const sqSpread = sqArea ? sqArea.r * GRID_SIZE : (sheet ? GRID_SIZE / 2 : 30 * GRID_SCALE);
  return { x: sqAt.x + dice.centred() * sqSpread, y: sqAt.y + dice.centred() * sqSpread };
}
