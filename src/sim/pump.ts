/*
  A look's own syringe pump (PLAN 48t-5): Chemical Garden grows a garden by
  itself, as the experiment it is drawn from does.

  What was reported. Filmed on the Mac (the film page of 11-29), Chemical
  Garden left to play to the band stayed 96% black for 92 seconds, with soft
  blobs of colour near the rim and no fingering or branching at all, while
  the same dish grew a lobed, fingered flower in twelve seconds under a held
  pour by hand. The look's only hand was Evolve's dropper.

  What was measured. Two things, and each alone would have kept the dish
  empty. Evolve's drops are a third of a column a third as strong as a hand's
  (`doseLiquid` at 0.25 + energy · 0.25 of AUTO_DOSE), one every three seconds
  or so, and a quarter of Evolve's events are puffs of air: a garden is not
  grown that way. And the salt of a small pour never landed. The garden lays
  a pour's salt as a whole column over a dome of radius r·√take
  (`layGarden` in gpu/fluid/inputs.ts says why a whole column), and for a
  small take that dome is narrower than a cell: in the lab a steady injection
  of 0.1 mL/s, a dome of 0.47 cells, laid no salt at all in thirty seconds
  and grew nothing (0 sealed cells), and 0.25 mL/s, 0.74 cells, laid a tenth
  of what it poured. A held pour's dome is √(2QΔt/πh) whatever its radius, a
  millimetre or so at sixty steps a second, so every slow pour was cut by the
  grid. `layGarden` now keeps at least a two-cell dome and lays a share of the
  column across it instead, so every pour's salt lands.

  What a chemist does. A chemical garden between two plates of glass is not
  grown with a dropper. Haudin, Cartwright, Brau and De Wit (PNAS 2014) and
  every confined garden since push the metal salt in through a hole in the
  middle of the lower plate with a syringe pump, at a steady flow, for
  minutes: the flowers, the spirals and the long fingers are what a steady
  push into silicate grows. The salt solution comes out under pressure and
  shoves the water glass away; where the two touch, a thin skin of metal
  silicate forms at once (a membrane: a gel only a few molecules of water
  can pass), and the salt still coming has to break through it or flow
  round it. Their area grows as A = Q t / h, the flow over the gap.

  So this is a pump, the same held stream a hand's Dropper is (`layStream`:
  the bottle's liquid as volume, its colour laid with that volume over the
  same dome), at a fixed point for PUMP_ON seconds, then resting PUMP_REST
  while a new needle is found, then the next point. The points are a
  sunflower's (each a golden angle round from the last, at a radius growing
  as the square root of the count), so the needle visits fresh silicate the
  way an experimenter moves to a clean part of the dish, and the first is
  the middle. Each salt is the next of the look's working colours, so a dish
  of gardens is cobalt, copper, iron and nickel (the dye stands for the
  salt's own colour, PLAN 48t-3). Every PUMP_REVERSE-th run pumps the
  bottle of the dish (Water Glass) into the heart of the last garden: the
  reverse garden of Haudin, Cartwright and De Wit (J. Phys. Chem. C 2015),
  silicate pushed into the salt left inside the flower, which grows new
  walls inside the old ones and brings back silicate the gardens used.

  Nothing painted: the pump lays liquid and its colour at one point, and the
  walls, their fingers and their branches are the solver's (lib/garden.ts).

  When. Whenever the look is live and the show running, Evolve on or off
  (beside Keep Full in engine/frame/step.ts): the pump is the look's
  apparatus, as its lamp is, and a fresh page opens with Evolve off, which
  is how the Mac's film harness shot the 96%-black take. Only on a thin gap (`layStream` stamps on
  the old plate, and there is no garden there), and only for a look that
  asks for a pump (LOOK_PUMPS). Its clock is kept here for each plate
  (`CLOCKS`), and starts again when the plate's look changes, so the first
  garden of a look just laid starts at once. It is not the plate's own
  field: sim/fluidSimulation.ts is held at its size ceiling (npm run sizes),
  and the pump is this module's.
*/
import type { FluidSimulation } from './fluidSimulation';
import { layStream } from './dropSplash';
import { PALETTE_RGB } from '../constants';
import { LIQUIDS_BY_ID } from '../presetPlate';
import { lookOrigin } from '../lib/lookOrigin';
import { HELD_POUR } from '../lib/liquidProps';

export interface LookPump {
  /** The bottle the needle pushes in. */
  liquid: string;
  /** The bottle pushed in every PUMP_REVERSE-th run, into the last run's heart; none if unset. */
  reverse?: string;
  /** The flow, m³/s. */
  flow: number;
  /** Seconds a needle pumps, and seconds between needles. */
  on: number;
  rest: number;
  /** The needle's opening, cells at 128 (the stream's dome; the flow, not this, sets how much). */
  needle: number;
}

/*
  Chemical Garden's pump. 0.25 mL/s: Haudin's injections were about a
  tenth of a millilitre a second into a gap a quarter of this dish's two
  millimetres, so this grows a garden's area at about the same rate
  (Q/h, 1.25 cm² a second here). Twenty seconds of it is 5 mL, a garden
  about six centimetres across in the twenty-centimetre dish: in the lab
  (128², the look's own step) a lobed flower with walls branching inward
  from its rim, 2.7% of the plate sealed. Eight seconds' rest, so a
  garden is watched standing before the next begins.
*/
export const LOOK_PUMPS: Record<string, LookPump> = {
  'chemical-garden': { liquid: 'metalsalt', reverse: 'waterglass', flow: 0.25e-6, on: 20, rest: 8, needle: 1.5 },
};

/** Every this many runs, the reverse bottle into the last run's heart. */
export const PUMP_REVERSE = 4;
/** The sunflower's outermost needle, as a share of the dish's half-width (the open rim is at 0.88). */
export const PUMP_REACH = 0.62;
/** Needles before the sunflower starts again at the middle. */
export const PUMP_SPOTS = 13;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Which run of the pump a plate is on at `seconds`, and whether its needle is pushing. */
export function pumpRun(p: LookPump, seconds: number): { run: number; on: boolean } {
  const period = p.on + p.rest;
  const run = Math.floor(Math.max(0, seconds) / period);
  return { run, on: seconds - run * period < p.on };
}

/**
 * Where run `run`'s needle is, in plate units (0..1, the dish's middle at
 * 0.5): the sunflower's point for its salt; a reverse run at the last salt's. Written into `out`, so a frame makes no object.
 */
export function pumpSpot(p: LookPump, run: number, out: { x: number; y: number; reverse: boolean; salt: number }): void {
  const reverse = !!p.reverse && run % PUMP_REVERSE === PUMP_REVERSE - 1;
  // The salts' own count (a reverse run's is the salt run before it), so the colours walk on through the reverse runs and a reverse run finds the last garden's needle.
  const salt = p.reverse ? run - Math.floor((run + 1) / PUMP_REVERSE) : run;
  const spot = salt % PUMP_SPOTS;
  const rad = 0.5 * PUMP_REACH * Math.sqrt(spot / (PUMP_SPOTS - 1));
  out.x = 0.5 + rad * Math.cos(spot * GOLDEN);
  out.y = 0.5 + rad * Math.sin(spot * GOLDEN);
  out.reverse = reverse;
  out.salt = salt;
}

const AT = { x: 0.5, y: 0.5, reverse: false, salt: 0 };

/** Each plate's pump clock: the look it is pumping for and the show seconds since that look was laid. */
const CLOCKS = new WeakMap<FluidSimulation, { look: string; seconds: number }>();

/**
 * One solver step of the look's pump on plate `af`, `seconds` of show long:
 * the needle's stream, if it is pushing, and the plate's pump clock moved on.
 * `dyes` are the look's working colours. Allocates nothing.
 */
export function stepPump(af: FluidSimulation, look: string | null, dyes: readonly number[], seconds: number): void {
  // The clock follows the plate's look whatever it is, so a pump look laid again after another starts at its first needle.
  let clock = CLOCKS.get(af);
  if (!clock) CLOCKS.set(af, (clock = { look: look ?? '', seconds: 0 }));
  else if (clock.look !== (look ?? '')) { clock.look = look ?? ''; clock.seconds = 0; }
  // A saved copy of a pumped look keeps its pump (lib/lookOrigin.ts, PLAN 59-53).
  const p = look ? LOOK_PUMPS[lookOrigin(look)] : undefined;
  if (!p || !af.thinGap || !af.gpu) return;
  const t = clock.seconds;
  clock.seconds = t + seconds;
  const { run, on } = pumpRun(p, t);
  if (!on) return;
  pumpSpot(p, run, AT);
  const liq = LIQUIDS_BY_ID.get(AT.reverse ? p.reverse! : p.liquid);
  if (!liq?.behaviour) return;
  const N = af.size;
  const x = Math.round(AT.x * N - 0.5), y = Math.round(AT.y * N - 0.5);
  const R = p.needle * N / 128;
  // Water glass is clear: the reverse run lays no colour of its own.
  const c = PALETTE_RGB[dyes.length > 0 ? dyes[AT.salt % dyes.length] : 0] ?? PALETTE_RGB[0];
  layStream(af, x, y, R, 0, AT.reverse ? 0 : 1, c.r, c.g, c.b, 0, liq.behaviour, p.flow / HELD_POUR);
}
